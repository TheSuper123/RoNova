#!/bin/sh
set -eu

export NEXT_TELEMETRY_DISABLED=1
npm run typecheck:api
npm run typecheck:extension
npm test
npm run build:web
npm run test:web
npm run test:browser
npm run test:oidc
VITE_RONOVA_SYNC_ORIGIN=http://localhost:3001 npm run build:extension
VITE_RONOVA_SYNC_ORIGIN=http://localhost:3001 npm run check:extension
npm run test:extension-sync
unset VITE_RONOVA_SYNC_ORIGIN
npm run build:extension
npm run check:extension
npm run test:extension-ui
