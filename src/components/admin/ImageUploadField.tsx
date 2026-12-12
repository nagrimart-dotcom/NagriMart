import React, { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import type { LangCode } from '../../contexts/AuthContext';
import { useStoreConfig } from '../../contexts/StoreConfigContext';
import {
  isCloudinaryConfigured,
  StorageFolder,
  uploadAdminImage,
} from '../../utils/imageUpload';

interface ImageUploadFieldProps {
  lang: LangCode;
  label: string;
  folder: StorageFolder;
  entityKey: string;
  value: string;
  onChange: (nextUrl: string) => void;
  disabled?: boolean;
  maxDimension?: number;
}

export function ImageUploadField({
  lang,
  label,
  folder,
  entityKey,
  value,
  onChange,
  disabled = false,
  maxDimension,
}: ImageUploadFieldProps) {
  const { storeSettings } = useStoreConfig();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cloudinaryOverride = {
    cloudName: storeSettings.cloudinaryCloudName,
    uploadPreset: storeSettings.cloudinaryUploadPreset,
  };
  const uploadReady = isCloudinaryConfigured(cloudinaryOverride);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadAdminImage(file, folder, entityKey, {
        maxDimension,
        cloudinary: cloudinaryOverride,
      });
      onChange(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'hi'
          ? 'इमेज अपलोड नहीं हो सकी।'
          : 'Could not upload image.'
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-[#092558] dark:text-slate-200">{label}</label>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-[16px] border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235]">
        <div className="w-20 h-20 rounded-[14px] bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] flex items-center justify-center p-1 overflow-hidden shrink-0">
          {value ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain rounded-[10px]"
            />
          ) : (
            <span className="text-[11px] font-medium text-slate-500 dark:text-[#94A3B8] text-center px-1">
              {lang === 'hi' ? 'कोई इमेज नहीं' : 'No image'}
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
              className="px-3.5 py-1.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] hover:bg-[#081d47] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {value ? (
                <RefreshCw className={`w-3.5 h-3.5 ${uploading ? 'animate-spin' : ''}`} />
              ) : (
                <ImagePlus className="w-3.5 h-3.5" />
              )}
              <span>
                {uploading
                  ? lang === 'hi'
                    ? 'अपलोड हो रहा है...'
                    : 'Uploading...'
                  : value
                  ? lang === 'hi'
                    ? 'इमेज बदलें'
                    : 'Replace Image'
                  : lang === 'hi'
                  ? 'डिवाइस से अपलोड करें'
                  : 'Upload from Device'}
              </span>
            </button>

            {value && (
              <button
                type="button"
                disabled={disabled || uploading}
                onClick={() => {
                  setError(null);
                  onChange('');
                }}
                className="px-3 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-red-950/40 hover:bg-red-50 dark:hover:bg-red-950/70 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{lang === 'hi' ? 'हटाएँ' : 'Remove'}</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
            {lang === 'hi'
              ? 'JPG, JPEG, PNG या WEBP · ऑटो-कम्प्रेस और पूर्ण अनुपात में सेव होता है'
              : 'JPG, JPEG, PNG, or WEBP · Auto-compressed without cropping'}
          </p>
          {!uploadReady && (
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-[#1A1916] border border-amber-200 dark:border-[#63502A] rounded-[10px] px-2.5 py-1">
              {lang === 'hi'
                ? 'नए अपलोड के लिए Website Settings → Image Hosting (Cloudinary Free) में Cloud Name और Unsigned Preset सेव करें।'
                : 'To upload new device photos, set your free Cloudinary Cloud Name & Unsigned Upload Preset in Website Settings.'}
            </p>
          )}
        </div>
      </div>

      {error && (
        <p className="text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 rounded-[10px] px-2.5 py-1.5">
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFilePicked}
      />
    </div>
  );
}
