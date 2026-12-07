// Data shapes used across the app.

/** The subset of a Scryfall card object this app uses. Full reference: https://scryfall.com/docs/api/cards */
export interface ScryfallCard {
  name: string;
  oracle_id: string;           // same for every printing of a card (used to find the cheapest printing)
  cmc: number;                 // mana value
  type_line: string;
  color_identity: string[];
  prices: { usd: string | null; usd_foil: string | null; usd_etched: string | null };
  edhrec_rank?: number;        // lower = more popular on EDHREC
  game_changer?: boolean;      // on the official Commander "Game Changers" list
  scryfall_uri: string;
  image_uris?: { small: string; normal: string };
  card_faces?: { image_uris?: { small: string; normal: string } }[]; // double-faced cards keep images here
}

/** One line of a decklist, e.g. "1 Sol Ring". `card` is filled in after the Scryfall lookup. */
export interface DeckEntry {
  quantity: number;
  name: string;
  card?: ScryfallCard;
  cheapestPrice?: number;      // lowest nonzero USD price across all printings
  // Role flags from Scryfall oracle-tag searches (see utils/card-flags.ts).
  // undefined = not looked up yet; they load in the background after import.
  isFastMana?: boolean;
  isTutor?: boolean;
  isFreeSpell?: boolean;
  isAnyCardTutor?: boolean;   // tutor that can find ANY card (Demonic, Vampiric), not just one type
}

/** An imported deck after the Scryfall lookup. */
export interface Deck {
  commanders: DeckEntry[];
  cards: DeckEntry[];          // the 99/98 (everything except the commanders)
  notFound: string[];          // names Scryfall couldn't match
}

/** Numbers calculated from a deck, shown on the deck page. */
export interface DeckStats {
  totalCards: number;
  totalPrice: number;
  totalManaValue: number;      // non-land cards in the 99 only
  averageManaValue: number;    // non-land cards only
  manaCurve: number[];         // index = mana value, last bucket = 7+
  gameChangers: string[];
  commanderRank: number | null;
  colorIdentity: string[];
  tutorCount: number;
  fastManaCount: number;
  freeSpellCount: number;
  minimumBracket: Bracket;     // from game changer count; not part of the power level
  totalSalt: number;           // EDHREC salt scores summed over the deck
  saltyCards: string[];        // "Rhystic Study (2.82)", saltiest first
  powerLevel: PowerLevel;
}

/** Lowest Commander bracket the deck's game changer count allows. */
export interface Bracket {
  bracket: number;
  label: string;
}

/** Final 2-10 score plus each factor's 0-1 sub-score, so the UI can explain the number. */
export interface PowerLevel {
  score: number;
  factors: { label: string; value: number; weight: number }[];
}

/** The yes/no role flags each card can have. */
export type CardFlag = 'isFastMana' | 'isTutor' | 'isFreeSpell' | 'isAnyCardTutor';

/** One row of the flag breakdown: how many cards in the deck have this flag. */
export interface FlagSummary {
  flag: CardFlag;
  label: string;
  count: number;               // counts quantity, e.g. 3 copies = 3
  cards: string[];
}
