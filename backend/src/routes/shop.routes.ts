import { Router } from 'express';
import { z } from 'zod';
import { withTransaction } from '../db/pool';
import { currentUser, requireAdmin, requireAuth } from '../middleware/auth';
import { idParam, parse } from '../middleware/validate';
import * as shop from '../repositories/shop.repository';
import { logAudit } from '../utils/audit';
import { ApiError, created, ok, paged, pagination } from '../utils/http';

// Wishlist, cart and orders. Mounted at /api.
const router = Router();
router.use(requireAuth);

const quantity = z.number().int().min(1, 'must be 1-10').max(10, 'must be 1-10');

// ---------------- Wishlist ----------------

router.get('/wishlist', async (req, res) => ok(res, await shop.wishlist(currentUser(req).id)));

router.post('/wishlist/:productId', async (req, res) => {
  const productId = idParam(req.params.productId, 'product id');
  await shop.addToWishlist(currentUser(req).id, productId);
  return ok(res, { product_id: productId, wishlisted: true }, 'Added to your wishlist');
});

router.delete('/wishlist/:productId', async (req, res) => {
  const productId = idParam(req.params.productId, 'product id');
  await shop.removeFromWishlist(currentUser(req).id, productId);
  return ok(res, { product_id: productId, wishlisted: false }, 'Removed from your wishlist');
});

// ---------------- Cart ----------------

async function cartResponse(userId: number) {
  const items = await shop.cart(userId);
  return {
    items: items.map(({ cart_total: _t, ...rest }) => rest),
    total: items[0]?.cart_total ?? 0,
    count: items.reduce((n, i) => n + i.quantity, 0),
  };
}

router.get('/cart', async (req, res) => ok(res, await cartResponse(currentUser(req).id)));

router.get('/cart/count', async (req, res) => ok(res, (await shop.cartCount(currentUser(req).id))?.count ?? 0));

router.post('/cart', async (req, res) => {
  const user = currentUser(req);
  const body = parse(z.object({ product_id: z.number().int().positive(), quantity: quantity.default(1) }), req.body);
  const line = await shop.addToCart(user.id, body.product_id, body.quantity);
  if (!line) throw ApiError.notFound('Product');
  return ok(res, await cartResponse(user.id), 'Added to your cart');
});

router.put('/cart/:productId', async (req, res) => {
  const user = currentUser(req);
  const productId = idParam(req.params.productId, 'product id');
  const body = parse(z.object({ quantity }), req.body);
  const line = await shop.setCartQuantity(user.id, productId, body.quantity);
  if (!line) throw ApiError.notFound('Cart item');
  return ok(res, await cartResponse(user.id), 'Cart updated');
});

router.delete('/cart/:productId', async (req, res) => {
  const user = currentUser(req);
  await shop.removeFromCart(user.id, idParam(req.params.productId, 'product id'));
  return ok(res, await cartResponse(user.id), 'Removed from your cart');
});

// "Add to cart" on the routine tracker: the whole routine.
router.post('/cart/routine/:routineId', async (req, res) => {
  const user = currentUser(req);
  const added = await shop.addRoutineToCart(user.id, idParam(req.params.routineId, 'routine id'));
  const message =
    added.length === 0 ? 'Everything in this routine is already in your cart' : `Added ${added.length} products to your cart`;
  return ok(res, await cartResponse(user.id), message);
});

// ---------------- Orders ----------------

const checkoutSchema = z.object({
  shipping_name: z.string().trim().min(2, 'must be at least 2 characters').max(100),
  shipping_phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9 -]{6,18}$/, 'must be a valid phone number'),
  shipping_address: z.string().trim().min(10, 'please give the full address').max(500),
});

router.post('/orders', async (req, res) => {
  const user = currentUser(req);
  const body = parse(checkoutSchema, req.body);
  try {
    const orderId = await withTransaction(async (client) => {
      const id = await shop.checkout(client, user.id, body);
      await logAudit(user.id, 'ORDER_PLACED', 'order', id, null, client);
      return id;
    }, user.id);
    return created(res, await shop.orderById(orderId), 'Order placed. Pay in cash when it arrives.');
  } catch (err) {
    if (err instanceof shop.CheckoutError) throw ApiError.badRequest(err.message);
    throw err;
  }
});

router.get('/orders', async (req, res) => ok(res, await shop.ordersForUser(currentUser(req).id)));

router.get('/orders/:id', async (req, res) => {
  const user = currentUser(req);
  const order = await shop.orderById(idParam(req.params.id));
  if (!order || (order.user_id !== user.id && user.role !== 'ADMIN')) throw ApiError.notFound('Order');
  return ok(res, order);
});

// A user can cancel their own order while it has not been confirmed yet.
router.post('/orders/:id/cancel', async (req, res) => {
  const user = currentUser(req);
  const id = idParam(req.params.id);
  await withTransaction(async (client) => {
    const order = await shop.lockOrder(client, id);
    if (!order || order.user_id !== user.id) throw ApiError.notFound('Order');
    if (order.status !== 'PLACED') throw ApiError.conflict('Only orders that are not yet confirmed can be cancelled');
    await shop.setOrderStatus(client, id, order.status, 'CANCELLED');
  }, user.id);
  return ok(res, await shop.orderById(id), 'Order cancelled');
});

// ---------------- Admin: orders ----------------

const ORDER_STATUSES = ['PLACED', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

/** Allowed status changes. Delivered and cancelled orders are final. */
const NEXT_STATUS: Record<string, string[]> = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

router.get('/admin/orders', requireAdmin, async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(ORDER_STATUSES).optional() }), req.query);
  const { page, limit, offset } = pagination(req.query, 20);
  return ok(res, paged(await shop.ordersForAdmin(status ?? null, limit, offset), page, limit));
});

router.patch('/admin/orders/:id/status', requireAdmin, async (req, res) => {
  const admin = currentUser(req);
  const id = idParam(req.params.id);
  const { status } = parse(z.object({ status: z.enum(ORDER_STATUSES) }), req.body);
  await withTransaction(async (client) => {
    const order = await shop.lockOrder(client, id);
    if (!order) throw ApiError.notFound('Order');
    if (!NEXT_STATUS[order.status].includes(status)) {
      throw ApiError.conflict(`An order that is ${order.status.toLowerCase()} cannot become ${status.toLowerCase()}`);
    }
    // The trigger trg_orders_audit_status writes the audit row.
    await shop.setOrderStatus(client, id, order.status, status);
  }, admin.id);
  return ok(res, await shop.orderById(id), 'Order updated');
});

export default router;
