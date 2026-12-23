/**
 * The snippet an organization pastes in its site (board C8):
 *
 *   <script src="https://<app>/widget.js" data-org="valbrina" data-product="finestra" data-lang="it" async></script>
 *
 * It puts the configurator (/[lang]/embed/[org]/[product]) in an iframe right where the script sits, or inside
 * the element named by data-target, and grows the frame with the widget's height. Plain ES5, no dependencies:
 * it runs on any site.
 *
 * Agents (ADR 0019): the widget offers its ui-sdk bridge (snapshot, query, act) to this page. The page publishes
 * those tools through WebMCP where the browser has it (browser agents do not see tools inside an iframe), and on
 * window.cpqWidgetAgent for an agent that runs scripts in the page. Consent and Send still need the person.
 */
const SCRIPT = `(function () {
  var s = document.currentScript;
  if (!s || !s.dataset.org || !s.dataset.product) return;
  var base = new URL(s.src).origin;
  var lang = s.dataset.lang === "en" ? "en" : "it";
  var f = document.createElement("iframe");
  f.src = base + "/" + lang + "/embed/" + encodeURIComponent(s.dataset.org) + "/" + encodeURIComponent(s.dataset.product);
  // F6.8.6: the widget shares links to this page, and a shared link (?cpq=…) opens it on the choices it carries.
  var shared = new URLSearchParams(location.search).get("cpq");
  f.src += "?page=" + encodeURIComponent(location.href.split("#")[0]) + (shared ? "&cpq=" + encodeURIComponent(shared) : "");
  f.title = s.dataset.title || (lang === "en" ? "Product configurator" : "Configuratore di prodotto");
  f.setAttribute("allow", "clipboard-write");
  f.style.cssText = "display:block;width:100%;min-height:" + (s.dataset.minHeight || "640") + "px;border:0;";
  var target = s.dataset.target && document.querySelector(s.dataset.target);
  if (target) target.appendChild(f);
  else s.parentNode.insertBefore(f, s.nextSibling);
  var calls = {}, seq = 0, registered = false;
  function call(tool, input) {
    return new Promise(function (resolve) {
      var id = "c" + (++seq);
      calls[id] = resolve;
      f.contentWindow.postMessage({ type: "cpq-agent:call", id: id, tool: tool, input: input }, base);
    });
  }
  function publish(tools) {
    if (registered) return;
    registered = true;
    window.cpqWidgetAgent = {
      snapshot: function () { return call("snapshot"); },
      query: function (input) { return call("query", input); },
      act: function (input) { return call("act", input); },
      tools: tools
    };
    var mc = document.modelContext;
    if (!mc || typeof mc.registerTool !== "function") return;
    tools.forEach(function (t) {
      var p = mc.registerTool({
        name: t.name,
        description: t.description,
        inputSchema: t.inputSchema,
        annotations: { readOnlyHint: t.name === "snapshot", untrustedContentHint: true, consequentialHint: t.name === "act" },
        execute: function (input) { return call(t.name, input); }
      });
      if (p && p.catch) p.catch(function () {});
    });
  }
  window.addEventListener("message", function (e) {
    if (e.origin !== base || e.source !== f.contentWindow || !e.data) return;
    if (e.data.type === "cpq-widget:height" && typeof e.data.height === "number") f.style.height = e.data.height + "px";
    if (e.data.type === "cpq-agent:ready" && Array.isArray(e.data.tools)) publish(e.data.tools);
    if (e.data.type === "cpq-agent:result" && calls[e.data.id]) {
      calls[e.data.id](e.data.result);
      delete calls[e.data.id];
    }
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
