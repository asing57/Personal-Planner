import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** Everything that Git holds or is about to hold. */
const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { encoding: 'utf8' })
  .split('\n')
  .filter((file) => file && existsSync(file));

it('no .env file is in Git, apart from the example', () => {
  expect(files.filter((file) => /(^|\/)\.env/.test(file) && !file.endsWith('.example'))).toEqual(
    [],
  );
});

it('no secret key is in Git', () => {
  // Supabase secret keys and access tokens, old long keys, Razorpay live keys, Google client secrets.
  const secret =
    /sb_secret_[\w-]{10,}|sbp_[a-f0-9]{20,}|eyJ[\w-]{20,}\.eyJ[\w-]{20,}|rzp_live_\w{8,}|GOCSPX-[\w-]{10,}/;
  const found = files.filter(
    (file) => !/\.(png|ico|woff2)$/.test(file) && secret.test(readFileSync(file, 'utf8')),
  );
  expect(found).toEqual([]);
});
