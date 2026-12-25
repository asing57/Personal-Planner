// Writes the security headers that the host (Netlify) sends with every page.
// Usage: node scripts/headers.mjs <build folder> <environment file>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [folder, environmentFile] = process.argv.slice(2);
const environment = readFileSync(environmentFile, 'utf8');
const url = /supabaseUrl: '([^']*)'/.exec(environment)?.[1];
const key = /supabaseKey: '([^']*)'/.exec(environment)?.[1];
const payments = /paidPlanEnabled: true/.test(environment);
if (url === undefined || key === undefined)
  throw new Error(`No Supabase settings in ${environmentFile}`);
// Stops a release that would show a secret to everyone.
if (key && !key.startsWith('sb_publishable_'))
  throw new Error(
    'supabaseKey must be the publishable key (sb_publishable_...). Nothing was written.',
  );

const origin = url ? new URL(url).origin : '';
const pay = (...hosts) => (payments ? hosts : []);
const policy = {
  'default-src': ["'none'"],
  'script-src': ["'self'", ...pay('https://checkout.razorpay.com')],
  // Angular adds its styles while running, so styles may be inline. Scripts may not.
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', ...pay('https://*.razorpay.com')],
  'font-src': ["'self'"],
  'connect-src': [
    "'self'",
    origin,
    ...pay('https://api.razorpay.com', 'https://lumberjack.razorpay.com'),
  ],
  'frame-src': payments
    ? pay('https://api.razorpay.com', 'https://checkout.razorpay.com')
    : ["'none'"],
  'worker-src': ["'self'"],
  'manifest-src': ["'self'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
  'object-src': ["'none'"],
};
const csp = Object.entries(policy)
  .map(([name, values]) => [name, ...values.filter(Boolean)].join(' '))
  .join('; ');

const headers = {
  'Content-Security-Policy': csp,
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Permissions-Policy': `camera=(), microphone=(), geolocation=(), usb=(), browsing-topics=()${payments ? '' : ', payment=()'}`,
};
writeFileSync(
  join(folder, '_headers'),
  '/*\n' +
    Object.entries(headers)
      .map(([name, value]) => `  ${name}: ${value}\n`)
      .join(''),
);
console.log(`Security headers written to ${join(folder, '_headers')}`);
