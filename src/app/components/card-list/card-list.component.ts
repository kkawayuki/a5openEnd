import { Component, Input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { DeckEntry } from '../../models/card.model';
import { cardPrice } from '../../utils/deck-stats';

/** Table of the deck's cards, most expensive first. Card names link to Scryfall. */
@Component({
  selector: 'app-card-list',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './card-list.component.html',
  styleUrl: './card-list.component.css'
})
export class CardListComponent {
  @Input({ required: true }) entries!: DeckEntry[];

  get sorted(): DeckEntry[] {
    return [...this.entries].sort((a, b) => cardPrice(b) - cardPrice(a));
  }

  price(entry: DeckEntry): number {
    return cardPrice(entry);
  }
}
