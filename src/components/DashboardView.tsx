import { useMemo, useState } from 'react';
import {
  Download,
  LogOut,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  BidRecord,
  CourierName,
  DashboardTab,
  EscrowLedgerEntry,
  Listing,
  OfferRecord,
  OrderRecord,
  UserAccount,
} from '../types/marketplace';
import { formatINR, getFairnessLabel, isValidPhone, isValidPinCode } from '../lib/pricing';
import { downloadShippingLabelPdf } from '../lib/pdfLabel';
import { ShippingLabelCard } from './ShippingLabelCard';

interface DashboardViewProps {
  currentUser: UserAccount;
  listings: Listing[];
  bids: BidRecord[];
  offers: OfferRecord[];
  orders: OrderRecord[];
  ledger: EscrowLedgerEntry[];
  watchlistIds: string[];
  onSignOut: () => void;
  onOpenListModal: () => void;
  onSelectListing: (listing: Listing) => void;
  onEndListing: (listingId: string) => void;
  onTrackOrder: (orderId: string) => void;
  onRespondOffer: (
    offerId: string,
    action: 'accept' | 'decline' | 'counter',
    counterAmountInr?: number
  ) => void;
  onConvertOfferToCheckout: (offer: OfferRecord) => void;
  onGenerateLabel: (orderId: string, courier: CourierName) => Promise<void>;
  onUpdateProfile: (updates: Partial<UserAccount>) => void;
}

const SIDEBAR_TABS: { id: DashboardTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'buying', label: 'Buying & Watchlist' },
  { id: 'selling', label: 'Selling & Listings' },
  { id: 'offers', label: 'Offers & Bids' },
  { id: 'labels', label: 'Shipping Labels' },
  { id: 'wallet', label: 'Escrow Wallet' },
  { id: 'profile', label: 'Profile & Address' },
];

export function DashboardView({
  currentUser,
  listings,
  bids,
  offers,
  orders,
  ledger,
  watchlistIds,
  onSignOut,
  onOpenListModal,
  onSelectListing,
  onEndListing,
  onTrackOrder,
  onRespondOffer,
  onConvertOfferToCheckout,
  onGenerateLabel,
  onUpdateProfile,
}: DashboardViewProps) {
  const [tab, setTab] = useState<DashboardTab>('overview');
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});
  const [activeLabelOrderId, setActiveLabelOrderId] = useState<string | null>(null);
  const [labelBusyId, setLabelBusyId] = useState<string | null>(null);

  // Profile form state
  const [pName, setPName] = useState(currentUser.name);
  const [pPhone, setPPhone] = useState(currentUser.phone);
  const [pAddress, setPAddress] = useState(currentUser.addressLine1);
  const [pCity, setPCity] = useState(currentUser.city);
  const [pState, setPState] = useState(currentUser.state);
  const [pPin, setPPin] = useState(currentUser.pinCode);
  const [pUpi, setPUpi] = useState(currentUser.upiId);
  const [profileMsg, setProfileMsg] = useState('');

  const myListings = useMemo(
    () => listings.filter((l) => l.sellerId === currentUser.id),
    [listings, currentUser.id]
  );
  const myPurchases = useMemo(
    () => orders.filter((o) => o.buyerId === currentUser.id),
    [orders, currentUser.id]
  );
  const mySales = useMemo(
    () => orders.filter((o) => o.sellerId === currentUser.id),
    [orders, currentUser.id]
  );
  const myIncomingOffers = useMemo(
    () => offers.filter((o) => o.sellerId === currentUser.id),
    [offers, currentUser.id]
  );
  const mySentOffers = useMemo(
    () => offers.filter((o) => o.buyerId === currentUser.id),
    [offers, currentUser.id]
  );
  const myWatchlist = useMemo(
    () => listings.filter((l) => watchlistIds.includes(l.id)),
    [listings, watchlistIds]
  );
  const myBids = useMemo(() => {
    const grouped = new Map<string, BidRecord>();
    bids
      .filter((b) => b.bidderId === currentUser.id)
      .forEach((b) => {
        const existing = grouped.get(b.listingId);
        if (!existing || b.amountInr > existing.amountInr) {
          grouped.set(b.listingId, b);
        }
      });
    return Array.from(grouped.values());
  }, [bids, currentUser.id]);

  const myLedger = useMemo(
    () =>
      ledger
        .filter((e) => e.userId === currentUser.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [ledger, currentUser.id]
  );

  const totalSalesInr = mySales.reduce((sum, o) => sum + o.itemPriceInr, 0);
  const heldEscrowInr = mySales
    .filter((o) => o.escrowStatus === 'held')
    .reduce((sum, o) => sum + o.itemPriceInr, 0);
  const releasedPayoutInr = myLedger
    .filter((e) => e.type === 'release' && e.status === 'settled')
    .reduce((sum, e) => sum + e.amountInr, 0);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    if (!isValidPhone(pPhone) || !isValidPinCode(pPin)) {
      setProfileMsg('Please enter a valid 10-digit Indian mobile and 6-digit pin code.');
      return;
    }
    onUpdateProfile({
      name: pName.trim() || currentUser.name,
      phone: pPhone.replace(/\D/g, '').slice(-10),
      addressLine1: pAddress.trim(),
      city: pCity.trim(),
      state: pState.trim(),
      pinCode: pPin.trim(),
      upiId: pUpi.trim(),
    });
    setProfileMsg('Profile and pickup address updated.');
  };

  const labelOrder =
    mySales.find((o) => o.id === activeLabelOrderId) ||
    mySales.find((o) => Boolean(o.label)) ||
    null;

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 animate-soft-reveal">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 space-y-6">
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 space-y-4">
            <div>
              <p className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                {currentUser.name}
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] truncate">
                {currentUser.city}, {currentUser.state} · {currentUser.email}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenListModal}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0F766E] py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
            >
              <Plus className="h-3.5 w-3.5" />
              List a New Device
            </button>
            <nav className="space-y-1 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-3">
              {SIDEBAR_TABS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    tab === item.id
                      ? 'bg-[#F0FDFA] dark:bg-[#042F2E]/60 text-[#0F766E] dark:text-[#2DD4BF]'
                      : 'text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'offers' &&
                    myIncomingOffers.filter((o) => o.status === 'pending').length > 0 && (
                      <span className="font-mono text-xs text-[#0F766E] dark:text-[#2DD4BF] tabular-nums">
                        {myIncomingOffers.filter((o) => o.status === 'pending').length}
                      </span>
                    )}
                </button>
              ))}
            </nav>
            <button
              type="button"
              onClick={onSignOut}
              className="flex w-full items-center gap-2 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-3 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-red-600 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out / Switch account
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Gross Sales</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {formatINR(totalSalesInr)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Held in Escrow</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F766E] dark:text-[#2DD4BF] tabular-nums">
                {formatINR(heldEscrowInr)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Released Payouts</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                {formatINR(releasedPayoutInr)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Active Listings</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                {myListings.filter((l) => l.status === 'active').length}
              </p>
            </div>
          </div>

          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Orders needing action */}
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Recent Orders &amp; Escrow Activity
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('labels')}
                    className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                  >
                    Manage Shipping Labels
                  </button>
                </div>

                {mySales.length === 0 && myPurchases.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                    No orders yet. Buy a verified device or list your own electronics to get started.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                        <tr>
                          <th className="py-2 pr-4">Order</th>
                          <th className="py-2 pr-4">Role</th>
                          <th className="py-2 pr-4">Stage</th>
                          <th className="py-2 pr-4 text-right">Amount</th>
                          <th className="py-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                        {[...mySales, ...myPurchases].map((o) => {
                          const isSeller = o.sellerId === currentUser.id;
                          return (
                            <tr key={`${isSeller ? 's' : 'b'}-${o.id}`} className="h-12">
                              <td className="py-2 pr-4">
                                <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9] max-w-[240px] truncate">
                                  {o.title}
                                </p>
                                <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                                  {o.orderNumber}
                                </p>
                              </td>
                              <td className="py-2 pr-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
                                {isSeller ? 'Seller' : 'Buyer'}
                              </td>
                              <td className="py-2 pr-4 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] capitalize">
                                {o.fulfillmentStatus.replace(/_/g, ' ')}
                              </td>
                              <td className="py-2 pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                                {formatINR(isSeller ? o.itemPriceInr : o.totalInr)}
                              </td>
                              <td className="py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => onTrackOrder(o.id)}
                                  className="text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline whitespace-nowrap"
                                >
                                  Track
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Quick Pending Offers */}
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                    Offers Summary
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('offers')}
                    className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                  >
                    View all offers &amp; bids
                  </button>
                </div>
                <p className="text-sm text-[#475569] dark:text-[#CBD5E1]">
                  {myIncomingOffers.filter((o) => o.status === 'pending').length} incoming seller
                  offers awaiting response · {mySentOffers.length} sent buyer offers ·{' '}
                  {myBids.length} active auction bids.
                </p>
              </section>
            </div>
          )}

          {tab === 'buying' && (
            <div className="space-y-6">
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">Your Purchases</h2>
                {myPurchases.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                    You haven&apos;t purchased any devices yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {myPurchases.map((o) => (
                      <div
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{o.title}</p>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                            <span className="font-mono tabular-nums">{o.orderNumber}</span> ·{' '}
                            {o.fulfillmentStatus.replace(/_/g, ' ')} · Escrow {o.escrowStatus}
                          </p>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="font-mono font-semibold tabular-nums">
                            {formatINR(o.totalInr)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onTrackOrder(o.id)}
                            className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
                          >
                            Track &amp; Invoice
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">Watchlist</h2>
                {myWatchlist.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">No saved devices yet.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {myWatchlist.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => onSelectListing(l)}
                        className="flex w-full items-center justify-between gap-4 py-3 text-left text-sm hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] px-2 rounded-lg"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{l.title}</p>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                            {l.condition} · {l.sellerCity} · {l.specs.keySpec}
                          </p>
                        </div>
                        <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                          {formatINR(l.format === 'auction' ? l.currentBidInr : l.priceInr)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'selling' && (
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Your Electronics Listings
                </h2>
                <button
                  type="button"
                  onClick={onOpenListModal}
                  className="rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
                >
                  + List Device
                </button>
              </div>
              {myListings.length === 0 ? (
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                  You haven&apos;t listed any electronics yet. All listings enforce fair-market MRP
                  pricing and verified specs.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      <tr>
                        <th className="py-2 pr-4">Device</th>
                        <th className="py-2 pr-4">Format</th>
                        <th className="py-2 pr-4">Price Fairness</th>
                        <th className="py-2 pr-4 text-right">Price</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                      {myListings.map((l) => (
                        <tr key={l.id} className="h-14">
                          <td className="py-2 pr-4">
                            <button
                              type="button"
                              onClick={() => onSelectListing(l)}
                              className="text-left font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#0F766E] dark:hover:text-[#2DD4BF]"
                            >
                              {l.title}
                            </button>
                            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                              {l.condition} · Serial {l.specs.serialMasked}
                            </p>
                          </td>
                          <td className="py-2 pr-4 text-xs text-[#475569] dark:text-[#CBD5E1] capitalize">
                            {l.format === 'auction'
                              ? `Auction (${l.bidCount} bids)`
                              : l.format === 'offer'
                                ? 'Price + Offers'
                                : 'Fixed'}
                          </td>
                          <td className="py-2 pr-4 text-xs text-[#15803D] dark:text-[#4ADE80] font-medium">
                            {getFairnessLabel(l.priceFairness)}
                          </td>
                          <td className="py-2 pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                            {formatINR(l.format === 'auction' ? l.currentBidInr : l.priceInr)}
                          </td>
                          <td className="py-2 pr-4 text-xs capitalize text-[#475569] dark:text-[#CBD5E1]">
                            {l.status}
                          </td>
                          <td className="py-2 text-right">
                            {l.status === 'active' && (
                              <button
                                type="button"
                                onClick={() => onEndListing(l.id)}
                                aria-label="End listing"
                                className="inline-flex items-center gap-1 text-xs text-[#64748B] dark:text-[#94A3B8] hover:text-red-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                End
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === 'offers' && (
            <div className="space-y-6">
              {/* Incoming Seller Offers */}
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Incoming Offers on Your Devices
                </h2>
                {myIncomingOffers.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">No incoming offers yet.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {myIncomingOffers.map((off) => (
                      <div key={off.id} className="py-4 space-y-2.5 text-sm">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{off.listingTitle}</p>
                            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                              From {off.buyerName} · Asking{' '}
                              <span className="font-mono tabular-nums">
                                {formatINR(off.listingPriceInr)}
                              </span>{' '}
                              · Status: <span className="capitalize font-medium">{off.status}</span>
                            </p>
                            {off.message && (
                              <p className="mt-1 text-xs text-[#475569] dark:text-[#CBD5E1]">&ldquo;{off.message}&rdquo;</p>
                            )}
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <p className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                              {formatINR(off.amountInr)}
                            </p>
                            {off.counterAmountInr && (
                              <p className="text-xs text-[#0F766E] dark:text-[#2DD4BF]">
                                Countered {formatINR(off.counterAmountInr)}
                              </p>
                            )}
                          </div>
                        </div>

                        {off.status === 'pending' && (
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onRespondOffer(off.id, 'accept')}
                              className="rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                            >
                              Accept Offer
                            </button>
                            <input
                              type="number"
                              placeholder="Counter ₹"
                              value={counterDrafts[off.id] ?? ''}
                              onChange={(e) =>
                                setCounterDrafts((prev) => ({
                                  ...prev,
                                  [off.id]: e.target.value,
                                }))
                              }
                              className="w-28 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const amt = Number(counterDrafts[off.id]);
                                if (amt > off.amountInr && amt < off.listingPriceInr) {
                                  onRespondOffer(off.id, 'counter', Math.round(amt));
                                }
                              }}
                              className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
                            >
                              Counter
                            </button>
                            <button
                              type="button"
                              onClick={() => onRespondOffer(off.id, 'decline')}
                              className="rounded-lg px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                            >
                              Decline
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Sent Buyer Offers */}
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">Your Sent Offers</h2>
                {mySentOffers.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">You haven&apos;t sent any offers yet.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {mySentOffers.map((off) => (
                      <div
                        key={off.id}
                        className="flex flex-wrap items-center justify-between gap-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{off.listingTitle}</p>
                          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] capitalize">
                            Seller: {off.sellerName} · Offer{' '}
                            <span className="font-mono tabular-nums">
                              {formatINR(off.amountInr)}
                            </span>{' '}
                            · {off.status}
                          </p>
                        </div>
                        {(off.status === 'accepted' || off.status === 'countered') && (
                          <button
                            type="button"
                            onClick={() => onConvertOfferToCheckout(off)}
                            className="rounded-lg bg-[#0F766E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#115E59]"
                          >
                            Checkout at{' '}
                            {formatINR(off.counterAmountInr ?? off.amountInr)}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* My Bids */}
              <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Your Auction Bids
                </h2>
                {myBids.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">You haven&apos;t placed any bids yet.</p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {myBids.map((bid) => {
                      const lst = listings.find((l) => l.id === bid.listingId);
                      const winning = lst?.highestBidderId === currentUser.id;
                      return (
                        <div
                          key={bid.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                              {lst?.title || 'Auction Listing'}
                            </p>
                            <p
                              className={`text-xs font-medium ${
                                winning ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#B91C1C] dark:text-[#F87171]'
                              }`}
                            >
                              {winning ? 'Winning Bid' : 'Outbid — raise your bid'}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-mono font-semibold tabular-nums">
                              {formatINR(bid.amountInr)}
                            </span>
                            {lst && (
                              <button
                                type="button"
                                onClick={() => onSelectListing(lst)}
                                className="text-xs font-semibold text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
                              >
                                Open Auction
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'labels' && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
              <section className="xl:col-span-6 rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Orders to Ship &amp; Labels
                </h2>
                {mySales.length === 0 ? (
                  <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                    No seller orders yet. Once a buyer pays into escrow, generate a printable 4×6&quot;
                    courier label here.
                  </p>
                ) : (
                  <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                    {mySales.map((order) => (
                      <div key={order.id} className="py-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{order.title}</p>
                            <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {order.orderNumber} · To {order.shippingAddress.city} (
                              {order.shippingAddress.pinCode})
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums">
                            {formatINR(order.itemPriceInr)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {order.label ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setActiveLabelOrderId(order.id)}
                                className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] px-3 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#0F766E] dark:hover:border-[#2DD4BF]"
                              >
                                Preview Label
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadShippingLabelPdf(order.label!)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F766E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59]"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Download PDF
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={labelBusyId === order.id}
                              onClick={async () => {
                                setLabelBusyId(order.id);
                                try {
                                  await onGenerateLabel(order.id, 'BlueDart');
                                  setActiveLabelOrderId(order.id);
                                } finally {
                                  setLabelBusyId(null);
                                }
                              }}
                              className="rounded-lg bg-[#0F766E] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#115E59] disabled:opacity-60"
                            >
                              {labelBusyId === order.id
                                ? 'Generating...'
                                : 'Generate 4×6 Shipping Label'}
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <div className="xl:col-span-6">
                {labelOrder?.label ? (
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5">
                    <ShippingLabelCard label={labelOrder.label} compact />
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-10 text-center text-sm text-[#64748B] dark:text-[#94A3B8]">
                    Select or generate a shipping label to preview and download the printable 4×6&quot;
                    PDF.
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'wallet' && (
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  Escrow Ledger &amp; Payouts
                </h2>
                <span className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Payout UPI: {currentUser.upiId || 'Not set'}
                </span>
              </div>
              {myLedger.length === 0 ? (
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">No escrow transactions yet.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E2E8F0] dark:border-[#1E293B] text-xs font-medium text-[#64748B] dark:text-[#94A3B8]">
                      <tr>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Order / Item</th>
                        <th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Status</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                      {myLedger.map((entry) => (
                        <tr key={entry.id} className="h-12">
                          <td className="py-2 pr-4 font-mono text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums whitespace-nowrap">
                            {new Date(entry.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </td>
                          <td className="py-2 pr-4">
                            <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate max-w-[240px]">
                              {entry.title}
                            </p>
                            <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {entry.orderNumber}
                            </p>
                          </td>
                          <td className="py-2 pr-4 text-xs capitalize text-[#475569] dark:text-[#CBD5E1]">
                            {entry.type}
                          </td>
                          <td
                            className={`py-2 pr-4 text-xs font-medium capitalize ${
                              entry.status === 'settled'
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : 'text-[#0F766E] dark:text-[#2DD4BF]'
                            }`}
                          >
                            {entry.status}
                          </td>
                          <td className="py-2 text-right font-mono text-xs font-semibold tabular-nums">
                            {formatINR(entry.amountInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4 max-w-xl"
            >
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Profile, Pickup Address &amp; Payout UPI
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">Full Name</label>
                  <input
                    type="text"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                    Mobile (+91)
                  </label>
                  <input
                    type="tel"
                    value={pPhone}
                    onChange={(e) => setPPhone(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Default Pickup / Delivery Address
                </label>
                <input
                  type="text"
                  value={pAddress}
                  onChange={(e) => setPAddress(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  value={pCity}
                  onChange={(e) => setPCity(e.target.value)}
                  placeholder="City"
                  className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  value={pState}
                  onChange={(e) => setPState(e.target.value)}
                  placeholder="State"
                  className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                />
                <input
                  type="text"
                  maxLength={6}
                  value={pPin}
                  onChange={(e) => setPPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Pin Code"
                  className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-[#CBD5E1] mb-1">
                  Payout UPI ID
                </label>
                <input
                  type="text"
                  value={pUpi}
                  onChange={(e) => setPUpi(e.target.value)}
                  placeholder="yourname@okhdfcbank"
                  className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3 py-2 font-mono text-sm text-[#0F172A] dark:text-[#F1F5F9]"
                />
              </div>
              {profileMsg && (
                <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">{profileMsg}</p>
              )}
              <button
                type="submit"
                className="rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59]"
              >
                Save Changes
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
