import { formatBangkokDateTime } from "@/lib/datetime";
import { formatTHB } from "@/lib/format";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import type { OrderView } from "@/server/ordering-service";

export function StaffHistoryEntry({ order }: { order: OrderView }) {
  const totalSatang = order.items.reduce(
    (total, item) => total + item.unitPriceSatang * item.quantity,
    0,
  );
  const isCompleted = order.status === "COMPLETED";

  return (
    <article
      aria-label={`ประวัติคำสั่งซื้อ #${order.orderNumber}`}
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-stone-900">
          #{order.orderNumber}
        </h3>
        <span
          className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
            isCompleted
              ? "bg-emerald-100 text-emerald-800"
              : "bg-red-100 text-red-800"
          }`}
        >
          {ORDER_STATUS_LABELS[order.status]}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p className="text-stone-600">
          <time dateTime={order.updatedAt.toISOString()}>
            {formatBangkokDateTime(order.updatedAt)}
          </time>
        </p>
        <p className="font-semibold text-stone-900">
          {formatTHB(totalSatang)}
        </p>
      </div>
    </article>
  );
}
