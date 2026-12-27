import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FakeWorker, useFakeWorkers } from '../producer/fake-worker';
import { createMetrics } from '../producer/metrics';
import { ProducerService } from '../producer/producer.service';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let workers: FakeWorker[];
  let fixture: ComponentFixture<Dashboard>;
  let page: HTMLElement;

  beforeEach(async () => {
    workers = useFakeWorkers();
    fixture = TestBed.createComponent(Dashboard);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  function cells(row: number): (string | undefined)[] {
    const cells = page.querySelectorAll('tbody tr')[row].querySelectorAll('th, td');
    return Array.from(cells, (cell) => cell.textContent?.trim());
  }

  async function click(label: string): Promise<void> {
    const button = page.querySelector('button')!;
    expect(button.textContent?.trim()).toBe(label);
    button.click();
    await fixture.whenStable();
  }

  it('should show unavailable values and zero volume before any data', () => {
    const titles = Array.from(page.querySelectorAll('thead th'), (title) => title.textContent);
    expect(titles).toEqual(['Symbol', 'Last price', 'Spread', 'Volume', 'VWAP', 'Imbalance']);
    expect(page.querySelectorAll('tbody tr')).toHaveLength(5);
    expect(cells(0)).toEqual(['ALFA', '—', '—', '0', '—', '—']);
    expect(page.querySelector('[role=status]')?.textContent?.trim()).toBe('Loading');
    expect(page.querySelector('button')).toBeNull();
  });

  it('should format the metrics', async () => {
    const [alfa, beta] = createMetrics(2);
    const metrics = [
      {
        ...alfa,
        lastPriceCents: 10200,
        spreadCents: 4,
        volume: 1040,
        vwapCents: 10150.4,
        imbalance: 0,
      },
      {
        ...beta,
        lastPriceCents: 500,
        spreadCents: 1,
        volume: 1,
        vwapCents: 500,
        imbalance: -0.256,
      },
    ];
    workers[0].reply({ type: 'snapshot', metrics });
    await fixture.whenStable();
    expect(cells(0)).toEqual(['ALFA', '$102.00', '$0.04', '1,040', '$101.50', '0.00']);
    expect(cells(1)).toEqual(['BETA', '$5.00', '$0.01', '1', '$5.00', '-0.26']);
  });

  it('should show a dash for an empty order book, also after trades', async () => {
    const [alfa] = createMetrics(1);
    const metrics = [{ ...alfa, lastPriceCents: 500, spreadCents: 1, volume: 1, vwapCents: 500 }];
    workers[0].reply({ type: 'snapshot', metrics });
    await fixture.whenStable();
    expect(cells(0)).toEqual(['ALFA', '$5.00', '$0.01', '1', '$5.00', '—']);
  });

  it('should pause and resume', async () => {
    workers[0].reply({ type: 'started' });
    await fixture.whenStable();

    await click('Pause');
    expect(workers[0].commands.at(-1)).toEqual({ type: 'pause' });
    await click('Resume');
    expect(workers[0].commands.at(-1)).toEqual({ type: 'resume' });
  });

  it('should keep a crash visible when Pause is clicked before the page shows it', async () => {
    workers[0].reply({ type: 'started' });
    await fixture.whenStable();

    workers[0].onerror({ message: 'unreachable' });
    await click('Pause');
    expect(page.querySelector('[role=alert]')?.textContent).toContain('unreachable');
  });

  it('should show why the start failed and start again on retry', async () => {
    const settings = { instrumentCount: 2, updatesPerBatch: 10, batchIntervalMs: 50 };
    TestBed.inject(ProducerService).apply(settings);
    workers[1].reply({ type: 'error', message: 'generator.wasm failed to load (404)' });
    await fixture.whenStable();
    const alert = page.querySelector('[role=alert]')?.textContent;
    expect(alert).toContain('generator.wasm failed to load (404)');
    expect(alert).toContain('Press Retry');
    expect(page.querySelector('table')).toBeNull();

    await click('Retry');
    expect(workers).toHaveLength(3);
    expect(workers[2].commands).toMatchObject([{ type: 'start', settings }]);
    expect(page.querySelector('[role=alert]')).toBeNull();
  });

  it('should show the time of the last attempt, so that a failed retry is visible', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date(2026, 0, 1, 17, 28, 10));
      workers[0].reply({ type: 'error', message: 'offline' });
      await fixture.whenStable();
      expect(page.querySelector('[role=alert]')?.textContent).toMatch(/5:28:10\sPM/);

      vi.setSystemTime(new Date(2026, 0, 1, 17, 28, 15));
      await click('Retry');
      workers[1].reply({ type: 'error', message: 'offline' });
      await fixture.whenStable();
      expect(page.querySelector('[role=alert]')?.textContent).toMatch(/5:28:15\sPM/);
    } finally {
      vi.useRealTimers();
    }
  });
});
