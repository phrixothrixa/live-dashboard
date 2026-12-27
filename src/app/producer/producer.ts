import { addBatch, createMetrics, InstrumentMetrics } from './metrics';
import { ProducerSettings } from './producer-settings';

export class Producer {
  private readonly metrics: InstrumentMetrics[];
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly settings: ProducerSettings,
    private readonly generate: () => Int32Array,
    private readonly publish: (metrics: InstrumentMetrics[]) => void,
  ) {
    this.metrics = createMetrics(settings.instrumentCount);
  }

  resume(): void {
    this.timer = setInterval(() => {
      addBatch(this.metrics, this.generate());
      this.publish(this.metrics);
    }, this.settings.batchIntervalMs);
  }

  pause(): void {
    clearInterval(this.timer);
  }
}
