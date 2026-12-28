export const ORDER_STATUS_VALUES = [
  "PENDING",
  "PREPARING",
  "READY",
  "COMPLETED",
  "CANCELLED",
] as const;

export type OrderStatusValue = (typeof ORDER_STATUS_VALUES)[number];

export const ACTIVE_ORDER_STATUSES = [
  "PENDING",
  "PREPARING",
  "READY",
] as const satisfies readonly OrderStatusValue[];

export type ActiveOrderStatus = (typeof ACTIVE_ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatusValue, string> = {
  PENDING: "รอเริ่มทำ",
  PREPARING: "กำลังทำ",
  READY: "พร้อมรับ",
  COMPLETED: "เสร็จสิ้น",
  CANCELLED: "ยกเลิก",
};

export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatusValue,
  readonly OrderStatusValue[]
> = {
  PENDING: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const TERMINAL_ORDER_STATUSES: readonly OrderStatusValue[] =
  ORDER_STATUS_VALUES.filter(
    (status) => ORDER_STATUS_TRANSITIONS[status].length === 0,
  );

const NEXT_STEP_ACTION_LABELS: Partial<Record<OrderStatusValue, string>> = {
  PENDING: "เริ่มทำ",
  PREPARING: "พร้อมรับ",
  READY: "รับแล้ว",
};

export type NextOrderAction = {
  targetStatus: OrderStatusValue;
  label: string;
};

export function isOrderStatusValue(value: unknown): value is OrderStatusValue {
  return (
    typeof value === "string" &&
    (ORDER_STATUS_VALUES as readonly string[]).includes(value)
  );
}

export function canTransitionOrderStatus(
  from: OrderStatusValue,
  to: OrderStatusValue,
): boolean {
  return ORDER_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function getNextOrderAction(
  status: OrderStatusValue,
): NextOrderAction | null {
  const targetStatus = ORDER_STATUS_TRANSITIONS[status].find(
    (nextStatus) => nextStatus !== "CANCELLED",
  );
  const label = NEXT_STEP_ACTION_LABELS[status];

  if (!targetStatus || !label) {
    return null;
  }

  return { targetStatus, label };
}
