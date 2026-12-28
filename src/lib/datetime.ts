const THAI_LOCALE = "th-TH";
const BANGKOK_TIME_ZONE = "Asia/Bangkok";

const bangkokDateTimeFormatter = new Intl.DateTimeFormat(THAI_LOCALE, {
  timeZone: BANGKOK_TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const relativeTimeFormatter = new Intl.RelativeTimeFormat(THAI_LOCALE, {
  numeric: "auto",
});

export function formatBangkokDateTime(date: Date): string {
  return bangkokDateTimeFormatter.format(date);
}

export function formatElapsedTimeThai(from: Date, now: Date = new Date()): string {
  const elapsedSeconds = Math.max(
    0,
    Math.floor((now.getTime() - from.getTime()) / 1000),
  );

  if (elapsedSeconds < 60) {
    return relativeTimeFormatter.format(-elapsedSeconds, "second");
  }

  const elapsedMinutes = Math.floor(elapsedSeconds / 60);

  if (elapsedMinutes < 60) {
    return relativeTimeFormatter.format(-elapsedMinutes, "minute");
  }

  const elapsedHours = Math.floor(elapsedMinutes / 60);

  if (elapsedHours < 24) {
    return relativeTimeFormatter.format(-elapsedHours, "hour");
  }

  return relativeTimeFormatter.format(-Math.floor(elapsedHours / 24), "day");
}
