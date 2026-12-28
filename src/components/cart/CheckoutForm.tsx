"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ResolvedCartLine } from "@/lib/cart";
import { GENERIC_ORDER_ERROR_MESSAGE } from "@/lib/messages";
import { submitOrder } from "@/server/order-actions";
import { useCart } from "./cart-context";

export function CheckoutForm({
  resolvedLines,
}: {
  resolvedLines: ResolvedCartLine[];
}) {
  const router = useRouter();
  const { clearCart, closeCart } = useCart();
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSubmitting) {
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const result = await submitOrder({
        customerName,
        customerPhone,
        items: resolvedLines.map((line) => ({
          menuItemId: line.menuItemId,
          quantity: line.quantity,
          expectedUnitPriceSatang: line.unitPriceSatang,
        })),
      });

      if (result.ok) {
        clearCart();
        closeCart();
        router.push(`/order/${result.orderId}`);
        return;
      }

      setErrorMessage(result.message);
      router.refresh();
    } catch {
      setErrorMessage(GENERIC_ORDER_ERROR_MESSAGE);
      router.refresh();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mt-4 space-y-3 border-t border-stone-200 pt-4"
    >
      <h3 className="text-base font-bold text-stone-900">ข้อมูลลูกค้า</h3>
      <div>
        <label
          htmlFor="checkout-customer-name"
          className="block text-sm font-medium text-stone-700"
        >
          ชื่อลูกค้า
        </label>
        <input
          id="checkout-customer-name"
          name="customerName"
          type="text"
          autoComplete="name"
          value={customerName}
          onChange={(event) => setCustomerName(event.target.value)}
          className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
        />
      </div>
      <div>
        <label
          htmlFor="checkout-customer-phone"
          className="block text-sm font-medium text-stone-700"
        >
          เบอร์โทรศัพท์
        </label>
        <input
          id="checkout-customer-phone"
          name="customerPhone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={customerPhone}
          onChange={(event) => setCustomerPhone(event.target.value)}
          className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 shadow-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-200"
        />
      </div>
      {errorMessage ? (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-800"
        >
          {errorMessage}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-full bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        ยืนยันการสั่งซื้อ
      </button>
    </form>
  );
}
