import { addBatch, createMetrics } from './metrics';

const FIRST_TRADE = [0, 10000, 10, 9996, 10000, 500, 500];
const SECOND_TRADE = [0, 10200, 30, 10196, 10200, 600, 400];

const WORKED_EXAMPLE = {
  symbol: 'ALFA',
  lastPriceCents: 10200,
  spreadCents: 4,
  volume: 40,
  tradedValueCents: 406000,
  vwapCents: 10150,
  imbalance: 0.2,
};

describe('metrics', () => {
  it('should start with zero volume and unavailable values', () => {
    expect(createMetrics(1)).toEqual([
      {
        symbol: 'ALFA',
        lastPriceCents: null,
        spreadCents: null,
        volume: 0,
        tradedValueCents: 0,
        vwapCents: null,
        imbalance: null,
      },
    ]);
  });

  it('should calculate the worked example', () => {
    const metrics = createMetrics(1);
    addBatch(metrics, Int32Array.from([...FIRST_TRADE, ...SECOND_TRADE]));
    expect(metrics).toEqual([WORKED_EXAMPLE]);
  });

  it('should keep the totals between batches', () => {
    const metrics = createMetrics(1);
    addBatch(metrics, Int32Array.from(FIRST_TRADE));
    addBatch(metrics, Int32Array.from(SECOND_TRADE));
    expect(metrics).toEqual([WORKED_EXAMPLE]);
  });

  it('should not mix instruments', () => {
    const metrics = createMetrics(3);
    addBatch(
      metrics,
      Int32Array.from([...FIRST_TRADE, 2, 500, 7, 500, 501, 0, 100, ...SECOND_TRADE]),
    );
    expect(metrics[0]).toEqual(WORKED_EXAMPLE);
    expect(metrics[1]).toEqual(createMetrics(3)[1]);
    expect(metrics[2]).toMatchObject({ volume: 7, vwapCents: 500, spreadCents: 1, imbalance: -1 });
  });

  it('should have zero imbalance when both sides are equal', () => {
    const metrics = createMetrics(1);
    addBatch(metrics, Int32Array.from(FIRST_TRADE));
    expect(metrics[0].imbalance).toBe(0);
  });

  it('should have no imbalance when the order book is empty', () => {
    const metrics = createMetrics(1);
    addBatch(metrics, Int32Array.from([...SECOND_TRADE, 0, 10200, 30, 10196, 10200, 0, 0]));
    expect(metrics[0].imbalance).toBeNull();
  });

  it('should have no VWAP when nothing was traded', () => {
    const metrics = createMetrics(1);
    addBatch(metrics, Int32Array.from([0, 10200, 0, 10196, 10200, 600, 400]));
    expect(metrics[0].vwapCents).toBeNull();
  });
});
