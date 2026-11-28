dash.draw('mapChart', (el) => {
  const MX = window.MX; const p = dash.params();
  const zs = dash.data('zips'); const sc = MX.schools(); const rows = MX.rows(); const av = dash.data('schoolAvg'); const nq = dash.data('nbhdQuad');
  el.replaceChildren();
  if (zs.status !== 'ok' || !sc || !rows || !zs.data || !zs.data.features) { if (zs.status === 'error') el.append('Map failed to load.'); return; }
  const on = !!p.analysis;
  const segBy = new Map(on && nq.status === 'ok' && nq.data ? nq.data.map((r) => [r.campus, r.segment]) : []);
  const feats = zs.data.features.map((f) => {
    const g = {type:'Feature', properties: f.properties, geometry: {type: f.geometry.type, coordinates: f.geometry.coordinates}};
    if (d3.geoArea(g) > 2*Math.PI) {
      g.geometry.coordinates = g.geometry.type === 'Polygon' ? g.geometry.coordinates.map((r) => r.slice().reverse()) : g.geometry.coordinates.map((poly) => poly.map((r) => r.slice().reverse()));
    }
    return g;
  });
  const fc = {type:'FeatureCollection', features: feats};
  const W = el.clientWidth || 600, H = Math.min(660, Math.max(420, W*0.85));
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role','img').attr('aria-label','Map of Austin ZIP codes with schools as dots');
  const proj = d3.geoMercator().fitExtent([[8, 8], [W - 8, H - 8]], fc);
  const path = d3.geoPath(proj);
  const zv = p.zipvar || 'median_income';
  const zvals = feats.map((f) => f.properties[zv]).filter((v) => v != null);
  const zc = d3.scaleSequential(d3.extent(zvals), d3.interpolateRgb('#eef3ee', '#3d7a52'));
  const tip = MX.tip(el);
  svg.append('g').selectAll('path').data(feats).join('path').attr('d', path)
    .style('fill', (f) => zv === 'none' || f.properties[zv] == null ? 'var(--color-bg)' : zc(f.properties[zv])).style('stroke','var(--color-border-line)').style('stroke-width', 1)
    .on('mousemove', (ev, f) => tip.show(ev, ['ZIP ' + f.properties.zip, 'Median household income ' + MX.fmtMoney(f.properties.median_income), 'Median home value (Census) ' + MX.fmtMoney(f.properties.median_home_value_census), 'Typical home value (Zillow) ' + MX.fmtMoney(f.properties.home_value_zillow)]))
    .on('mouseleave', () => tip.hide());
  const zipSchools = (z) => sc.filter((s) => String(s.zips || s.zip).split(',').map((v) => v.trim()).includes(z) && s.zip !== z).map((s) => s.campus);
  svg.selectAll('path').filter((f) => f && f.properties && zipSchools(f.properties.zip).length)
    .on('mousemove', (ev, f) => tip.show(ev, ['ZIP ' + f.properties.zip, 'Part of the attendance area of ' + zipSchools(f.properties.zip).join(', '), 'Median household income ' + MX.fmtMoney(f.properties.median_income), 'Median home value (Census) ' + MX.fmtMoney(f.properties.median_home_value_census), 'Typical home value (Zillow) ' + MX.fmtMoney(f.properties.home_value_zillow)]));
  const zl = svg.append('g'); const zplaced = [];
  feats.slice().sort((a, b) => path.area(b) - path.area(a)).forEach((f) => {
    const c = path.centroid(f); if (!isFinite(c[0])) return;
    const t = zl.append('text').attr('x', c[0]).attr('y', c[1]).attr('text-anchor','middle').text(f.properties.zip).style('font-size','9px').style('opacity', 0.6).style('pointer-events','none');
    let b; try { b = t.node().getBBox(); } catch (e) { return; }
    if (zplaced.some((q) => b.x < q.x + q.width + 2 && b.x + b.width + 2 > q.x && b.y < q.y + q.height && b.y + b.height > q.y)) { t.remove(); return; }
    zplaced.push(b);
  });
  const dv = p.dotvar || 'pct';
  const slice = new Map(rows.filter((r) => r.grade === +p.grade && r.subject === p.subject && r.subgroup === p.subgroup).map((r) => [r.campus, r]));
  const avgBy = new Map(av.status === 'ok' && av.data ? av.data.map((r) => [r.campus, r.avg_pct]) : []);
  const val = (s) => dv === 'low' ? s.pct_low_income : (dv === 'avg' ? avgBy.get(s.campus) : (slice.get(s.campus) ? slice.get(s.campus)[dv] : null));
  const div = d3.scaleDiverging([0, 50, 100], d3.interpolateRgbBasis(['#c0392b', '#f3f3f3', '#2563eb']));
  const lowc = d3.scaleSequential([0, 100], d3.interpolateRgb('#fde7c8', '#c2410c'));
  const fillOf = (s) => {
    if (on) { const sg = segBy.get(s.campus); return sg ? MX.quadOf('nbhd', sg).color : '#bbb'; }
    const v = val(s); return v == null ? '#bbb' : (dv === 'low' ? lowc(v) : div(v));
  };
  const pts = sc.slice().sort((a,b) => (a.campus === p.school) - (b.campus === p.school));
  svg.append('g').selectAll('circle').data(pts).join('circle')
    .attr('cx', (s) => proj([s.lon, s.lat])[0]).attr('cy', (s) => proj([s.lon, s.lat])[1])
    .attr('r', (s) => s.campus === p.school ? 9 : (s.level === 'Middle' ? 7 : 5.5))
    .style('fill', fillOf)
    .style('stroke', (s) => s.campus === p.school ? 'var(--color-fg)' : '#555').style('stroke-width', (s) => s.campus === p.school ? 3 : 0.75).style('cursor','pointer')
    .on('mousemove', (ev, s) => { const r = slice.get(s.campus); const sg = segBy.get(s.campus); tip.show(ev, [s.campus, s.level + ', grades ' + s.grades + ' · ZIP ' + s.zip, 'Low-income students ' + (s.pct_low_income != null ? Math.round(s.pct_low_income) + '%' : '–') + (s.estimated ? ' (estimate)' : ''),
        r ? 'Grade ' + p.grade + ' ' + p.subject + ': percentile ' + (r.pct ?? '–') + ', growth ' + (r.growth_pct ?? '–') : 'No grade ' + p.grade + ' ' + p.subject + ' result', 'Average percentile across grades ' + (avgBy.get(s.campus) ?? '–')].concat(sg ? [MX.quadOf('nbhd', sg).name] : [])); })
    .on('mouseleave', () => tip.hide()).on('click', (ev, s) => MX.selectSchool(s.campus));
  const me = sc.find((s) => s.campus === p.school);
  if (me) { const pt = proj([me.lon, me.lat]); svg.append('text').attr('class', 'mx-sel-label').attr('x', pt[0] + 12).attr('y', pt[1]).attr('dy','0.35em').text(me.campus.replace(' Elementary','').replace(' Middle School',' MS')).style('fill','var(--color-fg)').style('font-weight',700).style('paint-order','stroke').style('stroke','var(--color-bg)').style('stroke-width',3);
    try { const lb = svg.select('.mx-sel-label').node().getBBox(); zl.selectAll('text').each(function(){ const b = this.getBBox(); if (b.x < lb.x + lb.width && b.x + b.width > lb.x && b.y < lb.y + lb.height && b.y + b.height > lb.y) this.remove(); }); } catch (e) {} }
});
