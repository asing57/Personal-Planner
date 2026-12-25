// Prepares dist/netlify, the folder that is uploaded to planora-in.netlify.app.
// Usage: node scripts/netlify.mjs (after `npm run build:live`; `npm run build:netlify` does both)
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const from = 'dist/live/browser';
const to = 'dist/netlify';
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
cpSync('scripts/netlify.toml', `${to}/netlify.toml`);

// Netlify's free plan adds its badge to index.html, so the page never matches the fingerprint the
// offline worker expects, and the app would not open offline. Without a fingerprint the worker
// keeps the page as it is served. Every other file is still checked.
const manifest = JSON.parse(readFileSync(`${to}/ngsw.json`, 'utf8'));
if (!manifest.hashTable['/index.html']) throw new Error('ngsw.json has no entry for index.html');
delete manifest.hashTable['/index.html'];
writeFileSync(`${to}/ngsw.json`, JSON.stringify(manifest, null, 2));

// The badge is part of the free plan. This allows that one script by its exact content, nothing
// else. If Netlify changes it, the browser blocks it again and names the new value in its console.
const badge = "'sha256-BkKP2XO6WOEc3kXOiLr2ZoY83hamalKjPY9xBcbXVuw='";
const headers = readFileSync(`${to}/_headers`, 'utf8');
if (!headers.includes("script-src 'self'")) throw new Error('No script rule in _headers');
writeFileSync(`${to}/_headers`, headers.replace("script-src 'self'", `script-src 'self' ${badge}`));
console.log(`Ready to upload: ${to}`);
