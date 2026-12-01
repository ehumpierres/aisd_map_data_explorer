window.MX.compareSet = function(){
  const MX = window.MX; const p = dash.params();
  const sel = MX.school(p.school); const sc = MX.schools(); const a = dash.data('schoolAvg');
  if (!sel || !sc || a.status !== 'ok' || p.compare === 'none') return [];
  const same = a.data.filter((r) => r.level === sel.level && r.campus !== sel.campus);
  if (p.compare === 'top5' || p.compare === 'top10') return same.slice().sort((x,y) => y.avg_pct - x.avg_pct).slice(0, p.compare === 'top5' ? 5 : 10).map((r) => r.campus);
  if (sel.pct_low_income == null) return [];
  return same.map((r) => { const s = MX.school(r.campus); return {c:r.campus, d: Math.abs(((s && s.pct_low_income != null) ? s.pct_low_income : 999) - sel.pct_low_income)}; }).sort((x,y) => x.d - y.d).slice(0,5).map((r) => r.c);
};
dash.draw('curveLegend', (el) => {
  const MX = window.MX; const p = dash.params(); const set = MX.compareSet();
  el.replaceChildren();
  const add = (name, color, dashed) => { const s = document.createElement('span'); const sw = document.createElement('span'); sw.className = 'sw';
    if (dashed) { sw.style.borderTop = '2px dashed var(--cds-chart-reference)'; sw.style.height = '0'; sw.style.width = '18px'; sw.style.verticalAlign = '3px'; } else sw.style.background = color;
    s.append(sw, name); el.appendChild(s); };
  add(p.school || '—', dash.colors[0]);
  set.forEach((c, i) => { const s = MX.school(c); add(c + (p.compare === 'similar' && s ? ' (' + Math.round(s.pct_low_income) + '% low-income)' : ''), dash.colors[(i + 1) % dash.colors.length]); });
  add('AISD median', '', true);
});
dash.draw('curveChart', (el) => {
  const MX = window.MX; const rows = MX.rows(); const p = dash.params();
  const sel = MX.school(p.school);
  el.replaceChildren();
  if (!rows || !sel) return;
  const on = !!p.analysis;
  const set = [p.school, ...MX.compareSet()];
  const [lo, hi] = sel.level === 'Middle' ? [6, 8] : [1, 5];
  const grades = d3.range(lo, hi + 1);
  const sub = rows.filter((r) => r.subject === p.subject && r.subgroup === p.subgroup && r.grade >= lo && r.grade <= hi && r.pct != null);
  const med = grades.map((g) => ({grade:g, v: d3.median(sub.filter((r) => r.grade === g), (r) => r.pct)})).filter((d) => d.v != null);
  const medBy = new Map(med.map((d) => [d.grade, d.v]));
  const series = set.map((c, i) => ({campus:c, color: dash.colors[i % dash.colors.length], pts: sub.filter((r) => r.campus === c).sort((a,b) => a.grade - b.grade)}));
  const W = el.clientWidth || 600, H = 320, m = {l: 40, r: 16, t: 18, b: 32};
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role','img').attr('aria-label','Line chart of school percentile by grade for the selected and comparison schools');
  const x = d3.scalePoint(grades, [m.l + 24, W - m.r - 24]);
  const y = d3.scaleLinear([0, 100], [H - m.b, m.t]);
  svg.append('g').attr('class','grid').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5));
  svg.append('g').attr('class','axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).tickFormat((g) => 'Grade ' + g));
  const line = d3.line().x((d) => x(d.grade)).y((d) => y(d.v));
  if (on) {
    const me = series[0].pts.map((r) => ({grade: r.grade, v: r.pct})).filter((d) => medBy.has(d.grade));
    me.forEach((d) => {
      const mv = medBy.get(d.grade);
      svg.append('line').attr('x1', x(d.grade)).attr('x2', x(d.grade)).attr('y1', y(mv)).attr('y2', y(d.v)).style('stroke', d.v >= mv ? '#2e8b57' : '#c0392b').style('stroke-width', 8).style('opacity', 0.25).style('stroke-linecap','round');
    });
  }
  svg.append('path').datum(med).attr('d', line).style('fill','none').style('stroke','var(--cds-chart-reference)').style('stroke-dasharray','5 4').style('stroke-width',1.5);
  const tip = MX.tip(el);
  series.slice().reverse().forEach((s) => {
    const isSel = s.campus === p.school;
    const d = s.pts.map((r) => ({grade:r.grade, v:r.pct, r}));
    svg.append('path').datum(d).attr('d', line).style('fill','none').style('stroke', s.color).style('stroke-width', isSel ? 3.5 : 1.75).style('opacity', isSel ? 1 : 0.85);
    svg.selectAll(null).data(d).join('circle').attr('cx', (q) => x(q.grade)).attr('cy', (q) => y(q.v)).attr('r', isSel ? 6 : 3.5)
      .style('fill', (q) => isSel && on && medBy.has(q.grade) ? (q.v >= medBy.get(q.grade) ? '#2e8b57' : '#c0392b') : s.color)
      .style('stroke', isSel ? 'var(--color-bg)' : 'none').style('stroke-width', 2)
      .on('mousemove', (ev, q) => tip.show(ev, [s.campus, 'Grade ' + q.grade + ' ' + p.subject + ': school percentile ' + q.v, 'AISD median ' + (medBy.get(q.grade) ?? '–'), 'RIT ' + q.r.rit + ' · ' + q.r.n + ' students'])).on('mouseleave', () => tip.hide());
    if (isSel) svg.selectAll(null).data(d).join('text').attr('x', (q) => x(q.grade)).attr('y', (q) => y(q.v) - 12).attr('text-anchor','middle')
      .text((q) => on && medBy.has(q.grade) ? q.v + ' (' + (q.v - medBy.get(q.grade) >= 0 ? '+' : '') + Math.round(q.v - medBy.get(q.grade)) + ')' : q.v)
      .style('fill','var(--color-fg)').style('font-weight',700).style('paint-order','stroke').style('stroke','var(--color-panel)').style('stroke-width',3);
  });
});
dash.draw('cohortChart', (el) => {
  const MX = window.MX; const rows = MX.rows(); const p = dash.params();
  el.replaceChildren();
  if (!rows || !MX.school(p.school)) return;
  const on = !!p.analysis;
  const d = rows.filter((r) => r.campus === p.school && r.subject === p.subject && r.subgroup === p.subgroup && r.pct != null && r.pct_fall25 != null).sort((a,b) => a.grade - b.grade);
  if (!d.length) { el.append('No matched fall 2025 to fall 2026 results for this selection.'); return; }
  const W = el.clientWidth || 600, narrow = W < 560, rowH = 36, m = {l: 64, r: narrow ? 44 : (on ? 200 : 130), t: 18, b: 46};
  const H = m.t + m.b + d.length*rowH;
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role','img').attr('aria-label','Dumbbell chart of fall 2025 and fall 2026 percentiles for the same students in each grade');
  const x = d3.scaleLinear([0, 100], [m.l, W - m.r]);
  svg.append('g').attr('class','grid').attr('transform', 'translate(0,' + m.t + ')').call(d3.axisTop(x).ticks(5).tickSize(-(H - m.t - m.b)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).ticks(5));
  svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 8).attr('text-anchor', 'middle').text('School percentile among U.S. schools \u2192');
  svg.append('line').attr('x1', x(50)).attr('x2', x(50)).attr('y1', m.t).attr('y2', H - m.b).style('stroke','var(--cds-chart-reference)').style('stroke-dasharray','4 3');
  svg.append('text').attr('x', x(50)).attr('y', m.t - 6).attr('text-anchor','middle').text('50th');
  svg.append('text').attr('x', W - m.r + 10).attr('y', m.t - 6).text(narrow ? 'Growth' : 'Growth percentile').style('font-weight', 600);
  const tip = MX.tip(el);
  d.forEach((r, i) => {
    const yy = m.t + i*rowH + rowH/2;
    const gp = r.growth_pct; const sg = gp == null ? null : MX.quadOf('growth', MX.growthSeg(r.pct_fall25, gp));
    const col = on && sg ? sg.color : dash.colors[0];
    const g = svg.append('g');
    g.append('text').attr('x', m.l - 8).attr('y', yy).attr('dy','0.35em').attr('text-anchor','end').text('Grade ' + r.grade);
    g.append('line').attr('x1', x(r.pct_fall25)).attr('x2', x(r.pct)).attr('y1', yy).attr('y2', yy).style('stroke', col).style('stroke-width', 4).style('opacity', 0.45);
    const dx = x(r.pct) - x(r.pct_fall25);
    if (Math.abs(dx) > 22) { const dir = dx > 0 ? 1 : -1; const ax = x(r.pct) - dir * 10;
      g.append('path').attr('d', 'M' + (ax - dir * 7) + ',' + (yy - 5) + ' L' + ax + ',' + yy + ' L' + (ax - dir * 7) + ',' + (yy + 5) + 'Z').style('fill', col).style('opacity', 0.8); }
    g.append('circle').attr('cx', x(r.pct_fall25)).attr('cy', yy).attr('r', 6.5).style('fill','var(--color-bg)').style('stroke', col).style('stroke-width', 2.5);
    if (Math.abs(dx) < 6) g.append('text').attr('x', x(r.pct) + 12).attr('y', yy).attr('dy', '0.35em').text('about the same').style('font-size', '11px').style('fill', 'var(--color-fg-muted)');
    g.append('circle').attr('cx', x(r.pct)).attr('cy', yy).attr('r', 6.5).style('fill', col);
    g.append('text').attr('x', W - m.r + 10).attr('y', yy).attr('dy','0.35em').text(gp == null ? '–' : String(gp) + (on && sg && !narrow ? ' · ' + sg.name : ''))
      .style('fill', gp == null ? null : (on && sg ? sg.color : (gp >= 50 ? 'var(--color-ok)' : 'var(--color-warn)'))).style('font-weight', 700);
    g.append('rect').attr('x', 0).attr('y', yy - rowH/2).attr('width', W).attr('height', rowH).style('fill','transparent')
      .on('mousemove', (ev) => tip.show(ev, ['Grade ' + r.grade + ' ' + p.subject + ', ' + p.subgroup, 'Fall 2025 (grade ' + (r.grade - 1) + '): percentile ' + r.pct_fall25 + ', RIT ' + r.rit_fall25, 'Fall 2026: percentile ' + r.pct + ', RIT ' + r.rit, 'Gained ' + r.gain + ' RIT vs. ' + (r.expected_gain ?? '–') + ' expected', 'Growth percentile ' + (gp ?? '–') + (sg ? ' · ' + sg.name : '') + ' · ' + r.n + ' students']))
      .on('mouseleave', () => tip.hide());
  });
});
