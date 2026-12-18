import react from '@vitejs/plugin-react';
import { defineConfig } from 'wxt';

export default defineConfig({
  manifest: {
    name: 'RoNova',
    version: '0.1.0',
    description: 'A private, local library for your Roblox games.',
    permissions: ['storage', 'alarms'],
    optional_permissions: ['notifications'],
    content_security_policy: { extension_pages: "script-src 'self'; object-src 'none';" },
  },
  vite: () => ({ plugins: [react()] }),
});
