import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Marked, marked } from 'marked';
import { load } from 'cheerio';
import GithubSlugger from 'github-slugger';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const out = path.join(here, 'dist');
const repo = 'https://github.com/YSGStudyHards/DotNetGuide';
const repoPath = new URL(repo).pathname;
const git = args => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const tracked = git(['ls-files', '-z']).split('\0').filter(Boolean);
const sources = tracked.filter(f => /\.md$/i.test(f) && !f.split('/').some(s => s.startsWith('.')));
const dateOf = (...paths) => git(['log', '-1', '--format=%cs', '--', ...paths]).trim();
const updated = dateOf('.', ':!.github');
const encode = p => p.split('/').map(encodeURIComponent).join('/');
const escape = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const write = (p, data) => {
  const dest = path.join(out, p);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, data);
};
const assetVersions = Object.fromEntries(['style.css', 'app.js'].map(file => [
  file, createHash('sha256').update(fs.readFileSync(path.join(here, file))).digest('hex').slice(0, 12),
]));
fs.rmSync(out, { recursive: true, force: true });

const intro = '记录、收集和总结 C#/.NET/.NET Core 基础知识、学习路线、开发实战、编程技巧练习、学习视频、文章、书籍、项目框架、社区组织、开发必备工具、技术前沿周刊、常见面试题、面试须知、简历模板、人才招聘，以及自己在学习和工作中的一些微薄见解。';
const issue = n => `${repo}/issues/${n}`;

// Each item is [source, slug, display options]: strings are Markdown files, regexes match README sections.
// Anything not listed (new docs or README sections) is published automatically under "技术拓展".
const columns = [
  { key: 'roadmap', name: '学习路线', icon: 'map', desc: '从入门到进阶的 .NET 技术成长路径', items: [[/学习路线/, 'index']] },
  { key: 'interview', name: '面试指南', icon: 'briefcase', desc: '高频面试题、面试经验、面试须知与简历模板', items: [[/面试宝典/, 'index', { label: '面试宝典' }], [/面试经验/, 'experience'], [/面试须知/, 'tips'], [/简历模板/, 'resume']] },
  { key: 'books', name: '学习书籍', icon: 'book', desc: '精选 C#/.NET 经典书籍，夯实技术基础', items: [['docs/DotNet/CsharpRecommendedBooks.md', 'index']], merge: [/推荐学习书籍/] },
  { key: 'videos', name: '学习视频', icon: 'play', desc: 'C#、Blazor、WPF、Avalonia 等优质视频大全', items: [[/学习视频/, 'index']] },
  { key: 'projects', name: '项目精选', icon: 'layers', desc: '优秀开源项目与框架，持续精选更新', items: [[/优秀项目框架/, 'frameworks'], ['docs/DotNet/DotNetProjectPicks.md', 'index'], ['docs/DotNet/DotNetProjectMonthly.md', 'monthly']] },
  { key: 'tutorials', name: '实战教程', icon: 'code', desc: '项目开发实战教程与编程技巧练习', items: [[/开发实战教程/, 'index'], [/编程技巧练习/, 'exercises']] },
  { key: 'weekly', name: '前沿周刊', icon: 'zap', desc: '每周 .NET 技术动态、文章与开源项目', items: [['docs/DotNet/DotNetWeekly.md', 'index'], [16, 'news']], merge: [/技术前沿周刊/] },
  { key: 'study', name: '拾遗补漏', icon: 'bulb', desc: '那些容易被忽略却很重要的知识点', items: [['docs/DotNet/DotNetStudy.md', 'index']], merge: [/拾遗补漏/] },
  { key: 'jobs', name: '人才招聘', icon: 'briefcase', desc: '查看和分享 C#/.NET 开发岗位', items: [[43, 'index']] },
  { key: 'materials', name: '优质学习资料', icon: 'book', desc: '阅读仓库收录的技术文章与学习资源', items: [[/优质学习资料/, 'materials', { routeKey: 'resources', label: '优质学习资料' }]] },
  { key: 'tools', name: '开发必备工具', icon: 'wrench', desc: '浏览仓库推荐的开发与效率工具', items: [[11, 'index']] },
];
const moreGroups = [
  { key: 'resources', name: '开发资源', icon: 'compass', items: [[/编程效率/, 'productivity'], [/工具软件/, 'tools'], [/充电站/, 'recharge'], [/宝藏指南/, 'treasure'], [/社区组织/, 'community']] },
  { key: 'tech', name: '技术拓展', icon: 'grid', items: [['docs/算法/C#经典算法面试题.md', 'algorithm', { routeKey: 'interview' }], ['docs/DotNet/DotNetLatestNews.md', 'news-archive', { routeKey: 'weekly', label: '最新资讯存档' }]] },
];
// Friendly slugs for pages that land in "技术拓展"; unknown titles fall back to a generated slug.
const techSlugs = [[/Web前端/, 'web'], [/AIGC|AI赋能/, 'ai'], [/设计模式/, 'design-patterns'], [/数据结构/, 'data-structures'], [/逻辑算法/, 'algorithms'],
  [/非关系型数据库|NoSQL/i, 'nosql'], [/关系型数据库|SQL/, 'sql'], [/系统设计/, 'system-design'], [/操作系统/, 'os'], [/计算机网络/, 'network'],
  [/容器/, 'containers'], [/DevOps/i, 'devops'], [/版本控制/, 'version-control'], [/Linux/i, 'linux']];

const ICONS = {
  map: '<path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7z"/><path d="M9 4v13M15 7v13"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
  play: '<rect x="2.5" y="4.5" width="19" height="15" rx="3.5"/><path d="m10 9 5 3-5 3z"/>',
  code: '<path d="m8 8-4.5 4L8 16M16 8l4.5 4-4.5 4M13.5 5l-3 14"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7M3 12.5h18"/>',
  wrench: '<path d="M21 7a5 5 0 0 1-6.7 4.7l-7.8 7.8a2.1 2.1 0 0 1-3-3l7.8-7.8A5 5 0 0 1 17 2.2l-3 3 .8 3 3 .8L21 6z"/>',
  external: '<path d="M13 4h7v7m0-7-9 9M9 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7V18h6v-2c0-.7.3-1.3.8-1.7A6.5 6.5 0 0 0 12 2.5z"/>',
  compass: '<circle cx="12" cy="12" r="9.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  home: '<path d="M3.5 10.5 12 3.5l8.5 7V20a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  palette: '<path d="M12 21a9 9 0 1 1 9-9c0 2.5-2 3.5-3.5 3.5H15a2 2 0 0 0-1.5 3.3c.4.5.5 1.2-.2 1.7-.4.3-.8.5-1.3.5z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15.5" cy="7.5" r="1.2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>',
  monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/>',
};
const icon = (name, cls = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"${cls ? ` class="${cls}"` : ''}>${ICONS[name]}</svg>`;
const github = '<svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg>';
const logoSvg = id => `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse"><stop class="s1" offset="0" stop-color="#7b5cff"/><stop class="s2" offset="1" stop-color="#3a1fb8"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="url(#${id})"/><path d="M10 9h5.2a7 7 0 0 1 0 14H10z" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/><circle class="dot" cx="24.6" cy="22.4" r="2.3" fill="#5eead4"/></svg>`;

const label = text => text.replace(/^[^\p{L}\p{N}]+/u, '').replace(/^C#\/\.NET\/\.NET Core\s*/, '').trim() || text;

function renderHtml(html) {
  const $ = load(html, null, false);
  const slugger = new GithubSlugger();
  $('h1, h2, h3, h4, h5, h6').each((_, el) => { $(el).attr('id', slugger.slug($(el).text().trim())); });
  $('table').wrap('<div class="table-wrap"></div>');
  $('img').attr({ loading: 'lazy', decoding: 'async' });
  return $;
}
const render = file => renderHtml(marked.parse(fs.readFileSync(path.join(root, file), 'utf8')));

// Pages synced from GitHub issues: the issue body plus selected comments.
const issueSpecs = {
  11: { title: '开发必备工具', heading: '工具推荐', sourceText: '查看原推荐', ownerOnly: true },
  16: { title: '最新资讯', heading: '资讯动态', sourceText: '查看原文', ownerOnly: true, newestFirst: true },
  // Companies are invited to post job openings as comments, so every non-empty comment is shown.
  43: { title: '人才招聘', heading: '招聘信息', sourceText: '查看原帖', ownerOnly: false, newestFirst: true, byline: true },
};
async function issuePage(n) {
  const { title, heading, sourceText, ownerOnly, newestFirst, byline } = issueSpecs[n];
  const source = issue(n);
  const api = `https://api.github.com/repos${repoPath}/issues/${n}`;
  const headers = { Accept: 'application/vnd.github+json' };
  if (process.env.GH_TOKEN) headers.Authorization = `Bearer ${process.env.GH_TOKEN}`;
  const get = async url => {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(15000), redirect: 'error' });
    if (!response.ok) throw new Error(`GitHub API ${response.status}: ${url}`);
    return response.json();
  };
  const page = { title, label: title, source, file: 'README.md', tocLevels: [2, 3], issue: n };
  let html = `<h1>${title}</h1>`;
  try {
    const body = await get(api);
    if (typeof body.body !== 'string') throw new Error('Issue Markdown is missing');
    const comments = [];
    for (let offset = 0; offset < body.comments; offset += 100) {
      comments.push(...await get(`${api}/comments?per_page=100&page=${offset / 100 + 1}`));
    }
    // Owner-curated issues leave unrelated discussion on GitHub.
    const entries = comments.filter(c => c.body?.trim() && (!ownerOnly || (c.user?.id === body.user?.id && c.author_association === 'OWNER')));
    if (newestFirst) entries.reverse();
    const markdown = new Marked({ renderer: { html: ({ text }) => escape(text) } });
    const issueHtml = (entry, nested = true) => {
      const $ = load(markdown.parse(entry.body), null, false);
      if (nested) $('h1,h2,h3,h4,h5,h6').each((_, el) => { el.tagName = `h${Math.min(6, Number(el.name[1]) + 3)}`; });
      $('a[href], img[src]').each((_, el) => {
        const attr = el.name === 'img' ? 'src' : 'href';
        let url;
        try { url = new URL($(el).attr(attr), source); } catch { /* Invalid URL: retain only the text. */ }
        if (!url || !['https:', 'http:'].includes(url.protocol)) $(el).removeAttr(attr);
        else $(el).attr(attr, url.href);
      });
      return $.html();
    };
    html += issueHtml(body, false);
    if (entries.length) html += `<h2>${heading}</h2>${entries.map(entry => {
      const content = issueHtml(entry);
      let meta = '';
      if (byline) {
        const lead = load(content, null, false)('p').first().text().trim().split(/[，。,;；\n]/)[0];
        const name = (lead.match(/^.{2,40}?公司/)?.[0] ?? lead.slice(0, 40)) || title;
        meta = `<h3 class="issue-title">${escape(name)}</h3><p class="issue-meta">${escape(entry.user?.login ?? '')} · ${escape(entry.created_at.slice(0, 10))}</p>`;
      }
      return `<div class="issue-entry" id="c-${Number(entry.id)}">${meta}${content}<a class="issue-source" href="${source}#issuecomment-${Number(entry.id)}">${sourceText}</a></div>`;
    }).join('')}`;
    page.date = [body, ...entries].reduce((latest, entry) => entry.updated_at > latest ? entry.updated_at : latest, '').slice(0, 10);
  } catch (error) {
    console.warn(`${title}同步失败：${error.message}`);
    if (process.env.CI) throw error;
    html += `<p>暂时无法同步内容，请<a href="${source}">在 GitHub 上查看原文</a>。</p>`;
  }
  page.html = renderHtml(html).html();
  return page;
}

const docPages = new Map();
const readmeIds = new Map();
const htmlOf = ($, nodes) => nodes.map(n => $.html(n)).join('');
const idsIn = ($, nodes) => nodes.flatMap(n => [n, ...$(n).find('[id]').toArray()]).map(n => $(n).attr('id')).filter(Boolean);

for (const file of sources.filter(f => f !== 'README.md')) {
  const $ = render(file);
  const title = $('h1').first().text().trim() || path.basename(file, '.md');
  docPages.set(file, { title, date: dateOf(file), label: label(title), file, source: `${repo}/blob/main/${encode(file)}`, html: $.html(), tocLevels: [2, 3] });
}

// Catalog-style documents (Markdown tables grouped by ### category / #### sub-category) get one page per sub-category.
const catalogs = ['docs/DotNet/DotNetProjectPicks.md'];
const docIds = new Map();
for (const file of catalogs) buildCatalog(file);
function buildCatalog(file) {
  const doc = docPages.get(file);
  if (!doc) return;
  const $ = render(file);
  const nodes = $.root().children().toArray();
  const listAt = nodes.findIndex(n => n.name === 'h2' && /项目列表/.test($(n).text()));
  if (listAt < 0) return;
  const ids = new Map([[$(nodes[listAt]).attr('id'), { page: doc, keepHash: false }]]);
  const introNodes = [];
  let skipping = false;
  for (const n of nodes.slice(0, listAt)) {
    if (n.name === 'h2') skipping = /项目分类/.test($(n).text());
    if (skipping) { if (n.name === 'h2') ids.set($(n).attr('id'), { page: doc, keepHash: false }); }
    else introNodes.push(n);
  }
  const cats = [];
  let cat = null, sub = null;
  for (const n of nodes.slice(listAt + 1)) {
    const text = $(n).text().trim();
    if (n.name === 'h2' || n.name === 'h3') { cats.push(cat = { name: text, id: $(n).attr('id'), subs: [] }); sub = null; continue; }
    if (n.name === 'h4') {
      if (!cat) cats.push(cat = { name: '其他', id: 'other', subs: [] });
      cat.subs.push(sub = { name: text, id: $(n).attr('id'), rows: [], extra: '' });
      continue;
    }
    if (!sub) continue;
    const table = $(n).is('table') ? $(n) : $(n).find('table').first();
    if (table.length && table.find('thead th').length === 4) {
      table.find('tbody tr').each((_, tr) => {
        const td = $(tr).children('td');
        const name = td.eq(1).text().trim();
        if (name) sub.rows.push({ name, nameHtml: td.eq(1).html().trim(), desc: td.eq(2).html().trim(), descText: td.eq(2).text().trim(), links: td.eq(3).html().trim() });
      });
    } else if (!text.startsWith('🔝')) sub.extra += $.html(n);
  }
  const count = c => c.subs.reduce((n, s) => n + s.rows.length, 0);
  const subUrl = s => `${repo}/blob/main/${encode(file)}#${encodeURIComponent(s.id)}`;
  const total = cats.reduce((n, c) => n + count(c), 0), subs = cats.reduce((n, c) => n + c.subs.length, 0);
  Object.assign(doc, {
    catalog: { cats, total, subs }, catalogRoot: doc, tocLevels: [2], children: [],
    html: htmlOf($, introNodes) + `<div class="cat-stats"><span><b>${cats.length}</b>大类</span><span><b>${subs}</b>个分类</span><span><b>${total}</b>个项目</span></div>`
      + cats.map(c => `<div class="catalog-group"><h2 id="${escape(c.id)}">${escape(c.name)}</h2><p class="cat-sum">${c.subs.length} 个分类 · ${count(c)} 个项目</p><div class="sub-grid">${c.subs.map(s => `<a class="sub-card" href="${subUrl(s)}"><span>${escape(s.name)}</span><em>${s.rows.length}</em></a>`).join('')}</div></div>`).join(''),
  });
  for (const c of cats) {
    ids.set(c.id, { page: doc, keepHash: true });
    for (const s of c.subs) {
      const slugger = new GithubSlugger();
      for (const r of s.rows) r.id = 'p-' + slugger.slug(r.name);
      const n = s.rows.length;
      const list = n ? `<div class="browse-tools"><label class="pj-filter">${icon('search')}<input type="search" data-filter aria-label="筛选项目" placeholder="在「${escape(s.name)}」中筛选 ${n} 个项目…"><span class="pj-count" data-count>${n} / ${n}</span></label>${viewSwitch()}</div>
<div class="pj-table"><div class="pj-head" aria-hidden="true"><span>项目名称</span><span>项目简介</span><span>详细介绍</span></div>${s.rows.map(r => `<div class="pj-row" id="${escape(r.id)}"><div class="pj-name">${r.nameHtml}</div><div class="pj-desc">${r.desc}</div><div class="pj-links">${r.links}</div></div>`).join('')}</div>
<p class="pj-empty" hidden>没有匹配的项目，换个关键词试试</p>` : '<p class="pj-empty">该分类暂无项目，欢迎投稿推荐。</p>';
      const page = { slug: s.id, title: s.name, label: s.name, file, cat: c, sub: s, catalogRoot: doc, hideInNav: true, wide: true, date: doc.date, source: subUrl(s), tocLevels: [],
        presetToc: s.rows.map(r => ({ id: r.id, text: r.name, level: 0 })),
        html: `<h1 id="${escape(s.id)}">${escape(s.name)}</h1><p class="pj-meta"><span class="pj-file">${icon('book')}${escape(file.split('/').pop())}</span><span>${escape(c.name)} · ${n} 个项目</span><a data-raw href="${subUrl(s)}" target="_blank" rel="noopener noreferrer">查看仓库原文</a></p>${list}${s.extra}` };
      ids.set(s.id, { page, keepHash: false });
      doc.children.push(page);
    }
  }
  docIds.set(file, ids);
}

function viewSwitch() {
  return '<div class="view-switch" role="group" aria-label="展示方式"><button type="button" data-view="table" aria-pressed="true">表格</button><button type="button" data-view="cards" aria-pressed="false">卡片</button></div>';
}

function buildArchive(file, weekly) {
  const page = docPages.get(file);
  if (!page) return;
  const $ = load(page.html, null, false);
  const nodes = $.root().children().toArray();
  const start = nodes.findIndex(n => n.name === 'h1' && /^\d{4}年$/.test($(n).text().trim()));
  if (start < 0) return;
  page.indexHtml = page.html;
  page.wide = true;
  page.presetToc = [];
  let html = htmlOf($, nodes.slice(0, start));
  html += `<div class="browse-tools"><label class="pj-filter">${icon('search')}<input type="search" data-archive-filter aria-label="搜索${weekly ? '周刊' : '月刊'}" placeholder="搜索标题、简介或年份月份…"><span class="pj-count" data-archive-count></span></label>${viewSwitch()}</div><p class="pj-empty archive-empty" hidden>没有匹配的内容，换个关键词试试</p><div class="archive">`;
  let year = '', month = '', issue = '', yearOpen = false, monthOpen = false, issueOpen = false, entryOpen = false;
  const closeEntry = () => { if (entryOpen) { html += '</div></div>'; entryOpen = false; } };
  const closeIssue = () => { closeEntry(); if (issueOpen) { html += '</div>'; issueOpen = false; } };
  const closeMonth = () => { closeIssue(); if (monthOpen) { html += '</div>'; monthOpen = false; } };
  const closeYear = () => { closeMonth(); if (yearOpen) { html += '</div>'; yearOpen = false; } };
  for (const n of nodes.slice(start)) {
    const text = $(n).text().trim();
    if (n.name === 'h1' && /^\d{4}年$/.test(text)) {
      closeYear(); year = text; month = ''; issue = '';
      page.presetToc.push({ id: $(n).attr('id'), text, level: 0 });
      html += `<div class="archive-year">${$.html(n)}`; yearOpen = true;
    } else if (n.name === 'h2') {
      closeMonth(); month = text; issue = '';
      page.presetToc.push({ id: $(n).attr('id'), text: `${year} ${text}`, level: 1 });
      html += `<div class="archive-month">${$.html(n)}`; monthOpen = true;
    } else if (weekly && n.name === 'h3') {
      closeIssue(); issue = text;
      html += `<div class="archive-issue">${$.html(n)}`; issueOpen = true;
    } else if (n.name === (weekly ? 'h4' : 'h3')) {
      closeEntry();
      html += `<div class="archive-entry" data-context="${escape(`${year} ${month} ${issue}`)}">${$.html(n)}<div class="archive-content">`; entryOpen = true;
    } else {
      html += $.html(n);
    }
  }
  closeYear();
  page.html = html + '</div>';
}
buildArchive('docs/DotNet/DotNetProjectMonthly.md', false);
buildArchive('docs/DotNet/DotNetWeekly.md', true);

const $readme = render('README.md');
const overview = { route: 'overview.html', date: dateOf('README.md'), title: $readme('h1').first().text().trim() || 'DotNetGuide', label: '知识库总览', file: 'README.md', source: `${repo}/blob/main/README.md`, html: $readme.html(), tocLevels: [2] };
const head = [], sections = [];
for (const el of $readme.root().children().toArray()) {
  if (el.name === 'h2') sections.push({ text: $readme(el).text().trim(), id: $readme(el).attr('id'), nodes: [el] });
  else (sections.at(-1)?.nodes ?? head).push(el);
}
const introEnd = sections.findIndex(s => /目录导航/.test(s.text));
const introNodes = [...head, ...sections.slice(0, introEnd + 1).flatMap(s => s.nodes)];
const openSections = sections.slice(introEnd + 1);
overview.indexHtml = htmlOf($readme, introNodes);
for (const id of idsIn($readme, introNodes)) readmeIds.set(id, { page: overview, keepHash: true });

const used = new Set();
function sectionPage(section, slug) {
  used.add(section);
  const [h2, ...rest] = section.nodes;
  const page = { slug, fallback: section.id, date: overview.date, title: section.text, label: label(section.text), file: 'README.md', source: `${repo}/blob/main/README.md#${encodeURIComponent(section.id)}`, html: `<h1 id="${escape(section.id)}">${$readme(h2).html()}</h1>` + htmlOf($readme, rest), tocLevels: [3, 4] };
  for (const id of idsIn($readme, section.nodes)) readmeIds.set(id, { page, keepHash: true });
  return page;
}
const issuePages = Object.fromEntries(await Promise.all(Object.keys(issueSpecs).map(async n => [n, await issuePage(Number(n))])));
function resolve([item, slug, options]) {
  if (typeof item === 'number') return Object.assign(issuePages[item], { slug }, options);
  if (typeof item === 'string') {
    const page = docPages.get(item);
    if (!page || used.has(page)) return null;
    used.add(page);
    return Object.assign(page, { slug, ...options });
  }
  const section = openSections.find(s => !used.has(s) && item.test(s.text));
  return section ? Object.assign(sectionPage(section, slug), options) : null;
}
for (const group of [...columns, ...moreGroups]) group.pages = group.items.map(resolve).filter(Boolean).flatMap(p => [p, ...(p.children ?? [])]);
for (const column of columns) {
  for (const re of column.merge ?? []) {
    const section = openSections.find(s => !used.has(s) && re.test(s.text));
    if (!section || !column.pages.length) continue;
    used.add(section);
    for (const id of idsIn($readme, section.nodes)) readmeIds.set(id, { page: column.pages[0], keepHash: false });
  }
}
const tech = moreGroups.find(g => g.key === 'tech');
for (const section of openSections) if (!used.has(section)) tech.pages.push(sectionPage(section));
for (const [file, page] of docPages) if (!used.has(page)) { used.add(page); tech.pages.push(Object.assign(page, { fallback: path.basename(file, '.md') })); }
const liveColumns = columns.filter(c => c.pages.length);
const liveMore = moreGroups.filter(g => g.pages.length);
const groups = [...liveColumns, ...liveMore];
const routes = new Set();
for (const g of groups) for (const p of g.pages) {
  p.group = g;
  if (p.href) continue;
  const base = p.slug ?? techSlugs.find(([re]) => re.test(p.title))?.[1] ?? (p.fallback.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'page');
  const routeKey = p.routeKey ?? g.key;
  let route = `${routeKey}/${base}.html`;
  for (let n = 2; routes.has(route); n++) route = `${routeKey}/${base}-${n}.html`;
  routes.add(route);
  p.route = route;
}
const pages = [overview, ...groups.flatMap(g => g.pages).filter(p => !p.href)];

for (const page of pages.filter(p => p.catalog)) {
  page.indexHtml = page.html;
  const results = page.children.flatMap(child => child.sub.rows.map(row => {
    const href = path.posix.relative(path.posix.dirname(page.route), child.route) + `#${encodeURIComponent(row.id)}`;
    return `<a class="catalog-result" data-raw href="${escape(href)}" data-search="${escape(`${child.cat.name} ${child.label} ${row.name} ${row.descText}`)}"><strong>${escape(row.name)}</strong><span>${escape(child.cat.name)} · ${escape(child.label)}</span><p>${escape(row.descText)}</p></a>`;
  })).join('');
  page.html = page.html.replace('<div class="cat-stats">', `<label class="pj-filter catalog-filter">${icon('search')}<input type="search" data-catalog-filter aria-label="搜索项目和分类" placeholder="搜索项目名称、简介或分类…"><span class="pj-count" data-catalog-count></span></label><div class="catalog-results" hidden>${results}</div><p class="pj-empty catalog-empty" hidden>没有匹配的项目，换个关键词试试</p><div class="cat-stats">`);
}

function localLink(value, file, pageRoute) {
  let u;
  try { u = new URL(value, `${repo}/blob/main/${encode(file)}`); } catch { return value; }
  if (u.origin !== 'https://github.com') return value;
  const pathname = decodeURIComponent(u.pathname);
  const target = pathname.replace(/\/$/, '') === repoPath ? 'README.md'
    : pathname.startsWith(`${repoPath}/blob/main/`) ? pathname.slice(`${repoPath}/blob/main/`.length) : null;
  if (!target) return value;
  const rel = p => encode(path.posix.relative(path.posix.dirname(pageRoute), p));
  if (target === 'README.md') {
    const hit = readmeIds.get(decodeURIComponent(u.hash.slice(1)));
    return hit ? rel(hit.page.route) + (hit.keepHash ? u.hash : '') : rel(overview.route) + u.hash;
  }
  if (docPages.has(target)) {
    const hit = docIds.get(target)?.get(decodeURIComponent(u.hash.slice(1)));
    return hit ? rel(hit.page.route) + (hit.keepHash ? u.hash : '') : rel(docPages.get(target).route) + u.hash;
  }
  if (target.startsWith('assets/') && tracked.includes(target)) return rel(target) + u.hash;
  return u.href;
}

const index = [];
function indexPage(page) {
  if (page.sub) {
    const url = encode(page.route), doc = `${page.group.name} · ${page.label}`;
    index.push({ title: page.title, body: `${page.cat.name} · ${page.sub.rows.length} 个项目`, doc: `${page.group.name} · ${page.cat.name}`, url });
    for (const r of page.sub.rows) index.push({ title: r.name, body: r.descText.replace(/\s+/g, ' '), doc, url: `${url}#${encodeURIComponent(r.id)}` });
    return;
  }
  const $ = load(page.indexHtml ?? page.html, null, false);
  if (page.catalog) $('.catalog-group').each((_, group) => $(group).replaceWith($(group).contents()));
  const where = page.group ? `${page.group.name} · ${page.label}` : page.label;
  let entry = { title: page.title, id: '', body: '' };
  const flush = () => {
    const body = entry.body.replace(/\s+/g, ' ').trim();
    if (entry.id || body) index.push({ title: entry.title, body, doc: where, url: encode(page.route) + (entry.id ? '#' + encodeURIComponent(entry.id) : '') });
  };
  $.root().children().each((_, el) => {
    const text = $(el).text().trim();
    if (/^h[1-6]$/.test(el.name)) { flush(); entry = { title: text, id: $(el).attr('id'), body: '' }; }
    else if (page.issue && $(el).hasClass('issue-entry')) {
      const content = $(el).clone();
      const named = content.children('.issue-title').text().trim();
      content.children('.issue-source, .issue-meta, .issue-title').remove();
      const firstPara = content.find('p').first().text().trim().split(/[，。,;；\n]/)[0];
      const lead = (named || (page.issue === 43 && firstPara) || content.find('h1,h2,h3,h4,h5,h6,strong,a').first().text().trim() || content.text().trim()).slice(0, 50);
      const title = page.issue === 11 ? lead || page.title : `${page.title} · ${lead}`;
      index.push({ title, body: content.text().replace(/\s+/g, ' ').trim(), doc: where, url: `${encode(page.route)}#${$(el).attr('id')}` });
    } else entry.body += ' ' + text;
  });
  flush();
}

for (const page of pages) {
  const $ = load(page.html, null, false);
  $('a[href]:not([data-raw]), img[src]').each((_, el) => {
    const attr = el.name === 'img' ? 'src' : 'href';
    const next = localLink($(el).attr(attr), page.file, page.route);
    $(el).attr(attr, next);
    if (el.name === 'a' && /^https?:/.test(next)) $(el).attr({ target: '_blank', rel: 'noopener noreferrer' });
  });
  page.toc = page.presetToc ?? [];
  $('h1, h2, h3, h4, h5, h6').each((i, el) => {
    const level = Number(el.name[1]);
    const id = $(el).attr('id');
    if (!page.presetToc && page.tocLevels.includes(level)) page.toc.push({ id, text: $(el).text().trim(), level: page.tocLevels.indexOf(level) });
    if (level > 1) $(el).prepend(`<a class="anchor" href="#${encodeURIComponent(id)}" aria-hidden="true" tabindex="-1">#</a>`);
  });
  // Unified title icon: drop leading emoji (rendered inconsistently across platforms) and prepend the column icon.
  const h1 = $('h1').first();
  if (h1.length) {
    const lead = /^[\s\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u20e3]+/u;
    let node = h1[0].firstChild;
    while (node && node.type === 'text' && lead.test(node.data)) {
      node.data = node.data.replace(lead, '');
      if (node.data) break;
      const next = node.next; $(node).remove(); node = next;
    }
    const g = page.group;
    h1.addClass('titled').prepend(`<span class="ic title-ic" data-c="${g?.key ?? 'home'}" aria-hidden="true">${icon(g?.icon ?? 'home')}</span>`);
  }
  page.sections = $('h2, h3, h4').length;
  page.rendered = $.html();
  indexPage(page);
}

const tocTitle = page => page.sub ? `本页项目 <em>${page.toc.length}</em>` : '本页目录';
const link = (page, base) => page.href ?? (base + encode(page.route).replace(/(^|\/)index\.html$/, '$1'));
const first = g => g.pages[0];
const externalIcon = page => page.href ? icon('external', 'external-mark') : '';

function topnav(base, current) {
  const primary = liveColumns.slice(0, 7);
  const inMore = current && !primary.includes(current.group);
  const columnLink = c => `<a href="${link(first(c), base)}"${current?.group === c ? ' aria-current="true"' : ''}>${primary.includes(c) ? '' : icon(c.icon)}${escape(c.name)}${externalIcon(first(c))}</a>`;
  return `<nav class="nav" aria-label="栏目">${primary.map(columnLink).join('')}
<div class="more"><button type="button" aria-expanded="false" aria-controls="more-nav"${inMore ? ' class="current"' : ''}>${icon('grid')}探索${icon('down', 'chevron')}</button><div class="mega" id="more-nav">
<section class="mega-group"><h2>快捷入口</h2><div class="mega-links">
<a href="${link(overview, base)}"${current_(overview, current)}>${icon('home')}知识库总览</a>${liveColumns.slice(primary.length).map(columnLink).join('')}</div></section>
${liveMore.map(g => `<section class="mega-group" data-c="${g.key}"><h2>${escape(g.name)}</h2><div class="mega-links">${g.pages.map(p => `<a href="${link(p, base)}"${current_(p, current)}>${escape(p.label)}${externalIcon(p)}</a>`).join('')}</div></section>`).join('')}</div></div></nav>`;
}
const current_ = (p, current) => p === current ? ' aria-current="page"' : '';
const solo = (g, base, current) => `<a class="solo" data-c="${g.key}" href="${link(first(g), base)}"${current_(first(g), current)}><span class="ic">${icon(g.icon)}</span>${escape(g.name)}${externalIcon(first(g))}</a>`;
function catalogNav(base, current) {
  const root = current.catalogRoot;
  return `<section class="catalog-nav" aria-label="项目分类导航">
<label class="side-filter">${icon('search')}<input type="search" data-side-filter aria-label="筛选分类" placeholder="筛选分类…"></label>
${root.catalog.cats.map(c => `<div class="cat-block"><p class="side-label cat-label"><span>${escape(c.name)}</span><em>${c.subs.length}</em></p><div class="cat-links">${root.children.filter(p => p.cat === c).map(p => `<a href="${link(p, base)}"${current_(p, current)}><span>${escape(p.label)}</span><em>${p.sub.rows.length}</em></a>`).join('')}</div></div>`).join('')}
<p class="side-empty" hidden>没有匹配的分类</p>
</section>`;
}
function sidebar(base, current) {
  const item = p => `<a href="${link(p, base)}"${current_(p, current)}>${escape(p.label)}${externalIcon(p)}</a>`;
  const visible = g => g.pages.filter(p => !p.hideInNav);
  const group = g => visible(g).length === 1 && columns.includes(g)
    ? solo(g, base, current)
    : `<details data-c="${g.key}"${current?.group === g ? ' open' : ''}><summary><span class="ic">${icon(g.icon)}</span><span class="name">${escape(g.name)}</span>${icon('chevron', 'chev')}</summary><div>${visible(g).map(item).join('')}</div>${current?.catalogRoot?.group === g ? catalogNav(base, current) : ''}</details>`;
  return `<aside class="sidebar" id="sidebar" aria-label="文档导航">
<a class="solo" data-c="home" href="${link(overview, base)}"${current === overview ? ' aria-current="page"' : ''}><span class="ic">${icon('home')}</span>知识库总览</a>
<p class="side-label">核心栏目</p>${liveColumns.map(group).join('')}
<p class="side-label">更多内容</p>${liveMore.map(group).join('')}</aside>`;
}

function shell(page, title, current, body) {
  const base = '../'.repeat(page.split('/').length - 1) || './';
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><meta name="description" content="DotNetGuide：C#/.NET/.NET Core 学习、工作、面试指南。${escape(intro)}"><meta name="theme-color" content="#512bd4">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https: data:; connect-src 'self'; base-uri 'none'; form-action 'none'">
<title>${escape(title)}</title><link rel="icon" href="${base}logo.svg" type="image/svg+xml"><link rel="stylesheet" href="${base}style.css?v=${assetVersions['style.css']}"><script src="${base}app.js?v=${assetVersions['app.js']}"></script></head>
<body class="${current ? 'is-reader' : 'is-home'}" data-base="${base}">
<header class="topbar"><div class="progress" id="progress"></div><div class="bar">
<button class="icon-btn menu" id="menu" aria-label="打开导航" aria-controls="sidebar" aria-expanded="false">${icon('menu')}</button>
<a class="brand" href="${base}index.html" aria-label="DotNetGuide 首页">${logoSvg('lg-top')}<span>DotNet<b>Guide</b></span></a>
${topnav(base, current)}
<div class="tools"><button class="search-trigger" data-search aria-label="搜索文档">${icon('search')}<span>搜索文档</span><kbd>Ctrl K</kbd></button>
<div class="theme-wrap"><button class="icon-btn" id="theme" aria-label="主题设置" aria-haspopup="true" aria-expanded="false">${icon('palette')}</button>
<div class="theme-panel" id="theme-panel" role="dialog" aria-label="主题设置"><p>外观模式</p><div class="seg">${[['light', 'sun', '浅色'], ['dark', 'moon', '深色'], ['auto', 'monitor', '跟随系统']].map(([v, i, t]) => `<button data-mode="${v}">${icon(i)}${t}</button>`).join('')}</div>
<p>主题色</p><div class="swatches">${[['violet', '.NET 紫'], ['ocean', '海洋蓝'], ['emerald', '翡翠绿'], ['sunset', '日落橙'], ['rose', '玫瑰粉']].map(([v, t]) => `<button data-accent="${v}" aria-label="${t}"><i></i><span>${t}</span></button>`).join('')}</div></div></div>
<a class="icon-btn" href="${repo}" target="_blank" rel="noopener noreferrer" aria-label="GitHub 仓库">${github}</a></div>
</div></header>
<div class="backdrop" id="backdrop"></div>
${body(base)}
<dialog id="search" aria-label="搜索文档"><div class="search-box">${icon('search')}<input type="search" aria-label="搜索关键词" placeholder="搜索标题或正文，例如：异步、EF Core、面试题"><button id="close">Esc</button></div>
<div id="results" role="listbox" aria-live="polite"></div><footer class="search-foot"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>Enter</kbd> 打开</span><span><kbd>Esc</kbd> 关闭</span></footer></dialog>
</body></html>`;
}

const footer = base => `<footer class="site-foot"><div class="foot-inner">
<div class="foot-brand"><a class="brand" href="${base}index.html">${logoSvg('lg-foot')}<span>DotNet<b>Guide</b></span></a><p>C#/.NET/.NET Core 学习、工作、面试指南。内容与 GitHub 仓库自动同步。</p></div>
<div><p>核心栏目</p>${liveColumns.slice(0, 6).map(c => `<a href="${link(first(c), base)}">${escape(c.name)}</a>`).join('')}</div>
<div><p>周刊与资源</p>${liveColumns.slice(6).map(c => `<a href="${link(first(c), base)}">${escape(c.name)}</a>`).join('')}</div>
<div><p>社区</p><a href="${repo}" target="_blank" rel="noopener noreferrer">GitHub 仓库</a><a href="${repo}/issues" target="_blank" rel="noopener noreferrer">Issues 投稿</a><a href="${link(overview, base)}">知识库总览</a></div>
</div><p class="copy">© DotNetGuide · 最近更新 ${updated}</p></footer>`;

const colMeta = c => {
  if (first(c).href) return '在 GitHub 上查看';
  const cat = c.pages.find(p => p.catalog)?.catalog;
  if (cat) return `${cat.total} 个项目 · ${cat.subs} 个分类`;
  const n = c.pages.length, s = c.pages.reduce((total, p) => total + (p.sections ?? 0), 0);
  return `${n} 个专题${s ? ` · ${s} 个章节` : ''}`;
};
write('index.html', shell('index.html', 'DotNetGuide · C#/.NET/.NET Core 学习、工作、面试指南', null, base => `${sidebar(base, null)}<main class="home">
<section class="hero"><div class="aurora" aria-hidden="true"></div>
<p class="eyebrow"><span></span>学习路线 · 开发实战 · 技术周刊 · 面试指南</p>
<h1>DotNet<span>Guide</span></h1>
<p class="tagline">C#/.NET/.NET Core 学习、工作、面试指南</p>
<p class="intro">${escape(intro)}</p>
<button class="hero-search" data-search>${icon('search')}<span>搜索 ${index.length} 个知识点…</span><kbd>Ctrl K</kbd></button>
<div class="actions"><a class="btn primary" href="${link(liveColumns.length ? first(liveColumns[0]) : overview, base)}">开始学习${icon('arrow')}</a><a class="btn ghost" href="${link(overview, base)}">知识库总览</a></div>
</section>
<section class="stats" aria-label="知识库统计"><div><b>${liveColumns.length}</b><span>核心栏目</span></div><div><b>${pages.length}</b><span>专题页面</span></div><div><b>${index.length}</b><span>可检索章节</span></div><div><b>${updated}</b><span>最近更新</span></div></section>
<section class="block"><div class="head"><p class="kicker">CORE TOPICS</p><h2>核心栏目</h2><p>聚焦 .NET 核心知识，按栏目系统学习</p></div>
<div class="col-grid">${liveColumns.map(c => `<a class="col-card" data-c="${c.key}" href="${link(first(c), base)}"><span class="ic">${icon(c.icon)}</span><h3>${escape(c.name)}</h3><p>${escape(c.desc)}</p><span class="meta">${colMeta(c)}${icon('arrow')}</span></a>`).join('')}</div></section>
<section class="block"><div class="head"><p class="kicker">MORE</p><h2>更多内容</h2><p>开发资源与技术拓展，构建完整知识体系</p></div>
<div class="more-grid">${liveMore.map(g => `<div class="more-card" data-c="${g.key}"><div class="more-head"><span class="ic">${icon(g.icon)}</span><h3>${escape(g.name)}</h3><small>${g.pages.length} 个专题</small></div><div class="chips">${g.pages.map(p => `<a href="${link(p, base)}">${escape(p.label)}</a>`).join('')}</div></div>`).join('')}</div></section>
<section class="cta"><div><h2>一起共建 .NET 知识库</h2><p>欢迎在 Issues 投稿、推荐优质资源，或直接提交 PR。你的每一颗 Star 都是最大的鼓励。</p></div>
<div class="actions"><a class="btn light" href="${repo}" target="_blank" rel="noopener noreferrer">${icon('star')}Star on GitHub</a><a class="btn outline" href="${repo}/issues" target="_blank" rel="noopener noreferrer">参与投稿</a></div></section>
</main>${footer(base)}`));

pages.forEach((page, i) => {
  const prev = pages[i - 1], next = pages[i + 1];
  write(page.route, shell(page.route, `${page.label} | DotNetGuide`, page, base => `<div class="layout">${sidebar(base, page)}
<main class="content${page.wide ? ' wide' : ''}"><nav class="crumb" aria-label="面包屑"><a href="${base}index.html">首页</a>${icon('chevron')}${page.group ? `<a href="${link(first(page.group), base)}">${escape(page.group.name)}</a>${icon('chevron')}` : ''}${page.cat ? `<a href="${link(page.catalogRoot, base)}#${encodeURIComponent(page.cat.id)}">${escape(page.cat.name)}</a>${icon('chevron')}` : ''}<span aria-current="page">${escape(page.label)}</span></nav>
${page.toc.length ? `<details class="mtoc"><summary>${icon('list')}${tocTitle(page)}${icon('chevron', 'chev')}</summary><nav>${page.toc.map(h => `<a class="l${h.level}" href="#${encodeURIComponent(h.id)}">${escape(h.text)}</a>`).join('')}</nav></details>` : ''}
<article class="prose">${page.rendered}</article>
<div class="page-meta"><a href="${page.source}" target="_blank" rel="noopener noreferrer">${icon('edit')}在 GitHub 上查看此页</a><span>最近更新：${page.date || updated}</span></div>
<nav class="pager" aria-label="翻页">${prev ? `<a href="${link(prev, base)}"><small>上一篇</small><span>${escape(prev.label)}</span></a>` : '<span></span>'}${next ? `<a class="next" href="${link(next, base)}"><small>下一篇</small><span>${escape(next.label)}</span></a>` : ''}</nav></main>
<aside class="toc" aria-label="本页目录">${page.toc.length ? `<p>${tocTitle(page)}</p><nav>${page.toc.map(h => `<a class="l${h.level}" href="#${encodeURIComponent(h.id)}">${escape(h.text)}</a>`).join('')}</nav>` : ''}</aside>
</div><button class="to-top" id="top" aria-label="回到顶部">${icon('arrow')}</button>`));
});

write('logo.svg', logoSvg('lg').replace('<svg class="logo"', '<svg xmlns="http://www.w3.org/2000/svg"'));
write('search.json', JSON.stringify(index));
for (const f of ['style.css', 'app.js']) fs.copyFileSync(path.join(here, f), path.join(out, f));
for (const f of tracked.filter(f => f.startsWith('assets/'))) write(f, fs.readFileSync(path.join(root, f)));
console.log(`Built ${pages.length} pages in ${groups.length} groups with ${index.length} searchable sections.`);
