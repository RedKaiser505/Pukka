import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  FileText,
  Package,
  Search,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type {
  CourierName,
  FulfillmentStatus,
  OrderRecord,
  UserAccount,
} from '../types/marketplace';
import { formatINR } from '../lib/pricing';
import { ShippingLabelCard } from './ShippingLabelCard';

interface OrderTrackingViewProps {
  orders: OrderRecord[];
  selectedOrderId: string | null;
  currentUser: UserAccount | null;
  onSelectOrder: (orderId: string) => void;
  onGenerateLabel: (orderId: string, courier: CourierName) => Promise<void>;
  onAdvanceMilestone: (orderId: string) => void;
  onConfirmDelivery: (orderId: string) => void;
}

const STAGES: { key: FulfillmentStatus; label: string; sub: string }[] = [
  { key: 'placed', label: 'Escrow Funded', sub: 'Buyer funds locked safely' },
  { key: 'label_generated', label: 'Label Generated', sub: 'Pickup scheduled with courier' },
  { key: 'in_transit_hub', label: 'Transit to Hub', sub: 'En route for physical check' },
  { key: 'verified', label: 'Hub QC Passed', sub: 'IMEI, screen & battery verified' },
  { key: 'out_for_delivery', label: 'Out for Delivery', sub: 'Dispatched to buyer doorstep' },
  { key: 'delivered', label: 'Delivered & Released', sub: 'Escrow paid out to seller' },
];

export function OrderTrackingView({
  orders,
  selectedOrderId,
  currentUser,
  onSelectOrder,
  onGenerateLabel,
  onAdvanceMilestone,
  onConfirmDelivery,
}: OrderTrackingViewProps) {
  const [queryText, setQueryText] = useState('');
  const [selectedCourier, setSelectedCourier] = useState<CourierName>('BlueDart');
  const [labelBusy, setLabelBusy] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  const matchedOrders = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(q) ||
        (o.awbNumber && o.awbNumber.toLowerCase().includes(q)) ||
        o.title.toLowerCase().includes(q)
    );
  }, [orders, queryText]);

  const activeOrder =
    matchedOrders.find((o) => o.id === selectedOrderId) || matchedOrders[0] || null;

  const activeStageIndex = activeOrder
    ? Math.max(
        0,
        STAGES.findIndex((s) => s.key === activeOrder.fulfillmentStatus)
      )
    : 0;

  const handleLabelClick = async () => {
    if (!activeOrder) return;
    setLabelBusy(true);
    try {
      await onGenerateLabel(activeOrder.id, selectedCourier);
    } finally {
      setLabelBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8 animate-soft-reveal">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">
            Resellpur-style hub verification &amp; courier tracking
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
            Track Order &amp; Verification
          </h1>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Order ID (PK-2027-...) or AWB"
            className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] pl-10 pr-4 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
          />
        </div>
      </div>

      {/* Order Picker Strip */}
      {matchedOrders.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {matchedOrders.map((o) => {
            const isSel = activeOrder?.id === o.id;
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  onSelectOrder(o.id);
                  setShowInvoice(false);
                }}
                className={`rounded-lg border px-3.5 py-2 text-left whitespace-nowrap shrink-0 transition-colors ${
                  isSel
                    ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#F0FDFA] dark:bg-[#042F2E]/60'
                    : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                }`}
              >
                <span className="block font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  {o.orderNumber}
                </span>
                <span className="block text-[11px] text-[#64748B] dark:text-[#94A3B8] max-w-[200px] truncate">
                  {o.title}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {!activeOrder ? (
        <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-12 text-center">
          <Package className="mx-auto h-8 w-8 text-[#94A3B8] dark:text-[#64748B]" />
          <p className="mt-3 font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">No matching order</p>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            Try clearing your search or place an order from the marketplace.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left 7 Cols: Timeline + QC + Activity */}
          <div className="lg:col-span-7 space-y-6">
            {/* Order Header Card */}
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F1F5F9] dark:border-[#1E293B] pb-4">
                <div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    <span className="font-mono tabular-nums">{activeOrder.orderNumber}</span>
                    <span aria-hidden="true"> · </span>
                    <span>
                      {activeOrder.source === 'external_escrow'
                        ? 'External Escrow Deal'
                        : 'Marketplace Order'}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span>{activeOrder.paymentMethod}</span>
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    {activeOrder.title}
                  </h2>
                  <p className="mt-1 text-xs text-[#475569] dark:text-[#CBD5E1]">
                    {activeOrder.keySpec} · Serial {activeOrder.serialMasked}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                    {formatINR(activeOrder.totalInr)}
                  </p>
                  <p
                    className={`mt-0.5 text-xs font-semibold ${
                      activeOrder.escrowStatus === 'released'
                        ? 'text-[#15803D] dark:text-[#4ADE80]'
                        : 'text-[#0F766E] dark:text-[#2DD4BF]'
                    }`}
                  >
                    {activeOrder.escrowStatus === 'released'
                      ? 'Escrow Released to Seller'
                      : 'Funds Held in Escrow'}
                  </p>
                </div>
              </div>

              {/* 6-Stage Progress Stepper */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {STAGES.map((stage, idx) => {
                  const completed = idx <= activeStageIndex;
                  const current = idx === activeStageIndex;
                  return (
                    <div key={stage.key} className="flex items-start gap-2.5">
                      {completed ? (
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            current ? 'text-[#0F766E] dark:text-[#2DD4BF]' : 'text-[#15803D] dark:text-[#4ADE80]'
                          }`}
                        />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 mt-0.5 text-[#CBD5E1]" />
                      )}
                      <div>
                        <p
                          className={`text-xs font-semibold leading-tight ${
                            completed ? 'text-[#0F172A] dark:text-[#F1F5F9]' : 'text-[#94A3B8] dark:text-[#64748B]'
                          }`}
                        >
                          {stage.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug">
                          {stage.sub}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Lifecycle Controls */}
              <div className="flex flex-wrap items-center gap-3 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4">
                {activeOrder.fulfillmentStatus !== 'delivered' &&
                  activeOrder.fulfillmentStatus !== 'placed' && (
                    <button
                      type="button"
                      onClick={() => onAdvanceMilestone(activeOrder.id)}
                      className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] px-3.5 py-2 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#0F766E] dark:hover:border-[#2DD4BF] hover:bg-[#F0FDFA] dark:hover:bg-[#042F2E]/60 transition-colors"
                    >
                      Simulate Next Tracking Milestone
                    </button>
                  )}

                {activeOrder.fulfillmentStatus === 'out_for_delivery' && (
                  <button
                    type="button"
                    onClick={() => onConfirmDelivery(activeOrder.id)}
                    className="rounded-lg bg-[#0F766E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
                  >
                    Confirm Delivery &amp; Release Escrow
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowInvoice((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3.5 py-2 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {showInvoice ? 'Hide Digital Invoice' : 'View Digital Invoice'}
                </button>
              </div>
            </section>

            {/* Digital Ownership / GST Invoice */}
            {showInvoice && (
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4 text-xs animate-soft-reveal">
                <div className="flex items-start justify-between border-b border-[#E2E8F0] dark:border-[#1E293B] pb-3">
                  <div>
                    <p className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Pukka Digital Ownership Receipt
                    </p>
                    <p className="text-[#64748B] dark:text-[#94A3B8] font-mono tabular-nums">
                      Invoice #{activeOrder.orderNumber}
                    </p>
                  </div>
                  <p className="font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {new Date(activeOrder.createdAt).toLocaleDateString('en-IN', {
                      dateStyle: 'medium',
                    })}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 text-[#334155] dark:text-[#CBD5E1]">
                  <div>
                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Seller</p>
                    <p>{activeOrder.sellerName}</p>
                    <p>
                      {activeOrder.sellerCity} — {activeOrder.pickupPinCode}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Buyer</p>
                    <p>{activeOrder.shippingAddress.fullName}</p>
                    <p>
                      {activeOrder.shippingAddress.city}, {activeOrder.shippingAddress.state} —{' '}
                      {activeOrder.shippingAddress.pinCode}
                    </p>
                  </div>
                </div>

                <div className="border-t border-[#F1F5F9] dark:border-[#1E293B] pt-3 space-y-1.5 font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="font-sans text-[#64748B] dark:text-[#94A3B8]">Full IMEI / Serial</span>
                    <span className="text-[#0F172A] dark:text-[#F1F5F9]">
                      {currentUser &&
                      (currentUser.id === activeOrder.buyerId ||
                        currentUser.id === activeOrder.sellerId)
                        ? activeOrder.serialFullPrivate
                        : activeOrder.serialMasked}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-[#64748B] dark:text-[#94A3B8]">Item Price</span>
                    <span>{formatINR(activeOrder.itemPriceInr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-[#64748B] dark:text-[#94A3B8]">Verification &amp; Escrow Fee</span>
                    <span>{formatINR(activeOrder.escrowFeeInr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-[#64748B] dark:text-[#94A3B8]">Insured Courier Fee</span>
                    <span>{formatINR(activeOrder.shippingFeeInr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-sans text-[#64748B] dark:text-[#94A3B8]">GST (18% on service fee)</span>
                    <span>{formatINR(activeOrder.gstInr)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E2E8F0] dark:border-[#1E293B] pt-2 text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    <span className="font-sans">Total Paid / Locked</span>
                    <span>{formatINR(activeOrder.totalInr)}</span>
                  </div>
                </div>
              </section>
            )}

            {/* Electronics Hub QC Checklist */}
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#2DD4BF]" />
                  <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Electronics Hub Verification Checklist
                  </h3>
                </div>
                <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {activeOrder.qcChecklist.filter((c) => c.passed).length}/
                  {activeOrder.qcChecklist.length} passed
                </span>
              </div>

              <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                {activeOrder.qcChecklist.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-start justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="flex items-start gap-2.5">
                      {item.passed ? (
                        <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="h-4 w-4 text-[#CBD5E1] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{item.label}</p>
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{item.note}</p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        item.passed ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#94A3B8] dark:text-[#64748B]'
                      }`}
                    >
                      {item.passed ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
              {activeOrder.verificationNotes && (
                <p className="border-t border-[#F1F5F9] dark:border-[#1E293B] pt-3 text-xs text-[#475569] dark:text-[#CBD5E1]">
                  {activeOrder.verificationNotes}
                </p>
              )}
            </section>

            {/* Activity Log */}
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Shipment Scan History
              </h3>
              <div className="space-y-4">
                {[...activeOrder.events].reverse().map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-4 border-b border-[#F1F5F9] dark:border-[#1E293B] last:border-b-0 pb-3 last:pb-0 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{ev.title}</p>
                      <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">{ev.note}</p>
                      <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">{ev.location}</p>
                    </div>
                    <span className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap tabular-nums">
                      {new Date(ev.timestamp).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right 5 Cols: Automated Shipping Label Generator & Preview */}
          <aside className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-5">
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#0F766E] dark:text-[#2DD4BF]" />
                <h3 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Automated Shipping Label
                </h3>
              </div>

              {activeOrder.label ? (
                <ShippingLabelCard label={activeOrder.label} compact />
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-[#475569] dark:text-[#CBD5E1] leading-relaxed">
                    No shipping label has been generated for this order yet. Select a verified
                    Indian courier partner to generate a printable 4×6&quot; thermal PDF label with
                    AWB barcode and hub routing.
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1.5">
                      Select Courier Partner
                    </label>
                    <select
                      value={selectedCourier}
                      onChange={(e) => setSelectedCourier(e.target.value as CourierName)}
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    >
                      <option value="BlueDart">BlueDart Priority Air (Recommended)</option>
                      <option value="Delhivery">Delhivery Surface &amp; Air</option>
                      <option value="DTDC">DTDC Plus Electronics</option>
                      <option value="Xpressbees">Xpressbees Insured</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={labelBusy}
                    onClick={handleLabelClick}
                    className="w-full rounded-lg bg-[#0F766E] py-3 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-60 transition-colors"
                  >
                    {labelBusy ? 'Generating AWB & Label...' : 'Generate Automated 4×6 Label'}
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
