/**
 * A datetime-local input's value ("2026-12-22T22:00") read and written in the platform's time zone (board P21), so
 * operators in different places see the same times. ISO instants in the settings, local wall time on the page.
 */
function parts(date: Date, timeZone: string) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function toLocalInput(iso: string, timeZone: string): string {
  return iso ? parts(new Date(iso), timeZone) : "";
}

export function fromLocalInput(local: string, timeZone: string): string {
  if (!local) return "";
  // Read as UTC, then move by the zone's offset at that moment (twice, for the hour a clock change skips).
  let guess = new Date(`${local}:00Z`).getTime();
  for (let i = 0; i < 2; i++) {
    const shown = new Date(`${parts(new Date(guess), timeZone)}:00Z`).getTime();
    guess += new Date(`${local}:00Z`).getTime() - shown;
  }
  return new Date(guess).toISOString();
}
