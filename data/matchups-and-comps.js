// Complete 129-Hero Counter-Pick Matrix (sourced from rovlab.app/counter-pick + Pro RoV matchups)
// + Real RoV Synergy Combos (31 RoVLab combos + Pro RPL/AIC combos)
// + 12 Authentic Pro Comp Blueprints so the AI drafts cohesive tournament teams (NEVER random stat sticks!)

window.RovDraft = window.RovDraft || {};

(function (ns) {
  // Format: targetHeroId: [bestCounters (weight 3), goodCounters (weight 2), situationalCounters (weight 1)]
  // Meaning: heroes in best/good/situational COUNTER the targetHeroId!
  // Includes all 839 rovlab.app/counter-pick matchups + real tactical pro matchups (e.g. Zata flying over Florentino, Liliana mobility vs slow/dive)
  const COUNTERED_BY = {
    airi:       [['omen'], ['murad', 'yena', 'florentino'], ['marja']],
    aleister:   [['iggy', 'yue', 'elsu', 'ilumia', 'lorion', 'grakk', 'alice'], ['krixi', 'raz', 'zip', 'flowborn', 'gildur', 'jinna', 'preyta'], ['annette', 'dolia', 'veera']],
    alice:      [['riktor', 'krizzix', 'liliana', 'arthur', 'toro', 'maloch', 'arduin'], ['ormarr', 'cresht', 'lorion', 'mina'], ['baldum', 'wiro', 'enzo', 'raz', 'kahlii', 'helen', 'thane']],
    allain:     [['murad', 'hayate'], ['airi', 'ryoma', 'theflash', 'edras', 'florentino'], ['marja']],
    amily:      [['florentino', 'omen', 'marja'], ['veres', 'biron', 'ryoma'], ['hayate', 'tachi']],
    annette:    [['xeniel', 'ming', 'toro', 'gildur', 'dyadia', 'cresht', 'mina'], ['thane', 'helen', 'yue', 'liliana', 'alice'], ['omega', 'ata', 'zip', 'flowborn', 'kahlii', 'enzo', 'rouie']],
    aoi:        [['nakroth', 'kriknak', 'sinestrea', 'tamyn', 'zuka'], ['zephys', 'paine', 'keera', 'billow', 'annette', 'arum'], ['zill', 'butterfly', 'thane', 'aleister']],
    arduin:     [['maloch', 'alice'], ['ybneth', 'florentino', 'hayate'], ['teemee', 'thane', 'lauriel']],
    arthur:     [['florentino', 'dextra', 'allain', 'charlotte', 'maloch'], ['amily', 'ybneth', 'dyadia'], ['roxie', 'veres', 'errol', 'biron', 'teemee', 'toro']],
    arum:       [['teemee', 'ybneth', 'ata', 'zip', 'iggy', 'elsu'], ['arduin', 'dolia', 'cresht', 'helen', 'wiro', 'xeniel', 'yue'], ['ormarr', 'maloch', 'thane', 'lumburr', 'krizzix', 'hayate']],
    astrid:     [['volkath', 'keera'], ['edras', 'florentino'], ['billow', 'butterfly', 'marja']],
    ata:        [['hayate', 'florentino', 'maloch'], ['zip', 'lauriel'], ['veres']],
    aya:        [['lumburr', 'wiro', 'roxie', 'baldum', 'dyadia', 'rouie'], ['xeniel', 'grakk', 'teemee', 'enzo', 'arthur', 'mganga'], ['arduin', 'cresht', 'riktor', 'natalya', 'lauriel', 'hayate']],
    azzenka:    [['alice', 'yue', 'chaugnar'], ['annette', 'liliana', 'zata'], ['kahlii', 'toro']],
    baldum:     [['maloch', 'chaugnar'], ['toro', 'liliana'], ['ming', 'thane', 'hayate']],
    bijan:      [['florentino', 'skud'], ['thane', 'annette', 'hayate'], ['baldum']],
    billow:     [['kilgroth', 'edras', 'elandorr'], ['zanis', 'rourke', 'butterfly', 'stuart', 'annette'], ['dextra', 'zuka', 'thane']],
    biron:      [['omen', 'florentino'], ['veres', 'maloch', 'hayate'], ['charlotte', 'marja']],
    boltbaron:  [['amily', 'veres', 'errol', 'capheny', 'qi', 'volkath', 'heino'], ['maloch', 'taara', 'kaine', 'zuka', 'biron', 'tachi'], ['edras']],
    bonnie:     [['ilumia', 'chaugnar', 'toro'], ['iggy', 'yue', 'liliana'], ['elsu', 'grakk']],
    bright:     [['stuart'], ['flowborn'], ['elsu', 'zip']],
    butterfly:  [['volkath'], ['nakroth', 'thane', 'arum'], ['tachi', 'annette', 'baldum']],
    capheny:    [['edras', 'stuart', 'wisp', 'mina'], ['yorn', 'telannas', 'flowborn', 'valhein', 'zata', 'billow'], ['violet', 'celica', 'thorne', 'elsu', 'moren', 'aoi']],
    celica:     [['fennik', 'bright', 'zata'], ['wisp', 'flowborn', 'grakk', 'raz'], ['laville', 'elsu', 'iggy']],
    charlotte:  [['florentino', 'marja', 'omen'], ['veres', 'biron', 'maloch'], ['hayate', 'lauriel']],
    chaugnar:   [['maloch', 'hayate', 'florentino'], ['dolia', 'lauriel'], ['baldum', 'valhein']],
    cresht:     [['maloch', 'hayate', 'florentino'], ['ybneth', 'lauriel'], ['baldum', 'veres']],
    darcy:      [['quillen', 'chaugnar'], ['nakroth', 'raz', 'keera', 'sinestrea', 'aoi'], ['paine', 'billow', 'toro']],
    dextra:     [['florentino', 'hayate'], ['marja', 'lauriel', 'veres'], ['maloch', 'max']],
    diaochan:   [['alice', 'chaugnar', 'toro'], ['lauriel', 'liliana', 'krixi'], ['yue', 'iggy', 'aya', 'laville']],
    dirak:      [['zata', 'billow', 'nakroth', 'aoi'], ['raz', 'florentino', 'tamyn', 'maloch'], ['grakk', 'baldum']],
    dolia:      [['aya', 'krizzix'], ['riktor', 'enzo', 'billow', 'aoi'], ['wiro', 'zip', 'grakk']],
    dyadia:     [['krizzix', 'azzenka', 'alice'], ['enzo', 'liliana', 'ybneth', 'toro'], ['grakk', 'zip', 'mina']],
    edras:      [['volkath', 'elandorr', 'florentino'], ['dextra', 'flowborn'], ['superman', 'hayate', 'tachi', 'marja', 'zephys', 'stuart']],
    elandorr:   [['valhein', 'zephys', 'stuart', 'skud', 'taara'], ['nakroth', 'zuka', 'billow', 'toro', 'baldum', 'keera'], ['wukong', 'sinestrea', 'violet', 'ryoma', 'tachi', 'butterfly']],
    elsu:       [['slimz', 'valhein', 'laville', 'dirak'], ['elandorr', 'zata', 'billow', 'raz', 'helen', 'superman'], ['capheny', 'stuart', 'aoi', 'nakroth']],
    enzo:       [['keera', 'toro', 'chaugnar'], ['cresht', 'liliana'], ['aoi', 'grakk', 'arduin']],
    erin:       [['valhein', 'stuart'], ['jinna', 'flowborn', 'zata'], ['elandorr', 'elsu']],
    errol:      [['florentino', 'omen', 'marja'], ['biron', 'veres'], ['hayate', 'ryoma']],
    evita:      [['elsu', 'yue'], ['tachi', 'maloch', 'lauriel'], ['rouie', 'quillen', 'wukong', 'alice', 'billow']],
    fennik:     [['telannas', 'violet', 'stuart'], ['capheny', 'elandorr', 'erin', 'wisp'], ['hayate', 'mina']],
    florentino: [['lauriel', 'zill', 'wukong', 'theflash', 'marja', 'zata'], ['hayate', 'roxie', 'yan', 'boltbaron', 'murad', 'baldum'], ['volkath', 'airi', 'ryoma', 'liliana']],
    flowborn:   [['kahlii', 'stuart', 'mina'], ['tulen', 'moren', 'violet', 'billow', 'lorion'], ['lorion', 'raz', 'elandorr', 'elsu', 'iggy']],
    gildur:     [['arduin', 'chaugnar', 'thane', 'dolia', 'arthur', 'cresht', 'grakk', 'toro', 'helen', 'ormarr', 'omega', 'lorion'], ['mina', 'baldum', 'ybneth', 'lumburr', 'krizzix', 'dyadia', 'goverra', 'aya', 'flowborn'], ['xeniel', 'mganga']],
    goverra:    [['heino', 'iggy', 'lorion'], ['zata', 'tulen', 'liliana', 'marja'], ['jinna', 'mganga', 'lauriel', 'elsu']],
    grakk:      [['chaugnar', 'toro'], ['annette', 'zip', 'liliana', 'hayate'], ['laville', 'lumburr']],
    hayate:     [['elandorr', 'murad', 'mina'], ['ryoma', 'stuart'], ['valhein', 'fennik', 'flowborn', 'capheny', 'telannas', 'charlotte']],
    heino:      [['liliana', 'tulen'], ['lauriel', 'billow', 'zata', 'paine'], ['natalya', 'florentino']],
    helen:      [['krizzix', 'maloch'], ['ybneth', 'iggy', 'max'], ['grakk', 'toro', 'veres']],
    iggy:       [['rouie', 'tulen', 'aya', 'dirak', 'paine'], ['zata', 'dyadia', 'billow', 'raz', 'yue'], ['alice', 'gildur', 'liliana', 'grakk']],
    ignis:      [['lauriel', 'zata'], ['liliana', 'billow'], ['sephera', 'raz', 'chaugnar']],
    ilumia:     [['gildur', 'tulen', 'sephera'], ['yue', 'annette', 'iggy', 'diaochan', 'zata'], ['kahlii', 'krixi', 'liliana']],
    ishar:      [['iggy', 'zata', 'krixi'], ['liliana', 'tulen', 'lorion'], ['hayate', 'teeri']],
    jinna:      [['alice', 'annette'], ['azzenka', 'maloch', 'lauriel'], ['heino']],
    kahlii:     [['zata', 'dirak', 'billow'], ['liliana', 'raz', 'aoi'], ['nakroth', 'grakk']],
    kaine:      [['elsu', 'ilumia', 'lindis', 'krizzix'], ['rourke', 'max', 'arum'], ['aleister', 'thane']],
    keera:      [['edras', 'elandorr'], ['tamyn', 'aoi', 'billow', 'annette', 'zip', 'elsu', 'fennik', 'arum', 'aleister'], ['tulen', 'wonderwoman', 'marja', 'tachi', 'zephys', 'nakroth']],
    kilgroth:   [['marja', 'ryoma'], ['florentino', 'hayate', 'veres'], ['boltbaron']],
    kriknak:    [['zip', 'stuart'], ['annette', 'thane', 'baldum'], ['lumburr', 'teemee']],
    krixi:      [['yorn', 'stuart', 'teeri', 'alice', 'yue', 'chaugnar'], ['violet', 'azzenka', 'telannas', 'ishar', 'dirak', 'gildur', 'toro'], ['ignis', 'preyta', 'diaochan', 'zata', 'darcy', 'sephera', 'iggy', 'bonnie', 'erin', 'rouie', 'kahlii', 'annette', 'veera']],
    lauriel:    [['diaochan', 'raz', 'iggy', 'zata', 'alice', 'liliana', 'volkath', 'heino'], ['krixi', 'yue', 'rouie', 'murad', 'wukong', 'aleister', 'arum'], ['annette', 'riktor']],
    laville:    [['hayate', 'valhein', 'stuart', 'mina'], ['flowborn', 'billow', 'zata'], ['capheny', 'bright', 'edras', 'wisp', 'slimz']],
    liliana:    [['yue', 'goverra'], ['tulen', 'annette', 'flowborn', 'rouie', 'elsu'], ['alice', 'raz']],
    lindis:     [['billow', 'aoi', 'nakroth', 'kriknak'], ['stuart', 'valhein', 'zata'], ['paine', 'ryoma']],
    lorion:     [['zata', 'chaugnar', 'toro', 'marja'], ['natalya', 'liliana', 'lauriel'], ['mganga', 'maloch', 'heino', 'yue']],
    lubu:       [['florentino', 'marja'], ['veres', 'hayate'], ['biron', 'lauriel', 'max']],
    lumburr:    [['xeniel', 'annette', 'hayate', 'florentino'], ['maloch', 'lauriel'], ['veres', 'tachi']],
    maloch:     [['yena', 'liliana', 'krizzix', 'hayate', 'florentino'], ['veres', 'errol', 'allain', 'aya', 'annette', 'enzo', 'lauriel'], ['kilgroth', 'charlotte', 'tulen', 'thane']],
    marja:      [['elandorr'], ['qi', 'nakroth', 'sinestrea', 'florentino'], ['biron', 'ryoma', 'murad', 'taara', 'veres', 'hayate']],
    max:        [['hayate', 'florentino', 'omen'], ['veres', 'maloch', 'zip'], ['teemee', 'lumburr']],
    mganga:     [['kahlii', 'krixi', 'iggy'], ['diaochan', 'ignis', 'sephera', 'max'], ['veera', 'natalya', 'lauriel']],
    mina:       [['maloch', 'annette', 'chaugnar'], ['ata', 'ybneth', 'alice', 'hayate', 'lauriel'], ['teemee', 'toro', 'dyadia', 'florentino']],
    ming:       [['grakk'], ['krizzix', 'ybneth', 'maloch'], ['enzo', 'alice', 'iggy', 'max']],
    moren:      [['valhein', 'hayate'], ['stuart', 'florentino'], ['elsu', 'violet']],
    murad:      [['omen', 'qi'], ['bijan', 'wukong', 'arum', 'aleister'], ['yan', 'ryoma', 'billow']],
    nakroth:    [['tulen', 'astrid', 'tamyn', 'omen'], ['kilgroth', 'zephys', 'ryoma', 'stuart', 'annette', 'arum', 'aleister'], ['kriknak', 'lindis', 'zuka', 'thane']],
    natalya:    [['violet', 'azzenka', 'ilumia', 'preyta', 'slimz', 'moren', 'celica', 'wisp', 'dirak', 'laville', 'bonnie', 'yue', 'flowborn', 'evita', 'liliana'], ['kahlii', 'lauriel', 'darcy', 'iggy', 'erin', 'ignis', 'zata'], ['telannas', 'theflash', 'ishar', 'heino', 'annette', 'grakk']],
    omega:      [['maloch', 'hayate', 'florentino'], ['toro', 'lauriel'], ['enzo']],
    omen:       [['florentino', 'marja'], ['hayate', 'mina', 'veres'], ['yena', 'charlotte', 'lauriel']],
    ormarr:     [['chaugnar', 'toro', 'annette'], ['hayate', 'liliana'], ['zip', 'lumburr']],
    paine:      [['butterfly', 'zip'], ['astrid', 'annette', 'thane', 'arum', 'aleister'], ['zephys', 'nakroth', 'quillen']],
    preyta:     [['zata', 'billow', 'nakroth'], ['raz', 'liliana', 'aoi'], ['grakk', 'paine']],
    qi:         [['omen', 'taara', 'chaugnar'], ['florentino', 'volkath', 'toro'], ['airi', 'skud', 'riktor']],
    quillen:    [['wonderwoman', 'elsu', 'ilumia', 'lindis', 'krizzix'], ['thane', 'arum'], ['max', 'rourke', 'aleister']],
    raz:        [['veera', 'gildur', 'goverra'], ['ilumia', 'lorion', 'bonnie', 'zata', 'krixi'], ['mganga', 'azzenka', 'natalya', 'liliana', 'flowborn', 'evita', 'marja']],
    riktor:     [['airi', 'boltbaron', 'omen', 'biron'], ['marja', 'skud'], ['florentino', 'dyadia', 'charlotte', 'bijan', 'zuka']],
    rouie:      [['mina', 'ybneth', 'lorion', 'raz'], ['thane', 'toro', 'azzenka', 'liliana', 'ignis', 'flowborn', 'baldum'], ['dolia', 'krizzix', 'omega', 'natalya', 'heino', 'annette']],
    rourke:     [['hayate', 'florentino', 'marja'], ['valhein', 'elandorr', 'violet'], ['lauriel']],
    roxie:      [['hayate', 'florentino', 'lauriel'], ['xeniel', 'chaugnar', 'max'], ['veres', 'maloch']],
    ryoma:      [['omen', 'bijan', 'zephys'], ['superman', 'wonderwoman', 'zuka', 'charlotte'], ['lubu', 'volkath', 'lauriel', 'riktor', 'butterfly']],
    sephera:    [['liliana'], ['raz', 'lorion'], ['iggy', 'zata']],
    sinestrea:  [['astrid', 'aoi', 'elsu', 'ilumia', 'marja'], ['zephys', 'billow', 'krizzix'], ['edras', 'yan', 'elandorr']],
    skud:       [['hayate', 'florentino', 'lauriel'], ['veres', 'maloch', 'baldum'], ['tachi']],
    slimz:      [['valhein', 'stuart'], ['elandorr', 'zata', 'billow'], ['flowborn', 'aoi']],
    stuart:     [['elsu', 'thorne', 'erin', 'liliana', 'iggy', 'yue'], ['slimz', 'fennik', 'celica', 'lauriel', 'tulen'], ['yorn', 'moren', 'teeri', 'flowborn', 'hayate']],
    superman:   [['omen', 'baldum'], ['ybneth', 'hayate', 'annette'], ['valhein', 'gildur']],
    taara:      [['hayate', 'florentino', 'tachi'], ['maloch', 'biron', 'marja', 'lauriel'], ['allain', 'airi', 'dyadia', 'elandorr', 'veres', 'max']],
    tachi:      [['sinestrea', 'elandorr', 'hayate', 'maloch'], ['marja', 'florentino'], ['nakroth', 'lauriel']],
    teemee:     [['ybneth', 'dolia'], ['cresht', 'toro', 'rouie', 'baldum'], ['wiro', 'arduin', 'valhein']],
    teeri:      [['stuart', 'mina'], ['elsu', 'thorne', 'zata', 'billow'], ['aoi', 'grakk']],
    telannas:   [['stuart', 'zata', 'billow', 'grakk'], ['flowborn', 'raz', 'aoi', 'nakroth', 'dirak'], ['elsu', 'paine']],
    thane:      [['hayate', 'florentino', 'lauriel'], ['ming', 'teemee', 'omega', 'maloch'], ['ybneth', 'dolia', 'chaugnar']],
    theflash:   [['veera', 'bonnie'], ['lorion', 'gildur', 'baldum'], ['arum']],
    thorne:     [['valhein', 'moren', 'stuart'], ['flowborn', 'bright', 'slimz', 'laville'], ['elsu', 'fennik', 'erin']],
    toro:       [['maloch', 'hayate', 'florentino', 'lauriel'], ['chaugnar', 'veres'], ['thane', 'tachi']],
    tulen:      [['lorion', 'krixi'], ['veera', 'alice', 'liliana'], ['lauriel']],
    valhein:    [['telannas', 'mina', 'stuart'], ['edras', 'fennik', 'elsu'], ['violet', 'hayate']],
    veera:      [['ishar', 'diaochan', 'alice', 'zip'], ['natalya', 'evita', 'goverra', 'lorion', 'chaugnar'], ['ilumia', 'jinna', 'toro']],
    veres:      [['omen', 'florentino'], ['hayate', 'lauriel', 'marja'], ['airi', 'baldum']],
    violet:     [['stuart', 'dirak'], ['valhein', 'billow', 'zata'], ['elsu', 'aoi']],
    volkath:    [['nakroth', 'charlotte'], ['keera', 'marja', 'annette'], ['zuka', 'zephys', 'taara']],
    wiro:       [['maloch', 'hayate', 'florentino'], ['chaugnar', 'lauriel'], ['thane', 'veres']],
    wisp:       [['valhein', 'stuart', 'zata'], ['teeri', 'telannas', 'billow'], ['laville', 'flowborn', 'elsu']],
    wonderwoman:[['florentino', 'hayate', 'lauriel'], ['marja', 'veres'], ['maloch', 'biron']],
    wukong:     [['zephys', 'zanis', 'paine', 'kaine', 'fennik', 'lindis', 'aoi', 'tachi', 'yan', 'astrid', 'bright', 'rourke', 'elsu', 'ilumia', 'krizzix'], ['butterfly', 'zill', 'kriknak', 'quillen', 'volkath', 'billow', 'stuart'], ['ryoma', 'tamyn']],
    xeniel:     [['maloch'], ['ybneth'], ['toro', 'hayate']],
    yan:        [['marja', 'elandorr'], ['florentino', 'nakroth'], ['baldum']],
    ybneth:     [['hayate', 'florentino', 'lauriel'], ['chaugnar', 'enzo', 'maloch'], ['aya', 'baldum']],
    yena:       [['lubu', 'florentino', 'qi'], ['riktor', 'bijan', 'lauriel', 'skud'], ['murad', 'taara', 'boltbaron']],
    yorn:       [['thorne', 'zata', 'billow', 'grakk', 'raz'], ['aoi', 'nakroth', 'paine', 'stuart', 'mina'], ['hayate', 'elsu', 'baldum']],
    yue:        [['alice', 'annette', 'sephera', 'darcy', 'rouie', 'gildur', 'dyadia', 'dirak'], ['iggy', 'zata', 'billow', 'raz'], ['kahlii', 'aoi']],
    zanis:      [['stuart', 'florentino'], ['hayate', 'annette'], ['marja', 'baldum']],
    zata:       [['jinna', 'annette', 'zip'], ['liliana', 'baldum', 'thane'], ['alice', 'heino', 'azzenka', 'aleister']],
    zephys:     [['taara', 'florentino', 'hayate'], ['butterfly', 'veres'], ['zanis', 'astrid', 'bright', 'tachi', 'tamyn']],
    zill:       [['marja', 'liliana'], ['annette', 'baldum'], ['thane', 'zip']],
    zip:        [['maloch', 'ybneth'], ['toro', 'baldum'], ['lorion', 'hayate']],
    zuka:       [['skud', 'bijan', 'biron', 'butterfly', 'omen'], ['bright', 'taara', 'qi'], ['yena', 'amily', 'lubu', 'astrid']]
  };

  // Build fast directional lookup: counterOf[attackerId][victimId] = strength (1, 2, or 3)
  const COUNTER_STRENGTH = {};
  const COUNTERED_BY_MAP = {};

  Object.keys(COUNTERED_BY).forEach((victimId) => {
    const [best, good, sit] = COUNTERED_BY[victimId];
    COUNTERED_BY_MAP[victimId] = {};
    const register = (list, w) => {
      if (!Array.isArray(list)) return;
      list.forEach((atkId) => {
        if (!ns.HERO_MAP || !ns.HERO_MAP[atkId]) return;
        if (!COUNTER_STRENGTH[atkId]) COUNTER_STRENGTH[atkId] = {};
        if (!COUNTER_STRENGTH[atkId][victimId] || COUNTER_STRENGTH[atkId][victimId] < w) {
          COUNTER_STRENGTH[atkId][victimId] = w;
        }
        if (!COUNTERED_BY_MAP[victimId][atkId] || COUNTERED_BY_MAP[victimId][atkId] < w) {
          COUNTERED_BY_MAP[victimId][atkId] = w;
        }
      });
    };
    register(best, 3);
    register(good, 2);
    register(sit, 1);
  });

  // Merge all 31 official rovlab.app/counter-pick synergies into ns.SYNERGY_PAIRS (deduplicated!)
  const ROVLAB_SYNERGIES = [
    { a: 'liliana', b: 'krizzix', reason: 'คอมโบกบ+ลิเลีย! Krizzix หายตัวดูดรวม+สตั๊น ให้ Liliana ยิง Shining Light โดน 2+ ตัวระเบิดไฟต์' },
    { a: 'aleister', b: 'arum', reason: 'สลับล็อกตายต่อเนื่อง ปิดตายตัวล้วงและตัวแบกศัตรู 100%' },
    { a: 'aya', b: 'nakroth', reason: 'Aya เกาะหัวแจกโล่ให้ Nakroth ล้วงเข้า-ออกไฟต์ปลอดภัยสุดๆ' },
    { a: 'baldum', b: 'krixi', reason: 'Baldum งัด/ฝังดินเปิดจังหวะให้ Krixi ยก+อัลติเบิร์สต์ต่อเนื่อง' },
    { a: 'bijan', b: 'celica', reason: 'คอมโบป้อมเคลื่อนที่ — Celica ขี่รถ Bijan พุ่งเปิดแล้วตั้งป้อมยิงวงกว้าง' },
    { a: 'bijan', b: 'veera', reason: 'Veera ขี่รถ Bijan พุ่งจับสตั๊น+เบิร์สต์ปิดตัวสำคัญทันที' },
    { a: 'bonnie', b: 'teemee', reason: 'Bonnie อัลติดูด+สตั๊น ต่อด้วย TeeMee เกี่ยวชาร์จสตั๊นซ้ำ' },
    { a: 'bright', b: 'zip', reason: 'Bright อัลติยื้อตาย 3 วิ แล้ว Zip อมเข้าปากหลบดาเมจย้อนหลัง' },
    { a: 'aya', b: 'butterfly', reason: 'Aya เกาะหัวแจกโล่ให้ Butterfly โถมรีเซ็ตเก็บแถวหลังปลอดภัย' },
    { a: 'capheny', b: 'helen', reason: 'Helen ฮีล+เกราะ ให้ Capheny เดินยิงละลายไฟต์ได้นานสุดๆ' },
    { a: 'dolia', b: 'maloch', reason: 'Dolia รีอัลติ Maloch กระโดดเปิดไฟต์ปาด True Damage 2 รอบติด' },
    { a: 'dolia', b: 'sephera', reason: 'Dolia รีอัลติ Sephera วนฮีลและอมตะคุมไฟต์ซ้ำ' },
    { a: 'elsu', b: 'iggy', reason: 'คอมโบโป๊กไกล — Iggy เคลียร์เวฟตอดเลือด + Elsu ซูมปิดสกอร์' },
    { a: 'elsu', b: 'yue', reason: 'คอมโบโป๊กระยะไกล กดเลือดศัตรูครึ่งหลอดก่อนเริ่มไฟต์' },
    { a: 'gildur', b: 'elsu', reason: 'Gildur สตั๊นไกลเปิดเป้าให้ Elsu ซูมยิงแม่น 100%' },
    { a: 'grakk', b: 'natalya', reason: 'Grakk ดึงจับเป้าให้ Natalya วางชุดเลเซอร์เบิร์สต์ตายทันที' },
    { a: 'helen', b: 'mganga', reason: 'คอมโบฮีลยื้อไฟต์ระดับอมตะ Helen + Mganga กระจายฮีลทั้งทีม' },
    { a: 'omen', b: 'elandorr', reason: 'Omen ล่ามโซ่ขังให้ Eland\'orr รำผีเสื้อยิงฟรีจนตาย' },
    { a: 'rouie', b: 'omen', reason: 'Omen แยกดันลึกล่อศัตรู แล้ว Rouie วาร์ปเรียกเพื่อนรุมหรือพากลับบ้าน' },
    { a: 'dolia', b: 'stuart', reason: 'Dolia รีอัลติ Stuart กระโดดเบิร์สต์ซ้ำ 2 ชุดติด' },
    { a: 'dolia', b: 'tachi', reason: 'Dolia รีอัลติ Tachi โดดเปิดและปลดผนึก True Damage ซ้ำ' },
    { a: 'tamyn', b: 'alice', reason: 'Tamyn เปิดไฟต์ด้วย CC แล้ว Alice เร่งสปีด+ใบ้หมู่ปิดวง' },
    { a: 'valhein', b: 'helen', reason: 'Valhein กดเลนต้นเกมแรง+Helen ฮีลยื้อจนศัตรูยืนเลนไม่ไหว' },
    { a: 'valhein', b: 'ming', reason: 'Ming สายจูงบัฟดาเมจให้ Valhein สโนว์บอลเลนล่างขาดลอย' },
    { a: 'yan', b: 'xeniel', reason: 'Yan อัลติโถมเปิดไฟต์ แล้ว Xeniel โดดลงหัวแจกเกราะ+ฮีลปิดงาน' },
    { a: 'krizzix', b: 'raz', reason: 'Krizzix หายตัวดูดรวมให้ Raz พุ่งเตะรวบเบิร์สต์ยกทีม' },
    { a: 'krizzix', b: 'lorion', reason: 'Krizzix ดูดรวบให้ Lorion ยกบอลดำเต็มวง' },
    // Cross-region RPL / AOG / GCS 2025-2026 Pro Meta Combos
    { a: 'lorion', b: 'tachi', reason: 'คอมโบ Mid-JGL โซน AOG/GCS! Lorion ยึดแม่น้ำ+ยกไฟต์ ให้ Tachi ปลดผนึก True คุมมังกร/ดาร์กขาด' },
    { a: 'lorion', b: 'nakroth', reason: 'Mid-JGL Tempo: Lorion เคลียร์เวฟไวคุมแม่น้ำ เปิดทางให้ Nakroth บุกป่า-แยกดันคุมแมพ' },
    { a: 'liliana', b: 'elandorr', reason: 'คู่ Mid-JGL พริ้วสุดขีด โยกคุมออบเจ็กต์และตอดเลือดศัตรูก่อนไฟต์ได้ทุกจังหวะ' },
    { a: 'raz', b: 'keera', reason: 'คอมโบล้วงเบิร์สต์ RPL: Raz ป่วนแยกแนวหน้า+ต่อยเปิด ให้ Keera ทะลุกำแพงเก็บตัวบางทันที' },
    { a: 'annette', b: 'wisp', reason: 'Annette กางพายุกันล้วง 100% ให้ Wisp ยิงคริหมู่ละลายทีมไฟต์เลทเกม' },
    { a: 'toro', b: 'wisp', reason: 'Toro เดินชนรับสกิลเปิดวง ให้ Wisp ยืนยิงฟรีและลงอัลติปิดไฟต์' },
    { a: 'rouie', b: 'liliana', reason: 'Rouie Airport + Liliana โป๊กไกล-เช็กพุ่ม-วาร์ปเติมเลือดคุมแมพสไตล์ GCS/AOG' },
    { a: 'rouie', b: 'keera', reason: 'Keera ลอบล้วงลึกแล้ววาร์ปกลับบ้านผ่านวง Rouie ทันที ศัตรูจับตายไม่ได้' },
    { a: 'evita', b: 'ybneth', reason: 'Y\'bneth ตบรวบศัตรูเป็นก้อน ให้ Evita ระเบิดดาเมจเวทหมู่ปิดทีมไฟต์' },
    { a: 'evita', b: 'krizzix', reason: 'Krizzix หายตัวดูดรวมให้ Evita สาดคอมโบเวทเบิร์สต์ยกทีม' },
    { a: 'boltbaron', b: 'dolia', reason: 'Dolia รีอัลติ Bolt Baron โถมสายฟ้า 2 รอบติด ปั่นป่วนทั้งไฟต์' },
    { a: 'tulen', b: 'enzo', reason: 'Enzo เกี่ยวเปิดตัดเลือด ให้ Tulen ยิงอัลติรีเซ็ตสโนว์บอลต้นเกมไว' },
    // RPL 2026 Championship & Pro-Coach Verified Synergies (BRU / FS / AnalysttSeak)
    { a: 'goverra', b: 'krizzix', reason: 'คอมโบเช็กพุ่มระยะไกลระดับแชมป์ RPL (BRU): หุ่น Goverra + หายตัว Krizzix ส่องแมพและดักปิดงานแบบไม่ต้องเสี่ยงเอาตัวชนพุ่ม' },
    { a: 'krizzix', b: 'sinestrea', reason: 'Krizzix หายตัวพา Sinestrea ปาด Blood Arrow ตรึงกำแพงจับตายตัวเช็กพุ่มในพริบตา' },
    { a: 'mina', b: 'marja', reason: 'Double-Flex สลับเลนข้าง (Mina + Marja): กดดันไฟต์เตอร์สายแยกดันอย่าง Omen ได้ทั้งสองฝั่งไม่ว่าจะสลับเลนหนีไปไหน' },
    { a: 'liliana', b: 'mina', reason: 'คอมโบยึดแม่น้ำ (FS): Liliana โป๊กเคลียร์เวฟเร็ว + Mina ฟลิกเกอร์เกี่ยวยั่วยุคุมพุ่มมังกรขาดลอย' }
  ];

  if (Array.isArray(ns.SYNERGY_PAIRS)) {
    ROVLAB_SYNERGIES.forEach((pair) => {
      const exists = ns.SYNERGY_PAIRS.some((s) => (s.a === pair.a && s.b === pair.b) || (s.a === pair.b && s.b === pair.a));
      if (!exists) ns.SYNERGY_PAIRS.push(pair);
    });
  }

  // ==================== 12 AUTHENTIC PRO COMP BLUEPRINTS ====================
  // Once a team drafts 1-2 anchor heroes, the AI recognizes matching blueprints and drafts Picks 3-5
  // to COMPLETE a coherent pro comp (instead of picking 5 random stat sticks)!
  const COMP_BLUEPRINTS = [
    {
      id: 'krizzix_vacuum_burst',
      name: '🐸 กบดูด-เบิร์สต์ยกทีม (Krizzix Stealth Vacuum)',
      anchors: ['krizzix'],
      partners: ['liliana', 'iggy', 'krixi', 'raz', 'lorion', 'zata', 'yue', 'evita'],
      supportCast: ['ybneth', 'qi', 'billow', 'tamyn', 'florentino', 'hayate', 'violet', 'elsu', 'flowborn'],
      countersToComp: ['chaugnar', 'toro', 'elsu', 'ilumia', 'lindis'],
      bonusPerMatch: 8,
      coreBonus: 15
    },
    {
      id: 'dolia_double_ult',
      name: '🌊 โดเลียรีอัลติ (Dolia Double-Ult Teamfight)',
      anchors: ['dolia'],
      partners: ['heino', 'tamyn', 'lorion', 'zata', 'tulen', 'maloch', 'billow', 'tachi', 'stuart', 'evita', 'sephera', 'yue'],
      supportCast: ['ybneth', 'toro', 'biron', 'skud', 'taara', 'hayate', 'flowborn', 'elandorr'],
      countersToComp: ['aya', 'krizzix', 'riktor', 'enzo'],
      bonusPerMatch: 10,
      coreBonus: 25
    },
    {
      id: 'rouie_global_macro',
      name: '🌀 รูอี้โยกแมพ (Rouie Global Macro)',
      anchors: ['rouie'],
      partners: ['elandorr', 'omen', 'elsu', 'edras', 'goverra', 'zata', 'nakroth'],
      supportCast: ['iggy', 'heino', 'liliana', 'yue', 'florentino', 'biron', 'marja'],
      countersToComp: ['arum', 'aleister', 'omen', 'mina', 'ybneth', 'lorion', 'baldum'],
      bonusPerMatch: 10,
      coreBonus: 22
    },
    {
      id: 'aya_juggernaut',
      name: '🐿️ อาย่าชนหน้าอมตะ (Aya Frontline Carry)',
      anchors: ['aya'],
      partners: ['taara', 'skud', 'billow', 'tamyn', 'florentino', 'nakroth', 'butterfly', 'yan', 'biron'],
      supportCast: ['elsu', 'violet', 'hayate', 'liliana', 'iggy', 'yue', 'flowborn'],
      countersToComp: ['hayate', 'florentino', 'lauriel', 'lumburr', 'arum', 'baldum', 'dyadia', 'rouie'],
      bonusPerMatch: 10,
      coreBonus: 21
    },
    {
      id: 'protect_hypercarry',
      name: '👑 ปั้นแครี่เลทเกม (Protect the Hypercarry)',
      anchors: ['capheny', 'laville', 'flowborn', 'yorn', 'telannas', 'thorne', 'slimz', 'celica'],
      partners: ['teemee', 'zip', 'dyadia', 'helen', 'ming', 'thane', 'lumburr', 'annette'],
      supportCast: ['toro', 'ybneth', 'biron', 'skud', 'omen', 'taara', 'liliana', 'dirak', 'heino', 'lorion'],
      countersToComp: ['stuart', 'mina', 'zata', 'billow', 'aoi', 'valhein'],
      bonusPerMatch: 9,
      coreBonus: 20
    },
    {
      id: 'poke_siege_wall',
      name: '🎯 โป๊กไกล-กันโถม (Poke & Siege Wall)',
      anchors: ['elsu', 'yue', 'iggy', 'heino', 'goverra', 'kahlii'],
      partners: ['elsu', 'yue', 'iggy', 'heino', 'goverra', 'violet', 'liliana', 'gildur', 'flowborn'],
      supportCast: ['thane', 'annette', 'zip', 'baldum', 'lumburr', 'toro', 'ybneth', 'dirak', 'elandorr'],
      countersToComp: ['dirak', 'zata', 'billow', 'aoi', 'bijan', 'nakroth', 'raz'],
      bonusPerMatch: 9,
      coreBonus: 19
    },
    {
      id: 'early_dive_snowball',
      name: '⚡ โถมล้วงต้นเกม (Early Dive Snowball)',
      anchors: ['billow', 'elandorr', 'nakroth', 'aoi', 'paine', 'kriknak', 'kaine', 'tamyn'],
      partners: ['zata', 'tulen', 'florentino', 'ryoma', 'riktor', 'bijan', 'volkath', 'valhein', 'stuart', 'evita'],
      supportCast: ['krizzix', 'thane', 'ormarr', 'ybneth', 'xeniel', 'dolia', 'aya'],
      countersToComp: ['arum', 'aleister', 'omen', 'annette', 'zip', 'baldum', 'stuart'],
      bonusPerMatch: 8,
      coreBonus: 18
    },
    {
      id: 'hard_engage_wombo',
      name: '🛡️ รวบทีมไฟต์ 5v5 (Hard Engage Wombo)',
      anchors: ['ybneth', 'toro', 'baldum', 'maloch', 'cresht', 'bijan', 'lumburr', 'qi'],
      partners: ['lorion', 'krixi', 'iggy', 'goverra', 'hayate', 'teeri', 'wisp', 'evita', 'liliana', 'flowborn'],
      supportCast: ['billow', 'tamyn', 'florentino', 'edras', 'biron', 'elandorr', 'heino'],
      countersToComp: ['chaugnar', 'toro', 'maloch', 'hayate', 'lauriel'],
      bonusPerMatch: 8,
      coreBonus: 18
    },
    {
      id: 'sustain_drain_brawl',
      name: '💚 ยื้อไฟต์ดูดเลือด-ฮีล (Sustain Drain-Tank)',
      anchors: ['helen', 'dyadia', 'mganga', 'taara', 'veres', 'biron', 'marja'],
      partners: ['florentino', 'edras', 'sinestrea', 'lubu', 'arduin', 'valhein', 'capheny', 'maloch', 'dolia'],
      supportCast: ['hayate', 'stuart', 'erin', 'liliana', 'heino', 'lorion'],
      countersToComp: ['hayate', 'florentino', 'lauriel', 'krizzix', 'maloch'],
      bonusPerMatch: 8,
      coreBonus: 17
    },
    {
      id: 'lockdown_pickoff',
      name: '⛓️ จับตายดักเก็บ (Hard Lockdown Pick-Off)',
      anchors: ['arum', 'aleister', 'omen', 'grakk', 'enzo', 'bonnie', 'veera'],
      partners: ['natalya', 'raz', 'krixi', 'elsu', 'violet', 'kriknak', 'zata', 'elandorr', 'teemee', 'valhein'],
      supportCast: ['florentino', 'ryoma', 'biron', 'thane', 'baldum'],
      countersToComp: ['chaugnar', 'toro', 'zip', 'teemee', 'ybneth'],
      bonusPerMatch: 8,
      coreBonus: 17
    },
    {
      id: 'global_split_41',
      name: '🗺️ แยกดัน 4-1 ข้ามแมพ (Global Split Push)',
      anchors: ['omen', 'airi', 'edras', 'kilgroth', 'taara', 'nakroth'],
      partners: ['xeniel', 'rouie', 'max', 'ilumia', 'laville', 'bijan', 'superman'],
      supportCast: ['florentino', 'yan', 'elsu', 'iggy', 'liliana', 'zip'],
      countersToComp: ['florentino', 'omen', 'marja', 'maloch', 'ybneth'],
      bonusPerMatch: 8,
      coreBonus: 18
    },
    {
      id: 'bijan_delivery',
      name: '🏜️ ขี่รถเปิดไฟต์ (Bijan Delivery Combo)',
      anchors: ['bijan'],
      partners: ['celica', 'veera', 'diaochan', 'natalya', 'raz', 'alice', 'krixi'],
      supportCast: ['billow', 'elandorr', 'hayate', 'thane', 'ybneth'],
      countersToComp: ['skud', 'florentino', 'omen', 'arum', 'annette'],
      bonusPerMatch: 9,
      coreBonus: 19
    },
    {
      id: 'mid_jgl_river_tempo',
      name: '🌊 คุมแม่น้ำ-ออบเจ็กต์ (Mid-JGL River Tempo)',
      anchors: ['lorion', 'liliana', 'tulen', 'iggy', 'raz'],
      partners: ['tachi', 'elandorr', 'nakroth', 'keera', 'enzo', 'billow', 'fennik'],
      supportCast: ['krizzix', 'thane', 'toro', 'lumburr', 'teemee', 'hayate', 'valhein', 'yena', 'marja'],
      countersToComp: ['annette', 'zip', 'arum', 'aleister', 'chaugnar'],
      bonusPerMatch: 9,
      coreBonus: 16,
      desc: 'เมจเคลียร์เวฟไว+ป่าตีออบเจ็กต์เร็ว ยึดแม่น้ำตั้งแต่นาทีแรก สโนว์บอลมังกร/ดาร์กแบบโปร RPL/AOG'
    },
    {
      id: 'counter_engage_punish',
      name: '🛡️ ดักสวนการโถม (Counter-Engage Punish)',
      anchors: ['annette', 'baldum', 'toro', 'thane', 'zip'],
      partners: ['wisp', 'capheny', 'hayate', 'lauriel', 'dirak', 'iggy', 'liliana'],
      supportCast: ['maloch', 'ybneth', 'marja', 'florentino', 'biron', 'heino', 'tachi'],
      countersToComp: ['elsu', 'yue', 'iggy', 'rouie', 'chaugnar'],
      bonusPerMatch: 9,
      coreBonus: 17,
      desc: 'ดักสวนคอมพ์โถมล้วงด้วยสกิลตัดจังหวะ/กันโถม แล้วให้แครี่-เมจยิงละลายกลับในไฟต์ 5v5'
    },
    {
      id: 'elandorr_flex_10min_tempo',
      name: '⚡ เร่งจบบ้าน 10–13 นาที (Eland\'orr Flex Tempo)',
      anchors: ['elandorr', 'fennik', 'billow'],
      partners: ['rouie', 'dolia', 'ybneth', 'mina', 'enzo', 'marja', 'biron', 'ryoma'],
      supportCast: ['liliana', 'iggy', 'lorion', 'skud', 'tachi', 'stuart', 'hayate', 'maloch'],
      countersToComp: ['skud', 'zephys', 'taara', 'baldum', 'valhein', 'stuart'],
      bonusPerMatch: 9,
      coreBonus: 18,
      desc: 'Flex Eland\'orr (JGL↔ADL) หลอกตำแหน่ง + คุมเวฟเร่งออบเจ็กต์ปิดบ้านใน 10–13 นาที แบบแชมป์ AIC 2025 / RPL 2026'
    },
    {
      id: 'utility_mid_tank_sup_flex',
      name: '🎭 เมจยูทิลิตี้ + โรมแทงก์ค้ำ (Pro Utility-MID Flex)',
      anchors: ['rouie', 'annette', 'gildur'],
      partners: ['thane', 'toro', 'ybneth', 'taara', 'maloch', 'tachi', 'baldum'],
      supportCast: ['elandorr', 'capheny', 'hayate', 'wisp', 'billow', 'edras', 'skud', 'ryoma', 'marja'],
      countersToComp: ['lorion', 'zata', 'elsu', 'iggy', 'chaugnar'],
      bonusPerMatch: 8,
      coreBonus: 16,
      desc: 'โยก Rouie/Annette/Gildur ยืน MID เพื่อเปิดสล็อต SUP ให้แทงก์หนาเดินเช็กพุ่ม+ค้ำไฟต์ (เทรนด์โปร RPL/APL 2025–2026)'
    },
    {
      id: 'astrid_sinestrea_dive_reset',
      name: '⚔️ โถมอมตะ-รีเซ็ตไฟต์ (Astrid + Sinestrea/Ta\'myn Dive-Reset)',
      anchors: ['astrid', 'sinestrea', 'tamyn'],
      partners: ['ybneth', 'toro', 'lorion', 'liliana', 'zata', 'capheny', 'violet', 'flowborn'],
      supportCast: ['marja', 'biron', 'skud', 'ryoma', 'annette', 'baldum', 'chaugnar', 'hayate'],
      countersToComp: ['baldum', 'annette', 'zip', 'elsu', 'arthur', 'omen'],
      bonusPerMatch: 9,
      coreBonus: 18,
      desc: 'แกนโถมอมตะ+สลับเลือดระดับท็อป 5 ของ RPL 2026 Winter / GCS 2026 ยื้อไฟต์แล้วพลิกฆ่าสวนทั้งทีม'
    },
    {
      id: 'rouie_mid_warp_siege',
      name: '🌀 วาร์ปตีป้อมเต็มสูบ (Rouie MID + Tank/Chaugnar Warp-Siege)',
      anchors: ['rouie'],
      partners: ['thane', 'toro', 'chaugnar', 'skud', 'zephys', 'capheny', 'violet', 'airi', 'astrid'],
      supportCast: ['elandorr', 'ybneth', 'ryoma', 'biron', 'florentino', 'hayate', 'flowborn'],
      countersToComp: ['mina', 'ybneth', 'lorion', 'omen', 'baldum'],
      bonusPerMatch: 9,
      coreBonus: 19,
      desc: 'สูตรแชมป์ RPL 2026 Winter G1 & APL 2026 G3: Rouie ยืน MID + แทงก์/Chaugnar โรม พาทีมวาร์ปเติมเลือดตีป้อมต่อเนื่อง'
    },
    {
      id: 'ybneth_toro_front_to_back',
      name: '🛡️ แนวหน้าป้อมปราการ 5v5 (Y\'bneth/Toro Front-to-Back)',
      anchors: ['ybneth', 'toro', 'thane'],
      partners: ['flowborn', 'capheny', 'hayate', 'violet', 'lorion', 'liliana', 'billow', 'tachi'],
      supportCast: ['astrid', 'biron', 'marja', 'ryoma', 'iggy', 'zata', 'elandorr', 'skud'],
      countersToComp: ['hayate', 'florentino', 'lauriel', 'maloch', 'chaugnar'],
      bonusPerMatch: 9,
      coreBonus: 18,
      desc: 'โครงสร้างทีมไฟต์ 5v5 ที่เสถียรสุดใน RPL/APL 2026: แทงก์โรมหนาตบรวบ-กันหน้า ให้แครี่/เมจสเกลยิงปิดไฟต์'
    },
    {
      id: 'maloch_sup_tempo_brawl',
      name: '🪓 โรมมาลอชชนเปิด (Maloch SUP Tempo-Brawl)',
      anchors: ['maloch'],
      partners: ['skud', 'sinestrea', 'zata', 'valhein', 'biron', 'marja', 'billow', 'hayate'],
      supportCast: ['lorion', 'liliana', 'capheny', 'elandorr', 'tachi', 'yena', 'florentino'],
      countersToComp: ['hayate', 'lauriel', 'florentino', 'yena', 'annette'],
      bonusPerMatch: 8,
      coreBonus: 16,
      desc: 'สูตรชนะเกม 5 นัดชิง APL 2026: Maloch โรมโดดตัดโซน+ฟันดาเมจจริงเปิดช่องให้ Skud/Sinestrea/Zata/Valhein ปิดเกม'
    },
    {
      id: 'chaugnar_anti_cc_protect',
      name: '🌊 ช้างล้าง CC ปกป้องแครี่ (Chaugnar Anti-CC Hyper-Cleanse)',
      anchors: ['chaugnar'],
      partners: ['capheny', 'flowborn', 'hayate', 'wisp', 'rouie', 'skud', 'tamyn', 'astrid'],
      supportCast: ['iggy', 'liliana', 'lorion', 'zephys', 'biron', 'marja', 'riktor'],
      countersToComp: ['maloch', 'hayate', 'florentino', 'lauriel', 'elsu'],
      bonusPerMatch: 9,
      coreBonus: 17,
      desc: 'แผนช้างฝั่ง Blue (WR 64.7% ใน RPL 2026 Winter) ล้างคอมโบ CC หนักให้แครี่ยิงต่อเนื่องแบบไม่สะดุด'
    },
    {
      id: 'double_bruiser_proxy_dive',
      name: '🔥 คู่ไฟต์เตอร์ถึกชน-โพรซี (Taara/Skud/Marja Double-Bruiser)',
      anchors: ['taara', 'skud', 'marja', 'biron'],
      partners: ['florentino', 'sinestrea', 'billow', 'tachi', 'toro', 'baldum', 'ybneth'],
      supportCast: ['ignis', 'liliana', 'lorion', 'capheny', 'flowborn', 'violet', 'hayate'],
      countersToComp: ['hayate', 'florentino', 'lauriel', 'maloch', 'stuart'],
      bonusPerMatch: 8,
      coreBonus: 16,
      desc: 'คอมพ์ 2 บรูเซอร์เลือดหนาคุมเลนข้าง-บุกป่า (AIC 2025 & RPL 2026 Finals) บังคับไฟต์ยื้อกินออบเจ็กต์ทั้งแมพ'
    },
    {
      id: 'baldum_isolation_pickoff',
      name: '⛰️ บัลดัมฝังตัดโซน-เบิร์สต์ (Baldum Isolation Pick-Off)',
      anchors: ['baldum'],
      partners: ['billow', 'iggy', 'flowborn', 'taara', 'liliana', 'lorion', 'violet', 'elandorr'],
      supportCast: ['florentino', 'biron', 'ryoma', 'skud', 'capheny', 'hayate', 'sinestrea'],
      countersToComp: ['chaugnar', 'hayate', 'florentino', 'lauriel', 'annette'],
      bonusPerMatch: 8,
      coreBonus: 16,
      desc: 'สูตรชนะเกม 4 นัดชิง RPL 2026 Winter: Baldum งัดแยก-ฝังดินจัดจังหวะให้ Billow/Iggy/Flowborn ลงสกิลเบิร์สต์เต็มชุด'
    }
  ];

  // Fast O(1) counter score: positive if attacker counters victim (1=situational, 2=good, 3=best)
  function getCounterStrength(attackerId, victimId) {
    return (COUNTER_STRENGTH[attackerId] && COUNTER_STRENGTH[attackerId][victimId]) || 0;
  }

  function getCountersOf(victimId) {
    return COUNTERED_BY_MAP[victimId] || {};
  }

  function getVictimList(attackerId) {
    return COUNTER_STRENGTH[attackerId] || {};
  }

  function getCountersFor(victimId) {
    const entry = COUNTERED_BY[victimId];
    if (!entry) return { best: [], good: [], situational: [] };
    return { best: entry[0] || [], good: entry[1] || [], situational: entry[2] || [] };
  }

  function getTargetsOf(attackerId) {
    const map = COUNTER_STRENGTH[attackerId] || {};
    const best = [], good = [], situational = [];
    Object.keys(map).forEach((vicId) => {
      if (map[vicId] === 3) best.push(vicId);
      else if (map[vicId] === 2) good.push(vicId);
      else if (map[vicId] === 1) situational.push(vicId);
    });
    return { best, good, situational };
  }

  // Evaluate how coherently a team builds active Pro Comp Blueprints (and penalize if enemy counters the blueprint!)
  function evaluateCompBlueprints(myIds, enemyIds) {
    if (!myIds.length) return { score: 0, activeBlueprints: [] };
    const mySet = new Set(myIds);
    const enemySet = new Set(enemyIds);
    let bestScore = 0;
    const active = [];

    for (let i = 0; i < COMP_BLUEPRINTS.length; i++) {
      const bp = COMP_BLUEPRINTS[i];
      const anchorHits = bp.anchors.filter((id) => mySet.has(id));
      if (!anchorHits.length) continue;

      const partnerHits = bp.partners.filter((id) => mySet.has(id) && !anchorHits.includes(id));
      const supportHits = bp.supportCast.filter((id) => mySet.has(id) && !anchorHits.includes(id) && !partnerHits.includes(id));

      // Only trigger real blueprint synergy once anchor + at least 1 partner/support exist!
      const totalFit = anchorHits.length + partnerHits.length + supportHits.length;
      if (partnerHits.length === 0 && totalFit < 2) continue;

      let s = partnerHits.length > 0 ? bp.coreBonus : 6;
      s += (partnerHits.length - (partnerHits.length > 0 ? 1 : 0)) * bp.bonusPerMatch;
      s += supportHits.length * (bp.bonusPerMatch * 0.65);

      const enemyCounters = bp.countersToComp.filter((id) => enemySet.has(id));
      if (enemyCounters.length) s -= enemyCounters.length * 9.5;

      if (s > 0 || enemyCounters.length > 0) {
        active.push({
          id: bp.id,
          name: bp.name,
          desc: bp.desc,
          status: partnerHits.length > 0 ? 'COMPLETE' : 'BUILDING',
          delta: Math.round(s),
          score: Math.round(s),
          anchors: anchorHits,
          partners: partnerHits,
          enemyCounters
        });
      }
      if (s > bestScore) bestScore = s;
    }

    active.sort((a, b) => b.score - a.score);
    // Count primary blueprint + 35% of secondary synergy blueprint so hybrid comps feel cohesive!
    const totalScore = active.length === 0 ? 0
      : (active.length === 1 ? active[0].score : active[0].score + Math.max(0, active[1].score) * 0.35);

    return { score: totalScore, activeBlueprints: active.slice(0, 2) };
  }

  ns.Matchups = {
    COUNTERED_BY,
    COUNTER_STRENGTH,
    COUNTERED_BY_MAP,
    COMP_BLUEPRINTS,
    getCounterStrength,
    getCountersOf,
    getCountersFor,
    getVictimList,
    getTargetsOf,
    evaluateCompBlueprints
  };
})(window.RovDraft);
