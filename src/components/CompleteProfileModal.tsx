import React, { useState } from 'react';
import { LangCode, useAuth } from '../contexts/AuthContext';

interface CompleteProfileModalProps {
  lang: LangCode;
  onDone: () => void;
}

export function CompleteProfileModal({ lang, onDone }: CompleteProfileModalProps) {
  const { profile, updateUserProfile } = useAuth();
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
    <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
      <div className="bg-[#fffaf3] border border-[#eadfce] rounded-2xl max-w-md w-full p-6 shadow-sm">
        <h2 className="font-display text-xl font-bold text-[#0b2a6b]">
          {lang === 'hi' ? 'अपनी डिलीवरी जानकारी जोड़ें' : 'Add your delivery details'}
        </h2>
        <p className="text-sm text-[#7a6a5a] mt-1 mb-5">
          {lang === 'hi'
            ? 'आपका नाम, फ़ोन नंबर और गली/मोहल्ले का पता WhatsApp ऑर्डर मैसेज में अपने आप जुड़ जाएगा।'
            : 'Your name, phone number, and street/locality will be included automatically when you send an order on WhatsApp.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
              {lang === 'hi' ? 'आपका नाम' : 'Full Name'}
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
              {lang === 'hi' ? 'मोबाइल नंबर' : 'Phone Number'}
            </label>
            <input
              type="tel"
              required
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे 9876543210' : 'e.g. 9876543210'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
              {lang === 'hi' ? 'गली / मकान नंबर' : 'Street / House No.'}
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे वार्ड 4, बस स्टैंड के पास' : 'e.g. Ward 4, Near Bus Stand'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-base sm:text-sm text-[#2a1d12] focus:border-[#092C68] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0b2a6b] mb-1">
              {lang === 'hi' ? 'मोहल्ला / क्षेत्र (लोकैलिटी)' : 'Locality / Area'}
            </label>
            <input
              type="text"
              required
              maxLength={150}
              value={locality}
              onChange={(e) => setLocality(e.target.value)}
              placeholder={lang === 'hi' ? 'जैसे मेन मार्केट, नगरी' : 'e.g. Main Market, Nagri'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-white text-sm text-[#2a1d12] focus:border-[#0b2a6b] outline-none"
            />
          </div>

          {saveError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800"
            >
              {saveError}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full mt-2 py-3 rounded-xl bg-[#0b2a6b] text-white font-display font-bold text-sm hover:bg-[#092154] transition-colors disabled:opacity-60 cursor-pointer"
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
            className="w-full py-2 text-xs font-medium text-[#7a6a5a] hover:text-[#2a1d12] cursor-pointer"
          >
            {lang === 'hi' ? 'बाद में जोड़ें' : 'Skip for now'}
          </button>
        </form>
      </div>
    </div>
  );
}
