import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Store,
  XCircle,
} from 'lucide-react';
import { LangCode, useAuth } from '../../contexts/AuthContext';
import {
  LiveRestaurant,
  resolveEffectiveTimingPermissions,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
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
  mode: 'super_admin' | 'owner';
  restaurants: LiveRestaurant[];
  canManualOverride?: boolean;
}

interface DraftSchedule {
  openTime: string;
  closeTime: string;
}

const BASE_MINUTE_OPTIONS = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function formatScheduleError(err: unknown, lang: LangCode, fallbackEn: string, fallbackHi: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  let extracted = raw.trim();
  if (extracted.startsWith('{') && extracted.endsWith('}')) {
    try {
      const parsed = JSON.parse(extracted) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        extracted = parsed.error.trim();
      }
    } catch {
      // ignore malformed JSON
    }
  }
  const lower = extracted.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return lang === 'hi'
      ? 'अनुमति त्रुटि: कृपया अपने असाइन किए गए रेस्टोरेंट ओनर Gmail से साइन-इन सुनिश्चित करें और पुनः प्रयास करें।'
      : 'Permission denied: Please make sure you are signed in with your assigned Restaurant Owner account and try again.';
  }
  if (extracted) return extracted;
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
      <label className="block text-xs font-bold text-[#092C68]">{label}</label>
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
          className="px-2.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] tabular-nums outline-none focus:border-[#092C68] cursor-pointer disabled:opacity-60"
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
          className="px-2.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-bold text-[#092C68] tabular-nums outline-none focus:border-[#092C68] cursor-pointer disabled:opacity-60"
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
          className="px-2.5 py-2 rounded-xl border border-[#EADFCB] bg-[#FFF7E9] text-sm font-extrabold text-[#092C68] outline-none focus:border-[#092C68] cursor-pointer disabled:opacity-60"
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
  mode,
  restaurants,
  canManualOverride = true,
}: RestaurantTimingsSectionProps) {
  const { ownerCanToggleOpen } = useAuth();
  const { updateRestaurantSchedule, setRestaurantManualOverride } = useStoreConfig();

  const getPerms = (r: LiveRestaurant) =>
    resolveEffectiveTimingPermissions({
      restaurant: r,
      adminCanToggleOpen: canManualOverride && ownerCanToggleOpen,
      isSuperAdmin: mode === 'super_admin',
    });

  const [drafts, setDrafts] = useState<Record<string, DraftSchedule>>({});
  const [busyMap, setBusyMap] = useState<Record<string, boolean>>({});
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, { type: 'ok' | 'err'; text: string } | undefined>
  >({});
  const [istClockLabel, setIstClockLabel] = useState(
    () => getIstClockParts(Date.now()).formattedTime12h
  );

  // Sync draft state whenever restaurants load or schedules update cleanly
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

  // Keep visible IST header clock current every 15s
  useEffect(() => {
    const sync = () => setIstClockLabel(getIstClockParts(Date.now()).formattedTime12h);
    sync();
    const id = window.setInterval(sync, 15_000);
    return () => window.clearInterval(id);
  }, []);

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
    const perms = getPerms(r);
    if (!perms.canChangeTimings) return;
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
    const perms = getPerms(r);
    const allowed =
      nextMode === 'open'
        ? perms.canForceOpen
        : nextMode === 'closed'
        ? perms.canForceClose
        : perms.canAutoReset;
    if (!allowed) return;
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
    <section className="bg-white border-2 border-[#FFD9AE] rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#EADFCB]">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092C68] flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-[#FF8500] shrink-0" />
            <span>
              {lang === 'hi'
                ? 'रेस्टोरेंट खुलने व बंद होने का समय (Restaurant Timings)'
                : 'Restaurant Timings (Automatic IST Schedule)'}
            </span>
          </h3>
          <p className="text-xs text-[#666666] mt-0.5">
            {mode === 'super_admin'
              ? lang === 'hi'
                ? 'दोनों रेस्टोरेंट के खुलने और बंद होने का समय (IST) अलग-अलग सेट करें। सर्वर और वेबसाइट पर समय के अनुसार स्थिति अपने-आप बदलेगी।'
                : 'Configure independent IST opening & closing times for each restaurant. Status transitions automatically on both storefront and server validation.'
              : lang === 'hi'
              ? 'अपने रेस्टोरेंट के खुलने और बंद होने का समय (IST) सेट करें। सेव करते ही ग्राहक वेबसाइट पर लाइव स्थिति अपडेट हो जाएगी।'
              : 'Manage your restaurant opening & closing hours in IST. Saving updates your live OPEN/CLOSED availability immediately.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] text-xs font-bold text-[#092C68] shrink-0 self-start sm:self-auto tabular-nums">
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
          const perms = getPerms(r);

          return (
            <div
              key={r.id}
              className={`rounded-2xl border-2 p-4 space-y-4 transition-colors ${
                status.isOpen
                  ? 'border-emerald-200 bg-[#FCFDFC]'
                  : 'border-red-200 bg-[#FFFBFB]'
              }`}
            >
              {/* Restaurant Identity & Current Status */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FFF7E9] border border-[#EADFCB] overflow-hidden flex items-center justify-center shrink-0">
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
                    <div className="font-display font-extrabold text-sm sm:text-base text-[#092C68] truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] font-semibold text-[#666666] tabular-nums">
                      {lang === 'hi' ? 'सहेजा गया समय:' : 'Saved Schedule:'}{' '}
                      <strong className="text-[#092C68]">
                        {lang === 'hi' ? status.scheduleLabelHi : status.scheduleLabelEn}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                      status.isOpen
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : 'bg-red-100 text-red-700 border-red-300'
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
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-extrabold uppercase">
                      {lang === 'hi'
                        ? `मैनुअल ओवरराइड (${status.manualOverride.toUpperCase()})`
                        : `Manual Override (${status.manualOverride.toUpperCase()})`}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-[#666666]">
                      {lang === 'hi' ? 'ऑटो IST शेड्यूल' : 'Auto IST Schedule'}
                    </span>
                  )}
                </div>
              </div>

              {/* Next Scheduled Action Info Box */}
              <div className="rounded-xl bg-white border border-[#EADFCB] px-3 py-2.5 text-xs space-y-1">
                <div className="font-bold text-[#092C68] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#FF8500] shrink-0" />
                  <span>
                    {lang === 'hi' ? 'अगली निर्धारित क्रिया:' : 'Next Scheduled Action:'}
                  </span>
                </div>
                <p className="text-[#444444] font-semibold tabular-nums">
                  {lang === 'hi' ? status.nextActionHi : status.nextActionEn}
                </p>
              </div>

              {/* Opening & Closing Time Pickers */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border border-[#EADFCB] rounded-xl p-3">
                <Time12hSelector
                  lang={lang}
                  label={lang === 'hi' ? 'खुलने का समय (Opening Time)' : 'Opening Time'}
                  valueHHMM={draft.openTime}
                  fallbackHHMM={DEFAULT_RESTAURANT_OPEN_TIME}
                  onChangeHHMM={(val) => updateDraft(r.id, { openTime: val })}
                  disabled={isBusy || !perms.canChangeTimings}
                />

                <Time12hSelector
                  lang={lang}
                  label={lang === 'hi' ? 'बंद होने का समय (Closing Time)' : 'Closing Time'}
                  valueHHMM={draft.closeTime}
                  fallbackHHMM={DEFAULT_RESTAURANT_CLOSE_TIME}
                  onChangeHHMM={(val) => updateDraft(r.id, { closeTime: val })}
                  disabled={isBusy || !perms.canChangeTimings}
                />
              </div>

              {/* Validation Error */}
              {perms.canChangeTimings && !validation.valid && (
                <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <span>{lang === 'hi' ? validation.errorHi : validation.errorEn}</span>
                </div>
              )}

              {/* Feedback Banner */}
              {fb && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                    fb.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {fb.text}
                </div>
              )}

              {/* Save + Reset Default Buttons (or locked notice for restricted owners) */}
              {perms.canChangeTimings ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleResetDefault(r)}
                    className="px-3 py-2 rounded-xl border border-[#EADFCB] bg-white hover:bg-[#FFF7E9] text-xs font-bold text-[#092C68] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'डिफ़ॉल्ट (12 PM – 10 PM)' : 'Default (12 PM – 10 PM)'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy || !validation.valid}
                    onClick={() => void handleSaveSchedule(r)}
                    className={`px-4 py-2 rounded-xl text-xs font-display font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                      isDirty || status.isManualOverride
                        ? 'bg-[#FF8500] hover:bg-[#e57800] text-white shadow-sm'
                        : 'bg-[#092C68] hover:bg-[#072152] text-white'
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
              ) : (
                <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs font-semibold text-amber-900">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    {lang === 'hi'
                      ? 'खुलने और बंद होने का समय बदलना सुपर एडमिन द्वारा बंद किया गया है।'
                      : 'Changing opening and closing times has been disabled by Super Admin for this restaurant.'}
                  </span>
                </div>
              )}

              {/* Manual Override Section (Super Admin always, Owners strictly per Force Open / Force Close permissions) */}
              {perms.canForceOpen || perms.canForceClose ? (
                <div className="pt-3 border-t border-[#EADFCB] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#092C68] inline-flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-[#FF8500]" />
                      <span>
                        {lang === 'hi'
                          ? 'आपातकालीन मैनुअल ओवरराइड:'
                          : 'Manual Status Override:'}
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-[#666666]">
                      {lang === 'hi' ? 'शेड्यूल से पहले प्रभावी' : 'Overrides schedule until reset'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={isBusy || !perms.canAutoReset}
                      onClick={() => void handleOverrideChange(r, 'auto')}
                      className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                        status.manualOverride === 'auto'
                          ? 'bg-[#092C68] text-white border-[#092C68]'
                          : 'bg-white text-[#092C68] border-[#EADFCB] hover:bg-[#FFF7E9]'
                      }`}
                    >
                      {lang === 'hi' ? 'ऑटो शेड्यूल' : 'Auto Schedule'}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || !perms.canForceOpen}
                      onClick={() => void handleOverrideChange(r, 'open')}
                      title={
                        !perms.canForceOpen
                          ? lang === 'hi'
                            ? 'सुपर एडमिन द्वारा Force Open बंद है'
                            : 'Force Open is disabled by Super Admin'
                          : undefined
                      }
                      className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border transition-colors inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        status.manualOverride === 'open'
                          ? 'bg-emerald-600 text-white border-emerald-700'
                          : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                      }`}
                    >
                      {!perms.canForceOpen && <Lock className="w-3 h-3 shrink-0" />}
                      <span>{lang === 'hi' ? 'ज़बरदस्ती OPEN' : 'Force Open'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy || !perms.canForceClose}
                      onClick={() => void handleOverrideChange(r, 'closed')}
                      title={
                        !perms.canForceClose
                          ? lang === 'hi'
                            ? 'सुपर एडमिन द्वारा Force Close बंद है'
                            : 'Force Closed is disabled by Super Admin'
                          : undefined
                      }
                      className={`py-2 px-2 rounded-xl text-[11px] font-extrabold border transition-colors inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        status.manualOverride === 'closed'
                          ? 'bg-red-600 text-white border-red-700'
                          : 'bg-white text-red-700 border-red-200 hover:bg-red-50'
                      }`}
                    >
                      {!perms.canForceClose && <Lock className="w-3 h-3 shrink-0" />}
                      <span>{lang === 'hi' ? 'ज़बरदस्ती CLOSED' : 'Force Closed'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pt-3 border-t border-[#EADFCB]">
                  <div className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-700">
                    <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                    <span>
                      {lang === 'hi'
                        ? 'मैनुअल Force Open और Force Close नियंत्रण सुपर एडमिन द्वारा प्रबंधित हैं।'
                        : 'Manual Force Open and Force Closed controls are managed by Super Admin.'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
