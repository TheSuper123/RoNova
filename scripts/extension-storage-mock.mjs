export async function mockExtensionStorage(page) {
  await page.addInitScript(() => {
    // The managed Chromium cannot install unpacked extensions. Only the options UI
    // uses this localStorage-backed mock; it does not exercise real extension APIs.
    const listeners = new Set();
    function change(next) {
      const updates = {};
      for (const [key, newValue] of Object.entries(next)) {
        const oldValue = JSON.parse(localStorage.getItem(key) ?? 'null');
        if (newValue === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(newValue));
        updates[key] = { oldValue, newValue };
      }
      for (const listener of listeners) listener(updates, 'local');
    }
    Object.assign(window.chrome, {
      storage: {
        local: {
          get: async (keys) => Object.fromEntries((Array.isArray(keys) ? keys : [keys])
            .map((key) => [key, JSON.parse(localStorage.getItem(key) ?? 'null')])),
          set: async (values) => change(values),
          remove: async (keys) => change(Object.fromEntries((Array.isArray(keys) ? keys : [keys])
            .map((key) => [key, undefined]))),
        },
        onChanged: { addListener: (listener) => listeners.add(listener) },
      },
      permissions: {
        getAll: async () => ({ permissions: ['storage', 'alarms'], origins: [] }),
        contains: async () => false,
        request: async () => true,
        remove: async () => true,
      },
    });
  });
}
