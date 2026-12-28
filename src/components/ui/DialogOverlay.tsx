"use client";

import { useEffect, type ReactNode } from "react";

function useEscapeKey(onEscape: () => void) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onEscape();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onEscape]);
}

export function DialogOverlay({
  onClose,
  align = "center",
  children,
}: {
  onClose: () => void;
  align?: "center" | "end";
  children: ReactNode;
}) {
  useEscapeKey(onClose);

  return (
    <div
      className={`fixed inset-0 z-50 flex ${
        align === "end" ? "justify-end" : "items-center justify-center p-4"
      }`}
    >
      <div
        className="absolute inset-0 bg-stone-900/40"
        aria-hidden="true"
        onClick={onClose}
      />
      {children}
    </div>
  );
}
