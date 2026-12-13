// 1920x1080 Broadcast-Grade RoV Draft Summary PNG Exporter (Zero CORS issues!)

window.RovDraft = window.RovDraft || {};

(function (ns) {
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function exportDraftPNG(engine) {
    const W = 1920;
    const H = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    const g = engine.currentGame;
    const blueTeam = engine.getSideTeam('blue');
    const redTeam = engine.getSideTeam('red');
    const blueLabel = engine.getSideLabel ? engine.getSideLabel('blue') : 'Blue Side';
    const redLabel = engine.getSideLabel ? engine.getSideLabel('red') : 'Red Side';
    const comp = ns.AIAdvisor.compareDrafts(g.picks.blue, g.picks.red, engine.metaProfile);
    const tInfo = ns.ProStats.TOURNAMENTS[engine.metaProfile] || ns.ProStats.TOURNAMENTS.COMBINED;

    // 1. Background
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#071122');
    bg.addColorStop(0.5, '#0b0f1a');
    bg.addColorStop(1, '#1d0914');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial team glows
    const bGlow = ctx.createRadialGradient(260, 420, 40, 260, 420, 620);
    bGlow.addColorStop(0, 'rgba(0, 210, 255, 0.18)');
    bGlow.addColorStop(1, 'rgba(0, 210, 255, 0)');
    ctx.fillStyle = bGlow;
    ctx.fillRect(0, 0, W, H);

    const rGlow = ctx.createRadialGradient(W - 260, 420, 40, W - 260, 420, 620);
    rGlow.addColorStop(0, 'rgba(255, 46, 85, 0.18)');
    rGlow.addColorStop(1, 'rgba(255, 46, 85, 0)');
    ctx.fillStyle = rGlow;
    ctx.fillRect(0, 0, W, H);

    // Subtle tech grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // 2. Top Championship Header
    ctx.fillStyle = 'rgba(13, 19, 34, 0.92)';
    ctx.fillRect(0, 0, W, 138);
    ctx.fillStyle = '#00d2ff';
    ctx.fillRect(0, 136, W / 2 - 140, 3);
    ctx.fillStyle = '#ff2e55';
    ctx.fillRect(W / 2 + 140, 136, W / 2 - 140, 3);
    ctx.fillStyle = '#f5b841';
    ctx.fillRect(W / 2 - 140, 135, 280, 4);

    // Blue Team Header
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00d2ff';
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillText('FIRST PICK', 64, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Segoe UI", sans-serif';
    ctx.fillText(blueLabel, 64, 98);

    // Red Team Header
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff2e55';
    ctx.font = '700 20px "Segoe UI", sans-serif';
    ctx.fillText('COUNTER PICK', W - 64, 46);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 44px "Segoe UI", sans-serif';
    ctx.fillText(redLabel, W - 64, 98);

    // Center Score & Game Badge
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5b841';
    ctx.font = '800 20px "Segoe UI", sans-serif';
    const bpLabel = engine.isGame7Reset() ? 'GAME 7 • ALL UNLOCKED' : (engine.globalBP ? `GLOBAL BP • ${engine.seriesFormat}` : engine.seriesFormat);
    ctx.fillText(`ROV DRAFT PRO  •  ${tInfo.short}  •  GAME ${engine.currentGameIndex + 1}  •  ${bpLabel}`, W / 2, 42);

    ctx.font = '900 56px "Segoe UI", sans-serif';
    ctx.fillStyle = '#00d2ff';
    ctx.fillText(String(blueTeam.score), W / 2 - 74, 108);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 34px "Segoe UI", sans-serif';
    ctx.fillText('VS', W / 2, 102);
    ctx.font = '900 56px "Segoe UI", sans-serif';
    ctx.fillStyle = '#ff2e55';
    ctx.fillText(String(redTeam.score), W / 2 + 74, 108);

    // 3. Bans Row
    const banY = 166;
    const banSize = 82;
    const banGap = 14;
    const banCount = engine.getBanCount();

    function drawBans(side, startX) {
      ctx.textAlign = side === 'blue' ? 'left' : 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 16px "Segoe UI", sans-serif';
      ctx.fillText('BANNED HEROES', side === 'blue' ? startX : startX + banCount * (banSize + banGap) - banGap, banY - 8);

      g.bans[side].forEach((heroId, i) => {
        const bx = startX + i * (banSize + banGap);
        const hero = heroId ? ns.HERO_MAP[heroId] : null;
        roundRect(ctx, bx, banY, banSize, banSize, 12);
        if (hero) {
          const gr = ctx.createLinearGradient(bx, banY, bx + banSize, banY + banSize);
          gr.addColorStop(0, hero.palette[0]);
          gr.addColorStop(1, hero.palette[1]);
          ctx.fillStyle = gr;
          ctx.fill();
          ctx.fillStyle = 'rgba(10, 14, 24, 0.55)';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.05)';
          ctx.fill();
        }
        ctx.strokeStyle = hero ? 'rgba(255, 69, 96, 0.7)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Diagonal ban slash
        if (hero) {
          ctx.strokeStyle = 'rgba(255, 46, 85, 0.85)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(bx + 12, banY + banSize - 12);
          ctx.lineTo(bx + banSize - 12, banY + 12);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.font = '700 13px "Segoe UI", sans-serif';
          ctx.fillText(hero.name.slice(0, 11), bx + banSize / 2, banY + banSize - 10);
        }
      });
    }

    drawBans('blue', 64);
    const redBansWidth = banCount * (banSize + banGap) - banGap;
    drawBans('red', W - 64 - redBansWidth);

    // 4. Picks Columns (Left: Blue, Right: Red)
    const pickStartY = 282;
    const cardW = 540;
    const cardH = 128;
    const cardGap = 16;

    function drawPicks(side, x) {
      const accent = side === 'blue' ? '#00d2ff' : '#ff2e55';
      g.picks[side].forEach((heroId, i) => {
        const y = pickStartY + i * (cardH + cardGap);
        const hero = heroId ? ns.HERO_MAP[heroId] : null;
        const laneId = g.lanes[side][i];
        const laneInfo = laneId ? ns.LANES[laneId] : null;

        roundRect(ctx, x, y, cardW, cardH, 16);
        if (hero) {
          const gr = ctx.createLinearGradient(x, y, x + cardW, y);
          gr.addColorStop(0, side === 'blue' ? hero.palette[0] : '#111827');
          gr.addColorStop(0.5, hero.palette[1]);
          gr.addColorStop(1, side === 'blue' ? '#111827' : hero.palette[0]);
          ctx.fillStyle = gr;
          ctx.fill();
          ctx.fillStyle = 'rgba(8, 12, 22, 0.56)';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          ctx.fill();
        }

        ctx.strokeStyle = hero ? accent : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Side stripe
        ctx.fillStyle = accent;
        roundRect(ctx, side === 'blue' ? x : x + cardW - 8, y + 12, 8, cardH - 24, 4);
        ctx.fill();

        if (!hero) {
          ctx.textAlign = 'center';
          ctx.fillStyle = '#475569';
          ctx.font = '700 22px "Segoe UI", sans-serif';
          ctx.fillText(`PICK ${i + 1}`, x + cardW / 2, y + 72);
          return;
        }

        // Hero badge avatar box
        const avSize = 86;
        const avX = side === 'blue' ? x + 26 : x + cardW - 26 - avSize;
        const avY = y + (cardH - avSize) / 2;
        roundRect(ctx, avX, avY, avSize, avSize, 14);
        const avGr = ctx.createLinearGradient(avX, avY, avX + avSize, avY + avSize);
        avGr.addColorStop(0, hero.palette[0]);
        avGr.addColorStop(1, hero.palette[1]);
        ctx.fillStyle = avGr;
        ctx.fill();
        ctx.strokeStyle = hero.palette[2];
        ctx.lineWidth = 2;
        ctx.stroke();

        const initials = hero.name.replace(/[^A-Za-z0-9 ]/g, '').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = '900 32px "Segoe UI", sans-serif';
        ctx.fillText(initials, avX + avSize / 2, avY + 54);

        // Text info
        const txtX = side === 'blue' ? avX + avSize + 24 : avX - 24;
        ctx.textAlign = side === 'blue' ? 'left' : 'right';
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 30px "Segoe UI", sans-serif';
        ctx.fillText(hero.name, txtX, y + 52);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 18px "Segoe UI", sans-serif';
        const kitBadge = ns.HeroKits ? ns.HeroKits.getKit(hero.id).badge : hero.roles[0];
        const sub = `${kitBadge}  •  ${hero.roles[0]}  •  ${hero.dmg}`;
        ctx.fillText(sub, txtX, y + 84);

        if (laneInfo) {
          ctx.fillStyle = laneInfo.color;
          ctx.font = '800 16px "Segoe UI", sans-serif';
          ctx.fillText(`${laneInfo.short} — ${laneInfo.th}`, txtX, y + 110);
        }
      });
    }

    drawPicks('blue', 64);
    drawPicks('red', W - 64 - cardW);

    // 5. Center Draft Analytics Panel
    const cx = 640;
    const cw = W - 1280; // 640px
    const cy = 282;
    const ch = 5 * cardH + 4 * cardGap;

    roundRect(ctx, cx, cy, cw, ch, 20);
    ctx.fillStyle = 'rgba(13, 20, 36, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245, 184, 65, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5b841';
    ctx.font = '800 22px "Segoe UI", sans-serif';
    ctx.fillText(`GRANDMASTER DRAFT ANALYTICS  (${comp.blue.compScore} vs ${comp.red.compScore})`, W / 2, cy + 44);

    // Win Probability Bar
    const barX = cx + 40;
    const barW = cw - 80;
    const barY = cy + 72;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#00d2ff';
    ctx.font = '800 22px "Segoe UI", sans-serif';
    ctx.fillText(`${comp.blueProb}%`, barX, barY);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 15px "Segoe UI", sans-serif';
    ctx.fillText('DRAFT ADVANTAGE', W / 2, barY - 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ff2e55';
    ctx.font = '800 22px "Segoe UI", sans-serif';
    ctx.fillText(`${comp.redProb}%`, barX + barW, barY);

    roundRect(ctx, barX, barY + 12, barW, 18, 9);
    ctx.fillStyle = '#ff2e55';
    ctx.fill();
    roundRect(ctx, barX, barY + 12, barW * (comp.blueProb / 100), 18, 9);
    ctx.fillStyle = '#00d2ff';
    ctx.fill();

    // Stat comparison bars
    const statRows = [
      ['early', 'ต้นเกม (Early)'],
      ['late', 'เลทเกม (Late)'],
      ['teamfight', 'ทีมไฟต์ (Teamfight)'],
      ['cc', 'ซีซี/คุมจังหวะ (CC)'],
      ['mobility', 'ความพริ้ว/ล้วง (Mobility)'],
      ['tank', 'แนวหน้า/แทงก์ (Frontline)']
    ];

    let sy = cy + 150;
    statRows.forEach(([key, label]) => {
      const bv = comp.blue.stats[key] || 0;
      const rv = comp.red.stats[key] || 0;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 16px "Segoe UI", sans-serif';
      ctx.fillText(label, W / 2, sy);

      ctx.textAlign = 'left';
      ctx.fillStyle = '#38bdf8';
      ctx.fillText(String(bv), barX, sy);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fb7185';
      ctx.fillText(String(rv), barX + barW, sy);

      const half = (barW - 16) / 2;
      const my = sy + 10;
      // Left (Blue grows right-to-left from center)
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(ctx, barX, my, half, 10, 5); ctx.fill();
      roundRect(ctx, W / 2 + 8, my, half, 10, 5); ctx.fill();

      const bw = half * (bv / 100);
      ctx.fillStyle = '#00d2ff';
      roundRect(ctx, W / 2 - 8 - bw, my, bw, 10, 5); ctx.fill();

      const rw = half * (rv / 100);
      ctx.fillStyle = '#ff2e55';
      roundRect(ctx, W / 2 + 8, my, rw, 10, 5); ctx.fill();

      sy += 56;
    });

    // Damage Split & Highlights
    sy += 12;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5b841';
    ctx.font = '800 17px "Segoe UI", sans-serif';
    ctx.fillText('DAMAGE PROFILE (AD / AP / TRUE)', W / 2, sy);

    ctx.font = '700 16px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`BLUE: AD ${comp.blue.damageSplit.ad}% | AP ${comp.blue.damageSplit.ap}% | TRUE ${comp.blue.damageSplit.trueDmg}%`, barX, sy + 32);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fb7185';
    ctx.fillText(`RED: AD ${comp.red.damageSplit.ad}% | AP ${comp.red.damageSplit.ap}% | TRUE ${comp.red.damageSplit.trueDmg}%`, barX + barW, sy + 32);

    // Key Synergies / Counters
    const highlights = [];
    comp.blue.synergies.slice(0, 2).forEach((s) => highlights.push(`🔵 Combo: ${ns.HERO_MAP[s.a].name} + ${ns.HERO_MAP[s.b].name}`));
    comp.red.synergies.slice(0, 2).forEach((s) => highlights.push(`🔴 Combo: ${ns.HERO_MAP[s.a].name} + ${ns.HERO_MAP[s.b].name}`));
    comp.blue.counters.slice(0, 1).forEach((c) => highlights.push(`🔵 Counter: ${ns.HERO_MAP[c.hero].name} > ${c.targets.map((t) => ns.HERO_MAP[t].name).join(', ')}`));
    comp.red.counters.slice(0, 1).forEach((c) => highlights.push(`🔴 Counter: ${ns.HERO_MAP[c.hero].name} > ${c.targets.map((t) => ns.HERO_MAP[t].name).join(', ')}`));

    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 16px "Segoe UI", sans-serif';
    highlights.slice(0, 4).forEach((line, idx) => {
      ctx.fillText(line, W / 2, sy + 76 + idx * 28);
    });

    // Footer Watermark
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.font = '600 16px "Segoe UI", sans-serif';
    ctx.fillText('Generated by RoV Draft Pro — RPL / AIC Esports Ban-Pick Studio', W / 2, H - 24);

    // Trigger PNG Download
    const link = document.createElement('a');
    link.download = `RoV-Draft-Blue-Side-vs-Red-Side-G${engine.currentGameIndex + 1}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  ns.ExportCanvas = { exportDraftPNG };
})(window.RovDraft);
