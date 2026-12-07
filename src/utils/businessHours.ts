import type { LangCode } from '../contexts/AuthContext';

export const IST_TIMEZONE = 'Asia/Kolkata';
export const DEFAULT_OPEN_TIME = '07:00'; // 7:00 AM IST
export const DEFAULT_CLOSE_TIME = '22:00'; // 10:00 PM IST
export const DEFAULT_OPEN_MINUTES = 7 * 60; // 420
export const DEFAULT_CLOSE_MINUTES = 22 * 60; // 1320

export const CLOSED_HEADING_EN = 'Nagri Mart is Currently Closed!';
export const CLOSED_HEADING_HI = 'नागरी मार्ट अभी बंद है!';

export const CLOSED_BODY_EN =
  'Our ordering hours are 7:00 AM to 10:00 PM. You can still browse our products and add items to your cart. Please come back during our operating hours to place your order. Thank you for choosing Nagri Mart!';

export const CLOSED_BODY_HI =
  'हमारे ऑर्डर लेने का समय सुबह 7:00 बजे से रात 10:00 बजे तक है। आप अभी भी हमारे प्रोडक्ट देख सकते हैं और कार्ट में आइटम जोड़ सकते हैं। कृपया ऑर्डर करने के लिए हमारे खुलने के समय पर वापस आएँ। नागरी मार्ट चुनने के लिए धन्यवाद!';

export type BusinessCloseReason =
  | 'open'
  | 'global_paused'
  | 'manual_closed'
  | 'outside_hours';

export interface BusinessStatusResult {
  isOpen: boolean;
  manualClosed: boolean;
  withinOperatingHours: boolean;
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  reason: BusinessCloseReason;
  nextOpenTimeTextEn: string;
  nextOpenTimeTextHi: string;
  scheduleLabelEn: string;
  scheduleLabelHi: string;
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
  const mins = parseTimeToMinutes(hhmm, DEFAULT_OPEN_MINUTES);
  return formatMinutes12h(mins, lang);
}

/**
 * Checks whether current IST minute-of-day is inside [openMinutes, closeMinutes).
 * If openMinutes === closeMinutes, treats as open 24h for schedule.
 * Supports overnight schedules (e.g. 22:00 to 02:00).
 */
export function isWithinScheduleMinutes(
  istMinutes: number,
  openMinutes: number,
  closeMinutes: number
): boolean {
  if (openMinutes === closeMinutes) return true;
  if (openMinutes < closeMinutes) {
    return istMinutes >= openMinutes && istMinutes < closeMinutes;
  }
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
    return isToday ? `Today at ${formatted} IST` : `Tomorrow at ${formatted} IST`;
  }
  // Overnight window: closed only between closeMinutes and openMinutes (same day)
  if (lang === 'hi') {
    return `आज ${formatted} IST पर खुलेगा`;
  }
  return `Today at ${formatted} IST`;
}

export function resolveBusinessStatus(params: {
  globalOrderingEnabled: boolean;
  manualClosed: boolean;
  openTime?: string;
  closeTime?: string;
  nowMs?: number;
}): BusinessStatusResult {
  const {
    globalOrderingEnabled,
    manualClosed,
    openTime: rawOpenTime,
    closeTime: rawCloseTime,
    nowMs = Date.now(),
  } = params;

  const openTime = normalizeHHMM(rawOpenTime, DEFAULT_OPEN_TIME);
  const closeTime = normalizeHHMM(rawCloseTime, DEFAULT_CLOSE_TIME);
  const openMinutes = parseTimeToMinutes(openTime, DEFAULT_OPEN_MINUTES);
  const closeMinutes = parseTimeToMinutes(closeTime, DEFAULT_CLOSE_MINUTES);

  const istMinutes = getIstMinutesNow(nowMs);
  const withinOperatingHours = isWithinScheduleMinutes(
    istMinutes,
    openMinutes,
    closeMinutes
  );

  let reason: BusinessCloseReason = 'open';
  if (!globalOrderingEnabled) {
    reason = 'global_paused';
  } else if (manualClosed) {
    reason = 'manual_closed';
  } else if (!withinOperatingHours) {
    reason = 'outside_hours';
  }

  const isOpen = globalOrderingEnabled && !manualClosed && withinOperatingHours;

  return {
    isOpen,
    manualClosed,
    withinOperatingHours,
    openTime,
    closeTime,
    openMinutes,
    closeMinutes,
    reason,
    nextOpenTimeTextEn: getNextOpeningLabel(istMinutes, openMinutes, closeMinutes, 'en'),
    nextOpenTimeTextHi: getNextOpeningLabel(istMinutes, openMinutes, closeMinutes, 'hi'),
    scheduleLabelEn: `${formatMinutes12h(openMinutes, 'en')} – ${formatMinutes12h(
      closeMinutes,
      'en'
    )} IST`,
    scheduleLabelHi: `${formatMinutes12h(openMinutes, 'hi')} – ${formatMinutes12h(
      closeMinutes,
      'hi'
    )} IST`,
  };
}
