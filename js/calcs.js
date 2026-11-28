// calcs
dash.calc('schoolAvg', {
  inputs: ['scores'],
  title: 'Average school percentile across grades',
  description: 'For each school: the simple average of its fall 2026 school percentiles across the grades it tested, for the selected subject and student group, and its rank among schools at the same level.',
  fn: (scores) => {
    const p = dash.params();
    const subject = p.subject || 'Math', subgroup = p.subgroup || 'All Students';
    const g = new Map();
    scores.forEach((r) => {
      if (r.subject !== subject || r.subgroup !== subgroup) return;
      const v = Number(r.pct); if (r.pct === null || r.pct === '' || isNaN(v)) return;
      const k = r.campus; if (!g.has(k)) g.set(k, {campus:k, level:r.level, sum:0, n:0});
      const o = g.get(k); o.sum += v; o.n += 1;
    });
    const rows = [...g.values()].map((o) => ({campus:o.campus, level:o.level, avg_pct: Math.round(o.sum/o.n*10)/10, grades_counted:o.n}));
    ['Elementary','Middle'].forEach((lv) => {
      const list = rows.filter((r) => r.level === lv).sort((a,b) => b.avg_pct - a.avg_pct);
      list.forEach((r) => { r.rank_in_level = list.findIndex((x) => x.avg_pct === r.avg_pct) + 1; r.schools_in_level = list.length; });
    });
    return rows;
  }
});

dash.calc('trend', {
  inputs: ['schoolAvg', 'schools'],
  title: 'Score vs. neighborhood measure, with straight-line trend',
  description: 'Average school percentile (selected subject and group) against the chosen neighborhood measure, for schools at the selected school\'s level. Expected is the least-squares line; difference is actual minus expected.',
  fn: (avgRows, schools) => {
    const p = dash.params();
    const xvar = p.xvar || 'pct_low_income';
    const sel = schools.find((s) => s.campus === p.school);
    const level = sel ? sel.level : 'Elementary';
    const sm = new Map(schools.map((s) => [s.campus, s]));
    const pts = avgRows.filter((r) => r.level === level && sm.has(r.campus) && sm.get(r.campus)[xvar] !== null && sm.get(r.campus)[xvar] !== '' && !isNaN(Number(sm.get(r.campus)[xvar])))
      .map((r) => ({campus:r.campus, x:Number(sm.get(r.campus)[xvar]), avg_pct:r.avg_pct, estimated: String(sm.get(r.campus).low_income_source||'').startsWith('Estimate') && xvar === 'pct_low_income'}));
    const n = pts.length; if (n < 3) return [];
    const mx = pts.reduce((a,b) => a + b.x, 0)/n, my = pts.reduce((a,b) => a + b.avg_pct, 0)/n;
    let sxy = 0, sxx = 0; pts.forEach((q) => { sxy += (q.x-mx)*(q.avg_pct-my); sxx += (q.x-mx)*(q.x-mx); });
    const slope = sxy/sxx, icpt = my - slope*mx;
    return pts.map((q) => { const e = icpt + slope*q.x; return {...q, expected: Math.round(e*10)/10, difference: Math.round((q.avg_pct - e)*10)/10}; });
  }
});

dash.calc('fitStats', {
  inputs: ['trend'],
  title: 'Strength of the link',
  description: 'Pearson correlation between the neighborhood measure and average school percentile, R squared, and the selected school\'s distance from the trend line.',
  fn: (trend) => {
    const n = trend.length; if (n < 3) return [];
    const mx = trend.reduce((a,b) => a + b.x, 0)/n, my = trend.reduce((a,b) => a + b.avg_pct, 0)/n;
    let sxy = 0, sxx = 0, syy = 0; trend.forEach((q) => { sxy += (q.x-mx)*(q.avg_pct-my); sxx += (q.x-mx)**2; syy += (q.avg_pct-my)**2; });
    const r = sxy/Math.sqrt(sxx*syy);
    const sel = trend.find((q) => q.campus === dash.params().school);
    return [
      {stat:'r', value: Math.round(r*100)/100},
      {stat:'r_squared', value: Math.round(r*r*100)},
      {stat:'schools', value: n},
      {stat:'selected_difference', value: sel ? sel.difference : null}
    ];
  }
});

dash.calc('contextMedians', {
  inputs: ['schools'],
  title: 'AISD medians for school context measures',
  description: 'For elementary and middle schools separately: the median across AISD schools of each attendance-zone and Texas Education Agency measure shown in the school profile.',
  fn: (schools) => {
    const fields = ['zone_median_income','zone_median_home_value','zone_pct_bachelors','pct_el','chronic_abs','teacher_avg_exp','pct_teachers_0_5'];
    const med = (a) => { const s = a.slice().sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null; };
    const out = [];
    ['Elementary','Middle'].forEach((level) => fields.forEach((measure) => {
      const v = schools.filter((s) => s.level === level && s[measure] !== null && s[measure] !== '' && !isNaN(Number(s[measure]))).map((s) => Number(s[measure]));
      const m = med(v);
      out.push({level, measure, median: m == null ? null : Math.round(m * 10) / 10, schools: v.length});
    }));
    return out;
  }
});
