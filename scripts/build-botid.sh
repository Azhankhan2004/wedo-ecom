#!/bin/sh
# Rebuilds assets/js/vendor/botid.js (Vercel BotID client) after updating the botid package.
# The site has no bundler, so the client is bundled once into a plain browser file.
set -e
cat > .botid-entry.mjs <<'JS'
import { initBotId } from 'botid/client/core';
initBotId({ protect: [{ path: '/api/lead', method: 'POST' }] });
JS
npx -y esbuild@0.24.2 ./.botid-entry.mjs --bundle --format=iife --minify --target=es2019 \
  --define:process.env.NODE_ENV='"production"' --outfile=assets/js/vendor/botid.js
rm .botid-entry.mjs
