import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import {
  GENERIC_ORDER_ERROR_MESSAGE,
  GENERIC_ORDER_STATUS_CHANGE_ERROR_MESSAGE,
} from "@/lib/messages";
import {
  ACTIVE_ORDER_STATUSES,
  TERMINAL_ORDER_STATUSES,
  canTransitionOrderStatus,
  isOrderStatusValue,
  type ActiveOrderStatus,
  type OrderStatusValue,
} from "@/lib/order-status";
import { prisma } from "@/lib/prisma";
import { parsePlaceOrderInput } from "@/server/order-validation";

const MISSING_MENU_ITEM_MESSAGE =
  "ไม่พบเมนูบางรายการในตะกร้า กรุณารีเฟรชหน้าเมนู";
const ORDER_STATUS_CHANGED_MESSAGE =
  "สถานะคำสั่งซื้อมีการเปลี่ยนแปลงแล้ว กรุณาตรวจสอบข้อมูลล่าสุด";
const ORDER_STATUS_TRANSITION_INVALID_MESSAGE =
  "ไม่สามารถเปลี่ยนสถานะคำสั่งซื้อนี้ได้";

const STAFF_HISTORY_LIMIT = 20;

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

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  try {
    const parsed = parsePlaceOrderInput(input);

    if (!parsed.ok) {
      return { ok: false, message: parsed.message };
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
    return { ok: false, message: GENERIC_ORDER_ERROR_MESSAGE };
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
    return {
      ok: false,
      message: GENERIC_ORDER_STATUS_CHANGE_ERROR_MESSAGE,
    };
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
      where: { status: { in: [...TERMINAL_ORDER_STATUSES] } },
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
