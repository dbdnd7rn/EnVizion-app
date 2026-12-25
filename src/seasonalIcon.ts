/**
 * Which seasonal version of the EnVizion Life icon is showing, following the
 * US calendar and the date on the person's own device. Each name matches
 * assets/seasonal/<name>.png and the alternate icon of that name in app.json.
 */
export const SEASONAL_ICONS = [
  "Winter",
  "NewYear",
  "Valentines",
  "StPatricks",
  "Easter",
  "Spring",
  "Summer",
  "IndependenceDay",
  "Fall",
  "Halloween",
  "Thanksgiving",
  "Christmas",
] as const;
export type SeasonalIcon = (typeof SEASONAL_ICONS)[number];

/** Month and day as one comparable number: July 4 is 704. */
const monthDay = (date: Date) => (date.getMonth() + 1) * 100 + date.getDate();

/** Western Easter Sunday (Gregorian computus). */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const e = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7;
  const f = d + e - 7 * Math.floor((a + 11 * d + 22 * e) / 451) + 114;
  return new Date(year, Math.floor(f / 31) - 1, (f % 31) + 1);
}

/** US Thanksgiving: the fourth Thursday of November. */
export function thanksgivingDay(year: number): Date {
  const firstWeekday = new Date(year, 10, 1).getDay();
  return new Date(year, 10, 1 + ((4 - firstWeekday + 7) % 7) + 21);
}

export function seasonalIconFor(date: Date): SeasonalIcon {
  const year = date.getFullYear();
  const today = monthDay(date);
  const between = (from: number, to: number) => today >= from && today <= to;

  // Holidays come before the season they fall in.
  if (today >= 1227 || today <= 102) return "NewYear";
  if (between(207, 214)) return "Valentines";
  const easter = easterSunday(year);
  const palmSunday = new Date(year, easter.getMonth(), easter.getDate() - 7);
  if (between(monthDay(palmSunday), monthDay(easter))) return "Easter";
  if (between(310, 317)) return "StPatricks";
  if (between(628, 705)) return "IndependenceDay";
  if (between(1015, 1031)) return "Halloween";
  const thanksgiving = monthDay(thanksgivingDay(year));
  if (between(1110, thanksgiving)) return "Thanksgiving";
  if (between(thanksgiving + 1, 1226)) return "Christmas";

  if (between(320, 619)) return "Spring";
  if (between(620, 921)) return "Summer";
  if (between(922, 1220)) return "Fall";
  return "Winter";
}
