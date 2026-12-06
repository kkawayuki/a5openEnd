import { Component } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DeckService } from '../../services/deck.service';
import { PowerMeterComponent } from '../../components/power-meter/power-meter.component';
import { StatTileComponent } from '../../components/stat-tile/stat-tile.component';
import { ManaCurveComponent } from '../../components/mana-curve/mana-curve.component';
import { CardListComponent } from '../../components/card-list/card-list.component';
import { TagBreakdownComponent } from '../../components/tag-breakdown/tag-breakdown.component';
import { SaveDeckComponent } from '../../components/save-deck/save-deck.component';

/** Deck page (route "/deck"): reads the imported deck from DeckService and lays out the insights. */
@Component({
  selector: 'app-deck-page',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, RouterLink,
            PowerMeterComponent, StatTileComponent, ManaCurveComponent, CardListComponent, TagBreakdownComponent,
            SaveDeckComponent],
  templateUrl: './deck-page.component.html',
  styleUrl: './deck-page.component.css'
})
export class DeckPageComponent {
  refreshing = false;

  constructor(public deckService: DeckService) { }

  /** Fetches fresh card data (prices, flags) from Scryfall instead of using the cached copy. */
  refresh() {
    this.refreshing = true;
    this.deckService.refresh().subscribe({
      next: () => this.refreshing = false,
      error: () => this.refreshing = false, // the cached deck stays on screen
    });
  }

  /** Color identity letters for the mana symbols (WUBRG); colorless decks show the colorless symbol. */
  colorSymbols(colors: string[]): string[] {
    return colors.length ? colors : ['C'];
  }
}
