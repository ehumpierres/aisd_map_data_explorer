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
  MX.NUMERIC_EXTRA = ['zip_pct_bachelors','zone_median_income','zone_median_home_value','zone_pct_bachelors','enroll_2021','enroll_2022','enroll_2023','enroll_2024','enroll_2025',
    'pct_el','el_count','chronic_abs','attendance_rate','chronic_abs_prev','teacher_fte','teacher_avg_exp','teacher_avg_exp_district','pct_teachers_beginning','pct_teachers_0_5','students_per_teacher'];
  // Measures the scores can be compared with. need: 'up' means a higher value usually means more need.
  MX.XVARS = {
    pct_low_income: {label:'Share of low-income students (%)', short:'share of low-income students', fmt:'pct', need:'up', src:'school'},
    pct_el: {label:'Share of English learners (%)', short:'share of English learners', fmt:'pct', need:'up', src:'school'},
    chronic_abs: {label:'Chronic absenteeism, 2024-25 (%)', short:'chronic absenteeism rate', fmt:'pct', need:'up', src:'school'},
    zone_median_income: {label:'Attendance zone median household income', short:'attendance-zone household income', fmt:'money', need:'down', src:'zone'},
    zone_median_home_value: {label:'Attendance zone median home value', short:'attendance-zone home value', fmt:'money', need:'down', src:'zone'},
    zone_pct_bachelors: {label:'Attendance zone adults with a bachelor\'s degree (%)', short:'attendance-zone share of adults with a bachelor\'s degree', fmt:'pct', need:'down', src:'zone'},
    zip_median_income: {label:'ZIP median household income', short:'ZIP household income', fmt:'money', need:'down', src:'zip'},
    zip_median_home_value_census: {label:'ZIP median home value (Census)', short:'ZIP home value (Census)', fmt:'money', need:'down', src:'zip'},
    zip_home_value_zillow: {label:'ZIP typical home value (Zillow)', short:'ZIP home value (Zillow)', fmt:'money', need:'down', src:'zip'},
    zip_pct_bachelors: {label:'ZIP adults with a bachelor\'s degree (%)', short:'ZIP share of adults with a bachelor\'s degree', fmt:'pct', need:'down', src:'zip'}
  };
  MX.xv = (k) => MX.XVARS[k] || MX.XVARS.pct_low_income;
  MX.fmtX = (k, v) => v == null || isNaN(v) ? '–' : (MX.xv(k).fmt === 'money' ? fmtMoney(v) : (Math.round(v * 10) / 10) + '%');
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
      MX.NUMERIC_EXTRA.forEach((k) => MX._sc.forEach((r) => { r[k] = num(r[k]); }));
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
        const sc0 = typeof parts[0] === 'string' && MX._sc ? MX._sc.find((x) => x.campus === parts[0]) : null;
        parts.forEach((p, i) => { const line = document.createElement('div'); if (i === 0) { const b = document.createElement('b'); b.textContent = p; line.appendChild(b); } else line.textContent = p; t.appendChild(line); });
        if (sc0 && sc0.change_2627) { const c = document.createElement('div'); c.className = 'mx-tip-change'; const b = document.createElement('b'); b.textContent = '\u26A0 Changed in 2026-27 consolidation: '; c.append(b, 'this fall\'s students may differ from earlier years (see school profile)'); t.appendChild(c); }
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
