/* Oposicions A1 · temari, tests i repàs espaiat. Tot el progrés es desa al navegador (localStorage). */
(() => {
  'use strict';

  // ---------- Configuració ----------
  const REPO = 'Isaacmoyaa/oposicions-a1';
  const BRANCH = 'main';
  const NBLOCS = 10;
  const MESOS = ['gener', 'febrer', 'març', 'abril', 'abril', 'maig', 'juny', 'juny', 'juliol', 'juliol'];
  const INTERVALS = [0, 1, 3, 7, 15, 30]; // dies d'espera per a cada caixa (1–5) del repàs espaiat
  const MIXT_N = 20;
  const STORE_KEY = 'opo-a1-v1';

  // ---------- Utilitats ----------
  const $ = (s, el = document) => el.querySelector(s);
  const app = $('#app');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const normChar = c => (c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()[0] || c);
  const norm = s => Array.from(s, normChar).join('');
  const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const today = () => dayStr(new Date());
  const dayStr = d => { const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); };
  const addDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return dayStr(d); };
  const fmtDate = iso => new Date(iso).toLocaleDateString('ca-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  const fmtNum = n => (Math.round(n * 100) / 100).toLocaleString('ca-ES');
  const inline = s => marked.parseInline(s || '');
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- Estat desat ----------
  function load() {
    try { return Object.assign({ attempts: [], studied: {}, cards: {}, learned: 0 }, JSON.parse(localStorage.getItem(STORE_KEY) || '{}')); }
    catch { return { attempts: [], studied: {}, cards: {}, learned: 0 }; }
  }
  let state = load();
  const save = () => { localStorage.setItem(STORE_KEY, JSON.stringify(state)); updateBadge(); };

  // ---------- Contingut ----------
  const docs = {}; // id -> { id, md, title, short, body, test }
  async function loadAll() {
    const ids = ['pla', ...Array.from({ length: NBLOCS }, (_, i) => String(i + 1))];
    await Promise.all(ids.map(async id => {
      const file = id === 'pla' ? 'pla' : 'bloc' + id;
      const r = await fetch(`contingut/${file}.md`, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`No s'ha pogut carregar ${file}.md`);
      const md = await r.text();
      docs[id] = parseDoc(id, md);
    }));
  }

  function parseDoc(id, md) {
    const lines = md.replace(/\r/g, '').split('\n');
    const title = (lines[0] || '').replace(/^#\s+/, '').trim();
    const short = title.replace(/^Bloc\s+\d+\s*·\s*/, '').replace(/:\s*resums i test\s*$/i, '');
    const iTest = lines.findIndex(l => /^##\s+Test/i.test(l));
    const iSol = lines.findIndex(l => /^##\s+Solucions/i.test(l));
    let body = md, test = null;
    if (iTest > 0 && iSol > iTest) {
      body = lines.slice(0, iTest).join('\n');
      test = parseTest(id, lines.slice(iTest, iSol), lines.slice(iSol));
    }
    return { id, md, title, short, body, test };
  }

  function splitInlineOptions(t) {
    const pos = []; let from = 0;
    for (const L of 'abcd') {
      const re = new RegExp('(^|\\s)' + L + '\\)\\s', 'g'); re.lastIndex = from;
      const m = re.exec(t); if (!m) return null;
      pos.push({ start: m.index + m[1].length, end: m.index + m[0].length }); from = m.index + m[0].length;
    }
    const text = t.slice(0, pos[0].start).trim();
    const opts = pos.map((p, k) => t.slice(p.end, k < 3 ? pos[k + 1].start : undefined).trim());
    return { text, opts };
  }

  function parseTest(blocId, tLines, sLines) {
    const heading = tLines[0].replace(/^##\s+/, '');
    const qs = []; const intro = []; let cur = null;
    for (const l of tLines.slice(1)) {
      let m;
      if ((m = l.match(/^(\d+)\.\s+(.*)$/))) { cur = { n: +m[1], text: m[2], opts: [] }; qs.push(cur); continue; }
      if (cur && (m = l.match(/^\s*-\s*([a-d])\)\s*(.*)$/))) { cur.opts.push(m[2].trim()); continue; }
      if (!l.trim()) continue;
      if (cur && cur.opts.length === 0) cur.text += '\n' + l.trim();
      else if (!cur) intro.push(l);
    }
    for (const q of qs) {
      if (q.opts.length === 0) { const s = splitInlineOptions(q.text); if (s) { q.text = s.text; q.opts = s.opts; } }
    }
    const sol = {}; const outro = [];
    for (const l of sLines.slice(1)) {
      const m = l.match(/^\|\s*(\d+)\s*\|\s*([a-d])\s*\|\s*(.*?)\s*\|\s*$/i);
      if (m) { sol[+m[1]] = { ans: m[2].toLowerCase(), why: m[3] }; continue; }
      if (/^\|/.test(l)) continue;
      outro.push(l);
    }
    const questions = qs.filter(q => q.opts.length === 4 && sol[q.n]).map(q => ({
      id: `${blocId}-${q.n}`, bloc: blocId, n: q.n, text: q.text, opts: q.opts,
      ans: 'abcd'.indexOf(sol[q.n].ans), why: sol[q.n].why
    }));
    return { heading, intro: intro.join('\n'), outro: outro.join('\n').trim(), questions };
  }

  const allQuestions = () => Object.values(docs).flatMap(d => d.test ? d.test.questions : []);
  const qById = id => { const [b] = id.split('-'); return docs[b] && docs[b].test && docs[b].test.questions.find(q => q.id === id); };

  // ---------- Renderització de markdown ----------
  function renderMd(md, el) {
    el.innerHTML = marked.parse(md);
    const seen = {};
    el.querySelectorAll('h2, h3').forEach(h => {
      let s = slug(h.textContent) || 'seccio'; if (seen[s]) s += '-' + (++seen[s]); else seen[s] = 1; h.id = s;
    });
    // Marques "comprova-ho": cal conservar-les i fer-les visibles
    el.querySelectorAll('em').forEach(e => { if (/comprova/i.test(e.textContent)) e.classList.add('comprova'); });
    el.querySelectorAll('p, li, td').forEach(p => {
      if (/\bcomprova(-ho|\b)(?!r)/i.test(p.textContent) && !p.querySelector('.comprova') && !p.querySelector('p, li')) p.classList.add('has-comprova');
    });
    el.querySelectorAll('table').forEach(t => t.setAttribute('tabindex', '0'));
    return el;
  }

  // ---------- Navegació ----------
  function buildNav() {
    $('#blocNav').innerHTML = Array.from({ length: NBLOCS }, (_, i) => {
      const id = String(i + 1); const d = docs[id];
      const tick = state.studied[id] ? ' ✓' : '';
      return `<a class="bloc-link" href="#/bloc/${id}" data-nav="bloc-${id}">${id}. ${esc(d.short)}${tick}<br><small>${MESOS[i]}</small></a>`;
    }).join('');
    $('#historyLink').href = `https://github.com/${REPO}/commits/${BRANCH}`;
  }
  function setActive(key) {
    document.querySelectorAll('.sidebar a').forEach(a => a.classList.toggle('active', a.dataset.nav === key));
    $('#sidebar').classList.remove('open');
  }
  function dueCards() { const t = today(); return Object.entries(state.cards).filter(([, c]) => c.due <= t).map(([id]) => id).filter(qById); }
  function updateBadge() { const n = dueCards().length; const b = $('#dueBadge'); b.hidden = !n; b.textContent = n; }

  // ---------- Vistes ----------
  function bestFor(id) {
    const a = state.attempts.filter(x => x.test === id);
    if (!a.length) return null;
    return { best: a.reduce((m, x) => Math.max(m, x.net / x.n), -1), last: a[a.length - 1], count: a.length };
  }

  function planMonthHint() {
    const d = new Date(); const y = d.getFullYear(), m = d.getMonth() + 1;
    if (y < 2027) return 'Arrencada (desembre 2026): fes l\'examen de juny de 2026 (871) en 4 hores i corregeix-lo per saber per on començar.';
    if (y > 2027 || m >= 10) return 'Període d\'examen. Repassa la llibreta d\'errors i els resums.';
    const map = { 1: [1], 2: [2], 3: [3], 4: [4, 5], 5: [6], 6: [7, 8], 7: [9, 10] };
    if (map[m]) return 'Aquest mes toca: ' + map[m].map(b => `<a href="#/bloc/${b}">Bloc ${b} · ${esc(docs[b].short)}</a>`).join(' i ') + '.';
    if (m === 8) return 'Agost: segona volta dels blocs 1, 3, 2 i 5, i un simulacre de 100 preguntes per setmana.';
    return 'Setembre: repàs final, actualitat normativa i dos simulacres per setmana.';
  }

  function viewHome() {
    setActive('inici');
    const due = dueCards().length;
    const pending = Object.keys(state.cards).length;
    const studied = Object.values(state.studied).filter(Boolean).length;
    const total = allQuestions().length;
    const lastA = state.attempts.slice(-10).reverse();
    const rows = Array.from({ length: NBLOCS }, (_, i) => {
      const id = String(i + 1); const d = docs[id]; const b = bestFor(id);
      const inRep = Object.keys(state.cards).filter(k => k.startsWith(id + '-')).length;
      const pct = b ? Math.max(0, Math.round(b.best * 100)) : 0;
      return `<tr>
        <td><a href="#/bloc/${id}">${id}. ${esc(d.short)}</a></td>
        <td>${MESOS[i]}</td>
        <td><label><input type="checkbox" data-studied="${id}" ${state.studied[id] ? 'checked' : ''}> estudiat</label></td>
        <td>${b ? `<div class="progress" title="${pct} %"><span style="width:${pct}%"></span></div><small>${pct} % (millor)</small>` : '<small class="muted">sense intents</small>'}</td>
        <td>${b ? `${fmtNum(b.last.net)}/${b.last.n}<br><small class="muted">${fmtDate(b.last.date)}</small>` : '–'}</td>
        <td><a class="btn secondary" href="#/test/${id}">Test (${d.test ? d.test.questions.length : 0})</a></td>
        <td>${inRep || '–'}</td></tr>`;
    }).join('');
    app.innerHTML = `
      <h1>Oposicions cos superior de la Generalitat (A1)</h1>
      <p class="muted">Temari en 10 blocs, ${total} preguntes de test amb solucions i repàs espaiat de les que falles. El progrés es desa en aquest navegador.</p>
      <div class="card"><strong>Pla d'estudi.</strong> ${planMonthHint()} <a href="#/pla">Veure el pla complet</a></div>
      <div class="grid">
        <div class="card"><div class="stat">${due}</div><div>preguntes per repassar avui</div>${due ? '<p><a class="btn" href="#/repas">Repassa ara</a></p>' : `<p class="muted">${pending ? pending + ' en cua per a altres dies' : 'Les preguntes que fallis als tests apareixeran aquí.'}</p>`}</div>
        <div class="card"><div class="stat">${studied}/10</div><div>blocs marcats com a estudiats</div><div class="progress" style="margin-top:8px"><span style="width:${studied * 10}%"></span></div></div>
        <div class="card"><div class="stat">${state.attempts.length}</div><div>tests fets</div><p class="muted">${state.learned || 0} preguntes ja apreses al repàs</p></div>
        <div class="card"><div class="stat">🎲</div><div>Test mixt de ${MIXT_N} preguntes de tots els blocs</div><p><a class="btn secondary" href="#/test/mixt">Comença</a></p></div>
      </div>
      <h2>Progrés per bloc</h2>
      <table class="blocs-table"><thead><tr><th>Bloc</th><th>Mes</th><th>Estat</th><th>Millor nota</th><th>Últim intent</th><th></th><th>En repàs</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="muted"><small>Nota neta com a l'examen: +1 per encert, −0,25 per error, 0 en blanc.</small></p>
      ${lastA.length ? `<h2>Últims intents</h2><table class="history"><thead><tr><th>Data</th><th>Test</th><th>Encerts</th><th>Errors</th><th>En blanc</th><th>Nota neta</th></tr></thead><tbody>
        ${lastA.map(a => `<tr><td>${fmtDate(a.date)}</td><td>${a.test === 'mixt' ? 'Mixt' : 'Bloc ' + a.test}</td><td>${a.ok}</td><td>${a.ko}</td><td>${a.blank}</td><td><strong>${fmtNum(a.net)}</strong>/${a.n}</td></tr>`).join('')}
      </tbody></table>` : ''}
      ${footer()}`;
    app.querySelectorAll('[data-studied]').forEach(cb => cb.addEventListener('change', () => {
      state.studied[cb.dataset.studied] = cb.checked; save(); buildNav(); setActive('inici');
    }));
  }

  function footer(file) {
    const f = file ? `contingut/${file}.md` : '';
    return `<footer class="page-foot">
      ${file ? `<a href="https://github.com/${REPO}/commits/${BRANCH}/${f}" target="_blank" rel="noopener">Historial de canvis d'aquesta pàgina</a> ·
      <a href="https://github.com/${REPO}/edit/${BRANCH}/${f}" target="_blank" rel="noopener">Edita-la a GitHub</a> · <span id="lastUpdate"></span>`
      : `<a href="https://github.com/${REPO}/commits/${BRANCH}" target="_blank" rel="noopener">Historial de canvis del temari</a>`}
      <br>Els resums es basen en la normativa disponible fins al desembre del 2026: comprova la normativa vigent abans d'estudiar cada tema.</footer>`;
  }
  async function showLastUpdate(file) {
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/commits?path=contingut/${file}.md&per_page=1`);
      if (!r.ok) return; const [c] = await r.json(); const el = $('#lastUpdate');
      if (c && el) el.textContent = 'Darrer canvi: ' + fmtDate(c.commit.committer.date) + ' (' + c.commit.message.split('\n')[0] + ')';
    } catch { /* sense connexió amb l'API: no passa res */ }
  }

  function tocHtml(el, base) {
    const hs = Array.from(el.querySelectorAll('h2, h3'));
    if (hs.length < 3) return '';
    return `<div class="card"><strong>Índex</strong><div class="toc">${hs.map(h => `<a class="lvl${h.tagName[1]}" href="${base}/${h.id}">${esc(h.textContent)}</a>`).join('')}</div></div>`;
  }

  function scrollToAnchor(anchor) {
    if (anchor) { const t = document.getElementById(anchor); if (t) { t.scrollIntoView(); return; } }
    window.scrollTo(0, 0);
  }

  function viewPla(anchor) {
    setActive('pla');
    const content = document.createElement('div');
    renderMd(docs.pla.md, content);
    app.innerHTML = '';
    const tmp = document.createElement('div'); tmp.innerHTML = tocHtml(content, '#/pla');
    const h1 = content.querySelector('h1'); if (h1) h1.after(...tmp.childNodes);
    app.append(content); app.insertAdjacentHTML('beforeend', footer('pla'));
    showLastUpdate('pla'); scrollToAnchor(anchor);
  }

  function viewBloc(id, anchor) {
    const d = docs[id]; if (!d) return notFound();
    setActive('bloc-' + id);
    const content = document.createElement('div');
    renderMd(d.body, content);
    const toc = document.createElement('div'); toc.innerHTML = tocHtml(content, '#/bloc/' + id);
    const h1 = content.querySelector('h1'); if (h1) h1.after(...toc.childNodes);
    const b = bestFor(id);
    const prev = +id > 1 ? `<a class="btn secondary" href="#/bloc/${+id - 1}">← Bloc ${+id - 1}</a>` : '';
    const next = +id < NBLOCS ? `<a class="btn secondary" href="#/bloc/${+id + 1}">Bloc ${+id + 1} →</a>` : '';
    app.innerHTML = '';
    app.append(content);
    app.insertAdjacentHTML('beforeend', `
      <h2 id="test">${esc(d.test ? d.test.heading : 'Test')}</h2>
      <div class="card">
        <p>${d.test ? d.test.questions.length : 0} preguntes amb correcció automàtica. ${b ? `Millor nota: <strong>${Math.max(0, Math.round(b.best * 100))} %</strong> (${b.count} intent${b.count > 1 ? 's' : ''}).` : 'Encara no l\'has fet.'}</p>
        <a class="btn" href="#/test/${id}">Fes el test</a>
        <label style="margin-left:12px"><input type="checkbox" id="studiedCb" ${state.studied[id] ? 'checked' : ''}> He estudiat aquest bloc</label>
      </div>
      ${d.test && d.test.outro ? `<div class="muted" id="outro"></div>` : ''}
      <p>${prev} ${next}</p>
      ${footer('bloc' + id)}`);
    if (d.test && d.test.outro) renderMd(d.test.outro, $('#outro'));
    $('#studiedCb').addEventListener('change', e => { state.studied[id] = e.target.checked; save(); buildNav(); setActive('bloc-' + id); });
    showLastUpdate('bloc' + id); scrollToAnchor(anchor);
  }

  // ---------- Tests ----------
  function questionHtml(q, idx, name) {
    return `<div class="question" data-q="${idx}">
      <div class="qtext"><span class="qnum">${idx + 1}.</span>${q.text.split('\n').map(inline).join('<br>')}
        ${name === 'mixt' || name === 'repas' ? ` <span class="pill">Bloc ${q.bloc} · P${q.n}</span>` : ''}</div>
      ${q.opts.map((o, k) => `<label class="option" data-k="${k}"><input type="radio" name="q${idx}" value="${k}"><span><strong>${'abcd'[k]})</strong> ${inline(o)}</span></label>`).join('')}
      <button type="button" class="clear-btn" data-clear="${idx}">Deixa-la en blanc</button>
      <div class="feedback"></div></div>`;
  }

  function markQuestion(el, q, chosen) {
    el.classList.add('done');
    el.querySelectorAll('input').forEach(i => i.disabled = true);
    const c = el.querySelector('.clear-btn'); if (c) c.remove();
    el.querySelectorAll('.option').forEach(o => {
      const k = +o.dataset.k;
      if (k === q.ans) o.classList.add('correct'); else if (k === chosen) o.classList.add('wrong');
    });
    const res = chosen == null ? '<span class="result-blank">En blanc.</span>' : chosen === q.ans ? '<span class="result-ok">Correcta.</span>' : '<span class="result-ko">Incorrecta.</span>';
    el.querySelector('.feedback').innerHTML = `<div class="why">${res} Resposta: <strong>${'abcd'[q.ans]})</strong>. ${inline(q.why)}</div>`;
  }

  function viewTest(id) {
    let qs, title, intro = '', outro = '';
    if (id === 'mixt') {
      setActive('mixt');
      qs = shuffle(allQuestions().slice()).slice(0, MIXT_N);
      title = `Test mixt · ${MIXT_N} preguntes de tots els blocs`;
      intro = 'Preguntes a l\'atzar de tot el temari. Cada cop que el tornis a carregar en surten unes altres.';
    } else {
      const d = docs[id]; if (!d || !d.test) return notFound();
      setActive('bloc-' + id);
      qs = d.test.questions; title = `Bloc ${id} · ${d.short}: test`; intro = d.test.intro; outro = d.test.outro;
    }
    app.innerHTML = `<h1>${esc(title)}</h1>
      <div class="muted" id="intro"></div>
      <p class="muted"><small>Puntuació com a l'examen: +1 encert, −0,25 error, 0 en blanc. Les preguntes que fallis o deixis en blanc passen al <a href="#/repas">repàs espaiat</a>.</small></p>
      <form id="testForm">${qs.map((q, i) => questionHtml(q, i, id)).join('')}
      <div class="score-box" id="scoreBox"><span id="answered">0/${qs.length} respostes</span><button class="btn" type="submit">Corregeix</button></div></form>
      <div id="outroT" class="muted"></div>
      ${id !== 'mixt' ? `<p><a href="#/bloc/${id}">← Torna al temari del bloc ${id}</a></p>` : ''}`;
    if (intro) renderMd(intro, $('#intro'));
    const form = $('#testForm');
    const count = () => { $('#answered').textContent = `${form.querySelectorAll('input:checked').length}/${qs.length} respostes`; };
    form.addEventListener('change', count);
    form.addEventListener('click', e => {
      const c = e.target.closest('[data-clear]');
      if (c) { form.querySelectorAll(`input[name="q${c.dataset.clear}"]`).forEach(i => i.checked = false); count(); }
    });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const answered = form.querySelectorAll('input:checked').length;
      if (answered < qs.length && !confirm(`Tens ${qs.length - answered} preguntes en blanc. Vols corregir igualment?`)) return;
      let ok = 0, ko = 0, blank = 0;
      qs.forEach((q, i) => {
        const inp = form.querySelector(`input[name="q${i}"]:checked`);
        const chosen = inp ? +inp.value : null;
        if (chosen == null) blank++; else if (chosen === q.ans) ok++; else ko++;
        if (chosen !== q.ans) { const c = state.cards[q.id] || { fails: 0 }; state.cards[q.id] = { box: 1, due: today(), fails: (c.fails || 0) + 1 }; }
        markQuestion(form.querySelector(`[data-q="${i}"]`), q, chosen);
      });
      const net = ok - ko * 0.25;
      state.attempts.push({ test: id, date: new Date().toISOString(), n: qs.length, ok, ko, blank, net });
      save();
      const pct = Math.max(0, Math.round(net / qs.length * 100));
      $('#scoreBox').innerHTML = `<span><strong>Nota neta: ${fmtNum(net)}/${qs.length} (${pct} %)</strong> · ${ok} encerts, ${ko} errors, ${blank} en blanc</span>
        <span><a class="btn secondary" href="#/repas">Repàs (${dueCards().length})</a><button class="btn" type="button" id="retry">Torna-hi</button></span>`;
      $('#retry').addEventListener('click', () => viewTest(id));
      if (outro) renderMd(outro, $('#outroT'));
      $('#scoreBox').scrollIntoView({ block: 'nearest' });
    });
    window.scrollTo(0, 0);
  }

  // ---------- Repàs espaiat (sistema de caixes de Leitner) ----------
  function viewRepas() {
    setActive('repas');
    const due = shuffle(dueCards());
    const all = Object.entries(state.cards).filter(([id]) => qById(id));
    const byBox = [1, 2, 3, 4, 5].map(b => all.filter(([, c]) => c.box === b).length);
    const next = all.filter(([, c]) => c.due > today()).map(([, c]) => c.due).sort()[0];
    const head = `<h1>Repàs espaiat</h1>
      <p class="muted">Les preguntes que falles tornen a sortir al cap d'1, 3, 7, 15 i 30 dies. Si l'encertes puja de caixa i triga més a tornar; si la falles, torna a la caixa 1. Després de la caixa 5 es considera apresa.</p>
      <div class="card">Caixes: ${byBox.map((n, i) => `<span class="pill">${i + 1}: ${n}</span>`).join(' ')} · <span class="pill ok">apreses: ${state.learned || 0}</span></div>`;
    if (!due.length) {
      app.innerHTML = head + `<div class="card"><strong>No tens cap pregunta pendent avui.</strong> ${next ? `La propera toca el ${fmtDate(next)}.` : 'Fes un test i les que fallis apareixeran aquí.'}</div>
        <p><a class="btn secondary" href="#/test/mixt">Fes un test mixt</a></p>`;
      return;
    }
    let i = 0, ok = 0;
    const show = () => {
      if (i >= due.length) {
        app.innerHTML = head + `<div class="card"><strong>Repàs d'avui acabat.</strong> Has encertat ${ok} de ${due.length}.</div><p><a class="btn" href="#/">Torna a l'inici</a></p>`;
        return;
      }
      const q = qById(due[i]);
      app.innerHTML = head + `<p><strong>Pregunta ${i + 1} de ${due.length}</strong></p>${questionHtml(q, 0, 'repas')}
        <p><button class="btn" id="check" disabled>Comprova</button> <a href="#/bloc/${q.bloc}">Obre el bloc ${q.bloc}</a></p>`;
      const el = app.querySelector('.question'); el.querySelector('.clear-btn').remove();
      el.addEventListener('change', () => { $('#check').disabled = false; });
      $('#check').addEventListener('click', () => {
        const inp = el.querySelector('input:checked'); const chosen = inp ? +inp.value : null;
        markQuestion(el, q, chosen);
        const c = state.cards[q.id];
        if (chosen === q.ans) {
          ok++; c.box += 1;
          if (c.box > 5) { delete state.cards[q.id]; state.learned = (state.learned || 0) + 1; }
          else c.due = addDays(INTERVALS[c.box]);
        } else { c.box = 1; c.due = addDays(1); c.fails = (c.fails || 0) + 1; }
        save();
        const b = $('#check'); b.textContent = i + 1 < due.length ? 'Següent' : 'Acaba'; b.id = 'nextQ';
        b.replaceWith(b.cloneNode(true)); $('#nextQ').addEventListener('click', () => { i++; show(); });
      });
    };
    show();
  }

  // ---------- Cercador ----------
  let index = null;
  function buildIndex() {
    index = [];
    for (const d of Object.values(docs)) {
      const body = d.id === 'pla' ? d.md : d.body;
      const route = d.id === 'pla' ? '#/pla' : `#/bloc/${d.id}`;
      let cur = { title: d.title, anchor: '', text: [] }; const secs = [cur]; const seen = {};
      for (const l of body.split('\n')) {
        const m = l.match(/^(#{2,3})\s+(.*)$/);
        if (m) {
          const t = plain(m[2]); let s = slug(t) || 'seccio'; if (seen[s]) s += '-' + (++seen[s]); else seen[s] = 1;
          cur = { title: t, anchor: s, text: [] }; secs.push(cur);
        } else if (!/^#\s/.test(l)) cur.text.push(plain(l));
      }
      for (const s of secs) {
        const text = s.text.join(' ').replace(/\s+/g, ' ').trim();
        index.push({ doc: d, route: route + (s.anchor ? '/' + s.anchor : ''), title: s.title, text, ntext: norm(text), ntitle: norm(s.title) });
      }
    }
  }
  const plain = s => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`>#]/g, '').replace(/\|/g, ' ').replace(/^\s*[-+]\s+/, '').replace(/^-{3,}$/, '').trim();

  function highlight(text, ntext, terms, around) {
    let start = 0, end = text.length;
    if (around != null) { start = Math.max(0, around - 90); end = Math.min(text.length, around + 200); }
    const sub = text.slice(start, end), nsub = ntext.slice(start, end);
    const marks = [];
    for (const t of terms) { let p = 0; while ((p = nsub.indexOf(t, p)) !== -1) { marks.push([p, p + t.length]); p += t.length; } }
    marks.sort((a, b) => a[0] - b[0]);
    let out = '', last = 0;
    for (const [a, b] of marks) { if (a < last) continue; out += esc(sub.slice(last, a)) + '<mark>' + esc(sub.slice(a, b)) + '</mark>'; last = b; }
    out += esc(sub.slice(last));
    return (start > 0 ? '… ' : '') + out + (end < text.length ? ' …' : '');
  }

  function viewSearch(q) {
    setActive('');
    $('#searchInput').value = q;
    if (!index) buildIndex();
    const terms = norm(q).split(/\s+/).filter(t => t.length > 1);
    if (!terms.length) { app.innerHTML = '<h1>Cerca</h1><p>Escriu almenys dues lletres.</p>'; return; }
    const res = index.map(e => {
      if (!terms.every(t => e.ntext.includes(t) || e.ntitle.includes(t))) return null;
      const score = terms.reduce((s, t) => s + (e.ntitle.includes(t) ? 10 : 0) + e.ntext.split(t).length - 1, 0);
      return { e, score };
    }).filter(Boolean).sort((a, b) => b.score - a.score).slice(0, 60);
    app.innerHTML = `<h1>Cerca: «${esc(q)}»</h1><p class="muted">${res.length ? res.length + (res.length === 60 ? '+' : '') + ' seccions' : 'Cap resultat. Prova amb una altra paraula o sense accents.'}</p>
      ${res.map(({ e }) => {
        const pos = Math.min(...terms.map(t => e.ntext.indexOf(t)).filter(p => p >= 0));
        return `<div class="search-result"><a href="${e.route}">${highlight(e.title, e.ntitle, terms)}</a>
          <span class="pill">${e.doc.id === 'pla' ? 'Pla d\'estudi' : 'Bloc ' + e.doc.id}</span>
          <div>${e.text ? highlight(e.text, e.ntext, terms, isFinite(pos) ? pos : 0) : ''}</div></div>`;
      }).join('')}`;
    window.scrollTo(0, 0);
  }

  // ---------- Dades ----------
  function viewDades() {
    setActive('dades');
    app.innerHTML = `<h1>Exporta o importa el progrés</h1>
      <p>El progrés (intents, blocs estudiats i repàs espaiat) es desa només en aquest navegador. Per passar-lo a un altre dispositiu, exporta'l aquí i importa'l allà.</p>
      <div class="card"><p><button class="btn" id="exp">Descarrega el progrés (.json)</button></p>
      <p><label>Importa un fitxer: <input type="file" id="imp" accept="application/json,.json"></label></p>
      <p><button class="btn secondary" id="reset">Esborra tot el progrés d'aquest navegador</button></p><p id="msg"></p></div>`;
    $('#exp').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `progres-oposicions-${today()}.json`; a.click();
    });
    $('#imp').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const data = JSON.parse(await f.text());
        if (!Array.isArray(data.attempts) || typeof data.cards !== 'object') throw new Error('format');
        state = Object.assign({ attempts: [], studied: {}, cards: {}, learned: 0 }, data); save(); buildNav();
        $('#msg').textContent = 'Progrés importat correctament.';
      } catch { $('#msg').textContent = 'Aquest fitxer no és un progrés vàlid.'; }
    });
    $('#reset').addEventListener('click', () => {
      if (!confirm('Segur que vols esborrar tot el progrés? No es pot desfer.')) return;
      state = { attempts: [], studied: {}, cards: {}, learned: 0 }; save(); buildNav(); $('#msg').textContent = 'Progrés esborrat.';
    });
  }

  function notFound() { app.innerHTML = '<h1>No s\'ha trobat la pàgina</h1><p><a href="#/">Torna a l\'inici</a></p>'; }

  // ---------- Router ----------
  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
    const [a, b, c] = h.split('/');
    if (h.startsWith('cerca?q=')) return viewSearch(h.slice(8));
    if (!a) return viewHome();
    if (a === 'pla') return viewPla(b);
    if (a === 'bloc') return viewBloc(b, c);
    if (a === 'test') return viewTest(b);
    if (a === 'repas') return viewRepas();
    if (a === 'dades') return viewDades();
    notFound();
  }

  $('#searchForm').addEventListener('submit', e => {
    e.preventDefault(); const q = $('#searchInput').value.trim();
    if (q) location.hash = '#/cerca?q=' + encodeURIComponent(q);
  });
  $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  window.addEventListener('hashchange', route);

  loadAll().then(() => { buildNav(); updateBadge(); route(); })
    .catch(err => { app.innerHTML = `<h1>Error</h1><p>${esc(err.message)}</p><p class="muted">Si has obert el fitxer directament des del disc, cal servir-lo amb un servidor web (GitHub Pages ho fa sol).</p>`; });
})();
