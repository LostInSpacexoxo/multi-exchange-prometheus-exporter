type Field = string | number | null | undefined;

interface Quote<T> {
  last: T;
  bid: T;
  ask: T;
  funding?: T;
  fundingAbsolute?: T;
}

interface Market {
  venue: string;
  symbol: string;
}

export interface Venue extends Market {
  read(symbol: string): Promise<Quote<Field>>;
}

export interface Sample extends Market {
  quote?: Quote<number>;
  error?: "timeout" | "request failed" | "invalid quote";
}

function numeric(value: Field): number {
  if (typeof value === "number") return value;
  if (typeof value !== "string" || !value.trim()) return NaN;
  return Number(value);
}

function normalize(raw: Quote<Field>): Quote<number> | undefined {
  const bid = numeric(raw.bid);
  const ask = numeric(raw.ask);
  const last = numeric(raw.last);
  if (![bid, ask, last].every((value) => Number.isFinite(value) && value > 0) || ask < bid) {
    return undefined;
  }
  const funding = numeric(raw.funding);
  const fundingAbsolute = numeric(raw.fundingAbsolute);
  const quote: Quote<number> = { last, bid, ask };
  if (Number.isFinite(funding)) quote.funding = funding;
  if (Number.isFinite(fundingAbsolute)) quote.fundingAbsolute = fundingAbsolute;
  return quote;
}

async function sample({ read, ...market }: Venue, timeout: number): Promise<Sample> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), timeout);
  });
  try {
    const raw = await Promise.race([read(market.symbol), deadline]);
    if (!raw) return { ...market, error: "timeout" };
    const quote = normalize(raw);
    return quote ? { ...market, quote } : { ...market, error: "invalid quote" };
  } catch {
    // SDK errors can include the entire request. Only surface a fixed category.
    return { ...market, error: "request failed" };
  } finally {
    clearTimeout(timer);
  }
}

export function collect(venues: Venue[], timeout = 8000): Promise<Sample[]> {
  return Promise.all(venues.map((venue) => sample(venue, timeout)));
}
