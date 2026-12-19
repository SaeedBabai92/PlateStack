// Run on a development computer only. End users receive the filtered catalog in the app.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { importPack, packURL } from './finland-pack.mjs';

const client = resolve(import.meta.dirname, '..');
const cache = join(client, '.catalog');
const manifest = join(cache, 'fi-pack-meta.json');
const offline = process.argv.includes('--offline');

async function download(file) {
  const response = await fetch(packURL + file, {
    headers: { 'User-Agent': 'PlateStack/0.1' }, signal: AbortSignal.timeout(150000),
  });
  if (!response.ok) throw new Error('HTTP ' + response.status + ' ' + file);
  if (Number(response.headers.get('content-length')) > 100_000_000) throw new Error('Pack too large');
  return Buffer.from(await response.arrayBuffer());
}

async function update() {
  mkdirSync(cache, { recursive: true });
  const pack = offline ? JSON.parse(readFileSync(manifest, 'utf8'))
    : JSON.parse(await download('manifest.json')).countries.fi;
  const { file, size, sha256 } = pack.full;
  if (pack.schema_version !== 1 || !/^fi-\d{12}\.zip$/.test(file) || !(size > 0 && size < 100_000_000)) {
    throw new Error('Unexpected Finland pack');
  }
  const zip = join(cache, file);
  const cached = existsSync(zip);
  const bytes = offline || cached ? readFileSync(zip) : await download(file);
  if (bytes.length !== size || createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error('Incorrect Finland pack checksum');
  }
  if (!cached) writeFileSync(zip, bytes);
  // Windows tar and macOS bsdtar read ZIP files. Extract only the expected SQLite file.
  const database = join(cache, 'fi.sqlite');
  const contents = execFileSync('tar', ['-xOf', zip, 'fi.sqlite'], { maxBuffer: 100_000_000, windowsHide: true });
  if (contents.length !== pack.sqlite_size) throw new Error('Incorrect SQLite size');
  writeFileSync(database, contents);
  const temp = join(cache, 'packages.json');
  const summary = importPack(database, pack, temp);
  renameSync(temp, join(client, 'src', 'packages.json'));
  writeFileSync(manifest, JSON.stringify(pack, null, 2));
  console.log('Open Food Facts · Finland', pack.built_at, summary);
}

update().catch(error => {
  console.error('Catalog update failed.', error.message);
  process.exitCode = 1;
});
