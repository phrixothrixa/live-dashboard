import wasm from '../../../wasm/generator.wasm' with { loader: 'binary' };
import { createGenerator } from './generator';
import { FIELDS_PER_UPDATE } from './metrics';

interface Update {
  instrument: number;
  price: number;
  tradeQuantity: number;
  bid: number;
  ask: number;
  bidQuantity: number;
  askQuantity: number;
}

function toUpdates(batch: Int32Array): Update[] {
  return Array.from({ length: batch.length / FIELDS_PER_UPDATE }, (_, i) => {
    const [instrument, price, tradeQuantity, bid, ask, bidQuantity, askQuantity] = batch.subarray(
      i * FIELDS_PER_UPDATE,
    );
    return { instrument, price, tradeQuantity, bid, ask, bidQuantity, askQuantity };
  });
}

function create(instrumentCount: number, updatesPerBatch: number, seed = 1) {
  return createGenerator(wasm, seed, { instrumentCount, updatesPerBatch, batchIntervalMs: 500 });
}

describe('generator', () => {
  it.each([1, 100, 1000])('should fill a batch of %i updates', async (size) => {
    const generate = await create(5, size);
    const updates = toUpdates(generate());
    expect(updates).toHaveLength(size);
    expect(updates.every(({ price }) => price > 0)).toBe(true);
  });

  it('should use every instrument and no others', async () => {
    const generate = await create(50, 1000);
    const instruments = new Set(toUpdates(generate()).map(({ instrument }) => instrument));
    expect([...instruments].sort((a, b) => a - b)).toEqual(Array.from({ length: 50 }, (_, i) => i));
  });

  it('should only generate valid values', async () => {
    const generate = await create(50, 1000);
    for (let i = 0; i < 100; i++) {
      const invalid = toUpdates(generate()).filter(
        ({ price, tradeQuantity, bid, ask, bidQuantity, askQuantity }) =>
          !(
            bid > 0 &&
            bid < ask &&
            (price === bid || price === ask) &&
            tradeQuantity > 0 &&
            bidQuantity >= 0 &&
            askQuantity >= 0
          ),
      );
      expect(invalid).toEqual([]);
    }
  });

  it('should let prices rise and fall, with trades at the bid and at the ask', async () => {
    const generate = await create(1, 100);
    const updates = toUpdates(generate());
    const moves = updates.slice(1).map(({ bid }, i) => Math.sign(bid - updates[i].bid));
    expect(moves).toContain(1);
    expect(moves).toContain(-1);
    expect(updates.some(({ price, bid }) => price === bid)).toBe(true);
    expect(updates.some(({ price, ask }) => price === ask)).toBe(true);
  });

  it('should not let a falling price go below $1', async () => {
    const generate = await create(1, 1000, 8113);
    let lowest = Infinity;
    for (let i = 0; i < 100; i++) {
      lowest = Math.min(lowest, ...toUpdates(generate()).map(({ bid }) => bid));
    }
    expect(lowest).toBe(100);
  });

  it('should move each price in small steps, also between batches', async () => {
    const generate = await create(5, 100);
    const lastBids = new Map<number, number>();
    for (let i = 0; i < 100; i++) {
      for (const { instrument, bid } of toUpdates(generate())) {
        const lastBid = lastBids.get(instrument) ?? bid;
        expect(Math.abs(bid - lastBid)).toBeLessThanOrEqual(lastBid / 1000 + 1);
        lastBids.set(instrument, bid);
      }
    }
  });

  it('should say why the Wasm file cannot be started', async () => {
    const page = new TextEncoder().encode('<!doctype html>');
    await expect(
      createGenerator(page, 1, { instrumentCount: 1, updatesPerBatch: 1, batchIntervalMs: 500 }),
    ).rejects.toThrow(/^generator\.wasm failed to start: .*expected magic word/);
  });

  it('should repeat a run for the same seed only', async () => {
    const [first, same, other] = await Promise.all([
      create(5, 100, 1),
      create(5, 100, 1),
      create(5, 100, 2),
    ]);
    const batch = first();
    expect(same()).toEqual(batch);
    expect(other()).not.toEqual(batch);
  });
});
