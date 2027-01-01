import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type { BidRecord, Listing, UserAccount } from '../types/marketplace';
import {
  calculateOrderQuote,
  formatCountdown,
  formatINR,
  getFairnessLabel,
  getMinOfferFloor,
  getNextBidMinimum,
} from '../lib/pricing';
import { DeviceImage } from './DeviceImage';

interface ProductDetailViewProps {
  listing: Listing;
  bids: BidRecord[];
  currentUser: UserAccount | null;
  isWatched: boolean;
  onBack: () => void;
  onToggleWatchlist: (listingId: string) => void;
  onBuyNow: (listing: Listing, overridePriceInr?: number) => void;
  onPlaceBid: (listingId: string, amountInr: number) => void;
  onMakeOffer: (listingId: string, amountInr: number, message: string) => void;
  onRequireAuth: () => void;
}

export function ProductDetailView({
  listing,
  bids,
  currentUser,
  isWatched,
  onBack,
  onToggleWatchlist,
  onBuyNow,
  onPlaceBid,
  onMakeOffer,
  onRequireAuth,
}: ProductDetailViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const nextMinBid = getNextBidMinimum(listing.currentBidInr);
  const [bidAmount, setBidAmount] = useState(String(nextMinBid));
  const [bidError, setBidError] = useState('');

  const [showOfferForm, setShowOfferForm] = useState(false);
  const minOffer = getMinOfferFloor(listing.priceInr);
  const [offerAmount, setOfferAmount] = useState(
    String(Math.round((listing.priceInr * 0.9) / 100) * 100)
  );
  const [offerMessage, setOfferMessage] = useState('');
  const [offerError, setOfferError] = useState('');

  useEffect(() => {
    setBidAmount(String(getNextBidMinimum(listing.currentBidInr)));
  }, [listing.currentBidInr]);

  useEffect(() => {
    if (listing.format !== 'auction') return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [listing.format]);

  const sortedBids = useMemo(
    () =>
      [...bids]
        .filter((b) => b.listingId === listing.id)
        .sort((a, b) => b.amountInr - a.amountInr),
    [bids, listing.id]
  );

  const countdown = formatCountdown(listing.auctionEndsAt, nowMs);
  const displayPrice =
    listing.format === 'auction' ? listing.currentBidInr : listing.priceInr;
  const quote = useMemo(
    () =>
      calculateOrderQuote({
        itemPriceInr:
          listing.format === 'auction' && listing.buyNowInr
            ? listing.buyNowInr
            : displayPrice,
        weightGrams: listing.weightGrams,
        pinCode: currentUser?.pinCode || '560038',
        paymentMethod: 'UPI',
      }),
    [displayPrice, listing.buyNowInr, listing.format, listing.weightGrams, currentUser?.pinCode]
  );

  const isSeller = currentUser?.id === listing.sellerId;
  const isHighestBidder = currentUser?.id === listing.highestBidderId;

  // Position markers for MRP benchmark bar (0% -> 100% of MRP)
  const pricePct = Math.min(100, Math.max(4, Math.round((displayPrice / listing.mrpInr) * 100)));
  const fairMinPct = Math.min(100, Math.round((listing.suggestedMinInr / listing.mrpInr) * 100));
  const fairMaxPct = Math.min(100, Math.round((listing.suggestedMaxInr / listing.mrpInr) * 100));

  const handleBidSubmit = (amount: number) => {
    setBidError('');
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (isSeller) {
      setBidError('You cannot bid on your own listing.');
      return;
    }
    if (countdown.ended) {
      setBidError('This auction has already ended.');
      return;
    }
    if (!Number.isFinite(amount) || amount < nextMinBid) {
      setBidError(`Minimum valid bid is ${formatINR(nextMinBid)}.`);
      return;
    }
    onPlaceBid(listing.id, Math.round(amount));
  };

  const handleOfferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOfferError('');
    if (!currentUser) {
      onRequireAuth();
      return;
    }
    if (isSeller) {
      setOfferError('You cannot make an offer on your own device.');
      return;
    }
    const amt = Number(offerAmount);
    if (!Number.isFinite(amt) || amt < minOffer) {
      setOfferError(
        `Offer must be at least ${formatINR(minOffer)} (60% of asking price) to keep negotiations fair.`
      );
      return;
    }
    if (amt >= listing.priceInr) {
      setOfferError('Offer must be lower than the asking price. Use Buy Now instead.');
      return;
    }
    onMakeOffer(listing.id, Math.round(amt), offerMessage.trim());
    setShowOfferForm(false);
    setOfferMessage('');
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 animate-soft-reveal">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9] transition-colors"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Image + Specs + MRP Benchmark */}
        <div className="lg:col-span-7 space-y-8">
          <div className="overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F1F5F9] dark:bg-[#1E293B] aspect-[4/3]">
            <DeviceImage
              src={listing.imageUrl}
              alt={listing.title}
              brand={listing.brand}
              model={listing.model}
              category={listing.category}
              accentTone={listing.accentTone}
            />
          </div>

          {/* Fair-Market MRP Price Benchmark */}
          <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                Price vs. Original MRP Benchmark
              </h2>
              <span className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
                {getFairnessLabel(listing.priceFairness)} ·{' '}
                {Math.round(((listing.mrpInr - displayPrice) / listing.mrpInr) * 100)}% below MRP
              </span>
            </div>

            <div className="relative pt-6 pb-2">
              <div className="relative h-2.5 w-full rounded-full bg-[#F1F5F9] dark:bg-[#1E293B]">
                {/* Suggested Fair Range Band */}
                <div
                  className="absolute top-0 h-2.5 rounded-full bg-[#0F766E]/25 dark:bg-[#2DD4BF]/30"
                  style={{
                    left: `${fairMinPct}%`,
                    width: `${Math.max(4, fairMaxPct - fairMinPct)}%`,
                  }}
                />
                {/* Current listing price marker */}
                <div
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#0F766E] shadow"
                  style={{ left: `${pricePct}%` }}
                />
              </div>
              <div
                className="absolute top-0 -translate-x-1/2 font-mono text-[11px] font-semibold text-[#0F766E] dark:text-[#2DD4BF] whitespace-nowrap tabular-nums"
                style={{ left: `${Math.min(88, Math.max(12, pricePct))}%` }}
              >
                {formatINR(displayPrice)}
              </div>
              <div className="mt-3 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8] font-mono tabular-nums">
                <span>₹0</span>
                <span>
                  Suggested range: {formatINR(listing.suggestedMinInr)} –{' '}
                  {formatINR(listing.suggestedMaxInr)}
                </span>
                <span>MRP {formatINR(listing.mrpInr)}</span>
              </div>
            </div>
          </section>

          {/* Mandatory Electronics Spec Sheet */}
          <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-5">
            <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
              Verified Device Specifications
            </h2>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4 text-sm">
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Brand &amp; Model</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {listing.brand} {listing.model}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Key Configuration</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">{listing.specs.keySpec}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Condition Grade</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">{listing.condition}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Device Age</dt>
                <dd className="mt-0.5 font-mono text-[13px] font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  {listing.specs.ageMonths} months
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Warranty Status</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {listing.specs.warrantyStatus}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Original Bill / GST</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {listing.specs.hasOriginalBill ? 'Available (Included)' : 'Not Available'}
                </dd>
              </div>
              {listing.specs.batteryHealthPct !== null && (
                <div>
                  <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Battery Health</dt>
                  <dd className="mt-0.5 font-mono text-[13px] font-semibold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                    {listing.specs.batteryHealthPct}%
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">IMEI / Serial (Masked)</dt>
                <dd className="mt-0.5 font-mono text-[13px] font-medium text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                  {listing.specs.serialMasked}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#64748B] dark:text-[#94A3B8]">Ships From</dt>
                <dd className="mt-0.5 font-medium text-[#0F172A] dark:text-[#F1F5F9]">
                  {listing.sellerCity} ({listing.pickupPinCode})
                </dd>
              </div>
            </dl>

            <div className="border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-2">Seller&apos;s Honest Condition Disclosure</p>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                {listing.specs.defectsDisclosure}
              </p>
            </div>

            <div className="border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4">
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mb-2.5">Included Accessories</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#0F172A] dark:text-[#F1F5F9]">
                {listing.specs.accessories.map((acc) => (
                  <span key={acc} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
                    {acc}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Auction Bid History */}
          {listing.format === 'auction' && (
            <section className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">Bid History</h2>
                <span className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  {sortedBids.length} {sortedBids.length === 1 ? 'bid' : 'bids'}
                </span>
              </div>
              {sortedBids.length === 0 ? (
                <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">
                  No bids yet. Place the opening bid at {formatINR(nextMinBid)}.
                </p>
              ) : (
                <div className="divide-y divide-[#F1F5F9] dark:divide-[#1E293B]">
                  {sortedBids.map((bid, idx) => (
                    <div
                      key={bid.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <div>
                        <span className="font-medium text-[#0F172A] dark:text-[#F1F5F9]">{bid.bidderName}</span>
                        {idx === 0 && (
                          <span className="ml-2 text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">
                            Leading
                          </span>
                        )}
                        <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                          {new Date(bid.createdAt).toLocaleString('en-IN', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                        {formatINR(bid.amountInr)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Sticky Purchase / Bid Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  {listing.category} · {listing.condition} ·{' '}
                  {listing.format === 'auction'
                    ? 'Timed Auction'
                    : listing.format === 'offer'
                      ? 'Fixed Price & Offers'
                      : 'Fixed Price'}
                </p>
                <h1 className="mt-1 font-display text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9] leading-tight">
                  {listing.title}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => onToggleWatchlist(listing.id)}
                aria-label={isWatched ? 'Remove from watchlist' : 'Save to watchlist'}
                className={`rounded-lg border p-2 transition-colors shrink-0 ${
                  isWatched
                    ? 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400'
                    : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Heart className={`h-4 w-4 ${isWatched ? 'fill-red-600' : ''}`} />
              </button>
            </div>

            {/* Pricing Block */}
            <div className="border-y border-[#F1F5F9] dark:border-[#1E293B] py-4">
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    {listing.format === 'auction' ? 'Current Highest Bid' : 'Verified Asking Price'}
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                    {formatINR(displayPrice)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-xs text-[#64748B] dark:text-[#94A3B8] line-through tabular-nums">
                    MRP {formatINR(listing.mrpInr)}
                  </p>
                  {listing.format === 'auction' && (
                    <p
                      className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                        countdown.urgent ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-[#0F172A] dark:text-[#F1F5F9]'
                      }`}
                    >
                      {countdown.label} left
                    </p>
                  )}
                </div>
              </div>
              {listing.format === 'auction' && isHighestBidder && (
                <p className="mt-2 text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                  You are currently the highest bidder.
                </p>
              )}
            </div>

            {/* Action Area */}
            {listing.status !== 'active' ? (
              <div className="rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] px-4 py-3 text-center text-sm font-medium text-[#475569] dark:text-[#CBD5E1]">
                This device has been sold and moved to escrow fulfillment.
              </div>
            ) : listing.format === 'auction' ? (
              <div className="space-y-3">
                <div className="flex gap-2">
                  {[nextMinBid, nextMinBid + 1000, nextMinBid + 2500].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      disabled={countdown.ended}
                      onClick={() => handleBidSubmit(quick)}
                      className="flex-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] py-2 font-mono text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#0F766E] dark:hover:border-[#2DD4BF] hover:bg-[#F0FDFA] dark:hover:bg-[#042F2E]/60 tabular-nums transition-colors disabled:opacity-50"
                    >
                      {formatINR(quick)}
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="number"
                    min={nextMinBid}
                    step={500}
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    aria-label="Custom bid amount in INR"
                    className="flex-1 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={countdown.ended}
                    onClick={() => handleBidSubmit(Number(bidAmount))}
                    className="rounded-lg bg-[#0F766E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    Place Bid
                  </button>
                </div>

                {bidError && <p className="text-xs text-red-600 dark:text-red-400">{bidError}</p>}

                {listing.buyNowInr && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        onRequireAuth();
                        return;
                      }
                      if (isSeller) {
                        setBidError('You cannot buy your own listing.');
                        return;
                      }
                      onBuyNow(listing, listing.buyNowInr);
                    }}
                    className="w-full rounded-lg border border-[#0F172A] dark:border-[#64748B] bg-white dark:bg-[#111827] py-2.5 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors tabular-nums"
                  >
                    Instant Buy Now · {formatINR(listing.buyNowInr)}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onRequireAuth();
                      return;
                    }
                    if (isSeller) {
                      setOfferError('You cannot purchase your own listing.');
                      return;
                    }
                    onBuyNow(listing);
                  }}
                  className="w-full rounded-lg bg-[#0F766E] py-3 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
                >
                  Buy with Escrow Protection
                </button>

                {listing.allowOffers && !showOfferForm && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        onRequireAuth();
                        return;
                      }
                      setShowOfferForm(true);
                    }}
                    className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] py-2.5 text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B] transition-colors"
                  >
                    Make a Reasonable Offer
                  </button>
                )}

                {showOfferForm && (
                  <form
                    onSubmit={handleOfferSubmit}
                    className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-[#F8FAFC] dark:bg-[#0B1120] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Your Offer (INR)</span>
                      <span className="text-[#64748B] dark:text-[#94A3B8] font-mono tabular-nums">
                        Min {formatINR(minOffer)}
                      </span>
                    </div>
                    <input
                      type="number"
                      value={offerAmount}
                      onChange={(e) => setOfferAmount(e.target.value)}
                      min={minOffer}
                      max={listing.priceInr - 1}
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                      required
                    />
                    <input
                      type="text"
                      value={offerMessage}
                      onChange={(e) => setOfferMessage(e.target.value)}
                      placeholder="Optional note to seller (e.g. ready for UPI today)"
                      maxLength={140}
                      className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
                    />
                    {offerError && <p className="text-xs text-red-600 dark:text-red-400">{offerError}</p>}
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        className="flex-1 rounded-lg bg-[#0F172A] dark:bg-[#F1F5F9] py-2 text-xs font-semibold text-white dark:text-[#0F172A] hover:bg-[#1E293B] dark:hover:bg-white"
                      >
                        Send Offer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowOfferForm(false);
                          setOfferError('');
                        }}
                        className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {offerError && !showOfferForm && (
                  <p className="text-xs text-red-600 dark:text-red-400">{offerError}</p>
                )}
              </div>
            )}

            {/* Transparent Escrow Breakdown */}
            <div className="space-y-2 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4 text-xs">
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>Hub Verification &amp; Escrow Fee (2%, cap ₹1,499)</span>
                <span className="font-mono tabular-nums">{formatINR(quote.escrowFeeInr)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>Insured Pan-India Courier ({listing.weightGrams}g)</span>
                <span className="font-mono tabular-nums">{formatINR(quote.shippingFeeInr)}</span>
              </div>
              <div className="flex justify-between text-[#475569] dark:text-[#CBD5E1]">
                <span>GST (18% on platform service fee)</span>
                <span className="font-mono tabular-nums">{formatINR(quote.gstInr)}</span>
              </div>
              <div className="flex justify-between border-t border-[#F1F5F9] dark:border-[#1E293B] pt-2 font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                <span>Estimated Total</span>
                <span className="font-mono tabular-nums">{formatINR(quote.totalInr)}</span>
              </div>
            </div>

            {/* Protection summary */}
            <div className="space-y-2 border-t border-[#F1F5F9] dark:border-[#1E293B] pt-4 text-xs text-[#475569] dark:text-[#CBD5E1]">
              <p className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-[#0F766E] dark:text-[#2DD4BF] shrink-0 mt-0.5" />
                <span>
                  Payment stays in escrow until {quote.hubName} verifies IMEI, screen, battery, and
                  listed accessories.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <Truck className="h-4 w-4 text-[#64748B] dark:text-[#94A3B8] shrink-0 mt-0.5" />
                <span>Doorstep seller pickup · Est. delivery {quote.estimatedDays}</span>
              </p>
            </div>
          </div>

          {/* Seller Summary */}
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] p-5 flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Verified Seller</p>
              <p className="mt-0.5 font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                {listing.sellerName}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                {listing.sellerCity}, {listing.sellerState} · {listing.sellerSales} completed sales
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <p className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{listing.sellerRating.toFixed(1)}</p>
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">rating</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
