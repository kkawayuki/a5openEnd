import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Top bar shown on every page (placed in app.component.html). */
@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent {
}
