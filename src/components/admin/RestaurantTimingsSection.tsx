import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  RotateCcw,
  Save,
  ShieldAlert,
  Store,
  XCircle,
} from 'lucide-react';
import { LangCode, useAuth } from '../../contexts/AuthContext';
import { LiveRestaurant, useStoreConfig } from '../../contexts/StoreConfigContext';
import {
  DEFAULT_RESTAURANT_CLOSE_TIME,
  DEFAULT_RESTAURANT_OPEN_TIME,
  getIstClockParts,
  hhmmTo12hParts,
  ManualOverrideMode,
  parts12hToHHMM,
  validateRestaurantSchedule,
} from '../../utils/businessHours';

interface RestaurantTimingsSectionProps {
  lang: LangCode;
  restaurants: LiveRestaurant[];
}

interface DraftSchedule {
  openTime: string;
  closeTime: string;
}

const BASE_MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function formatScheduleError(
  err: unknown,
  lang: LangCode,
  fallbackEn: string,
  fallbackHi: string
): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  let extracted = raw.trim();
  let code = '';
  if (extracted.startsWith('{') && extracted.endsWith('}')) {
    try {
      const parsed = JSON.parse(extracted) as { error?: unknown; code?: unknown };
      if (typeof parsed.code === 'string' && parsed.code.trim()) {
        code = parsed.code.trim();
      }
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        extracted = parsed.error.trim();
      }
    } catch {
      // ignore malformed JSON
    }
  }
  const lower = extracted.toLowerCase();
  if (
    code.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions') ||
    lower.includes('permission-denied')
  ) {
    return lang === 'hi'
      ? 'अनुमति त्रुटि: कृपया अपने सुपर एडमिन अकाउंट से साइन-इन सुनिश्चित करें और पुनः प्रयास करें।'
      : 'Permission denied: Only an authorized Super Admin account can update restaurant schedules and status overrides.';
  }
  if (extracted) return code ? `${extracted} (${code})` : extracted;
  return lang === 'hi' ? fallbackHi : fallbackEn;
}

function Time12hSelector({
  label,
  valueHHMM,
  fallbackHHMM,
  onChangeHHMM,
  disabled,
  lang,
}: {
  label: string;
  valueHHMM: string;
  fallbackHHMM: string;
  onChangeHHMM: (nextHHMM: string) => void;
  disabled?: boolean;
  lang: LangCode;
}) {
  const parts = hhmmTo12hParts(valueHHMM, fallbackHHMM);
  const minuteOptions = BASE_MINUTE_OPTIONS.includes(parts.minute)
    ? BASE_MINUTE_OPTIONS
    : [...BASE_MINUTE_OPTIONS, parts.minute].sort((a, b) => a - b);

  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-bold text-[#092558] dark:text-slate-200">{label}</label>
      <div className="grid grid-cols-3 gap-2">
        <select
          aria-label={`${label} hour`}
          disabled={disabled}
          value={parts.hour12}
          onChange={(e) =>
            onChangeHHMM(
              parts12hToHHMM(Number(e.target.value), parts.minute, parts.period)
            )
          }
          className="px-2.5 py-2 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] cursor-pointer disabled:opacity-60"
        >
          {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label={`${label} minute`}
          disabled={disabled}
          value={parts.minute}
          onChange={(e) =>
            onChangeHHMM(
              parts12hToHHMM(parts.hour12, Number(e.target.value), parts.period)
            )
          }
          className="px-2.5 py-2 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] cursor-pointer disabled:opacity-60"
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              :{String(m).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label={`${label} AM/PM`}
          disabled={disabled}
          value={parts.period}
          onChange={(e) =>
            onChangeHHMM(
              parts12hToHHMM(
                parts.hour12,
                parts.minute,
                e.target.value === 'PM' ? 'PM' : 'AM'
              )
            )
          }
          className="px-2.5 py-2 rounded-[12px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-extrabold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A] cursor-pointer disabled:opacity-60"
        >
          <option value="AM">{lang === 'hi' ? 'AM (सुबह)' : 'AM'}</option>
          <option value="PM">{lang === 'hi' ? 'PM (दोपहर/रात)' : 'PM'}</option>
        </select>
      </div>
    </div>
  );
}

export function RestaurantTimingsSection({
  lang,
  restaurants,
}: RestaurantTimingsSectionProps) {
  const { isSuperAdmin } = useAuth();
  const { updateRestaurantSchedule, setRestaurantManualOverride } = useStoreConfig();

  const [drafts, setDrafts] = useState<Record<string, DraftSchedule>>({});
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, { type: 'ok' | 'err'; text: string } | undefined>
  >({});
  const [istClockLabel, setIstClockLabel] = useState(
    () => getIstClockParts(Date.now()).formattedTime12h
  );

  useEffect(() => {
    setDrafts((prev) => {
      const next: Record<string, DraftSchedule> = {};
      for (const r of restaurants) {
        const current = prev[r.id];
        if (!current) {
          next[r.id] = {
            openTime: r.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
            closeTime: r.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
          };
        } else {
          next[r.id] = current;
        }
      }
      return next;
    });
  }, [restaurants]);

  useEffect(() => {
    const sync = () => {
      const next = getIstClockParts(Date.now()).formattedTime12h;
      setIstClockLabel((prev) => (prev === next ? prev : next));
    };
    sync();
    const id = window.setInterval(sync, 15_000);
    return () => window.clearInterval(id);
  }, []);

  if (!isSuperAdmin) {
    return null;
  }

  const updateDraft = (restId: string, patch: Partial<DraftSchedule>) => {
    setFeedbackMap((prev) => ({ ...prev, [restId]: undefined }));
    setDrafts((prev) => {
      const base = prev[restId] || {
        openTime: DEFAULT_RESTAURANT_OPEN_TIME,
        closeTime: DEFAULT_RESTAURANT_CLOSE_TIME,
      };
      return {
        ...prev,
        [restId]: { ...base, ...patch },
      };
    });
  };

  const handleSaveSchedule = async (r: LiveRestaurant) => {
    const draft = drafts[r.id] || {
      openTime: r.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
      closeTime: r.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
    };
    const validation = validateRestaurantSchedule(draft.openTime, draft.closeTime);
    if (!validation.valid) {
      setFeedbackMap((prev) => ({
        ...prev,
        [r.id]: {
          type: 'err',
          text:
            (lang === 'hi' ? validation.errorHi : validation.errorEn) ||
            'Invalid opening and closing time.',
        },
      }));
      return;
    }

    setBusyMap((prev) => ({ ...prev, [r.id]: true }));
    setFeedbackMap((prev) => ({ ...prev, [r.id]: undefined }));
    try {
      const resolution = await updateRestaurantSchedule(r.id, {
        openTime: validation.openTime,
        closeTime: validation.closeTime,
      });
      setDrafts((prev) => ({
        ...prev,
        [r.id]: {
          openTime: resolution.openTime,
          closeTime: resolution.closeTime,
        },
      }));
      setFeedbackMap((prev) => ({
        ...prev,
        [r.id]: {
          type: 'ok',
          text:
            lang === 'hi'
              ? `समय सेव हो गया (${resolution.scheduleLabelHi}) · अभी स्थिति: ${
                  resolution.isOpen ? 'खुला (OPEN)' : 'बंद (CLOSED)'
                } ✓`
              : `Schedule saved (${resolution.scheduleLabelEn}) · Status is now ${
                  resolution.isOpen ? 'OPEN' : 'CLOSED'
                } ✓`,
        },
      }));
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [r.id]: {
          type: 'err',
          text: formatScheduleError(
            err,
            lang,
            'Could not save schedule.',
            'समय सेव नहीं हो सका।'
          ),
        },
      }));
    } finally {
      setBusyMap((prev) => ({ ...prev, [r.id]: false }));
    }
  };

  const handleResetDefault = (r: LiveRestaurant) => {
    updateDraft(r.id, {
      openTime: DEFAULT_RESTAURANT_OPEN_TIME,
      closeTime: DEFAULT_RESTAURANT_CLOSE_TIME,
    });
  };

  const handleOverrideChange = async (r: LiveRestaurant, nextMode: ManualOverrideMode) => {
    setBusyMap((prev) => ({ ...prev, [r.id]: true }));
    setFeedbackMap((prev) => ({ ...prev, [r.id]: undefined }));
    try {
      await setRestaurantManualOverride(r.id, nextMode);
      setFeedbackMap((prev) => ({
        ...prev,
        [r.id]: {
          type: 'ok',
          text:
            nextMode === 'auto'
              ? lang === 'hi'
                ? 'स्वचालित IST समय-सारणी लागू हो गई ✓'
                : 'Returned to Automatic IST Schedule ✓'
              : nextMode === 'open'
              ? lang === 'hi'
                ? 'मैनुअल ओवरराइड: रेस्टोरेंट खोला गया ✓'
                : 'Manual Override applied: Forced OPEN ✓'
              : lang === 'hi'
              ? 'मैनुअल ओवरराइड: रेस्टोरेंट बंद किया गया ✓'
              : 'Manual Override applied: Forced CLOSED ✓',
        },
      }));
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [r.id]: {
          type: 'err',
          text: formatScheduleError(
            err,
            lang,
            'Could not update override status.',
            'स्थिति अपडेट नहीं हो सकी।'
          ),
        },
      }));
    } finally {
      setBusyMap((prev) => ({ ...prev, [r.id]: false }));
    }
  };

  return (
    <section className="bg-white dark:bg-[#131C2E] border-2 border-[#FFD9AE] dark:border-[#63502A] rounded-[20px] p-4 sm:p-5 space-y-4 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EAE4D8] dark:border-[#22304A]">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#FF8500] shrink-0" />
            <span>
              {lang === 'hi'
                ? 'रेस्टोरेंट खुलने व बंद होने का समय (Super Admin Control)'
                : 'Restaurant Timings & Status Control (Super Admin Only)'}
            </span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-0.5">
            {lang === 'hi'
              ? 'दोनों रेस्टोरेंट के खुलने और बंद होने का समय (IST) अलग-अलग सेट करें। सर्वर और वेबसाइट पर समय के अनुसार स्थिति अपने-आप बदलेगी।'
              : 'Configure independent IST opening & closing times and manual status overrides for each restaurant. Storefront and backend orders enforce this automatically.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-[#092558] dark:text-white shrink-0 self-start sm:self-auto tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#FF8500]" />
          <span>{lang === 'hi' ? `IST समय: ${istClockLabel}` : `IST Now: ${istClockLabel}`}</span>
        </div>
      </div>

      {/* Per-restaurant cards */}
      <div
        className={`grid grid-cols-1 ${
          restaurants.length > 1 ? 'lg:grid-cols-2' : ''
        } gap-4`}
      >
        {restaurants.map((r) => {
          const draft = drafts[r.id] || {
            openTime: r.openTime || DEFAULT_RESTAURANT_OPEN_TIME,
            closeTime: r.closeTime || DEFAULT_RESTAURANT_CLOSE_TIME,
          };
          const validation = validateRestaurantSchedule(draft.openTime, draft.closeTime);
          const isDirty =
            draft.openTime !== r.openTime || draft.closeTime !== r.closeTime;
          const isBusy = Boolean(busyMap[r.id]);
          const fb = feedbackMap[r.id];
          const displayName = lang === 'hi' ? r.nameHi || r.name : r.name;
          const status = r.scheduleStatus;

          return (
            <div
              key={r.id}
              className={`rounded-[20px] border-2 p-4 space-y-4 transition-colors ${
                status.isOpen
                  ? 'border-emerald-200 dark:border-emerald-800/60 bg-[#FCFDFC] dark:bg-[#0F1A2C]'
                  : 'border-red-200 dark:border-red-800/60 bg-[#FFFBFB] dark:bg-[#191422]'
              }`}
            >
              {/* Restaurant Identity & Current Status */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-[12px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A] overflow-hidden flex items-center justify-center shrink-0">
                    {r.logo ? (
                      <img
                        src={r.logo}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Store className="w-5 h-5 text-[#FF8500]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-[#94A3B8] tabular-nums">
                      {lang === 'hi' ? 'सहेजा गया समय:' : 'Saved Schedule:'}{' '}
                      <strong className="text-[#092558] dark:text-white">
                        {lang === 'hi' ? status.scheduleLabelHi : status.scheduleLabelEn}
                      </strong>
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

                  {status.isManualOverride ? (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-[#1A1916] border border-amber-300 dark:border-[#63502A] text-amber-900 dark:text-[#FFBF24] text-[10px] font-extrabold uppercase">
                      {lang === 'hi'
                        ? `मैनुअल ओवरराइड (${status.manualOverride.toUpperCase()})`
                        : `Manual Override (${status.manualOverride.toUpperCase()})`}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-slate-500 dark:text-[#94A3B8]">
                      {lang === 'hi' ? 'ऑटो IST शेड्यूल' : 'Auto IST Schedule'}
                    </span>
                  )}
                </div>
              </div>

              {/* Next Scheduled Action Info Box */}
              <div className="rounded-[14px] bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] px-3 py-2.5 text-xs space-y-1">
                <div className="font-bold text-[#092558] dark:text-white flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#FF8500] shrink-0" />
                  <span>
                    {lang === 'hi' ? 'अगली निर्धारित क्रिया:' : 'Next Scheduled Action:'}
                  </span>
                </div>
                <p className="text-slate-700 dark:text-slate-200 font-semibold tabular-nums">
                  {lang === 'hi' ? status.nextActionHi : status.nextActionEn}
                </p>
              </div>

              {/* Opening & Closing Time Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[14px] p-3">
                <Time12hSelector
                  lang={lang}
                  label={lang === 'hi' ? 'खुलने का समय (Opening Time)' : 'Opening Time'}
                  valueHHMM={draft.openTime}
                  fallbackHHMM={DEFAULT_RESTAURANT_OPEN_TIME}
                  onChangeHHMM={(val) => updateDraft(r.id, { openTime: val })}
                  disabled={isBusy}
                />

                <Time12hSelector
                  lang={lang}
                  label={lang === 'hi' ? 'बंद होने का समय (Closing Time)' : 'Closing Time'}
                  valueHHMM={draft.closeTime}
                  fallbackHHMM={DEFAULT_RESTAURANT_CLOSE_TIME}
                  onChangeHHMM={(val) => updateDraft(r.id, { closeTime: val })}
                  disabled={isBusy}
                />
              </div>

              {/* Validation Error */}
              {!validation.valid && (
                <div className="flex items-start gap-2 rounded-[12px] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 px-3 py-2 text-xs font-semibold text-red-800 dark:text-red-300">
                  <AlertTriangle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" />
                  <span>{lang === 'hi' ? validation.errorHi : validation.errorEn}</span>
                </div>
              )}

              {/* Feedback Banner */}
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

              {/* Save + Reset Default Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleResetDefault(r)}
                  className="px-3.5 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#131C2E] hover:bg-[#FAF6EF] dark:hover:bg-[#182235] text-xs font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#FF8500]" />
                  <span>
                    {lang === 'hi' ? 'डिफ़ॉल्ट (12 PM – 10 PM)' : 'Default (12 PM – 10 PM)'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isBusy || !validation.valid}
                  onClick={() => void handleSaveSchedule(r)}
                  className={`px-4 py-2 rounded-full text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                    isDirty || status.isManualOverride
                      ? 'bg-[#FF8500] hover:bg-[#e57800] text-white shadow-sm'
                      : 'bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] hover:bg-[#081d47] text-white'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {isBusy
                      ? lang === 'hi'
                        ? 'सेव हो रहा है...'
                        : 'Saving...'
                      : lang === 'hi'
                      ? 'समय सेव करें'
                      : 'Save Changes'}
                  </span>
                </button>
              </div>

              {/* Manual Override Controls */}
              <div className="pt-3 border-t border-[#EAE4D8] dark:border-[#22304A] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#092558] dark:text-slate-200 inline-flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-[#FF8500]" />
                    <span>
                      {lang === 'hi' ? 'मैनुअल स्टेटस ओवरराइड:' : 'Manual Status Override:'}
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500 dark:text-[#94A3B8]">
                    {lang === 'hi' ? 'रीसेट तक लागू रहेगा' : 'Overrides schedule until reset'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOverrideChange(r, 'auto')}
                    className={`py-2 px-2 rounded-full text-[11px] font-extrabold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      status.manualOverride === 'auto'
                        ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border-[#0A2558] dark:border-[#D4A44A]'
                        : 'bg-white dark:bg-[#131C2E] text-[#092558] dark:text-slate-200 border-[#EAE4D8] dark:border-[#22304A] hover:bg-[#FAF6EF] dark:hover:bg-[#182235]'
                    }`}
                  >
                    {lang === 'hi' ? 'ऑटो शेड्यूल' : 'Auto Mode'}
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOverrideChange(r, 'open')}
                    className={`py-2 px-2 rounded-full text-[11px] font-extrabold border transition-colors inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      status.manualOverride === 'open'
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-white dark:bg-[#131C2E] text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                    }`}
                  >
                    <span>{lang === 'hi' ? 'ज़बरदस्ती OPEN' : 'Force Open'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleOverrideChange(r, 'closed')}
                    className={`py-2 px-2 rounded-full text-[11px] font-extrabold border transition-colors inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      status.manualOverride === 'closed'
                        ? 'bg-red-600 text-white border-red-700'
                        : 'bg-white dark:bg-[#131C2E] text-red-700 dark:text-red-400 border-red-200 dark:border-red-800/60 hover:bg-red-50 dark:hover:bg-red-950/50'
                    }`}
                  >
                    <span>{lang === 'hi' ? 'ज़बरदस्ती CLOSED' : 'Force Close'}</span>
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
