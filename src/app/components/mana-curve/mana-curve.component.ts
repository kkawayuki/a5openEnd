import { Component, Input } from '@angular/core';
import { DecimalPipe } from '@angular/common';

/**
 * Bar chart of how many non-land cards cost 0, 1, 2 ... 7+ mana (plain CSS, no chart library),
 * with the deck's total and average mana value underneath.
 */
@Component({
  selector: 'app-mana-curve',
  standalone: true,
  imports: [DecimalPipe],
  templateUrl: './mana-curve.component.html',
  styleUrl: './mana-curve.component.css'
})
export class ManaCurveComponent {
  @Input({ required: true }) curve!: number[];
  @Input({ required: true }) totalManaValue!: number;
  @Input({ required: true }) averageManaValue!: number;

  get max(): number {
    return Math.max(...this.curve, 1); // avoid dividing by 0 on an empty deck
  }

  /** Label under each bar: "0", "1", ... "7+". */
  bucketLabel(index: number): string {
    return index === this.curve.length - 1 ? index + '+' : String(index);
  }
}
