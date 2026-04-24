const IST = "Asia/Kolkata";

export function formatDateIST(
  dt: Date | string,
  opts?: Intl.DateTimeFormatOptions,
) {
  return new Date(dt).toLocaleDateString("en-IN", { timeZone: IST, ...opts });
}

export function formatTimeIST(
  dt: Date | string,
  opts?: Intl.DateTimeFormatOptions,
) {
  return new Date(dt).toLocaleTimeString("en-IN", { timeZone: IST, ...opts });
}

export function formatDateTimeIST(
  dt: Date | string,
  opts?: Intl.DateTimeFormatOptions,
) {
  return new Date(dt).toLocaleString("en-IN", { timeZone: IST, ...opts });
}

/** Returns "YYYY-MM-DD" in IST — use for dedup keys, not display. */
export function toISTDateSlug(dt: Date | string): string {
  // en-CA locale produces YYYY-MM-DD format
  return new Date(dt).toLocaleDateString("en-CA", { timeZone: IST });
}
