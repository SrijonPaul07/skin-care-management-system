"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";

interface CartState {
  /** Number of items in the cart (sum of quantities), shown on the cart icon. */
  count: number;
  /** Pages that change the cart pass the new count they got back from the API. */
  setCount: (n: number) => void;
  refresh: () => void;
}

const CartContext = createContext<CartState>({ count: 0, setCount: () => {}, refresh: () => {} });

export function CartProvider({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const [count, setCount] = useState(0);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    api.get<number>("/cart/count").then(
      (n) => active && setCount(Number(n) || 0),
      () => {}, // the badge is a nicety; ignore failures
    );
    return () => {
      active = false;
    };
  }, [enabled, version]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ count: enabled ? count : 0, setCount, refresh }), [count, enabled, refresh]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  return useContext(CartContext);
}
