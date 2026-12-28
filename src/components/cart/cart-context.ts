"use client";

import { createContext, useContext } from "react";
import type { CartLine, CartMenuItem } from "@/lib/cart";

export type CartContextValue = {
  lines: CartLine[];
  menuItems: CartMenuItem[] | null;
  isOpen: boolean;
  itemCount: number;
  hydrated: boolean;
  openCart: () => void;
  closeCart: () => void;
  registerMenuItems: (items: CartMenuItem[]) => void;
  addItem: (menuItemId: string) => void;
  incrementLine: (menuItemId: string) => void;
  decrementLine: (menuItemId: string) => void;
  removeLine: (menuItemId: string) => void;
  clearCart: () => void;
};

export const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used within a CartProvider.");
  }

  return context;
}
