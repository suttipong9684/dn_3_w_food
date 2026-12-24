import { expect, test, type Page } from "@playwright/test";
import { createTestPrismaClient } from "../database/helpers";

const CART_STORAGE_KEY = "dn-workshop.cart.v1";
const prisma = createTestPrismaClient();

test.beforeEach(async () => {
  await prisma.$transaction([
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.menuItem.deleteMany(),
    prisma.category.deleteMany(),
  ]);
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

async function seedMenu(
  items: Array<{ name: string; priceSatang: number; isAvailable?: boolean }>,
  categoryName = "จานหลัก",
) {
  const category = await prisma.category.create({
    data: {
      name: categoryName,
      sortOrder: 1,
      menuItems: {
        create: items.map((item, index) => ({
          name: item.name,
          priceSatang: item.priceSatang,
          isAvailable: item.isAvailable ?? true,
          sortOrder: index + 1,
        })),
      },
    },
    include: { menuItems: true },
  });

  return category.menuItems;
}

function menuItemCard(page: Page, name: string) {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name }) });
}

test("adds an available MenuItem to the Cart and increments it when added again", async ({
  page,
}) => {
  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  await page.goto("/");

  const card = menuItemCard(page, "ข้าวผัดกุ้ง");
  const addButton = card.getByRole("button", { name: "เพิ่มลงตะกร้า" });
  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await expect(addButton).toBeEnabled();
  await expect(cartButton).toContainText("0");

  await addButton.click();
  await expect(cartButton).toContainText("1");

  await addButton.click();
  await expect(cartButton).toContainText("2");

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });
  await expect(drawer).toBeVisible();

  const line = drawer
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });
  await expect(line).toBeVisible();
  await expect(line).toContainText("฿85.00");
  await expect(line.getByLabel("จำนวน ข้าวผัดกุ้ง", { exact: true })).toHaveText("2");
  await expect(line).toContainText("฿170.00");
  await expect(drawer).toContainText("ยอดรวมตะกร้า");
  await expect(drawer).toContainText("฿170.00");
});

test("supports multiple Cart lines with quantity controls and correct totals in baht", async ({
  page,
}) => {
  await seedMenu([
    { name: "ข้าวผัดกุ้ง", priceSatang: 8500 },
    { name: "ชาไทยเย็น", priceSatang: 3500 },
  ]);

  await page.goto("/");

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await menuItemCard(page, "ข้าวผัดกุ้ง")
    .getByRole("button", { name: "เพิ่มลงตะกร้า" })
    .click();
  await menuItemCard(page, "ชาไทยเย็น")
    .getByRole("button", { name: "เพิ่มลงตะกร้า" })
    .click();
  await expect(cartButton).toContainText("2");

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });
  const riceLine = drawer
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });
  const teaLine = drawer
    .getByRole("listitem")
    .filter({ hasText: "ชาไทยเย็น" });

  await expect(drawer.getByRole("listitem")).toHaveCount(2);
  await expect(teaLine.getByLabel("จำนวน ชาไทยเย็น", { exact: true })).toHaveText("1");
  await expect(drawer).toContainText("฿120.00");

  await riceLine
    .getByRole("button", { name: "เพิ่มจำนวน ข้าวผัดกุ้ง" })
    .click();
  await expect(riceLine.getByLabel("จำนวน ข้าวผัดกุ้ง", { exact: true })).toHaveText("2");
  await expect(riceLine).toContainText("฿170.00");
  await expect(drawer).toContainText("฿205.00");
  await expect(cartButton).toContainText("3");

  await riceLine
    .getByRole("button", { name: "ลดจำนวน ข้าวผัดกุ้ง" })
    .click();
  await expect(riceLine.getByLabel("จำนวน ข้าวผัดกุ้ง", { exact: true })).toHaveText("1");
  await expect(drawer).toContainText("฿120.00");
  await expect(cartButton).toContainText("2");
});

test("removes a line when decrementing from one or using remove, and shows a Thai empty state", async ({
  page,
}) => {
  await seedMenu([
    { name: "ข้าวผัดกุ้ง", priceSatang: 8500 },
    { name: "ชาไทยเย็น", priceSatang: 3500 },
  ]);

  await page.goto("/");

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

  await expect(drawer.getByText("ตะกร้าของคุณยังว่างอยู่")).toBeVisible();
  await expect(drawer.getByRole("listitem")).toHaveCount(0);

  await drawer.getByRole("button", { name: "ปิด" }).click();
  await expect(drawer).toBeHidden();

  await menuItemCard(page, "ข้าวผัดกุ้ง")
    .getByRole("button", { name: "เพิ่มลงตะกร้า" })
    .click();
  await menuItemCard(page, "ชาไทยเย็น")
    .getByRole("button", { name: "เพิ่มลงตะกร้า" })
    .click();
  await cartButton.click();

  const riceLine = drawer
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });
  const teaLine = drawer
    .getByRole("listitem")
    .filter({ hasText: "ชาไทยเย็น" });

  await riceLine
    .getByRole("button", { name: "ลดจำนวน ข้าวผัดกุ้ง" })
    .click();
  await expect(drawer.getByRole("listitem")).toHaveCount(1);
  await expect(riceLine).toHaveCount(0);
  await expect(drawer).toContainText("ยอดรวมตะกร้า");
  await expect(drawer).toContainText("฿35.00");
  await expect(cartButton).toContainText("1");

  await teaLine
    .getByRole("button", { name: "ลบ ชาไทยเย็น ออกจากตะกร้า" })
    .click();
  await expect(drawer.getByRole("listitem")).toHaveCount(0);
  await expect(drawer.getByText("ตะกร้าของคุณยังว่างอยู่")).toBeVisible();
  await expect(drawer).not.toContainText("ยอดรวมตะกร้า");
  await expect(cartButton).toContainText("0");
});

test("does not allow adding a sold-out MenuItem to the Cart", async ({
  page,
}) => {
  await seedMenu([
    { name: "ข้าวผัดกุ้ง", priceSatang: 8500, isAvailable: true },
    {
      name: "ก๋วยเตี๋ยวเรือเนื้อวัว",
      priceSatang: 7500,
      isAvailable: false,
    },
  ]);

  await page.goto("/");

  const soldOutCard = menuItemCard(page, "ก๋วยเตี๋ยวเรือเนื้อวัว");
  const soldOutButton = soldOutCard.getByRole("button", {
    name: "เพิ่มลงตะกร้า",
  });

  await expect(soldOutButton).toBeDisabled();
  await expect(soldOutCard.getByText("หมด", { exact: true })).toBeVisible();

  await soldOutButton.evaluate((element) =>
    (element as HTMLButtonElement).click(),
  );

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await expect(cartButton).toContainText("0");

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

  await expect(drawer.getByText("ตะกร้าของคุณยังว่างอยู่")).toBeVisible();
});

test("persists the Cart in localStorage with only MenuItem ids and quantities, survives reload, and makes no server calls", async ({
  page,
}) => {
  const [item] = await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  expect(item).toBeDefined();

  await page.goto("/");

  const card = menuItemCard(page, "ข้าวผัดกุ้ง");
  const addButton = card.getByRole("button", { name: "เพิ่มลงตะกร้า" });
  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await expect(addButton).toBeEnabled();

  const serverCalls: string[] = [];

  page.on("request", (request) => {
    const resourceType = request.resourceType();

    if (
      resourceType === "fetch" ||
      resourceType === "xhr" ||
      resourceType === "document"
    ) {
      serverCalls.push(`${request.method()} ${request.url()}`);
    }
  });

  await addButton.click();
  await addButton.click();
  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("listitem")).toHaveCount(1);

  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    CART_STORAGE_KEY,
  );

  expect(stored).not.toBeNull();
  expect(JSON.parse(stored ?? "null")).toEqual([
    { menuItemId: item?.id, quantity: 2 },
  ]);
  expect(stored).not.toContain("ข้าวผัดกุ้ง");
  expect(stored).not.toContain("8500");
  expect(stored).not.toContain("price");
  expect(stored).not.toContain("name");
  expect(stored).not.toContain("available");
  expect(serverCalls).toEqual([]);

  await page.reload();

  await expect(cartButton).toContainText("2");

  await cartButton.click();

  const reloadedDrawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });
  const line = reloadedDrawer
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });

  await expect(line).toBeVisible();
  await expect(
    line.getByLabel("จำนวน ข้าวผัดกุ้ง", { exact: true }),
  ).toHaveText("2");
  await expect(reloadedDrawer).toContainText("฿170.00");
});

test("merges duplicate stored lines, drops malformed entries, and removes lines for missing MenuItems", async ({
  page,
}) => {
  const items = await seedMenu([
    { name: "ข้าวผัดกุ้ง", priceSatang: 8500 },
    { name: "ชาไทยเย็น", priceSatang: 3500 },
  ]);
  const rice = items.find((item) => item.name === "ข้าวผัดกุ้ง");
  const tea = items.find((item) => item.name === "ชาไทยเย็น");

  expect(rice).toBeDefined();
  expect(tea).toBeDefined();

  await page.goto("/");

  const rawStored = [
    {
      menuItemId: rice?.id,
      quantity: 2,
      name: "ข้าวผัดกุ้ง",
      unitPriceSatang: 8500,
    },
    null,
    { menuItemId: 42, quantity: 1 },
    { menuItemId: tea?.id, quantity: 0 },
    { menuItemId: tea?.id, quantity: 1.5 },
    { menuItemId: tea?.id, quantity: 3 },
    { menuItemId: rice?.id, quantity: 4, priceSatang: 1 },
    { menuItemId: "missing-menu-item-id", quantity: 5 },
    { menuItemId: tea?.id, quantity: "2" },
    "garbage",
  ];

  await page.evaluate(
    ({ key, value }) => window.localStorage.setItem(key, value),
    { key: CART_STORAGE_KEY, value: JSON.stringify(rawStored) },
  );

  await page.reload();

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await expect(cartButton).toContainText("9");

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });
  const riceLine = drawer
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });
  const teaLine = drawer
    .getByRole("listitem")
    .filter({ hasText: "ชาไทยเย็น" });

  await expect(drawer.getByRole("listitem")).toHaveCount(2);
  await expect(
    riceLine.getByLabel("จำนวน ข้าวผัดกุ้ง", { exact: true }),
  ).toHaveText("6");
  await expect(riceLine).toContainText("฿510.00");
  await expect(
    teaLine.getByLabel("จำนวน ชาไทยเย็น", { exact: true }),
  ).toHaveText("3");
  await expect(teaLine).toContainText("฿105.00");
  await expect(drawer).toContainText("฿615.00");
  await expect(drawer).not.toContainText("missing-menu-item-id");

  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    CART_STORAGE_KEY,
  );

  expect(JSON.parse(stored ?? "null")).toEqual([
    { menuItemId: rice?.id, quantity: 6 },
    { menuItemId: tea?.id, quantity: 3 },
  ]);
});

test("ignores malformed stored Cart data and shows an empty Cart", async ({
  page,
}) => {
  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  await page.goto("/");

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  for (const malformed of ["{not-valid-json", '{"lines":[]}']) {
    await page.evaluate(
      ({ key, value }) => window.localStorage.setItem(key, value),
      { key: CART_STORAGE_KEY, value: malformed },
    );
    await page.reload();
    await expect(cartButton).toContainText("0");
    await cartButton.click();

    const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

    await expect(
      drawer.getByText("ตะกร้าของคุณยังว่างอยู่"),
    ).toBeVisible();
    await expect(drawer.getByRole("listitem")).toHaveCount(0);

    const stored = await page.evaluate(
      (key) => window.localStorage.getItem(key),
      CART_STORAGE_KEY,
    );

    expect(stored).toBe("[]");
    await drawer.getByRole("button", { name: "ปิด" }).click();
  }
});

test("drops stale Cart lines when the Menu is empty", async ({ page }) => {
  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  await page.goto("/");

  await menuItemCard(page, "ข้าวผัดกุ้ง")
    .getByRole("button", { name: "เพิ่มลงตะกร้า" })
    .click();

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await expect(cartButton).toContainText("1");

  await prisma.$transaction([
    prisma.menuItem.deleteMany(),
    prisma.category.deleteMany(),
  ]);

  await page.reload();

  await expect(cartButton).toContainText("0");

  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    CART_STORAGE_KEY,
  );

  expect(stored).toBe("[]");

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

  await expect(drawer.getByText("ตะกร้าของคุณยังว่างอยู่")).toBeVisible();
});

test("resolves Cart names and prices from the current Menu data instead of browser snapshots", async ({
  page,
}) => {
  const [item] = await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  expect(item).toBeDefined();

  await page.goto("/");

  const addButton = menuItemCard(page, "ข้าวผัดกุ้ง").getByRole("button", {
    name: "เพิ่มลงตะกร้า",
  });

  await addButton.click();
  await addButton.click();

  const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

  await expect(cartButton).toContainText("2");

  await prisma.menuItem.update({
    where: { id: item?.id },
    data: { name: "ข้าวผัดปู", priceSatang: 12000 },
  });

  await page.reload();

  await expect(
    page.getByRole("heading", { level: 3, name: "ข้าวผัดปู" }),
  ).toBeVisible();
  await expect(cartButton).toContainText("2");

  await cartButton.click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });
  const line = drawer.getByRole("listitem").filter({ hasText: "ข้าวผัดปู" });

  await expect(line).toBeVisible();
  await expect(drawer).not.toContainText("ข้าวผัดกุ้ง");
  await expect(line).toContainText("฿120.00");
  await expect(line).toContainText("฿240.00");
  await expect(drawer).toContainText("฿240.00");

  const stored = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    CART_STORAGE_KEY,
  );

  expect(JSON.parse(stored ?? "null")).toEqual([
    { menuItemId: item?.id, quantity: 2 },
  ]);
  expect(stored).not.toContain("ข้าวผัดปู");
  expect(stored).not.toContain("12000");
});

test.describe("mobile viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Cart drawer and quantity controls are usable on a mobile viewport", async ({
    page,
  }) => {
    await seedMenu([
      { name: "ข้าวผัดกุ้ง", priceSatang: 8500 },
      { name: "ชาไทยเย็น", priceSatang: 3500 },
    ]);

    await page.goto("/");

    const addRice = menuItemCard(page, "ข้าวผัดกุ้ง").getByRole("button", {
      name: "เพิ่มลงตะกร้า",
    });

    await addRice.click();
    await menuItemCard(page, "ชาไทยเย็น")
      .getByRole("button", { name: "เพิ่มลงตะกร้า" })
      .click();

    const cartButton = page.getByRole("button", { name: /เปิดตะกร้า/ });

    await cartButton.click();

    const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

    await expect(drawer).toBeVisible();

    const line = drawer
      .getByRole("listitem")
      .filter({ hasText: "ข้าวผัดกุ้ง" });

    await expect(line).toBeVisible();

    await line
      .getByRole("button", { name: "เพิ่มจำนวน ข้าวผัดกุ้ง" })
      .click();
    await expect(
      line.getByLabel("จำนวน ข้าวผัดกุ้ง", { exact: true }),
    ).toHaveText("2");
    await expect(drawer).toContainText("฿205.00");

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );

    expect(hasHorizontalOverflow).toBe(false);

    const drawerBox = await drawer.boundingBox();

    expect(drawerBox).not.toBeNull();
    expect(drawerBox?.width ?? 0).toBeLessThanOrEqual(390);

    await drawer.getByRole("button", { name: "ปิด" }).click();
    await expect(drawer).toBeHidden();
  });
});
