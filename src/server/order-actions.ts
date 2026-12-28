"use server";

import { revalidatePath } from "next/cache";
import type { OrderStatusValue } from "@/lib/order-status";
import {
  changeOrderStatus,
  placeOrder,
  type ChangeOrderStatusResult,
  type PlaceOrderResult,
} from "@/server/ordering-service";

export async function submitOrder(input: unknown): Promise<PlaceOrderResult> {
  const result = await placeOrder(input);

  revalidatePath("/");
  return result;
}

export async function changeOrderStatusAction(
  orderId: string,
  expectedStatus: OrderStatusValue,
  targetStatus: OrderStatusValue,
): Promise<ChangeOrderStatusResult> {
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
}
