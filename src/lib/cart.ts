export const CART_STORAGE_KEY = "dn-workshop.cart.v1";
export const MAX_CART_QUANTITY = 99;

export type CartLine = {
  menuItemId: string;
  quantity: number;
};

export function parseCartLines(raw: string | null): CartLine[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const mergedQuantities = new Map<string, number>();

    for (const entry of parsed) {
      if (typeof entry !== "object" || entry === null) {
        continue;
      }

      const { menuItemId, quantity } = entry as {
        menuItemId?: unknown;
        quantity?: unknown;
      };

      if (typeof menuItemId !== "string" || menuItemId.length === 0) {
        continue;
      }

      if (
        typeof quantity !== "number" ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        continue;
      }

      const currentQuantity = mergedQuantities.get(menuItemId) ?? 0;
      mergedQuantities.set(
        menuItemId,
        Math.min(MAX_CART_QUANTITY, currentQuantity + quantity),
      );
    }

    return Array.from(
      mergedQuantities,
      ([menuItemId, quantity]) => ({ menuItemId, quantity }),
    );
  } catch {
    return [];
  }
}

export function serializeCartLines(lines: CartLine[]): string {
  return JSON.stringify(
    lines.map((line) => ({
      menuItemId: line.menuItemId,
      quantity: line.quantity,
    })),
  );
}

export type CartMenuItem = {
  id: string;
  name: string;
  priceSatang: number;
  isAvailable: boolean;
};

export type ResolvedCartLine = {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceSatang: number;
  lineTotalSatang: number;
  isAvailable: boolean;
};

export function addOrIncrementLine(
  lines: CartLine[],
  menuItemId: string,
): CartLine[] {
  const existing = lines.find((line) => line.menuItemId === menuItemId);

  if (!existing) {
    return [...lines, { menuItemId, quantity: 1 }];
  }

  return lines.map((line) =>
    line.menuItemId === menuItemId
      ? { ...line, quantity: Math.min(MAX_CART_QUANTITY, line.quantity + 1) }
      : line,
  );
}

export function incrementLine(
  lines: CartLine[],
  menuItemId: string,
): CartLine[] {
  return lines.map((line) =>
    line.menuItemId === menuItemId
      ? { ...line, quantity: Math.min(MAX_CART_QUANTITY, line.quantity + 1) }
      : line,
  );
}

export function decrementLine(
  lines: CartLine[],
  menuItemId: string,
): CartLine[] {
  return lines.flatMap((line) => {
    if (line.menuItemId !== menuItemId) {
      return [line];
    }

    const quantity = line.quantity - 1;

    return quantity < 1 ? [] : [{ ...line, quantity }];
  });
}

export function removeLine(lines: CartLine[], menuItemId: string): CartLine[] {
  return lines.filter((line) => line.menuItemId !== menuItemId);
}

export function totalItemCount(lines: CartLine[]): number {
  return lines.reduce((total, line) => total + line.quantity, 0);
}

export function resolveCartLines(
  lines: CartLine[],
  menuItems: CartMenuItem[],
): ResolvedCartLine[] {
  const menuById = new Map(menuItems.map((item) => [item.id, item]));

  return lines.flatMap((line) => {
    const item = menuById.get(line.menuItemId);

    if (!item) {
      return [];
    }

    return [
      {
        menuItemId: item.id,
        name: item.name,
        quantity: line.quantity,
        unitPriceSatang: item.priceSatang,
        lineTotalSatang: item.priceSatang * line.quantity,
        isAvailable: item.isAvailable,
      },
    ];
  });
}

export function cartTotalSatang(lines: ResolvedCartLine[]): number {
  return lines.reduce((total, line) => total + line.lineTotalSatang, 0);
}
