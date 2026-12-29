// visuals.js — local, whitelisted art registry. Server replies choose IDs, never URLs.
(() => {
  'use strict';
  const C = window.DZV;
  const slug = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const norm = (s) => String(s ?? '').toLowerCase().replace(/[“”‘’]/g, "'").replace(/[^a-z0-9]+/g, ' ').trim();
  const lists = { district: C.DISTRICTS, item: C.ITEMS, business: C.BUSINESSES, npc: C.NPCS, job: C.JOBS, mission: C.MISSIONS };
  const folder = { district: 'districts', item: 'items', business: 'businesses', npc: 'npcs', job: 'jobs', mission: 'missions' };
  const keyOf = (kind, e) => kind === 'npc' ? slug(e.name) : e.slug ?? e.key;
  const index = Object.fromEntries(Object.entries(lists).map(([kind, list]) => [kind, new Map(list.map(e => [keyOf(kind, e), e]))]));
  const aliases = {
    district: { market: ['Market'], industrial: ['Industrial'], docks: ['Docks'] },
    npc: { 'mama-rosalia': ['Mama Rosa'], 'vince-the-wrench': ['Big Vince'], 'gus-the-broker': ['The Broker'],
      'doc-heisenberg': ['Doc Mirage'], 'mae-the-tailor': ['Iron Mae'] },
    item: { coffee: ['Coffee'], parts: ['Car Parts'], package: ['Parcel'], medkit: ['Medkit'], bat: ['Bat'], knife: ['Knife'],
      jacket: ['Padded Jacket'], vest: ['Vest'], bluecaps: ['Blue Caps'], greenleaf: ['Greenleaf'], neon: ['Neon'], halo: ['Glass Halo'], burner: ['Burner Phone'] },
    business: { hardware: ['Iron Hardware'], pawn: ['Lucky Pawn'], backroom: ['The Back Room'], armory: ["Mae's Armory"] },
    mission: { coffee_run: ['Coffee Run'], parts_drop: ['Parts Drop'], quiet_parcel: ['Quiet Parcel'], night_market: ['Night Market'], padding: ['Extra Padding'] }
  };
  const ref = (kind, key) => Object.hasOwn(index, kind) && index[kind].has(key) ? { kind, key } : null;
  const entry = (r) => r && Object.hasOwn(index, r.kind) ? index[r.kind].get(r.key) : null;
  const names = (kind, key, e) => [e.name ?? e.title, ...(aliases[kind]?.[key] ?? [])].filter(Boolean);
  const find = (kind, value) => {
    const name = norm(value);
    if (!name || !Object.hasOwn(index, kind)) return null;
    for (const [key, e] of index[kind]) {
      if (norm(key) === name || names(kind, key, e).some(n => norm(n) === name)) return ref(kind, key);
    }
    return null;
  };
  // Match display names only in replies (never broad emoji matching or arbitrary URL interpolation).
  function match(text, kinds = Object.keys(index)) {
    const hay = ' ' + norm(text) + ' ';
    const candidates = [];
    for (const kind of kinds) for (const [key, e] of index[kind] ?? []) {
      const n = names(kind, key, e).map(norm).filter(Boolean).find(s => hay.includes(' ' + s + ' '));
      if (n) candidates.push({ r: ref(kind, key), offset: hay.indexOf(' ' + n + ' '), length: n.length });
    }
    return candidates.sort((a,b) => a.offset - b.offset || b.length - a.length).map(x => x.r);
  }
  const jobPortrait = { courier: 'dee-the-mule', clerk: 'sal-the-clerk', mechanic: 'vince-the-wrench',
    teacher: 'doc-heisenberg', police: 'officer-kline', dealer: 'slick-eddie' };
  const path = (r) => {
    const e = entry(r);
    if (!e) return null;
    if (r.kind === 'mission') return ['downtown_dispatch','office_errand','inventory_check'].includes(r.key) ? 'missions/'+r.key+'.webp' : path(find('npc', e.boss));
    if (r.kind === 'job') {
      const careerArt={dj:['business','backroom'],designer:['npc','mae-the-tailor'],reporter:['district','downtown'],chef:['business','diner'],developer:['business','hardware'],medic:['item','medkit'],politician:['district','downtown'],entrepreneur:['business','bank'],producer:['business','diner']};
      return path(careerArt[r.key]?ref(...careerArt[r.key]):ref('npc',jobPortrait[r.key]));
    }
    // Seeds reuse the existing Kush illustration rather than requiring a new asset.
    if(r.kind==='item'&&r.key==='seeds')return 'items/greenleaf.webp';
    return folder[r.kind] + '/' + r.key + '.webp';
  };
  let base = location.protocol === 'chrome-extension:' ? new URL('assets/', location.href).href : null;
  const isLocal = location.protocol === 'chrome-extension:';
  let stop = () => {};
  if (!isLocal) {
    const receive = (e) => {
      if (e.source !== window || e.origin !== location.origin || e.data?.dayzview !== 'art-base') return;
      const value = e.data.base;
      if (typeof value !== 'string' || !/^chrome-extension:\/\/[a-p]{32}\/assets\/$/.test(value)) return;
      if (base === value) return;
      base = value;
      window.__SUI_CTX?.emit?.('artBase');
    };
    window.addEventListener('message', receive);
    stop = () => window.removeEventListener('message', receive);
    window.postMessage({ dayzview: 'art-request' }, location.origin);
    window.__SUI_CTX?.onCleanup?.(stop);
  }
  const url = (r) => { const p = path(r); return p && base ? base + p : null; };
  const image = (r, cls = 'game-art', fallback = null) => {
    const src = url(r);
    if (!src) return fallback;
    const img = document.createElement('img');
    img.loading = 'lazy'; img.className = cls; img.alt = ''; img.decoding = 'async'; img.draggable = false;
    img.src = src;
    img.onerror = () => fallback ? img.replaceWith(fallback) : img.remove();
    return img;
  };
  const safe = (r) => r && ref(r.kind, r.key);
  function primary({ rows = [], label, visual, command, arg } = {}) {
    const given = safe(visual?.primary) ?? (Array.isArray(visual?.subjects) && visual.subjects.length === 1 ? safe(visual.subjects[0]) : null);
    if (given) return given;
    const text = rows.join('\n');
    if (label === 'City') {
      const d = districtFrom({ command, rows, visual, ok: true });
      if (d) return ref('district', d.slug);
      if (['go','travel','look','map'].includes(command)) return null;
    }
    const preferred = label === 'Hustle' ? ['mission', 'npc', 'item', 'business'] :
      label === 'Job' ? ['job', 'npc'] :
      label === 'Police' || label === 'Crime' ? ['npc', 'item', 'business'] :
      ['item', 'business', 'npc', 'job', 'mission'];
    for (const kind of preferred) {
      const r = match(text, [kind])[0];
      if (r) return r;
    }
    // Pending commands can show the requested local item; never treat it as a successful response.
    if (!rows.length && ['buy','sell','use','equip','repair','upgrade','deal'].includes(command)) return find('item', String(arg ?? '').split(/\s+/)[0]);
    if (!rows.length && ['fight','mug','arrest'].includes(command)) return find('npc', arg);
    if (label === 'Bank' || label === 'Heist') return ref('business', 'bank');
    return null;
  }
  function districtFrom({ command = '', rows = [], visual, ok } = {}) {
    if (!ok) return null;
    // Only authoritative location responses. A shop/NPC mentioning a different district cannot move the player.
    if (visual?.district && typeof visual.district.slug === 'string' && typeof visual.district.name === 'string') {
      return { slug: visual.district.slug, name: visual.district.name };
    }
    const verb = String(command).toLowerCase();
    let line = verb === 'map' ? rows.find(r => r.trim().startsWith('📍')) : rows[0];
    if (!line) return null;
    if (['go','travel'].includes(verb)) {
      if (!/you arrived at/i.test(line)) return null;
      line = line.replace(/^.*?you arrived at\s*/i, '');
    } else if (verb === 'look') {
      if (!line.trim().startsWith('📍')) return null;
    } else if (verb !== 'map') return null;
    const r = match(line, ['district'])[0] ?? find('district', line);
    return r ? { slug: r.key, name: entry(r).name } : null;
  }
  const scene = (target, district) => {
    const src = url(ref('district', district?.slug));
    if (src) target.style.setProperty('--district-art', 'url("' + src + '")');
    else target.style.removeProperty('--district-art');
    target.dataset.district = district?.slug ?? '';
  };
  const titleUrl = () => base ? base + 'ui/title-screen.webp' : null;
  const wordmarkUrl = () => base ? base + 'ui/hustle-wordmark.webp' : null;
  window.DZVArt = { titleUrl, wordmarkUrl, ref, find, match, entry, path, url, image, primary, districtFrom, scene, stop, slug };
})();
