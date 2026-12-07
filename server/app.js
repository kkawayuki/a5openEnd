// Express API for user-saved sample decks, stored in MongoDB Atlas.
// The browser never sees the database password: only this server does (from .env locally, or the
// hosting service's environment variables when deployed).
//
// This file only BUILDS the Express app; something else runs it:
//   - locally: server/index.js starts it on a port (cd server, then npm start)
//   - on Vercel: api/index.mjs hands it to Vercel as a serverless function for every /api/* request
// If dist/a5/browser exists (after `npm run build`), it also serves the Angular app on the same address,
// for hosts like Render that run this as one long-lived server.
//
// Routes (all JSON):
//   GET    /api/decks                 list saved decks, newest first
//   POST   /api/decks                 save a deck  { name, notes, decklist, fingerprint, commanders, powerLevel? }
//                                     a saved deck with the same fingerprint is REPLACED instead of duplicated
//   DELETE /api/decks/:id             remove a saved deck (and its stored stats); protected samples can't be removed
//
// Decks with builtIn: true in the database are protected samples: they can't be deleted, and saving an
// identical deck won't overwrite them. That flag is only set directly in the database, never through the API.
//   GET    /api/deck-stats            { [deckId]: { powerLevel, colorIdentity, notes } } for built-in and saved decks
//   PUT    /api/deck-stats/:deckId    store a deck's latest stats  { powerLevel, colorIdentity, factors? }
//   GET    /api/config                { testing } so the app knows whether to show testing-only tools
//   GET    /api/health                { ok: true } for the hosting service's health check
//   PUT    /api/deck-details/:deckId  edit any sample deck's name/description/rating { name?, notes?, rating? }
//                                     (TESTING MODE ONLY)
//
// Testing mode: APP_MODE=testing in .env. Anything else (or unset) is production, where testing-only
// routes are refused. The server enforces this; the app only uses it to show or hide buttons.
import express from 'express';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MongoClient, ObjectId } from 'mongodb';

const { MONGODB_URI, DB_NAME = 'edh-insights', APP_MODE = 'production' } = process.env;
const TESTING = APP_MODE === 'testing';
const HAS_URI = !!MONGODB_URI && !MONGODB_URI.includes('<cluster-host>');

// Creating the client doesn't connect yet; connect() below does, once, on the first request that needs it.
// (Serverless functions start fresh often, so connecting lazily keeps cold starts simple.)
const client = HAS_URI ? new MongoClient(MONGODB_URI) : null;
const db = client?.db(DB_NAME);
const decks = db?.collection('decks');
// Deck stats (power level, color identity) live in their own collection keyed by deck id, so built-in
// decks (which only exist in the Angular code, not in the database) can have them too.
// (The collection is named "powerLevels" because that's all it held at first.)
const powerLevels = db?.collection('powerLevels');

let ready = null;
/** Connects to MongoDB and makes sure the indexes exist. Safe to call on every request. */
export function connect() {
  if (!client) {
    return Promise.reject(new Error('MONGODB_URI is missing (set it in server/.env, or in the hosting environment variables).'));
  }
  ready ??= (async () => {
    await client.connect();
    // One saved deck per fingerprint. "partial" so older decks saved before fingerprints existed are allowed.
    await decks.createIndex(
      { fingerprint: 1 },
      { unique: true, partialFilterExpression: { fingerprint: { $type: 'string' } } }
    );
    console.log(`Connected to MongoDB database "${DB_NAME}" (${TESTING ? 'TESTING mode' : 'production mode'})`);
  })().catch(err => {
    ready = null; // try again on the next request instead of staying broken
    throw err;
  });
  return ready;
}

const app = express();
app.disable('x-powered-by');  // don't advertise the framework
app.set('trust proxy', 1);    // hosting services sit behind one proxy; use the real client address
app.use(express.json({ limit: '100kb' }));

// Every /api route except these two needs the database. If connecting fails, the error handler
// at the bottom answers with a 500 and the details go to the server log.
app.use('/api', async (req, res, next) => {
  if (req.path !== '/health' && req.path !== '/config') await connect();
  next();
});

// Limits keep one request from storing huge documents.
const LIMITS = { name: 100, notes: 2000, decklist: 20000, commanders: 4 };
const IMAGE_HOST = 'https://cards.scryfall.io/'; // only allow Scryfall card images
const DECK_ID = /^[a-z0-9-]{1,64}$/i;           // built-in ids ("kraum-tymna") and MongoDB ids
const COLORS = ['W', 'U', 'B', 'R', 'G'];

/** A power level must be a number from 1 to 10; returns it rounded to 1 decimal, or null. */
function cleanPowerLevel(value) {
  return typeof value === 'number' && value >= 1 && value <= 10 ? Math.round(value * 10) / 10 : null;
}

/**
 * Your own power level rating: a number from 1 to 10 (rounded to 1 decimal), or null/missing for none.
 * Returns { rating } or { error }.
 */
function cleanRating(value) {
  if (value === undefined || value === null || value === '') return { rating: null };
  const rating = cleanPowerLevel(value);
  return rating === null ? { error: 'Your rating must be a number from 1 to 10.' } : { rating };
}

/**
 * Per-factor power level scores, e.g. { "Tutors": 0.5 }: up to 12 labels, each scored 0-1.
 * Returns the cleaned object, undefined if not sent, or null if invalid.
 */
function cleanFactors(value) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > 12) return null;
  const clean = {};
  for (const [label, score] of entries) {
    if (label.length > 40 || typeof score !== 'number' || !(score >= 0 && score <= 1)) return null;
    clean[label] = Math.round(score * 1000) / 1000;
  }
  return clean;
}

/** Color identity must be a list of W/U/B/R/G; returns it deduplicated in WUBRG order, or null. */
function cleanColorIdentity(value) {
  if (!Array.isArray(value) || !value.every(c => COLORS.includes(c))) return null;
  return COLORS.filter(c => value.includes(c));
}

/** Checks and cleans a deck from the request body. Returns { deck } or { error }. */
function validateDeck(body) {
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const notes = typeof body?.notes === 'string' ? body.notes.trim() : '';
  const decklist = typeof body?.decklist === 'string' ? body.decklist.trim() : '';
  const fingerprint = typeof body?.fingerprint === 'string' ? body.fingerprint : '';
  const commanders = Array.isArray(body?.commanders) ? body.commanders : [];

  if (!name || name.length > LIMITS.name) return { error: `Name is required (max ${LIMITS.name} characters).` };
  if (notes.length > LIMITS.notes) return { error: `Notes can be at most ${LIMITS.notes} characters.` };
  if (!decklist || decklist.length > LIMITS.decklist) return { error: 'Decklist is required and must be under 20,000 characters.' };
  if (!fingerprint || fingerprint.length > LIMITS.decklist) return { error: 'Missing deck fingerprint.' };
  if (commanders.length > LIMITS.commanders) return { error: 'Too many commanders.' };
  const { rating, error: ratingError } = cleanRating(body?.rating);
  if (ratingError) return { error: ratingError };

  const cleanCommanders = [];
  for (const c of commanders) {
    if (typeof c?.name !== 'string' || !c.name.trim() || c.name.length > 200) return { error: 'Invalid commander name.' };
    const imageUrl = typeof c.imageUrl === 'string' && c.imageUrl.startsWith(IMAGE_HOST) ? c.imageUrl : '';
    cleanCommanders.push({ name: c.name.trim(), imageUrl });
  }

  return { deck: { name, notes, rating, decklist, fingerprint, commanders: cleanCommanders } };
}

/** Converts a MongoDB document to what the app expects (string id instead of _id). */
const toJson = ({ _id, ...rest }) => ({ id: _id.toString(), ...rest });

/** Saves (or overwrites) a deck's stats. */
const storeStats = (deckId, stats) =>
  powerLevels.updateOne({ _id: deckId }, { $set: { ...stats, updatedAt: new Date() } }, { upsert: true });

app.get('/api/decks', async (req, res, next) => {
  try {
    const docs = await decks.find().sort({ createdAt: -1 }).limit(200).toArray();
    res.json(docs.map(toJson));
  } catch (err) { next(err); }
});

app.post('/api/decks', async (req, res, next) => {
  try {
    const { deck, error } = validateDeck(req.body);
    if (error) return res.status(400).json({ error });

    // an identical protected sample can't be overwritten
    const sample = await decks.findOne({ fingerprint: deck.fingerprint, builtIn: true });
    if (sample) return res.status(409).json({ error: `This is the same deck as the sample "${sample.name}".` });

    // Insert, or replace the deck with the same fingerprint (keeps its id and original createdAt).
    const result = await decks.findOneAndUpdate(
      { fingerprint: deck.fingerprint },
      { $set: { ...deck, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
      { upsert: true, returnDocument: 'after', includeResultMetadata: true }
    );
    const saved = toJson(result.value);
    const replaced = !!result.lastErrorObject?.updatedExisting;

    const powerLevel = cleanPowerLevel(req.body?.powerLevel);
    if (powerLevel !== null) await storeStats(saved.id, { powerLevel });

    res.status(replaced ? 200 : 201).json({ ...saved, replaced });
  } catch (err) { next(err); }
});

app.delete('/api/decks/:id', async (req, res, next) => {
  try {
    if (!ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid deck id.' });
    const _id = new ObjectId(req.params.id);
    if (await decks.findOne({ _id, builtIn: true })) {
      return res.status(403).json({ error: 'Sample decks cannot be removed.' });
    }
    const result = await decks.deleteOne({ _id, builtIn: { $ne: true } });
    if (result.deletedCount === 0) return res.status(404).json({ error: 'Deck not found.' });
    await powerLevels.deleteOne({ _id: req.params.id });
    res.status(204).end();
  } catch (err) { next(err); }
});

app.get('/api/deck-stats', async (req, res, next) => {
  try {
    const docs = await powerLevels.find().limit(500).toArray();
    res.json(Object.fromEntries(docs.map(d => [d._id, { powerLevel: d.powerLevel, colorIdentity: d.colorIdentity, name: d.name, notes: d.notes, rating: d.rating }])));
  } catch (err) { next(err); }
});

app.put('/api/deck-stats/:deckId', async (req, res, next) => {
  try {
    const { deckId } = req.params;
    const powerLevel = cleanPowerLevel(req.body?.powerLevel);
    const colorIdentity = cleanColorIdentity(req.body?.colorIdentity);
    const factors = cleanFactors(req.body?.factors);
    if (!DECK_ID.test(deckId)) return res.status(400).json({ error: 'Invalid deck id.' });
    if (powerLevel === null) return res.status(400).json({ error: 'powerLevel must be a number from 1 to 10.' });
    if (colorIdentity === null) return res.status(400).json({ error: 'colorIdentity must be a list of W, U, B, R, G.' });
    if (factors === null) return res.status(400).json({ error: 'factors must map up to 12 labels to scores from 0 to 1.' });
    // per-factor scores are kept so the formula can be compared against personal ratings later
    await storeStats(deckId, factors ? { powerLevel, colorIdentity, factors } : { powerLevel, colorIdentity });
    res.json({ deckId, powerLevel, colorIdentity });
  } catch (err) { next(err); }
});

app.get('/api/config', (req, res) => res.json({ testing: TESTING }));
app.get('/api/health', (req, res) => res.json({ ok: true }));

/**
 * Edits a sample deck's name, description and/or your own power level rating. Saved decks are updated in the decks collection; decks
 * that only exist in the Angular code (e.g. "kraum-tymna") have their edits stored with their stats instead.
 * Send only the fields being changed.
 */
app.put('/api/deck-details/:deckId', async (req, res, next) => {
  try {
    if (!TESTING) return res.status(403).json({ error: 'Sample decks can only be edited in testing mode.' });

    const { deckId } = req.params;
    if (!DECK_ID.test(deckId)) return res.status(400).json({ error: 'Invalid deck id.' });

    const changes = {};
    if (req.body?.name !== undefined) {
      const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
      if (!name || name.length > LIMITS.name) {
        return res.status(400).json({ error: `Name must be 1 to ${LIMITS.name} characters.` });
      }
      changes.name = name;
    }
    if (req.body?.notes !== undefined) {
      const notes = typeof req.body.notes === 'string' ? req.body.notes.trim() : null;
      if (notes === null || notes.length > LIMITS.notes) {
        return res.status(400).json({ error: `Notes must be text of at most ${LIMITS.notes} characters.` });
      }
      changes.notes = notes;
    }
    if (req.body?.rating !== undefined) {
      const { rating, error } = cleanRating(req.body.rating);
      if (error) return res.status(400).json({ error });
      changes.rating = rating;
    }
    if (Object.keys(changes).length === 0) return res.status(400).json({ error: 'Nothing to change.' });

    const update = { $set: { ...changes, updatedAt: new Date() } };
    if (ObjectId.isValid(deckId)) {
      const result = await decks.updateOne({ _id: new ObjectId(deckId) }, update);
      if (result.matchedCount > 0) return res.json({ deckId, ...changes });
    }
    await powerLevels.updateOne({ _id: deckId }, update, { upsert: true });
    res.json({ deckId, ...changes });
  } catch (err) { next(err); }
});

// Unknown /api routes get a JSON 404 (not the app's HTML page).
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// The built Angular app, if it exists (run `npm run build` in the project root first).
// Any other path gets index.html, so reloading /deck or /samples works (Angular's router takes over).
const APP_DIR = fileURLToPath(new URL('../dist/a5/browser', import.meta.url));
if (existsSync(APP_DIR)) {
  app.use(express.static(APP_DIR, { index: false, maxAge: '1h' }));
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: APP_DIR }));
  console.log(`Serving the Angular app from ${APP_DIR}`);
}

// Last-resort error handler: log details on the server, send a generic message to the browser.
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error.' });
});

export default app;
