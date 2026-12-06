import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase';

export type StorageFolder = 'grocery' | 'restaurants' | 'foods' | 'categories';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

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

export async function uploadAdminImage(
  file: File,
  folder: StorageFolder,
  entityKey: string,
  options?: { maxDimension?: number; quality?: number }
): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Please choose a JPG, JPEG, PNG, or WEBP image file.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image file is too large (max 10 MB).');
  }

  const maxDim = options?.maxDimension ?? (folder === 'restaurants' || folder === 'categories' ? 700 : 900);
  const quality = options?.quality ?? 0.84;
  const compressed = await compressImageFile(file, maxDim, quality);

  if (compressed.size > 4.8 * 1024 * 1024) {
    throw new Error('Compressed image exceeds 5 MB upload limit.');
  }

  const safeKey = (entityKey || 'item')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
  const filePath = `nagrimart/${folder}/${safeKey}_${Date.now()}.jpg`;
  const storageRef = ref(storage, filePath);

  try {
    await uploadBytes(storageRef, compressed, {
      contentType: 'image/jpeg',
      cacheControl: 'public,max-age=31536000',
    });
    const url = await getDownloadURL(storageRef);
    return url.slice(0, 1000);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    if (code === 'storage/unauthorized') {
      throw new Error(
        'Firebase Storage denied upload. Deploy storage.rules or verify Super Admin access.'
      );
    }
    throw new Error(
      err instanceof Error
        ? `Image upload failed: ${err.message}`
        : 'Image upload failed. Please ensure Firebase Storage is enabled.'
    );
  }
}
