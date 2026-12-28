"use server";

import { revalidatePath } from "next/cache";
import {
  placeOrder,
  type PlaceOrderResult,
} from "@/server/ordering-service";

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
