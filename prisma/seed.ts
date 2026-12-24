import "dotenv/config";
import { createPrismaClient } from "../src/lib/prisma-client";

const seedCategories = [
  {
    name: "ข้าวและจานเดียว",
    sortOrder: 1,
    menuItems: [
      {
        name: "ข้าวผัดกุ้ง",
        description: "ข้าวผัดกุ้งสด หอมมัน เสิร์ฟพร้อมแตงกวา",
        priceSatang: 8500,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        name: "ข้าวมันไก่",
        description: "ข้าวมันหุงด้วยน้ำซุปไก่ เสิร์ฟพร้อมไก่ต้มและน้ำจิ้ม",
        priceSatang: 7000,
        isAvailable: true,
        sortOrder: 2,
      },
      {
        name: "ข้าวกะเพราหมูสับไข่ดาว",
        description: "ผัดกะเพราหมูสับรสจัด เสิร์ฟราดข้าวพร้อมไข่ดาว",
        priceSatang: 7500,
        isAvailable: true,
        sortOrder: 3,
      },
      {
        name: "ข้าวแกงเขียวหวานไก่",
        description: "แกงเขียวหวานไก่หอมเครื่อง เสิร์ฟราดข้าวสวย",
        priceSatang: 7500,
        isAvailable: true,
        sortOrder: 4,
      },
    ],
  },
  {
    name: "ก๋วยเตี๋ยว",
    sortOrder: 2,
    menuItems: [
      {
        name: "ผัดไทยกุ้งสด",
        description: "ผัดไทยกุ้งสด เส้นนุ่ม รสกลมกล่อม พร้อมถั่วลิสง",
        priceSatang: 8500,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        name: "ก๋วยเตี๋ยวเรือเนื้อวัว",
        description: "ก๋วยเตี๋ยวเรือน้ำซุปเข้มข้น เนื้อวัวตุ๋น และลูกชิ้นเนื้อ",
        priceSatang: 7500,
        isAvailable: false,
        sortOrder: 2,
      },
    ],
  },
  {
    name: "เครื่องดื่ม",
    sortOrder: 3,
    menuItems: [
      {
        name: "ชาไทยเย็น",
        description: "ชาไทยชงสด หอมหวานมัน เสิร์ฟเย็น",
        priceSatang: 3500,
        isAvailable: true,
        sortOrder: 1,
      },
      {
        name: "น้ำมะนาวโซดา",
        description: "น้ำมะนาวคั้นสดผสมโซดา หวานน้อย เปรี้ยวสดชื่น",
        priceSatang: 4000,
        isAvailable: true,
        sortOrder: 2,
      },
      {
        name: "กาแฟโบราณ",
        description: "กาแฟโบราณคั่วบด หอมเข้ม เสิร์ฟเย็น",
        priceSatang: 3500,
        isAvailable: true,
        sortOrder: 3,
      },
    ],
  },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  const prisma = createPrismaClient(connectionString);

  try {
    await prisma.$transaction(async (tx) => {
      await tx.orderItem.deleteMany();
      await tx.order.deleteMany();
      await tx.menuItem.deleteMany();
      await tx.category.deleteMany();

      for (const category of seedCategories) {
        await tx.category.create({
          data: {
            name: category.name,
            sortOrder: category.sortOrder,
            menuItems: {
              create: category.menuItems.map((menuItem) => ({
                name: menuItem.name,
                description: menuItem.description,
                priceSatang: menuItem.priceSatang,
                imageUrl: null,
                isAvailable: menuItem.isAvailable,
                sortOrder: menuItem.sortOrder,
              })),
            },
          },
        });
      }
    });

    const menuItemCount = seedCategories.reduce(
      (count, category) => count + category.menuItems.length,
      0,
    );

    console.log(
      `Seeded ${seedCategories.length} Categories and ${menuItemCount} MenuItems.`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Failed to seed the database:", error);
  process.exitCode = 1;
});
