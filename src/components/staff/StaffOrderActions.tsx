"use client";

import { useRouter } from "next/navigation";
import { useCallback, useId, useRef, useState } from "react";
import { DialogOverlay } from "@/components/ui/DialogOverlay";
import { GENERIC_ORDER_STATUS_CHANGE_ERROR_MESSAGE } from "@/lib/messages";
import {
  canTransitionOrderStatus,
  getNextOrderAction,
  type OrderStatusValue,
} from "@/lib/order-status";
import { changeOrderStatusAction } from "@/server/order-actions";
import { useStaffBoardFeedback } from "./StaffBoardFeedback";

export function StaffOrderActions({
  orderId,
  status,
}: {
  orderId: string;
  status: OrderStatusValue;
}) {
  const router = useRouter();
  const { showError, clearError } = useStaffBoardFeedback();
  const [isPending, setIsPending] = useState(false);
  const [isCancelDialogOpen, setIsCancelDialogOpen] = useState(false);
  const inFlightRef = useRef(false);
  const dialogTitleId = useId();
  const nextAction = getNextOrderAction(status);
  const canCancel = canTransitionOrderStatus(status, "CANCELLED");
  const closeCancelDialog = useCallback(() => {
    if (!inFlightRef.current) {
      setIsCancelDialogOpen(false);
    }
  }, []);

  if (!nextAction && !canCancel) {
    return null;
  }

  async function applyStatusChange(targetStatus: OrderStatusValue) {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    setIsPending(true);
    clearError();

    try {
      const result = await changeOrderStatusAction(
        orderId,
        status,
        targetStatus,
      );

      if (!result.ok) {
        showError(result.message);
      }
    } catch {
      showError(GENERIC_ORDER_STATUS_CHANGE_ERROR_MESSAGE);
    } finally {
      router.refresh();
      inFlightRef.current = false;
      setIsPending(false);
    }
  }

  async function handleNextStep() {
    if (!nextAction) {
      return;
    }

    await applyStatusChange(nextAction.targetStatus);
  }

  async function handleConfirmCancel() {
    try {
      await applyStatusChange("CANCELLED");
    } finally {
      setIsCancelDialogOpen(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {nextAction ? (
        <button
          type="button"
          onClick={handleNextStep}
          disabled={isPending}
          className="rounded-full bg-stone-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {nextAction.label}
        </button>
      ) : null}
      {canCancel ? (
        <button
          type="button"
          onClick={() => setIsCancelDialogOpen(true)}
          disabled={isPending}
          className="rounded-full border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          ยกเลิก
        </button>
      ) : null}

      {isCancelDialogOpen ? (
        <DialogOverlay onClose={closeCancelDialog}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={dialogTitleId}
            className="relative w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl"
          >
            <h4
              id={dialogTitleId}
              className="text-lg font-bold text-stone-900"
            >
              ยืนยันการยกเลิกคำสั่งซื้อ
            </h4>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              ต้องการยกเลิกคำสั่งซื้อนี้ใช่หรือไม่?
              เมื่อยกเลิกแล้วจะไม่สามารถย้อนกลับได้
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                autoFocus
                onClick={closeCancelDialog}
                disabled={isPending}
                className="rounded-full border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                ไม่ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={isPending}
                className="rounded-full bg-red-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                ยืนยันการยกเลิก
              </button>
            </div>
          </div>
        </DialogOverlay>
      ) : null}
    </div>
  );
}
