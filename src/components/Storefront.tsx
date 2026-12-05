import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  Globe,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  MessageCircle,
  Search,
  Shield,
  ShoppingBag,
  ShoppingCart,
  User as UserIcon,
  Utensils,
  X,
} from 'lucide-react';
import {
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
import { useStoreConfig } from '../contexts/StoreConfigContext';
import { db } from '../firebase';
import { NagriBrandLogo } from './NagriBrandLogo';
import { HomeSection } from './HomeSection';
import { SiteFooter } from './SiteFooter';
import scooterDeliveryImg from '../assets/images/banner_scooter_delivery_3d_1796461809632.jpg';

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
  onOpenAdmin: () => void;
}

export function Storefront({
  lang,
  onToggleLang,
  onOpenLogin,
  onOpenAccount,
  onOpenAdmin,
}: StorefrontProps) {
  const { user, profile, isAdmin, signOut, updateUserProfile } = useAuth();
  const { groceryCatalog, storeSettings, getGroceryItemState } = useStoreConfig();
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

  const [showHow, setShowHow] = useState<boolean>(false);
  const [showCart, setShowCart] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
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
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowProfileMenu(false);
        setShowDrawer(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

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

  const liveShops = useMemo(() => {
    return {
      ...SHOPS,
      grocery: {
        ...SHOPS.grocery,
        menu: groceryCatalog,
      },
    };
  }, [groceryCatalog]);

  const addToCart = (shopItem: string, size: 'Half' | 'Full') => {
    const [sid, id] = shopItem.split('|');
    if (sid === 'grocery' && !customItems[id]) {
      const liveState = getGroceryItemState(id);
      if (!liveState.available) return;
    }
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
    const sh = liveShops[sid];
    if (customItems[id]) {
      return {
        shop: sh,
        name: customItems[id].text,
        displayName: customItems[id].text,
        price: 0,
        custom: true,
        available: true,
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
        available: true,
      };
    }
    const isGrocery = sid === 'grocery';
    const liveState = isGrocery ? getGroceryItemState(m.id) : null;
    const available = isGrocery ? Boolean(liveState?.available) : true;
    const unitSuffix = m.u ? ` (${m.u})` : '';
    const sizePrice = size === 'Half' ? m.h : isGrocery ? liveState?.price ?? m.f : m.f;
    const price = sizePrice ?? 0;
    return {
      shop: sh,
      name: `${m.n}${unitSuffix}${m.h ? ` (${size})` : ''}`,
      displayName: `${dishName(sh, m)}${unitSuffix}${
        m.h ? ` (${size === 'Half' ? t('half') : t('full')})` : ''
      }`,
      price,
      custom: sizePrice === null || sizePrice === undefined,
      available,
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
  }, [cart, customItems, lang, groceryCatalog]);

  const unavailableCartKeys = useMemo(() => {
    return Object.keys(cart).filter((k) => !getItemInfo(k).available);
  }, [cart, customItems, groceryCatalog]);

  const removeUnavailableFromCart = () => {
    setCart((prev) => {
      const next = { ...prev };
      for (const k of unavailableCartKeys) {
        delete next[k];
      }
      if (Object.keys(next).length === 0) {
        setShowCart(false);
      }
      return next;
    });
  };

  const groupedCart = useMemo(() => {
    const groups: Record<string, string[]> = {};
    for (const k of Object.keys(cart)) {
      const info = getItemInfo(k);
      if (!groups[info.shop.id]) groups[info.shop.id] = [];
      groups[info.shop.id].push(k);
    }
    return groups;
  }, [cart, customItems, lang, groceryCatalog]);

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
      const sh = liveShops[sid as 'fv' | 'sw' | 'grocery'];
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
    if (!storeSettings.orderingEnabled || unavailableCartKeys.length > 0) {
      return;
    }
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

  const currentShop = view.v === 'shop' ? liveShops[view.s] : null;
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
      className={`min-h-screen w-full bg-[#FFF7E9] text-[#092C68] flex flex-col overflow-x-clip ${
        totals.n > 0 ? 'pb-16' : ''
      }`}
      style={{
        backgroundImage:
          'radial-gradient(circle at 12% 10%, rgba(255, 224, 178, 0.35), transparent 38%), radial-gradient(circle at 88% 18%, rgba(255, 198, 128, 0.28), transparent 40%), linear-gradient(180deg, #FFF7E9 0%, #FFF4E0 100%)',
      }}
    >
      {/* Integrated Navy Header matching reference design */}
      <header className="sticky top-0 z-30 bg-[#092C68] text-white shadow-[0_4px_18px_rgba(9,44,104,0.18)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-10 h-14 md:h-[72px] flex items-center justify-between gap-2 sm:gap-6">
          {/* Left: Hamburger Button + NagriMart Logo & Tagline */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setShowDrawer(true)}
              aria-label={lang === 'hi' ? 'मेनू खोलें' : 'Open navigation menu'}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all shrink-0 cursor-pointer"
            >
              <Menu className="w-6 h-6" />
            </button>

            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className="cursor-pointer min-w-0 focus-visible:outline-2 focus-visible:outline-white rounded-lg"
            >
              <NagriBrandLogo
                lang={lang}
                subtitle={currentShop ? shopName(currentShop) : null}
                customLogoSrc="/assets/aistudio/Picsart_26-12-05_15-03-12-700_7399692b.png"
                mobileCompact
              />
            </button>
          </div>

          {/* Center: Desktop Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-8 text-[15px] font-semibold text-white/90">
            <button
              type="button"
              onClick={() => navigate({ v: 'home' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'home' ? 'text-[#FF8500] font-bold' : ''
              }`}
            >
              {lang === 'hi' ? 'होम' : 'Home'}
            </button>
            <button
              type="button"
              onClick={() => navigate({ v: 'rests' })}
              className={`hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view.v === 'rests' || (view.v === 'shop' && view.s !== 'grocery')
                  ? 'text-[#FF8500] font-bold'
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
                  ? 'text-[#FF8500] font-bold'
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
              {lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order'}
            </button>
          </nav>

          {/* Right: Admin Shortcut (tablet/desktop) + Language Toggle + User Profile Dropdown */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {user && isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label={lang === 'hi' ? 'एडमिन पैनल खोलें' : 'Open Admin Panel'}
                className="hidden md:inline-flex h-10 px-3.5 rounded-xl bg-[#FF8500] hover:bg-[#e57800] text-white text-sm font-bold items-center gap-1.5 shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="w-4 h-4 shrink-0" />
                <span>{lang === 'hi' ? 'एडमिन पैनल' : 'Admin Panel'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={lang === 'hi' ? 'Switch to English' : 'हिन्दी में बदलें'}
              className="h-9 md:h-10 px-3 md:px-3.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs md:text-sm font-bold flex items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {lang === 'hi' ? 'EN' : 'हिं'}
            </button>

            {user && profile ? (
              <div className="relative shrink-0" ref={profileMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowProfileMenu((prev) => !prev)}
                  aria-expanded={showProfileMenu}
                  aria-haspopup="menu"
                  aria-label={profile.displayName}
                  className="h-9 w-9 md:w-auto md:h-10 p-0.5 md:pl-1.5 md:pr-2.5 rounded-full border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center justify-center md:gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {profile.photoURL ? (
                    <img
                      src={profile.photoURL}
                      alt={profile.displayName}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover border border-white/40 shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-[#FF8500] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                      {profile.displayName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline max-w-[120px] truncate">
                    {profile.displayName.split(' ')[0]}
                  </span>
                  <ChevronDown
                    className={`hidden md:block w-4 h-4 text-white/80 transition-transform duration-150 ${
                      showProfileMenu ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showProfileMenu && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white text-[#092C68] border border-[#EADFCB] shadow-[0_16px_40px_rgba(9,44,104,0.20)] py-2 z-50 nm-fade-up"
                  >
                    <div className="px-4 py-2.5 border-b border-[#EADFCB]">
                      <div className="font-display font-bold text-sm truncate">
                        {profile.displayName}
                      </div>
                      <div className="text-xs text-[#666666] truncate">{profile.email}</div>
                      {(profile.address || profile.phone) && (
                        <div className="text-[11px] text-[#666666] mt-1 truncate">
                          {[profile.phone, profile.address].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FFF7E9] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092C68]" />
                      <span>
                        {lang === 'hi' ? 'प्रोफ़ाइल और ऑर्डर' : 'Profile & Orders'}
                      </span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setShowProfileMenu(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-2.5 text-left text-sm font-bold text-[#092C68] bg-[#FFF7E9]/70 hover:bg-[#FFEAD0] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-[#FF8500]" />
                        <span>
                          {lang === 'hi' ? 'एडमिन पैनल (स्टोर मैनेजर)' : 'Admin Store Manager'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        onToggleLang();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-medium hover:bg-[#FFF7E9] flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <Globe className="w-4 h-4 text-[#FF8500]" />
                      <span>
                        {lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}
                      </span>
                    </button>

                    <div className="my-1 border-t border-[#EADFCB]" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowProfileMenu(false);
                        void signOut();
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{lang === 'hi' ? 'साइन आउट' : 'Sign out'}</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                className="h-9 sm:h-10 px-3.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-4 h-4" />
                <span>{lang === 'hi' ? 'साइन इन' : 'Sign in'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Sub-bar when browsing Restaurants / Shop Categories / Items */}
        {(view.v !== 'home' || (currentShop && currentShop.menu.length > 0)) && (
          <div className="bg-[#072152] border-t border-white/10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-3 flex flex-wrap items-center gap-3">
              {view.v !== 'home' && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-4 py-2 rounded-xl bg-[#FF8500] text-white text-sm font-bold hover:bg-[#e57800] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t('back')}
                </button>
              )}
              {currentShop && currentShop.menu.length > 0 && (
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-[#666666] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={(currentShop.id === 'grocery'
                      ? t('searchG')
                      : t('searchR')
                    ).replace('{n}', shopName(currentShop))}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white text-base text-[#092C68] placeholder-[#666666] border-0 outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Slide-out Hamburger Navigation Drawer */}
      {showDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowDrawer(false);
          }}
        >
          <aside className="w-80 max-w-[85vw] bg-white h-full flex flex-col justify-between shadow-2xl nm-fade-up">
            <div>
              <div className="bg-[#092C68] text-white px-5 py-4 flex items-center justify-between gap-3">
                <NagriBrandLogo lang={lang} />
                <button
                  type="button"
                  onClick={() => setShowDrawer(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-4 space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'home' });
                  }}
                  className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'home'
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[#FF8500]" />
                  <span>{lang === 'hi' ? 'होम' : 'Home'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'rests' });
                  }}
                  className={`w-full px-4 py-3 rounded-xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'rests' || (view.v === 'shop' && view.s !== 'grocery')
                      ? 'bg-[#FFF7E9] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Utensils className="w-4 h-4 text-[#FF8500]" />
                    <span>{t('restaurants')}</span>
                  </span>
                  <span className="text-xs text-[#666666] tabular-nums">
                    {RESTAURANTS.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    navigate({ v: 'shop', s: 'grocery' });
                  }}
                  className={`w-full px-4 py-3 rounded-xl flex items-center justify-between font-display font-semibold text-sm transition-colors cursor-pointer ${
                    view.v === 'shop' && view.s === 'grocery'
                      ? 'bg-[#EBF5FF] text-[#092C68]'
                      : 'text-[#092C68] hover:bg-[#FFF7E9]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <ShoppingCart className="w-4 h-4 text-[#1685E8]" />
                    <span>{t('grocery')}</span>
                  </span>
                  <span className="text-xs text-[#666666] tabular-nums">
                    {SHOPS.grocery.menu.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    setShowHow(true);
                  }}
                  className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#EBF5FF] transition-colors cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-[#1685E8]" />
                  <span>{lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order?'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowDrawer(false);
                    onToggleLang();
                  }}
                  className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#FFF7E9] transition-colors cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-[#FF8500]" />
                  <span>{lang === 'hi' ? 'Switch to English' : 'हिन्दी में देखें'}</span>
                </button>

                <div className="my-3 border-t border-[#EADFCB]" />

                {user && profile ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowDrawer(false);
                        onOpenAccount();
                      }}
                      className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#FFF7E9] transition-colors cursor-pointer"
                    >
                      <UserIcon className="w-4 h-4 text-[#092C68]" />
                      <span>{lang === 'hi' ? 'मेरा अकाउंट और ऑर्डर' : 'My Account & Orders'}</span>
                    </button>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setShowDrawer(false);
                          onOpenAdmin();
                        }}
                        className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-bold text-sm text-[#092C68] bg-[#FFF7E9] border border-[#FFD9AE] hover:bg-[#FFEAD0] transition-colors cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-[#FF8500]" />
                        <span>{lang === 'hi' ? 'एडमिन स्टोर मैनेजर' : 'Admin Store Manager'}</span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setShowDrawer(false);
                      onOpenLogin();
                    }}
                    className="w-full px-4 py-3 rounded-xl flex items-center gap-3 font-display font-semibold text-sm text-[#092C68] hover:bg-[#FFF7E9] transition-colors cursor-pointer"
                  >
                    <UserIcon className="w-4 h-4 text-[#FF8500]" />
                    <span>{lang === 'hi' ? 'Google से साइन इन करें' : 'Sign in with Google'}</span>
                  </button>
                )}
              </nav>
            </div>

            <div className="p-4 border-t border-[#EADFCB] space-y-2.5 bg-[#FFF7E9]">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 px-4 rounded-xl bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>+91 62636 08042</span>
              </a>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 pb-6">
        {!storeSettings.orderingEnabled && (
          <div
            role="status"
            className="mb-4 sm:mb-6 rounded-2xl border-2 border-[#FF8500] bg-white px-4 py-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#FFF3E0] text-[#FF8500] flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="text-xs sm:text-sm text-[#092C68] leading-snug">
                <div className="font-display font-extrabold">
                  {lang === 'hi' ? 'ऑर्डरिंग अस्थायी रूप से बंद है' : 'Store Ordering Temporarily Paused'}
                </div>
                <p className="text-[#666666] mt-0.5">
                  {lang === 'hi' ? storeSettings.closedMessageHi : storeSettings.closedMessageEn}
                </p>
              </div>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-3.5 py-2 rounded-xl bg-[#092C68] text-white text-xs font-bold shrink-0 self-start sm:self-center cursor-pointer"
              >
                {lang === 'hi' ? 'स्टोर मैनेज करें' : 'Manage Store'}
              </button>
            )}
          </div>
        )}

        {/* HOME VIEW */}
        {view.v === 'home' && (
          <HomeSection
            lang={lang}
            restaurantCount={RESTAURANTS.length}
            groceryCount={groceryCatalog.filter((x) => x.available).length}
            isSignedIn={Boolean(user)}
            onSelectRestaurants={() => navigate({ v: 'rests' })}
            onSelectGrocery={() => navigate({ v: 'shop', s: 'grocery' })}
            onOpenHowToOrder={() => setShowHow(true)}
            onOpenLogin={onOpenLogin}
          />
        )}

        {/* RESTAURANTS VIEW */}
        {view.v === 'rests' && (
          <div className="space-y-5 nm-fade-up">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#092C68]">
              {t('chooseRest')}
            </h1>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              {RESTAURANTS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => navigate({ v: 'shop', s: r.id })}
                  className="group bg-white border-2 border-[#FFD9AE] hover:border-[#FF8500] rounded-3xl p-5 text-left shadow-[0_8px_22px_rgba(9,44,104,0.06)] transition-all hover:-translate-y-0.5 cursor-pointer flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    {r.logo && !brokenImages[`rest_${r.id}`] ? (
                      <img
                        src={r.logo}
                        alt={shopName(r)}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenImages((p) => ({ ...p, [`rest_${r.id}`]: true }))}
                        className="w-16 h-16 rounded-full object-cover border border-[#EADFCB] shrink-0"
                      />
                    ) : (
                      <span className="w-16 h-16 flex items-center justify-center rounded-full bg-[#FFF7E9] text-[#FF8500] border border-[#FFD9AE] shrink-0">
                        <Utensils className="w-7 h-7" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-[#092C68] truncate">
                        {shopName(r)}
                      </div>
                      <div className="text-sm text-[#666666] mt-0.5 tabular-nums">
                        {r.menu.length ? countLabel(r.menu.length, 'dish') : t('menuSoon')}
                      </div>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="w-10 h-10 rounded-full bg-[#FF8500] text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition-transform"
                  >
                    <ArrowRight className="w-5 h-5" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SHOP COMING SOON */}
        {view.v === 'shop' && currentShop && !currentShop.menu.length && (
          <div className="bg-white border-2 border-[#EADFCB] rounded-3xl p-8 text-center max-w-lg mx-auto my-8 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-[#FFF7E9] text-[#FF8500] flex items-center justify-center mx-auto mb-4">
              <Utensils className="w-8 h-8" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#092C68] mb-1">
              {currentShop.id === 'grocery'
                ? t('grocSoonT')
                : t('menuSoonT').replace('{n}', shopName(currentShop))}
            </h2>
            <p className="text-sm text-[#666666]">{t('checkBack')}</p>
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

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4">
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
                    <div className="p-3.5 flex-1 flex flex-col justify-center">
                      <div className="font-display font-bold text-base text-[#0b2a6b] leading-snug">
                        {catName(cat)}
                      </div>
                      <div className="text-xs sm:text-sm text-[#666666] mt-1">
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
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0b2a6b]">
                {catName(view.c)}
              </h2>
            )}

            {filteredItems.length === 0 ? (
              <p className="text-base text-[#7a6a5a] py-8 text-center bg-white rounded-2xl border border-[#eadfce]">
                {t('nothing')}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                {filteredItems.map((m) => {
                  const pKey = `${currentShop.id}:${m.id}`;
                  const photo = localPhotos[pKey] || currentShop.photos[String(m.id)];
                  const itemKey = `${currentShop.id}|${m.id}`;
                  const halfQty = cart[`${itemKey}|Half`] || 0;
                  const fullQty = cart[`${itemKey}|Full`] || 0;
                  const imgKey = `item_${pKey}`;
                  const groceryState =
                    currentShop.id === 'grocery' ? getGroceryItemState(m.id) : null;
                  const isAvailable = groceryState ? groceryState.available : true;
                  const stockNote = groceryState?.stockNote;

                  return (
                    <div
                      key={m.id}
                      className={`bg-white border rounded-2xl p-3.5 flex items-center gap-3.5 ${
                        isAvailable
                          ? 'border-[#eadfce]'
                          : 'border-red-200 bg-red-50/35 opacity-85'
                      }`}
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
                        className={`w-18 h-18 rounded-xl shrink-0 overflow-hidden flex flex-col items-center justify-center cursor-pointer ${
                          photo && !brokenImages[imgKey]
                            ? 'bg-[#fff7ea]'
                            : 'border-2 border-dashed border-[#ff8a00] bg-[#fff3e0] text-[#ff8a00] text-[11px] font-semibold'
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
                            className={`w-full h-full object-cover ${
                              isAvailable ? '' : 'grayscale opacity-65'
                            }`}
                          />
                        ) : (
                          <>
                            <span className="text-lg">📷</span>
                            <span>{t('addPhoto')}</span>
                          </>
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="font-display font-bold text-[15px] sm:text-base text-[#092C68] leading-snug">
                          {dishName(currentShop, m)}
                        </div>
                        <div className="text-sm font-semibold text-[#555555] mt-1 tabular-nums flex flex-wrap items-center gap-1.5">
                          <span>
                            {m.h
                              ? m.u || ''
                              : `${m.u ? `${m.u} · ` : ''}${m.f !== null && m.f !== undefined ? `₹${m.f}` : t('priceTBD')}`}
                          </span>
                          {m.needsPriceReview && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              {lang === 'hi' ? 'कीमत समीक्षा के लिए चिह्नित' : 'Price needs review'}
                            </span>
                          )}
                        </div>
                        {m.priceNote && (
                          <div className="text-[11px] text-[#7a6a5a] mt-0.5 leading-snug">
                            {m.priceNote}
                          </div>
                        )}
                        {stockNote && (
                          <div className="text-xs font-medium text-[#1685E8] mt-0.5 truncate">
                            {stockNote}
                          </div>
                        )}
                        {!isAvailable && (
                          <div className="text-xs font-bold text-red-700 mt-0.5">
                            {lang === 'hi' ? 'स्टॉक खत्म' : 'Out of Stock'}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5 items-end shrink-0">
                        {!isAvailable ? (
                          <span className="px-3 py-1.5 rounded-lg bg-red-100 text-red-700 text-xs font-bold whitespace-nowrap">
                            {lang === 'hi' ? 'उपलब्ध नहीं' : 'Unavailable'}
                          </span>
                        ) : m.h ? (
                          <>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Half')}
                              className="px-3 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('half')} ₹{m.h} {halfQty > 0 ? `(${halfQty})` : '+'}
                            </button>
                            <button
                              type="button"
                              onClick={() => addToCart(itemKey, 'Full')}
                              className="px-3 py-1.5 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors tabular-nums cursor-pointer"
                            >
                              {t('full')} ₹{m.f} {fullQty > 0 ? `(${fullQty})` : '+'}
                            </button>
                          </>
                        ) : fullQty > 0 ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, -1)}
                              className="w-9 h-9 rounded-lg border border-[#ff8a00] text-[#ff8a00] font-bold flex items-center justify-center cursor-pointer"
                            >
                              −
                            </button>
                            <span className="text-sm sm:text-base font-bold tabular-nums w-5 text-center">
                              {fullQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => changeQty(`${itemKey}|Full`, 1)}
                              className="w-9 h-9 rounded-lg border border-[#ff8a00] text-[#ff8a00] font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToCart(itemKey, 'Full')}
                            className="px-3.5 py-2 rounded-lg border border-[#ff8a00] bg-white text-[#ff8a00] hover:bg-[#ff8a00] hover:text-white text-xs sm:text-sm font-bold whitespace-nowrap transition-colors cursor-pointer"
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

      {/* Branded Footer */}
      <SiteFooter
        lang={lang}
        onGoHome={() => navigate({ v: 'home' })}
        onGoRestaurants={() => navigate({ v: 'rests' })}
        onGoGrocery={() => navigate({ v: 'shop', s: 'grocery' })}
        onOpenHowToOrder={() => setShowHow(true)}
      />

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
        <div className="fixed left-0 right-0 bottom-0 z-30 bg-white border-t border-[#EADFCB] px-4 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-4px_16px_rgba(9,44,104,0.08)]">
          <button
            type="button"
            onClick={() => setShowCart(true)}
            className="w-full max-w-xl mx-auto flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#092C68] text-white font-display font-bold text-sm sm:text-base hover:bg-[#072152] transition-colors tabular-nums cursor-pointer"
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
          <div className="bg-[#fffaf3] w-full sm:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl border border-[#eadfce] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
                />
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder={lang === 'hi' ? 'फ़ोन नंबर' : 'Phone Number'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
                  />
                  <input
                    type="text"
                    value={customerLocality}
                    onChange={(e) => setCustomerLocality(e.target.value)}
                    placeholder={lang === 'hi' ? 'मोहल्ला / क्षेत्र' : 'Locality / Area'}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#eadfce] bg-[#fffaf3] text-base sm:text-sm outline-none focus:border-[#092C68]"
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

            {unavailableCartKeys.length > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 space-y-2">
                <p className="font-semibold">
                  {lang === 'hi'
                    ? 'आपके कार्ट में कुछ आइटम अभी आउट ऑफ स्टॉक हैं। कृपया आगे बढ़ने के लिए उन्हें हटाएँ।'
                    : 'Some items in your cart just went out of stock. Please remove them to continue.'}
                </p>
                <button
                  type="button"
                  onClick={removeUnavailableFromCart}
                  className="px-3 py-1.5 rounded-lg bg-red-700 text-white font-bold text-xs cursor-pointer"
                >
                  {lang === 'hi' ? 'आउट ऑफ स्टॉक आइटम हटाएँ' : 'Remove unavailable items'}
                </button>
              </div>
            )}

            {!storeSettings.orderingEnabled && (
              <div className="mt-3 p-3 rounded-xl bg-[#FFF3E0] border border-[#FF8500] text-xs text-[#092C68]">
                <span className="font-bold">
                  {lang === 'hi' ? 'स्टोर अभी बंद है: ' : 'Store Paused: '}
                </span>
                <span>
                  {lang === 'hi' ? storeSettings.closedMessageHi : storeSettings.closedMessageEn}
                </span>
              </div>
            )}

            <button
              type="button"
              disabled={
                sendingOrder ||
                !storeSettings.orderingEnabled ||
                unavailableCartKeys.length > 0
              }
              onClick={handleWhatsAppCheckout}
              className="w-full mt-3 py-3.5 px-4 rounded-xl bg-[#25d366] hover:bg-[#1ebe5a] text-white font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sendingOrder
                ? lang === 'hi'
                  ? 'ऑर्डर सेव हो रहा है...'
                  : 'Saving order...'
                : !storeSettings.orderingEnabled
                ? lang === 'hi'
                  ? 'ऑर्डरिंग अभी बंद है'
                  : 'Ordering Temporarily Paused'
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
              alt={dishName(liveShops[previewItem.shopId], previewItem.item)}
              referrerPolicy="no-referrer"
              className="w-full aspect-square object-cover rounded-xl mb-3"
            />
            <div className="font-display font-bold text-base text-[#0b2a6b]">
              {dishName(liveShops[previewItem.shopId], previewItem.item)}
            </div>
            <div className="text-sm text-[#7a6a5a] mt-1 tabular-nums">
              {previewItem.item.h
                ? `${t('half')} ₹${previewItem.item.h} · ${t('full')} ₹${previewItem.item.f}`
                : previewItem.item.f !== null && previewItem.item.f !== undefined
                ? `₹${previewItem.item.f}`
                : t('priceTBD')}
            </div>
            {previewItem.item.needsPriceReview && (
              <div className="mt-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {lang === 'hi' ? 'कीमत समीक्षा के लिए चिह्नित' : 'Flagged for manual price review'}
              </div>
            )}
            {previewItem.item.priceNote && (
              <p className="text-xs text-[#666666] mt-1.5 leading-snug">
                {previewItem.item.priceNote}
              </p>
            )}
            {previewItem.shopId === 'grocery' &&
            !getGroceryItemState(previewItem.item.id).available ? (
              <div className="w-full mt-4 py-2.5 rounded-xl bg-red-100 text-red-700 font-display font-bold text-sm">
                {lang === 'hi' ? 'अभी स्टॉक में उपलब्ध नहीं' : 'Currently Out of Stock'}
              </div>
            ) : (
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
            )}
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
          <div className="bg-[#FFF7E9] rounded-2xl sm:rounded-3xl max-w-md w-full max-h-[88dvh] overflow-y-auto border border-[#EADFCB] shadow-2xl nm-fade-up">
            <div className="relative w-full aspect-[16/9] bg-[#DFF0FF] overflow-hidden">
              <img
                src={scooterDeliveryImg}
                alt={lang === 'hi' ? 'नागरी मार्ट डिलीवरी' : 'NagriMart delivery'}
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain object-center block"
              />
              <button
                type="button"
                onClick={() => setShowHow(false)}
                aria-label="Close"
                className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#092C68]/80 text-white flex items-center justify-center hover:bg-[#092C68] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5">
              <h3 className="font-display text-xl font-extrabold text-[#092C68]">
                {lang === 'hi' ? 'ऑर्डर कैसे करें?' : 'How to order?'}
              </h3>
              <p className="text-xs text-[#666666] mt-0.5 mb-4">{t('howSub')}</p>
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
                    className="flex items-start gap-3 pb-3 border-b border-[#EADFCB] last:border-0"
                  >
                    <div className="w-7 h-7 rounded-full bg-[#FF8500] text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                      {idx + 1}
                    </div>
                    <div className="text-xs sm:text-sm leading-relaxed">
                      <div className="font-display font-bold text-[#092C68]">{title}</div>
                      <div className="text-[#444444] mt-0.5">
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
                className="w-full mt-4 py-3 rounded-xl bg-[#092C68] text-white font-display font-bold text-sm hover:bg-[#072152] cursor-pointer"
              >
                {t('gotIt')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
