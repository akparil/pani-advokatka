/* Paní advokátka – platformní vrstva pro vlastní doménu.
   Napodobuje rozhraní window.claude.use(...) ze stránek na claude.ai, takže app.js zůstává stejný:
   db → Supabase (tabulka docs, živá synchronizace), user → přihlášený účet a role,
   sample → serverová funkce „ai“ (Anthropic API), tts/dictation → hlas v Chrome (Web Speech API),
   ucty → správa účtů (jen šéf). */
(function () {
  'use strict';
  const CFG = window.ADVOKATKA_CONFIG || {};
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true } });
  const DOMENA = CFG.loginDomain || 'hra.akparil.cz';
  const jmenoNaEmail = j => String(j || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '') + '@' + DOMENA;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let ctx = null; // { user, hraId, role, jmeno }
  let readyResolve;
  const ready = new Promise(r => { readyResolve = r; });

  /* ---------- Přihlášení ---------- */
  const box = document.createElement('div');
  box.id = 'login';
  box.style.cssText = 'position:fixed;inset:0;z-index:100;background:#FBF6EC;display:flex;align-items:center;justify-content:center;padding:20px;overflow:auto';
  function showLogin(mode, msg) {
    const zal = mode === 'zalozit';
    box.innerHTML =
      '<form class="card" style="max-width:420px;width:100%;display:flex;flex-direction:column;gap:12px" autocomplete="on">' +
      '<div style="display:flex;align-items:center;gap:12px"><div class="logo">P&amp;S</div><div><div class="bn">Pařil &amp; spol.</div><div class="small muted">advokátní kancelář</div></div></div>' +
      '<h1 style="margin:4px 0 0;font-size:28px">' + (zal ? 'Založení kanceláře' : 'Přihlášení do kanceláře') + '</h1>' +
      (zal ? '<p class="muted" style="margin:0">Kancelář ještě neexistuje. Založte účet šéfa kanceláře (rodiče). Účet pro dceru pak vytvoříte v sekci šéfa.</p>' : '') +
      (msg ? '<div class="banner err" style="margin:0">' + esc(msg) + '</div>' : '') +
      '<div class="field"><label for="lg-jmeno">Uživatelské jméno</label><input id="lg-jmeno" class="inp" name="username" autocomplete="username" required></div>' +
      '<div class="field"><label for="lg-heslo">Heslo</label><input id="lg-heslo" class="inp" type="password" name="password" autocomplete="' + (zal ? 'new-password' : 'current-password') + '" required></div>' +
      (zal ? '<div class="field"><label for="lg-heslo2">Heslo znovu</label><input id="lg-heslo2" class="inp" type="password" autocomplete="new-password" required></div><p class="small muted" style="margin:0">Jméno 3–30 znaků (písmena, číslice, tečka, pomlčka), heslo aspoň 8 znaků.</p>' : '') +
      '<button class="btn primary" type="submit">' + (zal ? 'Založit kancelář' : 'Přihlásit') + '</button></form>';
    if (!box.isConnected) document.body.appendChild(box);
    box.style.display = 'flex';
    const f = box.querySelector('form');
    f.onsubmit = async ev => {
      ev.preventDefault();
      const jmeno = box.querySelector('#lg-jmeno').value.trim();
      const heslo = box.querySelector('#lg-heslo').value;
      const btn = f.querySelector('button'); btn.disabled = true;
      try {
        if (zal) {
          if (heslo !== box.querySelector('#lg-heslo2').value) throw new Error('Hesla se neshodují.');
          const r = await volatUcty({ akce: 'zalozit', jmeno: jmeno, heslo: heslo }, false);
          if (!r.ok) throw new Error(chybaUcty(r.error));
        }
        const { error } = await sb.auth.signInWithPassword({ email: jmenoNaEmail(jmeno), password: heslo });
        if (error) throw new Error('Špatné jméno nebo heslo.');
        if (!(await nactiCtx())) throw new Error('Tento účet nepatří do žádné kanceláře.');
        hotovo();
      } catch (e) { showLogin(mode, e.message || 'Přihlášení se nepovedlo.'); }
    };
    setTimeout(() => { const i = box.querySelector('#lg-jmeno'); if (i) i.focus(); }, 30);
  }
  function chybaUcty(c) {
    return ({ uz_zalozeno: 'Kancelář už je založená, přihlaste se.', spatne_jmeno: 'Jméno musí mít 3–30 znaků (písmena, číslice, tečka, pomlčka).', kratke_heslo: 'Heslo musí mít aspoň 8 znaků.', ucet: 'Účet s tímto jménem už nejspíš existuje.', forbidden: 'K tomu nemáte oprávnění.', unauthorized: 'Přihlášení vypršelo, přihlaste se znovu.' })[c] || 'Něco se nepovedlo.';
  }
  async function nactiCtx() {
    const { data: s } = await sb.auth.getSession();
    const user = s && s.session && s.session.user;
    if (!user) return false;
    const { data } = await sb.from('clenove').select('hra_id, role, jmeno').eq('user_id', user.id).maybeSingle();
    if (!data) { await sb.auth.signOut(); return false; }
    ctx = { user: user, hraId: data.hra_id, role: data.role, jmeno: data.jmeno };
    return true;
  }
  function hotovo() { box.style.display = 'none'; readyResolve(); }
  async function boot() {
    try {
      if (await nactiCtx()) return hotovo();
      const st = await volatUcty({ akce: 'stav' }, false).catch(() => ({ zalozeno: true }));
      showLogin(st.zalozeno === false ? 'zalozit' : 'prihlasit');
    } catch (e) { showLogin('prihlasit', 'Nepodařilo se spojit se serverem.'); }
  }
  async function odhlasit() { try { await sb.auth.signOut(); } catch (e) { /* nic */ } location.reload(); }

  async function volatUcty(body, auth) {
    const h = { 'Content-Type': 'application/json', apikey: CFG.supabaseKey };
    if (auth !== false) { const { data: s } = await sb.auth.getSession(); if (s && s.session) h.Authorization = 'Bearer ' + s.session.access_token; }
    else h.Authorization = 'Bearer ' + CFG.supabaseKey;
    const r = await fetch(CFG.supabaseUrl + '/functions/v1/ucty', { method: 'POST', headers: h, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok && !j.error) j.error = 'chyba';
    return j;
  }

  /* ---------- Úložiště (napodobení claude db) ---------- */
  const local = new Map();
  function snapshot() {
    const docs = [...local].map(([id, d]) => ({ id: id, exists: true, data: () => d, metadata: { fromCache: false, hasPendingWrites: false } }));
    return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: () => [] };
  }
  function docRef(id) {
    return {
      id: id,
      async set(data) {
        local.set(id, data);
        const { error } = await sb.from('docs').upsert({ hra_id: ctx.hraId, id: id, druh: data && data.druh || null, data: data, upraveno: new Date().toISOString() });
        if (error) throw { code: 'unavailable', message: error.message };
      },
      async delete() {
        local.delete(id);
        const { error } = await sb.from('docs').delete().eq('hra_id', ctx.hraId).eq('id', id);
        if (error) throw { code: 'unavailable', message: error.message };
      },
      async get() { return { id: id, exists: local.has(id), data: () => local.get(id) }; }
    };
  }
  const collection = {
    doc: docRef,
    onSnapshot(next, err) {
      let channel = null;
      (async () => {
        const { data, error } = await sb.from('docs').select('id, data').eq('hra_id', ctx.hraId);
        if (error) { if (err) err({ code: 'unavailable', message: error.message }); return; }
        local.clear();
        (data || []).forEach(r => local.set(r.id, r.data));
        next(snapshot());
        channel = sb.channel('docs-' + ctx.hraId)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'docs', filter: 'hra_id=eq.' + ctx.hraId }, p => { local.set(p.new.id, p.new.data); next(snapshot()); })
          .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'docs', filter: 'hra_id=eq.' + ctx.hraId }, p => { local.set(p.new.id, p.new.data); next(snapshot()); })
          .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'docs' }, p => { if (p.old && (!p.old.hra_id || p.old.hra_id === ctx.hraId) && local.has(p.old.id)) { local.delete(p.old.id); next(snapshot()); } })
          .subscribe();
      })();
      return () => { if (channel) sb.removeChannel(channel); };
    }
  };
  const db = { collection: () => collection, doc: p => docRef(String(p).split('/').pop()) };

  /* ---------- AI ---------- */
  async function volatAI(input, opts, chceJson) {
    opts = opts || {};
    if (opts.signal && opts.signal.aborted) throw { code: 'cancelled' };
    const { data: s } = await sb.auth.getSession();
    if (!s || !s.session) throw { code: 'session_expired' };
    let r;
    try {
      r = await fetch(CFG.supabaseUrl + '/functions/v1/ai', {
        method: 'POST', signal: opts.signal,
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.session.access_token, apikey: CFG.supabaseKey },
        body: JSON.stringify({ input: input, tier: opts.modelTier || 'default', json: !!chceJson })
      });
    } catch (e) { throw { code: e && e.name === 'AbortError' ? 'cancelled' : 'upstream_error' }; }
    if (r.status === 401) throw { code: 'session_expired' };
    if (r.status === 429) throw { code: 'rate_limited' };
    if (r.status === 403) throw { code: 'not_granted' };
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.text) throw { code: j.error === 'empty' ? 'empty_completion' : 'upstream_error' };
    if (opts.onText) { try { opts.onText({ text: j.text, delta: j.text }); } catch (e) { /* nic */ } }
    return { text: j.text, truncated: !!j.truncated, modelTierApplied: opts.modelTier || 'default' };
  }
  function parseJson(t) {
    const tryP = s => { try { return JSON.parse(s); } catch (e) { return undefined; } };
    let v = tryP(t.trim()); if (v !== undefined) return v;
    const f = t.match(/```(?:json)?\s*([\s\S]*?)```/); if (f) { v = tryP(f[1].trim()); if (v !== undefined) return v; }
    const a = Math.min(...['{', '['].map(c => { const i = t.indexOf(c); return i < 0 ? Infinity : i; }));
    const b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (a !== Infinity && b > a) return tryP(t.slice(a, b + 1));
    return undefined;
  }
  const sample = (input, opts) => volatAI(input, opts, false);
  sample.json = async (input, opts) => {
    const r = await volatAI(input, opts, true);
    const v = parseJson(r.text);
    if (v === undefined) throw { code: 'invalid_json', text: r.text };
    return v;
  };
  sample.limits = async () => ({ maxPromptBytes: 250000 });

  /* ---------- Hlas: předčítání ---------- */
  function makeTts() {
    const ss = window.speechSynthesis;
    if (!ss || !window.SpeechSynthesisUtterance) return null;
    let hlasy = [];
    const nacti = () => { hlasy = ss.getVoices().filter(v => /^cs/i.test(v.lang)); };
    nacti();
    try { ss.addEventListener('voiceschanged', nacti); } catch (e) { ss.onvoiceschanged = nacti; }
    const POSTAVY = { buttery: { p: 1.15, r: 1.0, i: 0 }, rounded: { p: 0.9, r: 1.03, i: 1 }, glassy: { p: 1.0, r: 0.95, i: 2 }, airy: { p: 0.8, r: 1.0, i: 3 } };
    return {
      speak(lines) {
        ss.cancel();
        const arr = Array.isArray(lines) ? lines : [{ text: String(lines) }];
        return new Promise(resolve => {
          let i = 0;
          const dalsi = () => {
            if (i >= arr.length) return resolve();
            const l = arr[i++];
            const u = new SpeechSynthesisUtterance(String(l.text || ''));
            const p = POSTAVY[l.voice] || POSTAVY.buttery;
            u.lang = 'cs-CZ';
            if (hlasy.length) u.voice = hlasy[p.i % hlasy.length];
            u.pitch = p.p; u.rate = p.r;
            u.onend = dalsi; u.onerror = dalsi;
            ss.speak(u);
          };
          dalsi();
        });
      },
      stop() { ss.cancel(); },
      onState() { /* nepoužito */ }
    };
  }

  /* ---------- Hlas: diktování ---------- */
  function makeDict() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return null;
    let rec = null, onP = () => {}, onF = () => {}, onS = () => {}, stopRes = null;
    return {
      onPartial(f) { onP = f; }, onFinal(f) { onF = f; }, onState(f) { onS = f; },
      start() {
        return new Promise((resolve, reject) => {
          try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* nic */ }
          rec = new SR();
          rec.lang = 'cs-CZ'; rec.interimResults = true; rec.continuous = true;
          rec.onstart = () => { onS({ state: 'listening' }); resolve(); };
          rec.onresult = e => {
            let interim = '';
            for (let i = e.resultIndex; i < e.results.length; i++) {
              const r = e.results[i];
              if (r.isFinal) onF({ text: r[0].transcript.trim() }); else interim += r[0].transcript;
            }
            onP({ text: interim });
          };
          rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') reject({ code: 'not_granted' }); };
          rec.onend = () => { rec = null; onS({ state: 'idle', reason: 'stopped' }); if (stopRes) { const f = stopRes; stopRes = null; f(); } };
          try { rec.start(); } catch (e) { reject({ code: 'unavailable' }); }
        });
      },
      stop() {
        return new Promise(res => {
          if (!rec) return res();
          stopRes = res;
          try { rec.stop(); } catch (e) { stopRes = null; res(); }
        });
      }
    };
  }

  /* ---------- Napodobení window.claude ---------- */
  const tts = makeTts(), dictation = makeDict();
  const user = {
    id: async () => ctx.user.id,
    role: () => ctx.role,
    jmeno: () => ctx.jmeno,
    isOwner: () => ctx.role === 'sef',
    canEdit: () => true,
    can: () => true
  };
  const ucty = {
    seznam: () => volatUcty({ akce: 'seznam' }),
    novy: (jmeno, heslo, role) => volatUcty({ akce: 'novy_hrac', jmeno: jmeno, heslo: heslo, role: role }),
    heslo: (userId, heslo) => volatUcty({ akce: 'heslo', user_id: userId, heslo: heslo }),
    smazat: userId => volatUcty({ akce: 'smazat', user_id: userId }),
    chyba: chybaUcty,
    odhlasit: odhlasit
  };
  const NS = { db: db, user: user, sample: sample, tts: tts, dictation: dictation, ucty: ucty };
  window.claude = { use: async name => { await ready; return NS[name] || null; } };

  /* ---------- Aktualizace: když je na webu nová verze, ukáže tlačítko „Aktualizovat“ ---------- */
  const MOJE_VERZE = window.ADVOKATKA_VERZE || '';
  let novaVerze = null;
  function ukazAktualizaci(v) {
    if (document.getElementById('aktualizace')) return;
    const b = document.createElement('div');
    b.id = 'aktualizace';
    b.setAttribute('role', 'status');
    b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:200;background:#1F2A44;color:#fff;border-radius:14px;padding:10px 12px 10px 18px;display:flex;align-items:center;gap:14px;box-shadow:0 8px 24px rgba(0,0,0,.25);font-family:Nunito,sans-serif;font-weight:700;max-width:calc(100% - 24px)';
    b.innerHTML = '<span>Je připravená nová verze kanceláře.</span><button type="button" style="background:#E0A526;color:#1F2A44;border:0;border-radius:10px;padding:8px 14px;font:800 15px Nunito,sans-serif;cursor:pointer">Aktualizovat</button>';
    b.querySelector('button').onclick = () => { location.replace(location.pathname + '?v=' + encodeURIComponent(v)); };
    document.body.appendChild(b);
  }
  async function zkontrolujVerzi() {
    if (!MOJE_VERZE || novaVerze) return;
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      if (j && j.verze && j.verze !== MOJE_VERZE) { novaVerze = j.verze; ukazAktualizaci(j.verze); }
    } catch (e) { /* offline – zkusí se příště */ }
  }
  setInterval(zkontrolujVerzi, 5 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) zkontrolujVerzi(); });
  setTimeout(zkontrolujVerzi, 20000);
  if (/[?&]v=/.test(location.search)) history.replaceState(null, '', location.pathname);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
