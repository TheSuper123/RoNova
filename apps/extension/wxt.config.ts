import react from '@vitejs/plugin-react';
import { defineConfig } from 'wxt';

const configuredSyncOrigin = process.env.VITE_RONOVA_SYNC_ORIGIN;
let syncHostPattern: string | undefined;
if (configuredSyncOrigin) {
  const url = new URL(configuredSyncOrigin);
  if (url.origin !== configuredSyncOrigin ||
      (url.protocol !== 'https:' && url.origin !== 'http://localhost:3001')) {
    throw new Error('Use an HTTPS sync origin or the local demo origin http://localhost:3001.');
  }
  syncHostPattern = url.protocol + '//' + url.hostname + '/*';
}

export default defineConfig({
  zip: {
    name: 'ronova',
    artifactTemplate: configuredSyncOrigin
      ? '{{name}}-{{version}}-{{browser}}-configured-sync.zip'
      : '{{name}}-{{version}}-{{browser}}{{modeSuffix}}.zip',
  },
  manifest: {
    name: 'RoNova',
    version: '0.1.0',
    description: 'A private, local library for your Roblox games.',
    permissions: ['storage', 'alarms'],
    commands: { 'open-workspace': { description: 'Open the RoNova workspace' } },
    optional_permissions: ['notifications'],
    ...(syncHostPattern ? { optional_host_permissions: [syncHostPattern] } : {}),
    content_security_policy: { extension_pages: "script-src 'self'; object-src 'none';" },
  },
  vite: () => ({ plugins: [react()] }),
});
