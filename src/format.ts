/*! © Trulab Production. Developed by Trulab Studio Division. */
const money = new Intl.NumberFormat("ms-MY", { style: "currency", currency: "MYR", maximumFractionDigits: 0 });
const compact = new Intl.NumberFormat("ms-MY", { notation: "compact", maximumFractionDigits: 1 });
const number = new Intl.NumberFormat("ms-MY", { maximumFractionDigits: 2 });
const dayLabel = new Intl.DateTimeFormat("ms-MY", { day: "numeric", month: "short", timeZone: "UTC" });
const dayLong = new Intl.DateTimeFormat("ms-MY", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const exact = new Intl.NumberFormat("ms-MY", { style: "currency", currency: "MYR", minimumFractionDigits: 2 });

export const rm = (sen: number) => money.format(sen / 100);
export const rmSen = (sen: number) => exact.format(sen / 100);
export const rmShort = (sen: number) => `RM${compact.format(sen / 100)}`;
export const grams = (g: number) => `${number.format(g)} g`;
export const count = (n: number) => number.format(n);
export const shortDay = (iso: string) => dayLabel.format(new Date(`${iso}T00:00:00Z`));
export const longDay = (iso: string) => dayLong.format(new Date(`${iso}T00:00:00Z`));

export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });

export function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const fullDay = new Intl.DateTimeFormat("ms-MY", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const clockTime = new Intl.DateTimeFormat("ms-MY", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
const stamp = (local: string) => new Date(`${local.replace(" ", "T")}Z`);

export const dateOf = (local: string) => fullDay.format(stamp(local));
export const timeOf = (local: string) => clockTime.format(stamp(local));
