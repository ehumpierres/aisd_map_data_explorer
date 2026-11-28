// controls and tabs
(function(){
  const MX = window.MX;
  const tabs = ['profile','rankings','curves','growth','neighborhood','map','about'];
  function openTab(id, setLink){
    if (!tabs.includes(id)) id = 'profile';
    document.querySelectorAll('.mx-tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === id)));
    tabs.forEach((t) => document.querySelectorAll('#' + t).forEach((s) => { if (s.tagName === 'SECTION') s.hidden = (t !== id); }));
    if (setLink) dash.setLink(id);
  }
  document.querySelectorAll('.mx-tab').forEach((b) => b.addEventListener('click', () => openTab(b.dataset.tab, true)));
  const h = (location.hash || '').replace('#','');
  if (h) openTab(h, false);

  const bind = (id, key, asNum) => document.querySelectorAll('#' + id).forEach((el) => {
    el.addEventListener('change', () => {
      const v = asNum ? Number(el.value) : el.value;
      if (key === 'grade') {
        const p = dash.params();
        dash.setParams({grade: v, subject: (v < 6 && p.subject === 'Science') ? 'Math' : p.subject});
      } else dash.setParams({[key]: v});
    });
  });
  bind('mx-grade','grade',true); bind('mx-subject','subject'); bind('mx-measure','measure'); bind('mx-topn','topn');
  bind('mx-compare','compare'); bind('mx-xvar','xvar'); bind('mx-zipvar','zipvar'); bind('mx-dotvar','dotvar'); bind('mx-geo','geo');
  dash.onData(() => {
    const p = dash.params();
    const setv = (id, v) => document.querySelectorAll('#' + id).forEach((el) => { if (document.activeElement !== el && v != null) el.value = String(v); });
    setv('mx-grade', p.grade); setv('mx-subject', p.subject); setv('mx-measure', p.measure); setv('mx-topn', p.topn);
    setv('mx-compare', p.compare); setv('mx-xvar', p.xvar); setv('mx-zipvar', p.zipvar); setv('mx-dotvar', p.dotvar); setv('mx-geo', p.geo || 'zip');
  });
})();

dash.draw('schoolSel', (sel) => {
  const MX = window.MX; const sc = MX.schools();
  const p = dash.params();
  if (!sc) { sel.replaceChildren(new Option('Loading…', '')); return; }
  const mk = (lv) => { const g = document.createElement('optgroup'); g.label = lv === 'Elementary' ? 'Elementary schools' : 'Middle schools';
    sc.filter((s) => s.level === lv).sort((a,b) => a.campus.localeCompare(b.campus)).forEach((s) => g.appendChild(new Option(s.campus, s.campus))); return g; };
  sel.replaceChildren(mk('Elementary'), mk('Middle'));
  sel.value = p.school || 'Mathews Elementary';
  sel.onchange = () => MX.selectSchool(sel.value);
});

dash.draw('subgroupSel', (sel) => {
  const MX = window.MX; const rows = MX.rows(); const p = dash.params();
  if (!rows) { sel.replaceChildren(new Option('All Students', 'All Students')); return; }
  const types = d3.group(rows, (r) => r.group_type);
  const order = ['All Students','Ethnicity','Program'];
  const kids = [];
  order.forEach((t) => {
    if (!types.has(t)) return;
    const names = [...new Set(types.get(t).map((r) => r.subgroup))].sort();
    if (t === 'All Students') { kids.push(new Option('All Students', 'All Students')); return; }
    const g = document.createElement('optgroup'); g.label = t === 'Ethnicity' ? 'Race and ethnicity' : 'Programs';
    names.forEach((n) => g.appendChild(new Option(n, n))); kids.push(g);
  });
  sel.replaceChildren(...kids);
  sel.value = p.subgroup || 'All Students';
  sel.onchange = () => dash.setParams({subgroup: sel.value});
});
