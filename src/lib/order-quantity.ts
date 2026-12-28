export const MIN_ITEM_QUANTITY = 1;
export const MAX_ITEM_QUANTITY = 99;

export function isValidOrderQuantity(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_ITEM_QUANTITY &&
    value <= MAX_ITEM_QUANTITY
  );
}
