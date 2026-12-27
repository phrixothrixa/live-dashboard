import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FakeWorker, useFakeWorkers } from '../producer/fake-worker';
import { Settings } from './settings';

describe('Settings', () => {
  let workers: FakeWorker[];
  let fixture: ComponentFixture<Settings>;
  let page: HTMLElement;

  beforeEach(async () => {
    workers = useFakeWorkers();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Settings);
    page = fixture.nativeElement;
    await fixture.whenStable();
  });

  function input(id: string): HTMLInputElement {
    return page.querySelector<HTMLInputElement>(`#${id}`)!;
  }

  async function enter(id: string, value: string): Promise<void> {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function apply(): Promise<void> {
    page.querySelector('button')!.click();
    await fixture.whenStable();
  }

  it('should start with the current settings', () => {
    expect(input('instrumentCount').value).toBe('5');
    expect(input('updatesPerBatch').value).toBe('100');
    expect(input('batchIntervalMs').value).toBe('500');
  });

  it.each([
    ['instrumentCount', '0'],
    ['instrumentCount', '51'],
    ['updatesPerBatch', '0'],
    ['updatesPerBatch', '1001'],
    ['batchIntervalMs', '49'],
    ['batchIntervalMs', '2001'],
    ['batchIntervalMs', '99.5'],
    ['batchIntervalMs', ''],
  ])('should not apply %s = "%s" and should focus the field', async (id, value) => {
    await enter(id, value);
    expect(input(id).getAttribute('aria-invalid')).toBe('true');

    await apply();
    expect(workers).toHaveLength(1);
    expect(document.activeElement).toBe(input(id));
  });

  it.each([
    ['1', '1', '50'],
    ['50', '1000', '2000'],
  ])('should apply the limits %s, %s and %s', async (instruments, updates, interval) => {
    await enter('instrumentCount', instruments);
    await enter('updatesPerBatch', updates);
    await enter('batchIntervalMs', interval);
    expect(workers).toHaveLength(1);

    await apply();
    expect(workers).toHaveLength(2);
    expect(workers[1].commands).toMatchObject([
      {
        type: 'start',
        settings: {
          instrumentCount: Number(instruments),
          updatesPerBatch: Number(updates),
          batchIntervalMs: Number(interval),
        },
      },
    ]);
  });

  it('should confirm the new run once it has started, until the next edit', async () => {
    await apply();
    expect(page.textContent).not.toContain('New run started');

    workers[1].reply({ type: 'started' });
    await fixture.whenStable();
    expect(page.textContent).toContain('New run started');

    await enter('instrumentCount', '6');
    expect(page.textContent).not.toContain('New run started');
  });

  it('should show why the new run could not start', async () => {
    await apply();
    workers[1].reply({ type: 'error', message: 'generator.wasm failed to load (404)' });
    await fixture.whenStable();

    expect(page.textContent).toContain('generator.wasm failed to load (404)');
    expect(page.textContent).not.toContain('New run started');
  });
});
