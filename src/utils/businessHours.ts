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
