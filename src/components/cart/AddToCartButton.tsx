"use client";

import { useCart } from "./cart-context";

export function AddToCartButton({
  menuItemId,
  isAvailable,
}: {
  menuItemId: string;
  isAvailable: boolean;
}) {
  const { addItem } = useCart();

  return (
    <button
      type="button"
      onClick={() => addItem(menuItemId)}
      disabled={!isAvailable}
      className="mt-3 inline-flex items-center justify-center rounded-full bg-amber-500 px-4 py-2 text-sm font-semibold text-stone-900 shadow-sm transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
    >
      เพิ่มลงตะกร้า
    </button>
  );
}
