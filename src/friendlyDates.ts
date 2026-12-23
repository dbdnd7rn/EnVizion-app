/** Plain day and time wording for care screens, such as "Today" and "6:00 AM". */
import {
  formatDoctorVisitDate,
  parseDoctorVisitDate,
  parseDoctorVisitTime,
} from "./doctorVisitDateTimeHelpers.ts";

export function localDay(value: Date) {
  return formatDoctorVisitDate(value.getFullYear(), value.getMonth(), value.getDate());
}

export function addDays(day: string, amount: number) {
  const date = parseDoctorVisitDate(day);
  if (!date) return day;
  date.setDate(date.getDate() + amount);
  return localDay(date);
}

export function friendlyDay(day: string, now = new Date()) {
  const date = parseDoctorVisitDate(day);
  if (!date) return "Choose a day";
  const today = localDay(now);
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  if (day === addDays(today, -1)) return "Yesterday";
  const nearby = Math.abs(date.getTime() - now.getTime()) < 180 * 24 * 60 * 60_000;
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(nearby ? {} : { year: "numeric" }),
  });
}

/** The same wording for the middle of a sentence: "today" instead of "Today". */
export function inSentence(text: string) {
  return text.replace(/^(Today|Tomorrow|Yesterday)/, (word) => word.toLowerCase());
}

export function friendlyTime(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

export function friendlyDateTime(iso: string, now = new Date()) {
  return `${friendlyDay(localDay(new Date(iso)), now)}, ${friendlyTime(iso)}`;
}

export function friendlyRange(startIso: string, endIso: string) {
  const start = localDay(new Date(startIso));
  const end = localDay(new Date(endIso));
  const until =
    end === start
      ? friendlyTime(endIso)
      : end === addDays(start, 1)
        ? `${friendlyTime(endIso)} next day`
        : `${friendlyTime(endIso)} on ${friendlyDay(end)}`;
  return `${friendlyTime(startIso)} to ${until}`;
}

/** The day a period ends when it starts on `day`: the next day if the end is not later than the start. */
export function endDayFor(day: string, startTime: string, endTime: string) {
  return endTime <= startTime ? addDays(day, 1) : day;
}

/** Moves "14:23" to the next tap-friendly time, such as "15:00". Returns the day too, in case it passes midnight. */
export function nextHour(now = new Date()) {
  const next = new Date(now);
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return { day: localDay(next), time: `${String(next.getHours()).padStart(2, "0")}:00` };
}

export function timeParts(time: string) {
  const parsed = parseDoctorVisitTime(time) ?? { hour: 9, minute: 0 };
  return {
    hour: parsed.hour % 12 || 12,
    minute: parsed.minute,
    afternoon: parsed.hour >= 12,
  };
}

export function timeFromParts(hour: number, minute: number, afternoon: boolean) {
  const hour24 = (hour % 12) + (afternoon ? 12 : 0);
  return `${String(hour24).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** "45 min", "2 hours" or "2 hours 35 min". */
export function lengthOfTime(minutes: number) {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / 60);
  const rest = safe % 60;
  const hourText = hours ? `${hours} ${hours === 1 ? "hour" : "hours"}` : "";
  return [hourText, rest || !hours ? `${rest} min` : ""].filter(Boolean).join(" ");
}
