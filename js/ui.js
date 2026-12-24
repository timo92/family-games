export const esc = (text) => String(text ?? "").replace(/[&<>"']/g,
  (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Ersetzt den Inhalt nur bei Änderungen, damit Eingaben und Tastatur erhalten bleiben. */
export function render(el, html) {
  if (el.renderedHtml === html) return;
  el.renderedHtml = html;
  el.innerHTML = html;
}

let toastTimer;
export function toast(text) {
  const el = document.getElementById("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 4000);
}
