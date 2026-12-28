"use client";

import { useEffect } from "react";
import { formatTHB } from "@/lib/format";
import {
  cartTotalSatang,
  MAX_CART_QUANTITY,
  resolveCartLines,
} from "@/lib/cart";
import { useCart } from "./cart-context";
import { CheckoutForm } from "./CheckoutForm";

export function CartDrawer() {
  const {
    lines,
    menuItems,
    isOpen,
    hydrated,
    closeCart,
    incrementLine,
    decrementLine,
    removeLine,
  } = useCart();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeCart();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeCart]);

  if (!isOpen) {
    return null;
  }

  const resolvedLines = menuItems
    ? resolveCartLines(lines, menuItems)
    : [];
  const totalSatang = cartTotalSatang(resolvedLines);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-stone-900/40"
        aria-hidden="true"
        onClick={closeCart}
      />
      <aside
        id="cart-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-drawer-title"
        className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-4 py-4 sm:px-6">
          <h2 id="cart-drawer-title" className="text-lg font-bold text-stone-900">
            ตะกร้าของคุณ
          </h2>
          <button
            type="button"
            onClick={closeCart}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-stone-700 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            ปิด
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
          {!hydrated || menuItems === null ? (
            <p role="status" className="text-stone-600">
              กำลังโหลดเมนู...
            </p>
          ) : resolvedLines.length === 0 ? (
            <div
              role="status"
              className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-6 py-12 text-center"
            >
              <p className="text-base font-semibold text-stone-800">
                ตะกร้าของคุณยังว่างอยู่
              </p>
              <p className="mt-2 text-sm text-stone-600">
                เลือกเมนูที่ต้องการแล้วกดเพิ่มลงตะกร้า
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {resolvedLines.map((line) => (
                <li
                  key={line.menuItemId}
                  className="rounded-xl border border-stone-200 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-stone-900">
                        {line.name}
                      </p>
                      {line.isAvailable ? null : (
                        <span className="inline-flex shrink-0 items-center rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                          หมด
                        </span>
                      )}
                    </div>
                    <p className="shrink-0 text-sm text-stone-600">
                      รวม {formatTHB(line.lineTotalSatang)}
                    </p>
                  </div>
                  <p className="mt-1 text-sm text-stone-600">
                    ราคาต่อหน่วย {formatTHB(line.unitPriceSatang)}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`ลดจำนวน ${line.name}`}
                      onClick={() => decrementLine(line.menuItemId)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-300 text-lg font-bold leading-none text-stone-700 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                    >
                      −
                    </button>
                    <span
                      aria-label={`จำนวน ${line.name}`}
                      className="min-w-7 text-center font-semibold text-stone-900"
                    >
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`เพิ่มจำนวน ${line.name}`}
                      onClick={() => incrementLine(line.menuItemId)}
                      disabled={line.quantity >= MAX_CART_QUANTITY}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-300 text-lg font-bold leading-none text-stone-700 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      aria-label={`ลบ ${line.name} ออกจากตะกร้า`}
                      onClick={() => removeLine(line.menuItemId)}
                      className="ml-auto rounded-full px-3 py-1.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                    >
                      ลบ
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        {hydrated && menuItems !== null ? (
          <div className="shrink-0 border-t border-stone-200 px-4 py-4 sm:px-6">
            {resolvedLines.length > 0 ? (
              <p className="flex items-center justify-between text-base font-bold text-stone-900">
                <span>ยอดรวมตะกร้า</span>
                <span>{formatTHB(totalSatang)}</span>
              </p>
            ) : null}
            <CheckoutForm resolvedLines={resolvedLines} />
          </div>
        ) : null}
      </aside>
    </div>
  );
}
