// Asks for the admin password and saves only its hash in .env.
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { hashPassword, MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from './password.ts';

const envFile = process.argv[2] ?? fileURLToPath(new URL('../../../.env', import.meta.url));

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

// Reads a line without showing it on the screen.
function askHidden(question: string) {
  const { stdin, stdout } = process;
  return new Promise<string>((resolve) => {
    let answer = '';
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === '\r' || char === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          resolve(answer);
          return;
        }
        if (char === '\u0003') {
          stdin.setRawMode(false);
          stdout.write('\n');
          fail('Cancelled. Nothing was changed.');
        }
        if (char === '\u007f' || char === '\b') answer = [...answer].slice(0, -1).join('');
        else if (char >= ' ') answer += char;
      }
    };
    stdin.on('data', onData);
  });
}

if (!process.stdin.isTTY) fail('Run this command yourself in a terminal.');
if (!existsSync(envFile)) fail('.env is missing. Copy .env.example to .env first.');

const password = await askHidden(
  `New admin password (at least ${MIN_PASSWORD_LENGTH} characters, hidden as you type): `,
);
if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
  fail(`Use ${MIN_PASSWORD_LENGTH} to ${MAX_PASSWORD_LENGTH} characters. Nothing was changed.`);
}
if ((await askHidden('Type it again: ')) !== password) {
  fail('The passwords do not match. Nothing was changed.');
}

const line = `ADMIN_PASSWORD_HASH=${await hashPassword(password)}`;
const env = readFileSync(envFile, 'utf8');
const pattern = /^ADMIN_PASSWORD_HASH=.*$/m;
writeFileSync(
  envFile,
  pattern.test(env) ? env.replace(pattern, () => line) : `${env.trimEnd()}\n${line}\n`,
);
chmodSync(envFile, 0o600);
console.log('Password saved. Restart the site to use it.');
