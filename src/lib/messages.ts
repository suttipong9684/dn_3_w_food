import { MAX_ITEM_QUANTITY, MIN_ITEM_QUANTITY } from "./order-quantity";

export const GENERIC_ORDER_ERROR_MESSAGE =
  "เกิดข้อผิดพลาดในการสั่งซื้อ กรุณาลองใหม่อีกครั้ง";
export const GENERIC_ORDER_STATUS_CHANGE_ERROR_MESSAGE =
  "เกิดข้อผิดพลาดในการเปลี่ยนสถานะคำสั่งซื้อ กรุณาลองใหม่อีกครั้ง";
export const INVALID_QUANTITY_MESSAGE = `จำนวนสินค้าต้องเป็นจำนวนเต็มระหว่าง ${MIN_ITEM_QUANTITY} ถึง ${MAX_ITEM_QUANTITY}`;
