export type DeliveryAreaStatus = 'pending' | 'active' | 'inactive' | 'rejected';

export interface DeliveryAreaDoc {
  areaId: string;
  name: string;
  distanceKm: number;
  deliveryCharge: number;
  status: DeliveryAreaStatus;
  rejectionReason?: string;
  isDefault?: boolean;
  deleted?: boolean;
  createdByUid?: string;
  updatedByUid: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface LiveDeliveryArea {
  areaId: string;
  name: string;
  distanceKm: number;
  deliveryCharge: number;
  status: DeliveryAreaStatus;
  rejectionReason?: string;
  isDefault: boolean;
  deleted: boolean;
  isBuiltin: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export const DELIVERY_UNAVAILABLE_MESSAGE_EN =
  'Sorry! Nagri Mart delivery is not available in your area yet. We are planning to expand our delivery service soon.';

export const DELIVERY_UNAVAILABLE_MESSAGE_HI =
  'माफ़ कीजिए! आपके क्षेत्र में अभी नागरी मार्ट की डिलीवरी सेवा उपलब्ध नहीं है। हम जल्द ही अपनी डिलीवरी सेवा का विस्तार करने की योजना बना रहे हैं।';

export const DEFAULT_DISTANCE_SLABS: ReadonlyArray<{ km: number; charge: number }> = [
  { km: 1, charge: 20 },
  { km: 2, charge: 20 },
  { km: 3, charge: 30 },
  { km: 4, charge: 40 },
  { km: 5, charge: 50 },
];

export function getDefaultDeliveryChargeForDistance(distanceKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 20;
  if (distanceKm <= 2) return 20;
  if (distanceKm <= 3) return 30;
  if (distanceKm <= 4) return 40;
  if (distanceKm <= 5) return 50;
  return Math.ceil(distanceKm) * 10;
}

export function slugifyDeliveryAreaId(name: string): string {
  const base = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (base || `area_${Date.now()}`).slice(0, 64);
}

export const DEFAULT_NAGRI_AREA_ID = 'nagri';

export const BUILTIN_DEFAULT_DELIVERY_AREAS: ReadonlyArray<LiveDeliveryArea> = [
  {
    areaId: DEFAULT_NAGRI_AREA_ID,
    name: 'Nagri',
    distanceKm: 1,
    deliveryCharge: 20,
    status: 'active',
    isDefault: true,
    deleted: false,
    isBuiltin: true,
    createdAtMs: 0,
    updatedAtMs: 0,
  },
];
