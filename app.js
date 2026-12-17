/* Paní advokátka – hra na advokátku v kanceláři Pařil & spol. */
(function () {
  'use strict';
  const A = window.ART;
  const $root = document.getElementById('app');

  /* ===================== Stav ===================== */
  const S = {
    ready: false, loadErr: null, db: null, col: null, uid: null,
    sample: null, tts: null, dict: null,
    docs: new Map(),
    view: 'kancelar', spisId: null, tab: 'nastenka', ukonId: null, podaniId: null,
    sefOpen: false, sefTab: 'prehled', reveal: {},
    drafts: {}, busy: null, busyKind: null, toast: null, modal: null,
    hint: null, askAnswer: null, genStatus: null, part: 'komu',
    listening: false, partial: '', dictTarget: 'chat', connectFrom: null,
    lastSpeaker: null, speakOn: true, scrollChat: false
  };
  try { S.speakOn = localStorage.getItem('advokatka-hlas') !== '0'; } catch (e) { /* bez úložiště */ }

  /* ===================== Pomocné funkce ===================== */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nl2br = s => esc(s).replace(/\n/g, '<br>');
  const newId = p => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const now = () => Date.now();
  const clone = o => JSON.parse(JSON.stringify(o));
  const icon = A.icon;
  function plural(n, a, b, c) { return n === 1 ? a : (n >= 2 && n <= 4 ? b : c); }
  function fmtDate(ts, time) {
    if (!ts) return '';
    const d = new Date(ts);
    const opts = { weekday: 'long', day: 'numeric', month: 'numeric' };
    if (time !== false) { opts.hour = 'numeric'; opts.minute = '2-digit'; }
    try { return new Intl.DateTimeFormat('cs-CZ', opts).format(d); } catch (e) { return d.toLocaleString(); }
  }
  function relTime(ts) {
    const d = ts - now();
    if (d <= 0) return 'teď';
    const m = Math.round(d / 60000);
    if (m < 60) return 'za ' + m + ' min';
    const h = Math.round(m / 60);
    if (h < 24) return 'za ' + h + ' ' + plural(h, 'hodinu', 'hodiny', 'hodin');
    const dd = Math.round(h / 24);
    return 'za ' + dd + ' ' + plural(dd, 'den', 'dny', 'dní');
  }
  function toLocalInput(ts) {
    const d = new Date(ts); const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fromLocalInput(s) { const t = new Date(s).getTime(); return isNaN(t) ? null : t; }
  function hashStr(s) { let h = 0; s = String(s || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function toast(t) { S.toast = t; render(); clearTimeout(toast._t); toast._t = setTimeout(() => { S.toast = null; render(); }, 3800); }

  /* ===================== Úložiště ===================== */
  const queues = {};
  function saveLocal() { try { localStorage.setItem('advokatka-docs', JSON.stringify([...S.docs])); } catch (e) { /* nic */ } }
  function loadLocal() { try { const a = JSON.parse(localStorage.getItem('advokatka-docs') || '[]'); S.docs = new Map(a); } catch (e) { S.docs = new Map(); } }
  function put(doc) {
    const id = doc.id;
    S.docs.set(id, doc);
    render();
    if (!S.col) { saveLocal(); return Promise.resolve(); }
    const q = (queues[id] || Promise.resolve()).then(() => S.col.doc(id).set(doc)).catch(e => {
      toast(e && e.code === 'quota_exceeded' ? 'Úložiště je plné – šéf musí smazat starý spis.' : 'Uložení se nepovedlo, zkus to znovu.');
    });
    queues[id] = q;
    return q;
  }
  function remove(id) {
    S.docs.delete(id); render();
    if (!S.col) { saveLocal(); return; }
    queues[id] = (queues[id] || Promise.resolve()).then(() => S.col.doc(id).delete()).catch(() => {});
  }
  const get = id => { const d = S.docs.get(id); return d ? clone(d) : null; };
  function subscribe() {
    const t = setTimeout(() => { if (!S.ready) { S.ready = true; S.loadErr = 'Data se zatím nepodařilo načíst. Zkontroluj připojení.'; render(); } }, 10000);
    S.col.onSnapshot(snap => {
      const m = new Map();
      snap.docs.forEach(d => m.set(d.id, d.data()));
      S.docs = m;
      if (!snap.metadata.fromCache) { clearTimeout(t); S.loadErr = null; }
      S.ready = true;
      render();
    }, () => {
      clearTimeout(t); S.ready = true;
      S.loadErr = 'Spojení s úložištěm se přerušilo. Obnov prosím stránku.';
      render();
    });
  }

  /* ===================== Data ===================== */
  const profil = () => S.docs.get('profil') || null;
  const all = druh => [...S.docs.values()].filter(d => d && d.druh === druh);
  const spisy = () => all('spis').sort((a, b) => b.vytvoreno - a.vytvoreno);
  const aktivniSpisy = () => spisy().filter(s => s.stav !== 'uzavreny');
  const spis = id => S.docs.get(id) || null;
  const ukony = spisId => all('ukon').filter(u => !spisId || u.spisId === spisId).sort((a, b) => a.kdy - b.kdy);
  const podaniList = spisId => all('podani').filter(p => !spisId || p.spisId === spisId).sort((a, b) => a.vytvoreno - b.vytvoreno);
  const vzkazy = () => ((S.docs.get('vzkazy') || {}).items || []);
  const osoba = (sp, id) => (sp && sp.osoby || []).find(o => o.id === id) || null;
  const postaAll = () => all('posta').sort((a, b) => (b.doruceno || b.cas) - (a.doruceno || a.cas));
  const dorucene = () => postaAll().filter(p => p.smer === 'prichozi' && p.doruceno <= now());
  const odeslane = () => postaAll().filter(p => p.smer === 'odchozi');
  const neprectene = () => dorucene().filter(p => !p.precteno).length;
  const isActiveSpis = id => { const s = spis(id); return s && s.stav !== 'uzavreny'; };
  function nextUkon() {
    return ukony().filter(u => u.stav !== 'hotovo' && isActiveSpis(u.spisId))[0] || null;
  }

  /* ===================== Konstanty ===================== */
  const UKON = {
    navsteva: { nazev: 'Návštěva klienta ve věznici', scena: 'vezeni', misto: 'Vazební věznice Brno', ikona: 'bars' },
    vazebni_zasedani: { nazev: 'Vazební zasedání u soudu', scena: 'soud', misto: 'Soudní síň', ikona: 'gavel' },
    vyslech_svedka: { nazev: 'Výslech svědka na policii', scena: 'policie', misto: 'Služebna policie', ikona: 'chat' },
    misto_cinu: { nazev: 'Ohledání místa činu', scena: 'misto', misto: 'Místo činu', ikona: 'search' },
    hlavni_liceni: { nazev: 'Hlavní líčení u soudu', scena: 'soud', misto: 'Soudní síň', ikona: 'scale' }
  };
  const SOUDNI = ['vazebni_zasedani', 'hlavni_liceni'];
  const PODANI_TYPY = ['Stížnost proti usnesení o vzetí do vazby', 'Žádost o propuštění z vazby', 'Návrh na provedení důkazu', 'Vyjádření obhajoby', 'Závěrečná řeč (písemná příprava)', 'Dopis klientovi'];
  const CASTI = [
    ['komu', 'Komu píšu', 'Nahoře napiš soud, kterému podání posíláš, například „Městský soud v Brně“.'],
    ['kdo', 'Kdo píše a za koho', 'Napiš, kdo je klient (obviněný) a že ho zastupuješ ty jako obhájkyně z kanceláře Pařil & spol.'],
    ['vec', 'Věc', 'Jedním řádkem, o co jde. Například „Stížnost proti usnesení o vzetí do vazby“.'],
    ['coSeStalo', 'Co se stalo', 'Krátce a po pořádku popiš, co se stalo. Jen fakta, žádné dojmy.'],
    ['proc', 'Proč máme pravdu', 'Vysvětli důvody a opři je o důkazy: svědky, záznamy, věci, listiny.'],
    ['navrh', 'Co navrhuji', 'Napiš přesně, co má soud udělat. Například „Navrhuji, aby byl obviněný propuštěn z vazby na svobodu.“'],
    ['podpis', 'Datum a podpis', 'Dole napiš místo, datum a podpis: jméno a „advokátka“.']
  ];
  const TIPY = {
    navsteva: ['Představ se a vysvětli, že jsi jeho obhájkyně.', 'Ptej se postupně: kde byl, s kým, co viděl.', 'Zjisti, kdo může jeho slova potvrdit.', 'Co ti klient řekne, zůstává mezi vámi.'],
    vazebni_zasedani: ['Poslouchej důvody státního zástupce.', 'Vysvětli, proč klient neuteče: má domov, rodinu, práci.', 'Navrhni mírnější řešení, třeba slib nebo dohled.', 'Ke soudu mluv zdvořile: „Vážená paní soudkyně…“'],
    vyslech_svedka: ['Jedna otázka, jedna věc.', 'Ptej se krátce a jasně.', 'Nenapovídej odpověď.', 'Ptej se na čas, místo a co přesně viděl.'],
    misto_cinu: ['Rozhlédni se: dveře, okna, kamery.', 'Ptej se, co policie našla a kde.', 'Hledej, co nesedí s výpověďmi.'],
    hlavni_liceni: ['Ke soudu mluv zdvořile.', 'Svědků se ptej krátce a nenapovídej.', 'Když protistrana napovídá, řekni „Námitka!“', 'V závěrečné řeči shrň důkazy a navrhni zproštění obžaloby.']
  };
  const ROLE = {
    klient: ['Klient (obviněný)', 'Klientka (obviněná)'], soudce: ['Soudce', 'Soudkyně'],
    statni_zastupce: ['Státní zástupce', 'Státní zástupkyně'], policista: ['Policista', 'Policistka'],
    svedek: ['Svědek', 'Svědkyně'], znalec: ['Znalec', 'Znalkyně'], poskozeny: ['Poškozený', 'Poškozená'],
    rodina: ['Příbuzný klienta', 'Příbuzná klienta']
  };
  const INSTITUCE = [
    ['vezeni', 'Vazební věznice Brno'],
    ['policie', 'Policie ČR – kriminální služba'],
    ['soud', 'Městský soud v Brně'],
    ['zastupce', 'Městské státní zastupitelství v Brně'],
    ['klient', 'Klient (dopis do vazby)'],
    ['rodina', 'Rodina klienta'],
    ['detektiv', 'Detektiv kanceláře']
  ];
  const instNazev = k => (INSTITUCE.find(i => i[0] === k) || [k, k])[1];
  const instituce = sp => INSTITUCE.filter(([k]) => k !== 'detektiv' || (sp && sp.detektiv)).map(([k, l]) => k === 'detektiv' && sp && sp.detektiv ? [k, l + ' – ' + sp.detektiv.jmeno] : [k, l]);
  const POKYN_TYPY = [['navsteva', 'Návštěva klienta'], ['vazebni_zasedani', 'Vazební zasedání'], ['vyslech_svedka', 'Výslechy svědků'], ['misto_cinu', 'Ohledání místa činu'], ['hlavni_liceni', 'Hlavní líčení'], ['posta', 'Odpovědi na poštu'], ['stiznost', 'Rozhodnutí o stížnosti / propuštění']];
  const roleLabel = o => { const r = ROLE[o.role] || ['Osoba', 'Osoba']; return (o.vzhled && o.vzhled.pohlavi === 'z') ? r[1] : r[0]; };
  const KNIHOVNA = [
    ['Spis', 'folder', 'Složka se všemi listinami a důkazy k jednomu případu.'],
    ['Obviněný', 'users', 'Člověk, proti kterému policie zahájila trestní stíhání. Dokud ho soud neodsoudí, hledí se na něj jako na nevinného.'],
    ['Presumpce neviny', 'scale', 'Každý je nevinný, dokud mu soud vinu neprokáže. Pochybnosti jdou ve prospěch obviněného.'],
    ['Obhájkyně', 'pen', 'Advokátka, která obviněnému pomáhá a hájí jeho práva. Jedná v jeho zájmu.'],
    ['Mlčenlivost', 'lock', 'Advokátka nesmí nikomu prozradit, co jí klient svěřil.'],
    ['Vazba', 'bars', 'Obviněný může být zavřený ještě před rozsudkem, ale jen z vážného důvodu: hrozí, že uteče, bude ovlivňovat svědky nebo bude pokračovat v trestné činnosti. Rozhoduje o ní soudce.'],
    ['Vazební zasedání', 'gavel', 'Jednání, na kterém soudce rozhoduje, jestli obviněný půjde nebo zůstane ve vazbě. Obhájkyně vysvětluje, proč vazba potřeba není.'],
    ['Usnesení', 'doc', 'Druh rozhodnutí, například o zahájení trestního stíhání nebo o vazbě.'],
    ['Stížnost', 'send', 'Když nesouhlasíš s usnesením, požádáš vyšší soud, aby ho přezkoumal. Lhůta je krátká, u usnesení obvykle jen 3 dny.'],
    ['Lhůta', 'clock', 'Čas, do kdy se musí něco udělat. Když lhůtu zmeškáš, podání už nemusí pomoct.'],
    ['Svědek', 'chat', 'Člověk, který něco viděl nebo slyšel. Musí mluvit pravdu, ale může se mýlit.'],
    ['Důkaz', 'search', 'Cokoli, čím se něco prokazuje: výpověď svědka, záznam z kamery, otisk prstu, listina.'],
    ['Alibi', 'clock', 'Důkaz, že obviněný byl v době činu někde jinde.'],
    ['Státní zástupce', 'users', 'Zastupuje stát. Podává obžalobu a u soudu žádá potrestání obviněného.'],
    ['Obžaloba', 'doc', 'Návrh státního zástupce, aby soud obviněného uznal vinným.'],
    ['Hlavní líčení', 'scale', 'Hlavní jednání u soudu. Provádějí se důkazy, vyslýchají svědci a nakonec soud vynese rozsudek.'],
    ['Rozsudek', 'gavel', 'Rozhodnutí soudu o vině a trestu. Obžalovaný může být odsouzen, nebo obžaloby zproštěn.'],
    ['Zproštění obžaloby', 'check', 'Soud rozhodne, že se čin nestal, že ho obžalovaný nespáchal, nebo že se to neprokázalo.'],
    ['Námitka', 'alert', 'Když se někdo ptá nedovoleně, například napovídá odpověď, obhájkyně řekne „Námitka!“ a soudce rozhodne.'],
    ['Sugestivní otázka', 'x', 'Otázka, která napovídá odpověď, například „Že jste ho tam viděla?“. Svědkovi se klást nesmí.']
  ];

  /* ===================== AI ===================== */
  const ZASADY =
    'Jsi součástí vzdělávací hry pro jedenáctiletou dívku, která si hraje na obhájkyni (advokátku) v advokátní kanceláři Pařil & spol. v Brně; šéfem kanceláře je Mgr. Petr Pařil. ' +
    'Hra ji učí pěkný písemný a ústní projev a základy českého trestního řízení. Pravidla: piš spisovnou češtinou srozumitelnou pro dítě; ' +
    'postavy oslovují hráčku „paní advokátko“, u soudu „paní obhájkyně“; žádné drastické detaily, krev, zranění ani vulgarity, i u vážných činů jen věcně a stručně; ' +
    'postup řízení zjednodušeně, ale v souladu s českým trestním řízením; neuváděj čísla paragrafů; nikdy neprozrazuj tajemství případu přímo, hráčka ho musí odhalit sama dobrými otázkami a prací s důkazy.';

  function ctxSpis(sp, uId) {
    const L = [];
    L.push('Název: ' + sp.nazev + '. Trestný čin: ' + sp.trestnyCin + '. Obvinění: ' + sp.obvineni);
    L.push('Klient je ve vazbě: ' + (sp.klientVeVazbe ? 'ano' : 'ne') + '.');
    L.push('Osoby (údaje „ví“ a „tají“ jsou tajné, znají je jen ty postavy):');
    (sp.osoby || []).forEach(o => L.push('- id "' + o.id + '": ' + o.jmeno + ', ' + roleLabel(o) + '. ' + (o.popis || '') + ' Povaha: ' + (o.povaha || '') + ' Ví: ' + (o.coVi || '') + ' Tají nebo se plete: ' + (o.coTaji || '-')));
    L.push('TAJEMSTVÍ PŘÍPADU (neprozrazuj): ' + JSON.stringify(sp.tajemstvi || {}));
    if (sp.mistoCinu) L.push('Místo činu: ' + (sp.mistoCinu.popis || '') + ' Detaily k objevení: ' + (sp.mistoCinu.detaily || []).join('; '));
    L.push('Stopy, které hráčka zatím má na nástěnce: ' + ((sp.stopy || []).map(s => s.text + (s.rozpor ? ' (označila jako rozpor)' : '')).join('; ') || 'žádné'));
    const done = ukony(sp.id).filter(u => u.stav === 'hotovo' && u.id !== uId && u.hodnoceni);
    if (done.length) L.push('Předchozí úkony: ' + done.map(u => u.nazev + ' – ' + (u.hodnoceni.shrnuti || '') + ' ' + (u.hodnoceni.vysledek || '')).join(' | '));
    const pod = podaniList(sp.id).filter(p => p.stav === 'podano');
    if (pod.length) L.push('Podání, která hráčka podala: ' + pod.map(p => p.typ + ': ' + String(p.text || '').slice(0, 500)).join(' | '));
    if ((sp.dokumenty || []).length) L.push('Listiny ve spisu, které hráčka zná: ' + sp.dokumenty.map(d => d.nazev).join('; '));
    if (sp.spisPolicie) L.push(sp.spisPolicieDoruceno ? 'Kopii policejního spisu už hráčka dostala.' : 'Policejní spis (' + sp.spisPolicie.dokumenty.map(d => d.nazev).join('; ') + ') hráčka zatím nemá; kopii dostane, až o ni písemně požádá policii. Obsah těchto listin: ' + sp.spisPolicie.dokumenty.map(d => d.nazev + ': ' + d.text).join(' || '));
    const po = postaAll().filter(p => p.spisId === sp.id && (p.smer === 'odchozi' || p.doruceno <= now())).slice(0, 8);
    if (po.length) L.push('Poslední pošta: ' + po.map(p => (p.smer === 'odchozi' ? 'hráčka → ' + p.komuNazev : p.od + ' → hráčka') + ': ' + p.predmet).join(' | '));
    if (sp.stav !== 'uzavreny') L.push('Klient je stále ve vazbě: ' + (sp.klientVeVazbe ? 'ano' : 'ne, je na svobodě') + '.');
    return L.join('\n');
  }
  function pokynySefa(sp, typ, extra) {
    const t = [];
    if (sp.pokynVse) t.push(sp.pokynVse);
    if (sp.pokynyTyp && sp.pokynyTyp[typ]) t.push(sp.pokynyTyp[typ]);
    if (extra) t.push(extra);
    return t.length ? '\nTAJNÉ POKYNY ŠÉFA KANCELÁŘE (dodržuj je přednostně, hráčce je neprozrazuj): ' + t.join(' ') : '';
  }

  function prepisText(sp, u, max) {
    const lines = (u.prepis || []).map(r => {
      if (r.kdo === 'advokatka') return 'Advokátka: ' + r.text;
      if (r.kdo === 'system') return '[' + r.text + ']';
      const o = osoba(sp, r.kdo);
      return (o ? o.jmeno + ' (' + roleLabel(o) + ')' : r.kdo) + ': ' + r.text;
    });
    return (max ? lines.slice(-max) : lines).join('\n') || '(zatím nic)';
  }

  const POKYNY_TYP = {
    navsteva: 'Rozhovor obhájkyně s klientem ve vazební věznici. Klient je nervózní, ale obhájkyni věří; dozorce nemluví.',
    vazebni_zasedani: 'Soud rozhoduje o vazbě. Soudce vede jednání: zahájí ho, státní zástupce zdůvodní vazbu (hrozba útěku, ovlivňování svědků nebo pokračování v trestné činnosti), soudce se zeptá obviněného a pak dá slovo obhájkyni. Soudce chce slyšet konkrétní důvody, proč vazba není nutná. Rozhodnutí o vazbě v replikách nevyhlašuj.',
    vyslech_svedka: 'Výslech svědka na policii za přítomnosti obhájkyně. Policista nejdřív položí pár otázek a pak dá obhájkyni prostor. Svědek odpovídá podle toho, co ví, a může se plést.',
    misto_cinu: 'Ohledání místa činu. Policista obhájkyni provází, popisuje, co je vidět, a odpovídá na otázky. Detaily místa prozrazuj, jen když se na ně hráčka zeptá nebo se tam podívá.',
    hlavni_liceni: 'Hlavní líčení u soudu. Soudce vede jednání: státní zástupce přednese obžalobu, obžalovaný vypovídá, pak výslech svědků (nejdřív soud a státní zástupce, potom obhájkyně), důkazy a závěrečné řeči. Svědky přivolává soudce. Rozsudek v replikách nevyhlašuj, vyhlásí se až při vyhodnocení.'
  };

  function promptTurn(sp, u, start) {
    const T = UKON[u.typ] || {};
    const ucast = (u.ucastnici || []).map(id => osoba(sp, id)).filter(Boolean);
    return ZASADY + '\n\n## Případ\n' + ctxSpis(sp, u.id) +
      '\n\n## Probíhající úkon\nTyp: ' + (u.nazev || T.nazev) + '. Místo: ' + T.misto + '.\nÚčastníci kromě hráčky: ' + ucast.map(o => 'id "' + o.id + '" = ' + o.jmeno + ' (' + roleLabel(o) + ')').join(', ') + '.\n' +
      (POKYNY_TYP[u.typ] || '') + pokynySefa(sp, u.typ, u.pokyn) +
      '\n\n## Dosavadní průběh\n' + prepisText(sp, u, 40) +
      '\n\n## Tvůj úkol\n' + (start
        ? 'Úkon právě začíná. Krátce ho zahaj ústy postav (například dozorce přivede klienta a klient pozdraví, nebo soudce zahájí jednání). Skonči tak, aby byla na řadě hráčka.'
        : 'Odehraj reakci postav na poslední slova advokátky.') +
      '\nPravidla: mluví jen účastníci úkonu; nejvýš 3 repliky, každá nejvýš 3 krátké věty; postavy prozradí, co vědí, jen když se hráčka zeptá dost přesně; mohou se mýlit nebo zapírat podle svých tajných údajů; na nejasnou nebo napovídající otázku reagují přirozeně (zmatek, soudce upozorní). Nikdy nemluv za advokátku. Když hráčka právě odhalila důležitou novou informaci, uveď ji v "novaStopa", jinak null.' +
      '\nOdpověz pouze JSON ve tvaru {"repliky":[{"osoba":"<id účastníka>","text":"..."}],"novaStopa":null}. Nová stopa má tvar {"text":"krátký popis, nejvýš 12 slov","ikona":"jedna z: ' + A.STOPA_IKONY.join(', ') + '"}.';
  }

  function promptEval(sp, u) {
    let extra = '';
    if (u.typ === 'vazebni_zasedani') extra = '\nRozhodni také, jak soud o vazbě rozhodl, podle síly argumentů obhájkyně a podle případu. Pole "klientPropusten" nastav na true nebo false a výsledek popiš ve "vysledek".';
    if (u.typ === 'hlavni_liceni') extra = '\nVynes rozsudek. Pokud obhajoba prokázala nevinu nebo vzbudila rozumnou pochybnost (podle tajemství a důkazů, které zazněly), soud obžalovaného zprostí obžaloby; jinak ho uzná vinným. Pole "rozsudek" vyplň jako {"vyrok":"zprostil obžaloby" nebo "uznal vinným","oduvodneni":"2–3 věty srozumitelné dítěti"}. U viny uveď jen přiměřený trest bez drastických podrobností.';
    return ZASADY + '\n\n## Případ\n' + ctxSpis(sp, u.id) + pokynySefa(sp, u.typ, u.pokyn) + '\n\n## Úkon: ' + u.nazev + '\n## Přepis\n' + prepisText(sp, u, 80) +
      '\n\n## Tvůj úkol\nÚkon skončil. Jako laskavý, ale náročný šéf kanceláře vyhodnoť práci hráčky (11 let). Hodnoť hlavně ústní projev: srozumitelnost, jedna otázka = jedna věc, nenapovídání, zdvořilost, logiku argumentů. Buď konkrétní, odkazuj na to, co opravdu řekla.' + extra +
      '\nOdpověz pouze JSON: {"shrnuti":"co se při úkonu zjistilo, 2–3 věty","povedlo":["1–3 položky"],"zlepsit":["1–3 položky"],"vysledek":"jedna věta o výsledku úkonu","klientPropusten":null,"rozsudek":null,"noveStopy":[{"text":"nejvýš 12 slov","ikona":"..."}],"dalsiKrok":"co doporučuješ udělat dál, 1 věta"}. Do "noveStopy" dej jen důležité informace z úkonu, které hráčka ještě nemá na nástěnce (může být prázdné).';
  }

  function promptHint(sp, u) {
    return ZASADY + '\n\n## Případ\n' + ctxSpis(sp, u.id) + '\n\n## Úkon: ' + u.nazev + '\n## Průběh\n' + prepisText(sp, u, 20) +
      '\n\n## Tvůj úkol\nJsi šéf kanceláře a potichu radíš své mladé kolegyni. Dej jednu konkrétní radu (nejvýš 2 krátké věty), na co se zeptat nebo co udělat dál. Neprozraď tajemství ani řešení. Oslov ji „paní advokátko“. Odpověz jen textem rady.';
  }

  function promptPodani(sp, p, text) {
    return ZASADY + '\n\n## Případ\n' + 'Název: ' + sp.nazev + '. Obvinění: ' + sp.obvineni + '. Klient: ' + ((osoba(sp, 'klient') || {}).jmeno || '') + '. Ve vazbě: ' + (sp.klientVeVazbe ? 'ano' : 'ne') + '.\nStopy hráčky: ' + (sp.stopy || []).map(s => s.text).join('; ') +
      '\n\n## Podání\nDruh: ' + p.typ + '.' + (p.lhuta ? ' Lhůta: ' + fmtDate(p.lhuta) + '.' : '') + '\nText hráčky:\n"""\n' + text + '\n"""' +
      '\n\n## Tvůj úkol\nJsi šéf kanceláře a opravuješ podání své mladé kolegyně (11 let). Buď laskavý, konkrétní a stručný. Posuď: 1) strukturu – zda obsahuje části komu (soud), kdo píše a za koho, věc, co se stalo, proč (důvody a důkazy), návrh (co má soud udělat), datum a podpis; 2) věcnost a přesvědčivost – opírá se o důkazy, ne o dojmy; 3) češtinu – pravopis, čárky, velká písmena, délku vět. ' +
      'Dej nejvýš 4 nejdůležitější rady. U rady, která se týká konkrétního místa, uveď v "citace" přesný úryvek doslova z textu (nejvýš 10 slov), jinak prázdný řetězec.' +
      '\nOdpověz pouze JSON: {"celkove":"1–2 věty","povedlo":["..."],"zlepsit":[{"citace":"...","rada":"..."}],"casti":{"komu":true,"kdo":true,"vec":true,"coSeStalo":true,"proc":true,"navrh":true,"podpis":true}}';
  }

  function promptCase(delka, cin, namet) {
    return ZASADY + '\n\nVytvoř nový trestní případ pro hru.\nParametry:\n- délka: ' + (delka === 'dlouhy' ? 'dlouhý spis na několik týdnů, 5–7 úkonů' : 'krátký případ na jedno odpoledne, 3–4 úkony') +
      '\n- trestný čin: ' + cin + '\n- námět od šéfa kanceláře: ' + (namet || 'žádný, vymysli sám') +
      '\nPožadavky:\n- realistický, zjednodušený průběh českého trestního řízení; obviněný je klientem kanceláře Pařil & spol.; děj v Brně nebo okolí; všechna jména a firmy jsou smyšlené.\n' +
      '- napínavá detektivní zápletka s aspoň jedním rozporem ve výpovědích nebo důkazech, který lze odhalit dobrými otázkami; klient může, ale nemusí být vinen (častěji je nevinen nebo vina nejde prokázat).\n' +
      '- bez drastických detailů i u vážných činů.\n' +
      '- osoby: klient (id "klient", role "klient"), soudce (id "soudce", role "soudce"), státní zástupce (id "zastupce", role "statni_zastupce"), policista (id "policista", role "policista") a 1–3 svědci (id "svedek1", "svedek2"…, role "svedek"); volitelně role "poskozeny" nebo "znalec".\n' +
      '- vzhled: pohlavi "m" nebo "z"; vek "mlady", "stredni" nebo "starsi"; vlasy "cerne", "hnede", "blond", "zrzave", "sede" nebo "zadne".\n' +
      '- dokumenty: 2–4 zjednodušené listiny ze spisu (například usnesení o zahájení trestního stíhání, úřední záznam policie, protokol o výslechu svědka); každá nejvýš 120 slov, úřední, ale srozumitelný jazyk.\n' +
      '- stopy: 2–4 výchozí stopy ze spisu; ikona jedna z: ' + A.STOPA_IKONY.join(', ') + '.\n' +
      '- plán: posloupnost úkonů typů navsteva, vazebni_zasedani, vyslech_svedka, misto_cinu, podani, hlavni_liceni; je-li klient ve vazbě, zařaď vazební zasedání; poslední je vždy hlavni_liceni; u typu podani napiš do "nazev" druh podání. U vyslech_svedka uveď v "osoby" id svědka.\n' +
      'Odpověz pouze JSON v tomto tvaru:\n' +
      '{"nazev":"Případ …","trestnyCin":"…","obvineni":"Klient je obviněn, že … (1 věta)","uvod":"zadání od šéfa pro paní advokátku, 2–4 věty","klientVeVazbe":true,' +
      '"osoby":[{"id":"klient","jmeno":"…","role":"klient","popis":"kdo to je, 1 věta","povaha":"jak mluví a chová se","coVi":"co ví a co se z jeho pohledu stalo","coTaji":"co tají, kde se plete nebo lže","vzhled":{"pohlavi":"m","vek":"mlady","vlasy":"hnede"}}],' +
      '"dokumenty":[{"nazev":"…","text":"…"}],"stopy":[{"text":"…","ikona":"kamera","zdroj":"odkud stopa je"}],' +
      '"mistoCinu":{"popis":"2 věty","detaily":["detail k objevení při ohledání"]},' +
      '"tajemstvi":{"coSeOpravduStalo":"…","klientJeVinen":false,"skutecnyPachatel":"…","klicovyRozpor":"…","jakToOdhalit":"…"},' +
      '"plan":[{"typ":"navsteva","nazev":"…","cil":"co má paní advokátka zjistit","osoby":[]}]}';
  }

  function aiErr(e) {
    const c = e && e.code;
    if (c === 'cancelled') return null;
    const m = {
      not_granted: 'AI není povolená. Obnov stránku a povol Claude, jinak postavy nemůžou mluvit.',
      sampling_disabled: 'AI není pro tento účet dostupná.',
      rate_limited: 'Teď je toho na AI moc najednou. Zkus to za chvilku.',
      invalid_json: 'Postavy se trochu zamotaly. Zkus to prosím znovu.',
      refused: 'Na tohle AI neodpoví. Zkus to říct jinak.',
      session_expired: 'Je potřeba se znovu přihlásit do Claude.'
    };
    return m[c] || 'Něco se nepovedlo. Zkus to prosím znovu.';
  }
  function needAI() { if (!S.sample) { toast('AI tu není dostupná. Aplikace musí běžet na claude.ai.'); return false; } return true; }

  /* ===================== Hlas ===================== */
  const VOICE = { soudce: 'glassy', statni_zastupce: 'airy', klient: 'rounded', policista: 'airy', svedek: 'buttery', znalec: 'glassy', poskozeny: 'rounded' };
  function speakLines(lines) {
    if (!S.speakOn || !lines.length) return;
    if (S.tts && !S.ttsBroken) {
      S.tts.speak(lines.map(l => ({ text: String(l.text).slice(0, 1900), voice: l.voice || 'buttery', language: 'cs' }))).catch(e => {
        const c = e && e.code;
        if (['invalid_request', 'invalid_argument', 'unsupported', 'unsupported_language', 'capability_disabled', 'capability_removed', 'not_granted'].includes(c)) { S.ttsBroken = true; speakFallback(lines); }
      });
      return;
    }
    speakFallback(lines);
  }
  function speakFallback(lines) {
    try {
      const ss = window.speechSynthesis; if (!ss) return;
      ss.cancel();
      const v = ss.getVoices().find(x => /^cs/i.test(x.lang));
      lines.forEach(l => { const ut = new SpeechSynthesisUtterance(l.text); ut.lang = 'cs-CZ'; if (v) ut.voice = v; ss.speak(ut); });
    } catch (e) { /* bez hlasu */ }
  }
  function stopSpeaking() {
    try { if (S.tts && S.tts.stop) S.tts.stop(); } catch (e) { /* nic */ }
    try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* nic */ }
  }
  function micToggle(target) {
    if (!S.dict) { toast('Mikrofon funguje jen v prohlížeči Google Chrome.'); return; }
    if (S.listening) {
      const t = S.dictTarget;
      S.dict.stop().then(() => { if (t === 'chat') setTimeout(sendChat, 120); }).catch(() => {});
      return;
    }
    S.dictTarget = target;
    stopSpeaking();
    S.dict.start().catch(e => {
      if (e && e.code === 'not_granted') toast('Mikrofon není povolený. Můžeš psát.');
      else if (e && e.code !== 'dismissed') toast('Mikrofon se nepodařilo zapnout.');
    });
  }

  /* ===================== Akce: úkony ===================== */
  async function aiTurn(start) {
    const u0 = get(S.ukonId); if (!u0) return;
    const sp = spis(u0.spisId);
    S.busy = start ? 'Úkon začíná…' : 'Postavy přemýšlí…'; S.busyKind = 'turn'; render();
    try {
      const res = await S.sample.json(promptTurn(sp, u0, start), { modelTier: 'quick', cache: false });
      const u = get(u0.id);
      const ids = u.ucastnici || [];
      const rep = (res && Array.isArray(res.repliky) ? res.repliky : []).filter(r => r && r.text).slice(0, 4)
        .map(r => ({ kdo: ids.includes(r.osoba) ? r.osoba : (osoba(sp, r.osoba) ? r.osoba : ids[0]), text: String(r.text), cas: now() }));
      if (!rep.length) throw { code: 'invalid_json' };
      u.prepis = (u.prepis || []).concat(rep);
      if (res.novaStopa && res.novaStopa.text) {
        u.navrhStopy = (u.navrhStopy || []).concat([{ id: newId('s'), text: String(res.novaStopa.text), ikona: res.novaStopa.ikona || 'poznamka', zdroj: u.nazev }]);
      }
      if (u.stav === 'naplanovano') u.stav = 'probiha';
      S.lastSpeaker = rep[rep.length - 1].kdo;
      S.scrollChat = true;
      await put(u);
      speakLines(rep.map(r => { const o = osoba(sp, r.kdo); return { text: r.text, voice: VOICE[o && o.role] || 'buttery' }; }));
    } catch (e) {
      const m = aiErr(e); if (m) toast(m);
    } finally { S.busy = null; S.busyKind = null; render(); }
  }

  function sendChat(textOverride) {
    if (S.busy) return;
    const text = String(textOverride != null ? textOverride : (S.drafts.chat || '')).trim();
    if (!text || !needAI()) return;
    const u = get(S.ukonId); if (!u || u.stav === 'hotovo') return;
    u.prepis = (u.prepis || []).concat([{ kdo: 'advokatka', text: text, cas: now() }]);
    if (textOverride == null) S.drafts.chat = '';
    S.scrollChat = true;
    put(u).then(() => aiTurn(false));
  }

  async function ukonEnd() {
    if (S.busy || !needAI()) return;
    const u0 = get(S.ukonId); const sp0 = spis(u0.spisId);
    if (!(u0.prepis || []).some(r => r.kdo === 'advokatka')) { toast('Nejdřív něco řekni nebo se na něco zeptej.'); return; }
    S.modal = null;
    S.busy = 'Šéf hodnotí tvou práci…'; S.busyKind = 'eval'; render();
    try {
      const res = await S.sample.json(promptEval(sp0, u0), { modelTier: 'default', cache: false });
      const u = get(u0.id); const sp = get(sp0.id);
      u.stav = 'hotovo'; u.hotovoKdy = now();
      u.hodnoceni = {
        shrnuti: res.shrnuti || '', povedlo: res.povedlo || [], zlepsit: res.zlepsit || [], vysledek: res.vysledek || '',
        dalsiKrok: res.dalsiKrok || '', rozsudek: res.rozsudek || null, klientPropusten: res.klientPropusten
      };
      (res.noveStopy || []).forEach(s => { if (s && s.text) u.navrhStopy = (u.navrhStopy || []).concat([{ id: newId('s'), text: String(s.text), ikona: s.ikona || 'poznamka', zdroj: u.nazev }]); });
      sp.denik = (sp.denik || []).concat([{ cas: now(), text: 'Dokončen úkon: ' + u.nazev }]);
      if (u.typ === 'vazebni_zasedani' && res.klientPropusten === true) { sp.klientVeVazbe = false; sp.denik.push({ cas: now(), text: 'Soud propustil klienta z vazby.' }); }
      if (u.typ === 'hlavni_liceni' && res.rozsudek) { sp.stav = 'uzavreny'; sp.rozsudek = res.rozsudek; sp.uzavreno = now(); sp.faze = 'Rozhodnuto'; }
      else if (u.typ === 'hlavni_liceni') sp.faze = 'Řízení před soudem';
      await put(u); await put(sp);
      S.scrollChat = true;
    } catch (e) { const m = aiErr(e); if (m) toast(m); }
    finally { S.busy = null; S.busyKind = null; render(); }
  }

  async function askHint() {
    if (S.busy || !needAI()) return;
    const u = get(S.ukonId); const sp = spis(u.spisId);
    S.busy = 'Šéf přemýšlí o radě…'; S.busyKind = 'hint'; render();
    try {
      const r = await S.sample(promptHint(sp, u), { modelTier: 'quick', cache: false });
      S.hint = { ukon: u.id, text: r.text.trim() };
    } catch (e) { const m = aiErr(e); if (m) toast(m); }
    finally { S.busy = null; S.busyKind = null; render(); }
  }

  function pinStopa(sp, s) {
    const n = (sp.stopy || []).length;
    const x = 3 + (n % 3) * 33 + (hashStr(s.id) % 4);
    const y = 4 + (Math.floor(n / 3) % 3) * 30 + (hashStr(s.id + 'y') % 5);
    sp.stopy = (sp.stopy || []).concat([{ id: s.id || newId('s'), text: s.text, ikona: s.ikona || 'poznamka', zdroj: s.zdroj || '', x: x, y: y, rozpor: false }]);
  }

  /* ===================== Akce: podání ===================== */
  let podTimer = null;
  function schedulePodSave() { clearTimeout(podTimer); podTimer = setTimeout(savePodText, 1500); }
  function savePodText() {
    clearTimeout(podTimer);
    const p = get(S.podaniId); if (!p || p.stav === 'podano') return Promise.resolve();
    const t = S.drafts['pod-' + p.id];
    if (t == null || t === p.text) return Promise.resolve();
    p.text = t; p.upraveno = now();
    return put(p);
  }
  async function checkPodani() {
    if (S.busy || !needAI()) return;
    await savePodText();
    const p0 = get(S.podaniId); const sp = spis(p0.spisId);
    const text = (p0.text || '').trim();
    if (text.length < 30) { toast('Napiš toho ještě trochu víc, ať má šéf co číst.'); return; }
    S.busy = 'Šéf čte tvé podání…'; S.busyKind = 'pod'; render();
    try {
      const res = await S.sample.json(promptPodani(sp, p0, text), { modelTier: 'default', cache: false });
      const p = get(p0.id);
      p.zpetnaVazba = { celkove: res.celkove || '', povedlo: res.povedlo || [], zlepsit: (res.zlepsit || []).slice(0, 4), casti: res.casti || {}, textVerze: text, kdy: now() };
      p.kontrol = (p.kontrol || 0) + 1;
      await put(p);
    } catch (e) { const m = aiErr(e); if (m) toast(m); }
    finally { S.busy = null; S.busyKind = null; render(); }
  }
  async function podatPodani() {
    await savePodText();
    const p = get(S.podaniId); const sp = get(p.spisId);
    if ((p.text || '').trim().length < 30) { toast('Podání je moc krátké.'); return; }
    p.stav = 'podano'; p.podanoKdy = now(); p.poLhute = !!(p.lhuta && now() > p.lhuta);
    sp.denik = (sp.denik || []).concat([{ cas: now(), text: 'Podáno k soudu: ' + p.typ + (p.poLhute ? ' (po lhůtě)' : '') }]);
    S.modal = null;
    await put(p); await put(sp);
    toast(p.poLhute ? 'Podání odešlo, ale lhůta už bohužel uplynula.' : 'Podání odešlo k soudu. Výborně!');
    if (/stížnost|propuštění/i.test(p.typ) && sp.klientVeVazbe) rozhodnutiOStiznosti(p);
  }

  /* ===================== Akce: šéf ===================== */
  async function hashPin(pin) {
    try {
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('advokatka:' + pin));
      return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) { return 'h' + hashStr('advokatka:' + pin); }
  }
  function defaultUcast(sp, typ, svedekId) {
    const by = r => (sp.osoby || []).filter(o => o.role === r).map(o => o.id);
    switch (typ) {
      case 'navsteva': return by('klient');
      case 'vazebni_zasedani': return by('soudce').concat(by('statni_zastupce'), by('klient'));
      case 'vyslech_svedka': return by('policista').concat(svedekId && osoba(sp, svedekId) ? [svedekId] : by('svedek').slice(0, 1));
      case 'misto_cinu': return by('policista');
      case 'hlavni_liceni': return by('soudce').concat(by('statni_zastupce'), by('klient'), by('svedek'), by('poskozeny'), by('znalec'));
      default: return by('klient');
    }
  }
  function makeUkon(sp, typ, kdy, o) {
    o = o || {};
    const T = UKON[typ];
    let nazev = T.nazev;
    if (typ === 'vyslech_svedka' && o.svedek) { const sv = osoba(sp, o.svedek); if (sv) nazev = 'Výslech: ' + sv.jmeno; }
    return {
      id: newId('ukon'), druh: 'ukon', spisId: sp.id, typ: typ, nazev: o.nazev || nazev, kdy: kdy,
      stav: 'naplanovano', ucastnici: defaultUcast(sp, typ, o.svedek), pokyn: o.pokyn || '', domluveno: !!o.domluveno,
      prepis: [], navrhStopy: [], otazky: [], hodnoceni: null, vytvoreno: now()
    };
  }
  function makePodani(sp, typ, lhuta) {
    return { id: newId('podani'), druh: 'podani', spisId: sp.id, typ: typ, text: '', lhuta: lhuta || null, stav: 'rozpracovano', zpetnaVazba: null, komentar: '', vytvoreno: now(), upraveno: now() };
  }
  async function addVzkaz(text, spisId) {
    const v = get('vzkazy') || { id: 'vzkazy', druh: 'vzkazy', items: [] };
    v.items = (v.items || []).concat([{ id: newId('v'), text: text, cas: now(), precteno: false, spisId: spisId || null }]).slice(-40);
    await put(v);
  }

  /* ---------- Data a balíčky (připravené případy, režie, vložení z chatu) ---------- */
  const DEN_LOK = ['v neděli', 'v pondělí', 'v úterý', 've středu', 've čtvrtek', 'v pátek', 'v sobotu'];
  function dateMap() {
    const d0 = new Date(); const day = 86400000;
    const f = d => d.getDate() + '. ' + (d.getMonth() + 1) + '. ' + d.getFullYear();
    const cin = new Date(d0.getTime() - 2 * day), po = new Date(d0.getTime() - day);
    return { '{DNES}': f(d0), '{DEN_CINU}': f(cin), '{V_DEN_CINU}': DEN_LOK[cin.getDay()] + ' ' + f(cin), '{DEN_PO}': f(po) };
  }
  function fillDates(o, m) {
    if (typeof o === 'string') return o.replace(/\{DNES\}|\{DEN_CINU\}|\{V_DEN_CINU\}|\{DEN_PO\}/g, k => m[k]);
    if (Array.isArray(o)) return o.map(x => fillDates(x, m));
    if (o && typeof o === 'object') { const r = {}; Object.keys(o).forEach(k => { r[k] = fillDates(o[k], m); }); return r; }
    return o;
  }
  function normOsoba(o) {
    return { id: String(o.id), jmeno: o.jmeno || 'Neznámý', role: ROLE[o.role] ? o.role : 'svedek', popis: o.popis || '', povaha: o.povaha || '', coVi: o.coVi || '', coTaji: o.coTaji || '', vzhled: o.vzhled || {} };
  }
  function buildSpis(d, delka, namet) {
    const sp = {
      id: newId('spis'), druh: 'spis', cislo: (spisy().length + 1) + '/' + new Date().getFullYear(),
      nazev: d.nazev || 'Nový případ', trestnyCin: d.trestnyCin || '', obvineni: d.obvineni || '', uvod: d.uvod || '',
      klientVeVazbe: !!d.klientVeVazbe, faze: d.faze || 'Vyšetřování', stav: 'aktivni', delka: delka || 'dlouhy',
      osoby: (d.osoby || []).filter(o => o && o.id).map(normOsoba),
      dokumenty: (d.dokumenty || []).filter(x => x && x.nazev).map(x => ({ id: newId('d'), nazev: x.nazev, text: x.text || '', pridano: now() })),
      stopy: [], spojeni: [], tajemstvi: d.tajemstvi || {}, mistoCinu: d.mistoCinu || null,
      plan: (d.plan || []).filter(p => p && (UKON[p.typ] || p.typ === 'podani')).map(p => ({ typ: p.typ, nazev: p.nazev || '', cil: p.cil || '', osoby: p.osoby || [] })),
      pokynVse: '', pokynyTyp: {}, rezie: [], denik: [{ cas: now(), text: 'Spis přidělen.' }], vytvoreno: now(), namet: namet || '',
      spisPolicie: d.spisPolicie && (d.spisPolicie.dokumenty || []).length ? {
        dokumenty: d.spisPolicie.dokumenty.filter(x => x && x.nazev).map(x => ({ nazev: x.nazev, text: x.text || '' })),
        stopy: (d.spisPolicie.stopy || []).filter(x => x && x.text)
      } : null,
      spisPolicieDoruceno: false,
      detektiv: d.detektiv && d.detektiv.jmeno ? { jmeno: d.detektiv.jmeno, popis: d.detektiv.popis || '' } : null,
      nalezy: (d.nalezy || []).filter(n => n && n.id && n.kdo).map(n => Object.assign({}, n, { doruceno: null, cekaNaDoruceni: false }))
    };
    if (!osoba(sp, 'klient')) sp.osoby.unshift(normOsoba({ id: 'klient', jmeno: 'Klient', role: 'klient' }));
    (d.stopy || []).forEach(s => { if (s && s.text) pinStopa(sp, { id: newId('s'), text: s.text, ikona: s.ikona, zdroj: s.zdroj }); });
    return sp;
  }
  function makePosta(sp, m) {
    const dok = m.prilohaDok ? (sp.dokumenty || []).find(d => d.nazev === m.prilohaDok) : null;
    return {
      id: newId('posta'), druh: 'posta', spisId: sp.id, smer: 'prichozi', od: m.od || 'Neznámý odesílatel', predmet: m.predmet || '(bez předmětu)',
      text: m.text || '', cas: now(), doruceno: now() + Math.max(0, Number(m.zaMinut) || 0) * 60000, precteno: false,
      prilohaDokId: dok ? dok.id : null, prilohaNazev: dok ? dok.nazev : null, akce: m.akce || null, akceHotovo: false
    };
  }
  /* Použije balíček změn na spis. Vrací pole popisů, co se stalo. */
  async function applyBalicek(b, spisId) {
    const log = [];
    let sp;
    if (b.novySpis) {
      sp = buildSpis(b.novySpis, b.delka || 'dlouhy', b.namet || '');
      log.push('Nový spis: ' + sp.nazev);
    } else {
      sp = get(spisId);
      if (!sp) throw new Error('Spis nenalezen');
    }
    if (b.tajemstvi && typeof b.tajemstvi === 'object') { sp.tajemstvi = Object.assign({}, sp.tajemstvi || {}, b.tajemstvi); log.push('Upraveno tajemství případu'); }
    (b.osoby || []).forEach(o => {
      if (!o || !o.id) return;
      const ex = osoba(sp, o.id);
      if (ex) { Object.keys(o).forEach(k => { if (k !== 'id' && o[k] !== '' && o[k] != null) ex[k] = o[k]; }); log.push('Upravena osoba: ' + ex.jmeno); }
      else { sp.osoby.push(normOsoba(o)); log.push('Nová osoba: ' + (o.jmeno || o.id)); }
    });
    if (!b.novySpis) (b.dokumenty || []).forEach(x => { if (x && x.nazev) { sp.dokumenty = (sp.dokumenty || []).concat([{ id: newId('d'), nazev: x.nazev, text: x.text || '', pridano: now() }]); log.push('Nová listina: ' + x.nazev); } });
    if (!b.novySpis) (b.stopy || []).forEach(s => { if (s && s.text) { pinStopa(sp, { id: newId('s'), text: s.text, ikona: s.ikona || 'poznamka', zdroj: s.zdroj || 'Nové ve spisu' }); log.push('Nová stopa: ' + s.text); } });
    if (b.pokynVse) { sp.pokynVse = String(b.pokynVse); log.push('Trvalý pokyn pro postavy'); }
    if (b.pokynyTyp && typeof b.pokynyTyp === 'object') {
      sp.pokynyTyp = sp.pokynyTyp || {};
      Object.keys(b.pokynyTyp).forEach(k => { if (b.pokynyTyp[k]) { sp.pokynyTyp[k] = String(b.pokynyTyp[k]); log.push('Pokyn pro ' + k); } });
    }
    if (b.plan && Array.isArray(b.plan) && !b.novySpis) { sp.plan = b.plan.filter(p => p && (UKON[p.typ] || p.typ === 'podani')); log.push('Upraven plán případu'); }
    sp.rezie = (sp.rezie || []).concat([{ cas: now(), text: b.shrnuti || log.join('; ') || 'Změna' }]).slice(-50);
    await put(sp);
    for (const m of (b.posta || [])) { if (m && (m.text || m.predmet)) { await put(makePosta(sp, m)); log.push('Pošta: ' + (m.predmet || '') + (m.zaMinut ? ' (za ' + m.zaMinut + ' min)' : '')); } }
    for (const p of (b.podani || [])) { if (p && p.typ) { await put(makePodani(sp, p.typ, p.lhutaDni ? endOfDay(now() + p.lhutaDni * 86400000) : null)); log.push('Podání na stůl: ' + p.typ); } }
    for (const id of (b.zrusitUkony || [])) {
      const u = S.docs.get(id);
      if (u && u.druh === 'ukon' && u.spisId === sp.id && u.stav !== 'hotovo') { remove(u.id); log.push('Zrušeno: ' + u.nazev); }
    }
    for (const u of (b.ukony || [])) {
      if (!u || !UKON[u.typ]) continue;
      const kdy = u.kdy === 'hned' || !u.kdy ? now() : (fromLocalInput(u.kdy) || now());
      await put(makeUkon(sp, u.typ, kdy, { svedek: u.svedek, pokyn: u.pokyn || '', domluveno: true }));
      log.push('Naplánováno: ' + UKON[u.typ].nazev + ' na ' + fmtDate(kdy, true));
    }
    if ((b.znameOsoby || []).length) {
      sp.znameOsoby = Array.from(new Set((sp.znameOsoby || []).concat(b.znameOsoby.filter(id => osoba(sp, id)))));
      sp.skryteOsoby = (sp.skryteOsoby || []).filter(id => !b.znameOsoby.includes(id));
      log.push('Paní advokátka nově zná: ' + b.znameOsoby.map(id => (osoba(sp, id) || {}).jmeno || id).join(', '));
    }
    if (b.vzkaz) { await addVzkaz(String(b.vzkaz), sp.id); log.push('Vzkaz od šéfa'); }
    return { sp: sp, log: log };
  }
  function endOfDay(ts) { const d = new Date(ts); d.setHours(23, 59, 0, 0); return d.getTime(); }

  async function importPripad(idx) {
    const pr = (window.PRIPADY || [])[idx];
    if (!pr) return;
    const b = fillDates(clone(pr), dateMap());
    b.delka = 'dlouhy';
    const r = await applyBalicek(b, null);
    toast('Spis „' + r.sp.nazev + '“ je připravený a pošta čeká v datové schránce.');
  }

  /* ---------- Pošta ---------- */
  const PRAVIDLA_POSTA = {
    vezeni: 'Odpovídáš jako oddělení výkonu vazby Vazební věznice Brno. Návštěvy obhájců jsou možné každý den od 8:00 do 18:00. Návštěvu potvrdíš, jen když zpráva obsahuje: kdo přijde (jméno advokátky a kancelář), za kým (jméno obviněného) a navržený den a čas. Pokud něco chybí nebo je čas mimo dobu návštěv nebo už uplynul, zdvořile požádej o doplnění a akci nevytvářej. Pokud vše sedí, návštěvu potvrď, připomeň, ať si vezme plnou moc, a nastav "akce":{"typ":"navsteva","kdy":"RRRR-MM-DDTHH:MM"} v místním čase. Piš úředně a stručně, podepiš se „Vazební věznice Brno, oddělení výkonu vazby“.',
    policie: 'Odpovídáš jako vyšetřovatel případu (osoba s rolí policista). Odpovídáš věcně a zdvořile. Když obhájkyně požádá o účast u výslechu konkrétního svědka nebo o ohledání místa činu a navrhne čas, vyhov a nastav "akce":{"typ":"vyslech_svedka","svedek":"<id svědka>","kdy":"RRRR-MM-DDTHH:MM"} nebo {"typ":"misto_cinu","kdy":"…"}. Když čas nenavrhne, navrhni ho sám (nejdříve za hodinu, mezi 8:00 a 18:00). Když obhájkyně požádá o nahlédnutí do spisu nebo o kopii spisu a ještě ji nedostala, zkontroluj, že uvedla, o kterého obviněného jde a že je jeho obhájkyně (plná moc). Pokud ano, napiš, že kopii spisu posíláš v příloze, vyjmenuj přiložené listiny a nastav "akce":{"typ":"kopie_spisu"}; obsah listin do dopisu nepřepisuj. Pokud něco chybí, zdvořile požádej o doplnění a akci nevytvářej. Pokud kopii už dostala, odpověz, že nové listiny zatím nejsou. Nic z tajemství nevyzrazuj.',
    detektiv: 'Odpovídáš jako soukromý detektiv, kterého kancelář najímá (jméno a povahu najdeš v sekci Detektiv kanceláře). Paní advokátku oslovuješ „paní advokátko“, jsi kamarádský, ale profesionální. Úkol splníš jen tak, jak ti ho zadala: kam jít, co prověřit, s kým mluvit. Když zadání chybí místo nebo cíl, zeptej se, co přesně máš udělat. Smíš mluvit s lidmi, kteří chtějí mluvit, chodit po veřejných místech, se souhlasem majitelky galerie se podívat do prostor galerie a pořizovat záznamy. Nesmíš se nikam vloupat, otevírat cizí zamčené věci ani prohledávat cizí byt, auto nebo sklad – to je práce pro policii, a když po tobě něco takového chce, vysvětli to a doporuč napsat policii. Napiš zprávu o tom, co jsi udělal a zjistil (věcně, 80–160 slov). Pokud zadání splňuje podmínku některého z možných nálezů, napiš, že nález přikládáš, ale jeho obsah do zprávy nepřepisuj. Šifry nikdy nerozluštíš za ni. Podepiš se svým jménem.',
    soud: 'Odpovídáš jako kancelář Městského soudu v Brně. Odpovídáš stručně a úředně. O vazbě ani o vině v dopise nerozhoduješ; když hráčka žádá o propuštění, odpověz, že musí podat řádnou stížnost nebo žádost o propuštění z vazby (na psacím stole).',
    zastupce: 'Odpovídáš jako státní zástupce (osoba s rolí statni_zastupce). Jsi sebevědomý, stručný a nic nevyzrazuješ.',
    klient: 'Odpovídáš dopisem z vazby jako klient, podle jeho povahy a tajných údajů. Krátce a osobně.',
    rodina: 'Odpovídáš jako příbuzná klienta (osoba s rolí rodina), ustaraná a ochotná pomoct, podle svých údajů.'
  };
  function promptOdpoved(sp, msg) {
    const d = new Date();
    return ZASADY + '\n\n## Případ\n' + ctxSpis(sp) + pokynySefa(sp, 'posta') +
      '\n\n## Dnes je ' + fmtDate(now()) + ' (místní čas ' + toLocalInput(now()) + ', ' + DEN_LOK[d.getDay()].replace(/^ve? /, '') + ').' +
      '\n\n## Paní advokátka poslala zprávu\nKomu: ' + msg.komuNazev + '\nPředmět: ' + msg.predmet + '\nText:\n"""\n' + msg.text + '\n"""' +
      (sp.detektiv ? '\n\n## Detektiv kanceláře\n' + sp.detektiv.jmeno + ' – ' + (sp.detektiv.popis || '') : '') +
      nalezyPrompt(sp, msg.komu) +
      '\n\n## Tvůj úkol\n1) Odpověz za adresáta. ' + (PRAVIDLA_POSTA[msg.komu] || '') +
      '\n2) Jako šéf kanceláře krátce ohodnoť její písemný projev (oslovení, srozumitelnost, úplnost, pravopis): nejvýš 2 věci, které se povedly, a 2, které zlepšit.' +
      '\nOdpověz pouze JSON: {"odpoved":{"od":"…","predmet":"…","text":"…"},"akce":null,"hodnoceni":{"povedlo":["…"],"zlepsit":["…"]}}';
  }
  // Nálezy: předem připravené listiny a stopy, které hráčka získá, když správně zadá úkol detektivovi nebo policii.
  function nalezyDostupne(sp, komu) {
    const hotove = new Set((sp.nalezy || []).filter(n => n.doruceno).map(n => n.id));
    return (sp.nalezy || []).filter(n => !n.doruceno && !n.cekaNaDoruceni && n.kdo === komu && (n.predpoklad || []).every(id => hotove.has(id)));
  }
  function nalezyPrompt(sp, komu) {
    const d = nalezyDostupne(sp, komu);
    if (!d.length) return '';
    return '\n\n## Možné nálezy (tajné – hráčce je neprozrazuj, musí si je zasloužit)\n' + d.map(n => '- id "' + n.id + '": hráčka ho získá, když ' + n.podminka).join('\n') +
      '\nKdyž zpráva podmínku některého nálezu jasně splňuje, přidej do odpovědi "akce":{"typ":"nalez","nalezy":["id"]} (může jich být víc). Když ji splňuje jen napůl, nález nedávej a doptej se. Obsah nálezů do textu odpovědi nepiš – přijdou jako přílohy.';
  }
  function checkAkce(sp, a, komu) {
    if (a && a.typ === 'nalez') {
      const ok = new Set(nalezyDostupne(sp, komu).map(n => n.id));
      const ids = (Array.isArray(a.nalezy) ? a.nalezy : []).filter(id => ok.has(id));
      return ids.length ? { typ: 'nalez', nalezy: ids } : null;
    }
    if (a && a.typ === 'kopie_spisu') return (sp.spisPolicie && !sp.spisPolicieDoruceno) ? { typ: 'kopie_spisu' } : null;
    if (!a || !UKON[a.typ]) return null;
    let kdy = a.kdy ? fromLocalInput(a.kdy) : null;
    if (!kdy || kdy < now() + 3 * 60000) kdy = now() + 10 * 60000;
    if (kdy > now() + 60 * 86400000) return null;
    const r = { typ: a.typ, kdy: kdy };
    if (a.typ === 'vyslech_svedka') { if (!osoba(sp, a.svedek)) return null; r.svedek = a.svedek; }
    return r;
  }
  async function sendPosta() {
    if (S.busy || !needAI()) return;
    const sp = spis(S.drafts['m-spis'] || S.spisId || (aktivniSpisy()[0] || {}).id);
    if (!sp) { toast('Zatím nemáš žádný spis.'); return; }
    const komu = S.drafts['m-komu'] || 'vezeni';
    const predmet = (S.drafts['m-predmet'] || '').trim();
    const text = (S.drafts['m-text'] || '').trim();
    if (!predmet) { toast('Napiš předmět zprávy.'); return; }
    if (text.length < 20) { toast('Zpráva je moc krátká.'); return; }
    const out = { id: newId('posta'), druh: 'posta', spisId: sp.id, smer: 'odchozi', komu: komu, komuNazev: instNazev(komu), predmet: predmet, text: text, cas: now(), hodnoceni: null };
    await put(out);
    S.drafts['m-predmet'] = ''; S.drafts['m-text'] = ''; S.compose = false; S.postaTab = 'out'; S.postaSel = out.id;
    S.busy = 'Zpráva se odesílá…'; render();
    try {
      const res = await S.sample.json(promptOdpoved(sp, out), { modelTier: 'default', cache: false });
      const o2 = get(out.id); o2.hodnoceni = res.hodnoceni || null; await put(o2);
      if (res.odpoved && res.odpoved.text) {
        const akce = checkAkce(sp, res.akce, komu);
        let delay = akce && akce.typ === 'kopie_spisu' ? 15 : (komu === 'klient' ? 6 : (komu === 'rodina' ? 3 : 2));
        if (komu === 'detektiv') delay = 30;
        if (akce && akce.typ === 'nalez') {
          const ns = (sp.nalezy || []).filter(n => akce.nalezy.includes(n.id));
          ns.forEach(n => { delay = Math.max(delay, Number(n.zaMinut) || 0, n.nejdrive ? Math.ceil((n.nejdrive - now()) / 60000) : 0); n.cekaNaDoruceni = true; });
          await put(sp);
        }
        if (komu === 'detektiv') await put(makePosta(sp, { od: sp.detektiv ? sp.detektiv.jmeno : 'Detektiv kanceláře', predmet: 'Re: ' + predmet, text: 'Paní advokátko, zadání mám, pouštím se do toho. Zprávu Vám pošlu, jakmile budu hotový.\n\n' + (sp.detektiv ? sp.detektiv.jmeno : ''), zaMinut: 1 }));
        await put(makePosta(sp, { od: res.odpoved.od || instNazev(komu), predmet: res.odpoved.predmet || ('Re: ' + predmet), text: res.odpoved.text, zaMinut: delay, akce: akce }));
        setTimeout(tickPosta, delay * 60000 + 1500);
      }
      toast('Zpráva odeslána. Odpověď přijde do datové schránky.');
    } catch (e) { const m = aiErr(e); if (m) toast(m + ' Zpráva odešla, ale odpověď se nepodařilo zařídit.'); }
    finally { S.busy = null; render(); }
  }
  const ohlaseno = new Set();
  let tickInit = false;
  async function tickPosta() {
    if (!S.ready || !profil()) return;
    const due = all('posta').filter(p => p.smer === 'prichozi' && p.doruceno <= now());
    let nove = 0;
    for (const p of due) {
      if (!ohlaseno.has(p.id)) { ohlaseno.add(p.id); if (tickInit && !p.precteno) nove++; }
      if (p.akce && !p.akceHotovo) {
        const m = get(p.id); const sp = get(p.spisId);
        m.akceHotovo = true;
        if (sp) {
          if (m.akce.typ === 'kopie_spisu') {
            if (sp.spisPolicie && !sp.spisPolicieDoruceno) {
              const nove = sp.spisPolicie.dokumenty.map(x => ({ id: newId('d'), nazev: x.nazev, text: x.text, pridano: now() }));
              sp.dokumenty = (sp.dokumenty || []).concat(nove);
              (sp.spisPolicie.stopy || []).forEach(x => pinStopa(sp, { id: newId('s'), text: x.text, ikona: x.ikona, zdroj: x.zdroj }));
              sp.spisPolicieDoruceno = true;
              sp.denik = (sp.denik || []).concat([{ cas: now(), text: 'Doručena kopie policejního spisu.' }]);
              m.prilohy = nove.map(x => ({ id: x.id, nazev: x.nazev }));
              await put(sp);
            }
          } else if (m.akce.typ === 'nalez') {
            const nove = [];
            for (const n of (sp.nalezy || []).filter(x => (m.akce.nalezy || []).includes(x.id) && !x.doruceno)) {
              (n.dokumenty || []).forEach(x => { const d = { id: newId('d'), nazev: x.nazev, text: x.text, pridano: now() }; sp.dokumenty = (sp.dokumenty || []).concat([d]); nove.push(d); });
              (n.stopy || []).forEach(x => pinStopa(sp, { id: newId('s'), text: x.text, ikona: x.ikona, zdroj: x.zdroj }));
              if ((n.znameOsoby || []).length) sp.znameOsoby = Array.from(new Set((sp.znameOsoby || []).concat(n.znameOsoby)));
              n.doruceno = now(); n.cekaNaDoruceni = false;
              sp.denik = (sp.denik || []).concat([{ cas: now(), text: 'Nový nález: ' + n.nazev }]);
              if (n.propusteni && sp.klientVeVazbe) { sp.klientVeVazbe = false; sp.denik.push({ cas: now(), text: 'Klient byl propuštěn z vazby.' }); }
            }
            if (nove.length) m.prilohy = nove.map(x => ({ id: x.id, nazev: x.nazev }));
            await put(sp);
          } else if (m.akce.typ === 'propusteni') {
            sp.klientVeVazbe = false; sp.denik = (sp.denik || []).concat([{ cas: now(), text: 'Soud propustil klienta z vazby.' }]);
            await put(sp);
          } else if (UKON[m.akce.typ]) {
            await put(makeUkon(sp, m.akce.typ, m.akce.kdy, { svedek: m.akce.svedek, domluveno: true }));
            sp.denik = (sp.denik || []).concat([{ cas: now(), text: 'Domluveno: ' + UKON[m.akce.typ].nazev + ' – ' + fmtDate(m.akce.kdy) }]);
            await put(sp);
          }
        }
        await put(m);
      }
    }
    tickInit = true;
    if (nove) toast(nove === 1 ? 'Přišla nová zpráva do datové schránky.' : 'Přišly nové zprávy do datové schránky.');
  }

  async function rozhodnutiOStiznosti(p0) {
    const sp = spis(p0.spisId);
    if (!sp || !sp.klientVeVazbe || !S.sample) return;
    const krajsky = /stížnost/i.test(p0.typ);
    try {
      const res = await S.sample.json(ZASADY + '\n\n## Případ\n' + ctxSpis(sp) + pokynySefa(sp, 'stiznost') +
        '\n\n## Podání obhájkyně: ' + p0.typ + (p0.poLhute ? ' (podáno PO LHŮTĚ)' : '') + '\n"""\n' + p0.text + '\n"""' +
        '\n\n## Tvůj úkol\nJsi ' + (krajsky ? 'Krajský soud v Brně a rozhoduješ o stížnosti proti usnesení o vzetí do vazby' : 'Městský soud v Brně a rozhoduješ o žádosti o propuštění z vazby') +
        '. Rozhodni podle síly argumentů obhájkyně a podle toho, co je zatím ve spisu doloženo (ne podle tajemství). Stížnost podanou po lhůtě zamítni jako opožděnou. Pokud jsou argumenty přesvědčivé (například doložené alibi, důvod vazby odpadl), klienta propusť, případně se slibem nebo dohledem. ' +
        'Napiš zjednodušené usnesení srozumitelné pro dítě (do 120 slov).\nOdpověz pouze JSON: {"propustit":true,"predmet":"…","text":"…"}', { modelTier: 'default', cache: false });
      await put(makePosta(sp, { od: krajsky ? 'Krajský soud v Brně' : 'Městský soud v Brně', predmet: res.predmet || 'Rozhodnutí o vazbě', text: res.text || '', zaMinut: 20, akce: res.propustit ? { typ: 'propusteni' } : null }));
      setTimeout(tickPosta, 20 * 60000 + 1500);
    } catch (e) { /* rozhodnutí lze poslat ručně přes Režii */ }
  }

  /* ---------- Režie ---------- */
  function promptRezie(sp, pokyn) {
    const done = ukony(sp.id).filter(u => u.stav === 'hotovo');
    return ZASADY + '\n\n## Případ (úplné údaje)\n' + ctxSpis(sp) +
      '\nOsoby jako JSON: ' + JSON.stringify(sp.osoby) +
      '\nTrvalé pokyny: ' + JSON.stringify({ pokynVse: sp.pokynVse || '', pokynyTyp: sp.pokynyTyp || {} }) +
      '\nCo už v úkonech zaznělo: ' + (done.map(u => u.nazev + ': ' + prepisText(sp, u, 30)).join('\n---\n') || 'zatím nic') +
      '\n\n## Pokyn šéfa kanceláře (rodiče), jak má děj pokračovat\n"""\n' + pokyn + '\n"""' +
      '\n\n## Tvůj úkol\nJsi režisér hry. Navrhni konkrétní změny, které pokyn splní a navážou na dosavadní děj. Měň jen to, co pokyn vyžaduje. Nové informace doručuj hráčce realisticky: poštou do datové schránky (od policie, soudu, klienta, rodiny…) nebo jako listinu přiloženou k poště, ne rovnou jako hotové stopy. Postavám dej tajné pokyny, jak se mají v dalších úkonech chovat. Pokud by něco odporovalo tomu, co už zaznělo, napiš to do "upozorneni" a navrhni, jak rozpor vysvětlit.' +
      '\nOdpověz pouze JSON (pole, která neměníš, vynech nebo nech prázdná): {"shrnuti":"co se změní, 1–3 věty","upozorneni":["…"],"tajemstvi":{"coSeOpravduStalo":"…","klientJeVinen":false,"skutecnyPachatel":"…","klicovyRozpor":"…","jakToOdhalit":"…"},' +
      '"osoby":[{"id":"existující nebo nové id","jmeno":"…","role":"klient|soudce|statni_zastupce|policista|svedek|znalec|poskozeny|rodina","popis":"…","povaha":"…","coVi":"…","coTaji":"…","vzhled":{"pohlavi":"m|z","vek":"mlady|stredni|starsi","vlasy":"cerne|hnede|blond|zrzave|sede|zadne"}}],' +
      '"dokumenty":[{"nazev":"…","text":"…"}],"posta":[{"od":"…","predmet":"…","text":"…","prilohaDok":"název přiložené listiny nebo prázdné","zaMinut":0}],' +
      '"pokynVse":"","pokynyTyp":{"navsteva":"","vazebni_zasedani":"","vyslech_svedka":"","misto_cinu":"","hlavni_liceni":"","posta":"","stiznost":""},"vzkaz":""}';
  }
  async function rezieNavrh() {
    if (S.busy || !needAI()) return;
    const sp = spis(S.drafts['r-spis'] || (aktivniSpisy()[0] || {}).id);
    const pokyn = (S.drafts['r-pokyn'] || '').trim();
    if (!sp || !pokyn) { toast('Vyberte spis a napište pokyn.'); return; }
    S.busy = 'Režisér připravuje návrh změn…'; render();
    try {
      const res = await S.sample.json(promptRezie(sp, pokyn), { modelTier: 'complex', cache: false });
      // listiny přiložené k poště se musí do spisu dostat i tehdy, když je AI neuvede zvlášť
      S.rezieNavrh = { spisId: sp.id, b: res };
    } catch (e) { const m = aiErr(e); if (m) toast(m); }
    finally { S.busy = null; render(); }
  }
  function balicekPreview(b) {
    const li = [];
    if (b.novySpis) li.push('<li><strong>Nový spis:</strong> ' + esc(b.novySpis.nazev) + '</li>');
    if (b.shrnuti) li.push('<li><strong>Shrnutí:</strong> ' + esc(b.shrnuti) + '</li>');
    (b.upozorneni || []).filter(Boolean).forEach(u => li.push('<li style="color:#B8361F"><strong>Pozor:</strong> ' + esc(u) + '</li>'));
    if (b.tajemstvi && Object.values(b.tajemstvi).some(v => v !== '' && v != null)) li.push('<li><strong>Tajemství:</strong> ' + esc(b.tajemstvi.coSeOpravduStalo || '') + ' <em>Pachatel: ' + esc(b.tajemstvi.skutecnyPachatel || '') + '</em></li>');
    (b.osoby || []).forEach(o => li.push('<li><strong>Osoba:</strong> ' + esc(o.jmeno || o.id) + (o.coTaji ? ' – tají: ' + esc(o.coTaji) : '') + '</li>'));
    (b.dokumenty || []).forEach(d => li.push('<li><strong>Listina:</strong> ' + esc(d.nazev) + '<div class="small muted" style="white-space:pre-wrap">' + esc(d.text) + '</div></li>'));
    (b.posta || []).forEach(m => li.push('<li><strong>Pošta od ' + esc(m.od) + ':</strong> ' + esc(m.predmet) + (m.zaMinut ? ' (doručit za ' + esc(m.zaMinut) + ' min)' : '') + '<div class="small muted" style="white-space:pre-wrap">' + esc(m.text) + '</div></li>'));
    (b.stopy || []).forEach(s => li.push('<li><strong>Stopa:</strong> ' + esc(s.text) + '</li>'));
    if (b.pokynVse) li.push('<li><strong>Trvalý pokyn:</strong> ' + esc(b.pokynVse) + '</li>');
    Object.keys(b.pokynyTyp || {}).forEach(k => { if (b.pokynyTyp[k]) li.push('<li><strong>Pokyn (' + esc(k) + '):</strong> ' + esc(b.pokynyTyp[k]) + '</li>'); });
    (b.podani || []).forEach(p => li.push('<li><strong>Podání:</strong> ' + esc(p.typ) + '</li>'));
    (b.zrusitUkony || []).forEach(id => { const u = S.docs.get(id); li.push('<li><strong>Zrušit úkon:</strong> ' + esc(u ? u.nazev + ' ' + fmtDate(u.kdy, true) : id) + '</li>'); });
    (b.ukony || []).forEach(u => li.push('<li><strong>Úkon:</strong> ' + esc((UKON[u.typ] || {}).nazev || u.typ) + (u.kdy && u.kdy !== 'hned' ? ' – ' + esc(fmtDate(fromLocalInput(u.kdy) || now(), true)) : '') + (u.pokyn ? '<div class="small muted">' + esc(u.pokyn) + '</div>' : '') + '</li>'));
    if ((b.znameOsoby || []).length) li.push('<li><strong>Nově zná:</strong> ' + esc(b.znameOsoby.join(', ')) + '</li>');
    if (b.vzkaz) li.push('<li><strong>Vzkaz od šéfa:</strong> ' + esc(b.vzkaz) + '</li>');
    return '<ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px">' + (li.join('') || '<li>Žádné změny.</li>') + '</ul>';
  }
  async function genCase() {
    if (S.genStatus || !needAI()) return;
    const delka = S.drafts['n-delka'] || 'kratky';
    const cin = S.drafts['n-cin'] || 'Krádež';
    const namet = (S.drafts['n-namet'] || '').trim();
    S.genStatus = 'Vymýšlím nový případ. Může to trvat 1–2 minuty…'; render();
    try {
      const res = await S.sample.json(promptCase(delka, cin, namet), {
        modelTier: 'complex', cache: false,
        onText: ({ text }) => { const el = document.getElementById('genStatus'); if (el) el.textContent = 'Píšu spis… ' + Math.min(99, Math.round(text.length / 55)) + ' %'; }
      });
      if (!res || !Array.isArray(res.osoby) || !res.osoby.length) throw { code: 'invalid_json' };
      const sp = {
        id: newId('spis'), druh: 'spis', cislo: (spisy().length + 1) + '/' + new Date().getFullYear(),
        nazev: res.nazev || 'Nový případ', trestnyCin: res.trestnyCin || cin, obvineni: res.obvineni || '', uvod: res.uvod || '',
        klientVeVazbe: !!res.klientVeVazbe, faze: 'Vyšetřování', stav: 'aktivni', delka: delka,
        osoby: res.osoby.filter(o => o && o.id).map(o => ({ id: String(o.id), jmeno: o.jmeno || 'Neznámý', role: ROLE[o.role] ? o.role : 'svedek', popis: o.popis || '', povaha: o.povaha || '', coVi: o.coVi || '', coTaji: o.coTaji || '', vzhled: o.vzhled || {} })),
        dokumenty: (res.dokumenty || []).filter(d => d && d.nazev).map(d => ({ id: newId('d'), nazev: d.nazev, text: d.text || '' })),
        stopy: [], spojeni: [], tajemstvi: res.tajemstvi || {}, mistoCinu: res.mistoCinu || null,
        plan: (res.plan || []).filter(p => p && (UKON[p.typ] || p.typ === 'podani')).map(p => ({ typ: p.typ, nazev: p.nazev || '', cil: p.cil || '', osoby: p.osoby || [] })),
        denik: [{ cas: now(), text: 'Spis přidělen.' }], vytvoreno: now(), namet: namet
      };
      if (!osoba(sp, 'klient')) sp.osoby.unshift({ id: 'klient', jmeno: 'Klient', role: 'klient', popis: '', povaha: '', coVi: '', coTaji: '', vzhled: {} });
      (res.stopy || []).forEach(s => { if (s && s.text) pinStopa(sp, { id: newId('s'), text: s.text, ikona: s.ikona, zdroj: s.zdroj }); });
      await put(sp);
      // první úkony
      const steps = sp.plan.filter(p => UKON[p.typ] || p.typ === 'podani');
      const toSchedule = delka === 'kratky' ? steps : steps.slice(0, 1);
      let t = now();
      for (const st of toSchedule) {
        if (st.typ === 'podani') {
          const typ = PODANI_TYPY.find(x => st.nazev && x.toLowerCase().indexOf(st.nazev.toLowerCase().slice(0, 12)) >= 0) || st.nazev || PODANI_TYPY[0];
          await put(makePodani(sp, typ, null));
        } else {
          await put(makeUkon(sp, st.typ, t, { svedek: (st.osoby || [])[0], domluveno: true }));
          t += 60000;
        }
      }
      await addVzkaz((sp.uvod || 'Paní advokátko, máte na stole nový spis.') + (delka === 'dlouhy' ? ' Další úkony spolu naplánujeme.' : ''), sp.id);
      S.drafts['n-namet'] = '';
      toast('Spis „' + sp.nazev + '“ leží na stole paní advokátky.');
    } catch (e) { const m = aiErr(e); if (m) toast(m); }
    finally { S.genStatus = null; render(); }
  }

  async function scheduleFromForm(hned) {
    const sp = spis(S.drafts['f-spis'] || (aktivniSpisy()[0] || {}).id);
    if (!sp) { toast('Nejdřív přidělte spis.'); return; }
    const typ = S.drafts['f-typ'] || 'navsteva';
    const kdy = hned ? now() : fromLocalInput(S.drafts['f-kdy'] || toLocalInput(now()));
    if (!kdy) { toast('Vyplňte den a čas.'); return; }
    if (typ === 'podani') {
      const lh = S.drafts['f-lhuta'] ? fromLocalInput(S.drafts['f-lhuta']) : null;
      await put(makePodani(sp, S.drafts['f-ptyp'] || PODANI_TYPY[0], lh));
      toast('Podání je na psacím stole.');
    } else {
      await put(makeUkon(sp, typ, kdy, { svedek: S.drafts['f-svedek'], pokyn: (S.drafts['f-pokyn'] || '').trim(), domluveno: S.drafts['f-dom'] !== false }));
      toast('Naplánováno: ' + UKON[typ].nazev + ', ' + fmtDate(kdy) + '.');
    }
    S.drafts['f-pokyn'] = '';
  }

  /* ===================== Pohledy ===================== */
  function header() {
    const nav = [['kancelar', 'Kancelář'], ['spisy', 'Spisy'], ['posta', 'Datová schránka'], ['diar', 'Diář'], ['knihovna', 'Knihovna']];
    const on = v => (S.view === v || (v === 'spisy' && ['spis', 'ukon', 'podani'].includes(S.view)));
    const nep = neprectene();
    return '<header class="top"><div class="wrap topin">' +
      '<button class="brand" data-act="go" data-arg="kancelar" aria-label="Do kanceláře"><div class="logo">P&amp;S</div><div><div class="bn">Pařil &amp; spol.</div><div class="bs">advokátní kancelář</div></div></button>' +
      '<nav class="nav" aria-label="Hlavní menu">' + nav.map(([v, l]) => '<button class="navb ' + (on(v) ? 'on' : '') + '" data-act="go" data-arg="' + v + '">' + l + (v === 'posta' && nep ? ' <span class="badge">' + nep + '</span>' : '') + '</button>').join('') + '</nav>' +
      '<button class="iconbtn" data-act="toggleSpeak" aria-label="' + (S.speakOn ? 'Vypnout hlas postav' : 'Zapnout hlas postav') + '" title="' + (S.speakOn ? 'Postavy mluví nahlas' : 'Postavy mlčí') + '">' + icon(S.speakOn ? 'speaker' : 'speakerOff', 20) + '</button>' +
      (S.role === 'hrac' ? '' : '<button class="sefb" data-act="go" data-arg="sef">' + icon(S.role === 'sef' ? 'users' : 'lock', 18) + ' Šéf kanceláře</button>') +
      (S.ucty ? '<button class="sefb" data-act="logout" title="Odhlásit">' + icon('exit', 18) + ' Odhlásit</button>' : '') +
      '</div></header>';
  }
  function banners() {
    let s = '';
    if (S.loadErr) s += '<div class="banner err">' + esc(S.loadErr) + '</div>';
    if (S.ready && !S.sample) s += '<div class="banner">AI tu není dostupná. Postavy budou mluvit, až aplikaci otevřeš na claude.ai.</div>';
    return s;
  }
  function overlays() {
    let s = '';
    if (S.busy) s += '<div class="busy" role="status"><div class="spin"></div>' + esc(S.busy) + '</div>';
    if (S.toast) s += '<div class="toast" role="status">' + esc(S.toast) + '</div>';
    if (S.modal) s += '<div class="overlay" data-act="closeModal"><div class="modal" role="dialog" aria-modal="true" data-stop="1">' + modalBody() + '</div></div>';
    return s;
  }

  function view() {
    if (!S.ready) return '<div class="empty" style="padding-top:120px"><div class="spin" style="margin:0 auto 14px"></div>Otevírám kancelář…</div>';
    if (S.view === 'sef' && S.role === 'hrac') S.view = 'kancelar';
    if (S.view === 'sef') return sefView() + overlays();
    if (!profil()) {
      if (S.role === 'sef') { S.view = 'sef'; return sefView() + overlays(); }
      return onboarding() + overlays();
    }
    let body = '';
    switch (S.view) {
      case 'spisy': body = spisyView(); break;
      case 'spis': body = spisView(); break;
      case 'ukon': body = ukonView(); break;
      case 'podani': body = podaniView(); break;
      case 'knihovna': body = knihovnaView(); break;
      case 'diar': body = diarView(); break;
      case 'posta': body = postaView(); break;
      default: body = kancelarView();
    }
    return header() + '<main class="wrap">' + banners() + body + '</main>' + overlays();
  }

  function onboarding() {
    return '<main class="wrap" style="max-width:920px">' + banners() +
      '<div class="scene" style="margin-top:10px">' + A.SCENE_KANCELAR + '</div>' +
      '<div class="card" style="margin-top:18px">' +
      '<div class="kicker">Advokátní kancelář Pařil &amp; spol.</div>' +
      '<h1 class="h1">Vítej v kanceláři, paní advokátko!</h1>' +
      '<p class="lead">Budeš obhajovat klienty, vyslýchat svědky, hledat stopy a psát podání k soudu. Šéf kanceláře ti bude přidělovat spisy.</p>' +
      '<div class="field" style="margin-top:16px;max-width:420px"><label for="podpis">Jak se jmenuješ? Tvé jméno bude pod podáními.</label>' +
      '<input id="podpis" class="inp" data-draft="podpis" autocomplete="off" placeholder="Jméno a příjmení"></div>' +
      '<button class="btn primary" style="margin-top:14px" data-act="onboard">' + icon('door', 20) + ' Nastoupit do kanceláře</button>' +
      '</div>' +
      (S.ucty ? '<p class="small muted" style="text-align:center;margin-top:14px">Nejsi paní advokátka? <button class="linkbtn" data-act="logout">Odhlásit se</button></p>' : '') +
      '</main>';
  }

  function kancelarView() {
    const h = new Date().getHours();
    const pozdrav = h < 10 ? 'Dobré ráno' : (h < 18 ? 'Dobrý den' : 'Dobrý večer');
    const act = aktivniSpisy();
    const nx = nextUkon();
    const vz = vzkazy();
    const unread = vz.filter(v => !v.precteno).length;
    const last = vz[vz.length - 1];
    const lhuty = podaniList().filter(p => p.stav !== 'podano' && isActiveSpis(p.spisId));
    const sp = act[0];
    let s = '<div style="margin-bottom:16px"><div class="kicker">' + esc(fmtDate(now(), false)) + '</div>' +
      '<h1 class="h1">' + pozdrav + ', paní advokátko!</h1>' +
      '<p class="lead">' + (act.length ? 'Na stole máš ' + act.length + ' ' + plural(act.length, 'rozpracovaný spis', 'rozpracované spisy', 'rozpracovaných spisů') + '. Klikni na cokoli v kanceláři.' : 'Zatím nemáš žádný spis. Šéf kanceláře ti brzy nějaký přidělí.') + '</p></div>';
    s += '<div class="scene">' + A.SCENE_KANCELAR +
      '<button class="hot gold" style="left:52%;top:50%" data-act="openSpisy">' + icon('folder', 18) + ' Spisy</button>' +
      '<button class="hot" style="left:53%;top:6%" data-act="go" data-arg="diar">' + icon('calendar', 18) + ' Diář</button>' +
      '<button class="hot" style="left:29%;top:4%" data-act="go" data-arg="knihovna">' + icon('book', 18) + ' Knihovna zákonů</button>' +
      '<button class="hot" style="left:63%;top:72%" data-act="vzkazy">' + icon('chat', 18) + ' Vzkazy od šéfa' + (unread ? ' <span class="badge">' + unread + '</span>' : '') + '</button>' +
      '<button class="hot green" style="right:2%;top:26%" data-act="vyjezd">' + icon('exit', 18) + ' Výjezd</button>' +
      '<button class="hot ' + (neprectene() ? 'gold' : '') + '" style="left:5%;top:60%" data-act="go" data-arg="posta">' + icon('mail', 18) + ' Datová schránka' + (neprectene() ? ' <span class="badge">' + neprectene() + '</span>' : '') + '</button>' +
      '</div>';
    s += '<div class="grid3" style="margin-top:20px">';
    const nep = neprectene();
    if (nep) {
      const posl = dorucene().filter(p => !p.precteno)[0];
      s += '<section class="card" style="border-color:#B8361F;background:#FFF7F5"><div class="cardhead"><div class="ic" style="background:#FDE3DE">' + icon('mail', 28, '#B8361F') + '</div><div><div class="kicker" style="font-size:13px;color:#B8361F">Nová pošta</div><h2>' + nep + ' ' + plural(nep, 'nepřečtená zpráva', 'nepřečtené zprávy', 'nepřečtených zpráv') + '</h2></div></div>' +
        '<p class="muted" style="margin:0 0 12px">Od: ' + esc(posl.od) + ' – ' + esc(posl.predmet) + '</p><button class="btn primary" data-act="go" data-arg="posta">Otevřít datovou schránku</button></section>';
    }
    // nejbližší úkon
    if (nx) {
      const T = UKON[nx.typ]; const ready = nx.kdy <= now();
      s += '<section class="card"><div class="cardhead"><div class="ic">' + icon(T.ikona, 28) + '</div><div><div class="kicker" style="font-size:13px">Nejbližší úkon</div><h2>' + esc(nx.nazev) + '</h2></div></div>' +
        '<p class="muted" style="margin:0 0 12px">' + esc(T.misto) + ' · ' + esc(fmtDate(nx.kdy)) + '</p>' +
        '<div style="display:flex;align-items:center;gap:10px"><span class="chip ' + (ready ? 'green' : 'gold') + '">' + (ready ? 'Můžeš vyrazit' : esc(relTime(nx.kdy))) + '</span>' +
        '<button class="btn primary" style="margin-left:auto" data-act="openUkon" data-arg="' + nx.id + '">' + (ready ? 'Vyrazit' : 'Podívat se') + '</button></div></section>';
    } else {
      s += '<section class="card"><div class="cardhead"><div class="ic">' + icon('calendar', 28) + '</div><h2>Žádný úkon</h2></div><p class="muted" style="margin:0">Teď nemáš nic naplánováno. Další úkon domluvíš se šéfem.</p></section>';
    }
    // vzkaz
    s += '<section class="card"><div class="cardhead">' + A.avatar({ id: 'sef', role: 'advokatka', vzhled: { pohlavi: 'm', vlasy: 'hnede' } }, 52) +
      '<div><div class="kicker" style="font-size:13px">Vzkaz od šéfa</div><h2>Mgr. Petr Pařil</h2></div></div>' +
      '<p class="muted" style="margin:0 0 10px;font-style:italic">' + (last ? '„' + esc(last.text) + '“' : 'Zatím žádný vzkaz.') + '</p>' +
      (vz.length ? '<button class="btn sm" data-act="vzkazy">Všechny vzkazy' + (unread ? ' (' + unread + ' nové)' : '') + '</button>' : '') + '</section>';
    // zápisník
    if (sp) {
      const roz = (sp.stopy || []).filter(x => x.rozpor).length;
      s += '<section class="card dark"><div class="cardhead"><div class="ic" style="background:#2E3B5C">' + icon('search', 28, '#E0A526') + '</div><div><div class="kicker" style="font-size:13px;color:#E0A526">Detektivní zápisník</div><h2>' + esc(sp.nazev) + '</h2></div></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px"><span class="chip dark">' + (sp.stopy || []).length + ' ' + plural((sp.stopy || []).length, 'stopa', 'stopy', 'stop') + '</span>' +
        (roz ? '<span class="chip red">' + roz + ' ' + plural(roz, 'rozpor', 'rozpory', 'rozporů') + '</span>' : '') +
        '<span class="chip dark">' + osobyZname(sp).length + ' ' + plural(osobyZname(sp).length, 'osoba', 'osoby', 'osob') + '</span></div>' +
        '<button class="btn gold" data-act="openSpis" data-arg="' + sp.id + '" data-tab="nastenka">Otevřít nástěnku stop</button></section>';
    } else {
      s += '<section class="card dark"><div class="cardhead"><div class="ic" style="background:#2E3B5C">' + icon('search', 28, '#E0A526') + '</div><h2>Detektivní zápisník</h2></div><p style="margin:0">Až dostaneš spis, budeš tu mít přehled stop a rozporů.</p></section>';
    }
    lhuty.forEach(p => {
      const sp2 = spis(p.spisId);
      s += '<section class="card"><div class="cardhead"><div class="ic">' + icon('pen', 28) + '</div><div><div class="kicker" style="font-size:13px">Podání k napsání</div><h2>' + esc(p.typ) + '</h2></div></div>' +
        '<p class="muted" style="margin:0 0 12px">' + esc(sp2 ? sp2.nazev : '') + '</p>' +
        '<div style="display:flex;align-items:center;gap:10px">' + (p.lhuta ? '<span class="chip ' + (p.lhuta < now() ? 'red' : 'gold') + '">' + (p.lhuta < now() ? 'Lhůta uplynula' : 'Lhůta ' + esc(relTime(p.lhuta))) + '</span>' : '') +
        '<button class="btn primary" style="margin-left:auto" data-act="openPodani" data-arg="' + p.id + '">Psát</button></div></section>';
    });
    s += '</div>';
    return s;
  }

  function spisyView() {
    const all2 = spisy();
    let s = '<h1 class="h1" style="margin-bottom:16px">Moje spisy</h1>';
    if (!all2.length) return s + '<div class="card empty">Zatím žádné spisy. Šéf kanceláře ti brzy nějaký přidělí.</div>';
    s += '<div class="grid3">';
    all2.forEach(sp => {
      const closed = sp.stav === 'uzavreny';
      s += '<button class="spis-card ' + (closed ? 'closed' : '') + '" data-act="openSpis" data-arg="' + sp.id + '">' +
        '<div class="kicker" style="font-size:13px">Spis č. ' + esc(sp.cislo) + '</div>' +
        '<div style="display:flex;gap:12px;align-items:center">' + A.avatar(osoba(sp, 'klient'), 56) + '<div><div style="font-family:\'Baloo 2\',sans-serif;font-size:22px;font-weight:800;line-height:1.1">' + esc(sp.nazev) + '</div>' +
        '<div class="small muted">' + esc(sp.obvineni) + '</div></div></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px">' + (closed ? '<span class="chip">Uzavřený</span>' : (sp.klientVeVazbe ? '<span class="chip red">' + icon('bars', 14) + ' Klient ve vazbě</span>' : '<span class="chip green">Klient na svobodě</span>')) +
        (closed && sp.rozsudek ? '<span class="chip gold">' + esc(sp.rozsudek.vyrok) + '</span>' : '') + '</div></button>';
    });
    return s + '</div>';
  }

  function spisView() {
    const sp = spis(S.spisId);
    if (!sp) { S.view = 'spisy'; return spisyView(); }
    const kl = osoba(sp, 'klient') || {};
    const tabs = [['nastenka', 'Nástěnka stop'], ['dokumenty', 'Dokumenty ve spisu'], ['osoby', 'Osoby'], ['ukony', 'Úkony a přepisy'], ['podani', 'Moje podání']];
    let s = '<div class="folder"><div class="folder-tab">SPIS č. ' + esc(sp.cislo) + '</div><section class="folder-body">' + A.avatar(kl, 84) +
      '<div style="flex:1 1 320px"><h1 style="margin:0;font-size:32px;line-height:1.1">' + esc(sp.nazev) + '</h1>' +
      '<p style="margin:4px 0 0;font-size:17px">Klient: <strong>' + esc(kl.jmeno) + '</strong> · ' + esc(sp.obvineni) + '</p></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
      (sp.stav === 'uzavreny' ? '<span class="chip">Spis uzavřen</span>' : (sp.klientVeVazbe ? '<span class="chip red">' + icon('bars', 16) + ' Klient ve vazbě</span>' : '<span class="chip green">Klient na svobodě</span>')) +
      '<span class="chip" style="background:#fff;border:2px solid #1F2A44">Fáze: ' + esc(sp.faze || 'Vyšetřování') + '</span></div></section></div>';
    if (sp.rozsudek) {
      s += '<div class="card ' + (/zprost/i.test(sp.rozsudek.vyrok) ? 'good' : '') + '" style="margin-top:16px;display:flex;gap:16px;align-items:center">' + icon('gavel', 44) +
        '<div><div class="kicker">Rozsudek</div><div class="verdict">Soud obžalovaného ' + esc(sp.rozsudek.vyrok) + '.</div><p style="margin:6px 0 0">' + esc(sp.rozsudek.oduvodneni) + '</p></div></div>';
    }
    s += '<nav class="tabs" aria-label="Části spisu">' + tabs.map(([k, l]) => '<button class="tab ' + (S.tab === k ? 'on' : '') + '" data-act="tab" data-arg="' + k + '">' + l + '</button>').join('') + '</nav>';
    if (S.tab === 'dokumenty') s += dokumentyHtml(sp);
    else if (S.tab === 'osoby') s += osobyHtml(sp);
    else if (S.tab === 'ukony') s += ukonyHtml(sp);
    else if (S.tab === 'podani') s += podaniTabHtml(sp);
    else s += nastenkaHtml(sp);
    return s;
  }

  function nastenkaHtml(sp) {
    const st = sp.stopy || [];
    const find = id => st.find(x => x.id === id);
    const lines = (sp.spojeni || []).map(([a, b]) => {
      const A1 = find(a), B1 = find(b); if (!A1 || !B1) return '';
      return '<line x1="' + (A1.x + 13.5) + '" y1="' + (A1.y + 8) + '" x2="' + (B1.x + 13.5) + '" y2="' + (B1.y + 8) + '" stroke="#B8361F" stroke-width="3" vector-effect="non-scaling-stroke"/>';
    }).join('');
    let s = '<div style="display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-bottom:12px">' +
      '<div class="field" style="flex:1 1 320px"><label for="newStopa">Vlastní poznámka na nástěnku</label><input id="newStopa" class="inp" data-draft="newStopa" placeholder="Například: Proč měl klíč jen správce?"></div>' +
      '<button class="btn primary" data-act="addStopa">' + icon('plus', 18) + ' Připíchnout</button></div>';
    if (S.connectFrom) s += '<div class="banner">Teď klikni na druhou stopu, se kterou ji chceš spojit červenou nití. <button class="btn sm" data-act="cancelLink">Zrušit</button></div>';
    s += '<section class="board" aria-label="Nástěnka stop"><svg class="board-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + lines + '</svg>';
    if (!st.length) s += '<div class="empty" style="color:#fff;font-weight:800;padding-top:200px">Nástěnka je zatím prázdná. Stopy najdeš ve spisu a při výjezdech.</div>';
    st.forEach(x => {
      const rot = (hashStr(x.id) % 7) - 3;
      s += '<div class="stopa ' + (x.ikona === 'poznamka' ? 'note ' : '') + (x.rozpor ? 'rozpor ' : '') + (S.connectFrom === x.id ? 'sel' : '') + '" data-sid="' + x.id + '" style="left:' + x.x + '%;top:' + x.y + '%;transform:rotate(' + rot + 'deg)">' +
        '<div class="pin" style="background:' + ['#B8361F', '#2F7A5C', '#E0A526', '#3E6B8A'][hashStr(x.id) % 4] + '"></div>' +
        '<div class="stopa-ic">' + A.stopaIcon(x.ikona, 24) + '</div>' +
        '<div class="stopa-t">' + esc(x.text) + '</div>' + (x.zdroj ? '<div class="stopa-src">' + esc(x.zdroj) + '</div>' : '') +
        (x.rozpor ? '<div class="rozpor-tag">ROZPOR!</div>' : '') +
        '<div class="stopa-tools"><button class="tool" data-act="stopaRozpor" data-arg="' + x.id + '">' + (x.rozpor ? 'Není rozpor' : 'Rozpor!') + '</button>' +
        '<button class="tool" data-act="stopaLink" data-arg="' + x.id + '" aria-label="Spojit nití">' + icon('link', 14) + '</button>' +
        '<button class="tool" data-act="stopaDel" data-arg="' + x.id + '" aria-label="Sundat z nástěnky">' + icon('trash', 14) + '</button></div></div>';
    });
    s += '</section><p class="small muted">Stopy můžeš přetahovat. Tlačítkem s řetízkem je spojíš nití, tlačítkem „Rozpor!“ označíš, co nesedí.</p>';
    return s;
  }

  function dokumentyHtml(sp) {
    const d = sp.dokumenty || [];
    if (!d.length) return '<div class="card empty">Ve spisu zatím nejsou žádné dokumenty.</div>';
    return '<div style="display:flex;flex-direction:column;gap:18px;max-width:860px">' + d.map(x =>
      '<article class="paper" id="dok-' + x.id + '"><div class="stamp">SPIS ' + esc(sp.cislo) + '</div>' + (x.pridano && x.pridano > now() - 3 * 86400000 && x.pridano > (sp.vytvoreno || 0) + 60000 ? '<span class="chip red" style="margin-bottom:8px">NOVÉ</span>' : '') +
      '<h2 style="margin:0 0 10px;font-family:\'Source Serif 4\',Georgia,serif;font-size:21px;max-width:80%">' + esc(x.nazev) + '</h2><div>' + nl2br(x.text) + '</div></article>').join('') + '</div>';
  }

  // Osoby, které hráčka už poznala: klient, ručně odkryté, ti, kdo promluvili v úkonu, a ti, jejichž jméno stojí v listině, doručené poště nebo přepisu.
  function jmenoVTextu(jmeno, T) {
    const parts = String(jmeno || '').split(/\s+/).filter(w => w && !w.includes('.') && /^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/.test(w));
    if (!parts.length) return false;
    const st = w => w.length > 4 ? w.slice(0, -1) : w.slice(0, Math.max(3, w.length - 1));
    const esc_ = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const f = st(parts[0]), l = st(parts[parts.length - 1]);
    if (parts.length > 1 && new RegExp(esc_(f) + '\\S*\\s+' + esc_(l)).test(T)) return true;
    return parts.length > 1 && l.length >= 5 && new RegExp('(^|[^A-Za-zÀ-ž])' + esc_(l)).test(T);
  }
  function znameOsoby(sp) {
    const ids = new Set(['klient'].concat(sp.znameOsoby || []));
    const T = [];
    (sp.dokumenty || []).forEach(d => T.push(d.nazev || '', d.text || ''));
    all('posta').filter(p => p.spisId === sp.id && (p.smer === 'odchozi' || !p.doruceno || p.doruceno <= now())).forEach(p => T.push(p.od || '', p.predmet || '', p.text || ''));
    ukony(sp.id).forEach(u => (u.prepis || []).forEach(r => { if (r.kdo && r.kdo !== 'advokatka') ids.add(r.kdo); T.push(r.text || ''); }));
    (sp.stopy || []).forEach(x => T.push(x.text || ''));
    const txt = T.join('\n');
    (sp.osoby || []).forEach(o => { if (!ids.has(o.id) && jmenoVTextu(o.jmeno, txt)) ids.add(o.id); });
    (sp.skryteOsoby || []).forEach(id => { if (id !== 'klient') ids.delete(id); });
    return ids;
  }
  const osobyZname = sp => { const z = znameOsoby(sp); return (sp.osoby || []).filter(o => z.has(o.id)); };

  function osobyHtml(sp) {
    const zn = osobyZname(sp);
    return '<p class="muted" style="margin:0 0 12px">Lidé, které už v tomto případu znáš. Další přibudou, až se o nich dozvíš z listin, pošty nebo výslechů.</p><div class="grid3">' + zn.map(o =>
      '<div class="card" style="display:flex;gap:14px;align-items:flex-start">' + A.avatar(o, 72) +
      '<div><div class="kicker" style="font-size:12px">' + esc(roleLabel(o)) + '</div><h2 style="margin:0 0 4px;font-size:21px">' + esc(o.jmeno) + '</h2><p class="muted" style="margin:0">' + esc(o.popis) + '</p></div></div>').join('') + '</div>';
  }

  function ukonyHtml(sp) {
    const list = ukony(sp.id);
    let s = '<div class="row"><section class="card grow"><h2>Co se ve spisu děje</h2>';
    if (!list.length) s += '<p class="muted">Zatím nic naplánováno. Další úkon domluvíš se šéfem kanceláře.</p>';
    s += '<ol class="tl">';
    list.forEach(u => {
      const done = u.stav === 'hotovo'; const ready = u.kdy <= now();
      s += '<li class="' + (done ? 'hotovo' : '') + '"><span class="dot ' + (done ? 'hotovo' : (ready ? 'ted' : '')) + '">' + (done ? icon('check', 12, '#fff', 4) : '') + '</span>' +
        '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px"><div><div style="font-weight:800;font-size:17px">' + esc(u.nazev) + '</div>' +
        '<div class="small muted">' + esc(fmtDate(u.kdy)) + (done ? ' · hotovo' : (ready ? ' · můžeš začít' : ' · ' + esc(relTime(u.kdy)))) + '</div></div>' +
        '<button class="btn sm ' + (done ? '' : 'primary') + '" data-act="openUkon" data-arg="' + u.id + '">' + (done ? 'Přepis a hodnocení' : (ready ? 'Vstoupit' : 'Detail')) + '</button></div></li>';
    });
    s += '</ol></section><aside class="side"><section class="card"><h2>Deník spisu</h2><ul style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:4px">' +
      (sp.denik || []).slice(-10).reverse().map(d => '<li><span class="small muted">' + esc(fmtDate(d.cas)) + '</span><br>' + esc(d.text) + '</li>').join('') + '</ul></section></aside></div>';
    return s;
  }

  function podaniTabHtml(sp) {
    const list = podaniList(sp.id);
    let s = '<div class="row"><section class="grow" style="display:flex;flex-direction:column;gap:14px">';
    if (!list.length) s += '<div class="card empty">Zatím žádné podání.</div>';
    list.forEach(p => {
      s += '<div class="card" style="display:flex;flex-wrap:wrap;align-items:center;gap:12px">' + icon('doc', 34) +
        '<div style="flex:1 1 260px"><div style="font-weight:800;font-size:18px">' + esc(p.typ) + '</div><div class="small muted">' +
        (p.stav === 'podano' ? 'Podáno ' + esc(fmtDate(p.podanoKdy)) + (p.poLhute ? ' – po lhůtě' : '') : (p.lhuta ? 'Lhůta: ' + esc(fmtDate(p.lhuta)) : 'Rozpracováno')) + '</div></div>' +
        (p.komentar ? '<span class="chip gold">Komentář od táty</span>' : '') +
        '<button class="btn ' + (p.stav === 'podano' ? '' : 'primary') + '" data-act="openPodani" data-arg="' + p.id + '">' + (p.stav === 'podano' ? 'Přečíst' : 'Psát') + '</button></div>';
    });
    s += '</section><aside class="side"><section class="card"><h2>Nové podání</h2><div class="field"><label for="newPodTyp">Druh podání</label><select id="newPodTyp" class="inp" data-draft="newPodTyp">' +
      PODANI_TYPY.map(t => '<option>' + esc(t) + '</option>').join('') + '</select></div>' +
      '<button class="btn primary" style="margin-top:12px" data-act="newPodani">' + icon('pen', 18) + ' Začít psát</button></section></aside></div>';
    return s;
  }

  function msgHtml(sp, r) {
    if (r.kdo === 'advokatka') return '<div class="msg me"><div class="bub">' + nl2br(r.text) + '</div><div class="me-av">Ty</div></div>';
    if (r.kdo === 'system') return '<div class="small muted" style="text-align:center">' + esc(r.text) + '</div>';
    const o = osoba(sp, r.kdo) || { jmeno: r.kdo };
    return '<div class="msg">' + A.avatar(o, 40) + '<div><div class="who">' + esc(o.jmeno) + (o.role ? ' · ' + esc(roleLabel(o)) : '') + '</div><div class="bub">' + nl2br(r.text) + '</div></div></div>';
  }

  function ukonView() {
    const u = S.docs.get(S.ukonId);
    if (!u) { S.view = 'kancelar'; return kancelarView(); }
    const sp = spis(u.spisId); const T = UKON[u.typ];
    const ucast = (u.ucastnici || []).map(id => osoba(sp, id)).filter(Boolean);
    const done = u.stav === 'hotovo'; const ready = u.kdy <= now();
    const prep = u.prepis || [];
    let s = '<button class="btn ghost sm" data-act="openSpis" data-arg="' + sp.id + '" data-tab="ukony">' + icon('back', 16) + ' Zpět do spisu</button>';
    s += '<div class="ukon-scene" style="margin-top:8px">' + A.SCENES[T.scena] +
      '<div class="ukon-title"><div class="k">' + esc(T.misto) + ' · ' + esc(sp.nazev) + '</div><div class="t">' + esc(u.nazev) + '</div></div>' +
      '<div class="cast">' + ucast.map(o => '<div class="actor ' + (S.lastSpeaker === o.id && S.ukonId === u.id ? 'talk' : '') + '">' + A.avatar(o, 54) + '<span>' + esc(o.jmeno.split(' ')[0]) + '</span></div>').join('') +
      '<div class="actor">' + A.avatar({ id: 'ty', role: 'advokatka', vzhled: { pohlavi: 'z', vek: 'mlady', vlasy: 'hnede' } }, 54) + '<span>Ty</span></div></div></div>';
    if (!done && !ready) {
      return s + '<div class="card" style="margin-top:18px;text-align:center"><div style="margin:0 auto 8px;width:60px">' + icon('clock', 60) + '</div><h2>Tento úkon začne ' + esc(fmtDate(u.kdy)) + '</h2>' +
        '<p class="lead">' + esc(relTime(u.kdy)) + '. Zatím se můžeš připravit: projdi spis a sepiš si otázky.</p>' + otazkyHtml(u) + '</div>';
    }
    s += '<div class="row" style="margin-top:18px"><section class="grow" style="display:flex;flex-direction:column;gap:14px"><div class="chat"><div class="msgs" aria-live="polite">';
    if (!prep.length && !done) {
      s += '<div class="empty"><p class="lead" style="margin-bottom:14px">Všichni jsou na místě. Až budeš připravená, začni.</p><button class="btn primary" data-act="ukonStart"' + (S.busy ? ' disabled' : '') + '>' + icon('door', 20) + ' Začít úkon</button></div>';
    }
    s += prep.map(r => msgHtml(sp, r)).join('');
    if (S.busy && S.busyKind === 'turn') s += '<div class="typing"><span class="dots"><span></span><span></span><span></span></span> ' + esc(S.busy) + '</div>';
    s += '</div>';
    if (!done && prep.length) {
      s += '<div class="composer">' +
        (S.dict ? '<button class="mic ' + (S.listening ? 'on' : '') + '" data-act="mic" data-arg="chat" aria-label="' + (S.listening ? 'Domluvila jsem – odeslat' : 'Mluvit do mikrofonu') + '">' + icon(S.listening ? 'stop' : 'mic', 32, '#fff') + '</button>' : '') +
        '<div style="flex:1 1 260px"><div style="font-weight:800">' + (S.listening ? 'Poslouchám… až domluvíš, zmáčkni tlačítko znovu.' : (S.dict ? 'Zmáčkni mikrofon (nebo mezerník) a mluv, nebo napiš:' : 'Napiš, co chceš říct:')) + '</div>' +
        (S.listening ? '<div id="partial" class="muted" style="min-height:22px;font-style:italic">' + esc(S.partial) + '</div>' : '') +
        '<label for="chatInput" class="sr">Tvoje otázka nebo řeč</label><textarea id="chatInput" class="inp" rows="2" data-draft="chat" placeholder="Například: Kde jste byl ve čtvrtek večer?"></textarea></div>' +
        '<button class="btn primary" data-act="send"' + (S.busy ? ' disabled' : '') + '>' + icon('send', 18) + ' Říct</button></div>';
    }
    s += '</div>';
    if (!done && prep.length) {
      s += '<div class="actions">';
      if (SOUDNI.includes(u.typ)) {
        s += '<button class="bigact red" data-act="namitka"' + (S.busy ? ' disabled' : '') + '>' + icon('alert', 26) + 'Námitka!</button>' +
          '<button class="bigact" data-act="dukazModal"' + (S.busy ? ' disabled' : '') + '>' + icon('folder', 26) + 'Předložit důkaz</button>' +
          '<button class="bigact" data-act="sayLine" data-arg="Nemám další otázky."' + (S.busy ? ' disabled' : '') + '>' + icon('x', 26) + 'Nemám další otázky</button>';
      }
      s += '<button class="bigact" data-act="endModal"' + (S.busy ? ' disabled' : '') + '>' + icon('check', 26) + 'Ukončit úkon</button></div>';
    }
    if (done && u.hodnoceni) s += hodnoceniHtml(u, sp);
    s += '</section><aside class="side">';
    s += '<section class="card"><h2>Moje otázky</h2>' + otazkyHtml(u) + '</section>';
    const ns = u.navrhStopy || [];
    if (ns.length) {
      s += '<section class="card dark"><h2 style="display:flex;align-items:center;gap:8px">' + icon('search', 22, '#E0A526') + ' Nová stopa?</h2>' + ns.map(x =>
        '<div style="background:#2E3B5C;border-radius:12px;padding:10px 12px;margin-bottom:8px;display:flex;gap:10px;align-items:flex-start">' + A.stopaIcon(x.ikona, 22, '#E0A526') +
        '<div style="flex:1"><div style="font-weight:700">' + esc(x.text) + '</div><div style="display:flex;gap:6px;margin-top:8px"><button class="btn gold sm" data-act="pinNavrh" data-arg="' + x.id + '">Připíchnout</button><button class="btn sm" data-act="dropNavrh" data-arg="' + x.id + '">Zahodit</button></div></div></div>').join('') + '</section>';
    }
    if (!done) {
      s += '<section class="card hint"><div style="display:flex;gap:10px;align-items:flex-start">' + icon('bulb', 28, '#8A5A10') + '<div><div style="font-weight:800">Rada od šéfa</div>' +
        (S.hint && S.hint.ukon === u.id ? '<p style="margin:6px 0">' + esc(S.hint.text) + '</p>' : '') +
        '<button class="btn sm" style="margin-top:6px" data-act="hint"' + (S.busy ? ' disabled' : '') + '>Poradit</button></div></div></section>';
    }
    s += '<section class="card"><h2 style="font-size:19px;display:flex;gap:8px;align-items:center">' + icon('book', 20) + ' Tahák</h2><ul style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px">' + (TIPY[u.typ] || []).map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></section>';
    s += '</aside></div>';
    return s;
  }

  function otazkyHtml(u) {
    const q = u.otazky || [];
    return '<ul class="qlist" style="margin-bottom:10px;text-align:left">' + q.map((x, i) =>
      '<li><button class="qbox ' + (x.done ? 'on' : '') + '" data-act="qToggle" data-arg="' + i + '" aria-label="' + (x.done ? 'Označit jako nepoložené' : 'Označit jako položené') + '">' + (x.done ? icon('check', 14, '#fff', 4) : '') + '</button>' +
      '<span class="' + (x.done ? 'done-txt' : '') + '" style="flex:1">' + esc(x.t) + '</span>' +
      (u.stav !== 'hotovo' && !x.done ? '<button class="tool" data-act="qAsk" data-arg="' + i + '">Zeptat se</button>' : '') + '</li>').join('') + '</ul>' +
      (u.stav !== 'hotovo' ? '<div style="display:flex;gap:6px"><label for="qNew" class="sr">Nová otázka</label><input id="qNew" class="inp" data-draft="qNew" placeholder="Připrav si otázku…"><button class="btn sm" data-act="qAdd" aria-label="Přidat otázku">' + icon('plus', 16) + '</button></div>' : '');
  }

  function hodnoceniHtml(u, sp) {
    const h = u.hodnoceni;
    let s = '';
    if (h.rozsudek) {
      s += '<div class="card ' + (/zprost/i.test(h.rozsudek.vyrok) ? 'good' : '') + '" style="display:flex;gap:16px;align-items:center">' + icon('gavel', 46) +
        '<div><div class="kicker">Rozsudek</div><div class="verdict">Soud obžalovaného ' + esc(h.rozsudek.vyrok) + '.</div><p style="margin:6px 0 0">' + esc(h.rozsudek.oduvodneni) + '</p></div></div>';
    } else if (h.vysledek) {
      s += '<div class="card ' + (h.klientPropusten === true ? 'good' : '') + '"><div class="kicker">Výsledek</div><div style="font-size:20px;font-weight:800">' + esc(h.vysledek) + '</div></div>';
    }
    s += '<div class="card"><div class="cardhead">' + A.avatar({ id: 'sef', role: 'advokatka', vzhled: { pohlavi: 'm', vlasy: 'hnede' } }, 52) + '<div><div class="kicker" style="font-size:13px">Hodnocení od šéfa</div><h2>Jak se ti úkon povedl</h2></div></div>' +
      (h.shrnuti ? '<p style="margin:0 0 12px">' + esc(h.shrnuti) + '</p>' : '') +
      '<div class="row" style="gap:12px"><div class="card good" style="flex:1 1 240px;padding:12px 14px"><div style="font-weight:800;color:#1B4D39;margin-bottom:4px">Co se povedlo</div><ul style="margin:0;padding-left:18px">' + (h.povedlo || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
      '<div class="card" style="flex:1 1 240px;padding:12px 14px;border-color:#E0A526"><div style="font-weight:800;color:#6B4508;margin-bottom:4px">Co příště zlepšit</div><ul style="margin:0;padding-left:18px">' + (h.zlepsit || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div></div>' +
      (h.dalsiKrok ? '<p style="margin:12px 0 0"><strong>Co dál:</strong> ' + esc(h.dalsiKrok) + '</p>' : '') + '</div>';
    return s;
  }

  function podaniView() {
    const p = S.docs.get(S.podaniId);
    if (!p) { S.view = 'kancelar'; return kancelarView(); }
    const sp = spis(p.spisId);
    const fb = p.zpetnaVazba;
    const k = 'pod-' + p.id;
    if (S.drafts[k] === undefined) S.drafts[k] = p.text || '';
    const podano = p.stav === 'podano';
    const part = CASTI.find(c => c[0] === S.part) || CASTI[0];
    let s = '<button class="btn ghost sm" data-act="openSpis" data-arg="' + sp.id + '" data-tab="podani">' + icon('back', 16) + ' Zpět do spisu</button>';
    s += '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px;margin:8px 0 18px">' + icon('pen', 48) +
      '<div style="flex:1 1 360px"><div class="kicker">Psací stůl · Spis č. ' + esc(sp.cislo) + '</div><h1 style="margin:0;font-size:32px;line-height:1.1">' + esc(p.typ) + '</h1></div>' +
      (podano ? '<span class="chip ' + (p.poLhute ? 'red' : 'green') + '">Podáno ' + esc(fmtDate(p.podanoKdy)) + (p.poLhute ? ' – po lhůtě' : '') + '</span>'
        : (p.lhuta ? '<span class="chip ' + (p.lhuta < now() ? 'red' : 'gold') + '">' + icon('clock', 16) + (p.lhuta < now() ? ' Lhůta uplynula ' : ' Lhůta: ') + esc(fmtDate(p.lhuta)) + '</span>' : '')) + '</div>';
    s += '<div class="row">';
    // kostra
    s += '<nav class="card" style="flex:1 1 220px;max-width:290px;padding:16px" aria-label="Kostra podání"><h2 style="font-size:20px">Kostra podání</h2><ol class="parts">' +
      CASTI.map((c, i) => { const ok = fb && fb.casti && fb.casti[c[0]] === true; return '<li><button class="part ' + (S.part === c[0] ? 'on' : '') + '" data-act="part" data-arg="' + c[0] + '"><span class="pn ' + (ok ? 'ok' : '') + '">' + (ok ? icon('check', 13, '#fff', 4) : (i + 1)) + '</span>' + esc(c[1]) + '</button></li>'; }).join('') +
      '</ol><div style="margin-top:12px;background:#E8EEF7;border-radius:12px;padding:10px 12px;font-size:14px"><strong>' + esc(part[1]) + ':</strong> ' + esc(part[2]) + '</div>' +
      '<p class="small muted" style="margin:10px 0 0">Zelená fajfka = šéf tuhle část v textu našel.</p></nav>';
    // papír
    s += '<section class="grow" style="flex:999 1 420px"><div class="sheet"><label for="podText" class="sr">Text podání</label><textarea id="podText" data-draft="' + k + '"' + (podano ? ' readonly' : '') + ' placeholder="Městský soud v Brně&#10;&#10;Obviněný: …&#10;zastoupený advokátkou …&#10;&#10;Věc: …"></textarea>' +
      (S.listening && S.dictTarget === 'pod' ? '<div id="partial" class="muted" style="font-style:italic;min-height:22px">' + esc(S.partial) + '</div>' : '') +
      '<div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px">' +
      (!podano && S.dict ? '<button class="btn ' + (S.listening ? 'red' : '') + '" data-act="mic" data-arg="pod">' + icon(S.listening ? 'stop' : 'mic', 18) + (S.listening ? ' Přestat diktovat' : ' Diktovat') + '</button>' : '') +
      '<button class="btn" data-act="readPod">' + icon('speaker', 18) + ' Přečíst nahlas</button>' +
      (!podano ? '<button class="btn primary" style="margin-left:auto" data-act="checkPod"' + (S.busy ? ' disabled' : '') + '>' + icon('eye', 18) + ' Dát šéfovi zkontrolovat</button>' +
        '<button class="btn gold" data-act="podatModal">' + icon('send', 18) + ' Podat k soudu</button>' : '') + '</div></div>';
    if (fb && fb.zlepsit && fb.zlepsit.some(z => z.citace)) {
      let txt = esc(fb.textVerze || '');
      fb.zlepsit.forEach((z, i) => {
        if (!z.citace) return;
        const c = esc(z.citace); const pos = txt.indexOf(c);
        if (pos >= 0) txt = txt.slice(0, pos) + '<mark>' + c + '<sup>' + (i + 1) + '</sup></mark>' + txt.slice(pos + c.length);
      });
      s += '<div class="card" style="margin-top:16px"><h2 style="font-size:19px">Kde šéf našel, co zlepšit</h2><div style="font-family:\'Source Serif 4\',Georgia,serif;font-size:16px;line-height:1.7">' + txt.replace(/\n/g, '<br>') + '</div></div>';
    }
    s += '</section>';
    // zpětná vazba
    s += '<aside class="side" style="max-width:360px"><div class="cardhead">' + A.avatar({ id: 'sef', role: 'advokatka', vzhled: { pohlavi: 'm', vlasy: 'hnede' } }, 52) +
      '<div><div class="kicker" style="font-size:13px">Šéf čte tvé podání</div><h2 style="margin:0;font-size:20px">Poznámky na okraj</h2></div></div>';
    if (!fb) s += '<div class="card hint">Až budeš mít kus textu, klikni na „Dát šéfovi zkontrolovat“. Šéf ti napíše, co se povedlo a co vylepšit.</div>';
    else {
      if (fb.celkove) s += '<div class="card" style="padding:14px 16px">' + esc(fb.celkove) + '</div>';
      if ((fb.povedlo || []).length) s += '<div class="card good" style="padding:14px 16px"><div style="font-weight:800;color:#1B4D39;margin-bottom:4px">Co se povedlo</div><ul style="margin:0;padding-left:18px">' + fb.povedlo.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>';
      (fb.zlepsit || []).forEach((z, i) => { s += '<div class="fb"><span class="fbn">' + (i + 1) + '</span><div>' + esc(z.rada) + (z.citace ? '<div class="small muted" style="margin-top:4px">„' + esc(z.citace) + '“</div>' : '') + '</div></div>'; });
      if (fb.textVerze !== undefined && S.drafts[k] !== fb.textVerze && !podano) s += '<p class="small muted" style="margin:0">Od kontroly jsi text upravila. Můžeš ho dát šéfovi zkontrolovat znovu.</p>';
    }
    if (p.komentar) s += '<div class="card hint" style="padding:14px 16px"><strong>Komentář táty:</strong> <span style="font-style:italic">„' + esc(p.komentar) + '“</span></div>';
    s += '</aside></div>';
    return s;
  }

  function knihovnaView() {
    let s = '<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:center;margin-bottom:16px">' + icon('book', 46) + '<div><h1 class="h1">Knihovna zákonů</h1><p class="lead">Slovníček důležitých slov. Když něčemu nerozumíš, zeptej se šéfa.</p></div></div>';
    s += '<div class="card hint" style="margin-bottom:18px"><div class="field"><label for="ask">Na co se chceš zeptat?</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="ask" class="inp" style="flex:1 1 300px" data-draft="ask" placeholder="Například: Proč nemůže svědek lhát?"><button class="btn primary" data-act="ask"' + (S.busy ? ' disabled' : '') + '>' + icon('bulb', 18) + ' Zeptat se šéfa</button></div></div>' +
      (S.askAnswer ? '<p style="margin:12px 0 0;font-size:17px">' + nl2br(S.askAnswer) + '</p>' : '') + '</div>';
    s += '<div class="terms">' + KNIHOVNA.map(([t, ic, d]) => '<div class="term"><h3>' + icon(ic, 22) + esc(t) + '</h3><p>' + esc(d) + '</p></div>').join('') + '</div>';
    return s;
  }

  function diarView() {
    const items = [];
    ukony().filter(u => isActiveSpis(u.spisId) && u.stav !== 'hotovo').forEach(u => items.push({ ts: u.kdy, t: u.nazev, sp: spis(u.spisId), act: 'openUkon', id: u.id, ic: UKON[u.typ].ikona, ready: u.kdy <= now() }));
    podaniList().filter(p => p.stav !== 'podano' && p.lhuta && isActiveSpis(p.spisId)).forEach(p => items.push({ ts: p.lhuta, t: 'Lhůta: ' + p.typ, sp: spis(p.spisId), act: 'openPodani', id: p.id, ic: 'pen', lh: true }));
    items.sort((a, b) => a.ts - b.ts);
    let s = '<div style="display:flex;gap:16px;align-items:center;margin-bottom:16px">' + icon('calendar', 46) + '<h1 class="h1">Diář</h1></div>';
    if (!items.length) return s + '<div class="card empty">V diáři zatím nic není. Další úkony domluvíš se šéfem kanceláře.</div>';
    s += '<div style="display:flex;flex-direction:column;gap:12px;max-width:880px">';
    items.forEach(it => {
      const d = new Date(it.ts);
      s += '<div class="card" style="display:flex;align-items:center;gap:16px;flex-wrap:wrap">' +
        '<div style="width:72px;text-align:center;background:' + (it.lh ? '#FDE3DE' : '#E8EEF7') + ';border-radius:12px;padding:8px 0"><div style="font-size:28px;font-weight:800;line-height:1">' + d.getDate() + '.' + (d.getMonth() + 1) + '.</div><div class="small">' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + '</div></div>' +
        icon(it.ic, 28) + '<div style="flex:1 1 220px"><div style="font-weight:800;font-size:18px">' + esc(it.t) + '</div><div class="small muted">' + esc(it.sp ? it.sp.nazev : '') + ' · ' + esc(it.ready ? 'můžeš začít' : relTime(it.ts)) + '</div></div>' +
        '<button class="btn ' + (it.ready || it.lh ? 'primary' : '') + '" data-act="' + it.act + '" data-arg="' + it.id + '">Otevřít</button></div>';
    });
    return s + '</div>';
  }

  function postaView() {
    const tab = S.postaTab || 'in';
    const list = tab === 'in' ? dorucene() : odeslane();
    let s = '<div style="display:flex;flex-wrap:wrap;gap:12px 16px;align-items:center;margin-bottom:16px">' + icon('mail', 46) +
      '<div style="flex:1 1 300px"><h1 class="h1">Datová schránka</h1><p class="lead">Pošta od soudu, policie, věznice a klientů. Odsud také píšeš.</p></div>' +
      '<button class="btn primary" data-act="compose">' + icon('pen', 18) + ' Napsat zprávu</button></div>';
    s += '<div class="row"><section class="card" style="flex:1 1 300px;max-width:420px;padding:14px">' +
      '<div class="tabs" style="margin:0 0 10px"><button class="tab ' + (tab === 'in' ? 'on' : '') + '" data-act="postaTab" data-arg="in">Doručené' + (neprectene() ? ' (' + neprectene() + ')' : '') + '</button><button class="tab ' + (tab === 'out' ? 'on' : '') + '" data-act="postaTab" data-arg="out">Odeslané</button></div>';
    if (!list.length) s += '<p class="muted">' + (tab === 'in' ? 'Zatím žádná pošta.' : 'Zatím jsi nic neodeslala.') + '</p>';
    s += '<div style="display:flex;flex-direction:column;gap:6px">' + list.map(p => {
      const sel = S.postaSel === p.id && !S.compose;
      const unread = tab === 'in' && !p.precteno;
      return '<button data-act="postaOpen" data-arg="' + p.id + '" style="text-align:left;border:2px solid ' + (sel ? '#1F2A44' : '#E3DCCB') + ';background:' + (sel ? '#FDF1D6' : (unread ? '#FFF7F5' : '#fff')) + ';border-radius:12px;padding:10px 12px;display:flex;gap:10px;align-items:flex-start">' +
        '<span style="width:10px;height:10px;border-radius:50%;margin-top:6px;flex:0 0 auto;background:' + (unread ? '#B8361F' : 'transparent') + '"></span>' +
        '<span style="flex:1;min-width:0"><span style="display:block;font-size:13px;color:#5B6478">' + esc(tab === 'in' ? p.od : 'Komu: ' + p.komuNazev) + ' · ' + esc(fmtDate(p.doruceno || p.cas)) + '</span>' +
        '<span style="display:block;font-weight:' + (unread ? 800 : 700) + '">' + esc(p.predmet) + '</span></span>' +
        ((p.prilohaDokId || (p.prilohy || []).length) ? icon('clip', 16) : '') + '</button>';
    }).join('') + '</div></section>';
    s += '<section class="grow">';
    if (S.compose) s += composerHtml();
    else {
      const p = S.postaSel ? S.docs.get(S.postaSel) : null;
      if (!p) s += '<div class="card empty">' + icon('mail', 48) + '<p>Vyber zprávu vlevo, nebo napiš novou.</p></div>';
      else if (p.smer === 'prichozi') {
        s += '<article class="paper"><div class="stamp">DORUČENO</div><div class="small" style="font-family:Nunito,sans-serif;color:#5B6478">Od: <strong>' + esc(p.od) + '</strong> · ' + esc(fmtDate(p.doruceno)) + '</div>' +
          '<h2 style="margin:6px 0 14px;font-size:22px;max-width:80%">' + esc(p.predmet) + '</h2><div>' + nl2br(p.text) + '</div>' +
          (p.prilohaDokId ? '<div style="margin-top:16px;font-family:Nunito,sans-serif"><button class="btn sm" data-act="openPriloha" data-arg="' + p.id + '">' + icon('clip', 16) + ' Příloha: ' + esc(p.prilohaNazev) + '</button></div>' : '') +
          ((p.prilohy || []).length ? '<div style="margin-top:16px;font-family:Nunito,sans-serif;display:flex;flex-wrap:wrap;gap:8px">' + p.prilohy.map(x => '<button class="btn sm" data-act="openPriloha" data-arg="' + p.id + '|' + x.id + '">' + icon('clip', 16) + ' ' + esc(x.nazev) + '</button>').join('') + '</div>' : '') +
          '<div style="margin-top:16px;font-family:Nunito,sans-serif"><button class="btn primary" data-act="reply" data-arg="' + p.id + '">' + icon('send', 16) + ' Odpovědět</button></div></article>';
      } else {
        const h = p.hodnoceni;
        s += '<article class="paper"><div class="stamp" style="border-color:#2F7A5C;color:#2F7A5C">ODESLÁNO</div><div class="small" style="font-family:Nunito,sans-serif;color:#5B6478">Komu: <strong>' + esc(p.komuNazev) + '</strong> · ' + esc(fmtDate(p.cas)) + '</div>' +
          '<h2 style="margin:6px 0 14px;font-size:22px;max-width:80%">' + esc(p.predmet) + '</h2><div>' + nl2br(p.text) + '</div></article>';
        s += '<div class="card" style="margin-top:14px"><div class="cardhead">' + A.avatar({ id: 'sef', role: 'advokatka', vzhled: { pohlavi: 'm', vlasy: 'hnede' } }, 48) + '<h2>Šéf čte tvůj dopis</h2></div>' +
          (h ? '<div class="row" style="gap:12px"><div class="card good" style="flex:1 1 220px;padding:12px 14px"><div style="font-weight:800;color:#1B4D39">Co se povedlo</div><ul style="margin:4px 0 0;padding-left:18px">' + (h.povedlo || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div>' +
            '<div class="card" style="flex:1 1 220px;padding:12px 14px;border-color:#E0A526"><div style="font-weight:800;color:#6B4508">Co příště zlepšit</div><ul style="margin:4px 0 0;padding-left:18px">' + (h.zlepsit || []).map(x => '<li>' + esc(x) + '</li>').join('') + '</ul></div></div>' : '<p class="muted" style="margin:0">Šéf dopis ještě nečetl.</p>') + '</div>';
      }
    }
    s += '</section></div>';
    return s;
  }

  function composerHtml() {
    const act = aktivniSpisy();
    const komu = S.drafts['m-komu'] || 'vezeni';
    const spSel = spis(S.drafts['m-spis'] || S.spisId || (act[0] || {}).id);
    let s = '<section class="card"><h2>' + icon('pen', 22) + ' Nová zpráva</h2><div style="display:flex;flex-direction:column;gap:12px">';
    if (act.length > 1) s += '<div class="field"><label for="m-spis">Ve věci</label><select id="m-spis" class="inp" data-draft="m-spis">' + act.map(x => '<option value="' + x.id + '">' + esc(x.nazev) + '</option>').join('') + '</select></div>';
    s += '<div class="field"><label for="m-komu">Komu</label><select id="m-komu" class="inp" data-draft="m-komu">' + instituce(spSel).map(([k, l]) => '<option value="' + k + '"' + (k === komu ? ' selected' : '') + '>' + esc(l) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label for="m-predmet">Předmět</label><input id="m-predmet" class="inp" data-draft="m-predmet" placeholder="Například: Ohlášení návštěvy obhájkyně"></div>' +
      '<div class="field"><label for="m-text">Text zprávy</label><textarea id="m-text" class="inp" rows="11" data-draft="m-text" placeholder="Vážení,&#10;&#10;…&#10;&#10;S pozdravem&#10;…, advokátka&#10;Pařil &amp; spol."></textarea></div>' +
      (S.listening && S.dictTarget === 'mail' ? '<div id="partial" class="muted" style="font-style:italic;min-height:22px">' + esc(S.partial) + '</div>' : '') +
      '<div class="card hint" style="padding:12px 14px"><strong>Co v dopise nesmí chybět:</strong> oslovení · kdo jsi a koho zastupuješ · co přesně chceš (a kdy) · poděkování a podpis.</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:10px">' +
      (S.dict ? '<button class="btn ' + (S.listening ? 'red' : '') + '" data-act="mic" data-arg="mail">' + icon(S.listening ? 'stop' : 'mic', 18) + (S.listening ? ' Přestat diktovat' : ' Diktovat') + '</button>' : '') +
      '<button class="btn primary" style="margin-left:auto" data-act="sendPosta"' + (S.busy ? ' disabled' : '') + '>' + icon('send', 18) + ' Odeslat</button><button class="btn" data-act="composeCancel">Zrušit</button></div></div></section>';
    return s;
  }

  function modalBody() {
    const m = S.modal;
    if (m.type === 'vzkazy') {
      const vz = vzkazy().slice().reverse();
      return '<h2 style="margin-top:0">Vzkazy od šéfa</h2>' + (vz.length ? vz.map(v => '<div class="card" style="margin-bottom:10px;padding:12px 14px"><div class="small muted">' + esc(fmtDate(v.cas)) + '</div><div style="font-size:17px">' + nl2br(v.text) + '</div></div>').join('') : '<p class="muted">Zatím žádné vzkazy.</p>') +
        '<button class="btn primary" data-act="closeModal">Zavřít</button>';
    }
    if (m.type === 'dukaz') {
      const u = S.docs.get(S.ukonId); const sp = spis(u.spisId);
      const st = sp.stopy || [];
      return '<h2 style="margin-top:0">Který důkaz předložíš soudu?</h2>' + (st.length ? '<div style="display:flex;flex-direction:column;gap:8px">' + st.map(x => '<button class="btn" style="justify-content:flex-start;text-align:left" data-act="dukaz" data-arg="' + x.id + '">' + A.stopaIcon(x.ikona, 20) + esc(x.text) + '</button>').join('') + '</div>' : '<p class="muted">Na nástěnce zatím nemáš žádné stopy.</p>') +
        '<button class="btn ghost" style="margin-top:12px" data-act="closeModal">Zrušit</button>';
    }
    if (m.type === 'end') {
      return '<h2 style="margin-top:0">Opravdu ukončit úkon?</h2><p>Šéf pak zhodnotí, jak se ti dařilo' + (SOUDNI.includes((S.docs.get(S.ukonId) || {}).typ) ? ', a soud rozhodne' : '') + '. Potom už nepůjde nic dodat.</p>' +
        '<div style="display:flex;gap:10px"><button class="btn primary" data-act="ukonEnd">Ano, ukončit</button><button class="btn" data-act="closeModal">Ještě ne</button></div>';
    }
    if (m.type === 'podat') {
      const p = S.docs.get(S.podaniId);
      return '<h2 style="margin-top:0">Podat k soudu?</h2><p>Po odeslání už podání nepůjde měnit.' + (p && p.zpetnaVazba ? '' : ' Šéf ho zatím nekontroloval. Nechceš ho nejdřív ukázat šéfovi?') + '</p>' +
        '<div style="display:flex;gap:10px"><button class="btn gold" data-act="podat">' + icon('send', 18) + ' Podat</button><button class="btn" data-act="closeModal">Ještě ne</button></div>';
    }
    if (m.type === 'prepis') {
      const u = S.docs.get(m.id); const sp = spis(u.spisId);
      return '<h2 style="margin-top:0">' + esc(u.nazev) + '</h2><div style="display:flex;flex-direction:column;gap:10px">' + (u.prepis || []).map(r => msgHtml(sp, r)).join('') + '</div>' + (u.hodnoceni ? hodnoceniHtml(u, sp) : '') +
        '<button class="btn primary" style="margin-top:12px" data-act="closeModal">Zavřít</button>';
    }
    if (m.type === 'delUcet') {
      const c = ((S.uctyData || {}).clenove || []).find(x => x.user_id === m.id) || {};
      return '<h2 style="margin-top:0">Smazat účet „' + esc(c.jmeno || '') + '“?</h2><p>Účet se nevratně smaže a nepůjde se jím přihlásit. Herní data (spisy, pošta) zůstanou.</p><div style="display:flex;gap:10px"><button class="btn red" data-act="uctySmazat" data-arg="' + esc(m.id) + '">Smazat účet</button><button class="btn" data-act="closeModal">Zrušit</button></div>';
    }
    if (m.type === 'delSpis') {
      const sp = spis(m.id);
      return '<h2 style="margin-top:0">Smazat spis „' + esc(sp ? sp.nazev : '') + '“?</h2><p>Smažou se i jeho úkony, přepisy a podání. Nejde to vrátit.</p><div style="display:flex;gap:10px"><button class="btn red" data-act="delSpis" data-arg="' + esc(m.id) + '">Smazat</button><button class="btn" data-act="closeModal">Zrušit</button></div>';
    }
    return '';
  }

  /* ---------- Šéf kanceláře ---------- */
  function sefView() {
    const pr = profil() || {};
    const rolovy = S.role === 'sef';
    const top = '<header class="top sef-top"><div class="wrap topin"><div class="brand"><div class="logo">P&amp;S</div><div><div class="bn">Šéf kanceláře</div><div class="bs">' + (rolovy ? 'přihlášen: ' + esc(S.jmeno || 'šéf') : 'sekce jen pro rodiče · chráněno PINem') + '</div></div></div><div style="flex:1"></div>' +
      (rolovy ? (profil() ? '<button class="btn gold" data-act="sefExit">' + icon('door', 18) + ' Do kanceláře (pohled dcery)</button>' : '') + '<button class="btn" data-act="logout">' + icon('exit', 18) + ' Odhlásit</button>'
        : '<button class="btn gold" data-act="sefExit">' + icon('lock', 18) + ' Zamknout a vrátit se do kanceláře</button>') + '</div></header>';
    let s = '<div class="sef-bg">' + top + '<main class="wrap">' + banners();
    if (rolovy && !profil()) s += '<div class="banner">Paní advokátka ještě nenastoupila. Vytvořte jí účet v záložce <strong>Nastavení</strong>; jméno pro podpis si zadá při prvním přihlášení. Spis jí ale můžete připravit už teď.</div>';
    if (!rolovy && !pr.pinHash) {
      s += '<div class="panel pinbox"><h2 style="justify-content:center">' + icon('lock', 24) + ' Nastavte PIN šéfa</h2><p class="muted">PIN chrání tuto sekci před dcerou. Zvolte 4–8 číslic.</p>' +
        '<label for="pin1" class="sr">PIN</label><input id="pin1" class="inp pin-inp" type="password" inputmode="numeric" maxlength="8" data-draft="pin1" placeholder="PIN">' +
        '<label for="pin2" class="sr">PIN znovu</label><input id="pin2" class="inp pin-inp" style="margin-top:10px" type="password" inputmode="numeric" maxlength="8" data-draft="pin2" placeholder="PIN znovu">' +
        '<button class="btn primary" style="margin-top:14px" data-act="pinSet">Uložit PIN</button>' + (!profil() ? '<p class="small muted">Nejdřív musí dcera nastoupit do kanceláře (zadat jméno).</p>' : '') + '</div>';
      return s + '</main></div>';
    }
    if (!rolovy && !S.sefOpen) {
      s += '<div class="panel pinbox"><h2 style="justify-content:center">' + icon('lock', 24) + ' Zadejte PIN</h2><label for="pinIn" class="sr">PIN</label><input id="pinIn" class="inp pin-inp" type="password" inputmode="numeric" maxlength="8" data-draft="pinIn" placeholder="PIN">' +
        '<button class="btn primary" style="margin-top:14px" data-act="pinCheck">Odemknout</button></div>';
      return s + '</main></div>';
    }
    const tabs = [['prehled', 'Přehled práce'], ['plan', 'Plánování úkonů'], ['rezie', 'Režie případu'], ['novy', 'Přidělit nový spis'], ['vzkazy', 'Vzkazy'], ['tajemstvi', 'Tajemství případů'], ['nastaveni', 'Nastavení']];
    s += '<h1 class="h1" style="margin-bottom:6px">Přehled práce paní advokátky</h1>';
    s += '<nav class="tabs">' + tabs.map(([k, l]) => '<button class="tab ' + (S.sefTab === k ? 'on' : '') + '" data-act="sefTab" data-arg="' + k + '">' + l + '</button>').join('') + '</nav>';
    switch (S.sefTab) {
      case 'plan': s += sefPlan(); break;
      case 'rezie': s += sefRezie(); break;
      case 'novy': s += sefNovy(); break;
      case 'vzkazy': s += sefVzkazy(); break;
      case 'tajemstvi': s += sefTajemstvi(); break;
      case 'nastaveni': s += sefNastaveni(); break;
      default: s += sefPrehled();
    }
    return s + '</main></div>';
  }

  function sefPrehled() {
    const list = spisy();
    if (!list.length) return '<div class="panel empty">Zatím žádné spisy. Přidělte první v záložce „Přidělit nový spis“.</div>';
    return list.map(sp => {
      const done = ukony(sp.id).filter(u => u.stav === 'hotovo');
      const pod = podaniList(sp.id);
      let s = '<section class="panel" style="margin-bottom:18px"><h2>' + icon('folder', 22) + ' ' + esc(sp.nazev) + ' <span class="chip" style="margin-left:6px">' + (sp.stav === 'uzavreny' ? 'uzavřený' : 'aktivní') + '</span></h2>';
      if (sp.rozsudek) s += '<p><strong>Rozsudek:</strong> soud obžalovaného ' + esc(sp.rozsudek.vyrok) + '. ' + esc(sp.rozsudek.oduvodneni) + '</p>';
      s += '<div class="grid3">';
      done.forEach(u => {
        const h = u.hodnoceni || {};
        s += '<div class="sec"><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="chip">Ústní projev</span><strong>' + esc(u.nazev) + '</strong></div><div class="small muted">' + esc(fmtDate(u.hotovoKdy || u.kdy)) + '</div>' +
          (h.vysledek ? '<p style="margin:6px 0"><strong>Výsledek:</strong> ' + esc(h.vysledek) + '</p>' : '') +
          '<p style="margin:6px 0" class="small"><strong>Povedlo se:</strong> ' + esc((h.povedlo || []).join(' · ')) + '</p><p style="margin:6px 0" class="small"><strong>Zlepšit:</strong> ' + esc((h.zlepsit || []).join(' · ')) + '</p>' +
          '<button class="btn sm" data-act="prepisModal" data-arg="' + u.id + '">Číst přepis</button></div>';
      });
      pod.forEach(p => {
        const fb = p.zpetnaVazba;
        s += '<div class="sec"><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="chip gold">Písemný projev</span><strong>' + esc(p.typ) + '</strong></div><div class="small muted">' + (p.stav === 'podano' ? 'podáno ' + esc(fmtDate(p.podanoKdy)) + (p.poLhute ? ' (po lhůtě)' : '') : 'rozpracováno') + ' · kontrol: ' + (p.kontrol || 0) + '</div>' +
          (fb ? '<p class="small" style="margin:6px 0">' + esc(fb.celkove) + '</p>' : '') +
          '<details style="margin:6px 0"><summary style="font-weight:800;cursor:pointer">Text podání</summary><div class="small" style="white-space:pre-wrap;background:#F6F8FB;border-radius:8px;padding:8px;margin-top:6px">' + esc(p.text || '(prázdné)') + '</div></details>' +
          '<label class="lbl" for="kom-' + p.id + '">Váš komentář (uvidí ho u podání)</label><textarea id="kom-' + p.id + '" class="inp" rows="2" data-draft="kom-' + p.id + '">' + esc(p.komentar || '') + '</textarea>' +
          '<button class="btn sm primary" style="margin-top:6px" data-act="saveKom" data-arg="' + p.id + '">Uložit komentář</button></div>';
      });
      odeslane().filter(m => m.spisId === sp.id).forEach(m => {
        const h = m.hodnoceni || {};
        s += '<div class="sec"><div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><span class="chip gold">Dopis</span><strong>' + esc(m.predmet) + '</strong></div><div class="small muted">' + esc(m.komuNazev) + ' · ' + esc(fmtDate(m.cas)) + '</div>' +
          '<details style="margin:6px 0"><summary style="font-weight:800;cursor:pointer">Text dopisu</summary><div class="small" style="white-space:pre-wrap;background:#F6F8FB;border-radius:8px;padding:8px;margin-top:6px">' + esc(m.text) + '</div></details>' +
          (m.hodnoceni ? '<p class="small" style="margin:4px 0"><strong>Povedlo se:</strong> ' + esc((h.povedlo || []).join(' · ')) + '<br><strong>Zlepšit:</strong> ' + esc((h.zlepsit || []).join(' · ')) + '</p>' : '') + '</div>';
      });
      if (!done.length && !pod.length && !odeslane().some(m => m.spisId === sp.id)) s += '<p class="muted">Zatím tu není hotová práce.</p>';
      return s + '</div></section>';
    }).join('');
  }

  function sefPlan() {
    const act = aktivniSpisy();
    if (!act.length) return '<div class="panel empty">Žádný aktivní spis. Nejdřív přidělte nový.</div>';
    if (!S.drafts['f-spis'] || !spis(S.drafts['f-spis'])) S.drafts['f-spis'] = act[0].id;
    const sp = spis(S.drafts['f-spis']);
    if (S.drafts['f-kdy'] === undefined) S.drafts['f-kdy'] = toLocalInput(now() + 3600000);
    const typ = S.drafts['f-typ'] || 'navsteva';
    const svedci = (sp.osoby || []).filter(o => o.role === 'svedek' || o.role === 'poskozeny' || o.role === 'znalec');
    let s = '<div class="row"><section class="panel grow"><h2>' + icon('calendar', 22) + ' Naplánovat další úkon</h2><div style="display:flex;flex-direction:column;gap:12px">';
    if (act.length > 1) s += '<div class="field"><label for="f-spis">Spis</label><select id="f-spis" class="inp" data-draft="f-spis">' + act.map(x => '<option value="' + x.id + '"' + (x.id === sp.id ? ' selected' : '') + '>' + esc(x.nazev) + '</option>').join('') + '</select></div>';
    s += '<div class="field"><label for="f-typ">Co se bude dít</label><select id="f-typ" class="inp" data-draft="f-typ">' + Object.keys(UKON).map(k => '<option value="' + k + '"' + (k === typ ? ' selected' : '') + '>' + UKON[k].nazev + '</option>').join('') + '<option value="podani"' + (typ === 'podani' ? ' selected' : '') + '>Napsat podání (s lhůtou)</option></select></div>';
    if (typ === 'vyslech_svedka') s += '<div class="field"><label for="f-svedek">Koho vyslechnout</label><select id="f-svedek" class="inp" data-draft="f-svedek">' + svedci.map(o => '<option value="' + o.id + '">' + esc(o.jmeno) + ' (' + esc(roleLabel(o)) + ')</option>').join('') + '</select></div>';
    if (typ === 'podani') {
      s += '<div class="field"><label for="f-ptyp">Druh podání</label><select id="f-ptyp" class="inp" data-draft="f-ptyp">' + PODANI_TYPY.map(t => '<option>' + esc(t) + '</option>').join('') + '</select></div>' +
        '<div class="field"><label for="f-lhuta">Lhůta (nepovinná)</label><input id="f-lhuta" class="inp" type="datetime-local" data-draft="f-lhuta"></div>';
    } else {
      s += '<div class="field"><label for="f-kdy">Kdy</label><input id="f-kdy" class="inp" type="datetime-local" data-draft="f-kdy"></div>' +
        '<div class="field"><label for="f-pokyn">Tajný pokyn pro AI (dcera ho neuvidí)</label><textarea id="f-pokyn" class="inp" rows="3" data-draft="f-pokyn" placeholder="Například: Soudkyně ať je přísná a chce konkrétní důvody."></textarea></div>' +
        '<label style="display:flex;gap:10px;align-items:center;font-weight:700"><input type="checkbox" data-draft="f-dom" id="f-dom" checked style="width:20px;height:20px"> Domluveno s paní advokátkou</label>';
    }
    s += '<div style="display:flex;gap:10px;flex-wrap:wrap">' + (typ === 'podani' ? '<button class="btn primary" data-act="schedule">Položit na psací stůl</button>' : '<button class="btn primary" data-act="schedule">Naplánovat</button><button class="btn" data-act="scheduleNow">Hned teď</button>') + '</div></div></section>';
    s += '<aside class="side"><section class="panel"><h2>' + icon('bulb', 22) + ' Navržený postup případu</h2><ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px">' +
      (sp.plan || []).map((p, i) => '<li><strong>' + esc(p.nazev || (UKON[p.typ] || {}).nazev || 'Podání') + '</strong><div class="small muted">' + esc(p.cil) + '</div><button class="btn sm" style="margin-top:4px" data-act="usePlan" data-arg="' + i + '">Předvyplnit</button></li>').join('') + '</ol></section>';
    const up = ukony(sp.id).filter(u => u.stav !== 'hotovo');
    s += '<section class="panel"><h2>' + icon('clock', 22) + ' Naplánované úkony</h2>' + (up.length ? up.map(u => '<div class="sec" style="margin-bottom:8px"><strong>' + esc(u.nazev) + '</strong><div class="small muted">' + esc(fmtDate(u.kdy)) + (u.pokyn ? ' · pokyn: ' + esc(u.pokyn) : '') + '</div>' +
      '<div style="display:flex;gap:6px;margin-top:6px"><button class="btn sm" data-act="ukonNow" data-arg="' + u.id + '">Přesunout na teď</button><button class="btn sm" data-act="ukonDel" data-arg="' + u.id + '">Zrušit</button></div></div>').join('') : '<p class="muted">Nic naplánováno.</p>') + '</section></aside></div>';
    return s;
  }

  function sefRezie() {
    const list = spisy();
    if (!list.length) {
      return '<div class="panel" style="max-width:760px"><h2>' + icon('clip', 22) + ' Vložit balíček z chatu</h2><p class="muted" style="margin-top:0">Zatím tu není žádný spis. Balíček s novým spisem z chatu vložte sem.</p>' +
        '<label class="sr" for="r-import">Balíček</label><textarea id="r-import" class="inp" rows="4" data-draft="r-import" placeholder="{ … }" style="font-family:monospace;font-size:13px"></textarea>' +
        '<button class="btn" style="margin-top:10px" data-act="rezieImport">Načíst a zkontrolovat</button>' +
        (S.rezieNavrh && S.rezieNavrh.b.novySpis ? '<div class="sec" style="margin-top:14px;background:#FFFBEF">' + balicekPreview(S.rezieNavrh.b) + '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn gold" data-act="rezieApply">Použít</button><button class="btn" data-act="rezieDrop">Zahodit</button></div></div>' : '') + '</div>';
    }
    if (!S.drafts['r-spis'] || !spis(S.drafts['r-spis'])) S.drafts['r-spis'] = (aktivniSpisy()[0] || list[0]).id;
    const sp = spis(S.drafts['r-spis']);
    const t = sp.tajemstvi || {};
    const key = sp.id;
    const init = (k, v) => { if (S.drafts[k] === undefined) S.drafts[k] = v == null ? '' : v; };
    init('t-co-' + key, t.coSeOpravduStalo); init('t-pach-' + key, t.skutecnyPachatel); init('t-roz-' + key, t.klicovyRozpor); init('t-jak-' + key, t.jakToOdhalit); init('t-vin-' + key, !!t.klientJeVinen);
    init('p-vse-' + key, sp.pokynVse || '');
    POKYN_TYPY.forEach(([k]) => init('p-' + k + '-' + key, (sp.pokynyTyp || {})[k] || ''));
    let s = '';
    if (list.length > 1) s += '<div class="field" style="max-width:480px;margin-bottom:14px"><label for="r-spis">Spis</label><select id="r-spis" class="inp" data-draft="r-spis">' + list.map(x => '<option value="' + x.id + '"' + (x.id === sp.id ? ' selected' : '') + '>' + esc(x.nazev) + '</option>').join('') + '</select></div>';
    s += '<div class="row"><div class="grow" style="display:flex;flex-direction:column;gap:18px">';
    // 1. režisér
    s += '<section class="panel"><h2>' + icon('wand', 22) + ' Pokyn pro režiséra</h2><p class="muted" style="margin-top:0">Napište vlastními slovy, jak má děj pokračovat. AI připraví konkrétní změny (poštu, listiny, chování postav) a ukáže vám je ke schválení.</p>' +
      '<label class="sr" for="r-pokyn">Pokyn pro režiséra</label><textarea id="r-pokyn" class="inp" rows="4" data-draft="r-pokyn" placeholder="Například: Ať se objeví nový svědek – soused z protějšího domu viděl ve 21:20 v uličce zrzavou ženu. Policie to pošle jako úřední záznam."></textarea>' +
      '<button class="btn primary" style="margin-top:10px" data-act="rezieNavrh"' + (S.busy ? ' disabled' : '') + '>' + icon('wand', 18) + ' Navrhnout změny</button>';
    if (S.rezieNavrh && (S.rezieNavrh.spisId === sp.id || S.rezieNavrh.b.novySpis)) {
      s += '<div class="sec" style="margin-top:14px;background:#FFFBEF"><div style="font-weight:800;margin-bottom:8px">Návrh změn ke schválení</div>' + balicekPreview(S.rezieNavrh.b) +
        '<div style="display:flex;gap:8px;margin-top:12px"><button class="btn gold" data-act="rezieApply">Použít změny</button><button class="btn" data-act="rezieDrop">Zahodit</button></div></div>';
    }
    s += '</section>';
    // 2. ruční zpráva
    s += '<section class="panel"><h2>' + icon('mail', 22) + ' Poslat zprávu do datové schránky</h2><div style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="grid3" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px"><div class="field"><label for="rm-od">Od koho</label><input id="rm-od" class="inp" data-draft="rm-od" placeholder="Policie ČR – kriminální služba"></div>' +
      '<div class="field"><label for="rm-za">Doručit</label><select id="rm-za" class="inp" data-draft="rm-za"><option value="0">hned</option><option value="10">za 10 minut</option><option value="60">za hodinu</option><option value="ráno">zítra v 8:00</option></select></div></div>' +
      '<div class="field"><label for="rm-pr">Předmět</label><input id="rm-pr" class="inp" data-draft="rm-pr"></div>' +
      '<div class="field"><label for="rm-tx">Text</label><textarea id="rm-tx" class="inp" rows="4" data-draft="rm-tx"></textarea></div>' +
      '<label style="display:flex;gap:10px;align-items:center;font-weight:700"><input type="checkbox" id="rm-dok" data-draft="rm-dok" style="width:20px;height:20px"> Přiložit text i jako listinu do spisu</label>' +
      '<button class="btn primary" style="align-self:flex-start" data-act="rezieMail">Odeslat do schránky</button></div></section>';
    // 3. vložit z chatu
    s += '<section class="panel"><h2>' + icon('clip', 22) + ' Vložit balíček z chatu</h2><p class="muted" style="margin-top:0">Změny připravené v chatu s Claude vložte sem a zkontrolujte.</p>' +
      '<label class="sr" for="r-import">Balíček</label><textarea id="r-import" class="inp" rows="4" data-draft="r-import" placeholder="{ … }" style="font-family:monospace;font-size:13px"></textarea>' +
      '<button class="btn" style="margin-top:10px" data-act="rezieImport">Načíst a zkontrolovat</button></section>';
    s += '</div><aside class="side">';
    // 4. tajemství
    s += '<section class="panel"><h2>' + icon('eye', 22) + ' Tajemství případu</h2><div style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="field"><label for="t-co-' + key + '">Co se opravdu stalo</label><textarea id="t-co-' + key + '" class="inp" rows="5" data-draft="t-co-' + key + '"></textarea></div>' +
      '<div class="field"><label for="t-pach-' + key + '">Skutečný pachatel</label><input id="t-pach-' + key + '" class="inp" data-draft="t-pach-' + key + '"></div>' +
      '<label style="display:flex;gap:10px;align-items:center;font-weight:700"><input type="checkbox" id="t-vin-' + key + '" data-draft="t-vin-' + key + '" style="width:20px;height:20px"> Klient je opravdu vinen</label>' +
      '<div class="field"><label for="t-roz-' + key + '">Klíčový rozpor</label><textarea id="t-roz-' + key + '" class="inp" rows="3" data-draft="t-roz-' + key + '"></textarea></div>' +
      '<div class="field"><label for="t-jak-' + key + '">Jak to odhalit</label><textarea id="t-jak-' + key + '" class="inp" rows="3" data-draft="t-jak-' + key + '"></textarea></div>' +
      '<button class="btn primary sm" style="align-self:flex-start" data-act="saveTajemstvi">Uložit tajemství</button></div></section>';
    // 5. trvalé pokyny
    s += '<section class="panel"><h2>' + icon('users', 22) + ' Trvalé pokyny pro postavy</h2><div style="display:flex;flex-direction:column;gap:10px">' +
      '<div class="field"><label for="p-vse-' + key + '">Pro všechny úkony</label><textarea id="p-vse-' + key + '" class="inp" rows="2" data-draft="p-vse-' + key + '"></textarea></div>' +
      POKYN_TYPY.map(([k, l]) => '<div class="field"><label for="p-' + k + '-' + key + '">' + l + '</label><textarea id="p-' + k + '-' + key + '" class="inp" rows="2" data-draft="p-' + k + '-' + key + '"></textarea></div>').join('') +
      '<button class="btn primary sm" style="align-self:flex-start" data-act="savePokyny">Uložit pokyny</button></div></section>';
    s += '<section class="panel"><h2>' + icon('clock', 22) + ' Historie režie</h2>' + ((sp.rezie || []).length ? '<ul style="margin:0;padding-left:18px">' + sp.rezie.slice().reverse().map(r => '<li><span class="small muted">' + esc(fmtDate(r.cas)) + '</span><br>' + esc(r.text) + '</li>').join('') + '</ul>' : '<p class="muted">Zatím beze změn.</p>') + '</section>';
    s += '</aside></div>';
    return s;
  }

  function sefNovy() {
    const ciny = ['Krádež', 'Vloupání', 'Podvod', 'Poškození cizí věci', 'Loupež', 'Vražda', 'Podle námětu'];
    const pripady = (window.PRIPADY || []).map((p, i) => '<div class="sec" style="display:flex;flex-wrap:wrap;gap:10px;align-items:center"><div style="flex:1 1 300px"><strong>' + esc(p.nazevVolby) + '</strong><div class="small muted">' + esc(p.popisVolby) + '</div></div><button class="btn gold" data-act="importPripad" data-arg="' + i + '">Položit na stůl</button></div>').join('');
    return (pripady ? '<section class="panel" style="max-width:760px;margin-bottom:18px"><h2>' + icon('star', 22) + ' Připravené případy</h2><div style="display:flex;flex-direction:column;gap:10px">' + pripady + '</div></section>' : '') +
      '<section class="panel" style="max-width:760px"><h2>' + icon('folder', 22) + ' Vymyslet nový spis pomocí AI</h2><div style="display:flex;flex-direction:column;gap:12px">' +
      '<div class="grid3" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))"><div class="field"><label for="n-delka">Délka</label><select id="n-delka" class="inp" data-draft="n-delka"><option value="kratky">Krátký případ (jedno odpoledne)</option><option value="dlouhy">Dlouhý spis (týdny)</option></select></div>' +
      '<div class="field"><label for="n-cin">Trestný čin</label><select id="n-cin" class="inp" data-draft="n-cin">' + ciny.map(c => '<option>' + c + '</option>').join('') + '</select></div></div>' +
      '<div class="field"><label for="n-namet">Vlastní námět (nepovinné)</label><textarea id="n-namet" class="inp" rows="4" data-draft="n-namet" placeholder="Například: Klient je ve vazbě, protože ho svědkyně poznala u zlatnictví. Za 3 dny je vazební zasedání."></textarea></div>' +
      '<p class="small muted" style="margin:0">U krátkého případu se všechny úkony naplánují hned. U dlouhého jen první – další plánujete v záložce „Plánování úkonů“.</p>' +
      '<button class="btn gold" data-act="genCase"' + (S.genStatus ? ' disabled' : '') + '>' + icon('plus', 18) + ' Vymyslet a položit spis na stůl</button>' +
      (S.genStatus ? '<div class="banner" style="display:flex;gap:10px;align-items:center"><div class="spin"></div><span id="genStatus">' + esc(S.genStatus) + '</span></div>' : '') + '</div></section>';
  }

  function sefVzkazy() {
    const vz = vzkazy().slice().reverse();
    return '<div class="row"><section class="panel grow"><h2>' + icon('chat', 22) + ' Vzkaz paní advokátce</h2><label class="lbl" for="vz">Zobrazí se jí v kanceláři jako vzkaz od šéfa</label>' +
      '<textarea id="vz" class="inp" rows="4" data-draft="vz" placeholder="Napište vzkaz…"></textarea><button class="btn primary" style="margin-top:10px" data-act="sendVz">Poslat vzkaz</button></section>' +
      '<aside class="side"><section class="panel"><h2>Odeslané</h2>' + (vz.length ? vz.map(v => '<div class="sec" style="margin-bottom:8px"><div class="small muted">' + esc(fmtDate(v.cas)) + ' · ' + (v.precteno ? 'přečteno' : 'nepřečteno') + '</div>' + esc(v.text) + '</div>').join('') : '<p class="muted">Zatím nic.</p>') + '</section></aside></div>';
  }

  function sefTajemstvi() {
    const list = spisy();
    if (!list.length) return '<div class="panel empty">Žádné spisy.</div>';
    return list.map(sp => {
      const open = S.reveal[sp.id];
      let s = '<section class="panel" style="margin-bottom:16px"><h2>' + icon('eye', 22) + ' ' + esc(sp.nazev) + '</h2>';
      if (!open) return s + '<button class="btn" data-act="reveal" data-arg="' + sp.id + '">Ukázat řešení (jen pro šéfa)</button></section>';
      const t = sp.tajemstvi || {};
      s += '<p><strong>Co se opravdu stalo:</strong> ' + esc(t.coSeOpravduStalo) + '</p><p><strong>Klient je vinen:</strong> ' + (t.klientJeVinen ? 'ano' : 'ne') + ' · <strong>Skutečný pachatel:</strong> ' + esc(t.skutecnyPachatel) + '</p>' +
        '<p><strong>Klíčový rozpor:</strong> ' + esc(t.klicovyRozpor) + '</p><p><strong>Jak to odhalit:</strong> ' + esc(t.jakToOdhalit) + '</p>' +
        ((sp.nalezy || []).length ? '<details style="margin-bottom:10px"><summary style="font-weight:800;cursor:pointer">Nálezy a šifry (' + (sp.nalezy || []).filter(n => n.doruceno).length + '/' + sp.nalezy.length + ' získáno)</summary><ol>' + sp.nalezy.map(n => '<li style="margin-bottom:6px"><strong>' + esc(n.nazev) + '</strong> – ' + (n.kdo === 'detektiv' ? 'detektiv' : 'policie') + ' · ' + (n.doruceno ? '<span class="chip">získáno ' + esc(fmtDate(n.doruceno)) + '</span>' : (n.cekaNaDoruceni ? '<span class="chip">na cestě</span>' : '<button class="btn sm" data-act="nalezDorucit" data-arg="' + sp.id + '|' + n.id + '">Doručit hned</button>')) + '<div class="small muted">Získá, když ' + esc(n.podminka) + '</div></li>').join('') + '</ol></details>' : '') +
        '<details><summary style="font-weight:800;cursor:pointer">Co ví a tají jednotlivé postavy (a koho už paní advokátka zná)</summary><ul>' + (() => { const z = znameOsoby(sp); return (sp.osoby || []).map(o => '<li style="margin-bottom:6px"><strong>' + esc(o.jmeno) + '</strong> (' + esc(roleLabel(o)) + ') ' + (o.id === 'klient' ? '<span class="chip">zná</span>' : '<button class="btn sm" data-act="osobaZnama" data-arg="' + sp.id + '|' + o.id + '">' + (z.has(o.id) ? 'Zná – skrýt' : 'Nezná – ukázat') + '</button>') + '<br>ví – ' + esc(o.coVi) + '; tají – ' + esc(o.coTaji) + '</li>').join(''); })() + '</ul></details>' +
        '<button class="btn sm" style="margin-top:10px" data-act="reveal" data-arg="' + sp.id + '">Skrýt</button>';
      return s + '</section>';
    }).join('');
  }

  function sefNastaveni() {
    const pr = profil() || {};
    if (S.drafts['set-podpis'] === undefined) S.drafts['set-podpis'] = pr.podpis || '';
    let ucty = '';
    if (S.ucty) {
      const u = S.uctyData;
      ucty = '<section class="panel" style="margin-bottom:18px"><h2>' + icon('users', 22) + ' Účty</h2>' +
        (!u ? '<p class="muted">Načítám…</p>' : (u.clenove || []).map(c => '<div class="sec" style="margin-bottom:8px;display:flex;flex-wrap:wrap;align-items:center;gap:8px"><span style="flex:1 1 160px"><strong>' + esc(c.jmeno) + '</strong> <span class="chip' + (c.role === 'sef' ? ' gold' : '') + '">' + (c.role === 'sef' ? 'šéf' : 'paní advokátka') + '</span></span>' +
          '<label class="sr" for="uh-' + c.user_id + '">Nové heslo pro ' + esc(c.jmeno) + '</label><input id="uh-' + c.user_id + '" class="inp" style="flex:1 1 160px;max-width:220px" type="password" autocomplete="new-password" data-draft="uh-' + c.user_id + '" placeholder="Nové heslo">' +
          '<button class="btn sm" data-act="uctyHeslo" data-arg="' + c.user_id + '">Změnit heslo</button>' +
          (c.role !== 'sef' ? '<button class="btn sm red" data-act="uctySmazatModal" data-arg="' + c.user_id + '">Smazat účet</button>' : '') + '</div>').join('')) +
        '<h3 style="margin:16px 0 8px">Nový účet</h3><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end">' +
        '<div class="field" style="flex:1 1 160px"><label for="nu-jmeno">Uživatelské jméno</label><input id="nu-jmeno" class="inp" autocomplete="off" data-draft="nu-jmeno" placeholder="např. barborka"></div>' +
        '<div class="field" style="flex:1 1 160px"><label for="nu-heslo">Heslo (aspoň 8 znaků)</label><input id="nu-heslo" class="inp" type="password" autocomplete="new-password" data-draft="nu-heslo"></div>' +
        '<div class="field" style="flex:0 1 180px"><label for="nu-role">Role</label><select id="nu-role" class="inp" data-draft="nu-role"><option value="hrac">paní advokátka (dcera)</option><option value="sef">šéf (další rodič)</option></select></div>' +
        '<button class="btn primary" data-act="uctyNovy">Vytvořit účet</button></div>' +
        (u && u.spotreba30 ? '<p class="small muted" style="margin:14px 0 0">Spotřeba AI za 30 dní: ' + u.spotreba30.length + ' dotazů, ' + Math.round(u.spotreba30.reduce((n, x) => n + (x.vstup || 0) + (x.vystup || 0), 0) / 1000) + ' tis. tokenů.</p>' : '') + '</section>';
      if (!u && !S.uctyLoading) { S.uctyLoading = true; S.ucty.seznam().then(r => { S.uctyData = r; S.uctyLoading = false; render(); }).catch(() => { S.uctyLoading = false; }); }
    }
    return ucty + '<div class="row"><section class="panel grow"><h2>Jméno paní advokátky</h2><label class="lbl" for="set-podpis">Používá se v podpisu podání</label><input id="set-podpis" class="inp" data-draft="set-podpis"><button class="btn primary sm" style="margin-top:8px" data-act="savePodpis">Uložit</button>' +
      (S.role ? '</section>' : '<h2 style="margin-top:22px">Změna PINu</h2><input id="np1" class="inp pin-inp" type="password" inputmode="numeric" maxlength="8" data-draft="np1" placeholder="Nový PIN" aria-label="Nový PIN"><button class="btn sm" style="margin-top:8px" data-act="pinChange">Změnit PIN</button></section>') +
      '<aside class="side"><section class="panel"><h2>Smazat spis</h2>' + (spisy().length ? spisy().map(sp => '<div class="sec" style="margin-bottom:8px;display:flex;align-items:center;gap:8px"><span style="flex:1">' + esc(sp.nazev) + '</span><button class="btn sm red" data-act="delSpisModal" data-arg="' + sp.id + '">Smazat</button></div>').join('') : '<p class="muted">Žádné spisy.</p>') + '</section></aside></div>';
  }

  /* ===================== Vykreslení ===================== */
  function render() {
    const ae = document.activeElement;
    const fid = ae && ae.id;
    let ss = null, se = null, st = 0;
    if (fid && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA')) { try { ss = ae.selectionStart; se = ae.selectionEnd; st = ae.scrollTop; } catch (e) { /* nic */ } }
    const pod = document.getElementById('podText'); const podScroll = pod ? pod.scrollTop : 0;
    const m0 = document.querySelector('.msgs');
    const atBottom = !m0 || (m0.scrollHeight - m0.scrollTop - m0.clientHeight < 80);
    const m0Top = m0 ? m0.scrollTop : 0;
    S.rendering = true; // odstraňované pole může vyvolat „change“ se starým textem – ignorovat
    try { $root.innerHTML = view(); } finally { S.rendering = false; }
    $root.querySelectorAll('[data-draft]').forEach(el => {
      const k = el.dataset.draft;
      if (S.drafts[k] === undefined) return;
      if (el.type === 'checkbox') el.checked = S.drafts[k] !== false;
      else el.value = S.drafts[k];
    });
    const p2 = document.getElementById('podText'); if (p2) p2.scrollTop = podScroll;
    if (fid) {
      const el = document.getElementById(fid);
      if (el && el.focus) { try { el.focus({ preventScroll: true }); if (ss != null && el.setSelectionRange) el.setSelectionRange(ss, se); el.scrollTop = st; } catch (e) { /* nic */ } }
    }
    const m = document.querySelector('.msgs');
    if (m) m.scrollTop = (atBottom || S.scrollChat) ? m.scrollHeight : m0Top;
    S.scrollChat = false;
  }

  /* ===================== Události ===================== */
  function go(v) {
    stopSpeaking();
    if (S.listening && S.dict) S.dict.stop().catch(() => {});
    if (S.view === 'podani') savePodText();
    S.view = v; S.connectFrom = null;
    window.scrollTo(0, 0);
    render();
  }

  async function onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'closeModal' && e.target.closest('[data-stop]') && b.classList.contains('overlay')) return;
    const act = b.dataset.act, arg = b.dataset.arg;
    switch (act) {
      case 'go': go(arg); break;
      case 'toggleSpeak': S.speakOn = !S.speakOn; try { localStorage.setItem('advokatka-hlas', S.speakOn ? '1' : '0'); } catch (er) { /* nic */ } if (!S.speakOn) stopSpeaking(); render(); break;
      case 'onboard': {
        const n = (S.drafts.podpis || '').trim();
        if (!n) { toast('Napiš své jméno.'); return; }
        await put({ id: 'profil', druh: 'profil', podpis: n, pinHash: null, vytvoreno: now() });
        break;
      }
      case 'openSpisy': { const a = aktivniSpisy(); if (a.length === 1) { S.spisId = a[0].id; S.tab = 'nastenka'; go('spis'); } else go('spisy'); break; }
      case 'openSpis': S.tab = b.dataset.tab || (S.spisId === arg && S.view !== 'spisy' ? S.tab : 'nastenka') || 'nastenka'; S.spisId = arg; go('spis'); break;
      case 'tab': S.tab = arg; S.connectFrom = null; render(); break;
      case 'openUkon': S.ukonId = arg; S.lastSpeaker = null; S.hint = null; S.scrollChat = true; if (S.modal) S.modal = null; go('ukon'); break;
      case 'openPodani': S.podaniId = arg; S.part = 'komu'; go('podani'); break;
      case 'vyjezd': {
        const nx = nextUkon();
        if (nx && nx.kdy <= now()) { S.ukonId = nx.id; S.lastSpeaker = null; S.hint = null; go('ukon'); }
        else if (nx) { toast('Nejbližší výjezd: ' + nx.nazev + ' ' + relTime(nx.kdy) + '.'); }
        else toast('Teď nikam nejedeš. Další úkon domluvíš se šéfem.');
        break;
      }
      case 'vzkazy': {
        S.modal = { type: 'vzkazy' };
        const v = get('vzkazy');
        if (v && v.items.some(x => !x.precteno)) { v.items.forEach(x => { x.precteno = true; }); put(v); } else render();
        break;
      }
      case 'closeModal': if (e.target === b || b.tagName === 'BUTTON') { S.modal = null; render(); } break;
      /* nástěnka */
      case 'addStopa': {
        const t = (S.drafts.newStopa || '').trim(); if (!t) return;
        const sp = get(S.spisId); pinStopa(sp, { id: newId('s'), text: t, ikona: 'poznamka', zdroj: 'Moje poznámka' });
        S.drafts.newStopa = ''; await put(sp); break;
      }
      case 'stopaRozpor': { const sp = get(S.spisId); const x = sp.stopy.find(y => y.id === arg); if (x) { x.rozpor = !x.rozpor; await put(sp); } break; }
      case 'stopaDel': { const sp = get(S.spisId); sp.stopy = sp.stopy.filter(y => y.id !== arg); sp.spojeni = (sp.spojeni || []).filter(([a, c]) => a !== arg && c !== arg); await put(sp); break; }
      case 'stopaLink': S.connectFrom = S.connectFrom === arg ? null : arg; render(); break;
      case 'cancelLink': S.connectFrom = null; render(); break;
      /* úkon */
      case 'ukonStart': if (needAI()) aiTurn(true); break;
      case 'send': sendChat(); break;
      case 'sayLine': sendChat(arg); break;
      case 'namitka': { const r = (S.drafts.chat || '').trim(); S.drafts.chat = ''; sendChat('Námitka!' + (r ? ' ' + r : '')); break; }
      case 'dukazModal': S.modal = { type: 'dukaz' }; render(); break;
      case 'dukaz': { const sp = spis(S.docs.get(S.ukonId).spisId); const x = (sp.stopy || []).find(y => y.id === arg); S.modal = null; if (x) sendChat('Předkládám soudu důkaz: ' + x.text + '.'); else render(); break; }
      case 'endModal': S.modal = { type: 'end' }; render(); break;
      case 'ukonEnd': ukonEnd(); break;
      case 'hint': askHint(); break;
      case 'mic': micToggle(arg); break;
      case 'qAdd': { const t = (S.drafts.qNew || '').trim(); if (!t) return; const u = get(S.ukonId); u.otazky = (u.otazky || []).concat([{ t: t, done: false }]); S.drafts.qNew = ''; await put(u); break; }
      case 'qToggle': { const u = get(S.ukonId); const q = u.otazky[+arg]; if (q) { q.done = !q.done; await put(u); } break; }
      case 'qAsk': { const u = get(S.ukonId); const q = u.otazky[+arg]; if (!q || S.busy) return; q.done = true; await put(u); sendChat(q.t); break; }
      case 'pinNavrh': {
        const u = get(S.ukonId); const sp = get(u.spisId); const x = (u.navrhStopy || []).find(y => y.id === arg); if (!x) return;
        pinStopa(sp, x); u.navrhStopy = u.navrhStopy.filter(y => y.id !== arg);
        await put(sp); await put(u); toast('Stopa visí na nástěnce.'); break;
      }
      case 'dropNavrh': { const u = get(S.ukonId); u.navrhStopy = (u.navrhStopy || []).filter(y => y.id !== arg); await put(u); break; }
      /* podání */
      case 'newPodani': { const sp = spis(S.spisId); const p = makePodani(sp, S.drafts.newPodTyp || PODANI_TYPY[0], null); await put(p); S.podaniId = p.id; S.part = 'komu'; go('podani'); break; }
      case 'part': S.part = arg; render(); break;
      case 'checkPod': checkPodani(); break;
      case 'readPod': {
        const t = S.drafts['pod-' + S.podaniId] || '';
        if (!t.trim()) { toast('Zatím tu není co číst.'); return; }
        const parts = t.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
        speakLines(parts.map(x => ({ text: x, voice: 'buttery' })));
        if (!S.speakOn) toast('Zapni hlas tlačítkem s reproduktorem nahoře.');
        break;
      }
      case 'podatModal': S.modal = { type: 'podat' }; render(); break;
      case 'podat': podatPodani(); break;
      /* knihovna */
      case 'ask': {
        const q = (S.drafts.ask || '').trim(); if (!q || S.busy || !needAI()) return;
        S.busy = 'Šéf vysvětluje…'; render();
        try {
          const r = await S.sample(ZASADY + '\n\nPaní advokátka se ptá: „' + q + '“\nVysvětli jí to jako šéf kanceláře, srozumitelně pro jedenáctileté dítě, 3–6 vět, s krátkým příkladem. Pokud otázka nesouvisí s právem nebo prací advokátky, laskavě ji vrať k práci. Odpověz jen textem.', { modelTier: 'quick' });
          S.askAnswer = r.text.trim();
        } catch (er) { const m = aiErr(er); if (m) toast(m); }
        finally { S.busy = null; render(); }
        break;
      }
      /* šéf */
      case 'sefExit': if (S.role !== 'sef') S.sefOpen = false; S.drafts.pinIn = ''; go('kancelar'); break;
      case 'logout': stopSpeaking(); if (S.ucty) S.ucty.odhlasit(); break;
      case 'uctyNovy': {
        const j = (S.drafts['nu-jmeno'] || '').trim(), h = S.drafts['nu-heslo'] || '';
        if (!j || !h) { toast('Vyplňte jméno i heslo.'); return; }
        const r = await S.ucty.novy(j, h, S.drafts['nu-role'] || 'hrac');
        if (r && r.ok) { S.drafts['nu-jmeno'] = ''; S.drafts['nu-heslo'] = ''; S.uctyData = null; toast('Účet „' + j + '“ vytvořen.'); } else toast(S.ucty.chyba(r && r.error));
        render(); break;
      }
      case 'uctyHeslo': {
        const h = S.drafts['uh-' + arg] || '';
        if (h.length < 8) { toast('Heslo musí mít aspoň 8 znaků.'); return; }
        const r = await S.ucty.heslo(arg, h);
        S.drafts['uh-' + arg] = '';
        toast(r && r.ok ? 'Heslo změněno.' : S.ucty.chyba(r && r.error)); render(); break;
      }
      case 'uctySmazatModal': S.modal = { type: 'delUcet', id: arg }; render(); break;
      case 'uctySmazat': {
        S.modal = null;
        const r = await S.ucty.smazat(arg);
        S.uctyData = null; toast(r && r.ok ? 'Účet smazán.' : S.ucty.chyba(r && r.error)); render(); break;
      }
      case 'pinSet': {
        const a = S.drafts.pin1 || '', c = S.drafts.pin2 || '';
        if (!/^\d{4,8}$/.test(a)) { toast('PIN musí mít 4–8 číslic.'); return; }
        if (a !== c) { toast('PINy se neshodují.'); return; }
        const pr = get('profil'); if (!pr) { toast('Nejdřív musí dcera zadat jméno.'); return; }
        pr.pinHash = await hashPin(a); S.drafts.pin1 = S.drafts.pin2 = ''; S.sefOpen = true; await put(pr); break;
      }
      case 'pinCheck': {
        const pr = profil(); const h = await hashPin(S.drafts.pinIn || '');
        S.drafts.pinIn = '';
        if (pr && h === pr.pinHash) { S.sefOpen = true; render(); } else toast('Špatný PIN.');
        break;
      }
      case 'pinChange': {
        const a = S.drafts.np1 || '';
        if (!/^\d{4,8}$/.test(a)) { toast('PIN musí mít 4–8 číslic.'); return; }
        const pr = get('profil'); pr.pinHash = await hashPin(a); S.drafts.np1 = ''; await put(pr); toast('PIN změněn.'); break;
      }
      case 'sefTab': S.sefTab = arg; render(); break;
      case 'nalezDorucit': {
        const [sid, nid] = String(arg).split('|'); const sp = spis(sid); if (!sp) break;
        const n = (sp.nalezy || []).find(x => x.id === nid); if (!n || n.doruceno || n.cekaNaDoruceni) break;
        n.cekaNaDoruceni = true; await put(sp);
        await put(makePosta(sp, { od: n.kdo === 'detektiv' ? (sp.detektiv ? sp.detektiv.jmeno : 'Detektiv kanceláře') : 'npor. Jiří Sýkora, Policie ČR', predmet: n.nazev, text: n.kdo === 'detektiv' ? 'Paní advokátko,\n\nposílám, co jsem zjistil. Podrobnosti najdete v příloze.\n\n' + (sp.detektiv ? sp.detektiv.jmeno : '') : 'Vážená paní advokátko,\n\nv příloze zasílám nové listiny.\n\nnpor. Jiří Sýkora', zaMinut: 0, akce: { typ: 'nalez', nalezy: [nid] } }));
        toast('Nález odeslán do datové schránky paní advokátky.'); render(); break;
      }
      case 'osobaZnama': {
        const [sid, oid] = String(arg).split('|'); const sp = spis(sid); if (!sp) break;
        const z = znameOsoby(sp);
        sp.znameOsoby = (sp.znameOsoby || []).filter(x => x !== oid); sp.skryteOsoby = (sp.skryteOsoby || []).filter(x => x !== oid);
        if (z.has(oid)) sp.skryteOsoby.push(oid); else sp.znameOsoby.push(oid);
        await put(sp); render(); break;
      }
      case 'genCase': genCase(); break;
      case 'schedule': scheduleFromForm(false); break;
      case 'scheduleNow': scheduleFromForm(true); break;
      case 'usePlan': {
        const sp = spis(S.drafts['f-spis']); const p = (sp.plan || [])[+arg]; if (!p) return;
        S.drafts['f-typ'] = p.typ;
        if (p.typ === 'vyslech_svedka' && p.osoby && p.osoby[0]) S.drafts['f-svedek'] = p.osoby[0];
        if (p.typ === 'podani') S.drafts['f-ptyp'] = PODANI_TYPY.find(x => p.nazev && x.toLowerCase().indexOf(p.nazev.toLowerCase().slice(0, 12)) >= 0) || PODANI_TYPY[0];
        S.drafts['f-pokyn'] = p.cil ? 'Cíl úkonu: ' + p.cil : '';
        render(); break;
      }
      case 'ukonNow': { const u = get(arg); u.kdy = now(); await put(u); toast('Úkon může začít hned.'); break; }
      case 'ukonDel': remove(arg); break;
      case 'saveKom': { const p = get(arg); p.komentar = (S.drafts['kom-' + arg] || '').trim(); await put(p); toast('Komentář uložen.'); break; }
      case 'prepisModal': S.modal = { type: 'prepis', id: arg }; render(); break;
      case 'sendVz': { const t = (S.drafts.vz || '').trim(); if (!t) return; S.drafts.vz = ''; await addVzkaz(t); toast('Vzkaz odeslán.'); break; }
      case 'reveal': S.reveal[arg] = !S.reveal[arg]; render(); break;
      case 'savePodpis': { const pr = get('profil'); pr.podpis = (S.drafts['set-podpis'] || '').trim(); await put(pr); toast('Uloženo.'); break; }
      /* pošta */
      case 'compose': S.compose = true; if (!S.drafts['m-spis']) S.drafts['m-spis'] = S.spisId || (aktivniSpisy()[0] || {}).id; render(); break;
      case 'composeCancel': S.compose = false; render(); break;
      case 'postaTab': S.postaTab = arg; S.compose = false; render(); break;
      case 'postaOpen': {
        S.postaSel = arg; S.compose = false;
        const p = get(arg);
        if (p && p.smer === 'prichozi' && !p.precteno) { p.precteno = true; await put(p); } else render();
        break;
      }
      case 'openPriloha': {
        const [pid, did] = String(arg).split('|');
        const p = S.docs.get(pid); if (!p) return;
        S.spisId = p.spisId; S.tab = 'dokumenty'; go('spis');
        setTimeout(() => { const el = document.getElementById('dok-' + (did || p.prilohaDokId)); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80);
        break;
      }
      case 'reply': {
        const p = S.docs.get(arg); if (!p) return;
        const o = String(p.od).toLowerCase();
        const sp = spis(p.spisId);
        const kl = (osoba(sp, 'klient') || {}).jmeno || '###';
        S.drafts['m-komu'] = /věznic/.test(o) ? 'vezeni' : /polici/.test(o) ? 'policie' : /zastupitel/.test(o) ? 'zastupce' : /soud/.test(o) ? 'soud' : /maminka|rodin|tatínek|babička/.test(o) ? 'rodina' : (o.indexOf(kl.toLowerCase()) >= 0 ? 'klient' : 'soud');
        S.drafts['m-predmet'] = 'Re: ' + p.predmet; S.drafts['m-spis'] = p.spisId; S.compose = true; render();
        break;
      }
      case 'sendPosta': sendPosta(); break;
      /* režie */
      case 'importPripad': await importPripad(+arg); S.sefTab = 'rezie'; render(); break;
      case 'rezieNavrh': rezieNavrh(); break;
      case 'rezieDrop': S.rezieNavrh = null; render(); break;
      case 'rezieApply': {
        const n = S.rezieNavrh; if (!n) return;
        S.rezieNavrh = null;
        try {
          const r = await applyBalicek(n.b, n.spisId);
          Object.keys(S.drafts).forEach(k => { if (k.endsWith('-' + r.sp.id) && /^(t|p)-/.test(k)) delete S.drafts[k]; });
          S.drafts['r-pokyn'] = ''; S.drafts['r-import'] = ''; S.drafts['r-spis'] = r.sp.id;
          setTimeout(tickPosta, 1500);
          toast('Změny použity: ' + (r.log.length ? r.log.slice(0, 3).join(', ') + (r.log.length > 3 ? '…' : '') : 'nic'));
        } catch (er) { toast('Změny se nepodařilo použít.'); }
        render(); break;
      }
      case 'rezieImport': {
        let t = (S.drafts['r-import'] || '').trim().replace(/^```(json)?/i, '').replace(/```$/, '').trim();
        try {
          const b = JSON.parse(t);
          if (b.novySpis) Object.assign(b, fillDates(b, dateMap()));
          S.rezieNavrh = { spisId: b.novySpis ? null : (S.drafts['r-spis'] || (aktivniSpisy()[0] || {}).id), b: b };
        } catch (er) { toast('Balíček se nepodařilo přečíst. Zkopírujte ho celý.'); }
        render(); break;
      }
      case 'rezieMail': {
        const sp = spis(S.drafts['r-spis']); if (!sp) return;
        const od = (S.drafts['rm-od'] || '').trim(), pr = (S.drafts['rm-pr'] || '').trim(), tx = (S.drafts['rm-tx'] || '').trim();
        if (!od || !pr || !tx) { toast('Vyplňte odesílatele, předmět i text.'); return; }
        const za = S.drafts['rm-za'] || '0';
        let min = Number(za) || 0;
        if (za === 'ráno') { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); min = Math.round((d.getTime() - now()) / 60000); }
        const b = { shrnuti: 'Zpráva do schránky: ' + pr, posta: [{ od: od, predmet: pr, text: tx, zaMinut: min, prilohaDok: S.drafts['rm-dok'] ? pr : '' }] };
        if (S.drafts['rm-dok']) b.dokumenty = [{ nazev: pr, text: tx }];
        await applyBalicek(b, sp.id);
        ['rm-od', 'rm-pr', 'rm-tx'].forEach(k => { S.drafts[k] = ''; }); S.drafts['rm-dok'] = false;
        setTimeout(tickPosta, min * 60000 + 1500);
        toast(min ? 'Zpráva bude doručena za ' + min + ' min.' : 'Zpráva doručena.');
        break;
      }
      case 'saveTajemstvi': {
        const sp = get(S.drafts['r-spis']); if (!sp) return; const k = sp.id;
        sp.tajemstvi = Object.assign({}, sp.tajemstvi || {}, { coSeOpravduStalo: S.drafts['t-co-' + k] || '', skutecnyPachatel: S.drafts['t-pach-' + k] || '', klientJeVinen: !!S.drafts['t-vin-' + k], klicovyRozpor: S.drafts['t-roz-' + k] || '', jakToOdhalit: S.drafts['t-jak-' + k] || '' });
        sp.rezie = (sp.rezie || []).concat([{ cas: now(), text: 'Ručně upraveno tajemství případu' }]);
        await put(sp); toast('Tajemství uloženo.'); break;
      }
      case 'savePokyny': {
        const sp = get(S.drafts['r-spis']); if (!sp) return; const k = sp.id;
        sp.pokynVse = S.drafts['p-vse-' + k] || '';
        sp.pokynyTyp = {}; POKYN_TYPY.forEach(([t]) => { const v = (S.drafts['p-' + t + '-' + k] || '').trim(); if (v) sp.pokynyTyp[t] = v; });
        sp.rezie = (sp.rezie || []).concat([{ cas: now(), text: 'Upraveny trvalé pokyny pro postavy' }]);
        await put(sp); toast('Pokyny uloženy.'); break;
      }
      case 'delSpisModal': S.modal = { type: 'delSpis', id: arg }; render(); break;
      case 'delSpis': {
        S.modal = null;
        ukony(arg).forEach(u => remove(u.id)); podaniList(arg).forEach(p => remove(p.id)); remove(arg);
        toast('Spis smazán.'); break;
      }
    }
  }

  function onInput(e) {
    const el = e.target; const k = el.dataset && el.dataset.draft;
    if (!k || !el.isConnected || S.rendering) return; // pole odstraněné překreslením nesmí přepsat koncept
    S.drafts[k] = el.type === 'checkbox' ? el.checked : el.value;
    if (k.indexOf('pod-') === 0) schedulePodSave();
    if ((k === 'f-typ' || k === 'f-spis' || k === 'r-spis') && e.type === 'change') render();
  }

  function onKey(e) {
    if (e.key === ' ' && S.view === 'ukon' && S.dict && !(e.target && e.target.matches && e.target.matches('input,textarea,select,button'))) {
      const u = S.docs.get(S.ukonId);
      if (u && u.stav !== 'hotovo' && (u.prepis || []).length) { e.preventDefault(); micToggle('chat'); }
      return;
    }
    if (e.key !== 'Enter' || e.shiftKey) return;
    const id = e.target && e.target.id;
    const map = { chatInput: 'send', qNew: 'qAdd', newStopa: 'addStopa', ask: 'ask', pinIn: 'pinCheck', podpis: 'onboard' };
    if (map[id]) {
      e.preventDefault();
      const fake = document.createElement('button'); fake.dataset.act = map[id];
      onClick({ target: fake });
    }
  }

  /* přetahování stop na nástěnce */
  let drag = null;
  function onDown(e) {
    const card = e.target.closest && e.target.closest('.stopa');
    if (!card || e.target.closest('button')) return;
    const board = card.parentElement;
    const r = board.getBoundingClientRect(); const cr = card.getBoundingClientRect();
    drag = { id: card.dataset.sid, card: card, left: r.left + board.clientLeft, top: r.top + board.clientTop, w: board.clientWidth, h: board.clientHeight, offX: e.clientX - cr.left, offY: e.clientY - cr.top, sx: e.clientX, sy: e.clientY, moved: false };
    try { card.setPointerCapture(e.pointerId); } catch (er) { /* nic */ }
  }
  function onMove(e) {
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
    drag.moved = true; drag.card.classList.add('dragging');
    const cw = drag.card.offsetWidth / drag.w * 100;
    let x = (e.clientX - drag.offX - drag.left) / drag.w * 100;
    let y = (e.clientY - drag.offY - drag.top) / drag.h * 100;
    x = Math.max(0, Math.min(100 - cw, x)); y = Math.max(0, Math.min(88, y));
    drag.x = x; drag.y = y;
    drag.card.style.left = x + '%'; drag.card.style.top = y + '%';
  }
  async function onUp() {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved) {
      const sp = get(S.spisId); const x = sp.stopy.find(y => y.id === d.id);
      if (x) { x.x = Math.round(d.x * 10) / 10; x.y = Math.round(d.y * 10) / 10; await put(sp); }
      return;
    }
    if (S.connectFrom && S.connectFrom !== d.id) {
      const sp = get(S.spisId);
      const exists = (sp.spojeni || []).some(([a, c]) => (a === S.connectFrom && c === d.id) || (a === d.id && c === S.connectFrom));
      sp.spojeni = exists ? sp.spojeni.filter(([a, c]) => !((a === S.connectFrom && c === d.id) || (a === d.id && c === S.connectFrom))) : (sp.spojeni || []).concat([[S.connectFrom, d.id]]);
      S.connectFrom = null; await put(sp);
    }
  }

  document.addEventListener('click', e => {
    const ov = e.target.classList && e.target.classList.contains('overlay');
    if (ov) { S.modal = null; render(); return; }
    onClick(e);
  });
  document.addEventListener('input', onInput);
  document.addEventListener('change', onInput);
  document.addEventListener('keydown', onKey);
  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', () => { drag = null; });
  setInterval(() => { if (['kancelar', 'diar', 'ukon'].includes(S.view) && !S.busy && !document.activeElement.matches('input,textarea,select')) render(); }, 60000);
  let lastDue = -1;
  setInterval(() => {
    if (!S.ready) return;
    tickPosta();
    const due = dorucene().length;
    if (due !== lastDue) { lastDue = due; if (!document.activeElement.matches('input,textarea,select')) render(); }
  }, 15000);

  /* ===================== Start ===================== */
  async function init() {
    render();
    const c = window.claude;
    if (!c || !c.use) { loadLocal(); S.ready = true; S.loadErr = 'Aplikace běží mimo claude.ai: AI, hlas ani ukládání nefungují.'; render(); return; }
    const names = ['db', 'user', 'sample', 'tts', 'dictation', 'ucty'];
    const res = await Promise.all(names.map(n => c.use(n).catch(() => null)));
    const db = res[0], user = res[1];
    S.sample = res[2]; S.tts = res[3]; S.dict = res[4]; S.ucty = res[5];
    // Vlastní doména: role podle přihlášeného účtu (šéf / hráčka) místo PINu.
    if (S.ucty && user && user.role) {
      S.role = user.role(); S.jmeno = user.jmeno ? user.jmeno() : '';
      if (S.role === 'sef') { S.sefOpen = true; S.view = 'sef'; }
    }
    if (S.dict) {
      try {
        S.dict.onPartial(({ text }) => { S.partial = text; const el = document.getElementById('partial'); if (el) el.textContent = text; });
        S.dict.onFinal(({ text }) => {
          const k = S.dictTarget === 'pod' ? 'pod-' + S.podaniId : (S.dictTarget === 'mail' ? 'm-text' : 'chat');
          const cur = S.drafts[k] || '';
          S.drafts[k] = cur + (cur && !/\s$/.test(cur) ? ' ' : '') + text;
          S.partial = '';
          if (k.indexOf('pod-') === 0) schedulePodSave();
          render();
        });
        S.dict.onState(({ state }) => { S.listening = state === 'listening'; if (!S.listening) S.partial = ''; render(); });
      } catch (e) { S.dict = null; }
    }
    let uid = null;
    if (user && user.id) { try { uid = await user.id(); } catch (e) { uid = null; } }
    if (db && uid) {
      S.db = db; S.uid = uid; S.col = db.collection('data/users/' + uid);
      subscribe();
    } else {
      loadLocal(); S.ready = true;
      S.loadErr = 'Ukládání do Claude není dostupné, práce se ukládá jen v tomto prohlížeči.';
      render();
    }
  }
  init();
})();
