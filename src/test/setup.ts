import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
window.scrollTo = () => {};
// Most tests run as a signed-in member; account tests clear this first.
localStorage.setItem('bbr-auth', 'test-session');
