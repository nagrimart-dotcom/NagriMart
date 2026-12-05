import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import {
  BANNER_LOGO_URL,
  BG_PATTERN_URL,
  CAT_HI,
  DELIVERY_CHARGE,
  DISH_HI,
  EMOJI,
  MenuItem,
  RESTAURANTS,
  SHOP_HI,
  SHOPS,
  ShopConfig,
  STR,
  WHATSAPP_NUMBER,
} from '../data/nagriData';
import { formatLocation, LangCode, useAuth } from '../contexts/AuthContext';
import { db } from '../firebase';

type ViewState =
  | { v: 'home' }
  | { v: 'rests' }
  | { v: 'shop'; s: 'fv' | 'sw' | 'grocery'; c?: string };

function parsePathToView(pathname: string): ViewState {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/restaurants') return { v: 'rests' };
  const parts = clean.split('/').filter(Boolean);
  if (parts[0] === 'shop' && (parts[1] === 'fv' || parts[1] === 'sw' || parts[1] === 'grocery')) {
    return parts[2]
      ? { v: 'shop', s: parts[1], c: decodeURIComponent(parts[2]) }
      : { v: 'shop', s: parts[1] };
  }
  return { v: 'home' };
}

function viewToPath(st: ViewState): string {
  if (st.v === 'rests') return '/restaurants';
  if (st.v === 'shop') {
    return st.c ? `/shop/${st.s}/${encodeURIComponent(st.c)}` : `/shop/${st.s}`;
  }
  return '/';
}

interface CustomItemRecord {
  id: string;
  text: string;
}

interface StorefrontProps {
  lang: LangCode;
  onToggleLang: () => void;
  onOpenLogin: () => void;
  onOpenAccount: () => void;
}

export function Storefront({
  lang,
  onToggleLang,
  onOpenLogin,
  onOpenAccount,
}: StorefrontProps) {
  const { user, profile, updateUserProfile } = useAuth();
  const [view, setView] = useState<ViewState>(() =>
    typeof window !== 'undefined' ? parsePathToView(window.location.pathname) : { v: 'home' }
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customItems, setCustomItems] = useState<Record<string, CustomItemRecord>>({});
  const [customText, setCustomText] = useState('');
  const [customMsg, setCustomMsg] = useState('');
  const [localPhotos, setLocalPhotos] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('nm_photos');
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  const [showHow, setShowHow] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('nm_help_seen');
    } catch {
      return false;
    }
  });
  const [showCart, setShowCart] = useState(false);
  const [previewItem, setPreviewItem] = useState<{
    shopId: 'fv' | 'sw' | 'grocery';
    item: MenuItem;
    photo: string;
  } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerStreet, setCustomerStreet] = useState('');
  const [customerLocality, setCustomerLocality] = useState('');
  const [shareAccountLocation, setShareAccountLocation] = useState(true);
  const [saveDetailsToAccount, setSaveDetailsToAccount] = useState(true);
  const [sendingOrder, setSendingOrder] = useState(false);
  const [orderNotice, setOrderNotice] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const pickKeyRef = useRef<string | null>(null);
  const customCounterRef = useRef(0);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.displayName || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
      setCustomerStreet((prev) => prev || profile.street || (!profile.locality && profile.address ? profile.address : ''));
      setCustomerLocality((prev) => prev || profile.locality || '');
    }
  }, [profile]);

  const t = (key: keyof typeof STR.en): string => {
    return (STR[lang]?.[key] ?? STR.en[key] ?? key) as string;
  };

  const countLabel = (n: number, kind: 'restaurant' | 'dish' | 'product' | 'item') => {
    if (lang === 'hi') {
      const map = {
        restaurant: STR.hi.w_restaurant,
        dish: STR.hi.w_dish,
        product: STR.hi.w_product,
        item: STR.hi.w_item,
      };
      return `${n} ${map[kind]}`;
    }
    const word = STR.en[`w_${kind}`];
    return `${n} ${word}${n === 1 ? '' : 's'}`;
  };

  const shopName = (sh: ShopConfig) => (lang === 'hi' ? SHOP_HI[sh.id] || sh.name : sh.name);
  const catName = (c: string) => (lang === 'hi' ? CAT_HI[c] || c : c);
  const dishName = (sh: ShopConfig, m: MenuItem) =>
    lang === 'hi' ? (sh.id === 'fv' && DISH_HI[String(m.id)]) || m.nh || m.n : m.n;

  useEffect(() => {
    const onPopState = () => {
      setView(parsePathToView(window.location.pathname));
      setSearchQuery('');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (next: ViewState) => {
    setView(next);
    setSearchQuery('');
    const nextPath = viewToPath(next);
    if (window.location.pathname !== nextPath) {
      window.history.pushState(next, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    if (view.v === 'shop') {
      if (view.c) {
        navigate({ v: 'shop', s: view.s });
      } else if (view.s === 'grocery') {
        navigate({ v: 'home' });
      } else {
        navigate({ v: 'rests' });
      }
    } else if (view.v === 'rests') {
      navigate({ v: 'home' });
    }
  };

  const addToCart = (shopItem: string, size: 'Half' | 'Full') => {
    const key = `${shopItem}|${size}`;
    setCart((prev) => ({ ...prev, [key]: (prev[key] || 0) + 1 }));
  };

  const changeQty = (cartKey: string, delta: number) => {
    setCart((prev) => {
      const next = { ...prev };
      const nextVal = (next[cartKey] || 0) + delta;
      if (nextVal <= 0) {
        delete next[cartKey];
      } else {
        next[cartKey] = nextVal;
      }
      if (Object.keys(next).length === 0) {
        setShowCart(false);
      }
      return next;
    });
  };

  const handleAddCustomList = () => {
    const lines = customText
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!lines.length) return;
    lines.forEach((line) => {
      const id = `x${++customCounterRef.current}`;
      setCustomItems((prev) => ({ ...prev, [id]: { id, text: line } }));
      addToCart(`grocery|${id}`, 'Full');
    });
    setCustomText('');
    setCustomMsg(t('customAdded'));
  };

  const getItemInfo = (cartKey: string) => {
    const [sid, id, size] = cartKey.split('|') as ['fv' | 'sw' | 'grocery', string, 'Half' | 'Full'];
    const sh = SHOPS[sid];
    if (customItems[id]) {
      return {
        shop: sh,
        name: customItems[id].text,
        displayName: customItems[id].text,
        price: 0,
        custom: true,
      };
    }
    const m = sh.menu.find((x) => String(x.id) === id);
    if (!m) {
      return {
        shop: sh,
        name: id,
        displayName: id,
        price: 0,
        custom: true,
      };
    }
    const unitSuffix = m.u ? ` (${m.u})` : '';
    const sizePrice = size === 'Half' ? m.h : m.f;
    const price = sizePrice ?? 0;
    return {
      shop: sh,
      name: `${m.n}${unitSuffix}${m.h ? ` (${size})` : ''}`,
      displayName: `${dishName(sh, m)}${unitSuffix}${
        m.h ? ` (${size === 'Half' ? t('half') : t('full')})` : ''
      }`,
      price,
      custom: !sizePrice,
    };
  };

  const totals = useMemo(() => {
    let n = 0;
    let subtotal = 0;
    const shopSet = new Set<string>();
    for (const [k, qty] of Object.entries(cart)) {
      const info = getItemInfo(k);
      n += qty;
      subtotal += qty * info.price;
      shopSet.add(info.shop.id);
    }
    const delivery = shopSet.size * DELIVERY_CHARGE;
    return { n, subtotal, delivery, total: subtotal + delivery };
  }, [cart, customItems, lang]);

  const groupedCart = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const k of Object.keys(cart)) {
      const info = getItemInfo(k);
      if (!groups[info.shop.id]) groups[info.shop.id] = [];
      groups[info.shop.id].push(k);
    }
    return groups;
  }, [cart, customItems, lang]);

  const buildWhatsAppPayload = () => {
    const trimmedName = (customerName.trim() || profile?.displayName || '').trim();
    const trimmedPhone = (customerPhone.trim() || profile?.phone || '').trim();
    const combinedLocation = shareAccountLocation
      ? formatLocation(customerStreet, customerLocality, profile?.address)
      : '';

    let msg = `*New Order – Nagri Mart*\n`;
    msg += `Name: ${trimmedName || (lang === 'hi' ? 'ग्राहक' : 'Not provided')}\n`;
    msg += `Phone: ${trimmedPhone || (lang === 'hi' ? 'उपलब्ध नहीं' : 'Not provided')}\n`;
    msg += `Location: ${combinedLocation || (lang === 'hi' ? 'उपलब्ध नहीं' : 'Not provided')}\n`;

    const summaryLines: string[] = [];
    for (const [sid, keys] of Object.entries(groupedCart)) {
      const sh = SHOPS[sid as 'fv' | 'sw' | 'grocery'];
      msg += `\n*${sh.name}*\n`;
      keys.forEach((k) => {
        const qty = cart[k];
        const info = getItemInfo(k);
        const line = info.custom
          ? `${qty} x ${info.name} – price to be confirmed`
          : `${qty} x ${info.name} – ₹${info.price * qty}`;
        msg += `${line}\n`;
        summaryLines.push(`${sh.name}: ${line}`);
      });
    }
    const hasCustom = Object.keys(cart).some((k) => getItemInfo(k).custom);
    msg += `\nSubtotal: ₹${totals.subtotal}\nDelivery charge: ₹${totals.delivery}\n*Total: ₹${totals.total}*`;
    if (hasCustom) {
      msg += `\n(Total does not include items marked price to be confirmed)`;
    }
    return {
      url: `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(msg)}`,
      msg,
      summary: summaryLines.join('\n').slice(0, 2000),
      hasCustom,
      trimmedName,
      trimmedPhone,
      combinedLocation,
    };
  };

  const handleWhatsAppCheckout = async () => {
    const {
      url,
      summary,
      hasCustom,
      trimmedName,
      trimmedPhone,
      combinedLocation,
    } = buildWhatsAppPayload();
    setOrderNotice('');

    if (user && summary) {
      setSendingOrder(true);
      try {
        if (saveDetailsToAccount && shareAccountLocation) {
          await updateUserProfile({
            displayName: trimmedName || profile?.displayName || 'Customer',
            phone: trimmedPhone,
            street: customerStreet.trim(),
            locality: customerLocality.trim(),
          });
        }
        await addDoc(collection(db, 'orders'), {
          userId: user.uid,
          customerName: (trimmedName || profile?.displayName || 'Customer').slice(0, 100),
          phone: trimmedPhone.slice(0, 20),
          address: combinedLocation.slice(0, 300),
          itemsSummary: summary,
          itemCount: Math.min(200, Math.max(1, totals.n)),
          subtotal: totals.subtotal,
          deliveryCharge: totals.delivery,
          total: totals.total,
          hasCustomItems: hasCustom,
          status: 'sent_to_whatsapp',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setOrderNotice(
          lang === 'hi'
            ? 'ऑर्डर आपके अकाउंट में सेव हो गया है। WhatsApp खुल रहा है...'
            : 'Order saved to your account. Opening WhatsApp...'
        );
      } catch (err) {
        console.error('Failed to save order in Firestore:', err);
        setOrderNotice(
          lang === 'hi'
            ? 'WhatsApp खुल रहा है...'
            : 'Opening WhatsApp...'
        );
      } finally {
        setSendingOrder(false);
      }
    }

    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const triggerPhotoPick = (key: string) => {
    pickKeyRef.current = key;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    const key = pickKeyRef.current;
    if (!f || !key) return;
    const img = new Image();
    const url = URL.createObjectURL(f);
    img.onload = () => {
      const s = Math.min(1, 300 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = img.width * s;
      canvas.height = img.height * s;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        setLocalPhotos((prev) => {
          const next = { ...prev, [key]: dataUrl };
          try {
            localStorage.setItem('nm_photos', JSON.stringify(next));
          } catch {
            // ignore storage quota
          }
          return next;
        });
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const currentShop = view.v === 'shop' ? SHOPS[view.s] : null;
  const currentCategories = useMemo(() => {
    if (!currentShop) return [];
    return [...new Set(currentShop.menu.map((m) => m.c))];
  }, [currentShop]);

  const filteredItems = useMemo(() => {
    if (!currentShop || view.v !== 'shop') return [];
    const q = searchQuery.trim().toLowerCase();
    if (!view.c && !q) return [];
    return currentShop.menu.filter((m) => {
      const matchesCat = !view.c || view.c === 'ALL' || m.c === view.c;
      const matchesSearch =
        !q || `${m.n} ${dishName(currentShop, m)}`.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [currentShop, view, searchQuery, lang]);

  return (
    <div
      className="min-h-screen w-full bg-[#fff7ea] text-[#2a1d12] pb-24"
      style={{
        backgroundImage: `linear-gradient(rgba(255, 247, 234, 0.72), rgba(255, 247, 234, 0.80)), url(${BG_PATTERN_URL})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center top',
        backgroundAttachment: 'fixed',
      }}
    >
      {/* Top Banner with Logo */}
      <div className="bg-white/90 border-b border-[#eadfce] py-2 px-4 flex items-center justify-center">
        {!brokenImages['banner'] ? (
          <img
            src={BANNER_LOGO_URL}
            alt="Nagri Mart"
            referrerPolicy="no-referrer"
            onError={() => setBrokenImages((p) => ({ ...p, banner: true }))}
            className="h-12 sm:h-16 w-auto object-contain"
          />
        ) : (
          <span className="font-display font-extrabold text-xl text-[#0b2a6b]">
            {t('brand')}
          </span>
        )}
      </div>

      {/* Sticky 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0b2a6b] text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Title / Shop Title */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            {currentShop && currentShop.logo && !brokenImages[`logo_${currentShop.id}`] && (
              <img
                src={currentShop.logo}
                alt={shopName(currentShop)}
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((p) => ({ ...p, [`logo_${currentShop.id}`]: true }))
                }
                className="w-8 h-8 rounded-full bg-white object-cover shrink-0"
              />
            )}
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="font-display font-bold text-base sm:text-lg tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentShop ? shopName(currentShop) : t('brand')}
            </button>
          </div>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-white/85">
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'home' ? 'text-white underline underline-offset-4' : ''
              }`}
            >
              {lang === 'hi' ? 'होम' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'rests' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'rests' || (view.v === 'shop' && view.s !== 'grocery')
                  ? 'text-white underline underline-offset-4'
                  : ''
              }`}
            >
              {t('restaurants')}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'shop', s: 'grocery' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'shop' && view.s === 'grocery'
                  ? 'text-white underline underline-offset-4'
                  : ''
              }`}
            >
              {t('grocery')}
            </button>
            <button
              type="button"
              onClick={() => setShowHow(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'ऑर्डर कैसे करें' : 'How to order'}
            </button>
            <button
              type="button"
              onClick={onToggleLang}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'EN' : 'हिन्दी'}
            </button>
          </nav>

          {/* Zone 3: Single primary action (Account / Sign In) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              className="md:hidden px-2.5 py-1.5 rounded-lg border border-white/25 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'EN' : 'हिं'}
            </button>
            {user && profile ? (
              <button
                type="button"
                onClick={onOpenAccount}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#ff8a00] text-white text-xs sm:text-sm font-semibold hover:bg-[#e57c00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {profile.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover"
                  />
                ) : (
                  <UserIcon className="w-4 h-4" />
                )}
                <span className="max-w-[110px] truncate">
                  {profile.displayName.split(' ')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#ff8a00] text-white text-xs sm:text-sm font-semibold hover:bg-[#e57c00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span>{lang === 'hi' ? 'साइन इन' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-bar when inside a shop/category for Back + Search */}
        {(view.v !== 'home' || (currentShop && currentShop.menu.length > 0)) && (
          <div className="bg-[#082052] border-t border-white/10">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center gap-3">
              {view.v !== 'home' && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-3.5 py-1.5 rounded-lg bg-[#ff8a00] text-white text-xs font-bold hover:bg-[#e57c00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('back')}
                </button>
              )}
              {currentShop && currentShop.menu.length > 0 && (
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#7a6a5a] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={(currentShop.id === 'grocery'
                      ? t('searchG')
                      : t('searchR')
                    ).replace('{n}', shopName(currentShop))}
                    className="w-full pl-9 pr-3 py-2 rounded-lg bg-white text-sm text-[#2a1d12] placeholder-[#7a6a5a] border-0 outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {/* HOME VIEW */}
        {view.v === 'home' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b2a6b]">
                  {t('whatOrder')}
                </h1>
                <p className="text-sm text-[#7a6a5a] mt-1">
                  {lang === 'hi'
                    ? 'रेस्टोरेंट और किराना सामान चुनें, और सीधे WhatsApp पर ऑर्डर करें।'
                    : 'Choose local restaurants or daily groceries and send your order directly on WhatsApp.'}
                </p>
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="text-sm font-semibold text-[#0b2a6b] underline underline-offset-4 hover:text-[#ff8a00] cursor-pointer"
                >
                  {lang === 'hi'
                    ? 'ऑर्डर सेव करने के लिए Google से साइन इन करें'
                    : 'Sign in with Google to save orders'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <button
                type="button"
                onClick={() => navigate({ v: 'rests' })}
                className="bg-white border-2 border-[#eadfce] hover:border-[#ff8a00] rounded-2xl p-6 text-left transition-all hover:-translate-y-0.5 cursor-pointer flex items-center gap-5"
              >
                <span className="text-5xl shrink-0" aria-hidden="true">
                  🍽️
                </span>
                <div>
                  <div className="font-display text-xl font-bold text-[#0b2a6b]">
                    {t('restaurants')}
                  </div>
                  <div className="text-sm text-[#7a6a5a] mt-1">
                    {countLabel(RESTAURANTS.length, 'restaurant')}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate({ v: 'shop', s: 'grocery' })}
                className="bg-white border-2 border-[#eadfce] hover:border-[#3d7a3a] rounded-2xl p-6 text-left transition-all hover:-translate-y-0.5 cursor-pointer flex items-center gap-5"
              >
                <span className="text-5xl shrink-0" aria-hidden="true">
                  🛒
                </span>
                <div>
                  <div className="font-display text-xl font-bold text-[#0b2a6b]">
                    {t('grocery')}
                  </div>
                  <div className="text-sm text-[#7a6a5a] mt-1">
                    {countLabel(SHOPS.grocery.menu.length, 'product')}
                  </div>
                </div>
              </button>
            </div>

            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => setShowHow(true)}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#eadfce] text-sm font-semibold text-[#0b2a6b] hover:border-[#0b2a6b] transition-colors cursor-pointer"
              >
                {t('howBtn')}
              </button>
            </div>
          </div>
        )}

        {/* RESTAURANTS VIEW */}
        {view.v === 'rests' && (
          <div className="space-y-4">
            <h1 className="font-display text-2xl font-extrabold text-[#0b2a6b]">
              {t('chooseRest')}
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {RESTAURANTS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => navigate({ v: 'shop', s: r.id })}
                  className="bg-white border-2 border-[#eadfce] hover:border-[#ff8a00] rounded-2xl p-5 text-left transition-all hover:-translate-y-0.5 cursor-pointer flex items-center gap-4"
                >
                  {r.logo && !brokenImages[`rest_${r.id}`] ? (
                    <img
                      src={r.logo}
                      alt={shopName(r)}
                      referrerPolicy="no-referrer"
                      onError={() => setBrokenImages((p) => ({ ...p, [`rest_${r.id}`]: true }))}
                      className="w-16 h-16 rounded-full object-cover border border-[#eadfce] shrink-0"
                    />
                  ) : (
                    <span className="text-4xl w-16 h-16 flex items-center justify-center rounded-full bg-[#fff7ea] shrink-0">
                      🍽️
                    </span>
                  )}
                  <div>
                    <div className="font-display text-lg font-bold text-[#0b2a6b]">
                      {shopName(r)}
                    </div>
                    <div className="text-sm text-[#7a6a5a] mt-0.5">
                      {r.menu.length ? countLabel(r.menu.length, 'dish') : t('menuSoon')}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SHOP COMING SOON */}
        {view.v === 'shop' && currentShop && !currentShop.menu.length && (
          <div className="bg-white border border-[#eadfce] rounded-2xl p-8 text-center max-w-lg mx-auto my-8">
            <div className="text-4xl mb-3">🍽️</div>
            <h2 className="font-display text-xl font-bold text-[#0b2a6b] mb-1">
              {currentShop.id === 'grocery'
                ? t('grocSoonT')
                : t('menuSoonT').replace('{n}', shopName(currentShop))}
            </h2>
            <p className="text-sm text-[#7a6a5a]">{t('checkBack')}</p>
          </div>
        )}

        {/* SHOP CATEGORIES VIEW */}
        {view.v === 'shop' && currentShop && currentShop.menu.length > 0 && !view.c && !searchQuery.trim() && (
          <div className="space-y-5">
            {currentShop.id === 'grocery' && (
              <div className="bg-white border-2 border-[#3d7a3a] rounded-2xl p-4 sm:p-5">
                <h2 className="font-display font-bold text-base text-[#0b2a6b]">
                  {t('customTitle')}
                </h2>
                <p className="text-xs sm:text-sm text-[#7a6a5a] mt-1">{t('customHint')}</p>
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  placeholder={t('customPh')}
                  rows={3}
                  className="w-full mt-3 p-3 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-sm text-[#2a1d12] outline-none focus:border-[#3d7a3a]"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-[#3d7a3a]">{customMsg}</span>
                  <button
                    type="button"
                    onClick={handleAddCustomList}
                    className="px-5 py-2.5 rounded-xl bg-[#3d7a3a] text-white text-sm font-bold hover:bg-[#31632e] transition-colors cursor-pointer"
                  >
                    {t('customBtn')}
                  </button>
                </div>
              </div>
            )}

            <h2 className="font-display text-xl font-bold text-[#0b2a6b]">{t('chooseCat')}</h2>

            <button
              type="button"
              onClick={() => navigate({ v: 'shop', s: currentShop.id, c: 'ALL' })}
              className="w-full bg-[#ff8a00] hover:bg-[#e57c00] text-white rounded-2xl p-4 text-center font-display font-bold text-base transition-colors cursor-pointer"
            >
              <div>{currentShop.id === 'grocery' ? t('allProd') : t('fullMenu')}</div>
              <div className="text-xs font-normal text-white/90 mt-0.5">
                {countLabel(
                  currentShop.menu.length,
                  currentShop.id === 'grocery' ? 'product' : 'dish'
                )}
              </div>
            </button>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {currentCategories.map((cat) => {
                const catImage = currentShop.catImg?.[cat];
                const count = currentShop.menu.filter((m) => m.c === cat).length;
                const imgKey = `cat_${currentShop.id}_${cat}`;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => navigate({ v: 'shop', s: currentShop.id, c: cat })}
                    className="bg-white border border-[#eadfce] hover:border-[#ff8a00] rounded-2xl overflow-hidden text-center transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col"
                  >
                    {catImage && !brokenImages[imgKey] ? (
                      <img
                        src={catImage}
                        alt={catName(cat)}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((p) => ({ ...p, [imgKey]: true }))}
                        className="w-full aspect-[4/3] object-cover bg-[#fff7ea]"
                      />
                    ) : (
                      <div className="w-full aspect-[4/3] bg-[#fff7ea] flex items-center justify-center text-4xl">
                        {EMOJI[cat] || (currentShop.id === 'grocery' ? '🛒' : '🍴')}
                      </div>
                    )}
                    <div className="p-3 flex-1 flex flex-col justify-center">
                      <div className="font-display font-bold text-sm text-[#0b2a6b] leading-snug">
                        {catName(cat)}
                      </div>
                      <div className="text-xs text-[#7a6a5a] mt-1">
                        {countLabel(count, 'item')}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ITEMS LIST / SEARCH RESULTS */}
        {view.v === 'shop' && currentShop && (view.c || searchQuery.trim()) && (
          <div className="space-y-4">
            {view.c && view.c !== 'ALL' && !searchQuery.trim() && (
              <h2 className="font-display text-xl font-bold text-[#0b2a6b]">
                {catName(view.c)}
              </h2>
            )}

            {filteredItems.length === 0 ? (
              <p className="text-sm text-[#7a6a5a] py-8 text-center bg-white rounded-2xl border border-[#eadfce]">
                {t('nothing')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredItems.map((m) => {
                  const pKey = `${currentShop.id}:${m.id}`;
                  const photo = localPhotos[pKey] || currentShop.photos[String(m.id)];
                  const itemKey = `${currentShop.id}|${m.id}`;
                  const halfQty = cart[`${itemKey}|Half`] || 0;
                  const fullQty = cart[`${itemKey}|Full`] || 0;
                  const imgKey = `item_${pKey}`;

                  return (
                    <div
                      key={m.id}
                      className="bg-white border border-[#eadfce] rounded-2xl p-3 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!photo || brokenImages[imgKey]) {
                            triggerPhotoPick(pKey);
                          } else {
                            setPreviewItem({ shopId: currentShop.id, item: m, photo });
                          }
                        }}
                        className={`w-16 h-16 rounded-xl shrink-0 overflow-hidden flex flex-col items-center justify-center cursor-pointer ${
                          photo && !brokenImages[imgKey]
                            ? 'bg-[#fff7ea]'
                            : 'border-2 border-dashed border-[#ff8a00] bg-[#fff3e0] text-[#ff8a00] text-[10px] font-semibold'
                        }`}
                      >
                        {photo && !brokenImages[imgKey] ? (
                          <img
                            src={photo}
                            alt={dishName(currentShop, m)}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImages((p) => ({ ...p, [imgKey]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <>
                            <span className="text-lg">📷</span>
                            <span>{t('addPhoto')}</span>
                          </>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="font-display font-bold text-sm text-[#2a1d12] leading-snug">
                          {dishName(currentShop, m)}
                        </div>
                        <div className="text-xs text-[#7a6a5a] mt-0.5 tabular-nums">
                          {m.h
                            ? m.u || ''
                            : `${m.u ? `${m.u} · ` : ''}${m.f ? `₹${m.f}` : t('priceTBD')}`}
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5 items-end shrink-0">
                        {m.h ? (
                          <>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Half')}
                              className="px-2.5 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('half')} ₹{m.h} {halfQty > 0 ? `(${halfQty})` : '+'}
                            </button>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Full')}
                              className="px-2.5 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('full')} ₹{m.f} {fullQty > 0 ? `(${fullQty})` : '+'}
                            </button>
                          </>
                        ) : fullQty > 0 ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, -1)}
                              className="w-8 h-8 rounded-lg border border-[#ff8a00] text-[#ff8a00] font-bold flex items-center justify-center cursor-pointer"
                            >
                              −
                            </button>
                            <span className="text-sm font-bold tabular-nums w-4 text-center">
                              {fullQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, 1)}
                              className="w-8 h-8 rounded-lg border border-[#ff8a00] text-[#ff8a00] font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(itemKey, 'Full')}
                            className="px-3 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                          >
                            {t('add')}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Hidden Photo Upload Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Sticky Bottom Cart Bar */}
      {totals.n > 0 && (
        <div className="fixed left-0 right-0 bottom-0 z-30 bg-white border-t border-[#eadfce] px-4 py-2.5">
          <button
            type="button"
            onClick={() => setShowCart(true)}
            className="w-full max-w-xl mx-auto flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0b2a6b] text-white font-display font-bold text-sm sm:text-base hover:bg-[#092154] transition-colors tabular-nums cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            <span>
              {t('viewOrder')} · {countLabel(totals.n, 'item')} · ₹{totals.total}
            </span>
          </button>
        </div>
      )}

      {/* Checkout / Cart Sheet Modal */}
      {showCart && (
        <div
          className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowCart(false);
          }}
        >
          <div className="bg-[#fffaf3] w-full sm:max-w-lg max-h-[85vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#eadfce] p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg text-[#0b2a6b]">
                {t('yourOrder')}
              </h3>
              <button
                type="button"
                onClick={() => setShowCart(false)}
                className="p-1.5 text-[#7a6a5a] hover:text-[#2a1d12] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {Object.entries(groupedCart).map(([sid, keys]) => {
              const sh = SHOPS[sid as 'fv' | 'sw' | 'grocery'];
              return (
                <div key={sid} className="mb-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#ff8a00] py-1">
                    {shopName(sh)}
                  </div>
                  {keys.map((k) => {
                    const info = getItemInfo(k);
                    const qty = cart[k];
                    return (
                      <div
                        key={k}
                        className="flex items-center justify-between gap-3 py-2.5 border-b border-[#eadfce]"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#2a1d12]">
                            {info.displayName}
                          </div>
                          <div className="text-xs text-[#7a6a5a] tabular-nums">
                            {info.custom
                              ? t('priceTBD')
                              : `₹${info.price} × ${qty} = ₹${info.price * qty}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => changeQty(k, -1)}
                            className="w-8 h-8 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] font-bold cursor-pointer"
                          >
                            −
                          </button>
                          <span className="w-5 text-center text-sm font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeQty(k, 1)}
                            className="w-8 h-8 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] font-bold cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}

            <div className="space-y-1.5 py-3 text-sm tabular-nums">
              <div className="flex justify-between text-[#7a6a5a]">
                <span>{t('subtotal')}</span>
                <span>₹{totals.subtotal}</span>
              </div>
              <div className="flex justify-between text-[#7a6a5a] pb-2 border-b border-[#eadfce]">
                <span>{t('delivery')}</span>
                <span>₹{totals.delivery}</span>
              </div>
              <div className="flex justify-between font-display font-bold text-base text-[#0b2a6b] pt-1">
                <span>{t('total')}</span>
                <span>₹{totals.total}</span>
              </div>
            </div>

            <div className="space-y-3 mt-2 bg-white border border-[#eadfce] rounded-xl p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-xs text-[#0b2a6b]">
                  {lang === 'hi' ? 'ग्राहक विवरण और लोकेशन' : 'Your Details & Location'}
                </span>
                {profile && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerName(profile.displayName || '');
                      setCustomerPhone(profile.phone || '');
                      setCustomerStreet(profile.street || '');
                      setCustomerLocality(profile.locality || '');
                      setShareAccountLocation(true);
                    }}
                    className="text-[11px] font-semibold text-[#0b2a6b] underline cursor-pointer"
                  >
                    {lang === 'hi' ? 'अकाउंट से भरें' : 'Use saved account details'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={lang === 'hi' ? 'आपका नाम' : 'Your Name'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-sm outline-none focus:border-[#0b2a6b]"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={lang === 'hi' ? 'फ़ोन नंबर' : 'Phone Number'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-sm outline-none focus:border-[#0b2a6b]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#2a1d12] cursor-pointer">
                <input
                  type="checkbox"
                  checked={shareAccountLocation}
                  onChange={(e) => setShareAccountLocation(e.target.checked)}
                  className="w-4 h-4 accent-[#0b2a6b] rounded"
                />
                <span>
                  {lang === 'hi'
                    ? 'WhatsApp मैसेज में मेरी लोकेशन (गली व मोहल्ला) साझा करें'
                    : 'Share my delivery location (Street & Locality) on WhatsApp'}
                </span>
              </label>

              {shareAccountLocation && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={customerStreet}
                    onChange={(e) => setCustomerStreet(e.target.value)}
                    placeholder={lang === 'hi' ? 'गली / मकान नंबर' : 'Street / House No.'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-sm outline-none focus:border-[#0b2a6b]"
                  />
                  <input
                    type="text"
                    value={customerLocality}
                    onChange={(e) => setCustomerLocality(e.target.value)}
                    placeholder={lang === 'hi' ? 'मोहल्ला / क्षेत्र' : 'Locality / Area'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-sm outline-none focus:border-[#0b2a6b]"
                  />
                </div>
              )}

              {user && (
                <label className="flex items-center gap-2 text-xs text-[#7a6a5a] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveDetailsToAccount}
                    onChange={(e) => setSaveDetailsToAccount(e.target.checked)}
                    className="w-4 h-4 accent-[#0b2a6b] rounded"
                  />
                  <span>
                    {lang === 'hi'
                      ? 'यह नंबर और पता मेरे अकाउंट में सेव रखें'
                      : 'Save this phone & location to my account'}
                  </span>
                </label>
              )}
            </div>

            {/* Live WhatsApp Message Preview */}
            <div className="mt-3 rounded-xl border border-[#eadfce] bg-white p-3">
              <div className="text-[11px] font-bold text-[#3d7a3a] mb-1.5">
                {lang === 'hi' ? 'WhatsApp मैसेज प्रीव्यू' : 'WhatsApp Message Preview'}
              </div>
              <pre className="text-xs text-[#2a1d12] whitespace-pre-wrap font-sans leading-relaxed max-h-36 overflow-y-auto">
                {buildWhatsAppPayload().msg}
              </pre>
            </div>

            {!user && (
              <div className="mt-3 p-3 rounded-xl bg-white border border-[#eadfce] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#7a6a5a]">
                  {lang === 'hi'
                    ? 'ऑर्डर हिस्ट्री सेव करने के लिए Google से साइन इन करें।'
                    : 'Sign in with Google to save this order in your account.'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowCart(false);
                    onOpenLogin();
                  }}
                  className="font-bold text-[#0b2a6b] underline shrink-0 cursor-pointer"
                >
                  {lang === 'hi' ? 'साइन इन' : 'Sign in'}
                </button>
              </div>
            )}

            {orderNotice && (
              <p className="mt-2 text-xs font-semibold text-[#3d7a3a]">{orderNotice}</p>
            )}

            <button
              type="button"
              disabled={sendingOrder}
              onClick={handleWhatsAppCheckout}
              className="w-full mt-3 py-3.5 px-4 rounded-xl bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-60"
            >
              {sendingOrder
                ? lang === 'hi'
                  ? 'ऑर्डर सेव हो रहा है...'
                  : 'Saving order...'
                : t('send')}
            </button>
            <button
              type="button"
              onClick={() => setShowCart(false)}
              className="w-full mt-2 py-2 text-sm text-[#7a6a5a] hover:text-[#2a1d12] cursor-pointer"
            >
              {t('keep')}
            </button>
          </div>
        </div>
      )}

      {/* Photo Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewItem(null);
          }}
        >
          <div className="bg-white rounded-2xl max-w-sm w-full overflow-hidden p-4 text-center relative">
            <button
              type="button"
              onClick={() => setPreviewItem(null)}
              aria-label="Close"
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewItem.photo}
              alt={dishName(SHOPS[previewItem.shopId], previewItem.item)}
              referrerPolicy="no-referrer"
              className="w-full aspect-square object-cover rounded-xl mb-3"
            />
            <div className="font-display font-bold text-base text-[#0b2a6b]">
              {dishName(SHOPS[previewItem.shopId], previewItem.item)}
            </div>
            <div className="text-sm text-[#7a6a5a] mt-1 tabular-nums">
              {previewItem.item.h
                ? `${t('half')} ₹${previewItem.item.h} · ${t('full')} ₹${previewItem.item.f}`
                : previewItem.item.f
                ? `₹${previewItem.item.f}`
                : t('priceTBD')}
            </div>
            <button
              type="button"
              onClick={() => {
                addToCart(`${previewItem.shopId}|${previewItem.item.id}`, 'Full');
                setPreviewItem(null);
              }}
              className="w-full mt-4 py-2.5 rounded-xl bg-[#ff8a00] text-white font-display font-bold text-sm hover:bg-[#e57c00] cursor-pointer"
            >
              {previewItem.item.h ? t('addFull') : t('add')}
            </button>
          </div>
        </div>
      )}

      {/* How To Order Modal */}
      {showHow && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowHow(false);
              try {
                localStorage.setItem('nm_help_seen', '1');
              } catch {
                // ignore
              }
            }
          }}
        >
          <div className="bg-[#fffaf3] rounded-2xl max-w-md w-full max-h-[88vh] overflow-y-auto p-5 border border-[#eadfce]">
            <h3 className="font-display text-xl font-bold text-[#0b2a6b]">
              {t('howTitle')}
            </h3>
            <p className="text-xs text-[#7a6a5a] mt-0.5 mb-4">{t('howSub')}</p>
            <div className="space-y-3">
              {[
                [t('s1t'), t('s1d')],
                [t('s2t'), t('s2d')],
                [t('s3t'), t('s3d')],
                [t('s4t'), t('s4d')],
                [t('s5t'), t('s5d')],
              ].map(([title, desc], idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 pb-3 border-b border-[#eadfce] last:border-0"
                >
                  <div className="w-7 h-7 rounded-full bg-[#ff8a00] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </div>
                  <div className="text-xs sm:text-sm leading-relaxed">
                    <div className="font-display font-bold text-[#0b2a6b]">{title}</div>
                    <div className="text-[#2a1d12] mt-0.5">
                      {desc.split(/(<em>.*?<\/em>)/g).map((part, i) =>
                        part.startsWith('<em>') && part.endsWith('</em>') ? (
                          <strong key={i} className="font-semibold text-[#0b2a6b]">
                            {part.slice(4, -5)}
                          </strong>
                        ) : (
                          <React.Fragment key={i}>{part}</React.Fragment>
                        )
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowHow(false);
                try {
                  localStorage.setItem('nm_help_seen', '1');
                } catch {
                  // ignore
                }
              }}
              className="w-full mt-4 py-3 rounded-xl bg-[#0b2a6b] text-white font-display font-bold text-sm hover:bg-[#092154] cursor-pointer"
            >
              {t('gotIt')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
