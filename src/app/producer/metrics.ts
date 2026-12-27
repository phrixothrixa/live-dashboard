import { SYMBOLS } from './symbols';

export interface InstrumentMetrics {
  symbol: string;
  lastPriceCents: number | null;
  spreadCents: number | null;
  volume: number;
  // Kept next to the VWAP so that it stays exact without storing past trades.
  tradedValueCents: number;
  vwapCents: number | null;
  imbalance: number | null;
}

// Positions inside one update, in the order wasm/generator.ts writes them.
export const FIELDS_PER_UPDATE = 7;
const INSTRUMENT = 0;
const PRICE = 1;
const TRADE_QUANTITY = 2;
const BID = 3;
const ASK = 4;
const BID_QUANTITY = 5;
const ASK_QUANTITY = 6;

export function createMetrics(instrumentCount: number): InstrumentMetrics[] {
  return SYMBOLS.slice(0, instrumentCount).map((symbol) => ({
    symbol,
    lastPriceCents: null,
    spreadCents: null,
    volume: 0,
    tradedValueCents: 0,
    vwapCents: null,
    imbalance: null,
  }));
}

export function addBatch(metrics: InstrumentMetrics[], batch: Int32Array): void {
  for (let i = 0; i < batch.length; i += FIELDS_PER_UPDATE) {
    const instrument = metrics[batch[i + INSTRUMENT]];
    const price = batch[i + PRICE];
    const tradeQuantity = batch[i + TRADE_QUANTITY];
    const bidQuantity = batch[i + BID_QUANTITY];
    const askQuantity = batch[i + ASK_QUANTITY];

    instrument.lastPriceCents = price;
    instrument.spreadCents = batch[i + ASK] - batch[i + BID];
    instrument.volume += tradeQuantity;
    instrument.tradedValueCents += price * tradeQuantity;
    instrument.vwapCents = ratio(instrument.tradedValueCents, instrument.volume);
    instrument.imbalance = ratio(bidQuantity - askQuantity, bidQuantity + askQuantity);
  }
}

function ratio(numerator: number, denominator: number): number | null {
  return denominator === 0 ? null : numerator / denominator;
}
