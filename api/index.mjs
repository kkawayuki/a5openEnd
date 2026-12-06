// Vercel serverless function: every /api/* request is sent here (see the rewrites in vercel.json),
// and the Express app from server/app.js handles it with the same routes as when run locally.
// Set MONGODB_URI, DB_NAME and APP_MODE in Vercel: Project > Settings > Environment Variables.
export { default } from '../server/app.js';
