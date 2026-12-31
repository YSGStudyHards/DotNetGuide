import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { marked } from 'marked';
import GithubSlugger from 'github-slugger';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');

test('navigation marks the current page and groups additional links', () => {
  const project = load(fs.readFileSync(path.join(here, 'dist/projects/index.html'), 'utf8'));
  assert.equal(project('.nav > a[aria-current]').text(), '项目精选');
  const overview = load(fs.readFileSync(path.join(here, 'dist/overview.html'), 'utf8'));
  assert.equal(overview('.more > button').attr('aria-controls'), 'more-nav');
  assert.equal(overview('.mega-links [aria-current="page"]').text(), '知识库总览');
  const study = load(fs.readFileSync(path.join(here, 'dist/study/index.html'), 'utf8'));
  assert.equal(study('.more > button.current').length, 1);
  assert.equal(study('.mega-links [aria-current]').text(), '拾遗补漏');
  const home = load(fs.readFileSync(path.join(here, 'dist/index.html'), 'utf8'));
  const links = home('.nav a').toArray().map(node => home(node).attr('href'));
  for (const node of home('.col-card, .more-grid .chips a')) {
    assert.ok(links.includes(home(node).attr('href')), home(node).text());
  }
});

test('browsing pages use versioned assets and expose view controls', () => {
  const version = file => createHash('sha256').update(fs.readFileSync(path.join(here, file))).digest('hex').slice(0, 12);
  for (const route of ['projects/blazor-ui库.html', 'projects/monthly.html', 'weekly/index.html']) {
    const output = load(fs.readFileSync(path.join(here, 'dist', route), 'utf8'));
    assert.equal(output('link[rel="stylesheet"]').attr('href'), `../style.css?v=${version('style.css')}`);
    assert.equal(output('script[src]').attr('src'), `../app.js?v=${version('app.js')}`);
    assert.equal(output('.view-switch button[data-view="table"]').length, 1);
    assert.equal(output('.view-switch button[data-view="cards"]').length, 1);
  }
});

for (const [source, route, entryLevel] of [
  ['docs/DotNet/DotNetProjectMonthly.md', 'projects/monthly.html', 'h3'],
  ['docs/DotNet/DotNetWeekly.md', 'weekly/index.html', 'h4'],
]) {
  test(`${route} retains archive headings and entries`, () => {
    const original = load(marked.parse(fs.readFileSync(path.join(root, source), 'utf8')), null, false);
    const slugger = new GithubSlugger();
    const ids = original('h1,h2,h3,h4,h5,h6').toArray().map(node => slugger.slug(original(node).text().trim()));
    const output = load(fs.readFileSync(path.join(here, 'dist', route), 'utf8'));
    for (const id of ids) assert.equal(output('[id]').toArray().filter(node => output(node).attr('id') === id).length, 1, id);
    assert.equal(output(`.archive-entry > ${entryLevel}`).length, original(entryLevel).length);
    assert.equal(output('[data-archive-filter]').length, 1);
    assert.equal(output('.view-switch button').length, 2);
  });
}

test('catalog search results link to existing projects', () => {
  const output = load(fs.readFileSync(path.join(here, 'dist/projects/index.html'), 'utf8'));
  const results = output('.catalog-result').toArray();
  assert.ok(results.length > 0);
  for (const result of results) {
    const [route, id] = output(result).attr('href').split('#');
    const page = load(fs.readFileSync(path.join(here, 'dist/projects', route), 'utf8'));
    assert.equal(page('[id]').toArray().filter(node => page(node).attr('id') === decodeURIComponent(id)).length, 1);
  }
});
