// Student-level view: where a school's average student sits nationally, and the spread of its scores
window.MX = window.MX || {};
window.MX.ncdf = function(z){
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp(-z * z / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
};

window.MX.ord = (n) => { const v = Math.round(Number(n)); const m100 = v % 100, m10 = v % 10; return v + ((m100 >= 11 && m100 <= 13) ? 'th' : m10 === 1 ? 'st' : m10 === 2 ? 'nd' : m10 === 3 ? 'rd' : 'th'); };

dash.calc('distribution', {
  inputs: ['scores', 'norms'],
  title: 'Average student vs. national students',
  description: 'For the selected school and group, each grade and subject: average RIT and its spread (standard deviation) from the MAP report, NWEA 2025 fall student norms (national mean and SD), the national percentile of a student scoring the school average, an estimate of the average student percentile (assumes scores within the school follow a bell curve), and the estimated share of students above the national average.',
  fn: (scores, norms) => {
    const p = dash.params();
    const phi = (z) => { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989422804014327 * Math.exp(-z * z / 2); const q = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return z > 0 ? 1 - q : q; };
    const nm = new Map(norms.map((n) => [n.subject + '|' + Number(n.grade), n]));
    return scores.filter((r) => r.campus === p.school && r.subgroup === p.subgroup && r.rit !== null && r.rit !== '' && r.rit_sd !== null && r.rit_sd !== '')
      .map((r) => {
        const n = nm.get(r.subject + '|' + Number(r.grade)); if (!n) return null;
        const m = Number(r.rit), s = Number(r.rit_sd), mu = Number(n.student_mean), sd = Number(n.student_sd);
        return {subject: r.subject, grade: Number(r.grade), students: Number(r.n), avg_rit: m, rit_sd: s, school_pct: r.pct === null || r.pct === '' ? null : Number(r.pct),
          national_mean: mu, national_sd: sd,
          avg_student_pct: Math.round(phi((m - mu) / sd) * 100),
          est_mean_student_pct: Math.round(phi((m - mu) / Math.sqrt(sd * sd + s * s)) * 100),
          est_share_above_national_avg: Math.round(phi((m - mu) / s) * 100)};
      }).filter(Boolean).sort((a, b) => a.subject.localeCompare(b.subject) || a.grade - b.grade);
  }
});

const mxDistRow = () => { const d = dash.data('distribution'); const p = dash.params(); if (d.status !== 'ok') return null; return d.data.find((r) => r.subject === p.subject && r.grade === Number(p.grade)) || null; };

dash.draw('distSummary', (el) => {
  const p = dash.params(); const r = mxDistRow(); el.replaceChildren();
  if (!r) { el.append('No result for ' + p.school + ' in grade ' + p.grade + ' ' + p.subject + ' for this student group. Pick another grade or subject above.'); return; }
  const w = 'subject=' + r.subject + '&grade=' + r.grade;
  const b = (txt, field) => { const s = document.createElement('b'); s.textContent = txt; s.setAttribute('data-source', 'distribution'); s.setAttribute('data-field', field); s.setAttribute('data-where', w); return s; };
  const src = (window.MX.rows() || []).find((x) => x.campus === p.school && x.grade === r.grade && x.subject === r.subject && x.subgroup === p.subgroup);
  const nPart = [];
  if (src && src.n != null) { const nb = document.createElement('b'); nb.textContent = String(src.n); nb.setAttribute('data-source', 'scores'); nb.setAttribute('data-field', 'n');
    nb.setAttribute('data-where', 'campus=' + encodeURIComponent(p.school) + '&subgroup=' + encodeURIComponent(p.subgroup) + '&subject=' + r.subject + '&grade=' + r.grade);
    nPart.push(' (', nb, ' tested)'); }
  el.append('In grade ' + r.grade + ' ' + r.subject + ', ' + p.school + ' students', ...nPart, ' average ', b(String(r.avg_rit), 'avg_rit'), ' RIT, with a spread of ', b(String(r.rit_sd), 'rit_sd'),
    ' points. A student scoring that average sits at the ', b(window.MX.ord(r.avg_student_pct), 'avg_student_pct'), ' percentile of students nationally (the school percentile, which compares schools, is ',
    b(r.school_pct == null ? 'not reported' : window.MX.ord(r.school_pct), 'school_pct'), '). About ', b(r.est_share_above_national_avg + '%', 'est_share_above_national_avg'), ' of these students score above the national average student.');
});

dash.draw('distCards', (el) => {
  const r = mxDistRow(); el.replaceChildren(); if (!r) return;
  const w = 'subject=' + r.subject + '&grade=' + r.grade;
  [['Average RIT', String(r.avg_rit), 'avg_rit', '#1d4ed8', 'National average student: ' + r.national_mean],
   ['Average student, national percentile', window.MX.ord(r.avg_student_pct), 'avg_student_pct', '#2e8b57', 'Where a student at the school average ranks among students'],
   ['School percentile', r.school_pct == null ? '–' : window.MX.ord(r.school_pct), 'school_pct', '#7c3aed', 'Where the school average ranks among schools'],
   ['Above the national average', r.est_share_above_national_avg + '%', 'est_share_above_national_avg', '#0e7490', 'Estimated share of students']
  ].forEach(([lab, val, field, col, sub]) => {
    const c = document.createElement('div'); c.className = 'mx-card'; c.style.setProperty('--accent', col);
    const a = document.createElement('span'); a.className = 'mx-muted'; a.textContent = lab;
    const v = document.createElement('span'); v.className = 'mx-big'; v.textContent = val; v.setAttribute('data-source', 'distribution'); v.setAttribute('data-field', field); v.setAttribute('data-where', w);
    const s = document.createElement('span'); s.className = 'mx-muted'; s.textContent = sub;
    c.append(a, v, s); el.appendChild(c);
  });
});

dash.draw('distChart', (el) => {
  const MX = window.MX; const p = dash.params(); const r = mxDistRow(); el.replaceChildren();
  if (!r) return;
  const W = el.clientWidth || 600, H = 300, m = {l: 16, r: 16, t: 28, b: 40};
  const lo = Math.min(r.national_mean - 3.2 * r.national_sd, r.avg_rit - 3.2 * r.rit_sd), hi = Math.max(r.national_mean + 3.2 * r.national_sd, r.avg_rit + 3.2 * r.rit_sd);
  const x = d3.scaleLinear([lo, hi], [m.l, W - m.r]);
  const pdf = (v, mu, s) => Math.exp(-0.5 * ((v - mu) / s) ** 2) / (s * Math.sqrt(2 * Math.PI));
  const xs = d3.range(lo, hi, (hi - lo) / 240);
  const ymax = Math.max(pdf(r.avg_rit, r.avg_rit, r.rit_sd), pdf(r.national_mean, r.national_mean, r.national_sd)) * 1.12;
  const y = d3.scaleLinear([0, ymax], [H - m.b, m.t]);
  const svg = d3.select(el).append('svg').attr('viewBox', '0 0 ' + W + ' ' + H).attr('height', H).attr('role', 'img')
    .attr('aria-label', 'Bell curves comparing the spread of RIT scores at ' + p.school + ' with students nationally');
  const fit = (t) => { try { const b = t.node().getBBox(); if (b.x + b.width > W - m.r) { t.attr('text-anchor', 'end').attr('x', W - m.r); t.selectAll('tspan').attr('x', W - m.r); } else if (b.x < m.l) { t.attr('text-anchor', 'start').attr('x', m.l); t.selectAll('tspan').attr('x', m.l); } } catch (e) {} };
  const area = (mu, s) => d3.area().x((v) => x(v)).y0(H - m.b).y1((v) => y(pdf(v, mu, s)))(xs);
  const line = (mu, s) => d3.line().x((v) => x(v)).y((v) => y(pdf(v, mu, s)))(xs);
  svg.append('g').attr('class', 'axis').attr('transform', 'translate(0,' + (H - m.b) + ')').call(d3.axisBottom(x).ticks(Math.max(3, Math.floor(W / 90))));
  svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 6).attr('text-anchor', 'middle').text('RIT score →');
  svg.append('path').attr('d', area(r.national_mean, r.national_sd)).style('fill', '#9aa4b2').style('opacity', 0.25);
  svg.append('path').attr('d', line(r.national_mean, r.national_sd)).style('fill', 'none').style('stroke', '#7b8594').style('stroke-width', 2).style('stroke-dasharray', '5 4');
  // Fade the school curve away from its average: the bell shape is an assumption, least reliable in the tails.
  const defs = svg.append('defs');
  const fade = (id, maxOp) => {
    const g = defs.append('linearGradient').attr('id', id).attr('gradientUnits', 'userSpaceOnUse').attr('x1', x(lo)).attr('x2', x(hi)).attr('y1', 0).attr('y2', 0);
    const pos = (v) => Math.max(0, Math.min(1, (v - lo) / (hi - lo)));
    [[r.avg_rit - 2.5 * r.rit_sd, 0.12], [r.avg_rit - r.rit_sd, 1], [r.avg_rit + r.rit_sd, 1], [r.avg_rit + 2.5 * r.rit_sd, 0.12]]
      .forEach(([v, o]) => g.append('stop').attr('offset', pos(v)).attr('stop-color', '#1d4ed8').attr('stop-opacity', o * maxOp));
  };
  const gid = 'mxfade' + Math.random().toString(36).slice(2, 8);
  fade(gid + 'a', 0.24); fade(gid + 'l', 1);
  svg.append('path').attr('d', area(r.avg_rit, r.rit_sd)).style('fill', 'url(#' + gid + 'a)');
  svg.append('path').attr('d', line(r.avg_rit, r.rit_sd)).style('fill', 'none').style('stroke', 'url(#' + gid + 'l)').style('stroke-width', 2.5);
  // Label the curve itself and its least certain tail
  const peakY = y(pdf(r.avg_rit, r.avg_rit, r.rit_sd));
  const tailV = r.avg_rit >= r.national_mean ? r.avg_rit + 2 * r.rit_sd : r.avg_rit - 2 * r.rit_sd;
  const tailOk = tailV > lo && tailV < hi;
  const lab = svg.append('text').attr('x', x(r.avg_rit + (r.avg_rit >= r.national_mean ? 0.9 : -0.9) * r.rit_sd)).attr('y', Math.max(m.t + 34, peakY + 30))
    .attr('text-anchor', r.avg_rit >= r.national_mean ? 'start' : 'end').style('fill', '#1d4ed8').style('font-size', '12px').style('font-weight', 600)
    .style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3);
  lab.append('tspan').text('Estimated spread at this school');
  lab.append('tspan').attr('x', lab.attr('x')).attr('dy', '1.2em').style('font-weight', 400).text('(a bell shape based on the tested');
  lab.append('tspan').attr('x', lab.attr('x')).attr('dy', '1.2em').style('font-weight', 400).text('students\' average and standard deviation)');
  fit(lab);
  if (tailOk) svg.append('text').attr('x', x(tailV)).attr('y', y(pdf(tailV, r.avg_rit, r.rit_sd)) - 8).attr('text-anchor', 'middle')
    .text('faded: least certain').style('fill', '#1d4ed8').style('opacity', 0.75).style('font-size', '11px').style('font-style', 'italic')
    .style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3).call(fit);
  const vline = (v, col, label, anchor, dy) => {
    svg.append('line').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t - 4).attr('y2', H - m.b).style('stroke', col).style('stroke-width', 2);
    fit(svg.append('text').attr('x', x(v) + (anchor === 'start' ? 6 : -6)).attr('y', m.t + dy).attr('text-anchor', anchor).text(label).style('fill', col).style('font-weight', 700)
      .style('paint-order', 'stroke').style('stroke', 'var(--color-panel)').style('stroke-width', 3));
  };
  const right = r.avg_rit >= r.national_mean;
  vline(r.national_mean, '#5f6673', 'National average ' + r.national_mean, right ? 'end' : 'start', 0);
  vline(r.avg_rit, '#1d4ed8', 'School average ' + r.avg_rit + ' (' + window.MX.ord(r.avg_student_pct) + ' percentile)', right ? 'start' : 'end', 16);
  const tip = MX.tip(el);
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
    .on('mousemove', (ev) => {
      const v = x.invert(d3.pointer(ev)[0]);
      const nat = Math.round(MX.ncdf((v - r.national_mean) / r.national_sd) * 100), sch = Math.round(MX.ncdf((v - r.avg_rit) / r.rit_sd) * 100);
      const far = Math.abs(v - r.avg_rit) > r.rit_sd;
      tip.show(ev, ['RIT ' + Math.round(v), 'National percentile of this score: ' + window.MX.ord(nat), 'Share of ' + p.school + ' students below it: about ' + sch + '% (estimate)'].concat(far ? ['Far from the school average, so this share is a rough guess: the real shape of scores here is unknown'] : []));
    }).on('mouseleave', () => tip.hide());
});

dash.draw('distTable', (el) => {
  const p = dash.params(); const d = dash.data('distribution'); el.replaceChildren();
  if (d.status !== 'ok') return;
  const rows = d.data.filter((r) => r.subject === p.subject);
  if (!rows.length) return;
  const t = document.createElement('table'); t.className = 'mx-dtable'; t.setAttribute('data-source', 'distribution'); t.setAttribute('data-row-key', 'subject,grade');
  const cols = [['grade', 'Grade'], ['avg_rit', 'Average RIT'], ['rit_sd', 'Spread (SD)'], ['avg_student_pct', 'Average student, national percentile'], ['est_mean_student_pct', 'Average of student percentiles (est.)'], ['school_pct', 'School percentile'], ['est_share_above_national_avg', 'Above national average (est.)']];
  const hr = document.createElement('tr'); cols.forEach(([f, lab]) => { const th = document.createElement('th'); th.textContent = lab; th.setAttribute('data-field', f); hr.appendChild(th); });
  const th = document.createElement('thead'); th.appendChild(hr); t.appendChild(th);
  const tb = document.createElement('tbody');
  rows.forEach((r) => {
    const tr = document.createElement('tr'); tr.setAttribute('data-key', r.subject + ',' + r.grade); if (r.grade === Number(p.grade)) tr.className = 'sel';
    cols.forEach(([f]) => { const td = document.createElement('td'); const v = r[f];
      td.textContent = v == null ? '–' : (f.endsWith('pct') ? window.MX.ord(v) : (f.startsWith('est_share') ? v + '%' : String(v))); tr.appendChild(td); });
    tr.style.cursor = 'pointer'; tr.onclick = () => dash.setParams({grade: r.grade});
    tb.appendChild(tr);
  });
  t.appendChild(tb); el.appendChild(t);
});
