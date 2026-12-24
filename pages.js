"use strict";
/* Pages Comparer, Profs, Parcours 2025-26 et Sources. S'appuie sur les globales de app.js (D, M, OPT, S, $, esc, …). */

function OPT_OF(code) { return Object.values(OPT).find(o => o.modules.includes(code) && !o.joker) || Object.values(OPT).find(o => o.modules.includes(code)); }
const MODCAMP = Object.fromEntries(Object.keys(M).map(c => [c, OPT_OF(c).camp]));
const ROWS = Object.keys(M).sort((a, b) => CAMPS.indexOf(MODCAMP[a]) - CAMPS.indexOf(MODCAMP[b]) || a.localeCompare(b));

function goto(code) { // ouvrir la fiche de l'option qui contient ce module, dans Classement
  const o = OPT_OF(code);
  S.pinned = o.id; if (PHONE.matches) S.mcamp = o.camp;
  document.querySelector('.tabs [data-view="classement"]').click();
  render();
}
const modLink = c => `<button class="linkbtn mod" data-goto="${c}" style="${dcol(M[c].dom)}" title="Ouvrir la fiche dans Classement"><i></i>${esc(c)}</button>`;
document.addEventListener("click", e => { const b = e.target.closest("[data-goto]"); if (b) goto(b.dataset.goto); });
const head = (top, title, meta = "", dom = null) => `<div class="d-head" ${dom ? `style="${dcol(dom)}"` : ""}><div class="d-top">${top}</div><h3>${title}</h3>${meta ? `<div class="meta">${meta}</div>` : ""}</div>`;
const sec = (title, body, right = "") => `<section class="sec"><h4>${title}${right ? `<span class="r">${right}</span>` : ""}</h4>${body}</section>`;

/* ---------- Matrice générique (Profs, Parcours) ---------- */
// rows : [{ key, label, title, group, dom, extra }]
function matrix(el, { rows, cell, colHead, rowH = 28, sel = {}, footer = null, corner = "Module" }) {
  let h = `<div class="hd"></div><div class="hd left">${corner}</div>` + FILIERES.map(f =>
    `<button class="hd col ${sel.f === f && !sel.k ? "sel" : ""}" data-f="${f}">${f}${colHead ? `<span class="faint">${colHead(f)}</span>` : ""}</button>`).join("");
  let prev = null;
  const tpl = ["38px"];
  for (const r of rows) {
    const first = r.group !== prev; prev = r.group;
    if (first && tpl.length > 1) { h += `<div class="gap"></div>`; tpl.push("6px"); }
    tpl.push(`${rowH}px`);
    h += `<div class="cp ${first ? "first" : ""}">${first ? r.group : ""}</div>
      <button class="rl ${first ? "first" : ""} ${sel.k === r.key && !sel.f ? "sel" : ""}" data-k="${esc(r.key)}" style="${dcol(r.dom)}" title="${esc(r.title)}"><span class="mono">${esc(r.label)}</span><span class="t">${esc(r.title)}</span>${r.extra || ""}</button>`;
    for (const f of FILIERES) {
      const c = cell(r.key, f);
      h += `<button class="c ${sel.k === r.key && sel.f === f ? "sel" : ""} ${c.cls || ""}" data-k="${esc(r.key)}" data-f="${f}" style="${c.style || ""}" title="${esc(c.title || "")}">${c.html || ""}</button>`;
    }
  }
  if (footer) {
    h += `<div class="gap"></div>`; tpl.push("6px", `${rowH}px`);
    h += `<div class="cp first"></div><div class="rl first foot">${footer.label}</div>` + FILIERES.map(f => `<div class="c foot">${footer.cell(f)}</div>`).join("");
  }
  el.innerHTML = h;
  el.style.gridTemplateRows = tpl.join(" ");
}
for (const id of ["#profs-mx", "#pc-mx"]) { // survol : on surligne la ligne et la colonne
  const el = $(id);
  el.addEventListener("mouseover", e => {
    const c = e.target.closest(".c[data-k]");
    for (const x of el.querySelectorAll(".hl")) x.classList.remove("hl");
    if (!c) return;
    el.querySelector(`.rl[data-k="${CSS.escape(c.dataset.k)}"]`)?.classList.add("hl");
    el.querySelector(`.hd[data-f="${CSS.escape(c.dataset.f)}"]`)?.classList.add("hl");
  });
  el.addEventListener("mouseleave", () => { for (const x of el.querySelectorAll(".hl")) x.classList.remove("hl"); });
}

/* ---------- Page Profs ---------- */
let PS = {};
const ROLE = { resp: "responsable", equipe: "équipe" };
function shared(code, f) {
  const hits = D.profs.filter(p => p.module === code && p.filiere === f);
  return { hits, lvl: hits.some(p => p.vap_role === "resp") ? 2 : hits.length ? 1 : 0 };
}
const rowsModules = () => ROWS.map(c => ({ key: c, label: c, title: M[c].titre, group: MODCAMP[c], dom: M[c].dom }));
function renderProfs() {
  if (PHONE.matches) { $("#profs-mx").innerHTML = ""; $("#profs-side").innerHTML = profsSide(); return; }
  matrix($("#profs-mx"), {
    rows: rowsModules(), sel: PS, rowH: 30,
    cell: (k, f) => {
      const { hits, lvl } = shared(k, f);
      return lvl ? { html: lvl === 2 ? "●" : "○", cls: `mark m${lvl}`, title: [...new Set(hits.map(p => `${nice(p.prof)} (${ROLE[p.vap_role]} ${p.vap_module})`))].join(" · ") } : {};
    },
    footer: { label: "modules liés", cell: f => { const n = ROWS.filter(k => shared(k, f).lvl).length; return n ? `<b>${n}</b>` : `<span class="faint">0</span>`; } },
  });
  $("#profs-side").innerHTML = profsSide();
}
const back = (label = "Toutes les filières") => (PHONE.matches ? `<button class="back" data-back>← ${label}</button>` : "");
const linkedTo = f => ROWS.map(k => ({ k, ...shared(k, f) })).filter(x => x.lvl).sort((a, b) => b.lvl - a.lvl);
function vapBlock(f) {
  const codes = D.prevap?.filieres?.[f];
  if (codes) return codes.map(c => `<div class="vapmod"><span class="mono"><b>${esc(c)}</b></span> ${esc(D.prevap.modules[c]?.titre || "fiche absente du catalogue")}</div>`).join("");
  return (D.vap[f] || []).map(v => `<div class="vapmod"><span class="mono"><b>${esc(v.code)}</b></span> ${esc(v.titre)}</div>`).join("");
}
function profsSide() {
  const { k, f } = PS;
  if (k && f) {
    const { hits } = shared(k, f), m = M[k], people = [...new Set(hits.map(p => p.prof))];
    return back() + head(`${modLink(k)}<span>×</span><b>${f}</b>`, esc(m.titre), "", m.dom) + `<div class="d-body">` +
      sec("Profs en commun", people.length ? people.map(n => {
        const h = hits.filter(p => p.prof === n);
        return `<div class="person"><b>${esc(nice(n))}</b><span class="small muted">dans ce module : ${ROLE[h[0].role]} · en pré-VAP : ${h.map(p => `${ROLE[p.vap_role]} de ${p.vap_module}`).join(", ")}</span></div>`;
      }).join("") : `<p class="faint small">Aucun.</p>`) +
      sec(`Modules de la pré-VAP ${f}`, vapBlock(f)) + `</div>`;
  }
  if (f) {
    const linked = linkedTo(f);
    return back() + head("Filière", f, `${linked.length} module${linked.length > 1 ? "s" : ""} PSI/IRM avec un prof de cette pré-VAP`) + `<div class="d-body">` +
      sec("Modules PSI/IRM liés", linked.length ? `<div class="kv">${linked.map(x => `<span class="k">${x.lvl === 2 ? "●" : "○"} ${modLink(x.k)}</span><span>${esc([...new Set(x.hits.map(p => nice(lastName(p.prof))))].join(", "))} <span class="faint">${MODCAMP[x.k]}</span></span>`).join("")}</div>`
        : `<p class="small">Aucun : les profs de cette pré-VAP n'enseignent pas en PSI/IRM.</p>`) +
      sec("Modules de la pré-VAP", vapBlock(f)) + `</div>`;
  }
  if (k) {
    const m = M[k], links = FILIERES.map(f => ({ f, ...shared(k, f) })).filter(x => x.lvl);
    return back() + head(`${modLink(k)}<span>${MODCAMP[k]}</span>`, esc(m.titre), "", m.dom) + `<div class="d-body">` +
      sec("Équipe du module", `<div class="person"><b>${esc((m.responsables || []).join(", ") || "—")}</b><span class="small muted">responsable${m.equipe?.length ? ` · avec ${esc(m.equipe.map(nice).join(", "))}` : ""}</span></div>`) +
      sec("On les retrouve en pré-VAP", links.length ? `<div class="kv">${links.map(x => `<span class="k">${x.lvl === 2 ? "●" : "○"} ${x.f}</span><span>${esc([...new Set(x.hits.map(p => `${nice(lastName(p.prof))} (${p.vap_module})`))].join(", "))}</span>`).join("")}</div>` : `<p class="faint small">Aucune pré-VAP.</p>`) + `</div>`;
  }
  const all = FILIERES.map(f => ({ f, l: linkedTo(f) })).sort((a, b) => b.l.length - a.l.length);
  return head("Vue d'ensemble", "Profs communs PSI/IRM ↔ pré-VAP", `Un prof que tu as en PSI/IRM et qu'on retrouve en pré-VAP : utile pour un premier contact. Ce n'est pas un critère de choix.${PHONE.matches ? " Touche une filière pour le détail." : ""}`) +
    `<div class="d-body">${sec("Par filière", `<div class="frows">${all.map(({ f, l }) => `<button class="frow" data-f="${f}"><b>${f}</b><span class="n">${l.length}</span><span class="codes">${l.length ? l.map(x => esc(x.k)).join(" · ") : `<span class="faint">aucun prof commun</span>`}</span></button>`).join("")}</div>`)}</div>`;
}
$("#profs-mx").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const n = { k: b.dataset.k, f: b.dataset.f };
  PS = PS.k === n.k && PS.f === n.f ? {} : n; renderProfs();
});
$("#profs-side").addEventListener("click", e => {
  if (e.target.closest("[data-back]")) { PS = {}; renderProfs(); scrollTo({ top: 0 }); return; }
  const b = e.target.closest(".frow"); if (b) { PS = { f: b.dataset.f }; renderProfs(); scrollTo({ top: 0 }); }
});

/* ---------- Page Parcours 25-26 ---------- */
let PC = { set: "PSI", mode: "pris" };
const SETS = {
  PSI: { table: T.PSI_x_S8, cells: D.parcours.cellules.PSI, group: "PSI", titles: { CSC: "Informatique", SIC: "Signal", PHY: "Physique" } },
  IRM: { table: T.IRM_x_S8, cells: D.parcours.cellules.IRM, group: "IRM", titles: { IMA: "Image", MAT: "Maths", "NET-FR": "Réseaux (FR)", "NET-EN": "Réseaux (EN)" } },
  combo: { table: T.combo_x_S8, cells: D.parcours.cellules.combo, group: "PSI+IRM", titles: {} },
};
function pcInfo(set, x, f) {
  const S_ = SETS[set], t = S_.table, r = t.lignes.indexOf(x), c = t.colonnes.indexOf(f);
  const n = t.n[r][c], base = sum(t.n.map(l => l[c])), rowN = sum(t.n[r]);
  const cell = S_.cells.find(z => z.x === x && z.y === f);
  return { n, base, rowN, p: base ? n / base : 0, pv: rowN ? n / rowN : 0, sig: !!cell?.sig, lift: cell?.lift, q: cell?.q_bh };
}
function heatStyle(v) { // séquentiel marine, clair → foncé
  if (!v) return "";
  const a = Math.round(6 + Math.min(1, v / 0.8) * 74);
  return `background:color-mix(in srgb, var(--heat) ${a}%, var(--surface));${a > 45 ? "color:var(--surface);" : ""}`;
}
const f1 = x => String(x).replace(".", ",");
function renderParcours() {
  for (const b of $("#pc-set").children) b.setAttribute("aria-pressed", b.dataset.set === PC.set);
  for (const b of $("#pc-mode").children) b.setAttribute("aria-pressed", b.dataset.mode === PC.mode);
  const set = SETS[PC.set], t = set.table;
  $("#pc-title").textContent = PC.mode === "pris" ? "Ce qu'avaient pris les élèves de chaque pré-VAP" : "Où sont allés ceux qui avaient pris chaque domaine";
  $("#pc-hint").innerHTML = (PC.mode === "pris"
    ? "lire par colonne · ex. 95 % des élèves de MSA avaient MAT en IRM"
    : "lire par ligne · ex. 62 % de ceux qui avaient MAT sont allés en MSA") + " · promo 2025-26 · cadre = association significative (Fisher unilatéral, q < 0,05)";
  const rows = t.lignes.map((x, i) => ({
    key: x, label: x, title: set.titles[x] || x.replace(/\+/g, " + "), group: set.group, dom: x.slice(0, 3),
    extra: `<span class="n faint">${sum(t.n[i])}</span>`,
  }));
  matrix($("#pc-mx"), {
    rows, sel: PC, rowH: 32, corner: "Domaine · élèves",
    colHead: f => (PC.mode === "pris" ? ` n=${sum(t.n.map(l => l[t.colonnes.indexOf(f)]))}` : ""),
    cell: (x, f) => {
      const c = pcInfo(PC.set, x, f), v = PC.mode === "pris" ? c.p : c.pv, low = PC.mode === "pris" && c.base < 5;
      return {
        html: v >= 0.005 ? Math.round(v * 100) : "", style: heatStyle(v), cls: `${low ? "low" : ""} ${c.sig ? "sig" : ""}`,
        title: `${x} × ${f} : ${c.n} / ${c.base} des ${f} avaient ${x} (${pct(c.p)}) · ${c.n} / ${c.rowN} de ceux qui avaient ${x} sont allés en ${f} (${pct(c.pv)})${c.sig ? " · association significative" : ""}${low ? " · effectif trop faible" : ""}`,
      };
    },
  });
  $("#pc-side").innerHTML = pcSide();
  $("#pc-3a").innerHTML = table3A() + prereqPrevapHTML();
}
function table3A() {
  const v = D.parcours.prevap_vers_3A, K = ["même filière", "autre filière", "international/externe"];
  const rowOf = (lab, o, cls = "") => { const n = sum(K.map(k => o[k] || 0)); return `<tr class="${cls}"><td>${lab}</td><td>${n}</td>${K.map(k => `<td class="${o[k] ? "" : "lo"}">${n ? f1(Math.round((o[k] || 0) / n * (cls ? 1000 : 100)) / (cls ? 10 : 1)) : 0} %</td>`).join("")}</tr>`; };
  return `<div class="tbl-wrap"><h3>Pré-VAP → 3A (promo 2025-26) : la pré-VAP n'engage pas</h3>
    <table class="tbl"><thead><tr><th>Pré-VAP</th><th>élèves</th><th>même filière</th><th>autre filière</th><th>international / externe</th></tr></thead><tbody>
    ${rowOf("Toutes", v.global, "tot")}${FILIERES.filter(f => v.par_prevap[f]).map(f => rowOf(f, v.par_prevap[f])).join("")}</tbody></table></div>`;
}
/* Prérequis des modules de pré-VAP (catalogue, relevé du 18/12/2026) et lien avec PSI/IRM */
function shortReq(t) {
  if (t == null || t === "") return `<span class="faint">aucun prérequis renseigné</span>`;
  const x = t.replace(/\t/g, " ").replace(/^-\s*/, "").replace(/\s+/g, " ").trim();
  return x.length > 170 ? `<details><summary>« ${esc(x.slice(0, 150))}… »</summary>« ${esc(x)} »</details>` : `« ${esc(x)} »`;
}
function prereqPrevapHTML() {
  const PV = D.prevap; if (!PV) return "";
  const lien = c => {
    const m = PV.modules[c], ex = m?.cite_psi_irm || [], th = (PV.lien_thematique?.[c] || []).filter(x => !ex.includes(x));
    return (ex.length ? `<b>explicite</b> : ${ex.map(esc).join(", ")}` : "") + (ex.length && th.length ? "<br>" : "") +
      (th.length ? `<span class="muted">thématique (interprétation) : ${th.map(esc).join(", ")}</span>` : "") + (!ex.length && !th.length ? `<span class="faint">—</span>` : "");
  };
  const rows = FILIERES.flatMap(f => (PV.filieres[f] || []).map((c, i, a) => {
    const m = PV.modules[c];
    return `<tr class="${i === 0 ? "first" : "next"}"><td class="fil"><b>${f}</b></td><td class="l mod"><a href="${esc(m?.url || "#")}" target="_blank" rel="noopener" class="mono">${esc(c)}</a> ${esc(m?.titre || "fiche absente du catalogue")}</td><td class="l" data-lab="Prérequis">${m?.titre ? shortReq(m.prerequis) : `<span class="faint">pas de fiche</span>`}</td><td class="l" data-lab="Lien PSI / IRM">${lien(c)}</td></tr>`;
  })).join("");
  return `<div class="tbl-wrap" style="margin-top:18px"><h3>Prérequis des modules de pré-VAP et lien avec PSI / IRM</h3>
    <div class="rule pre" style="margin:0 0 8px"><span class="pl">Ce que disent les fiches</span><ul>
      <li><b>Aucun module de pré-VAP n'exige formellement un domaine PSI/IRM</b>, et aucun ne fixe de note minimale.</li>
      <li>Seul <b>CSC4509 (ASR)</b> cite des modules PSI/IRM : CSC4102, CSC4103 (« bonne pratique ») et NET4102.</li>
      <li>Lien d'acquis plausible (recouvrement de contenu, interprétation) : <b>DSI, JIN, ASR</b> avec CSC en PSI ; <b>EOE</b> avec PHY ; DATAPAC avec signal/image.</li>
      <li><b>MSA</b> (95 % MAT) et <b>HTI</b> (80 % IMA) : aucun prérequis ne l'explique. C'est de l'anticipation.</li></ul></div>
    <table class="tbl req"><thead><tr><th>Filière</th><th class="l">Module S8</th><th class="l">Prérequis (citation de la fiche)</th><th class="l">Lien PSI / IRM</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="disc">Fiches du catalogue relevées le 18/12/2026. PHY4528 (SEM) n'a pas de fiche. « Thématique » = rapprochement de contenu fait ici, la fiche ne le dit pas.</p></div>`;
}
function causalHTML() {
  const A = D.parcours.association, g = D.parcours.prevap_vers_3A.global, n3 = sum(Object.values(g));
  const u = k => `${Math.round(A[k].U * 100)} %`;
  return `<section class="sec causal"><h4>Est-ce causal ? <span class="r">plutôt non</span></h4><ol>
    <li><b>Le lien est fort.</b> Connaître l'IRM d'un élève réduit de ${u("IRMd->S8")} l'incertitude sur sa pré-VAP (PSI : ${u("PSI->S8")}, PSI + IRM : ${u("combo->S8")}, groupe G1/G2 : ${u("groupe->S8")}).</li>
    <li><b>Presque nécessaire, jamais suffisant.</b> 74 élèves de MSA sur 78 avaient MAT, mais 62 % des MAT sont allés en MSA ; les 13 élèves de DSI avaient tous CSC.</li>
    <li><b>Aucune exigence officielle.</b> Aucune pré-VAP ne pose un domaine en condition. Seul CSC4509 (ASR) cite CSC4102, CSC4103 et NET4102 en prérequis.</li>
    <li><b>Explication la plus probable : l'anticipation.</b> On choisit en janvier le domaine de la pré-VAP qu'on vise déjà. Les contraintes G1/G2 limitent les combinaisons mais n'orientent presque pas (${u("groupe->S8")}).</li>
    <li><b>La pré-VAP n'engage pas :</b> en 3A, ${f1(Math.round(g["même filière"] / n3 * 1000) / 10)} % sont dans la même filière, ${pct(g["autre filière"] / n3)} dans une autre, ${pct(g["international/externe"] / n3)} à l'international ou en externe.</li></ol>
    <p class="disc">Une seule promo (${D.parcours.n} élèves), des affectations et pas des vœux : on ne peut pas isoler un effet du domaine.</p></section>`;
}
function bars(rows, total) {
  return `<div class="hbars">${rows.map(([lab, v]) => `<span class="f">${lab}</span><span class="track"><span class="bar" style="width:${Math.max(2, v / total * 100)}%"></span></span><span class="v">${pct(v / total)}</span>`).join("")}</div>`;
}
function pcSide() {
  const { k, f } = PC, set = SETS[PC.set], t = set.table;
  let h = "";
  if (k && f) {
    const c = pcInfo(PC.set, k, f);
    h += head(`<b>${esc(k)}</b><span>×</span><b>${f}</b>`, `${esc(set.titles[k] || k)} × ${f}`, `promo 2025-26 · ${D.parcours.n} élèves`, k.slice(0, 3)) + `<div class="d-body">
      <div class="facts two">
        ${fact(`${f} qui avaient ${esc(k)}`, `${c.n} / ${c.base}`, pct(c.p))}
        ${fact(`${esc(k)} → ${f}`, `${c.n} / ${c.rowN}`, pct(c.pv))}
      </div>
      <p class="small muted">${c.sig ? `Association significative : sur-représentation ${c.lift ? `(lift ${f1(c.lift)}, ` : "("}q = ${c.q != null ? f1(Math.round(c.q * 1000) / 1000) : "?"}). ` : "Pas d'association significative. "}${c.base < 5 ? "Effectif de la pré-VAP trop faible pour conclure. " : ""}Une corrélation, pas une règle.</p></div>`;
  } else if (f) {
    const col = t.lignes.map((x, i) => [x, t.n[i][t.colonnes.indexOf(f)]]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]), base = sum(col.map(a => a[1]));
    h += head("Pré-VAP", f, `${base} élèves en 2025-26${base < 5 ? " : trop peu pour conclure" : ""}`) + `<div class="d-body">${sec(`Ce qu'ils avaient pris (${PC.set === "combo" ? "PSI + IRM" : PC.set})`, bars(col, base))}</div>`;
  } else if (k) {
    const i = t.lignes.indexOf(k), row = t.n[i], n = sum(row), col = t.colonnes.map((c, j) => [c, row[j]]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]);
    h += head("Domaine", `${esc(k)} ${set.titles[k] ? `· ${esc(set.titles[k])}` : ""}`, `${n} élèves en 2025-26`, k.slice(0, 3)) + `<div class="d-body">${sec("Ceux qui l'ont pris sont allés en", bars(col.slice(0, 7), n))}</div>`;
  } else {
    h += head("Mode d'emploi", "Comment lire ce tableau") + `<div class="d-body"><div class="howto">
      <p><b>« Ce qu'ils avaient pris »</b> : chaque colonne est une pré-VAP du S8. La case dit quelle part de ses élèves avait ce domaine en PSI/IRM.</p>
      <p><b>« Où sont allés »</b> : chaque ligne est un domaine. La case dit où sont partis ceux qui l'avaient pris.</p>
      <p>Plus la case est foncée, plus le chiffre est grand. Un cadre marque une association significative.</p>
      <p class="faint">Promo 2025-26 seulement, petits effectifs (CSN 4, EOE 7) : une tendance, pas une règle.</p></div></div>`;
  }
  return h + `<div class="d-body">${causalHTML()}</div>`;
}
$("#pc-mx").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const n = { k: b.dataset.k, f: b.dataset.f };
  if (PC.k === n.k && PC.f === n.f) PC.k = PC.f = undefined; else { PC.k = n.k; PC.f = n.f; }
  renderParcours();
});
$("#pc-mode").addEventListener("click", e => { const b = e.target.closest("[data-mode]"); if (b) { PC.mode = b.dataset.mode; renderParcours(); } });
$("#pc-set").addEventListener("click", e => { const b = e.target.closest("[data-set]"); if (b) { PC = { set: b.dataset.set, mode: PC.mode }; renderParcours(); } });

/* ---------- Page Comparer ---------- */
let CMP = null;
function cmpDefault() {
  const top = CAMPS.flatMap(c => S.order[c].slice(0, 1)).flatMap(k => OPT[k].modules);
  return { camp: "tout", keys: [...new Set(top)].slice(0, 4) };
}
function bestRank(code) { // meilleur rang parmi les options qui contiennent ce module
  let best = null;
  for (const c of CAMPS) S.order[c].forEach((k, i) => { if (OPT[k].modules.includes(code) && (!best || i < best.i)) best = { i, c, k }; });
  return best;
}
const prereqText = m => {
  if (m.prerequis == null) return `<span class="faint">pas de rubrique prérequis</span>`;
  if (/^aucun/i.test(m.prerequis.trim())) return `<b>Aucun</b>`;
  const parts = m.prerequis.replace(/\t/g, " ").split(/\s+-\s+|^-\s*/).map(x => x.trim().replace(/[,;]$/, "")).filter(Boolean);
  return parts.length > 1 ? `<ul class="cl">${parts.map(p => `<li>${esc(p)}</li>`).join("")}</ul>` : esc(parts[0] || m.prerequis);
};
function renderComparer() {
  CMP ||= cmpDefault();
  $("#cmp-camps").innerHTML = [["tout", "Tous"], ["PSI", "PSI"], ["IRM", "IRM"]].map(([c, l]) => `<button data-camp="${c}" aria-pressed="${CMP.camp === c}">${l}</button>`).join("");
  $("#cmp-chips").innerHTML = ROWS.filter(c => CMP.camp === "tout" || MODCAMP[c] === CMP.camp).map(c => {
    const on = CMP.keys.includes(c);
    return `<button class="chip" data-k="${c}" aria-pressed="${on}" style="${dcol(M[c].dom)}" ${!on && CMP.keys.length >= 4 ? "disabled" : ""}><i></i>${c}</button>`;
  }).join("");
  const keys = CMP.keys, grid = $("#cmp-grid");
  grid.style.setProperty("--n", Math.max(1, keys.length));
  if (keys.length < 2) { grid.innerHTML = `<div class="lab"></div><div class="faint">Choisis 2 à 4 modules ci-dessus.</div>`; return; }
  const rows = [
    ["", c => { const b = bestRank(c); return `<div class="cmp-h" style="${dcol(M[c].dom)}"><div class="d-top"><span class="d-dom"><i></i>${DOM[M[c].dom]}</span><span>${MODCAMP[c]}${b ? ` · ton option n°${b.i + 1}` : ""}</span></div>${modLink(c)}<div class="cmp-t">${esc(M[c].titre)}</div></div>`; }, "hdr"],
    ["Prérequis", c => `<div class="rule pre" style="margin:0">${prereqText(M[c])}</div>`],
    ["Évaluation", c => { const k = EVALKEY[c]; return k ? `<div class="rule evr ${k.lvl || ""}" style="margin:0"><span class="tg2">${esc(k.tag)}</span>${esc(k.t)}</div>` : `<span class="faint">voir la fiche</span>`; }],
    ["Charge (avis)", c => { const a = AV(c); return a ? `${chgHTML(a.charge)} ${CHG[a.charge]} · validation <b>${esc(a.validation)}</b>` : `<span class="faint">pas d'avis</span>`; }],
    ["Avis étudiants", c => { const a = AV(c); return a ? `${esc(a.resume)} <div class="faint small">${a.n_avis} avis · ${esc(a.periode)} · ressentis individuels</div>` : ""; }],
    ["Langue", c => `<b>${langOf(M[c])}</b> <span class="faint">${esc(M[c].langue || "")}</span>`],
    ["Charge", c => { const m = M[c]; return `<b>${m.ects || "?"} ECTS</b> · ${m.heures || "?"} h programmées${m.charge ? ` <span class="faint">· ${m.charge} h au total</span>` : ""}`; }],
    ["Période", c => (M[c].periode ? esc(M[c].periode) : `<span class="faint">non précisée</span>`)],
    ["Dans quelles options", c => Object.values(OPT).filter(o => o.modules.includes(c)).map(o => `${o.lang ? o.lang + " " : ""}${esc(o.label)}${o.joker ? " <span class='faint'>(JOKER)</span>" : ""}`).slice(0, 5).join("<br>")],
    ["Responsable", c => esc((M[c].responsables || []).join(", ") || "—")],
    ["Équipe", c => (M[c].equipe?.length ? esc(M[c].equipe.map(nice).join(", ")) : `<span class="faint">—</span>`)],
    ["Profs en pré-VAP", c => { const byF = profsVap(c), fs = Object.keys(byF).sort(); return fs.length ? fs.map(f => `<b>${f}</b> <span class="muted">${esc([...new Set(byF[f].map(p => nice(lastName(p.prof))))].join(", "))}</span>`).join("<br>") : `<span class="faint">aucun</span>`; }],
    ["Cité en pré-VAP", c => {
      const PV = D.prevap; if (!PV) return "";
      const ex = Object.keys(PV.modules).filter(x => (PV.modules[x].cite_psi_irm || []).includes(c)), th = Object.keys(PV.lien_thematique || {}).filter(x => PV.lien_thematique[x].includes(c) && !ex.includes(x));
      return (ex.length ? `<b>explicite</b> : ${ex.join(", ")}<br>` : "") + (th.length ? `<span class="muted">thématique : ${th.join(", ")}</span>` : "") || `<span class="faint">aucun</span>`;
    }],
    ["Devenir 25-26", c => {
      if (OPT_OF(c).nouveau) return `<span class="faint">nouveau en 2026-27 : pas de données</span>`;
      const t = MODCAMP[c] === "PSI" ? T.PSI_x_S8 : T.IRMd_x_S8, x = c.slice(0, 3), r = t.lignes.indexOf(x); if (r < 0) return "";
      const row = t.n[r], n = sum(row), top = t.colonnes.map((f, j) => [f, row[j]]).filter(a => a[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
      return `<div class="hbars mini">${top.map(([f, v]) => `<span class="f">${f}</span><span class="track"><span class="bar" style="width:${v / n * 100}%"></span></span><span class="v">${pct(v / n)}</span>`).join("")}</div><span class="faint small">${n} élèves avec ${x} en 25-26</span>`;
    }],
    ["Fiche", c => `<a href="${esc(M[c].url)}" target="_blank" rel="noopener">${M[c].hors_catalogue ? "pas de fiche : voir CSC7422" : "officielle"} ↗</a> <span class="faint">mise à jour le ${esc(M[c].maj || "?")}</span>`],
  ];
  grid.innerHTML = rows.map(([lab, fn, cls]) => `<div class="lab ${cls || ""}">${lab}</div>` + keys.map(c => `<div class="${cls || ""}" data-mod="${esc(c)}" style="${dcol(M[c].dom)}"><div class="cv">${fn(c)}</div></div>`).join("")).join("");
}
$("#cmp-camps").addEventListener("click", e => { const b = e.target.closest("[data-camp]"); if (b) { CMP.camp = b.dataset.camp; renderComparer(); } });
$("#cmp-chips").addEventListener("click", e => {
  const b = e.target.closest("[data-k]"); if (!b) return;
  const k = b.dataset.k;
  CMP.keys = CMP.keys.includes(k) ? CMP.keys.filter(x => x !== k) : [...CMP.keys, k].slice(0, 4);
  renderComparer();
});

/* ---------- Page Avis ---------- */
let AVP = { camp: "tous", tri: "campagne" };
const VLD = { facile: 1, moyenne: 2, exigeante: 3 };
const avCodes = () => ROWS.filter(c => AV(c) && (AVP.camp === "tous" || MODCAMP[c] === AVP.camp));
function avSorted() {
  const l = avCodes();
  if (AVP.tri === "charge") return l.sort((a, b) => AV(a).charge - AV(b).charge || VLD[AV(a).validation] - VLD[AV(b).validation]);
  if (AVP.tri === "lourd") return l.sort((a, b) => AV(b).charge - AV(a).charge || VLD[AV(b).validation] - VLD[AV(a).validation]);
  if (AVP.tri === "n") return l.sort((a, b) => AV(b).n_avis - AV(a).n_avis);
  return l;
}
const vldPill = v => `<span class="vld v-${esc(v)}">${esc(v)}</span>`;
const modChip = c => `<span class="avchip" style="${dcol(M[c].dom)}"><i></i>${esc(c)}</span>`;
function avTrends() {
  const all = ROWS.filter(AV);
  const pick = f => all.filter(f).map(modChip).join(" ");
  return `<section class="av-trends"><h2>Ce qui ressort</h2>
    <div class="av-tgrid">
      <div><h4>Les plus légers</h4><p>${pick(c => AV(c).charge === 1 || (AV(c).charge === 2 && AV(c).validation === "facile"))}</p>
        <p class="small muted">CSC4104 se valide très facilement mais son contenu paraît décousu. PHY4102 est très guidé (« ça passe large »). IMA4103 se valide si on fait le minimum.</p></div>
      <div><h4>Les plus lourds</h4><p>${pick(c => AV(c).charge === 3)}</p>
        <p class="small muted">CSC4102 demande beaucoup de travail hors séance (projet et oral). IMA4102 a des TP très chronophages.</p></div>
      <div><h4>Le C revient partout</h4><p>${["CSC4103", "NET4102"].map(modChip).join(" ")}</p>
        <p class="small muted">Plusieurs anciens jugent CSC4103 quasi indispensable pour JIN et ASR (pré-VAP en C), et NET4102 très dur sans lui.</p></div>
      <div><h4>Pièges pratiques</h4>
        <ul><li>NET4103 : vérifier que PyTorch tourne sur ton PC.</li><li>IMA4103 : dépendances de TP obsolètes en 2026.</li><li>CSC4103 : correction sévère sur la rigueur du C.</li><li>MAT4103 : aucun document au CF.</li></ul></div>
      <div><h4>Enseignement</h4>
        <ul><li>Appréciés : MAT4103, NET4103, PHY4102.</li><li>MAT4102 : expérience très critiquée en 2025-26 (avis isolé, récent).</li><li>SIC4101 : partie théorique jugée aride, partie crypto appréciée.</li></ul></div>
      <div><h4>Peu d'avis</h4><p>${pick(c => AV(c).n_avis <= 2)}</p>
        <p class="small muted">1 ou 2 avis seulement : à prendre comme un témoignage, pas une tendance.</p></div>
    </div></section>`;
}
function avCard(c) {
  const a = AV(c), m = M[c];
  const ul = (l, cls) => (l && l.length ? `<ul class="${cls}">${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="faint small">—</p>`);
  return `<article class="av-card" id="av-${c}" style="${dcol(m.dom)}">
    <header><span class="sw"></span><span class="mono code">${esc(c)}</span><h3>${esc(m.titre)}</h3>
      <span class="r faint small">${MODCAMP[c]} · ${esc(langOf(m))}</span></header>
    <div class="av-meta">${a.n_avis} avis · ${esc(a.periode)} · charge ${chgHTML(a.charge)} ${CHG[a.charge]} · validation ${vldPill(a.validation)} · <span class="badge ${a.fraicheur}">${FRESH[a.fraicheur] || ""}</span></div>
    <p class="avis-res">${esc(a.resume)}</p>
    <div class="av-pm"><div><h4 class="plus">Points forts</h4>${ul(a.plus, "av")}</div><div><h4 class="moins">Points faibles</h4>${ul(a.moins, "av")}</div></div>
    ${a.evaluation ? `<p class="small"><b>Évaluation.</b> ${esc(a.evaluation)}</p>` : ""}
    ${a.conseils?.length ? `<div><h4>Conseils</h4>${ul(a.conseils, "av")}</div>` : ""}
    ${a.pour_qui ? `<p class="small"><b>Pour qui.</b> ${esc(a.pour_qui)}</p>` : ""}
    ${a.plan_2024_25 ? `<details class="desc"><summary>Contenu du module en 2024-25</summary>${a.plan_2024_25.blocs.map(b => `<p style="margin:6px 0 0"><b>${esc(b.theme)}</b></p>${ul(b.seances, "av")}`).join("")}<p class="small">${esc(a.plan_2024_25.calendrier)} <span class="faint">(${esc(a.plan_2024_25.source)})</span></p></details>` : ""}
    <footer>${modLink(c)} <a class="small" href="${esc(m.url)}" target="_blank" rel="noopener">fiche officielle ↗</a></footer>
  </article>`;
}
function renderAvis() {
  const el = $("#avis-page"); if (!D.avis) { el.innerHTML = `<section><p>Pas d'avis disponibles.</p></section>`; return; }
  const codes = avSorted();
  const seg = (k, items) => `<div class="seg" data-avk="${k}">${items.map(([v, l]) => `<button data-v="${v}" aria-pressed="${AVP[k] === v}">${l}</button>`).join("")}</div>`;
  el.innerHTML = `
  <section class="av-intro"><h2>Avis des étudiants <span class="faint small">livre d'or Discord, juil. 2024 → juil. 2026</span></h2>
    <p class="small">Synthèse reformulée et anonyme. Ce sont des ressentis individuels, parfois contradictoires, et les enseignants ou modalités ont pu changer. <b>La fiche officielle fait foi</b> pour l'évaluation et les prérequis.</p>
    <div class="av-bar">${seg("camp", [["tous", "Tous"], ["PSI", "PSI"], ["IRM", "IRM"]])}<span class="faint small">trier</span>${seg("tri", [["campagne", "Par domaine"], ["charge", "Plus légers d'abord"], ["lourd", "Plus lourds d'abord"], ["n", "Plus d'avis"]])}</div>
  </section>
  ${avTrends()}
  <section><h2>Vue d'ensemble</h2>
    <table class="tbl av-tbl"><thead><tr><th>Module</th><th class="l">Titre</th><th>Avis</th><th>Charge</th><th>Validation</th><th class="l">En une phrase</th></tr></thead><tbody>
    ${codes.map(c => { const a = AV(c); return `<tr data-av="${c}"><td>${modChip(c)}</td><td class="l">${esc(M[c].titre)}</td><td>${a.n_avis}${a.fraicheur === "partiel" ? ` <span class="badge partiel" title="${FRESH.partiel}">!</span>` : ""}</td><td>${chgHTML(a.charge)}</td><td>${vldPill(a.validation)}</td><td class="l small">${esc(a.resume)}</td></tr>`; }).join("")}
    </tbody></table></section>
  <div class="av-cards">${codes.map(avCard).join("")}</div>`;
}
$("#avis-page").addEventListener("click", e => {
  const s = e.target.closest("[data-avk] [data-v]");
  if (s) { AVP[s.closest("[data-avk]").dataset.avk] = s.dataset.v; renderAvis(); return; }
  const r = e.target.closest("tr[data-av]"); if (r) document.getElementById("av-" + r.dataset.av)?.scrollIntoView({ behavior: "smooth", block: "start" });
});

/* ---------- Page Sources ---------- */
function renderSources() {
  const camp = c => { const cp = D.campagnes[c]; return `<div class="kv"><span class="k">${c}</span><span><a href="${esc(cp.url)}" target="_blank" rel="noopener">${esc(cp.titre)} ↗</a> · ${cp.options.length} options · clôture ${esc(cp.cloture)}</span></div>`; };
  const nEv = D.agenda ? D.agenda.evenements.length : 0;
  $("#src").innerHTML = `
  <section><h2>Plateforme de choix <span class="faint small">relevés du 18/12 et du 24/12/2026</span></h2>
    ${camp("PSI")}${camp("IRM")}
    <ul><li>Consigne : « ${esc(D.campagnes.PSI.consigne)} »</li>
    <li>24/12/2026 : nouvelle option IRM <b>MAT 4205 + MAT 4206</b> (Machine Learning : Shallow and Deep Learning I et II, en anglais, 36 places), annoncée par mail de la scolarité. Pas de variante joker, pas d'incompatibilité affichée. Les vœux déjà faits restent modifiables.</li>
    <li>Places et notes d'incompatibilité viennent telles quelles de la plateforme. L'ordre des options sur ce site est un ordre par défaut (par domaine) : la plateforme, elle, affiche ton propre classement. Les groupes G1/G2 de ce site sont déduits de ces notes.</li>
    <li>Ce site ne se connecte pas à la plateforme : tu recopies ton classement (bouton « Copier mes vœux »).</li></ul></section>
  <section><h2>Catalogue des enseignements <span class="faint small">modules PSI/IRM</span></h2>
    <table class="tbl"><thead><tr><th>Module</th><th class="l">Titre</th><th>Fiche mise à jour</th></tr></thead><tbody>
    ${ROWS.map(c => `<tr><td><a href="${esc(M[c].url)}" target="_blank" rel="noopener">${c} ↗</a></td><td class="l">${esc(M[c].titre)}</td><td>${esc(M[c].maj || "?")}</td></tr>`).join("")}</tbody></table>
    <ul><li>Aucune fiche n'impose de note minimale pour entrer dans un module. Les règles de note portent sur la validation (CSC4102, PHY4102). Les prérequis sont des connaissances attendues.</li>
    <li>La plateforme n'applique aucun de ces prérequis. CSC4104 n'a pas de rubrique prérequis.</li>
    <li>MAT4205 et MAT4206 n'ont pas de fiche au catalogue (page vide au 24/12/2026). Leur descriptif est identique mot pour mot à celui de la fiche CSC7422 « Machine Learning : Shallow and Deep Learning » (mise à jour le 21/12/2026, sans prérequis) : c'est elle qui est affichée. Écart à confirmer : le mail annonce 2 × 30 h, la fiche CSC7422 indique 3 ECTS et 25 h.</li></ul></section>
  ${D.prevap ? `<section><h2>Modules de pré-VAP <span class="faint small">schéma de formation 2026-27 + fiches du catalogue, relevé du 18/12/2026</span></h2>
    <ul><li>Liste des modules : <a href="https://www.telecom-sudparis.eu/SchemaFormation/" target="_blank" rel="noopener">schéma de formation ↗</a>. ${Object.keys(D.prevap.modules).length} modules, prérequis cités mot pour mot (onglet Parcours).</li>
    <li>Le lien « thématique » avec PSI/IRM est un rapprochement de contenu fait pour ce site, pas une information des fiches.</li></ul></section>` : ""}
  <section><h2>Affectations 2025-26 (agrégées)</h2>
    <ul><li>${D.affect_2526.n} élèves affectés en PSI/IRM en janvier 2026 : effectifs par option, utilisés pour la colonne « affectés 25-26 ».</li>
    <li>${D.parcours.n} d'entre eux retrouvés dans les affectations de pré-VAP (S8) et de 3A : tableaux croisés domaine × pré-VAP × 3A.</li>
    <li>Seuls des effectifs sont publiés. Aucun nom, aucun vœu individuel.</li></ul></section>
  <section><h2>Emploi du temps S8</h2>
    <ul>${D.agenda ? `<li>${esc(D.agenda.source || "Agenda de la promo 2A")}, relevé du ${esc(D.agenda.extrait_le || "?")} : ${nEv} séances.</li>
    <li>Pas d'agenda par module : on repère les modules par leur code dans le titre. Le calendrier détaillé PSI / IRM n'est pas encore publié pour tous les modules ; le reste est en blocs génériques « Cours PSI/IRM 2A ».</li>` : "<li>Pas de relevé disponible : l'emploi du temps S8 n'est pas encore publié.</li>"}</ul></section>
  <section><h2>Limites</h2><ul>
    <li>Une seule promo (2025-26) : des corrélations, pas des règles. Les petites pré-VAP (CSN 4, EOE 7) donnent des pourcentages fragiles.</li>
    <li>On connaît les affectations, pas les vœux : impossible de dire qui voulait un domaine sans l'avoir eu.</li>
    <li>Les options changent d'une année à l'autre : CSCVIA (2025-26) n'existe plus ; les places 2026-27 ne sont pas celles de 2025-26.</li>
    <li>Places des options JOKER : celles affichées par la plateforme (1 en PSI, 24 en IRM), sans interprétation.</li>
    <li>Les groupes G1/G2 reproduisent les incompatibilités affichées par la plateforme ; les règles d'attribution ne sont pas publiées.</li>
    <li>Site généré le ${esc(D.genere_le)} à partir de <span class="mono">psi_irm/site/build_data.py</span>.</li></ul></section>`;
}

/* ---------- Branchements ---------- */
const PAGES = { avis: renderAvis, comparer: renderComparer, profs: renderProfs, parcours: renderParcours, sources: renderSources };
const visible = () => [...Object.keys(PAGES), "calendrier"].find(v => !$(`#view-${v}`).hidden);
document.addEventListener("viewshown", e => PAGES[e.detail]?.());
document.addEventListener("rankchange", () => { const v = visible(); if (v === "comparer") renderComparer(); });
PHONE.addEventListener("change", () => { closeDay(); render(); const v = visible(); if (v === "calendrier") renderCalendar(); else if (v) PAGES[v](); });
