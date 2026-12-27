import { Producer } from './producer';

describe('Producer', () => {
  let volumes: number[];
  let producer: Producer;

  beforeEach(() => {
    vi.useFakeTimers();
    volumes = [];
    producer = new Producer(
      { instrumentCount: 1, updatesPerBatch: 1, batchIntervalMs: 500 },
      () => Int32Array.from([0, 10200, 30, 10196, 10200, 600, 400]),
      ([instrument]) => volumes.push(instrument.volume),
    );
    producer.resume();
  });

  afterEach(() => {
    producer.pause();
    vi.useRealTimers();
  });

  it('should publish the running totals once per interval', () => {
    vi.advanceTimersByTime(499);
    expect(volumes).toEqual([]);
    vi.advanceTimersByTime(1001);
    expect(volumes).toEqual([30, 60, 90]);
  });

  it('should generate nothing while paused and then continue from the same totals', () => {
    vi.advanceTimersByTime(1000);
    producer.pause();
    vi.advanceTimersByTime(60_000);
    expect(volumes).toEqual([30, 60]);

    producer.resume();
    vi.advanceTimersByTime(500);
    expect(volumes).toEqual([30, 60, 90]);
  });

  it('should not hide a crash of the generator', () => {
    const crash = () => {
      throw new Error('unreachable');
    };
    const settings = { instrumentCount: 1, updatesPerBatch: 1, batchIntervalMs: 500 };
    new Producer(settings, crash, () => {}).resume();
    expect(() => vi.advanceTimersByTime(500)).toThrow('unreachable');
  });
});
