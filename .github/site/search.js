const dialog = document.querySelector('dialog');
const input = dialog.querySelector('input');
const results = document.querySelector('#results');
const base = document.body.dataset.base;
let records;
function render() {
  const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  results.replaceChildren();
  if (!records || !terms.length) {
    results.textContent = records ? '输入关键词，定位到具体章节。' : '正在加载索引…';
    return;
  }
  const hits = [];
  for (const r of records) {
    const title = r.title.toLowerCase(), body = r.body.toLowerCase(), doc = r.doc.toLowerCase();
    const scores = terms.map(t => title.includes(t) ? 5 : body.includes(t) ? 2 : doc.includes(t) ? 1 : 0);
    if (scores.every(Boolean)) hits.push([scores.reduce((a,b)=>a+b), r]);
  }
  hits.sort((a,b)=>b[0]-a[0]);
  for (const [,r] of hits.slice(0,40)) {
    const a = document.createElement('a'), label = document.createElement('small'), snippet = document.createElement('span');
    a.href = base + r.url;
    label.textContent = r.doc;
    const offset = Math.max(0, r.body.toLowerCase().indexOf(terms[0]) - 20);
    snippet.textContent = r.body.slice(offset, offset+95);
    a.append(label, r.title, snippet);
    a.onclick = () => dialog.close();
    results.append(a);
  }
  if (!hits.length) results.textContent = '没有找到相关章节，试试更短的关键词。';
}
async function openSearch() {
  dialog.showModal();
  input.focus();
  render();
  if (records) return;
  try {
    const response = await fetch(base + 'search.json');
    if (!response.ok) throw Error(`HTTP ${response.status}`);
    records = await response.json();
    render();
  } catch (error) {
    results.textContent = `索引加载失败（${error.message}），请关闭后重试。`;
  }
}
document.querySelector('#open').onclick = openSearch;
document.querySelector('#close').onclick = () => dialog.close();
input.oninput = render;
input.onkeydown = e => { if (e.key === 'Enter') results.querySelector('a')?.click(); };
document.addEventListener('keydown', e => {
  if (!dialog.open && (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key === 'k'))) {
    e.preventDefault();
    openSearch();
  }
});
