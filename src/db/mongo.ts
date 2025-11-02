import { MongoClient, Db, Collection } from 'mongodb';

let cachedClient: MongoClient | null = null;

export async function getMongoClient(uri?: string): Promise<MongoClient> {
  if (cachedClient) return cachedClient;
  const resolved = uri || process.env.MONGODB_URI || 'mongodb://localhost:27017';
  const client = new MongoClient(resolved, {
    // sensible defaults; timeouts avoid hangs
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000
  });
  cachedClient = await client.connect();
  return cachedClient;
}

export async function getDb(dbName?: string, uri?: string): Promise<Db> {
  const client = await getMongoClient(uri);
  const resolved = dbName || process.env.MONGODB_DB || 'market_tracker';
  return client.db(resolved);
}

export async function ensureCandlesCollection(
  db: Db,
  collectionName?: string
): Promise<Collection> {
  const name = collectionName || process.env.MONGODB_CANDLES_COLLECTION || 'candles';
  const exists = await db.listCollections({ name }).hasNext();
  if (!exists) {
    await db.createCollection(name, {
      timeseries: {
        timeField: 'openTime',
        metaField: 'meta',
        granularity: 'days'
      }
    });
  }
  return db.collection(name);
}

