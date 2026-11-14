export type DeliveryOption = { date: string; label: string; productionDate: string };

function jakartaDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function addDays(date: string, amount: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + amount);
  return value.toISOString().slice(0, 10);
}

function labelDate(date: string) {
  const value = new Date(`${date}T00:00:00Z`);
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(value);
}

export function getPreorderSchedule(now = new Date()) {
  const today = jakartaDate(now);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  let daysUntilSaturday = (6 - weekday + 7) % 7;
  // Orders placed Saturday through Monday go to the next week's batch.
  if (weekday === 6 || weekday === 0 || weekday === 1) daysUntilSaturday += 7;
  const productionDate = addDays(today, daysUntilSaturday);
  const deliveryOptions: DeliveryOption[] = [1, 2].map((offset) => {
    const date = addDays(productionDate, offset);
    return { date, label: labelDate(date), productionDate };
  });
  return { productionDate, productionLabel: labelDate(productionDate), deliveryOptions };
}

export function getAdminProductionSaturday(now = new Date()) {
  const today = jakartaDate(now);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  let daysUntilSaturday = (6 - weekday + 7) % 7;
  if (weekday === 0 || weekday === 1) daysUntilSaturday += 7;
  return addDays(today, daysUntilSaturday);
}

export function getMinimumAdminOrderDate(now = new Date()) {
  return addDays(jakartaDate(now), 7);
}

export function isAllowedPreorderDate(date: string, now = new Date()) {
  return getPreorderSchedule(now).deliveryOptions.some((option) => option.date === date);
}
