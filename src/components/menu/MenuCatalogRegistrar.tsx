"use client";

import { useEffect } from "react";
import type { CartMenuItem } from "@/lib/cart";
import { useCart } from "@/components/cart/cart-context";

export function MenuCatalogRegistrar({
  menuItems,
}: {
  menuItems: CartMenuItem[];
}) {
  const { registerMenuItems } = useCart();

  useEffect(() => {
    registerMenuItems(menuItems);
  }, [menuItems, registerMenuItems]);

  return null;
}
