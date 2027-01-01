import type {
  BidRecord,
  EscrowLedgerEntry,
  Listing,
  OfferRecord,
  OrderRecord,
  UserAccount,
} from '../types/marketplace';
import {
  buildSeedAdmin,
  buildSeedBids,
  buildSeedLedger,
  buildSeedListings,
  buildSeedOffers,
  buildSeedOrders,
  buildSeedUsers,
  DEMO_ADMIN_ID,
} from './seedData';

const STORE_KEY = 'pukka_marketplace_store_v1';
const SESSION_KEY = 'pukka_current_user_id_v1';

export interface MarketplaceState {
  version: number;
  users: UserAccount[];
  listings: Listing[];
  bids: BidRecord[];
  offers: OfferRecord[];
  orders: OrderRecord[];
  ledger: EscrowLedgerEntry[];
  watchlistByUser: Record<string, string[]>;
}

export async function hashPassword(password: string, salt = 'pukka_in_salt_v1'): Promise<string> {
  const data = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createInitialState(): Promise<MarketplaceState> {
  const demoHash = await hashPassword('demo1234');
  return {
    version: 1,
    users: buildSeedUsers(demoHash),
    listings: buildSeedListings(),
    bids: buildSeedBids(),
    offers: buildSeedOffers(),
    orders: buildSeedOrders(),
    ledger: buildSeedLedger(),
    watchlistByUser: {
      'usr-ananya-blr': ['lst-fujifilm-x100vi', 'lst-iphone-15-pro'],
    },
  };
}

export async function loadMarketplaceState(): Promise<MarketplaceState> {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MarketplaceState;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.listings)) {
        if (!parsed.users.some((u) => u.id === DEMO_ADMIN_ID)) {
          const demoHash = await hashPassword('demo1234');
          const patched: MarketplaceState = {
            ...parsed,
            users: [buildSeedAdmin(demoHash), ...parsed.users],
          };
          saveMarketplaceState(patched);
          return patched;
        }
        return parsed;
      }
    }
  } catch {
    // Corrupted local store falls back cleanly to initial state
  }
  const initial = await createInitialState();
  saveMarketplaceState(initial);
  return initial;
}

export function saveMarketplaceState(state: MarketplaceState): void {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota error ignored gracefully
  }
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      localStorage.setItem(SESSION_KEY, userId);
    } else {
      localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}
