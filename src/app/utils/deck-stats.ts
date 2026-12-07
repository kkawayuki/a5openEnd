// Pure functions that turn a Deck into DeckStats. No Angular here, so it's easy to test and tweak.
import { Bracket, CardFlag, Deck, DeckEntry, DeckStats, PowerLevel, ScryfallCard } from '../models/card.model';
import { SALT_SCORES } from '../data/salt-scores';

export function computeStats(deck: Deck): DeckStats {
  const all = [...deck.commanders, ...deck.cards].filter(e => e.card);
  // check only the FRONT face's type, so modal double-faced cards like
  // "Razorgrass Ambush // Razorgrass Field" (Instant // Land) count as spells
  const nonLands = deck.cards.filter(e => e.card && !e.card.type_line.split(' // ')[0].includes('Land'));

  const totalCards = all.reduce((sum, e) => sum + e.quantity, 0);
  const totalPrice = all.reduce((sum, e) => sum + cardPrice(e) * e.quantity, 0);

  const nonLandCount = nonLands.reduce((sum, e) => sum + e.quantity, 0);
  const totalManaValue = nonLands.reduce((sum, e) => sum + e.card!.cmc * e.quantity, 0);
  const averageManaValue = nonLandCount ? totalManaValue / nonLandCount : 0;

  // role flags load in the background after import; until then these stay 0
  const countFlag = (flag: CardFlag) =>
    all.filter(e => e[flag]).reduce((sum, e) => sum + e.quantity, 0);
  const tutorCount = countFlag('isTutor');
  const fastManaCount = countFlag('isFastMana');
  const freeSpellCount = countFlag('isFreeSpell');
  // any-card tutors (Demonic, Vampiric) count 1, type-limited ones (Chord of Calling) count 0.5
  const tutorStrength = all
    .filter(e => e.isTutor)
    .reduce((sum, e) => sum + e.quantity * (e.isAnyCardTutor ? 1 : 0.5), 0);

  // buckets 0,1,2,3,4,5,6,7+
  const manaCurve = new Array(8).fill(0);
  for (const e of nonLands) {
    manaCurve[Math.min(Math.floor(e.card!.cmc), 7)] += e.quantity;
  }

  const gameChangers = all.filter(e => e.card!.game_changer).map(e => e.card!.name);

  // most popular commander's rank (partners: take the better one)
  const ranks = deck.commanders.map(c => c.card?.edhrec_rank).filter((r): r is number => r !== undefined);
  const commanderRank = ranks.length ? Math.min(...ranks) : null;

  // EDHREC salt: summed over every copy of every card (commanders included); unlisted cards are 0
  const salted = all
    .map(e => ({ name: e.card!.name, quantity: e.quantity, salt: saltScore(e.card!) }))
    .filter(c => c.salt > 0)
    .sort((a, b) => b.salt - a.salt);
  const totalSalt = Math.round(salted.reduce((sum, c) => sum + c.salt * c.quantity, 0) * 10) / 10;
  const saltyCards = salted.map(c => `${c.name} (${c.salt.toFixed(2)})`);

  const colorIdentity = [...new Set(deck.commanders.flatMap(c => c.card?.color_identity ?? []))];

  return {
    totalCards, totalPrice, totalManaValue, averageManaValue, manaCurve, gameChangers, commanderRank,
    colorIdentity, tutorCount, fastManaCount, freeSpellCount, totalSalt, saltyCards,
    minimumBracket: minimumBracket(gameChangers.length),
    powerLevel: computePowerLevel({ totalManaValue, tutorStrength, totalPrice, fastManaCount, freeSpellCount, totalSalt }),
  };
}

/** A card's EDHREC salt score (0 if it isn't among the saltiest cards in data/salt-scores.ts). */
export function saltScore(card: ScryfallCard): number {
  const name = card.name.toLowerCase();
  return SALT_SCORES[name] ?? SALT_SCORES[name.split(' // ')[0]] ?? 0;
}

/**
 * Lowest Commander bracket a deck can be in, based ONLY on its game changer count
 * (official brackets: 1-2 allow no game changers, 3 allows up to three, 4-5 allow any number).
 * Other bracket rules (mass land denial, extra turns, 2-card combos) aren't checked.
 * Not part of the power level.
 */
export function minimumBracket(gameChangerCount: number): Bracket {
  if (gameChangerCount === 0) return { bracket: 1, label: 'Bracket 1+ (Exhibition)' };
  if (gameChangerCount <= 3) return { bracket: 3, label: 'Bracket 3+ (Upgraded)' };
  return { bracket: 4, label: 'Bracket 4+ (Optimized)' };
}

/**
 * Price used for totals: the cheapest nonzero printing (looked up during import).
 * Falls back to the imported printing's lowest price if that lookup found nothing.
 */
export function cardPrice(entry: DeckEntry): number {
  if (entry.cheapestPrice !== undefined) return entry.cheapestPrice;
  return entry.card ? lowestPrice(entry.card.prices) ?? 0 : 0;
}

/** Lowest nonzero value among a printing's regular, foil, and etched USD prices (null if none). */
export function lowestPrice(prices: { usd: string | null; usd_foil: string | null; usd_etched: string | null }): number | null {
  const values = [prices.usd, prices.usd_foil, prices.usd_etched]
    .map(p => parseFloat(p ?? ''))
    .filter(p => p > 0);
  return values.length ? Math.min(...values) : null;
}

/** Inputs to the power level, gathered by computeStats(). */
export interface PowerLevelInputs {
  totalManaValue: number;      // sum of mana values of non-land cards in the 99
  tutorStrength: number;       // any-card tutors count 1, type-limited tutors 0.5 (land tutors aren't tutors)
  totalPrice: number;
  fastManaCount: number;
  freeSpellCount: number;      // interaction castable without paying mana (Force of Will, Fierce Guardianship...)
  totalSalt: number;           // sum of EDHREC salt scores
}

/**
 * Heuristic power level from 2 (nothing competitive about it) to 10. Each factor is scaled to 0-1, then combined by weight.
 * Weights are final; the per-factor scaling (the thresholds in each comment) are PLACEHOLDERS
 * to be revised. Weights must add up to 1.
 */
export function computePowerLevel(inputs: PowerLevelInputs): PowerLevel {
  const { totalManaValue, tutorStrength, totalPrice, fastManaCount, freeSpellCount, totalSalt } = inputs;
  const clamp = (n: number) => Math.max(0, Math.min(1, n));

  const factors = [
    // total MV 250+ -> 0, 140 or lower -> 1 (lower total = cheaper, faster deck)
    { label: 'Total mana value', weight: 0.30, value: clamp((250 - totalManaValue) / (250 - 140)) },
    // tutor strength 0 -> 0, 4+ -> 1 (e.g. 4 any-card tutors, or 8 type-limited ones)
    { label: 'Tutors', weight: 0.20, value: clamp(tutorStrength / 4) },
    // $40 or less -> 0, $200 -> 0.5 (middle), $1000+ -> 1.
    // Log scale: each 5x increase in price adds 0.5, so $200 sits halfway between $40 and $1000.
    { label: 'Deck price', weight: 0.15, value: clamp(Math.log(Math.max(totalPrice, 1) / 40) / Math.log(1000 / 40)) },
    // 0-1 fast mana -> 0 (almost every deck runs Sol Ring, so the first piece doesn't count),
    // then each piece from the 2nd on adds 20%, reaching the max at 6+
    { label: 'Fast mana', weight: 0.10, value: clamp((fastManaCount - 1) / 5) },
    // free interaction 0 -> 0, 8+ -> 1. Measured on the sample decks: most decks run 0-1,
    // the cEDH Kraum/Tymna list 7 and yuriko b4 9.
    { label: 'Free interaction', weight: 0.15, value: clamp(freeSpellCount / 8) },
    // total EDHREC salt: 0 -> 0, 60+ -> 1. Measured on the sample decks: casual decks land around 1-13,
    // focused B4 decks around 25-33, the cEDH Kraum/Tymna list around 72.
    // Salty cards overlap a lot with tutors/fast mana, which is why this weight stays small.
    { label: 'Salt', weight: 0.10, value: clamp(totalSalt / 60) },
  ];

  const weighted = factors.reduce((sum, f) => sum + f.value * f.weight, 0);
  // 2-10 rather than 1-10: fit to personal ratings of the sample decks (Dec 2026), where even the
  // most casual decks rated 3 and "1 + 9x" ran about half a point low across the board
  return { score: Math.round((2 + 8 * weighted) * 10) / 10, factors };
}
