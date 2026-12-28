import type { ReactNode } from "react";
import {
  formatBangkokDateTime,
  formatElapsedTimeThai,
} from "@/lib/datetime";
import { formatTHB } from "@/lib/format";
import type { OrderView } from "@/server/ordering-service";

export function StaffOrderCard({
  order,
  now,
  actions,
}: {
  order: OrderView;
  now: Date;
  actions?: ReactNode;
}) {
  const totalSatang = order.items.reduce(
    (total, item) => total + item.unitPriceSatang * item.quantity,
    0,
  );

  return (
    <article
      aria-label={`คำสั่งซื้อ #${order.orderNumber}`}
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <header className="flex items-start justify-between gap-2">
        <h3 className="text-lg font-bold text-stone-900">
          #{order.orderNumber}
        </h3>
        <p className="pt-0.5 text-sm font-medium text-amber-800">
          <time
            dateTime={order.createdAt.toISOString()}
            title={formatBangkokDateTime(order.createdAt)}
          >
            {formatElapsedTimeThai(order.createdAt, now)}
          </time>
        </p>
      </header>

      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex gap-2">
          <dt className="shrink-0 text-stone-500">ลูกค้า</dt>
          <dd className="font-medium text-stone-900">{order.customerName}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="shrink-0 text-stone-500">โทรศัพท์</dt>
          <dd className="font-medium text-stone-900">{order.customerPhone}</dd>
        </div>
      </dl>

      <ul className="mt-3 space-y-1 border-t border-stone-200 pt-3 text-sm text-stone-800">
        {order.items.map((item) => (
          <li key={item.id}>
            {item.name} × {item.quantity}
          </li>
        ))}
      </ul>

      <p className="mt-3 flex items-center justify-between border-t border-stone-200 pt-3 text-sm">
        <span className="text-stone-600">ยอดรวม</span>
        <span className="text-base font-bold text-amber-900">
          {formatTHB(totalSatang)}
        </span>
      </p>

      {actions ? <div className="mt-3">{actions}</div> : null}
    </article>
  );
}
