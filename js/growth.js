dash.draw('growthTitle', (el) => { const p = dash.params(); el.textContent = 'Where students started vs. how fast they grew · Grade ' + p.grade + ' ' + p.subject + ' · ' + p.subgroup; });
dash.draw('growthChart', (el) => {
  const MX = window.MX; const p = dash.params();
  const list = MX.slice(p.grade, p.subject, p.subgroup);
  el.replaceChildren();
  if (!list) return;
  const d = list.filter((r) => r.pct_fall25 != null && r.growth_pct != null);
  if (!d.length) { el.append('No growth results for this combination.'); return; }
  const on = !!p.analysis;
  const segOf = (r) => r.pct_fall25 < 50 ? (r.growth_pct > 50 ? 'closing' : 'widening') : (r.growth_pct > 50 ? 'ahead' : 'coasting');
  const W = el.clientWidth || 600, H = Math.min(480, Math.max(360, W*0.62)), m = {l: 44, r: 16, t: 16, b: 40};
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role','img').attr('aria-label','Scatter of starting percentile against growth percentile by school');
  const x = d3.scaleLinear([0, 100], [m.l, W - m.r]), y = d3.scaleLinear([0, 100], [H - m.b, m.t]);
  const rr = d3.scaleSqrt([0, d3.max(d, (r) => r.n) || 1], [2, 11]);
  const boxes = [['closing', 0, 50, 50, 100], ['ahead', 50, 100, 50, 100], ['coasting', 50, 100, 0, 50], ['widening', 0, 50, 0, 50]];
  boxes.forEach(([id, x0, x1, y0, y1]) => {
    if (!on && id !== 'closing') return;
    const q = MX.quadOf('growth', id);
    svg.append('rect').attr('x', x(x0)).attr('y', y(y1)).attr('width', x(x1) - x(x0)).attr('height', y(y0) - y(y1)).style('fill', q.color).style('opacity', on ? 0.1 : 0.08);
  });
  svg.append('g').attr('class','grid').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(''));
  svg.append('g').attr('class','axis').attr('transform', 'translate(' + m.l + ',0)').call(d3.axisLeft(y).ticks(5));
  svg.append('g').attr('class','axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).ticks(5));
  svg.append('line').attr('x1', x(50)).attr('x2', x(50)).attr('y1', m.t).attr('y2', H - m.b).style('stroke','var(--cds-chart-reference)').style('stroke-dasharray','4 3');
  svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(50)).attr('y2', y(50)).style('stroke','var(--cds-chart-reference)').style('stroke-dasharray','4 3');
  svg.append('text').attr('x', (m.l + W - m.r)/2).attr('y', H - 6).attr('text-anchor','middle').text('Fall 2025 school percentile (where they started) →');
  svg.append('text').attr('transform', 'translate(12,' + ((m.t + H - m.b)/2) + ') rotate(-90)').attr('text-anchor','middle').text('Growth percentile (50 = typical) →');
  if (on) {
    [['closing', 2, 97, 'start'], ['ahead', 98, 97, 'end'], ['coasting', 98, 4, 'end'], ['widening', 2, 4, 'start']].forEach(([id, xx, yy, anc]) => {
      const q = MX.quadOf('growth', id);
      svg.append('text').attr('x', x(xx)).attr('y', y(yy)).attr('text-anchor', anc).text(q.name).style('fill', q.color).style('font-weight', 600);
    });
  } else svg.append('text').attr('x', x(2)).attr('y', y(96)).text('Closing the gap').style('fill','#2e8b57').style('font-weight', 600);
  const tip = MX.tip(el);
  const sorted = d.slice().sort((a,b) => (a.campus === p.school) - (b.campus === p.school));
  svg.selectAll(null).data(sorted).join('circle').attr('cx', (r) => x(r.pct_fall25)).attr('cy', (r) => y(r.growth_pct)).attr('r', (r) => rr(r.n))
    .style('fill', (r) => on ? MX.quadOf('growth', segOf(r)).color : (r.campus === p.school ? dash.colors[0] : 'var(--cds-chart-muted)'))
    .style('stroke', (r) => r.campus === p.school ? 'var(--color-fg)' : 'none').style('stroke-width', 2)
    .style('opacity', (r) => r.campus === p.school ? 1 : 0.8).style('cursor','pointer')
    .on('mousemove', (ev, r) => tip.show(ev, [r.campus, (on ? MX.quadOf('growth', segOf(r)).name + ' · ' : '') + r.n + ' students', 'Fall 2025 percentile ' + r.pct_fall25 + ' → fall 2026 ' + r.pct, 'Growth percentile ' + r.growth_pct, 'Gained ' + r.gain + ' RIT vs. ' + (r.expected_gain ?? '–') + ' expected']))
    .on('mouseleave', () => tip.hide()).on('click', (ev, r) => MX.selectSchool(r.campus));
  const short = (c) => c.replace(' Elementary','').replace(' Middle School',' MS');
  const labelled = new Set([p.school]);
  if (on) ['closing','ahead','coasting','widening'].forEach((id) => {
    d.filter((r) => segOf(r) === id).sort((a, b) => Math.hypot(b.pct_fall25 - 50, b.growth_pct - 50) - Math.hypot(a.pct_fall25 - 50, a.growth_pct - 50)).slice(0, 2).forEach((r) => labelled.add(r.campus));
  });
  const placed = [];
  svg.selectAll('text').each(function(){ if (!this.closest('.axis')) { try { placed.push(this.getBBox()); } catch (e) {} } });
  const hits = (b) => placed.some((q) => b.x < q.x + q.width && b.x + b.width > q.x && b.y < q.y + q.height && b.y + b.height > q.y);
  d.filter((r) => labelled.has(r.campus)).sort((a, b) => (b.campus === p.school) - (a.campus === p.school)).forEach((r) => {
    const isSel = r.campus === p.school;
    const t = svg.append('text').attr('x', x(r.pct_fall25) + rr(r.n) + 4).attr('y', y(r.growth_pct)).attr('dy','0.35em').text(short(r.campus))
      .style('fill','var(--color-fg)').style('font-weight', isSel ? 700 : 500).style('paint-order','stroke').style('stroke','var(--color-panel)').style('stroke-width', 3);
    let b; try { b = t.node().getBBox(); } catch (e) { return; }
    if (hits(b)) { t.attr('x', x(r.pct_fall25) - rr(r.n) - 4).attr('text-anchor', 'end'); try { b = t.node().getBBox(); } catch (e) { return; } }
    if (hits(b) && !isSel) { t.remove(); return; }
    placed.push(b);
  });
});
dash.draw('growthList', (el) => {
  const p = dash.params(); const list = window.MX.slice(p.grade, p.subject, p.subgroup);
  if (!list) { el.replaceChildren(); return; }
  const d = list.filter((r) => r.growth_pct != null).sort((a,b) => b.growth_pct - a.growth_pct).slice(0, 20);
  window.mxList(el, d, (r) => [String(r.growth_pct), 'growth_pct', window.mxWhere(r, p)]);
});
dash.draw('closingList', (el) => {
  const p = dash.params(); const list = window.MX.slice(p.grade, p.subject, p.subgroup);
  if (!list) { el.replaceChildren(); return; }
  const d = list.filter((r) => r.growth_pct != null && r.pct_fall25 != null && r.pct_fall25 < 50 && r.growth_pct > 50).sort((a,b) => b.growth_pct - a.growth_pct).slice(0, 20);
  window.mxList(el, d, (r) => [r.pct_fall25 + ' → ' + r.pct + ' · growth ' + r.growth_pct, 'growth_pct', window.mxWhere(r, p)]);
});
