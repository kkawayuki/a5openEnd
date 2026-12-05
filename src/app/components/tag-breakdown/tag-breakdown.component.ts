import { Component, Input } from '@angular/core';
import { FlagSummary } from '../../models/card.model';

/** Counts of cards per role flag (fast mana, tutors). Click a row to see which cards. */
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
}
