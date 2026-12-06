import { Component, Input } from '@angular/core';
import { DecimalPipe, PercentPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PowerLevel } from '../../models/card.model';

/** Shows the 1-10 power level score, plus a casual-to-competitive bar for each factor. */
@Component({
  selector: 'app-power-meter',
  standalone: true,
  imports: [DecimalPipe, PercentPipe, RouterLink],
  templateUrl: './power-meter.component.html',
  styleUrl: './power-meter.component.css'
})
export class PowerMeterComponent {
  @Input({ required: true }) powerLevel!: PowerLevel;
  @Input() pending = false; // true while tutor/fast mana flags are still loading
}
