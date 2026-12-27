// The worker reads the same 7 positions by name, see src/app/producer/metrics.ts.
const FIELDS_PER_UPDATE = 7;

// A long random walk would otherwise reach zero or overflow i32.
const MIN_BID: i32 = 100;
const MAX_BID: i32 = 1_000_000;

let state: u32;
let bids = new StaticArray<i32>(0);
let batch = new StaticArray<i32>(0);

// xorshift32. A zero seed would only ever produce zeros.
function random(): u32 {
  state ^= state << 13;
  state ^= state >> 17;
  state ^= state << 5;
  return state;
}

function randomBetween(low: i32, high: i32): i32 {
  return low + <i32>(random() % <u32>(high - low + 1));
}

export function init(seed: u32, instrumentCount: i32, updatesPerBatch: i32): void {
  state = seed;
  bids = new StaticArray<i32>(instrumentCount);
  batch = new StaticArray<i32>(updatesPerBatch * FIELDS_PER_UPDATE);
  for (let i = 0; i < instrumentCount; i++) {
    bids[i] = randomBetween(500, 50_000);
  }
}

export function generate(): usize {
  for (let i = 0; i < batch.length; i += FIELDS_PER_UPDATE) {
    const instrument = randomBetween(0, bids.length - 1);
    const previousBid = bids[instrument];
    // About 0.1% of the price, so cheap and expensive instruments move alike.
    const maxStep = previousBid / 1000 + 1;
    const bid = min(MAX_BID, max(MIN_BID, previousBid + randomBetween(-maxStep, maxStep)));
    const ask = bid + randomBetween(1, maxStep);
    bids[instrument] = bid;

    batch[i] = instrument;
    batch[i + 1] = randomBetween(0, 1) == 0 ? bid : ask;
    batch[i + 2] = randomBetween(1, 100);
    batch[i + 3] = bid;
    batch[i + 4] = ask;
    batch[i + 5] = randomBetween(0, 1000);
    batch[i + 6] = randomBetween(0, 1000);
  }
  return changetype<usize>(batch);
}
