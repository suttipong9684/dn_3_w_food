import { expect, test } from "@playwright/test";
import { createTestPrismaClient, runSeedScript } from "../database/helpers";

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

test("renders the seeded Menu grouped by Category with Categories and MenuItems in order", async ({
  page,
}) => {
  const seedResult = runSeedScript();

  expect(seedResult.status, seedResult.stderr).toBe(0);

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "ร้านอาหารบ้านสวน",
  );
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "ข้าวและจานเดียว",
    "ก๋วยเตี๋ยว",
    "เครื่องดื่ม",
  ]);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "ข้าวผัดกุ้ง",
    "ข้าวมันไก่",
    "ข้าวกะเพราหมูสับไข่ดาว",
    "ข้าวแกงเขียวหวานไก่",
    "ผัดไทยกุ้งสด",
    "ก๋วยเตี๋ยวเรือเนื้อวัว",
    "ชาไทยเย็น",
    "น้ำมะนาวโซดา",
    "กาแฟโบราณ",
  ]);
});

test("shows each MenuItem's description, Thai baht price, and image or placeholder", async ({
  page,
}) => {
  const imageUrl =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='4'%3E%3Crect width='4' height='4' fill='%23f59e0b'/%3E%3C/svg%3E";

  await prisma.category.create({
    data: {
      name: "จานหลัก",
      sortOrder: 1,
      menuItems: {
        create: [
          {
            name: "ข้าวผัดกุ้ง",
            description: "ข้าวผัดกุ้งสด เสิร์ฟพร้อมแตงกวา",
            priceSatang: 8500,
            imageUrl,
            isAvailable: true,
            sortOrder: 1,
          },
          {
            name: "ข้าวเปล่า",
            description: null,
            priceSatang: 2000,
            imageUrl: null,
            isAvailable: true,
            sortOrder: 2,
          },
          {
            name: "ชุดพิเศษ",
            description: "เสิร์ฟพร้อมเครื่องเคียง",
            priceSatang: 123450,
            imageUrl: null,
            isAvailable: true,
            sortOrder: 3,
          },
        ],
      },
    },
  });

  await page.goto("/");

  const withImage = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "ข้าวผัดกุ้ง" }) });

  await expect(withImage).toBeVisible();
  await expect(
    withImage.getByText("ข้าวผัดกุ้งสด เสิร์ฟพร้อมแตงกวา"),
  ).toBeVisible();
  await expect(withImage.getByText("฿85.00")).toBeVisible();
  const image = withImage.getByRole("img", { name: "ข้าวผัดกุ้ง" });
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", imageUrl);

  const withoutImage = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "ข้าวเปล่า" }) });

  await expect(withoutImage.getByText("฿20.00")).toBeVisible();
  await expect(
    withoutImage.getByRole("img", { name: "ไม่มีรูปภาพสำหรับ ข้าวเปล่า" }),
  ).toBeVisible();

  const withSatang = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "ชุดพิเศษ" }) });

  await expect(withSatang.getByText("฿1,234.50")).toBeVisible();
});

test("orders Categories and MenuItems by sortOrder then name", async ({
  page,
}) => {
  await prisma.category.create({
    data: {
      name: "เครื่องดื่ม",
      sortOrder: 2,
      menuItems: {
        create: [
          {
            name: "ชาไทยเย็น",
            priceSatang: 3500,
            isAvailable: true,
            sortOrder: 1,
          },
        ],
      },
    },
  });
  await prisma.category.create({
    data: {
      name: "ก๋วยเตี๋ยว",
      sortOrder: 2,
      menuItems: {
        create: [
          {
            name: "ก๋วยเตี๋ยวเรือ",
            priceSatang: 7500,
            isAvailable: true,
            sortOrder: 1,
          },
        ],
      },
    },
  });
  await prisma.category.create({
    data: {
      name: "อาหารจานเดียว",
      sortOrder: 1,
      menuItems: {
        create: [
          {
            name: "ผัดไทย",
            priceSatang: 8500,
            isAvailable: true,
            sortOrder: 2,
          },
          {
            name: "ก๋วยเตี๋ยวผัดซีอิ๊ว",
            priceSatang: 7000,
            isAvailable: true,
            sortOrder: 2,
          },
          {
            name: "ข้าวผัด",
            priceSatang: 6500,
            isAvailable: true,
            sortOrder: 1,
          },
        ],
      },
    },
  });

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "อาหารจานเดียว",
    "ก๋วยเตี๋ยว",
    "เครื่องดื่ม",
  ]);
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "ข้าวผัด",
    "ก๋วยเตี๋ยวผัดซีอิ๊ว",
    "ผัดไทย",
    "ก๋วยเตี๋ยวเรือ",
    "ชาไทยเย็น",
  ]);
});

test("keeps sold-out MenuItems visible with a Thai sold-out badge and distinct styling", async ({
  page,
}) => {
  await prisma.category.create({
    data: {
      name: "ก๋วยเตี๋ยว",
      sortOrder: 1,
      menuItems: {
        create: [
          {
            name: "ก๋วยเตี๋ยวเรือเนื้อวัว",
            priceSatang: 7500,
            isAvailable: false,
            sortOrder: 1,
          },
          {
            name: "ผัดไทยกุ้งสด",
            priceSatang: 8500,
            isAvailable: true,
            sortOrder: 2,
          },
        ],
      },
    },
  });

  await page.goto("/");

  const soldOutItem = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "ก๋วยเตี๋ยวเรือเนื้อวัว" }) });
  const availableItem = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "ผัดไทยกุ้งสด" }) });

  await expect(soldOutItem).toBeVisible();
  await expect(soldOutItem.getByText("฿75.00")).toBeVisible();
  await expect(
    soldOutItem.getByText("หมด", { exact: true }),
  ).toBeVisible();
  await expect(
    availableItem.getByText("หมด", { exact: true }),
  ).toHaveCount(0);

  const soldOutOpacity = Number(
    await soldOutItem.evaluate((element) =>
      window.getComputedStyle(element).opacity,
    ),
  );
  const availableOpacity = Number(
    await availableItem.evaluate((element) =>
      window.getComputedStyle(element).opacity,
    ),
  );

  expect(soldOutOpacity).toBeLessThan(availableOpacity);
});

test("reflects Menu availability changes on the next request", async ({
  page,
}) => {
  const category = await prisma.category.create({
    data: {
      name: "จานหลัก",
      sortOrder: 1,
      menuItems: {
        create: [
          {
            name: "ข้าวผัดกุ้ง",
            priceSatang: 8500,
            isAvailable: true,
            sortOrder: 1,
          },
        ],
      },
    },
    include: { menuItems: true },
  });
  const menuItem = category.menuItems[0];

  expect(menuItem).toBeDefined();

  await page.goto("/");

  const item = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "ข้าวผัดกุ้ง" }) });

  await expect(item.getByText("หมด", { exact: true })).toHaveCount(0);

  await prisma.menuItem.update({
    where: { id: menuItem?.id },
    data: { isAvailable: false },
  });

  await page.reload();

  await expect(item.getByText("หมด", { exact: true })).toBeVisible();
});

test("shows a Thai empty state when the Menu has no MenuItems", async ({
  page,
}) => {
  await prisma.category.create({
    data: {
      name: "จานหลัก",
      sortOrder: 1,
      menuItems: {
        create: [
          {
            name: "ข้าวผัดกุ้ง",
            priceSatang: 8500,
            isAvailable: true,
            sortOrder: 1,
          },
        ],
      },
    },
  });

  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 3, name: "ข้าวผัดกุ้ง" }),
  ).toBeVisible();

  await prisma.$transaction([
    prisma.menuItem.deleteMany(),
    prisma.category.deleteMany(),
  ]);

  await page.reload();

  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(0);

  const emptyState = page
    .getByRole("status")
    .filter({ hasText: "ยังไม่มีเมนูในขณะนี้" });

  await expect(emptyState).toBeVisible();
  await expect(emptyState).toContainText("กรุณากลับมาใหม่อีกครั้ง");
});

test.describe("mobile viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("Menu page is usable on a mobile viewport", async ({ page }) => {
    await prisma.category.create({
      data: {
        name: "จานหลัก",
        sortOrder: 1,
        menuItems: {
          create: [
            {
              name: "ข้าวผัดกุ้ง",
              description: "ข้าวผัดกุ้งสด เสิร์ฟพร้อมแตงกวา",
              priceSatang: 8500,
              isAvailable: true,
              sortOrder: 1,
            },
            {
              name: "ก๋วยเตี๋ยวเรือเนื้อวัว",
              description: "ก๋วยเตี๋ยวเรือน้ำซุปเข้มข้น เนื้อวัวตุ๋น",
              priceSatang: 7500,
              isAvailable: false,
              sortOrder: 2,
            },
          ],
        },
      },
    });

    await page.goto("/");

    await expect(
      page.getByRole("heading", { level: 1, name: "ร้านอาหารบ้านสวน" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "จานหลัก" }),
    ).toBeVisible();

    const menuItems = page.getByRole("listitem");

    await expect(menuItems).toHaveCount(2);

    for (const menuItem of await menuItems.all()) {
      await expect(menuItem).toBeVisible();
    }

    await expect(
      menuItems
        .filter({ has: page.getByRole("heading", { name: "ข้าวผัดกุ้ง" }) })
        .getByText("฿85.00"),
    ).toBeVisible();
    await expect(
      menuItems
        .filter({
          has: page.getByRole("heading", { name: "ก๋วยเตี๋ยวเรือเนื้อวัว" }),
        })
        .getByText("หมด", { exact: true }),
    ).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );

    expect(hasHorizontalOverflow).toBe(false);
  });
});
