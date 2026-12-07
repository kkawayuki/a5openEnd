// Yes/no roles checked for every card. Each flag is a Scryfall search; a card gets the flag if it
// matches. Built from Scryfall oracle tags ("otags"), browsable at https://tagger.scryfall.com.
// Each flag costs a few extra requests for a 100-card deck (~1-3 seconds at Scryfall's rate limit).
import { CardFlag } from '../models/card.model';

export interface FlagDefinition {
  flag: CardFlag;  // property set on each DeckEntry
  label: string;   // what the deck page shows
  query: string;   // Scryfall search syntax
  hidden?: boolean; // used only in the power level, not listed under Card roles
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
    // Land tutors (Expedition Map, Crop Rotation, Sylvan Scrying) are excluded too: they made
    // land-heavy decks like 12post look much stronger than they play.
    query: 'otag:tutor -otag:ramp -otag:removal -otag:tutor-land -t:land',
  },
  {
    flag: 'isFreeSpell',
    label: 'Free interaction',
    // Scryfall has no "free spell" tag, so this combines oracle text with the pitch-spell tag:
    //   - alternative costs: Force of Will, Daze, Gush, Snuff Out, Mindbreak Trap
    //   - "if you control a commander, cast it for free": Fierce Guardianship, Deflecting Swat, Deadly Rollick
    //   - pitch/evoke spells: Solitude, Endurance (otag:pitch-spell)
    //   - pacts (0 mana now, pay next upkeep): Pact of Negation, Summoner's Pact
    //   - anything else costing 0: Lotus Petal, Moxen, Lion's Eye Diamond, Mishra's Bauble, Ornithopter
    //     (minus X costs like Walking Ballista, and suspend-only cards like Ancestral Vision, which
    //     can't be cast for free; 0-cost mana rocks also count as fast mana)
    // A few alternative costs aren't quite free (Devastating Mastery costs {2}{W}{W}), but they're rare.
    query: `(o:"rather than pay this spell's mana cost" or o:"cast this spell without paying its mana cost"`
      + ` or otag:pitch-spell or (mv=0 -t:land -m:X -kw:suspend))`
      // ...but only interaction: counterspells, removal, redirects and protection. Free card draw (Gush)
      // and 0-cost trinkets (Ornithopter, Memnite) inflated combo decks without making them stronger.
      + ` (otag:counterspell or otag:removal or otag:mass-removal or o:"target spell" or o:"target noncreature spell"`
      + ` or o:"gain indestructible" or o:"gain hexproof" or o:"phase out")`,
  },
  {
    flag: 'isAnyCardTutor',
    label: 'Any-card tutors',
    hidden: true,
    // tutors with no type restriction ("search your library for a card"): Demonic, Vampiric, Imperial Seal,
    // Gamble. They count fully in the power level; type-limited tutors (Chord of Calling, Enlightened
    // Tutor) count half. "card named" ones (Squadron Hawk) aren't real tutors.
    query: 'otag:tutor o:"search your library for a card" -o:"card named"',
  },
];
