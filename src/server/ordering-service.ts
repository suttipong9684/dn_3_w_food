import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import {
  ACTIVE_ORDER_STATUSES,
  canTransitionOrderStatus,
  isOrderStatusValue,
  type ActiveOrderStatus,
  type OrderStatusValue,
} from "@/lib/order-status";
import { prisma } from "@/lib/prisma";

const GENERIC_ERROR_MESSAGE =
  "เกิดข้อผิดพลาดในการสั่งซื้อ กรุณาลองใหม่อีกครั้ง";
const INVALID_INPUT_MESSAGE = "ข้อมูลการสั่งซื้อไม่ถูกต้อง";
const EMPTY_CART_MESSAGE =
  "ตะกร้าของคุณยังว่างอยู่ กรุณาเพิ่มเมนูก่อนสั่งซื้อ";
const NAME_REQUIRED_MESSAGE = "กรุณากรอกชื่อลูกค้า";
const NAME_TOO_LONG_MESSAGE = "ชื่อลูกค้าต้องไม่เกิน 100 ตัวอักษร";
const PHONE_REQUIRED_MESSAGE = "กรุณากรอกเบอร์โทรศัพท์";
const PHONE_INVALID_MESSAGE =
  "กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 9-10 หลัก";
const INVALID_CART_LINE_MESSAGE =
  "รายการสินค้าในตะกร้าไม่ถูกต้อง กรุณารีเฟรชหน้าเมนู";
const INVALID_QUANTITY_MESSAGE =
  "จำนวนสินค้าต้องเป็นจำนวนเต็มระหว่าง 1 ถึง 99";
const INVALID_PRICE_MESSAGE =
  "ราคาสินค้าในตะกร้าไม่ถูกต้อง กรุณารีเฟรชหน้าเมนู";
const MISSING_MENU_ITEM_MESSAGE =
  "ไม่พบเมนูบางรายการในตะกร้า กรุณารีเฟรชหน้าเมนู";
const ORDER_STATUS_CHANGED_MESSAGE =
  "สถานะคำสั่งซื้อมีการเปลี่ยนแปลงแล้ว กรุณาตรวจสอบข้อมูลล่าสุด";
const ORDER_STATUS_TRANSITION_INVALID_MESSAGE =
  "ไม่สามารถเปลี่ยนสถานะคำสั่งซื้อนี้ได้";
const ORDER_STATUS_CHANGE_ERROR_MESSAGE =
  "เกิดข้อผิดพลาดในการเปลี่ยนสถานะคำสั่งซื้อ กรุณาลองใหม่อีกครั้ง";

export const MAX_ORDER_QUANTITY = 99;
const MAX_CUSTOMER_NAME_LENGTH = 100;
const STAFF_HISTORY_LIMIT = 20;

export { ACTIVE_ORDER_STATUSES, type ActiveOrderStatus };

const orderViewSelect = {
  id: true,
  orderNumber: true,
  customerName: true,
  customerPhone: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      menuItemId: true,
      name: true,
      unitPriceSatang: true,
      quantity: true,
    },
    orderBy: { name: "asc" },
  },
} satisfies Prisma.OrderSelect;

export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; message: string };

export type ChangeOrderStatusResult =
  | { ok: true }
  | { ok: false; message: string };

export type OrderItemView = {
  id: string;
  menuItemId: string | null;
  name: string;
  unitPriceSatang: number;
  quantity: number;
};

export type OrderView = {
  id: string;
  orderNumber: number;
  customerName: string;
  customerPhone: string;
  status: OrderStatusValue;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemView[];
};

export type StaffBoardColumn = {
  status: ActiveOrderStatus;
  orders: OrderView[];
};

export type StaffBoardView = {
  columns: StaffBoardColumn[];
  history: OrderView[];
};

type ValidationFailure = { message: string };

type ParsedLine = {
  menuItemId: string;
  quantity: number;
  expectedUnitPriceSatang: number;
};

type ParsedInput = {
  customerName: string;
  customerPhone: string;
  items: ParsedLine[];
};

type ParseResult =
  | { ok: true; value: ParsedInput }
  | { ok: false; failure: ValidationFailure };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseInput(input: unknown): ParseResult {
  if (!isRecord(input)) {
    return {
      ok: false,
      failure: { message: INVALID_INPUT_MESSAGE },
    };
  }

  if (typeof input.customerName !== "string") {
    return {
      ok: false,
      failure: { message: NAME_REQUIRED_MESSAGE },
    };
  }

  const customerName = input.customerName.trim();

  if (customerName.length === 0) {
    return {
      ok: false,
      failure: { message: NAME_REQUIRED_MESSAGE },
    };
  }

  if (customerName.length > MAX_CUSTOMER_NAME_LENGTH) {
    return {
      ok: false,
      failure: { message: NAME_TOO_LONG_MESSAGE },
    };
  }

  if (typeof input.customerPhone !== "string") {
    return {
      ok: false,
      failure: { message: PHONE_REQUIRED_MESSAGE },
    };
  }

  const trimmedPhone = input.customerPhone.trim();

  if (trimmedPhone.length === 0) {
    return {
      ok: false,
      failure: { message: PHONE_REQUIRED_MESSAGE },
    };
  }

  const customerPhone = trimmedPhone.replace(/[\s\-–—]/g, "");

  if (!/^[0-9]{9,10}$/.test(customerPhone)) {
    return {
      ok: false,
      failure: { message: PHONE_INVALID_MESSAGE },
    };
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    return {
      ok: false,
      failure: { message: EMPTY_CART_MESSAGE },
    };
  }

  const mergedItems = new Map<string, ParsedLine>();

  for (const rawItem of input.items) {
    if (!isRecord(rawItem)) {
      return {
        ok: false,
        failure: { message: INVALID_CART_LINE_MESSAGE },
      };
    }

    const { menuItemId, quantity, expectedUnitPriceSatang } = rawItem;

    if (typeof menuItemId !== "string" || menuItemId.length === 0) {
      return {
        ok: false,
        failure: { message: INVALID_CART_LINE_MESSAGE },
      };
    }

    if (
      typeof quantity !== "number" ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_ORDER_QUANTITY
    ) {
      return {
        ok: false,
        failure: { message: INVALID_QUANTITY_MESSAGE },
      };
    }

    if (
      typeof expectedUnitPriceSatang !== "number" ||
      !Number.isInteger(expectedUnitPriceSatang) ||
      expectedUnitPriceSatang <= 0
    ) {
      return {
        ok: false,
        failure: { message: INVALID_PRICE_MESSAGE },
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

    if (mergedQuantity > MAX_ORDER_QUANTITY) {
      return {
        ok: false,
        failure: { message: INVALID_QUANTITY_MESSAGE },
      };
    }

    if (existing.expectedUnitPriceSatang !== expectedUnitPriceSatang) {
      return {
        ok: false,
        failure: { message: INVALID_PRICE_MESSAGE },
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

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  try {
    const parsed = parseInput(input);

    if (!parsed.ok) {
      return { ok: false, message: parsed.failure.message };
    }

    const { customerName, customerPhone, items } = parsed.value;

    return await prisma.$transaction(
      async (tx): Promise<PlaceOrderResult> => {
        const menuItems = await tx.menuItem.findMany({
          where: {
            id: { in: items.map((item) => item.menuItemId) },
          },
          select: {
            id: true,
            name: true,
            priceSatang: true,
            isAvailable: true,
          },
        });
        const menuItemsById = new Map(
          menuItems.map((menuItem) => [menuItem.id, menuItem]),
        );

        const orderLines: Array<{
          menuItem: { id: string; name: string; priceSatang: number };
          quantity: number;
        }> = [];

        for (const line of items) {
          const menuItem = menuItemsById.get(line.menuItemId);

          if (!menuItem) {
            return { ok: false, message: MISSING_MENU_ITEM_MESSAGE };
          }

          if (!menuItem.isAvailable) {
            return {
              ok: false,
              message: `เมนู "${menuItem.name}" หมดแล้ว กรุณาลบออกจากตะกร้า`,
            };
          }

          if (menuItem.priceSatang !== line.expectedUnitPriceSatang) {
            return {
              ok: false,
              message: `ราคาของ "${menuItem.name}" มีการเปลี่ยนแปลง กรุณาตรวจสอบราคาใหม่`,
            };
          }

          orderLines.push({ menuItem, quantity: line.quantity });
        }

        const order = await tx.order.create({
          data: {
            customerName,
            customerPhone,
            status: "PENDING",
            items: {
              create: orderLines.map(({ menuItem, quantity }) => ({
                menuItemId: menuItem.id,
                name: menuItem.name,
                unitPriceSatang: menuItem.priceSatang,
                quantity,
              })),
            },
          },
          select: { id: true },
        });

        return { ok: true, orderId: order.id };
      },
    );
  } catch (error) {
    console.error("Failed to place order:", error);
    return { ok: false, message: GENERIC_ERROR_MESSAGE };
  }
}

export async function getOrder(id: string): Promise<OrderView | null> {
  if (typeof id !== "string" || id.length === 0) {
    return null;
  }

  return prisma.order.findUnique({
    where: { id },
    select: orderViewSelect,
  });
}

export async function changeOrderStatus(
  orderId: string,
  expectedStatus: OrderStatusValue,
  targetStatus: OrderStatusValue,
): Promise<ChangeOrderStatusResult> {
  try {
    if (
      typeof orderId !== "string" ||
      orderId.length === 0 ||
      !isOrderStatusValue(expectedStatus) ||
      !isOrderStatusValue(targetStatus) ||
      !canTransitionOrderStatus(expectedStatus, targetStatus)
    ) {
      return { ok: false, message: ORDER_STATUS_TRANSITION_INVALID_MESSAGE };
    }

    const result = await prisma.order.updateMany({
      where: {
        id: orderId,
        status: expectedStatus,
      },
      data: {
        status: targetStatus,
        updatedAt: new Date(),
      },
    });

    if (result.count === 0) {
      return { ok: false, message: ORDER_STATUS_CHANGED_MESSAGE };
    }

    return { ok: true };
  } catch (error) {
    console.error("Failed to change order status:", error);
    return { ok: false, message: ORDER_STATUS_CHANGE_ERROR_MESSAGE };
  }
}

export async function getStaffBoard(): Promise<StaffBoardView> {
  const [activeOrders, history] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: [...ACTIVE_ORDER_STATUSES] } },
      orderBy: [{ createdAt: "asc" }, { orderNumber: "asc" }],
      select: orderViewSelect,
    }),
    prisma.order.findMany({
      where: { status: { in: ["COMPLETED", "CANCELLED"] } },
      orderBy: [{ updatedAt: "desc" }, { orderNumber: "desc" }],
      take: STAFF_HISTORY_LIMIT,
      select: orderViewSelect,
    }),
  ]);

  return {
    columns: ACTIVE_ORDER_STATUSES.map((status) => ({
      status,
      orders: activeOrders.filter((order) => order.status === status),
    })),
    history,
  };
}
