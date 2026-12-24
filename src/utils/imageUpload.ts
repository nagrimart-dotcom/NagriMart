export type StorageFolder =
  | 'grocery'
  | 'looseGrocery'
  | 'restaurants'
  | 'foods'
  | 'categories'
  | 'offers'
  | 'smart_combos'
  | 'addons'
  | 'street_food'
  | 'street_food_master'
  | 'breakfast';

export interface CloudinaryConfig {
  cloudName?: string;
  uploadPreset?: string;
}

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const VALID_CLOUD_NAME_REGEX = /^[a-zA-Z0-9_-]{2,100}$/;
const VALID_PRESET_REGEX = /^[a-zA-Z0-9_.-]{2,100}$/;

export function resolveCloudinaryConfig(override?: CloudinaryConfig): {
  cloudName: string;
  uploadPreset: string;
} {
  const envCloudName =
    typeof import.meta.env.VITE_CLOUDINARY_CLOUD_NAME === 'string'
      ? import.meta.env.VITE_CLOUDINARY_CLOUD_NAME.trim()
      : '';
  const envPreset =
    typeof import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET === 'string'
      ? import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET.trim()
      : '';

  const cloudName = (override?.cloudName || '').trim() || envCloudName;
  const uploadPreset = (override?.uploadPreset || '').trim() || envPreset;

  return { cloudName, uploadPreset };
}

export function isCloudinaryConfigured(override?: CloudinaryConfig): boolean {
  const { cloudName, uploadPreset } = resolveCloudinaryConfig(override);
  return VALID_CLOUD_NAME_REGEX.test(cloudName) && VALID_PRESET_REGEX.test(uploadPreset);
}

function compressImageFile(
  file: File,
  maxDimension: number,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const largest = Math.max(img.width, img.height) || 1;
        const scale = Math.min(1, maxDimension / largest);
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas context unavailable for image compression.'));
          return;
        }

        // White backdrop prevents transparent PNGs from turning black in JPEG compression
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Could not encode image.'));
              return;
            }
            resolve(blob);
          },
          'image/jpeg',
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Selected file could not be decoded as an image.'));
    };

    img.src = objectUrl;
  });
}

function mapCloudinaryError(rawMessage: string): string {
  const lower = rawMessage.toLowerCase();
  if (lower.includes('cloud_name') || lower.includes('invalid cloud')) {
    return 'Cloudinary Cloud Name is invalid. Please check Website Settings → Image Hosting.';
  }
  if (lower.includes('upload preset') && (lower.includes('not found') || lower.includes('does not exist'))) {
    return 'Cloudinary Upload Preset was not found. Please create an Unsigned Upload Preset and update Website Settings.';
  }
  if (lower.includes('unsigned') || lower.includes('whitelisted')) {
    return 'Selected Cloudinary Upload Preset must be set to "Unsigned" mode in your Cloudinary Upload Settings.';
  }
  if (lower.includes('file size too large')) {
    return 'Compressed image exceeds Cloudinary free upload size limit. Please try a smaller image.';
  }
  return `Image upload failed: ${rawMessage}`;
}

export async function uploadAdminImage(
  file: File,
  folder: StorageFolder,
  entityKey: string,
  options?: { maxDimension?: number; quality?: number; cloudinary?: CloudinaryConfig }
): Promise<string> {
  const mime = (file.type || '').toLowerCase();
  const hasImageExt = /\.(jpe?g|png|webp)$/i.test(file.name || '');
  if (!ALLOWED_TYPES.has(mime) && !(mime === '' && hasImageExt)) {
    throw new Error('Please choose a JPG, JPEG, PNG, or WEBP image file.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Image file is too large (max 15 MB before compression).');
  }

  const { cloudName, uploadPreset } = resolveCloudinaryConfig(options?.cloudinary);
  if (!cloudName || !uploadPreset) {
    throw new Error(
      'Cloudinary image hosting is not configured yet. Go to Admin → Website Settings → Image Hosting (Cloudinary Free) and enter your Cloud Name and Unsigned Upload Preset.'
    );
  }
  if (!VALID_CLOUD_NAME_REGEX.test(cloudName)) {
    throw new Error(
      'Invalid Cloudinary Cloud Name format. Please verify it in Admin → Website Settings.'
    );
  }
  if (!VALID_PRESET_REGEX.test(uploadPreset)) {
    throw new Error(
      'Invalid Cloudinary Upload Preset name. Please verify it in Admin → Website Settings.'
    );
  }

  const maxDim =
    options?.maxDimension ?? (folder === 'restaurants' || folder === 'categories' ? 700 : 900);
  const initialQuality = options?.quality ?? 0.84;

  let compressed = await compressImageFile(file, maxDim, initialQuality);
  if (compressed.size > 4.5 * 1024 * 1024) {
    compressed = await compressImageFile(file, Math.min(maxDim, 800), 0.72);
  }
  if (compressed.size > 9.5 * 1024 * 1024) {
    throw new Error('Compressed image exceeds 9.5 MB upload limit.');
  }

  const safeKey = (entityKey || 'item')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
  const fileName = `${safeKey}_${Date.now()}.jpg`;

  const formData = new FormData();
  formData.append('file', compressed, fileName);
  formData.append('upload_preset', uploadPreset);
  formData.append('folder', `nagrimart/${folder}`);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      body: formData,
    });
  } catch {
    throw new Error(
      'Network error while uploading image to Cloudinary. Please check your internet connection and try again.'
    );
  }

  let data: { secure_url?: unknown; error?: { message?: unknown } } | null = null;
  try {
    data = (await response.json()) as { secure_url?: unknown; error?: { message?: unknown } };
  } catch {
    data = null;
  }

  if (!response.ok) {
    const rawMsg =
      typeof data?.error?.message === 'string' && data.error.message.trim()
        ? data.error.message.trim()
        : `HTTP ${response.status}`;
    throw new Error(mapCloudinaryError(rawMsg));
  }

  const secureUrl = typeof data?.secure_url === 'string' ? data.secure_url.trim() : '';
  if (!secureUrl.startsWith('https://')) {
    throw new Error('Cloudinary did not return a valid HTTPS image URL.');
  }

  if (secureUrl.length > 1000) {
    throw new Error('Returned image URL exceeds the 1,000-character limit.');
  }

  return secureUrl;
}
