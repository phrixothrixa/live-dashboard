const FIELDS_PER_UPDATE = 7;

const MIN_BID: i32 = 100;
const MAX_BID: i32 = 1_000_000;
const MIN_START_BID: i32 = 500;
const MAX_START_BID: i32 = 50_000;
const MAX_TRADE_QUANTITY: i32 = 100;
const MAX_BOOK_QUANTITY: i32 = 1000;

let state: u32;
let bids = new StaticArray<i32>(0);
let batch = new StaticArray<i32>(0);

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
    bids[i] = randomBetween(MIN_START_BID, MAX_START_BID);
  }
}

export function generate(): usize {
  for (let i = 0; i < batch.length; i += FIELDS_PER_UPDATE) {
    const instrument = randomBetween(0, bids.length - 1);
    const previousBid = bids[instrument];
    const maxStep = previousBid / 1000 + 1;
    const bid = min(MAX_BID, max(MIN_BID, previousBid + randomBetween(-maxStep, maxStep)));
    const ask = bid + randomBetween(1, maxStep);
    bids[instrument] = bid;

    batch[i] = instrument;
    batch[i + 1] = randomBetween(0, 1) == 0 ? bid : ask;
    batch[i + 2] = randomBetween(1, MAX_TRADE_QUANTITY);
    batch[i + 3] = bid;
    batch[i + 4] = ask;
    batch[i + 5] = randomBetween(0, MAX_BOOK_QUANTITY);
    batch[i + 6] = randomBetween(0, MAX_BOOK_QUANTITY);
  }
  return changetype<usize>(batch);
}
