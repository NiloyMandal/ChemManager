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

/**
 * CRITICAL: Convert a datetime picked by user (via HTML date/time input) to ISO string.
 * 
 * Problem: HTML input[type="datetime-local"] returns a datetime in browser's LOCAL timezone,
 * not IST. If browser is set to UTC, a user picking "12:00" will get a Date representing 12:00 UTC,
 * not 12:00 IST, causing a ~5.5 hour mismatch.
 * 
 * Solution: This function assumes the user INTENDED to select IST time, and converts it accordingly.
 * - Input: datetime-local value "2026-04-24T12:00:00"
 * - Interpretation: "User meant 12:00 IST, not 12:00 in browser's timezone"
 * - Output: ISO string representing that IST time in UTC
 * 
 * @param localDatetimeValue - Value from input[type="datetime-local"] (e.g., "2026-04-24T12:00:00")
 * @returns - ISO string in UTC that represents the IST time the user selected
 * 
 * @example
 * // User picks "2026-04-24 14:30" via date picker
 * const utcIsoString = userPickedDatetimeToIST("2026-04-24T14:30:00");
 * // utcIsoString = "2026-04-24T09:00:00.000Z" (14:30 IST = 09:00 UTC)
 * // Send this to backend API
 */
export function userPickedDatetimeToIST(localDatetimeValue: string): string {
  if (!localDatetimeValue) {
    throw new Error("localDatetimeValue cannot be empty");
  }

  // Parse the datetime-local value as if it's literally what the user selected
  // "2026-04-24T14:30:00" → Date object representing that moment
  const userSelectedDate = new Date(localDatetimeValue);

  // Get the browser's local offset from UTC (in minutes)
  const browserOffsetMinutes = userSelectedDate.getTimezoneOffset();

  // IST offset from UTC is +5:30 (constant, India doesn't observe DST)
  const istOffsetMinutes = -330; // +5:30 = -(-5:30) = -330 when getTimezoneOffset convention is used

  // Calculate the difference between browser timezone and IST
  const offsetDiffMinutes = browserOffsetMinutes - istOffsetMinutes;

  // Create a new date by offsetting the user's selection
  // If browser is UTC (offset 0) and IST is +5:30 (offset -330):
  //   offsetDiff = 0 - (-330) = 330 minutes = 5.5 hours
  //   A 12:00 selection should become 12:00 - 5:30 = 6:30 UTC
  // But we want 12:00 IST = 6:30 UTC, so:
  //   We need to ADD the offset difference to the user's time
  const adjustedTime = new Date(userSelectedDate.getTime() + offsetDiffMinutes * 60 * 1000);

  // Return as ISO string (UTC)
  return adjustedTime.toISOString();
}

/**
 * CRITICAL: Convert UTC datetime (from API) to IST for displaying in HTML input[type="datetime-local"].
 * 
 * This is the inverse of userPickedDatetimeToIST().
 * - Input: ISO string from API "2026-04-24T09:00:00.000Z" (UTC)
 * - Output: datetime-local value "2026-04-24T14:30:00" (IST representation)
 * 
 * @param apiUtcString - ISO datetime string from backend API (in UTC)
 * @returns - datetime-local compatible string (YYYY-MM-DDTHH:mm:ss)
 * 
 * @example
 * // API returns "2026-04-24T09:00:00.000Z"
 * const localValue = apiUtcToLocalDatetime("2026-04-24T09:00:00.000Z");
 * // localValue = "2026-04-24T14:30:00" (displayed as IST time)
 * // Set this to input[type="datetime-local"] .value
 */
export function apiUtcToLocalDatetime(apiUtcString: string): string {
  if (!apiUtcString) {
    throw new Error("apiUtcString cannot be empty");
  }

  const utcDate = new Date(apiUtcString);

  // Get the browser's local offset from UTC (in minutes)
  const browserOffsetMinutes = utcDate.getTimezoneOffset();

  // IST offset from UTC
  const istOffsetMinutes = -330; // +5:30

  // Calculate difference
  const offsetDiffMinutes = browserOffsetMinutes - istOffsetMinutes;

  // Adjust the UTC date to IST
  const istDate = new Date(utcDate.getTime() + offsetDiffMinutes * 60 * 1000);

  // Format as "YYYY-MM-DDTHH:mm:ss" for datetime-local input
  const year = istDate.getUTCFullYear();
  const month = String(istDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(istDate.getUTCDate()).padStart(2, "0");
  const hours = String(istDate.getUTCHours()).padStart(2, "0");
  const minutes = String(istDate.getUTCMinutes()).padStart(2, "0");
  const seconds = String(istDate.getUTCSeconds()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
}

/**
 * Format a UTC datetime (from API) as human-readable IST string.
 * @example "24 Apr 2026, 2:30 PM IST"
 */
export function formatAPIDatetimeAsIST(apiUtcString: string): string {
  if (!apiUtcString) return "N/A";
  return formatDateTimeIST(apiUtcString);
}

/**
 * Convert a date-only value (from input[type="date"]) to IST datetime for API.
 * Assumes the user selected a date at midnight IST.
 * 
 * @param dateValue - "YYYY-MM-DD" format from input[type="date"]
 * @returns - ISO string in UTC representing midnight IST on that date
 * 
 * @example
 * // User selects "2026-04-24"
 * const isoString = dateToIST("2026-04-24");
 * // Returns "2026-04-23T18:30:00.000Z" (00:00 IST = 18:30 prev UTC)
 */
export function dateToIST(dateValue: string): string {
  if (!dateValue) {
    throw new Error("dateValue cannot be empty");
  }

  // Parse the date as "YYYY-MM-DD" → treat as midnight IST
  const [year, month, day] = dateValue.split("-").map(Number);
  const istMidnight = new Date(year, month - 1, day, 0, 0, 0);

  // Browser's timezone offset
  const browserOffsetMinutes = istMidnight.getTimezoneOffset();
  const istOffsetMinutes = -330; // IST is UTC+5:30
  const offsetDiffMinutes = browserOffsetMinutes - istOffsetMinutes;

  // Adjust to UTC
  const utcTime = new Date(istMidnight.getTime() + offsetDiffMinutes * 60 * 1000);
  return utcTime.toISOString();
}
