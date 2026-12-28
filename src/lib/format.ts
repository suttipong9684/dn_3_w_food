const wholeBahtFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

export function formatTHB(satang: number): string {
  if (!Number.isInteger(satang)) {
    throw new RangeError("satang must be an integer");
  }

  const sign = satang < 0 ? "-" : "";
  const absoluteSatang = Math.abs(satang);
  const baht = Math.floor(absoluteSatang / 100);
  const remainingSatang = absoluteSatang % 100;

  return `${sign}฿${wholeBahtFormatter.format(baht)}.${String(
    remainingSatang,
  ).padStart(2, "0")}`;
}
