import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { DeckService } from '../../services/deck.service';
import { SAMPLE_DECKS, SampleDeck } from '../../data/sample-decks';

/** Sample decks page (route "/samples"): saved test decks shown by their commanders' card images. */
@Component({
  selector: 'app-samples',
  standalone: true,
  imports: [],
  templateUrl: './samples.component.html',
  styleUrl: './samples.component.css'
})
export class SamplesComponent {
  decks = SAMPLE_DECKS;
  loadingId: string | null = null; // which deck is being imported (disables all Load buttons)
  error = '';

  constructor(private deckService: DeckService, private router: Router) { }

  /** Imports the sample deck the same way the Import page does, then shows it on the deck page. */
  loadDeck(deck: SampleDeck) {
    this.loadingId = deck.id;
    this.error = '';
    this.deckService.importDecklist(deck.decklist).subscribe({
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
}
