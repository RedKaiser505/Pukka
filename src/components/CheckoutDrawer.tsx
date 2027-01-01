import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import type {
  Listing,
  OrderQuoteResult,
  OrderRecord,
  PaymentMethod,
  ShippingAddress,
  UserAccount,
} from '../types/marketplace';
import {
  calculateOrderQuote,
  formatINR,
  isValidPhone,
  isValidPinCode,
} from '../lib/pricing';

interface CheckoutDrawerProps {
  open: boolean;
  listing: Listing | null;
  agreedPriceInr: number;
  currentUser: UserAccount;
  onClose: () => void;
  onConfirmOrder: (payload: {
    listing: Listing;
    itemPriceInr: number;
    quote: OrderQuoteResult;
    paymentMethod: PaymentMethod;
    shippingAddress: ShippingAddress;
  }) => OrderRecord;
  onTrackOrder: (orderId: string) => void;
}

const PAYMENT_METHODS: { id: PaymentMethod; label: string; sub: string }[] = [
  { id: 'UPI', label: 'UPI (GPay / PhonePe / BHIM)', sub: 'Zero gateway fee · Instant escrow lock' },
  { id: 'Card', label: 'Credit / Debit Card', sub: 'Visa, Mastercard, RuPay · 3DS simulated' },
  { id: 'Net Banking', label: 'Net Banking', sub: 'HDFC, ICICI, SBI, Axis & 40+ banks' },
  { id: 'COD', label: 'Cash on Delivery', sub: 'Pay small advance online to confirm pickup' },
];

export function CheckoutDrawer({
  open,
  listing,
  agreedPriceInr,
  currentUser,
  onClose,
  onConfirmOrder,
  onTrackOrder,
}: CheckoutDrawerProps) {
  const [step, setStep] = useState<'address' | 'payment' | 'confirmed'>('address');
  const [fullName, setFullName] = useState(currentUser.name);
  const [phone, setPhone] = useState(currentUser.phone);
  const [addressLine1, setAddressLine1] = useState(currentUser.addressLine1);
  const [city, setCity] = useState(currentUser.city);
  const [stateName, setStateName] = useState(currentUser.state);
  const [pinCode, setPinCode] = useState(currentUser.pinCode);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [upiHandle, setUpiHandle] = useState(currentUser.upiId || 'buyer@okhdfcbank');
  const [error, setError] = useState('');
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [serverQuote, setServerQuote] = useState<OrderQuoteResult | null>(null);

  useEffect(() => {
    if (open) {
      setStep('address');
      setError('');
      setCreatedOrder(null);
      setFullName(currentUser.name);
      setPhone(currentUser.phone);
      setAddressLine1(currentUser.addressLine1);
      setCity(currentUser.city);
      setStateName(currentUser.state);
      setPinCode(currentUser.pinCode);
    }
  }, [open, currentUser]);

  const localQuote = useMemo(() => {
    if (!listing) return null;
    return calculateOrderQuote({
      itemPriceInr: agreedPriceInr,
      weightGrams: listing.weightGrams,
      pinCode,
      paymentMethod,
    });
  }, [listing, agreedPriceInr, pinCode, paymentMethod]);

  useEffect(() => {
    if (!open || !listing) return;
    const ctrl = new AbortController();
    fetch('/api/orders/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemPriceInr: agreedPriceInr,
        weightGrams: listing.weightGrams,
        pinCode,
        paymentMethod,
      }),
      signal: ctrl.signal,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setServerQuote(data as OrderQuoteResult);
      })
      .catch(() => setServerQuote(null));
    return () => ctrl.abort();
  }, [open, listing, agreedPriceInr, pinCode, paymentMethod]);

  if (!open || !listing || !localQuote) return null;
  const quote = serverQuote || localQuote;

  const handleNextToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (fullName.trim().length < 2 || !addressLine1.trim()) {
      setError('Enter recipient name and complete street address.');
      return;
    }
    if (!isValidPhone(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isValidPinCode(pinCode)) {
      setError('Enter a valid 6-digit Indian pin code.');
      return;
    }
    setStep('payment');
  };

  const handlePayEscrow = () => {
    setError('');
    if (paymentMethod === 'UPI' && !upiHandle.includes('@')) {
      setError('Enter a valid UPI ID (e.g. name@okicici).');
      return;
    }
    const order = onConfirmOrder({
      listing,
      itemPriceInr: agreedPriceInr,
      quote,
      paymentMethod,
      shippingAddress: {
        fullName: fullName.trim(),
        phone: phone.replace(/\D/g, '').slice(-10),
        addressLine1: addressLine1.trim(),
        city: city.trim(),
        state: stateName.trim(),
        pinCode: pinCode.trim(),
      },
    });
    setCreatedOrder(order);
    setStep('confirmed');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Simulated escrow checkout"
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white dark:bg-[#111827] shadow-2xl animate-soft-reveal">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              {step === 'confirmed' ? 'Escrow Funded & Confirmed' : 'Escrow Checkout'}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              Simulated payment flow · Zero real funds charged
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="rounded-md p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Item Mini Summary */}
          <div className="flex items-center justify-between gap-4 border-b border-[#F1F5F9] dark:border-[#1E293B] pb-4">
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {listing.brand} · {listing.condition} · Serial {listing.specs.serialMasked}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {listing.title}
              </p>
            </div>
            <p className="font-mono text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums shrink-0">
              {formatINR(agreedPriceInr)}
            </p>
          </div>

          {step === 'address' && (
            <form id="checkout-address-form" onSubmit={handleNextToPayment} className="space-y-3.5">
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">1. Delivery Address</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#CBD5E1] mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#CBD5E1] mb-1">Mobile (+91)</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#475569] dark:text-[#CBD5E1] mb-1">Street Address</label>
                <input
                  type="text"
                  value={addressLine1}
                  onChange={(e) => setAddressLine1(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#CBD5E1] mb-1">City</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#CBD5E1] mb-1">State</label>
                  <input
                    type="text"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#475569] dark:text-[#CBD5E1] mb-1">Pin Code</label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pinCode}
                    onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    required
                  />
                </div>
              </div>
            </form>
          )}

          {step === 'payment' && (
            <div className="space-y-4">
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">2. Select Payment Method</p>
              <div className="space-y-2">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`flex w-full items-start justify-between rounded-lg border p-3.5 text-left transition-colors ${
                      paymentMethod === pm.id
                        ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#F0FDFA] dark:bg-[#042F2E]/60'
                        : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{pm.label}</p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{pm.sub}</p>
                    </div>
                    <span
                      className={`mt-1 h-4 w-4 rounded-full border-2 ${
                        paymentMethod === pm.id
                          ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#0F766E]'
                          : 'border-[#CBD5E1] dark:border-[#475569]'
                      }`}
                    />
                  </button>
                ))}
              </div>

              {paymentMethod === 'UPI' && (
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    UPI ID for Escrow Lock
                  </label>
                  <input
                    type="text"
                    value={upiHandle}
                    onChange={(e) => setUpiHandle(e.target.value)}
                    placeholder="yourname@okhdfcbank"
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              )}

              {paymentMethod === 'COD' && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-200">
                  Cash on Delivery requires a refundable{' '}
                  <strong className="font-mono tabular-nums">
                    {formatINR(quote.codAdvanceInr)}
                  </strong>{' '}
                  escrow advance now; the remaining{' '}
                  <strong className="font-mono tabular-nums">
                    {formatINR(quote.totalInr - quote.codAdvanceInr)}
                  </strong>{' '}
                  is collected at doorstep delivery.
                </div>
              )}
            </div>
          )}

          {step === 'confirmed' && createdOrder && (
            <div className="space-y-4 text-center py-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#F0FDFA] dark:bg-[#042F2E]/60 text-[#0F766E] dark:text-[#2DD4BF]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <p className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Order {createdOrder.orderNumber}
                </p>
                <p className="mt-1 text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {formatINR(createdOrder.totalInr)} is safely held in Pukka Escrow until{' '}
                  {quote.hubName} verifies your device.
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] p-4 text-left text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">Payment Method</span>
                  <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{createdOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">Escrow Status</span>
                  <span className="font-semibold text-[#0F766E] dark:text-[#2DD4BF]">Funds Locked (Protected)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B] dark:text-[#94A3B8]">Next Step</span>
                  <span className="text-[#0F172A] dark:text-[#F1F5F9]">Seller generates 4×6 pickup label</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onTrackOrder(createdOrder.id);
                }}
                className="w-full rounded-lg bg-[#0F766E] py-3 text-sm font-semibold text-white hover:bg-[#115E59]"
              >
                Track Order &amp; View Receipt
              </button>
            </div>
          )}

          {/* Authoritative Breakdown (always visible before confirmation) */}
          {step !== 'confirmed' && (
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] p-4 space-y-2 text-xs">
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>Device Price</span>
                <span className="font-mono tabular-nums">{formatINR(quote.itemPriceInr)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>Hub Verification &amp; Escrow Fee</span>
                <span className="font-mono tabular-nums">{formatINR(quote.escrowFeeInr)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>Insured Pan-India Shipping</span>
                <span className="font-mono tabular-nums">{formatINR(quote.shippingFeeInr)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>GST (18% on platform fee)</span>
                <span className="font-mono tabular-nums">{formatINR(quote.gstInr)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] dark:border-[#1E293B] pt-2 text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                <span>Total Escrow Amount</span>
                <span className="font-mono tabular-nums">{formatINR(quote.totalInr)}</span>
              </div>
              <p className="flex items-center gap-1.5 pt-1 text-[11px] text-[#0F766E] dark:text-[#2DD4BF]">
                <ShieldCheck className="h-3.5 w-3.5" />
                100% refund if physical hub inspection fails.
              </p>
            </div>
          )}

          {error && (
            <p className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </p>
          )}
        </div>

        {/* Footer */}
        {step !== 'confirmed' && (
          <div className="flex items-center justify-between gap-3 border-t border-[#E2E8F0] dark:border-[#1E293B] px-6 py-4">
            {step === 'payment' ? (
              <>
                <button
                  type="button"
                  onClick={() => setStep('address')}
                  className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-4 py-2.5 text-sm font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handlePayEscrow}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
                >
                  <Lock className="h-4 w-4" />
                  {paymentMethod === 'COD'
                    ? `Lock ${formatINR(quote.codAdvanceInr)} Advance`
                    : `Fund Escrow · ${formatINR(quote.totalInr)}`}
                </button>
              </>
            ) : (
              <button
                type="submit"
                form="checkout-address-form"
                className="w-full rounded-lg bg-[#0F172A] dark:bg-[#F1F5F9] py-2.5 text-sm font-semibold text-white dark:text-[#0F172A] hover:bg-[#1E293B] dark:hover:bg-white transition-colors"
              >
                Continue to Payment
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
