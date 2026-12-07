import { Component, Input } from '@angular/core';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { DeckEntry } from '../../models/card.model';
import { cardPrice } from '../../utils/deck-stats';

/**
 * The deck's cards, most expensive first. Tutors, fast mana and game changers are shown up front;
 * everything else is in a collapsed "Other cards" section. Card names link to Scryfall, and hovering
 * a row shows the card's image (served by Scryfall's image server, which has no rate limit).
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

  // card image shown next to the pointer, or null when nothing is hovered
  preview: { url: string; x: number; y: number } | null = null;
  private readonly previewWidth = 244;  // half of Scryfall's "normal" image size
  private readonly previewHeight = 340;
  private readonly gap = 16;            // distance from the pointer

  price(entry: DeckEntry): number {
    return cardPrice(entry);
  }

  showPreview(entry: DeckEntry, event: MouseEvent) {
    const url = imageUrl(entry);
    this.preview = url ? { url, ...this.placeNear(event.clientX, event.clientY) } : null;
  }

  movePreview(event: MouseEvent) {
    if (this.preview) this.preview = { ...this.preview, ...this.placeNear(event.clientX, event.clientY) };
  }

  /** Keyboard users: show the image beside the focused link. */
  showPreviewAt(entry: DeckEntry, event: FocusEvent) {
    const url = imageUrl(entry);
    const rect = (event.target as HTMLElement).getBoundingClientRect();
    this.preview = url ? { url, ...this.placeNear(rect.right, rect.top) } : null;
  }

  hidePreview() {
    this.preview = null;
  }

  /** Right of and below the point, flipped/clamped so the image stays inside the window. */
  private placeNear(px: number, py: number): { x: number; y: number } {
    let x = px + this.gap;
    if (x + this.previewWidth > window.innerWidth) x = px - this.gap - this.previewWidth;
    const y = Math.min(Math.max(py - this.previewHeight / 2, 8), window.innerHeight - this.previewHeight - 8);
    return { x: Math.max(x, 8), y };
  }
}

/** Scryfall image for a card; double-faced cards keep theirs on each face (front face shown). */
function imageUrl(entry: DeckEntry): string {
  const card = entry.card;
  return card?.image_uris?.normal ?? card?.card_faces?.[0]?.image_uris?.normal ?? '';
}

function isKeyCard(entry: DeckEntry): boolean {
  return !!entry.isTutor || !!entry.isFastMana || !!entry.isFreeSpell || !!entry.card?.game_changer;
}
