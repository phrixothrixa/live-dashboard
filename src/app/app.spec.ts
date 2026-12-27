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

  async function clickLink(label: string): Promise<void> {
    const links = Array.from(page.querySelectorAll('a'));
    links.find((link) => link.textContent.trim() === label)!.click();
    await fixture.whenStable();
  }

  it('should render the title', () => {
    expect(page.querySelector('h1')?.textContent).toContain('Live dashboard');
  });

  it('should name each page in the browser tab', async () => {
    expect(document.title).toBe('Market | Live dashboard');
    await openPage('/settings');
    expect(document.title).toBe('Settings | Live dashboard');
  });

  it('should mark the current page in the navigation, also with a query string', async () => {
    const current = () =>
      Array.from(page.querySelectorAll('[aria-current=page]'), (link) => link.textContent);
    await openPage('/?utm_source=mail');
    expect(current()).toEqual(['Dashboard']);
    await openPage('/settings?utm_source=mail');
    expect(current()).toEqual(['Settings']);
  });

  it('should open the dashboard for an unknown address', async () => {
    await openPage('/nothing-here');
    expect(page.querySelector('h2')?.textContent).toBe('Market');
  });

  it('should keep the run and its paused state while navigating', async () => {
    workers[0].reply({ type: 'started' });
    await fixture.whenStable();
    page.querySelector('button')!.click();

    await clickLink('Settings');
    expect(page.querySelector('h2')?.textContent).toBe('Settings');
    await clickLink('Dashboard');

    expect(page.querySelector('[role=status]')?.textContent?.trim()).toBe('Paused');
    expect(workers).toHaveLength(1);
    expect(workers[0].terminated).toBe(false);
  });

  it('should open the dashboard with the new run after apply', async () => {
    await openPage('/settings');
    const input = page.querySelector('input')!;
    input.value = '2';
    input.dispatchEvent(new Event('input'));
    page.querySelector('button')!.click();
    await fixture.whenStable();

    expect(page.querySelector('h2')?.textContent).toBe('Market');
    expect(page.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(workers).toHaveLength(2);

    await openPage('/settings');
    expect(page.querySelector('input')!.value).toBe('2');
  });
});
