import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DeckService } from '../../services/deck.service';

/** Import page (route "/"): paste a decklist, look it up, then go to the deck page. */
@Component({
  selector: 'app-home',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent {
  decklistText = '';
  loading = false;
  error = '';

  constructor(private deckService: DeckService, private router: Router) { }

  importDeck() {
    this.loading = true;
    this.error = '';
    this.deckService.importDecklist(this.decklistText).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/deck']);
      },
      error: () => {
        this.loading = false;
        this.error = 'Could not reach Scryfall. Check your connection and try again.';
      },
    });
  }
}
