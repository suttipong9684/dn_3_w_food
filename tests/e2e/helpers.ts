import type { Page } from "@playwright/test";
import type { TestPrismaClient } from "../database/helpers";

export async function seedMenu(
  prisma: TestPrismaClient,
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

export function menuItemCard(page: Page, name: string) {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name }) });
}

export async function addToCart(page: Page, name: string, times = 1) {
  const addButton = menuItemCard(page, name).getByRole("button", {
    name: "เพิ่มลงตะกร้า",
  });

  for (let index = 0; index < times; index += 1) {
    await addButton.click();
  }
}
