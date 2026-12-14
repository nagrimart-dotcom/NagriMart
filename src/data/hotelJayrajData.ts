import type { MenuItem } from "./nagriData";

export const HJ_LOGO_URL = "/assets/aistudio/1797241636704_5e4c648b.png";
export const HJ_COVER_URL = "/src/assets/images/chicken_curry_butter_1797239787695.jpg";

// Complete Hotel Jayraj full-portion menu (57 dishes; 0 half-portion dishes excluded).
export const HJ_MENU: MenuItem[] = [
  // Sabji (12)
  { id: 1, c: "Sabji", n: "Gobhi Masala", nh: "गोभी मसाला", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 2, c: "Sabji", n: "Karela Fry", nh: "करेला फ्राई", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 3, c: "Sabji", n: "Bhindi Masala", nh: "भिंडी मसाला", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 4, c: "Sabji", n: "Mirchi Masala", nh: "मिर्ची मसाला", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 5, c: "Sabji", n: "Chana Masala", nh: "चना मसाला", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 6, c: "Sabji", n: "Chana Center", nh: "चना सेंटर", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 7, c: "Sabji", n: "Aloo Jeera", nh: "आलू जीरा", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 8, c: "Sabji", n: "Aloo Matar", nh: "आलू मटर", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 9, c: "Sabji", n: "Palak Matar", nh: "पालक मटर", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 10, c: "Sabji", n: "Tamatar Chutney", nh: "टमाटर चटनी", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 11, c: "Sabji", n: "Sev Bhaji", nh: "सेव भाजी", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 12, c: "Sabji", n: "Sev Tamatar", nh: "सेव टमाटर", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },

  // Paneer (6)
  { id: 13, c: "Paneer", n: "Palak Paneer", nh: "पालक पनीर", u: "प्रति प्लेट", h: null, f: 180, vegClassification: "veg" },
  { id: 14, c: "Paneer", n: "Paneer Bhurji", nh: "पनीर भुर्जी", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 15, c: "Paneer", n: "Paneer Bhurji Tarri", nh: "पनीर भुर्जी तर्री", u: "प्रति प्लेट", h: null, f: 180, vegClassification: "veg" },
  { id: 16, c: "Paneer", n: "Paneer Masala", nh: "पनीर मसाला", u: "प्रति प्लेट", h: null, f: 180, vegClassification: "veg" },
  { id: 17, c: "Paneer", n: "Matar Paneer", nh: "मटर पनीर", u: "प्रति प्लेट", h: null, f: 180, vegClassification: "veg" },
  { id: 18, c: "Paneer", n: "Paneer Butter Masala", nh: "पनीर बटर मसाला", u: "प्रति प्लेट", h: null, f: 220, vegClassification: "veg" },

  // Dal (5)
  { id: 19, c: "Dal", n: "Plain Dal", nh: "प्लेन दाल", u: "प्रति प्लेट", h: null, f: 90, vegClassification: "veg" },
  { id: 20, c: "Dal", n: "Jeera Dal", nh: "जीरा दाल", u: "प्रति प्लेट", h: null, f: 100, vegClassification: "veg" },
  { id: 21, c: "Dal", n: "Dal Fry", nh: "दाल फ्राई", u: "प्रति प्लेट", h: null, f: 100, vegClassification: "veg" },
  { id: 22, c: "Dal", n: "Dal Tadka", nh: "दाल तड़का", u: "प्रति प्लेट", h: null, f: 120, vegClassification: "veg" },
  { id: 23, c: "Dal", n: "Butter Dal", nh: "बटर दाल", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },

  // Roti / Paratha (4)
  { id: 24, c: "Roti / Paratha", n: "Tawa Roti", nh: "तवा रोटी", u: "प्रति नग", h: null, f: 10, vegClassification: "veg" },
  { id: 25, c: "Roti / Paratha", n: "Tawa Roti (Butter)", nh: "तवा रोटी (बटर लगा)", u: "प्रति नग", h: null, f: 12, vegClassification: "veg" },
  { id: 26, c: "Roti / Paratha", n: "Paratha (Plain)", nh: "पराठा (प्लेन)", u: "प्रति नग", h: null, f: 20, vegClassification: "veg" },
  { id: 27, c: "Roti / Paratha", n: "Aloo Paratha", nh: "आलू पराठा", u: "प्रति नग", h: null, f: 40, vegClassification: "veg" },

  // Papad (3)
  { id: 28, c: "Papad", n: "Roasted Papad", nh: "रोस्टेड पापड़", u: "प्रति नग", h: null, f: 10, vegClassification: "veg" },
  { id: 29, c: "Papad", n: "Fried Papad", nh: "फ्राइड पापड़", u: "प्रति नग", h: null, f: 10, vegClassification: "veg" },
  { id: 30, c: "Papad", n: "Masala Papad", nh: "मसाला पापड़", u: "प्रति नग", h: null, f: 20, vegClassification: "veg" },

  // Salad / Dahi / Raita (2)
  { id: 31, c: "Salad / Dahi / Raita", n: "Salad", nh: "सलाद", u: "प्रति नग", h: null, f: 40, vegClassification: "veg" },
  { id: 32, c: "Salad / Dahi / Raita", n: "Dahi / Raita", nh: "दही / रायता", u: "प्रति नग", h: null, f: 30, vegClassification: "veg" },

  // Rice (4)
  { id: 33, c: "Rice", n: "Plain Rice", nh: "प्लेन राइस", u: "प्रति प्लेट", h: null, f: 80, vegClassification: "veg" },
  { id: 34, c: "Rice", n: "Jeera Rice", nh: "जीरा राइस", u: "प्रति प्लेट", h: null, f: 120, vegClassification: "veg" },
  { id: 35, c: "Rice", n: "Masala Rice", nh: "मसाला राइस", u: "प्रति प्लेट", h: null, f: 140, vegClassification: "veg" },
  { id: 36, c: "Rice", n: "Veg Pulav", nh: "वेज पुलाव", u: "प्रति प्लेट", h: null, f: 170, vegClassification: "veg" },

  // Chicken (4)
  { id: 37, c: "Chicken", n: "Chicken Curry", nh: "चिकन करी", u: "प्रति प्लेट", h: null, f: 160, vegClassification: "non_veg" },
  { id: 38, c: "Chicken", n: "Chicken Masala", nh: "चिकन मसाला", u: "प्रति प्लेट", h: null, f: 200, vegClassification: "non_veg" },
  { id: 39, c: "Chicken", n: "Butter Chicken", nh: "बटर चिकन", u: "प्रति प्लेट", h: null, f: 220, vegClassification: "non_veg" },
  { id: 40, c: "Chicken", n: "Chicken Biryani", nh: "चिकन बिरयानी", u: "प्रति प्लेट", h: null, f: 240, vegClassification: "non_veg" },

  // Egg (9)
  { id: 41, c: "Egg", n: "Anda Boiled (2 Pc)", nh: "अंडा उबला (2 नग)", u: "प्रति प्लेट", h: null, f: 20, vegClassification: "non_veg" },
  { id: 42, c: "Egg", n: "Anda Tala (2 Pc)", nh: "अंडा तला (2 नग)", u: "प्रति प्लेट", h: null, f: 30, vegClassification: "non_veg" },
  { id: 43, c: "Egg", n: "Anda Omelette (2 Pc)", nh: "अंडा आमलेट (2 नग)", u: "प्रति प्लेट", h: null, f: 40, vegClassification: "non_veg" },
  { id: 44, c: "Egg", n: "Anda Butter Omelette (2 Pc)", nh: "अंडा बटर आमलेट (2 नग)", u: "प्रति प्लेट", h: null, f: 60, vegClassification: "non_veg" },
  { id: 45, c: "Egg", n: "Anda Bhurji Sukha (2 Pc)", nh: "अंडा भुर्जी सुखा (2 नग)", u: "प्रति प्लेट", h: null, f: 40, vegClassification: "non_veg" },
  { id: 46, c: "Egg", n: "Anda Bhurji Tari (2 Pc)", nh: "अंडा भुर्जी तरी (2 नग)", u: "प्रति प्लेट", h: null, f: 60, vegClassification: "non_veg" },
  { id: 47, c: "Egg", n: "Anda Curry (2 Pc)", nh: "अंडा करी (2 नग)", u: "प्रति प्लेट", h: null, f: 60, vegClassification: "non_veg" },
  { id: 48, c: "Egg", n: "Anda Masala (2 Pc)", nh: "अंडा मसाला (2 नग)", u: "प्रति प्लेट", h: null, f: 80, vegClassification: "non_veg" },
  { id: 49, c: "Egg", n: "Anda Biryani (2 Pc)", nh: "अंडा बिरयानी (2 नग)", u: "प्रति प्लेट", h: null, f: 100, vegClassification: "non_veg" },

  // Fish (4)
  { id: 50, c: "Fish", n: "Machli Roasted (2 Piece)", nh: "मछली रोस्टेड (2 पीस)", u: "प्रति प्लेट", h: null, f: 60, vegClassification: "non_veg" },
  { id: 51, c: "Fish", n: "Machli Tomato Roasted (2 Piece)", nh: "मछली टमाटर रोस्टेड (2 पीस)", u: "प्रति प्लेट", h: null, f: 70, vegClassification: "non_veg" },
  { id: 52, c: "Fish", n: "Machli Curry (2 Piece)", nh: "मछली करी (2 पीस)", u: "प्रति प्लेट", h: null, f: 70, vegClassification: "non_veg" },
  { id: 53, c: "Fish", n: "Machli Masala (2 Piece)", nh: "मछली मसाला (2 पीस)", u: "प्रति प्लेट", h: null, f: 100, vegClassification: "non_veg" },

  // Thali (4)
  {
    id: 54,
    c: "Thali",
    n: "Sadha Thali (Chawal)",
    nh: "साधा थाली (चावल)",
    u: "प्रति थाली",
    h: null,
    f: 80,
    description: "चावल, दाल, सब्जी-2, सलाद",
    vegClassification: "veg",
  },
  {
    id: 55,
    c: "Thali",
    n: "Sadha Thali (Roti)",
    nh: "साधा थाली (रोटी)",
    u: "प्रति थाली",
    h: null,
    f: 80,
    description: "रोटी-3, दाल, सब्जी-2, सलाद",
    vegClassification: "veg",
  },
  {
    id: 56,
    c: "Thali",
    n: "Sadha Thali (Roti-Chawal)",
    nh: "साधा थाली (रोटी-चावल)",
    u: "प्रति थाली",
    h: null,
    f: 100,
    description: "रोटी-3, चावल, दाल, सब्जी-2, सलाद",
    vegClassification: "veg",
  },
  {
    id: 57,
    c: "Thali",
    n: "Special Thali",
    nh: "स्पेशल थाली",
    u: "प्रति थाली",
    h: null,
    f: 150,
    description: "रोटी बटर लगा-3, प्लेन राइस, दाल फ्राई, पनीर सब्जी, साधा सब्जी, रायता, अचार, पापड़, सलाद, मीठा-1",
    vegClassification: "veg",
  },
];

export const HJ_PHOTOS: Record<string, string> = {
  // Sabji
  "1": "/assets/aistudio/1796923188623_927764ed.jpg",
  "2": "/assets/aistudio/1796923183862_ccbc5326.jpg",
  "3": "/assets/aistudio/1796923201062_c8a4533c.jpg",
  "4": "/assets/aistudio/1796468260423_f6bef939.jpg",
  "5": "/assets/aistudio/1796923190749_e0dde3c4.jpg",
  "6": "/assets/aistudio/1796923190749_e0dde3c4.jpg",
  "7": "/assets/aistudio/1796923206410_2485afaf.jpg",
  "8": "/assets/aistudio/1796819663388_796be0e6.jpg",
  "9": "/assets/aistudio/1796922820251_1f7931a4.jpg",
  "10": "/assets/aistudio/1796923195236_2193fd8b.jpg",
  "11": "/assets/aistudio/1796923195236_2193fd8b.jpg",
  "12": "/assets/aistudio/1796923195236_2193fd8b.jpg",
  // Paneer
  "13": "/assets/aistudio/1796922820251_1f7931a4.jpg",
  "14": "/assets/aistudio/1796922815731_e08cff01.jpg",
  "15": "/assets/aistudio/1796922815731_e08cff01.jpg",
  "16": "/assets/aistudio/1796922532246_9a9f5e53.jpg",
  "17": "/assets/aistudio/1796819676824_eb910ca4.jpg",
  "18": "/assets/aistudio/1796922535142_1ed59fef.jpg",
  // Dal
  "19": "/assets/aistudio/1796904076057_d547a80a.jpg",
  "20": "/assets/aistudio/1796904081404_05367f31.jpg",
  "21": "/src/assets/images/fv_dal_fry_1796907013687.jpg",
  "22": "/src/assets/images/fv_dal_tadka_1796907014185.jpg",
  "23": "/assets/sw/sw_item_33.jpg",
  // Roti / Paratha
  "24": "/assets/aistudio/1796906089228_a39a2490.jpg",
  "25": "/assets/aistudio/1796906091561_3727fcb3.jpg",
  "26": "/assets/nagri/fv_item_133.jpg",
  "27": "/assets/nagri/fv_item_132.jpg",
  // Papad
  "28": "/assets/nagri/fv_item_72.jpg",
  "29": "/assets/nagri/fv_item_73.jpg",
  "30": "/assets/nagri/fv_item_74.jpg",
  // Salad / Dahi / Raita
  "31": "/assets/nagri/fv_item_75.jpg",
  "32": "/assets/nagri/fv_item_68.jpg",
  // Rice
  "33": "/assets/nagri/fv_item_144.jpg",
  "34": "/assets/aistudio/1796904113273_da2724a7.jpg",
  "35": "/assets/nagri/fv_item_147.jpg",
  "36": "/assets/nagri/fv_item_151.jpg",
  // Chicken
  "37": "/assets/aistudio/1797082916195_5dae8d1e.jpg",
  "38": "/assets/aistudio/1797082917455_d3a79cd5.jpg",
  "39": "/assets/aistudio/1797082909376_68edcb37.jpg",
  "40": "/assets/aistudio/1797082919307_85606cc2.jpg",
  // Egg
  "41": "/src/assets/images/hj_boiled_eggs_1797241679283.jpg",
  "42": "/src/assets/images/hj_boiled_eggs_1797241679283.jpg",
  "43": "/src/assets/images/hj_egg_omelette_1797241679262.jpg",
  "44": "/src/assets/images/hj_egg_omelette_1797241679262.jpg",
  "45": "/src/assets/images/hj_egg_bhurji_1797241678660.jpg",
  "46": "/src/assets/images/hj_egg_bhurji_1797241678660.jpg",
  "47": "/src/assets/images/egg_curry_omelette_1797239791176.jpg",
  "48": "/src/assets/images/egg_curry_omelette_1797239791176.jpg",
  "49": "/assets/aistudio/1797082962864_8a6fcec6.jpg",
  // Fish
  "50": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "51": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "52": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "53": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  // Thali
  "54": "/src/assets/images/indian_veg_thali_1797239791440.jpg",
  "55": "/src/assets/images/indian_veg_thali_1797239791440.jpg",
  "56": "/src/assets/images/indian_veg_thali_1797239791440.jpg",
  "57": "/src/assets/images/indian_veg_thali_1797239791440.jpg",
};

export const HJ_CAT_IMG: Record<string, string> = {
  "Sabji": "/assets/nagri/cat_fv_seasonal_vegetable.jpg",
  "Paneer": "/assets/nagri/cat_fv_rang_birangi_paneer_sabjiya.jpg",
  "Dal": "/assets/nagri/cat_fv_dal_ki_balti.jpg",
  "Roti / Paratha": "/assets/nagri/cat_fv_punjab_di_roti.jpg",
  "Papad": "/assets/nagri/cat_fv_papad_salad.jpg",
  "Salad / Dahi / Raita": "/assets/nagri/cat_fv_raita.jpg",
  "Rice": "/assets/nagri/cat_fv_rice.jpg",
  "Chicken": "/src/assets/images/chicken_curry_butter_1797239787695.jpg",
  "Egg": "/src/assets/images/egg_curry_omelette_1797239791176.jpg",
  "Fish": "/src/assets/images/fish_curry_roasted_1797239791054.jpg",
  "Thali": "/src/assets/images/indian_veg_thali_1797239791440.jpg",
};
