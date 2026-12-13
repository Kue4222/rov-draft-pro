// Official Garena Hero Portrait & Splash Art Renderer + Bespoke SVG Fallback

window.RovDraft = window.RovDraft || {};

(function (ns) {
  const EMBLEM_PATHS = {
    blade: `<path d="M52 14 L58 20 L34 44 L38 48 L33 53 L26 46 L18 54 L14 50 L22 42 L15 35 L20 30 L24 34 L48 10 Z" fill="currentColor" opacity="0.92"/>`,
    fang: `<path d="M18 16 C28 14 44 20 50 38 C42 36 36 42 34 52 C28 40 20 30 18 16 Z" fill="currentColor" opacity="0.9"/>`,
    arcane: `<polygon points="34,11 40,26 56,28 43,38 47,54 34,45 21,54 25,38 12,28 28,26" fill="none" stroke="currentColor" stroke-width="2.6" opacity="0.92"/><circle cx="34" cy="34" r="8" fill="currentColor" opacity="0.88"/>`,
    bow: `<path d="M22 14 C44 16 48 48 22 54" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><line x1="16" y1="34" x2="54" y2="34" stroke="currentColor" stroke-width="2.6"/>`,
    shield: `<path d="M34 11 L52 18 L50 35 C49 45 42 52 34 56 C26 52 19 45 18 35 L16 18 Z" fill="currentColor" opacity="0.88"/>`,
    wings: `<path d="M34 44 C26 40 16 32 13 18 C21 21 27 25 32 32 C30 23 26 16 20 12 C28 15 33 21 34 29 C35 21 40 15 48 12 C42 16 38 23 36 32 C41 25 47 21 55 18 C52 32 42 40 34 44 Z" fill="currentColor" opacity="0.92"/>`,
    flame: `<path d="M35 11 C42 21 49 27 48 39 C47 48 41 54 34 54 C25 54 19 47 20 37 C21 29 27 25 29 19 C31 23 33 25 34 28 C37 22 36 16 35 11 Z" fill="currentColor" opacity="0.92"/>`,
    bolt: `<polygon points="38,10 18,36 32,36 28,56 50,29 35,29" fill="currentColor" opacity="0.95"/>`,
    wave: `<path d="M12 36 C18 22 30 18 40 24 C34 26 32 31 37 35 C42 38 50 35 55 29 C53 44 41 52 28 51 C19 50 13 44 12 36 Z" fill="currentColor" opacity="0.92"/>`,
    shadow: `<path d="M38 13 C25 14 16 24 17 36 C18 47 28 54 40 53 C32 49 28 42 29 34 C30 25 35 18 43 15 Z" fill="currentColor" opacity="0.92"/>`,
    crown: `<path d="M14 44 L17 22 L27 32 L34 16 L41 32 L51 22 L54 44 Z" fill="currentColor" opacity="0.92"/>`,
    star: `<path d="M34 10 L39 28 L57 34 L39 40 L34 58 L29 40 L11 34 L29 28 Z" fill="currentColor" opacity="0.94"/>`
  };

  const LANE_SVG = {
    DSL: `<svg viewBox="0 0 24 24" fill="none"><path d="M4 20 L4 4 L20 4" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 20 L20 20 L20 12" stroke="currentColor" stroke-width="1.6" opacity="0.3" stroke-linecap="round"/><circle cx="7" cy="7" r="2.5" fill="currentColor"/></svg>`,
    JGL: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3 C8 8 6 12 6 15 C6 18.5 8.7 21 12 21 C15.3 21 18 18.5 18 15 C18 12 16 8 12 3 Z" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.22"/><path d="M12 9 L12 18 M9 14 L12 12 L15 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    MID: `<svg viewBox="0 0 24 24" fill="none"><path d="M5 19 L19 5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M5 10 L5 5 L10 5 M19 14 L19 19 L14 19" stroke="currentColor" stroke-width="1.6" opacity="0.3" stroke-linecap="round"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>`,
    ADL: `<svg viewBox="0 0 24 24" fill="none"><path d="M20 4 L20 20 L4 20" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 4 L4 4 L4 12" stroke="currentColor" stroke-width="1.6" opacity="0.3" stroke-linecap="round"/><circle cx="17" cy="17" r="2.5" fill="currentColor"/></svg>`,
    SUP: `<svg viewBox="0 0 24 24" fill="none"><path d="M12 3 L19 6.5 L18 13.5 C17.4 17.5 15 20 12 21.5 C9 20 6.6 17.5 6 13.5 L5 6.5 Z" stroke="currentColor" stroke-width="2.2" fill="currentColor" fill-opacity="0.22"/><path d="M12 8.5 V15.5 M8.5 12 H15.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`
  };

  const CUSTOM_IMG_KEY = 'rov_draft_custom_portraits_v1';
  let customPortraits = {};
  try {
    customPortraits = JSON.parse(localStorage.getItem(CUSTOM_IMG_KEY) || '{}');
  } catch (_) {
    customPortraits = {};
  }

  function setCustomPortrait(heroId, dataUrl) {
    if (!dataUrl) delete customPortraits[heroId];
    else customPortraits[heroId] = dataUrl;
    try {
      localStorage.setItem(CUSTOM_IMG_KEY, JSON.stringify(customPortraits));
    } catch (_) {}
  }

  function getCustomPortrait(heroId) {
    return customPortraits[heroId] || null;
  }

  function getSVGFallbackHTML(hero) {
    const [c1, c2, c3] = hero.palette;
    const emblem = EMBLEM_PATHS[hero.emblem] || EMBLEM_PATHS.blade;
    return `
      <svg class="hero-art-svg hero-svg-fallback" viewBox="0 0 68 68" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="fb_${hero.id}" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="${c1}" />
            <stop offset="100%" stop-color="${c2}" />
          </linearGradient>
        </defs>
        <rect width="68" height="68" fill="url(#fb_${hero.id})"/>
        <g style="color:${c3}">${emblem}</g>
      </svg>`;
  }

  function getHeroAvatarURL(hero) {
    if (!hero) return null;
    const custom = getCustomPortrait(hero.id);
    if (custom) return custom;
    const entry = ns.HERO_IMAGES && ns.HERO_IMAGES[hero.id];
    return entry ? entry.avatar : null;
  }

  function getHeroSplashURL(hero) {
    if (!hero) return null;
    const custom = getCustomPortrait(hero.id);
    if (custom) return custom;
    const entry = ns.HERO_IMAGES && ns.HERO_IMAGES[hero.id];
    return entry ? (entry.splash || entry.avatar) : null;
  }

  // Renders official hero square portrait <img> with seamless SVG fallback underneath
  function getHeroPortraitHTML(hero, variant = 'card') {
    if (!hero) return '';
    const url = getHeroAvatarURL(hero);
    const [c1, c2] = hero.palette;
    if (!url) return getSVGFallbackHTML(hero);

    const lazy = variant === 'card' ? 'loading="lazy"' : '';
    return `
      <div class="hero-img-wrap" style="background:linear-gradient(135deg, ${c1}, ${c2})">
        <img src="${url}" alt="${hero.name}" class="hero-real-img" ${lazy} decoding="async" referrerpolicy="no-referrer"
             onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
        <div class="hero-fallback-layer" style="display:none">${getSVGFallbackHTML(hero)}</div>
      </div>`;
  }

  // Renders official horizontal splash art background for RPL/AIC Broadcast Pick Slots & Modal
  function getHeroSplashHTML(hero) {
    if (!hero) return '';
    const splash = getHeroSplashURL(hero);
    const avatar = getHeroAvatarURL(hero);
    const [c1, c2] = hero.palette;
    if (!splash) return '';
    return `
      <div class="pick-splash-bg" style="background:linear-gradient(135deg, ${c1}, ${c2})">
        <img src="${splash}" alt="" class="pick-splash-img" decoding="async" referrerpolicy="no-referrer"
             onerror="if(this.dataset.fb!=='1' && '${avatar || ''}'){this.dataset.fb='1';this.src='${avatar || ''}';}else{this.style.display='none';}" />
      </div>`;
  }

  function getLaneIconSVG(laneId) {
    return LANE_SVG[laneId] || LANE_SVG.MID;
  }

  ns.HeroArt = {
    getHeroPortraitHTML,
    getHeroSplashHTML,
    getHeroAvatarURL,
    getHeroSplashURL,
    getLaneIconSVG,
    setCustomPortrait,
    getCustomPortrait
  };
})(window.RovDraft);
