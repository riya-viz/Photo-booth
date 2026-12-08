import { MongoClient } from 'mongodb';

// One shared connection, reused across hot reloads and serverless invocations.
export async function getDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is missing. Add it to .env.local and restart "npm run dev".');
  if (!globalThis._mongoClientPromise) {
    globalThis._mongoClientPromise = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 })
      .connect()
      .catch(err => { globalThis._mongoClientPromise = null; throw err; }); // retry next time
  }
  const client = await globalThis._mongoClientPromise;
  return client.db(process.env.MONGODB_DB || 'photobooth');
}

// Turns database errors into messages a human can act on.
export function friendlyError(e) {
  const m = String((e && e.message) || e);
  if (m.includes('MONGODB_URI')) return m;
  if (/auth|bad auth|Authentication failed/i.test(m)) return 'Database login failed: check the username/password in MONGODB_URI.';
  if (/ENOTFOUND|querySrv|getaddrinfo/i.test(m)) return 'Database address not found: check the cluster part of MONGODB_URI.';
  if (/Server selection timed out|timed out|ECONNREFUSED|whitelist|IP/i.test(m)) return 'Could not reach the database: in MongoDB Atlas > Network Access, allow 0.0.0.0/0.';
  return 'Server error: ' + m;
}