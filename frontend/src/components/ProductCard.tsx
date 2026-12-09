"use client";

import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/context/ToastContext";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { HeartIcon } from "./Icons";
import { ProductArt } from "./ProductArt";
import { AllergyBadge, Rating } from "./ui";

export interface CardProduct {
  id: number;
  name: string;
  brand: string | null;
  price: number | null;
  category_name: string;
  size_label?: string | null;
  avg_rating?: number | null;
  badge?: string | null;
  skin_types?: string | null;
  wishlisted?: boolean;
  has_allergy_conflict?: boolean;
  stock_quantity?: number;
}

/** Heart button that adds/removes a product from the wishlist. */
export function WishlistButton({
  productId,
  productName,
  initial,
  className = "",
  onChange,
}: {
  productId: number;
  productName: string;
  initial: boolean;
  className?: string;
  onChange?: (on: boolean) => void;
}) {
  const { notify } = useToast();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      if (on) await api.del(`/wishlist/${productId}`);
      else await api.post(`/wishlist/${productId}`);
      setOn(!on);
      onChange?.(!on);
      notify(on ? "Removed from your wishlist" : "Added to your wishlist");
    } catch (err) {
      notify(errorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={on}
      aria-label={`${on ? "Remove" : "Save"} ${productName} ${on ? "from" : "to"} wishlist`}
      className={`grid h-10 w-10 place-items-center rounded-full bg-white/90 shadow-sm ring-1 ring-cream-200 hover:bg-white focus-visible:outline-2 focus-visible:outline-blush-600 disabled:opacity-60 ${
        on ? "text-coral-600" : "text-cream-600"
      } ${className}`}
    >
      <HeartIcon filled={on} />
    </button>
  );
}

const badgeStyle: Record<string, string> = {
  "Best seller": "bg-coral-500 text-white",
  "Top rated": "bg-blush-700 text-white",
  "Gentle pick": "bg-leaf-600 text-white",
  Popular: "bg-white text-cream-800",
};

/** Product tile from the design: picture, heart, name, price · category, badge, rating, skin types. */
export function ProductCard({ product: p, showHeart = true }: { product: CardProduct; showHeart?: boolean }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-3xl bg-white/90 shadow-sm ring-1 ring-white transition-shadow hover:shadow-lg hover:shadow-blush-900/10">
      <div className="relative">
        <ProductArt id={p.id} category={p.category_name} name={p.name} className="block aspect-[4/3] w-full" />
        {p.badge && (
          <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${badgeStyle[p.badge] ?? "bg-white text-cream-800"}`}>
            {p.badge}
          </span>
        )}
        {showHeart && (
          <WishlistButton productId={p.id} productName={p.name} initial={!!p.wishlisted} className="absolute right-3 top-3 z-10" />
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-display text-xl leading-tight">
          <Link href={`/products/${p.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
            {p.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-cream-600">
          <span className="font-semibold text-cream-900">{formatPrice(p.price)}</span> · {p.category_name}
          {p.size_label ? ` · ${p.size_label}` : ""}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
          <Rating value={p.avg_rating} />
          {p.skin_types && <span className="truncate text-xs text-cream-500">{p.skin_types}</span>}
        </div>
        {(p.has_allergy_conflict || (p.stock_quantity !== undefined && p.stock_quantity <= 5)) && (
          <div className="relative z-10 mt-2 flex flex-wrap gap-1.5">
            {p.has_allergy_conflict && <AllergyBadge />}
            {p.stock_quantity !== undefined && p.stock_quantity <= 5 && (
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-600/25">
                {p.stock_quantity === 0 ? "Out of stock" : `Only ${p.stock_quantity} left`}
              </span>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
