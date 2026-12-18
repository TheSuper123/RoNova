import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export async function activateAccessibility(page) {
  await page.addInitScript({ path: require.resolve('axe-core/axe.min.js') });
}

export async function checkAccessibility(page, label) {
  const violations = await page.evaluate(async () => {
    const { violations } = await window.axe.run({
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
    return violations.map(({ id, nodes }) => ({ id, targets: nodes.map(({ target }) => target) }));
  });
  assert.deepEqual(violations, [], 'Accessibility checks failed for ' + label);
}
