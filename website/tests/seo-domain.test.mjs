import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const publicDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const siteOrigin = 'https://www.vexlor.de';

test('all public pages use matching canonical and Open Graph URLs on the custom domain', async () => {
  const files = (await readdir(publicDirectory)).filter((file) => file.endsWith('.html'));

  for (const file of files) {
    const html = await readFile(join(publicDirectory, file), 'utf8');
    const pagePath = file === 'index.html' ? '/' : `/${file.replace(/\.html$/, '')}`;
    const expectedUrl = new URL(pagePath, siteOrigin).href;
    assert.ok(html.includes(`<link rel="canonical" href="${expectedUrl}" />`), file);
    assert.ok(html.includes(`<meta property="og:url" content="${expectedUrl}" />`), file);
  }
});

test('robots and sitemap point only to the custom domain', async () => {
  const robots = await readFile(join(publicDirectory, 'robots.txt'), 'utf8');
  const sitemap = await readFile(join(publicDirectory, 'sitemap.xml'), 'utf8');

  assert.match(robots, /Sitemap: https:\/\/www\.vexlor\.de\/sitemap\.xml/);
  assert.doesNotMatch(robots + sitemap, /pages\.dev|https:\/\/vexlor\.de/);
  assert.match(sitemap, /<loc>https:\/\/www\.vexlor\.de\/<\/loc>/);
});

test('all pages reference the official desktop logo in browser and mobile icon formats', async () => {
  const files = (await readdir(publicDirectory)).filter((file) => file.endsWith('.html'));
  const expectedLinks = [
    '<link rel="icon" href="/favicon.ico" sizes="any" />',
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
    '<link rel="icon" type="image/png" sizes="256x256" href="/favicon.png" />',
    '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />',
    '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />',
    '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
  ];

  for (const file of files) {
    const html = await readFile(join(publicDirectory, file), 'utf8');
    for (const link of expectedLinks) assert.ok(html.includes(link), `${file} is missing ${link}`);
  }

  const [ico, png, smallPng, tinyPng, touchIcon, svg] = await Promise.all([
    readFile(join(publicDirectory, 'favicon.ico')),
    readFile(join(publicDirectory, 'favicon.png')),
    readFile(join(publicDirectory, 'favicon-32.png')),
    readFile(join(publicDirectory, 'favicon-16.png')),
    readFile(join(publicDirectory, 'apple-touch-icon.png')),
    readFile(join(publicDirectory, 'favicon.svg'), 'utf8'),
  ]);
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.deepEqual(png.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.deepEqual(smallPng.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.deepEqual(tinyPng.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.deepEqual(touchIcon.subarray(0, 8), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  assert.equal(png.readUInt32BE(16), 256);
  assert.equal(smallPng.readUInt32BE(16), 32);
  assert.equal(tinyPng.readUInt32BE(16), 16);
  assert.equal(touchIcon.readUInt32BE(16), 180);
  assert.match(svg, /<svg\b/);
});

test('legal pages use the app operator name and contact address without the review warning', async () => {
  const [imprint, privacy, terms] = await Promise.all(
    ['imprint.html', 'privacy.html', 'terms.html'].map((file) => readFile(join(publicDirectory, file), 'utf8')),
  );
  const appSettings = await readFile(join(publicDirectory, '..', '..', 'src', 'pages', 'SettingsPage.tsx'), 'utf8');

  for (const html of [imprint, privacy, terms]) {
    assert.match(html, /mailto:info@vexlor\.de/);
    assert.match(html, />info@vexlor\.de</);
    assert.doesNotMatch(html, /kontakt\.noah224@gmail\.com/);
    assert.doesNotMatch(html, /Noah Scheider|Noah Schneider/);
  }
  assert.match(imprint, /Name: Noah Kanders/);
  assert.match(imprint, /John-F-Kennedy Straße 10/);
  assert.match(appSettings, /Name: Noah Kanders/);
  assert.match(privacy, /Die Website zählt dabei höchstens eine Erstinstallation pro Installationskennung/);
  assert.match(appSettings, /Die Website zählt dabei höchstens eine Erstinstallation pro Installationskennung/);
  assert.doesNotMatch(privacy, /Diese Datenschutzhinweise sind vor einer öffentlichen Veröffentlichung rechtlich zu prüfen/);
});

test('homepage uses a transparent first-installation counter and winter effects are removed', async () => {
  const [homepage, stylesheet] = await Promise.all([
    readFile(join(publicDirectory, 'index.html'), 'utf8'),
    readFile(join(publicDirectory, 'styles.css'), 'utf8'),
  ]);
  assert.match(homepage, /VEXLOR CONTROL CENTER/);
  assert.match(homepage, /data-stat="firstInstallations"/);
  assert.match(homepage, /Updates zählen nicht erneut/);
  assert.match(homepage, /beim Ausschalten werden die zugehörigen Daten gelöscht/);
  assert.doesNotMatch(stylesheet, /winter-|snowfall|icicles/);
  await assert.rejects(readFile(join(publicDirectory, 'winter-snow.svg')));
  await assert.rejects(readFile(join(publicDirectory, 'winter-icicles.svg')));
});
