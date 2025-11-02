#!/usr/bin/env node
import 'dotenv/config';
import { getDb, ensureCandlesCollection } from '../db/mongo';
import { fetchKlinesPage } from '../clients/binance';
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

function toStartMs(val?: string): number | undefined {
  if (!val) return undefined;
  const t = Date.parse(val);
  if (Number.isNaN(t)) throw new Error(`Invalid --start date: ${val}`);
  return t;
}

async function syncSymbol(symbol: string, interval: string, startOverride?: number) {
  const db = await getDb();
  await ensureCandlesCollection(db);
  const collName = process.env.MONGODB_CANDLES_COLLECTION || 'candles';

  let startMs = startOverride;
  if (!startMs) {
    const last = await latestOpenTimeMs(db, symbol, interval, collName);
    if (last != null) startMs = last + DAY_MS;
  }
  // Binance earliest klines around 2017-08-17
  if (!startMs) startMs = Date.UTC(2017, 7, 17, 0, 0, 0, 0);

  // loop pages until empty
  let cursor = startMs;
  let inserted = 0;
  for (;;) {
    const page = await fetchKlinesPage({ symbol, interval, startTime: cursor, limit: 1000 });
    if (!page.length) break;
    const docs: CandleDoc[] = page.map((k) => {
      const [openTime, o, h, l, c, v, closeTime, qv, trades, tb, tq] = [
        k[0], parseFloat(k[1]), parseFloat(k[2]), parseFloat(k[3]), parseFloat(k[4]), parseFloat(k[5]),
        k[6], parseFloat(k[7]), k[8], parseFloat(k[9]), parseFloat(k[10])
      ];
      const _id = candleId(symbol, interval, openTime);
      return {
        _id,
        meta: { symbol, interval },
        openTime: new Date(openTime),
        closeTime: new Date(closeTime),
        o, h, l, c,
        volume: v,
        quoteVolume: qv,
        trades,
        takerBuyBase: tb,
        takerBuyQuote: tq
      };
    });
    await bulkUpsertCandles(db, docs, collName);
    inserted += docs.length;
    const lastOpen = page[page.length - 1][0];
    cursor = lastOpen + DAY_MS; // next day

    // simple pacing to be nice to the API
    await new Promise((r) => setTimeout(r, 300));
  }
  // eslint-disable-next-line no-console
  console.log(`${symbol} ${interval}: upserted ${inserted} candles`);
}

async function main() {
  const interval = parseArg('interval') || process.env.INTERVAL || '1d';
  const symbolsArg = parseArg('symbols') || process.env.SYMBOLS || 'BTCUSDT,ETHUSDT';
  const startArg = parseArg('start');
  const startMs = toStartMs(startArg);
  const symbols = symbolsArg.split(',').map((s) => s.trim()).filter(Boolean);

  for (const sym of symbols) {
    // eslint-disable-next-line no-console
    console.log(`Syncing ${sym} ${interval}…`);
    await syncSymbol(sym, interval, startMs);
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

