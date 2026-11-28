window.MX.ZONEVAR = {median_income:'zone_median_income', median_home_value_census:'zone_median_home_value', pct_bachelors:'zone_pct_bachelors'};
window.MX.SHADE = {median_income:'median household income', median_home_value_census:'median home value (Census)', home_value_zillow:'typical home value (Zillow)', pct_bachelors:'adults with a bachelor\'s degree'};
dash.draw('mapChart', (el) => {
  const MX = window.MX; const p = dash.params();
  const zoneMode = p.geo === 'zone';
  const src = dash.data(zoneMode ? 'zones' : 'zips'); const sc = MX.schools(); const rows = MX.rows(); const av = dash.data('schoolAvg'); const nq = dash.data('nbhdQuad');
  el.replaceChildren();
  if (src.status !== 'ok' || !sc || !rows || !src.data || !src.data.features) { if (src.status === 'error') el.append('Map failed to load.'); return; }
  const on = !!p.analysis;
  const segBy = new Map(on && nq.status === 'ok' && nq.data ? nq.data.map((r) => [r.campus, r.segment]) : []);
  const selS = MX.school(p.school); const zLevel = selS ? selS.level : 'Elementary';
  const fix = (f) => {
    const g = {type:'Feature', properties: f.properties, geometry: {type: f.geometry.type, coordinates: f.geometry.coordinates}};
    if (d3.geoArea(g) > 2*Math.PI) {
      g.geometry.coordinates = g.geometry.type === 'Polygon' ? g.geometry.coordinates.map((r) => r.slice().reverse()) : g.geometry.coordinates.map((poly) => poly.map((r) => r.slice().reverse()));
    }
    return g;
  };
  const feats = src.data.features.filter((f) => !zoneMode || f.properties.level === zLevel).map(fix);
  const fc = {type:'FeatureCollection', features: feats};
  const W = el.clientWidth || 600, H = Math.min(660, Math.max(420, W*0.85));
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role','img').attr('aria-label', zoneMode ? 'Map of AISD ' + zLevel.toLowerCase() + ' school attendance zones with schools as dots' : 'Map of Austin ZIP codes with schools as dots');
  const proj = d3.geoMercator().fitExtent([[8, 8], [W - 8, H - 8]], fc);
  const path = d3.geoPath(proj);
  const zsel = p.zipvar || 'median_income';
  const zv = zoneMode ? (MX.ZONEVAR[zsel] || null) : (zsel === 'none' ? null : zsel);
  const zvals = zv ? feats.map((f) => f.properties[zv]).filter((v) => v != null) : [];
  const zc = d3.scaleSequential(zvals.length ? d3.extent(zvals) : [0, 1], d3.interpolateRgb('#eef3ee', '#3d7a52'));
  const pctFmt = (v) => v == null ? '–' : Math.round(v) + '%';
  const tip = MX.tip(el);
  const zipLines = (pr) => ['Median household income ' + MX.fmtMoney(pr.median_income), 'Median home value (Census) ' + MX.fmtMoney(pr.median_home_value_census), 'Typical home value (Zillow) ' + MX.fmtMoney(pr.home_value_zillow), 'Adults with a bachelor\'s degree ' + pctFmt(pr.pct_bachelors)];
  const zoneLines = (pr) => ['Median household income ' + MX.fmtMoney(pr.zone_median_income), 'Median home value (Census) ' + MX.fmtMoney(pr.zone_median_home_value), 'Adults with a bachelor\'s degree ' + pctFmt(pr.zone_pct_bachelors), 'Estimated from Census block groups, 2020-2024'];
  const zipSchools = (z) => sc.filter((s) => String(s.zips || s.zip).split(',').map((v) => v.trim()).includes(z) && s.zip !== z).map((s) => s.campus);
  svg.append('g').selectAll('path').data(feats).join('path').attr('d', path)
    .style('fill', (f) => !zv || f.properties[zv] == null ? 'var(--color-bg)' : zc(f.properties[zv])).style('stroke', zoneMode ? 'var(--color-panel)' : 'var(--color-border-line)').style('stroke-width', zoneMode ? 1.2 : 1)
    .style('cursor', zoneMode ? 'pointer' : null)
    .on('mousemove', (ev, f) => { const pr = f.properties;
      if (zoneMode) tip.show(ev, [pr.campuses + ' attendance zone'].concat(zoneLines(pr)));
      else { const zs = zipSchools(pr.zip); tip.show(ev, ['ZIP ' + pr.zip].concat(zs.length ? ['Part of the attendance area of ' + zs.join(', ')] : []).concat(zipLines(pr))); } })
    .on('mouseleave', () => tip.hide())
    .on('click', (ev, f) => { if (zoneMode && f.properties.campus) MX.selectSchool(f.properties.campus); });
  const short = (c) => String(c).replace(' Elementary','').replace(' Primary','').replace(/ EL$/,'').replace(' Middle School',' MS');
  const zl = svg.append('g'); const zplaced = [];
  feats.slice().sort((a, b) => path.area(b) - path.area(a)).forEach((f) => {
    const c = path.centroid(f); if (!isFinite(c[0])) return;
    const t = zl.append('text').attr('x', c[0]).attr('y', c[1]).attr('text-anchor','middle').text(zoneMode ? short(f.properties.campus) : f.properties.zip).style('font-size','9px').style('opacity', 0.6).style('pointer-events','none');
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
  const pts = sc.filter((s) => !zoneMode || s.level === zLevel).sort((a,b) => (a.campus === p.school) - (b.campus === p.school));
  svg.append('g').selectAll('circle').data(pts).join('circle')
    .attr('cx', (s) => proj([s.lon, s.lat])[0]).attr('cy', (s) => proj([s.lon, s.lat])[1])
    .attr('r', (s) => s.campus === p.school ? 9 : (s.level === 'Middle' ? 7 : 5.5))
    .style('fill', fillOf)
    .style('stroke', (s) => s.campus === p.school ? 'var(--color-fg)' : '#555').style('stroke-width', (s) => s.campus === p.school ? 3 : 0.75).style('cursor','pointer')
    .on('mousemove', (ev, s) => { const r = slice.get(s.campus); const sg = segBy.get(s.campus); tip.show(ev, [s.campus, s.level + ', grades ' + s.grades + ' · ZIP ' + s.zip + (zoneMode && s.level === zLevel && s.zone_median_income != null ? ' · zone income ' + MX.fmtMoney(s.zone_median_income) : ''), 'Low-income students ' + (s.pct_low_income != null ? Math.round(s.pct_low_income) + '%' : '–') + (s.estimated ? ' (estimate)' : ''),
        r ? 'Grade ' + p.grade + ' ' + p.subject + ': percentile ' + (r.pct ?? '–') + ', growth ' + (r.growth_pct ?? '–') : 'No grade ' + p.grade + ' ' + p.subject + ' result', 'Average percentile across grades ' + (avgBy.get(s.campus) ?? '–')].concat(sg ? [MX.quadOf('nbhd', sg).name] : [])); })
    .on('mouseleave', () => tip.hide()).on('click', (ev, s) => MX.selectSchool(s.campus));
  const me = sc.find((s) => s.campus === p.school);
  if (me) { const pt = proj([me.lon, me.lat]); svg.append('text').attr('class', 'mx-sel-label').attr('x', pt[0] + 12).attr('y', pt[1]).attr('dy','0.35em').text(me.campus.replace(' Elementary','').replace(' Middle School',' MS')).style('fill','var(--color-fg)').style('font-weight',700).style('paint-order','stroke').style('stroke','var(--color-bg)').style('stroke-width',3);
    try { const lb = svg.select('.mx-sel-label').node().getBBox(); zl.selectAll('text').each(function(){ const b = this.getBBox(); if (b.x < lb.x + lb.width && b.x + b.width > lb.x && b.y < lb.y + lb.height && b.y + b.height > lb.y) this.remove(); }); } catch (e) {} }
});
