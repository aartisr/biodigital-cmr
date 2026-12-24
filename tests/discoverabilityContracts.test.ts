import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('public discoverability assets preserve accurate creator attribution and safety context', () => {
  const html = read('index.html');
  const robots = read('public/robots.txt');
  const llms = read('public/llms.txt');
  const sitemap = read('public/sitemap.xml');

  assert.match(html, /Aarti S Ravikumar/);
  assert.match(html, /https:\/\/ai-aarti\.com/);
  assert.match(html, /https:\/\/bdcmr\.ai-aarti\.com\//);
  assert.match(html, /name="robots" content="index, follow/);
  assert.match(html, /application\/ld\+json/);
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \/$/m);
  assert.match(robots, /Sitemap: https:\/\/bdcmr\.ai-aarti\.com\/sitemap\.xml/);
  assert.match(llms, /not a medical device/i);
  assert.match(llms, /Aarti S Ravikumar/);
  for (const slug of ['index', 'source-vs-model', 'qsre']) {
    const guide = read(`public/learn/${slug}.html`);
    const url = `https://bdcmr.ai-aarti.com/learn/${slug}.html`;
    assert.ok(sitemap.includes(`<loc>${url}</loc>`));
    assert.ok(guide.includes(`<link rel="canonical" href="${url}">`));
    assert.match(guide, /Aarti S Ravikumar/);
    assert.match(guide, /https:\/\/ai-aarti\.com/);
    assert.match(guide, /Not a medical device/);
    const script = guide.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1];
    assert.ok(script, `missing structured data for ${slug}`);
    const json = JSON.parse(script);
    assert.equal(json.author.name, 'Aarti S Ravikumar');
    assert.equal(json.mainEntityOfPage, url);
  }
  assert.match(html, /\/learn\/source-vs-model\.html/);
  assert.match(html, /og:image/);
});

test('every wiki page and GitHub Pages entry point links to the canonical BD-CMR site', () => {
  const wiki = new URL('../wiki/', import.meta.url);
  for (const file of readdirSync(wiki).filter((name) => name.endsWith('.md'))) {
    assert.match(read(`wiki/${file}`), /https:\/\/bdcmr\.ai-aarti\.com\/?/, `${file} needs a main-site backlink`);
  }
  const page = read('pages/index.html');
  const llms = read('pages/llms.txt');
  const sitemap = read('pages/sitemap.xml');
  assert.match(page, /<a[^>]+href="https:\/\/bdcmr\.ai-aarti\.com\/"/);
  assert.match(page, /Aarti S Ravikumar/);
  assert.match(llms, /https:\/\/bdcmr\.ai-aarti\.com\//);
  assert.match(sitemap, /https:\/\/aartisr\.github\.io\/biodigital-cmr\//);
});
