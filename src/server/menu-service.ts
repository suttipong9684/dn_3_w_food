import "server-only";
import { prisma } from "@/lib/prisma";

export type MenuItemView = {
  id: string;
  name: string;
  description: string | null;
  priceSatang: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sortOrder: number;
};

export type CategoryView = {
  id: string;
  name: string;
  sortOrder: number;
  menuItems: MenuItemView[];
};

export async function getMenu(): Promise<CategoryView[]> {
  return prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      sortOrder: true,
      menuItems: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          description: true,
          priceSatang: true,
          imageUrl: true,
          isAvailable: true,
          sortOrder: true,
        },
      },
    },
  });
}
