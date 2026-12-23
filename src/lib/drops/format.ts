// Drop numbers and piece codes as customers see them: drop 4, piece 12 → "04-12".

const two = (n: number) => String(n).padStart(2, "0");

export const dropLabel = (number: number) => `Drop ${two(number)}`;

export const pieceCode = (dropNumber: number, code: number) => `${two(dropNumber)}-${two(code)}`;

// Drop times are set and shown in Lagos time (WAT, UTC+1, no daylight saving).
const LAGOS = "Africa/Lagos";

/** "Sat 9 Jan · 7pm" */
export function dropTime(date: Date) {
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: LAGOS, weekday: "short", day: "numeric", month: "short" }).format(date);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: LAGOS, hour: "numeric", minute: "2-digit", hour12: true })
    .format(date)
    .replace(":00", "")
    .replace(/\s/g, "")
    .toLowerCase();
  return `${day} · ${time}`;
}

/** A datetime-local value ("2027-01-09T19:00") read as Lagos time. */
export function fromLagosInput(value: string) {
  return new Date(`${value}:00+01:00`);
}

/** The datetime-local value for a date, in Lagos time. */
export function toLagosInput(date: Date) {
  return new Date(date.getTime() + 3_600_000).toISOString().slice(0, 16);
}
