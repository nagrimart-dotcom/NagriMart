import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SUPER_ADMIN_EMAIL = 'sarvagyamishra70@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface FirebaseConfigJson {
  projectId: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

const firebaseConfig: FirebaseConfigJson = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')
);

const PROJECT_ID = process.env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId;
const FIREBASE_API_KEY = (process.env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey || '').trim();
const DATABASE_ID =
  process.env.VITE_FIREBASE_DATABASE_ID || firebaseConfig.firestoreDatabaseId || '(default)';
const DELIVERY_UNAVAILABLE_MSG =
  'Sorry! Nagri Mart delivery is not available in your area yet. We are planning to expand our delivery service soon.';

type FoodDietaryClassification = 'veg' | 'non_veg' | 'pending_review';

interface ClassifyFoodInput {
  foodDocId?: string;
  name: string;
  nameHi?: string;
  description?: string;
  category?: string;
  restaurantId?: string;
  restaurantName?: string;
  restaurantFoodType?: 'veg' | 'non_veg' | string;
  unit?: string;
  priceNote?: string;
  imageUrl?: string;
}

interface ClassifyFoodResult {
  foodDocId?: string;
  classification: FoodDietaryClassification;
  reason: string;
  source: 'ai';
  aiEvaluated: boolean;
}

let cachedCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAtMs) {
    return cachedCerts.certs;
  }
  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Google public keys (${res.status})`);
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Math.min(86400, Math.max(60, Number(maxAgeMatch[1]))) : 3600;
  cachedCerts = { certs, expiresAtMs: now + maxAgeSec * 1000 };
  return certs;
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  isSuperAdmin: boolean;
}

async function verifyFirebaseBearerToken(authHeader: string | undefined): Promise<string> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('Missing Authorization Bearer token');
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new Error('Empty Bearer token');
  }
  return token;
}

async function verifyAdminCaller(req: express.Request): Promise<VerifiedFirebaseUser> {
  const idToken = await verifyFirebaseBearerToken(req.headers.authorization);
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid ID token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    iss?: string;
    aud?: string;
    sub?: string;
    email?: string;
    email_verified?: boolean;
    exp?: number;
    iat?: number;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported ID token signature algorithm');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    payload.aud !== PROJECT_ID ||
    payload.iss !== `https://securetoken.google.com/${PROJECT_ID}`
  ) {
    throw new Error('Invalid or expired Firebase ID token claims');
  }

  if (payload.email_verified !== true || typeof payload.email !== 'string' || !payload.email.trim()) {
    throw new Error('Verified email required');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Signing certificate not found for ID token');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const validSig = verifier.verify(cert, decodeBase64Url(signatureB64));
  if (!validSig) {
    throw new Error('Invalid Firebase ID token signature');
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  if (normalizedEmail === SUPER_ADMIN_EMAIL) {
    return { uid: payload.sub, email: normalizedEmail, isSuperAdmin: true };
  }

  // Verify caller holds an active admin/owner record in Firestore using their own Bearer token
  const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    PROJECT_ID
  )}/databases/${encodeURIComponent(DATABASE_ID)}/documents/admins/${encodeURIComponent(
    normalizedEmail
  )}`;
  const adminRes = await fetch(adminDocUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
    signal: AbortSignal.timeout(5000),
  });
  if (!adminRes.ok) {
    throw new Error('Unauthorized: Admin access required');
  }
  const adminJson = (await adminRes.json()) as {
    fields?: {
      role?: { stringValue?: string };
      disabled?: { booleanValue?: boolean };
    };
  };
  const disabled = adminJson.fields?.disabled?.booleanValue === true;
  const role = adminJson.fields?.role?.stringValue || '';
  if (disabled || !['super_admin', 'staff', 'restaurant_owner'].includes(role)) {
    throw new Error('Unauthorized: Inactive or unrecognized admin role');
  }

  return {
    uid: payload.sub,
    email: normalizedEmail,
    isSuperAdmin: role === 'super_admin',
  };
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(lower)) {
    return true;
  }
  return false;
}

function guessImageMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  return 'image/jpeg';
}

async function loadImageInlinePart(
  rawUrl: string | undefined
): Promise<{ inlineData: { mimeType: string; data: string } } | null> {
  const url = (rawUrl || '').trim();
  if (!url) return null;

  try {
    if (url.startsWith('/assets/')) {
      const publicRoot = path.resolve(__dirname, 'public');
      const target = path.resolve(publicRoot, url.slice(1));
      if (!target.startsWith(publicRoot + path.sep)) return null;
      const stat = await fsp.stat(target);
      if (!stat.isFile() || stat.size > 2_500_000) return null;
      const buf = await fsp.readFile(target);
      return {
        inlineData: {
          mimeType: guessImageMimeType(target),
          data: buf.toString('base64'),
        },
      };
    }

    if (url.startsWith('/src/assets/')) {
      const srcAssetsRoot = path.resolve(__dirname, 'src', 'assets');
      const rel = url.slice('/src/assets/'.length);
      const target = path.resolve(srcAssetsRoot, rel);
      if (!target.startsWith(srcAssetsRoot + path.sep)) return null;
      const stat = await fsp.stat(target);
      if (!stat.isFile() || stat.size > 2_500_000) return null;
      const buf = await fsp.readFile(target);
      return {
        inlineData: {
          mimeType: guessImageMimeType(target),
          data: buf.toString('base64'),
        },
      };
    }

    if (url.startsWith('https://')) {
      const parsed = new URL(url);
      if (isPrivateOrLocalHostname(parsed.hostname)) return null;
      const res = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(3500),
      });
      if (!res.ok) return null;
      const contentType = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!contentType.startsWith('image/')) return null;
      const arrayBuf = await res.arrayBuffer();
      if (arrayBuf.byteLength > 2_500_000) return null;
      return {
        inlineData: {
          mimeType: contentType,
          data: Buffer.from(arrayBuf).toString('base64'),
        },
      };
    }
  } catch {
    return null;
  }

  return null;
}

const FOOD_CLASSIFIER_SYSTEM_INSTRUCTION = `You are a dietary classification engine for Nagri Mart, an Indian food and grocery delivery platform.
Your task is to classify a restaurant dish into exactly one of three values:
- "veg": Strictly Vegetarian (plant-based, paneer, cheese, dairy/curd/butter/lassi, soya, mushroom, veg broth).
- "non_veg": Non-Vegetarian (meat, chicken, mutton, lamb, pork, beef, fish, prawn, crab, seafood, egg, omelette, meat stock, gelatin, or non-veg keema). Note: "Veg Keema" or "Soya Keema" is "veg".
- "pending_review": Uncertain / insufficient ingredient proof.

CRITICAL RULES:
1. Analyze ALL provided evidence together: Dish Name, Hindi Name, Description/Ingredients, Category, Restaurant Name, Restaurant Dietary Type (veg / non_veg / mixed / unknown), Unit/Notes, and the Dish Photo (if provided).
2. Soup, pasta, noodle, fried rice, pizza, burger, sandwich, momo, and roll names alone are NOT enough if ingredients/description/category/restaurant context are ambiguous. Check actual ingredients, description, category (such as "Veg Soup"), and restaurant dietary type.
3. If the restaurant is explicitly confirmed as 100% Pure Vegetarian ("veg") AND the dish/description/photo show no meat, egg, or fish contradiction, then dishes from that menu (like Manchow Soup, Hot and Sour Soup, White Sauce Pasta, Club Sandwich, Fried Rice) ARE confidently "veg".
4. If the restaurant is non-veg, mixed, or unknown, AND an ambiguous dish name (like plain "Manchow Soup", "Hot and Sour Soup", "White Sauce Pasta", "Fried Rice", "Hakka Noodles", "Chef Special Platter") lacks explicit veg/non-veg ingredients or description, you MUST return "pending_review" instead of guessing.
5. Whenever there is any real ambiguity or contradiction, return "pending_review". Keep "reason" concise (under 180 characters).`;

const CLASSIFICATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    classification: {
      type: Type.STRING,
      enum: ['veg', 'non_veg', 'pending_review'],
      description: 'Dietary classification result.',
    },
    reason: {
      type: Type.STRING,
      description: 'Short explanation referencing ingredients, category, or restaurant context.',
    },
  },
  required: ['classification', 'reason'],
};

async function classifySingleFood(
  ai: GoogleGenAI | null,
  input: ClassifyFoodInput
): Promise<ClassifyFoodResult> {
  const cleanName = String(input.name || '').trim().slice(0, 120);
  if (!cleanName) {
    return {
      foodDocId: input.foodDocId,
      classification: 'pending_review',
      reason: 'Missing dish name; marked for Super Admin review.',
      source: 'ai',
      aiEvaluated: false,
    };
  }

  if (!ai) {
    return {
      foodDocId: input.foodDocId,
      classification: 'pending_review',
      reason: 'AI service key not configured; marked for Super Admin review instead of guessing.',
      source: 'ai',
      aiEvaluated: false,
    };
  }

  const imagePart = await loadImageInlinePart(input.imageUrl);
  const promptText = [
    `Dish Name (EN): ${cleanName}`,
    input.nameHi ? `Dish Name (HI): ${String(input.nameHi).trim().slice(0, 120)}` : '',
    input.description
      ? `Description / Ingredients: ${String(input.description).trim().slice(0, 300)}`
      : 'Description / Ingredients: (not provided)',
    input.category ? `Category: ${String(input.category).trim().slice(0, 80)}` : '',
    input.restaurantName
      ? `Restaurant Name: ${String(input.restaurantName).trim().slice(0, 100)}`
      : '',
    input.restaurantFoodType
      ? `Restaurant Dietary Type: ${
          input.restaurantFoodType === 'veg'
            ? '100% Pure Vegetarian'
            : input.restaurantFoodType === 'non_veg'
            ? 'Non-Veg / Mixed'
            : String(input.restaurantFoodType).trim().slice(0, 40)
        }`
      : 'Restaurant Dietary Type: unknown',
    input.unit ? `Serving/Unit: ${String(input.unit).trim().slice(0, 40)}` : '',
    input.priceNote ? `Notes: ${String(input.priceNote).trim().slice(0, 160)}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const contents = imagePart ? [imagePart, promptText] : promptText;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction: FOOD_CLASSIFIER_SYSTEM_INSTRUCTION,
        responseMimeType: 'application/json',
        responseSchema: CLASSIFICATION_RESPONSE_SCHEMA,
      },
    });

    const rawText = response.text || '';
    const parsed = JSON.parse(rawText) as {
      classification?: string;
      reason?: string;
    };

    const classification: FoodDietaryClassification =
      parsed.classification === 'veg' ||
      parsed.classification === 'non_veg' ||
      parsed.classification === 'pending_review'
        ? parsed.classification
        : 'pending_review';

    const reason = String(parsed.reason || 'Classified by AI based on menu details.')
      .trim()
      .slice(0, 220);

    return {
      foodDocId: input.foodDocId,
      classification,
      reason,
      source: 'ai',
      aiEvaluated: true,
    };
  } catch (err) {
    console.error('Gemini food classification failed:', err);
    return {
      foodDocId: input.foodDocId,
      classification: 'pending_review',
      reason: 'AI could not verify ingredients confidently; awaiting Super Admin review.',
      source: 'ai',
      aiEvaluated: false,
    };
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, Math.max(1, items.length)) }, () =>
    runWorker()
  );
  await Promise.all(workers);
  return results;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const getGeminiClient = (): GoogleGenAI | null => {
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
  };

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
    });
  });

  app.post('/api/orders/validate-delivery', async (req, res) => {
    const body = (req.body || {}) as { deliveryAreaId?: unknown; subtotal?: unknown };
    const areaId = typeof body.deliveryAreaId === 'string' ? body.deliveryAreaId.trim() : '';
    const subtotalNum = Number(body.subtotal ?? 0);
    const safeSubtotal = Number.isFinite(subtotalNum) && subtotalNum >= 0 ? subtotalNum : 0;

    if (!areaId || areaId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(areaId) || areaId === '__unavailable__') {
      res.status(400).json({
        eligible: false,
        error: DELIVERY_UNAVAILABLE_MSG,
      });
      return;
    }

    const authHeader =
      typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')
        ? req.headers.authorization
        : undefined;
    const baseFirestoreUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      PROJECT_ID
    )}/databases/${encodeURIComponent(DATABASE_ID)}/documents`;

    const buildFetchInit = (): RequestInit => {
      const headers: Record<string, string> = {};
      if (authHeader) {
        headers.Authorization = authHeader;
      }
      return {
        headers,
        signal: AbortSignal.timeout(5000),
      };
    };

    const appendApiKey = (url: string): string => {
      if (authHeader || !FIREBASE_API_KEY) return url;
      return `${url}?key=${encodeURIComponent(FIREBASE_API_KEY)}`;
    };

    try {
      const areaUrl = appendApiKey(`${baseFirestoreUrl}/deliveryAreas/${encodeURIComponent(areaId)}`);
      const areaRes = await fetch(areaUrl, buildFetchInit());

      let resolvedArea: {
        areaId: string;
        name: string;
        distanceKm: number;
        deliveryCharge: number;
        status: string;
        deleted: boolean;
      } | null = null;

      if (areaRes.status === 404) {
        if (areaId === 'nagri') {
          resolvedArea = {
            areaId: 'nagri',
            name: 'Nagri',
            distanceKm: 1,
            deliveryCharge: 20,
            status: 'active',
            deleted: false,
          };
        } else {
          res.status(400).json({
            eligible: false,
            error: DELIVERY_UNAVAILABLE_MSG,
          });
          return;
        }
      } else if (!areaRes.ok) {
        res.status(503).json({
          eligible: false,
          error: 'Could not verify delivery area right now. Please try again.',
        });
        return;
      } else {
        type FsField = {
          stringValue?: string;
          integerValue?: string;
          doubleValue?: number;
          booleanValue?: boolean;
        };
        const areaJson = (await areaRes.json()) as {
          fields?: Record<string, FsField>;
        };
        const f = areaJson.fields || {};
        const readNum = (field?: FsField): number => {
          if (!field) return NaN;
          if (typeof field.doubleValue === 'number') return field.doubleValue;
          if (typeof field.integerValue === 'string') return Number(field.integerValue);
          return NaN;
        };
        const name = (f.name?.stringValue || '').trim();
        const status = (f.status?.stringValue || '').trim();
        const distanceKm = readNum(f.distanceKm);
        const deliveryCharge = readNum(f.deliveryCharge);
        const deleted = f.deleted?.booleanValue === true;

        resolvedArea = {
          areaId,
          name,
          distanceKm,
          deliveryCharge,
          status,
          deleted,
        };
      }

      if (
        !resolvedArea ||
        resolvedArea.deleted ||
        resolvedArea.status !== 'active' ||
        !resolvedArea.name ||
        !Number.isFinite(resolvedArea.distanceKm) ||
        resolvedArea.distanceKm <= 0 ||
        !Number.isFinite(resolvedArea.deliveryCharge) ||
        resolvedArea.deliveryCharge < 0
      ) {
        res.status(400).json({
          eligible: false,
          error: DELIVERY_UNAVAILABLE_MSG,
        });
        return;
      }

      let freeDeliveryThreshold = 0;
      if (resolvedArea.deliveryCharge > 0 && safeSubtotal > 0) {
        try {
          const settingsUrl = appendApiKey(`${baseFirestoreUrl}/storeSettings/nagrimart`);
          const settingsRes = await fetch(settingsUrl, buildFetchInit());
          if (settingsRes.ok) {
            const settingsJson = (await settingsRes.json()) as {
              fields?: Record<string, { integerValue?: string; doubleValue?: number }>;
            };
            const threshField = settingsJson.fields?.freeDeliveryThreshold;
            const threshVal =
              typeof threshField?.doubleValue === 'number'
                ? threshField.doubleValue
                : typeof threshField?.integerValue === 'string'
                ? Number(threshField.integerValue)
                : 0;
            if (Number.isFinite(threshVal) && threshVal > 0) {
              freeDeliveryThreshold = threshVal;
            }
          }
        } catch {
          // Non-fatal fallback: keep authoritative area deliveryCharge
        }
      }

      const freeDeliveryApplied =
        freeDeliveryThreshold > 0 && safeSubtotal >= freeDeliveryThreshold;
      const finalDeliveryCharge = freeDeliveryApplied ? 0 : resolvedArea.deliveryCharge;

      res.json({
        eligible: true,
        deliveryAreaId: resolvedArea.areaId,
        deliveryAreaName: resolvedArea.name,
        deliveryDistanceKm: resolvedArea.distanceKm,
        baseDeliveryCharge: resolvedArea.deliveryCharge,
        deliveryCharge: finalDeliveryCharge,
        freeDeliveryApplied,
      });
    } catch (err) {
      console.error('Delivery validation error:', err);
      res.status(503).json({
        eligible: false,
        error: 'Could not verify delivery area right now. Please try again.',
      });
    }
  });

  app.post('/api/classify-food', async (req, res) => {
    try {
      await verifyAdminCaller(req);
    } catch (authErr) {
      res.status(401).json({
        error: authErr instanceof Error ? authErr.message : 'Unauthorized',
      });
      return;
    }

    const body = (req.body || {}) as Partial<ClassifyFoodInput>;
    if (typeof body.name !== 'string' || !body.name.trim()) {
      res.status(400).json({ error: 'Dish name is required for classification.' });
      return;
    }

    const ai = getGeminiClient();
    const result = await classifySingleFood(ai, body as ClassifyFoodInput);
    res.json(result);
  });

  app.post('/api/classify-foods-batch', async (req, res) => {
    let caller: VerifiedFirebaseUser;
    try {
      caller = await verifyAdminCaller(req);
    } catch (authErr) {
      res.status(401).json({
        error: authErr instanceof Error ? authErr.message : 'Unauthorized',
      });
      return;
    }

    if (!caller.isSuperAdmin) {
      res.status(403).json({
        error: 'Forbidden: Only Super Admin can run batch catalog AI classification.',
      });
      return;
    }

    const rawItems = Array.isArray((req.body as { items?: unknown })?.items)
      ? ((req.body as { items: ClassifyFoodInput[] }).items)
      : [];
    if (rawItems.length === 0 || rawItems.length > 30) {
      res.status(400).json({
        error: 'Provide between 1 and 30 food items per batch request.',
      });
      return;
    }

    const ai = getGeminiClient();
    const results = await runWithConcurrency(rawItems, 4, (item) => classifySingleFood(ai, item));
    res.json({ results });
  });

  const distDir = path.join(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`NagriMart server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start NagriMart server:', err);
  process.exit(1);
});
