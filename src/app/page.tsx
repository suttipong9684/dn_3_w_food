import { Suspense } from "react";
import { connection } from "next/server";
import { AddToCartButton } from "@/components/cart/AddToCartButton";
import { CartHeaderButton } from "@/components/cart/CartHeaderButton";
import { CartProvider } from "@/components/cart/CartProvider";
import { MenuCatalogRegistrar } from "@/components/menu/MenuCatalogRegistrar";
import { formatTHB } from "@/lib/format";
import { getMenu } from "@/server/menu-service";

async function MenuContent() {
  await connection();
  const categories = await getMenu();
  const categoriesWithItems = categories.filter(
    (category) => category.menuItems.length > 0,
  );

  if (categoriesWithItems.length === 0) {
    return (
      <>
        <MenuCatalogRegistrar menuItems={[]} />
        <div
          role="status"
          className="rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-12 text-center"
        >
          <p className="text-lg font-semibold text-stone-800">
            ยังไม่มีเมนูในขณะนี้
          </p>
          <p className="mt-2 text-sm text-stone-600">
            กรุณากลับมาใหม่อีกครั้ง
          </p>
        </div>
      </>
    );
  }

  const menuCatalog = categories.flatMap((category) =>
    category.menuItems.map((menuItem) => ({
      id: menuItem.id,
      name: menuItem.name,
      priceSatang: menuItem.priceSatang,
      isAvailable: menuItem.isAvailable,
    })),
  );

  return (
    <>
      <MenuCatalogRegistrar menuItems={menuCatalog} />
      <div className="space-y-8">
        {categoriesWithItems.map((category) => (
        <section key={category.id} aria-labelledby={`category-${category.id}`}>
          <h2
            id={`category-${category.id}`}
            className="text-xl font-bold text-stone-900"
          >
            {category.name}
          </h2>
          <ul className="mt-3 space-y-3">
            {category.menuItems.map((menuItem) => (
              <li
                key={menuItem.id}
                className={`flex gap-4 rounded-2xl border border-stone-200 p-3 shadow-sm sm:p-4 ${
                  menuItem.isAvailable
                    ? "bg-white"
                    : "bg-stone-100 opacity-70"
                }`}
              >
                {menuItem.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- MenuItem image URLs are arbitrary external or uploaded URLs.
                  <img
                    src={menuItem.imageUrl}
                    alt={menuItem.name}
                    className={`h-24 w-24 shrink-0 rounded-xl object-cover sm:h-28 sm:w-28 ${
                      menuItem.isAvailable ? "" : "grayscale"
                    }`}
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`ไม่มีรูปภาพสำหรับ ${menuItem.name}`}
                    className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 sm:h-28 sm:w-28 ${
                      menuItem.isAvailable ? "" : "grayscale"
                    }`}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="h-9 w-9"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M4 12h16a8 8 0 0 1-16 0Zm4-4v1m4-3v3m4-2v2"
                      />
                    </svg>
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3
                      className={`text-base font-semibold ${
                        menuItem.isAvailable
                          ? "text-stone-900"
                          : "text-stone-500"
                      }`}
                    >
                      {menuItem.name}
                    </h3>
                    {menuItem.isAvailable ? null : (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                        หมด
                      </span>
                    )}
                  </div>
                  {menuItem.description ? (
                    <p className="mt-1 text-sm leading-relaxed text-stone-600">
                      {menuItem.description}
                    </p>
                  ) : null}
                  <p
                    className={`mt-2 font-semibold ${
                      menuItem.isAvailable ? "text-amber-800" : "text-stone-500"
                    }`}
                  >
                    {formatTHB(menuItem.priceSatang)}
                  </p>
                  <AddToCartButton
                    menuItemId={menuItem.id}
                    isAvailable={menuItem.isAvailable}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      </div>
    </>
  );
}

export default function Home() {
  return (
    <CartProvider>
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8 sm:px-6">
        <header className="mb-8 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium tracking-wide text-amber-700">
              ระบบสั่งอาหารล่วงหน้า
            </p>
            <h1 className="mt-2 text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
              ร้านอาหารบ้านสวน
            </h1>
          </div>
          <CartHeaderButton />
        </header>
        <Suspense
          fallback={
            <p className="text-stone-600" role="status">
              กำลังโหลดเมนู...
            </p>
          }
        >
          <MenuContent />
        </Suspense>
      </main>
    </CartProvider>
  );
}
