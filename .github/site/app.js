(() => {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch {}
  document.documentElement.dataset.theme = saved || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();

document.addEventListener('DOMContentLoaded', () => {
  const $ = s => document.querySelector(s);
  const base = document.body.dataset.base;

  $('#theme').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch {}
  };

  const toggleMenu = open => document.body.classList.toggle('menu-open', open);
  $('#menu')?.addEventListener('click', () => toggleMenu(!document.body.classList.contains('menu-open')));
  $('#backdrop')?.addEventListener('click', () => toggleMenu(false));
  $('#sidebar')?.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
  $('#sidebar [aria-current]')?.scrollIntoView({ block: 'center' });

  const more = $('.more'), moreBtn = more?.querySelector('button');
  const setMore = open => { more?.classList.toggle('open', open); moreBtn?.setAttribute('aria-expanded', open); };
  moreBtn?.addEventListener('click', () => setMore(!more.classList.contains('open')));
  document.addEventListener('click', e => { if (more && !more.contains(e.target)) setMore(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMore(false); });

  const top = $('#top');
  const tocLinks = [...document.querySelectorAll('.toc a')];
  const headings = tocLinks.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    top?.classList.toggle('show', scrollY > 600);
    document.body.classList.toggle('scrolled', scrollY > 8);
    if (!headings.length) return;
    let current = headings[0];
    for (const h of headings) if (h.getBoundingClientRect().top < 120) current = h; else break;
    tocLinks.forEach(a => {
      const active = decodeURIComponent(a.hash.slice(1)) === current.id;
      if (active && !a.classList.contains('active')) a.scrollIntoView({ block: 'nearest' });
      a.classList.toggle('active', active);
    });
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();
  top?.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));

  const dialog = $('#search'), input = dialog.querySelector('input'), results = $('#results');
  let records, hits = [], selected = 0;
  const highlight = (text, terms) => {
    const frag = document.createDocumentFragment();
    const re = new RegExp(`(${terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
    text.split(re).forEach((part, i) => {
      if (!part) return;
      if (i % 2) { const m = document.createElement('mark'); m.textContent = part; frag.append(m); }
      else frag.append(part);
    });
    return frag;
  };
  const select = i => {
    const items = results.querySelectorAll('a');
    if (!items.length) return;
    selected = (i + items.length) % items.length;
    items.forEach((a, n) => a.setAttribute('aria-selected', n === selected));
    items[selected].scrollIntoView({ block: 'nearest' });
  };
  const hint = text => { const p = document.createElement('p'); p.className = 'hint'; p.textContent = text; results.replaceChildren(p); };
  const render = () => {
    const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
    if (!records) return hint('正在加载索引…');
    if (!terms.length) return hint(`共 ${records.length} 个章节，输入关键词即可定位`);
    hits = [];
    for (const r of records) {
      const t = r.title.toLowerCase(), b = r.body.toLowerCase(), d = r.doc.toLowerCase();
      let score = 0;
      for (const term of terms) {
        const s = t.includes(term) ? (t === term ? 12 : 6) : b.includes(term) ? 2 : d.includes(term) ? 1 : 0;
        if (!s) { score = 0; break; }
        score += s;
      }
      if (score) hits.push([score, r]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    if (!hits.length) return hint('没有找到相关内容，试试更短的关键词');
    results.replaceChildren(...hits.slice(0, 50).map(([, r]) => {
      const a = document.createElement('a'), doc = document.createElement('small'), title = document.createElement('strong'), snip = document.createElement('span');
      a.href = base + r.url;
      a.setAttribute('role', 'option');
      doc.textContent = r.doc;
      title.append(highlight(r.title, terms));
      const at = r.body.toLowerCase().indexOf(terms[0]);
      const start = Math.max(0, at - 24);
      snip.append(highlight((start ? '…' : '') + r.body.slice(start, start + 110), terms));
      a.append(doc, title, snip);
      a.onclick = () => dialog.close();
      return a;
    }));
    select(0);
  };
  const open = async () => {
    if (dialog.open) return;
    dialog.showModal();
    input.select();
    render();
    if (records) return;
    try {
      const res = await fetch(base + 'search.json');
      if (!res.ok) throw Error(`HTTP ${res.status}`);
      records = await res.json();
      render();
    } catch (err) { hint(`索引加载失败（${err.message}），请稍后重试`); }
  };
  document.querySelectorAll('[data-search]').forEach(b => b.addEventListener('click', open));
  $('#close').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  input.oninput = render;
  input.onkeydown = e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); select(selected + (e.key === 'ArrowDown' ? 1 : -1)); }
    if (e.key === 'Enter') results.querySelectorAll('a')[selected]?.click();
  };
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); open(); }
  });
});
