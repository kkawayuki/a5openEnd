// A deck's "fingerprint": its cards in a standard form, so two pastes of the same deck match even if
// they differ in order, set codes, foil markers, capitalization, or "1x" vs "1".
// Used to replace an existing saved sample instead of saving a duplicate.
import { parseDecklist } from './decklist-parser';

export function deckFingerprint(decklistText: string): string {
  const { commanderNames, entries } = parseDecklist(decklistText);

  // add up repeated lines ("1 Island" twice = "2 island")
  const counts = new Map<string, number>();
  for (const e of entries) {
    const name = e.name.toLowerCase();
    counts.set(name, (counts.get(name) ?? 0) + e.quantity);
  }

  const lines = [
    ...commanderNames.map(n => `commander ${n.toLowerCase()}`),
    ...[...counts].map(([name, qty]) => `${qty} ${name}`),
  ];
  return lines.sort().join('\n');
}
