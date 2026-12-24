import type { LangCode } from '../contexts/AuthContext';

export const IST_TIMEZONE = 'Asia/Kolkata';

// Global storefront fallback defaults
export const DEFAULT_OPEN_TIME = '12:00'; // 12:00 PM IST
export const DEFAULT_CLOSE_TIME = '22:00'; // 10:00 PM IST
export const DEFAULT_OPEN_MINUTES = 12 * 60; // 720
export const DEFAULT_CLOSE_MINUTES = 22 * 60; // 1320

// Dedicated restaurant schedule defaults (12:00 PM Noon – 10:00 PM Night IST)
export const DEFAULT_RESTAURANT_OPEN_TIME = '12:00';
export const DEFAULT_RESTAURANT_CLOSE_TIME = '22:00';
export const DEFAULT_RESTAURANT_OPEN_MINUTES = 12 * 60; // 720
export const DEFAULT_RESTAURANT_CLOSE_MINUTES = 22 * 60; // 1320

export type ManualOverrideMode = 'auto' | 'open' | 'closed';

export type BusinessCloseReason =
  | 'open'
  | 'global_paused'
  | 'manual_closed'
  | 'outside_hours';

export interface RestaurantScheduleResolution {
  isOpen: boolean;
  withinOperatingHours: boolean;
  manualOverride: ManualOverrideMode;
  isManualOverride: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  scheduleLabelEn: string;
  scheduleLabelHi: string;
  nextActionEn: string;
  nextActionHi: string;
  nextOpenTimeTextEn: string;
  nextOpenTimeTextHi: string;
  istClockText: string;
}

export interface ScheduleValidationResult {
  valid: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  errorEn?: string;
  errorHi?: string;
}

export interface Time12hParts {
  hour12: number; // 1..12
  minute: number; // 0..59
  period: 'AM' | 'PM';
}

/**
 * Validates and normalizes an "HH:mm" string (00:00 - 23:59).
 */
export function normalizeHHMM(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return fallback;
  const hh = match[1].padStart(2, '0');
  const mm = match[2];
  return `${hh}:${mm}`;
}

/**
 * Checks whether a string is strictly valid "HH:mm" 24-hour format.
 */
export function isValidHHMM(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(raw.trim());
}

/**
 * Converts "HH:mm" into minutes since midnight [0..1439].
 */
export function parseTimeToMinutes(raw: unknown, fallbackMinutes: number): number {
  if (typeof raw !== 'string') return fallbackMinutes;
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(raw.trim());
  if (!match) return fallbackMinutes;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  const total = hh * 60 + mm;
  if (!Number.isFinite(total) || total < 0 || total > 1439) return fallbackMinutes;
  return total;
}

export function minutesToHHMM(totalMinutes: number): string {
  const safe = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(safe / 60);
  const mm = safe % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function hhmmTo12hParts(hhmm: string, fallback = DEFAULT_RESTAURANT_OPEN_TIME): Time12hParts {
  const clean = normalizeHHMM(hhmm, fallback);
  const mins = parseTimeToMinutes(clean, DEFAULT_RESTAURANT_OPEN_MINUTES);
  const h24 = Math.floor(mins / 60);
  const minute = mins % 60;
  const period: 'AM' | 'PM' = h24 < 12 ? 'AM' : 'PM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, period };
}

export function parts12hToHHMM(hour12: number, minute: number, period: 'AM' | 'PM'): string {
  const cleanH12 = Math.max(1, Math.min(12, Math.round(hour12)));
  const cleanMin = Math.max(0, Math.min(59, Math.round(minute)));
  let h24 = cleanH12 % 12;
  if (period === 'PM') {
    h24 += 12;
  }
  return `${String(h24).padStart(2, '0')}:${String(cleanMin).padStart(2, '0')}`;
}

/**
 * Validates that opening & closing times are valid HH:mm strings and
 * closing time is strictly later than opening time on the same day.
 */
export function validateRestaurantSchedule(
  rawOpenTime: unknown,
  rawCloseTime: unknown
): ScheduleValidationResult {
  const openTime = normalizeHHMM(rawOpenTime, '');
  const closeTime = normalizeHHMM(rawCloseTime, '');

  if (!openTime || !closeTime) {
    return {
      valid: false,
      openTime: DEFAULT_RESTAURANT_OPEN_TIME,
      closeTime: DEFAULT_RESTAURANT_CLOSE_TIME,
      openMinutes: DEFAULT_RESTAURANT_OPEN_MINUTES,
      closeMinutes: DEFAULT_RESTAURANT_CLOSE_MINUTES,
      errorEn: 'Please choose valid opening and closing times.',
      errorHi: 'कृपया खुलने और बंद होने का सही समय चुनें।',
    };
  }

  const openMinutes = parseTimeToMinutes(openTime, -1);
  const closeMinutes = parseTimeToMinutes(closeTime, -1);
  if (openMinutes < 0 || closeMinutes < 0 || openMinutes > 1439 || closeMinutes > 1439) {
    return {
      valid: false,
      openTime,
      closeTime,
      openMinutes: DEFAULT_RESTAURANT_OPEN_MINUTES,
      closeMinutes: DEFAULT_RESTAURANT_CLOSE_MINUTES,
      errorEn: 'Invalid time selected.',
      errorHi: 'अमान्य समय चुना गया है।',
    };
  }

  if (closeMinutes <= openMinutes) {
    return {
      valid: false,
      openTime,
      closeTime,
      openMinutes,
      closeMinutes,
      errorEn: 'Closing time must be strictly later than opening time (for example, 12:00 PM to 10:00 PM).',
      errorHi: 'बंद होने का समय खुलने के समय के बाद का होना चाहिए (उदाहरण: दोपहर 12:00 से रात 10:00)।',
    };
  }

  return {
    valid: true,
    openTime,
    closeTime,
    openMinutes,
    closeMinutes,
  };
}

/**
 * Returns minutes since midnight in Indian Standard Time (Asia/Kolkata, UTC+5:30).
 */
export function getIstClockParts(nowMs: number = Date.now()): {
  hours: number;
  minutes: number;
  totalMinutes: number;
  formattedTime12h: string;
} {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const parts = formatter.formatToParts(new Date(nowMs));
    const hourPart = parts.find((p) => p.type === 'hour')?.value ?? '0';
    const minutePart = parts.find((p) => p.type === 'minute')?.value ?? '0';
    let hours = Number(hourPart);
    if (hours === 24) hours = 0;
    const minutes = Number(minutePart);
    if (Number.isFinite(hours) && Number.isFinite(minutes)) {
      const totalMinutes = hours * 60 + minutes;
      return {
        hours,
        minutes,
        totalMinutes,
        formattedTime12h: formatMinutes12h(totalMinutes, 'en'),
      };
    }
  } catch {
    // Fallback below uses deterministic UTC+5:30 offset (IST has no DST)
  }

  const istDate = new Date(nowMs + 330 * 60 * 1000);
  const hours = istDate.getUTCHours();
  const minutes = istDate.getUTCMinutes();
  const totalMinutes = hours * 60 + minutes;
  return {
    hours,
    minutes,
    totalMinutes,
    formattedTime12h: formatMinutes12h(totalMinutes, 'en'),
  };
}

export function getIstMinutesNow(nowMs: number = Date.now()): number {
  return getIstClockParts(nowMs).totalMinutes;
}

export function formatMinutes12h(totalMinutes: number, lang: LangCode = 'en'): string {
  const safe = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(safe / 60);
  const mins = safe % 60;
  const mmStr = String(mins).padStart(2, '0');
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  if (lang === 'hi') {
    const period =
      h24 < 4
        ? 'रात'
        : h24 < 12
        ? 'सुबह'
        : h24 < 16
        ? 'दोपहर'
        : h24 < 20
        ? 'शाम'
        : 'रात';
    return `${period} ${h12}:${mmStr} बजे`;
  }
  const suffix = h24 < 12 ? 'AM' : 'PM';
  return `${h12}:${mmStr} ${suffix}`;
}

export function formatHHMM12h(hhmm: string, lang: LangCode = 'en'): string {
  const mins = parseTimeToMinutes(hhmm, DEFAULT_RESTAURANT_OPEN_MINUTES);
  return formatMinutes12h(mins, lang);
}

/**
 * Checks whether current IST minute-of-day is inside [openMinutes, closeMinutes).
 */
export function isWithinScheduleMinutes(
  istMinutes: number,
  openMinutes: number,
  closeMinutes: number
): boolean {
  if (openMinutes < closeMinutes) {
    return istMinutes >= openMinutes && istMinutes < closeMinutes;
  }
  if (openMinutes === closeMinutes) return true;
  return istMinutes >= openMinutes || istMinutes < closeMinutes;
}

export function getNextOpeningLabel(
  istMinutes: number,
  openMinutes: number,
  closeMinutes: number,
  lang: LangCode
): string {
  const formatted = formatMinutes12h(openMinutes, lang);
  if (openMinutes < closeMinutes) {
    const isToday = istMinutes < openMinutes;
    if (lang === 'hi') {
      return isToday ? `आज ${formatted} IST पर खुलेगा` : `कल ${formatted} IST पर खुलेगा`;
    }
    return isToday ? `Opens today at ${formatted} IST` : `Opens tomorrow at ${formatted} IST`;
  }
  if (lang === 'hi') {
    return `आज ${formatted} IST पर खुलेगा`;
  }
  return `Opens today at ${formatted} IST`;
}

export function getNextClosingLabel(
  closeMinutes: number,
  lang: LangCode
): string {
  const formatted = formatMinutes12h(closeMinutes, lang);
  if (lang === 'hi') {
    return `आज ${formatted} IST पर बंद होगा`;
  }
  return `Closes today at ${formatted} IST`;
}

export function normalizeManualOverride(raw: unknown): ManualOverrideMode {
  if (raw === 'open' || raw === 'closed' || raw === 'auto') {
    return raw;
  }
  return 'auto';
}

/**
 * Resolves the authoritative restaurant open/closed status for a restaurant
 * using India Standard Time (Asia/Kolkata) and optional manual override.
 */
export function resolveRestaurantScheduleStatus(params: {
  openTime?: string;
  closeTime?: string;
  manualOverride?: ManualOverrideMode;
  nowMs?: number;
}): RestaurantScheduleResolution {
  const {
    openTime: rawOpenTime,
    closeTime: rawCloseTime,
    manualOverride: rawOverride,
    nowMs = Date.now(),
  } = params;

  let openTime = normalizeHHMM(rawOpenTime, DEFAULT_RESTAURANT_OPEN_TIME);
  let closeTime = normalizeHHMM(rawCloseTime, DEFAULT_RESTAURANT_CLOSE_TIME);
  let openMinutes = parseTimeToMinutes(openTime, DEFAULT_RESTAURANT_OPEN_MINUTES);
  let closeMinutes = parseTimeToMinutes(closeTime, DEFAULT_RESTAURANT_CLOSE_MINUTES);

  // Guard against corrupt saved pairs: fall back safely to 12:00 PM – 10:00 PM IST
  if (closeMinutes <= openMinutes) {
    openTime = DEFAULT_RESTAURANT_OPEN_TIME;
    closeTime = DEFAULT_RESTAURANT_CLOSE_TIME;
    openMinutes = DEFAULT_RESTAURANT_OPEN_MINUTES;
    closeMinutes = DEFAULT_RESTAURANT_CLOSE_MINUTES;
  }

  const manualOverride = normalizeManualOverride(rawOverride);
  const clock = getIstClockParts(nowMs);
  const withinOperatingHours = isWithinScheduleMinutes(
    clock.totalMinutes,
    openMinutes,
    closeMinutes
  );

  const isOpen =
    manualOverride === 'open'
      ? true
      : manualOverride === 'closed'
      ? false
      : withinOperatingHours;

  const isManualOverride = manualOverride !== 'auto';
  const nextOpenTimeTextEn = getNextOpeningLabel(clock.totalMinutes, openMinutes, closeMinutes, 'en');
  const nextOpenTimeTextHi = getNextOpeningLabel(clock.totalMinutes, openMinutes, closeMinutes, 'hi');
  const nextCloseTimeTextEn = getNextClosingLabel(closeMinutes, 'en');
  const nextCloseTimeTextHi = getNextClosingLabel(closeMinutes, 'hi');

  const nextActionEn =
    manualOverride === 'open'
      ? `Manual Override Active (Forced OPEN · Scheduled ${formatMinutes12h(openMinutes, 'en')} – ${formatMinutes12h(closeMinutes, 'en')} IST)`
      : manualOverride === 'closed'
      ? `Manual Override Active (Forced CLOSED · ${nextOpenTimeTextEn})`
      : withinOperatingHours
      ? nextCloseTimeTextEn
      : nextOpenTimeTextEn;

  const nextActionHi =
    manualOverride === 'open'
      ? `मैनुअल ओवरराइड सक्रिय (ज़बरदस्ती खुला · समय ${formatMinutes12h(openMinutes, 'hi')} – ${formatMinutes12h(closeMinutes, 'hi')} IST)`
      : manualOverride === 'closed'
      ? `मैनुअल ओवरराइड सक्रिय (ज़बरदस्ती बंद · ${nextOpenTimeTextHi})`
      : withinOperatingHours
      ? nextCloseTimeTextHi
      : nextOpenTimeTextHi;

  return {
    isOpen,
    withinOperatingHours,
    manualOverride,
    isManualOverride,
    openTime,
    closeTime,
    openMinutes,
    closeMinutes,
    scheduleLabelEn: `${formatMinutes12h(openMinutes, 'en')} – ${formatMinutes12h(
      closeMinutes,
      'en'
    )} IST`,
    scheduleLabelHi: `${formatMinutes12h(openMinutes, 'hi')} – ${formatMinutes12h(
      closeMinutes,
      'hi'
    )} IST`,
    nextActionEn,
    nextActionHi,
    nextOpenTimeTextEn,
    nextOpenTimeTextHi,
    istClockText: `${clock.formattedTime12h} IST`,
  };
}

// --- Street Food Vendor Individual Schedules (supports past-midnight & weekly schedule) ---

export const DEFAULT_VENDOR_OPEN_TIME = '10:00'; // 10:00 AM IST
export const DEFAULT_VENDOR_CLOSE_TIME = '22:00'; // 10:00 PM IST
export const DEFAULT_VENDOR_OPEN_MINUTES = 10 * 60;
export const DEFAULT_VENDOR_CLOSE_MINUTES = 22 * 60;

// Morning Breakfast (Nagri Nashta Center) defaults (6:00 AM – 11:00 AM IST)
export const DEFAULT_BREAKFAST_OPEN_TIME = '06:00';
export const DEFAULT_BREAKFAST_CLOSE_TIME = '11:00';
export const DEFAULT_BREAKFAST_OPEN_MINUTES = 6 * 60; // 360
export const DEFAULT_BREAKFAST_CLOSE_MINUTES = 11 * 60; // 660
export const DEFAULT_BREAKFAST_CLOSED_MSG_EN = 'Breakfast is currently unavailable. See you tomorrow!';
export const DEFAULT_BREAKFAST_CLOSED_MSG_HI = 'नाश्ता अभी उपलब्ध नहीं है। कल फिर मिलते हैं!';

export type WeekdayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export const WEEKDAY_KEYS: WeekdayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const WEEKDAY_LABELS_EN: Record<WeekdayKey, string> = {
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
  sun: 'Sunday',
};

export const WEEKDAY_LABELS_HI: Record<WeekdayKey, string> = {
  mon: 'सोमवार',
  tue: 'मंगलवार',
  wed: 'बुधवार',
  thu: 'गुरुवार',
  fri: 'शुक्रवार',
  sat: 'शनिवार',
  sun: 'रविवार',
};

export interface DailyScheduleEntry {
  enabled: boolean;
  openTime: string;
  closeTime: string;
}

export type WeeklyVendorSchedule = Partial<Record<WeekdayKey, DailyScheduleEntry>>;

export function buildDefaultWeeklySchedule(
  openTime = DEFAULT_VENDOR_OPEN_TIME,
  closeTime = DEFAULT_VENDOR_CLOSE_TIME
): Record<WeekdayKey, DailyScheduleEntry> {
  const safeOpen = normalizeHHMM(openTime, DEFAULT_VENDOR_OPEN_TIME);
  const safeClose = normalizeHHMM(closeTime, DEFAULT_VENDOR_CLOSE_TIME);
  return {
    mon: { enabled: true, openTime: safeOpen, closeTime: safeClose },
    tue: { enabled: true, openTime: safeOpen, closeTime: safeClose },
    wed: { enabled: true, openTime: safeOpen, closeTime: safeClose },
    thu: { enabled: true, openTime: safeOpen, closeTime: safeClose },
    fri: { enabled: true, openTime: safeOpen, closeTime: safeClose },
    sat: { enabled: true, openTime: safeOpen, closeTime: safeClose },
    sun: { enabled: true, openTime: safeOpen, closeTime: safeClose },
  };
}

export function sanitizeWeeklyVendorSchedule(
  raw: unknown,
  fallbackOpen = DEFAULT_VENDOR_OPEN_TIME,
  fallbackClose = DEFAULT_VENDOR_CLOSE_TIME
): WeeklyVendorSchedule | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const clean: WeeklyVendorSchedule = {};
  let hasAny = false;
  for (const key of WEEKDAY_KEYS) {
    const entry = obj[key];
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    const openTime = normalizeHHMM(e.openTime, fallbackOpen);
    const closeTime = normalizeHHMM(e.closeTime, fallbackClose);
    clean[key] = {
      enabled: e.enabled !== false,
      openTime,
      closeTime,
    };
    hasAny = true;
  }
  return hasAny ? clean : undefined;
}

export function getIstDayOfWeekKey(nowMs: number = Date.now()): WeekdayKey {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      weekday: 'short',
    });
    const short = formatter.format(new Date(nowMs)).toLowerCase().slice(0, 3);
    if (short === 'mon' || short === 'tue' || short === 'wed' || short === 'thu' || short === 'fri' || short === 'sat' || short === 'sun') {
      return short;
    }
  } catch {
    // Fallback below
  }
  const istDate = new Date(nowMs + 330 * 60 * 1000);
  const idx = istDate.getUTCDay(); // 0=Sun..6=Sat
  const map: WeekdayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return map[idx] || 'mon';
}

export function getWeekdayKeyOffset(baseKey: WeekdayKey, offsetDays: number): WeekdayKey {
  const idx = WEEKDAY_KEYS.indexOf(baseKey);
  const safeIdx = idx < 0 ? 0 : idx;
  return WEEKDAY_KEYS[((safeIdx + offsetDays) % 7 + 7) % 7];
}

/**
 * Validates Street Food vendor daily timings and optional weekly schedule.
 * Supports overnight / past-midnight closing times (e.g., 16:00 to 01:00 IST)
 * as long as openTime !== closeTime.
 */
export function validateVendorSchedule(
  rawOpenTime: unknown,
  rawCloseTime: unknown,
  weeklySchedule?: WeeklyVendorSchedule
): ScheduleValidationResult {
  const openTime = normalizeHHMM(rawOpenTime, '');
  const closeTime = normalizeHHMM(rawCloseTime, '');

  if (!openTime || !closeTime) {
    return {
      valid: false,
      openTime: DEFAULT_VENDOR_OPEN_TIME,
      closeTime: DEFAULT_VENDOR_CLOSE_TIME,
      openMinutes: DEFAULT_VENDOR_OPEN_MINUTES,
      closeMinutes: DEFAULT_VENDOR_CLOSE_MINUTES,
      errorEn: 'Please choose valid opening and closing times.',
      errorHi: 'कृपया खुलने और बंद होने का सही समय चुनें।',
    };
  }

  const openMinutes = parseTimeToMinutes(openTime, -1);
  const closeMinutes = parseTimeToMinutes(closeTime, -1);
  if (openMinutes < 0 || closeMinutes < 0 || openMinutes > 1439 || closeMinutes > 1439) {
    return {
      valid: false,
      openTime,
      closeTime,
      openMinutes: DEFAULT_VENDOR_OPEN_MINUTES,
      closeMinutes: DEFAULT_VENDOR_CLOSE_MINUTES,
      errorEn: 'Invalid time selected.',
      errorHi: 'अमान्य समय चुना गया है।',
    };
  }

  if (openMinutes === closeMinutes) {
    return {
      valid: false,
      openTime,
      closeTime,
      openMinutes,
      closeMinutes,
      errorEn: 'Opening and closing times cannot be identical.',
      errorHi: 'खुलने और बंद होने का समय एक जैसा नहीं हो सकता।',
    };
  }

  if (weeklySchedule) {
    for (const day of WEEKDAY_KEYS) {
      const entry = weeklySchedule[day];
      if (!entry || !entry.enabled) continue;
      const dOpen = normalizeHHMM(entry.openTime, '');
      const dClose = normalizeHHMM(entry.closeTime, '');
      if (!dOpen || !dClose || dOpen === dClose) {
        return {
          valid: false,
          openTime,
          closeTime,
          openMinutes,
          closeMinutes,
          errorEn: `Invalid timings set for ${WEEKDAY_LABELS_EN[day]}. Opening and closing time cannot be identical.`,
          errorHi: `${WEEKDAY_LABELS_HI[day]} के लिए अमान्य समय सेट है। खुलने और बंद होने का समय अलग होना चाहिए।`,
        };
      }
    }
  }

  return {
    valid: true,
    openTime,
    closeTime,
    openMinutes,
    closeMinutes,
  };
}

function getEffectiveDaySchedule(
  dayKey: WeekdayKey,
  dailyOpenTime: string,
  dailyCloseTime: string,
  weeklySchedule?: WeeklyVendorSchedule
): DailyScheduleEntry {
  const custom = weeklySchedule?.[dayKey];
  if (custom) {
    const o = normalizeHHMM(custom.openTime, dailyOpenTime);
    const c = normalizeHHMM(custom.closeTime, dailyCloseTime);
    if (o !== c) {
      return { enabled: custom.enabled, openTime: o, closeTime: c };
    }
  }
  return { enabled: true, openTime: dailyOpenTime, closeTime: dailyCloseTime };
}

/**
 * Resolves live IST open/closed status for a Street Food vendor.
 * Handles:
 *  - Manual overrides ('open' | 'closed' | 'auto')
 *  - Master scheduleEnabled toggle (when false, always open unless manually closed)
 *  - Same-day ranges (e.g. 10:00 – 22:00) AND past-midnight overnight ranges (e.g. 16:00 – 01:00)
 *  - Per-day Monday–Sunday weeklySchedule overrides
 */
export function resolveVendorScheduleStatus(params: {
  openTime?: string;
  closeTime?: string;
  scheduleEnabled?: boolean;
  manualOverride?: ManualOverrideMode;
  weeklySchedule?: WeeklyVendorSchedule;
  nowMs?: number;
}): RestaurantScheduleResolution {
  const {
    openTime: rawOpenTime,
    closeTime: rawCloseTime,
    scheduleEnabled = true,
    manualOverride: rawOverride,
    weeklySchedule,
    nowMs = Date.now(),
  } = params;

  let defaultOpenTime = normalizeHHMM(rawOpenTime, DEFAULT_VENDOR_OPEN_TIME);
  let defaultCloseTime = normalizeHHMM(rawCloseTime, DEFAULT_VENDOR_CLOSE_TIME);
  if (defaultOpenTime === defaultCloseTime) {
    defaultOpenTime = DEFAULT_VENDOR_OPEN_TIME;
    defaultCloseTime = DEFAULT_VENDOR_CLOSE_TIME;
  }

  const manualOverride = normalizeManualOverride(rawOverride);
  const clock = getIstClockParts(nowMs);
  const todayKey = getIstDayOfWeekKey(nowMs);
  const yesterdayKey = getWeekdayKeyOffset(todayKey, -1);

  const todayEntry = getEffectiveDaySchedule(todayKey, defaultOpenTime, defaultCloseTime, weeklySchedule);
  const yesterdayEntry = getEffectiveDaySchedule(yesterdayKey, defaultOpenTime, defaultCloseTime, weeklySchedule);

  const openMinutes = parseTimeToMinutes(todayEntry.openTime, DEFAULT_VENDOR_OPEN_MINUTES);
  const closeMinutes = parseTimeToMinutes(todayEntry.closeTime, DEFAULT_VENDOR_CLOSE_MINUTES);

  const yOpenMin = parseTimeToMinutes(yesterdayEntry.openTime, DEFAULT_VENDOR_OPEN_MINUTES);
  const yCloseMin = parseTimeToMinutes(yesterdayEntry.closeTime, DEFAULT_VENDOR_CLOSE_MINUTES);

  const inTodayWindow =
    todayEntry.enabled &&
    (openMinutes < closeMinutes
      ? clock.totalMinutes >= openMinutes && clock.totalMinutes < closeMinutes
      : clock.totalMinutes >= openMinutes);

  const inYesterdaySpillover =
    yesterdayEntry.enabled &&
    yOpenMin > yCloseMin &&
    clock.totalMinutes < yCloseMin;

  const withinOperatingHours = scheduleEnabled ? inTodayWindow || inYesterdaySpillover : true;

  const isOpen =
    manualOverride === 'open'
      ? true
      : manualOverride === 'closed'
      ? false
      : withinOperatingHours;

  const isManualOverride = manualOverride !== 'auto';

  // Compute next opening label across today + next 7 days
  let nextOpenTimeTextEn = '';
  let nextOpenTimeTextHi = '';
  if (todayEntry.enabled && clock.totalMinutes < openMinutes && !inYesterdaySpillover) {
    nextOpenTimeTextEn = `Opens today at ${formatMinutes12h(openMinutes, 'en')} IST`;
    nextOpenTimeTextHi = `आज ${formatMinutes12h(openMinutes, 'hi')} IST पर खुलेगा`;
  } else {
    for (let offset = 1; offset <= 7; offset++) {
      const candidateKey = getWeekdayKeyOffset(todayKey, offset);
      const candidateEntry = getEffectiveDaySchedule(
        candidateKey,
        defaultOpenTime,
        defaultCloseTime,
        weeklySchedule
      );
      if (candidateEntry.enabled) {
        const cMins = parseTimeToMinutes(candidateEntry.openTime, DEFAULT_VENDOR_OPEN_MINUTES);
        if (offset === 1) {
          nextOpenTimeTextEn = `Opens tomorrow at ${formatMinutes12h(cMins, 'en')} IST`;
          nextOpenTimeTextHi = `कल ${formatMinutes12h(cMins, 'hi')} IST पर खुलेगा`;
        } else {
          nextOpenTimeTextEn = `Opens ${WEEKDAY_LABELS_EN[candidateKey]} at ${formatMinutes12h(cMins, 'en')} IST`;
          nextOpenTimeTextHi = `${WEEKDAY_LABELS_HI[candidateKey]} ${formatMinutes12h(cMins, 'hi')} IST पर खुलेगा`;
        }
        break;
      }
    }
    if (!nextOpenTimeTextEn) {
      nextOpenTimeTextEn = 'Closed all week';
      nextOpenTimeTextHi = 'पूरे सप्ताह बंद';
    }
  }

  // Active closing label when currently inside an operating window
  const activeCloseMinutes = inYesterdaySpillover && !inTodayWindow ? yCloseMin : closeMinutes;
  const closesOvernightTomorrow = inTodayWindow && openMinutes > closeMinutes;
  const nextCloseTimeTextEn = closesOvernightTomorrow
    ? `Closes at ${formatMinutes12h(activeCloseMinutes, 'en')} IST (next morning)`
    : `Closes today at ${formatMinutes12h(activeCloseMinutes, 'en')} IST`;
  const nextCloseTimeTextHi = closesOvernightTomorrow
    ? `रात ${formatMinutes12h(activeCloseMinutes, 'hi')} IST पर बंद होगा`
    : `आज ${formatMinutes12h(activeCloseMinutes, 'hi')} IST पर बंद होगा`;

  const scheduleLabelEn = !scheduleEnabled
    ? 'Timings disabled (Always Open)'
    : !todayEntry.enabled
    ? `Closed today (${WEEKDAY_LABELS_EN[todayKey]})`
    : `${formatMinutes12h(openMinutes, 'en')} – ${formatMinutes12h(closeMinutes, 'en')}${
        openMinutes > closeMinutes ? ' (+1d)' : ''
      } IST`;

  const scheduleLabelHi = !scheduleEnabled
    ? 'समय नियंत्रण बंद (हमेशा खुला)'
    : !todayEntry.enabled
    ? `आज बंद (${WEEKDAY_LABELS_HI[todayKey]})`
    : `${formatMinutes12h(openMinutes, 'hi')} – ${formatMinutes12h(closeMinutes, 'hi')}${
        openMinutes > closeMinutes ? ' (+1 दिन)' : ''
      } IST`;

  const nextActionEn =
    manualOverride === 'open'
      ? `Manual Override Active (Forced OPEN · ${scheduleLabelEn})`
      : manualOverride === 'closed'
      ? `Manual Override Active (Forced CLOSED · ${nextOpenTimeTextEn})`
      : !scheduleEnabled
      ? 'Always open (schedule check disabled)'
      : withinOperatingHours
      ? nextCloseTimeTextEn
      : nextOpenTimeTextEn;

  const nextActionHi =
    manualOverride === 'open'
      ? `मैनुअल ओवरराइड सक्रिय (ज़बरदस्ती खुला · ${scheduleLabelHi})`
      : manualOverride === 'closed'
      ? `मैनुअल ओवरराइड सक्रिय (ज़बरदस्ती बंद · ${nextOpenTimeTextHi})`
      : !scheduleEnabled
      ? 'हमेशा खुला (समय नियम बंद)'
      : withinOperatingHours
      ? nextCloseTimeTextHi
      : nextOpenTimeTextHi;

  return {
    isOpen,
    withinOperatingHours,
    manualOverride,
    isManualOverride,
    openTime: todayEntry.openTime,
    closeTime: todayEntry.closeTime,
    openMinutes,
    closeMinutes,
    scheduleLabelEn,
    scheduleLabelHi,
    nextActionEn,
    nextActionHi,
    nextOpenTimeTextEn,
    nextOpenTimeTextHi,
    istClockText: `${clock.formattedTime12h} IST`,
  };
}

