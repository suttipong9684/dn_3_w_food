import { readdirSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestPrismaClient, repoRoot } from "./helpers";

const prisma = createTestPrismaClient();

async function resetApplicationData() {
  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.menuItem.deleteMany(),
    prisma.category.deleteMany(),
  ]);
}

beforeEach(resetApplicationData);

afterAll(async () => {
  await prisma.$disconnect();
});

describe("initial migration", () => {
  it("ships exactly one migration that applies cleanly to the empty test database", async () => {
    const migrationNames = readdirSync(path.join(repoRoot, "prisma", "migrations"), {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

    expect(migrationNames).toHaveLength(1);

    const appliedMigrations = await prisma.$queryRaw<
      Array<{
        migration_name: string;
        finished_at: Date | null;
        rolled_back_at: Date | null;
      }>
    >`
      SELECT migration_name, finished_at, rolled_back_at
      FROM "_prisma_migrations"
      ORDER BY started_at ASC
    `;

    expect(appliedMigrations).toHaveLength(1);
    expect(appliedMigrations[0]?.migration_name).toBe(migrationNames[0]);
    expect(appliedMigrations[0]?.finished_at).not.toBeNull();
    expect(appliedMigrations[0]?.rolled_back_at).toBeNull();

    const statuses = await prisma.$queryRaw<Array<{ label: string }>>`
      SELECT unnest(enum_range(NULL::"OrderStatus"))::text AS label
    `;

    expect(statuses.map((row) => row.label)).toEqual([
      "PENDING",
      "PREPARING",
      "READY",
      "COMPLETED",
      "CANCELLED",
    ]);
  });
});

describe("schema defaults", () => {
  it("defaults Category and MenuItem fields", async () => {
    const category = await prisma.category.create({
      data: { name: "ของหวาน" },
    });

    expect(category.sortOrder).toBe(0);

    const menuItem = await prisma.menuItem.create({
      data: {
        categoryId: category.id,
        name: "ข้าวเหนียวมะม่วง",
        priceSatang: 6500,
      },
    });

    expect(menuItem.description).toBeNull();
    expect(menuItem.imageUrl).toBeNull();
    expect(menuItem.isAvailable).toBe(true);
    expect(menuItem.sortOrder).toBe(0);
  });

  it("defaults Order status to PENDING and assigns createdAt/updatedAt", async () => {
    const order = await prisma.order.create({
      data: { customerName: "สมชาย", customerPhone: "0812345678" },
    });

    expect(order.status).toBe("PENDING");
    expect(order.createdAt).toBeInstanceOf(Date);
    expect(order.updatedAt).toBeInstanceOf(Date);
  });
});

describe("Order numbers", () => {
  it("autoincrements, stays unique per Order, and rejects duplicates", async () => {
    const first = await prisma.order.create({
      data: { customerName: "สมชาย", customerPhone: "0812345678" },
    });
    const second = await prisma.order.create({
      data: { customerName: "สมหญิง", customerPhone: "0898765432" },
    });

    expect(Number.isInteger(first.orderNumber)).toBe(true);
    expect(Number.isInteger(second.orderNumber)).toBe(true);
    expect(second.orderNumber).toBeGreaterThan(first.orderNumber);
    expect(second.id).not.toBe(first.id);

    await expect(
      prisma.order.create({
        data: {
          orderNumber: first.orderNumber,
          customerName: "ลูกค้าซ้ำ",
          customerPhone: "0800000000",
        },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});

describe("MenuItem deletion", () => {
  it("sets OrderItem.menuItemId to null while keeping the name and unit price snapshot", async () => {
    const category = await prisma.category.create({
      data: { name: "ข้าวและจานเดียว", sortOrder: 1 },
    });
    const menuItem = await prisma.menuItem.create({
      data: {
        categoryId: category.id,
        name: "ข้าวผัดกุ้ง",
        description: "ข้าวผัดกุ้งสด",
        priceSatang: 8500,
        isAvailable: true,
        sortOrder: 1,
      },
    });
    const order = await prisma.order.create({
      data: {
        customerName: "สมชาย",
        customerPhone: "0812345678",
        items: {
          create: [
            {
              menuItemId: menuItem.id,
              name: menuItem.name,
              unitPriceSatang: menuItem.priceSatang,
              quantity: 2,
            },
          ],
        },
      },
      include: { items: true },
    });
    const orderItemId = order.items[0]?.id;

    expect(orderItemId).toBeDefined();

    await prisma.menuItem.delete({ where: { id: menuItem.id } });

    const orderItem = await prisma.orderItem.findUniqueOrThrow({
      where: { id: orderItemId },
      include: { menuItem: true },
    });

    expect(orderItem.menuItemId).toBeNull();
    expect(orderItem.menuItem).toBeNull();
    expect(orderItem.orderId).toBe(order.id);
    expect(orderItem.name).toBe("ข้าวผัดกุ้ง");
    expect(orderItem.unitPriceSatang).toBe(8500);
    expect(orderItem.quantity).toBe(2);
  });
});

describe("Order deletion", () => {
  it("cascades to its OrderItems", async () => {
    const order = await prisma.order.create({
      data: {
        customerName: "สมหญิง",
        customerPhone: "0898765432",
        items: {
          create: [
            {
              name: "ชาไทยเย็น",
              unitPriceSatang: 3500,
              quantity: 1,
            },
            {
              name: "น้ำมะนาวโซดา",
              unitPriceSatang: 4000,
              quantity: 2,
            },
          ],
        },
      },
      include: { items: true },
    });
    const orderItemIds = order.items.map((item) => item.id);

    expect(orderItemIds).toHaveLength(2);

    await prisma.order.delete({ where: { id: order.id } });

    const remainingItems = await prisma.orderItem.count({
      where: { id: { in: orderItemIds } },
    });

    expect(remainingItems).toBe(0);
  });
});

describe("Category deletion", () => {
  it("is rejected while the Category still has MenuItems", async () => {
    const category = await prisma.category.create({
      data: { name: "เครื่องดื่ม", sortOrder: 3 },
    });
    const menuItem = await prisma.menuItem.create({
      data: {
        categoryId: category.id,
        name: "ชาไทยเย็น",
        priceSatang: 3500,
      },
    });

    await expect(
      prisma.category.delete({ where: { id: category.id } }),
    ).rejects.toMatchObject({ code: "P2003" });

    expect(
      await prisma.category.findUnique({ where: { id: category.id } }),
    ).not.toBeNull();
    expect(
      await prisma.menuItem.findUnique({ where: { id: menuItem.id } }),
    ).not.toBeNull();
  });
});
