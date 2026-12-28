"use client";

import { useCart } from "./cart-context";

export function CartHeaderButton() {
  const { itemCount, isOpen, openCart } = useCart();

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={`เปิดตะกร้า (${itemCount} ชิ้น)`}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls="cart-drawer"
      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
    >
      <span>ตะกร้า</span>
      <span
        data-testid="cart-count"
        className="inline-flex min-w-6 items-center justify-center rounded-full bg-amber-400 px-1.5 text-xs font-bold text-stone-900"
      >
        {itemCount}
      </span>
    </button>
  );
}
