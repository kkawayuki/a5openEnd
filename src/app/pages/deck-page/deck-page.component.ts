import { Component } from '@angular/core';
import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DeckService } from '../../services/deck.service';
import { PowerMeterComponent } from '../../components/power-meter/power-meter.component';
import { StatTileComponent } from '../../components/stat-tile/stat-tile.component';
import { ManaCurveComponent } from '../../components/mana-curve/mana-curve.component';
import { CardListComponent } from '../../components/card-list/card-list.component';
import { TagBreakdownComponent } from '../../components/tag-breakdown/tag-breakdown.component';

/** Deck page (route "/deck"): reads the imported deck from DeckService and lays out the insights. */
@Component({
  selector: 'app-deck-page',
  standalone: true,
  imports: [CurrencyPipe, DecimalPipe, RouterLink,
            PowerMeterComponent, StatTileComponent, ManaCurveComponent, CardListComponent, TagBreakdownComponent],
  templateUrl: './deck-page.component.html',
  styleUrl: './deck-page.component.css'
})
export class DeckPageComponent {
  constructor(public deckService: DeckService) { }
}
