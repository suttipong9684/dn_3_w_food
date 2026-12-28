import { expect, test, type Page } from "@playwright/test";
import { createTestPrismaClient } from "../database/helpers";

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
) {
  const category = await prisma.category.create({
    data: {
      name: "จานหลัก",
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

async function placeOrderThroughCustomerFlow(
  page: Page,
  {
    customerName,
    customerPhone,
    items,
  }: {
    customerName: string;
    customerPhone: string;
    items: Array<{ name: string; quantity: number }>;
  },
) {
  await page.goto("/");

  for (const item of items) {
    await addToCart(page, item.name, item.quantity);
  }

  await page.getByRole("button", { name: /เปิดตะกร้า/ }).click();

  const drawer = page.getByRole("dialog", { name: "ตะกร้าของคุณ" });

  await drawer.getByLabel("ชื่อลูกค้า").fill(customerName);
  await drawer.getByLabel("เบอร์โทรศัพท์").fill(customerPhone);
  await drawer.getByRole("button", { name: "ยืนยันการสั่งซื้อ" }).click();

  await page.waitForURL(/\/order\/[^/]+$/);

  const orderId = new URL(page.url()).pathname.split("/").pop();

  if (!orderId) {
    throw new Error("Expected an Order id after checkout.");
  }

  return orderId;
}

async function createOrderFixture({
  status,
  createdAt,
  updatedAt,
  customerName,
  customerPhone,
  items,
}: {
  status: "PENDING" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
  createdAt?: Date;
  updatedAt?: Date;
  customerName: string;
  customerPhone: string;
  items: Array<{ name: string; unitPriceSatang: number; quantity: number }>;
}) {
  return prisma.order.create({
    data: {
      status,
      createdAt,
      updatedAt,
      customerName,
      customerPhone,
      items: { create: items },
    },
  });
}

test("shows three active columns with Thai headings, placeholders, and an empty history without login", async ({
  page,
}) => {
  const response = await page.goto("/staff");

  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/staff$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "รอเริ่มทำ",
    "กำลังทำ",
    "พร้อมรับ",
    "ประวัติคำสั่งซื้อ",
  ]);

  for (const statusLabel of ["รอเริ่มทำ", "กำลังทำ", "พร้อมรับ"]) {
    const column = page.getByRole("region", { name: statusLabel });

    await expect(column).toBeVisible();
    await expect(
      column.getByText("ไม่มีคำสั่งซื้อในคอลัมน์นี้"),
    ).toBeVisible();
    await expect(column.getByRole("article")).toHaveCount(0);
  }

  const history = page.getByRole("region", { name: "ประวัติคำสั่งซื้อ" });

  await expect(
    history.getByText("ยังไม่มีประวัติคำสั่งซื้อ"),
  ).toBeVisible();
  await expect(history.getByRole("article")).toHaveCount(0);
});

test("places Orders through the Customer flow and shows them in PENDING oldest first with details", async ({
  page,
}) => {
  await seedMenu([
    { name: "ข้าวผัดกุ้ง", priceSatang: 8500 },
    { name: "ชาไทยเย็น", priceSatang: 3500 },
  ]);

  const orderAId = await placeOrderThroughCustomerFlow(page, {
    customerName: "สมชาย ใจดี",
    customerPhone: "081-234 5678",
    items: [
      { name: "ข้าวผัดกุ้ง", quantity: 2 },
      { name: "ชาไทยเย็น", quantity: 1 },
    ],
  });
  const orderBId = await placeOrderThroughCustomerFlow(page, {
    customerName: "สมหญิง รักอาหาร",
    customerPhone: "089-876-5432",
    items: [{ name: "ข้าวผัดกุ้ง", quantity: 1 }],
  });
  const orderA = await prisma.order.findUniqueOrThrow({
    where: { id: orderAId },
  });
  const orderB = await prisma.order.findUniqueOrThrow({
    where: { id: orderBId },
  });

  expect(orderA.status).toBe("PENDING");
  expect(orderB.status).toBe("PENDING");
  expect(orderA.createdAt.getTime()).toBeLessThanOrEqual(
    orderB.createdAt.getTime(),
  );

  await page.goto("/staff");

  const pending = page.getByRole("region", { name: "รอเริ่มทำ" });
  const cards = pending.getByRole("article");

  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText(`#${orderA.orderNumber}`);
  await expect(cards.nth(1)).toContainText(`#${orderB.orderNumber}`);

  const cardA = cards.nth(0);

  await expect(
    cardA.getByRole("heading", { name: `#${orderA.orderNumber}` }),
  ).toBeVisible();
  await expect(
    cardA.getByText(/ขณะนี้|[0-9]+ วินาทีที่ผ่านมา|[0-9]+ นาทีที่ผ่านมา/),
  ).toBeVisible();
  await expect(cardA).toContainText("สมชาย ใจดี");
  await expect(cardA).toContainText("0812345678");
  await expect(cardA).toContainText("ข้าวผัดกุ้ง × 2");
  await expect(cardA).toContainText("ชาไทยเย็น × 1");
  await expect(cardA).toContainText("฿205.00");

  const cardB = cards.nth(1);

  await expect(
    cardB.getByRole("heading", { name: `#${orderB.orderNumber}` }),
  ).toBeVisible();
  await expect(cardB).toContainText("สมหญิง รักอาหาร");
  await expect(cardB).toContainText("0898765432");
  await expect(cardB).toContainText("ข้าวผัดกุ้ง × 1");
  await expect(cardB).toContainText("฿85.00");

  for (const statusLabel of ["กำลังทำ", "พร้อมรับ"]) {
    await expect(
      page
        .getByRole("region", { name: statusLabel })
        .getByText("ไม่มีคำสั่งซื้อในคอลัมน์นี้"),
    ).toBeVisible();
  }

  await expect(
    page
      .getByRole("region", { name: "ประวัติคำสั่งซื้อ" })
      .getByText("ยังไม่มีประวัติคำสั่งซื้อ"),
  ).toBeVisible();
});

test("groups active Orders by Order Status oldest first and shows Thai elapsed time", async ({
  page,
}) => {
  const nowMs = Date.now();
  const secondsAgo = (seconds: number) =>
    new Date(nowMs - seconds * 1000);

  // Create newer PENDING first so orderNumber order differs from createdAt order.
  const pendingNewer = await createOrderFixture({
    status: "PENDING",
    createdAt: secondsAgo(3 * 60 + 30),
    customerName: "ลูกค้าใหม่",
    customerPhone: "0811111111",
    items: [{ name: "ข้าวผัดกุ้ง", unitPriceSatang: 8500, quantity: 1 }],
  });
  const pendingOlder = await createOrderFixture({
    status: "PENDING",
    createdAt: secondsAgo(7 * 60 + 30),
    customerName: "ลูกค้าเก่า",
    customerPhone: "0822222222",
    items: [{ name: "ชาไทยเย็น", unitPriceSatang: 3500, quantity: 2 }],
  });
  const preparingNewer = await createOrderFixture({
    status: "PREPARING",
    createdAt: secondsAgo(30 * 60 + 30),
    customerName: "ลูกค้ากำลังทำใหม่",
    customerPhone: "0833333333",
    items: [{ name: "ผัดไทยกุ้งสด", unitPriceSatang: 8500, quantity: 1 }],
  });
  const preparingOlder = await createOrderFixture({
    status: "PREPARING",
    createdAt: secondsAgo(2 * 60 * 60 + 30),
    customerName: "ลูกค้ากำลังทำเก่า",
    customerPhone: "0844444444",
    items: [{ name: "ข้าวมันไก่", unitPriceSatang: 7000, quantity: 1 }],
  });
  const ready = await createOrderFixture({
    status: "READY",
    createdAt: secondsAgo(3 * 24 * 60 * 60 + 30),
    customerName: "ลูกค้าพร้อมรับ",
    customerPhone: "0855555555",
    items: [{ name: "น้ำมะนาวโซดา", unitPriceSatang: 4000, quantity: 1 }],
  });

  expect(pendingOlder.orderNumber).toBeGreaterThan(pendingNewer.orderNumber);
  expect(preparingOlder.orderNumber).toBeGreaterThan(
    preparingNewer.orderNumber,
  );

  await page.goto("/staff");

  const pending = page.getByRole("region", { name: "รอเริ่มทำ" });
  const pendingCards = pending.getByRole("article");

  await expect(pendingCards).toHaveCount(2);
  await expect(pendingCards.nth(0)).toContainText(
    `#${pendingOlder.orderNumber}`,
  );
  await expect(pendingCards.nth(0)).toContainText("7 นาทีที่ผ่านมา");
  await expect(pendingCards.nth(1)).toContainText(
    `#${pendingNewer.orderNumber}`,
  );
  await expect(pendingCards.nth(1)).toContainText("3 นาทีที่ผ่านมา");

  const preparing = page.getByRole("region", { name: "กำลังทำ" });
  const preparingCards = preparing.getByRole("article");

  await expect(preparingCards).toHaveCount(2);
  await expect(preparingCards.nth(0)).toContainText(
    `#${preparingOlder.orderNumber}`,
  );
  await expect(preparingCards.nth(0)).toContainText("2 ชั่วโมงที่ผ่านมา");
  await expect(preparingCards.nth(1)).toContainText(
    `#${preparingNewer.orderNumber}`,
  );
  await expect(preparingCards.nth(1)).toContainText("30 นาทีที่ผ่านมา");

  const readyColumn = page.getByRole("region", { name: "พร้อมรับ" });
  const readyCards = readyColumn.getByRole("article");

  await expect(readyCards).toHaveCount(1);
  await expect(readyCards.nth(0)).toContainText(`#${ready.orderNumber}`);
  await expect(readyCards.nth(0)).toContainText("3 วันที่ผ่านมา");
});

test("shows the latest 20 COMPLETED and CANCELLED Orders in history by updatedAt descending with status, Bangkok time, and total", async ({
  page,
}) => {
  const baseUpdatedAt = new Date("2026-12-27T17:15:00.000Z");
  const terminalOrders = [];

  for (let index = 0; index < 23; index += 1) {
    const status = index % 2 === 0 ? "COMPLETED" : "CANCELLED";
    const updatedAt = new Date(
      baseUpdatedAt.getTime() - (22 - index) * 60_000,
    );
    const items =
      index === 22
        ? [
            { name: "ข้าวผัดกุ้ง", unitPriceSatang: 8500, quantity: 2 },
            { name: "ชาไทยเย็น", unitPriceSatang: 3500, quantity: 1 },
          ]
        : index === 21
          ? [{ name: "ข้าวมันไก่", unitPriceSatang: 10000, quantity: 1 }]
          : [{ name: "ข้าวผัดกุ้ง", unitPriceSatang: 8500, quantity: 1 }];

    terminalOrders.push(
      await createOrderFixture({
        status,
        updatedAt,
        customerName: `ลูกค้าประวัติ ${index}`,
        customerPhone: "0812345678",
        items,
      }),
    );
  }

  const activeOrder = await createOrderFixture({
    status: "PENDING",
    customerName: "ลูกค้าที่กำลังทำ",
    customerPhone: "0899999999",
    items: [{ name: "ข้าวผัดกุ้ง", unitPriceSatang: 8500, quantity: 1 }],
  });

  await page.goto("/staff");

  const history = page.getByRole("region", { name: "ประวัติคำสั่งซื้อ" });
  const entries = history.getByRole("article");

  await expect(entries).toHaveCount(20);
  await expect(
    history.getByText("ยังไม่มีประวัติคำสั่งซื้อ"),
  ).toHaveCount(0);

  const expectedLatest = terminalOrders.slice().reverse().slice(0, 20);

  const renderedLabels = await entries.evaluateAll((elements) =>
    elements.map((element) => element.getAttribute("aria-label")),
  );

  expect(renderedLabels).toEqual(
    expectedLatest.map(
      (order) => `ประวัติคำสั่งซื้อ #${order.orderNumber}`,
    ),
  );
  expect(renderedLabels).not.toContain(
    `ประวัติคำสั่งซื้อ #${activeOrder.orderNumber}`,
  );

  const newest = entries.nth(0);

  await expect(newest).toContainText(`#${terminalOrders[22].orderNumber}`);
  await expect(newest).toContainText("เสร็จสิ้น");
  await expect(newest).toContainText("28 ธ.ค. 2569 00:15");
  await expect(newest).toContainText("฿205.00");

  const secondNewest = entries.nth(1);

  await expect(secondNewest).toContainText(
    `#${terminalOrders[21].orderNumber}`,
  );
  await expect(secondNewest).toContainText("ยกเลิก");
  await expect(secondNewest).toContainText("28 ธ.ค. 2569 00:14");
  await expect(secondNewest).toContainText("฿100.00");

  const twentieth = entries.nth(19);

  await expect(twentieth).toContainText(`#${terminalOrders[3].orderNumber}`);
  await expect(twentieth).toContainText("ยกเลิก");
  await expect(twentieth).toContainText("27 ธ.ค. 2569 23:56");
  await expect(twentieth).toContainText("฿85.00");
});

test("refreshes an open Staff board within the polling interval to show a new Order and a status change without reloading", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);

  await seedMenu([{ name: "ข้าวผัดกุ้ง", priceSatang: 8500 }]);

  let documentRequests = 0;

  page.on("request", (request) => {
    if (request.resourceType() === "document") {
      documentRequests += 1;
    }
  });

  await page.goto("/staff");

  const pending = page.getByRole("region", { name: "รอเริ่มทำ" });

  await expect(
    pending.getByText("ไม่มีคำสั่งซื้อในคอลัมน์นี้"),
  ).toBeVisible();
  expect(documentRequests).toBe(1);

  const customerContext = await browser.newContext();
  const customerPage = await customerContext.newPage();
  const orderId = await placeOrderThroughCustomerFlow(customerPage, {
    customerName: "ลูกค้าใหม่",
    customerPhone: "0812345678",
    items: [{ name: "ข้าวผัดกุ้ง", quantity: 1 }],
  });
  const order = await prisma.order.findUniqueOrThrow({
    where: { id: orderId },
  });

  const newCard = pending
    .getByRole("article")
    .filter({ hasText: `#${order.orderNumber}` });

  await expect(newCard).toBeVisible({ timeout: 15_000 });
  await expect(newCard).toContainText("ลูกค้าใหม่");
  await expect(newCard).toContainText("ข้าวผัดกุ้ง × 1");
  await expect(newCard).toContainText("฿85.00");
  expect(documentRequests).toBe(1);

  await prisma.order.update({
    where: { id: orderId },
    data: { status: "PREPARING" },
  });

  const preparing = page.getByRole("region", { name: "กำลังทำ" });
  const movedCard = preparing
    .getByRole("article")
    .filter({ hasText: `#${order.orderNumber}` });

  await expect(movedCard).toBeVisible({ timeout: 15_000 });
  await expect(preparing.getByRole("article")).toHaveCount(1);
  await expect(pending.getByRole("article")).toHaveCount(0);
  expect(documentRequests).toBe(1);

  await customerContext.close();
});
