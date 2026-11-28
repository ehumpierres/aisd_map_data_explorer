window.MX.xLabel = {pct_low_income:'Share of low-income students (%)', zip_median_income:'ZIP median household income', zip_median_home_value_census:'ZIP median home value (Census)', zip_home_value_zillow:'ZIP typical home value (Zillow)'};
dash.draw('scatterTitle', (el) => { const p = dash.params(); const sel = window.MX.school(p.school);
  el.textContent = p.subject + ' average percentile vs. ' + (window.MX.xLabel[p.xvar] || '') + ' · ' + (sel ? sel.level.toLowerCase() + ' schools' : '') + ' · ' + p.subgroup; });
const mxStat = (stat, fmt) => (el) => {
  const f = dash.data('fitStats');
  if (f.status !== 'ok') { if (f.status !== 'loading') { el.textContent = '—'; el.classList.remove('dash-skeleton'); } return; }
  const r = f.data.find((x) => x.stat === stat);
  if (!r || r.value == null) { el.textContent = '—'; el.classList.remove('dash-skeleton'); return; }
  window.mxMark(el, fmt(r.value), 'fitStats', 'value', 'stat', stat);
};
dash.draw('fitR', mxStat('r', (v) => d3.format('.2f')(v)));
dash.draw('fitR2', mxStat('r_squared', (v) => v + '%'));
dash.draw('fitSel', mxStat('selected_difference', (v) => (v > 0 ? '+' : '') + d3.format('.1f')(v)));
dash.draw('scatterChart', (el) => {
  const MX = window.MX; const p = dash.params(); const t = dash.data('trend'); const qd = dash.data('nbhdQuad');
  el.replaceChildren();
  if (t.status !== 'ok') { if (t.status === 'error') el.append('Failed to load.'); return; }
  const d = t.data;
  if (!d.length) { el.append('Not enough schools for this selection.'); return; }
  const on = !!p.analysis && qd.status === 'ok' && qd.data && qd.data.length;
  const seg = new Map(on ? qd.data.map((r) => [r.campus, r.segment]) : []);
  const xv = p.xvar || 'pct_low_income'; const money = xv !== 'pct_low_income';
  const W = el.clientWidth || 600, H = Math.min(480, Math.max(360, W*0.62)), m = {l: 44, r: 16, t: 16, b: 40};
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role','img').attr('aria-label','Scatter of neighborhood measure against average school percentile with trend line');
  const xe = d3.extent(d, (r) => r.x); const pad = (xe[1] - xe[0])*0.04;
  const x = d3.scaleLinear([xe[0] - pad, xe[1] + pad], [m.l, W - m.r]), y = d3.scaleLinear([0, 100], [H - m.b, m.t]);
  if (on) {
    const mx = qd.data[0].x_median, my = qd.data[0].score_median;
    const needRight = xv === 'pct_low_income';
    const [L, R] = [x.range()[0], x.range()[1]];
    const boxes = [
      [needRight ? 'lagging' : 'support', L, x(mx), y(my), H - m.b], [needRight ? 'advantaged' : 'odds', L, x(mx), m.t, y(my)],
      [needRight ? 'odds' : 'advantaged', x(mx), R, m.t, y(my)], [needRight ? 'support' : 'lagging', x(mx), R, y(my), H - m.b]
    ];
    boxes.forEach(([id, x0, x1, y0, y1]) => {
      const q = MX.quadOf('nbhd', id);
      svg.append('rect').attr('x', x0).attr('y', y0).attr('width', x1 - x0).attr('height', y1 - y0).style('fill', q.color).style('opacity', 0.1);
      const top = y0 < y(my) - 1;
      svg.append('text').attr('x', x0 === L ? x0 + 6 : x1 - 6).attr('y', top ? y0 + 14 : y1 - 6).attr('text-anchor', x0 === L ? 'start' : 'end').text(q.name).style('fill', q.color).style('font-weight', 600);
    });
    svg.append('line').attr('x1', x(mx)).attr('x2', x(mx)).attr('y1', m.t).attr('y2', H - m.b).style('stroke','var(--color-fg-muted)').style('stroke-dasharray','3 3');
    svg.append('line').attr('x1', L).attr('x2', R).attr('y1', y(my)).attr('y2', y(my)).style('stroke','var(--color-fg-muted)').style('stroke-dasharray','3 3');
  }
  const ticks = Math.max(2, Math.floor((W - m.l)/90));
  svg.append('g').attr('class','grid').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5));
  svg.append('g').attr('class','axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).ticks(ticks).tickFormat((v) => money ? MX.fmtMoney(v) : v + '%'));
  svg.append('text').attr('x', (m.l + W - m.r)/2).attr('y', H - 6).attr('text-anchor','middle').text(MX.xLabel[xv] + ' →');
  svg.append('text').attr('transform', 'translate(12,' + ((m.t + H - m.b)/2) + ') rotate(-90)').attr('text-anchor','middle').text('Average school percentile →');
  const lo = d.reduce((a,b) => b.x < a.x ? b : a), hi = d.reduce((a,b) => b.x > a.x ? b : a);
  svg.append('line').attr('x1', x(lo.x)).attr('x2', x(hi.x)).attr('y1', y(lo.expected)).attr('y2', y(hi.expected)).style('stroke','var(--cds-chart-reference)').style('stroke-width', 2).style('stroke-dasharray','6 4');
  const tip = MX.tip(el);
  const colorOf = (r) => on ? MX.quadOf('nbhd', seg.get(r.campus)).color : (r.campus === p.school ? dash.colors[0] : (r.difference >= 0 ? dash.colors[1] : 'var(--cds-chart-muted)'));
  const sorted = d.slice().sort((a,b) => (a.campus === p.school) - (b.campus === p.school));
  svg.selectAll(null).data(sorted).join('circle').attr('cx', (r) => x(r.x)).attr('cy', (r) => y(r.avg_pct)).attr('r', (r) => r.campus === p.school ? 7.5 : 5.5)
    .style('fill', (r) => r.estimated ? 'var(--color-bg)' : colorOf(r))
    .style('stroke', (r) => r.campus === p.school ? 'var(--color-fg)' : (r.estimated ? colorOf(r) : 'none')).style('stroke-width', (r) => r.campus === p.school ? 2.5 : 2).style('cursor','pointer')
    .on('mousemove', (ev, r) => tip.show(ev, [r.campus, (on ? MX.quadOf('nbhd', seg.get(r.campus)).name : (r.difference >= 0 ? 'Above trend' : 'Below trend')), MX.xLabel[xv] + ': ' + (money ? MX.fmtMoney(r.x) : r.x + '%') + (r.estimated ? ' (estimate)' : ''), 'Average percentile ' + r.avg_pct + ' · trend predicts ' + r.expected, (r.difference >= 0 ? '+' : '') + r.difference + ' vs. trend']))
    .on('mouseleave', () => tip.hide()).on('click', (ev, r) => MX.selectSchool(r.campus));
  const short = (c) => c.replace(' Elementary','').replace(' Middle School',' MS');
  const labelled = new Set([p.school]);
  if (on) ['odds','advantaged','lagging','support'].forEach((id) => {
    d.filter((r) => seg.get(r.campus) === id).sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference)).slice(0, 3).forEach((r) => labelled.add(r.campus));
  });
  const placed = [];
  svg.selectAll('text').each(function(){ if (!this.closest('.axis')) { try { placed.push(this.getBBox()); } catch (e) {} } });
  const hits = (b) => placed.some((q) => b.x < q.x + q.width && b.x + b.width > q.x && b.y < q.y + q.height && b.y + b.height > q.y);
  d.filter((r) => labelled.has(r.campus)).sort((a, b) => (b.campus === p.school) - (a.campus === p.school)).forEach((r) => {
    const isSel = r.campus === p.school;
    const t = svg.append('text').attr('x', x(r.x) + 9).attr('y', y(r.avg_pct)).attr('dy','0.35em').text(short(r.campus))
      .style('fill','var(--color-fg)').style('font-weight', isSel ? 700 : 500).style('paint-order','stroke').style('stroke','var(--color-panel)').style('stroke-width', 3);
    let b; try { b = t.node().getBBox(); } catch (e) { return; }
    if (hits(b)) { t.attr('x', x(r.x) - 9).attr('text-anchor', 'end'); try { b = t.node().getBBox(); } catch (e) { return; } }
    if (hits(b) && !isSel) { t.remove(); return; }
    placed.push(b);
  });
});
dash.draw('aboveList', (el) => {
  const t = dash.data('trend'); if (t.status !== 'ok') { el.replaceChildren(); return; }
  const d = t.data.slice().sort((a,b) => b.difference - a.difference).slice(0, 20);
  window.mxList(el, d, (r) => ['+' + d3.format('.1f')(r.difference) + ' (actual ' + r.avg_pct + ', trend ' + r.expected + ')' + (r.estimated ? ' · est. low-income share' : ''), 'difference', {src:'trend', w:'campus=' + encodeURIComponent(r.campus)}]);
});
