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
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const tracked = git(['ls-files', '-z']).split('\0').filter(Boolean);
const sources = tracked.filter(f => /\.md$/i.test(f) && !f.split('/').some(s => s.startsWith('.')));
const updated = git(['log', '-1', '--format=%cs']).trim();
const route = f => `read/${f.slice(0, -3)}.html`;
const encode = p => p.split('/').map(encodeURIComponent).join('/');
const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const write = (p, data) => {
  const dest = path.join(out, p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, data);
};
fs.rmSync(out, { recursive: true, force: true });

const groupNames = { DotNet: '.NET 生态', Linux: 'Linux', '算法': '算法与面试' };
const icons = [[/书籍/, '📚'], [/资讯/, '📰'], [/月刊/, '🗓️'], [/精选/, '🏆'], [/拾遗/, '🧩'], [/周刊/, '⚡'], [/linux/i, '🐧'], [/算法/, '🧮']];
const iconFor = title => icons.find(([re]) => re.test(title))?.[1] ?? '📘';
const svg = {
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  github: '<svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>',
  theme: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="moon" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/><g class="sun"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></g></svg>',
  menu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
};

function localLink(value, file) {
  const u = new URL(value, `${repo}/blob/main/${encode(file)}`);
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

const catalog = [];
const index = [];
for (const file of sources) {
  const $ = load(marked.parse(fs.readFileSync(path.join(root, file), 'utf8')), null, false);
  const title = $('h1').first().text().trim() || path.basename(file, '.md');
  const toc = [];
  const slugger = new GithubSlugger();
  $('a[href], img[src]').each((_, el) => {
    const attr = el.name === 'img' ? 'src' : 'href';
    const value = $(el).attr(attr);
    if (!value) return;
    const next = localLink(value, file);
    $(el).attr(attr, next);
    if (el.name === 'img') $(el).attr({ loading: 'lazy', decoding: 'async' });
    else if (/^https?:/.test(next)) $(el).attr({ target: '_blank', rel: 'noopener noreferrer' });
  });
  $('table').wrap('<div class="table-wrap"></div>');
  let section = { title, id: '', body: '' };
  const flush = () => {
    if (section.id || section.body.trim()) index.push({ title: section.title, body: section.body.replace(/\s+/g, ' ').trim(), doc: title, url: encode(route(file)) + (section.id ? '#' + encodeURIComponent(section.id) : '') });
  };
  $.root().children().each((_, el) => {
    const text = $(el).text().trim();
    if (/^h[1-6]$/.test(el.name)) {
      flush();
      const id = slugger.slug(text);
      const level = Number(el.name[1]);
      $(el).attr('id', id);
      if (level > 1) $(el).prepend(`<a class="anchor" href="#${encodeURIComponent(id)}" aria-hidden="true">#</a>`);
      section = { title: text, id, body: '' };
      if (level === 2 || level === 3) toc.push({ id, text, level });
    } else section.body += ' ' + text;
  });
  flush();
  const description = $('p, blockquote').toArray().map(el => $(el).text().trim()).find(t => t.length > 8) ?? '';
  const dir = path.posix.dirname(file);
  const group = file === 'README.md' ? '入门指南' : groupNames[dir.split('/').pop()] ?? dir.split('/').pop();
  catalog.push({ file, title, toc, html: $.html(), group, description, sections: $('h2, h3').length });
}

const overview = catalog.find(d => d.file === 'README.md');
const groups = Map.groupBy(catalog, d => d.group);
const short = d => d === overview ? '知识库总览' : d.title.replace(/^C#\/\.NET\/\.NET Core/, '') || d.title;
const clip = (s, n) => s.length > n ? s.slice(0, n) + '…' : s;
const link = (d, base) => base + encode(route(d.file));

function shell(page, title, body, reader = false) {
  const base = '../'.repeat(page.split('/').length - 1) || './';
  const links = [...groups].map(([g, docs]) => `<a href="${link(docs[0], base)}">${escape(g)}</a>`).join('');
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="description" content="DotNetGuide：C#/.NET/.NET Core 学习、工作、面试指南。${escape(intro)}">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>${escape(title)} | DotNetGuide</title><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23512bd4'/%3E%3Ctext x='16' y='22' font-size='15' font-family='Arial' font-weight='700' fill='white' text-anchor='middle'%3E.N%3C/text%3E%3C/svg%3E">
<link rel="stylesheet" href="${base}style.css"><script src="${base}app.js"></script></head>
<body class="${reader ? 'is-reader' : 'is-home'}" data-base="${base}">
<header class="topbar"><div class="bar">
${reader ? `<button class="icon-btn menu" id="menu" aria-label="打开文档导航">${svg.menu}</button>` : ''}
<a class="brand" href="${base}index.html"><span class="logo">.N</span><span>DotNet<b>Guide</b></span></a>
<nav class="links" aria-label="主导航">${links}</nav>
<button class="search-trigger" data-search>${svg.search}<span>搜索文档</span><kbd>Ctrl K</kbd></button>
<button class="icon-btn" id="theme" aria-label="切换深色模式">${svg.theme}</button>
<a class="icon-btn" href="${repo}" target="_blank" rel="noopener noreferrer" aria-label="GitHub 仓库">${svg.github}</a>
</div></header>
${body(base)}
<dialog id="search"><div class="search-box">${svg.search}<input type="search" aria-label="搜索关键词" placeholder="搜索标题或正文，例如：异步、EF Core、面试"><button id="close">Esc</button></div>
<div id="results" role="listbox" aria-live="polite"></div><footer class="search-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span></footer></dialog>
<footer class="site-foot"><p>DotNetGuide · C#/.NET/.NET Core 学习、工作、面试指南</p><p>内容源自 <a href="${repo}" target="_blank" rel="noopener noreferrer">GitHub 仓库</a>，更新于 ${updated}</p></footer></body></html>`;
}

const intro = '记录、收集和总结 C#/.NET/.NET Core 基础知识、学习路线、开发实战、编程技巧练习、学习视频、文章、书籍、项目框架、社区组织、开发必备工具、技术前沿周刊、常见面试题、面试须知、简历模板、人才招聘，以及自己在学习和工作中的一些微薄见解。';
write('index.html', shell('index.html', '首页', base => `<main>
<section class="hero"><div class="glow" aria-hidden="true"></div>
<p class="pill"><span></span>学习路线 · 开发实战 · 技术周刊 · 面试指南</p>
<h1><span class="gradient">DotNetGuide</span></h1>
<p class="tagline">C#/.NET/.NET Core 学习、工作、面试指南</p>
<p class="sub">${escape(intro)}</p>
<button class="hero-search" data-search>${svg.search}<span>搜索 ${index.length} 个知识点…</span><kbd>Ctrl K</kbd></button>
<div class="actions"><a class="btn primary" href="${link(overview, base)}">开始阅读 ${svg.arrow}</a><a class="btn ghost" href="${repo}" target="_blank" rel="noopener noreferrer">${svg.github} GitHub</a></div>
<dl class="stats"><div><dt>${catalog.length}</dt><dd>专题文档</dd></div><div><dt>${index.length}</dt><dd>可检索章节</dd></div><div><dt>${updated}</dt><dd>最近更新</dd></div></dl>
</section>
<section class="block"><div class="head"><h2>专题文档</h2><p>按主题系统阅读，每篇都与仓库内容同步</p></div>
<div class="grid">${catalog.map(d => `<a class="card" href="${link(d, base)}"><span class="emoji">${d === overview ? '🧭' : iconFor(d.title)}</span><h3>${escape(d === overview ? '学习、工作、面试总指南' : short(d))}</h3><p>${escape(clip(d.description || '持续收录中，敬请期待。', 64))}</p><span class="meta">${escape(d.group)}${d.sections ? ` · ${d.sections} 个章节` : ''}</span></a>`).join('')}</div></section>
<section class="block"><div class="head"><h2>知识库速览</h2><p>一键直达总览中的各个板块</p></div>
<div class="chips">${overview.toc.filter(h => h.level === 2).map(h => `<a href="${link(overview, base)}#${encodeURIComponent(h.id)}">${escape(h.text)}</a>`).join('')}</div></section>
</main>`));

catalog.forEach((d, i) => {
  const prev = catalog[i - 1], next = catalog[i + 1];
  write(route(d.file), shell(route(d.file), d.title, base => `<div class="backdrop" id="backdrop"></div><div class="layout">
<aside class="sidebar" id="sidebar">${[...groups].map(([g, docs]) => `<section><p>${escape(g)}</p>${docs.map(x => `<a ${x === d ? 'aria-current="page"' : ''} href="${link(x, base)}">${escape(short(x))}</a>`).join('')}</section>`).join('')}</aside>
<main class="content"><nav class="crumb"><a href="${base}index.html">首页</a><span>/</span>${escape(d.group)}</nav>
<article class="prose">${d.html}</article>
<nav class="pager">${prev ? `<a href="${link(prev, base)}"><small>上一篇</small>${escape(short(prev))}</a>` : '<span></span>'}${next ? `<a class="next" href="${link(next, base)}"><small>下一篇</small>${escape(short(next))}</a>` : ''}</nav>
<p class="edit"><a href="${repo}/blob/main/${encode(d.file)}" target="_blank" rel="noopener noreferrer">${svg.github} 在 GitHub 上查看此页</a><span>更新于 ${updated}</span></p></main>
<aside class="toc">${d.toc.length ? `<p>本页目录</p><nav>${d.toc.map(h => `<a class="l${h.level}" href="#${encodeURIComponent(h.id)}">${escape(h.text)}</a>`).join('')}</nav>` : ''}</aside>
</div><button class="to-top" id="top" aria-label="回到顶部">↑</button>`, true));
});

write('search.json', JSON.stringify(index));
for (const f of ['style.css', 'app.js']) fs.copyFileSync(path.join(here, f), path.join(out, f));
for (const f of tracked.filter(f => f.startsWith('assets/'))) write(f, fs.readFileSync(path.join(root, f)));
console.log(`Built ${catalog.length} documents and ${index.length} searchable sections.`);
