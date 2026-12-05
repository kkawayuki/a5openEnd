import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  // provideHttpClient() lets services inject HttpClient to call Scryfall
  providers: [provideRouter(routes), provideHttpClient()]
};
