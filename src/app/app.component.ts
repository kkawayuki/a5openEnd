import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { DeckService } from './services/deck.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, NavbarComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  title = 'a5';
  readonly Math = Math; // for rounding in the template

  // read by the template to show the loading overlay while a deck is being looked up
  constructor(public deckService: DeckService) { }
}
