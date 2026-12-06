import { Component, Input } from '@angular/core';
import { FlagSummary } from '../../models/card.model';

/** Counts of cards per role (game changers, salt, fast mana, tutors). Click a row to see which cards. */
@Component({
  selector: 'app-tag-breakdown',
  standalone: true,
  imports: [],
  templateUrl: './tag-breakdown.component.html',
  styleUrl: './tag-breakdown.component.css'
})
export class TagBreakdownComponent {
  @Input({ required: true }) summary!: FlagSummary[];
  @Input() loading = false;
  @Input() failed = false;
  @Input() gameChangers: string[] = []; // from the card data itself, so available right away
  @Input() totalSalt = 0;
  @Input() saltyCards: string[] = []; // "Rhystic Study (2.82)", saltiest first
  @Input() bracketLabel = '';          // e.g. "Bracket 3+ (Upgraded)", decided by the game changer count
}
