import type { MenuItem } from "./nagriData";

export const RB_LOGO_URL = "/assets/aistudio/1797241673506_105a3a94.png";
export const RB_COVER_URL = "/src/assets/images/mutton_curry_masala_1797239789089.jpg";

// Raja Biryani full-portion menu (40 unique eligible full-portion dishes).
// Excluded half-portion items/options: Chikan Kadi (half-only ₹50, no full price) + all 31 half-portion options on dual-priced dishes.
export const RB_MENU: MenuItem[] = [
  // Matan (6)
  { id: 1, c: "Matan", n: "Matan Biryani", nh: "मटन बिरयानी", h: null, f: 300, vegClassification: "non_veg" },
  { id: 2, c: "Matan", n: "Matan Kari", nh: "मटन करी", h: null, f: 260, vegClassification: "non_veg" },
  { id: 3, c: "Matan", n: "Matan Masala", nh: "मटन मसाला", h: null, f: 280, vegClassification: "non_veg" },
  { id: 4, c: "Matan", n: "Kima Masala", nh: "कीमा मसाला", h: null, f: 300, vegClassification: "non_veg" },
  { id: 5, c: "Matan", n: "Matan Bhoona", nh: "मटन भूना", h: null, f: 280, vegClassification: "non_veg" },
  { id: 6, c: "Matan", n: "Dam Matan Biryani", nh: "दम मटन बिरयानी", h: null, f: 300, vegClassification: "non_veg" },

  // Deshi Chikan (3)
  { id: 7, c: "Deshi Chikan", n: "Deshi Chikan Biryani", nh: "देसी चिकन बिरयानी", h: null, f: 400, vegClassification: "non_veg" },
  { id: 8, c: "Deshi Chikan", n: "Deshi Chikan Kari", nh: "देसी चिकन करी", h: null, f: 360, vegClassification: "non_veg" },
  { id: 9, c: "Deshi Chikan", n: "Deshi Chikan Masala", nh: "देसी चिकन मसाला", h: null, f: 400, vegClassification: "non_veg" },

  // Fish (3)
  { id: 10, c: "Fish", n: "Fish Kari", nh: "फिश करी", h: null, f: 180, vegClassification: "non_veg" },
  { id: 11, c: "Fish", n: "Fish Masala", nh: "फिश मसाला", h: null, f: 200, vegClassification: "non_veg" },
  { id: 12, c: "Fish", n: "Fish Rost", nh: "फिश रोस्ट", h: null, f: 140, vegClassification: "non_veg" },

  // Egg (3)
  { id: 13, c: "Egg", n: "Egg Kari", nh: "एग करी", h: null, f: 140, vegClassification: "non_veg" },
  { id: 14, c: "Egg", n: "Egg Bhunji", nh: "एग भुर्जी", h: null, f: 140, vegClassification: "non_veg" },
  { id: 15, c: "Egg", n: "Egg Masala", nh: "एग मसाला", h: null, f: 160, vegClassification: "non_veg" },

  // Rice (5)
  { id: 16, c: "Rice", n: "Simple Rice", nh: "सिंपल राइस", h: null, f: 80, vegClassification: "veg" },
  { id: 17, c: "Rice", n: "Jeera Rice", nh: "जीरा राइस", h: null, f: 100, vegClassification: "veg" },
  { id: 18, c: "Rice", n: "Masala Rice", nh: "मसाला राइस", h: null, f: 160, vegClassification: "veg" },
  { id: 19, c: "Rice", n: "Biryani Rice", nh: "बिरयानी राइस", h: null, f: 140, vegClassification: "veg" },
  { id: 20, c: "Rice", n: "Quarter Biryani Rice", nh: "क्वार्टर बिरयानी राइस", h: null, f: 100, vegClassification: "veg" },

  // Dal (3)
  { id: 21, c: "Dal", n: "Dal Fry", nh: "दाल फ्राई", h: null, f: 120, vegClassification: "veg" },
  { id: 22, c: "Dal", n: "Dal Tadka", nh: "दाल तड़का", h: null, f: 140, vegClassification: "veg" },
  { id: 23, c: "Dal", n: "Dal Makhni", nh: "दाल मखनी", h: null, f: 140, vegClassification: "veg" },

  // Chikan (6 — Chikan Kadi half-only excluded)
  { id: 24, c: "Chikan", n: "Chikan Bhoona", nh: "चिकन भूना", h: null, f: 200, vegClassification: "non_veg" },
  { id: 25, c: "Chikan", n: "Chikan Leg Pees", nh: "चिकन लेग पीस", h: null, f: 120, vegClassification: "non_veg" },
  { id: 26, c: "Chikan", n: "Chikan Pakoda", nh: "चिकन पकोड़ा", h: null, f: 100, vegClassification: "non_veg" },
  { id: 27, c: "Chikan", n: "Chikan Kari", nh: "चिकन करी", h: null, f: 180, vegClassification: "non_veg" },
  { id: 28, c: "Chikan", n: "Chikan Masala", nh: "चिकन मसाला", h: null, f: 200, vegClassification: "non_veg" },
  { id: 29, c: "Chikan", n: "Dam Chikan Biryani", nh: "दम चिकन बिरयानी", h: null, f: 260, vegClassification: "non_veg" },

  // Biryani (Full only) (3)
  { id: 30, c: "Biryani (Full only)", n: "Egg Biryani", nh: "एग बिरयानी", h: null, f: 120, vegClassification: "non_veg" },
  { id: 31, c: "Biryani (Full only)", n: "Roast Biryani", nh: "रोस्ट बिरयानी", h: null, f: 140, vegClassification: "non_veg" },
  { id: 32, c: "Biryani (Full only)", n: "Fish Biryani", nh: "फिश बिरयानी", h: null, f: 120, vegClassification: "non_veg" },

  // Other Veg (2)
  { id: 33, c: "Other Veg", n: "Chana Masala", nh: "चना मसाला", h: null, f: 80, vegClassification: "veg" },
  { id: 34, c: "Other Veg", n: "Gobhi Masala", nh: "गोभी मसाला", h: null, f: 140, vegClassification: "veg" },

  // Roti / Paratha (per piece) (6)
  { id: 35, c: "Roti / Paratha (per piece)", n: "Naan Roti Plain", nh: "नान रोटी प्लेन", u: "per piece", h: null, f: 15, vegClassification: "veg" },
  { id: 36, c: "Roti / Paratha (per piece)", n: "Tawa Roti", nh: "तवा रोटी", u: "per piece", h: null, f: 8, vegClassification: "veg" },
  { id: 37, c: "Roti / Paratha (per piece)", n: "Tandoori Roti Plain", nh: "तंदूरी रोटी प्लेन", u: "per piece", h: null, f: 10, vegClassification: "veg" },
  { id: 38, c: "Roti / Paratha (per piece)", n: "Naan Roti Butter", nh: "नान रोटी बटर", u: "per piece", h: null, f: 30, vegClassification: "veg" },
  { id: 39, c: "Roti / Paratha (per piece)", n: "Tandoori Roti Butter", nh: "तंदूरी रोटी बटर", u: "per piece", h: null, f: 15, vegClassification: "veg" },
  { id: 40, c: "Roti / Paratha (per piece)", n: "Lachha Paratha", nh: "लच्छा पराठा", u: "per piece", h: null, f: 30, vegClassification: "veg" },
];

export const RB_PHOTOS: Record<string, string> = {
  // Matan
  "1": "/src/assets/images/chicken_mutton_biryani_1797239789814.jpg",
  "2": "/src/assets/images/mutton_curry_masala_1797239789089.jpg",
  "3": "/src/assets/images/mutton_curry_masala_1797239789089.jpg",
  "4": "/src/assets/images/mutton_curry_masala_1797239789089.jpg",
  "5": "/src/assets/images/mutton_curry_masala_1797239789089.jpg",
  "6": "/src/assets/images/chicken_mutton_biryani_1797239789814.jpg",
  // Deshi Chikan
  "7": "/src/assets/images/chicken_mutton_biryani_1797239789814.jpg",
  "8": "/src/assets/images/chicken_curry_butter_1797239787695.jpg",
  "9": "/src/assets/images/chicken_curry_butter_1797239787695.jpg",
  // Fish
  "10": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "11": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "12": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  // Egg
  "13": "/src/assets/images/egg_curry_omelette_1797239791176.jpg",
  "14": "/src/assets/images/hj_egg_bhurji_1797241678660.jpg",
  "15": "/src/assets/images/egg_curry_omelette_1797239791176.jpg",
  // Rice
  "16": "/assets/nagri/fv_item_144.jpg",
  "17": "/assets/aistudio/1796904113273_da2724a7.jpg",
  "18": "/assets/nagri/fv_item_147.jpg",
  "19": "/assets/nagri/fv_item_148.jpg",
  "20": "/assets/nagri/fv_item_148.jpg",
  // Dal
  "21": "/src/assets/images/fv_dal_fry_1796907013687.jpg",
  "22": "/src/assets/images/fv_dal_tadka_1796907014185.jpg",
  "23": "/assets/nagri/fv_item_119.jpg",
  // Chikan
  "24": "/assets/aistudio/1797082910759_a2ad9796.jpg",
  "25": "/assets/aistudio/1797082912735_d051dbd1.jpg",
  "26": "/assets/aistudio/1797082914069_f5673154.jpg",
  "27": "/assets/aistudio/1797082916195_5dae8d1e.jpg",
  "28": "/assets/aistudio/1797082917455_d3a79cd5.jpg",
  "29": "/assets/aistudio/1797082919307_85606cc2.jpg",
  // Biryani (Full only)
  "30": "/assets/aistudio/1797082962864_8a6fcec6.jpg",
  "31": "/assets/aistudio/1797082964268_71c527ac.jpg",
  "32": "/assets/aistudio/1797082965773_b1f7eeb5.jpg",
  // Other Veg
  "33": "/assets/aistudio/1796923190749_e0dde3c4.jpg",
  "34": "/assets/aistudio/1796923188623_927764ed.jpg",
  // Roti / Paratha (per piece)
  "35": "/assets/aistudio/1796906077044_9ed82740.jpg",
  "36": "/assets/aistudio/1796906089228_a39a2490.jpg",
  "37": "/assets/aistudio/1796906064524_a4063a9b.jpg",
  "38": "/assets/aistudio/1796906077044_9ed82740.jpg",
  "39": "/assets/aistudio/1796906066822_cb7c4177.jpg",
  "40": "/assets/nagri/fv_item_133.jpg",
};

export const RB_CAT_IMG: Record<string, string> = {
  "Matan": "/src/assets/images/mutton_curry_masala_1797239789089.jpg",
  "Deshi Chikan": "/src/assets/images/chicken_curry_butter_1797239787695.jpg",
  "Fish": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "Egg": "/src/assets/images/egg_curry_omelette_1797239791176.jpg",
  "Rice": "/assets/nagri/fv_item_145.jpg",
  "Dal": "/assets/nagri/cat_fv_dal_ki_balti.jpg",
  "Chikan": "/src/assets/images/chicken_curry_butter_1797239787695.jpg",
  "Biryani (Full only)": "/src/assets/images/chicken_mutton_biryani_1797239789814.jpg",
  "Other Veg": "/assets/nagri/cat_fv_seasonal_vegetable.jpg",
  "Roti / Paratha (per piece)": "/assets/nagri/cat_fv_punjab_di_roti.jpg",
};
