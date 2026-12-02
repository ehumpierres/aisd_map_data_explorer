dash.draw('rankTitle', (el) => {
  const p = dash.params(); const MX = window.MX;
  el.textContent = (MX.measureLabel[p.measure] || 'Average RIT score') + ' · Grade ' + p.grade + ' ' + p.subject + ' · ' + p.subgroup;
});
dash.draw('rankChart', (el) => {
  const MX = window.MX; const p = dash.params();
  const list0 = MX.slice(p.grade, p.subject, p.subgroup);
  el.replaceChildren();
  if (!list0) { if (dash.data('scores').status === 'error') el.append('Scores failed to load.'); return; }
  const key = p.measure || 'rit'; const on = !!p.analysis;
  const list = list0.filter((r) => r[key] != null).sort((a,b) => b[key]-a[key] || a.campus.localeCompare(b.campus));
  if (!list.length) { el.append('No schools have results for this combination.'); return; }
  list.forEach((r) => { r._rank = list.findIndex((x) => x[key] === r[key]) + 1; });
  const med = d3.median(list, (r) => r[key]);
  const topn = p.topn === 'all' ? list.length : +(p.topn || 10);
  let shown = list.slice(0, topn);
  const sel = list.find((r) => r.campus === p.school);
  let gap = false;
  if (sel && !shown.includes(sel)) { shown = shown.concat([sel]); gap = true; }
  const W = el.clientWidth || 600, rowH = 26;
  const short = (c) => c.replace(' Elementary','').replace(' Middle School',' MS');
  const chg = (c) => { const x = MX.school(c); return !!(x && x.change_2627); };
  const labels = shown.map((r) => r._rank + '. ' + short(r.campus));
  const svg = d3.select(el).append('svg').attr('role','img').attr('aria-label', 'Bar chart ranking schools by ' + MX.measureLabel[key]);
  const meas = svg.append('g'); let lw = 0;
  labels.forEach((l) => { const t = meas.append('text').text(l); lw = Math.max(lw, t.node().getComputedTextLength()); });
  meas.remove();
  const segW = on && W >= 560 ? 150 : 0;
  const m = {l: Math.min(lw + 10, W*0.45), r: 44 + segW, t: 20, b: 26};
  const H = m.t + m.b + shown.length*rowH + (gap ? 14 : 0);
  svg.attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H);
  const lo = key === 'rit' ? d3.min(list, (r) => r[key]) - 5 : (key === 'gain' ? Math.min(0, d3.min(list, (r) => r[key])) : 0);
  const hi = key === 'rit' ? d3.max(list, (r) => r[key]) + 1 : (key === 'gain' ? d3.max(list, (r) => r[key]) + 1 : 100);
  const x = d3.scaleLinear([lo, hi], [m.l, W - m.r]);
  const yPos = (i) => m.t + i*rowH + (gap && i === shown.length - 1 ? 14 : 0);
  const nt = Math.max(2, Math.floor((W - m.l - m.r)/80));
  svg.append('g').attr('class','grid').attr('transform', 'translate(0,' + m.t + ')').call(d3.axisTop(x).ticks(nt).tickSize(-(H - m.t - m.b)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).ticks(nt));
  const tip = MX.tip(el);
  const fmt = d3.format(key === 'rit' ? '.1f' : '.0f');
  const segOf = (r) => (r.pct_fall25 != null && r.growth_pct != null) ? MX.growthSeg(r.pct_fall25, r.growth_pct) : null;
  const g = svg.append('g');
  shown.forEach((r, i) => {
    const isSel = r.campus === p.school; const sg = segOf(r); const q = sg ? MX.quadOf('growth', sg) : null;
    const fill = on ? (q ? q.color : '#bbb') : (isSel ? dash.colors[0] : 'var(--cds-chart-muted)');
    const row = g.append('g').attr('transform', 'translate(0,' + yPos(i) + ')').style('cursor','pointer');
    if (isSel) {
      // Selected school: light amber band with a gold outline and a marker at the left edge
      row.append('rect').attr('x', 1).attr('y', 0).attr('width', W - 2).attr('height', rowH).attr('rx', 6)
        .style('fill', '#fef3c7').style('stroke', '#d97706').style('stroke-width', 2);
      row.append('path').attr('d', 'M6,' + (rowH/2 - 5) + ' L12,' + (rowH/2) + ' L6,' + (rowH/2 + 5) + 'Z').style('fill', '#d97706');
    }
    const lt = row.append('text').attr('x', m.l - 8).attr('y', rowH/2).attr('dy','0.35em').attr('text-anchor','end');
    lt.append('tspan').text(labels[i]);
    if (chg(r.campus)) lt.append('tspan').text(' \u26A0').style('fill', '#be185d').style('font-weight', 800);
    lt
      .style('fill', isSel ? '#111' : null).style('font-weight', isSel ? 800 : null);
    row.append('rect').attr('x', x(lo)).attr('y', isSel ? 4 : 5).attr('height', isSel ? rowH - 8 : rowH - 10).attr('width', Math.max(1, x(r[key]) - x(lo))).attr('rx', 4)
      .style('fill', fill).style('stroke', isSel ? '#111' : 'none').style('stroke-width', isSel ? 2 : 0);
    row.append('text').attr('x', x(r[key]) + 5).attr('y', rowH/2).attr('dy','0.35em').text(fmt(r[key])).style('fill', isSel ? '#111' : null).style('font-weight', isSel ? 800 : null);
    if (on && segW) row.append('text').attr('x', W - segW + 8).attr('y', rowH/2).attr('dy','0.35em').text(q ? q.name : 'No growth result').style('fill', q ? q.color : null).style('font-weight', isSel ? 800 : 600);
    row.on('mousemove', (ev) => tip.show(ev, [r.campus, 'Rank ' + r._rank + ' of ' + list.length + (q ? ' · ' + q.name : ''), 'RIT ' + r.rit + ' · school percentile ' + (r.pct ?? '–'), 'Growth percentile ' + (r.growth_pct ?? '–') + ' · gained ' + (r.gain ?? '–') + ' (expected ' + (r.expected_gain ?? '–') + ')', r.n + ' students tested']))
      .on('mouseleave', () => tip.hide()).on('click', () => MX.selectSchool(r.campus));
  });
  if (gap) g.append('text').attr('x', m.l).attr('y', yPos(shown.length - 1) - 2).text('···').style('fill','var(--color-fg-muted)');
  if (on && segW) svg.append('text').attr('x', W - segW + 8).attr('y', m.t - 6).text('Growth group').style('font-weight', 600);
  svg.append('line').attr('x1', x(med)).attr('x2', x(med)).attr('y1', m.t).attr('y2', H - m.b).style('stroke','var(--cds-chart-reference)').style('stroke-dasharray','4 3');
  svg.append('text').attr('x', x(med)).attr('y', m.t - 6).attr('text-anchor','middle').text('AISD median ' + fmt(med));
});
