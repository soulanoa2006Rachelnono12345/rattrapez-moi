/* Tous les dessins du jeu : palette, pictogrammes des cases, emblèmes, portraits. */
window.DESSINS = (() => {
  const TEINTES = {
    rouge:  { nom: "Rouge", fem: "rouge",  c: "#ee2737", f: "#a80f22", t: "#ffffff", clan: "Furax" },
    violet: { nom: "Violet", fem: "violette", c: "#8b2fe0", f: "#5a139c", t: "#ffffff", clan: "Mystik" },
    jaune:  { nom: "Jaune", fem: "jaune",  c: "#ffc806", f: "#c98a00", t: "#17131f", clan: "Zinzin" },
    bleu:   { nom: "Bleu", fem: "bleue",   c: "#0a84f5", f: "#0450a8", t: "#ffffff", clan: "Plouf" },
  };
  const s = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
  const p = 'fill="currentColor"';
  const ICONES = {
    recul: `<path ${p} d="M12 4.5v15L2 12zM22 4.5v15L12 12z"/>`,
    prison: `<path ${s} d="M4 4h16M4 20h16M6 4v16M12 4v16M18 4v16"/>`,
    chance: `<g ${p}><circle cx="8.2" cy="7" r="4"/><circle cx="15.8" cy="7" r="4"/><circle cx="8.2" cy="13.6" r="4"/><circle cx="15.8" cy="13.6" r="4"/><circle cx="12" cy="10.3" r="3"/></g><path ${s} d="M12 12c0 4 1 7 3.5 9.5"/>`,
    echange: `<path ${s} d="M4 8h15M15 3.5 19.5 8 15 12.5M20 16H5M9 11.5 4.5 16 9 20.5"/>`,
    vol: `<path ${p} fill-rule="evenodd" d="M2 7c3.5 1.5 6-1 10-1s6.5 2.5 10 1c.6 6-2.2 11-6 11-2.3 0-2.8-2.5-4-2.500S10.3 18 8 18C4.2 18 1.4 13 2 7zm5.8 2.700c-1.5 0-2.7.8-2.9 1.6.8 1.3 2 1.9 3.2 1.900s2.2-.6 2.5-1.400c-.4-1.2-1.4-2.1-2.8-2.100zm8.4 0c-1.4 0-2.4.9-2.8 2.1.3.8 1.3 1.4 2.5 1.400s2.4-.6 3.2-1.900c-.2-.8-1.4-1.6-2.9-1.600z"/>`,
    bonus: `<path ${s} d="M20 12a8 8 0 1 1-2.6-5.900M20 2.500V8h-5.5"/>`,
    malus: `<path ${s} d="M6 3h12M6 21h12M7.5 3c0 5 3 6.5 4.5 9-1.5 2.5-4.5 4-4.5 9M16.5 3c0 5-3 6.5-4.5 9 1.5 2.5 4.5 4 4.5 9"/><path ${p} d="M9 20.500c.6-2 1.8-3 3-4 1.2 1 2.4 2 3 4z"/>`,
    accel: `<path ${p} d="M2 4.500v15L12 12zM12 4.500v15L22 12z"/>`,
    duel: `<path ${s} d="M4 3l12.5 12.500M20 3 7.5 15.500M13.5 18.500l5-5M10.5 18.500l-5-5M17 17l3.5 3.500M7 17l-3.5 3.5"/>`,
    revanche: `<path ${s} style="stroke-width:3.4" d="M7.5 8.200C7.5 5.4 9.5 3.5 12.2 3.500s4.6 1.7 4.6 4.200c0 3.4-4.6 3.7-4.6 7.3"/><circle ${p} cx="12.2" cy="20" r="2.1"/>`,
    lasso: `<ellipse ${s} cx="13" cy="8" rx="8.5" ry="5"/><path ${s} d="M7 11.500c-1.5 2 .5 3.5 0 5.500S3.5 19.5 3 21.5"/><circle ${p} cx="7" cy="11.5" r="2"/>`,
    seisme: `<path ${s} style="stroke-width:3" d="M1.5 13h4L8.5 5l4 14 3.5-10 2 4h4.5"/>`,
    robin: `<path ${s} d="M6 3c8 1.5 13 6.5 15 15M6 3l15 15M4 20 17.5 6.500M4 20l.5-4M4 20l4-.5"/><path ${p} d="M20.5 3.5 19.3 8 16 4.700z"/>`,
    connais: `<path ${s} d="M1.8 12S5.5 5 12 5s10.2 7 10.2 7S18.5 19 12 19 1.8 12 1.8 12z"/><circle ${p} cx="12" cy="12" r="3.6"/>`,
    bouclier: `<path ${p} fill-rule="evenodd" d="M12 1.8 21 5v7c0 5-3.8 8.5-9 10.500C6.8 20.5 3 17 3 12V5zm0 3.500L6.2 7.400V12c0 3.2 2.2 5.6 5.8 7.300z"/>`,
    quitte: `<path ${p} fill-rule="evenodd" d="M6 2.500h12A3.5 3.5 0 0 1 21.5 6v12a3.5 3.5 0 0 1-3.5 3.500H6A3.5 3.5 0 0 1 2.5 18V6A3.5 3.5 0 0 1 6 2.500zM8 6.200A1.8 1.8 0 1 0 8 9.8 1.8 1.8 0 0 0 8 6.200zm8 0a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600zm-4 4a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600zm-4 4A1.8 1.8 0 1 0 8 17.800a1.8 1.8 0 0 0 0-3.600zm8 0a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.600z"/>`,
    gage: `<circle ${s} cx="12" cy="12" r="9.5"/><path ${p} d="M6.5 12.500h11c0 3-1 4.3-2.5 5v1.700a2.2 2.2 0 0 1-4.4 0V18c-2.5-.4-4.1-2.3-4.1-5.500z"/><path ${s} style="stroke-width:2.2" d="M7.5 8.5 10 9.300M16.5 8.5 14 9.3"/>`,
    /* interface */
    son: `<path ${p} d="M3 9v6h4l6 5V4L7 9z"/><path ${s} style="stroke-width:2.2" d="M16.5 8.500a5 5 0 0 1 0 7M19.3 5.500a9 9 0 0 1 0 13"/>`,
    muet: `<path ${p} d="M3 9v6h4l6 5V4L7 9z"/><path ${s} style="stroke-width:2.2" d="m17 9 5 6M22 9l-5 6"/>`,
    menu: `<path ${s} d="M4 6h16M4 12h16M4 18h16"/>`,
    fermer: `<path ${s} d="m5 5 14 14M19 5 5 19"/>`,
    oui: `<path ${s} style="stroke-width:3.6" d="m4 12.5 5.5 5.500L20 6.5"/>`,
    non: `<path ${s} style="stroke-width:3.6" d="m6 6 12 12M18 6 6 18"/>`,
    journal: `<path ${s} d="M5 4h14v16H5zM9 9h6M9 13h6"/>`,
    vue: `<path ${s} d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>`,
    couronne: `<path ${p} d="M2.5 6.5 7.5 11 12 3.500l4.5 7.5 5-4.500L19.5 19h-15z"/>`,
    /* catégories */
    sport: `<circle ${s} cx="12" cy="12" r="9.5"/><path ${p} d="m12 7.5 4.3 3.1-1.6 5H9.300l-1.6-5z"/>`,
    culture: `<path ${s} d="M9 18.500h6M10 21.500h4M12 2.500a6.5 6.5 0 0 0-3.5 12c.5.4.8 1 .8 1.500h5.400c0-.500.3-1.1.8-1.500a6.5 6.5 0 0 0-3.5-12z"/>`,
    histoire: `<path ${s} d="M3 20.500h18M4 9h16L12 3zM6.5 9v11M12 9v11M17.5 9v11"/>`,
    francais: `<path ${s} d="M4 20l1.5-5L16.5 4l3.5 3.500L9 18.500zM13.5 7l3.5 3.5"/>`,
    reseaux: `<path ${p} d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-6 5v-5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/>`,
    /* emblèmes des quatre couleurs */
    rouge: `<path ${p} d="M12.5 1.500c.5 4-5.5 6.5-5.5 12a6 6 0 0 0 11 3.300c2.2-3.6.5-7.3-1.5-9.3-.2 1.7-.9 2.7-2 3.2.8-3.7-.3-7.2-2-9.200z"/>`,
    violet: `<path ${p} d="M15.5 2A10 10 0 1 0 22 17.5 8.7 8.7 0 0 1 15.5 2z"/>`,
    jaune: `<path ${p} d="M14.5 1.5 4 13.500h6.500L8.5 22.5 20 9.500h-7z"/>`,
    bleu: `<path ${p} d="M12 1.500c4 5.5 7 8.7 7 13a7 7 0 0 1-14 0c0-4.3 3-7.5 7-13z"/>`,
  };
  const icone = (id, cl) => `<svg class="ic ${cl || ""}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[id]}</svg>`;

  /* Portraits : mêmes personnages que les pions du plateau. */
  const oeil = (x, y, r, dx = 0, dy = 0) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${y + dy}" r="${r * .5}" fill="#17131f"/>`;
  const PORTRAITS = {
    rouge: `<path d="M14 26C6 22 5 12 8 5c3 6 8 9 14 11zM50 26c8-4 9-14 6-21-3 6-8 9-14 11z" fill="#fff3dc"/><path d="M32 13c15 0 24 11 24 26S46 62 32 62 8 54 8 39s9-26 24-26z" fill="#ee2737"/><path d="M8 40c0 14 10 22 24 22s24-8 24-22c-3 9-12 14-24 14S11 49 8 40z" fill="#a80f22"/>${oeil(22, 35, 7, 2, 1)}${oeil(42, 35, 7, -2, 1)}<path d="m12 24 17 7M52 24l-17 7" stroke="#17131f" stroke-width="4.5" stroke-linecap="round"/><path d="M22 48c5-3 15-3 20 0v4H22z" fill="#17131f"/><path d="m25 47 3 5 3-5zM34 47l3 5 3-5z" fill="#fff"/>`,
    violet: `<path d="M32 20c12 0 20 9 20 23 0 13-8 19-20 19s-20-6-20-19c0-14 8-23 20-23z" fill="#8b2fe0"/><path d="M12 44c0 12 8 18 20 18s20-6 20-18c-2 8-10 12-20 12s-18-4-20-12z" fill="#5a139c"/><path d="M10 26c6-3 10-13 24-25-2 7 10 18 20 25-10 5-34 5-44 0z" fill="#5a139c"/><path d="M16 23c10 3 22 3 32 0l3 3c-10 4-28 4-38 0z" fill="#ffc806"/>${oeil(32, 40, 11, 1, 1)}<path d="M26 55c4 3 8 3 12 0" stroke="#17131f" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    jaune: `<path d="m22 16-6-6 5-3-5-5M43 16l5-6-5-3 5-5" stroke="#17131f" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="9" y="15" width="46" height="47" rx="14" fill="#ffc806"/><path d="M9 44v4a14 14 0 0 0 14 14h18a14 14 0 0 0 14-14v-4c-2 7-8 10-14 10H23C17 54 11 51 9 44z" fill="#c98a00"/>${oeil(23, 31, 9, 2, -2)}${oeil(43, 33, 5.5, -1, 1)}<path d="M20 45h25" stroke="#17131f" stroke-width="3.5" stroke-linecap="round"/><path d="M31 46h11v8a5.5 5.5 0 0 1-11 0z" fill="#ee2737"/>`,
    bleu: `<path d="M35 2c1 9 21 19 21 38 0 14-10 22-24 22S8 54 8 40C8 24 26 17 35 2z" fill="#0a84f5"/><path d="M8 41c1 14 11 21 24 21s23-7 24-21c-3 9-12 13-24 13S11 50 8 41z" fill="#0450a8"/><path d="M7 33h50v6H7z" fill="#17131f"/><rect x="13" y="25" width="17" height="19" rx="8" fill="#17131f"/><rect x="34" y="25" width="17" height="19" rx="8" fill="#17131f"/>${oeil(21.5, 34.5, 6, 1, 0)}${oeil(42.5, 34.5, 6, -1, 0)}<circle cx="32" cy="52" r="3.5" fill="#17131f"/>`,
  };
  const portrait = (c, cl) => `<svg class="po ${cl || ""}" viewBox="0 0 64 64" aria-hidden="true">${PORTRAITS[c]}</svg>`;
  const FACES = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] };
  const de = (v) => `<svg class="de" viewBox="0 0 48 48" role="img" aria-label="${v}"><rect x="2" y="2" width="44" height="44" rx="11" fill="#17131f"/><path d="M2 35a11 11 0 0 0 11 11h22a11 11 0 0 0 11-11v-5a11 11 0 0 1-11 11H13A11 11 0 0 1 2 30z" fill="#4b4359"/>${FACES[v].map(([x, y]) => `<circle cx="${12 + x * 12}" cy="${11 + y * 11.5}" r="4.4" fill="#fff"/>`).join("")}</svg>`;
  const FAMILLES = { cadeau: { fond: "#ffffff", trait: "#17131f", nom: "Cadeau" }, piege: { fond: "#17131f", trait: "#ffffff", nom: "Piège" }, embrouille: { fond: "#1fe0bb", trait: "#17131f", nom: "Embrouille" } };
  const CATEGORIES = { sport: "Sport", culture: "Culture générale", histoire: "Histoire", francais: "Français", reseaux: "Réseaux sociaux" };
  return { TEINTES, ICONES, FACES, FAMILLES, CATEGORIES, icone, portrait, de };
})();
