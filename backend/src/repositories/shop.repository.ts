import { PoolClient } from 'pg';
import { query, queryOne } from '../db/pool';

// ---------------- Wishlist ----------------

export function wishlist(userId: number) {
  return query(
    `SELECT p.id, p.name, p.brand, p.price, p.size_label, p.is_active, c.name AS category_name,
            (SELECT ROUND(AVG(up.rating), 1) FROM user_products up WHERE up.product_id = p.id) AS avg_rating,
            EXISTS (SELECT 1
                    FROM product_ingredients pi
                    JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
                    WHERE pi.product_id = p.id AND ua.user_id = $1) AS has_allergy_conflict,
            w.created_at AS added_at
     FROM wishlist_items w
     JOIN products p           ON p.id = w.product_id
     JOIN product_categories c ON c.id = p.category_id
     WHERE w.user_id = $1
     ORDER BY w.created_at DESC`,
    [userId],
  );
}

export function addToWishlist(userId: number, productId: number) {
  return query(
    `INSERT INTO wishlist_items (user_id, product_id)
     SELECT $1, id FROM products WHERE id = $2 AND is_active
     ON CONFLICT DO NOTHING
     RETURNING product_id`,
    [userId, productId],
  );
}

export function removeFromWishlist(userId: number, productId: number) {
  return queryOne('DELETE FROM wishlist_items WHERE user_id = $1 AND product_id = $2 RETURNING product_id', [
    userId,
    productId,
  ]);
}

// ---------------- Cart ----------------

/** Cart lines with live prices, stock and a line total; SUM() OVER () gives the cart total on every row. */
export function cart(userId: number) {
  return query<{
    product_id: number;
    name: string;
    price: number;
    quantity: number;
    stock_quantity: number;
    is_active: boolean;
    line_total: number;
    cart_total: number;
  }>(
    `SELECT p.id AS product_id, p.name, p.brand, p.size_label, c.name AS category_name,
            p.price, p.stock_quantity, p.is_active, ci.quantity,
            ci.quantity * COALESCE(p.price, 0) AS line_total,
            SUM(ci.quantity * COALESCE(p.price, 0)) OVER () AS cart_total,
            EXISTS (SELECT 1
                    FROM product_ingredients pi
                    JOIN user_allergies ua ON ua.ingredient_id = pi.ingredient_id
                    WHERE pi.product_id = p.id AND ua.user_id = $1) AS has_allergy_conflict
     FROM cart_items ci
     JOIN products p           ON p.id = ci.product_id
     JOIN product_categories c ON c.id = p.category_id
     WHERE ci.user_id = $1
     ORDER BY ci.added_at, p.name`,
    [userId],
  );
}

export function cartCount(userId: number) {
  return queryOne<{ count: number }>(
    'SELECT COALESCE(SUM(quantity), 0)::int AS count FROM cart_items WHERE user_id = $1',
    [userId],
  );
}

/** Add to the cart, or raise the quantity if the product is already there (UPSERT, max 10). */
export function addToCart(userId: number, productId: number, quantity: number) {
  return queryOne(
    `INSERT INTO cart_items (user_id, product_id, quantity)
     SELECT $1, id, $3 FROM products WHERE id = $2 AND is_active
     ON CONFLICT (user_id, product_id)
     DO UPDATE SET quantity = LEAST(cart_items.quantity + EXCLUDED.quantity, 10)
     RETURNING product_id, quantity`,
    [userId, productId, quantity],
  );
}

export function setCartQuantity(userId: number, productId: number, quantity: number) {
  return queryOne(
    `UPDATE cart_items SET quantity = $3 WHERE user_id = $1 AND product_id = $2
     RETURNING product_id, quantity`,
    [userId, productId, quantity],
  );
}

export function removeFromCart(userId: number, productId: number) {
  return queryOne('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2 RETURNING product_id', [
    userId,
    productId,
  ]);
}

/** "Add to cart" on a routine: every active product of the routine, one of each. */
export function addRoutineToCart(userId: number, routineId: number) {
  return query(
    `INSERT INTO cart_items (user_id, product_id, quantity)
     SELECT DISTINCT r.user_id, p.id, 1
     FROM routines r
     JOIN routine_products rp ON rp.routine_id = r.id
     JOIN products p          ON p.id = rp.product_id AND p.is_active
     WHERE r.id = $2 AND r.user_id = $1
     ON CONFLICT (user_id, product_id) DO NOTHING
     RETURNING product_id`,
    [userId, routineId],
  );
}

// ---------------- Orders ----------------

export interface ShippingInput {
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
}

export class CheckoutError extends Error {}

/**
 * Checkout. Run inside a transaction:
 *  1. lock the user's cart products (SELECT ... FOR UPDATE), so two checkouts
 *     cannot sell the same last item;
 *  2. check every product is active, priced and in stock;
 *  3. create the order and copy each price into order_items;
 *  4. reduce stock and empty the cart.
 * Any failure rolls everything back.
 */
export async function checkout(client: PoolClient, userId: number, s: ShippingInput): Promise<number> {
  const lines = await client.query<{
    product_id: number;
    name: string;
    price: number | null;
    is_active: boolean;
    stock_quantity: number;
    quantity: number;
  }>(
    `SELECT p.id AS product_id, p.name, p.price, p.is_active, p.stock_quantity, ci.quantity
     FROM cart_items ci
     JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $1
     ORDER BY p.id
     FOR UPDATE OF p`,
    [userId],
  );
  if (lines.rowCount === 0) throw new CheckoutError('Your cart is empty');

  for (const l of lines.rows) {
    if (!l.is_active) throw new CheckoutError(`${l.name} is no longer available. Remove it from your cart.`);
    if (l.price === null) throw new CheckoutError(`${l.name} has no price yet. Remove it from your cart.`);
    if (l.stock_quantity < l.quantity) {
      throw new CheckoutError(
        l.stock_quantity === 0
          ? `${l.name} is out of stock`
          : `Only ${l.stock_quantity} of ${l.name} left. Lower the quantity.`,
      );
    }
  }

  const total = lines.rows.reduce((sum, l) => sum + (l.price ?? 0) * l.quantity, 0);
  const order = await client.query<{ id: number }>(
    `INSERT INTO orders (user_id, total_amount, shipping_name, shipping_phone, shipping_address)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id`,
    [userId, total, s.shipping_name, s.shipping_phone, s.shipping_address],
  );
  const orderId = order.rows[0].id;

  await client.query(
    `INSERT INTO order_items (order_id, product_id, quantity, unit_price)
     SELECT $1, p.id, ci.quantity, p.price
     FROM cart_items ci JOIN products p ON p.id = ci.product_id
     WHERE ci.user_id = $2`,
    [orderId, userId],
  );
  await client.query(
    `UPDATE products p
     SET stock_quantity = p.stock_quantity - ci.quantity
     FROM cart_items ci
     WHERE ci.product_id = p.id AND ci.user_id = $1`,
    [userId],
  );
  await client.query('DELETE FROM cart_items WHERE user_id = $1', [userId]);
  return orderId;
}

const ORDER_COLUMNS = `o.id, o.user_id, o.status, o.total_amount, o.shipping_name, o.shipping_phone,
                       o.shipping_address, o.payment_method, o.created_at, o.updated_at`;

const ORDER_ITEMS = `COALESCE((
    SELECT json_agg(json_build_object(
             'product_id', oi.product_id, 'name', p.name, 'quantity', oi.quantity,
             'unit_price', oi.unit_price, 'line_total', oi.quantity * oi.unit_price)
           ORDER BY p.name)
    FROM order_items oi JOIN products p ON p.id = oi.product_id
    WHERE oi.order_id = o.id), '[]') AS items`;

export function ordersForUser(userId: number) {
  return query(
    `SELECT ${ORDER_COLUMNS}, ${ORDER_ITEMS}
     FROM orders o
     WHERE o.user_id = $1
     ORDER BY o.created_at DESC, o.id DESC`,
    [userId],
  );
}

export function orderById(id: number) {
  return queryOne<{ id: number; user_id: number; status: string }>(
    `SELECT ${ORDER_COLUMNS}, u.full_name AS user_name, u.email AS user_email, ${ORDER_ITEMS}
     FROM orders o JOIN users u ON u.id = o.user_id
     WHERE o.id = $1`,
    [id],
  );
}

/** Lock one order row for a status change. */
export async function lockOrder(client: PoolClient, id: number) {
  const res = await client.query<{ id: number; user_id: number; status: string }>(
    'SELECT id, user_id, status FROM orders WHERE id = $1 FOR UPDATE',
    [id],
  );
  return res.rows[0] ?? null;
}

/** Change the status; a cancelled order puts its items back in stock. */
export async function setOrderStatus(client: PoolClient, id: number, from: string, to: string) {
  await client.query('UPDATE orders SET status = $2 WHERE id = $1', [id, to]);
  if (to === 'CANCELLED' && from !== 'CANCELLED') {
    await client.query(
      `UPDATE products p
       SET stock_quantity = p.stock_quantity + oi.quantity
       FROM order_items oi
       WHERE oi.order_id = $1 AND oi.product_id = p.id`,
      [id],
    );
  }
}

export function ordersForAdmin(status: string | null, limit: number, offset: number) {
  return query(
    `SELECT ${ORDER_COLUMNS}, u.full_name AS user_name, u.email AS user_email,
            (SELECT COALESCE(SUM(quantity), 0) FROM order_items oi WHERE oi.order_id = o.id) AS item_count,
            ${ORDER_ITEMS},
            COUNT(*) OVER () AS total_count
     FROM orders o JOIN users u ON u.id = o.user_id
     WHERE ($1::text IS NULL OR o.status = $1)
     ORDER BY o.created_at DESC, o.id DESC
     LIMIT $2 OFFSET $3`,
    [status, limit, offset],
  );
}
