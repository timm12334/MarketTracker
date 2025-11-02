#!/usr/bin/env node
import 'dotenv/config';
import { getDb, ensureCandlesCollection } from '../db/mongo';
import { fetchOHLC, normalizePair } from '../clients/kraken';
import { CandleDoc, bulkUpsertCandles, candleId, latestOpenTimeMs } from '../storage/candles';

const DAY_MS = 24 * 60 * 60 * 1000;

function parseArg(name: string): string | undefined {
  const flag = `--${name}`;
  const idx = process.argv.findIndex((a) => a === flag || a.startsWith(`${flag}=`));
  if (idx === -1) return undefined;
  const eq = process.argv[idx].indexOf('=');
  if (eq !== -1) return process.argv[idx].slice(eq + 1);
  return process.argv[idx + 1];
}

function intervalToMinutes(val?: string): number {
  if (!val || val === '1d' || val === '1440') return 1440;
  const n = Number(val);
  if (!Number.isNaN(n)) return n;
  throw new Error(`Unsupported interval: ${val}`);
}

async function syncPair(pair: string, intervalMinutes: number, startOverrideMs?: number) {
  const db = await getDb();
  await ensureCandlesCollection(db);
  const collName = process.env.MONGODB_CANDLES_COLLECTION || 'candles';
  const intervalLabel = intervalMinutes === 1440 ? '1d' : `${intervalMinutes}m`;

  let startMs = startOverrideMs;
  if (!startMs) {
    const last = await latestOpenTimeMs(db, pair, intervalLabel, collName);
    if (last != null) startMs = last + DAY_MS;
  }
  // If still undefined, start at epoch 0 to grab all available history
  const startSec = startMs ? Math.floor(startMs / 1000) : 0;

  let since = startSec;
  let total = 0;
  for (;;) {
    const { rows, last } = await fetchOHLC({ pair, intervalMinutes, sinceSec: since });
    if (!rows.length) break;
    const intervalMs = intervalMinutes * 60 * 1000;
    const docs: CandleDoc[] = rows.map((r) => {
      const openSec = r[0];
      const o = parseFloat(r[1]);
      const h = parseFloat(r[2]);
      const l = parseFloat(r[3]);
      const c = parseFloat(r[4]);
      const volume = parseFloat(r[6]);
      const trades = r[7];
      const openMs = openSec * 1000;
      const closeMs = openMs + intervalMs - 1;
      return {
        _id: candleId(pair, intervalLabel, openMs),
        meta: { symbol: pair, interval: intervalLabel },
        openTime: new Date(openMs),
        closeTime: new Date(closeMs),
        o, h, l, c,
        volume,
        quoteVolume: 0,
        trades,
        takerBuyBase: 0,
        takerBuyQuote: 0
      };
    });
    await bulkUpsertCandles(db, docs, collName);
    total += docs.length;
    if (last <= since) break; // no progress, stop
    since = last;
    // Small delay to be polite
    await new Promise((r) => setTimeout(r, 250));
  }
  // eslint-disable-next-line no-console
  console.log(`${pair} ${intervalLabel}: upserted ${total} candles`);
}

async function main() {
  const argPairs = parseArg('pairs') || process.env.KRAKEN_PAIRS || 'XBTUSD,ETHUSD';
  const interval = intervalToMinutes(parseArg('interval') || '1d');
  const startArg = parseArg('start');
  const startMs = startArg ? Date.parse(startArg) : undefined;
  if (startArg && Number.isNaN(startMs)) throw new Error(`Invalid --start date: ${startArg}`);

  const pairs = argPairs.split(',').map((s) => normalizePair(s.trim())).filter(Boolean);
  for (const p of pairs) {
    // eslint-disable-next-line no-console
    console.log(`Syncing Kraken ${p}…`);
    await syncPair(p, interval, startMs);
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

