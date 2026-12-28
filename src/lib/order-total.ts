export type OrderTotalItem = {
  unitPriceSatang: number;
  quantity: number;
};

export function orderTotalSatang(items: readonly OrderTotalItem[]): number {
  return items.reduce(
    (total, item) => total + item.unitPriceSatang * item.quantity,
    0,
  );
}
