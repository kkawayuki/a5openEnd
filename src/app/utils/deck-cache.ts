// Browser cache of fully loaded decks (cards, cheapest prices, tutor/fast mana flags), so re-opening
// a deck within 24 hours makes no Scryfall requests. Scryfall asks apps to cache data for at least
// 24 hours (prices only update once a day). Only card DATA is cached: the power level is always
// recalculated from it, so formula changes still apply.
//
// Stored in localStorage under the deck's fingerprint. Every read/write is wrapped in try/catch:
// storage can be full, disabled, or unavailable (e.g. some private windows), and the app must still work.
import { Deck, DeckEntry, ScryfallCard } from '../models/card.model';

const KEY_PREFIX = 'deck-cache:v1:'; // bump the version if the cached shape changes
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface CacheEntry {
  fingerprint: string;  // checked on read, in case two fingerprints ever hash to the same key
  savedAt: number;
  deck: Deck;
}

/** The cached deck and when it was saved, or null if missing, expired, or unreadable. */
export function readCachedDeck(fingerprint: string): { deck: Deck; savedAt: Date } | null {
  try {
    const raw = localStorage.getItem(KEY_PREFIX + hash(fingerprint));
    if (!raw) return null;
    const entry: CacheEntry = JSON.parse(raw);
    if (entry.fingerprint !== fingerprint) return null;
    if (Date.now() - entry.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY_PREFIX + hash(fingerprint));
      return null;
    }
    return { deck: entry.deck, savedAt: new Date(entry.savedAt) };
  } catch {
    return null;
  }
}

/** Saves a fully loaded deck (only the card fields the app uses, to keep it small). */
export function writeCachedDeck(fingerprint: string, deck: Deck): void {
  const entry: CacheEntry = {
    fingerprint,
    savedAt: Date.now(),
    deck: { ...deck, commanders: deck.commanders.map(slimEntry), cards: deck.cards.map(slimEntry) },
  };
  try {
    localStorage.setItem(KEY_PREFIX + hash(fingerprint), JSON.stringify(entry));
  } catch {
    // probably full: drop old cached decks and try once more
    try {
      clearDeckCache();
      localStorage.setItem(KEY_PREFIX + hash(fingerprint), JSON.stringify(entry));
    } catch { /* give up quietly: caching is only a speed-up */ }
  }
}

/** Removes the cached copy of one deck (used by "refresh"). */
export function removeCachedDeck(fingerprint: string): void {
  try { localStorage.removeItem(KEY_PREFIX + hash(fingerprint)); } catch { }
}

function clearDeckCache(): void {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key?.startsWith(KEY_PREFIX)) localStorage.removeItem(key);
  }
}

/** Keeps only the ScryfallCard fields listed in models/card.model.ts (Scryfall sends ~70). */
function slimEntry(entry: DeckEntry): DeckEntry {
  const c = entry.card;
  if (!c) return entry;
  const card: ScryfallCard = {
    name: c.name, oracle_id: c.oracle_id, cmc: c.cmc, type_line: c.type_line,
    color_identity: c.color_identity, prices: c.prices, edhrec_rank: c.edhrec_rank,
    game_changer: c.game_changer, scryfall_uri: c.scryfall_uri, image_uris: c.image_uris,
    card_faces: c.card_faces?.map(f => ({ image_uris: f.image_uris })),
  };
  return { ...entry, card };
}

/** Short stable key for a (long) fingerprint string: FNV-1a hash, as hex. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16) + '-' + text.length;
}
