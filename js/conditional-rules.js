// Conditional Win-Condition & Matchup Synergy Engine ("เล่นด้วยกันหรือเจอคู่แข่งแบบนี้ชนะ แต่ต้องเข้าเงื่อนไข!")
// Evaluates BOTH required conditions (✅), killer mitigation/counter-answers (🛡️), AND unmitigated plan-breaking enemy killers (❌) directly inside the Grandmaster AI!

window.RovDraft = window.RovDraft || {};

(function (ns) {
  function toHeroes(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (let i = 0; i < arr.length; i++) {
      const item = arr[i];
      if (!item) continue;
      if (typeof item === 'string') {
        const h = ns.HERO_MAP && ns.HERO_MAP[item];
        if (h) out.push(h);
      } else if (item.id) {
        out.push(item);
      }
    }
    return out;
  }

  function hasId(heroes, ids) {
    return heroes.some((h) => ids.includes(h.id));
  }
  function countIds(heroes, ids) {
    return heroes.filter((h) => ids.includes(h.id)).length;
  }
  function getKit(h) {
    return ns.HeroKits.getKit(h.id);
  }
  function getMech(h) {
    return ns.HeroKits.getKit(h.id).mech || {};
  }

  // Deep Pro Conditional Synergies & Conditional Matchup Rules
  const CONDITIONAL_RULES = [
    // ==================== CONDITIONAL SYNERGIES ====================
    {
      id: 'dolia_reset',
      ruleType: 'synergy',
      name: '🌊 Dolia Ult-Reset Engine',
      trigger: (my) => hasId(my, ['dolia']) && hasId(my, ['heino', 'tamyn', 'lorion', 'tulen', 'zata', 'billow', 'evita', 'aoi', 'yue', 'ybneth']),
      summary: (my) => {
        const partner = my.find((h) => ['heino', 'tamyn', 'lorion', 'tulen', 'zata', 'billow', 'evita', 'aoi', 'yue', 'ybneth'].includes(h.id));
        return `Dolia รีอัลติให้ ${partner?.name} ปล่อยคอมโบ 2 ชุดติด`;
      },
      conditions: [
        {
          label: 'ต้องมีแนวหน้าถึกค้ำจังหวะแรก (Tank ≥ 8) ไม่ให้ Dolia โดนล้วงก่อนรีอัลติ',
          check: (my) => my.some((h) => h.id !== 'dolia' && h.stats.tank >= 8)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวโถมล้วงแถวหลัง 2+ ตัว โดยทีมเรายังขาดแนวหน้าค้ำ',
          check: (my, en) => en.filter((h) => getMech(h).diveThreat).length >= 2 && !my.some((h) => h.stats.tank >= 8),
          mitigatedBy: (my) => my.some((h) => getMech(h).saveAlly || getMech(h).disengagePeel),
          mitigationLabel: 'มีตัวเซฟ/Peel (Zip, Annette, Thane, Lumburr) ช่วยกันล้วงแทนแนวหน้า'
        },
        {
          label: 'ศัตรูมี Max ตัดฮีล/ตามล้วง หรือตัวดักตัดจังหวะ Dolia (Aya, Riktor, Enzo)',
          check: (my, en) => hasId(en, ['max']) || (hasId(en, ['aya', 'riktor', 'enzo']) && en.some((h) => getMech(h).diveThreat || getMech(h).burst)),
          mitigatedBy: (my) => my.some((h) => h.id !== 'dolia' && (getMech(h).saveAlly || getMech(h).suppression)),
          mitigationLabel: 'มีตัวเซฟ (Zip/TeeMee/Rouie/Helen/Lumburr) หรือตัวล็อกตาย (Arum/Aleister/Omen) สวนจังหวะเข้าตัด Dolia'
        }
      ],
      metBonus: 30,
      partialBonus: 22,
      brokenPenalty: -2
    },
    {
      id: 'protect_hypercarry',
      ruleType: 'synergy',
      name: '👑 Protect the Hypercarry',
      trigger: (my) => hasId(my, ['capheny', 'laville', 'yorn', 'telannas', 'thorne', 'flowborn', 'slimz', 'celica']) && (my.length >= 2),
      summary: (my) => {
        const carry = my.find((h) => ['capheny', 'laville', 'yorn', 'telannas', 'thorne', 'flowborn', 'slimz', 'celica'].includes(h.id));
        return `ปั้น ${carry?.name} ยิงปิดเกมช่วงกลาง-เลทเกม`;
      },
      conditions: [
        {
          label: 'ต้องมีตัวเซฟ/Peel แครี่ (Zip, TeeMee, Thane, Lumburr, Annette, Dyadia, Baldum)',
          check: (my) => my.some((h) => getMech(h).saveAlly || getMech(h).disengagePeel)
        },
        {
          label: 'ต้องมีแทงก์/แนวหน้ายืนโซน (Tank ≥ 8 อย่างน้อย 1 ตัว)',
          check: (my) => my.some((h) => h.stats.tank >= 8)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมี Stuart (กัน AD 100%) หรือ Mina ยั่วยุปั่นแก้ทางแครี่ยิงรัว',
          check: (my, en) => hasId(en, ['stuart', 'mina']),
          mitigatedBy: (my) => my.some((h) => h.dmg === 'AP' || h.dmg === 'TRUE') && my.some((h) => getMech(h).hardCC || getMech(h).suppression),
          mitigationLabel: 'มีดาเมจ AP/True เสริม + Hard CC บังคับ Stuart/Mina หมดสกิลป้องกัน'
        },
        {
          label: 'ศัตรูมีตัวโถมแถวหลัง 2+ ตัว แต่ทีมเรายังขาดตัวเซฟ (Peel)',
          check: (my, en) => en.filter((h) => getMech(h).diveThreat).length >= 2 && !my.some((h) => getMech(h).saveAlly || getMech(h).disengagePeel)
        }
      ],
      metBonus: 24,
      partialBonus: 8,
      brokenPenalty: -18
    },
    {
      id: 'rouie_macro',
      ruleType: 'synergy',
      name: '🌀 Rouie Global Macro Warp',
      trigger: (my) => hasId(my, ['rouie']),
      summary: () => 'โยกเลนตีป้อม+วาร์ปเติมเลือดเต็ม คุมจังหวะทั้งแผนที่',
      conditions: [
        {
          label: 'ต้องมีตัวเคลียร์เวฟหรือแยกดันไว (เช่น Eland\'orr, Elsu, Edras, Goverra, Zata, Nakroth)',
          check: (my) => my.some((h) => h.id !== 'rouie' && (h.stats.push >= 8 || getMech(h).waveClear))
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวล็อกตาย/ฝังดินขวางวงวาร์ป (Arum, Aleister, Omen, Baldum)',
          check: (my, en) => hasId(en, ['arum', 'aleister', 'omen', 'baldum']),
          mitigatedBy: (my) => hasId(my, ['zip', 'chaugnar', 'annette', 'thane']) || my.filter((h) => getMech(h).longPoke).length >= 2,
          mitigationLabel: 'มีตัวเซฟ/ล้าง/ผลัก (Zip/Chaugnar/Annette/Thane) หรือคู่โป๊กไกลกดดันไม่ให้ศัตรูเข้าขวางวง'
        }
      ],
      metBonus: 25,
      partialBonus: 11,
      brokenPenalty: -15
    },
    {
      id: 'aya_juggernaut',
      ruleType: 'synergy',
      name: '🐿️ Aya Unkillable Frontline',
      trigger: (my) => hasId(my, ['aya']) && my.some((h) => h.id !== 'aya' && (h.stats.tank >= 7 || ['florentino', 'aoi', 'yan', 'tamyn', 'billow'].includes(h.id))),
      summary: (my) => {
        const host = my.find((h) => h.id !== 'aya' && (h.stats.tank >= 7 || ['florentino', 'aoi', 'yan', 'tamyn', 'billow'].includes(h.id)));
        return `Aya เกาะหัว ${host?.name} สร้างแนวหน้าเกราะหนาชนไฟต์ไม่ตาย`;
      },
      conditions: [
        {
          label: 'ต้องมีตัวดาเมจแถวหลังช่วยปิดสกอร์ (แครี่/เมจ) เพราะ Aya ไม่มีดาเมจเอง',
          check: (my) => my.some((h) => h.roles.includes('Marksman') || h.roles.includes('Mage'))
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวดาเมจจริงละลายเกราะ+เลือด (Hayate, Florentino, Lauriel, Maloch)',
          check: (my, en) => en.some((h) => getMech(h).trueTankMelt),
          mitigatedBy: (my) => (my.some((h) => getMech(h).diveThreat) && my.some((h) => getMech(h).burst)) || hasId(my, ['zip', 'dolia']),
          mitigationLabel: 'มีตัวโถมเบิร์สต์ปิดตัว True Shredder ก่อน หรือมี Zip/Dolia ช่วยยื้อจังหวะ'
        },
        {
          label: 'ศัตรูมี Max ตัดฮีล หรือตัวกดเบิร์สต์/ตัดแถวหลังแรงก่อน Aya เกราะทัน',
          check: (my, en) => hasId(en, ['max']) || countIds(en, ['billow', 'zata', 'elandorr', 'stuart', 'hayate', 'florentino']) >= 2,
          mitigatedBy: (my) => hasId(my, ['zip', 'arum', 'aleister', 'annette']),
          mitigationLabel: 'มีตัวเซฟหรือล็อกตาย (Zip/Arum/Aleister/Annette) สวนจังหวะเข้าตัด Aya'
        }
      ],
      metBonus: 24,
      partialBonus: 9,
      brokenPenalty: -16
    },
    {
      id: 'poke_siege_wall',
      ruleType: 'synergy',
      name: '🎯 Poke & High-Ground Siege',
      trigger: (my) => my.filter((h) => getMech(h).longPoke).length >= 2,
      summary: () => 'โป๊กตัดเลือดศัตรูก่อนเริ่มไฟต์ แล้วบีบตีป้อมทีละป้อม',
      conditions: [
        {
          label: 'ต้องมีตัว Disengage/กันโถมคอยค้ำ (Thane, Annette, Zip, Baldum, Toro, Y\'bneth)',
          check: (my) => my.some((h) => getMech(h).disengagePeel)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมี Dirak กางโล่ลบกระสุนโป๊กทุกสกิล!',
          check: (my, en) => hasId(en, ['dirak']),
          mitigatedBy: (my) => hasId(my, ['lorion', 'krixi', 'raz', 'dolia', 'ybneth', 'bijan', 'grakk', 'maloch']),
          mitigationLabel: 'มีสกิลที่ไม่ใช่โปรเจกไทล์หรือคอมโบเปิดข้าง (Lorion/Krixi/Y\'bneth/Bijan/Maloch) ทะลุโล่ Dirak'
        },
        {
          label: 'ศัตรูมีคอมพ์โถมข้ามแนวหน้า 2+ ตัว (Zata, Billow, Aoi, Bijan, Superman, Volkath)',
          check: (my, en) => countIds(en, ['zata', 'billow', 'aoi', 'bijan', 'superman', 'volkath', 'paine', 'nakroth']) >= 2,
          mitigatedBy: (my) => my.some((h) => getMech(h).disengagePeel) && my.some((h) => getMech(h).suppression),
          mitigationLabel: 'มีทั้ง Peel กันโถม + ตัวล็อกตาย (Arum/Aleister/Omen) ปิดตายตัวพุ่งข้ามแนวหน้า'
        }
      ],
      metBonus: 22,
      partialBonus: 7,
      brokenPenalty: -18
    },
    {
      id: 'heavy_cc_wombo',
      ruleType: 'synergy',
      name: '⛓️ Heavy CC Wombo-Combo',
      trigger: (my) => my.filter((h) => h.stats.cc >= 8).length >= 2,
      summary: () => 'รวบ CC ต่อเนื่องปิดตายทีมไฟต์หน้ามังกร/ดาร์กสเลเยอร์',
      conditions: [
        {
          label: 'ต้องมีดาเมจเบิร์สต์/DPS ตามปิดงานให้ทันในจังหวะสตั๊น',
          check: (my) => my.some((h) => h.roles.includes('Marksman') || h.tags.includes('burst') || h.tags.includes('dps'))
        }
      ],
      killers: [
        {
          label: 'ศัตรูมี Chaugnar ล้าง CC ยกทีม! (ทำลายแผนสตั๊นหนัก)',
          check: (my, en) => hasId(en, ['chaugnar']),
          mitigatedBy: (my) => my.some((h) => getMech(h).suppression || getMech(h).knockup) && (hasId(my, ['dolia', 'baldum']) || my.filter((h) => getMech(h).knockup).length >= 2),
          mitigationLabel: 'มีสกิลล็อกตาย/ฝังดิน/งัดลอยหลายชุด + Dolia ล่อล้าง CC แล้วซ้ำชุดสอง'
        },
        {
          label: 'ศัตรูมีตัวกันสถานะ CC 2+ ตัว (Toro, Laville, Rourke, Kil\'Groth, Zanis)',
          check: (my, en) => en.filter((h) => getMech(h).ccImmune).length >= 2,
          mitigatedBy: (my) => my.some((h) => getMech(h).suppression) || hasId(my, ['dolia', 'baldum']),
          mitigationLabel: 'มีตัวล็อกตายทะลุกันสถานะ (Arum/Aleister/Omen/Baldum) หรือ Dolia รีอัลติซ้ำ'
        }
      ],
      metBonus: 20,
      partialBonus: 8,
      brokenPenalty: -19
    },
    {
      id: 'dive_reset_snowball',
      ruleType: 'synergy',
      name: '⚡ Dive & Reset Assassination',
      trigger: (my) => my.filter((h) => getMech(h).diveThreat).length >= 2,
      summary: () => 'โถมล้วงปิดแถวหลังไวและสโนว์บอลปิดเกมก่อนเลท',
      conditions: [
        {
          label: 'ต้องมีตัวเปิดทางหรือสร้างดาเมจชุดแรกเพื่อให้รีเซ็ตติด',
          check: (my) => my.some((h) => h.stats.early >= 8 || h.stats.teamfight >= 9)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวล็อกตายดับเครื่อง (Arum, Aleister, Omen) — ได้ผลดีเมื่อตัวโถมเรามีแค่ 1-2 ตัว',
          check: (my, en) => en.some((h) => getMech(h).suppression) && my.filter((h) => getMech(h).diveThreat).length <= 2,
          mitigatedBy: (my) => hasId(my, ['zip', 'rouie', 'chaugnar', 'baldum', 'thane', 'lorion', 'grakk', 'annette', 'elsu', 'yue', 'iggy', 'heino']),
          mitigationLabel: 'มีตัวเซฟ/ล้าง/ขัดอัลติล็อก (Zip/Chaugnar/Thane/Grakk/Lorion) หรือโป๊กไกลจัด (Elsu/Yue/Iggy/Heino) กดเลือดตัวล็อกก่อนเข้า'
        },
        {
          label: 'ศัตรูมีตัวกันโถมหมู่/เซฟแถวหลัง (Zip, Annette, Baldum, Thane)',
          check: (my, en) => hasId(en, ['zip', 'annette', 'baldum', 'thane']),
          mitigatedBy: (my) => hasId(my, ['dolia', 'lorion', 'maloch', 'ybneth', 'chaugnar']),
          mitigationLabel: 'มีคอมโบแยกโซน/รีอัลติ/ล้าง CC (Dolia/Lorion/Maloch/Y\'bneth/Chaugnar) ทะลุแนวกันโถม'
        }
      ],
      metBonus: 21,
      partialBonus: 7,
      brokenPenalty: -17
    },
    {
      id: 'sustain_drain_brawl',
      ruleType: 'synergy',
      name: '💚 Sustain Drain-Tank Brawl',
      trigger: (my) => my.filter((h) => getMech(h).sustainDrain).length >= 2 && my.some((h) => h.stats.tank >= 7),
      summary: () => 'ไฟต์ยื้อดูดเลือด-ฮีลเด้งกลับจนศัตรูหมดสกิลก่อน',
      conditions: [
        {
          label: 'ต้องมีดาเมจต่อเนื่องทั้ง AD+AP ไม่ให้ศัตรูออกเกราะเดียวแก้จบ',
          check: (my) => my.some((h) => h.dmg === 'AD' || h.dmg === 'TRUE') && my.some((h) => h.dmg === 'AP' || h.dmg === 'HYBRID')
        }
      ],
      killers: [
        {
          label: 'ศัตรูมี Max ตัดฮีลติดตัว หรือ True Damage Shredder (Hayate, Florentino, Lauriel) 2+ ตัว',
          check: (my, en) => hasId(en, ['max']) || en.filter((h) => getMech(h).trueTankMelt).length >= 2,
          mitigatedBy: (my) => hasId(my, ['zip', 'teemee', 'xeniel', 'arum', 'aleister', 'baldum']),
          mitigationLabel: 'มีตัวเซฟชีวิต/ชุบ/ล็อกตาย (Zip/TeeMee/Xeniel/Arum/Aleister) ยื้อไฟต์และปิดตัวตัดฮีลก่อน'
        }
      ],
      metBonus: 19,
      partialBonus: 6,
      brokenPenalty: -15
    },
    {
      id: 'stealth_ambush',
      ruleType: 'matchup',
      name: '👁️ Stealth Ambush vs Vision',
      trigger: (my) => my.some((h) => getMech(h).stealthDive),
      summary: () => 'หายตัวลอบเก็บตัวสำคัญของศัตรูก่อนเริ่มไฟต์ 5v5 เมื่อศัตรูขาดตัวเปิดวิชั่น',
      conditions: [
        {
          label: 'ต้องมีแนวหน้าหรือตัวป่วนดึงความสนใจให้ศัตรูแตกขบวน',
          check: (my) => my.some((h) => h.stats.tank >= 7 || getMech(h).hardEngage)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวเปิดวิชั่นส่องหายตัว (Elsu, Ilumia, Lindis, Krizzix, Max)',
          check: (my, en) => en.some((h) => getMech(h).stealthReveal),
          mitigatedBy: (my) => my.filter((h) => h.stats.teamfight >= 9).length >= 2 && my.some((h) => getMech(h).hardCC),
          mitigationLabel: 'มีแกนทีมไฟต์ใหญ่ + Hard CC 2+ ตัว เปิดฉากชุลมุนให้ตัวหายตัวอ้อมเก็บแถวหลังในไฟต์'
        }
      ],
      metBonus: 17,
      partialBonus: 5,
      brokenPenalty: -14
    },
    {
      id: 'gold_accel_snowball',
      ruleType: 'synergy',
      name: '💰 Economy Acceleration (TeeMee / Dyadia)',
      trigger: (my) => hasId(my, ['teemee', 'dyadia']),
      summary: () => 'เร่งเงินทิ้งห่างไอเทม 1 ชิ้นเต็มช่วงนาทีที่ 8–12',
      conditions: [
        {
          label: 'ต้องจับคู่กับตัวที่สเกลตามไอเทมแรงจัด (แครี่หรือป่าไฮเปอร์แครี่)',
          check: (my) => my.some((h) => getMech(h).hyperScale || h.stats.late >= 9)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีคอมพ์บุกป่าต้นเกมหนัก 2+ ตัว (Valhein, Ryoma, Arum, Eland\'orr, Biron)',
          check: (my, en) => en.filter((h) => h.stats.early >= 9).length >= 2,
          mitigatedBy: (my) => my.some((h) => getMech(h).waveClear && h.stats.early >= 8) || hasId(my, ['arum', 'thane', 'biron', 'ryoma', 'dolia']),
          mitigationLabel: 'มีตัวคุมต้นเกม/เคลียร์เวฟไว (Arum/Thane/Biron/Ryoma/Dolia) รับแรงบุกป่าต้นเกมได้'
        }
      ],
      metBonus: 20,
      partialBonus: 8,
      brokenPenalty: -12
    },
    {
      id: 'global_dive_chain',
      ruleType: 'synergy',
      name: '🚀 Global Dive & Cross-Map Pick',
      trigger: (my) => hasId(my, ['bijan', 'xeniel', 'max']) && my.some((h) => h.id !== 'max' && getMech(h).diveThreat),
      summary: () => 'เปิดฉากข้ามแผนที่ซ้อนจังหวะล้วง 2-3 จุดพร้อมกัน บังคับศัตรูห้ามแยกเลน',
      conditions: [
        {
          label: 'ต้องมีตัวคุมเลน/เคลียร์เวฟปลอดภัยระหว่างรอจังหวะเปิดข้ามแมพ',
          check: (my) => my.some((h) => getMech(h).waveClear || h.stats.push >= 8)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวตัดจังหวะโถม/เซฟเพื่อน หรือตัวละลายประชิด (Annette, Baldum, Zip, Florentino, Hayate)',
          check: (my, en) => hasId(en, ['annette', 'baldum', 'zip', 'florentino', 'hayate']),
          mitigatedBy: (my) => hasId(my, ['chaugnar', 'dolia']) || my.filter((h) => getMech(h).diveThreat).length >= 2,
          mitigationLabel: 'มีตัวล้าง CC หรือโถมซ้อนหลายมุมให้ศัตรูเซฟไม่ทัน'
        }
      ],
      metBonus: 13,
      partialBonus: 5,
      brokenPenalty: -14
    },
    {
      id: 'split_4_1_macro',
      ruleType: 'synergy',
      name: '🧭 4-1 Split-Push Pressure',
      trigger: (my) => hasId(my, ['omen', 'airi', 'edras', 'kilgroth', 'taara', 'nakroth']) && my.length >= 3,
      summary: () => 'เล่นแผน 4-1 แยกดันบีบป้อมข้างพร้อมคุมจังหวะไม่ให้ทีมหลักโดนเปิดฟรี',
      conditions: [
        {
          label: 'กลุ่ม 4 คนต้องมีตัวเคลียร์เวฟ + กันโถม (Waveclear + Disengage/Peel)',
          check: (my) => my.some((h) => getMech(h).waveClear) && my.some((h) => getMech(h).disengagePeel || getMech(h).peel)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวเปิดจับตายข้ามแมพ/หายตัว (Bijan, Krizzix, Grakk) บังคับไฟต์ 5v4',
          check: (my, en) => hasId(en, ['bijan', 'krizzix', 'grakk']),
          mitigatedBy: (my) => hasId(my, ['rouie', 'xeniel', 'zip', 'chaugnar']),
          mitigationLabel: 'มี Rouie/Xeniel วาร์ปเติม 5v5 ทันที หรือ Zip/Chaugnar พาทีมหนีเปิดวง'
        }
      ],
      metBonus: 17,
      partialBonus: 6,
      brokenPenalty: -13
    },
    {
      id: 'early_invade_tempo',
      ruleType: 'synergy',
      name: '🔥 Early Invade & Tower Tempo',
      trigger: (my) => my.filter((h) => getMech(h).earlyInvade).length >= 2,
      summary: () => 'บุกป่าและกดป้อมตั้งแต่ 0–6 นาที ปิดพื้นที่ฟาร์มศัตรูก่อนเลทเกม',
      conditions: [
        {
          label: 'ต้องมีตัวตีป้อม/ออบเจ็กต์ไว (Push ≥ 8 หรือ Tower Siege) เพื่อแปลงความได้เปรียบเป็นป้อม',
          check: (my) => my.some((h) => h.stats.push >= 8 || getMech(h).towerSiege || getMech(h).objectiveShred)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีเมจกันบ้านเคลียร์ครีปไวมาก (Dirak, Goverra, Kahlii, Iggy) ยื้อเกมถึงเลท',
          check: (my, en) => hasId(en, ['dirak', 'goverra', 'kahlii', 'iggy']),
          mitigatedBy: (my) => hasId(my, ['omega', 'rouie', 'zip', 'fennik', 'rourke']),
          mitigationLabel: 'มีตัวสตั๊นป้อม/โถมป้อม (Omega/Rourke/Fennik/Zip/Rouie) ปิดป้อมก่อนกันบ้านทัน'
        }
      ],
      metBonus: 17,
      partialBonus: 6,
      brokenPenalty: -12
    },
    {
      id: 'magic_armor_bypass',
      ruleType: 'synergy',
      name: '✨ Mixed AP/True Armor Bypass',
      trigger: (my) => my.filter((h) => h.dmg === 'AP' || h.dmg === 'HYBRID').length >= 2 && hasId(my, ['erin', 'lauriel', 'boltbaron', 'raz', 'flowborn', 'keera', 'paine']),
      summary: () => 'ดาเมจเวทผสมหนักเจาะเกราะกายภาพของแนวหน้าศัตรูได้ทะลุ',
      conditions: [
        {
          label: 'ต้องมีตัวตีป้อม/ออบเจ็กต์สาย AD หรือ TRUE อย่างน้อย 1 ตัว ไม่ให้ศัตรูออกกันเวทล้วนแก้จบ',
          check: (my) => my.some((h) => (h.dmg === 'AD' || h.dmg === 'TRUE') && h.stats.push >= 7)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีแทงก์/ตัวฟื้นเลือดที่ซ้อนกันเวทได้ทั้งทีมโดยทีมเราขาดดาเมจกายภาพ/จริง',
          check: (my, en) => en.filter((h) => h.stats.tank >= 8).length >= 2 && !my.some((h) => h.dmg === 'AD' || h.dmg === 'TRUE')
        }
      ],
      metBonus: 16,
      partialBonus: 5,
      brokenPenalty: -13
    },
    {
      id: 'astrid_sinestrea_reset_engine',
      ruleType: 'synergy',
      name: '⚔️ Astrid / Sinestrea / Ta\'myn Dive-Reset Engine',
      trigger: (my) => hasId(my, ['astrid', 'sinestrea', 'tamyn']) && my.length >= 2 && my.some((h) => ['ybneth', 'toro', 'lorion', 'liliana', 'zata', 'billow', 'dolia', 'chaugnar'].includes(h.id)),
      summary: () => 'แกนโถมอมตะ+รีเซ็ตไฟต์ระดับโปร RPL/GCS 2026 เปิดไฟต์แล้วพลิกสวนทั้งทีม',
      conditions: [
        {
          label: 'ต้องมีแนวหน้าหรือตัวคุมโซนซ้อนจังหวะ (Tank ≥ 8 หรือ Hard CC วงกว้าง)',
          check: (my) => my.some((h) => h.stats.tank >= 8 || getMech(h).aoeEngage)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวตัดจังหวะ/กันโถมซ้อน 2+ ตัว (Baldum, Annette, Zip, Omen)',
          check: (my, en) => countIds(en, ['baldum', 'annette', 'zip', 'omen', 'thane']) >= 2,
          mitigatedBy: (my) => hasId(my, ['chaugnar', 'dolia', 'marja']) || my.some((h) => getMech(h).longPoke),
          mitigationLabel: 'มี Chaugnar ล้าง CC หรือตัวตอดไกลบีบสกิลกันโถมศัตรูก่อนเปิด'
        }
      ],
      metBonus: 19,
      partialBonus: 8,
      brokenPenalty: -11
    },
    {
      id: 'chaugnar_cleanse_wall',
      ruleType: 'synergy',
      name: '🌊 Chaugnar Anti-CC Cleanse Wall',
      trigger: (my, en) => hasId(my, ['chaugnar']) && en.filter((h) => h.stats.cc >= 8).length >= 2,
      summary: () => 'Chaugnar ล้างสตั๊น-สโลว์ทั้งทีม แก้ทางคอมพ์รวบไฟต์ CC หนัก (สูตร Blue WR 64.7% RPL 2026)',
      conditions: [
        {
          label: 'ต้องมีแครี่/ตัวจ่ายดาเมจต่อเนื่องที่ได้เดินยิงฟรีหลังล้าง CC (Capheny, Flowborn, Hayate, Violet, Eland\'orr)',
          check: (my) => my.some((h) => h.roles.includes('Marksman') || h.tags.includes('dps'))
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีดาเมจจริงละลายแทงก์ 2+ ตัว (Maloch, Hayate, Florentino, Lauriel)',
          check: (my, en) => en.filter((h) => getMech(h).trueTankMelt).length >= 2,
          mitigatedBy: (my) => hasId(my, ['rouie', 'lorion', 'iggy', 'liliana']) || my.some((h) => getMech(h).diveThreat),
          mitigationLabel: 'มีตัวโถมหรือโป๊กกดดันแนวหลังศัตรู ไม่ให้ยืนตีฟรี'
        }
      ],
      metBonus: 20,
      partialBonus: 9,
      brokenPenalty: -10
    },

    // ==================== CONDITIONAL MATCHUPS ====================
    {
      id: 'matchup_dive_vs_immobile',
      ruleType: 'matchup',
      name: '🗡️ Matchup: Dive Punish Immobile Backline',
      trigger: (my, en) => en.length >= 1 &&
        (my.filter((h) => getMech(h).diveThreat).length >= 2 || my.some((h) => getMech(h).diveThreat && getMech(h).resetSnowball)) &&
        en.some((e) => (e.roles.includes('Marksman') || e.roles.includes('Mage')) && e.stats.mobility <= 5),
      summary: (my, en) => {
        const target = en.find((e) => (e.roles.includes('Marksman') || e.roles.includes('Mage')) && e.stats.mobility <= 5);
        return `เจาะจุดอ่อน ${target?.name || 'แถวหลังไร้หนี'} ที่เคลื่อนที่ช้าด้วยการโถมล้วงต่อเนื่อง`;
      },
      conditions: [
        {
          label: 'ต้องมีตัวเปิดทางหรือ CC แถวหน้าให้ตัวล้วงเข้าถึงตัวเป้าหมายได้',
          check: (my) => my.some((h) => getMech(h).hardEngage || getMech(h).hardCC)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวล็อกตาย/กันโถมคุ้มกันตัวช้า (Arum, Aleister, Omen, Annette, Baldum, Zip)',
          check: (my, en) => en.some((e) => getMech(e).suppression) || hasId(en, ['annette', 'baldum', 'zip']),
          mitigatedBy: (my) => hasId(my, ['chaugnar', 'zip', 'rouie', 'dolia']) || my.some((h) => getMech(h).ccImmune),
          mitigationLabel: 'มีตัวล้าง CC/กันสถานะ หรือ Dolia/Zip ช่วยให้ตัวล้วงผ่านด่านกันโถมได้'
        }
      ],
      metBonus: 16,
      partialBonus: 6,
      brokenPenalty: -12
    },
    {
      id: 'matchup_shred_vs_tankline',
      ruleType: 'matchup',
      name: '⚔️ Matchup: True-Shred vs Heavy Tankline',
      trigger: (my, en) => en.filter((e) => e.stats.tank >= 8).length >= 2 && my.some((h) => getMech(h).trueTankMelt),
      summary: () => 'ศัตรูจัดแนวหน้าแทงก์หนา 2+ ตัว — คอมพ์ True/Tank-Shred ฝั่งเราได้เปรียบไฟต์ยาวขาดลอย',
      conditions: [
        {
          label: 'ต้องมีแนวหน้าหรือตัว Peel คุ้มกันตัวละลายแทงก์ (Tank ≥ 7 หรือ Save/Peel)',
          check: (my) => my.some((h) => h.stats.tank >= 7 || getMech(h).saveAlly || getMech(h).disengagePeel)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวล็อกตาย+เบิร์สต์ปิดตัวละลายแทงก์ก่อนยิงครบชุด (Aleister, Arum, Veera)',
          check: (my, en) => hasId(en, ['aleister', 'arum', 'veera']) && en.some((e) => getMech(e).burst),
          mitigatedBy: (my) => hasId(my, ['zip', 'chaugnar', 'teemee', 'lumburr']) || my.some((h) => getMech(h).ccImmune),
          mitigationLabel: 'มีตัวเซฟ/ล้าง CC/กันสถานะ ปกป้องตัวละลายแทงก์จนปาดแนวหน้าศัตรูหมด'
        }
      ],
      metBonus: 18,
      partialBonus: 7,
      brokenPenalty: -12
    },
    {
      id: 'matchup_sustain_vs_low_antiheal',
      ruleType: 'matchup',
      name: '🩸 Matchup: Sustain Comp vs No Anti-Heal',
      trigger: (my, en) => en.length >= 2 && my.filter((h) => getMech(h).sustainDrain).length >= 2 && !hasId(en, ['max']),
      summary: () => 'ศัตรูขาด Max ตัดฮีลติดตัว — ทีมดูดเลือด/ฮีลฝั่งเราชนะการเทรดไฟต์ยืดเยื้อ',
      conditions: [
        {
          label: 'ต้องมีแนวหน้ายืนรับดาเมจชุดแรกให้ตัวฮีล/ดูดเลือดทำงานทัน',
          check: (my) => my.some((h) => h.stats.tank >= 7)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวเบิร์สต์หรือ True Shred 2+ ตัว ปิดงานไวเกินกว่าจะฮีลทัน',
          check: (my, en) => en.filter((e) => getMech(e).trueTankMelt).length >= 2 || en.filter((e) => getMech(e).burst).length >= 3,
          mitigatedBy: (my) => hasId(my, ['zip', 'teemee', 'xeniel', 'helen', 'dolia']),
          mitigationLabel: 'มีตัวเซฟ/ฮีลซ้อน (Zip/TeeMee/Xeniel/Helen/Dolia) รับเบิร์สต์ชุดแรกได้'
        }
      ],
      metBonus: 15,
      partialBonus: 5,
      brokenPenalty: -11
    },
    {
      id: 'matchup_channel_vs_low_interrupt',
      ruleType: 'matchup',
      name: '📡 Matchup: Zone/Channel Carry Free-Fire',
      trigger: (my, en) => en.length >= 2 && hasId(my, ['natalya', 'diaochan', 'kahlii', 'grakk', 'gildur', 'yorn', 'celica']),
      summary: (my) => {
        const carry = my.find((h) => ['natalya', 'diaochan', 'kahlii', 'grakk', 'gildur', 'yorn', 'celica'].includes(h.id));
        return `${carry?.name} ยืนร่ายสกิล/ตั้งป้อมฟรีเมื่อศัตรูขาดตัวขัดจังหวะระยะไกล`;
      },
      conditions: [
        {
          label: 'ต้องมีแนวหน้าถึกค้ำระยะ (Tank ≥ 8) กันศัตรูเดินเข้าประชิดตัวร่าย',
          check: (my) => my.some((h) => h.stats.tank >= 8)
        }
      ],
      killers: [
        {
          label: 'ศัตรูมีตัวผลัก/ดึง/ขัดจังหวะระยะไกล (Superman, Raz, Grakk, Baldum, Bijan, Annette)',
          check: (my, en) => hasId(en, ['superman', 'raz', 'grakk', 'baldum', 'bijan', 'annette']),
          mitigatedBy: (my) => hasId(my, ['chaugnar', 'zip', 'dirak']) || my.some((h) => getKit(h).cc?.suppress),
          mitigationLabel: 'มี Chaugnar/Zip/Dirak หรือตัวล็อกตายคอยกันแนวหน้าไม่ให้ศัตรูเข้ามาขัดร่าย'
        }
      ],
      metBonus: 14,
      partialBonus: 5,
      brokenPenalty: -11
    }
  ];

  // Evaluate all triggered Conditional Win-Condition & Matchup Rules for a team vs enemy
  function evaluateConditions(myInput, enemyInput) {
    const myHeroes = toHeroes(myInput);
    const enemyHeroes = toHeroes(enemyInput);
    let netScore = 0;
    const activePlans = [];

    for (let i = 0; i < CONDITIONAL_RULES.length; i++) {
      const rule = CONDITIONAL_RULES[i];
      if (!rule.trigger(myHeroes, enemyHeroes)) continue;

      const condResults = rule.conditions.map((c) => ({
        label: c.label,
        met: Boolean(c.check(myHeroes, enemyHeroes))
      }));

      const rawKillers = rule.killers.map((k) => {
        const triggered = Boolean(k.check(myHeroes, enemyHeroes));
        const mitigated = triggered && typeof k.mitigatedBy === 'function'
          ? Boolean(k.mitigatedBy(myHeroes, enemyHeroes))
          : false;
        return {
          label: k.label,
          triggered,
          mitigated,
          mitigationLabel: k.mitigationLabel || ''
        };
      });

      const unmitigatedKillers = rawKillers.filter((k) => k.triggered && !k.mitigated);
      const mitigatedKillers = rawKillers.filter((k) => k.triggered && k.mitigated);

      for (let m = 0; m < mitigatedKillers.length; m++) {
        const mk = mitigatedKillers[m];
        condResults.push({
          label: `🛡️ แก้เกมแล้ว: ${mk.mitigationLabel || mk.label}`,
          met: true
        });
      }

      const allMet = condResults.every((c) => c.met);

      let status = 'PARTIAL';
      let delta = rule.partialBonus;
      const isMitigated = unmitigatedKillers.length === 0 && mitigatedKillers.length > 0;

      if (unmitigatedKillers.length > 0) {
        status = 'BROKEN';
        delta = rule.brokenPenalty;
      } else if (isMitigated) {
        // Preserve UI/CSS contract: status MUST remain 'PARTIAL' with delta >= 0
        status = 'PARTIAL';
        delta = allMet
          ? Math.max(4, Math.round(rule.partialBonus * 0.85))
          : Math.max(1, Math.round(rule.partialBonus * 0.35));
      } else if (allMet) {
        status = 'MET';
        delta = rule.metBonus;
      }

      netScore += delta;
      activePlans.push({
        id: rule.id,
        ruleType: rule.ruleType || 'synergy',
        name: rule.name,
        summary: rule.summary(myHeroes, enemyHeroes),
        status, // 'MET' | 'PARTIAL' | 'BROKEN'
        delta,
        mitigated: isMitigated,
        mitigations: mitigatedKillers.map((k) => ({
          killerLabel: k.label,
          mitigationLabel: k.mitigationLabel
        })),
        conditions: condResults,
        killers: unmitigatedKillers.map((k) => ({ label: k.label, triggered: true }))
      });
    }

    return { netScore, activePlans };
  }

  ns.ConditionalRules = {
    CONDITIONAL_RULES,
    evaluateConditions
  };
})(window.RovDraft);
