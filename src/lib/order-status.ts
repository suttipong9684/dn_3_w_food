export type OrderStatusValue =
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export const ORDER_STATUS_LABELS: Record<OrderStatusValue, string> = {
  PENDING: "รอเริ่มทำ",
  PREPARING: "กำลังทำ",
  READY: "พร้อมรับ",
  COMPLETED: "เสร็จสิ้น",
  CANCELLED: "ยกเลิก",
};
