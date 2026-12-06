import potatoImg from '../assets/images/loose_potato_1796558126524.jpg';
import onionImg from '../assets/images/loose_onion_1796558127355.jpg';
import tomatoImg from '../assets/images/loose_tomato_1796558126074.jpg';
import riceImg from '../assets/images/loose_rice_grain_1796558127995.jpg';
import toorDalImg from '../assets/images/loose_toor_dal_1796558127680.jpg';
import vegetablesCatImg from '../assets/images/cat_loose_vegetables_1796558128605.jpg';

export type LooseUnit = 'kg' | 'g' | 'L' | 'ml' | 'pcs';

export const LOOSE_UNITS: LooseUnit[] = ['kg', 'g', 'L', 'ml', 'pcs'];

export const LOOSE_UNIT_LABELS: Record<LooseUnit, { en: string; hi: string; short: string }> = {
  kg: { en: 'Kilogram (kg)', hi: 'किलोग्राम (kg)', short: 'kg' },
  g: { en: 'Gram (g)', hi: 'ग्राम (g)', short: 'g' },
  L: { en: 'Litre (L)', hi: 'लीटर (L)', short: 'L' },
  ml: { en: 'Millilitre (ml)', hi: 'मिलीलीटर (ml)', short: 'ml' },
  pcs: { en: 'Piece (pcs)', hi: 'पीस (pcs)', short: 'pcs' },
};

export interface LoosePresetOption {
  label: string;
  qty: number;
  unit: LooseUnit;
}

export interface LooseGrocerySeedItem {
  id: string;
  c: 'Vegetables' | 'Daily Essentials';
  n: string;
  nh: string;
  unit: LooseUnit;
  price: number;
  imageUrl: string;
  presets?: LoosePresetOption[];
  sortOrder: number;
}

function makeProduceSvg(bgFrom: string, bgTo: string, artwork: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bgFrom}"/><stop offset="100%" stop-color="${bgTo}"/></linearGradient></defs><rect width="240" height="240" rx="28" fill="url(#bg)"/>${artwork}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const GREEN_CHILLI_SVG = makeProduceSvg(
  '#F2FBF0',
  '#E0F4DA',
  `<g stroke-linecap="round" stroke-linejoin="round">
    <path d="M58 148c16-42 52-74 98-82 10-2 15 9 6 17-34 26-62 52-88 74-8 6-20-1-16-9z" fill="#2E9E3B" stroke="#1E7328" stroke-width="3"/>
    <path d="M84 168c22-36 58-62 104-64 11 0 13 11 4 17-34 20-66 40-94 58-9 5-19-3-14-11z" fill="#3AB54A" stroke="#1E7328" stroke-width="3"/>
    <path d="M74 128c14-34 42-60 80-72 9-3 14 7 6 14-28 24-52 46-72 67-7 7-18 0-14-9z" fill="#52C41A" stroke="#237804" stroke-width="2.5"/>
    <path d="M156 66c8-8 16-12 24-10M188 104c10-4 18-3 22 3M154 56c8-8 16-10 22-8" stroke="#5B8C2A" stroke-width="4" fill="none"/>
  </g>`
);

const GINGER_SVG = makeProduceSvg(
  '#FFF8EB',
  '#F9E9CA',
  `<g>
    <path d="M58 140c-6-18 10-34 28-30 8-18 28-24 44-12 14-14 38-8 42 12 16 4 22 24 8 36-8 12-26 16-42 10-12 14-34 16-48 4-16 8-34-4-32-20z" fill="#D4A359" stroke="#9C6B2C" stroke-width="3.5"/>
    <path d="M86 116c12-4 22 2 28 10M124 114c10-6 22-2 26 8M72 138c14 2 24-4 32-10M136 140c12 2 22-2 28-8" stroke="#A67432" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    <ellipse cx="144" cy="96" rx="12" ry="8" fill="#E3B773" stroke="#9C6B2C" stroke-width="2.5"/>
  </g>`
);

const GARLIC_SVG = makeProduceSvg(
  '#FCF9F5',
  '#F2EAE0',
  `<g>
    <ellipse cx="106" cy="144" rx="46" ry="38" fill="#FAF6F0" stroke="#CBBBA8" stroke-width="3"/>
    <path d="M106 80c4 14 2 24-10 34-12 12-16 32-4 54M106 80c0 16 0 28 0 88M106 80c-4 14-2 24 10 34 12 12 16 32 4 54" stroke="#D5C5B3" stroke-width="2.5" fill="none"/>
    <path d="M98 78c4-10 12-10 16 0l-4 24h-8z" fill="#E8DCCE" stroke="#CBBBA8" stroke-width="2.5"/>
    <path d="M148 148c14-12 32-8 36 8 4 14-10 28-26 24-10-2-18-18-10-32z" fill="#FFFDF9" stroke="#CBBBA8" stroke-width="2.8"/>
    <path d="M132 168c12-10 26-4 28 10 2 10-10 20-22 16-8-3-12-16-6-26z" fill="#FAF6F0" stroke="#CBBBA8" stroke-width="2.5"/>
  </g>`
);

const LEMON_SVG = makeProduceSvg(
  '#FFFCE8',
  '#FFF3B8',
  `<g>
    <ellipse cx="102" cy="128" rx="44" ry="38" fill="#FADB14" stroke="#D4B106" stroke-width="3.5"/>
    <circle cx="58" cy="128" r="7" fill="#FADB14" stroke="#D4B106" stroke-width="2.5"/>
    <circle cx="146" cy="128" r="7" fill="#FADB14" stroke="#D4B106" stroke-width="2.5"/>
    <path d="M104 90c8-18 26-26 38-18-4 16-20 26-38 18z" fill="#52C41A" stroke="#237804" stroke-width="2.5"/>
    <circle cx="156" cy="154" r="32" fill="#FFFBE6" stroke="#D4B106" stroke-width="3.5"/>
    <circle cx="156" cy="154" r="24" fill="#FFE548"/>
    <path d="M156 130v48M132 154h48M139 137l34 34M173 137l-34 34" stroke="#FFFBE6" stroke-width="3"/>
  </g>`
);

const SUGAR_SVG = makeProduceSvg(
  '#F5F9FF',
  '#E5EFFC',
  `<g>
    <path d="M52 128h136c-4 44-32 68-68 68s-64-24-68-68z" fill="#092C68" stroke="#061D46" stroke-width="3"/>
    <path d="M60 128c16-26 40-36 60-36s44 10 60 36z" fill="#FFFFFF" stroke="#CFDCEB" stroke-width="2.5"/>
    <g fill="#DCE8F8">
      <rect x="92" y="106" width="6" height="6" rx="1"/><rect x="108" y="99" width="6" height="6" rx="1"/>
      <rect x="122" y="108" width="6" height="6" rx="1"/><rect x="136" y="104" width="6" height="6" rx="1"/>
      <rect x="82" y="117" width="5" height="5" rx="1"/><rect x="115" y="116" width="5" height="5" rx="1"/>
      <rect x="148" y="116" width="5" height="5" rx="1"/>
    </g>
    <path d="M148 96l30-30" stroke="#C58F53" stroke-width="7" stroke-linecap="round"/>
  </g>`
);

const WHEAT_SVG = makeProduceSvg(
  '#FFF8EA',
  '#F9E4BC',
  `<g>
    <path d="M54 134h132c-4 40-32 62-66 62s-62-22-66-62z" fill="#8C5A2B" stroke="#5E3A18" stroke-width="3"/>
    <path d="M62 134c18-24 40-32 58-32s40 8 58 32z" fill="#D99B38" stroke="#A86E1A" stroke-width="2.5"/>
    <g fill="#EBB654" stroke="#9C6514" stroke-width="1.5">
      <ellipse cx="94" cy="116" rx="7" ry="4" transform="rotate(-20 94 116)"/>
      <ellipse cx="118" cy="112" rx="7" ry="4" transform="rotate(15 118 112)"/>
      <ellipse cx="140" cy="118" rx="7" ry="4" transform="rotate(-12 140 118)"/>
      <ellipse cx="106" cy="124" rx="7" ry="4" transform="rotate(10 106 124)"/>
      <ellipse cx="128" cy="125" rx="7" ry="4" transform="rotate(-18 128 125)"/>
    </g>
    <path d="M150 96c16-24 26-38 36-48M162 82l14-4M170 72l12-2M158 76l-4-14M166 66l-4-12" stroke="#B6781E" stroke-width="3" stroke-linecap="round" fill="none"/>
  </g>`
);

const WHEAT_FLOUR_SVG = makeProduceSvg(
  '#FFF9F0',
  '#F7EAD6',
  `<g>
    <path d="M52 130h136c-4 42-32 64-68 64s-64-22-68-64z" fill="#B57B45" stroke="#855427" stroke-width="3"/>
    <path d="M62 130c18-32 38-44 58-44s40 12 58 44z" fill="#FFFDF8" stroke="#E0D2BD" stroke-width="2.5"/>
    <path d="M84 118c16-14 36-18 58-10" stroke="#EDE2D0" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M142 104l34-26" stroke="#9E6532" stroke-width="8" stroke-linecap="round"/>
  </g>`
);

const GRAM_FLOUR_SVG = makeProduceSvg(
  '#FFF9E6',
  '#FCE9B4',
  `<g>
    <path d="M52 130h136c-4 42-32 64-68 64s-64-22-68-64z" fill="#9E5E24" stroke="#6E3E12" stroke-width="3"/>
    <path d="M62 130c18-34 38-46 58-46s40 12 58 46z" fill="#F5CA42" stroke="#D4A418" stroke-width="2.5"/>
    <path d="M84 116c18-12 38-14 58-6" stroke="#FFE173" stroke-width="3" stroke-linecap="round" fill="none"/>
    <circle cx="96" cy="122" r="2.5" fill="#D4A418"/><circle cx="136" cy="120" r="2.5" fill="#D4A418"/>
  </g>`
);

const SALT_SVG = makeProduceSvg(
  '#F3FAFC',
  '#E1F1F7',
  `<g>
    <path d="M54 130h132c-4 40-32 62-66 62s-62-22-66-62z" fill="#1685E8" stroke="#0D5CA3" stroke-width="3"/>
    <path d="M62 130c16-28 38-40 58-40s42 12 58 40z" fill="#FFFFFF" stroke="#CFE3EE" stroke-width="2.5"/>
    <circle cx="96" cy="114" r="2.5" fill="#D2E6F2"/><circle cx="116" cy="104" r="2.5" fill="#D2E6F2"/>
    <circle cx="134" cy="112" r="2.5" fill="#D2E6F2"/><circle cx="146" cy="121" r="2.5" fill="#D2E6F2"/>
    <path d="M148 98l28-28" stroke="#C58F53" stroke-width="7" stroke-linecap="round"/>
  </g>`
);

const MOONG_DAL_SVG = makeProduceSvg(
  '#F7FBEB',
  '#E7F3C9',
  `<g>
    <path d="M52 128h136c-4 44-32 66-68 66s-64-22-68-66z" fill="#8C6239" stroke="#5C3D1E" stroke-width="3"/>
    <ellipse cx="120" cy="126" rx="60" ry="18" fill="#E8CA48" stroke="#B89B22" stroke-width="2.5"/>
    <g fill="#C9A826">
      <circle cx="90" cy="124" r="4"/><circle cx="106" cy="120" r="4"/><circle cx="122" cy="126" r="4"/>
      <circle cx="138" cy="121" r="4"/><circle cx="152" cy="127" r="4"/><circle cx="114" cy="131" r="4"/>
      <circle cx="130" cy="132" r="4"/><circle cx="98" cy="130" r="4"/>
    </g>
    <g fill="#5C8D2A">
      <circle cx="100" cy="122" r="3"/><circle cx="144" cy="126" r="3"/><circle cx="124" cy="119" r="3"/>
    </g>
  </g>`
);

const MASOOR_DAL_SVG = makeProduceSvg(
  '#FFF3EE',
  '#FCDFD3',
  `<g>
    <path d="M52 128h136c-4 44-32 66-68 66s-64-22-68-66z" fill="#8C5A3C" stroke="#5C3822" stroke-width="3"/>
    <ellipse cx="120" cy="126" rx="60" ry="18" fill="#E86A38" stroke="#B8471E" stroke-width="2.5"/>
    <g fill="#FF8C5A">
      <circle cx="88" cy="125" r="4"/><circle cx="104" cy="121" r="4"/><circle cx="120" cy="126" r="4"/>
      <circle cx="136" cy="121" r="4"/><circle cx="150" cy="126" r="4"/><circle cx="112" cy="132" r="4"/>
      <circle cx="128" cy="132" r="4"/><circle cx="96" cy="130" r="4"/>
    </g>
  </g>`
);

const CHANA_DAL_SVG = makeProduceSvg(
  '#FFF8E5',
  '#FDE5B0',
  `<g>
    <path d="M52 128h136c-4 44-32 66-68 66s-64-22-68-66z" fill="#7D4F24" stroke="#4F2F12" stroke-width="3"/>
    <ellipse cx="120" cy="126" rx="60" ry="18" fill="#E39D24" stroke="#AD7010" stroke-width="2.5"/>
    <g fill="#F4B740">
      <ellipse cx="88" cy="125" rx="5" ry="3.5"/><ellipse cx="105" cy="120" rx="5" ry="3.5"/>
      <ellipse cx="122" cy="126" rx="5" ry="3.5"/><ellipse cx="139" cy="121" rx="5" ry="3.5"/>
      <ellipse cx="152" cy="127" rx="5" ry="3.5"/><ellipse cx="113" cy="132" rx="5" ry="3.5"/>
      <ellipse cx="132" cy="132" rx="5" ry="3.5"/>
    </g>
  </g>`
);

export const LOOSE_CATEGORY_META: Record<
  string,
  { name: string; nameHi: string; imageUrl: string; emoji: string }
> = {
  Vegetables: {
    name: 'Vegetables',
    nameHi: 'सब्ज़ियाँ',
    imageUrl: vegetablesCatImg,
    emoji: '🥔',
  },
  'Daily Essentials': {
    name: 'Daily Essentials',
    nameHi: 'दैनिक ज़रूरी सामान',
    imageUrl: toorDalImg,
    emoji: '🌾',
  },
};

export const INITIAL_LOOSE_GROCERY: LooseGrocerySeedItem[] = [
  // Vegetables
  {
    id: 'loose_potato',
    c: 'Vegetables',
    n: 'Potato',
    nh: 'आलू',
    unit: 'kg',
    price: 30,
    imageUrl: potatoImg,
    sortOrder: 1,
  },
  {
    id: 'loose_onion',
    c: 'Vegetables',
    n: 'Onion',
    nh: 'प्याज',
    unit: 'kg',
    price: 35,
    imageUrl: onionImg,
    sortOrder: 2,
  },
  {
    id: 'loose_tomato',
    c: 'Vegetables',
    n: 'Tomato',
    nh: 'टमाटर',
    unit: 'kg',
    price: 40,
    imageUrl: tomatoImg,
    sortOrder: 3,
  },
  {
    id: 'loose_green_chilli',
    c: 'Vegetables',
    n: 'Green Chilli',
    nh: 'हरी मिर्च',
    unit: 'kg',
    price: 80,
    imageUrl: GREEN_CHILLI_SVG,
    presets: [
      { label: '100 g', qty: 100, unit: 'g' },
      { label: '250 g', qty: 250, unit: 'g' },
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
    ],
    sortOrder: 4,
  },
  {
    id: 'loose_ginger',
    c: 'Vegetables',
    n: 'Ginger',
    nh: 'अदरक',
    unit: 'kg',
    price: 120,
    imageUrl: GINGER_SVG,
    presets: [
      { label: '100 g', qty: 100, unit: 'g' },
      { label: '250 g', qty: 250, unit: 'g' },
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
    ],
    sortOrder: 5,
  },
  {
    id: 'loose_garlic',
    c: 'Vegetables',
    n: 'Garlic',
    nh: 'लहसुन',
    unit: 'kg',
    price: 160,
    imageUrl: GARLIC_SVG,
    presets: [
      { label: '100 g', qty: 100, unit: 'g' },
      { label: '250 g', qty: 250, unit: 'g' },
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
    ],
    sortOrder: 6,
  },
  {
    id: 'loose_lemon',
    c: 'Vegetables',
    n: 'Lemon',
    nh: 'नींबू',
    unit: 'pcs',
    price: 5,
    imageUrl: LEMON_SVG,
    presets: [
      { label: '2 pcs', qty: 2, unit: 'pcs' },
      { label: '4 pcs', qty: 4, unit: 'pcs' },
      { label: '6 pcs', qty: 6, unit: 'pcs' },
      { label: '12 pcs', qty: 12, unit: 'pcs' },
    ],
    sortOrder: 7,
  },

  // Daily Essentials
  {
    id: 'loose_sugar',
    c: 'Daily Essentials',
    n: 'Sugar',
    nh: 'चीनी',
    unit: 'kg',
    price: 46,
    imageUrl: SUGAR_SVG,
    sortOrder: 8,
  },
  {
    id: 'loose_rice',
    c: 'Daily Essentials',
    n: 'Rice',
    nh: 'चावल',
    unit: 'kg',
    price: 55,
    imageUrl: riceImg,
    presets: [
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
      { label: '2 kg', qty: 2, unit: 'kg' },
      { label: '5 kg', qty: 5, unit: 'kg' },
      { label: '10 kg', qty: 10, unit: 'kg' },
    ],
    sortOrder: 9,
  },
  {
    id: 'loose_wheat',
    c: 'Daily Essentials',
    n: 'Wheat',
    nh: 'गेहूं',
    unit: 'kg',
    price: 32,
    imageUrl: WHEAT_SVG,
    presets: [
      { label: '1 kg', qty: 1, unit: 'kg' },
      { label: '2 kg', qty: 2, unit: 'kg' },
      { label: '5 kg', qty: 5, unit: 'kg' },
      { label: '10 kg', qty: 10, unit: 'kg' },
    ],
    sortOrder: 10,
  },
  {
    id: 'loose_wheat_flour',
    c: 'Daily Essentials',
    n: 'Wheat Flour',
    nh: 'आटा',
    unit: 'kg',
    price: 38,
    imageUrl: WHEAT_FLOUR_SVG,
    presets: [
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
      { label: '2 kg', qty: 2, unit: 'kg' },
      { label: '5 kg', qty: 5, unit: 'kg' },
      { label: '10 kg', qty: 10, unit: 'kg' },
    ],
    sortOrder: 11,
  },
  {
    id: 'loose_gram_flour',
    c: 'Daily Essentials',
    n: 'Gram Flour',
    nh: 'बेसन',
    unit: 'kg',
    price: 90,
    imageUrl: GRAM_FLOUR_SVG,
    sortOrder: 12,
  },
  {
    id: 'loose_salt',
    c: 'Daily Essentials',
    n: 'Salt',
    nh: 'नमक',
    unit: 'kg',
    price: 22,
    imageUrl: SALT_SVG,
    sortOrder: 13,
  },
  {
    id: 'loose_toor_dal',
    c: 'Daily Essentials',
    n: 'Toor Dal',
    nh: 'अरहर दाल',
    unit: 'kg',
    price: 140,
    imageUrl: toorDalImg,
    sortOrder: 14,
  },
  {
    id: 'loose_moong_dal',
    c: 'Daily Essentials',
    n: 'Moong Dal',
    nh: 'मूंग दाल',
    unit: 'kg',
    price: 120,
    imageUrl: MOONG_DAL_SVG,
    sortOrder: 15,
  },
  {
    id: 'loose_masoor_dal',
    c: 'Daily Essentials',
    n: 'Masoor Dal',
    nh: 'मसूर दाल',
    unit: 'kg',
    price: 105,
    imageUrl: MASOOR_DAL_SVG,
    sortOrder: 16,
  },
  {
    id: 'loose_chana_dal',
    c: 'Daily Essentials',
    n: 'Chana Dal',
    nh: 'चना दाल',
    unit: 'kg',
    price: 95,
    imageUrl: CHANA_DAL_SVG,
    sortOrder: 17,
  },
];

export function isLooseUnit(value: unknown): value is LooseUnit {
  return value === 'kg' || value === 'g' || value === 'L' || value === 'ml' || value === 'pcs';
}

export function getCompatibleInputUnits(baseUnit: LooseUnit): LooseUnit[] {
  if (baseUnit === 'kg' || baseUnit === 'g') return ['g', 'kg'];
  if (baseUnit === 'L' || baseUnit === 'ml') return ['ml', 'L'];
  return ['pcs'];
}

export function getPresetsForLooseUnit(
  baseUnit: LooseUnit,
  seedPresets?: LoosePresetOption[]
): LoosePresetOption[] {
  if (seedPresets && seedPresets.length > 0 && isCompatibleUnit(seedPresets[0].unit, baseUnit)) {
    return seedPresets;
  }
  if (baseUnit === 'kg') {
    return [
      { label: '250 g', qty: 250, unit: 'g' },
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
      { label: '2 kg', qty: 2, unit: 'kg' },
      { label: '5 kg', qty: 5, unit: 'kg' },
    ];
  }
  if (baseUnit === 'g') {
    return [
      { label: '50 g', qty: 50, unit: 'g' },
      { label: '100 g', qty: 100, unit: 'g' },
      { label: '250 g', qty: 250, unit: 'g' },
      { label: '500 g', qty: 500, unit: 'g' },
      { label: '1 kg', qty: 1, unit: 'kg' },
    ];
  }
  if (baseUnit === 'L') {
    return [
      { label: '250 ml', qty: 250, unit: 'ml' },
      { label: '500 ml', qty: 500, unit: 'ml' },
      { label: '1 L', qty: 1, unit: 'L' },
      { label: '2 L', qty: 2, unit: 'L' },
      { label: '5 L', qty: 5, unit: 'L' },
    ];
  }
  if (baseUnit === 'ml') {
    return [
      { label: '100 ml', qty: 100, unit: 'ml' },
      { label: '250 ml', qty: 250, unit: 'ml' },
      { label: '500 ml', qty: 500, unit: 'ml' },
      { label: '1 L', qty: 1, unit: 'L' },
    ];
  }
  return [
    { label: '1 pcs', qty: 1, unit: 'pcs' },
    { label: '2 pcs', qty: 2, unit: 'pcs' },
    { label: '4 pcs', qty: 4, unit: 'pcs' },
    { label: '6 pcs', qty: 6, unit: 'pcs' },
    { label: '12 pcs', qty: 12, unit: 'pcs' },
  ];
}

export function isCompatibleUnit(selectedUnit: LooseUnit, baseUnit: LooseUnit): boolean {
  if ((baseUnit === 'kg' || baseUnit === 'g') && (selectedUnit === 'kg' || selectedUnit === 'g')) {
    return true;
  }
  if ((baseUnit === 'L' || baseUnit === 'ml') && (selectedUnit === 'L' || selectedUnit === 'ml')) {
    return true;
  }
  return baseUnit === selectedUnit;
}

export function convertToBaseUnitQuantity(
  quantity: number,
  selectedUnit: LooseUnit,
  baseUnit: LooseUnit
): number {
  if (!Number.isFinite(quantity) || quantity <= 0) return 0;
  if (selectedUnit === baseUnit) return quantity;

  // Weight conversions
  if (selectedUnit === 'g' && baseUnit === 'kg') return quantity / 1000;
  if (selectedUnit === 'kg' && baseUnit === 'g') return quantity * 1000;

  // Volume conversions
  if (selectedUnit === 'ml' && baseUnit === 'L') return quantity / 1000;
  if (selectedUnit === 'L' && baseUnit === 'ml') return quantity * 1000;

  return quantity;
}

export function calculateLoosePrice(
  pricePerUnit: number,
  baseUnit: LooseUnit,
  selectedQty: number,
  selectedUnit: LooseUnit
): number {
  if (!Number.isFinite(pricePerUnit) || pricePerUnit < 0) return 0;
  const normalizedQty = convertToBaseUnitQuantity(selectedQty, selectedUnit, baseUnit);
  if (normalizedQty <= 0) return 0;
  const raw = pricePerUnit * normalizedQty;
  return Math.round(raw * 100) / 100;
}

export function formatLoosePrice(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  if (Number.isInteger(rounded)) return String(rounded);
  return rounded.toFixed(2).replace(/\.?0+$/, '');
}

export function formatLooseQuantityLabel(qty: number, unit: LooseUnit): string {
  const cleanQty = Math.round(qty * 1000) / 1000;
  return `${cleanQty} ${unit}`;
}
