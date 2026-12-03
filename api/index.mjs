// Vercel serverless entry: the whole Express API runs as one function.
// `npm run build` compiles server/src into server/dist before this is bundled.
import mongoose from 'mongoose';
import { createApp } from '../server/dist/app.js';
import { env } from '../server/dist/config/env.js';

// Kept between invocations while the function stays warm, so each request
// doesn't open a new MongoDB connection.
let app;
let connecting;

function connect() {
  connecting ??= mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5 }).catch((err) => {
    connecting = undefined; // let the next request try again
    throw err;
  });
  return connecting;
}

export default async function handler(req, res) {
  try {
    await connect();
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Styloom is having trouble reaching its database. Please try again shortly.' }));
    return;
  }
  app ??= createApp();
  return app(req, res);
}
