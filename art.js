/* Obrázky, ikony a avatary pro aplikaci Paní advokátka (vše vlastní SVG) */
(function () {
  'use strict';

  const P = {
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    clip: '<path d="M21 12l-8.5 8.5a5 5 0 0 1-7-7L14 5a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 8"/>',
    wand: '<path d="M4 20L16 8M14 6l4 4M18 2v3M21 5h-3M20 10v2M10 3h2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M9 7h6"/>',
    chat: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
    exit: '<path d="M14 3h5v18h-5M10 17l5-5-5-5M15 12H3"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    speaker: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    speakerOff: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M16 9l5 6M21 9l-5 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
    send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h6M9 16h6"/>',
    pen: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
    alert: '<path d="M12 3v11M12 19v.5"/>',
    gavel: '<path d="M14 4l6 6M11 7l6 6M8 10l4-4 6 6-4 4zM10 12l-7 7"/><path d="M3 21h9"/>',
    bars: '<path d="M6 3v18M12 3v18M18 3v18M3 3h18M3 21h18"/>',
    camera: '<rect x="3" y="7" width="13" height="10" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
    finger: '<path d="M12 4a7 7 0 0 0-7 7v3M19 11a7 7 0 0 0-3.5-6M9 20c1-2 1.5-5 1.5-8a1.5 1.5 0 0 1 3 0c0 4-.5 6-2 9M15 19c.8-2 1.2-4.5 1.2-7.5M6 18c.6-1.2 1-3 1-5"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    car: '<path d="M3 13l2-6h14l2 6v5H3z"/><circle cx="7.5" cy="17.5" r="1.5"/><circle cx="16.5" cy="17.5" r="1.5"/><path d="M3 13h18"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
    photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>',
    box: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    note: '<path d="M5 3h14v12l-6 6H5z"/><path d="M13 21v-6h6"/>',
    shoe: '<path d="M3 16v-6h5l2 3h6a5 5 0 0 1 5 5H3z"/>',
    star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.6 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
    door: '<path d="M5 21V3h11v18M3 21h16M13 12h.5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6"/><circle cx="17" cy="9" r="2.5"/><path d="M17 14c3 0 5 2 5 5"/>',
    scale: '<path d="M12 3v18M7 21h10M4 7h16M7 7l-3 7a3 3 0 0 0 6 0zM17 7l-3 7a3 3 0 0 0 6 0z"/>'
  };

  function icon(name, size, color, sw) {
    size = size || 20;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="' + (color || 'currentColor') +
      '" stroke-width="' + (sw || 2.2) + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.note) + '</svg>';
  }

  const STOPA_IKONY = ['kamera', 'otisk', 'klic', 'dokument', 'vypoved', 'predmet', 'foto', 'telefon', 'auto', 'penize', 'stopa', 'poznamka'];
  const STOPA_MAP = { kamera: 'camera', otisk: 'finger', klic: 'key', dokument: 'doc', vypoved: 'chat', predmet: 'box', foto: 'photo', telefon: 'phone', auto: 'car', penize: 'money', stopa: 'shoe', poznamka: 'note' };
  function stopaIcon(ikona, size, color) { return icon(STOPA_MAP[ikona] || 'note', size, color); }

  /* ---------- Avatary ---------- */
  function hash(s) { let h = 0; s = String(s || ''); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  const SKIN = ['#F1C7A0', '#E9B98F', '#D9A47A', '#C68B5E', '#F6D2B0'];
  const HAIR = { cerne: '#2B2B2B', hnede: '#6B3F1E', blond: '#D9B25A', zrzave: '#C2602E', sede: '#A8A8A8', zadne: null };
  const BG = { klient: '#FDF1D6', soudce: '#EEE8F7', statni_zastupce: '#FBE3E6', policista: '#E3EEF5', svedek: '#FDE3DE', znalec: '#E5F2EC', poskozeny: '#F3E9D6', advokatka: '#FDF1D6' };
  const CLOTH_PAL = ['#9C4A7A', '#2F7A5C', '#3E6B8A', '#B8861A', '#7A4E2A', '#5E6A9E'];

  function avatar(o, size) {
    size = size || 52;
    o = o || {};
    const v = o.vzhled || {};
    const role = o.role || 'svedek';
    const h = hash((o.id || '') + (o.jmeno || ''));
    const skin = SKIN[h % SKIN.length];
    const hairKey = HAIR.hasOwnProperty(v.vlasy) ? v.vlasy : (v.vek === 'starsi' ? 'sede' : ['cerne', 'hnede', 'blond', 'zrzave'][h % 4]);
    const hair = HAIR[hairKey];
    const zena = v.pohlavi === 'z';
    let cloth = CLOTH_PAL[(h >> 3) % CLOTH_PAL.length];
    let extra = '';
    if (role === 'soudce') { cloth = '#1A1A1A'; extra += '<path d="M19 39 h14 v4 h-14z" fill="#6B3F8E"/>'; }
    else if (role === 'statni_zastupce') { cloth = '#1A1A1A'; extra += '<path d="M19 39 h14 v4 h-14z" fill="#9B2335"/>'; }
    else if (role === 'policista') { cloth = '#1F3A6B'; extra += '<path d="M23 40 h6 v3 h-6z" fill="#E0A526"/>'; }
    else if (role === 'klient') { cloth = '#7A8796'; }
    else if (role === 'advokatka') { cloth = '#1F2A44'; extra += '<path d="M24 36 l2 7 l2 -7z" fill="#E0A526"/>'; }
    let s = '<svg width="' + size + '" height="' + size + '" viewBox="0 0 52 52" aria-hidden="true" style="flex:0 0 auto">';
    s += '<circle cx="26" cy="26" r="26" fill="' + (BG[role] || '#F3E9D6') + '"/>';
    if (zena && hair) s += '<path d="M15 33 q-4 -24 11 -24 q15 0 11 24z" fill="' + hair + '"/>';
    s += '<path d="M8 52 v-3 q18 -22 36 0 v3z" fill="' + cloth + '"/>';
    s += extra;
    s += '<circle cx="26" cy="22" r="9.5" fill="' + skin + '"/>';
    s += '<circle cx="22.6" cy="22" r="1.2" fill="#1F2A44"/><circle cx="29.4" cy="22" r="1.2" fill="#1F2A44"/>';
    s += '<path d="M23 26.2 q3 2.2 6 0" stroke="#1F2A44" stroke-width="1.3" fill="none" stroke-linecap="round"/>';
    if (hair) {
      if (zena) s += '<path d="M16.5 21 q0 -12 9.5 -12 q9.5 0 9.5 12 q-2 -7 -9.5 -7 q-7.5 0 -9.5 7z" fill="' + hair + '"/>';
      else s += '<path d="M16.5 20 q1 -11 9.5 -11 q8.5 0 9.5 11 q-3 -6 -9.5 -6 q-6.5 0 -9.5 6z" fill="' + hair + '"/>';
      if (zena && v.vek === 'starsi') s += '<circle cx="26" cy="10.5" r="4.5" fill="' + hair + '"/>';
    }
    if (v.vek === 'starsi') s += '<circle cx="22.6" cy="22" r="3" fill="none" stroke="#1F2A44" stroke-width="1"/><circle cx="29.4" cy="22" r="3" fill="none" stroke="#1F2A44" stroke-width="1"/><path d="M25.6 22 h0.8" stroke="#1F2A44" stroke-width="1"/>';
    if (role === 'policista') s += '<path d="M15.5 17 h21 l-3 -7.5 h-15z" fill="#1F3A6B"/><rect x="15.5" y="16" width="21" height="3" fill="#0F2347"/><circle cx="26" cy="13" r="1.6" fill="#E0A526"/>';
    s += '</svg>';
    return s;
  }

  /* ---------- Scény ---------- */
  const SCENE_KANCELAR =
    '<svg viewBox="0 0 1000 440" class="scene-svg" role="img" aria-label="Kancelář: okno s výhledem na město, knihovna se zákony, kalendář na zdi, psací stůl se spisy a telefonem, dveře ven">' +
    '<rect width="1000" height="440" fill="#F3E9D6"/><rect y="360" width="1000" height="80" fill="#C9A77C"/><rect y="352" width="1000" height="10" fill="#A9855A"/>' +
    '<rect x="50" y="60" width="210" height="180" rx="6" fill="#1F2A44"/><rect x="60" y="70" width="190" height="160" fill="#CFE3F0"/><circle cx="210" cy="105" r="18" fill="#F6D27A"/>' +
    '<rect x="70" y="170" width="30" height="60" fill="#8FA6C1"/><rect x="104" y="150" width="26" height="80" fill="#7690AF"/><rect x="134" y="140" width="22" height="90" fill="#8FA6C1"/><path d="M134 140 L145 118 L156 140 Z" fill="#7690AF"/><rect x="160" y="175" width="40" height="55" fill="#7690AF"/><rect x="204" y="160" width="40" height="70" fill="#8FA6C1"/>' +
    '<rect x="150" y="70" width="6" height="160" fill="#1F2A44"/><rect x="60" y="145" width="190" height="6" fill="#1F2A44"/>' +
    '<rect x="290" y="50" width="180" height="302" rx="6" fill="#7A4E2A"/><rect x="300" y="60" width="160" height="80" fill="#5E3B1E"/><rect x="300" y="150" width="160" height="80" fill="#5E3B1E"/><rect x="300" y="240" width="160" height="100" fill="#5E3B1E"/>' +
    '<rect x="306" y="74" width="16" height="66" fill="#B8361F"/><rect x="324" y="80" width="14" height="60" fill="#1F2A44"/><rect x="340" y="70" width="18" height="70" fill="#E0A526"/><rect x="360" y="78" width="14" height="62" fill="#3E6B8A"/><rect x="376" y="74" width="16" height="66" fill="#B8361F"/><rect x="394" y="84" width="40" height="12" transform="rotate(-20 394 84)" fill="#2F7A5C"/>' +
    '<rect x="306" y="164" width="18" height="66" fill="#1F2A44"/><rect x="326" y="170" width="14" height="60" fill="#E0A526"/><rect x="342" y="160" width="16" height="70" fill="#3E6B8A"/><rect x="360" y="168" width="18" height="62" fill="#B8361F"/><rect x="380" y="164" width="14" height="66" fill="#1F2A44"/><circle cx="430" cy="210" r="18" fill="#2F7A5C"/><rect x="422" y="214" width="16" height="16" fill="#A9855A"/>' +
    '<rect x="306" y="270" width="140" height="22" fill="#E0A526"/><rect x="312" y="296" width="130" height="22" fill="#B8361F"/><rect x="306" y="320" width="140" height="20" fill="#1F2A44"/>' +
    '<rect x="520" y="62" width="130" height="140" rx="6" fill="#FFFFFF" stroke="#1F2A44" stroke-width="3"/><rect x="520" y="62" width="130" height="32" rx="6" fill="#B8361F"/><circle cx="550" cy="62" r="5" fill="#1F2A44"/><circle cx="620" cy="62" r="5" fill="#1F2A44"/>' +
    '<g fill="#C9B79A"><rect x="532" y="104" width="16" height="12"/><rect x="554" y="104" width="16" height="12"/><rect x="576" y="104" width="16" height="12"/><rect x="598" y="104" width="16" height="12"/><rect x="620" y="104" width="16" height="12"/><rect x="532" y="124" width="16" height="12"/><rect x="554" y="124" width="16" height="12"/><rect x="576" y="124" width="16" height="12"/><rect x="598" y="124" width="16" height="12"/><rect x="620" y="124" width="16" height="12"/><rect x="532" y="144" width="16" height="12"/><rect x="554" y="144" width="16" height="12"/><rect x="598" y="144" width="16" height="12"/><rect x="620" y="144" width="16" height="12"/><rect x="532" y="164" width="16" height="12"/><rect x="554" y="164" width="16" height="12"/><rect x="576" y="164" width="16" height="12"/><rect x="598" y="164" width="16" height="12"/><rect x="620" y="164" width="16" height="12"/></g>' +
    '<circle cx="584" cy="150" r="13" fill="none" stroke="#B8361F" stroke-width="3"/>' +
    '<rect x="810" y="90" width="150" height="270" rx="6" fill="#1F2A44"/><rect x="822" y="102" width="126" height="258" fill="#3E5277"/><rect x="836" y="118" width="98" height="96" rx="4" fill="none" stroke="#5B6F96" stroke-width="3"/><rect x="836" y="230" width="98" height="110" rx="4" fill="none" stroke="#5B6F96" stroke-width="3"/><circle cx="928" cy="232" r="7" fill="#E0A526"/>' +
    '<rect x="500" y="300" width="290" height="18" rx="4" fill="#7A4E2A"/><rect x="512" y="318" width="16" height="50" fill="#5E3B1E"/><rect x="762" y="318" width="16" height="50" fill="#5E3B1E"/><rect x="540" y="318" width="90" height="40" fill="#6A4424"/>' +
    '<rect x="530" y="270" width="96" height="10" rx="2" fill="#E0A526"/><rect x="534" y="280" width="96" height="10" rx="2" fill="#3E6B8A"/><rect x="528" y="290" width="96" height="10" rx="2" fill="#B8361F"/><rect x="560" y="262" width="34" height="10" rx="2" fill="#FFFFFF" stroke="#1F2A44" stroke-width="1.5"/>' +
    '<rect x="660" y="282" width="62" height="18" rx="5" fill="#1F2A44"/><path d="M668 282 q22 -26 46 0" fill="none" stroke="#1F2A44" stroke-width="7" stroke-linecap="round"/><circle cx="740" cy="272" r="7" fill="#B8361F"/>' +
    '<path d="M640 300 L640 238 L612 222" fill="none" stroke="#1F2A44" stroke-width="5" stroke-linecap="round"/><path d="M596 214 L630 232 L618 244 Z" fill="#E0A526"/>' +
    '<rect x="420" y="250" width="70" height="80" rx="12" fill="#2F7A5C"/><rect x="430" y="330" width="8" height="34" fill="#1F2A44"/><rect x="472" y="330" width="8" height="34" fill="#1F2A44"/><rect x="414" y="318" width="82" height="14" rx="5" fill="#245E47"/>' +
    '</svg>';

  const SCENES = {
    vezeni: '<svg viewBox="0 0 1000 260" class="scene-svg" role="img" aria-label="Návštěvní místnost ve vazební věznici: šedé zdi, okno s mřížemi, stůl a dveře se strážným">' +
      '<rect width="1000" height="260" fill="#C7CED6"/><rect y="200" width="1000" height="60" fill="#8E979F"/>' +
      '<rect x="120" y="40" width="140" height="100" rx="4" fill="#E9F1F7" stroke="#5E6A78" stroke-width="5"/><path d="M148 40v100M176 40v100M204 40v100M232 40v100" stroke="#5E6A78" stroke-width="5"/>' +
      '<rect x="830" y="40" width="110" height="170" rx="4" fill="#6E7A86"/><rect x="850" y="62" width="70" height="30" rx="3" fill="#A9B4BF"/><circle cx="922" cy="130" r="6" fill="#E0A526"/>' +
      '<rect x="330" y="184" width="420" height="20" rx="4" fill="#A26B3C"/><rect x="350" y="204" width="14" height="56" fill="#7A4E2A"/><rect x="716" y="204" width="14" height="56" fill="#7A4E2A"/>' +
      '<rect x="380" y="166" width="80" height="18" rx="2" fill="#F6D98E" stroke="#1F2A44" stroke-width="2"/><rect x="470" y="170" width="56" height="14" rx="2" fill="#FFFFFF" stroke="#1F2A44" stroke-width="2"/>' +
      '<path d="M560 40 h200 v8 h-200z" fill="#A9B4BF"/><rect x="600" y="60" width="120" height="70" rx="4" fill="#B3BCC6"/><text x="660" y="102" text-anchor="middle" font-size="16" font-weight="800" fill="#5E6A78" font-family="Nunito, sans-serif">NÁVŠTĚVY</text>' +
      '</svg>',
    soud: '<svg viewBox="0 0 1000 260" class="scene-svg" role="img" aria-label="Soudní síň: vyvýšený stůl soudu se znakem, stoly obžaloby a obhajoby, pultík pro svědky">' +
      '<rect width="1000" height="260" fill="#E6D3B3"/><rect y="200" width="1000" height="60" fill="#8A5E36"/><rect width="1000" height="22" fill="#C9AE84"/>' +
      '<path d="M480 34 h40 v30 q0 18 -20 24 q-20 -6 -20 -24z" fill="#B8361F" stroke="#7A1F10" stroke-width="3"/><circle cx="500" cy="56" r="7" fill="#FBF6EC"/>' +
      '<rect x="340" y="120" width="320" height="80" rx="4" fill="#7A4E2A"/><rect x="340" y="120" width="320" height="14" fill="#5E3B1E"/><rect x="370" y="108" width="30" height="12" rx="2" fill="#FFFFFF"/><rect x="600" y="104" width="10" height="16" fill="#1F2A44"/>' +
      '<rect x="70" y="160" width="200" height="44" rx="4" fill="#A26B3C"/><text x="170" y="188" text-anchor="middle" font-size="14" font-weight="800" fill="#FBF6EC" font-family="Nunito, sans-serif">STÁTNÍ ZÁSTUPCE</text>' +
      '<rect x="730" y="160" width="200" height="44" rx="4" fill="#A26B3C"/><text x="830" y="188" text-anchor="middle" font-size="14" font-weight="800" fill="#FBF6EC" font-family="Nunito, sans-serif">OBHAJOBA</text>' +
      '<rect x="470" y="214" width="60" height="46" rx="4" fill="#5E3B1E"/><rect x="40" y="40" width="80" height="100" rx="4" fill="#CFE3F0" stroke="#7A4E2A" stroke-width="5"/><rect x="880" y="40" width="80" height="100" rx="4" fill="#CFE3F0" stroke="#7A4E2A" stroke-width="5"/>' +
      '</svg>',
    policie: '<svg viewBox="0 0 1000 260" class="scene-svg" role="img" aria-label="Výslechová místnost na policii: modrošedé zdi, stůl s počítačem a vlajka">' +
      '<rect width="1000" height="260" fill="#D3DCE6"/><rect y="200" width="1000" height="60" fill="#7D8A99"/>' +
      '<rect x="80" y="40" width="160" height="90" rx="4" fill="#FFFFFF" stroke="#1F3A6B" stroke-width="5"/><text x="160" y="92" text-anchor="middle" font-size="22" font-weight="800" fill="#1F3A6B" font-family="Nunito, sans-serif">POLICIE</text>' +
      '<rect x="340" y="176" width="380" height="20" rx="4" fill="#9AA6B4"/><rect x="360" y="196" width="12" height="64" fill="#6B7684"/><rect x="688" y="196" width="12" height="64" fill="#6B7684"/>' +
      '<rect x="420" y="124" width="90" height="52" rx="4" fill="#1F2A44"/><rect x="428" y="131" width="74" height="38" fill="#8FB3D9"/><rect x="455" y="176" width="20" height="6" fill="#1F2A44"/><rect x="560" y="160" width="70" height="16" rx="2" fill="#FFFFFF" stroke="#1F2A44" stroke-width="2"/>' +
      '<rect x="840" y="30" width="6" height="170" fill="#5E6A78"/><path d="M846 34 h70 v24 h-70z" fill="#FFFFFF"/><path d="M846 58 h70 v24 h-70z" fill="#D7141A"/><path d="M846 34 l36 24 l-36 24z" fill="#11457E"/>' +
      '</svg>',
    misto: '<svg viewBox="0 0 1000 260" class="scene-svg" role="img" aria-label="Místo činu ohraničené policejní páskou, značky s čísly důkazů, lupa">' +
      '<rect width="1000" height="260" fill="#E9E1D2"/><rect y="180" width="1000" height="80" fill="#B9A88C"/>' +
      '<rect x="80" y="40" width="200" height="120" rx="4" fill="#D9CDB8" stroke="#7A6A52" stroke-width="4"/><rect x="620" y="50" width="120" height="110" rx="4" fill="#C7B89E"/><rect x="760" y="30" width="160" height="150" rx="4" fill="#CFC2A9" stroke="#7A6A52" stroke-width="4"/>' +
      '<path d="M0 150 L1000 120" stroke="#E0A526" stroke-width="16"/><path d="M0 150 L1000 120" stroke="#1F2A44" stroke-width="16" stroke-dasharray="40 40"/>' +
      '<text x="420" y="146" font-size="15" font-weight="800" fill="#FFFFFF" font-family="Nunito, sans-serif" transform="rotate(-1.7 420 146)">POLICIE – NEVSTUPOVAT</text>' +
      '<path d="M300 230 l16 -30 l16 30z" fill="#E0A526" stroke="#1F2A44" stroke-width="2"/><text x="316" y="226" text-anchor="middle" font-size="14" font-weight="800" fill="#1F2A44" font-family="Nunito, sans-serif">1</text>' +
      '<path d="M560 240 l16 -30 l16 30z" fill="#E0A526" stroke="#1F2A44" stroke-width="2"/><text x="576" y="236" text-anchor="middle" font-size="14" font-weight="800" fill="#1F2A44" font-family="Nunito, sans-serif">2</text>' +
      '<circle cx="820" cy="214" r="22" fill="none" stroke="#1F2A44" stroke-width="7"/><path d="M836 230 l26 22" stroke="#1F2A44" stroke-width="9" stroke-linecap="round"/>' +
      '</svg>'
  };

  window.ART = { icon: icon, stopaIcon: stopaIcon, STOPA_IKONY: STOPA_IKONY, avatar: avatar, SCENE_KANCELAR: SCENE_KANCELAR, SCENES: SCENES };
})();
