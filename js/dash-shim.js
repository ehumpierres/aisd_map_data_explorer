// Minimal standalone stand-in for the dashboard runtime: loads local data files,
// runs calculations and redraws every chart when a control changes.
(function(){
  const files = {scores: 'data/scores.csv', schools: 'data/schools.csv', zips: 'data/zips.json', norms: 'data/norms.csv', zones: 'data/zones.json'};
  const loaded = {}; const calcs = {}; const draws = []; const listeners = [];
  const defaults = {school:'Mathews Elementary', grade:4, subject:'Math', subgroup:'All Students', measure:'rit', topn:'all', compare:'similar', xvar:'pct_low_income', zipvar:'median_income', dotvar:'pct', geo:'zip', analysis:true};
  let params = Object.assign({}, defaults);
  let calcCache = {};
  const dash = window.dash = {
    colors: ['#1d4ed8', '#d97706', '#2e8b57', '#9333ea', '#c0392b', '#0891b2'],
    params: () => Object.assign({}, params),
    setParams(o){ params = Object.assign({}, params, o); calcCache = {}; schedule(); },
    resetParams(){ params = Object.assign({}, defaults); calcCache = {}; schedule(); },
    setLink(id){ try { history.replaceState(null, '', '#' + id); } catch (e) {} schedule(); },
    refresh(){},
    onData(fn){ listeners.push(fn); if (ready) fn(); },
    calc(id, spec){ calcs[id] = spec; },
    loader(){},
    draw(name, fn){ draws.push({name, fn: typeof fn === 'function' ? fn : (fn.update || fn.mount)}); },
    data(id){
      if (files[id]) return loaded[id] ? {status:'ok', data: loaded[id]} : {status:'loading', data: []};
      if (calcs[id]) {
        if (!(id in calcCache)) {
          const c = calcs[id];
          const ins = c.inputs.map((i) => dash.data(i));
          if (ins.some((x) => x.status !== 'ok')) return {status:'loading', data: null};
          calcCache[id] = c.fn(...ins.map((x) => x.data));
        }
        return {status:'ok', data: calcCache[id]};
      }
      return {status:'missing', data: []};
    }
  };
  let ready = false, pending = false;
  function runAll(){
    pending = false;
    listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    draws.forEach((d) => document.querySelectorAll('[data-draw="' + d.name + '"]').forEach((el) => {
      if (el.closest('section[hidden]') && el.closest('section[hidden]').contains(el) && !['schoolSel','subgroupSel'].includes(d.name)) { el.dataset.stale = '1'; return; }
      try { d.fn(el); } catch (e) { console.error(d.name, e); }
    }));
  }
  function schedule(){ if (!ready || pending) return; pending = true; requestAnimationFrame(runAll); }
  window.addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(schedule, 150); });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.mx-tab')) setTimeout(schedule, 0); });
  const clean = (rows) => rows.map((r) => { const o = {}; for (const k in r) o[k] = r[k] === '' ? null : r[k]; return o; });
  window.addEventListener('DOMContentLoaded', () => {
    Promise.all([d3.csv(files.scores), d3.csv(files.schools), d3.json(files.zips), d3.csv(files.norms), d3.json(files.zones)]).then(([s, sc, z, nm, zn]) => {
      loaded.scores = clean(s); loaded.schools = clean(sc); loaded.zips = z; loaded.norms = clean(nm); loaded.zones = zn;
      ready = true; runAll();
    }).catch((e) => { console.error(e); document.body.insertAdjacentHTML('afterbegin', '<p style="color:#c0392b;padding:16px">The data failed to load.</p>'); });
  });
})();
