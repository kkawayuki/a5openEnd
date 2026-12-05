// Turns pasted decklist text (e.g. a Moxfield "Export > Text" copy) into quantity/name pairs.
// Handles lines like:
//   1 Sol Ring
//   1x Sol Ring
//   1 Sol Ring (CMM) 400 *F*
//   1 Delver of Secrets // Insectile Aberration   (or a single "/", as Moxfield exports it)
// and optional section headers ("Commander", "Deck", "Sideboard", ...).
// Without a "Commander" section, the first card is used as the commander.

export interface ParsedDecklist {
  commanderNames: string[];
  entries: { quantity: number; name: string }[];
}

const SECTION_HEADER = /^(commanders?|deck|mainboard|main|sideboard|maybeboard|companion|tokens?)\s*:?$/i;
const CARD_LINE = /^(\d+)x?\s+(.+)$/i;
const SKIPPED_SECTIONS = ['sideboard', 'maybeboard', 'companion', 'token', 'tokens'];

export function parseDecklist(text: string): ParsedDecklist {
  const result: ParsedDecklist = { commanderNames: [], entries: [] };
  let section = 'deck';

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('//')) continue;

    // section headers change where the following lines go
    const header = line.match(SECTION_HEADER);
    if (header) {
      section = header[1].toLowerCase();
      continue;
    }
    if (SKIPPED_SECTIONS.includes(section)) continue;

    const match = line.match(CARD_LINE);
    if (!match) continue; // ignore anything that isn't "<number> <name>"

    const quantity = parseInt(match[1], 10);
    const name = cleanCardName(match[2]);

    if (section.startsWith('commander')) {
      result.commanderNames.push(name);
    } else {
      result.entries.push({ quantity, name });
    }
  }

  // No "Commander" section: treat the first card as the commander (Moxfield lists commanders first).
  // Partner decks need a "Commander" section to get both commanders.
  if (result.commanderNames.length === 0 && result.entries.length > 0) {
    result.commanderNames.push(result.entries.shift()!.name);
  }
  return result;
}

/**
 * Strips Moxfield extras: foil markers (*F*), set code + collector number, tags, and back faces.
 * Back faces matter because Scryfall only matches double-faced/split cards by their FRONT name
 * ("Fire" finds "Fire // Ice", but "Fire // Ice" and "Fire / Ice" are both not found).
 */
export function cleanCardName(name: string): string {
  return name
    .replace(/\s+#.*$/, '')                        // tags:  "Sol Ring #ramp"
    .replace(/\s+\*[A-Z]+\*$/i, '')                // foil:  "*F*", "*E*"
    .replace(/\s+\([A-Z0-9-]+\)(\s+\S+)?$/i, '')   // set:   "(CMM) 400"
    .split(/\s+\/{1,2}\s+/)[0]                     // DFCs:  "A / B" or "A // B" -> "A"
    .trim();
}
