import { Injectable, computed, signal } from '@angular/core';
import { Observable, Subscription, map, switchMap, tap } from 'rxjs';
import { CardFlag, Deck, DeckEntry, FlagSummary, ScryfallCard } from '../models/card.model';
import { CARD_FLAGS } from '../utils/card-flags';
import { ScryfallService } from './scryfall.service';
import { parseDecklist } from '../utils/decklist-parser';
import { computeStats } from '../utils/deck-stats';

/**
 * Holds the currently imported deck so every page can read it.
 * Uses signals: when `deck` changes, `stats` recalculates and any template reading them updates.
 */
@Injectable({
  providedIn: 'root'
})
export class DeckService {
  readonly deck = signal<Deck | null>(null);
  readonly stats = computed(() => {
    const deck = this.deck();
    return deck ? computeStats(deck) : null;
  });

  // Role flags (isFastMana, isTutor) load separately AFTER import (~10 requests),
  // so the deck page can show first.
  readonly flagsLoading = signal(false);
  readonly flagsFailed = signal(false);
  private flagSubscription?: Subscription;

  /** One row per flag: count and names of the deck's cards with that flag set to true. */
  readonly flagSummary = computed<FlagSummary[]>(() => {
    const deck = this.deck();
    if (!deck) return [];

    const entries = [...deck.commanders, ...deck.cards];
    return CARD_FLAGS.map(({ flag, label }) => {
      const matches = entries.filter(e => e[flag]);
      return {
        flag, label,
        count: matches.reduce((sum, e) => sum + e.quantity, 0),
        cards: matches.map(e => e.card?.name ?? e.name),
      };
    });
  });

  constructor(private scryfall: ScryfallService) { }

  /**
   * Looks up the role flags for the current deck in the background (cancels any lookup still running),
   * then sets isFastMana / isTutor to true or false on every entry.
   */
  private loadFlags(deck: Deck) {
    this.flagSubscription?.unsubscribe();
    this.flagsFailed.set(false);
    this.flagsLoading.set(true);

    const oracleIds = [...new Set(
      [...deck.commanders, ...deck.cards].filter(e => e.card).map(e => e.card!.oracle_id)
    )];

    this.flagSubscription = this.scryfall.getMatchingCards(oracleIds, CARD_FLAGS.map(f => f.query)).subscribe({
      next: matchesPerFlag => {
        const withFlags = (entry: DeckEntry): DeckEntry => {
          const flags: Partial<Record<CardFlag, boolean>> = {};
          CARD_FLAGS.forEach(({ flag }, i) => {
            flags[flag] = !!entry.card && matchesPerFlag[i].has(entry.card.oracle_id);
          });
          return { ...entry, ...flags };
        };
        this.deck.set({ ...deck, commanders: deck.commanders.map(withFlags), cards: deck.cards.map(withFlags) });
        this.flagsLoading.set(false);
      },
      error: () => {
        this.flagsFailed.set(true);
        this.flagsLoading.set(false);
      },
    });
  }

  /**
   * Parses pasted text, looks every card up on Scryfall, and stores the result.
   * Commanders come from the text's "Commander" section, if it has one.
   */
  importDecklist(text: string): Observable<Deck> {
    const { commanderNames, entries } = parseDecklist(text);

    const allNames = [...commanderNames, ...entries.map(e => e.name)];

    return this.scryfall.getCardsByName(allNames).pipe(
      // step 2: once we know which cards they are, look up each one's cheapest printing
      switchMap(({ found, notFound }) =>
        this.scryfall.getCheapestPrices([...new Set(found.map(c => c.oracle_id))]).pipe(
          map(cheapest => ({ found, notFound, cheapest }))
        )
      ),
      map(({ found, notFound, cheapest }) => {
        const lookup = buildLookup(found);
        const attach = (e: { quantity: number; name: string }): DeckEntry => {
          const card = lookup.get(e.name.toLowerCase());
          return { ...e, card, cheapestPrice: card ? cheapest.get(card.oracle_id) : undefined };
        };

        return {
          commanders: commanderNames.map(name => attach({ quantity: 1, name })),
          cards: entries.map(attach),
          notFound,
        };
      }),
      tap(deck => {
        this.deck.set(deck); // save it so the deck page can read it
        this.loadFlags(deck); // then fetch fast mana / tutor flags in the background
      })
    );
  }
}

/** Maps lowercase card name (and front-face name for double-faced cards) -> Scryfall card. */
function buildLookup(cards: ScryfallCard[]): Map<string, ScryfallCard> {
  const lookup = new Map<string, ScryfallCard>();
  for (const card of cards) {
    lookup.set(card.name.toLowerCase(), card);
    lookup.set(card.name.split(' // ')[0].toLowerCase(), card);
  }
  return lookup;
}
