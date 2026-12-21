const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
export const formatNumber = (value: number) => number.format(value);
export const formatMoney = (amount: number) => `${formatNumber(amount)} đ`;
export function formatShortMoney(amount: number) {
  const size = Math.abs(amount);
  if (size >= 1e9) return `${number.format(amount / 1e9)} tỷ`;
  if (size >= 1e6) return `${number.format(amount / 1e6)} tr`;
  if (size >= 1e3) return `${number.format(amount / 1e3)}k`;
  return number.format(amount);
}
export function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600),
    m = Math.floor((seconds % 3600) / 60),
    s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}
export const formatPace = (secondsPerKm: number) =>
  `${formatDuration(secondsPerKm)}/km`;
/** Digits only, so "45.000" and "45 000" both mean 45000. */
export const parseMoney = (text: string) => Number(text.replace(/\D/g, ""));
/** Accepts both decimal comma and decimal point; NaN when not a number. */
export const parseDecimal = (text: string) =>
  text.trim() ? Number(text.trim().replace(",", ".")) : NaN;
