import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createTestPrismaClient, runSeedScript } from "./helpers";

const prisma = createTestPrismaClient();

type SeededMenuState = Array<{
  name: string;
  sortOrder: number;
  menuItems: Array<{
    name: string;
    description: string | null;
    priceSatang: number;
    imageUrl: string | null;
    isAvailable: boolean;
    sortOrder: number;
  }>;
}>;

async function readMenuState(): Promise<SeededMenuState> {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      menuItems: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
    },
  });

  return categories.map((category) => ({
    name: category.name,
    sortOrder: category.sortOrder,
    menuItems: category.menuItems.map((menuItem) => ({
      name: menuItem.name,
      description: menuItem.description,
      priceSatang: menuItem.priceSatang,
      imageUrl: menuItem.imageUrl,
      isAvailable: menuItem.isAvailable,
      sortOrder: menuItem.sortOrder,
    })),
  }));
}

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

describe("Thai sample Menu seed", () => {
  it("inserts 3 Categories and 8-10 Thai MenuItems with one unavailable and no images", async () => {
    const result = runSeedScript();

    expect(result.status, result.stderr).toBe(0);

    const state = await readMenuState();
    const menuItems = state.flatMap((category) => category.menuItems);

    expect(state).toHaveLength(3);
    expect(menuItems.length).toBeGreaterThanOrEqual(8);
    expect(menuItems.length).toBeLessThanOrEqual(10);
    expect(menuItems.filter((menuItem) => !menuItem.isAvailable)).toHaveLength(
      1,
    );
    expect(
      menuItems.filter((menuItem) => menuItem.imageUrl === null),
    ).toHaveLength(menuItems.length);
    expect(
      menuItems.filter((menuItem) => /[\u0E00-\u0E7F]/.test(menuItem.name))
        .length,
    ).toBeGreaterThanOrEqual(8);
    expect(new Set(state.map((category) => category.name)).size).toBe(
      state.length,
    );
    expect(new Set(menuItems.map((menuItem) => menuItem.name)).size).toBe(
      menuItems.length,
    );

    for (const menuItem of menuItems) {
      expect(Number.isInteger(menuItem.priceSatang)).toBe(true);
      expect(menuItem.priceSatang).toBeGreaterThan(0);
    }
  });

  it("is deterministic and resets application data when run twice", async () => {
    const firstResult = runSeedScript();

    expect(firstResult.status, firstResult.stderr).toBe(0);

    const firstState = await readMenuState();
    const firstMenuItemCount = firstState.flatMap(
      (category) => category.menuItems,
    ).length;

    const category = await prisma.category.findFirstOrThrow({
      include: { menuItems: { take: 1 } },
    });
    const menuItem = category.menuItems[0];

    expect(menuItem).toBeDefined();

    await prisma.order.create({
      data: {
        customerName: "ลูกค้าเดิม",
        customerPhone: "0812345678",
        items: {
          create: [
            {
              menuItemId: menuItem?.id,
              name: menuItem?.name ?? "รายการเดิม",
              unitPriceSatang: menuItem?.priceSatang ?? 1000,
              quantity: 1,
            },
          ],
        },
      },
    });
    await prisma.category.create({
      data: { name: "หมวดหมู่ชั่วคราว", sortOrder: 99 },
    });

    const secondResult = runSeedScript();

    expect(secondResult.status, secondResult.stderr).toBe(0);

    const secondState = await readMenuState();

    expect(secondState).toEqual(firstState);
    expect(await prisma.category.count()).toBe(3);
    expect(await prisma.menuItem.count()).toBe(firstMenuItemCount);
    expect(await prisma.order.count()).toBe(0);
    expect(await prisma.orderItem.count()).toBe(0);
  });

  it("exits non-zero when the database cannot be reached", () => {
    const result = runSeedScript({
      DATABASE_URL:
        "postgresql://dn_workshop:dn_workshop@127.0.0.1:5433/dn_workshop_missing?schema=public",
    });

    expect(result.status).not.toBe(0);
  });
});
