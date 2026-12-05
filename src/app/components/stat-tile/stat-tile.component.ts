import { Component, Input } from '@angular/core';

/** Small labeled number, e.g. "Total price / $412.50". */
@Component({
  selector: 'app-stat-tile',
  standalone: true,
  imports: [],
  templateUrl: './stat-tile.component.html',
  styleUrl: './stat-tile.component.css'
})
export class StatTileComponent {
  @Input({ required: true }) label!: string;
  @Input({ required: true }) value!: string | number;
  @Input() hint = ''; // optional small text under the value
  @Input() loading = false; // shows a spinner instead of the value
}
