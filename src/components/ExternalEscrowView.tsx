import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import type {
  ConditionGrade,
  ElectronicsCategory,
  OrderRecord,
  PaymentMethod,
  UserAccount,
} from '../types/marketplace';
import {
  CONDITION_GRADES,
  DEFAULT_WEIGHT_BY_CATEGORY,
  ELECTRONICS_CATEGORIES,
  calculateOrderQuote,
  formatINR,
  isValidPhone,
  isValidPinCode,
  maskSerial,
  validateDevicePrice,
} from '../lib/pricing';

interface ExternalEscrowViewProps {
  currentUser: UserAccount | null;
  onRequireAuth: () => void;
  onCreateEscrowOrder: (order: OrderRecord) => void;
  onTrackOrder: (orderId: string) => void;
}

export function ExternalEscrowView({
  currentUser,
  onRequireAuth,
  onCreateEscrowOrder,
  onTrackOrder,
}: ExternalEscrowViewProps) {
  const [title, setTitle] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<ElectronicsCategory>('Smartphones');
  const [condition, setCondition] = useState<ConditionGrade>('Excellent');
  const [mrpInr, setMrpInr] = useState('75000');
  const [agreedPriceInr, setAgreedPriceInr] = useState('45000');
  const [ageMonths, setAgeMonths] = useState('10');
  const [serialFull, setSerialFull] = useState('');
  const [counterpartyName, setCounterpartyName] = useState('');
  const [sellerPinCode, setSellerPinCode] = useState('400050');
  const [buyerPhone, setBuyerPhone] = useState(currentUser?.phone || '9845123490');
  const [buyerAddress, setBuyerAddress] = useState(currentUser?.addressLine1 || '');
  const [buyerCity, setBuyerCity] = useState(currentUser?.city || 'Bengaluru');
  const [buyerState, setBuyerState] = useState(currentUser?.state || 'Karnataka');
  const [buyerPinCode, setBuyerPinCode] = useState(currentUser?.pinCode || '560038');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [error, setError] = useState('');

  const priceCheck = useMemo(
    () =>
      validateDevicePrice({
        category,
        condition,
        mrpInr: Number(mrpInr),
        priceInr: Number(agreedPriceInr),
        ageMonths: Number(ageMonths),
        format: 'fixed',
      }),
    [category, condition, mrpInr, agreedPriceInr, ageMonths]
  );

  const quote = useMemo(
    () =>
      calculateOrderQuote({
        itemPriceInr: Number(agreedPriceInr) || 0,
        weightGrams: DEFAULT_WEIGHT_BY_CATEGORY[category],
        pinCode: buyerPinCode,
        paymentMethod,
      }),
    [agreedPriceInr, category, buyerPinCode, paymentMethod]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (title.trim().length < 5 || brand.trim().length < 2) {
      setError('Enter the electronics brand and a descriptive device title.');
      return;
    }
    if (serialFull.replace(/[^a-zA-Z0-9]/g, '').length < 6) {
      setError('Enter at least 6 characters of the IMEI/Serial for hub verification.');
      return;
    }
    if (!priceCheck.allowed) {
      setError(priceCheck.reason);
      return;
    }
    if (!counterpartyName.trim() || !isValidPinCode(sellerPinCode)) {
      setError('Enter the seller name and a valid 6-digit pickup pin code.');
      return;
    }
    if (!isValidPhone(buyerPhone) || !buyerAddress.trim() || !isValidPinCode(buyerPinCode)) {
      setError('Enter valid buyer phone, delivery address, and 6-digit pin code.');
      return;
    }

    const orderNumber = `PK-2027-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const nowIso = new Date().toISOString();
    const order: OrderRecord = {
      id: `ord-${Date.now()}`,
      orderNumber,
      source: 'external_escrow',
      title: title.trim(),
      brand: brand.trim(),
      category,
      keySpec: `${condition} · ${ageMonths}m old · External Escrow`,
      serialMasked: maskSerial(serialFull),
      serialFullPrivate: serialFull.trim().toUpperCase(),
      buyerId: currentUser.id,
      buyerName: currentUser.name,
      sellerId: 'usr-external-seller',
      sellerName: counterpartyName.trim(),
      sellerCity: 'Pickup Pin ' + sellerPinCode.trim(),
      pickupPinCode: sellerPinCode.trim(),
      weightGrams: DEFAULT_WEIGHT_BY_CATEGORY[category],
      itemPriceInr: quote.itemPriceInr,
      escrowFeeInr: quote.escrowFeeInr,
      shippingFeeInr: quote.shippingFeeInr,
      gstInr: quote.gstInr,
      totalInr: quote.totalInr,
      codAdvanceInr: quote.codAdvanceInr,
      paymentMethod,
      escrowStatus: 'held',
      fulfillmentStatus: 'placed',
      shippingAddress: {
        fullName: currentUser.name,
        phone: buyerPhone.replace(/\D/g, '').slice(-10),
        addressLine1: buyerAddress.trim(),
        city: buyerCity.trim(),
        state: buyerState.trim(),
        pinCode: buyerPinCode.trim(),
      },
      qcChecklist: [
        { label: 'Serial / IMEI Match', passed: false, note: 'Pending hub arrival.' },
        { label: 'Physical Condition Grade', passed: false, note: 'Pending hub arrival.' },
        { label: 'Battery & Charging Check', passed: false, note: 'Pending hub arrival.' },
        { label: 'Display, Camera & Audio Test', passed: false, note: 'Pending hub arrival.' },
        { label: 'Account Lock / FRP Cleared', passed: false, note: 'Pending hub arrival.' },
      ],
      events: [
        {
          id: `ev-${Date.now()}`,
          stage: 'placed',
          title: 'External Escrow Deal Funded',
          location: `Online (${paymentMethod} Escrow)`,
          note: `${formatINR(quote.totalInr)} locked safely. Seller pickup scheduled from ${sellerPinCode}.`,
          timestamp: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    onCreateEscrowOrder(order);
    onTrackOrder(order.id);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 animate-soft-reveal">
      <div className="max-w-2xl space-y-2">
        <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">Resellpur-style off-platform protection</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
          Protect an external electronics deal
        </h1>
        <p className="text-sm sm:text-base text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
          Found a phone, laptop, or camera on OLX, Reddit, or WhatsApp? Lock the agreed payment in
          Pukka Escrow. We coordinate pickup, verify the IMEI &amp; hardware at our hub, and release
          payout only after inspection.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            Deal &amp; Device Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Brand *</label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Apple, OnePlus, Sony"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Category *</label>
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
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
              Exact Device Title &amp; Variant *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. OnePlus 12 (16GB / 512GB) Flowy Emerald"
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Condition</label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as ConditionGrade)}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-2.5 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              >
                {CONDITION_GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Age (mo)</label>
              <input
                type="number"
                min={0}
                max={120}
                value={ageMonths}
                onChange={(e) => setAgeMonths(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">MRP (₹)</label>
              <input
                type="number"
                min={1000}
                value={mrpInr}
                onChange={(e) => setMrpInr(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Agreed (₹)</label>
              <input
                type="number"
                min={500}
                value={agreedPriceInr}
                onChange={(e) => setAgreedPriceInr(e.target.value)}
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
          </div>

          <div
            className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs ${
              priceCheck.allowed
                ? 'border-[#99F6E4] dark:border-[#115E59] bg-[#F0FDFA] dark:bg-[#042F2E]/60 text-[#0F766E] dark:text-[#2DD4BF]'
                : 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
            }`}
          >
            {priceCheck.allowed ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <span>{priceCheck.reason}</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                Device IMEI / Serial *
              </label>
              <input
                type="text"
                value={serialFull}
                onChange={(e) => setSerialFull(e.target.value)}
                placeholder="Matched at verification hub"
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                Seller Name &amp; Pickup Pin *
              </label>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={counterpartyName}
                  onChange={(e) => setCounterpartyName(e.target.value)}
                  placeholder="Seller name"
                  className="col-span-2 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  required
                />
                <input
                  type="text"
                  maxLength={6}
                  value={sellerPinCode}
                  onChange={(e) =>
                    setSellerPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="400050"
                  className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  required
                />
              </div>
            </div>
          </div>

          <div className="border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4 space-y-3">
            <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Your Delivery Address</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={buyerAddress}
                onChange={(e) => setBuyerAddress(e.target.value)}
                placeholder="Flat, building, street area"
                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
              <input
                type="tel"
                value={buyerPhone}
                onChange={(e) => setBuyerPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                value={buyerCity}
                onChange={(e) => setBuyerCity(e.target.value)}
                placeholder="City"
                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
              <input
                type="text"
                value={buyerState}
                onChange={(e) => setBuyerState(e.target.value)}
                placeholder="State"
                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
              <input
                type="text"
                maxLength={6}
                value={buyerPinCode}
                onChange={(e) => setBuyerPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Pin Code"
                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="UPI">UPI (Instant Escrow Lock)</option>
              <option value="Card">Credit / Debit Card</option>
              <option value="Net Banking">Net Banking</option>
            </select>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full rounded-lg bg-[#0F766E] py-3 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
          >
            Lock {formatINR(quote.totalInr)} in Pukka Escrow
          </button>
        </form>

        {/* Right Summary Column */}
        <aside className="lg:col-span-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#0F766E] dark:text-[#2DD4BF]" />
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              How External Escrow Works
            </h2>
          </div>

          <ol className="space-y-3 text-sm text-[#475569] dark:text-[#CBD5E1]">
            <li>
              <strong className="text-[#0F172A] dark:text-[#F1F5F9]">1. Lock funds safely</strong> — Buyer deposits the
              agreed price in Pukka Escrow. Seller never ships unpaid.
            </li>
            <li>
              <strong className="text-[#0F172A] dark:text-[#F1F5F9]">2. Automated pickup label</strong> — Pukka issues a
              4×6&quot; courier AWB label to collect the parcel from the seller&apos;s doorstep.
            </li>
            <li>
              <strong className="text-[#0F172A] dark:text-[#F1F5F9]">3. Physical hub verification</strong> — Engineers
              verify IMEI/serial, display, battery, camera, and account lock removal.
            </li>
            <li>
              <strong className="text-[#0F172A] dark:text-[#F1F5F9]">4. Insured delivery &amp; payout</strong> — Once
              delivered, escrow releases to the seller&apos;s UPI/bank.
            </li>
          </ol>

          <div className="border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4 space-y-2 text-xs">
            <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
              <span>Agreed Device Price</span>
              <span className="font-mono tabular-nums">{formatINR(quote.itemPriceInr)}</span>
            </div>
            <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
              <span>Verification &amp; Escrow Fee</span>
              <span className="font-mono tabular-nums">{formatINR(quote.escrowFeeInr)}</span>
            </div>
            <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
              <span>Insured Doorstep Logistics</span>
              <span className="font-mono tabular-nums">{formatINR(quote.shippingFeeInr)}</span>
            </div>
            <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
              <span>GST (18% on service fee)</span>
              <span className="font-mono tabular-nums">{formatINR(quote.gstInr)}</span>
            </div>
            <div className="flex justify-between border-t border-[#E2E8F0] dark:border-[#1E293B] pt-2 text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              <span>Total Escrow Deposit</span>
              <span className="font-mono tabular-nums">{formatINR(quote.totalInr)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
