import { readFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const option = (name) => {
  const found = args.find((arg) => arg.startsWith(`${name}=`));
  return found?.slice(name.length + 1);
};
const dryRun = args.includes('--dry-run');
const selectedSite = option('--site');
const configPath = resolve(root, option('--config') ?? 'scripts/indexnow.config.json');
if (args.some((arg) => !['--dry-run'].includes(arg) && !arg.startsWith('--site=') && !arg.startsWith('--config='))) {
  throw new Error('Usage: npm run submit:indexnow -- [--dry-run] [--site=main|pages] [--config=path]');
}

const config = JSON.parse(await readFile(configPath, 'utf8'));
const endpoint = new URL(config.endpoint);
if (endpoint.protocol !== 'https:' || endpoint.username || endpoint.password) throw new Error('IndexNow endpoint must use HTTPS.');
if (!Array.isArray(config.sites) || config.sites.length === 0) throw new Error('Config must contain at least one site.');
const sites = selectedSite ? config.sites.filter((site) => site.id === selectedSite) : config.sites;
if (!sites.length) throw new Error(`Unknown site: ${selectedSite}`);

const decodeXml = (value) => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>');
const timeout = (ms = 15000) => AbortSignal.timeout(ms);
const readSite = async (site) => {
  const key = (await readFile(resolve(root, site.keyFile), 'utf8')).trim();
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) throw new Error(`${site.id}: invalid IndexNow key format`);
  const location = new URL(site.keyLocation);
  if (location.protocol !== 'https:' || location.username || location.password || location.search || location.hash) throw new Error(`${site.id}: invalid keyLocation`);
  if (basename(location.pathname) !== `${key}.txt`) throw new Error(`${site.id}: keyLocation filename does not match the key`);
  const scope = dirname(location.pathname).replace(/\/$/, '') + '/';
  const xml = await readFile(resolve(root, site.sitemap), 'utf8');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => decodeXml(match[1].trim()));
  if (!urls.length) throw new Error(`${site.id}: sitemap contains no URLs`);
  const unique = [...new Set(urls)];
  for (const value of unique) {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.host !== location.host || !url.pathname.startsWith(scope) || url.search || url.hash) {
      throw new Error(`${site.id}: URL outside key scope or noncanonical: ${value}`);
    }
  }
  return { id: site.id, key, location, urls: unique };
};

const batches = await Promise.all(sites.map(readSite));
for (const batch of batches) {
  console.log(`${batch.id}: ${batch.urls.length} URL(s) from sitemap`);
  for (const url of batch.urls) console.log(`  ${url}`);
}
if (dryRun) {
  console.log('Dry run: no network requests sent.');
  process.exit(0);
}

for (const batch of batches) {
  const keyResponse = await fetch(batch.location, { signal: timeout(), headers: { 'cache-control': 'no-cache' } });
  if (keyResponse.status !== 200 || (await keyResponse.text()).trim() !== batch.key) {
    throw new Error(`${batch.id}: deployed key file is not readable or does not match at ${batch.location}`);
  }
  for (const value of batch.urls) {
    const response = await fetch(value, { method: 'HEAD', signal: timeout() });
    if (response.status !== 200 || response.url !== value) {
      throw new Error(`${batch.id}: URL is not live and canonical (${response.status}): ${value}`);
    }
  }
  const body = { host: batch.location.host, key: batch.key, keyLocation: batch.location.href, urlList: batch.urls };
  const response = await fetch(endpoint, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body: JSON.stringify(body), signal: timeout() });
  const responseText = (await response.text()).slice(0, 500);
  if (response.status !== 200 && response.status !== 202) {
    throw new Error(`${batch.id}: IndexNow rejected ${batch.urls.length} URL(s) with HTTP ${response.status}: ${responseText}`);
  }
  console.log(`${batch.id}: IndexNow HTTP ${response.status} for ${batch.urls.length} URL(s)${response.status === 202 ? ' (key validation pending)' : ''}`);
}
