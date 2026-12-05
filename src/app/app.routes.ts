import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home/home.component';
import { DeckPageComponent } from './pages/deck-page/deck-page.component';
import { SamplesComponent } from './pages/samples/samples.component';
import { AboutComponent } from './pages/about/about.component';

// URL -> page component. Anything unknown goes back to the import page.
export const routes: Routes = [
  { path: '', component: HomeComponent },
  { path: 'deck', component: DeckPageComponent },
  { path: 'samples', component: SamplesComponent },
  { path: 'about', component: AboutComponent },
  { path: '**', redirectTo: '' },
];
