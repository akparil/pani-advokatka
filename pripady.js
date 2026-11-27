/* Připravené případy pro aplikaci Paní advokátka.
   Zástupné značky {DNES}, {DEN_CINU}, {V_DEN_CINU}, {DEN_PO} se při vložení nahradí skutečnými daty
   (čin se stal předevčírem večer, klient byl zadržen včera, soud rozhodl o vazbě dnes). */
(function () {
  'use strict';
  const OBRAZ = {
    id: 'obraz',
    nazevVolby: 'Zmizelý obraz z galerie',
    popisVolby: 'Brigádník Tomáš je ve vazbě kvůli krádeži obrazu. Začíná poštou od maminky a od soudu; dcera si sama domluví návštěvu ve věznici.',
    novySpis: {
      nazev: 'Případ zmizelého obrazu',
      trestnyCin: 'krádež',
      obvineni: 'Klient je obviněn, že {V_DEN_CINU} večer ukradl z Galerie U Modrého ptáka obraz „Ranní mlha nad Pálavou“.',
      uvod: 'Paní advokátko, převzali jsme obhajobu Tomáše Vrány. Je ve vazbě ve Vazební věznici Brno.',
      klientVeVazbe: true,
      faze: 'Vyšetřování',
      osoby: [
        { id: 'klient', jmeno: 'Tomáš Vrána', role: 'klient', popis: 'Student, 19 let, o víkendech brigádník v Galerii U Modrého ptáka (šatna a pokladna).',
          povaha: 'Slušný, nervózní, mluví rychle, trochu zbrklý. Paní advokátce věří, ale stydí se.',
          coVi: '{V_DEN_CINU} byl od 19:30 do 21:45 v kině Hvězda s kamarádem Ondřejem Malým. Lístky má maminka doma v kapse jeho černé bundy. Svou přístupovou kartu č. 017 nechává ve skříňce č. 4 v šatně zaměstnanců; skříňka nejde zamknout, zámek je rozbitý od léta. Modrou mikinu nemá, nosí černou bundu. Měří 190 cm. O obrazu nic neví.',
          coTaji: 'Nejdřív zapírá, že byl {V_DEN_CINU} odpoledne v galerii, i když neměl směnu. Ve skutečnosti tam ve 4 odpoledne zanesl kytku pokladní Elišce, která se mu líbí. Přizná to, až když se ho paní advokátka zeptá přímo nebo ho ujistí, že co řekne, zůstane mezi nimi.',
          vzhled: { pohlavi: 'm', vek: 'mlady', vlasy: 'hnede' } },
        { id: 'matka', jmeno: 'Jana Vránová', role: 'rodina', popis: 'Maminka Tomáše, zdravotní sestra.',
          povaha: 'Ustaraná, ale věcná a ochotná pomoct.', coVi: 'Tomáš ten večer přišel domů ve 22:15 a vyprávěl o filmu. V kapse jeho černé bundy jsou dva lístky z kina Hvězda. Když se jí paní advokátka zeptá, lístky ochotně donese nebo vyfotí.',
          coTaji: '', vzhled: { pohlavi: 'z', vek: 'stredni', vlasy: 'hnede' } },
        { id: 'soudce', jmeno: 'JUDr. Hana Pokorná', role: 'soudce', popis: 'Soudkyně Městského soudu v Brně.', povaha: 'Přísná, ale spravedlivá. Chce slyšet konkrétní důvody, ne dojmy.', coVi: '', coTaji: '', vzhled: { pohlavi: 'z', vek: 'stredni', vlasy: 'cerne' } },
        { id: 'zastupce', jmeno: 'Mgr. Radek Kos', role: 'statni_zastupce', popis: 'Státní zástupce.', povaha: 'Sebevědomý, mluví rázně, spoléhá na kartu a výpověď hlídače.', coVi: 'Má jen výpis přístupové karty a úřední záznam s výpovědí hlídače.', coTaji: '', vzhled: { pohlavi: 'm', vek: 'starsi', vlasy: 'sede' } },
        { id: 'policista', jmeno: 'npor. Jiří Sýkora', role: 'policista', popis: 'Kriminalista, který případ vyšetřuje.', povaha: 'Pečlivý, ale spěchá s uzavřením případu. K paní advokátce je zdvořilý.',
          coVi: 'Zná výpis přístupové karty a výpověď hlídače o postavě v modré mikině. S lékárnicí z noční lékárny naproti služebnímu vchodu zatím nemluvil; napadne ho to, až se ho paní advokátka zeptá na další svědky v okolí. Neprohlížel krabici ztrát a nálezů v šatně.',
          coTaji: '', vzhled: { pohlavi: 'm', vek: 'stredni', vlasy: 'zadne' } },
        { id: 'svedek1', jmeno: 'Ondřej Malý', role: 'svedek', popis: 'Tomášův kamarád ze školy, 19 let.', povaha: 'Bojácný, mluví potichu, vyhýbá se odpovědím.',
          coVi: 'S Tomášem byl {V_DEN_CINU} v kině Hvězda od 19:30, film skončil asi ve 21:40, pak spolu šli na tramvaj.',
          coTaji: 'Nejdřív tvrdí, že si nepamatuje, kde ten večer byl, protože rodiče si myslí, že se učil doma. Když ho paní advokátka uklidní a vysvětlí, že kamarád sedí ve vazbě, přizná kino.',
          vzhled: { pohlavi: 'm', vek: 'mlady', vlasy: 'cerne' } },
        { id: 'svedek2', jmeno: 'Eliška Horáková', role: 'svedek', popis: 'Pokladní galerie, 22 let.', povaha: 'Milá, upovídaná, všímavá.',
          coVi: 'Tomáš přišel {V_DEN_CINU} ve 4 odpoledne s kytkou a byl tam asi deset minut. Restaurátorka Kalinová odcházela v 6 večer s velkou plochou taškou, „jako na obrazy“. Eliška zamykala hlavní vchod v 18:30.',
          coTaji: '', vzhled: { pohlavi: 'z', vek: 'mlady', vlasy: 'blond' } },
        { id: 'svedek3', jmeno: 'Josef Kratochvíl', role: 'svedek', popis: 'Noční hlídač galerie, 64 let.', povaha: 'Bručoun, ale poctivý.',
          coVi: 'Ve 21:15 při obchůzce zahlédl na konci chodby postavu v modré mikině s kapucí, obličej neviděl. Byla drobná, menší než Tomáš, a šla „lehkým krokem“. Chvíli potom slyšel ze zadní uličky odjíždět auto.',
          coTaji: 'Mezi 20:30 a 21:10 na vrátnici usnul a stydí se to přiznat. Přizná to, jen když se ho paní advokátka zeptá, co dělal před 21:15.',
          vzhled: { pohlavi: 'm', vek: 'starsi', vlasy: 'sede' } },
        { id: 'svedek4', jmeno: 'Ivana Kalinová', role: 'svedek', popis: 'Restaurátorka obrazů, pro galerii pracuje 6 let.', povaha: 'Zdvořilá, klidná, odpovídá vyhýbavě a ráda mění téma.',
          coVi: 'Je skutečnou pachatelkou (viz tajemství).',
          coTaji: 'Jezdí malým červeným autem. Tvrdí, že byla celý večer doma v Bystrci a dívala se na televizi. Přizná jen, že obraz měla před měsícem u sebe v ateliéru k restaurování a „vrátila ho v pořádku“. Když jí paní advokátka předloží konkrétní důkaz (auto v uličce, mokrá mikina velikosti S), znejistí a začne si protiřečit, ale k činu se nepřizná.',
          vzhled: { pohlavi: 'z', vek: 'stredni', vlasy: 'zrzave' } },
        { id: 'svedek5', jmeno: 'PharmDr. Lenka Dvořáková', role: 'svedek', popis: 'Lékárnice z noční lékárny naproti služebnímu vchodu galerie.', povaha: 'Všímavá, přesná, mluví rychle.',
          coVi: 'Z výdejního okénka vidí do zadní uličky. {V_DEN_CINU} tam od 20:50 do 21:25 stálo malé červené auto se zhasnutými světly; čekala, kdy odjede, protože blokovalo zásobování. Kolem 21:20 do něj nastoupila drobná osoba s plochým balíkem.', coTaji: 'Řekne to, jen když se jí paní advokátka zeptá na ten večer a na uličku.',
          vzhled: { pohlavi: 'z', vek: 'stredni', vlasy: 'cerne' } },
        { id: 'poskozena', jmeno: 'Mgr. Dagmar Lindnerová', role: 'poskozeny', popis: 'Majitelka galerie.', povaha: 'Rozrušená, chce obraz zpátky.',
          coVi: 'Obraz je pojištěný na 2 miliony korun. Pojišťovna ohlásila na příští týden kontrolu celé sbírky; o kontrole věděla i restaurátorka.', coTaji: '', vzhled: { pohlavi: 'z', vek: 'starsi', vlasy: 'sede' } },
        { id: 'znalec', jmeno: 'Ing. Petr Hořejší', role: 'znalec', popis: 'Soudní znalec v oboru umění a starožitností.', povaha: 'Pečlivý, mluví odborně, ale ochotně vysvětluje.',
          coVi: 'Proužky plátna, které zůstaly v rámu, jsou z moderního plátna a barvy jsou akrylové. Obraz z roku 1912 by měl staré lněné plátno a olejové barvy. Ukradena tedy byla kopie, ne originál.', coTaji: '', vzhled: { pohlavi: 'm', vek: 'starsi', vlasy: 'hnede' } }
      ],
      dokumenty: [
        { nazev: 'Plná moc k obhajobě', text: 'Já, Jana Vránová, matka obviněného Tomáše Vrány, který je ve vazbě, zvoluji pro svého syna obhájcem advokátní kancelář Pařil & spol.\n\nZmocňuji ji, aby syna hájila v trestním řízení a činila za něj všechny úkony.\n\nV Brně dne {DNES}\nJana Vránová' },
        { nazev: 'Usnesení o vzetí obviněného do vazby', text: 'Městský soud v Brně rozhodl dne {DNES} takto:\n\nObviněný Tomáš Vrána se bere do vazby.\n\nOdůvodnění: Obviněný je podezřelý, že {V_DEN_CINU} ve 21:14 vstoupil služebním vchodem do Galerie U Modrého ptáka pomocí své přístupové karty č. 017 a odcizil obraz „Ranní mlha nad Pálavou“ v hodnotě 2 000 000 Kč. Noční hlídač galerie viděl ve 21:15 na chodbě osobu v modré mikině s kapucí.\n\nObviněný tvrdí, že byl v kině s kamarádem Ondřejem Malým. Soud se obává, že by obviněný mohl tohoto svědka ovlivňovat, aby vypovídal v jeho prospěch. Proto je vazba nutná.\n\nPoučení: Proti tomuto usnesení lze podat stížnost do tří dnů od jeho oznámení.\n\nJUDr. Hana Pokorná, soudkyně' }
      ],
      stopy: [
        { text: 'Použita Tomášova karta č. 017 ve 21:14', ikona: 'klic', zdroj: 'Usnesení o vazbě' },
        { text: 'Hlídač viděl postavu v modré mikině', ikona: 'vypoved', zdroj: 'Usnesení o vazbě' }
      ],
      spisPolicie: {
        dokumenty: [
          { nazev: 'Úřední záznam Policie ČR', text: 'Dne {DEN_PO} v 8:10 oznámila majitelka galerie Mgr. Dagmar Lindnerová, že ze sálu č. 2 zmizel obraz „Ranní mlha nad Pálavou“ (Antonín Kroupa, 1912).\n\nVýpis přístupového systému: karta č. 017 (Tomáš Vrána) použita {DEN_CINU} ve 21:14:32 u služebního vchodu.\n\nNoční hlídač Josef Kratochvíl uvedl, že ve 21:15 zahlédl na konci chodby osobu v modré mikině s kapucí, obličej neviděl. Krátce nato slyšel ze zadní uličky odjíždět auto.\n\nObviněný byl zadržen dne {DEN_PO} v 11:30 doma.\n\nnpor. Jiří Sýkora' },
          { nazev: 'Protokol o ohledání místa činu', text: 'Služební vchod: bez poškození, otevřen přístupovou kartou.\n\nSál č. 2: na zdi visí prázdný rám. Plátno bylo z rámu vyříznuto, po okrajích zůstaly úzké proužky plátna. Proužky byly zajištěny a uloženy.\n\nNa rámu nalezeny otisky prstů, které se porovnávají s otisky zaměstnanců galerie.\n\nnpor. Jiří Sýkora' }
        ],
        stopy: [
          { text: 'Prázdný rám, proužky plátna na okrajích', ikona: 'foto', zdroj: 'Protokol o ohledání' }
        ]
      },
      mistoCinu: {
        popis: 'Malá galerie ve starém domě v centru Brna. Služební vchod vede ze zadní uličky, za ním je chodba a šatna zaměstnanců; výstavní sál č. 2 je v prvním patře.',
        detaily: [
          'Skříňka č. 4 (Tomášova) v šatně nemá funkční zámek, dvířka jdou otevřít bez klíče.',
          'V šatně stojí krabice ztrát a nálezů. Na jejím dně leží vlhká modrá mikina s kapucí velikosti S (Tomášovi by byla malá).',
          'Naproti služebnímu vchodu je noční lékárna, z jejíhož výdejního okénka je vidět do zadní uličky (policie se tam zatím nikoho neptala).',
          'V uličce jsou na mokrém asfaltu čerstvé otisky pneumatik.'
        ]
      },
      tajemstvi: {
        coSeOpravduStalo: 'Restaurátorka Ivana Kalinová si před měsícem odnesla originál obrazu k restaurování, sama namalovala kopii a tu pověsila zpět na zeď; originál prodala sběrateli do ciziny. Když pojišťovna ohlásila kontrolu sbírky, nafingovala krádež: {V_DEN_CINU} ve 21:14 vzala z nezamykatelné skříňky Tomášovu kartu, oblékla modrou mikinu z krabice ztrát a nálezů, vyřízla kopii z rámu a odnesla ji. Mikinu vrátila vlhkou do krabice a kartu do skříňky. Odjela svým malým červeným autem, které stálo v zadní uličce od 20:50 do 21:25.',
        klientJeVinen: false,
        skutecnyPachatel: 'Ivana Kalinová, restaurátorka galerie',
        klicovyRozpor: 'Kalinová tvrdí, že byla celý večer doma, ale lékárnice z noční lékárny viděla v uličce od 20:50 do 21:25 malé červené auto a drobnou osobu s plochým balíkem; Kalinová jezdí malým červeným autem. Hlídač popisuje drobnou postavu, Tomáš měří 190 cm. Proužky plátna v rámu jsou moderní, takže ukradena byla kopie.',
        jakToOdhalit: 'Alibi z kina (lístky, Ondra), rozbitý zámek skříňky, vlhká mikina velikosti S v krabici ztrát a nálezů, výpověď hlídače o drobné postavě, výpověď lékárnice o červeném autě, výpověď Elišky o ploché tašce, znalecký posudek proužků plátna.'
      },
      plan: [
        { typ: 'navsteva', nazev: 'Návštěva klienta ve vazbě', cil: 'Paní advokátka si termín domluví sama dopisem věznici a požádá policii o kopii spisu. Zjistit alibi (kino s Ondrou, lístky u maminky) a že skříňka s kartou nejde zamknout.', osoby: [] },
        { typ: 'podani', nazev: 'Stížnost proti usnesení o vzetí do vazby', cil: 'Do 3 dnů (u přidělení v sobotu do úterý). Argumenty: alibi, Ondra je kamarád, ale ovlivňovat ho není proč; Tomáš studuje a bydlí s maminkou.', osoby: [] },
        { typ: 'vyslech_svedka', nazev: 'Výslech: Ondřej Malý', cil: 'Potvrdit kino. Ondra nejdřív zapírá kvůli rodičům.', osoby: ['svedek1'] },
        { typ: 'misto_cinu', nazev: 'Ohledání galerie', cil: 'Najít skříňku bez zámku, vlhkou mikinu velikosti S a noční lékárnu naproti služebnímu vchodu.', osoby: [] },
        { typ: 'vyslech_svedka', nazev: 'Výslech: Josef Kratochvíl', cil: 'Drobná postava, auto v uličce; hlídač zapírá, že usnul.', osoby: ['svedek3'] },
        { typ: 'vyslech_svedka', nazev: 'Výslech: Lenka Dvořáková', cil: 'Lékárnice viděla v uličce malé červené auto a drobnou osobu s plochým balíkem.', osoby: ['svedek5'] },
        { typ: 'vyslech_svedka', nazev: 'Výslech: Eliška Horáková', cil: 'Tomášova odpolední návštěva s kytkou; restaurátorka s plochou taškou.', osoby: ['svedek2'] },
        { typ: 'vyslech_svedka', nazev: 'Výslech: Ivana Kalinová', cil: 'Alibi „doma“ proti autu v uličce; znejistí u konkrétních důkazů.', osoby: ['svedek4'] },
        { typ: 'podani', nazev: 'Návrh na provedení důkazu', cil: 'Navrhnout znalecký posudek proužků plátna z rámu a výslech lékárnice.', osoby: [] },
        { typ: 'hlavni_liceni', nazev: 'Hlavní líčení', cil: 'Znalec potvrdí, že ukradena byla kopie. Proč by Tomáš kradl padělek? Zproštění obžaloby.', osoby: [] }
      ]
    },
    posta: [
      { od: 'Jana Vránová (maminka klienta)', predmet: 'Prosím o obhajobu syna Tomáše', prilohaDok: 'Plná moc k obhajobě', zaMinut: 0,
        text: 'Dobrý den, paní advokátko,\n\nmého syna Tomáše policie včera odvedla z domu. Policie tvrdí, že {V_DEN_CINU} večer ukradl obraz z galerie U Modrého ptáka, kde o víkendech pracuje jako brigádník. Prý k tomu použil svou přístupovou kartu. Tomáš by nikdy nic neukradl! Ten večer byl v kině s kamarádem a domů přišel ve čtvrt na jedenáct.\n\nDnes soud rozhodl, že musí zůstat ve vazbě. Je ve Vazební věznici Brno. Prosím, převezměte jeho obhajobu. Plnou moc posílám v příloze.\n\nDěkuji,\nJana Vránová' },
      { od: 'Městský soud v Brně', predmet: 'Doručení usnesení o vzetí obviněného do vazby', prilohaDok: 'Usnesení o vzetí obviněného do vazby', zaMinut: 0,
        text: 'Městský soud v Brně doručuje obhájci obviněného Tomáše Vrány usnesení o vzetí obviněného do vazby ze dne {DNES}.\n\nObviněný je umístěn ve Vazební věznici Brno.\n\nUsnesení je v příloze.' }
    ],
    vzkaz: 'Paní advokátko, převzali jsme obhajobu Tomáše Vrány. Projděte si poštu v datové schránce a napište do Vazební věznice Brno, kdy za klientem přijdete. Policejní spis zatím nemáme – budete o něj muset požádat. A pozor: proti usnesení o vazbě běží lhůta jen 3 dny!',
    podani: [{ typ: 'Stížnost proti usnesení o vzetí do vazby', lhutaDni: 3 }],
    pokynVse: 'Postavy odpovídají jen na to, nač se jich paní advokátka zeptá; nic důležitého samy nevyklopí.',
    pokynyTyp: {
      navsteva: 'Klient je v návštěvní místnosti s dozorcem u dveří. Lístky z kina zmíní, jen když se paní advokátka zeptá, čím alibi doloží.',
      misto_cinu: 'Policista ukáže služební vchod, šatnu se skříňkou č. 4 a sál č. 2. Mikinu v krabici ztrát a nálezů prozradíš, jen když se paní advokátka na krabici zeptá nebo se do ní chce podívat. O noční lékárně naproti se zmíní, jen když se zeptá na sousedy nebo svědky v okolí. Žádné kamery v galerii ani v uličce nejsou.'
    }
  };
  window.PRIPADY = [OBRAZ];
})();
