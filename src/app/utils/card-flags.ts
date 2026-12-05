// Yes/no roles checked for every card. Each flag is a Scryfall search; a card gets the flag if it
// matches. Built from Scryfall oracle tags ("otags"), browsable at https://tagger.scryfall.com.
// Each flag costs ~5 extra requests for a 100-card deck (~3 seconds at Scryfall's rate limit).
import { CardFlag } from '../models/card.model';

export interface FlagDefinition {
  flag: CardFlag;  // property set on each DeckEntry
  label: string;   // what the deck page shows
  query: string;   // Scryfall search syntax
}

export const CARD_FLAGS: FlagDefinition[] = [
  {
    flag: 'isFastMana',
    label: 'Fast mana',
    // Scryfall has no "fast mana" tag, so: mana rocks costing 0-1 (Sol Ring, Moxen, Mana Vault)
    // plus rituals (Dark Ritual). -m:X drops X-cost rocks like Astral Cornucopia; -t:land drops lands.
    query: '(otag:mana-rock mv<=1 -m:X -t:land) or otag:ritual',
  },
  {
    flag: 'isTutor',
    label: 'Tutors',
    // otag:tutor alone also matches fetch lands, land ramp (Cultivate) and Path to Exile,
    // so those are excluded to keep "real" tutors (Demonic, Vampiric, Enlightened, Entomb...).
    query: 'otag:tutor -otag:ramp -otag:removal -t:land',
  },
];
