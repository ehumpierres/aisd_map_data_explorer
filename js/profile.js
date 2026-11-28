dash.draw('profTitle', (el) => { const p = dash.params(); el.textContent = p.school || '—'; });
dash.draw('profSub', (el) => {
  const s = window.MX.school(dash.params().school);
  el.textContent = s ? String(s.address).toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) + ', Austin, TX ' + s.zip : '—';
});
dash.draw('profBadges', (el) => {
  const s = window.MX.school(dash.params().school); el.replaceChildren();
  if (!s) return;
  [s.level + ' school', 'Grades ' + s.grades, (s.zips && s.zips !== s.zip) ? 'ZIPs ' + s.zips : 'ZIP ' + s.zip].concat(s.enrollment ? [s.enrollment + ' students enrolled'] : []).forEach((t) => {
    const b = document.createElement('span'); b.className = 'mx-badge'; b.textContent = t; el.appendChild(b);
  });
});
dash.draw('zipNote', (el) => {
  const s = window.MX.school(dash.params().school);
  el.textContent = s && s.zip_note ? s.zip_note : '';
});
dash.draw('cAvg', (el) => {
  const a = dash.data('schoolAvg'); const p = dash.params();
  if (a.status !== 'ok') { if (a.status !== 'loading') { el.textContent = '—'; el.classList.remove('dash-skeleton'); } return; }
  const r = a.data.find((x) => x.campus === p.school);
  if (!r) { el.textContent = '—'; el.classList.remove('dash-skeleton'); return; }
  window.mxMark(el, String(Math.round(r.avg_pct)), 'schoolAvg', 'avg_pct', 'campus', r.campus);
});
dash.draw('cAvgRank', (el) => {
  const a = dash.data('schoolAvg'); const p = dash.params();
  const r = a.status === 'ok' ? a.data.find((x) => x.campus === p.school) : null;
  if (!r) { el.textContent = '—'; return; }
  el.replaceChildren();
  el.append('Rank ');
  const b = document.createElement('span'); b.textContent = r.rank_in_level; b.setAttribute('data-source','schoolAvg'); b.setAttribute('data-field','rank_in_level'); b.setAttribute('data-where','campus=' + encodeURIComponent(r.campus));
  el.append(b, ' of ' + r.schools_in_level + ' ' + r.level.toLowerCase() + ' schools in ' + p.subject);
});
const mxCard = (field, fmt) => (el) => {
  const MX = window.MX; const sc = MX.schools();
  if (!sc) { if (dash.data('schools').status !== 'loading') { el.textContent = '—'; el.classList.remove('dash-skeleton'); } return; }
  const s = MX.school(dash.params().school);
  if (!s || s[field] == null) { el.textContent = '—'; el.classList.remove('dash-skeleton'); return; }
  window.mxMark(el, fmt(s[field]), 'schools', field, 'campus', s.campus);
};
dash.draw('cLow', mxCard('pct_low_income', (v) => Math.round(v) + '%'));
dash.draw('cInc', mxCard('zip_median_income', (v) => window.MX.fmtMoney(v)));
dash.draw('cHome', mxCard('zip_median_home_value_census', (v) => window.MX.fmtMoney(v)));
dash.draw('cZil', mxCard('zip_home_value_zillow', (v) => window.MX.fmtMoney(v)));
dash.draw('cLowSrc', (el) => { const s = window.MX.school(dash.params().school); el.textContent = s ? (s.estimated ? 'Estimate: TEA withholds this figure; NCES 2023 lunch data' : 'Texas Education Agency, 2025-26') : '—'; });

dash.draw('heat', (el) => {
  const MX = window.MX; const rows = MX.rows(); const p = dash.params();
  if (!rows) { el.replaceChildren(); if (dash.data('scores').status === 'error') el.append('Scores failed to load.'); return; }
  const s = MX.school(p.school); if (!s) { el.replaceChildren(); return; }
  const on = !!p.analysis; const gaps = dash.data('medianGap');
  const gapOf = (sub, g) => (gaps.status === 'ok' ? gaps.data.find((r) => r.subject === sub && r.grade === g) : null);
  const [lo, hi] = String(s.grades).split('-').map(Number);
  const grades = d3.range(lo, hi + 1);
  const subjects = s.level === 'Middle' ? ['Math','Reading','Science'] : ['Math','Reading'];
  const color = d3.scaleSequential([0, 100], d3.interpolateBlues);
  const t = document.createElement('table'); t.className = 'mx-heat';
  const hr = document.createElement('tr'); const th0 = document.createElement('th'); th0.className = 'rowh'; hr.appendChild(th0);
  grades.forEach((g) => { const th = document.createElement('th'); th.textContent = 'Grade ' + g; hr.appendChild(th); });
  const thead = document.createElement('thead'); thead.appendChild(hr); t.appendChild(thead);
  const tb = document.createElement('tbody');
  subjects.forEach((sub) => {
    const tr = document.createElement('tr'); const th = document.createElement('th'); th.className = 'rowh'; th.textContent = sub; tr.appendChild(th);
    grades.forEach((g) => {
      const td = document.createElement('td');
      const list = rows.filter((r) => r.grade === g && r.subject === sub && r.subgroup === p.subgroup);
      const me = list.find((r) => r.campus === s.campus);
      if (!me || me.pct == null) { td.textContent = '–'; td.className = 'empty'; tr.appendChild(td); return; }
      const rk = MX.rankOf(list, 'rit', s.campus);
      const rd = rows.find((r) => r.campus === s.campus && r.grade === g && r.subject === 'Reading' && r.subgroup === p.subgroup);
      const refN = rd && rd.n ? rd.n : null;
      const share = refN && me.n ? me.n / refN : null;
      const partial = sub !== 'Reading' && (sub === 'Science' || (share != null && share < 0.6));
      const gp = gapOf(sub, g);
      if (on && gp) { td.style.background = MX.gapColor(gp.gap); td.style.color = Math.abs(gp.gap) > 25 ? '#fff' : '#111'; }
      else { td.style.background = color(me.pct); td.style.color = me.pct > 55 ? '#fff' : '#111'; }
      if (+p.grade === g && p.subject === sub) td.classList.add('sel');
      td.style.cursor = 'pointer';
      const ord = MX.ord ? MX.ord(me.pct) : String(Math.round(me.pct));
      const v = document.createElement('span'); v.className = 'v'; v.textContent = ord;
      const k = document.createElement('span'); k.className = 'k'; k.textContent = 'percentile';
      v.setAttribute('data-source','scores'); v.setAttribute('data-field','pct');
      v.setAttribute('data-where', 'campus=' + encodeURIComponent(s.campus) + '&subgroup=' + encodeURIComponent(p.subgroup) + '&subject=' + sub + '&grade=' + g);
      const r = document.createElement('span'); r.className = 'r';
      r.textContent = on && gp ? (gp.gap >= 0 ? '+' : '') + gp.gap + ' pts vs. AISD median' : (rk ? 'Rank ' + rk.rank + ' of ' + rk.of + ' in AISD' : '');
      td.title = sub + ', grade ' + g + ': ' + ord + ' percentile among U.S. schools' + (rk ? '; rank ' + rk.rank + ' of ' + rk.of + ' AISD schools by average RIT' : '') + (gp ? '; ' + (gp.gap >= 0 ? '+' : '') + gp.gap + ' percentile points vs. the AISD median' : '');
      td.append(v, k, r);
      if (partial) {
        td.classList.add('partial');
        const w = document.createElement('span'); w.className = 'w';
        w.textContent = 'Partial: ' + me.n + (refN ? ' of ~' + refN : '') + ' tested';
        td.appendChild(w);
        td.title += '. Partial: only ' + me.n + (refN ? ' of about ' + refN : '') + ' students in this grade took this test' + (sub === 'Math' ? ' (many advanced students take Algebra or Geometry instead)' : '') + ', so this figure may not represent the whole grade.';
      }
      td.onclick = () => dash.setParams({grade: g, subject: sub});
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });
  t.appendChild(tb);
  el.replaceChildren(t);
});
