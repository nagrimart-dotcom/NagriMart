import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  MapPin,
  Plus,
  Power,
  PowerOff,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { LangCode } from '../../contexts/AuthContext';
import {
  DeliveryAreaStatus,
  getDefaultDeliveryChargeForDistance,
  LiveDeliveryArea,
  useStoreConfig,
} from '../../contexts/StoreConfigContext';
import { DEFAULT_DISTANCE_SLABS, DEFAULT_NAGRI_AREA_ID } from '../../data/deliveryAreasData';

type StatusFilter = 'all' | DeliveryAreaStatus;

const STATUS_META: Record<
  DeliveryAreaStatus,
  {
    labelEn: string;
    labelHi: string;
    badgeClass: string;
  }
> = {
  active: {
    labelEn: 'Active',
    labelHi: 'सक्रिय',
    badgeClass:
      'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
  },
  pending: {
    labelEn: 'Pending',
    labelHi: 'लंबित',
    badgeClass:
      'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800/60',
  },
  inactive: {
    labelEn: 'Inactive',
    labelHi: 'निष्क्रिय',
    badgeClass:
      'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  },
  rejected: {
    labelEn: 'Rejected',
    labelHi: 'अस्वीकृत',
    badgeClass:
      'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800/60',
  },
};

export function AdminDeliveryAreaManager({
  lang,
  isSuperAdmin,
}: {
  lang: LangCode;
  isSuperAdmin: boolean;
}) {
  const {
    allDeliveryAreas,
    deliveryAreasLoading,
    upsertDeliveryArea,
    setDeliveryAreaStatus,
    deleteDeliveryArea,
    seedDefaultDeliveryArea,
  } = useStoreConfig();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [villageName, setVillageName] = useState('');
  const [distanceKm, setDistanceKm] = useState('1');
  const [deliveryCharge, setDeliveryCharge] = useState('20');
  const [chargeManuallyEdited, setChargeManuallyEdited] = useState(false);
  const [status, setStatus] = useState<DeliveryAreaStatus>('active');
  const [rejectionReason, setRejectionReason] = useState('');

  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const seededRef = useRef(false);
  useEffect(() => {
    if (!isSuperAdmin || deliveryAreasLoading || seededRef.current) return;
    const hasNagri = allDeliveryAreas.some((a) => a.areaId === DEFAULT_NAGRI_AREA_ID);
    seededRef.current = true;
    if (!hasNagri) {
      void seedDefaultDeliveryArea().catch(() => {
        // Non-fatal if rules/quota block initial seed
      });
    }
  }, [allDeliveryAreas, deliveryAreasLoading, isSuperAdmin, seedDefaultDeliveryArea]);

  const statusCounts = useMemo(() => {
    const counts = {
      all: 0,
      active: 0,
      pending: 0,
      inactive: 0,
      rejected: 0,
    };
    for (const area of allDeliveryAreas) {
      if (area.deleted) continue;
      counts.all += 1;
      counts[area.status] += 1;
    }
    return counts;
  }, [allDeliveryAreas]);

  const filteredAreas = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allDeliveryAreas.filter((area) => {
      if (area.deleted) return false;
      if (statusFilter !== 'all' && area.status !== statusFilter) return false;
      if (!q) return true;
      return `${area.name} ${area.areaId} ${area.distanceKm}km`
        .toLowerCase()
        .includes(q);
    });
  }, [allDeliveryAreas, statusFilter, searchQuery]);

  const resetForm = () => {
    setFormOpen(false);
    setEditingAreaId(null);
    setVillageName('');
    setDistanceKm('1');
    setDeliveryCharge('20');
    setChargeManuallyEdited(false);
    setStatus('pending');
    setRejectionReason('');
  };

  const openAddForm = () => {
    setFeedback(null);
    setEditingAreaId(null);
    setVillageName('');
    setDistanceKm('1');
    setDeliveryCharge(String(getDefaultDeliveryChargeForDistance(1)));
    setChargeManuallyEdited(false);
    setStatus('pending');
    setRejectionReason('');
    setFormOpen(true);
  };

  const openEditForm = (area: LiveDeliveryArea) => {
    setFeedback(null);
    setEditingAreaId(area.areaId);
    setVillageName(area.name);
    setDistanceKm(String(area.distanceKm));
    setDeliveryCharge(String(area.deliveryCharge));
    setChargeManuallyEdited(true);
    setStatus(area.status);
    setRejectionReason(area.rejectionReason || '');
    setFormOpen(true);
  };

  const handleDistanceChange = (rawVal: string) => {
    setDistanceKm(rawVal);
    if (!chargeManuallyEdited) {
      const parsed = Number(rawVal);
      if (Number.isFinite(parsed) && parsed > 0) {
        setDeliveryCharge(String(getDefaultDeliveryChargeForDistance(parsed)));
      }
    }
  };

  const handleApplyDefaultRate = () => {
    const parsed = Number(distanceKm);
    if (Number.isFinite(parsed) && parsed > 0) {
      setDeliveryCharge(String(getDefaultDeliveryChargeForDistance(parsed)));
      setChargeManuallyEdited(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      const distNum = Number(distanceKm);
      const chargeNum = Number(deliveryCharge);
      await upsertDeliveryArea({
        areaId: editingAreaId || undefined,
        name: villageName.trim(),
        distanceKm: distNum,
        deliveryCharge: chargeNum,
        status,
        rejectionReason: status === 'rejected' ? rejectionReason.trim() : undefined,
      });
      setFeedback({
        type: 'ok',
        text: editingAreaId
          ? lang === 'hi'
            ? `"${villageName.trim()}" अपडेट हो गया ✓`
            : `Updated "${villageName.trim()}" ✓`
          : lang === 'hi'
          ? `"${villageName.trim()}" जोड़ा गया ✓`
          : `Added "${villageName.trim()}" ✓`,
      });
      resetForm();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not save delivery area.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (
    area: LiveDeliveryArea,
    nextStatus: DeliveryAreaStatus
  ) => {
    if (!isSuperAdmin) return;
    setBusyId(area.areaId);
    setFeedback(null);
    try {
      await setDeliveryAreaStatus(area.areaId, nextStatus);
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `"${area.name}" की स्थिति "${STATUS_META[nextStatus].labelHi}" कर दी गई ✓`
            : `"${area.name}" marked as ${STATUS_META[nextStatus].labelEn} ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not update delivery area status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (area: LiveDeliveryArea) => {
    if (!isSuperAdmin) return;
    setBusyId(area.areaId);
    setFeedback(null);
    try {
      await deleteDeliveryArea(area.areaId);
      setConfirmDeleteId(null);
      if (editingAreaId === area.areaId) {
        resetForm();
      }
      setFeedback({
        type: 'ok',
        text:
          lang === 'hi'
            ? `"${area.name}" हटा दिया गया ✓`
            : `Deleted "${area.name}" ✓`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not delete delivery area.',
      });
    } finally {
      setBusyId(null);
    }
  };

  if (!isSuperAdmin) {
    return null;
  }

  return (
    <div className="space-y-4 max-w-5xl">
      {/* Header & Default Distance Slabs Reference */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF6EF] dark:bg-[#182235] text-[#FF8500] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-extrabold text-base sm:text-lg text-[#092558] dark:text-white">
                {lang === 'hi' ? 'डिलीवरी क्षेत्र प्रबंधन' : 'Delivery Area Management'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                {lang === 'hi'
                  ? 'ग्राहकों के लिए केवल सक्रिय (Active) गाँव/क्षेत्र ही चेकआउट ड्रॉपडाउन में दिखते हैं।'
                  : 'Manage villages & localities served from Nagri Delivery Centre. Only Active areas appear at customer checkout.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="px-4 py-2.5 rounded-full bg-[#FF8500] hover:bg-[#e57800] text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 self-start sm:self-auto shrink-0 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{lang === 'hi' ? 'नया गाँव / क्षेत्र जोड़ें' : 'Add New Delivery Area'}</span>
          </button>
        </div>

        {/* Default Distance Rate Slabs */}
        <div className="p-3 rounded-[16px] bg-[#FAF6EF] dark:bg-[#182235] border border-[#EAE4D8] dark:border-[#22304A]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#94A3B8] mb-2">
            {lang === 'hi'
              ? 'नगरी डिलीवरी सेंटर से डिफ़ॉल्ट दूरी नियम (संपादन योग्य)'
              : 'Default Distance Rules from Nagri Delivery Centre (Editable per Area)'}
          </div>
          <div className="flex flex-wrap gap-2">
            {DEFAULT_DISTANCE_SLABS.map((slab) => (
              <span
                key={slab.km}
                className="px-2.5 py-1 rounded-full bg-white dark:bg-[#0C1322] border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-[#092558] dark:text-slate-100 tabular-nums"
              >
                {slab.km} km = ₹{slab.charge}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSave}
          className="bg-white dark:bg-[#131C2E] border-2 border-[#092558] dark:border-[#D4A44A] rounded-[20px] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
              {editingAreaId
                ? lang === 'hi'
                  ? 'डिलीवरी क्षेत्र संपादित करें'
                  : 'Edit Delivery Area'
                : lang === 'hi'
                ? 'नया डिलीवरी क्षेत्र जोड़ें'
                : 'Add New Delivery Area'}
            </h4>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-500 dark:text-[#94A3B8] hover:text-[#092558] dark:hover:text-white cursor-pointer"
            >
              {lang === 'hi' ? 'बंद करें' : 'Close'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'गाँव / क्षेत्र का नाम*' : 'Village / Area Name*'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={villageName}
                onChange={(e) => setVillageName(e.target.value)}
                placeholder={lang === 'hi' ? 'जैसे नगरी, सिहावा, सांकरा' : 'e.g. Nagri, Sankra, Gattasilli'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi'
                  ? 'नगरी डिलीवरी सेंटर से दूरी (किमी में)*'
                  : 'Distance from Nagri Delivery Centre (in km)*'}
              </label>
              <input
                type="number"
                required
                min={0.1}
                max={100}
                step="0.5"
                value={distanceKm}
                onChange={(e) => handleDistanceChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-bold text-[#092558] dark:text-slate-200">
                  {lang === 'hi' ? 'डिलीवरी चार्ज (₹)*' : 'Delivery Charge (₹)*'}
                </label>
                <button
                  type="button"
                  onClick={handleApplyDefaultRate}
                  className="text-[11px] font-bold text-[#1685E8] dark:text-[#60A5FA] hover:underline cursor-pointer"
                >
                  {lang === 'hi' ? 'डिफ़ॉल्ट दर लगाएँ' : 'Use default rate'}
                </button>
              </div>
              <input
                type="number"
                required
                min={0}
                max={10000}
                step="1"
                value={deliveryCharge}
                onChange={(e) => {
                  setChargeManuallyEdited(true);
                  setDeliveryCharge(e.target.value);
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white tabular-nums outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'स्थिति (Status)*' : 'Status*'}
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DeliveryAreaStatus)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm font-bold text-[#092558] dark:text-white outline-none focus:border-[#092558] dark:focus:border-[#D4A44A]"
              >
                <option value="pending">{lang === 'hi' ? 'Pending (लंबित)' : 'Pending'}</option>
                <option value="active">{lang === 'hi' ? 'Active (सक्रिय)' : 'Active'}</option>
                <option value="inactive">{lang === 'hi' ? 'Inactive (निष्क्रिय)' : 'Inactive'}</option>
                <option value="rejected">{lang === 'hi' ? 'Rejected (अस्वीकृत)' : 'Rejected'}</option>
              </select>
            </div>
          </div>

          {status === 'rejected' && (
            <div>
              <label className="block text-xs font-bold text-[#092558] dark:text-slate-200 mb-1">
                {lang === 'hi' ? 'अस्वीकृति कारण (वैकल्पिक)' : 'Rejection Reason (Optional)'}
              </label>
              <input
                type="text"
                maxLength={240}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder={
                  lang === 'hi'
                    ? 'जैसे सेवा सीमा से बाहर'
                    : 'e.g. Outside current delivery radius'
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
              />
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className="px-4 py-2.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] text-xs sm:text-sm font-bold text-[#092558] dark:text-slate-200 hover:bg-[#F2EAE0] dark:hover:bg-[#1E2B45] cursor-pointer disabled:opacity-50"
            >
              {lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-full bg-[#0A2558] dark:bg-[#1B3261] border border-transparent dark:border-[#D4A44A] hover:bg-[#081d47] text-white font-display font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-60"
            >
              {saving
                ? lang === 'hi'
                  ? 'सेव हो रहा है...'
                  : 'Saving...'
                : lang === 'hi'
                ? 'सेव करें'
                : 'Save'}
            </button>
          </div>
        </form>
      )}

      {feedback && (
        <div
          className={`px-4 py-3 rounded-[16px] border text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800/60 text-red-800 dark:text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', en: 'All', hi: 'सभी' },
              { id: 'active', en: 'Active', hi: 'सक्रिय' },
              { id: 'pending', en: 'Pending', hi: 'लंबित' },
              { id: 'inactive', en: 'Inactive', hi: 'निष्क्रिय' },
              { id: 'rejected', en: 'Rejected', hi: 'अस्वीकृत' },
            ] as Array<{ id: StatusFilter; en: string; hi: string }>
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0A2558] dark:bg-[#1B3261] text-white border border-transparent dark:border-[#D4A44A]'
                    : 'bg-[#FAF6EF] dark:bg-[#182235] text-[#092558] dark:text-slate-200 border border-[#EAE4D8] dark:border-[#22304A]'
                }`}
              >
                <span>{lang === 'hi' ? tab.hi : tab.en}</span>
                <span className="tabular-nums opacity-80">({statusCounts[tab.id]})</span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-500 dark:text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              lang === 'hi'
                ? 'गाँव या क्षेत्र के नाम से खोजें...'
                : 'Search village or area name...'
            }
            className="w-full pl-9 pr-3 py-2 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#0C1322] text-sm text-[#092558] dark:text-white outline-none"
          />
        </div>
      </div>

      {/* Areas List */}
      {deliveryAreasLoading ? (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
          {lang === 'hi' ? 'डिलीवरी क्षेत्र लोड हो रहे हैं...' : 'Loading delivery areas...'}
        </div>
      ) : filteredAreas.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-8 text-center text-sm text-slate-500 dark:text-[#94A3B8]">
          {lang === 'hi'
            ? 'इस फ़िल्टर में कोई डिलीवरी क्षेत्र नहीं मिला।'
            : 'No delivery areas match this filter.'}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredAreas.map((area) => {
            const meta = STATUS_META[area.status];
            const isBusy = busyId === area.areaId;
            const confirmingDelete = confirmDeleteId === area.areaId;

            return (
              <div
                key={area.areaId}
                className="bg-white dark:bg-[#131C2E] border border-[#EAE4D8] dark:border-[#22304A] rounded-[20px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-display font-extrabold text-sm sm:text-base text-[#092558] dark:text-white">
                      {area.name}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.badgeClass}`}
                    >
                      {lang === 'hi' ? meta.labelHi : meta.labelEn}
                    </span>
                    {area.isDefault && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FAF6EF] dark:bg-[#1A1916] border border-[#FFD9AE] dark:border-[#63502A] text-[#092558] dark:text-[#FFBF24]">
                        {lang === 'hi' ? 'डिफ़ॉल्ट केंद्र' : 'Default Hub'}
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-600 dark:text-[#94A3B8] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span>
                      {lang === 'hi' ? 'दूरी:' : 'Distance:'}{' '}
                      <strong className="text-[#092558] dark:text-slate-200">
                        {area.distanceKm} km
                      </strong>
                    </span>
                    <span>
                      {lang === 'hi' ? 'डिलीवरी चार्ज:' : 'Delivery Charge:'}{' '}
                      <strong className="text-[#092558] dark:text-slate-200">
                        {area.deliveryCharge === 0 ? 'FREE (₹0)' : `₹${area.deliveryCharge}`}
                      </strong>
                    </span>
                  </div>

                  {area.status === 'rejected' && area.rejectionReason && (
                    <p className="text-[11px] text-red-700 dark:text-red-300">
                      {lang === 'hi' ? 'कारण:' : 'Reason:'} {area.rejectionReason}
                    </p>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {area.status === 'pending' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickStatus(area, 'active')}
                      className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'स्वीकृत करें' : 'Approve & Activate'}</span>
                    </button>
                  )}

                  {(area.status === 'pending' || area.status === 'active') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickStatus(area, 'rejected')}
                      className="px-3 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-red-950/30 hover:bg-red-50 dark:hover:bg-red-950/60 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'अस्वीकृत' : 'Reject'}</span>
                    </button>
                  )}

                  {area.status === 'active' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickStatus(area, 'inactive')}
                      className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <PowerOff className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'निष्क्रिय करें' : 'Deactivate'}</span>
                    </button>
                  )}

                  {(area.status === 'inactive' || area.status === 'rejected') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleQuickStatus(area, 'active')}
                      className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'पुनः सक्रिय करें' : 'Reactivate'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => openEditForm(area)}
                    className="px-3 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] bg-[#FAF6EF] dark:bg-[#182235] hover:bg-[#F2EAE0] text-[#092558] dark:text-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{lang === 'hi' ? 'संपादित' : 'Edit'}</span>
                  </button>

                  {confirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(area)}
                        className="px-3 py-1.5 rounded-full bg-red-700 hover:bg-red-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        {lang === 'hi' ? 'पक्का हटाएँ' : 'Confirm Delete'}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-full border border-[#EAE4D8] dark:border-[#22304A] text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        {lang === 'hi' ? 'नहीं' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setConfirmDeleteId(area.areaId)}
                      className="px-3 py-1.5 rounded-full border border-red-200 dark:border-red-800/60 bg-white dark:bg-red-950/30 hover:bg-red-50 text-red-700 dark:text-red-300 text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{lang === 'hi' ? 'हटाएँ' : 'Delete'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
