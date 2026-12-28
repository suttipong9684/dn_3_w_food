import "server-only";
import { INVALID_QUANTITY_MESSAGE } from "@/lib/messages";
import { isValidOrderQuantity } from "@/lib/order-quantity";

const INVALID_INPUT_MESSAGE = "ข้อมูลการสั่งซื้อไม่ถูกต้อง";
const EMPTY_CART_MESSAGE =
  "ตะกร้าของคุณยังว่างอยู่ กรุณาเพิ่มเมนูก่อนสั่งซื้อ";
const NAME_REQUIRED_MESSAGE = "กรุณากรอกชื่อลูกค้า";
const MAX_CUSTOMER_NAME_LENGTH = 100;
const NAME_TOO_LONG_MESSAGE = `ชื่อลูกค้าต้องไม่เกิน ${MAX_CUSTOMER_NAME_LENGTH} ตัวอักษร`;
const PHONE_REQUIRED_MESSAGE = "กรุณากรอกเบอร์โทรศัพท์";
const PHONE_INVALID_MESSAGE =
  "กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 9-10 หลัก";
const INVALID_CART_LINE_MESSAGE =
  "รายการสินค้าในตะกร้าไม่ถูกต้อง กรุณารีเฟรชหน้าเมนู";
const INVALID_PRICE_MESSAGE =
  "ราคาสินค้าในตะกร้าไม่ถูกต้อง กรุณารีเฟรชหน้าเมนู";

export type ParsedOrderLine = {
  menuItemId: string;
  quantity: number;
  expectedUnitPriceSatang: number;
};

export type ParsedOrderInput = {
  customerName: string;
  customerPhone: string;
  items: ParsedOrderLine[];
};

export type ParseOrderInputResult =
  | { ok: true; value: ParsedOrderInput }
  | { ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parsePlaceOrderInput(input: unknown): ParseOrderInputResult {
  if (!isRecord(input)) {
    return {
      ok: false,
      message: INVALID_INPUT_MESSAGE,
    };
  }

  if (typeof input.customerName !== "string") {
    return {
      ok: false,
      message: NAME_REQUIRED_MESSAGE,
    };
  }

  const customerName = input.customerName.trim();

  if (customerName.length === 0) {
    return {
      ok: false,
      message: NAME_REQUIRED_MESSAGE,
    };
  }

  if (customerName.length > MAX_CUSTOMER_NAME_LENGTH) {
    return {
      ok: false,
      message: NAME_TOO_LONG_MESSAGE,
    };
  }

  if (typeof input.customerPhone !== "string") {
    return {
      ok: false,
      message: PHONE_REQUIRED_MESSAGE,
    };
  }

  const trimmedPhone = input.customerPhone.trim();

  if (trimmedPhone.length === 0) {
    return {
      ok: false,
      message: PHONE_REQUIRED_MESSAGE,
    };
  }

  const customerPhone = trimmedPhone.replace(/[\s\-–—]/g, "");

  if (!/^[0-9]{9,10}$/.test(customerPhone)) {
    return {
      ok: false,
      message: PHONE_INVALID_MESSAGE,
    };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      ok: false,
      message: EMPTY_CART_MESSAGE,
    };
  }

  const mergedItems = new Map<string, ParsedOrderLine>();

  for (const rawItem of input.items) {
    if (!isRecord(rawItem)) {
      return {
        ok: false,
        message: INVALID_CART_LINE_MESSAGE,
      };
    }

    const { menuItemId, quantity, expectedUnitPriceSatang } = rawItem;

    if (typeof menuItemId !== "string" || menuItemId.length === 0) {
      return {
        ok: false,
        message: INVALID_CART_LINE_MESSAGE,
      };
    }

    if (!isValidOrderQuantity(quantity)) {
      return {
        ok: false,
        message: INVALID_QUANTITY_MESSAGE,
      };
    }

    if (
      typeof expectedUnitPriceSatang !== "number" ||
      !Number.isInteger(expectedUnitPriceSatang) ||
      expectedUnitPriceSatang <= 0
    ) {
      return {
        ok: false,
        message: INVALID_PRICE_MESSAGE,
      };
    }

    const existing = mergedItems.get(menuItemId);

    if (!existing) {
      mergedItems.set(menuItemId, {
        menuItemId,
        quantity,
        expectedUnitPriceSatang,
      });
      continue;
    }

    const mergedQuantity = existing.quantity + quantity;

    if (!isValidOrderQuantity(mergedQuantity)) {
      return {
        ok: false,
        message: INVALID_QUANTITY_MESSAGE,
      };
    }

    if (existing.expectedUnitPriceSatang !== expectedUnitPriceSatang) {
      return {
        ok: false,
        message: INVALID_PRICE_MESSAGE,
      };
    }

    existing.quantity = mergedQuantity;
  }

  return {
    ok: true,
    value: {
      customerName,
      customerPhone,
      items: Array.from(mergedItems.values()),
    },
  };
}
