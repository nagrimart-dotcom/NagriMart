import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  Power,
  ShieldCheck,
  Store,
  XCircle,
} from 'lucide-react';
import { LangCode, useAuth } from '../../contexts/AuthContext';
import { LiveRestaurant, useStoreConfig } from '../../contexts/StoreConfigContext';

type TimingPermissionKey =
  | 'ownerCanChangeTimings'
  | 'ownerCanForceOpen'
  | 'ownerCanForceClose';

interface RestaurantTimingPermissionsSectionProps {
  lang: LangCode;
}

export function RestaurantTimingPermissionsSection({
  lang,
}: RestaurantTimingPermissionsSectionProps) {
  const { isSuperAdmin } = useAuth();
  const { allRestaurants, updateRestaurantTimingPermissions } = useStoreConfig();

  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedbackMap, setFeedbackMap] = useState<
    Record<string, { type: 'ok' | 'err'; text: string } | undefined>
  >({});

  if (!isSuperAdmin) return null;

  const handleToggle = async (
    rest: LiveRestaurant,
    key: TimingPermissionKey
  ) => {
    const nextValue = !rest[key];
    setBusyKey(`${rest.id}_${key}`);
    setFeedbackMap((prev) => ({ ...prev, [rest.id]: undefined }));
    try {
      await updateRestaurantTimingPermissions(rest.id, { [key]: nextValue });
      const labels: Record<TimingPermissionKey, { en: string; hi: string }> = {
        ownerCanChangeTimings: {
          en: 'Change Opening & Closing Times',
          hi: 'खुलने-बंद होने का समय बदलना',
        },
        ownerCanForceOpen: {
          en: 'Force Open Restaurant',
          hi: 'ज़बरदस्ती OPEN करना',
        },
        ownerCanForceClose: {
          en: 'Force Close Restaurant',
          hi: 'ज़बरदस्ती CLOSED करना',
        },
      };
      setFeedbackMap((prev) => ({
        ...prev,
        [rest.id]: {
          type: 'ok',
          text:
            lang === 'hi'
              ? `${labels[key].hi}: ${nextValue ? 'चालू (ON)' : 'बंद (OFF)'} ✓`
              : `${labels[key].en}: ${nextValue ? 'ON' : 'OFF'} ✓`,
        },
      }));
    } catch (err) {
      setFeedbackMap((prev) => ({
        ...prev,
        [rest.id]: {
          type: 'err',
          text:
            err instanceof Error
              ? err.message
              : lang === 'hi'
              ? 'अनुमति अपडेट नहीं हो सकी।'
              : 'Could not update permission.',
        },
      }));
    } finally {
      setBusyKey(null);
    }
  };

  const rows: Array<{
    key: TimingPermissionKey;
    labelEn: string;
    labelHi: string;
    hintEn: string;
    hintHi: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'ownerCanChangeTimings',
      labelEn: 'Allow Restaurant Owner to Change Opening and Closing Times',
      labelHi: 'रेस्टोरेंट ओनर को खुलने और बंद होने का समय बदलने की अनुमति दें',
      hintEn: 'Lets the owner edit IST opening & closing schedule.',
      hintHi: 'ओनर को IST समय-सारणी संपादित करने देता है।',
      icon: <Clock className="w-4 h-4 text-[#FF8500] shrink-0" />,
    },
    {
      key: 'ownerCanForceOpen',
      labelEn: 'Allow Restaurant Owner to Force Open the Restaurant',
      labelHi: 'रेस्टोरेंट ओनर को ज़बरदस्ती OPEN करने की अनुमति दें',
      hintEn: 'Lets the owner override closing time and force status OPEN.',
      hintHi: 'ओनर को सामान्य समय के बाहर भी रेस्टोरेंट OPEN करने देता है।',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />,
    },
    {
      key: 'ownerCanForceClose',
      labelEn: 'Allow Restaurant Owner to Force Close the Restaurant',
      labelHi: 'रेस्टोरेंट ओनर को ज़बरदस्ती CLOSED करने की अनुमति दें',
      hintEn: 'Lets the owner override opening time and force status CLOSED.',
      hintHi: 'ओनर को सामान्य समय के दौरान भी रेस्टोरेंट CLOSED करने देता है।',
      icon: <XCircle className="w-4 h-4 text-red-600 shrink-0" />,
    },
  ];

  return (
    <section className="bg-white border-2 border-[#EADFCB] rounded-2xl p-4 sm:p-5 space-y-4 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#EADFCB]">
        <div>
          <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092C68] flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-[#FF8500] shrink-0" />
            <span>
              {lang === 'hi'
                ? 'रेस्टोरेंट समय अनुमतियाँ (Restaurant Timing Permissions)'
                : 'Restaurant Timing Permissions'}
            </span>
          </h3>
          <p className="text-xs text-[#666666] mt-0.5">
            {lang === 'hi'
              ? 'प्रत्येक रेस्टोरेंट के ओनर के लिए समय बदलने, ज़बरदस्ती OPEN और ज़बरदस्ती CLOSED करने की अनुमतियाँ अलग-अलग चालू या बंद करें।'
              : 'Independently enable or disable schedule editing, Force Open, and Force Close controls for each Restaurant Owner. Changes save directly to Firestore and apply immediately.'}
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFF7E9] border border-[#FFD9AE] text-[11px] font-extrabold text-[#092C68] shrink-0 self-start sm:self-auto">
          <ShieldCheck className="w-3.5 h-3.5 text-[#FF8500]" />
          <span>{lang === 'hi' ? 'सुपर एडमिन नियंत्रण' : 'Super Admin Enforced'}</span>
        </span>
      </div>

      <div
        className={`grid grid-cols-1 ${
          allRestaurants.length > 1 ? 'lg:grid-cols-2' : ''
        } gap-4`}
      >
        {allRestaurants.map((r) => {
          const displayName = lang === 'hi' ? r.nameHi || r.name : r.name;
          const fb = feedbackMap[r.id];
          const enabledCount =
            Number(r.ownerCanChangeTimings) +
            Number(r.ownerCanForceOpen) +
            Number(r.ownerCanForceClose);

          return (
            <div
              key={r.id}
              className="rounded-2xl border border-[#EADFCB] bg-[#FFFDF9] p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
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
                    <div className="text-[11px] font-semibold text-[#666666] truncate">
                      {r.ownerEmail
                        ? `${lang === 'hi' ? 'ओनर:' : 'Owner:'} ${r.ownerEmail}`
                        : lang === 'hi'
                        ? `रेस्टोरेंट ID: ${r.id}`
                        : `Restaurant ID: ${r.id}`}
                    </div>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase shrink-0 border ${
                    enabledCount === 3
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : enabledCount === 0
                      ? 'bg-slate-100 text-slate-700 border-slate-200'
                      : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}
                >
                  {enabledCount === 3
                    ? lang === 'hi'
                      ? 'सभी अनुमतियाँ ON'
                      : 'All Enabled'
                    : enabledCount === 0
                    ? lang === 'hi'
                      ? 'केवल सुपर एडमिन'
                      : 'Super Admin Only'
                    : lang === 'hi'
                    ? `${enabledCount}/3 चालू`
                    : `${enabledCount}/3 Active`}
                </span>
              </div>

              <div className="space-y-2">
                {rows.map((row) => {
                  const isOn = Boolean(r[row.key]);
                  const isBusy = busyKey === `${r.id}_${row.key}`;
                  return (
                    <div
                      key={row.key}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white border border-[#EADFCB] px-3 py-2.5"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="mt-0.5">{row.icon}</div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#092C68] leading-snug">
                            {lang === 'hi' ? row.labelHi : row.labelEn}
                          </div>
                          <div className="text-[11px] text-[#666666] mt-0.5">
                            {lang === 'hi' ? row.hintHi : row.hintEn}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={isOn}
                        disabled={isBusy}
                        onClick={() => void handleToggle(r, row.key)}
                        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors cursor-pointer disabled:opacity-50 ${
                          isOn
                            ? 'bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700'
                            : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        {isOn ? (
                          <Power className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>{isBusy ? '...' : isOn ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>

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
            </div>
          );
        })}
      </div>
    </section>
  );
}
