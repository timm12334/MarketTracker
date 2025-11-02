export type KrakenOHLCRow = [
  number,    // time (unix seconds)
  string,    // open
  string,    // high
  string,    // low
  string,    // close
  string,    // vwap
  string,    // volume (base)
  number     // count (trades)
];

interface KrakenOHLCResponse {
  error: string[];
  result?: Record<string, KrakenOHLCRow[]> & { last: number };
}

const DEFAULT_BASE = process.env.KRAKEN_BASE_URL || 'https://api.kraken.com';

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getWithRetry(url: string, retries = 5): Promise<Response> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const res = await fetch(url);
    if (res.ok) return res;
    if (attempt === retries) throw new Error(`Kraken HTTP ${res.status} ${res.statusText}`);
    const backoff = Math.min(1000 * 2 ** attempt, 8000);
    await sleep(backoff + Math.random() * 250);
  }
  throw new Error('Unreachable');
}

export async function fetchOHLC(params: {
  pair: string;              // e.g., 'XBTUSD' or 'ETHUSD'
  intervalMinutes?: number;  // 1, 5, 15, 30, 60, 240, 1440, 10080, 21600
  sinceSec?: number;         // unix seconds
  baseUrl?: string;
}): Promise<{ rows: KrakenOHLCRow[]; last: number; key: string }>
{
  const { pair, intervalMinutes = 1440 } = params;
  const base = params.baseUrl || DEFAULT_BASE;
  const u = new URL('/0/public/OHLC', base);
  u.searchParams.set('pair', pair);
  u.searchParams.set('interval', String(intervalMinutes));
  if (params.sinceSec) u.searchParams.set('since', String(params.sinceSec));

  const res = await getWithRetry(u.toString());
  const data = (await res.json()) as KrakenOHLCResponse;
  if (data.error && data.error.length) {
    throw new Error(`Kraken error: ${data.error.join('; ')}`);
  }
  if (!data.result) throw new Error('Kraken: missing result');
  const { last, ...pairs } = data.result as any;
  const key = Object.keys(pairs)[0];
  const rows = (pairs[key] || []) as KrakenOHLCRow[];
  return { rows, last: Number(last), key };
}

export function normalizePair(input: string): string {
  const s = input.toUpperCase();
  if (s === 'BTCUSD' || s === 'XBTUSD') return 'XBTUSD';
  if (s === 'ETHUSD' || s === 'XETHZUSD') return 'ETHUSD';
  return s;
}

