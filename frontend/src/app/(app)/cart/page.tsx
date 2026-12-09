"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProductArt } from "@/components/ProductArt";
import { Alert, AllergyBadge, Button, ButtonLink, Card, EmptyState, ErrorState, Eyebrow, Loading, TextArea, TextField } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { api, ApiError, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { PHONE_PATTERN } from "@/lib/validation";
import type { Cart, CartItem, Order } from "@/types";

export default function CartPage() {
  const { notify } = useToast();
  const { setCount } = useCart();
  const { data, loading, error, reload, setData } = useApi(() => api.get<Cart>("/cart"));
  const [busy, setBusy] = useState<number | null>(null);

  async function change(item: CartItem, quantity: number) {
    setBusy(item.product_id);
    try {
      const cart =
        quantity === 0
          ? await api.del<Cart>(`/cart/${item.product_id}`)
          : await api.put<Cart>(`/cart/${item.product_id}`, { quantity });
      setData(cart);
      setCount(cart.count);
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(null);
    }
  }

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "No data"} onRetry={reload} />;

  const problems = data.items.filter((i) => !i.is_active || i.stock_quantity < i.quantity);

  return (
    <div>
      <div className="mb-6">
        <Eyebrow>Shopping</Eyebrow>
        <h1 className="mt-1 font-display text-4xl tracking-tight sm:text-5xl">Your cart</h1>
      </div>

      {data.items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          message="Add products from the product finder, your wishlist, or a whole routine at once."
          action={<ButtonLink href="/products">Find your match</ButtonLink>}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <ul className="space-y-3">
            {data.items.map((item) => (
              <li key={item.product_id} className="flex gap-4 rounded-3xl bg-white/85 p-3 shadow-sm ring-1 ring-white">
                <ProductArt id={item.product_id} category={item.category_name} name={item.name} className="h-24 w-24 shrink-0 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <Link href={`/products/${item.product_id}`} className="font-display text-xl hover:underline">
                    {item.name}
                  </Link>
                  <p className="text-sm text-cream-600">
                    {formatPrice(item.price)} · {item.category_name}
                    {item.size_label ? ` · ${item.size_label}` : ""}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {item.has_allergy_conflict && <AllergyBadge />}
                    {!item.is_active && <span className="text-sm font-semibold text-rose-700">No longer available</span>}
                    {item.is_active && item.stock_quantity < item.quantity && (
                      <span className="text-sm font-semibold text-amber-800">Only {item.stock_quantity} in stock</span>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <div className="inline-flex items-center rounded-full bg-cream-100" role="group" aria-label={`Quantity of ${item.name}`}>
                      <button
                        type="button"
                        aria-label="One less"
                        disabled={busy === item.product_id}
                        onClick={() => change(item, item.quantity - 1)}
                        className="grid h-10 w-10 place-items-center rounded-full text-lg font-bold hover:bg-white disabled:opacity-50"
                      >
                        −
                      </button>
                      <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label="One more"
                        disabled={busy === item.product_id || item.quantity >= 10}
                        onClick={() => change(item, item.quantity + 1)}
                        className="grid h-10 w-10 place-items-center rounded-full text-lg font-bold hover:bg-white disabled:opacity-50"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => change(item, 0)}
                      disabled={busy === item.product_id}
                      className="min-h-10 rounded-full px-3 text-sm font-semibold text-rose-800 hover:bg-rose-50"
                    >
                      Remove<span className="sr-only"> {item.name}</span>
                    </button>
                  </div>
                </div>
                <p className="shrink-0 font-semibold tabular-nums">{formatPrice(item.line_total)}</p>
              </li>
            ))}
          </ul>

          <Checkout cart={data} blocked={problems.length > 0} onPlaced={() => setCount(0)} />
        </div>
      )}
    </div>
  );
}

function Checkout({ cart, blocked, onPlaced }: { cart: Cart; blocked: boolean; onPlaced: () => void }) {
  const { user } = useAuth();
  const router = useRouter();
  const { notify } = useToast();
  // null = not edited yet: show the account's name and phone (they may arrive after this mounts).
  const [nameInput, setName] = useState<string | null>(null);
  const [phoneInput, setPhone] = useState<string | null>(null);
  const name = nameInput ?? user?.full_name ?? "";
  const phone = phoneInput ?? user?.phone ?? "";
  const [address, setAddress] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);

  async function place(e: React.FormEvent) {
    e.preventDefault();
    const found: Record<string, string> = {};
    if (name.trim().length < 2) found.shipping_name = "Enter the name for delivery";
    if (!PHONE_PATTERN.test(phone.trim())) found.shipping_phone = "Enter a valid phone number";
    if (address.trim().length < 10) found.shipping_address = "Please give the full address";
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;

    setPlacing(true);
    try {
      const order = await api.post<Order>("/orders", {
        shipping_name: name.trim(),
        shipping_phone: phone.trim(),
        shipping_address: address.trim(),
      });
      onPlaced();
      notify("Order placed. Pay in cash when it arrives.");
      router.push(`/orders?placed=${order.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(errorMessage(err));
      setPlacing(false);
    }
  }

  return (
    <Card className="h-fit lg:sticky lg:top-28">
      <h2 className="font-display text-2xl">Checkout</h2>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between">
          <dt className="text-cream-600">Items</dt>
          <dd className="tabular-nums">{cart.count}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-cream-600">Delivery</dt>
          <dd>Free</dd>
        </div>
        <div className="flex justify-between border-t border-cream-100 pt-2 text-base">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-2xl tabular-nums">{formatPrice(cart.total)}</dd>
        </div>
      </dl>
      <form onSubmit={place} noValidate className="mt-5 space-y-3">
        {formError && <Alert>{formError}</Alert>}
        {blocked && <Alert tone="warning">Fix the items marked in your cart before ordering.</Alert>}
        <TextField label="Name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.shipping_name} required />
        <TextField
          label="Phone"
          type="tel"
          autoComplete="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          error={errors.shipping_phone}
          required
        />
        <TextArea
          label="Delivery address"
          autoComplete="street-address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          error={errors.shipping_address}
          required
        />
        <p className="rounded-2xl bg-leaf-100 px-3 py-2 text-sm text-leaf-700">
          <strong>Cash on delivery.</strong> You pay when the order arrives.
        </p>
        <Button type="submit" loading={placing} disabled={blocked} className="w-full">
          Place order · {formatPrice(cart.total)}
        </Button>
      </form>
    </Card>
  );
}
