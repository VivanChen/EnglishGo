import '@testing-library/jest-dom/vitest';

if (typeof window !== 'undefined') {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  Object.defineProperty(window.navigator, 'onLine', {
    configurable: true,
    value: true,
  });

  window.HTMLElement.prototype.scrollTo = window.HTMLElement.prototype.scrollTo || function scrollTo() {};
  window.HTMLElement.prototype.scrollIntoView =
    window.HTMLElement.prototype.scrollIntoView || function scrollIntoView() {};
}
