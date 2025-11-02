import type { Db, Collection, Document } from 'mongodb';

export interface CandleDoc {
  _id: string; // `${symbol}|${interval}|${openTimeMs}`
  meta: { symbol: string; interval: string };
  openTime: Date;
  closeTime: Date;
  o: number;
  h: number;
  l: number;
  c: number;
  volume: number;
  quoteVolume: number;
  trades: number;
  takerBuyBase: number;
  takerBuyQuote: number;
}

export function candleId(symbol: string, interval: string, openTimeMs: number): string {
  return `${symbol}|${interval}|${openTimeMs}`;
}

export async function getCandlesCollection(db: Db, collectionName?: string): Promise<Collection<CandleDoc>> {
  const name = collectionName || process.env.MONGODB_CANDLES_COLLECTION || 'candles';
  return db.collection<CandleDoc>(name);
}

export async function latestOpenTimeMs(
  db: Db,
  symbol: string,
  interval: string,
  collectionName?: string
): Promise<number | null> {
  const coll = await getCandlesCollection(db, collectionName);
  const doc = await coll.find({ 'meta.symbol': symbol, 'meta.interval': interval }, { projection: { openTime: 1 } })
    .sort({ openTime: -1 })
    .limit(1)
    .next();
  return doc ? doc.openTime.getTime() : null;
}

export async function bulkUpsertCandles(
  db: Db,
  docs: CandleDoc[],
  collectionName?: string
): Promise<void> {
  if (!docs.length) return;
  const coll = await getCandlesCollection(db, collectionName);
  const ops = docs.map((doc) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: { $set: doc as unknown as Document },
      upsert: true
    }
  }));
  await coll.bulkWrite(ops, { ordered: false });
}

