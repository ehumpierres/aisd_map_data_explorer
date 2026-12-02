// Shared: filter tags, legends, Analysis toggle, quadrant definitions
window.MX = window.MX || {};
window.MX.QUAD = {
  growth: [
    {id:'closing', name:'Closing the gap', color:'#2e8b57', def:'Started below the national middle (under the 50th percentile last fall) and grew faster than typical for students at that level. These students are catching up.'},
    {id:'ahead', name:'Pulling further ahead', color:'#2563eb', def:'Started above the national middle and still grew faster than typical. Strong students getting stronger.'},
    {id:'coasting', name:'Ahead, slower growth', color:'#d97706', def:'Started above the national middle but grew less than typical for students at that level. Still ahead, but the lead is shrinking.'},
    {id:'widening', name:'Behind, slower growth', color:'#c0392b', def:'Started below the national middle and grew less than typical. The gap is widening for these students.'}
  ],
  nbhd: [
    {id:'odds', name:'Beating the odds', color:'#2e8b57', def:'Higher-need student body (on the chosen measure, compared with the median school) and scores above the median school.'},
    {id:'advantaged', name:'Lower need, higher scores', color:'#2563eb', def:'Lower-need student body and scores above the median school. The pattern demographics alone would predict.'},
    {id:'lagging', name:'Lower need, lower scores', color:'#d97706', def:'Lower-need student body but scores below the median school. Below what demographics alone would predict.'},
    {id:'support', name:'Higher need, lower scores', color:'#c0392b', def:'Higher-need student body and scores below the median school. The pattern demographics predict, and where extra support matters most.'}
  ]
};
window.MX.quadOf = (kind, id) => window.MX.QUAD[kind].find((q) => q.id === id);
window.MX.growthSeg = (start, growth) => start < 50 ? (growth > 50 ? 'closing' : 'widening') : (growth > 50 ? 'ahead' : 'coasting');
window.MX.gapColor = d3.scaleDiverging([-40, 0, 40], d3.interpolateRgbBasis(['#c0392b', '#f5f5f4', '#2e8b57'])).clamp(true);

dash.calc('growthQuad', {
  inputs: ['scores'],
  title: 'Growth quadrants',
  description: 'For the selected grade, subject and group: each school placed by where its students started (fall 2025 school percentile, split at 50) and its growth percentile (split at 50, typical growth).',
  fn: (scores) => {
    const p = dash.params();
    return scores.filter((r) => Number(r.grade) === Number(p.grade) && r.subject === p.subject && r.subgroup === p.subgroup && r.pct_fall25 !== null && r.pct_fall25 !== '' && r.growth_pct !== null && r.growth_pct !== '')
      .map((r) => {
        const x = Number(r.pct_fall25), y = Number(r.growth_pct);
        const seg = x < 50 ? (y > 50 ? 'closing' : 'widening') : (y > 50 ? 'ahead' : 'coasting');
        return {campus: r.campus, start_pct: x, growth_pct: y, now_pct: Number(r.pct), segment: seg};
      });
  }
});

dash.calc('nbhdQuad', {
  inputs: ['trend'],
  title: 'Neighborhood quadrants',
  description: 'Each school placed by the chosen comparison measure (split at its median across these schools; higher need means more low-income students, English learners or chronic absence, or a lower neighborhood income, home value or share of adults with a bachelor\'s degree) and its average percentile (split at the median).',
  fn: (trend) => {
    if (!trend.length) return [];
    const p = dash.params();
    const needUp = window.MX.xv(p.xvar || 'pct_low_income').need === 'up';
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
    const mx = med(trend.map((r) => r.x)), my = med(trend.map((r) => r.avg_pct));
    return trend.map((r) => {
      const high = needUp ? r.x > mx : r.x < mx;
      const up = r.avg_pct >= my;
      return {campus: r.campus, x: r.x, avg_pct: r.avg_pct, difference: r.difference, estimated: r.estimated, x_median: mx, score_median: my,
        segment: high ? (up ? 'odds' : 'support') : (up ? 'advantaged' : 'lagging')};
    });
  }
});

dash.calc('medianGap', {
  inputs: ['scores'],
  title: 'Selected school vs. AISD median, by grade and subject',
  description: 'For the selected school and student group: its school percentile in each grade and subject, the median of all AISD schools with results in that grade and subject, and the difference.',
  fn: (scores) => {
    const p = dash.params();
    const rows = scores.filter((r) => r.subgroup === p.subgroup && r.pct !== null && r.pct !== '');
    const out = [];
    const keys = new Set(rows.filter((r) => r.campus === p.school).map((r) => r.subject + '|' + r.grade));
    keys.forEach((k) => {
      const [subject, grade] = k.split('|');
      const all = rows.filter((r) => r.subject === subject && String(r.grade) === grade).map((r) => Number(r.pct)).sort((a, b) => a - b);
      const mid = all.length >> 1; const med = all.length % 2 ? all[mid] : (all[mid - 1] + all[mid]) / 2;
      const me = Number(rows.find((r) => r.campus === p.school && r.subject === subject && String(r.grade) === grade).pct);
      out.push({subject, grade: Number(grade), school_pct: me, district_median: med, gap: Math.round((me - med) * 10) / 10, schools: all.length});
    });
    return out.sort((a, b) => a.subject.localeCompare(b.subject) || a.grade - b.grade);
  }
});

(function(){
  document.querySelectorAll('.mx-analysis-btn').forEach((b) => b.addEventListener('click', () => dash.setParams({analysis: !dash.params().analysis})));
  dash.onData(() => {
    const on = !!dash.params().analysis;
    document.querySelectorAll('.mx-analysis-btn').forEach((b) => { b.setAttribute('aria-pressed', String(on)); });
    document.querySelectorAll('.mx-seg-panel').forEach((s) => { s.hidden = !on; });
  });
})();

dash.draw('chips', (el) => {
  const p = dash.params(); const MX = window.MX;
  const keys = (el.getAttribute('data-keys') || '').split(',').map((s) => s.trim()).filter(Boolean);
  const label = {
    school: () => ['School', p.school],
    level: () => { const s = MX.school(p.school); return ['Schools', s ? (s.level === 'Middle' ? 'All AISD middle schools' : 'All AISD elementary schools') : '']; },
    grade: () => ['Grade', String(p.grade)],
    subject: () => ['Subject', p.subject],
    subgroup: () => ['Students', p.subgroup],
    measure: () => ['Ranked by', MX.measureLabel[p.measure] || 'Average RIT score'],
    topn: () => ['Showing', p.topn === 'all' ? 'All schools' : 'Top ' + p.topn + ' plus selected'],
    compare: () => ['Compared with', {similar:'5 schools with similar low-income share', top5:'Top 5 by average percentile', top10:'Top 10 by average percentile', none:'District median only'}[p.compare] || ''],
    xvar: () => ['Across', (MX.xLabel || {})[p.xvar] || ''],
    yavg: () => ['Up', 'Average school percentile across grades'],
    geo: () => ['Areas', p.geo === 'zone' ? 'Attendance zones (' + ((MX.school(p.school) || {}).level === 'Middle' ? 'middle' : 'elementary') + ' schools, 2026-27)' : 'ZIP codes'],
    zipvar: () => ['Shading', p.zipvar === 'none' ? 'None' : (p.geo === 'zone' && p.zipvar === 'home_value_zillow' ? 'None (Zillow is by ZIP only)' : (MX.SHADE || {})[p.zipvar] || '')],
    dotvar: () => ['Dot color', p.analysis ? 'Neighborhood group (Analysis)' : ({pct:'School percentile', growth_pct:'Growth percentile', avg:'Average percentile', low:'Low-income share'}[p.dotvar] || '')],
    analysis: () => p.analysis ? ['View', 'Analysis on'] : null
  };
  el.replaceChildren();
  keys.forEach((k) => {
    const f = label[k]; if (!f) return; const v = f(); if (!v || !v[1]) return;
    const c = document.createElement('span'); c.className = 'mx-chip' + (k === 'analysis' ? ' on' : '');
    const a = document.createElement('span'); a.className = 'k'; a.textContent = v[0];
    const b = document.createElement('span'); b.textContent = v[1];
    c.append(a, b); el.appendChild(c);
  });
});

dash.draw('legend', (el) => {
  const kind = el.getAttribute('data-legend'); const p = dash.params(); const MX = window.MX; const on = !!p.analysis;
  el.replaceChildren();
  const add = (txt, opts) => {
    const s = document.createElement('span'); const sw = document.createElement('span'); sw.className = 'sw';
    if (opts.line) { sw.style.height = '0'; sw.style.width = '18px'; sw.style.borderTop = '2px ' + (opts.dash ? 'dashed ' : 'solid ') + opts.line; sw.style.borderRadius = '0'; sw.style.verticalAlign = '3px'; }
    else if (opts.ring) { sw.style.borderRadius = '50%'; sw.style.border = '2px solid ' + opts.ring; sw.style.background = 'var(--color-bg)'; }
    else if (opts.none) { sw.style.display = 'none'; }
    else { sw.style.background = opts.fill; if (opts.dot) sw.style.borderRadius = '50%'; if (opts.wide) sw.style.width = '48px'; }
    s.append(sw, txt); if (opts.cls) s.className = opts.cls; el.appendChild(s);
  };
  const quads = (k) => MX.QUAD[k].forEach((q) => add(q.name, {fill: q.color, dot: true}));
  const gapScale = () => add('Analysis: green is above the AISD median for that grade, red is below', {fill: 'linear-gradient(90deg,#c0392b,#f5f5f4,#2e8b57)', wide: true});
  if (kind === 'heat') {
    if (on) gapScale(); else add('School percentile: lighter is lower, darker is higher (0 to 100)', {fill: 'linear-gradient(90deg,#f7fbff,#6baed6,#08306b)', wide: true});
    add('#N of M: rank among AISD schools in that grade and subject', {none: true});
  }
  if (kind === 'rank') {
    if (on) { quads('growth'); add('Bars colored by growth group for this grade and subject; gray means no growth result', {none: true}); }
    else { add('Selected school', {fill: dash.colors[0]}); add('Other schools', {fill: 'var(--cds-chart-muted)'}); }
    add('AISD median', {line: 'var(--cds-chart-reference)', dash: true});
    add('\u26A0 Changed in the 2026-27 consolidation (took in students or a program)', {none: true, cls: 'mx-lg-change'});
  }
  if (kind === 'curves') {
    if (on) { add('Above the AISD median', {fill: '#2e8b57', dot: true}); add('Below the AISD median', {fill: '#c0392b', dot: true}); }
  }
  if (kind === 'cohort') {
    // Row 1: how to read one row (shape), shown with a neutral sample
    const head = (t) => { const h = document.createElement('span'); h.className = 'mx-lg-h'; h.textContent = t; el.appendChild(h); };
    head('Each row:');
    const sample = document.createElement('span'); sample.className = 'mx-lg-sample';
    sample.innerHTML = '<svg width="64" height="14" viewBox="0 0 64 14" aria-hidden="true"><line x1="7" y1="7" x2="50" y2="7" stroke="#6b7280" stroke-width="3" opacity=".5"/><path d="M45,3 L51,7 L45,11Z" fill="#6b7280"/><circle cx="7" cy="7" r="5" fill="#fff" stroke="#6b7280" stroke-width="2"/><circle cx="57" cy="7" r="5" fill="#6b7280"/></svg>';
    const st = document.createElement('span'); st.textContent = 'last fall (2025, previous grade) \u2192 this fall (2026)';
    const s1 = document.createElement('span'); s1.append(sample, st); el.appendChild(s1);
    el.appendChild(Object.assign(document.createElement('span'), {className: 'mx-lg-break'}));
    // Row 2: what the color means
    head('Color = growth:');
    if (on) quads('growth'); else { add('typical or faster (50+)', {fill: 'var(--color-ok)', dot: true}); add('slower than typical (under 50)', {fill: 'var(--color-warn)', dot: true}); }
    add('50th percentile (middle of U.S. schools)', {line: 'var(--cds-chart-reference)', dash: true});
  }
  if (kind === 'growth') {
    if (on) quads('growth'); else { add('Selected school', {fill: dash.colors[0], dot: true}); add('Other schools', {fill: 'var(--cds-chart-muted)', dot: true}); add('Closing-the-gap area', {fill: 'rgba(46,139,87,.25)'}); }
    add('Dot size: students tested', {none: true}); add('50th percentile lines', {line: 'var(--cds-chart-reference)', dash: true});
  }
  if (kind === 'nbhd') {
    if (on) { quads('nbhd'); add('Median lines (quadrant split)', {line: 'var(--color-fg-muted)', dash: true}); }
    else { add('Selected school', {fill: dash.colors[0], dot: true}); add('Above trend', {fill: dash.colors[1], dot: true}); add('Below trend', {fill: 'var(--cds-chart-muted)', dot: true}); }
    add('Trend line', {line: 'var(--cds-chart-reference)', dash: true});
  }
  if (kind === 'map') {
    const zone = p.geo === 'zone';
    const zn = (MX.SHADE || {})[p.zipvar];
    if (zn && !(zone && p.zipvar === 'home_value_zillow')) add((zone ? 'Attendance zone ' : 'ZIP ') + zn + ': lighter is lower, darker is higher', {fill: 'linear-gradient(90deg,#eef3ee,#3d7a52)', wide: true});
    else if (zone && p.zipvar === 'home_value_zillow') add('No shading: Zillow values exist only by ZIP code', {none: true});
    if (on) { quads('nbhd'); add('Gray: other school level, not grouped', {fill: '#bbb', dot: true}); }
    else {
      const dv = {pct:'School percentile', growth_pct:'Growth percentile', avg:'Average percentile across grades', low:'Share of low-income students'}[p.dotvar] || 'School percentile';
      add('Dots: ' + dv + (p.dotvar === 'low' ? ', darker orange is higher' : ', red is low, blue is high'), {fill: p.dotvar === 'low' ? 'linear-gradient(90deg,#fde7c8,#c2410c)' : 'linear-gradient(90deg,#c0392b,#f3f3f3,#2563eb)', wide: true});
      add('Gray: no result for this selection', {fill: '#bbb', dot: true});
    }
    if (p.geo !== 'zone') add('Larger dots: middle schools', {none: true}); else add('Showing ' + ((MX.school(p.school) || {}).level === 'Middle' ? 'middle' : 'elementary') + ' schools and their zones (follows the selected school)', {none: true});
  }
});

dash.draw('curveInsight', (el) => {
  const p = dash.params(); el.replaceChildren();
  if (!p.analysis) return;
  const g = dash.data('medianGap'); if (g.status !== 'ok') return;
  const rows = g.data.filter((r) => r.subject === p.subject);
  if (!rows.length) return;
  const above = rows.filter((r) => r.gap >= 0).length;
  const h = document.createElement('p'); h.className = 'mx-insight-head';
  h.textContent = p.school + ' is above the AISD median in ' + above + ' of ' + rows.length + ' grades for ' + p.subject + '.';
  const ul = document.createElement('div'); ul.className = 'mx-gap-row';
  rows.forEach((r) => {
    const c = document.createElement('div'); c.className = 'mx-gap'; c.style.borderTopColor = r.gap >= 0 ? '#2e8b57' : '#c0392b';
    const a = document.createElement('span'); a.className = 'mx-muted'; a.textContent = 'Grade ' + r.grade;
    const b = document.createElement('strong'); b.textContent = (r.gap >= 0 ? '+' : '') + r.gap;
    b.setAttribute('data-source', 'medianGap'); b.setAttribute('data-field', 'gap'); b.setAttribute('data-where', 'subject=' + r.subject + '&grade=' + r.grade);
    const d = document.createElement('span'); d.className = 'mx-muted'; d.textContent = r.school_pct + ' vs. median ' + r.district_median;
    c.append(a, b, d); ul.appendChild(c);
  });
  el.append(h, ul);
});

window.MX.segCards = function(el, kind, rows, valueOf, markOf){
  el.replaceChildren();
  window.MX.QUAD[kind].forEach((q) => {
    const list = rows.filter((r) => r.segment === q.id);
    const card = document.createElement('div'); card.className = 'mx-seg'; card.style.borderTopColor = q.color;
    const h = document.createElement('h3'); const dot = document.createElement('span'); dot.className = 'sw'; dot.style.background = q.color;
    h.append(dot, q.name + ' (' + list.length + ')');
    const d = document.createElement('p'); d.className = 'mx-muted'; d.textContent = q.def;
    const ol = document.createElement('ol'); ol.className = 'mx-list mx-seg-list';
    list.forEach((r) => {
      const li = document.createElement('li');
      const a = document.createElement('span'); a.textContent = r.campus; if (r.campus === dash.params().school) a.style.fontWeight = '700';
      const b = document.createElement('span'); b.textContent = valueOf(r); const m = markOf(r);
      b.setAttribute('data-source', m.src); b.setAttribute('data-field', m.field); b.setAttribute('data-where', m.w);
      li.append(a, b); li.style.cursor = 'pointer'; li.onclick = () => window.MX.selectSchool(r.campus);
      ol.appendChild(li);
    });
    if (!list.length) { const li = document.createElement('li'); li.textContent = 'No schools here.'; ol.appendChild(li); }
    card.append(h, d, ol); el.appendChild(card);
  });
};
dash.draw('growthSegs', (el) => {
  const g = dash.data('growthQuad'); if (g.status !== 'ok') { el.replaceChildren(); return; }
  const rows = g.data.slice().sort((a, b) => b.growth_pct - a.growth_pct);
  window.MX.segCards(el, 'growth', rows, (r) => r.start_pct + ' → ' + r.now_pct + ' · growth ' + r.growth_pct,
    (r) => ({src: 'growthQuad', field: 'growth_pct', w: 'campus=' + encodeURIComponent(r.campus)}));
});
dash.draw('nbhdSegs', (el) => {
  const g = dash.data('nbhdQuad'); if (g.status !== 'ok') { el.replaceChildren(); return; }
  const rows = g.data.slice().sort((a, b) => b.avg_pct - a.avg_pct);
  window.MX.segCards(el, 'nbhd', rows, (r) => 'avg ' + r.avg_pct + (r.estimated ? ' (est.)' : ''),
    (r) => ({src: 'nbhdQuad', field: 'avg_pct', w: 'campus=' + encodeURIComponent(r.campus)}));
});

// Plain-language explanation shown under each chart when Analysis is on
dash.draw('explain', (el) => {
  const p = dash.params(); const MX = window.MX; const kind = el.getAttribute('data-kind');
  el.replaceChildren();
  if (!p.analysis) return;
  const head = document.createElement('h4'); head.textContent = 'How to read this analysis';
  const parts = [];
  const para = (...bits) => { const pe = document.createElement('p'); bits.forEach((b) => pe.append(b)); parts.push(pe); };
  const num = (txt, src, field, where) => { const s = document.createElement('b'); s.textContent = txt; if (src) { s.setAttribute('data-source', src); s.setAttribute('data-field', field); if (where) s.setAttribute('data-where', where); } return s; };
  const sign = (v) => (v >= 0 ? '+' : '') + v;
  const school = p.school;
  const counts = (rows, kindQ) => MX.QUAD[kindQ].map((q) => q.name + ' ' + rows.filter((r) => r.segment === q.id).length).join(', ');
  if (kind === 'heat' || kind === 'curves') {
    const g = dash.data('medianGap'); if (g.status !== 'ok') return;
    const rows = kind === 'curves' ? g.data.filter((r) => r.subject === p.subject) : g.data;
    if (!rows.length) return;
    const above = rows.filter((r) => r.gap >= 0);
    const best = rows.reduce((a, b) => (b.gap > a.gap ? b : a)), worst = rows.reduce((a, b) => (b.gap < a.gap ? b : a));
    const w = (r) => 'subject=' + r.subject + '&grade=' + r.grade;
    para('This view compares ' + school + ' with the median AISD school (the one in the middle of all schools) in each grade and subject. Green means the school is ahead of that middle school, red means it is behind, and the number is the gap in percentile points.');
    para(school + ' is above the AISD median in ', num(String(above.length)), ' of ' + rows.length + (kind === 'curves' ? ' grades for ' + p.subject + '. ' : ' grade and subject combinations. '),
      'Its biggest lead is grade ' + best.grade + ' ' + best.subject + ' (', num(sign(best.gap), 'medianGap', 'gap', w(best)), ' points). ',
      worst.gap < best.gap ? 'Its smallest ' + (worst.gap < 0 ? 'result, a shortfall,' : 'lead') + ' is grade ' + worst.grade + ' ' + worst.subject + ' (' : '', worst.gap < best.gap ? num(sign(worst.gap), 'medianGap', 'gap', w(worst)) : '', worst.gap < best.gap ? ' points).' : '');
    para('Remember that each grade is a different group of children, so a weaker grade may reflect that class rather than the school. Look at the Growth view to see whether students are catching up.');
  }
  if (kind === 'rank' || kind === 'growth' || kind === 'cohort') {
    const g = dash.data('growthQuad');
    para('Growth groups combine two questions. Where did these students start last fall, above or below the national middle (50th percentile)? And did they grow faster or slower than typical for students who started at that level (growth percentile above or below 50)?');
    para('Closing the gap: started behind and grew faster, so they are catching up. Pulling further ahead: started ahead and grew faster. Ahead, slower growth: still ahead, but the lead is shrinking. Behind, slower growth: started behind and grew slower, so the gap is widening.');
    if (kind === 'cohort') {
      const rows = (MX.rows() || []).filter((r) => r.campus === school && r.subject === p.subject && r.subgroup === p.subgroup && r.growth_pct != null);
      if (rows.length) {
        const fast = rows.filter((r) => r.growth_pct > 50);
        para('At ' + school + ', students grew faster than typical in ', num(String(fast.length)), ' of ' + rows.length + ' grades in ' + p.subject + '. Grades below 50 are where the same children fell back relative to similar students nationally over the past year.');
      }
    } else if (g.status === 'ok' && g.data.length) {
      const me = g.data.find((r) => r.campus === school);
      para('In grade ' + p.grade + ' ' + p.subject + ' across AISD: ' + counts(g.data, 'growth') + ' schools.');
      if (me) { const q = MX.quadOf('growth', me.segment); para(school + ' is in "' + q.name + '": its students started at the ', num(String(me.start_pct), 'growthQuad', 'start_pct', 'campus=' + encodeURIComponent(school)), ' percentile and grew at the ', num(String(me.growth_pct), 'growthQuad', 'growth_pct', 'campus=' + encodeURIComponent(school)), ' growth percentile. ' + q.def); }
      else para(school + ' has no growth result for grade ' + p.grade + ' ' + p.subject + '.');
      if (kind === 'rank') para('In the bar chart, a long bar with a "Pulling further ahead" color means a school that both scores high and keeps growing. A long bar with "Ahead, slower growth" scores high mostly because its students arrived ahead.');
    }
  }
  if (kind === 'nbhd' || kind === 'map') {
    const g = dash.data('nbhdQuad'); if (g.status !== 'ok' || !g.data.length) return;
    const xv = p.xvar || 'pct_low_income'; const r0 = g.data[0];
    const X = MX.xv(xv); const money = X.fmt === 'money';
    const fmtX = (v) => money ? MX.fmtMoney(v) : Math.round(v) + '%';
    const xName = X.short;
    para('Schools are split into four groups by two lines: the median ' + xName + ' (', num(fmtX(r0.x_median)), ') and the median average percentile (', num(String(r0.score_median)), '). "Higher need" means a ' + (X.need === 'up' ? 'higher ' : 'lower ') + xName + ' than the median school.');
    para('Beating the odds: higher need but above-median scores. These schools do better than their demographics predict and may be worth a closer look. Higher need, lower scores: the expected pattern, where extra support matters most. Lower need, higher scores: also expected. Lower need, lower scores: scoring below what demographics alone would predict.');
    para('Count by group: ' + counts(g.data, 'nbhd') + ' schools.');
    const me = g.data.find((r) => r.campus === school);
    if (me) { const q = MX.quadOf('nbhd', me.segment); para(school + ' is in "' + q.name + '", ', num(sign(me.difference), 'nbhdQuad', 'difference', 'campus=' + encodeURIComponent(school)), ' percentile points from the trend line' + (me.estimated ? ' (its low-income share is an estimate)' : '') + '.'); }
    if (kind === 'map') para('On the map, look for clusters: groups of the same color in one part of town usually reflect neighborhood income more than school practice. A green dot surrounded by red ones is a school beating the odds in its own area.');
    para('These groups describe patterns, not causes. ' + (X.src === 'zip' ? 'ZIP codes are a rough stand-in for who attends a school; attendance-zone measures fit better, and the low-income share is more direct still.' : (X.src === 'zone' ? 'Attendance-zone figures describe the neighborhood a school is assigned, not the students who actually enroll (transfers and choice programs change that mix), and they are estimated by blending Census block groups that overlap each zone.' : (xv === 'pct_low_income' ? 'The low-income share is the state\'s 2025-26 figure, or 2024-25 where the newer one is withheld.' : 'School figures come from the Texas Education Agency\'s 2024-25 reports.'))));
  }
  if (!parts.length) return;
  el.append(head, ...parts);
});
