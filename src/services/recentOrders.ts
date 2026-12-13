import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  ComboSellerAllocation,
  OrderComboSummary,
  OrderStockDeduction,
} from '../data/smartComboData';
import { db, handleFirestoreError, OperationType } from '../firebase';

export type OrderStatus =
  | 'sent_to_whatsapp'
  | 'confirmed'
  | 'preparing'
  | 'delivered'
  | 'cancelled';

export interface SavedOrder {
  id: string;
  customerName: string;
  phone?: string;
  address?: string;
  deliveryAreaId?: string;
  deliveryAreaName?: string;
  deliveryDistanceKm?: number;
  itemsSummary: string;
  itemCount: number;
  subtotal: number;
  deliveryCharge: number;
  offerId?: string;
  couponCode?: string;
  offerDiscount?: number;
  restaurantIds?: string[];
  comboItems?: OrderComboSummary[];
  sellerAllocations?: ComboSellerAllocation[];
  total: number;
  hasCustomItems: boolean;
  status: OrderStatus;
  createdAt?: Timestamp | null;
}

export const RECENT_ORDER_RETENTION_DAYS = 30;
export const RECENT_ORDER_RETENTION_MS =
  RECENT_ORDER_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function normalizeStatus(raw: unknown): OrderStatus {
  const s = String(raw || 'sent_to_whatsapp');
  if (
    s === 'confirmed' ||
    s === 'preparing' ||
    s === 'delivered' ||
    s === 'cancelled'
  ) {
    return s;
  }
  return 'sent_to_whatsapp';
}

export async function placeCustomerOrderWithHistory(
  uid: string,
  payload: {
    customerName: string;
    phone: string;
    address: string;
    deliveryAreaId?: string;
    deliveryAreaName?: string;
    deliveryDistanceKm?: number;
    itemsSummary: string;
    itemCount: number;
    subtotal: number;
    deliveryCharge: number;
    offerId?: string;
    couponCode?: string;
    offerDiscount?: number;
    restaurantIds?: string[];
    comboItems?: OrderComboSummary[];
    sellerAllocations?: ComboSellerAllocation[];
    stockDeductions?: OrderStockDeduction[];
    total: number;
    hasCustomItems: boolean;
  }
): Promise<string> {
  const orderRef = doc(collection(db, 'orders'));
  const recentRef = doc(db, 'users', uid, 'recentOrders', orderRef.id);
  const expiresAt = Timestamp.fromMillis(Date.now() + RECENT_ORDER_RETENTION_MS);

  const safeName = payload.customerName.trim().slice(0, 100) || 'Customer';
  const safePhone = payload.phone.trim().slice(0, 20);
  const safeAddress = payload.address.trim().slice(0, 300);
  const safeDeliveryAreaId = (payload.deliveryAreaId || '').trim().slice(0, 64);
  const safeDeliveryAreaName = (payload.deliveryAreaName || '').trim().slice(0, 100);
  const safeDeliveryDistanceKm =
    typeof payload.deliveryDistanceKm === 'number' &&
    Number.isFinite(payload.deliveryDistanceKm) &&
    payload.deliveryDistanceKm > 0
      ? Math.round(payload.deliveryDistanceKm * 100) / 100
      : undefined;
  const safeSummary = payload.itemsSummary.trim().slice(0, 2000) || 'Order';
  const safeCount = Math.min(200, Math.max(1, Math.round(payload.itemCount)));
  const safeSubtotal = Math.min(1000000, Math.max(0, Number(payload.subtotal) || 0));
  const safeDelivery = Math.min(10000, Math.max(0, Number(payload.deliveryCharge) || 0));
  const safeOfferId = (payload.offerId || '').trim().slice(0, 80);
  const safeCouponCode = (payload.couponCode || '').trim().toUpperCase().slice(0, 30);
  const safeOfferDiscount = Math.min(100000, Math.max(0, Number(payload.offerDiscount) || 0));
  const safeRestaurantIds = Array.from(
    new Set(
      (payload.restaurantIds || [])
        .map((r) => String(r || '').trim().slice(0, 64))
        .filter((r) => /^[a-zA-Z0-9_-]+$/.test(r))
    )
  ).slice(0, 20);
  const safeComboItems = (payload.comboItems || []).slice(0, 15);
  const safeSellerAllocations = (payload.sellerAllocations || []).slice(0, 15);
  const safeStockDeductions = (payload.stockDeductions || [])
    .filter((d) => d && d.docId && d.qty > 0)
    .slice(0, 30);
  const safeTotal = Math.min(1010000, Math.max(0, Number(payload.total) || 0));

  const deliveryAreaFields =
    safeDeliveryAreaId && safeDeliveryAreaName && safeDeliveryDistanceKm !== undefined
      ? {
          deliveryAreaId: safeDeliveryAreaId,
          deliveryAreaName: safeDeliveryAreaName,
          deliveryDistanceKm: safeDeliveryDistanceKm,
        }
      : {};
  const offerFields =
    safeOfferId || safeCouponCode || safeOfferDiscount > 0
      ? {
          ...(safeOfferId ? { offerId: safeOfferId } : {}),
          ...(safeCouponCode ? { couponCode: safeCouponCode } : {}),
          ...(safeOfferDiscount > 0 ? { offerDiscount: safeOfferDiscount } : {}),
        }
      : {};
  const restaurantField =
    safeRestaurantIds.length > 0 ? { restaurantIds: safeRestaurantIds } : {};
  const comboFields = {
    ...(safeComboItems.length > 0 ? { comboItems: safeComboItems } : {}),
    ...(safeSellerAllocations.length > 0 ? { sellerAllocations: safeSellerAllocations } : {}),
  };

  try {
    await runTransaction(db, async (tx) => {
      const appliedDeductions: OrderStockDeduction[] = [];

      if (safeStockDeductions.length > 0) {
        const readStates = await Promise.all(
          safeStockDeductions.map(async (ded) => {
            const ref = doc(db, ded.collection, ded.docId);
            const snap = await tx.get(ref);
            return { ded, ref, snap };
          })
        );

        for (const { ded, ref, snap } of readStates) {
          if (!snap.exists()) continue;
          const data = snap.data() as Record<string, unknown>;
          if (data.enabled === false || data.available === false) {
            throw new Error(
              'A product included in your combo just became unavailable. Please refresh your cart.'
            );
          }
          if (typeof data.stockQty === 'number' && Number.isFinite(data.stockQty)) {
            const currentQty = Math.round(data.stockQty);
            const deductQty = Math.min(200, Math.max(1, Math.round(ded.qty)));
            if (currentQty < deductQty) {
              throw new Error(
                `Insufficient stock (${currentQty} remaining) for a Smart Combo component.`
              );
            }
            const nextQty = currentQty - deductQty;
            tx.update(ref, {
              stockQty: nextQty,
              available: nextQty > 0,
              updatedByUid: uid,
              updatedAt: serverTimestamp(),
            });
            appliedDeductions.push({ ...ded, qty: deductQty });
          }
        }
      }

      const deductionOrderFields =
        appliedDeductions.length > 0
          ? {
              stockDeductions: appliedDeductions,
              stockRestored: false,
            }
          : {};

      tx.set(orderRef, {
        userId: uid,
        customerName: safeName,
        phone: safePhone,
        address: safeAddress,
        ...deliveryAreaFields,
        itemsSummary: safeSummary,
        itemCount: safeCount,
        subtotal: safeSubtotal,
        deliveryCharge: safeDelivery,
        ...offerFields,
        ...restaurantField,
        ...comboFields,
        ...deductionOrderFields,
        total: safeTotal,
        hasCustomItems: Boolean(payload.hasCustomItems),
        status: 'sent_to_whatsapp',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.set(recentRef, {
        orderId: orderRef.id,
        userId: uid,
        customerName: safeName,
        phone: safePhone,
        address: safeAddress,
        ...deliveryAreaFields,
        itemsSummary: safeSummary,
        itemCount: safeCount,
        subtotal: safeSubtotal,
        deliveryCharge: safeDelivery,
        ...offerFields,
        ...restaurantField,
        ...comboFields,
        total: safeTotal,
        hasCustomItems: Boolean(payload.hasCustomItems),
        status: 'sent_to_whatsapp',
        orderedAt: serverTimestamp(),
        expiresAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    invalidateRecentOrdersCache(uid);
    return orderRef.id;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient stock') ||
        err.message.includes('became unavailable'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `orders/${orderRef.id}`);
  }
}

const inFlightRecentSync = new Map<string, Promise<SavedOrder[]>>();
const recentSyncCache = new Map<string, { ts: number; data: SavedOrder[] }>();
const RECENT_SYNC_CACHE_TTL_MS = 15_000;

export function invalidateRecentOrdersCache(uid?: string) {
  if (uid) {
    recentSyncCache.delete(uid);
  } else {
    recentSyncCache.clear();
  }
}

/**
 * 1) Runs a one-time backfill of recent (<= 30 days) pre-existing /orders into
 *    users/{uid}/recentOrders if recentOrdersSyncedAt is not yet set on users/{uid}.
 * 2) Automatically deletes any users/{uid}/recentOrders documents older than 30 days
 *    from Firestore without modifying or deleting permanent /orders records.
 */
export function syncAndPruneRecentOrders(uid: string): Promise<SavedOrder[]> {
  const cached = recentSyncCache.get(uid);
  if (cached && Date.now() - cached.ts < RECENT_SYNC_CACHE_TTL_MS) {
    return Promise.resolve(cached.data);
  }
  const existing = inFlightRecentSync.get(uid);
  if (existing) {
    return existing;
  }

  const promise = runSyncAndPruneRecentOrders(uid)
    .then((result) => {
      recentSyncCache.set(uid, { ts: Date.now(), data: result });
      return result;
    })
    .finally(() => {
      inFlightRecentSync.delete(uid);
    });
  inFlightRecentSync.set(uid, promise);
  return promise;
}

async function runSyncAndPruneRecentOrders(uid: string): Promise<SavedOrder[]> {
  const userRef = doc(db, 'users', uid);
  const nowMs = Date.now();
  const cutoffMs = nowMs - RECENT_ORDER_RETENTION_MS;

  try {
    const userSnap = await getDoc(userRef);
    const alreadySynced = Boolean(userSnap.exists() && userSnap.data()?.recentOrdersSyncedAt);

    if (userSnap.exists() && !alreadySynced) {
      const legacySnap = await getDocs(
        query(collection(db, 'orders'), where('userId', '==', uid), limit(50))
      );
      const initBatch = writeBatch(db);
      legacySnap.forEach((orderDoc) => {
        const d = orderDoc.data();
        const orderedAt = d.createdAt instanceof Timestamp ? d.createdAt : null;
        if (!orderedAt) return;
        const orderedMs = orderedAt.toMillis();
        // Exclude legacy orders already older than 30 days from recent history
        if (orderedMs <= cutoffMs) return;

        const recentRef = doc(db, 'users', uid, 'recentOrders', orderDoc.id);
        initBatch.set(recentRef, {
          orderId: orderDoc.id,
          userId: uid,
          customerName: String(d.customerName || 'Customer').slice(0, 100),
          phone: typeof d.phone === 'string' ? d.phone.slice(0, 20) : '',
          address: typeof d.address === 'string' ? d.address.slice(0, 300) : '',
          ...(typeof d.deliveryAreaId === 'string' && d.deliveryAreaId
            ? { deliveryAreaId: d.deliveryAreaId.slice(0, 64) }
            : {}),
          ...(typeof d.deliveryAreaName === 'string' && d.deliveryAreaName
            ? { deliveryAreaName: d.deliveryAreaName.slice(0, 100) }
            : {}),
          ...(typeof d.deliveryDistanceKm === 'number' &&
          Number.isFinite(d.deliveryDistanceKm) &&
          d.deliveryDistanceKm > 0
            ? { deliveryDistanceKm: d.deliveryDistanceKm }
            : {}),
          itemsSummary: String(d.itemsSummary || 'Order').slice(0, 2000),
          itemCount: Math.min(200, Math.max(1, Math.round(Number(d.itemCount || 1)))),
          subtotal: Math.max(0, Number(d.subtotal || 0)),
          deliveryCharge: Math.max(0, Number(d.deliveryCharge || 0)),
          ...(Array.isArray(d.comboItems) ? { comboItems: d.comboItems } : {}),
          ...(Array.isArray(d.sellerAllocations)
            ? { sellerAllocations: d.sellerAllocations }
            : {}),
          total: Math.max(0, Number(d.total || 0)),
          hasCustomItems: Boolean(d.hasCustomItems),
          status: normalizeStatus(d.status),
          orderedAt,
          expiresAt: Timestamp.fromMillis(orderedMs + RECENT_ORDER_RETENTION_MS),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      initBatch.update(userRef, {
        recentOrdersSyncedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await initBatch.commit();
    }
  } catch (err) {
    // Non-fatal if user doc was not created yet; log only for diagnostics
    console.warn('Recent order history initialization skipped:', err);
  }

  const recentPath = `users/${uid}/recentOrders`;
  let snap;
  try {
    snap = await getDocs(
      query(
        collection(db, 'users', uid, 'recentOrders'),
        where('userId', '==', uid),
        limit(100)
      )
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, recentPath);
  }

  const expiredIds: string[] = [];
  const activeList: SavedOrder[] = [];

  snap.docs.forEach((d) => {
    const data = d.data();
    const orderedAt =
      data.orderedAt instanceof Timestamp
        ? data.orderedAt
        : data.createdAt instanceof Timestamp
        ? data.createdAt
        : null;
    const expiresAt = data.expiresAt instanceof Timestamp ? data.expiresAt : null;

    const orderedMs = orderedAt ? orderedAt.toMillis() : 0;
    const isExpiredByOrderDate = orderedMs > 0 && orderedMs <= cutoffMs;
    const isExpiredByTtl = Boolean(expiresAt && expiresAt.toMillis() <= nowMs);

    if (isExpiredByOrderDate || isExpiredByTtl) {
      expiredIds.push(d.id);
      return;
    }

    activeList.push({
      id: d.id,
      customerName: String(data.customerName || ''),
      phone: typeof data.phone === 'string' ? data.phone : '',
      address: typeof data.address === 'string' ? data.address : '',
      ...(typeof data.deliveryAreaId === 'string' ? { deliveryAreaId: data.deliveryAreaId } : {}),
      ...(typeof data.deliveryAreaName === 'string'
        ? { deliveryAreaName: data.deliveryAreaName }
        : {}),
      ...(typeof data.deliveryDistanceKm === 'number'
        ? { deliveryDistanceKm: data.deliveryDistanceKm }
        : {}),
      itemsSummary: String(data.itemsSummary || ''),
      itemCount: Number(data.itemCount || 0),
      subtotal: Number(data.subtotal || 0),
      deliveryCharge: Number(data.deliveryCharge || 0),
      ...(typeof data.offerId === 'string' ? { offerId: data.offerId } : {}),
      ...(typeof data.couponCode === 'string' ? { couponCode: data.couponCode } : {}),
      ...(typeof data.offerDiscount === 'number' ? { offerDiscount: data.offerDiscount } : {}),
      ...(Array.isArray(data.comboItems) ? { comboItems: data.comboItems as OrderComboSummary[] } : {}),
      ...(Array.isArray(data.sellerAllocations)
        ? { sellerAllocations: data.sellerAllocations as ComboSellerAllocation[] }
        : {}),
      total: Number(data.total || 0),
      hasCustomItems: Boolean(data.hasCustomItems),
      status: normalizeStatus(data.status),
      createdAt: orderedAt,
    });
  });

  // Automatically delete expired (> 30 days) history records from Firestore database
  if (expiredIds.length > 0) {
    try {
      for (let i = 0; i < expiredIds.length; i += 400) {
        const chunk = expiredIds.slice(i, i + 400);
        const pruneBatch = writeBatch(db);
        chunk.forEach((id) => {
          pruneBatch.delete(doc(db, 'users', uid, 'recentOrders', id));
        });
        await pruneBatch.commit();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, recentPath);
    }
  }

  activeList.sort((a, b) => {
    const ta = a.createdAt?.toMillis() || 0;
    const tb = b.createdAt?.toMillis() || 0;
    return tb - ta;
  });

  return activeList;
}

/**
 * Deletes ALL recent order history documents for the signed-in user from Firestore
 * (users/{uid}/recentOrders/*) without cancelling active orders or touching /orders/*.
 */
export async function deleteAllRecentOrderHistory(uid: string): Promise<number> {
  const recentPath = `users/${uid}/recentOrders`;
  let totalDeleted = 0;

  for (let page = 0; page < 10; page++) {
    let snap;
    try {
      snap = await getDocs(
        query(
          collection(db, 'users', uid, 'recentOrders'),
          where('userId', '==', uid),
          limit(400)
        )
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, recentPath);
    }

    if (snap.empty) break;

    try {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => {
        batch.delete(doc(db, 'users', uid, 'recentOrders', d.id));
      });
      await batch.commit();
      totalDeleted += snap.docs.length;
      if (snap.docs.length < 400) break;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, recentPath);
    }
  }

  invalidateRecentOrdersCache(uid);
  return totalDeleted;
}

export async function cancelCustomerOrder(uid: string, orderId: string): Promise<void> {
  const orderPath = `orders/${orderId}`;
  const orderRef = doc(db, 'orders', orderId);
  const recentRef = doc(db, 'users', uid, 'recentOrders', orderId);

  try {
    await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Order not found.');
      }
      const orderData = orderSnap.data() as Record<string, unknown>;
      if (orderData.status === 'cancelled') return;

      const recentSnap = await tx.get(recentRef);
      const deductions = Array.isArray(orderData.stockDeductions)
        ? (orderData.stockDeductions as OrderStockDeduction[])
        : [];
      const shouldRestore = deductions.length > 0 && orderData.stockRestored !== true;

      if (shouldRestore) {
        const productReads = await Promise.all(
          deductions
            .filter(
              (d) =>
                d &&
                (d.collection === 'groceryProducts' ||
                  d.collection === 'looseGroceryProducts' ||
                  d.collection === 'restaurantFoods') &&
                typeof d.docId === 'string' &&
                d.docId.length > 0 &&
                typeof d.qty === 'number' &&
                d.qty > 0
            )
            .map(async (d) => {
              const pRef = doc(db, d.collection, d.docId);
              const pSnap = await tx.get(pRef);
              return { d, pRef, pSnap };
            })
        );

        for (const { d, pRef, pSnap } of productReads) {
          if (!pSnap.exists()) continue;
          const pData = pSnap.data() as Record<string, unknown>;
          if (typeof pData.stockQty === 'number' && Number.isFinite(pData.stockQty)) {
            const restoreQty = Math.min(200, Math.max(1, Math.round(d.qty)));
            const nextQty = Math.round(pData.stockQty) + restoreQty;
            tx.update(pRef, {
              stockQty: nextQty,
              available: nextQty > 0,
              updatedByUid: uid,
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      tx.update(orderRef, {
        status: 'cancelled',
        ...(shouldRestore ? { stockRestored: true } : {}),
        updatedAt: serverTimestamp(),
      });

      if (recentSnap.exists()) {
        tx.update(recentRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, orderPath);
  }

  invalidateRecentOrdersCache(uid);
}
