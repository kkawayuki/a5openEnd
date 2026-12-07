import { Injectable, computed, signal } from '@angular/core';
import { Observable, Subject, Subscription, defer, finalize, map, of, switchMap, take, tap } from 'rxjs';
import { CardFlag, Deck, DeckEntry, FlagSummary, ScryfallCard } from '../models/card.model';
import { CARD_FLAGS } from '../utils/card-flags';
import { LookupStage, ScryfallService } from './scryfall.service';
import { SavedDecksService } from './saved-decks.service';
import { SampleDeck } from '../data/sample-decks';
import { parseDecklist } from '../utils/decklist-parser';
import { computeStats } from '../utils/deck-stats';
import { deckFingerprint } from '../utils/deck-fingerprint';
import { readCachedDeck, removeCachedDeck, writeCachedDeck } from '../utils/deck-cache';

/**
 * Holds the currently imported deck so every page can read it.
 * Uses signals: when `deck` changes, `stats` recalculates and any template reading them updates.
 */
@Injectable({
  providedIn: 'root'
})
export class DeckService {
  readonly deck = signal<Deck | null>(null);
  readonly decklistText = signal(''); // the text the current deck was imported from (used when saving)
  readonly cachedAt = signal<Date | null>(null); // when the card data was fetched, if it came from the cache
  readonly stats = computed(() => {
    const deck = this.deck();
    return deck ? computeStats(deck) : null;
  });

  // Role flags (isFastMana, isTutor, isFreeSpell) load separately AFTER import (a few requests each),
  // so the deck page can show first.
  readonly flagsLoading = signal(false);
  readonly flagsFailed = signal(false);
  private flagSubscription?: Subscription;

  /** One row per flag: count and names of the deck's cards with that flag set to true. */
  readonly flagSummary = computed<FlagSummary[]>(() => {
    const deck = this.deck();
    if (!deck) return [];

    const entries = [...deck.commanders, ...deck.cards];
    return CARD_FLAGS.filter(f => !f.hidden).map(({ flag, label }) => {
      const matches = entries.filter(e => e[flag]);
      return {
        flag, label,
        count: matches.reduce((sum, e) => sum + e.quantity, 0),
        cards: matches.map(e => e.card?.name ?? e.name),
      };
    });
  });

  /**
   * Id of the sample deck the current deck came from (built-in or saved), or null for a pasted deck.
   * When set, the final power level is sent to the server once tutors/fast mana finish loading, so the
   * Sample decks page always shows the score from the latest formula.
   */
  // true while a deck is being imported (the card lookup, not the background role flags)
  readonly importing = signal(false);
  // what the loading overlay shows: the current step, and how much of the whole lookup is done (0-1).
  // null when there's nothing to count (e.g. a cached deck).
  readonly importProgress = signal<{ label: string; fraction: number } | null>(null);
  readonly sampleId = signal<string | null>(null);
  /** Name and notes of the sample the current deck was loaded from (pre-fills the save form). */
  readonly sampleDetails = signal<{ name: string; notes: string; rating: number | null; builtIn: boolean } | null>(null);

  // emits each time a background flag lookup finishes (successfully or not)
  private readonly flagsSettled = new Subject<void>();

  constructor(private scryfall: ScryfallService, private savedDecks: SavedDecksService) { }

  /**
   * Loads a sample deck all the way (cards, prices AND role flags), so its power level is final and
   * has been sent to the server. Used by "Reload all" on the Decks page. Uses the 24-hour cache when it can.
   */
  loadCompletely(sample: SampleDeck): Observable<void> {
    return this.importDecklist(sample.decklist, sample).pipe(
      // cached decks already have their flags; otherwise wait for the background lookup to finish
      switchMap(() => this.flagsLoading() ? this.flagsSettled.pipe(take(1)) : of(undefined)),
      map(() => undefined),
    );
  }

  /** Marks the current deck as a sample; reports its score now if the flags have already loaded. */
  linkToSample(id: string) {
    this.sampleId.set(id);
    if (!this.flagsLoading() && !this.flagsFailed()) this.reportPowerLevel();
  }

  /** Sends the current (complete) power level and color identity for the linked sample deck. Failures are ignored. */
  private reportPowerLevel() {
    const id = this.sampleId();
    const stats = this.stats();
    if (id && stats) {
      this.savedDecks.setDeckStats(id, {
        powerLevel: stats.powerLevel.score,
        colorIdentity: stats.colorIdentity,
        factors: Object.fromEntries(stats.powerLevel.factors.map(f => [f.label, f.value])),
      })
        .subscribe({ error: () => { } });
    }
  }

  /**
   * Looks up the role flags for the current deck in the background (cancels any lookup still running),
   * then sets isFastMana / isTutor / isFreeSpell to true or false on every entry.
   */
  private loadFlags(deck: Deck, fingerprint: string) {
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
        const complete = { ...deck, commanders: deck.commanders.map(withFlags), cards: deck.cards.map(withFlags) };
        this.deck.set(complete);
        this.flagsLoading.set(false);
        writeCachedDeck(fingerprint, complete); // only complete decks get cached
        this.reportPowerLevel(); // the score is final now (only matters for sample decks)
        this.flagsSettled.next();
      },
      error: () => {
        this.flagsFailed.set(true);
        this.flagsLoading.set(false);
        this.flagsSettled.next();
      },
    });
  }

  /**
   * Parses pasted text, looks every card up on Scryfall, and stores the result.
   * Commanders come from the text's "Commander" section, if it has one.
   * Pass the sample deck when loading one, so its stored power level gets refreshed and the
   * save form starts with its name and notes.
   *
   * If the same deck was fully loaded in the last 24 hours, the cached copy is used and no Scryfall
   * requests are made. `refresh: true` skips the cache and fetches fresh data.
   *
   * While it runs, `importing` is true (the app shows a full-screen "Loading…" overlay).
   */
  importDecklist(text: string, sample: SampleDeck | null = null, refresh = false): Observable<Deck> {
    return defer(() => {
      this.importing.set(true);
      this.importProgress.set(null);
      return this.lookUpDeck(text, sample, refresh);
    }).pipe(finalize(() => { // done, failed, or cancelled
      this.importing.set(false);
      this.importProgress.set(null);
    }));
  }

  private lookUpDeck(text: string, sample: SampleDeck | null, refresh: boolean): Observable<Deck> {
    const fingerprint = deckFingerprint(text);

    const cached = refresh ? null : readCachedDeck(fingerprint);
    if (cached) {
      return of(cached.deck).pipe(tap(deck => {
        this.flagSubscription?.unsubscribe(); // stop any lookup for a previous deck
        this.setCurrentDeck(deck, text, sample, cached.savedAt);
        this.flagsFailed.set(false);
        this.flagsLoading.set(false);  // cached decks already have their flags
        this.reportPowerLevel();       // recalculated with the current formula
      }));
    }
    if (refresh) removeCachedDeck(fingerprint);

    const { commanderNames, entries } = parseDecklist(text);

    const allNames = [...commanderNames, ...entries.map(e => e.name)];
    const progress = this.progressTracker(allNames.length);

    return this.scryfall.getCardsByName(allNames, progress).pipe(
      // step 2: once we know which cards they are, look up each one's cheapest printing
      switchMap(({ found, notFound, aliases }) =>
        this.scryfall.getCheapestPrices([...new Set(found.map(c => c.oracle_id))], progress).pipe(
          map(cheapest => ({ found, notFound, aliases, cheapest }))
        )
      ),
      map(({ found, notFound, aliases, cheapest }) => {
        const lookup = buildLookup(found);
        // alternate names (e.g. "Helm's Deep") point at the real card they were resolved to
        aliases.forEach((card, alias) => lookup.set(alias, card));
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
        this.setCurrentDeck(deck, text, sample, null);
        this.loadFlags(deck, fingerprint); // then fetch fast mana / tutor flags in the background
      })
    );
  }

  /**
   * Turns Scryfall's per-step reports into one overlay message and an overall fraction.
   * Each step's request count is only known when it starts, so until then it's estimated
   * (~1 request per 75 names to find cards, ~1 per 20 cards for prices).
   */
  private progressTracker(nameCount: number) {
    const labels: Record<LookupStage, string> = {
      cards: 'Looking up cards',
      names: 'Checking alternate card names',
      prices: 'Finding cheapest prices',
    };
    const totals: Record<LookupStage, number> = {
      cards: Math.ceil(nameCount / 75),
      names: 0,
      prices: Math.ceil(nameCount / 20),
    };
    const done: Record<LookupStage, number> = { cards: 0, names: 0, prices: 0 };

    return (stage: LookupStage, stageDone: number, stageTotal: number) => {
      totals[stage] = stageTotal;
      done[stage] = stageDone;
      const all = totals.cards + totals.names + totals.prices;
      const finished = done.cards + done.names + done.prices;
      this.importProgress.set({
        label: `${labels[stage]} (${Math.min(stageDone + 1, stageTotal)} of ${stageTotal})`,
        fraction: all ? finished / all : 0,
      });
    };
  }

  /** Re-imports the current deck with fresh Scryfall data, ignoring the cache. */
  refresh(): Observable<Deck> {
    const sample = this.sampleDetails();
    const id = this.sampleId();
    return this.importDecklist(
      this.decklistText(),
      id && sample ? { id, ...sample, decklist: '', commanders: [] } : null,
      true,
    );
  }

  /** Stores everything the pages read about the newly loaded deck. */
  private setCurrentDeck(deck: Deck, text: string, sample: SampleDeck | null, cachedAt: Date | null) {
    this.deck.set(deck); // the deck page reads this
    this.decklistText.set(text);
    this.cachedAt.set(cachedAt);
    this.sampleId.set(sample?.id ?? null);
    this.sampleDetails.set(sample
      ? { name: sample.name, notes: sample.notes ?? '', rating: sample.rating ?? null, builtIn: !!sample.builtIn }
      : null);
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
