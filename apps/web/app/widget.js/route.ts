/**
 * The snippet an organization pastes in its site (board C8):
 *
 *   <script src="https://<app>/widget.js" data-org="valbrina" data-product="finestra" data-lang="it" async></script>
 *
 * It puts the configurator (/[lang]/embed/[org]/[product]) in an iframe right where the script sits, or inside
 * the element named by data-target, and grows the frame with the widget's height. Plain ES5, no dependencies:
 * it runs on any site.
 */
const SCRIPT = `(function () {
  var s = document.currentScript;
  if (!s || !s.dataset.org || !s.dataset.product) return;
  var base = new URL(s.src).origin;
  var lang = s.dataset.lang === "en" ? "en" : "it";
  var f = document.createElement("iframe");
  f.src = base + "/" + lang + "/embed/" + encodeURIComponent(s.dataset.org) + "/" + encodeURIComponent(s.dataset.product);
  f.title = s.dataset.title || (lang === "en" ? "Product configurator" : "Configuratore di prodotto");
  f.setAttribute("allow", "clipboard-write");
  f.style.cssText = "display:block;width:100%;min-height:" + (s.dataset.minHeight || "640") + "px;border:0;";
  var target = s.dataset.target && document.querySelector(s.dataset.target);
  if (target) target.appendChild(f);
  else s.parentNode.insertBefore(f, s.nextSibling);
  window.addEventListener("message", function (e) {
    if (e.origin !== base || e.source !== f.contentWindow || !e.data) return;
    if (e.data.type === "cpq-widget:height" && typeof e.data.height === "number") f.style.height = e.data.height + "px";
  });
})();
`;

export function GET() {
  return new Response(SCRIPT, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
