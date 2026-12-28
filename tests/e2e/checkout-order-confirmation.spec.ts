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

async function addToCart(page: Page, name: string, times = 1) {
  const addButton = menuItemCard(page, name).getByRole("button", {
    name: "เพิ่มลงตะกร้า",
  });

  for (let index = 0; index < times; index += 1) {
    await addButton.click();
  }
}

async function openCart(page: Page) {
  await page.getByRole("button", { name: /เปิดตะกร้า/ }).click();
  return page.getByRole("dialog", { name: "ตะกร้าของคุณ" });
}

async function fillCheckout(
  page: Page,
  customerName: string,
  customerPhone: string,
) {
  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

  await drawer.getByLabel("ชื่อลูกค้า").fill(customerName);
  await drawer.getByLabel("เบอร์โทรศัพท์").fill(customerPhone);
  await drawer.getByRole("button", { name: "ยืนยันการสั่งซื้อ" }).click();
}

test("places an Order from the Cart, clears the Cart, and shows the confirmation with persisted snapshots", async ({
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

  await addToCart(page, "ข้าวผัดกุ้ง", 2);
  await addToCart(page, "ชาไทยเย็น");

  // Attempt to smuggle client-side prices or names through Cart storage.
  await page.evaluate(
    ({ key, raw }) => {
      const parsed = JSON.parse(raw);

      for (const line of parsed) {
        line.name = "ข้อมูลปลอม";
        line.priceSatang = 1;
        line.unitPriceSatang = 1;
        line.expectedUnitPriceSatang = 1;
      }

      window.localStorage.setItem(key, JSON.stringify(parsed));
    },
    { key: CART_STORAGE_KEY, raw: JSON.stringify([
      { menuItemId: rice?.id, quantity: 2 },
      { menuItemId: tea?.id, quantity: 1 },
    ]) },
  );
  await page.reload();

  await expect(page.getByRole("button", { name: /เปิดตะกร้า/ })).toContainText(
    "3",
  );

  await openCart(page);

  await fillCheckout(page, "  สมชาย ใจดี  ", "081-234 5678");

  await page.waitForURL(/\/order\/[^/]+$/);

  const orderId = new URL(page.url()).pathname.split("/").pop();

  expect(orderId).toBeTruthy();

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  expect(order).not.toBeNull();
  expect(order?.customerName).toBe("สมชาย ใจดี");
  expect(order?.customerPhone).toBe("0812345678");
  expect(order?.status).toBe("PENDING");
  expect(order?.items).toHaveLength(2);

  const storedRice = order?.items.find((item) => item.name === "ข้าวผัดกุ้ง");
  const storedTea = order?.items.find((item) => item.name === "ชาไทยเย็น");

  expect(storedRice).toMatchObject({
    menuItemId: rice?.id,
    name: "ข้าวผัดกุ้ง",
    unitPriceSatang: 8500,
    quantity: 2,
  });
  expect(storedTea).toMatchObject({
    menuItemId: tea?.id,
    name: "ชาไทยเย็น",
    unitPriceSatang: 3500,
    quantity: 1,
  });
  expect(order?.items.some((item) => item.name === "ข้อมูลปลอม")).toBe(false);

  expect(await prisma.order.count()).toBe(1);
  expect(await prisma.orderItem.count()).toBe(2);

  expect(
    await page.evaluate((key) => window.localStorage.getItem(key), CART_STORAGE_KEY),
  ).toBe("[]");

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "ยืนยันคำสั่งซื้อ",
  );
  await expect(page.getByText(`#${order?.orderNumber}`)).toBeVisible();
  await expect(page.getByText("รอเริ่มทำ")).toBeVisible();
  await expect(page.getByText("สมชาย ใจดี")).toBeVisible();

  const riceLine = page
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });
  const teaLine = page.getByRole("listitem").filter({ hasText: "ชาไทยเย็น" });

  await expect(riceLine).toContainText("จำนวน 2");
  await expect(riceLine).toContainText("฿85.00");
  await expect(teaLine).toContainText("จำนวน 1");
  await expect(teaLine).toContainText("฿35.00");
  await expect(page.getByText("฿205.00")).toBeVisible();
  await expect(page.getByText(/ชำระเงินที่เคาน์เตอร์/)).toBeVisible();
});

test("rejects an empty or too-long Customer name with Thai messages and creates no Order", async ({
  page,
}) => {
  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  await page.goto("/");
  await addToCart(page, "ข้าวผัดกุ้ง");

  const drawer = await openCart(page);

  await fillCheckout(page, "   ", "0812345678");

  await expect(drawer.getByRole("alert")).toHaveText("กรุณากรอกชื่อลูกค้า");
  expect(await prisma.order.count()).toBe(0);
  await expect(drawer.getByRole("listitem")).toHaveCount(1);
  await expect(page).toHaveURL("/");

  await fillCheckout(page, "ก".repeat(101), "0812345678");

  await expect(drawer.getByRole("alert")).toHaveText(
    "ชื่อลูกค้าต้องไม่เกิน 100 ตัวอักษร",
  );
  expect(await prisma.order.count()).toBe(0);
  expect(await prisma.orderItem.count()).toBe(0);
  await expect(drawer.getByRole("listitem")).toHaveCount(1);
});

test("rejects an invalid Customer phone number with Thai messages and creates no Order", async ({
  page,
}) => {
  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  await page.goto("/");
  await addToCart(page, "ข้าวผัดกุ้ง");

  const drawer = await openCart(page);

  await fillCheckout(page, "สมชาย ใจดี", "");
  await expect(drawer.getByRole("alert")).toHaveText("กรุณากรอกเบอร์โทรศัพท์");
  expect(await prisma.order.count()).toBe(0);

  for (const invalidPhone of [
    "081-abc-5678",
    "12345678",
    "081234567890",
    "081+234+5678",
  ]) {
    await fillCheckout(page, "สมชาย ใจดี", invalidPhone);
    await expect(drawer.getByRole("alert")).toHaveText(
      "กรุณากรอกเบอร์โทรศัพท์เป็นตัวเลข 9-10 หลัก",
    );
    expect(await prisma.order.count()).toBe(0);
  }

  await expect(drawer.getByRole("listitem")).toHaveCount(1);
});

test("rejects submitting an empty Cart with a Thai message and creates no Order", async ({
  page,
}) => {
  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  await page.goto("/");

  const drawer = await openCart(page);

  await expect(
    drawer.getByText("ตะกร้าของคุณยังว่างอยู่"),
  ).toBeVisible();
  await expect(
    drawer.getByRole("button", { name: "ยืนยันการสั่งซื้อ" }),
  ).toBeEnabled();

  await fillCheckout(page, "สมชาย ใจดี", "0812345678");

  await expect(drawer.getByRole("alert")).toHaveText(
    "ตะกร้าของคุณยังว่างอยู่ กรุณาเพิ่มเมนูก่อนสั่งซื้อ",
  );
  expect(await prisma.order.count()).toBe(0);
  expect(await prisma.orderItem.count()).toBe(0);
  await expect(page).toHaveURL("/");
  await expect(drawer).toBeVisible();
});

test("rejects the whole Order when a MenuItem sells out, keeps the Cart, refreshes availability, and creates no Order", async ({
  page,
}) => {
  const items = await seedMenu([
    { name: "ข้าวผัดกุ้ง", priceSatang: 8500 },
    { name: "ชาไทยเย็น", priceSatang: 3500 },
  ]);
  const rice = items.find((item) => item.name === "ข้าวผัดกุ้ง");

  expect(rice).toBeDefined();

  await page.goto("/");
  await addToCart(page, "ข้าวผัดกุ้ง", 2);
  await addToCart(page, "ชาไทยเย็น");

  const drawer = await openCart(page);

  await prisma.menuItem.update({
    where: { id: rice?.id },
    data: { isAvailable: false },
  });

  await fillCheckout(page, "สมชาย ใจดี", "0812345678");

  await expect(drawer.getByRole("alert")).toHaveText(
    'เมนู "ข้าวผัดกุ้ง" หมดแล้ว กรุณาลบออกจากตะกร้า',
  );
  expect(await prisma.order.count()).toBe(0);
  expect(await prisma.orderItem.count()).toBe(0);
  await expect(drawer.getByRole("listitem")).toHaveCount(2);
  expect(
    JSON.parse(
      (await page.evaluate(
        (key) => window.localStorage.getItem(key),
        CART_STORAGE_KEY,
      )) ?? "null",
    ),
  ).toEqual([
    { menuItemId: rice?.id, quantity: 2 },
    { menuItemId: items.find((item) => item.name === "ชาไทยเย็น")?.id, quantity: 1 },
  ]);

  await drawer.getByRole("button", { name: "ปิด" }).click();
  await expect(drawer).toBeHidden();

  await expect(
    menuItemCard(page, "ข้าวผัดกุ้ง").getByText("หมด", { exact: true }),
  ).toBeVisible();
  await expect(
    menuItemCard(page, "ข้าวผัดกุ้ง").getByRole("button", {
      name: "เพิ่มลงตะกร้า",
    }),
  ).toBeDisabled();
  await expect(
    menuItemCard(page, "ชาไทยเย็น").getByRole("button", {
      name: "เพิ่มลงตะกร้า",
    }),
  ).toBeEnabled();
  await expect(
    menuItemCard(page, "ชาไทยเย็น").getByText("หมด", { exact: true }),
  ).toHaveCount(0);
});

test("rejects an Order when a MenuItem price changes, refreshes the Cart price, and allows resubmission with the current price", async ({
  page,
}) => {
  const [item] = await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  expect(item).toBeDefined();

  await page.goto("/");
  await addToCart(page, "ข้าวผัดกุ้ง", 2);

  const drawer = await openCart(page);

  await prisma.menuItem.update({
    where: { id: item?.id },
    data: { priceSatang: 12000 },
  });

  await fillCheckout(page, "สมชาย ใจดี", "081-234-5678");

  await expect(drawer.getByRole("alert")).toHaveText(
    'ราคาของ "ข้าวผัดกุ้ง" มีการเปลี่ยนแปลง กรุณาตรวจสอบราคาใหม่',
  );
  expect(await prisma.order.count()).toBe(0);
  expect(await prisma.orderItem.count()).toBe(0);

  const line = drawer
    .getByRole("listitem")
    .filter({ hasText: "ข้าวผัดกุ้ง" });

  await expect(line).toHaveCount(1);
  await expect(line).toContainText("฿120.00");
  await expect(line).toContainText("฿240.00");
  await expect(drawer).toContainText("฿240.00");
  await expect(menuItemCard(page, "ข้าวผัดกุ้ง")).toContainText("฿120.00");

  await expect(page.getByRole("button", { name: /เปิดตะกร้า/ })).toContainText(
    "2",
  );

  await drawer.getByRole("button", { name: "ยืนยันการสั่งซื้อ" }).click();

  await page.waitForURL(/\/order\/[^/]+$/);

  const orderId = new URL(page.url()).pathname.split("/").pop();
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });

  expect(order?.items).toHaveLength(1);
  expect(order?.items[0]).toMatchObject({
    menuItemId: item?.id,
    name: "ข้าวผัดกุ้ง",
    unitPriceSatang: 12000,
    quantity: 2,
  });
  expect(await prisma.order.count()).toBe(1);
  expect(
    await page.evaluate((key) => window.localStorage.getItem(key), CART_STORAGE_KEY),
  ).toBe("[]");
  await expect(page.getByText("฿240.00")).toBeVisible();
});

test("rejects an Order when a Cart line no longer exists in the Menu, creates no Order, and refreshes the Cart", async ({
  page,
}) => {
  const [item] = await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  expect(item).toBeDefined();

  await page.goto("/");
  await addToCart(page, "ข้าวผัดกุ้ง");

  const drawer = await openCart(page);

  await prisma.menuItem.delete({ where: { id: item?.id } });

  await fillCheckout(page, "สมชาย ใจดี", "0812345678");

  await expect(drawer.getByRole("alert")).toHaveText(
    "ไม่พบเมนูบางรายการในตะกร้า กรุณารีเฟรชหน้าเมนู",
  );
  expect(await prisma.order.count()).toBe(0);
  expect(await prisma.orderItem.count()).toBe(0);
  await expect(
    drawer.getByText("ตะกร้าของคุณยังว่างอยู่"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /เปิดตะกร้า/ })).toContainText(
    "0",
  );
  expect(
    await page.evaluate((key) => window.localStorage.getItem(key), CART_STORAGE_KEY),
  ).toBe("[]");
});

test("renders the current Order Status on each request and keeps OrderItem snapshots", async ({
  page,
}) => {
  const [item] = await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  expect(item).toBeDefined();

  const order = await prisma.order.create({
    data: {
      customerName: "สมหญิง รักอาหาร",
      customerPhone: "0898765432",
      items: {
        create: [
          {
            menuItemId: item?.id,
            name: "ข้าวผัดกุ้ง",
            unitPriceSatang: 8500,
            quantity: 2,
          },
        ],
      },
    },
    include: { items: true },
  });

  const response = await page.goto(`/order/${order.id}`);

  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "ยืนยันคำสั่งซื้อ",
  );
  await expect(page.getByText(`#${order.orderNumber}`)).toBeVisible();
  await expect(page.getByText("รอเริ่มทำ")).toBeVisible();
  await expect(page.getByText("สมหญิง รักอาหาร")).toBeVisible();

  const line = page.getByRole("listitem").filter({ hasText: "ข้าวผัดกุ้ง" });

  await expect(line).toContainText("จำนวน 2");
  await expect(line).toContainText("฿85.00");
  await expect(page.getByText("฿170.00")).toBeVisible();
  await expect(page.getByText(/ชำระเงินที่เคาน์เตอร์/)).toBeVisible();

  await prisma.order.update({
    where: { id: order.id },
    data: { status: "READY" },
  });

  await page.reload();

  await expect(page.getByText("พร้อมรับ")).toBeVisible();
  await expect(page.getByText("รอเริ่มทำ")).toHaveCount(0);

  await prisma.menuItem.update({
    where: { id: item?.id },
    data: { name: "ข้าวผัดปู", priceSatang: 12000 },
  });

  await page.reload();

  await expect(page.getByText("พร้อมรับ")).toBeVisible();
  await expect(line).toContainText("ข้าวผัดกุ้ง");
  await expect(line).toContainText("฿85.00");
  await expect(page.getByText("฿170.00")).toBeVisible();
  await expect(page.getByText("ข้าวผัดปู")).toHaveCount(0);
  await expect(page.getByText("฿120.00")).toHaveCount(0);
});

test("returns 404 with a Thai not-found page for an unknown Order id", async ({
  page,
}) => {
  const response = await page.goto("/order/unknown-order-id");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "ไม่พบหน้าที่คุณต้องการ",
  );
});
