import type { ManualOverrideMode, WeeklyVendorSchedule } from '../utils/businessHours';

export interface StreetFoodCategorySeed {
  sourceName: string;
  name: string;
  nameHi: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface StreetFoodMasterProductSeed {
  masterProductId: string;
  name: string;
  nameHi: string;
  description: string;
  category: string;
  unit?: string;
  imageUrl: string;
  available: boolean;
  enabled: boolean;
  sortOrder: number;
}

export interface StreetFoodVendorSeed {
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

export interface StreetFoodProductSeed {
  productId: string;
  masterProductId?: string;
  vendorId: string;
  vendorName: string;
  vendorNameHi?: string;
  category: string;
  name: string;
  nameHi?: string;
  description?: string;
  unit?: string;
  price: number;
  previousPrice?: number;
  discountPrice?: number;
  imageUrl?: string;
  previousImageUrl?: string;
  available: boolean;
  stockQty?: number;
  enabled: boolean;
  sortOrder: number;
}

export const STREET_FOOD_CATEGORIES: StreetFoodCategorySeed[] = [
  {
    sourceName: 'Pani Puri',
    name: 'Pani Puri',
    nameHi: 'पानी पूरी',
    description: 'Crispy puris served with spicy mint & tangy tamarind water.',
    imageUrl: '/src/assets/images/sf_pani_puri_1797521616450.jpg',
    sortOrder: 1,
  },
  {
    sourceName: 'Chaat',
    name: 'Chaat',
    nameHi: 'चाट',
    description: 'Tangy, crunchy Indian street chaats topped with curd & chutneys.',
    imageUrl: '/src/assets/images/sf_chaat_1797521618318.jpg',
    sortOrder: 2,
  },
  {
    sourceName: 'Fried Snacks',
    name: 'Fried Snacks',
    nameHi: 'तले हुए स्नैक्स',
    description: 'Hot & crispy Samosa, Bhajiya, and freshly fried Indian snacks.',
    imageUrl: '/src/assets/images/cat_fried_snacks_1797521618547.jpg',
    sortOrder: 3,
  },
  {
    sourceName: 'Steamed Snacks',
    name: 'Steamed Snacks',
    nameHi: 'स्टीम्ड स्नैक्स',
    description: 'Soft steamed Momos served with fiery red chilli garlic chutney.',
    imageUrl: '/src/assets/images/sf_momos_1797521638122.jpg',
    sortOrder: 4,
  },
];

// Central Master Product Catalogue: unassigned products start Out of Stock until assigned to an available vendor.
export const INITIAL_STREET_FOOD_MASTER_PRODUCTS: StreetFoodMasterProductSeed[] = [
  {
    masterProductId: 'sf_master_samosa',
    name: 'Samosa',
    nameHi: 'समोसा',
    description: 'Crispy golden pastry stuffed with spiced potato and green peas filling.',
    category: 'Fried Snacks',
    unit: '1 Plate (2 pcs)',
    imageUrl: '/src/assets/images/sf_samosa_1797521616203.jpg',
    available: false,
    enabled: true,
    sortOrder: 1,
  },
  {
    masterProductId: 'sf_master_bhajiya',
    name: 'Bhajiya',
    nameHi: 'भजिया / पकौड़ा',
    description: 'Crispy gram-flour onion and potato fritters served with green mint chutney.',
    category: 'Fried Snacks',
    unit: '1 Plate',
    imageUrl: '/src/assets/images/sf_bhajiya_1797521614835.jpg',
    available: false,
    enabled: true,
    sortOrder: 2,
  },
  {
    masterProductId: 'sf_master_momos',
    name: 'Momos',
    nameHi: 'मोमोज़',
    description: 'Freshly steamed veg dumplings served hot with spicy red chilli chutney.',
    category: 'Steamed Snacks',
    unit: '1 Plate (8 pcs)',
    imageUrl: '/src/assets/images/sf_momos_1797521638122.jpg',
    available: false,
    enabled: true,
    sortOrder: 3,
  },
  {
    masterProductId: 'sf_master_pani_puri',
    name: 'Pani Puri',
    nameHi: 'पानी पूरी',
    description: 'Crisp hollow puris filled with spiced potato, chickpeas, and chilled teekha & meetha pani.',
    category: 'Pani Puri',
    unit: '1 Plate (6 pcs)',
    imageUrl: '/src/assets/images/sf_pani_puri_1797521616450.jpg',
    available: false,
    enabled: true,
    sortOrder: 4,
  },
  {
    masterProductId: 'sf_master_chaat',
    name: 'Chaat',
    nameHi: 'चाट',
    description: 'Classic Indian street chaat topped with creamy curd, sweet tamarind chutney, sev & coriander.',
    category: 'Chaat',
    unit: '1 Plate',
    imageUrl: '/src/assets/images/sf_chaat_1797521618318.jpg',
    available: false,
    enabled: true,
    sortOrder: 5,
  },
];

export const INITIAL_STREET_FOOD_VENDORS: StreetFoodVendorSeed[] = [
  {
    vendorId: 'pizza_corner',
    name: 'Pizza Corner',
    nameHi: 'पिज़्ज़ा कॉर्नर',
    description: 'Freshly baked pizzas, sandwiches, and burgers.',
    logoUrl: '/assets/nagri/cat_fv_pizza.jpg',
    available: true,
    openTime: '10:00',
    closeTime: '22:00',
    scheduleEnabled: true,
    manualOverride: 'auto',
    enabled: true,
    sortOrder: 10,
  },
  {
    vendorId: 'anand_chat',
    name: 'Anand Chat',
    nameHi: 'आनंद चाट',
    description: 'Fresh crispy Pani Puri and authentic Indian Chaat stall.',
    logoUrl: '/src/assets/images/sf_chaat_1797521618318.jpg',
    available: true,
    openTime: '10:00',
    closeTime: '22:00',
    scheduleEnabled: true,
    manualOverride: 'auto',
    enabled: true,
    sortOrder: 20,
  },
];

// Imported from pizza_corner_menu_2d4cb71b.csv (23 food items across Pizza, Sandwich, Burger; Parcel Charge excluded)
// plus Anand Chat vendor items (Pani Puri and Chaat linked to Master Product Catalogue).
export const INITIAL_STREET_FOOD_PRODUCTS: StreetFoodProductSeed[] = [
  {
    productId: 'sf_assign_anand_chat_sf_master_pani_puri',
    masterProductId: 'sf_master_pani_puri',
    vendorId: 'anand_chat',
    vendorName: 'Anand Chat',
    vendorNameHi: 'आनंद चाट',
    category: 'Pani Puri',
    name: 'Pani Puri',
    nameHi: 'पानी पूरी',
    description: 'Crisp hollow puris filled with spiced potato, chickpeas, and chilled teekha & meetha pani.',
    unit: '1 Plate (6 pcs)',
    price: 30,
    imageUrl: '/src/assets/images/sf_pani_puri_1797521616450.jpg',
    available: true,
    stockQty: 50,
    enabled: true,
    sortOrder: 100,
  },
  {
    productId: 'sf_assign_anand_chat_sf_master_chaat',
    masterProductId: 'sf_master_chaat',
    vendorId: 'anand_chat',
    vendorName: 'Anand Chat',
    vendorNameHi: 'आनंद चाट',
    category: 'Chaat',
    name: 'Chaat',
    nameHi: 'चाट',
    description: 'Classic Indian street chaat topped with creamy curd, sweet tamarind chutney, sev & coriander.',
    unit: '1 Plate',
    price: 40,
    imageUrl: '/src/assets/images/sf_chaat_1797521618318.jpg',
    available: true,
    stockQty: 40,
    enabled: true,
    sortOrder: 101,
  },
  {
    productId: 'sf_pizza_corner_01',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Corn Pizza',
    previousPrice: 59,
    price: 69,
    imageUrl: '/assets/nagri/fv_item_31.jpg',
    available: true,
    enabled: true,
    sortOrder: 1,
  },
  {
    productId: 'sf_pizza_corner_02',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Onion Pizza',
    previousPrice: 70,
    price: 80,
    imageUrl: '/src/assets/images/pc_onion_pizza_1797426421612.jpg',
    available: true,
    enabled: true,
    sortOrder: 2,
  },
  {
    productId: 'sf_pizza_corner_03',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Capsicum Pizza',
    previousPrice: 80,
    price: 90,
    imageUrl: '/src/assets/images/pc_capsicum_pizza_1797426428019.jpg',
    available: true,
    enabled: true,
    sortOrder: 3,
  },
  {
    productId: 'sf_pizza_corner_04',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Cheese Corn',
    previousPrice: 110,
    price: 120,
    previousImageUrl: '/assets/nagri/fv_item_31.jpg',
    imageUrl: '/src/assets/images/pc_cheese_corn_pizza_1797429758792.jpg',
    available: true,
    enabled: true,
    sortOrder: 4,
  },
  {
    productId: 'sf_pizza_corner_05',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Paneer Pizza',
    previousPrice: 120,
    price: 130,
    previousImageUrl: '/assets/nagri/fv_item_33.jpg',
    imageUrl: '/src/assets/images/pc_paneer_pizza_1797429757575.jpg',
    available: true,
    enabled: true,
    sortOrder: 5,
  },
  {
    productId: 'sf_pizza_corner_06',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'veg+Sweetcorn',
    previousPrice: 120,
    price: 130,
    previousImageUrl: '/assets/nagri/fv_item_30.jpg',
    imageUrl: '/src/assets/images/pc_veg_sweetcorn_pizza_1797429759041.jpg',
    available: true,
    enabled: true,
    sortOrder: 6,
  },
  {
    productId: 'sf_pizza_corner_07',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Veg Loaded',
    previousPrice: 150,
    price: 160,
    imageUrl: '/assets/nagri/fv_item_36.jpg',
    available: true,
    enabled: true,
    sortOrder: 7,
  },
  {
    productId: 'sf_pizza_corner_08',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Veg Paneer Mix',
    previousPrice: 200,
    price: 210,
    imageUrl: '/assets/nagri/fv_item_30.jpg',
    available: true,
    enabled: true,
    sortOrder: 8,
  },
  {
    productId: 'sf_pizza_corner_09',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Tomato Corn',
    previousPrice: 90,
    price: 100,
    imageUrl: '/assets/aistudio/1797428853929_43c7757c.jpg',
    available: true,
    enabled: true,
    sortOrder: 9,
  },
  {
    productId: 'sf_pizza_corner_10',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Onion Capsicum',
    previousPrice: 100,
    price: 110,
    imageUrl: '/assets/aistudio/1797428856343_d64c7467.jpg',
    available: true,
    enabled: true,
    sortOrder: 10,
  },
  {
    productId: 'sf_pizza_corner_11',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Tandoori Paneer',
    previousPrice: 130,
    price: 140,
    imageUrl: '/assets/nagri/fv_item_33.jpg',
    available: true,
    enabled: true,
    sortOrder: 11,
  },
  {
    productId: 'sf_pizza_corner_12',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Olies Pizza',
    previousPrice: 130,
    price: 140,
    imageUrl: '/assets/aistudio/1797428852021_c5bc13c0.jpg',
    available: true,
    enabled: true,
    sortOrder: 12,
  },
  {
    productId: 'sf_pizza_corner_13',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Margherita Pizza',
    previousPrice: 130,
    price: 140,
    imageUrl: '/assets/nagri/fv_item_34.jpg',
    available: true,
    enabled: true,
    sortOrder: 13,
  },
  {
    productId: 'sf_pizza_corner_14',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Dubble Layer',
    previousPrice: 150,
    price: 160,
    imageUrl: '/src/assets/images/pc_double_layer_pizza_1797426427913.jpg',
    available: true,
    enabled: true,
    sortOrder: 14,
  },
  {
    productId: 'sf_pizza_corner_15',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Pizza',
    name: 'Maxicon Pizza',
    previousPrice: 150,
    price: 160,
    imageUrl: '/assets/nagri/fv_item_32.jpg',
    available: true,
    enabled: true,
    sortOrder: 15,
  },
  {
    productId: 'sf_pizza_corner_16',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Sandwich',
    name: 'Veg Sandwich',
    price: 40,
    imageUrl: '/assets/aistudio/1796905418183_c96df644.jpg',
    available: true,
    enabled: true,
    sortOrder: 16,
  },
  {
    productId: 'sf_pizza_corner_17',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Sandwich',
    name: 'Veg Cheese Sandwich',
    price: 50,
    imageUrl: '/assets/aistudio/1796905431537_62c1d772.jpg',
    available: true,
    enabled: true,
    sortOrder: 17,
  },
  {
    productId: 'sf_pizza_corner_18',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Sandwich',
    name: 'Cheese Corn Sandwich',
    price: 60,
    imageUrl: '/assets/aistudio/1796905424605_7f80dbbe.jpg',
    available: true,
    enabled: true,
    sortOrder: 18,
  },
  {
    productId: 'sf_pizza_corner_19',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Sandwich',
    name: 'Paneer Sandwich',
    price: 70,
    imageUrl: '/assets/aistudio/1796905421989_38a43872.jpg',
    available: true,
    enabled: true,
    sortOrder: 19,
  },
  {
    productId: 'sf_pizza_corner_20',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Sandwich',
    name: 'Double Layer Sandwich',
    price: 90,
    imageUrl: '/assets/aistudio/1796905432847_0c70b713.jpg',
    available: true,
    enabled: true,
    sortOrder: 20,
  },
  {
    productId: 'sf_pizza_corner_21',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Burger',
    name: 'Plain Cheese Burger',
    price: 40,
    imageUrl: '/src/assets/images/pc_plain_cheese_burger_1797426427332.jpg',
    available: true,
    enabled: true,
    sortOrder: 21,
  },
  {
    productId: 'sf_pizza_corner_22',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Burger',
    name: 'Veg Cheese Burger',
    price: 50,
    imageUrl: '/src/assets/images/pc_veg_cheese_burger_1797426427565.jpg',
    available: true,
    enabled: true,
    sortOrder: 22,
  },
  {
    productId: 'sf_pizza_corner_23',
    vendorId: 'pizza_corner',
    vendorName: 'Pizza Corner',
    vendorNameHi: 'पिज़्ज़ा कॉर्नर',
    category: 'Burger',
    name: 'Paneer Cheese Burger',
    price: 70,
    imageUrl: '/src/assets/images/pc_paneer_cheese_burger_1797426429474.jpg',
    available: true,
    enabled: true,
    sortOrder: 23,
  },
];
