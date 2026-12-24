import type { ManualOverrideMode, WeeklyVendorSchedule } from '../utils/businessHours';
import cardBreakfastPlatterImg from '../assets/images/card_breakfast_platter_3d.jpg';
import bfIdliImg from '../assets/images/bf_idli.jpg';
import bfPohaImg from '../assets/images/bf_poha.jpg';
import bfDosaImg from '../assets/images/cat_sw_dosa_1796815428859.jpg';
import bfSambarVadaImg from '../assets/images/bf_sambar_vada.jpg';
import bfDhoklaImg from '../assets/images/bf_dhokla.jpg';

export const MORNING_BREAKFAST_CARD_IMG = cardBreakfastPlatterImg;

export const DEFAULT_BREAKFAST_VENDOR_ID = 'nagri_nashta_center';

export interface BreakfastVendorSeed {
  vendorId: string;
  name: string;
  nameHi?: string;
  description?: string;
  address?: string;
  logoUrl?: string;
  available: boolean;
  openTime?: string;
  closeTime?: string;
  scheduleEnabled?: boolean;
  manualOverride?: ManualOverrideMode;
  weeklySchedule?: WeeklyVendorSchedule;
  enabled: boolean;
  sortOrder: number;
}

export interface BreakfastProductSeed {
  productId: string;
  vendorId: string;
  vendorName: string;
  vendorNameHi?: string;
  category: string;
  name: string;
  nameHi?: string;
  description?: string;
  unit?: string;
  price: number;
  discountPrice?: number;
  imageUrl?: string;
  isVeg: boolean;
  available: boolean;
  stockQty?: number;
  enabled: boolean;
  sortOrder: number;
}

export const INITIAL_BREAKFAST_VENDORS: BreakfastVendorSeed[] = [
  {
    vendorId: DEFAULT_BREAKFAST_VENDOR_ID,
    name: 'Nagri Nashta Center',
    nameHi: 'नगरी नाश्ता सेंटर',
    description: 'Fresh hot Indian morning breakfast prepared daily with sambar & chutneys.',
    address: 'Nagri Main Market',
    logoUrl: cardBreakfastPlatterImg,
    available: true,
    openTime: '06:00',
    closeTime: '11:00',
    scheduleEnabled: true,
    manualOverride: 'auto',
    enabled: true,
    sortOrder: 10,
  },
];

export const INITIAL_BREAKFAST_PRODUCTS: BreakfastProductSeed[] = [
  {
    productId: 'bf_idli',
    vendorId: DEFAULT_BREAKFAST_VENDOR_ID,
    vendorName: 'Nagri Nashta Center',
    vendorNameHi: 'नगरी नाश्ता सेंटर',
    category: 'South Indian',
    name: 'Idli',
    nameHi: 'इडली',
    description: 'Soft fluffy steamed rice idlis served hot with aromatic sambar and coconut chutney.',
    unit: '1 Plate (3 pcs)',
    price: 40,
    imageUrl: bfIdliImg,
    isVeg: true,
    available: true,
    stockQty: 50,
    enabled: true,
    sortOrder: 1,
  },
  {
    productId: 'bf_poha',
    vendorId: DEFAULT_BREAKFAST_VENDOR_ID,
    vendorName: 'Nagri Nashta Center',
    vendorNameHi: 'नगरी नाश्ता सेंटर',
    category: 'Light Bites',
    name: 'Poha',
    nameHi: 'पोहा',
    description: 'Fluffy golden kanda poha topped with roasted peanuts, sev, fresh coriander & lemon.',
    unit: '1 Plate',
    price: 30,
    imageUrl: bfPohaImg,
    isVeg: true,
    available: true,
    stockQty: 60,
    enabled: true,
    sortOrder: 2,
  },
  {
    productId: 'bf_dosa',
    vendorId: DEFAULT_BREAKFAST_VENDOR_ID,
    vendorName: 'Nagri Nashta Center',
    vendorNameHi: 'नगरी नाश्ता सेंटर',
    category: 'South Indian',
    name: 'Dosa',
    nameHi: 'डोसा',
    description: 'Crispy golden masala dosa served with steaming vegetable sambar and fresh chutneys.',
    unit: '1 Plate',
    price: 60,
    imageUrl: bfDosaImg,
    isVeg: true,
    available: true,
    stockQty: 40,
    enabled: true,
    sortOrder: 3,
  },
  {
    productId: 'bf_sambar_vada',
    vendorId: DEFAULT_BREAKFAST_VENDOR_ID,
    vendorName: 'Nagri Nashta Center',
    vendorNameHi: 'नगरी नाश्ता सेंटर',
    category: 'South Indian',
    name: 'Sambar Vada',
    nameHi: 'सांभर वड़ा',
    description: 'Crispy golden medu vadas paired with rich vegetable sambar and creamy coconut chutney.',
    unit: '1 Plate (2 pcs)',
    price: 40,
    imageUrl: bfSambarVadaImg,
    isVeg: true,
    available: true,
    stockQty: 45,
    enabled: true,
    sortOrder: 4,
  },
  {
    productId: 'bf_dhokla',
    vendorId: DEFAULT_BREAKFAST_VENDOR_ID,
    vendorName: 'Nagri Nashta Center',
    vendorNameHi: 'नगरी नाश्ता सेंटर',
    category: 'Gujarati Snacks',
    name: 'Dhokla',
    nameHi: 'ढोकला',
    description: 'Soft spongy Gujarati khaman dhokla tempered with mustard seeds, curry leaves & chutney.',
    unit: '1 Plate (4 pcs)',
    price: 40,
    imageUrl: bfDhoklaImg,
    isVeg: true,
    available: true,
    stockQty: 40,
    enabled: true,
    sortOrder: 5,
  },
];
