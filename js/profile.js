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
  if (s.change_2627) { const b = document.createElement('span'); b.className = 'mx-badge mx-badge-change'; b.textContent = '\u26A0 Changed in 2026-27'; el.appendChild(b); }
});
dash.draw('changeNote', (el) => {
  const s = window.MX.school(dash.params().school);
  el.hidden = !(s && s.change_2627);
  el.replaceChildren();
  if (!(s && s.change_2627)) return;
  const h = document.createElement('b'); h.textContent = '\u26A0 Changed in the 2026-27 consolidation: ';
  el.append(h, 'this school ' + s.change_2627 + '. Its fall 2026 test takers may differ from the earlier student figures shown here (low-income share, English learners, attendance and enrollment are from 2024-25 or 2025-26).');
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
dash.draw('cLowSrc', (el) => { const s = window.MX.school(dash.params().school); el.textContent = s ? ({'TEA 2025-26':'Texas Education Agency, 2025-26','TEA 2024-25':'Texas Education Agency, 2024-25','TEA 2024-25 (2025-26 withheld)':'Texas Education Agency, 2024-25 (2025-26 figure withheld)'}[s.low_income_source] || 'Texas Education Agency') : '—'; });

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
      const nn = document.createElement('span'); nn.className = 'n';
      const nb = document.createElement('span'); nb.textContent = String(me.n);
      nb.setAttribute('data-source','scores'); nb.setAttribute('data-field','n');
      nb.setAttribute('data-where', v.getAttribute('data-where'));
      nn.append(nb, ' students tested');
      if (!partial && me.n != null) td.appendChild(nn);
      td.title += (me.n != null ? '. Based on ' + me.n + ' students tested' : '');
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
  const key = document.createElement('div'); key.className = 'mx-key';
  const lab = document.createElement('span'); lab.className = 'mx-key-label';
  lab.textContent = on ? 'Color: percentile points above or below the AISD median' : 'Color: percentile among U.S. schools (darker is higher)';
  const scale = on ? MX.gapColor : color; const dom = on ? [-40, 40] : [0, 100];
  const stops = d3.range(0, 1.0001, 0.1).map((f) => scale(dom[0] + f * (dom[1] - dom[0])) + ' ' + Math.round(f * 100) + '%');
  const barWrap = document.createElement('span'); barWrap.className = 'mx-key-scale';
  const bar = document.createElement('span'); bar.className = 'mx-key-bar'; bar.style.background = 'linear-gradient(90deg,' + stops.join(',') + ')';
  const ticks = document.createElement('span'); ticks.className = 'mx-key-ticks';
  (on ? ['Below (−40)', 'At median', 'Above (+40)'] : ['1st', '50th', '99th']).forEach((x) => { const e = document.createElement('span'); e.textContent = x; ticks.appendChild(e); });
  barWrap.append(bar, ticks);
  const part = document.createElement('span'); part.className = 'mx-key-part';
  const sw = document.createElement('span'); sw.className = 'mx-key-sw';
  part.append(sw, 'Striped: partial grade tested');
  key.append(lab, barWrap, part);
  el.replaceChildren(key, t);
});

// Attendance zone and school context cards
(function(){
  const sub = (el, parts) => { el.replaceChildren(); parts.forEach((p) => { if (typeof p === 'string') el.append(p); else { const s = document.createElement('span'); s.textContent = p.t; s.setAttribute('data-source', p.src); s.setAttribute('data-field', p.f); if (p.w) s.setAttribute('data-where', p.w); el.append(s); } }); };
  const medOf = (level, measure) => { const c = dash.data('contextMedians'); if (c.status !== 'ok' || !c.data) return null; return c.data.find((r) => r.level === level && r.measure === measure) || null; };
  const medPart = (s, measure, fmt) => { const m = medOf(s.level, measure); return m && m.median != null ? [{t: fmt(m.median), src: 'contextMedians', f: 'median', w: 'level=' + s.level + '&measure=' + measure}] : ['–']; };
  const lvl = (s) => s.level === 'Middle' ? 'middle' : 'elementary';
  const W = (s) => 'campus=' + encodeURIComponent(s.campus);
  const pct = (v) => (Math.round(v * 10) / 10) + '%';
  const sel = () => window.MX.school(dash.params().school);
  dash.draw('cZInc', mxCard('zone_median_income', (v) => window.MX.fmtMoney(v)));
  dash.draw('cZHome', mxCard('zone_median_home_value', (v) => window.MX.fmtMoney(v)));
  dash.draw('cZBa', mxCard('zone_pct_bachelors', pct));
  dash.draw('cZIncSub', (el) => { const s = sel(); if (!s) { el.textContent = '—'; return; }
    if (s.zone_median_income == null) { el.textContent = 'No attendance zone'; return; }
    sub(el, ['Median ' + lvl(s) + ' zone: '].concat(medPart(s, 'zone_median_income', window.MX.fmtMoney)).concat(s.zip_median_income != null ? [' · ZIP: ', {t: window.MX.fmtMoney(s.zip_median_income), src: 'schools', f: 'zip_median_income', w: W(s)}] : [])); });
  dash.draw('cZBaSub', (el) => { const s = sel(); if (!s) { el.textContent = '—'; return; }
    if (s.zone_pct_bachelors == null) { el.textContent = 'Adults 25 and older'; return; }
    sub(el, ['Adults 25+ · median ' + lvl(s) + ' zone: '].concat(medPart(s, 'zone_pct_bachelors', pct)).concat(s.zip_pct_bachelors != null ? [' · ZIP: ', {t: pct(s.zip_pct_bachelors), src: 'schools', f: 'zip_pct_bachelors', w: W(s)}] : [])); });
  dash.draw('zoneNote', (el) => { const s = sel(); el.textContent = s && s.zone_note ? s.zone_note : ''; });
  dash.draw('cEl', mxCard('pct_el', pct));
  dash.draw('cElSub', (el) => { const s = sel(); if (!s || s.pct_el == null) { el.textContent = s ? 'Not reported' : '—'; return; }
    sub(el, (s.el_count != null ? [{t: String(Math.round(s.el_count)), src: 'schools', f: 'el_count', w: W(s)}, ' students · '] : []).concat(['median ' + lvl(s) + ' school: ']).concat(medPart(s, 'pct_el', pct))); });
  dash.draw('cAbs', mxCard('chronic_abs', pct));
  dash.draw('cAbsSub', (el) => { const s = sel(); if (!s || s.chronic_abs == null) { el.textContent = s ? 'Not reported' : '—'; return; }
    sub(el, ['Median ' + lvl(s) + ' school: '].concat(medPart(s, 'chronic_abs', pct)).concat(s.chronic_abs_prev != null ? [' · 2023-24: ', {t: pct(s.chronic_abs_prev), src: 'schools', f: 'chronic_abs_prev', w: W(s)}] : [])); });
  dash.draw('cTex', mxCard('teacher_avg_exp', (v) => (Math.round(v * 10) / 10) + ' years'));
  dash.draw('cTexSub', (el) => { const s = sel(); if (!s || s.teacher_avg_exp == null) { el.textContent = s ? 'Not reported' : '—'; return; }
    sub(el, (s.pct_teachers_0_5 != null ? [{t: pct(s.pct_teachers_0_5), src: 'schools', f: 'pct_teachers_0_5', w: W(s)}, ' in their first 5 years · '] : []).concat(s.teacher_fte != null ? [{t: String(Math.round(s.teacher_fte)), src: 'schools', f: 'teacher_fte', w: W(s)}, ' teachers · median ' + lvl(s) + ' school: '] : ['Median ' + lvl(s) + ' school: ']).concat(medPart(s, 'teacher_avg_exp', (v) => v + ' yrs'))); });
  dash.draw('cEnr', mxCard('enroll_2025', (v) => String(Math.round(v)) + ' students'));
  dash.draw('cEnrSub', (el) => { const s = sel(); if (!s || s.enroll_2025 == null) { el.textContent = s ? 'Not reported' : '—'; return; }
    sub(el, s.enroll_2021 != null ? ['2024-25 · was ', {t: String(Math.round(s.enroll_2021)), src: 'schools', f: 'enroll_2021', w: W(s)}, ' in 2020-21'] : ['2024-25']); });
  dash.draw('cEnrSpark', (el) => { const s = sel(); el.replaceChildren(); if (!s) return;
    const yrs = [2021, 2022, 2023, 2024, 2025]; const pts = yrs.map((y) => ({y, v: s['enroll_' + y]})).filter((d) => d.v != null);
    if (pts.length < 2) return;
    const Wd = 180, Hd = 28; const x = d3.scaleLinear([2021, 2025], [3, Wd - 3]); const ext = d3.extent(pts, (d) => d.v); const pad = Math.max(1, (ext[1] - ext[0]) * 0.15);
    const y = d3.scaleLinear([ext[0] - pad, ext[1] + pad], [Hd - 3, 3]);
    const svg = d3.select(el).append('svg').attr('class', 'mx-spark').attr('viewBox', '0 0 ' + Wd + ' ' + Hd).attr('role', 'img').attr('aria-label', 'Enrollment by year, 2020-21 to 2024-25');
    svg.append('path').attr('d', d3.line().x((d) => x(d.y)).y((d) => y(d.v))(pts)).style('fill', 'none').style('stroke', '#0f766e').style('stroke-width', 2);
    svg.selectAll('circle').data(pts).join('circle').attr('cx', (d) => x(d.y)).attr('cy', (d) => y(d.v)).attr('r', 2.5).style('fill', '#0f766e')
      .append('title').text((d) => (d.y - 1) + '-' + String(d.y).slice(2) + ': ' + Math.round(d.v) + ' students');
  });
})();
