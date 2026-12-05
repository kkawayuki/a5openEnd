// Pure functions that turn a Deck into DeckStats. No Angular here, so it's easy to test and tweak.
import { Bracket, Deck, DeckEntry, DeckStats, PowerLevel } from '../models/card.model';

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
  const countFlag = (flag: 'isFastMana' | 'isTutor') =>
    all.filter(e => e[flag]).reduce((sum, e) => sum + e.quantity, 0);
  const tutorCount = countFlag('isTutor');
  const fastManaCount = countFlag('isFastMana');

  // buckets 0,1,2,3,4,5,6,7+
  const manaCurve = new Array(8).fill(0);
  for (const e of nonLands) {
    manaCurve[Math.min(Math.floor(e.card!.cmc), 7)] += e.quantity;
  }

  const gameChangers = all.filter(e => e.card!.game_changer).map(e => e.card!.name);

  // most popular commander's rank (partners: take the better one)
  const ranks = deck.commanders.map(c => c.card?.edhrec_rank).filter((r): r is number => r !== undefined);
  const commanderRank = ranks.length ? Math.min(...ranks) : null;

  const colorIdentity = [...new Set(deck.commanders.flatMap(c => c.card?.color_identity ?? []))];

  return {
    totalCards, totalPrice, totalManaValue, averageManaValue, manaCurve, gameChangers, commanderRank,
    colorIdentity, tutorCount, fastManaCount,
    minimumBracket: minimumBracket(gameChangers.length),
    powerLevel: computePowerLevel({ totalManaValue, tutorCount, totalPrice, fastManaCount }),
  };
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
  tutorCount: number;
  totalPrice: number;
  fastManaCount: number;
}

/**
 * Heuristic 1-10 power level. Each factor is scaled to 0-1, then combined by weight.
 * Weights are final; the per-factor scaling (the thresholds in each comment) are PLACEHOLDERS
 * to be revised. Weights must add up to 1.
 */
export function computePowerLevel(inputs: PowerLevelInputs): PowerLevel {
  const { totalManaValue, tutorCount, totalPrice, fastManaCount } = inputs;
  const clamp = (n: number) => Math.max(0, Math.min(1, n));

  const factors = [
    // total MV 250+ -> 0, 140 or lower -> 1 (lower total = cheaper, faster deck)
    { label: 'Total mana value', weight: 0.40, value: clamp((250 - totalManaValue) / (250 - 140)) },
    // PLACEHOLDER: 0 tutors -> 0, 6+ -> 1
    { label: 'Tutors', weight: 0.30, value: clamp(tutorCount / 6) },
    // PLACEHOLDER: $100 -> 0, $5000 -> 1 (log scale, so each doubling counts the same)
    { label: 'Deck price', weight: 0.15, value: clamp(Math.log10(Math.max(totalPrice, 1) / 100) / Math.log10(50)) },
    // 0-1 fast mana -> 0 (almost every deck runs Sol Ring, so the first piece doesn't count),
    // then each piece from the 2nd on adds 20%, reaching the max at 6+
    { label: 'Fast mana', weight: 0.15, value: clamp((fastManaCount - 1) / 5) },
  ];

  const weighted = factors.reduce((sum, f) => sum + f.value * f.weight, 0);
  return { score: Math.round((1 + 9 * weighted) * 10) / 10, factors };
}
