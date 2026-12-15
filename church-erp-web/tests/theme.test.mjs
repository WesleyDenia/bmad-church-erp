import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { applyTheme, resolveTheme, themeInitScript, THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from '../src/features/theme/theme.ts';

test('theme bootstrap restores a saved preference before rendering and handles inaccessible storage', () => {
  for (const [saved, expected] of [['dark', 'dark'], ['light', 'light'], ['invalid', 'light']]) {
    const document = { documentElement: { dataset: {} } };
    vm.runInNewContext(themeInitScript, { document, localStorage: { getItem: () => saved } });
    assert.equal(document.documentElement.dataset.theme, expected);
  }
  const document = { documentElement: { dataset: {} } };
  vm.runInNewContext(themeInitScript, { document, localStorage: { getItem: () => { throw new Error('blocked'); } } });
  assert.equal(document.documentElement.dataset.theme, 'light');
  assert.equal(resolveTheme(null), 'light');
});

test('theme switch updates the document, persists the choice, and notifies listeners', () => {
  const old = { document: globalThis.document, window: globalThis.window, localStorage: globalThis.localStorage };
  const document = { documentElement: { dataset: {} } };
  const saved = new Map();
  const events = [];
  Object.assign(globalThis, { document, localStorage: { setItem: (key, value) => saved.set(key, value) }, window: { dispatchEvent: (event) => events.push(event.type) } });
  try {
    applyTheme('dark');
    assert.equal(document.documentElement.dataset.theme, 'dark');
    assert.equal(saved.get(THEME_STORAGE_KEY), 'dark');
    assert.deepEqual(events, [THEME_CHANGE_EVENT]);
    globalThis.localStorage.setItem = () => { throw new Error('blocked'); };
    applyTheme('light');
    assert.equal(document.documentElement.dataset.theme, 'light');
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  }
});
