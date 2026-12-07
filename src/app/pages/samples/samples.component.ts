import { Component, OnInit } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { catchError, concatMap, from, of, tap } from 'rxjs';
import { DeckService } from '../../services/deck.service';
import { DeckStatsSummary, SavedDecksService } from '../../services/saved-decks.service';
import { SAMPLE_DECKS, SampleDeck } from '../../data/sample-decks';

/**
 * Sample decks page (route "/samples"): the built-in test decks plus decks users saved to MongoDB.
 * Saved decks can be removed; built-in ones can't. In testing mode, a sample's name and description are
 * edited by loading it and using the save form on the deck page.
 */
@Component({
  selector: 'app-samples',
  standalone: true,
  imports: [NgTemplateOutlet],
  templateUrl: './samples.component.html',
  styleUrl: './samples.component.css'
})
export class SamplesComponent implements OnInit {
  savedDecks: SampleDeck[] = [];
  // latest score, colors and edited notes per deck id; decks never loaded have no entry
  deckStats: Record<string, DeckStatsSummary | undefined> = {};
  savedLoading = true;
  savedError = '';
  loadingId: string | null = null;  // deck being imported (disables all Load buttons)
  removingId: string | null = null; // deck being deleted
  error = '';

  // testing mode "Reload all": which deck is being reloaded (null when idle)
  reloadAllProgress: { done: number; total: number; name: string } | null = null;
  reloadAllFailed: string[] = [];
  testing = false;                  // server is in testing mode: show the badge

  constructor(
    private deckService: DeckService,
    private savedDecksService: SavedDecksService,
    private router: Router,
  ) { }

  /** Built-in decks first, then saved ones (newest first, as the server sends them). */
  get decks(): SampleDeck[] {
    return [...SAMPLE_DECKS, ...this.savedDecks];
  }

  /** Protected decks (built into the code, or marked builtIn in the database). */
  get sampleDecks(): SampleDeck[] {
    return this.decks.filter(d => d.builtIn);
  }

  /** Decks users saved from the deck page; these can be removed. */
  get userDecks(): SampleDeck[] {
    return this.decks.filter(d => !d.builtIn);
  }

  /**
   * Art-only crop of the first commander's card. Scryfall serves it at the same address as the
   * full card image with /art_crop/ in place of /normal/, so stored image links still work.
   */
  artUrl(deck: SampleDeck): string {
    return deck.commanders[0]?.imageUrl.replace('/normal/', '/art_crop/') ?? '';
  }

/**
   * Mana symbol images for a deck's color identity (WUBRG order), from Scryfall's symbol server.
   * Colorless decks get the colorless symbol; decks without stored stats yet get none.
   */
  colorSymbols(deck: SampleDeck): { color: string; url: string }[] {
    const colors = this.deckStats[deck.id]?.colorIdentity;
    if (!colors) return [];
    return (colors.length ? colors : ['C']).map(color => ({
      color,
      url: `https://svgs.scryfall.io/card-symbols/${color}.svg`,
    }));
  }

  /**
   * A deck's description: an edited one stored with its stats (decks that only exist in the code),
   * otherwise its own notes.
   */
  notesFor(deck: SampleDeck): string {
    return this.deckStats[deck.id]?.notes ?? deck.notes ?? '';
  }

  /** A deck's name: an edited one stored with its stats (decks that only exist in the code), otherwise its own. */
  nameFor(deck: SampleDeck): string {
    return this.deckStats[deck.id]?.name ?? deck.name;
  }

  /** Your own rating: an edited one stored with its stats (decks only in the code), otherwise the deck's. */
  ratingFor(deck: SampleDeck): number | null {
    const stats = this.deckStats[deck.id];
    return (stats && 'rating' in stats ? stats.rating : deck.rating) ?? null;
  }

  /**
   * How far the calculated power level is from your rating: "0.7 underrated" if you rate the deck
   * higher than the calculation, "1.2 overrated" if lower, "matches" if equal. Null if either is missing.
   */
  ratingDifference(deck: SampleDeck): { text: string; sign: 'up' | 'down' | 'same' } | null {
    const rating = this.ratingFor(deck);
    const calculated = this.deckStats[deck.id]?.powerLevel;
    if (rating === null || calculated === undefined) return null;
    const diff = Math.round((rating - calculated) * 10) / 10;
    if (diff === 0) return { text: 'matches', sign: 'same' };
    return diff > 0
      ? { text: `${diff.toFixed(1)} underrated`, sign: 'up' }
      : { text: `${Math.abs(diff).toFixed(1)} overrated`, sign: 'down' };
  }

  /** "Kraum, Ludevic's Opus / Tymna the Weaver" */
  commanderNames(deck: SampleDeck): string {
    return deck.commanders.map(c => c.name).join(' / ');
  }

  ngOnInit() {
    // production (or no server) by default: the testing badge only appears if the server says so
    this.savedDecksService.getConfig().subscribe({
      next: config => this.testing = config.testing,
      error: () => { },
    });

    // scores are optional extras: if this fails, cards just show "–"
    this.savedDecksService.getDeckStats().subscribe({
      next: stats => this.deckStats = stats,
      error: () => { },
    });

    this.savedDecksService.list().subscribe({
      next: decks => {
        this.savedDecks = decks;
        this.savedLoading = false;
      },
      error: () => {
        this.savedLoading = false;
        this.savedError = "Couldn't load saved decks. Is the server running? (cd server, then npm start)";
      },
    });
  }

  /** Imports the deck the same way the Import page does, then shows it on the deck page. */
  loadDeck(deck: SampleDeck) {
    this.loadingId = deck.id;
    this.error = '';
    // passing the deck lets the deck service store the recalculated power level once it's final,
    // and pre-fill the save form with this deck's name and notes
    this.deckService.importDecklist(deck.decklist, { ...deck, name: this.nameFor(deck), notes: this.notesFor(deck), rating: this.ratingFor(deck) }).subscribe({
      next: () => {
        this.loadingId = null;
        this.router.navigate(['/deck']);
      },
      error: () => {
        this.loadingId = null;
        this.error = 'Could not reach Scryfall. Check your connection and try again.';
      },
    });
  }

  /**
   * Testing mode: reloads every deck, one after another, so each stored power level and color identity
   * uses the current formula. Decks loaded in the last 24 hours come from the cache (instant);
   * the rest take a few seconds each of Scryfall lookups.
   */
  reloadAll() {
    const queue = this.decks;
    this.error = '';
    this.reloadAllFailed = [];
    this.reloadAllProgress = { done: 0, total: queue.length, name: '' };

    from(queue).pipe(
      concatMap(deck => {
        this.reloadAllProgress = { ...this.reloadAllProgress!, name: this.nameFor(deck) };
        const details = { ...deck, name: this.nameFor(deck), notes: this.notesFor(deck), rating: this.ratingFor(deck) };
        return this.deckService.loadCompletely(details).pipe(
          tap(() => {
            // show the new score right away (the server already has it)
            const stats = this.deckService.stats();
            if (stats && !this.deckService.flagsFailed()) {
              this.deckStats = {
                ...this.deckStats,
                [deck.id]: { ...this.deckStats[deck.id], powerLevel: stats.powerLevel.score, colorIdentity: stats.colorIdentity },
              };
            } else {
              this.reloadAllFailed.push(this.nameFor(deck));
            }
          }),
          // one deck failing (e.g. Scryfall hiccup) shouldn't stop the rest
          catchError(() => {
            this.reloadAllFailed.push(this.nameFor(deck));
            return of(undefined);
          }),
        );
      }),
      tap(() => this.reloadAllProgress = { ...this.reloadAllProgress!, done: this.reloadAllProgress!.done + 1 }),
    ).subscribe({
      complete: () => this.reloadAllProgress = null,
    });
  }

  removeDeck(deck: SampleDeck) {
    if (!confirm(`Remove "${this.nameFor(deck)}" from the sample decks?`)) return;

    this.removingId = deck.id;
    this.error = '';
    this.savedDecksService.remove(deck.id).subscribe({
      next: () => {
        this.savedDecks = this.savedDecks.filter(d => d.id !== deck.id);
        this.removingId = null;
      },
      error: () => {
        this.removingId = null;
        this.error = `Couldn't remove "${this.nameFor(deck)}". Try again.`;
      },
    });
  }
}
