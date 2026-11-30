import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { load } from 'cheerio';
import GithubSlugger from 'github-slugger';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.join(here, 'dist');
const repo = 'https://github.com/YSGStudyHards/DotNetGuide';
const tracked = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
const sources = tracked.filter(f => /\.md$/i.test(f) && !f.split('/').some(s => s.startsWith('.')));
const route = f => `read/${f.slice(0, -3)}.html`;
const encode = p => p.split('/').map(encodeURIComponent).join('/');
const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const write = (p, data) => {
  const dest = path.join(out, p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, data);
};
fs.rmSync(out, { recursive: true, force: true });
const catalog = [];
const index = [];

function localLink(value, file) {
  const base = `${repo}/blob/main/`;
  const u = new URL(value, base + encode(file));
  if (u.origin !== 'https://github.com') return value;
  const pathname = decodeURIComponent(u.pathname);
  const repoPath = new URL(repo).pathname;
  const target = pathname.replace(/\/$/, '') === repoPath ? 'README.md'
    : pathname.startsWith(`${repoPath}/blob/main/`) ? pathname.slice(`${repoPath}/blob/main/`.length) : null;
  if (!target) return value;
  const relative = p => encode(path.posix.relative(path.posix.dirname(route(file)), p));
  if (sources.includes(target)) return relative(route(target)) + u.hash;
  if (target.startsWith('assets/') && tracked.includes(target)) return relative(target) + u.hash;
  return u.href;
}

for (const file of sources) {
  const $ = load(marked.parse(fs.readFileSync(path.join(root, file), 'utf8')), null, false);
  const title = $('h1').first().text().trim() || path.basename(file, path.extname(file));
  const toc = [];
  const slugger = new GithubSlugger();
  $('a[href], img[src]').each((_, el) => {
    const attr = el.name === 'img' ? 'src' : 'href';
    const value = $(el).attr(attr);
    if (value) $(el).attr(attr, localLink(value, file));
    if (el.name === 'img') $(el).attr('loading', 'lazy');
  });
  let section = { title, id: '', body: '' };
  const flush = () => {
    if (section.id || section.body.trim()) index.push({ ...section, doc: title, url: encode(route(file)) + (section.id ? '#' + encodeURIComponent(section.id) : '') });
  };
  $.root().children().each((_, el) => {
    const text = $(el).text().trim();
    if (/^h[1-6]$/.test(el.name)) {
      flush();
      const id = slugger.slug(text);
      $(el).attr('id', id);
      section = { title: text, id, body: '' };
      if (Number(el.name[1]) <= 3) toc.push({ id, text });
    } else section.body += ' ' + text;
  });
  flush();
  catalog.push({ file, title, toc, html: $.html(), group: path.dirname(file).split('/').pop() });
}

const overview = catalog.find(d => d.file === 'README.md');
const groups = Map.groupBy(catalog, d => d === overview ? '入门指南' : d.group);
function shell(page, body, title) {
  const base = '../'.repeat(page.split('/').length - 1) || './';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; base-uri 'none'; form-action 'none'">
  <title>${escape(title)} · DotNetGuide</title><link rel="stylesheet" href="${base}style.css"><script defer src="${base}search.js"></script></head><body data-base="${base}">
  <header><nav><a class="brand" href="${base}index.html"><b>D<span>.</span></b> DotNetGuide</a><button id="open">搜索文档 <kbd>/</kbd></button><a href="${repo}">GitHub ↗</a></nav></header>
  ${body(base)}
  <dialog><div class="searchbar"><input type="search" aria-label="搜索关键词" placeholder="搜索标题或正文，例如：异步"><button id="close">关闭</button></div><div id="results" aria-live="polite"></div></dialog>
  <footer>DotNetGuide · 开源 .NET 知识库</footer></body></html>`;
}
const link = (d, base) => base + encode(route(d.file));
const short = d => d.title.replace(/^C#\/\.NET\/\.NET Core/, '') || d.title;
write('index.html', shell('index.html', base => `<main class="home"><section class="hero"><small>DEVELOPER LIBRARY &nbsp; / &nbsp; .NET</small>
  <h1>DotNet<span>Guide</span></h1><h2>.NET 开发者知识库</h2><p>从学习路线到项目实战，按主题阅读，或直接搜索你需要的知识点。</p>
  <a class="primary" href="${link(overview,base)}">开始阅读 →</a><a class="secondary" href="#library">浏览专题 ↓</a><div class="art" aria-hidden="true"><i>.NET</i></div></section>
  <section id="library"><small>KNOWLEDGE INDEX</small><h2>专题文档 <em>${catalog.length}</em></h2><div class="cards">${catalog.map((d,i)=>`<a href="${link(d,base)}"><small>${escape(d === overview ? '指南' : d.group)} / ${String(i+1).padStart(2,'0')}</small><strong>${escape(d === overview ? '学习、工作与面试总指南' : short(d))}</strong><span>查看文档 ↗</span></a>`).join('')}</div></section></main>`, '文档首页'));
for (const d of catalog) write(route(d.file), shell(route(d.file), base => {
  const nav = [...groups].map(([group, docs]) => `<p>${escape(group)}</p>${docs.map(x=>`<a ${x===d?'aria-current="page"':''} href="${link(x,base)}">${escape(x===overview?'知识库总览':short(x))}</a>`).join('')}`).join('');
  const contents = d.toc.map(h=>`<a href="#${encodeURIComponent(h.id)}">${escape(h.text)}</a>`).join('');
  return `<main class="reader"><aside><small>文档导航</small>${nav}</aside><div class="paper"><details><summary>文档导航与本文目录</summary>${nav}${contents}</details><div class="crumb"><a href="${base}index.html">知识库</a> / ${escape(d===overview?'总览':d.group)} · <a href="${repo}/blob/main/${encode(d.file)}">查看原文 ↗</a></div><article>${d.toc.length?'':`<h1>${escape(d.title)}</h1>`}${d.html}</article></div><aside class="outline"><small>本文目录</small>${contents || '本页无章节'}</aside></main>`;
}, d.title));
write('search.json', JSON.stringify(index));
for (const file of ['style.css', 'search.js']) fs.copyFileSync(path.join(here, file), path.join(out, file));
for (const file of tracked.filter(f => f.startsWith('assets/'))) write(file, fs.readFileSync(path.join(root, file)));
console.log(`Built ${catalog.length} documents and ${index.length} searchable sections.`);
