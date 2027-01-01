import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Heart, Search, ShieldCheck } from 'lucide-react';
import type {
  ConditionGrade,
  ElectronicsCategory,
  Listing,
  ListingFormat,
} from '../types/marketplace';
import {
  CONDITION_GRADES,
  ELECTRONICS_CATEGORIES,
  formatCountdown,
  formatINR,
  getFairnessLabel,
} from '../lib/pricing';
import { DeviceImage } from './DeviceImage';

interface MarketplaceViewProps {
  listings: Listing[];
  mode: 'all' | 'auctions';
  watchlistIds: string[];
  onSelectListing: (listing: Listing) => void;
  onToggleWatchlist: (listingId: string) => void;
  onOpenListModal: () => void;
  onNavigateEscrow: () => void;
}

export function MarketplaceView({
  listings,
  mode,
  watchlistIds,
  onSelectListing,
  onToggleWatchlist,
  onOpenListModal,
  onNavigateEscrow,
}: MarketplaceViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ElectronicsCategory>('All');
  const [format, setFormat] = useState<'all' | ListingFormat>(
    mode === 'auctions' ? 'auction' : 'all'
  );
  const [condition, setCondition] = useState<'All' | ConditionGrade>('All');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'ending'>(
    mode === 'auctions' ? 'ending' : 'featured'
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setFormat(mode === 'auctions' ? 'auction' : 'all');
    setSortBy(mode === 'auctions' ? 'ending' : 'featured');
  }, [mode]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return listings
      .filter((item) => item.status === 'active')
      .filter((item) => (category === 'All' ? true : item.category === category))
      .filter((item) => (format === 'all' ? true : item.format === format))
      .filter((item) => (condition === 'All' ? true : item.condition === condition))
      .filter((item) => {
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.model.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.sellerCity.toLowerCase().includes(q) ||
          item.specs.keySpec.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const priceA = a.format === 'auction' ? a.currentBidInr : a.priceInr;
        const priceB = b.format === 'auction' ? b.currentBidInr : b.priceInr;
        if (sortBy === 'price_asc') return priceA - priceB;
        if (sortBy === 'price_desc') return priceB - priceA;
        if (sortBy === 'ending') {
          const tA = a.auctionEndsAt ? new Date(a.auctionEndsAt).getTime() : Number.MAX_SAFE_INTEGER;
          const tB = b.auctionEndsAt ? new Date(b.auctionEndsAt).getTime() : Number.MAX_SAFE_INTEGER;
          return tA - tB;
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [listings, category, format, condition, search, sortBy]);

  return (
    <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      {/* Compact Storefront Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF] tracking-wide">
              India&apos;s escrow-verified electronics marketplace
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-[-0.025em] text-[#0F172A] dark:text-[#F1F5F9] leading-[1.08] max-w-2xl">
              {mode === 'auctions'
                ? 'Live timed auctions on verified tech'
                : 'Pre-owned electronics priced fairly and hub verified'}
            </h1>
            <p className="text-[15px] sm:text-base text-[#475569] dark:text-[#CBD5E1] leading-relaxed max-w-xl">
              Every listing enforces MRP-based price caps, battery health, warranty status, and
              serial disclosures. Funds stay in escrow until our hub verifies the device.
            </p>
          </div>

          {/* Search input directly reachable above the fold */}
          <div className="flex flex-col sm:flex-row gap-2.5 max-w-xl">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#64748B] dark:text-[#94A3B8]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search iPhone, MacBook, Sony, city..."
                className="w-full rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] pl-10 pr-4 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] dark:placeholder:text-[#64748B] focus:border-[#0F766E] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={onOpenListModal}
              className="rounded-lg bg-[#0F172A] dark:bg-[#F1F5F9] px-5 py-2.5 text-sm font-semibold text-white dark:text-[#0F172A] hover:bg-[#1E293B] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              Sell a Device
            </button>
          </div>

          {/* Clean unboxed trust strip */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0F766E] dark:text-[#2DD4BF]" />
              Physical Hub QC
            </span>
            <span aria-hidden="true">·</span>
            <span>MRP Price Guardrails</span>
            <span aria-hidden="true">·</span>
            <span>Automated 4×6 Courier Labels</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={onNavigateEscrow}
              className="inline-flex items-center gap-1 font-medium text-[#0F766E] dark:text-[#2DD4BF] hover:underline"
            >
              Start external escrow
              <ArrowRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Hero Feature Card (Single-elevation) */}
        <div className="lg:col-span-5">
          {listings[0] && (
            <button
              type="button"
              onClick={() => onSelectListing(listings[0])}
              className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] text-left hover:shadow-md transition-all duration-200"
            >
              <div className="relative aspect-[4/3] lg:flex-1 w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#1E293B]">
                <DeviceImage
                  src={listings[0].imageUrl}
                  alt={listings[0].title}
                  brand={listings[0].brand}
                  model={listings[0].model}
                  category={listings[0].category}
                  className="transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>
              <div className="flex items-end justify-between gap-4 border-t border-[#F1F5F9] dark:border-[#1E293B] p-5">
                <div className="min-w-0">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Featured · {listings[0].condition} · {listings[0].sellerCity}
                  </p>
                  <p className="mt-1 font-display text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {listings[0].title}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums">
                    {formatINR(
                      listings[0].format === 'auction'
                        ? listings[0].currentBidInr
                        : listings[0].priceInr
                    )}
                  </p>
                  <p className="font-mono text-[11px] text-[#64748B] dark:text-[#94A3B8] line-through tabular-nums">
                    MRP {formatINR(listings[0].mrpInr)}
                  </p>
                </div>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="space-y-4 border-t border-[#E2E8F0] dark:border-[#1E293B] pt-7">
        {/* Categories row */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...ELECTRONICS_CATEGORIES] as const).map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#0F172A] dark:bg-[#F1F5F9] text-white dark:text-[#0F172A]'
                    : 'bg-transparent text-[#64748B] dark:text-[#94A3B8] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Segmented Format + Condition + Sort */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F9] dark:bg-[#1E293B] p-1">
            {(
              [
                { id: 'all', label: 'All Formats' },
                { id: 'fixed', label: 'Buy Now' },
                { id: 'offer', label: 'Accepts Offers' },
                { id: 'auction', label: 'Timed Auction' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  format === opt.id
                    ? 'bg-white dark:bg-[#111827] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={condition}
              onChange={(e) => setCondition(e.target.value as 'All' | ConditionGrade)}
              aria-label="Filter by condition"
              className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="All">All Conditions</option>
              {CONDITION_GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc' | 'ending')
              }
              aria-label="Sort listings"
              className="rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#0F766E] focus:outline-none"
            >
              <option value="featured">Newest Verified</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="ending">Auction Ending Soon</option>
            </select>
          </div>
        </div>
      </section>

      {/* Catalog Grid */}
      <section>
        <div className="mb-5 flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {mode === 'auctions' ? 'Active Auctions' : 'Verified Listings'}
          </h2>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] font-mono tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'device' : 'devices'}
          </p>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] px-6 py-16 text-center">
            <p className="font-display text-lg font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              No electronics match your filters
            </p>
            <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
              Try clearing your search or switching category and format filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All');
                setFormat('all');
                setCondition('All');
              }}
              className="mt-5 rounded-lg border border-[#E2E8F0] dark:border-[#1E293B] px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => {
              const displayPrice =
                item.format === 'auction' ? item.currentBidInr : item.priceInr;
              const discountPct = Math.round(((item.mrpInr - displayPrice) / item.mrpInr) * 100);
              const isWatched = watchlistIds.includes(item.id);
              const countdown = formatCountdown(item.auctionEndsAt, nowMs);

              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#111827] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#1E293B]">
                    <button
                      type="button"
                      onClick={() => onSelectListing(item)}
                      className="block h-full w-full text-left"
                      aria-label={`View ${item.title}`}
                    >
                      <DeviceImage
                        src={item.imageUrl}
                        alt={item.title}
                        brand={item.brand}
                        model={item.model}
                        category={item.category}
                        accentTone={item.accentTone}
                        className="transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(item.id);
                      }}
                      aria-label={isWatched ? 'Remove from watchlist' : 'Save to watchlist'}
                      className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border bg-white/95 dark:bg-[#1E293B]/95 transition-colors ${
                        isWatched
                          ? 'border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400'
                          : 'border-[#E2E8F0] dark:border-[#1E293B] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isWatched ? 'fill-red-600' : ''}`} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectListing(item)}
                    className="flex flex-1 flex-col p-4 text-left"
                  >
                    {/* Quiet unboxed metadata line */}
                    <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      <span>{item.brand}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.condition}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{item.sellerCity}</span>
                    </p>

                    <h3 className="mt-1 font-display text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] leading-snug line-clamp-1">
                      {item.title}
                    </h3>

                    <p className="mt-1 text-xs text-[#475569] dark:text-[#CBD5E1] truncate">
                      {item.specs.keySpec}
                      {item.specs.batteryHealthPct !== null
                        ? ` · ${item.specs.batteryHealthPct}% battery`
                        : ''}
                      {item.specs.hasOriginalBill ? ' · Bill' : ''}
                    </p>

                    {/* Footer price & format baseline */}
                    <div className="mt-auto pt-4 flex items-end justify-between gap-3 border-t border-[#F1F5F9] dark:border-[#1E293B]">
                      <div>
                        <p className="font-mono text-[17px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] tabular-nums leading-none">
                          {formatINR(displayPrice)}
                        </p>
                        <p className="mt-1.5 text-[11px] text-[#15803D] dark:text-[#4ADE80] font-medium tabular-nums">
                          {getFairnessLabel(item.priceFairness)} · {discountPct}% off MRP
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        {item.format === 'auction' ? (
                          <>
                            <p
                              className={`font-mono text-xs font-semibold tabular-nums ${
                                countdown.urgent ? 'text-[#B45309] dark:text-[#FBBF24]' : 'text-[#0F172A] dark:text-[#F1F5F9]'
                              }`}
                            >
                              {countdown.label}
                            </p>
                            <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                              {item.bidCount} {item.bidCount === 1 ? 'bid' : 'bids'}
                            </p>
                          </>
                        ) : item.format === 'offer' ? (
                          <>
                            <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">Accepts Offers</p>
                            <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">or Buy Now</p>
                          </>
                        ) : (
                          <>
                            <p className="text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]">Buy Now</p>
                            <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">Escrow Ready</p>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
