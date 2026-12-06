import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DeckService } from '../../services/deck.service';
import { SavedDecksService } from '../../services/saved-decks.service';
import { DeckEntry } from '../../models/card.model';
import { deckFingerprint } from '../../utils/deck-fingerprint';
import { SAMPLE_DECKS } from '../../data/sample-decks';

/**
 * Form on the deck page that saves the current deck (with a name and notes) to the Sample decks page.
 * In testing mode, if the deck was loaded from a protected sample, the form edits that sample's name and
 * description instead (protected samples can't be saved over).
 */
@Component({
  selector: 'app-save-deck',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './save-deck.component.html',
  styleUrl: './save-deck.component.css'
})
export class SaveDeckComponent implements OnInit {
  name = '';
  notes = '';
  rating: number | null = null; // your own 1-10 power level (optional)
  saving = false;
  saved = false;
  replaced = false; // true if an identical saved deck was overwritten
  error = '';
  testing = false;  // server is in testing mode

  constructor(private deckService: DeckService, private savedDecks: SavedDecksService) { }

  /** Id of the protected sample this deck was loaded from, if editing it is allowed (testing mode only). */
  get editableSampleId(): string | null {
    const id = this.deckService.sampleId();
    return this.testing && id && this.deckService.sampleDetails()?.builtIn ? id : null;
  }

  ngOnInit() {
    // production (or no server) by default: editing samples only works if the server says it's testing
    this.savedDecks.getConfig().subscribe({
      next: config => this.testing = config.testing,
      error: () => { },
    });

    // loaded from the Sample decks page: start with that sample's name, notes and rating
    const sample = this.deckService.sampleDetails();
    if (sample) {
      this.name = sample.name;
      this.notes = sample.notes;
      this.rating = sample.rating;
      return;
    }
    // otherwise default to the commanders, e.g. "Kraum, Ludevic's Opus / Tymna the Weaver"
    const commanders = this.deckService.deck()?.commanders ?? [];
    this.name = commanders.map(c => c.card?.name ?? c.name).join(' / ');
  }

  /** The rating box, cleaned: empty -> null, otherwise a 1-10 number with 1 decimal (undefined = invalid). */
  private cleanRating(): number | null | undefined {
    if (this.rating === null || (this.rating as unknown) === '') return null;
    const n = Number(this.rating);
    return n >= 1 && n <= 10 ? Math.round(n * 10) / 10 : undefined;
  }

  save() {
    const deck = this.deckService.deck();
    if (!deck) return;

    const rating = this.cleanRating();
    if (rating === undefined) {
      this.error = 'Your rating must be a number from 1 to 10 (or leave it empty).';
      return;
    }

    const sampleId = this.editableSampleId;
    if (sampleId) {
      this.updateSample(sampleId, rating);
      return;
    }

    const decklist = this.deckService.decklistText();
    const fingerprint = deckFingerprint(decklist);

    // built-in decks aren't in the database, so they can't be replaced: say so instead
    const builtIn = SAMPLE_DECKS.find(d => deckFingerprint(d.decklist) === fingerprint);
    if (builtIn) {
      this.error = `This is the same deck as the built-in sample "${builtIn.name}".`;
      return;
    }

    this.saving = true;
    this.error = '';
    this.savedDecks.save({
      name: this.name.trim(),
      notes: this.notes.trim(),
      rating,
      decklist,
      fingerprint,
      commanders: deck.commanders.map(c => ({ name: c.card?.name ?? c.name, imageUrl: imageUrl(c) })),
    }).subscribe({
      next: result => {
        this.saving = false;
        this.saved = true;
        this.replaced = result.replaced;
        // the deck is now a sample: store its power level (now, or when tutors/fast mana finish loading)
        this.deckService.linkToSample(result.id);
      },
      error: err => {
        this.saving = false;
        // show the server's validation message if it sent one
        this.error = err.error?.error ?? 'Could not save. Is the server running? (cd server, then npm start)';
      },
    });
  }

  /** Testing mode: changes a protected sample's name, description and rating. */
  private updateSample(sampleId: string, rating: number | null) {
    this.saving = true;
    this.error = '';
    this.savedDecks.setDetails(sampleId, { name: this.name.trim(), notes: this.notes.trim(), rating }).subscribe({
      next: stored => {
        this.saving = false;
        this.saved = true;
        this.replaced = true;
        // keep the deck page in step, so saving again starts from the new values
        this.deckService.sampleDetails.update(d => d && {
          ...d, name: stored.name ?? d.name, notes: stored.notes ?? d.notes, rating: stored.rating ?? null,
        });
      },
      error: err => {
        this.saving = false;
        this.error = err.error?.error ?? 'Could not save. Is the server running? (cd server, then npm start)';
      },
    });
  }
}

/** Card image for a commander; double-faced cards keep their images on each face. */
function imageUrl(entry: DeckEntry): string {
  const card = entry.card;
  return card?.image_uris?.normal ?? card?.card_faces?.[0]?.image_uris?.normal ?? '';
}
