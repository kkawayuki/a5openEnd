import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SampleDeck } from '../data/sample-decks';

/** What the save form sends; the server adds id and createdAt. */
export type NewSavedDeck = Omit<SampleDeck, 'id' | 'builtIn'> & {
  fingerprint: string;   // see utils/deck-fingerprint.ts: an identical saved deck gets replaced
};

/** Latest stats stored for a deck each time it's loaded (shown on the Sample decks page). */
/** Editable details of a sample deck (send only the ones being changed; rating null clears it). */
export interface DeckDetails {
  name?: string;
  notes?: string;
  rating?: number | null;
}

export interface DeckStatsSummary {
  powerLevel?: number;      // missing until the deck has been loaded once
  colorIdentity?: string[]; // missing for decks whose stats were stored before colors were added
  name?: string;            // edited name for decks that only exist in the code (testing mode)
  notes?: string;           // edited description for decks that only exist in the code (testing mode)
  rating?: number | null;   // your own rating for decks that only exist in the code (testing mode)
  factors?: Record<string, number>; // each power level factor's 0-1 score (sent, not read back)
}

/** Server response to a save: the stored deck, and whether it replaced an identical one. */
export type SaveResult = SampleDeck & { replaced: boolean };

/**
 * Saves and loads user decks (and every sample deck's latest power level and colors) through our Express server
 * (server/index.js), which stores them in MongoDB Atlas. "/api" is forwarded to the server by
 * proxy.conf.json during `ng serve`.
 */
@Injectable({
  providedIn: 'root'
})
export class SavedDecksService {
  private readonly url = '/api/decks';
  private readonly statsUrl = '/api/deck-stats';

  constructor(private http: HttpClient) { }

  list(): Observable<SampleDeck[]> {
    return this.http.get<SampleDeck[]>(this.url);
  }

  save(deck: NewSavedDeck): Observable<SaveResult> {
    return this.http.post<SaveResult>(this.url, deck);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${encodeURIComponent(id)}`);
  }

  /** Latest stored stats for each deck id (built-in and saved). */
  getDeckStats(): Observable<Record<string, DeckStatsSummary>> {
    return this.http.get<Record<string, DeckStatsSummary>>(this.statsUrl);
  }

  /** Whether the server is in testing mode (shows testing-only tools like editing descriptions). */
  getConfig(): Observable<{ testing: boolean }> {
    return this.http.get<{ testing: boolean }>('/api/config');
  }

  /** Testing mode only: changes a sample deck's name, description and/or your rating. Returns what was stored. */
  setDetails(deckId: string, details: DeckDetails): Observable<{ deckId: string } & DeckDetails> {
    return this.http.put<{ deckId: string } & DeckDetails>(
      `/api/deck-details/${encodeURIComponent(deckId)}`, details);
  }

  setDeckStats(deckId: string, stats: DeckStatsSummary): Observable<unknown> {
    return this.http.put(`${this.statsUrl}/${encodeURIComponent(deckId)}`, stats);
  }
}
