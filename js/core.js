(function(){
  const P = () => dash.params();
  const fmtPct = d3.format('.0f');
  const fmtMoney = (v) => v == null || isNaN(v) ? '—' : (v >= 1e6 ? '$' + d3.format('.2~f')(v/1e6) + 'M' : '$' + d3.format('.0f')(v/1000) + 'K');
  const num = (v) => (v === null || v === undefined || v === '' || isNaN(+v)) ? null : +v;
  const enc = (s) => encodeURIComponent(String(s));
  window.MX = window.MX || {};
  const MX = window.MX;
  MX.fmtMoney = fmtMoney;
  MX.measureLabel = {rit:'Average RIT score', pct:'School percentile', growth_pct:'Growth percentile', gain:'RIT points gained'};
  MX.levelOfGrade = (g) => (+g >= 6 ? 'Middle' : 'Elementary');

  MX.rows = function(){
    const s = dash.data('scores');
    if (s.status !== 'ok') return null;
    if (!MX._cache || MX._cacheSrc !== s.data) {
      MX._cacheSrc = s.data;
      MX._cache = s.data.map((r) => ({campus:r.campus, level:r.level, group_type:r.group_type, subgroup:r.subgroup, subject:r.subject, grade:+r.grade,
        n:num(r.n), rit:num(r.rit), pct:num(r.pct), rit_fall25:num(r.rit_fall25), pct_fall25:num(r.pct_fall25), gain:num(r.gain), expected_gain:num(r.expected_gain), growth_pct:num(r.growth_pct)}));
    }
    return MX._cache;
  };
  MX.schools = function(){
    const s = dash.data('schools');
    if (s.status !== 'ok') return null;
    if (!MX._sc || MX._scSrc !== s.data) {
      MX._scSrc = s.data;
      MX._sc = s.data.map((r) => ({...r, lat:+r.lat, lon:+r.lon, pct_low_income:num(r.pct_low_income), zip_median_income:num(r.zip_median_income),
        zip_median_home_value_census:num(r.zip_median_home_value_census), zip_home_value_zillow:num(r.zip_home_value_zillow), enrollment:num(r.enrollment),
        estimated: String(r.low_income_source||'').startsWith('Estimate')}));
      MX._scBy = new Map(MX._sc.map((r) => [r.campus, r]));
    }
    return MX._sc;
  };
  MX.school = (c) => { MX.schools(); return MX._scBy ? MX._scBy.get(c) : null; };
  // ranking for one grade/subject/subgroup by a measure
  MX.slice = function(grade, subject, subgroup){
    const rows = MX.rows(); if (!rows) return null;
    return rows.filter((r) => r.grade === +grade && r.subject === subject && r.subgroup === subgroup);
  };
  MX.rankOf = function(list, key, campus){
    const v = list.filter((r) => r[key] != null).sort((a,b) => b[key]-a[key]);
    const i = v.findIndex((r) => r.campus === campus);
    if (i < 0) return null;
    const val = v[i][key];
    return {rank: v.findIndex((r) => r[key] === val) + 1, of: v.length};
  };
  MX.tip = function(box){
    let t = box.querySelector(':scope > .mx-tip');
    if (!t) { t = document.createElement('div'); t.className = 'mx-tip'; t.hidden = true; box.appendChild(t); }
    return {
      show(ev, parts){
        t.replaceChildren();
        parts.forEach((p, i) => { const line = document.createElement('div'); if (i === 0) { const b = document.createElement('b'); b.textContent = p; line.appendChild(b); } else line.textContent = p; t.appendChild(line); });
        t.hidden = false;
        const br = box.getBoundingClientRect();
        let x = ev.clientX - br.left + 12, y = ev.clientY - br.top + 12;
        const tw = t.offsetWidth, th = t.offsetHeight;
        if (x + tw > br.width) x = Math.max(0, ev.clientX - br.left - tw - 12);
        if (y + th > br.height) y = Math.max(0, ev.clientY - br.top - th - 12);
        t.style.left = x + 'px'; t.style.top = y + 'px';
      },
      hide(){ t.hidden = true; }
    };
  };
  MX.selectSchool = function(c){
    const sc = MX.school(c); const p = P();
    const upd = {school: c};
    if (sc) {
      const [lo, hi] = String(sc.grades).split('-').map(Number);
      if (+p.grade < lo || +p.grade > hi) upd.grade = (sc.level === 'Middle') ? 6 : Math.min(Math.max(4, lo), hi);
      if (sc.level === 'Elementary' && p.subject === 'Science') upd.subject = 'Math';
    }
    dash.setParams(upd);
  };
})();

window.mxMark = function(el, text, src, field, whereKey, whereVal){
  const sp = document.createElement('span'); sp.textContent = text;
  sp.setAttribute('data-source', src); sp.setAttribute('data-field', field);
  if (whereKey) sp.setAttribute('data-where', whereKey + '=' + encodeURIComponent(whereVal));
  el.replaceChildren(sp); el.classList.remove('dash-skeleton');
}
window.mxList = function(el, items, fmt){
  el.replaceChildren();
  if (!items.length) { const li = document.createElement('li'); li.textContent = 'No schools in this group.'; el.appendChild(li); return; }
  items.forEach((r, i) => {
    const li = document.createElement('li');
    const a = document.createElement('span'); a.textContent = `${i + 1}. ${r.campus}`;
    if (r.campus === dash.params().school) a.style.fontWeight = '600';
    const b = document.createElement('span'); const [txt, field, where] = fmt(r);
    b.textContent = txt; if (field) { b.setAttribute('data-source', where.src); b.setAttribute('data-field', field); b.setAttribute('data-where', where.w); }
    li.append(a, b); li.style.cursor = 'pointer'; li.onclick = () => window.MX.selectSchool(r.campus);
    el.appendChild(li);
  });
}
window.mxWhere = (r, p) => ({src:'scores', w:`campus=${encodeURIComponent(r.campus)}&subgroup=${encodeURIComponent(p.subgroup)}&subject=${p.subject}&grade=${p.grade}`});
