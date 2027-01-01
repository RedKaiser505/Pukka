import { useEffect, useMemo, useState } from 'react';
import type {
  AppView,
  BidRecord,
  CourierName,
  EscrowLedgerEntry,
  FulfillmentStatus,
  Listing,
  OfferRecord,
  OrderQuoteResult,
  OrderRecord,
  PaymentMethod,
  QcCheckItem,
  ShippingAddress,
  ShippingLabelData,
  UserAccount,
} from './types/marketplace';
import {
  hashPassword,
  loadMarketplaceState,
  loadSessionUserId,
  saveMarketplaceState,
  saveSessionUserId,
  type MarketplaceState,
} from './lib/store';
import { formatINR, getHubForPinCode, selectCourierForShipment } from './lib/pricing';
import { Header } from './components/Header';
import { MarketplaceView } from './components/MarketplaceView';
import { ProductDetailView } from './components/ProductDetailView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { ExternalEscrowView } from './components/ExternalEscrowView';
import { DashboardView } from './components/DashboardView';
import { AdminView } from './components/AdminView';
import { AuthModal } from './components/AuthModal';
import { ListDeviceModal } from './components/ListDeviceModal';
import { CheckoutDrawer } from './components/CheckoutDrawer';

export default function App() {
  const [state, setState] = useState<MarketplaceState | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => loadSessionUserId());
  const [activeView, setActiveView] = useState<AppView>('marketplace');
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [listModalOpen, setListModalOpen] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState<{
    listing: Listing;
    priceInr: number;
    offerId?: string;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('pukka_theme_v1', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  useEffect(() => {
    let active = true;
    loadMarketplaceState().then((loaded) => {
      if (active) setState(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const commitState = (updater: (prev: MarketplaceState) => MarketplaceState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveMarketplaceState(next);
      return next;
    });
  };

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!state || !currentUserId) return null;
    return state.users.find((u) => u.id === currentUserId) || null;
  }, [state, currentUserId]);

  const watchlistIds = useMemo<string[]>(() => {
    if (!state || !currentUser) return [];
    return state.watchlistByUser[currentUser.id] || [];
  }, [state, currentUser]);

  const selectedListing = useMemo<Listing | null>(() => {
    if (!state || !selectedListingId) return null;
    return state.listings.find((l) => l.id === selectedListingId) || null;
  }, [state, selectedListingId]);

  const handleNavigate = (view: AppView) => {
    if (view === 'dashboard' && !currentUser) {
      setAuthOpen(true);
      return;
    }
    if (view === 'admin' && currentUser?.role !== 'admin') {
      setAuthOpen(true);
      showToast('Sign in with an Admin account (e.g. Priya · Admin) to open the Admin Panel.');
      return;
    }
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectListing = (listing: Listing) => {
    setSelectedListingId(listing.id);
    setActiveView('product');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTrackOrder = (orderId: string) => {
    setSelectedOrderId(orderId);
    setActiveView('track');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Auth handlers
  const handleLogin = async (
    email: string,
    password: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!state) return { ok: false, error: 'Store still loading.' };
    const hash = await hashPassword(password);
    const user = state.users.find(
      (u) => u.email.toLowerCase() === email.toLowerCase() && u.passwordHash === hash
    );
    if (!user) {
      return { ok: false, error: 'Invalid email or password. Try a demo account below.' };
    }
    setCurrentUserId(user.id);
    saveSessionUserId(user.id);
    showToast(`Signed in as ${user.name}`);
    return { ok: true };
  };

  const handleSignup = async (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    city: string;
    state: string;
    addressLine1: string;
    pinCode: string;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (!state) return { ok: false, error: 'Store still loading.' };
    if (state.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
      return { ok: false, error: 'An account with this email already exists.' };
    }
    const passwordHash = await hashPassword(payload.password);
    const newUser: UserAccount = {
      id: `usr-${Date.now()}`,
      name: payload.name,
      email: payload.email.toLowerCase(),
      passwordHash,
      phone: payload.phone,
      city: payload.city,
      state: payload.state,
      addressLine1: payload.addressLine1,
      pinCode: payload.pinCode,
      upiId: '',
      rating: 5.0,
      completedSales: 0,
      verifiedSeller: true,
      joinedAt: new Date().toISOString(),
    };
    commitState((prev) => ({
      ...prev,
      users: [...prev.users, newUser],
    }));
    setCurrentUserId(newUser.id);
    saveSessionUserId(newUser.id);
    showToast(`Welcome to Pukka, ${newUser.name}`);
    return { ok: true };
  };

  const handleDemoSignIn = (userId: string) => {
    if (!state) return;
    const found = state.users.find((u) => u.id === userId);
    if (!found) return;
    setCurrentUserId(found.id);
    saveSessionUserId(found.id);
    showToast(`Switched to ${found.name} (${found.city})`);
  };

  const handleSignOut = () => {
    setCurrentUserId(null);
    saveSessionUserId(null);
    if (activeView === 'dashboard' || activeView === 'admin') {
      setActiveView('marketplace');
    }
    showToast('Signed out');
  };

  // Listing actions
  const handleCreateListing = (listing: Listing) => {
    commitState((prev) => ({
      ...prev,
      listings: [listing, ...prev.listings],
    }));
    setSelectedListingId(listing.id);
    setActiveView('product');
    showToast(`Published "${listing.title}" with fair-market pricing`);
  };

  const handleEndListing = (listingId: string) => {
    commitState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) =>
        l.id === listingId ? { ...l, status: 'ended', updatedAt: new Date().toISOString() } : l
      ),
    }));
    showToast('Listing ended');
  };

  const handleToggleWatchlist = (listingId: string) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    commitState((prev) => {
      const existing = prev.watchlistByUser[currentUser.id] || [];
      const has = existing.includes(listingId);
      const updated = has ? existing.filter((id) => id !== listingId) : [...existing, listingId];
      showToast(has ? 'Removed from watchlist' : 'Saved to watchlist');
      return {
        ...prev,
        watchlistByUser: {
          ...prev.watchlistByUser,
          [currentUser.id]: updated,
        },
      };
    });
  };

  // Auction bid
  const handlePlaceBid = (listingId: string, amountInr: number) => {
    if (!currentUser) {
      setAuthOpen(true);
      return;
    }
    const bid: BidRecord = {
      id: `bid-${Date.now()}`,
      listingId,
      bidderId: currentUser.id,
      bidderName: currentUser.name,
      amountInr,
      createdAt: new Date().toISOString(),
    };
    commitState((prev) => ({
      ...prev,
      bids: [bid, ...prev.bids],
      listings: prev.listings.map((l) =>
        l.id === listingId
          ? {
              ...l,
              currentBidInr: amountInr,
              highestBidderId: currentUser.id,
              highestBidderName: currentUser.name,
              bidCount: l.bidCount + 1,
              updatedAt: bid.createdAt,
            }
          : l
      ),
    }));
    showToast(`Bid placed: ${formatINR(amountInr)}`);
  };

  // Offers
  const handleMakeOffer = (listingId: string, amountInr: number, message: string) => {
    if (!currentUser || !state) {
      setAuthOpen(true);
      return;
    }
    const listing = state.listings.find((l) => l.id === listingId);
    if (!listing) return;
    const nowIso = new Date().toISOString();
    const offer: OfferRecord = {
      id: `off-${Date.now()}`,
      listingId: listing.id,
      listingTitle: listing.title,
      listingImageUrl: listing.imageUrl,
      listingPriceInr: listing.priceInr,
      buyerId: currentUser.id,
      buyerName: currentUser.name,
      sellerId: listing.sellerId,
      sellerName: listing.sellerName,
      amountInr,
      message,
      status: 'pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    commitState((prev) => ({
      ...prev,
      offers: [offer, ...prev.offers],
    }));
    showToast(`Offer of ${formatINR(amountInr)} sent to ${listing.sellerName}`);
  };

  const handleRespondOffer = (
    offerId: string,
    action: 'accept' | 'decline' | 'counter',
    counterAmountInr?: number
  ) => {
    const nowIso = new Date().toISOString();
    commitState((prev) => ({
      ...prev,
      offers: prev.offers.map((o) => {
        if (o.id !== offerId) return o;
        if (action === 'accept') {
          return { ...o, status: 'accepted', updatedAt: nowIso };
        }
        if (action === 'counter' && counterAmountInr) {
          return {
            ...o,
            status: 'countered',
            counterAmountInr,
            updatedAt: nowIso,
          };
        }
        return { ...o, status: 'declined', updatedAt: nowIso };
      }),
    }));
    showToast(
      action === 'accept'
        ? 'Offer accepted — buyer can now fund escrow'
        : action === 'counter'
          ? `Counter-offer sent (${formatINR(counterAmountInr || 0)})`
          : 'Offer declined'
    );
  };

  const handleConvertOfferToCheckout = (offer: OfferRecord) => {
    if (!state) return;
    const listing = state.listings.find((l) => l.id === offer.listingId);
    if (!listing) return;
    setCheckoutTarget({
      listing,
      priceInr: offer.counterAmountInr ?? offer.amountInr,
      offerId: offer.id,
    });
  };

  // Escrow Checkout Order Creation
  const handleConfirmOrder = (payload: {
    listing: Listing;
    itemPriceInr: number;
    quote: OrderQuoteResult;
    paymentMethod: PaymentMethod;
    shippingAddress: ShippingAddress;
  }): OrderRecord => {
    const nowIso = new Date().toISOString();
    const orderNumber = `PK-2027-${String(Math.floor(10000 + Math.random() * 89999))}`;
    const order: OrderRecord = {
      id: `ord-${Date.now()}`,
      orderNumber,
      source: 'marketplace',
      listingId: payload.listing.id,
      title: payload.listing.title,
      brand: payload.listing.brand,
      category: payload.listing.category,
      keySpec: payload.listing.specs.keySpec,
      serialMasked: payload.listing.specs.serialMasked,
      serialFullPrivate: payload.listing.specs.serialFullPrivate,
      imageUrl: payload.listing.imageUrl,
      buyerId: currentUser!.id,
      buyerName: currentUser!.name,
      sellerId: payload.listing.sellerId,
      sellerName: payload.listing.sellerName,
      sellerCity: payload.listing.sellerCity,
      pickupPinCode: payload.listing.pickupPinCode,
      weightGrams: payload.listing.weightGrams,
      itemPriceInr: payload.quote.itemPriceInr,
      escrowFeeInr: payload.quote.escrowFeeInr,
      shippingFeeInr: payload.quote.shippingFeeInr,
      gstInr: payload.quote.gstInr,
      totalInr: payload.quote.totalInr,
      codAdvanceInr: payload.quote.codAdvanceInr,
      paymentMethod: payload.paymentMethod,
      escrowStatus: 'held',
      fulfillmentStatus: 'placed',
      shippingAddress: payload.shippingAddress,
      qcChecklist: [
        { label: 'Serial / IMEI Match', passed: false, note: 'Pending hub inspection.' },
        { label: 'Physical Condition Grade', passed: false, note: 'Pending hub inspection.' },
        { label: 'Battery & Charging Check', passed: false, note: 'Pending hub inspection.' },
        { label: 'Display, Camera & Audio Test', passed: false, note: 'Pending hub inspection.' },
        { label: 'Account Lock / FRP Cleared', passed: false, note: 'Pending hub inspection.' },
      ],
      events: [
        {
          id: `ev-${Date.now()}`,
          stage: 'placed',
          title: 'Order Placed & Escrow Funded',
          location: `Online (${payload.paymentMethod} Escrow)`,
          note: `${formatINR(payload.quote.totalInr)} locked in Pukka Escrow.`,
          timestamp: nowIso,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const buyerLedger: EscrowLedgerEntry = {
      id: `led-b-${Date.now()}`,
      userId: currentUser!.id,
      orderId: order.id,
      orderNumber,
      title: order.title,
      type: 'purchase',
      amountInr: order.totalInr,
      status: 'pending',
      createdAt: nowIso,
    };
    const sellerLedger: EscrowLedgerEntry = {
      id: `led-s-${Date.now()}`,
      userId: order.sellerId,
      orderId: order.id,
      orderNumber,
      title: order.title,
      type: 'hold',
      amountInr: order.itemPriceInr,
      status: 'pending',
      createdAt: nowIso,
    };

    commitState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
      ledger: [sellerLedger, buyerLedger, ...prev.ledger],
      listings: prev.listings.map((l) =>
        l.id === payload.listing.id ? { ...l, status: 'sold', updatedAt: nowIso } : l
      ),
      offers: checkoutTarget?.offerId
        ? prev.offers.map((o) =>
            o.id === checkoutTarget.offerId ? { ...o, status: 'converted', updatedAt: nowIso } : o
          )
        : prev.offers,
    }));

    return order;
  };

  const handleCreateEscrowOrder = (order: OrderRecord) => {
    const ledgerEntry: EscrowLedgerEntry = {
      id: `led-ext-${Date.now()}`,
      userId: order.buyerId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      title: order.title,
      type: 'purchase',
      amountInr: order.totalInr,
      status: 'pending',
      createdAt: order.createdAt,
    };
    commitState((prev) => ({
      ...prev,
      orders: [order, ...prev.orders],
      ledger: [ledgerEntry, ...prev.ledger],
    }));
    showToast(`External escrow created (${order.orderNumber})`);
  };

  // Automated shipping label generation via Express backend
  const handleGenerateLabel = async (orderId: string, courier: CourierName) => {
    if (!state) return;
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) return;

    const sellerAccount = state.users.find((u) => u.id === order.sellerId);
    const pickupAddress: ShippingAddress = {
      fullName: order.sellerName,
      phone: sellerAccount?.phone || '9820451120',
      addressLine1: sellerAccount?.addressLine1 || 'Registered Pickup Location',
      city: sellerAccount?.city || order.sellerCity,
      state: sellerAccount?.state || 'Maharashtra',
      pinCode: order.pickupPinCode,
    };

    const paymentMode = order.paymentMethod === 'COD' ? 'COD' : 'PREPAID';
    const codAmountInr =
      paymentMode === 'COD' ? order.totalInr - (order.codAdvanceInr || 0) : 0;

    let labelData: ShippingLabelData | null = null;
    try {
      const res = await fetch('/api/shipping/label', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          itemTitle: order.title,
          category: order.category,
          serialMasked: order.serialMasked,
          declaredValueInr: order.itemPriceInr,
          weightGrams: order.weightGrams,
          paymentMode,
          codAmountInr,
          courier,
          pickupAddress,
          deliveryAddress: order.shippingAddress,
        }),
      });
      if (res.ok) {
        labelData = (await res.json()) as ShippingLabelData;
      }
    } catch {
      labelData = null;
    }

    // Resilient fallback if API temporarily unreachable
    if (!labelData) {
      const assigned = courier || selectCourierForShipment(order.weightGrams, order.itemPriceInr);
      const hub = getHubForPinCode(order.shippingAddress.pinCode);
      const suffix = order.orderNumber.replace(/\D/g, '').slice(-5) || '10001';
      const awb = `PKBD${order.pickupPinCode}${suffix}`;
      labelData = {
        awbNumber: awb,
        orderNumber: order.orderNumber,
        courier: assigned,
        routingCode: hub.routingCode,
        hubName: hub.hubName,
        hubAddress: hub.hubAddress,
        paymentMode,
        codAmountInr,
        declaredValueInr: order.itemPriceInr,
        weightGrams: order.weightGrams,
        dimensionsCm: '24 × 18 × 10 cm',
        pickupAddress,
        deliveryAddress: order.shippingAddress,
        itemTitle: order.title,
        category: order.category,
        serialMasked: order.serialMasked,
        barcodePayload: awb,
        fragileElectronics: true,
        generatedAt: new Date().toISOString(),
      };
    }

    const nowIso = new Date().toISOString();
    const finalLabel = labelData;
    commitState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              awbNumber: finalLabel.awbNumber,
              courier: finalLabel.courier,
              label: finalLabel,
              fulfillmentStatus:
                o.fulfillmentStatus === 'placed' ? 'label_generated' : o.fulfillmentStatus,
              events: [
                ...o.events,
                {
                  id: `ev-${Date.now()}`,
                  stage: 'label_generated',
                  title: 'Pickup Scheduled & Label Generated',
                  location: `${pickupAddress.city} (${pickupAddress.pinCode})`,
                  note: `${finalLabel.courier} AWB ${finalLabel.awbNumber} assigned.`,
                  timestamp: nowIso,
                },
              ],
              updatedAt: nowIso,
            }
          : o
      ),
    }));
    showToast(`Generated ${finalLabel.courier} label (${finalLabel.awbNumber})`);
  };

  // Advance order milestone
  const handleAdvanceMilestone = (orderId: string) => {
    const flow: FulfillmentStatus[] = [
      'placed',
      'label_generated',
      'in_transit_hub',
      'verified',
      'out_for_delivery',
      'delivered',
    ];
    const nowIso = new Date().toISOString();

    commitState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const idx = flow.indexOf(target.fulfillmentStatus);
      if (idx < 0 || idx >= flow.length - 1) return prev;
      const nextStage = flow[idx + 1];
      const hub = getHubForPinCode(target.shippingAddress.pinCode);

      if (nextStage === 'delivered') {
        // Defer payout release cleanly
        const releaseEntry: EscrowLedgerEntry = {
          id: `led-rel-${Date.now()}`,
          userId: target.sellerId,
          orderId: target.id,
          orderNumber: target.orderNumber,
          title: `${target.title} — Released Payout`,
          type: 'release',
          amountInr: target.itemPriceInr,
          status: 'settled',
          createdAt: nowIso,
        };
        return {
          ...prev,
          ledger: [
            releaseEntry,
            ...prev.ledger.map((e) =>
              e.orderId === orderId ? { ...e, status: 'settled' as const } : e
            ),
          ],
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  fulfillmentStatus: 'delivered',
                  escrowStatus: 'released',
                  events: [
                    ...o.events,
                    {
                      id: `ev-${Date.now()}`,
                      stage: 'delivered',
                      title: 'Delivered & Escrow Released',
                      location: `${o.shippingAddress.city} (${o.shippingAddress.pinCode})`,
                      note: `Buyer confirmed receipt. ${formatINR(o.itemPriceInr)} released to seller.`,
                      timestamp: nowIso,
                    },
                  ],
                  updatedAt: nowIso,
                }
              : o
          ),
        };
      }

      const stageMeta: Record<
        Exclude<FulfillmentStatus, 'placed' | 'delivered' | 'cancelled'>,
        { title: string; location: string; note: string }
      > = {
        label_generated: {
          title: 'Pickup Scheduled & Label Generated',
          location: target.sellerCity,
          note: 'Courier pickup assigned.',
        },
        in_transit_hub: {
          title: 'In Transit to Verification Hub',
          location: 'Regional Electronics Sort Facility',
          note: 'Parcel scanned and en route to Pukka Verification Hub.',
        },
        verified: {
          title: 'Physical Verification Passed',
          location: hub.hubName,
          note: 'IMEI/serial, display, battery, audio/camera, and account lock reset all passed.',
        },
        out_for_delivery: {
          title: 'Out for Delivery',
          location: `${target.shippingAddress.city} (${target.shippingAddress.pinCode})`,
          note: 'Handed to final-mile delivery executive with tamper-evident seal.',
        },
      };

      const meta = stageMeta[nextStage as Exclude<FulfillmentStatus, 'placed' | 'delivered' | 'cancelled'>];

      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                fulfillmentStatus: nextStage,
                qcChecklist:
                  nextStage === 'verified'
                    ? o.qcChecklist.map((c) => ({
                        ...c,
                        passed: true,
                        note: 'Verified by hub technician.',
                      }))
                    : o.qcChecklist,
                verificationNotes:
                  nextStage === 'verified'
                    ? 'Passed all hub inspection criteria. Resealed for doorstep delivery.'
                    : o.verificationNotes,
                events: [
                  ...o.events,
                  {
                    id: `ev-${Date.now()}`,
                    stage: nextStage,
                    title: meta.title,
                    location: meta.location,
                    note: meta.note,
                    timestamp: nowIso,
                  },
                ],
                updatedAt: nowIso,
              }
            : o
        ),
      };
    });
    showToast('Tracking milestone updated');
  };

  const handleConfirmDelivery = (orderId: string) => {
    handleAdvanceMilestone(orderId);
  };

  const handleUpdateProfile = (updates: Partial<UserAccount>) => {
    if (!currentUser) return;
    commitState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, ...updates } : u)),
    }));
    showToast('Account profile saved');
  };

  // Admin handlers
  const handleModerateListing = (listingId: string, status: 'active' | 'ended') => {
    commitState((prev) => ({
      ...prev,
      listings: prev.listings.map((l) =>
        l.id === listingId ? { ...l, status, updatedAt: new Date().toISOString() } : l
      ),
    }));
    showToast(status === 'ended' ? 'Listing delisted by admin' : 'Listing restored to active');
  };

  const handleForceEscrowAction = (orderId: string, action: 'release' | 'refund') => {
    const nowIso = new Date().toISOString();
    commitState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target || target.escrowStatus !== 'held') return prev;
      const isRelease = action === 'release';
      const newLedgerEntry: EscrowLedgerEntry = {
        id: `led-adm-${Date.now()}`,
        userId: isRelease ? target.sellerId : target.buyerId,
        orderId: target.id,
        orderNumber: target.orderNumber,
        title: isRelease
          ? `${target.title} — Admin Escrow Release`
          : `${target.title} — Escrow Refund`,
        type: isRelease ? 'release' : 'refund',
        amountInr: isRelease ? target.itemPriceInr : target.totalInr,
        status: isRelease ? 'settled' : 'refunded',
        createdAt: nowIso,
      };
      return {
        ...prev,
        ledger: [
          newLedgerEntry,
          ...prev.ledger.map((e) =>
            e.orderId === orderId
              ? { ...e, status: isRelease ? ('settled' as const) : ('refunded' as const) }
              : e
          ),
        ],
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                escrowStatus: isRelease ? 'released' : 'refunded',
                fulfillmentStatus: isRelease ? 'delivered' : 'cancelled',
                events: [
                  ...o.events,
                  {
                    id: `ev-${Date.now()}`,
                    stage: isRelease ? 'delivered' : 'cancelled',
                    title: isRelease
                      ? 'Escrow Released (Admin Override)'
                      : 'Order Cancelled & Escrow Refunded',
                    location: 'Pukka Operations Console',
                    note: isRelease
                      ? `${formatINR(o.itemPriceInr)} released to seller.`
                      : `${formatINR(o.totalInr)} refunded to buyer.`,
                    timestamp: nowIso,
                  },
                ],
                updatedAt: nowIso,
              }
            : o
        ),
      };
    });
    showToast(
      action === 'release' ? 'Escrow payout released to seller' : 'Escrow refunded to buyer'
    );
  };

  const handleSubmitQcDecision = (
    orderId: string,
    decision: 'approve' | 'reject',
    checklist: QcCheckItem[],
    notes: string
  ) => {
    const nowIso = new Date().toISOString();
    if (decision === 'reject') {
      commitState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                qcChecklist: checklist,
                verificationNotes: notes,
                updatedAt: nowIso,
              }
            : o
        ),
      }));
      handleForceEscrowAction(orderId, 'refund');
      return;
    }

    commitState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? {
              ...o,
              fulfillmentStatus: 'verified',
              qcChecklist: checklist,
              verificationNotes: notes,
              events: [
                ...o.events,
                {
                  id: `ev-${Date.now()}`,
                  stage: 'verified',
                  title: 'Physical Verification Passed (Hub Admin)',
                  location: getHubForPinCode(o.shippingAddress.pinCode).hubName,
                  note: notes,
                  timestamp: nowIso,
                },
              ],
              updatedAt: nowIso,
            }
          : o
      ),
    }));
    showToast('Hub QC approved — cleared for final delivery');
  };

  const handleToggleVerifySeller = (userId: string) => {
    commitState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, verifiedSeller: !u.verifiedSeller } : u
      ),
    }));
    showToast('Seller verification status updated');
  };

  const handleToggleUserRole = (userId: string) => {
    if (userId === currentUser?.id) return;
    commitState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id === userId ? { ...u, role: u.role === 'admin' ? 'user' : 'admin' } : u
      ),
    }));
    showToast('User role updated');
  };

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] text-sm text-[#64748B] dark:text-[#94A3B8]">
        Loading Pukka marketplace...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] transition-colors">
      <Header
        activeView={activeView}
        currentUser={currentUser}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        onNavigate={handleNavigate}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenListModal={() => {
          if (!currentUser) setAuthOpen(true);
          else setListModalOpen(true);
        }}
      />

      <main className="flex-1">
        {(activeView === 'marketplace' || activeView === 'auctions') && (
          <MarketplaceView
            listings={state.listings}
            mode={activeView === 'auctions' ? 'auctions' : 'all'}
            watchlistIds={watchlistIds}
            onSelectListing={handleSelectListing}
            onToggleWatchlist={handleToggleWatchlist}
            onOpenListModal={() => {
              if (!currentUser) setAuthOpen(true);
              else setListModalOpen(true);
            }}
            onNavigateEscrow={() => handleNavigate('escrow')}
          />
        )}

        {activeView === 'product' && selectedListing && (
          <ProductDetailView
            listing={selectedListing}
            bids={state.bids}
            currentUser={currentUser}
            isWatched={watchlistIds.includes(selectedListing.id)}
            onBack={() => handleNavigate('marketplace')}
            onToggleWatchlist={handleToggleWatchlist}
            onBuyNow={(listing, overridePrice) =>
              setCheckoutTarget({
                listing,
                priceInr: overridePrice ?? listing.priceInr,
              })
            }
            onPlaceBid={handlePlaceBid}
            onMakeOffer={handleMakeOffer}
            onRequireAuth={() => setAuthOpen(true)}
          />
        )}

        {activeView === 'track' && (
          <OrderTrackingView
            orders={state.orders}
            selectedOrderId={selectedOrderId}
            currentUser={currentUser}
            onSelectOrder={setSelectedOrderId}
            onGenerateLabel={handleGenerateLabel}
            onAdvanceMilestone={handleAdvanceMilestone}
            onConfirmDelivery={handleConfirmDelivery}
          />
        )}

        {activeView === 'escrow' && (
          <ExternalEscrowView
            currentUser={currentUser}
            onRequireAuth={() => setAuthOpen(true)}
            onCreateEscrowOrder={handleCreateEscrowOrder}
            onTrackOrder={handleTrackOrder}
          />
        )}

        {activeView === 'dashboard' && currentUser && (
          <DashboardView
            currentUser={currentUser}
            listings={state.listings}
            bids={state.bids}
            offers={state.offers}
            orders={state.orders}
            ledger={state.ledger}
            watchlistIds={watchlistIds}
            onSignOut={handleSignOut}
            onOpenListModal={() => setListModalOpen(true)}
            onSelectListing={handleSelectListing}
            onEndListing={handleEndListing}
            onTrackOrder={handleTrackOrder}
            onRespondOffer={handleRespondOffer}
            onConvertOfferToCheckout={handleConvertOfferToCheckout}
            onGenerateLabel={handleGenerateLabel}
            onUpdateProfile={handleUpdateProfile}
          />
        )}

        {activeView === 'admin' && currentUser?.role === 'admin' && (
          <AdminView
            currentUser={currentUser}
            users={state.users}
            listings={state.listings}
            orders={state.orders}
            onSelectListing={handleSelectListing}
            onTrackOrder={handleTrackOrder}
            onModerateListing={handleModerateListing}
            onSubmitQcDecision={handleSubmitQcDecision}
            onForceEscrowAction={handleForceEscrowAction}
            onToggleVerifySeller={handleToggleVerifySeller}
            onToggleUserRole={handleToggleUserRole}
          />
        )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="mt-16 border-t border-[#E2E8F0] dark:border-[#1E293B] bg-white dark:bg-[#0F172A] transition-colors">
        <div className="mx-auto flex max-w-[1240px] flex-col sm:flex-row items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 py-6 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <p>
            <strong className="font-display font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Pukka
            </strong>{' '}
            · Verified Pre-Owned Electronics Marketplace for India (INR)
          </p>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('marketplace')}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
            >
              Marketplace
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('track')}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
            >
              Track Order
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('escrow')}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
            >
              External Escrow
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
            >
              Admin
            </button>
            {!currentUser ? (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
              >
                Sign In
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('dashboard')}
                className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
              >
                {currentUser.name}
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Modals & Drawers */}
      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onLogin={handleLogin}
        onSignup={handleSignup}
        onDemoSignIn={handleDemoSignIn}
        users={state.users}
      />

      {currentUser && (
        <ListDeviceModal
          open={listModalOpen}
          currentUser={currentUser}
          onClose={() => setListModalOpen(false)}
          onCreateListing={handleCreateListing}
        />
      )}

      {currentUser && (
        <CheckoutDrawer
          open={Boolean(checkoutTarget)}
          listing={checkoutTarget?.listing || null}
          agreedPriceInr={checkoutTarget?.priceInr || 0}
          currentUser={currentUser}
          onClose={() => setCheckoutTarget(null)}
          onConfirmOrder={handleConfirmOrder}
          onTrackOrder={handleTrackOrder}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 rounded-lg bg-[#0F172A] dark:bg-[#F1F5F9] px-4 py-2.5 text-sm font-medium text-white dark:text-[#0F172A] shadow-lg animate-soft-reveal"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
