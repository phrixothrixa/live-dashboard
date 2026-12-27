import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { FakeWorker, useFakeWorkers } from './producer/fake-worker';

describe('App', () => {
  let workers: FakeWorker[];
  let fixture: ComponentFixture<App>;
  let page: HTMLElement;

  beforeEach(async () => {
    workers = useFakeWorkers();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
    fixture = TestBed.createComponent(App);
    page = fixture.nativeElement;
    await openPage('/');
  });

  async function openPage(url: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(url);
    await fixture.whenStable();
  }

  it('should render the title', () => {
    expect(page.querySelector('h1')?.textContent).toContain('Live dashboard');
  });

  it('should open the dashboard for an unknown address', async () => {
    await openPage('/nothing-here');
    expect(page.querySelector('h2')?.textContent).toBe('Market');
  });

  it('should keep the run and its paused state while navigating', async () => {
    workers[0].reply({ type: 'started' });
    await fixture.whenStable();
    page.querySelector('button')!.click();

    await openPage('/settings');
    expect(page.querySelector('h2')?.textContent).toBe('Settings');
    await openPage('/');

    expect(page.querySelector('[role=status]')?.textContent?.trim()).toBe('Paused');
    expect(workers).toHaveLength(1);
    expect(workers[0].terminated).toBe(false);
  });

  it('should open the dashboard with the new run after apply', async () => {
    await openPage('/settings');
    page.querySelector('button')!.click();
    await fixture.whenStable();

    expect(page.querySelector('h2')?.textContent).toBe('Market');
    expect(workers).toHaveLength(2);
  });
});
