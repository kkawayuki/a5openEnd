import { Component, Input } from '@angular/core';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { DeckEntry } from '../../models/card.model';
import { cardPrice } from '../../utils/deck-stats';

/**
 * The deck's cards, most expensive first. Tutors, fast mana and game changers are shown up front;
 * everything else is in a collapsed "Other cards" section. Card names link to Scryfall.
 */
@Component({
  selector: 'app-card-list',
  standalone: true,
  imports: [CurrencyPipe, NgTemplateOutlet],
  templateUrl: './card-list.component.html',
  styleUrl: './card-list.component.css'
})
export class CardListComponent {
  @Input({ required: true }) entries!: DeckEntry[];

  get sorted(): DeckEntry[] {
    return [...this.entries].sort((a, b) => cardPrice(b) - cardPrice(a));
  }

  /** Tutors and fast mana (once the background lookup finishes) and game changers. */
  get keyCards(): DeckEntry[] {
    return this.sorted.filter(isKeyCard);
  }

  get otherCards(): DeckEntry[] {
    return this.sorted.filter(e => !isKeyCard(e));
  }

  price(entry: DeckEntry): number {
    return cardPrice(entry);
  }
}

function isKeyCard(entry: DeckEntry): boolean {
  return !!entry.isTutor || !!entry.isFastMana || !!entry.card?.game_changer;
}
