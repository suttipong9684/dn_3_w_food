import { connection } from "next/server";
import { StaffBoardAutoRefresh } from "@/components/staff/StaffBoardAutoRefresh";
import { StaffBoardFeedbackProvider } from "@/components/staff/StaffBoardFeedback";
import { StaffHistoryEntry } from "@/components/staff/StaffHistoryEntry";
import { StaffOrderActions } from "@/components/staff/StaffOrderActions";
import { StaffOrderCard } from "@/components/staff/StaffOrderCard";
import { ORDER_STATUS_LABELS } from "@/lib/order-status";
import { getStaffBoard } from "@/server/ordering-service";

export default async function StaffPage() {
  await connection();
  const board = await getStaffBoard();
  const now = new Date();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <StaffBoardAutoRefresh />
      <header className="mb-6">
        <p className="text-sm font-medium tracking-wide text-amber-700">
          สำหรับพนักงาน
        </p>
        <h1 className="mt-1 text-3xl font-bold text-stone-900">
          กระดานคำสั่งซื้อ
        </h1>
      </header>

      <StaffBoardFeedbackProvider>
        <div className="grid gap-4 lg:grid-cols-3">
          {board.columns.map((column) => (
            <section
              key={column.status}
              aria-labelledby={`staff-column-${column.status}`}
              className="rounded-2xl border border-stone-200 bg-white/70 p-4"
            >
              <h2
                id={`staff-column-${column.status}`}
                className="text-lg font-bold text-stone-900"
              >
                {ORDER_STATUS_LABELS[column.status]}
              </h2>
              {column.orders.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed border-stone-300 px-4 py-8 text-center text-sm text-stone-500">
                  ไม่มีคำสั่งซื้อในคอลัมน์นี้
                </p>
              ) : (
                <ol className="mt-3 space-y-3">
                  {column.orders.map((order) => (
                    <li key={order.id}>
                      <StaffOrderCard
                        order={order}
                        now={now}
                        actions={
                          <StaffOrderActions
                            orderId={order.id}
                            status={order.status}
                          />
                        }
                      />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}
        </div>

        <section
          aria-labelledby="staff-history-heading"
          className="mt-8 rounded-2xl border border-stone-200 bg-white/70 p-4"
        >
          <h2
            id="staff-history-heading"
            className="text-lg font-bold text-stone-900"
          >
            ประวัติคำสั่งซื้อ
          </h2>
          {board.history.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-stone-300 px-4 py-6 text-center text-sm text-stone-500">
              ยังไม่มีประวัติคำสั่งซื้อ
            </p>
          ) : (
            <ol className="mt-3 space-y-3">
              {board.history.map((order) => (
                <li key={order.id}>
                  <StaffHistoryEntry order={order} />
                </li>
              ))}
            </ol>
          )}
        </section>
      </StaffBoardFeedbackProvider>
    </main>
  );
}
