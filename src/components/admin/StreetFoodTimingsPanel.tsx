import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  RotateCcw,
  Save,
  ShieldAlert,
  Store,
  XCircle,
} from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import {
  LiveStreetFoodVendor,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import {
  buildDefaultWeeklySchedule,
  DEFAULT_VENDOR_CLOSE_TIME,
  DEFAULT_VENDOR_OPEN_TIME,
  getIstClockParts,
  hhmmTo12hParts,
  ManualOverrideMode,
  parts12hToHHMM,
  parseTimeToMinutes,
  validateVendorSchedule,
  WEEKDAY_KEYS,
  WEEKDAY_LABELS_EN,
  WEEKDAY_LABELS_HI,
  WeekdayKey,
  WeeklyVendorSchedule,
} from '../../utils/businessHours';

const BASE_MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function Time12hPicker({
  label,
  valueHHMM,
  fallbackHHMM,
  onChangeHHMM,
  disabled,
  lang,
  compact = false,
}: {
  label?: string;
  valueHHMM: string;
  fallbackHHMM: string;
  onChangeHHMM: (nextHHMM: string) => void;
  disabled?: boolean;
  lang: LangCode;
  compact?: boolean;
}) {
  const parts = hhmmTo12hParts(valueHHMM, fallbackHHMM);
  const minuteOptions = BASE_MINUTE_OPTIONS.includes(parts.minute)
    ? BASE_MINUTE_OPTIONS
    : [...BASE_MINUTE_OPTIONS, parts.minute].sort((a, b) => a - b);

  return (
    <div className="space-y-1">
      {label && (
        <label className="block text-xs font-bold text-[#092558] dark:text-slate-200">{label}</label>
      )}
      <div className="grid grid-cols-3 gap-1.5">
        <select
          aria-label={label ? `${label} hour` : 'hour'}
          disabled={disabled}
          value={parts.hour12}
          onChange={(e) =>
            onChangeHHMM(parts12hToHHMM(Number(e.target.value), parts.minute, parts.period))
          }
          className={`${
            compact ? 'px-1.5 py-1.5 text-xs' : 'px-2.5 py-2 text-sm'
          } rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899] cursor-pointer disabled:opacity-60`}
        >
          {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label={label ? `${label} minute` : 'minute'}
          disabled={disabled}
          value={parts.minute}
          onChange={(e) =>
            onChangeHHMM(parts12hToHHMM(parts.hour12, Number(e.target.value), parts.period))
          }
          className={`${
            compact ? 'px-1.5 py-1.5 text-xs' : 'px-2.5 py-2 text-sm'
          } rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#EC4899] cursor-pointer disabled:opacity-60`}
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              :{String(m).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label={label ? `${label} AM/PM` : 'AM/PM'}
          disabled={disabled}
          value={parts.period}
          onChange={(e) =>
            onChangeHHMM(
              parts12hToHHMM(parts.hour12, parts.minute, e.target.value === 'PM' ? 'PM' : 'AM')
            )
          }
          className={`${
            compact ? 'px-1.5 py-1.5 text-xs' : 'px-2.5 py-2 text-sm'
          } rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] font-extrabold text-[#092558] dark:text-white outline-none focus:border-[#EC4899] cursor-pointer disabled:opacity-60`}
        >
          <option value="AM">{compact || lang !== 'hi' ? 'AM' : 'AM (सुबह)'}</option>
          <option value="PM">{compact || lang !== 'hi' ? 'PM' : 'PM (दोपहर/रात)'}</option>
        </select>
      </div>
    </div>
  );
}

interface VendorTimingDraft {
  openTime: string;
  closeTime: string;
  scheduleEnabled: boolean;
  weeklySchedule: Record<WeekdayKey, { enabled: boolean; openTime: string; closeTime: string }>;
}

function buildDraftFromVendor(v: LiveStreetFoodVendor): VendorTimingDraft {
  const baseOpen = v.openTime || DEFAULT_VENDOR_OPEN_TIME;
  const baseClose = v.closeTime || DEFAULT_VENDOR_CLOSE_TIME;
  const defaults = buildDefaultWeeklySchedule(baseOpen, baseClose);
  const weekly = buildDefaultWeeklySchedule(baseOpen, baseClose);
  if (v.weeklySchedule) {
    for (const day of WEEKDAY_KEYS) {
      const entry = v.weeklySchedule[day];
      if (entry) {
        weekly[day] = {
          enabled: entry.enabled !== false,
          openTime: entry.openTime || defaults[day].openTime,
          closeTime: entry.closeTime || defaults[day].closeTime,
        };
      }
    }
  }
  return {
    openTime: baseOpen,
    closeTime: baseClose,
    scheduleEnabled: v.scheduleEnabled,
    weeklySchedule: weekly,
  };
}

function formatTimingError(err: unknown, lang: LangCode): string {
  const raw = err instanceof Error ? err.message : String(err || 'Could not save vendor timings.');
  try {
    const parsed = JSON.parse(raw) as { code?: string; error?: string };
    if (parsed.code === 'permission-denied') {
      return lang === 'hi'
        ? 'अनुमति त्रुटि (permission-denied): कृपया सुनिश्चित करें कि आप Super Admin अकाउंट से साइन इन हैं और पेज को रीफ्रेश करके फिर से प्रयास करें।'
        : 'Permission denied while saving vendor timings. Please confirm you are signed in as Super Admin and refresh the page to retry.';
    }
    if (parsed.error) return parsed.error;
  } catch {
    // Plain error message
  }
  return raw;
}

export function StreetFoodTimingsPanel({
  lang,
  isSuperAdmin,
  focusVendorId,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
  focusVendorId?: string;
}) {
  const {
    allStreetFoodVendors,
    saveStreetFoodVendorSchedule,
    setStreetFoodVendorManualOverride,
  } = useStoreConfig();

  const [drafts, setDrafts] = useState<Record<string, VendorTimingDraft>>({});
  const [dirtyMap, setDirtyMap] = useState<Record<string, boolean>>({});
  const [expandedWeekly, setExpandedWeekly] = useState<Record<string, boolean>>({});
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, { type: 'ok' | 'err'; text: string } | undefined>
  >({});
  const [istClockLabel, setIstClockLabel] = useState(
    () => getIstClockParts(Date.now()).formattedTime12h
  );

  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, VendorTimingDraft> = {};
      for (const v of allStreetFoodVendors) {
        next[v.vendorId] =
          dirtyMap[v.vendorId] && prev[v.vendorId]
            ? prev[v.vendorId]
            : buildDraftFromVendor(v);
      }
      return next;
    });
  }, [allStreetFoodVendors, dirtyMap]);

  useEffect(() => {
    if (!focusVendorId) return;
    const el = document.getElementById(`sf-timing-card-${focusVendorId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusVendorId]);

  useEffect(() => {
    const sync = () => {
      const next = getIstClockParts(Date.now()).formattedTime12h;
      setIstClockLabel((prev) => (prev === next ? prev : next));
    };
    sync();
    const id = window.setInterval(sync, 15_000);
    return () => window.clearInterval(id);
  }, []);

  if (!isSuperAdmin) return null;

  const updateDraft = (vendorId: string, patch: Partial<VendorTimingDraft>) => {
    setFeedbackMap((prev) => ({ ...prev, [vendorId]: undefined }));
    setDirtyMap((prev) => ({ ...prev, [vendorId]: true }));
    setDrafts((prev) => {
      const v = allStreetFoodVendors.find((x) => x.vendorId === vendorId);
      const base =
        prev[vendorId] ||
        (v
          ? buildDraftFromVendor(v)
          : {
              openTime: DEFAULT_VENDOR_OPEN_TIME,
              closeTime: DEFAULT_VENDOR_CLOSE_TIME,
              scheduleEnabled: true,
              weeklySchedule: buildDefaultWeeklySchedule(
                DEFAULT_VENDOR_OPEN_TIME,
                DEFAULT_VENDOR_CLOSE_TIME
              ),
            });
      let nextWeekly = patch.weeklySchedule ?? base.weeklySchedule;
      // When editing daily open/close times directly, keep matching weekday entries in sync
      // while preserving any days that were explicitly customized or marked Weekly Off.
      if (
        !patch.weeklySchedule &&
        (patch.openTime !== undefined || patch.closeTime !== undefined)
      ) {
        const nextOpen = patch.openTime ?? base.openTime;
        const nextClose = patch.closeTime ?? base.closeTime;
        const synced = { ...base.weeklySchedule };
        for (const day of WEEKDAY_KEYS) {
          const entry = base.weeklySchedule[day];
          if (
            entry &&
            entry.enabled &&
            entry.openTime === base.openTime &&
            entry.closeTime === base.closeTime
          ) {
            synced[day] = {
              ...entry,
              openTime: nextOpen,
              closeTime: nextClose,
            };
          }
        }
        nextWeekly = synced;
      }
      return {
        ...prev,
        [vendorId]: {
          ...base,
          ...patch,
          weeklySchedule: nextWeekly,
        },
      };
    });
  };

  const applyDailyToAllDays = (vendorId: string) => {
    const draft = drafts[vendorId];
    if (!draft) return;
    updateDraft(vendorId, {
      weeklySchedule: buildDefaultWeeklySchedule(draft.openTime, draft.closeTime),
    });
  };

  const handleSave = async (v: LiveStreetFoodVendor) => {
    const draft = drafts[v.vendorId] || buildDraftFromVendor(v);
    const validation = validateVendorSchedule(
      draft.openTime,
      draft.closeTime,
      draft.weeklySchedule as WeeklyVendorSchedule
    );
    if (!validation.valid) {
      setFeedbackMap((prev) => ({
        ...prev,
        [v.vendorId]: {
          type: 'err',
          text:
            (lang === 'hi' ? validation.errorHi : validation.errorEn) ||
            'Invalid vendor operating hours.',
        },
      }));
      return;
    }

    setBusyMap((prev) => ({ ...prev, [v.vendorId]: true }));
    setFeedbackMap((prev) => ({ ...prev, [v.vendorId]: undefined }));
    try {
      const resolved = await saveStreetFoodVendorSchedule({
        vendorId: v.vendorId,
        openTime: validation.openTime,
        closeTime: validation.closeTime,
        scheduleEnabled: draft.scheduleEnabled,
        weeklySchedule: draft.weeklySchedule,
      });
      setDirtyMap((prev) => ({ ...prev, [v.vendorId]: false }));
      setDrafts((prev) => ({
        ...prev,
        [v.vendorId]: {
          openTime: validation.openTime,
          closeTime: validation.closeTime,
          scheduleEnabled: draft.scheduleEnabled,
          weeklySchedule: draft.weeklySchedule,
        },
      }));
      setFeedbackMap((prev) => ({
        ...prev,
        [v.vendorId]: {
          type: 'ok',
          text:
            lang === 'hi'
              ? `समय सेव हो गया (${resolved.scheduleLabelHi}) · अभी स्थिति: ${
                  resolved.isOpen ? 'खुला (OPEN)' : 'बंद (CLOSED)'
                } ✓`
              : `Schedule saved (${resolved.scheduleLabelEn}) · Status is now ${
                  resolved.isOpen ? 'OPEN' : 'CLOSED'
                } ✓`,
        },
      }));
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [v.vendorId]: {
          type: 'err',
          text: formatTimingError(err, lang),
        },
      }));
    } finally {
      setBusyMap((prev) => ({ ...prev, [v.vendorId]: false }));
    }
  };

  const handleOverrideChange = async (v: LiveStreetFoodVendor, mode: ManualOverrideMode) => {
    setBusyMap((prev) => ({ ...prev, [v.vendorId]: true }));
    setFeedbackMap((prev) => ({ ...prev, [v.vendorId]: undefined }));
    try {
      await setStreetFoodVendorManualOverride(v.vendorId, mode);
      setFeedbackMap((prev) => ({
        ...prev,
        [v.vendorId]: {
          type: 'ok',
          text:
            mode === 'auto'
              ? lang === 'hi'
                ? 'स्वचालित IST समय-सारणी लागू हो गई ✓'
                : 'Returned to Automatic IST Schedule ✓'
              : mode === 'open'
              ? lang === 'hi'
                ? 'मैनुअल ओवरराइड: स्टॉल खोला गया ✓'
                : 'Manual Override applied: Forced OPEN ✓'
              : lang === 'hi'
              ? 'मैनुअल ओवरराइड: स्टॉल बंद किया गया ✓'
              : 'Manual Override applied: Forced CLOSED ✓',
        },
      }));
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [v.vendorId]: {
          type: 'err',
          text: formatTimingError(err, lang),
        },
      }));
    } finally {
      setBusyMap((prev) => ({ ...prev, [v.vendorId]: false }));
    }
  };

  return (
    <section className="space-y-4">
      <div className="bg-white dark:bg-[#131C2E] border-2 border-[#F472B6]/60 dark:border-[#DB2777]/50 rounded-[20px] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#EC4899] shrink-0" />
            <span>
              {lang === 'hi'
                ? 'स्ट्रीट फूड विक्रेता खुलने व बंद होने का समय (IST)'
                : 'Vendor Opening & Closing Timings (IST)'}
            </span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi'
              ? 'हर विक्रेता के लिए दैनिक समय (रात 12 बजे के बाद तक भी, जैसे 4:00 PM – 1:00 AM), साप्ताहिक दिन-वार समय, और मैनुअल ओपन/क्लोज़ सेट करें।'
              : 'Configure independent IST daily hours (including past-midnight shifts like 4:00 PM – 1:00 AM), optional Monday–Sunday weekly schedules, and manual open/close overrides.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-[#092558] dark:text-white shrink-0 self-start sm:self-auto tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#EC4899]" />
          <span>{lang === 'hi' ? `IST समय: ${istClockLabel}` : `IST Now: ${istClockLabel}`}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {allStreetFoodVendors.map((v) => {
          const draft = drafts[v.vendorId] || buildDraftFromVendor(v);
          const validation = validateVendorSchedule(
            draft.openTime,
            draft.closeTime,
            draft.weeklySchedule as WeeklyVendorSchedule
          );
          const isOvernight =
            parseTimeToMinutes(draft.openTime, 600) > parseTimeToMinutes(draft.closeTime, 1320);
          const isBusy = Boolean(busyMap[v.vendorId]);
          const fb = feedbackMap[v.vendorId];
          const status = v.scheduleStatus;
          const displayName = lang === 'hi' && v.nameHi ? v.nameHi : v.name;
          const weeklyOpen = Boolean(expandedWeekly[v.vendorId]);

          return (
            <div
              key={v.vendorId}
              id={`sf-timing-card-${v.vendorId}`}
              className={`rounded-[20px] border-2 p-4 space-y-4 transition-colors ${
                focusVendorId === v.vendorId
                  ? 'ring-2 ring-[#EC4899]/40 '
                  : ''
              }${
                status.isOpen
                  ? 'border-emerald-200 dark:border-emerald-800/60 bg-white dark:bg-[#131C2E]'
                  : 'border-red-200 dark:border-red-800/60 bg-[#FFFBFB] dark:bg-[#191422]'
              }`}
            >
              {/* Identity + Live Status */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-[12px] bg-[#FDF2F8] dark:bg-[#2A1527] border border-[#F9A8D4] dark:border-[#9D174D] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5 text-[#EC4899]" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate flex items-center gap-2">
                      <span className="truncate">{displayName}</span>
                      {!v.enabled && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 shrink-0">
                          {lang === 'hi' ? 'निष्क्रिय' : 'Disabled'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] tabular-nums">
                      {lang === 'hi' ? status.scheduleLabelHi : status.scheduleLabelEn}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                      status.isOpen
                        ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800/60'
                        : 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/60'
                    }`}
                  >
                    {status.isOpen ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{status.isOpen ? 'OPEN' : 'CLOSED'}</span>
                  </span>

                  <span className="text-[10px] font-bold text-slate-500 dark:text-[#94A3B8]">
                    {status.isManualOverride
                      ? `Manual Override (${status.manualOverride.toUpperCase()})`
                      : v.scheduleEnabled
                      ? lang === 'hi'
                        ? 'ऑटो IST शेड्यूल'
                        : 'Auto IST Schedule'
                      : lang === 'hi'
                      ? 'समय नियंत्रण बंद'
                      : 'Timings Disabled'}
                  </span>
                </div>
              </div>

              {/* Next Scheduled Action */}
              <div className="rounded-[14px] bg-[#FAF6EF] dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] px-3 py-2 text-xs font-semibold text-[#092558] dark:text-slate-200 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#EC4899] shrink-0" />
                <span>{lang === 'hi' ? status.nextActionHi : status.nextActionEn}</span>
              </div>

              {/* Enable Schedule Toggle */}
              <label className="flex items-center justify-between gap-2 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF]/60 dark:bg-[#0C1322]/60 px-3 py-2.5 cursor-pointer">
                <div>
                  <div className="text-xs font-bold text-[#092558] dark:text-white">
                    {lang === 'hi' ? 'खुलने-बंद होने का समय नियम लागू करें' : 'Enable Operating Hours Schedule'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                    {lang === 'hi'
                      ? 'बंद करने पर यह विक्रेता हमेशा ऑर्डर के लिए उपलब्ध रहेगा।'
                      : 'When off, vendor stays open continuously unless manually closed.'}
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.scheduleEnabled}
                  disabled={isBusy}
                  onChange={(e) => updateDraft(v.vendorId, { scheduleEnabled: e.target.checked })}
                  className="w-4 h-4 accent-[#EC4899] shrink-0"
                />
              </label>

              {/* Daily Open & Close Time Pickers */}
              <div className="space-y-2 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Time12hPicker
                    lang={lang}
                    label={lang === 'hi' ? 'खुलने का समय (Open)' : 'Daily Opening Time'}
                    valueHHMM={draft.openTime}
                    fallbackHHMM={DEFAULT_VENDOR_OPEN_TIME}
                    onChangeHHMM={(val) => updateDraft(v.vendorId, { openTime: val })}
                    disabled={isBusy}
                  />
                  <Time12hPicker
                    lang={lang}
                    label={lang === 'hi' ? 'बंद होने का समय (Close)' : 'Daily Closing Time'}
                    valueHHMM={draft.closeTime}
                    fallbackHHMM={DEFAULT_VENDOR_CLOSE_TIME}
                    onChangeHHMM={(val) => updateDraft(v.vendorId, { closeTime: val })}
                    disabled={isBusy}
                  />
                </div>
                {isOvernight && (
                  <p className="text-[11px] font-bold text-[#DB2777] dark:text-[#F472B6]">
                    {lang === 'hi'
                      ? 'रात्रि-पार शिफ्ट (+1 दिन): अगली सुबह चुने गए समय तक खुला रहेगा।'
                      : 'Past-midnight shift (+1 day): Stays open overnight until closing time next morning.'}
                  </p>
                )}
              </div>

              {/* Weekly Schedule Collapsible */}
              <div className="rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedWeekly((prev) => ({ ...prev, [v.vendorId]: !prev[v.vendorId] }))
                  }
                  className="w-full px-3 py-2.5 bg-[#FAF6EF]/70 dark:bg-[#0C1322]/70 flex items-center justify-between text-xs font-bold text-[#092558] dark:text-slate-200 cursor-pointer"
                >
                  <span>
                    {lang === 'hi' ? 'साप्ताहिक समय-सारणी (सोम–रवि)' : 'Weekly Schedule (Monday – Sunday)'}
                  </span>
                  {weeklyOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>

                {weeklyOpen && (
                  <div className="p-3 space-y-2 border-t border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E]">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => applyDailyToAllDays(v.vendorId)}
                        className="px-2.5 py-1 rounded-full border border-[#F472B6] text-[11px] font-bold text-[#DB2777] dark:text-[#F472B6] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>
                          {lang === 'hi' ? 'दैनिक समय सभी दिनों पर लागू करें' : 'Copy daily hours to all 7 days'}
                        </span>
                      </button>
                    </div>
                    {WEEKDAY_KEYS.map((day) => {
                      const entry = draft.weeklySchedule[day];
                      return (
                        <div
                          key={day}
                          className="rounded-xl border border-[#EAE4D8] dark:border-[#22304A] p-2 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#092558] dark:text-white">
                              {lang === 'hi' ? WEEKDAY_LABELS_HI[day] : WEEKDAY_LABELS_EN[day]}
                            </span>
                            <label className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer">
                              <input
                                type="checkbox"
                                checked={entry.enabled}
                                disabled={isBusy}
                                onChange={(e) =>
                                  updateDraft(v.vendorId, {
                                    weeklySchedule: {
                                      ...draft.weeklySchedule,
                                      [day]: { ...entry, enabled: e.target.checked },
                                    },
                                  })
                                }
                                className="w-3.5 h-3.5 accent-[#EC4899]"
                              />
                              <span
                                className={
                                  entry.enabled
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-red-600 dark:text-red-400'
                                }
                              >
                                {entry.enabled
                                  ? lang === 'hi'
                                    ? 'खुला दिन'
                                    : 'Open'
                                  : lang === 'hi'
                                  ? 'साप्ताहिक बंद'
                                  : 'Weekly Off'}
                              </span>
                            </label>
                          </div>
                          {entry.enabled && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <Time12hPicker
                                lang={lang}
                                compact
                                valueHHMM={entry.openTime}
                                fallbackHHMM={draft.openTime}
                                disabled={isBusy}
                                onChangeHHMM={(val) =>
                                  updateDraft(v.vendorId, {
                                    weeklySchedule: {
                                      ...draft.weeklySchedule,
                                      [day]: { ...entry, openTime: val },
                                    },
                                  })
                                }
                              />
                              <Time12hPicker
                                lang={lang}
                                compact
                                valueHHMM={entry.closeTime}
                                fallbackHHMM={draft.closeTime}
                                disabled={isBusy}
                                onChangeHHMM={(val) =>
                                  updateDraft(v.vendorId, {
                                    weeklySchedule: {
                                      ...draft.weeklySchedule,
                                      [day]: { ...entry, closeTime: val },
                                    },
                                  })
                                }
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {!validation.valid && (
                <div className="flex items-start gap-2 rounded-[12px] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3 py-2 text-xs font-semibold text-red-800 dark:text-red-300">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{lang === 'hi' ? validation.errorHi : validation.errorEn}</span>
                </div>
              )}

              {fb && (
                <div
                  className={`rounded-[12px] border px-3 py-2 text-xs font-semibold ${
                    fb.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
                      : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
                  }`}
                >
                  {fb.text}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() =>
                    updateDraft(v.vendorId, {
                      openTime: DEFAULT_VENDOR_OPEN_TIME,
                      closeTime: DEFAULT_VENDOR_CLOSE_TIME,
                      weeklySchedule: buildDefaultWeeklySchedule(
                        DEFAULT_VENDOR_OPEN_TIME,
                        DEFAULT_VENDOR_CLOSE_TIME
                      ),
                    })
                  }
                  className="px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] text-xs font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#EC4899]" />
                  <span>{lang === 'hi' ? 'डिफ़ॉल्ट (10 AM – 10 PM)' : 'Default (10 AM – 10 PM)'}</span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !validation.valid}
                  onClick={() => void handleSave(v)}
                  className="px-4 py-2 rounded-full bg-[#EC4899] hover:bg-[#DB2777] text-white text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {isBusy
                      ? lang === 'hi'
                        ? 'सेव हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'समय सेव करें'
                      : 'Save Timings'}
                  </span>
                </button>
              </div>

              {/* Manual Override Quick Actions */}
              <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#092558] dark:text-slate-200">
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#EC4899]" />
                    <span>{lang === 'hi' ? 'मैनुअल स्टेटस ओवरराइड:' : 'Manual Status Override:'}</span>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                    {lang === 'hi' ? 'तुरंत लागू' : 'Instant override'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOverrideChange(v, 'auto')}
                    className={`py-2 px-2 rounded-full text-[11px] font-extrabold border cursor-pointer disabled:opacity-50 ${
                      status.manualOverride === 'auto'
                        ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A]'
                        : 'bg-white dark:bg-[#131C2E] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A]'
                    }`}
                  >
                    {lang === 'hi' ? 'ऑटो IST' : 'Auto IST'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOverrideChange(v, 'open')}
                    className={`py-2 px-2 rounded-full text-[11px] font-extrabold border cursor-pointer disabled:opacity-50 ${
                      status.manualOverride === 'open'
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white dark:bg-[#131C2E] text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60'
                    }`}
                  >
                    {lang === 'hi' ? 'अभी OPEN' : 'Force Open'}
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOverrideChange(v, 'closed')}
                    className={`py-2 px-2 rounded-full text-[11px] font-extrabold border cursor-pointer disabled:opacity-50 ${
                      status.manualOverride === 'closed'
                        ? 'bg-red-600 text-white border-red-700'
                        : 'bg-white dark:bg-[#131C2E] text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/60'
                    }`}
                  >
                    {lang === 'hi' ? 'अभी CLOSED' : 'Force Close'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
