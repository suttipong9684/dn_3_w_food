"use client";

import {
  useCallback,
  useMemo,
  useSyncExternalStore,
  useState,
  type ReactNode,
} from "react";
import {
  addOrIncrementLine,
  decrementLine as decrementCartLine,
  incrementLine as incrementCartLine,
  removeLine as removeCartLine,
  totalItemCount,
  type CartMenuItem,
} from "@/lib/cart";
import { CartContext, type CartContextValue } from "./cart-context";
import { CartDrawer } from "./CartDrawer";
import {
  getCartLinesServerSnapshot,
  getCartLinesSnapshot,
  subscribeCartLines,
  updateCartLines,
  useIsClient,
} from "./cart-store";

export function CartProvider({ children }: { children: ReactNode }) {
  const lines = useSyncExternalStore(
    subscribeCartLines,
    getCartLinesSnapshot,
    getCartLinesServerSnapshot,
  );
  const hydrated = useIsClient();
  const [menuItems, setMenuItems] = useState<CartMenuItem[] | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openCart = useCallback(() => setIsOpen(true), []);
  const closeCart = useCallback(() => setIsOpen(false), []);
  const registerMenuItems = useCallback((items: CartMenuItem[]) => {
    setMenuItems(items);

    const currentIds = new Set(items.map((item) => item.id));

    updateCartLines((previous) => {
      const next = previous.filter((line) => currentIds.has(line.menuItemId));
      return next.length === previous.length ? previous : next;
    });
  }, []);
  const addItem = useCallback(
    (menuItemId: string) => {
      if (
        menuItems &&
        !menuItems.some((item) => item.id === menuItemId && item.isAvailable)
      ) {
        return;
      }

      updateCartLines((previous) => addOrIncrementLine(previous, menuItemId));
    },
    [menuItems],
  );
  const incrementLine = useCallback((menuItemId: string) => {
    updateCartLines((previous) => incrementCartLine(previous, menuItemId));
  }, []);
  const decrementLine = useCallback((menuItemId: string) => {
    updateCartLines((previous) => decrementCartLine(previous, menuItemId));
  }, []);
  const removeLine = useCallback((menuItemId: string) => {
    updateCartLines((previous) => removeCartLine(previous, menuItemId));
  }, []);
  const clearCart = useCallback(() => {
    updateCartLines(() => []);
  }, []);

  const itemCount = useMemo(() => totalItemCount(lines), [lines]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      menuItems,
      isOpen,
      itemCount,
      hydrated,
      openCart,
      closeCart,
      registerMenuItems,
      addItem,
      incrementLine,
      decrementLine,
      removeLine,
      clearCart,
    }),
    [
      lines,
      menuItems,
      isOpen,
      itemCount,
      hydrated,
      openCart,
      closeCart,
      registerMenuItems,
      addItem,
      incrementLine,
      decrementLine,
      removeLine,
      clearCart,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <CartDrawer />
    </CartContext.Provider>
  );
}
