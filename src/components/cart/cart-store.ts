"use client";

import { useSyncExternalStore } from "react";
import {
  CART_STORAGE_KEY,
  parseCartLines,
  serializeCartLines,
  type CartLine,
} from "@/lib/cart";

const NO_LINES: CartLine[] = [];
let cachedLines: CartLine[] | null = null;
let hasNormalizedStorage = false;
const listeners = new Set<() => void>();

function readStoredLines(): CartLine[] {
  try {
    return parseCartLines(window.localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    return [];
  }
}

function normalizeStoredLines(): void {
  if (hasNormalizedStorage) {
    return;
  }

  hasNormalizedStorage = true;
  const lines = getCartLinesSnapshot();

  try {
    const serialized = serializeCartLines(lines);

    if (window.localStorage.getItem(CART_STORAGE_KEY) !== serialized) {
      window.localStorage.setItem(CART_STORAGE_KEY, serialized);
    }
  } catch {
    // The Cart still works for this page view when storage is unavailable.
  }
}

export function getCartLinesSnapshot(): CartLine[] {
  if (cachedLines === null) {
    cachedLines = readStoredLines();
  }

  return cachedLines;
}

export function getCartLinesServerSnapshot(): CartLine[] {
  return NO_LINES;
}

export function subscribeCartLines(listener: () => void): () => void {
  listeners.add(listener);
  normalizeStoredLines();

  return () => {
    listeners.delete(listener);
  };
}

export function updateCartLines(
  updater: (lines: CartLine[]) => CartLine[],
): void {
  const previous = getCartLinesSnapshot();
  const next = updater(previous);

  if (next === previous) {
    return;
  }

  cachedLines = next;

  try {
    window.localStorage.setItem(CART_STORAGE_KEY, serializeCartLines(next));
  } catch {
    // The Cart still works for this page view when storage is unavailable.
  }

  for (const listener of listeners) {
    listener();
  }
}

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribeNoop,
    getClientSnapshot,
    getServerSnapshot,
  );
}
