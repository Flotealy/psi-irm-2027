/* Avertissement « site non officiel » : bloquant tant qu'il n'est pas accepté (mémorisé dans le navigateur). */
(() => {
  const KEY = "psi-irm-avertissement", VERSION = "1";
  const dlg = document.getElementById("disclaimer"), ok = document.getElementById("disc-ok"), go = document.getElementById("disc-go");
  let seen = null;
  try { seen = localStorage.getItem(KEY); } catch (_) { /* stockage indisponible : on le montre à chaque visite */ }
  if (seen === VERSION || !dlg || !dlg.showModal) return;
  dlg.addEventListener("cancel", e => e.preventDefault()); // Échap ne ferme pas
  ok.addEventListener("change", () => { go.disabled = !ok.checked; });
  go.addEventListener("click", () => {
    if (!ok.checked) return;
    try { localStorage.setItem(KEY, VERSION); } catch (_) { /* rien */ }
    dlg.close();
  });
  dlg.showModal();
})();
