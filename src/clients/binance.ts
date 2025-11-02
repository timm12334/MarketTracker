export type BinanceKline = [
  number, // openTime ms
  string, // open
  string, // high
  string, // low
  string, // close
  string, // volume
  number, // closeTime ms
  string, // quoteAssetVolume
  number, // numberOfTrades
  string, // takerBuyBaseAssetVolume
  string, // takerBuyQuoteAssetVolume
  string // ignore
];

const DEFAULT_BASE = process.env.BINANCE_BASE_URL || 'https://api.binance.com';

function delay(ms: number) {
  return new Promise((res) => setTimeout(res, ms));
}

async function getWithRetry(url: string, init?: any, retries = 5): Promise<Response> {
  let attempt = 0;
  // basic jittered exponential backoff
  while (true) {
    const res = await fetch(url, init);
    if (res.ok) return res;
    const status = res.status;
    if ((status === 429 || status >= 500) && attempt < retries) {
      const retryAfter = Number(res.headers.get('Retry-After'));
      const backoff = retryAfter
        ? retryAfter * 1000
        : Math.min(1000 * Math.pow(2, attempt) + Math.random() * 250, 10_000);
      await delay(backoff);
      attempt += 1;
      continue;
    }
    const text = await res.text().catch(() => '');
    throw new Error(`Binance request failed ${status}: ${text}`);
  }
}

export async function fetchKlinesPage(params: {
  symbol: string;
  interval: string; // e.g., '1d'
  startTime?: number; // ms
  endTime?: number; // ms
  limit?: number; // default 1000
  baseUrl?: string;
}): Promise<BinanceKline[]> {
  const { symbol, interval, startTime, endTime, limit = 1000 } = params;
  const baseUrl = params.baseUrl || DEFAULT_BASE;
  const u = new URL('/api/v3/klines', baseUrl);
  u.searchParams.set('symbol', symbol);
  u.searchParams.set('interval', interval);
  u.searchParams.set('limit', String(Math.min(Math.max(limit, 1), 1000)));
  if (startTime) u.searchParams.set('startTime', String(startTime));
  if (endTime) u.searchParams.set('endTime', String(endTime));

  const res = await getWithRetry(u.toString());
  const data = (await res.json()) as BinanceKline[] | { code: number; msg: string };
  if (!Array.isArray(data)) {
    throw new Error(`Binance error: ${(data as any).msg || 'unknown error'}`);
  }
  return data as BinanceKline[];
}
