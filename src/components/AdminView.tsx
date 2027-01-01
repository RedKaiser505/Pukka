import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type {
  AdminTab,
  EscrowStatus,
  Listing,
  OrderRecord,
  QcCheckItem,
  UserAccount,
} from '../types/marketplace';
import { formatINR, getFairnessLabel } from '../lib/pricing';

interface AdminViewProps {
  currentUser: UserAccount;
  users: UserAccount[];
  listings: Listing[];
  orders: OrderRecord[];
  onSelectListing: (listing: Listing) => void;
  onTrackOrder: (orderId: string) => void;
  onModerateListing: (listingId: string, status: 'active' | 'ended') => void;
  onSubmitQcDecision: (
    orderId: string,
    decision: 'approve' | 'reject',
    checklist: QcCheckItem[],
    notes: string
  ) => void;
  onForceEscrowAction: (orderId: string, action: 'release' | 'refund') => void;
  onToggleVerifySeller: (userId: string) => void;
  onToggleUserRole: (userId: string) => void;
}

const ADMIN_TABS: { id: AdminTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'qc', label: 'Hub QC Queue' },
  { id: 'orders', label: 'Orders & Escrow' },
  { id: 'listings', label: 'Listings & Pricing' },
  { id: 'users', label: 'Users & Roles' },
];

export function AdminView({
  currentUser,
  users,
  listings,
  orders,
  onSelectListing,
  onTrackOrder,
  onModerateListing,
  onSubmitQcDecision,
  onForceEscrowAction,
  onToggleVerifySeller,
  onToggleUserRole,
}: AdminViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [orderFilter, setOrderFilter] = useState<'all' | EscrowStatus>('all');
  const [listingQuery, setListingQuery] = useState('');
  const [orderQuery, setOrderQuery] = useState('');

  // QC editor state
  const pendingQcOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.escrowStatus === 'held' &&
          o.fulfillmentStatus !== 'delivered' &&
          o.fulfillmentStatus !== 'cancelled'
      ),
    [orders]
  );
  const [selectedQcId, setSelectedQcId] = useState<string | null>(
    pendingQcOrders[0]?.id ?? null
  );
  const [qcDrafts, setQcDrafts] = useState<Record<string, QcCheckItem[]>>({});
  const [qcNotes, setQcNotes] = useState<Record<string, string>>({});

  const activeQcOrder =
    pendingQcOrders.find((o) => o.id === selectedQcId) || pendingQcOrders[0] || null;
  const activeChecklist = activeQcOrder
    ? qcDrafts[activeQcOrder.id] ?? activeQcOrder.qcChecklist
    : [];
  const activeNotes = activeQcOrder
    ? qcNotes[activeQcOrder.id] ?? activeQcOrder.verificationNotes ?? ''
    : '';

  // Metrics
  const totalGmv = orders
    .filter((o) => o.escrowStatus !== 'refunded')
    .reduce((sum, o) => sum + o.itemPriceInr, 0);
  const escrowHeld = orders
    .filter((o) => o.escrowStatus === 'held')
    .reduce((sum, o) => sum + o.totalInr, 0);
  const feeRevenue = orders
    .filter((o) => o.escrowStatus !== 'refunded')
    .reduce((sum, o) => sum + o.escrowFeeInr, 0);
  const activeListingsCount = listings.filter((l) => l.status === 'active').length;
  const awaitingQcCount = orders.filter(
    (o) =>
      o.escrowStatus === 'held' &&
      ['placed', 'label_generated', 'in_transit_hub'].includes(o.fulfillmentStatus)
  ).length;
  const nearCapListings = listings.filter(
    (l) => l.status === 'active' && l.priceFairness === 'near_cap'
  );

  const filteredOrders = useMemo(() => {
    const q = orderQuery.trim().toLowerCase();
    return orders
      .filter((o) => (orderFilter === 'all' ? true : o.escrowStatus === orderFilter))
      .filter((o) => {
        if (!q) return true;
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.title.toLowerCase().includes(q) ||
          o.buyerName.toLowerCase().includes(q) ||
          o.sellerName.toLowerCase().includes(q) ||
          (o.awbNumber && o.awbNumber.toLowerCase().includes(q))
        );
      });
  }, [orders, orderFilter, orderQuery]);

  const filteredListings = useMemo(() => {
    const q = listingQuery.trim().toLowerCase();
    if (!q) return listings;
    return listings.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.brand.toLowerCase().includes(q) ||
        l.sellerName.toLowerCase().includes(q) ||
        l.category.toLowerCase().includes(q)
    );
  }, [listings, listingQuery]);

  const handleToggleQcItem = (orderId: string, idx: number) => {
    const base = qcDrafts[orderId] ?? activeQcOrder?.qcChecklist ?? [];
    const next = base.map((item, i) =>
      i === idx
        ? {
            ...item,
            passed: !item.passed,
            note: !item.passed ? 'Passed inspector check.' : 'Flagged / pending check.',
          }
        : item
    );
    setQcDrafts((prev) => ({ ...prev, [orderId]: next }));
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 animate-soft-reveal">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] dark:border-[#1E293B] pb-5">
        <div>
          <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">
            Operations &amp; Verification Console
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
            Pukka Admin Panel
          </h1>
        </div>
        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
          Signed in as <strong className="text-[#0F172A] dark:text-[#F1F5F9]">{currentUser.name}</strong> · Admin
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3">
          <nav className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-3 space-y-1">
            {ADMIN_TABS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#F0FDFA] dark:bg-[#042F2E]/60 text-[#0F766E] dark:text-[#2DD4BF]'
                      : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'qc' && awaitingQcCount > 0 && (
                    <span className="font-mono text-xs text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                      {awaitingQcCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Platform GMV</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {formatINR(totalGmv)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Escrow Pool Held</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F766E] dark:text-[#2DD4BF] tabular-nums">
                {formatINR(escrowHeld)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Verification Fees</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                {formatINR(feeRevenue)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Awaiting Hub QC</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                {awaitingQcCount}
              </p>
            </div>
          </div>

          {tab === 'overview' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Orders Requiring Verification
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('qc')}
                    className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                  >
                    Open Hub QC Queue
                  </button>
                </div>

                {pendingQcOrders.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">All escrow orders are settled.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                        <tr>
                          <th className="py-2 pr-4">Order</th>
                          <th className="py-2 pr-4">Buyer / Seller</th>
                          <th className="py-2 pr-4">Stage</th>
                          <th className="py-2 pr-4 text-right">Escrow</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                        {pendingQcOrders.slice(0, 6).map((o) => (
                          <tr key={o.id} className="h-12">
                            <td className="py-2 pr-4">
                              <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9] max-w-[200px] truncate">
                                {o.title}
                              </p>
                              <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                                {o.orderNumber}
                              </p>
                            </td>
                            <td className="py-2 pr-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
                              {o.buyerName} · {o.sellerName}
                            </td>
                            <td className="py-2 pr-4 text-xs capitalize text-[#0F172A] dark:text-[#F1F5F9]">
                              {o.fulfillmentStatus.replace(/_/g, ' ')}
                            </td>
                            <td className="py-2 pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                              {formatINR(o.totalInr)}
                            </td>
                            <td className="py-2 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedQcId(o.id);
                                  setTab('qc');
                                }}
                                className="text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Marketplace Snapshot
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab('listings')}
                      className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                    >
                      Moderate
                    </button>
                  </div>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94A3B8]">Active electronics listings</dt>
                      <dd className="font-mono font-semibold tabular-nums">{activeListingsCount}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94A3B8]">Listings near MRP ceiling</dt>
                      <dd className="font-mono font-semibold text-[#B45309] dark:text-[#FBBF24] tabular-nums">
                        {nearCapListings.length}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B] dark:text-[#94A3B8]">Registered accounts</dt>
                      <dd className="font-mono font-semibold tabular-nums">{users.length}</dd>
                    </div>
                  </dl>
                </section>

                <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                      Pricing &amp; Trust Policy
                    </h3>
                    <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#2DD4BF]" />
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569] dark:text-[#CBD5E1]">
                    All active listings have passed MRP depreciation checks (Brand New 98%, Open
                    Box 90%, Excellent 82%, Good 72%, Fair 58% max cap). Offers enforce a 60% floor
                    against lowballing.
                  </p>
                </section>
              </div>
            </div>
          )}

          {tab === 'qc' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <section className="xl:col-span-5 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 space-y-3">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Active Escrow Orders ({pendingQcOrders.length})
                </h2>
                {pendingQcOrders.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">No orders pending hub QC.</p>
                ) : (
                  <div className="space-y-2">
                    {pendingQcOrders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSelectedQcId(o.id)}
                        className={`w-full rounded-lg border p-3 text-left transition-colors ${
                          activeQcOrder?.id === o.id
                            ? 'border-[#0F766E] dark:border-[#2DD4BF] bg-[#F0FDFA] dark:bg-[#042F2E]/60'
                            : 'border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                            {o.orderNumber}
                          </span>
                          <span className="text-[11px] capitalize text-[#64748B] dark:text-[#94A3B8]">
                            {o.fulfillmentStatus.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                          {o.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          Serial {o.serialFullPrivate} · {formatINR(o.itemPriceInr)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="xl:col-span-7 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-5">
                {!activeQcOrder ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8] py-8 text-center">
                    Select an order from the queue to perform physical electronics verification.
                  </p>
                ) : (
                  <>
                    <div className="border-b border-[#F1F5F9] dark:border-[#1E293B] pb-4 flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {activeQcOrder.orderNumber} · Serial {activeQcOrder.serialFullPrivate}
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                          {activeQcOrder.title}
                        </h3>
                        <p className="text-xs text-[#475569] dark:text-[#CBD5E1]">
                          Seller: {activeQcOrder.sellerName} ({activeQcOrder.sellerCity}) · Buyer:{' '}
                          {activeQcOrder.buyerName}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onTrackOrder(activeQcOrder.id)}
                        className="text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                      >
                        Open Tracker
                      </button>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                        Toggle Physical Inspection Checks
                      </p>
                      <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B] rounded-lg border border-[#E2E8F0] dark:border-[#1E293B]">
                        {activeChecklist.map((item, idx) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => handleToggleQcItem(activeQcOrder.id, idx)}
                            className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
                          >
                            <div className="flex items-center gap-2.5">
                              {item.passed ? (
                                <CheckCircle2 className="h-4 w-4 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
                              ) : (
                                <Circle className="h-4 w-4 text-[#CBD5E1] shrink-0" />
                              )}
                              <div>
                                <p className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">{item.label}</p>
                                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{item.note}</p>
                              </div>
                            </div>
                            <span
                              className={`text-xs font-medium ${
                                item.passed ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#64748B] dark:text-[#94A3B8]'
                              }`}
                            >
                              {item.passed ? 'Pass' : 'Pending'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                        Hub Inspector Notes
                      </label>
                      <textarea
                        rows={3}
                        value={activeNotes}
                        onChange={(e) =>
                          setQcNotes((prev) => ({
                            ...prev,
                            [activeQcOrder.id]: e.target.value,
                          }))
                        }
                        placeholder="Record IMEI check result, cosmetic wear confirmation, or reason for rejection..."
                        className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          const approvedList = activeChecklist.map((c) => ({
                            ...c,
                            passed: true,
                            note: c.passed ? c.note : 'Verified at hub.',
                          }));
                          onSubmitQcDecision(
                            activeQcOrder.id,
                            'approve',
                            approvedList,
                            activeNotes.trim() ||
                              'Passed all physical electronics checks. Cleared for final delivery.'
                          );
                        }}
                        className="rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
                      >
                        Approve Hub QC
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSubmitQcDecision(
                            activeQcOrder.id,
                            'reject',
                            activeChecklist,
                            activeNotes.trim() ||
                              'Failed physical hub verification. Full escrow refund initiated to buyer.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 px-4 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/70"
                      >
                        <ShieldAlert className="h-4 w-4" />
                        Fail QC &amp; Refund Buyer
                      </button>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}

          {tab === 'orders' && (
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] p-1">
                  {(['all', 'held', 'released', 'refunded'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderFilter(st)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                        orderFilter === st
                          ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B] dark:text-[#94A3B8]" />
                  <input
                    type="search"
                    value={orderQuery}
                    onChange={(e) => setOrderQuery(e.target.value)}
                    placeholder="Order ID, AWB, user..."
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] pl-9 pr-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                    <tr>
                      <th className="py-2 pr-4">Order</th>
                      <th className="py-2 pr-4">Parties</th>
                      <th className="py-2 pr-4">Escrow</th>
                      <th className="py-2 pr-4 text-right">Total</th>
                      <th className="py-2 text-right">Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {filteredOrders.map((o) => (
                      <tr key={o.id} className="h-14">
                        <td className="py-2 pr-4">
                          <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9] max-w-[200px] truncate">
                            {o.title}
                          </p>
                          <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                            {o.orderNumber} {o.awbNumber ? `· ${o.awbNumber}` : ''}
                          </p>
                        </td>
                        <td className="py-2 pr-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
                          <p>B: {o.buyerName}</p>
                          <p>S: {o.sellerName}</p>
                        </td>
                        <td className="py-2 pr-4 text-xs">
                          <span
                            className={`font-semibold capitalize ${
                              o.escrowStatus === 'released'
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : o.escrowStatus === 'refunded'
                                  ? 'text-[#B91C1C] dark:text-[#F87171]'
                                  : 'text-[#0F766E] dark:text-[#2DD4BF]'
                            }`}
                          >
                            {o.escrowStatus}
                          </span>
                          <p className="text-[11px] capitalize text-[#64748B] dark:text-[#94A3B8]">
                            {o.fulfillmentStatus.replace(/_/g, ' ')}
                          </p>
                        </td>
                        <td className="py-2 pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                          {formatINR(o.totalInr)}
                        </td>
                        <td className="py-2 text-right whitespace-nowrap space-x-2">
                          {o.escrowStatus === 'held' && (
                            <>
                              <button
                                type="button"
                                onClick={() => onForceEscrowAction(o.id, 'release')}
                                className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] hover:underline"
                              >
                                Release
                              </button>
                              <button
                                type="button"
                                onClick={() => onForceEscrowAction(o.id, 'refund')}
                                className="text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                              >
                                Refund
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onTrackOrder(o.id)}
                            className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'listings' && (
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Listings &amp; Fair-Price Moderation ({filteredListings.length})
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B] dark:text-[#94A3B8]" />
                  <input
                    type="search"
                    value={listingQuery}
                    onChange={(e) => setListingQuery(e.target.value)}
                    placeholder="Device, brand, seller..."
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] pl-9 pr-3 py-1.5 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                    <tr>
                      <th className="py-2 pr-4">Device</th>
                      <th className="py-2 pr-4">Seller</th>
                      <th className="py-2 pr-4 text-right">Price / MRP</th>
                      <th className="py-2 pr-4">Fairness</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {filteredListings.map((l) => {
                      const activePrice = l.format === 'auction' ? l.currentBidInr : l.priceInr;
                      return (
                        <tr key={l.id} className="h-14">
                          <td className="py-2 pr-4">
                            <button
                              type="button"
                              onClick={() => onSelectListing(l)}
                              className="text-left font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#0F766E] dark:hover:text-[#2DD4BF] max-w-[210px] truncate block"
                            >
                              {l.title}
                            </button>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {l.category} · {l.condition} · {l.specs.serialMasked}
                            </p>
                          </td>
                          <td className="py-2 pr-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
                            {l.sellerName}
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{l.sellerCity}</p>
                          </td>
                          <td className="py-2 pr-4 text-right font-mono text-xs tabular-nums">
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {formatINR(activePrice)}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] line-through">
                              {formatINR(l.mrpInr)}
                            </p>
                          </td>
                          <td
                            className={`py-2 pr-4 text-xs font-medium ${
                              l.priceFairness === 'great'
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : l.priceFairness === 'near_cap'
                                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                                  : 'text-[#0F766E] dark:text-[#2DD4BF]'
                            }`}
                          >
                            {getFairnessLabel(l.priceFairness)}
                          </td>
                          <td className="py-2 pr-4 text-xs capitalize text-[#475569] dark:text-[#CBD5E1]">
                            {l.status}
                          </td>
                          <td className="py-2 text-right whitespace-nowrap">
                            {l.status === 'active' ? (
                              <button
                                type="button"
                                onClick={() => onModerateListing(l.id, 'ended')}
                                className="text-xs font-semibold text-[#B91C1C] dark:text-[#F87171] hover:underline"
                              >
                                Delist
                              </button>
                            ) : l.status === 'ended' ? (
                              <button
                                type="button"
                                onClick={() => onModerateListing(l.id, 'active')}
                                className="text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                              >
                                Restore
                              </button>
                            ) : (
                              <span className="text-xs text-[#94A3B8] dark:text-[#64748B]">Sold</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === 'users' && (
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Registered Users &amp; Permissions ({users.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                    <tr>
                      <th className="py-2 pr-4">User</th>
                      <th className="py-2 pr-4">Location</th>
                      <th className="py-2 pr-4">Role</th>
                      <th className="py-2 pr-4">Seller Trust</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {users.map((u) => {
                      const isSelf = u.id === currentUser.id;
                      const isAdmin = u.role === 'admin';
                      return (
                        <tr key={u.id} className="h-14">
                          <td className="py-2 pr-4">
                            <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                              {u.name} {isSelf && <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">(you)</span>}
                            </p>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{u.email}</p>
                          </td>
                          <td className="py-2 pr-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
                            {u.city}, {u.state}
                            <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {u.pinCode}
                            </p>
                          </td>
                          <td className="py-2 pr-4 text-xs font-semibold capitalize">
                            <span className={isAdmin ? 'text-[#0F766E] dark:text-[#2DD4BF]' : 'text-[#475569] dark:text-[#CBD5E1]'}>
                              {isAdmin ? 'Admin' : 'Member'}
                            </span>
                          </td>
                          <td className="py-2 pr-4 text-xs">
                            <span
                              className={
                                u.verifiedSeller
                                  ? 'text-[#15803D] dark:text-[#4ADE80] font-medium'
                                  : 'text-[#64748B] dark:text-[#94A3B8]'
                              }
                            >
                              {u.verifiedSeller ? 'Verified' : 'Unverified'}
                            </span>
                            <span className="text-[#94A3B8] dark:text-[#64748B]"> · {u.completedSales} sales</span>
                          </td>
                          <td className="py-2 text-right whitespace-nowrap space-x-3">
                            <button
                              type="button"
                              onClick={() => onToggleVerifySeller(u.id)}
                              className="text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                            >
                              {u.verifiedSeller ? 'Unverify' : 'Verify'}
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => onToggleUserRole(u.id)}
                                className="text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
                              >
                                {isAdmin ? 'Remove Admin' : 'Make Admin'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </main>
      </div>
    </div>
  );
}
