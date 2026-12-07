import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, concat, defer, delay, map, of, switchMap, tap, throwError, toArray } from 'rxjs';
import { ScryfallCard } from '../models/card.model';
import { lowestPrice } from '../utils/deck-stats';

interface CollectionResponse {
  data: ScryfallCard[];
  not_found: { name: string }[];
}

interface SearchResponse {
  data: ScryfallCard[];
}

/** Steps of a deck lookup, for progress reports. */
export type LookupStage = 'cards' | 'names' | 'prices';
/** Called when a step starts (done = 0) and after each of its requests finishes. */
export type ProgressReport = (stage: LookupStage, done: number, total: number) => void;

/** Talks to the Scryfall API. Only this file knows Scryfall's URLs and response format. */
@Injectable({
  providedIn: 'root'
})
export class ScryfallService {
  private readonly collectionUrl = 'https://api.scryfall.com/cards/collection';
  private readonly searchUrl = 'https://api.scryfall.com/cards/search';
  private readonly namedUrl = 'https://api.scryfall.com/cards/named';
  private readonly maxNameRetries = 10;      // most alternate-name lookups per deck (one request each)
  private readonly collectionBatchSize = 75; // Scryfall's max identifiers per /cards/collection request
  private readonly searchBatchSize = 20;     // search queries are cut off around 1000 characters
  private readonly maxQueryLength = 990;     // stay just under that cutoff
  private readonly oracleIdTermLength = 49;  // "oracleid:<36-char id> or " per card
  // Scryfall limits /cards/search and /cards/collection to ~2 requests/second; going faster gets
  // "rate-limited" errors and repeated violations can get you blocked. 550ms leaves a small margin.
  private readonly requestGapMs = 550;

  constructor(private http: HttpClient) { }

  /**
   * Looks up many cards by name. A 100-card deck becomes 2 requests, sent one after another
   * to respect Scryfall's rate limit.
   *
   * Names the bulk lookup doesn't know are retried one by one with /cards/named, which also understands
   * alternate names, e.g. "Helm's Deep" (a Lord of the Rings printing of Shinka, the Bloodsoaked Keep).
   * `aliases` maps each such typed name (lowercase) to the card it turned out to be.
   */
  getCardsByName(names: string[], progress?: ProgressReport): Observable<{
    found: ScryfallCard[];
    notFound: string[];
    aliases: Map<string, ScryfallCard>;
  }> {
    const requests = chunk(names, this.collectionBatchSize).map(batch =>
      this.http.post<CollectionResponse>(this.collectionUrl, {
        identifiers: batch.map(name => ({ name })),
      })
    );

    return this.inSequence(requests, (done, total) => progress?.('cards', done, total)).pipe(
      map(responses => ({
        found: responses.flatMap(r => r.data),
        notFound: responses.flatMap(r => r.not_found.map(nf => nf.name)),
      })),
      switchMap(({ found, notFound }) => {
        if (notFound.length === 0) return of({ found, notFound, aliases: new Map<string, ScryfallCard>() });

        // retry each unknown name (capped, so a pasted typo-filled list can't trigger dozens of requests)
        const retries = notFound.slice(0, this.maxNameRetries).map(name =>
          this.http.get<ScryfallCard>(this.namedUrl, { params: { exact: name } }).pipe(
            map(card => ({ name, card: card as ScryfallCard | null })),
            // 404 = really not a card; any other failure also just leaves it "not found"
            catchError(() => of({ name, card: null }))
          )
        );

        return this.inSequence(retries, (done, total) => progress?.('names', done, total)).pipe(
          map(results => {
            const aliases = new Map<string, ScryfallCard>();
            for (const { name, card } of results) {
              if (card) aliases.set(name.toLowerCase(), card);
            }
            return {
              found: [...found, ...aliases.values()],
              notFound: notFound.filter(name => !aliases.has(name.toLowerCase())),
              aliases,
            };
          })
        );
      })
    );
  }

  /**
   * Finds each card's cheapest nonzero USD price across ALL printings.
   * Uses search with `prefer:usd-low`, which returns one printing per card: the cheapest priced one.
   * Returns a map of oracle_id -> price.
   */
  getCheapestPrices(oracleIds: string[], progress?: ProgressReport): Observable<Map<string, number>> {
    const requests = chunk(oracleIds, this.searchBatchSize).map(batch =>
      this.http.get<SearchResponse>(this.searchUrl, {
        params: { q: `(${batch.map(id => `oracleid:${id}`).join(' or ')}) prefer:usd-low` },
      })
    );

    return this.inSequence(requests, (done, total) => progress?.('prices', done, total)).pipe(
      map(responses => {
        const prices = new Map<string, number>();
        for (const card of responses.flatMap(r => r.data)) {
          const price = lowestPrice(card.prices);
          if (price !== null) prices.set(card.oracle_id, price);
        }
        return prices;
      })
    );
  }

  /**
   * For each search query, finds which of the given cards match it.
   * Card data doesn't include oracle tags, so this runs searches like
   * `(oracleid:a or oracleid:b ...) (otag:tutor ...)`: one per query per batch of cards.
   * Returns one Set of matching oracle_ids per query, in the same order as `queries`.
   */
  getMatchingCards(oracleIds: string[], queries: string[]): Observable<Set<string>[]> {
    const jobs = queries.flatMap((query, index) => {
      // longer queries leave less room for ids in Scryfall's ~1000-character limit
      const idsPerBatch = Math.floor((this.maxQueryLength - query.length - 6) / this.oracleIdTermLength);
      return chunk(oracleIds, idsPerBatch).map(batch => ({ index, query, batch }));
    });

    const requests = jobs.map(({ index, query, batch }) =>
      this.http.get<SearchResponse>(this.searchUrl, {
        params: { q: `(${batch.map(id => `oracleid:${id}`).join(' or ')}) (${query})` },
      }).pipe(
        // Scryfall answers "no matches" with a 404; any other error (e.g. rate limit) is a real failure
        catchError((err: HttpErrorResponse) => err.status === 404 ? of({ data: [] }) : throwError(() => err)),
        map(response => ({ index, ids: response.data.map(c => c.oracle_id) }))
      )
    );

    return this.inSequence(requests).pipe(
      map(results => {
        const matches = queries.map(() => new Set<string>());
        for (const { index, ids } of results) {
          ids.forEach(id => matches[index].add(id));
        }
        return matches;
      })
    );
  }

  /**
   * Runs requests one at a time with a short gap between them, then emits all results as an array.
   * `onProgress(done, total)` is called when it starts and after each request.
   */
  private inSequence<T>(requests: Observable<T>[], onProgress?: (done: number, total: number) => void): Observable<T[]> {
    return defer(() => {
      let done = 0;
      onProgress?.(0, requests.length);
      return concat(...requests.map(r => r.pipe(
        delay(this.requestGapMs),
        tap(() => onProgress?.(++done, requests.length)),
      ))).pipe(toArray());
    });
  }
}

/** Splits an array into pieces of at most `size` items. */
function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
