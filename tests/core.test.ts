import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diagnostics, shortcutEntry } from '../apps/extension/core.js';
test('Core bookmarks accept HTTPS and reject credentials, unexpected ports and duplicates', () => {
  const saved = shortcutEntry(' Docs ', 'https://example.com');
  assert.deepEqual(saved, { title: 'Docs', url: 'https://example.com/' });
  for (const url of ['http://example.com/', 'https://user@example.com', 'https://example.com:3030', 'javascript:1']) {
    assert.throws(() => shortcutEntry('N', url));
  }
  assert.throws(() => shortcutEntry('N', 'https://example.com', [saved]));
});

test('extension diagnostics reports only known version, language and permission names', () => {
  assert.deepEqual(diagnostics('0.1.0', 'pl', ['storage', 'https://personal.example/*']),
    { version: '0.1.0', locale: 'pl', permissions: ['storage'] });
});
