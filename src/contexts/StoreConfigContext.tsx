import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { GROCERY, MenuItem } from '../data/nagriData';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from './AuthContext';

export interface GroceryProductOverride {
  productId: string;
  available: boolean;
  price: number;
  stockNote?: string;
}

export interface GroceryCatalogItem extends MenuItem {
  available: boolean;
  stockNote?: string;
  originalPrice: number | null;
  hasOverride: boolean;
}

export interface StoreSettingsState {
  orderingEnabled: boolean;
  closedMessageEn: string;
  closedMessageHi: string;
}

interface StoreConfigContextValue {
  groceryCatalog: GroceryCatalogItem[];
  groceryOverrides: Record<string, GroceryProductOverride>;
  storeSettings: StoreSettingsState;
  catalogLoading: boolean;
  getGroceryItemState: (productId: number | string) => {
    available: boolean;
    price: number | null;
    stockNote?: string;
    originalPrice: number | null;
  };
  updateGroceryProduct: (
    productId: string,
    payload: { available: boolean; price: number; stockNote?: string }
  ) => Promise<void>;
  resetGroceryProduct: (productId: string) => Promise<void>;
  updateStoreSettings: (payload: {
    orderingEnabled: boolean;
    closedMessageEn?: string;
    closedMessageHi?: string;
  }) => Promise<void>;
}

const DEFAULT_STORE_SETTINGS: StoreSettingsState = {
  orderingEnabled: true,
  closedMessageEn:
    'Online ordering is temporarily paused. Please check back shortly or message us on WhatsApp.',
  closedMessageHi:
    'ऑनलाइन ऑर्डरिंग अभी अस्थायी रूप से बंद है। कृपया थोड़ी देर बाद देखें या WhatsApp पर संपर्क करें।',
};

const StoreConfigContext = createContext<StoreConfigContextValue | null>(null);

export function StoreConfigProvider({ children }: { children: React.ReactNode }) {
  const { user, isAdmin } = useAuth();
  const [groceryOverrides, setGroceryOverrides] = useState<
    Record<string, GroceryProductOverride>
  >({});
  const [storeSettings, setStoreSettings] =
    useState<StoreSettingsState>(DEFAULT_STORE_SETTINGS);
  const [catalogLoading, setCatalogLoading] = useState(true);

  useEffect(() => {
    const productsPath = 'groceryProducts';
    const q = query(collection(db, productsPath), limit(200));
    const unsubProducts = onSnapshot(
      q,
      (snapshot) => {
        const next: Record<string, GroceryProductOverride> = {};
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (
            typeof data.available === 'boolean' &&
            typeof data.price === 'number' &&
            Number.isFinite(data.price) &&
            data.price >= 0
          ) {
            next[docSnap.id] = {
              productId: docSnap.id,
              available: data.available,
              price: data.price,
              stockNote: typeof data.stockNote === 'string' ? data.stockNote : undefined,
            };
          }
        });
        setGroceryOverrides(next);
        setCatalogLoading(false);
      },
      (err) => {
        console.error('Failed to sync live grocery catalog:', err);
        setCatalogLoading(false);
      }
    );

    const settingsRef = doc(db, 'storeSettings', 'nagrimart');
    const unsubSettings = onSnapshot(
      settingsRef,
      (docSnap) => {
        if (!docSnap.exists()) {
          setStoreSettings(DEFAULT_STORE_SETTINGS);
          return;
        }
        const data = docSnap.data();
        setStoreSettings({
          orderingEnabled:
            typeof data.orderingEnabled === 'boolean' ? data.orderingEnabled : true,
          closedMessageEn:
            typeof data.closedMessageEn === 'string' && data.closedMessageEn.trim()
              ? data.closedMessageEn.trim()
              : DEFAULT_STORE_SETTINGS.closedMessageEn,
          closedMessageHi:
            typeof data.closedMessageHi === 'string' && data.closedMessageHi.trim()
              ? data.closedMessageHi.trim()
              : DEFAULT_STORE_SETTINGS.closedMessageHi,
        });
      },
      (err) => {
        console.error('Failed to sync live store settings:', err);
      }
    );

    return () => {
      unsubProducts();
      unsubSettings();
    };
  }, []);

  const groceryCatalog = useMemo<GroceryCatalogItem[]>(() => {
    return GROCERY.map((item) => {
      const idKey = String(item.id);
      const override = groceryOverrides[idKey];
      const originalPrice = item.f ?? null;
      return {
        ...item,
        f: override ? override.price : item.f,
        available: override ? override.available : true,
        stockNote: override?.stockNote,
        originalPrice,
        hasOverride: Boolean(override),
      };
    });
  }, [groceryOverrides]);

  const getGroceryItemState = (productId: number | string) => {
    const idKey = String(productId);
    const base = GROCERY.find((x) => String(x.id) === idKey);
    const override = groceryOverrides[idKey];
    const originalPrice = base?.f ?? null;
    if (override) {
      return {
        available: override.available,
        price: override.price,
        stockNote: override.stockNote,
        originalPrice,
      };
    }
    return {
      available: true,
      price: originalPrice,
      stockNote: undefined,
      originalPrice,
    };
  };

  const updateGroceryProduct = async (
    productId: string,
    payload: { available: boolean; price: number; stockNote?: string }
  ) => {
    if (!user || !isAdmin) {
      throw new Error('Unauthorized: Admin access required.');
    }
    const cleanId = productId.trim();
    const cleanPrice = Math.max(0, Math.min(100000, Math.round(Number(payload.price) * 100) / 100));
    const cleanNote = (payload.stockNote || '').trim().slice(0, 120);
    const docPath = `groceryProducts/${cleanId}`;

    try {
      await setDoc(doc(db, 'groceryProducts', cleanId), {
        productId: cleanId,
        available: Boolean(payload.available),
        price: cleanPrice,
        stockNote: cleanNote,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  const resetGroceryProduct = async (productId: string) => {
    if (!user || !isAdmin) {
      throw new Error('Unauthorized: Admin access required.');
    }
    const cleanId = productId.trim();
    const docPath = `groceryProducts/${cleanId}`;
    try {
      await deleteDoc(doc(db, 'groceryProducts', cleanId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, docPath);
    }
  };

  const updateStoreSettings = async (payload: {
    orderingEnabled: boolean;
    closedMessageEn?: string;
    closedMessageHi?: string;
  }) => {
    if (!user || !isAdmin) {
      throw new Error('Unauthorized: Admin access required.');
    }
    const docPath = 'storeSettings/nagrimart';
    const cleanMsgEn = (payload.closedMessageEn ?? storeSettings.closedMessageEn)
      .trim()
      .slice(0, 240);
    const cleanMsgHi = (payload.closedMessageHi ?? storeSettings.closedMessageHi)
      .trim()
      .slice(0, 240);

    try {
      await setDoc(doc(db, 'storeSettings', 'nagrimart'), {
        settingId: 'nagrimart',
        orderingEnabled: Boolean(payload.orderingEnabled),
        closedMessageEn: cleanMsgEn,
        closedMessageHi: cleanMsgHi,
        updatedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, docPath);
    }
  };

  return (
    <StoreConfigContext.Provider
      value={{
        groceryCatalog,
        groceryOverrides,
        storeSettings,
        catalogLoading,
        getGroceryItemState,
        updateGroceryProduct,
        resetGroceryProduct,
        updateStoreSettings,
      }}
    >
      {children}
    </StoreConfigContext.Provider>
  );
}

export function useStoreConfig() {
  const ctx = useContext(StoreConfigContext);
  if (!ctx) {
    throw new Error('useStoreConfig must be used inside StoreConfigProvider');
  }
  return ctx;
}
