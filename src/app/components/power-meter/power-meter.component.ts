import { Component, Input } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { PowerLevel } from '../../models/card.model';

/** Shows the 1-10 power level as a bar, plus how much each factor contributed. */
@Component({
  selector: 'app-power-meter',
  standalone: true,
  imports: [DecimalPipe, PercentPipe],
  templateUrl: './power-meter.component.html',
  styleUrl: './power-meter.component.css'
})
export class PowerMeterComponent {
  @Input({ required: true }) powerLevel!: PowerLevel;
  @Input() pending = false; // true while tutor/fast mana flags are still loading

  /** Bar fill as a CSS percentage: score 1 -> 0%, score 10 -> 100%. */
  get fillPercent(): string {
    return ((this.powerLevel.score - 1) / 9) * 100 + '%';
  }
}
