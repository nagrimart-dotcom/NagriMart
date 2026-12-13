import React, { useState } from 'react';
import { LangCode, useAuth } from '../contexts/AuthContext';
import { useStoreConfig } from '../contexts/StoreConfigContext';

interface CompleteProfileModalProps {
  lang: LangCode;
  onDone: () => void;
}

export function CompleteProfileModal({ lang, onDone }: CompleteProfileModalProps) {
  const { profile, updateUserProfile } = useAuth();
  const { activeDeliveryAreas, findActiveDeliveryAreaByName } = useStoreConfig();
  const [name, setName] = useState(profile?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [street, setStreet] = useState(profile?.street || '');
  const [locality, setLocality] = useState(profile?.locality || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      await updateUserProfile({
        displayName: name,
        phone,
        street,
        locality,
        preferredLang: lang,
      });
      onDone();
    } catch (err) {
      console.error('CompleteProfileModal save error:', err);
      setSaveError(
        lang === 'hi'
          ? 'जानकारी सेव नहीं हो सकी। कृपया इंटरनेट जाँचें और फिर से कोशिश करें।'
          : 'Could not save your delivery details right now. Please check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="bg-[#FAF6EF] dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[24px] max-w-md w-full p-6 shadow-xl">
        <h2 className="font-display text-xl font-bold text-[#092558] dark:text-white">
          {lang === 'hi' ? 'अपनी डिलीवरी जानकारी जोड़ें' : 'Add your delivery details'}
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#94A3B8] mt-1 mb-5">
          {lang === 'hi'
            ? 'आपका नाम, फ़ोन नंबर और गली/मोहल्ले का पता WhatsApp ऑर्डर मैसेज में अपने आप जुड़ जाएगा।'
            : 'Your name, phone number, and street/locality will be included automatically when you send an order on WhatsApp.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'आपका नाम' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'मोबाइल नंबर' : 'Phone Number'}
            </label>
            <input
              type="tel"
              required
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे 9876543210' : 'e.g. 9876543210'}
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'गली / मकान नंबर' : 'Street / House No.'}
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे वार्ड 4, बस स्टैंड के पास' : 'e.g. Ward 4, Near Bus Stand'}
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-base sm:text-sm text-[#092558] dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#092558] dark:text-slate-200 mb-1">
              {lang === 'hi' ? 'डिलीवरी गाँव / क्षेत्र' : 'Delivery Village / Area'}
            </label>
            <select
              required
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-[14px] border border-[#EAE4D8] dark:border-[#22304A] bg-white dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white focus:border-[#092558] dark:focus:border-[#D4A44A] outline-none"
            >
              <option value="">
                {lang === 'hi' ? '-- गाँव / क्षेत्र चुनें --' : '-- Select Village / Area --'}
              </option>
              {activeDeliveryAreas.map((area) => (
                <option key={area.areaId} value={area.name}>
                  {area.name} ({area.distanceKm} km · ₹{area.deliveryCharge})
                </option>
              ))}
              {locality.trim() && !findActiveDeliveryAreaByName(locality) && (
                <option value={locality}>
                  {locality} ({lang === 'hi' ? 'अभी उपलब्ध नहीं' : 'Currently unavailable'})
                </option>
              )}
            </select>
          </div>

          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-[14px] bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-xs text-red-800 dark:text-red-200"
            >
              {saveError}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full mt-2 py-3 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] text-white font-display font-bold text-sm hover:bg-[#081d47] dark:hover:bg-[#23407A] transition-colors disabled:opacity-60 cursor-pointer"
          >
            {saving
              ? lang === 'hi'
                ? 'सेव हो रहा है...'
                : 'Saving...'
              : lang === 'hi'
              ? 'सेव करें और ऑर्डर शुरू करें'
              : 'Save & Start Ordering'}
          </button>

          <button
            type="button"
            onClick={onDone}
            className="w-full py-2 text-xs font-medium text-slate-500 dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white cursor-pointer"
          >
            {lang === 'hi' ? 'बाद में जोड़ें' : 'Skip for now'}
          </button>
        </form>
      </div>
    </div>
  );
}
