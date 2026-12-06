// Runs the app as a normal long-lived server: locally (cd server, then npm start) or on hosts like Render.
// On Vercel this file isn't used; api/index.mjs serves the same app as a serverless function instead.
import app, { connect } from './app.js';

const { PORT = 3000 } = process.env;

// connect at startup so a wrong MONGODB_URI shows up right away instead of on the first request
try {
  await connect();
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
  process.exit(1);
}

app.listen(PORT, () => console.log(`Listening on port ${PORT}`));
