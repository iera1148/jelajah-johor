/** Hash-based multi-view router: home | explore | journey | marketplace | passport.
 *  Sections carry data-page attributes; body[data-page] drives visibility (CSS).
 *  Workspace modes (gov/biz) bypass the router entirely. */

export type Page = 'home' | 'explore' | 'journey' | 'marketplace' | 'passport';

const PAGES: Page[] = ['home', 'explore', 'journey', 'marketplace', 'passport'];

export function currentPage(): Page {
  const h = location.hash.replace('#', '') as Page;
  return PAGES.includes(h) ? h : 'home';
}

export function navigate(page: Page): void {
  if (currentPage() === page) { applyPage(page); return; }
  location.hash = page; // triggers hashchange → applyPage
}

export function applyPage(page: Page): void {
  document.body.setAttribute('data-page', page);
  document.querySelectorAll('.topnav a, .mobile-menu a').forEach(a => {
    const href = a.getAttribute('href') ?? '';
    const target = href.replace('#', '');
    a.classList.toggle('active', target === page);
  });
  window.scrollTo({ top: 0, behavior: 'auto' });
  document.dispatchEvent(new CustomEvent('pagechange', { detail: page }));
}

export function initRouter(): void {
  window.addEventListener('hashchange', () => applyPage(currentPage()));
  applyPage(currentPage());
}
