// Saved decks for testing, shown on the Sample decks page (route "/samples").
// Decklists use Moxfield's plain-text format with "Commander" / "Deck" headers added,
// so partner commanders are recognized.
// Commander images are hard-coded links to Scryfall's image server (cards.scryfall.io),
// which has no rate limit, so the page doesn't need any API calls to show them.

export interface SampleDeck {
  id: string;              // used to track the deck in lists (MongoDB id for saved decks)
  name: string;
  commanders: { name: string; imageUrl: string }[];
  decklist: string;
  notes?: string;
  rating?: number | null;  // your own 1-10 power level rating, to compare with the calculated one
  builtIn?: boolean;       // true = hard-coded below and can't be removed
}

export const SAMPLE_DECKS: SampleDeck[] = [
  {
    id: 'rograkh-ardenn',
    builtIn: true,
    name: 'Rograkh/Ardenn Budget Boros B4',
    commanders: [
      { name: 'Rograkh, Son of Rohgahh',
        imageUrl: 'https://cards.scryfall.io/normal/front/a/4/a4fab67f-00c2-4125-9262-d21a29411797.jpg?1783928807' },
      { name: 'Ardenn, Intrepid Archaeologist',
        imageUrl: 'https://cards.scryfall.io/normal/front/7/2/728b802c-969b-4865-b7a0-871c585d097a.jpg?1783928890' },
    ],
    decklist: `Commander
1 Ardenn, Intrepid Archaeologist (CMR) 10
1 Rograkh, Son of Rohgahh (CMR) 197

Deck
1 Angelic Gift (BFZ) 19
1 Archon of Emeria (MB2) 4
1 Banishing Light (PLST) JOU-5
1 Blackblade Reforged (DOM) 211
1 Blacksmith's Talent (BLB) 125
1 Blessed Breath (CHK) 1
1 Blood Moon (A25) 122
1 Boros Guildgate (DDL) 33
1 Borrowed Knowledge (SOS) 178
1 Bulk Up (FDN) 80
1 Colossus Hammer (FIC) 338
1 Command Tower (SCD) 297
1 Control of the Court (MB2) 189
1 Crumb and Get It (BLB) 8
1 Dog Umbra (MH3) 22
1 Dragonfire Blade (PTDM) 240p
1 Dreadmaw's Ire (LCI) 147
1 Faithless Looting (LCC) 225
1 Fleetfeather Sandals (THS) 216
1 Furycalm Snarl (SOC) 375
1 Ghostly Prison (PLST) CHK-10
1 Gods Willing (CN2) 88
1 Grab the Prize (DSK) 138
1 Holdout Settlement (OGW) 172
1 Hot Soup (M15) 219
1 Inquisitor's Flail (ISD) 227
1 Ishgard, the Holy See / Faith & Grief (FIN) 283
1 Joined Researchers / Secret Rendezvous (SOS) 23
1 Jolted Awake (MH3) 33
1 Kediss, Emberclaw Familiar (PLST) CMR-188
1 Kellan, the Fae-Blooded / Birthright Boon (WOE) 230
1 Kíli the Resourceful (HOB) 17
1 Leyline Axe (FDN) 129
1 Lifelink (M12) 24
1 Lightning Bolt (SUM) 162
1 Lion Sash (NEO) 26
1 Lorehold Charm (SOS) 200
1 Monumental Henge (MH3) 222
10 Mountain (BRO) 274
1 Oblation (C21) 97
1 Open the Armory (SOI) 32
9 Plains (DDP) 36
1 Planar Disruption (PLST) ONE-28
1 Powerbalance (MH3) 495 *F*
1 Pursue the Past (SOS) 216
1 Ragged Short Spear (HOB) 108
1 Razorgrass Ambush / Razorgrass Field (MH3) 238
1 Realmbreaker's Grasp (MOM) 33
1 Relic Seeker (ORI) 29
1 Reroute Systems (EOE) 31
1 Return to the Ranks (SOA) 11
1 Return Triumphant (WOE) 26
1 Reverent Mantra (MMQ) 44
1 Ricochet Trap (PLST) WWK-87
1 Ritual of Restoration (DST) 13
1 Rogue's Gloves (M19) 243
1 Rogue's Passage (UMA) 250
1 Saw (DSK) 254
1 Shardmage's Rescue (DSK) 29
1 Sheltered by Ghosts (DSK) 30
1 Sigil of Distinction (ALA) 219
1 Skrelv, Defector Mite (ONE) 33
1 Sol Ring (MSC) 211
1 Spectral Steel (J22) 247
1 Spirit Mantle (PLST) M12-35
1 Sram, Senior Edificer (SOC) 176
1 Steelshaper's Gift (5DN) 19
1 Sticky Fingers (PLST) SNC-124
1 Surge of Salvation (PLST) MOM-41
1 Swiftfoot Boots (FDC) 291
1 Swords to Plowshares (FRC) 37
1 Temple of Triumph (FDN) 705
1 Temur Battle Rage (CMM) 264
1 Thalia, Guardian of Thraben (MUL) 7
1 Thrill of Possibility (ELD) 146
1 Tormenting Voice (SOI) 186
1 Trapped in the Screen (DSK) 36
1 Two-Handed Axe / Sweeping Cleave (PLST) CLB-203
1 Unquestioned Authority (CNS) 85
1 Wind-Scarred Crag (CM2) 278
1 Witch's Mark (PLST) WOE-158`,
  },
  {
    id: 'kraum-tymna',
    builtIn: true,
    name: 'Kraum/Tymna B5',
    commanders: [
      { name: "Kraum, Ludevic's Opus",
        imageUrl: 'https://cards.scryfall.io/normal/front/5/5/557fcd17-6cb3-414a-b2b1-ea9ae32e5aec.jpg?1783937084' },
      { name: 'Tymna the Weaver',
        imageUrl: 'https://cards.scryfall.io/normal/front/b/c/bc7cbe9b-324e-42b8-94e2-36e91cb32163.jpg?1783937081' },
    ],
    decklist: `Commander
1 Kraum, Ludevic's Opus
1 Tymna the Weaver

Deck
1 Dragon's Rage Channeler
1 Esper Sentinel
1 Faerie Mastermind
1 Flamescroll Celebrant // Revel in Silence
1 Grand Abolisher
1 Lotho, Corrupt Shirriff
1 Mayhem Devil
1 Mockingbird
1 Professional Face-Breaker
1 Ragavan, Nimble Pilferer
1 Ranger-Captain of Eos
1 Simian Spirit Guide
1 Storm-Kiln Artist
1 Tataru Taru
1 Valley Floodcaller
1 Ad Nauseam
1 An Offer You Can't Refuse
1 Borne Upon a Wind
1 Brain Freeze
1 Chain of Vapor
1 Commandeer
1 Dark Ritual
1 Deflecting Swat
1 Dispel
1 Enlightened Tutor
1 Fierce Guardianship
1 Final Fortune
1 Firestorm
1 Flare of Duplication
1 Flusterstorm
1 Force of Negation
1 Force of Will
1 Gifts Ungiven
1 Into the Flood Maw
1 Intuition
1 Mental Misstep
1 Mindbreak Trap
1 Mystical Tutor
1 Orim's Chant
1 Pact of Negation
1 Permission Denied
1 Rain of Filth
1 Red Elemental Blast
1 Redirect Lightning
1 Silence
1 Sink into Stupor // Soporific Springs
1 Swan Song
1 Tainted Pact
1 Trickbind
1 Vampiric Tutor
1 Demonic Tutor
1 Diabolic Intent
1 Flash Photography
1 Gamble
1 Imperial Seal
1 Mnemonic Betrayal
1 Rite of Flame
1 Scheming Symmetry
1 Sevinne's Reclamation
1 Arcane Signet
1 Chrome Mox
1 Imposter Mech
1 Lion's Eye Diamond
1 Lotus Petal
1 Mana Vault
1 Mox Diamond
1 Mox Opal
1 Sol Ring
1 Copy Enchantment
1 Mirrormade
1 Mystic Remora
1 Rhystic Study
1 Smothering Tithe
1 Underworld Breach
1 Ancient Tomb
1 Arid Mesa
1 Badlands
1 City of Brass
1 City of Traitors
1 Command Tower
1 Emergence Zone
1 Exotic Orchard
1 Flooded Strand
1 Gemstone Caverns
1 Mana Confluence
1 Marsh Flats
1 Misty Rainforest
1 Otawara, Soaring City
1 Plateau
1 Polluted Delta
1 Scalding Tarn
1 Scrubland
1 Starting Town
1 Tarnished Citadel
1 Tundra
1 Underground Sea
1 Volcanic Island
1 Watery Grave`,
  },
];
