import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type {
  AccessoryOption,
  ConditionGrade,
  ElectronicsCategory,
  Listing,
  ListingFormat,
  PriceValidationResult,
  UserAccount,
  WarrantyStatus,
} from '../types/marketplace';
import {
  BATTERY_REQUIRED_CATEGORIES,
  CONDITION_GRADES,
  DEFAULT_WEIGHT_BY_CATEGORY,
  ELECTRONICS_CATEGORIES,
  formatINR,
  isValidPinCode,
  maskSerial,
  validateDevicePrice,
} from '../lib/pricing';

interface ListDeviceModalProps {
  open: boolean;
  currentUser: UserAccount;
  onClose: () => void;
  onCreateListing: (listing: Listing) => void;
}

const ACCESSORY_OPTIONS: AccessoryOption[] = [
  'Original Box',
  'Charger / Cable',
  'Original Invoice',
  'Case / Cover',
  'Extra Strap / Tips',
  'Carry Bag',
];

export function ListDeviceModal({
  open,
  currentUser,
  onClose,
  onCreateListing,
}: ListDeviceModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Device & Specs
  const [category, setCategory] = useState<ElectronicsCategory>('Smartphones');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [title, setTitle] = useState('');
  const [keySpec, setKeySpec] = useState('');
  const [ageMonths, setAgeMonths] = useState('8');
  const [warrantyStatus, setWarrantyStatus] = useState<WarrantyStatus>('Under Brand Warranty');
  const [batteryHealthPct, setBatteryHealthPct] = useState('92');
  const [hasOriginalBill, setHasOriginalBill] = useState(true);
  const [accessories, setAccessories] = useState<AccessoryOption[]>([
    'Original Box',
    'Charger / Cable',
    'Original Invoice',
  ]);

  // Step 2: Condition & Serial
  const [condition, setCondition] = useState<ConditionGrade>('Excellent');
  const [serialFull, setSerialFull] = useState('');
  const [defectsDisclosure, setDefectsDisclosure] = useState('');

  // Step 3: Pricing & Format
  const [format, setFormat] = useState<ListingFormat>('offer');
  const [mrpInr, setMrpInr] = useState('80000');
  const [priceInr, setPriceInr] = useState('52000');
  const [buyNowInr, setBuyNowInr] = useState('');
  const [auctionHours, setAuctionHours] = useState('48');
  const [serverPriceCheck, setServerPriceCheck] = useState<PriceValidationResult | null>(null);

  // Step 4: Pickup & Weight
  const [weightGrams, setWeightGrams] = useState(String(DEFAULT_WEIGHT_BY_CATEGORY.Smartphones));
  const [pickupPinCode, setPickupPinCode] = useState(currentUser.pinCode || '400050');
  const [stepError, setStepError] = useState('');

  const needsBattery = BATTERY_REQUIRED_CATEGORIES.includes(category);

  useEffect(() => {
    setWeightGrams(String(DEFAULT_WEIGHT_BY_CATEGORY[category]));
  }, [category]);

  const localPriceCheck = useMemo(
    () =>
      validateDevicePrice({
        category,
        condition,
        mrpInr: Number(mrpInr),
        priceInr: Number(priceInr),
        ageMonths: Number(ageMonths),
        format,
      }),
    [category, condition, mrpInr, priceInr, ageMonths, format]
  );

  // Sync live validation with backend Express API
  useEffect(() => {
    if (!open || step !== 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch('/api/listings/validate-price', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category,
            condition,
            mrpInr: Number(mrpInr),
            priceInr: Number(priceInr),
            ageMonths: Number(ageMonths),
            format,
          }),
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = (await res.json()) as PriceValidationResult;
          setServerPriceCheck(data);
        }
      } catch {
        setServerPriceCheck(null);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [open, step, category, condition, mrpInr, priceInr, ageMonths, format]);

  const activeCheck = serverPriceCheck || localPriceCheck;

  if (!open) return null;

  const toggleAccessory = (opt: AccessoryOption) => {
    setAccessories((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const validateCurrentStep = (): boolean => {
    setStepError('');
    if (step === 1) {
      if (brand.trim().length < 2 || model.trim().length < 2) {
        setStepError('Enter both Brand and Model name.');
        return false;
      }
      if (keySpec.trim().length < 4) {
        setStepError('Specify key hardware configuration (e.g. 256GB, 16GB RAM / 512GB SSD).');
        return false;
      }
      const age = Number(ageMonths);
      if (!Number.isFinite(age) || age < 0 || age > 120) {
        setStepError('Enter a realistic purchase age between 0 and 120 months.');
        return false;
      }
      if (needsBattery) {
        const bh = Number(batteryHealthPct);
        if (!Number.isFinite(bh) || bh < 40 || bh > 100) {
          setStepError('Battery health must be between 40% and 100% for this category.');
          return false;
        }
      }
    }
    if (step === 2) {
      const cleanedSerial = serialFull.replace(/[^a-zA-Z0-9]/g, '');
      if (cleanedSerial.length < 6) {
        setStepError('Enter at least 6 characters of the device IMEI or serial number.');
        return false;
      }
      if (defectsDisclosure.trim().length < 20) {
        setStepError(
          'Provide at least 20 characters describing screen/body condition, repairs, or confirming zero defects.'
        );
        return false;
      }
    }
    if (step === 3) {
      if (!activeCheck.allowed) {
        setStepError(activeCheck.reason);
        return false;
      }
      if (format === 'auction' && buyNowInr.trim()) {
        const bn = Number(buyNowInr);
        if (bn <= Number(priceInr)) {
          setStepError('Optional Auction Buy-Now price must be higher than the starting bid.');
          return false;
        }
        if (bn > activeCheck.maxAllowedInr) {
          setStepError(
            `Auction Buy-Now cannot exceed the fair-market cap of ${formatINR(activeCheck.maxAllowedInr)}.`
          );
          return false;
        }
      }
    }
    if (step === 4) {
      const wt = Number(weightGrams);
      if (!Number.isFinite(wt) || wt < 100 || wt > 20000) {
        setStepError('Enter package weight between 100g and 20,000g.');
        return false;
      }
      if (!isValidPinCode(pickupPinCode)) {
        setStepError('Enter a valid 6-digit Indian pickup pin code.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    if (step < 4) setStep((s) => (s + 1) as 1 | 2 | 3 | 4);
  };

  const handlePublish = () => {
    if (!validateCurrentStep()) return;
    const finalTitle =
      title.trim() || `${brand.trim()} ${model.trim()} — ${keySpec.trim()}`.slice(0, 72);
    const nowIso = new Date().toISOString();
    const numericPrice = Math.round(Number(priceInr));

    const newListing: Listing = {
      id: `lst-${Date.now()}`,
      sellerId: currentUser.id,
      sellerName: currentUser.name,
      sellerCity: currentUser.city,
      sellerState: currentUser.state,
      sellerRating: currentUser.rating,
      sellerSales: currentUser.completedSales,
      title: finalTitle,
      brand: brand.trim(),
      model: model.trim(),
      category,
      condition,
      format,
      allowOffers: format === 'offer' || format === 'fixed',
      mrpInr: Math.round(Number(mrpInr)),
      priceInr: numericPrice,
      buyNowInr: format === 'auction' && buyNowInr.trim() ? Math.round(Number(buyNowInr)) : undefined,
      currentBidInr: numericPrice,
      bidCount: 0,
      auctionEndsAt:
        format === 'auction'
          ? new Date(Date.now() + Number(auctionHours) * 3600 * 1000).toISOString()
          : undefined,
      suggestedMinInr: activeCheck.suggestedMinInr,
      suggestedMaxInr: activeCheck.suggestedMaxInr,
      priceFairness: activeCheck.priceFairness,
      specs: {
        keySpec: keySpec.trim(),
        ageMonths: Number(ageMonths),
        warrantyStatus,
        batteryHealthPct: needsBattery ? Number(batteryHealthPct) : null,
        hasOriginalBill,
        accessories,
        serialMasked: maskSerial(serialFull),
        serialFullPrivate: serialFull.trim().toUpperCase(),
        defectsDisclosure: defectsDisclosure.trim(),
      },
      weightGrams: Math.round(Number(weightGrams)),
      pickupPinCode: pickupPinCode.trim(),
      accentTone: 'teal',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onCreateListing(newListing);
    onClose();
    setStep(1);
    setBrand('');
    setModel('');
    setTitle('');
    setKeySpec('');
    setSerialFull('');
    setDefectsDisclosure('');
    setBuyNowInr('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="List an electronics device"
    >
      <div className="w-full max-w-2xl rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] shadow-xl animate-soft-reveal max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E293B] px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">List a Verified Device</h2>
            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
              Step {step} of 4 · Mandatory specs &amp; MRP fair-price guardrails enabled
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close listing wizard"
            className="rounded-md p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Progress Indicator */}
        <div className="grid grid-cols-4 border-b border-[#F1F5F9] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] px-6 py-2.5 text-[11px] font-medium">
          {[
            '1. Specs',
            '2. Condition & IMEI',
            '3. Fair Price',
            '4. Pickup',
          ].map((label, i) => {
            const idx = i + 1;
            const active = step === idx;
            const done = step > idx;
            return (
              <span
                key={label}
                className={
                  active
                    ? 'text-[#0F766E] dark:text-[#2DD4BF] font-semibold'
                    : done
                      ? 'text-[#0F172A] dark:text-[#F1F5F9]'
                      : 'text-[#94A3B8] dark:text-[#64748B]'
                }
              >
                {label}
              </span>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {step === 1 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Electronics Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ElectronicsCategory)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  >
                    {ELECTRONICS_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Brand *</label>
                  <input
                    type="text"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g. Apple, Samsung, Sony, Dell"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Exact Model *
                  </label>
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    placeholder="e.g. iPhone 15 Pro / WH-1000XM5"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Key Spec (Storage / RAM / Variant) *
                  </label>
                  <input
                    type="text"
                    value={keySpec}
                    onChange={(e) => setKeySpec(e.target.value)}
                    placeholder="e.g. 256GB · 5G Unlocked"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Listing Headline (optional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Auto-generated from brand, model & spec if left blank"
                  maxLength={72}
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Age (months) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={ageMonths}
                    onChange={(e) => setAgeMonths(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Warranty Status *
                  </label>
                  <select
                    value={warrantyStatus}
                    onChange={(e) => setWarrantyStatus(e.target.value as WarrantyStatus)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  >
                    <option value="Under Brand Warranty">Under Brand Warranty</option>
                    <option value="Extended Care Active">Extended Care Active</option>
                    <option value="Expired">Expired</option>
                  </select>
                </div>
                {needsBattery && (
                  <div>
                    <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Battery Health (%) *
                    </label>
                    <input
                      type="number"
                      min={40}
                      max={100}
                      value={batteryHealthPct}
                      onChange={(e) => setBatteryHealthPct(e.target.value)}
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                  <input
                    type="checkbox"
                    checked={hasOriginalBill}
                    onChange={(e) => setHasOriginalBill(e.target.checked)}
                    className="h-4 w-4 accent-[#0F766E]"
                  />
                  Original GST Purchase Invoice / Bill is available
                </label>

                <div>
                  <p className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-2">Included Accessories</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {ACCESSORY_OPTIONS.map((opt) => (
                      <label
                        key={opt}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] cursor-pointer hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
                      >
                        <input
                          type="checkbox"
                          checked={accessories.includes(opt)}
                          onChange={() => toggleAccessory(opt)}
                          className="h-3.5 w-3.5 accent-[#0F766E]"
                        />
                        {opt}
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-2">
                  Condition Grade *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {CONDITION_GRADES.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setCondition(g)}
                      className={`rounded-lg border px-2.5 py-2.5 text-xs font-medium text-center transition-colors ${
                        condition === g
                          ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#F0FDFA] dark:bg-[#042F2E]/60 text-[#0F766E] dark:text-[#2DD4BF]'
                          : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
                    IMEI / Serial Number *
                  </label>
                  <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
                    Shown publicly as: {maskSerial(serialFull)}
                  </span>
                </div>
                <input
                  type="text"
                  value={serialFull}
                  onChange={(e) => setSerialFull(e.target.value)}
                  placeholder="Full serial or IMEI (kept private for hub verification & invoice)"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1]">
                    Honest Condition &amp; Defect Disclosure *
                  </label>
                  <span className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {defectsDisclosure.trim().length}/20 min chars
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={defectsDisclosure}
                  onChange={(e) => setDefectsDisclosure(e.target.value)}
                  placeholder="Describe screen scratches, body scuffs, replaced parts, port/button condition, or confirm zero functional or cosmetic defects."
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-2">
                  Buying Format *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'fixed', title: 'Fixed Price', sub: 'Buy Now only' },
                      { id: 'offer', title: 'Price + Offers', sub: 'Min 60% floor' },
                      { id: 'auction', title: 'Timed Auction', sub: 'Live bidding' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFormat(opt.id)}
                      className={`rounded-lg border p-3 text-left transition-colors ${
                        format === opt.id
                          ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#F0FDFA] dark:bg-[#042F2E]/60'
                          : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        {opt.title}
                      </span>
                      <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8]">{opt.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Original Retail MRP (₹) *
                  </label>
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={mrpInr}
                    onChange={(e) => setMrpInr(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    {format === 'auction' ? 'Starting Bid (₹) *' : 'Asking Price (₹) *'}
                  </label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={priceInr}
                    onChange={(e) => setPriceInr(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              {format === 'auction' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Auction Duration
                    </label>
                    <select
                      value={auctionHours}
                      onChange={(e) => setAuctionHours(e.target.value)}
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    >
                      <option value="24">24 Hours</option>
                      <option value="48">48 Hours</option>
                      <option value="72">3 Days</option>
                      <option value="168">7 Days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                      Optional Buy-Now Price (₹)
                    </label>
                    <input
                      type="number"
                      min={500}
                      step={500}
                      value={buyNowInr}
                      onChange={(e) => setBuyNowInr(e.target.value)}
                      placeholder={`Up to ${formatINR(activeCheck.maxAllowedInr)}`}
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Live Reasonable Price Guardrail Box */}
              <div
                className={`rounded-xl border p-4 space-y-2.5 ${
                  activeCheck.allowed
                    ? 'border-[#99F6E4] dark:border-[#115E59] bg-[#F0FDFA] dark:bg-[#042F2E]/60'
                    : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2">
                    {activeCheck.allowed ? (
                      <CheckCircle2 className="h-4 w-4 text-[#0F766E] dark:text-[#2DD4BF] mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                    )}
                    <div>
                      <p
                        className={`text-xs font-semibold ${
                          activeCheck.allowed ? 'text-[#0F766E] dark:text-[#2DD4BF]' : 'text-red-700 dark:text-red-300'
                        }`}
                      >
                        {activeCheck.allowed
                          ? 'Fair-Market Price Verified'
                          : 'Price Outside Reasonable Guardrails'}
                      </p>
                      <p className="mt-0.5 text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                        {activeCheck.reason}
                      </p>
                    </div>
                  </div>
                  {activeCheck.recommendedPriceInr > 0 && !activeCheck.allowed && (
                    <button
                      type="button"
                      onClick={() => setPriceInr(String(activeCheck.recommendedPriceInr))}
                      className="rounded-md bg-[#0F172A] dark:bg-[#F1F5F9] px-2.5 py-1.5 text-[11px] font-semibold text-white dark:text-[#0F172A] whitespace-nowrap shrink-0 hover:bg-[#1E293B] dark:hover:bg-white"
                    >
                      Use {formatINR(activeCheck.recommendedPriceInr)}
                    </button>
                  )}
                </div>

                {activeCheck.suggestedMaxInr > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 dark:border-white/10 pt-2 text-[11px] font-mono text-[#475569] dark:text-[#CBD5E1] tabular-nums">
                    <span>
                      Recommended: {formatINR(activeCheck.suggestedMinInr)} –{' '}
                      {formatINR(activeCheck.suggestedMaxInr)}
                    </span>
                    <span>
                      Max cap ({activeCheck.maxAllowedPctOfMrp}% of MRP):{' '}
                      {formatINR(activeCheck.maxAllowedInr)}
                    </span>
                  </div>
                )}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Packed Weight (grams) *
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={20000}
                    step={50}
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                    Pre-filled with standard boxed weight for {category}.
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Pickup Pin Code (6 digits) *
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pickupPinCode}
                    onChange={(e) =>
                      setPickupPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] p-4 space-y-2 text-sm">
                <p className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">Listing Summary</p>
                <div className="grid grid-cols-2 gap-y-1.5 text-xs text-[#475569] dark:text-[#CBD5E1]">
                  <span>Device</span>
                  <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9] text-right">
                    {brand} {model}
                  </span>
                  <span>Condition &amp; Age</span>
                  <span className="text-right">
                    {condition} · {ageMonths}m old
                  </span>
                  <span>Serial / IMEI (public)</span>
                  <span className="font-mono text-right">{maskSerial(serialFull)}</span>
                  <span>{format === 'auction' ? 'Starting Bid' : 'Asking Price'}</span>
                  <span className="font-mono font-semibold text-[#0F766E] dark:text-[#2DD4BF] text-right tabular-nums">
                    {formatINR(Number(priceInr))} (MRP {formatINR(Number(mrpInr))})
                  </span>
                  <span>Pickup Location</span>
                  <span className="text-right font-mono tabular-nums">
                    {currentUser.city} — {pickupPinCode}
                  </span>
                </div>
              </div>
            </>
          )}

          {stepError && (
            <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {stepError}
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] dark:border-[#1E293B] px-6 py-4">
          <button
            type="button"
            onClick={() => {
              setStepError('');
              if (step > 1) setStep((s) => (s - 1) as 1 | 2 | 3 | 4);
              else onClose();
            }}
            className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-4 py-2 text-sm font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="rounded-lg bg-[#0F172A] dark:bg-[#F1F5F9] px-5 py-2 text-sm font-semibold text-white dark:text-[#0F172A] hover:bg-[#1E293B] dark:hover:bg-white"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              onClick={handlePublish}
              className="rounded-lg bg-[#0F766E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#115E59]"
            >
              Publish Verified Listing
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
