const prefs = (() => {
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const root = document.documentElement;
  const apply = () => {
    const mode = get('theme') || 'auto';
    root.dataset.theme = mode === 'auto' ? (dark.matches ? 'dark' : 'light') : mode;
    root.dataset.mode = mode;
    root.dataset.accent = get('accent') || 'violet';
  };
  apply();
  dark.addEventListener('change', apply);
  return { set: (k, v) => { set(k, v); apply(); } };
})();

document.addEventListener('DOMContentLoaded', () => {
  const $ = s => document.querySelector(s);
  const base = document.body.dataset.base;

  const popup = (wrap, btn) => {
    const set = open => { wrap?.classList.toggle('open', open); btn?.setAttribute('aria-expanded', open); };
    btn?.addEventListener('click', () => set(!wrap.classList.contains('open')));
    document.addEventListener('click', e => { if (wrap && !wrap.contains(e.target)) set(false); });
    wrap?.addEventListener('focusout', e => {
      if (e.relatedTarget && !wrap.contains(e.relatedTarget)) set(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !wrap?.classList.contains('open')) return;
      set(false);
      if (wrap.contains(document.activeElement)) btn.focus();
    });
  };
  popup($('.theme-wrap'), $('#theme'));
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => prefs.set('theme', b.dataset.mode)));
  document.querySelectorAll('.swatches [data-accent]').forEach(b => b.addEventListener('click', () => prefs.set('accent', b.dataset.accent)));

  const toggleMenu = open => document.body.classList.toggle('menu-open', open);
  $('#menu')?.addEventListener('click', () => toggleMenu(!document.body.classList.contains('menu-open')));
  $('#backdrop')?.addEventListener('click', () => toggleMenu(false));
  $('#sidebar')?.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
  $('#sidebar [aria-current]')?.scrollIntoView({ block: 'center' });

  popup($('.more'), $('.more > button'));
  $('.mtoc')?.addEventListener('click', e => { if (e.target.closest('a')) e.currentTarget.open = false; });

  const norm = s => s.toLowerCase().replace(/\s+/g, '');
  const sideFilter = $('[data-side-filter]');
  sideFilter?.addEventListener('input', () => {
    const q = norm(sideFilter.value);
    let any = false;
    document.querySelectorAll('.cat-block').forEach(block => {
      const catHit = norm(block.querySelector('.cat-label').textContent).includes(q);
      let shown = 0;
      block.querySelectorAll('.cat-links a').forEach(a => {
        const hit = !q || catHit || norm(a.textContent).includes(q);
        a.hidden = !hit;
        shown += hit;
      });
      block.hidden = !shown;
      any ||= shown > 0;
    });
    $('.side-empty').hidden = any;
  });

  const filter = $('[data-filter]');
  if (filter) {
    const rows = [...document.querySelectorAll('.pj-row')];
    const tocLinks = new Map([...document.querySelectorAll('.toc a, .mtoc a')].map(a => [a, decodeURIComponent(a.hash.slice(1))]));
    const text = new Map(rows.map(r => [r, norm(r.textContent)]));
    filter.addEventListener('input', () => {
      const q = norm(filter.value);
      const visible = new Set();
      rows.forEach(r => { const hit = text.get(r).includes(q); r.hidden = !hit; if (hit) visible.add(r.id); });
      tocLinks.forEach((id, a) => { a.hidden = !visible.has(id); });
      $('[data-count]').textContent = `${visible.size} / ${rows.length}`;
      $('.pj-empty').hidden = visible.size > 0;
    });
  }

  const catalogFilter = $('[data-catalog-filter]');
  if (catalogFilter) {
    const results = [...document.querySelectorAll('.catalog-result')];
    const text = new Map(results.map(result => [result, norm(result.dataset.search)]));
    catalogFilter.addEventListener('input', () => {
      const q = norm(catalogFilter.value);
      let count = 0;
      results.forEach(result => {
        const hit = !!q && text.get(result).includes(q);
        result.hidden = !hit;
        count += Number(hit);
      });
      $('.catalog-results').hidden = !q || !count;
      $('.catalog-empty').hidden = !q || count > 0;
      document.querySelectorAll('.catalog-group, .cat-stats').forEach(group => { group.hidden = !!q; });
      $('[data-catalog-count]').textContent = q ? `${count} 个结果` : '';
    });
  }

  const archiveFilter = $('[data-archive-filter]');
  if (archiveFilter) {
    const entries = [...document.querySelectorAll('.archive-entry')];
    const groups = [...document.querySelectorAll('.archive-issue, .archive-month, .archive-year')];
    const text = new Map(entries.map(entry => [entry, norm(`${entry.dataset.context} ${entry.textContent}`)]));
    const update = () => {
      const q = norm(archiveFilter.value);
      let count = 0;
      entries.forEach(entry => {
        const hit = text.get(entry).includes(q);
        entry.hidden = !hit;
        count += Number(hit);
      });
      groups.forEach(group => { group.hidden = !group.querySelector('.archive-entry:not([hidden])'); });
      document.querySelectorAll('.toc a, .mtoc a').forEach(a => {
        const heading = document.getElementById(decodeURIComponent(a.hash.slice(1)));
        if (heading?.closest('.archive')) a.hidden = !!heading.closest('[hidden]');
      });
      $('[data-archive-count]').textContent = `${count} / ${entries.length}`;
      $('.archive-empty').hidden = count > 0;
    };
    archiveFilter.addEventListener('input', update);
    update();
  }

  document.querySelectorAll('.view-switch').forEach(control => {
    control.addEventListener('click', event => {
      const button = event.target.closest('button[data-view]');
      if (!button) return;
      control.closest('.prose').classList.toggle('cards-view', button.dataset.view === 'cards');
      control.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    });
  });

  document.querySelectorAll('.prose pre').forEach(pre => {
    const btn = document.createElement('button');
    btn.className = 'copy';
    btn.type = 'button';
    btn.textContent = '复制';
    btn.onclick = async () => {
      try { await navigator.clipboard.writeText(pre.querySelector('code')?.innerText ?? pre.innerText); btn.textContent = '已复制'; }
      catch { btn.textContent = '复制失败'; }
      setTimeout(() => { btn.textContent = '复制'; }, 1600);
    };
    pre.append(btn);
  });

  const zoom = document.createElement('dialog');
  zoom.className = 'zoom';
  zoom.setAttribute('aria-label', '图片预览');
  zoom.onclick = () => zoom.close();
  document.body.append(zoom);
  document.querySelectorAll('.prose img').forEach(img => {
    if (img.closest('a')) return;
    img.classList.add('zoomable');
    img.addEventListener('click', () => {
      const big = img.cloneNode();
      big.removeAttribute('width');
      big.removeAttribute('class');
      zoom.replaceChildren(big);
      zoom.showModal();
    });
  });

  const top = $('#top'), progress = document.body.classList.contains('is-reader') ? $('#progress') : null;
  const tocLinks = [...document.querySelectorAll('.toc a')];
  const headings = tocLinks.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean);
  let ticking = false;
  const onScroll = () => {
    ticking = false;
    top?.classList.toggle('show', scrollY > 600);
    document.body.classList.toggle('scrolled', scrollY > 8);
    if (progress) progress.style.transform = `scaleX(${Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight))})`;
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
    if (e.key === 'Escape') { e.preventDefault(); dialog.close(); }
  };
  document.addEventListener('keydown', e => {
    const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if ((e.key === '/' && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); open(); }
  });
});
