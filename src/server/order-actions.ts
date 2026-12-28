"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatusValue } from "@/lib/order-status";
import {
  changeOrderStatus,
  placeOrder,
  type ChangeOrderStatusResult,
  type PlaceOrderResult,
} from "@/server/ordering-service";

const GENERIC_STATUS_CHANGE_ERROR_MESSAGE =
  "เกิดข้อผิดพลาดในการเปลี่ยนสถานะคำสั่งซื้อ กรุณาลองใหม่อีกครั้ง";

export async function submitOrder(input: unknown): Promise<PlaceOrderResult> {
  try {
    const result = await placeOrder(input);

    revalidatePath("/");
    return result;
  } catch (error) {
    console.error("Failed to submit order:", error);
    return {
      ok: false,
      message: "เกิดข้อผิดพลาดในการสั่งซื้อ กรุณาลองใหม่อีกครั้ง",
    };
  }
}

export async function changeOrderStatusAction(
  orderId: string,
  expectedStatus: OrderStatusValue,
  targetStatus: OrderStatusValue,
): Promise<ChangeOrderStatusResult> {
  try {
    const result = await changeOrderStatus(
      orderId,
      expectedStatus,
      targetStatus,
    );

    revalidatePath("/staff");

    if (result.ok) {
      revalidatePath(`/order/${orderId}`);
    }

    return result;
  } catch (error) {
    console.error("Failed to change order status:", error);
    return {
      ok: false,
      message: GENERIC_STATUS_CHANGE_ERROR_MESSAGE,
    };
  }
}
