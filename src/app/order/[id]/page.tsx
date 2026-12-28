import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { formatTHB } from "@/lib/format";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { getOrder } from "@/server/ordering-service";

export default async function OrderPage({
  params,
}: PageProps<"/order/[id]">) {
  await connection();
  const { id } = await params;
  const order = await getOrder(id);

  if (!order) {
    notFound();
  }

  const totalSatang = order.items.reduce(
    (total, item) => total + item.unitPriceSatang * item.quantity,
    0,
  );

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-8 sm:px-6">
      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm sm:p-8">
        <p className="text-sm font-medium text-amber-700">คำสั่งซื้อของคุณ</p>
        <h1 className="mt-1 text-2xl font-bold text-stone-900 sm:text-3xl">
          ยืนยันคำสั่งซื้อ
        </h1>
        <p className="mt-3 text-base text-stone-700">
          เลขที่คำสั่งซื้อ{" "}
          <span className="font-bold text-stone-900">
            #{order.orderNumber}
          </span>
        </p>

        <dl className="mt-6 grid gap-4 rounded-2xl bg-stone-50 p-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-stone-600">สถานะคำสั่งซื้อ</dt>
            <dd className="mt-1 font-semibold text-stone-900">
              {ORDER_STATUS_LABELS[order.status]}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-stone-600">ชื่อลูกค้า</dt>
            <dd className="mt-1 font-semibold text-stone-900">
              {order.customerName}
            </dd>
          </div>
        </dl>

        <section className="mt-6">
          <h2 className="text-lg font-bold text-stone-900">รายการอาหาร</h2>
          <ul className="mt-3 divide-y divide-stone-200 rounded-2xl border border-stone-200">
            {order.items.map((item) => (
              <li key={item.id} className="p-4">
                <p className="font-semibold text-stone-900">{item.name}</p>
                <p className="mt-1 text-sm text-stone-600">
                  <span>จำนวน {item.quantity}</span>
                  <span aria-hidden="true"> · </span>
                  <span>ราคาต่อหน่วย {formatTHB(item.unitPriceSatang)}</span>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3">
            <span className="font-bold text-stone-900">ยอดรวม</span>
            <span className="text-lg font-bold text-amber-900">
              {formatTHB(totalSatang)}
            </span>
          </p>
        </section>

        <section className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="font-bold text-stone-900">วิธีรับสินค้า</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-700">
            รับอาหารด้วยตนเองที่ร้านเมื่ออาหารพร้อม
            และชำระเงินที่เคาน์เตอร์หน้าร้าน
          </p>
        </section>

        <div className="mt-6">
          <Link
            href="/"
            className="inline-flex items-center rounded-full border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
          >
            กลับไปที่หน้าเมนู
          </Link>
        </div>
      </div>
    </main>
  );
}
