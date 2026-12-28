import { expect, test, type Page, type Route } from "@playwright/test";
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

async function createOrderFixture({
  status,
  customerName,
  customerPhone,
  createdAt,
  updatedAt,
}: {
  status: "PENDING" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
  customerName: string;
  customerPhone: string;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return prisma.order.create({
    data: {
      status,
      customerName,
      customerPhone,
      createdAt,
      updatedAt,
      items: {
        create: [
          {
            name: "ข้าวผัดกุ้ง",
            unitPriceSatang: 8500,
            quantity: 1,
          },
        ],
      },
    },
  });
}

function orderCard(page: Page, orderNumber: number) {
  return page.getByRole("article", { name: `คำสั่งซื้อ #${orderNumber}` });
}

function orderStatusValue(page: Page) {
  return page
    .locator("dt", { hasText: "สถานะคำสั่งซื้อ" })
    .locator("xpath=..")
    .locator("dd");
}

async function holdNextServerAction(page: Page) {
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  let release!: () => void;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  let held = false;

  const handler = async (route: Route) => {
    if (!held && route.request().method() === "POST") {
      held = true;
      markStarted();
      await released;
    }

    await route.continue();
  };

  await page.route("**/staff", handler);

  return {
    started,
    release: () => release(),
    dispose: () => page.unroute("**/staff", handler),
  };
}

function column(page: Page, status: "PENDING" | "PREPARING" | "READY") {
  const label = {
    PENDING: "รอเริ่มทำ",
    PREPARING: "กำลังทำ",
    READY: "พร้อมรับ",
  }[status];

  return page.getByRole("region", { name: label });
}

test("advances an Order through PENDING, PREPARING, READY, and COMPLETED with immediate updates and history", async ({
  page,
}) => {
  const olderCompleted = await createOrderFixture({
    status: "COMPLETED",
    customerName: "ลูกค้าเดิม",
    customerPhone: "0811111111",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  });
  const order = await createOrderFixture({
    status: "PENDING",
    customerName: "สมชาย ใจดี",
    customerPhone: "0812345678",
  });

  await page.goto("/staff");

  const pendingCard = orderCard(page, order.orderNumber);

  await expect(pendingCard).toBeVisible();
  const startButton = pendingCard.getByRole("button", {
    name: "เริ่มทำ",
    exact: true,
  });

  await expect(startButton).toBeVisible();
  await expect(startButton).toBeEnabled();
  await expect(
    pendingCard.getByRole("button", { name: "ยกเลิก", exact: true }),
  ).toBeVisible();

  await startButton.click();

  const preparingColumn = column(page, "PREPARING");
  const preparingCard = preparingColumn.getByRole("article", {
    name: `คำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(preparingCard).toBeVisible();
  await expect(
    column(page, "PENDING").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toHaveCount(0);
  await expect(
    preparingCard.getByRole("button", { name: "พร้อมรับ", exact: true }),
  ).toBeVisible();
  await expect(
    preparingCard.getByRole("button", { name: "ยกเลิก", exact: true }),
  ).toBeVisible();
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("PREPARING");

  await preparingCard
    .getByRole("button", { name: "พร้อมรับ", exact: true })
    .click();

  const readyColumn = column(page, "READY");
  const readyCard = readyColumn.getByRole("article", {
    name: `คำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(readyCard).toBeVisible();
  await expect(
    preparingColumn.getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toHaveCount(0);
  await expect(
    readyCard.getByRole("button", { name: "รับแล้ว", exact: true }),
  ).toBeVisible();
  await expect(
    readyCard.getByRole("button", { name: "ยกเลิก", exact: true }),
  ).toBeVisible();
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("READY");

  await readyCard.getByRole("button", { name: "รับแล้ว", exact: true }).click();

  await expect(
    readyColumn.getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toHaveCount(0);

  const history = page.getByRole("region", { name: "ประวัติคำสั่งซื้อ" });
  const entries = history.getByRole("article");

  await expect(entries).toHaveCount(2);
  await expect(entries.nth(0)).toHaveAttribute(
    "aria-label",
    `ประวัติคำสั่งซื้อ #${order.orderNumber}`,
  );
  await expect(entries.nth(0)).toContainText("เสร็จสิ้น");
  await expect(entries.nth(0).getByRole("button")).toHaveCount(0);
  await expect(entries.nth(1)).toHaveAttribute(
    "aria-label",
    `ประวัติคำสั่งซื้อ #${olderCompleted.orderNumber}`,
  );
  await expect(entries.nth(1).getByRole("button")).toHaveCount(0);
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("COMPLETED");
});

test("cancels a READY Order only after confirming the Thai dialog and shows it in history without actions", async ({
  page,
}) => {
  const order = await createOrderFixture({
    status: "READY",
    customerName: "สมหญิง รักอาหาร",
    customerPhone: "0898765432",
  });

  await page.goto("/staff");

  const readyCard = column(page, "READY").getByRole("article", {
    name: `คำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(readyCard).toBeVisible();
  await expect(
    readyCard.getByRole("button", { name: "รับแล้ว", exact: true }),
  ).toBeVisible();
  await readyCard
    .getByRole("button", { name: "ยกเลิก", exact: true })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "ยืนยันการยกเลิกคำสั่งซื้อ",
  });

  await expect(dialog).toBeVisible();
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("READY");

  await dialog
    .getByRole("button", { name: "ยืนยันการยกเลิก", exact: true })
    .click();

  await expect(dialog).toBeHidden();
  await expect(
    column(page, "READY").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toHaveCount(0);

  const history = page.getByRole("region", { name: "ประวัติคำสั่งซื้อ" });
  const entry = history.getByRole("article", {
    name: `ประวัติคำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(entry).toBeVisible();
  await expect(entry).toContainText("ยกเลิก");
  await expect(entry.getByRole("button")).toHaveCount(0);
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("CANCELLED");
});

test("keeps the Order unchanged when dismissing the cancel confirmation", async ({
  page,
}) => {
  const order = await createOrderFixture({
    status: "PREPARING",
    customerName: "ลูกค้ากำลังทำ",
    customerPhone: "0844444444",
  });
  const before = await prisma.order.findUniqueOrThrow({
    where: { id: order.id },
  });

  await page.goto("/staff");

  const preparingCard = column(page, "PREPARING").getByRole("article", {
    name: `คำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(preparingCard).toBeVisible();
  await preparingCard
    .getByRole("button", { name: "ยกเลิก", exact: true })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "ยืนยันการยกเลิกคำสั่งซื้อ",
  });

  await expect(dialog).toBeVisible();
  await dialog
    .getByRole("button", { name: "ไม่ยกเลิก", exact: true })
    .click();
  await expect(dialog).toBeHidden();

  await expect(preparingCard).toBeVisible();
  await expect(
    preparingCard.getByRole("button", { name: "พร้อมรับ", exact: true }),
  ).toBeVisible();
  await expect(
    preparingCard.getByRole("button", { name: "ยกเลิก", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "ประวัติคำสั่งซื้อ" })
      .getByRole("article"),
  ).toHaveCount(0);

  const after = await prisma.order.findUniqueOrThrow({
    where: { id: order.id },
  });

  expect(after.status).toBe("PREPARING");
  expect(after.updatedAt.getTime()).toBe(before.updatedAt.getTime());
});

test("rejects a stale two-tab cancel with a Thai message, refreshes the board, and leaves the current Order Status unchanged", async ({
  page,
  context,
}) => {
  const order = await createOrderFixture({
    status: "PENDING",
    customerName: "ลูกค้าสองแท็บ",
    customerPhone: "0812345678",
  });
  const secondTab = await context.newPage();

  await page.goto("/staff");
  await secondTab.goto("/staff");

  const firstTabCard = orderCard(page, order.orderNumber);
  const staleCard = orderCard(secondTab, order.orderNumber);

  await expect(firstTabCard).toBeVisible();
  await expect(staleCard).toBeVisible();

  await firstTabCard
    .getByRole("button", { name: "เริ่มทำ", exact: true })
    .click();
  await expect(
    column(page, "PREPARING").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toBeVisible();

  await expect(staleCard).toBeVisible();
  await staleCard
    .getByRole("button", { name: "ยกเลิก", exact: true })
    .click();

  const dialog = secondTab.getByRole("dialog", {
    name: "ยืนยันการยกเลิกคำสั่งซื้อ",
  });

  await dialog
    .getByRole("button", { name: "ยืนยันการยกเลิก", exact: true })
    .click();

  await expect(
    secondTab.getByRole("alert").filter({
      hasText: "สถานะคำสั่งซื้อมีการเปลี่ยนแปลงแล้ว กรุณาตรวจสอบข้อมูลล่าสุด",
    }),
  ).toBeVisible();
  await expect(
    column(secondTab, "PENDING").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toHaveCount(0);

  const refreshedCard = column(secondTab, "PREPARING").getByRole("article", {
    name: `คำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(refreshedCard).toBeVisible();
  await expect(
    refreshedCard.getByRole("button", { name: "พร้อมรับ", exact: true }),
  ).toBeVisible();
  await expect(
    secondTab
      .getByRole("region", { name: "ประวัติคำสั่งซื้อ" })
      .getByRole("article"),
  ).toHaveCount(0);
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("PREPARING");

  await secondTab.close();
});

test("rejects a stale two-tab advance when another tab already advanced the Order", async ({
  page,
  context,
}) => {
  const order = await createOrderFixture({
    status: "PENDING",
    customerName: "ลูกค้าสองแท็บ",
    customerPhone: "0812345678",
  });
  const secondTab = await context.newPage();

  await page.goto("/staff");
  await secondTab.goto("/staff");

  const firstTabCard = orderCard(page, order.orderNumber);
  const staleCard = orderCard(secondTab, order.orderNumber);

  await expect(firstTabCard).toBeVisible();
  await expect(staleCard).toBeVisible();

  await firstTabCard
    .getByRole("button", { name: "เริ่มทำ", exact: true })
    .click();
  await expect(
    column(page, "PREPARING").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toBeVisible();

  await staleCard
    .getByRole("button", { name: "เริ่มทำ", exact: true })
    .click();

  await expect(
    secondTab.getByRole("alert").filter({
      hasText: "สถานะคำสั่งซื้อมีการเปลี่ยนแปลงแล้ว กรุณาตรวจสอบข้อมูลล่าสุด",
    }),
  ).toBeVisible();
  await expect(
    column(secondTab, "PREPARING").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toBeVisible();
  await expect(
    column(secondTab, "PENDING").getByRole("article", {
      name: `คำสั่งซื้อ #${order.orderNumber}`,
    }),
  ).toHaveCount(0);
  expect(
    (await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status,
  ).toBe("PREPARING");

  await secondTab.close();
});

test("disables a card's action buttons while its status change is in flight", async ({
  page,
}) => {
  const order = await createOrderFixture({
    status: "PENDING",
    customerName: "ลูกค้ากำลังส่ง",
    customerPhone: "0812345678",
  });

  await page.goto("/staff");

  const card = orderCard(page, order.orderNumber);
  const nextButton = card.getByRole("button", {
    name: "เริ่มทำ",
    exact: true,
  });
  const cancelButton = card.getByRole("button", {
    name: "ยกเลิก",
    exact: true,
  });

  await expect(nextButton).toBeEnabled();
  await expect(cancelButton).toBeEnabled();

  const gate = await holdNextServerAction(page);
  const clickPromise = nextButton.click();

  await gate.started;
  await expect(nextButton).toBeDisabled();
  await expect(cancelButton).toBeDisabled();

  gate.release();
  await clickPromise;

  const preparingCard = column(page, "PREPARING").getByRole("article", {
    name: `คำสั่งซื้อ #${order.orderNumber}`,
  });

  await expect(preparingCard).toBeVisible();
  await expect(
    preparingCard.getByRole("button", { name: "พร้อมรับ", exact: true }),
  ).toBeEnabled();
  await gate.dispose();
});

test("disables the cancel dialog buttons while the cancel request is in flight", async ({
  page,
}) => {
  const order = await createOrderFixture({
    status: "PENDING",
    customerName: "ลูกค้ากำลังยกเลิก",
    customerPhone: "0812345678",
  });

  await page.goto("/staff");

  const card = orderCard(page, order.orderNumber);

  await card.getByRole("button", { name: "ยกเลิก", exact: true }).click();

  const dialog = page.getByRole("dialog", {
    name: "ยืนยันการยกเลิกคำสั่งซื้อ",
  });
  const confirmButton = dialog.getByRole("button", {
    name: "ยืนยันการยกเลิก",
    exact: true,
  });
  const dismissButton = dialog.getByRole("button", {
    name: "ไม่ยกเลิก",
    exact: true,
  });

  await expect(confirmButton).toBeEnabled();
  await expect(dismissButton).toBeEnabled();

  const gate = await holdNextServerAction(page);
  const clickPromise = confirmButton.click();

  await gate.started;
  await expect(confirmButton).toBeDisabled();
  await expect(dismissButton).toBeDisabled();

  gate.release();
  await clickPromise;
  await expect(dialog).toBeHidden();
  await expect(
    page
      .getByRole("region", { name: "ประวัติคำสั่งซื้อ" })
      .getByRole("article", {
        name: `ประวัติคำสั่งซื้อ #${order.orderNumber}`,
      }),
  ).toBeVisible();
  await gate.dispose();
});

test("shows the updated Order Status in Thai on the confirmation page after advancing and cancelling", async ({
  page,
}) => {
  const advancingOrder = await createOrderFixture({
    status: "PENDING",
    customerName: "สมชาย ใจดี",
    customerPhone: "0812345678",
  });
  const cancellingOrder = await createOrderFixture({
    status: "PENDING",
    customerName: "สมหญิง รักอาหาร",
    customerPhone: "0898765432",
  });

  await page.goto(`/order/${advancingOrder.id}`);
  await expect(orderStatusValue(page)).toHaveText("รอเริ่มทำ");

  await page.goto("/staff");
  await orderCard(page, advancingOrder.orderNumber)
    .getByRole("button", { name: "เริ่มทำ", exact: true })
    .click();
  await expect(
    column(page, "PREPARING").getByRole("article", {
      name: `คำสั่งซื้อ #${advancingOrder.orderNumber}`,
    }),
  ).toBeVisible();

  await page.goto(`/order/${advancingOrder.id}`);
  await expect(orderStatusValue(page)).toHaveText("กำลังทำ");
  await expect(page.getByText("รอเริ่มทำ")).toHaveCount(0);

  await page.goto("/staff");
  await column(page, "PREPARING")
    .getByRole("article", {
      name: `คำสั่งซื้อ #${advancingOrder.orderNumber}`,
    })
    .getByRole("button", { name: "พร้อมรับ", exact: true })
    .click();
  await expect(
    column(page, "READY").getByRole("article", {
      name: `คำสั่งซื้อ #${advancingOrder.orderNumber}`,
    }),
  ).toBeVisible();

  await page.goto(`/order/${advancingOrder.id}`);
  await expect(orderStatusValue(page)).toHaveText("พร้อมรับ");

  await page.goto("/staff");
  await column(page, "READY")
    .getByRole("article", {
      name: `คำสั่งซื้อ #${advancingOrder.orderNumber}`,
    })
    .getByRole("button", { name: "รับแล้ว", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "ประวัติคำสั่งซื้อ" })
      .getByRole("article", {
        name: `ประวัติคำสั่งซื้อ #${advancingOrder.orderNumber}`,
      }),
  ).toBeVisible();

  await page.goto(`/order/${advancingOrder.id}`);
  await expect(orderStatusValue(page)).toHaveText("เสร็จสิ้น");

  await page.goto("/staff");
  await orderCard(page, cancellingOrder.orderNumber)
    .getByRole("button", { name: "ยกเลิก", exact: true })
    .click();

  const dialog = page.getByRole("dialog", {
    name: "ยืนยันการยกเลิกคำสั่งซื้อ",
  });

  await dialog
    .getByRole("button", { name: "ยืนยันการยกเลิก", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "ประวัติคำสั่งซื้อ" })
      .getByRole("article", {
        name: `ประวัติคำสั่งซื้อ #${cancellingOrder.orderNumber}`,
      }),
  ).toBeVisible();

  await page.goto(`/order/${cancellingOrder.id}`);
  await expect(orderStatusValue(page)).toHaveText("ยกเลิก");
});
