"use strict";
/* PSI / IRM — S8 2026-27. Données : data.js (généré par build_data.py). Aucune requête réseau. */

const D = window.DATA;
const M = D.modules;
const CAMPS = ["PSI", "IRM"];
const T = D.parcours.tables;
const FILIERES = T.PSI_x_S8.colonnes; // 12 pré-VAP, ordre alphabétique
const STORE = "voeux-psi-irm-s8-2027";
const PHONE = matchMedia("(max-width: 760px)");
let INFO_OPEN = !PHONE.matches; // règle G1/G2 repliée par défaut sur téléphone
const PLAT = "https://choix.telecom-sudparis.eu/students/campaigns/";

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const dateOf = iso => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const fmtD = iso => dateOf(iso).toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
const fmtDM = iso => dateOf(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
const mins = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
const half = t => (t < "13:30" ? "am" : "pm");
const pct = x => `${Math.round(x * 100)} %`;
const sum = a => a.reduce((t, x) => t + x, 0);

/* Discipline = couleur (toujours doublée par le code écrit : CSC, SIC…) */
const DOM = { CSC: "Informatique", SIC: "Signal", PHY: "Physique", IMA: "Image", MAT: "Maths", NET: "Réseaux" };
const dcol = dom => `--dc:var(--d-${dom})`;

/* ---------------- Options (une ligne de la plateforme = une option) ---------------- */
const OPT = {};
for (const camp of CAMPS) for (const o of D.campagnes[camp].options) {
  OPT[o.id] = { ...o, camp, x: o.nouveau ? null : camp === "PSI" ? o.dom : o.dom === "NET" ? `NET-${o.lang}` : o.dom }; // x = domaine tel que compté dans l'analyse 2025-26 (null : option nouvelle, pas d'historique)
}
const AV = code => D.avis?.modules?.[code] || null;
const CHG = ["", "légère", "moyenne", "lourde"];
const dots = n => "●".repeat(n) + "○".repeat(3 - n);
const chgHTML = (n, label) => n ? `<span class="chg" title="Charge de travail ressentie : ${CHG[n]} (avis d'étudiants${label ? ", " + esc(label) : ""})" aria-label="Charge ${CHG[n]}">${dots(n)}</span>` : `<span class="chg faint" title="Pas d'avis">?</span>`;
const optCharge = o => { const l = o.modules.map(c => AV(c)?.charge).filter(Boolean); return l.length ? Math.max(...l) : 0; };
const optName = o => o.label + (o.lang ? ` (${o.lang})` : "");
const optTitles = o => o.modules.map(c => M[c]?.titre || c).join(" · ");
const aff = o => D.affect_2526[o.camp][o.id] || 0;
const conflict = (a, b) => !!(a.grp && b.grp && a.grp !== b.grp);
const GRP_TXT = { G1: "SIC, CSC 4104, NET français", G2: "PHY, NET anglais" };

/* Tension : affectés 2025-26 / places 2026-27 (pas pour les jokers : la plateforme affiche 1 ou 24 places, sans lien avec les effectifs) */
function tension(o) {
  if (o.joker) return null;
  const r = aff(o) / o.places;
  return { r, hot: r >= 0.9, over: r > 1 };
}

/* Part des élèves 2025-26 d'une pré-VAP f qui avaient le domaine de l'option (P(domaine | pré-VAP)) */
function tableOf(camp) { return camp === "PSI" ? T.PSI_x_S8 : T.IRM_x_S8; }
function cellInfo(camp, x, f) {
  const t = tableOf(camp), r = t.lignes.indexOf(x), c = t.colonnes.indexOf(f);
  if (r < 0 || c < 0) return null;
  const n = t.n[r][c], base = sum(t.n.map(l => l[c])), rowN = sum(t.n[r]);
  const cell = D.parcours.cellules[camp]?.find(z => z.x === x && z.y === f);
  return { n, base, rowN, p: base ? n / base : 0, pv: rowN ? n / rowN : 0, sig: !!cell?.sig, lift: cell?.lift, q: cell?.q_bh };
}

/* ---------------- État ---------------- */
const ids = c => D.campagnes[c].options.map(o => o.id);
function defaultState() { return { order: { PSI: ids("PSI"), IRM: ids("IRM") }, pinned: null, targets: [], mcamp: "PSI" }; }
let S = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && CAMPS.every(c => Array.isArray(s.order?.[c]))) {
      // classement sauvegardé : on garde son ordre, on retire les options disparues et on ajoute les nouvelles à la fin
      const order = Object.fromEntries(CAMPS.map(c => { const keep = s.order[c].filter(i => ids(c).includes(i)); return [c, [...keep, ...ids(c).filter(i => !keep.includes(i))]]; }));
      return { ...defaultState(), order, targets: (s.targets || []).filter(f => FILIERES.includes(f)) };
    }
  } catch (_) { /* état corrompu : on repart de zéro */ }
  return defaultState();
}
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({ order: S.order, targets: S.targets })); } catch (_) { /* stockage indisponible */ } };

/* ---------------- Règles d'emploi du temps (G1 / G2) ---------------- */
function analyze() {
  const P = S.order.PSI, I = S.order.IRM, st = {}, alerts = [];
  const mark = (id, lvl, msg, short) => { const c = st[id]; if (c && (c.lvl === "bad" || c.lvl === lvl)) return; st[id] = { lvl, msg, short }; };
  const N = 3, risk = [];
  for (let i = 0; i < Math.min(N, P.length); i++) for (let j = 0; j < Math.min(N, I.length); j++) {
    const a = OPT[P[i]], b = OPT[I[j]];
    if (!conflict(a, b)) continue;
    const lvl = i === 0 && j === 0 ? "bad" : "risk";
    mark(a.id, lvl, `${optName(a)} (${a.grp}) ne va pas avec ton n°${j + 1} en IRM, ${optName(b)} (${b.grp})`, `exclut IRM n°${j + 1}`);
    mark(b.id, lvl, `${optName(b)} (${b.grp}) ne va pas avec ton n°${i + 1} en PSI, ${optName(a)} (${a.grp})`, `exclut PSI n°${i + 1}`);
    if (lvl === "bad") alerts.push({ lvl, html: `<b>Tes 1ers vœux s'excluent</b> : PSI n°1 <b>${esc(optName(a))}</b> (${a.grp}) et IRM n°1 <b>${esc(optName(b))}</b> (${b.grp}) ne vont pas ensemble.` });
    else risk.push({ i, j, a, b });
  }
  if (risk.length) alerts.push({ lvl: "risk", html: `<b>${risk.length} couple${risk.length > 1 ? "s" : ""} impossible${risk.length > 1 ? "s" : ""} dans tes 3 premiers vœux</b> : ${risk.map(r => `PSI n°${r.i + 1} × IRM n°${r.j + 1}`).join(", ")}.` });
  // meilleur couple compatible : on minimise le plus mauvais rang, puis la somme des rangs
  let best = null;
  for (let i = 0; i < P.length; i++) for (let j = 0; j < I.length; j++) {
    if (conflict(OPT[P[i]], OPT[I[j]])) continue;
    const k = [Math.max(i, j), i + j];
    if (!best || k[0] < best.k[0] || (k[0] === best.k[0] && k[1] < best.k[1])) best = { i, j, k };
  }
  if (best && (best.i || best.j)) alerts.push({ lvl: "", html: `Meilleur couple compatible : PSI n°${best.i + 1} <b>${esc(optName(OPT[P[best.i]]))}</b> + IRM n°${best.j + 1} <b>${esc(optName(OPT[I[best.j]]))}</b>.` });
  return { st, alerts, best };
}

/* ---------------- Rendu : bandeau, cibles, colonnes ---------------- */
function renderAlerts(an) {
  const lines = an.alerts.map(a => `<div class="rule ${a.lvl}">${a.lvl ? `<span class="state-ic ${a.lvl}">${a.lvl === "bad" ? "✕" : "!"}</span>` : ""}<span>${a.html}</span></div>`).join("");
  $("#alerts").innerHTML = lines + `<details class="info"${INFO_OPEN ? " open" : ""}><summary><b>NET en anglais exclut SIC et CSC 4104 ; NET en français exclut PHY</b></summary> (texte de la plateforme). Chaque option porte donc un groupe d'emploi du temps : <span class="grp">G1</span> ${GRP_TXT.G1} · <span class="grp">G2</span> ${GRP_TXT.G2} ; un G1 ne va pas avec un G2 de l'autre campagne.</details>`;
}
function renderTargets() {
  $("#targets").innerHTML = `<span class="lab">Cible pré-VAP</span>` +
    `<span class="tchips">${FILIERES.map(f => `<button class="chip" data-t="${f}" aria-pressed="${S.targets.includes(f)}">${f}</button>`).join("")}</span>` +
    `<span class="note">${S.targets.length ? "part des élèves 2025-26 de la filière qui avaient ce domaine : une corrélation, pas une règle" : "choisis une filière pour voir qui avait quel domaine en 2025-26"}</span>`;
}
function renderLegend() {
  $("#legend").innerHTML = Object.entries(DOM).map(([d, l]) => `<span class="lg"><i style="--dc:var(--d-${d})"></i>${l}</span>`).join("") +
    `<span class="lg-sep"></span><span class="lg"><span class="jkr">JOKER</span> un seul des 2 modules du domaine</span>` +
    `<span class="lg-sep"></span><span class="lg"><b class="tens">serré</b> affectés 25-26 ≥ 90 % des places</span>` +
    `<span class="lg-sep"></span><span class="lg faint hint-pc">glisse pour classer · clic = fiche</span><span class="lg faint hint-phone">≡ pour déplacer · touche une option pour sa fiche</span>`;
}
const curCamp = () => S.mcamp || "PSI";
const campOf = id => OPT[id].camp;
function render() {
  const an = analyze();
  renderAlerts(an); renderTargets();
  $("#mcamps").innerHTML = CAMPS.map(c => {
    const n = S.order[c].filter(k => an.st[k]).length, bad = S.order[c].some(k => an.st[k]?.lvl === "bad");
    return `<button data-mcamp="${c}" aria-pressed="${c === curCamp()}">${c}${n ? ` <span class="tag ${bad ? "bad" : "risk"}">${bad ? "✕" : "!"}${n}</span>` : ""}</button>`;
  }).join("");
  $("#columns").innerHTML = CAMPS.map(c => {
    const o = S.order[c], cp = D.campagnes[c];
    return `<div class="col ${c === curCamp() ? "cur" : ""}" data-camp="${c}">
      <div class="col-head"><h2>${c}<span class="mono">${o.length} options</span></h2><span class="faint">${c === "PSI" ? "Signal · Physique · Informatique" : "Image · Réseaux · Maths"}</span>${issues(c, an.st)}</div>
      <div class="list" role="list" aria-label="Classement ${c} : haut = préféré">${o.map((k, i) => cardHTML(k, i, an.st[k])).join("")}</div>
      <span hidden>${esc(cp.titre)}</span></div>`;
  }).join("");
  renderDetail(S.pinned || hoverKey || null);
  document.body.classList.toggle("sheet-open", PHONE.matches && !!S.pinned);
  fit();
  document.dispatchEvent(new CustomEvent("rankchange"));
}
function issues(c, st) {
  const list = S.order[c].map(k => st[k]).filter(Boolean);
  if (!list.length) return "";
  const bad = list.filter(x => x.lvl === "bad").length, lvl = bad ? "bad" : "risk";
  return `<span class="tag ${lvl}" title="${esc([...new Set(list.map(x => x.msg))].join("\n"))}">${bad ? `✕ ${bad}` : `! ${list.length}`} à revoir</span>`;
}
const HANDLE = `<span class="handle" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 5h10M3 8h10M3 11h10"/></svg></span>`;
const MOVE = `<div class="move"><button data-mv="-1" tabindex="-1" aria-label="Monter">▲</button><button data-mv="1" tabindex="-1" aria-label="Descendre">▼</button></div>`;
function targetChips(o) {
  return S.targets.map(f => {
    const c = cellInfo(o.camp, o.x, f); if (!c) return "";
    const low = c.base < 5;
    return `<span title="${esc(`${c.n} des ${c.base} élèves ${f} de 2025-26 avaient ${o.x} (corrélation, pas une règle)${low ? " · effectif trop faible" : ""}`)}">${f} <b>${Math.round(c.p * 100)} %</b>${low ? '<span class="lo">⚠</span>' : ""}</span>`;
  }).join("");
}
function cardHTML(k, i, s) {
  const o = OPT[k], t = tension(o);
  const cls = ["card", s && s.lvl, S.pinned === k && "pinned"].filter(Boolean).join(" ");
  const ic = s ? `<span class="state-ic ${s.lvl}">${s.lvl === "bad" ? "✕" : "!"}</span>` : "";
  const places = o.joker ? `${o.places} place${o.places > 1 ? "s" : ""} (plateforme)` : `${o.places} places`;
  const notes = `${s ? `<span class="st-msg">${esc(s.short)}</span> · ` : ""}${places} · ${o.nouveau ? "nouvelle option, pas d'historique" : `25-26 : ${aff(o)} affecté${aff(o) > 1 ? "s" : ""}`}`;
  const tags = `${o.nouveau ? `<span class="new" title="Option ajoutée à la campagne après le 18/12/2026">nouveau</span>` : ""}${o.joker ? `<span class="jkr" title="Module + JOKER : tu ne suis qu'un des deux modules du domaine">JOKER</span>` : ""}${o.lang ? `<span class="lng">${o.lang}</span>` : ""}${o.grp ? `<span class="grp" title="${o.grp} : ${GRP_TXT[o.grp]}">${o.grp}</span>` : ""}`;
  return `<div class="${cls}" role="listitem" data-key="${k}" tabindex="0" style="${dcol(o.dom)}" ${s ? `title="${esc(s.msg)}"` : ""}>
    <div class="l1"><span class="rk">${i + 1}</span><i class="sw"></i>${ic}<span class="code">${esc(o.label)}</span><span class="ttl">${esc(optTitles(o))}</span><span class="tags">${tags}</span></div>
    <div class="l2"><span class="nt">${notes}</span><span class="tg">${targetChips(o)}</span>${chgHTML(optCharge(o), o.modules.length > 1 ? "module le plus chargé" : "")}${t && t.hot ? `<span class="tens" title="Affectés en 2025-26 : ${aff(o)} pour ${o.places} places en 2026-27">serré</span>` : ""}</div>${HANDLE}${MOVE}
  </div>`;
}

/* ---------------- Fiche (panneau droit) ---------------- */
let hoverKey = null;
const fact = (label, value, sub) => `<div class="fact"><span class="fl">${label}</span><span class="fv">${value}</span><span class="fs">${sub}</span></div>`;
function langOf(m) {
  const t = m.langue || "", fr = /fran|french/i.test(t), en = /angl|english/i.test(t);
  return fr && en ? "FR / EN" : en ? "EN" : fr ? "FR" : "?";
}
function optLang(o) {
  if (o.lang) return o.lang === "EN" ? "Anglais" : "Français";
  const l = [...new Set(o.modules.map(c => langOf(M[c])))];
  return l.length === 1 ? ({ FR: "Français", EN: "Anglais", "FR / EN": "FR / EN" }[l[0]] || l[0]) : o.modules.map(c => `${c.slice(0, 3)} ${c.slice(3)} ${langOf(M[c])}`).join(" · ");
}
function prereqHTML(m) {
  const raw = m.prerequis;
  if (raw == null && m.hors_catalogue) return `<div class="rule pre none"><span class="pl">Prérequis</span>Aucun prérequis annoncé (ni dans le mail, ni dans la fiche CSC7422).</div>`;
  if (raw == null) return `<div class="rule pre none"><span class="pl">Prérequis</span>La fiche n'a pas de rubrique prérequis.</div>`;
  const parts = raw.replace(/\t/g, " ").split(/\s+-\s+|^-\s*/).map(x => x.trim().replace(/[,;]$/, "")).filter(Boolean);
  if (/^aucun/i.test(raw.trim())) return `<div class="rule pre none"><span class="pl">Prérequis</span>Aucun</div>`;
  return `<div class="rule pre"><span class="pl">Prérequis</span>${parts.length > 1 ? `<ul>${parts.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : esc(parts[0] || raw)}</div>`;
}
/* Règles de notes de la fiche, résumées (le texte exact reste dans « fiche »). */
const EVALKEY = {
  CSC4102: { lvl: "risk", tag: "Plafond", t: "Note de 1re session plafonnée à 9 si l'oral individuel (sur 10) est sous 5/10. 2e session : examen de 1h30, écrêté à 10." },
  PHY4102: { lvl: "risk", tag: "Plafond", t: "Note = ½ × max(CF1, min(CF2, 13)) + ½ × CC : le CF2 compte au plus 13." },
  MAT4103: { tag: "CF2", t: "CF1 (écrit 1h30, ni calculatrice ni documents) ; un CF2 est prévu." },
  MAT4102: { tag: "Pas de CF2", t: "Travail global (assiduité, séances, rapports) + examen final. Pas de CF2." },
  PHY4103: { tag: "Pas de CF2", t: "TP, BE, exercices, devoirs maison, examen final (CF1). Pas de CF2 ; des absences peuvent être pénalisées." },
  IMA4102: { tag: "Formule", t: "Note finale = sup(CC, moy(CC, C2)) : CC = moyenne des comptes rendus, C2 = contrôle écrit de 2e session." },
  IMA4103: { tag: "CC", t: "Contrôle continu : moyenne des comptes rendus de TP." },
  NET4102: { tag: "CF", t: "Surtout la note du contrôle de fin de module (CF) ; présence et TP comptent aussi." },
  NET4103: { tag: "Devoir", t: "Note finale = un devoir (D1)." },
  CSC4103: { tag: "CC + examen", t: "Contrôle continu + examen sur table ; présence obligatoire, peut influer sur la note." },
  CSC4104: { tag: "Pondération", t: "30 % cahier des charges, 30 % modèles et BDD, 40 % contrôle final." },
  SIC4101: { tag: "Parties", t: "Moyenne pondérée des notes de chaque partie (écrit ou TP selon l'intervenant) ; absences pénalisables." },
  SIC4102: { tag: "Écrit", t: "Contrôle écrit sur 20 (QCM, éventuellement questions courtes), sans document ni calculatrice ; absences pénalisables." },
};
function evalHTML(m) {
  const k = EVALKEY[m.code], full = [m.sections["Evaluation"], m.sections["Formule de l'évaluation"]].filter(Boolean);
  const text = [...new Set(full)].join("\n\n");
  return (k ? `<div class="rule evr ${k.lvl || ""}"><span class="tg2">${esc(k.tag)}</span>${esc(k.t)}</div>` : "") +
    (text ? `<details class="desc"><summary>Évaluation : texte exact de la fiche</summary><p>${esc(text)}</p></details>` : "");
}
function profsVap(code) {
  const byF = {};
  for (const p of D.profs.filter(x => x.module === code)) (byF[p.filiere] ||= []).push(p);
  return byF;
}
const lastName = n => { const w = n.trim().split(/\s+/), up = w.filter(x => x.length > 1 && x === x.toUpperCase()); return up.length && up.length < w.length ? up.join(" ") : w[w.length - 1]; };
const nice = n => n.toLowerCase().replace(/(^|[\s-])\S/g, c => c.toUpperCase());
function profsVapHTML(code) {
  const byF = profsVap(code), fs = Object.keys(byF).sort((a, b) => byF[b].some(p => p.vap_role === "resp") - byF[a].some(p => p.vap_role === "resp") || a.localeCompare(b));
  if (!fs.length) return `<p class="small faint">Aucun prof de ce module n'enseigne dans une pré-VAP.</p>`;
  return `<div class="kv">${fs.map(f => {
    const names = [...new Set(byF[f].map(p => p.prof))].map(n => {
      const r = byF[f].filter(p => p.prof === n && p.vap_role === "resp").map(p => p.vap_module);
      return `${esc(nice(lastName(n)))}${r.length ? ` <span class="faint">(resp. ${esc(r.join(", "))})</span>` : ""}`;
    });
    return `<span class="k">${f}</span><span>${names.join(", ")}</span>`;
  }).join("")}</div>`;
}
function prevapUse(code) { // modules de pré-VAP qui citent (explicite) ou recouvrent (thématique) ce module PSI/IRM
  const PV = D.prevap; if (!PV) return "";
  const fil = c => (PV.modules[c]?.filieres || []).filter(f => FILIERES.includes(f)).join(", ");
  const expl = Object.keys(PV.modules).filter(c => (PV.modules[c].cite_psi_irm || []).includes(code));
  const them = Object.keys(PV.lien_thematique || {}).filter(c => PV.lien_thematique[c].includes(code) && !expl.includes(c));
  const li = c => `<span class="k">${esc(c)}</span><span>${esc(PV.modules[c]?.titre || "")} <span class="faint">· ${esc(fil(c))}</span></span>`;
  return `<h4 style="margin:10px 0 4px;font-size:12px">Utile pour la pré-VAP</h4>` +
    (expl.length ? `<p class="small" style="margin:0 0 4px"><b>Cité dans la fiche</b> (prérequis explicite)</p><div class="kv">${expl.map(li).join("")}</div>` : "") +
    (them.length ? `<p class="small" style="margin:6px 0 4px"><b>Recouvrement de contenu</b> <span class="faint">(interprétation : la fiche ne cite pas ce module)</span></p><div class="kv">${them.map(li).join("")}</div>` : "") +
    (!expl.length && !them.length ? `<p class="small faint">Aucun module de pré-VAP ne le cite ni ne recoupe son contenu.</p>` : "");
}
const FRESH = { ok: "cohérent avec la fiche 2026-27", partiel: "en partie ancien ou isolé" };
function avisHTML(code) {
  const a = AV(code); if (!a) return "";
  const ul = l => (l && l.length ? `<ul class="av">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : "");
  return `<h4 style="margin:12px 0 4px;font-size:12px">Avis étudiants <span class="r">${a.n_avis} avis · ${esc(a.periode)}</span></h4>
    <p class="avis-res">${esc(a.resume)}</p>
    <div class="meta2">Charge ${chgHTML(a.charge)} ${CHG[a.charge]} · validation <b>${esc(a.validation)}</b> · <span class="badge ${a.fraicheur}">${FRESH[a.fraicheur] || ""}</span></div>
    ${a.plus?.length ? `<p class="avp"><b>+</b></p>${ul(a.plus)}` : ""}${a.moins?.length ? `<p class="avp"><b>−</b></p>${ul(a.moins)}` : ""}
    ${a.evaluation ? `<p class="small"><b>Évaluation :</b> ${esc(a.evaluation)}</p>` : ""}
    ${a.pour_qui ? `<p class="small"><b>Pour qui :</b> ${esc(a.pour_qui)}</p>` : ""}
    ${a.conseils?.length ? `<p class="avp"><b>Conseils</b></p>${ul(a.conseils)}` : ""}
    ${a.plan_2024_25 ? `<details class="desc"><summary>Contenu du module en 2024-25</summary>${a.plan_2024_25.blocs.map(b => `<p style="margin:6px 0 0"><b>${esc(b.theme)}</b></p>${ul(b.seances)}`).join("")}<p class="small">${esc(a.plan_2024_25.calendrier)} <span class="faint">(${esc(a.plan_2024_25.source)})</span></p></details>` : ""}
    <p class="disc">Ressentis individuels, souvent contradictoires : la fiche officielle fait foi.</p>`;
}
function moduleBlock(code) {
  const m = M[code]; if (!m) return "";
  const meta = [m.ects ? `${m.ects} ECTS` : "", m.heures ? `${m.heures} h programmées` : "", m.charge ? `${m.charge} h de charge` : "", langOf(m), m.periode ? `période ${esc(m.periode)}` : "", m.lieu || ""].filter(Boolean).join(" · ");
  const sec = m.sections;
  return `<section class="sec modblk" style="${dcol(m.dom)}"><h4><span class="mono">${esc(m.code)}</span>${esc(m.titre)}</h4>
    <div class="meta2">${meta}</div>
    ${prereqHTML(m)}<p class="nomin">Aucune note minimale n'est exigée pour entrer dans ce module (fiche).</p>
    ${evalHTML(m)}
    <div class="kv" style="margin-top:8px"><span class="k">Responsable</span><span>${esc((m.responsables || []).join(", ") || "—")}</span>
      ${m.equipe?.length ? `<span class="k">Équipe</span><span>${esc(m.equipe.map(nice).join(", "))}</span>` : ""}</div>
    ${avisHTML(code)}
    ${prevapUse(code)}
    <h4 style="margin:10px 0 4px;font-size:12px">Profs qu'on retrouve en pré-VAP</h4>${profsVapHTML(code)}
    ${sec["Acquis d'apprentissage"] || sec["Contenu"] ? `<details class="desc"><summary>Objectifs et contenu</summary><p>${esc([sec["Acquis d'apprentissage"], sec["Contenu"]].filter(Boolean).join("\n\n"))}</p></details>` : ""}
    ${m.hors_catalogue ? `<div class="rule risk"><span><b>Pas de fiche au catalogue pour ${esc(m.code)}.</b> Infos tirées du ${esc(m.hors_catalogue.source)}. ${m.hors_catalogue.responsables ? `Responsable de la fiche source : ${esc(m.hors_catalogue.responsables)}. ` : ""}${esc(m.hors_catalogue.ecarts || "")}</span></div>` : ""}
    <div class="links"><a href="${esc(m.url)}" target="_blank" rel="noopener">${esc(m.url_label || "fiche officielle")} ↗</a> <span class="faint">· mise à jour le ${esc(m.maj || "?")}</span></div>
  </section>`;
}
function devenirHTML(camp, x) {
  if (!x) return `<section class="sec"><h4>Devenir des élèves 2025-26</h4><p class="small faint">Option nouvelle en 2026-27 : aucune donnée de la promo 2025-26. Les chiffres du domaine MAT concernent MAT4102 / MAT4103, pas cette option.</p></section>`;
  const t = tableOf(camp), r = t.lignes.indexOf(x); if (r < 0) return "";
  const row = t.n[r], n = sum(row);
  const sorted = t.colonnes.map((f, c) => [f, row[c]]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 6), rest = sum(sorted.slice(6).map(a => a[1]));
  return `<section class="sec"><h4>Ceux qui avaient ${esc(x)} sont allés en <span class="r">${n} élèves · 25-26</span></h4>
    <div class="hbars">${top.map(([f, v]) => `<span class="f">${f}</span><span class="track"><span class="bar" style="width:${Math.max(2, v / n * 100)}%"></span></span><span class="v">${pct(v / n)}</span>`).join("")}
    ${rest ? `<span class="f faint">autres</span><span></span><span class="v faint">${pct(rest / n)}</span>` : ""}</div>
    <p class="disc">Pré-VAP du S8 des élèves de 2025-26 : une corrélation, pas une règle officielle.</p></section>`;
}
function targetHTML(o) {
  if (!o.x) return "";
  if (!S.targets.length) return `<section class="sec"><h4>Cible pré-VAP</h4><p class="small faint">Choisis une ou plusieurs filières (barre au-dessus des listes) : tu verras ici la part des élèves de 2025-26 de cette filière qui avaient <b>${esc(o.x)}</b>.</p></section>`;
  return `<section class="sec"><h4>Cible pré-VAP : qui avait ${esc(o.x)} ? <span class="r">élèves 2025-26</span></h4>
    ${S.targets.map(f => { const c = cellInfo(o.camp, o.x, f); if (!c) return "";
      return `<div class="cible-row"><b>${f}</b><span><b class="pc">${Math.round(c.p * 100)} %</b> avaient ${esc(o.x)} <span class="faint">(${c.n} / ${c.base})</span>${c.base < 5 ? ` <span class="sg">⚠ effectif trop faible</span>` : c.sig ? ` <span class="sg">· association significative</span>` : ""}
        <div class="tbar"><span style="width:${Math.max(1, c.p * 100)}%"></span></div>
        <span class="sg">${Math.round(c.pv * 100)} % des ${esc(o.x)} sont allés en ${f}</span></span></div>`; }).join("")}
    <p class="disc">Corrélation observée en 2025-26, pas une règle officielle : aucune pré-VAP n'exige de domaine.</p></section>`;
}
function mvBar(k) { // téléphone : déplacer l'option depuis sa fiche
  const c = campOf(k); if (!PHONE.matches || S.pinned !== k) return "";
  const o = S.order[c], i = o.indexOf(k);
  return `<div class="mv-bar"><span class="pos">Vœu n° ${i + 1} sur ${o.length} en ${c}</span><div class="mv-btns">
    <button class="ghost" data-mvs="-1" ${i === 0 ? "disabled" : ""}>▲ Monter</button>
    <button class="ghost" data-mvs="1" ${i === o.length - 1 ? "disabled" : ""}>▼ Descendre</button>
    <button class="ghost" data-mvs="top" ${i === 0 ? "disabled" : ""}>En 1er</button>
    <button class="ghost" data-mvs="end" ${i === o.length - 1 ? "disabled" : ""}>En dernier</button></div></div>`;
}
function moveTo(c, k, to) {
  const o = S.order[c].filter(x => x !== k), cur = S.order[c].indexOf(k);
  const at = { top: 0, end: o.length }[to] ?? Math.max(0, Math.min(o.length, cur + +to));
  o.splice(at, 0, k); S.order[c] = o; save(); render();
}
function renderDetail(k) {
  const el = $("#detail");
  if (!k || !OPT[k]) {
    el.removeAttribute("style");
    el.innerHTML = `<div class="empty"><b>Clique une option</b> pour voir la fiche de ses modules ici : prérequis, évaluation, profs, devenir des élèves.<p>Glisse les cartes pour les classer : <b>haut = préféré</b>, sans shotgun.</p><p class="faint">Clavier : Tab pour choisir, Maj + ↑/↓ pour déplacer, Échap pour fermer.</p></div>`;
    return;
  }
  const o = OPT[k], an = analyze(), s = an.st[k], t = tension(o), a = aff(o), rank = S.order[o.camp].indexOf(k) + 1;
  el.setAttribute("style", dcol(o.dom));
  const close = S.pinned === k ? `<button class="d-close" data-unpin title="Fermer (Échap)" aria-label="Fermer">✕</button>` : "";
  const cp = D.campagnes[o.camp];
  const tensSub = o.joker ? "même option en 2025-26 (pas de rapport avec les places affichées)" :
    t.over ? `plus que les ${o.places} places de cette année · serré` : t.hot ? `${pct(t.r)} des places de cette année · serré` : `${pct(t.r)} des places de cette année`;
  const grpSub = o.grp ? `${GRP_TXT[o.grp]} · exclut ${o.grp === "G1" ? "G2 (PHY, NET anglais)" : "G1 (SIC, CSC 4104, NET français)"} de l'autre campagne` : "aucune contrainte avec l'autre campagne";
  let h = `<div class="d-head">
    <div class="d-top"><span class="d-dom"><i></i>${DOM[o.dom]}</span><span>${o.camp} · vœu n° ${rank}</span>${close}</div>
    <h3><span class="mono">${esc(o.label)}</span>${o.lang ? ` <span class="lng">${o.lang}</span>` : ""}</h3>
    <div class="meta">${esc(optTitles(o))}${o.joker ? " · avec JOKER" : ""}</div></div>${mvBar(k)}
    <div class="facts">
      ${fact("Places 2026-27", o.places, o.joker ? "places affichées par la plateforme" : "ouvertes sur la plateforme")}
      ${o.nouveau ? fact("Affectés 2025-26", "—", "option ajoutée après le 18/12/2026, pas d'historique") : fact("Affectés 2025-26", a, tensSub)}
      ${fact("Langue", optLang(o), "d'après la plateforme et les fiches")}
      ${fact("Groupe imposé", o.grp || "aucun", grpSub)}
    </div><div class="d-body">`;
  if (s) h += `<div class="rule ${s.lvl}"><span class="state-ic ${s.lvl}">${s.lvl === "bad" ? "✕" : "!"}</span>${esc(s.msg)}</div>`;
  if (o.joker) h += `<div class="rule"><span><b>Module + JOKER</b> : tu ne suis qu'un des deux modules du domaine. ${o.camp === "PSI" ? "La plateforme affiche 1 place" : "La plateforme affiche 24 places"} pour cette option (places affichées, sans interprétation).</span></div>`;
  if (o.note) h += `<div class="rule"><span>Note de la plateforme : « ${esc(o.note)} »</span></div>`;
  h += targetHTML(o) + devenirHTML(o.camp, o.x);
  h += o.modules.map(moduleBlock).join("");
  h += `<section class="sec"><p class="small faint">Plateforme : <a href="${PLAT}${cp.id}" target="_blank" rel="noopener">${esc(cp.titre)} ↗</a> (connexion requise)</p></section>`;
  el.innerHTML = h + "</div>";
}

/* ---------------- Glisser-déposer & clavier ---------------- */
let drag = null;
function move(c, k, delta) {
  const o = S.order[c], i = o.indexOf(k), j = i + delta;
  if (j < 0 || j >= o.length) return;
  o.splice(i, 1); o.splice(j, 0, k); save(); render();
  const el = document.querySelector(`.card[data-key="${CSS.escape(k)}"]`); el && el.focus();
}
function pin(k) { S.pinned = S.pinned === k ? null : k; render(); }
$("#columns").addEventListener("pointerdown", e => {
  const card = e.target.closest(".card");
  if (!card || e.button !== 0 || e.target.closest(".move")) return;
  if (PHONE.matches && !e.target.closest(".handle")) return;
  drag = { card, key: card.dataset.key, camp: card.closest(".col").dataset.camp, y0: e.clientY, on: false };
});
document.addEventListener("pointermove", e => {
  if (!drag) return;
  if (!drag.on) {
    if (Math.abs(e.clientY - drag.y0) < 4) return;
    const r = drag.card.getBoundingClientRect();
    drag.on = true; drag.dy = e.clientY - r.top;
    drag.ph = document.createElement("div"); drag.ph.className = "placeholder"; drag.ph.style.height = r.height + "px";
    drag.card.after(drag.ph);
    Object.assign(drag.card.style, { left: r.left + "px", width: r.width + "px" });
    drag.card.classList.add("dragging");
  }
  drag.card.style.top = e.clientY - drag.dy + "px";
  if (PHONE.matches) { if (e.clientY < 110) scrollBy(0, -10); else if (e.clientY > innerHeight - 120) scrollBy(0, 10); }
  const list = drag.ph.parentElement;
  const next = [...list.querySelectorAll(".card:not(.dragging)")].find(c => { const r = c.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
  next ? list.insertBefore(drag.ph, next) : list.appendChild(drag.ph);
});
function endDrag() {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.on) { if (!PHONE.matches) pin(d.key); return; }
  S.order[d.camp] = [...d.ph.parentElement.children].filter(el => el !== d.card).map(el => (el === d.ph ? d.key : el.dataset.key));
  save(); render();
}
document.addEventListener("pointerup", endDrag);
document.addEventListener("pointercancel", endDrag);
$("#columns").addEventListener("click", e => {
  const b = e.target.closest("[data-mv]");
  if (b) { const card = b.closest(".card"); move(card.closest(".col").dataset.camp, card.dataset.key, +b.dataset.mv); return; }
  const card = e.target.closest(".card");
  if (PHONE.matches && card && !e.target.closest(".handle")) pin(card.dataset.key);
});
$("#mcamps").addEventListener("click", e => {
  const b = e.target.closest("[data-mcamp]"); if (!b) return;
  S.mcamp = b.dataset.mcamp; render(); scrollTo({ top: 0 });
});
$("#alerts").addEventListener("toggle", e => { if (e.target.matches("details.info")) INFO_OPEN = e.target.open; }, true);
$("#targets").addEventListener("click", e => {
  const b = e.target.closest("[data-t]"); if (!b) return;
  const f = b.dataset.t;
  S.targets = S.targets.includes(f) ? S.targets.filter(x => x !== f) : [...S.targets, f];
  save(); render();
});
$("#sheet-bg").addEventListener("click", () => { S.pinned = null; render(); });
$("#columns").addEventListener("keydown", e => {
  const card = e.target.closest(".card");
  if (!card) return;
  if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) { e.preventDefault(); pin(card.dataset.key); return; }
  if (!["ArrowUp", "ArrowDown"].includes(e.key)) return;
  e.preventDefault();
  const delta = e.key === "ArrowUp" ? -1 : 1;
  if (e.shiftKey) move(card.closest(".col").dataset.camp, card.dataset.key, delta);
  else (delta < 0 ? card.previousElementSibling : card.nextElementSibling)?.focus();
});
$("#columns").addEventListener("mouseover", e => {
  const c = e.target.closest(".card");
  if (!c || drag?.on || c.dataset.key === hoverKey) return;
  hoverKey = c.dataset.key; if (!S.pinned) renderDetail(hoverKey);
});
$("#columns").addEventListener("focusin", e => {
  const c = e.target.closest(".card");
  if (c && !S.pinned) { hoverKey = c.dataset.key; renderDetail(hoverKey); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && S.pinned) { S.pinned = null; render(); } });
$("#detail").addEventListener("click", e => {
  if (e.target.closest("[data-unpin]")) { S.pinned = null; render(); return; }
  const mv = e.target.closest("[data-mvs]");
  if (mv && S.pinned) moveTo(campOf(S.pinned), S.pinned, mv.dataset.mvs);
});

/* ---------------- En-tête : copier, réinitialiser, compte à rebours, thème ---------------- */
function voeuxText() {
  return CAMPS.map(c => {
    const cp = D.campagnes[c];
    return `Mes vœux ${c} — ${cp.titre}\n${PLAT}${cp.id}\n` + S.order[c].map((k, i) => `${i + 1}. ${optName(OPT[k])}${OPT[k].joker ? " (JOKER)" : ""}`).join("\n");
  }).join("\n\n") + "\n";
}
let toastT;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), 3200); }
$("#copy").addEventListener("click", async () => {
  const txt = voeuxText();
  try { await navigator.clipboard.writeText(txt); }
  catch (_) {
    const ta = document.createElement("textarea"); ta.value = txt; ta.style.cssText = "position:fixed;opacity:0";
    document.body.append(ta); ta.select();
    try { document.execCommand("copy"); } catch (__) { /* pas de presse-papiers */ }
    ta.remove();
  }
  toast("Vœux PSI et IRM copiés : recopie-les sur choix.telecom-sudparis.eu.");
});
$("#reset").addEventListener("click", () => {
  if (!confirm("Remettre PSI et IRM dans l'ordre par défaut (par domaine) ?")) return;
  S.order = defaultState().order; S.targets = []; save(); render(); toast("Ordre par défaut rétabli.");
});
function renderDeadline() {
  const end = new Date(D.date_limite), ms = end - new Date(), el = $("#deadline");
  if (ms <= 0) { el.textContent = "Campagnes clôturées"; el.classList.add("soon"); return; }
  const d = Math.floor(ms / 864e5), h = Math.floor((ms % 864e5) / 36e5);
  el.innerHTML = `<span class="wide">Clôture 3 janv. 22:00 · </span>${d ? `${d} j ` : ""}${h} h`;
  el.title = "Clôture des vœux PSI et IRM : dimanche 3 janvier 2027, 22:00";
  el.classList.toggle("soon", ms < 48 * 36e5);
}
$("#menu").addEventListener("click", () => {
  const open = !$(".top").classList.contains("menu-open");
  $(".top").classList.toggle("menu-open", open); $("#menu").setAttribute("aria-expanded", open);
});
document.addEventListener("click", e => { if (!e.target.closest("#menu, .actions")) { $(".top").classList.remove("menu-open"); $("#menu").setAttribute("aria-expanded", "false"); } });
document.querySelector(".tabs").addEventListener("click", e => {
  const b = e.target.closest("[data-view]"); if (!b) return;
  if (PHONE.matches) scrollTo({ top: 0 });
  for (const t of document.querySelectorAll(".tabs button")) t.setAttribute("aria-selected", t === b);
  for (const v of document.querySelectorAll("main.view")) v.hidden = v.id !== `view-${b.dataset.view}`;
  document.dispatchEvent(new CustomEvent("viewshown", { detail: b.dataset.view }));
});
function renderTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  $("#theme").innerHTML = dark ? `☀<span class="ph"> Mode clair</span>` : `☾<span class="ph"> Mode sombre</span>`; $("#theme").title = dark ? "Passer en mode clair" : "Passer en mode sombre";
}
$("#theme").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t; try { localStorage.setItem("voeux-theme", t); } catch (_) { /* stockage indisponible */ } renderTheme();
});

/* ---------------- Tout tenir dans l'écran ---------------- */
function fit() { // 11-12 lignes par colonne : hauteur disponible répartie (40 à 50 px), sinon la colonne défile
  const board = $(".board"), cols = $("#columns"); if (!board.clientHeight || PHONE.matches) return;
  const others = [...board.children].filter(c => c !== cols && c.offsetParent).reduce((t, c) => t + c.offsetHeight + 8, 0);
  const max = Math.max(...CAMPS.map(c => S.order[c].length));
  const h = Math.floor((board.clientHeight - 20 - others - 36) / max);
  document.documentElement.style.setProperty("--card-h", `${Math.max(40, Math.min(50, h))}px`);
}
new ResizeObserver(fit).observe($(".board"));

/* ---------------- Calendrier S8 ---------------- */
/* Relevé des agendas (psi_irm/agenda/agenda_S8_2027.json) : on ne garde que les séances qui citent un des 13 modules.
   Code défensif : DATA.agenda peut être null, une liste, ou {evenements|seances|events:[…]} ou {modules:{code:[…]}}. */
const EVAL_RE = /examen|contr[ôo]le|\bCF\d?\b|\bCC\b|\bDS\b|soutenance|[ée]valuation|rattrapage/i;
const knownCode = c => !!(M[c] || D.prevap?.modules?.[c]);
const GEN = "GEN"; // pseudo-code : blocs génériques sans code de module (« Cours PSI/IRM 2A »…)
function agendaEvents() {
  const A = D.agenda; if (!A) return null;
  const list = Array.isArray(A) ? A : A.evenements || A.seances || A.events || [];
  const seen = new Map();
  for (const e of list) {
    if (!e || typeof e.date !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(e.date)) continue;
    const title = String(e.titre || e.title || e.name || e.label || "");
    const codes = [...new Set([...(Array.isArray(e.codes) ? e.codes : []), ...(Array.isArray(e.codes_detectes) ? e.codes_detectes : []), ...(title.match(/[A-Z]{3} ?\d{4}/g) || []).map(c => c.replace(" ", ""))])].filter(knownCode);
    const debut = String(e.debut || e.start || "08:30").slice(0, 5), fin = String(e.fin || e.end || debut).slice(0, 5);
    if (!/^\d{1,2}:\d{2}$/.test(debut) || !/^\d{1,2}:\d{2}$/.test(fin)) continue;
    const key = `${e.date.slice(0, 10)}|${debut}|${fin}|${title}`;
    if (seen.has(key)) continue;
    seen.set(key, { date: e.date.slice(0, 10), debut: debut.padStart(5, "0"), fin: fin.padStart(5, "0"), titre: title, codes: codes.length ? codes : [GEN], type: e.type || "", salles: e.salle ? [e.salle] : [], groupes: e.groupes || "", eval: /^(CF|CC)\d?\b|\bCF\d\b/.test(title) || (EVAL_RE.test(title) && !/^cours/i.test(title)) });
  }
  return [...seen.values()].sort((a, b) => a.date.localeCompare(b.date) || a.debut.localeCompare(b.debut));
}
let CAL = { mode: "tout", off: new Set() }, CAL_DAYS = {}, popDate = null;
const isoOf = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const calDom = c => (c === GEN ? "autre" : c.slice(0, 3) in DOM ? c.slice(0, 3) : "autre");
const calLab = c => (c === GEN ? "Blocs génériques" : c);
function wantedModules() { // modules des 3 premiers vœux de chaque liste
  return [...new Set(CAMPS.flatMap(c => S.order[c].slice(0, 3)).flatMap(k => OPT[k].modules))];
}
function renderCalendar() {
  const evs = agendaEvents(), grid = $("#cal-grid");
  closeDay();
  if (!evs || !evs.length) {
    $("#cal-picks").innerHTML = ""; $("#cal-legend").innerHTML = ""; $("#cal-summary").innerHTML = "";
    grid.className = "cal-grid"; grid.removeAttribute("style");
    const A = D.agenda;
    grid.innerHTML = `<div class="empty-state"><b>Emploi du temps S8 pas encore publié</b>
      <p>${A ? `L'agenda de la promo 2A a été relevé${A.extrait_le ? ` le ${esc(fmtDM(A.extrait_le))}` : ""}, mais aucune séance ne cite un module PSI/IRM.` : "Aucun relevé d'agenda n'est disponible."}</p>
      <p>Les séances apparaîtront ici dès qu'elles seront dans l'agenda de la promo 2A (régénère le site avec <span class="mono">build_data.py</span>).</p>
      <p class="faint small">En attendant : chaque module compte 30 h programmées d'après les fiches, sans période précise.</p></div>`;
    return;
  }
  const mode = CAL.mode, mine = new Set(wantedModules());
  const present = new Set(evs.flatMap(e => e.codes));
  const codes = [...Object.keys(M).sort(), ...[...present].filter(c => c !== GEN && !M[c]).sort(), GEN];
  const shown = codes.filter(c => !CAL.off.has(c) && (mode === "tout" || mine.has(c) || c === GEN));
  $("#cal-picks").innerHTML = `<div class="seg" role="group" aria-label="Modules affichés">${[["tout", "Tous les modules"], ["voeux", "Mes 3 premiers vœux"]].map(([v, l]) => `<button data-calmode="${v}" aria-pressed="${mode === v}">${l}</button>`).join("")}</div>
    <div class="cal-chips">${codes.map(c => `<button class="chip" data-calmod="${c}" aria-pressed="${shown.includes(c)}" style="${dcol(calDom(c))}"><i></i>${calLab(c)}</button>`).join("")}</div>`;
  $("#cal-legend").innerHTML = `<span><span class="k mine"></span>module (couleur de la discipline)</span><span>◆ évaluation</span><span>gris = bloc sans code de module</span><span>agenda promo 2A${D.agenda.extrait_le ? ` · relevé du ${esc(fmtDM(D.agenda.extrait_le))}` : ""}</span>`;
  const list = evs.filter(e => e.codes.some(c => shown.includes(c)));
  CAL_DAYS = {};
  for (const e of list) (CAL_DAYS[e.date] ||= []).push(e);
  const per = c => list.filter(e => e.codes.includes(c));
  const hours = c => sum(per(c).map(e => Math.max(0, mins(e.fin) - mins(e.debut)))) / 60;
  const mods = Object.keys(M).filter(c => shown.includes(c));
  const none = mods.filter(c => !evs.some(e => e.codes.includes(c)));
  const onlyCF = mods.filter(c => { const p = evs.filter(e => e.codes.includes(c)); return p.length && p.every(e => e.eval); });
  const gen = evs.filter(e => e.codes.includes(GEN)).length;
  $("#cal-summary").innerHTML = `<div class="rule risk" style="flex:1 1 100%;margin:0"><span class="state-ic risk">!</span><span><b>Calendrier détaillé PSI / IRM pas encore publié pour tous les modules.</b> ${none.length ? `Rien sous leur code : ${none.join(", ")}. ` : ""}${onlyCF.length ? `Seulement le CF1 : ${onlyCF.join(", ")}. ` : ""}Les cours PSI/IRM sont publiés en blocs génériques « Cours PSI/IRM 2A » (${gen} séances publiées, sans module).</span></div>` +
    mods.filter(c => per(c).length).map(c => `<div class="stat" style="${dcol(calDom(c))}"><b>${c}</b><span>${per(c).length} séance${per(c).length > 1 ? "s" : ""} · ${Math.round(hours(c))} h</span><span class="faint">${fmtDM(per(c)[0].date)} → ${fmtDM(per(c).at(-1).date)}</span></div>`).join("") +
    [...present].filter(c => c !== GEN && !M[c] && shown.includes(c)).map(c => `<div class="stat"><b>${c}</b><span>${per(c).length} séances · pré-VAP ${esc((D.prevap.modules[c].filieres || []).join(", "))}</span></div>`).join("");
  if (!list.length) { grid.className = "cal-grid"; grid.removeAttribute("style"); grid.innerHTML = `<div class="empty-state"><b>Aucune séance pour ce filtre</b></div>`; return; }
  const first = dateOf(list[0].date), last = dateOf(list.at(-1).date);
  const mondays = [];
  const m0 = new Date(first); m0.setDate(m0.getDate() - ((m0.getDay() + 6) % 7));
  for (let d = m0; d <= last; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) mondays.push(d);
  const cells = {};
  for (const e of list) (cells[`${e.date}|${half(e.debut)}`] ||= []).push(e);
  if (PHONE.matches) {
    grid.className = "cal-grid agenda"; grid.removeAttribute("style");
    grid.innerHTML = mondays.map(w => {
      const days = [0, 1, 2, 3, 4, 5, 6].map(di => new Date(w.getFullYear(), w.getMonth(), w.getDate() + di)).filter(d => CAL_DAYS[isoOf(d)]).map(d => {
        const l = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "short" });
        return `<div class="ag-day"><div class="ag-date">${l.charAt(0).toUpperCase() + l.slice(1)}</div>${CAL_DAYS[isoOf(d)].map(e => agRow(e)).join("")}</div>`;
      });
      return days.length ? `<div class="ag-week"><div class="ag-wh">Semaine du ${fmtDM(isoOf(w))}</div>${days.join("")}</div>` : "";
    }).join("");
    return;
  }
  const dayNames = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi"];
  let g = `<div class="h corner">semaine du</div>` + mondays.map(w => `<div class="h">${fmtDM(isoOf(w))}</div>`).join("");
  for (let di = 0; di < 5; di++) for (const h of ["am", "pm"]) {
    g += `<div class="rowh ${h}">${h === "am" ? `<b>${dayNames[di]}</b> matin` : "après-midi"}</div>`;
    for (const w of mondays) {
      const key = isoOf(new Date(w.getFullYear(), w.getMonth(), w.getDate() + di)), cell = cells[`${key}|${h}`] || [];
      const seenC = new Set();
      const chips = cell.flatMap(e => e.codes.filter(c => shown.includes(c)).map(c => ({ e, c }))).filter(({ e, c }) => { const k = `${c}|${e.eval}`; if (seenC.has(k)) return false; seenC.add(k); return true; });
      g += `<div class="cell ${h} ${CAL_DAYS[key] ? "has" : ""}" data-date="${key}" role="button" tabindex="0" title="${fmtD(key)} : clic pour le détail de la journée">${
        chips.map(({ e, c }) => `<span class="ev ${c === GEN ? "promo" : "mine"} ${e.eval ? "isev" : ""}" style="${dcol(calDom(c))}" title="${esc(e.titre)} · ${e.debut}-${e.fin}">${c === GEN ? "" : `<i class="sw"></i>`}${e.eval ? "◆ " : ""}${c === GEN ? "PSI/IRM" : c}</span>`).join("")}</div>`;
    }
  }
  grid.className = "cal-grid scroll many";
  grid.style.gridTemplateRows = "auto repeat(10, minmax(34px, auto))";
  grid.style.gridTemplateColumns = `118px repeat(${mondays.length}, minmax(84px, 1fr))`;
  grid.innerHTML = g;
}
function agRow(e) {
  const code = e.codes[0];
  return `<div class="ag-row ${code === GEN ? "promo" : "mine"} ${e.eval ? "isev" : ""}" style="${dcol(calDom(code))}"><span class="t">${e.debut}<span class="faint">${e.fin}</span></span>
    <span class="w">${code === GEN ? "" : `<i class="sw"></i>`}<b>${e.eval ? "◆ " : ""}${code === GEN ? "" : esc(e.codes.join(", "))}</b><span class="ttl">${esc(e.titre)}</span>${e.salles.length ? `<span class="faint">${esc(e.salles.join(", "))}</span>` : ""}</span></div>`;
}
function openDay(date, anchor) {
  const pop = $("#cal-pop"), evs = CAL_DAYS[date] || [];
  const d = dateOf(date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  pop.innerHTML = `<div class="pop-head"><b>${d.charAt(0).toUpperCase() + d.slice(1)}</b><button class="d-close" data-close aria-label="Fermer">✕</button></div>
    <div class="pop-body">${evs.length ? evs.map(e => `<div class="pr mine ${e.eval ? "isev" : ""}" style="${dcol(calDom(e.codes[0]))}"><span class="t">${e.debut}–${e.fin}</span>
      <span class="w"><i class="sw"></i><b>${esc(e.codes[0] === GEN ? "PSI/IRM" : e.codes.join(", "))}</b><br><span class="muted">${esc(e.titre)}</span><br><span class="faint">${[e.eval ? "◆ évaluation" : "", e.type, e.salles.join(", "), e.groupes].filter(Boolean).map(esc).join(" · ")}</span></span></div>`).join("") : `<p class="faint small pad">Rien de prévu ce jour-là.</p>`}</div>`;
  pop.hidden = false; popDate = date;
  const r = anchor.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
  let x = r.right + 6; if (x + pw > innerWidth - 8) x = r.left - pw - 6; if (x < 8) x = 8;
  let y = r.top; if (y + ph > innerHeight - 8) y = Math.max(56, innerHeight - ph - 8);
  Object.assign(pop.style, { left: `${x}px`, top: `${y}px` });
  for (const c of document.querySelectorAll("#cal-grid .cell.on")) c.classList.remove("on");
  for (const c of document.querySelectorAll(`#cal-grid .cell[data-date="${date}"]`)) c.classList.add("on");
}
function closeDay() { $("#cal-pop").hidden = true; popDate = null; for (const c of document.querySelectorAll("#cal-grid .cell.on")) c.classList.remove("on"); }
$("#cal-grid").addEventListener("click", e => {
  const c = e.target.closest(".cell[data-date]"); if (!c) return;
  popDate === c.dataset.date ? closeDay() : openDay(c.dataset.date, c);
});
$("#cal-grid").addEventListener("keydown", e => {
  const c = e.target.closest(".cell[data-date]");
  if (c && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openDay(c.dataset.date, c); }
});
document.addEventListener("click", e => { if ((popDate && !e.target.closest("#cal-pop, #cal-grid .cell")) || e.target.closest("[data-close]")) closeDay(); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && popDate) closeDay(); });
$("#cal-picks").addEventListener("click", e => {
  const m = e.target.closest("[data-calmode]");
  if (m) { CAL.mode = m.dataset.calmode; renderCalendar(); return; }
  const c = e.target.closest("[data-calmod]");
  if (c) { CAL.off.has(c.dataset.calmod) ? CAL.off.delete(c.dataset.calmod) : CAL.off.add(c.dataset.calmod); renderCalendar(); }
});
document.addEventListener("viewshown", e => { if (e.detail === "calendrier") renderCalendar(); else closeDay(); });

renderTheme(); renderLegend(); renderDeadline(); render();
setInterval(renderDeadline, 60e3);
