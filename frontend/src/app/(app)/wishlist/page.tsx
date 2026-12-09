"use client";

import { useState } from "react";
import { ProductCard } from "@/components/ProductCard";
import { Button, ButtonLink, EmptyState, ErrorState, Eyebrow, Loading } from "@/components/ui";
import { useCart } from "@/context/CartContext";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { useApi } from "@/lib/useApi";
import type { Cart, WishlistItem } from "@/types";

export default function WishlistPage() {
  const { notify } = useToast();
  const { setCount } = useCart();
  const { data, loading, error, reload, setData } = useApi(() => api.get<WishlistItem[]>("/wishlist"));
  const [adding, setAdding] = useState<number | null>(null);

  async function addToCart(item: WishlistItem) {
    setAdding(item.id);
    try {
      const { data: cart, message } = await api.postWithMessage<Cart>("/cart", { product_id: item.id, quantity: 1 });
      setCount(cart.count);
      notify(message);
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setAdding(null);
    }
  }

  return (
    <div>
      <div className="mb-6">
        <Eyebrow>Saved for later</Eyebrow>
        <h1 className="mt-1 font-display text-4xl tracking-tight sm:text-5xl">Wishlist</h1>
      </div>
      {loading && !data ? (
        <Loading />
      ) : error || !data ? (
        <ErrorState message={error ?? "No data"} onRetry={reload} />
      ) : data.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          message="Tap the heart on any product to save it here."
          action={<ButtonLink href="/products">Find your match</ButtonLink>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.map((item) => (
            <li key={item.id} className="flex flex-col gap-2">
              <ProductCard product={{ ...item, wishlisted: true }} />
              {item.is_active ? (
                <Button variant="secondary" loading={adding === item.id} onClick={() => addToCart(item)}>
                  Add to Cart
                </Button>
              ) : (
                <p className="text-center text-sm text-cream-600">No longer available</p>
              )}
              <Button
                variant="ghost"
                onClick={async () => {
                  try {
                    await api.del(`/wishlist/${item.id}`);
                    setData(data.filter((d) => d.id !== item.id));
                    notify("Removed from your wishlist");
                  } catch (err) {
                    notify(errorMessage(err), "error");
                  }
                }}
              >
                Remove<span className="sr-only"> {item.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
