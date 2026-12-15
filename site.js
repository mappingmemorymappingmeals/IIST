/* Mapping Memory, Mapping Meals · site behaviour
   Navigation, reading and accessibility settings, Google Translate,
   and the typewriter / line-by-line reveal. No framework, no build step. */
(function () {
  "use strict";
  var d = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------------------------------------ settings */
  var KEY = "mm-read";
  var prefs = {};
  try { prefs = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { prefs = {}; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {} }
  var SIZES = [0.9, 1, 1.125, 1.25, 1.5];
  var darkQuery = window.matchMedia ? matchMedia("(prefers-color-scheme: dark)") : null;
  var osReduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)").matches : false;

  function loadFont(id, href) {
    if (document.getElementById(id)) return;
    var l = document.createElement("link");
    l.id = id; l.rel = "stylesheet"; l.href = href;
    document.head.appendChild(l);
  }
  function apply() {
    var theme = prefs.theme || "light";
    var dark = theme === "dark" || (theme === "auto" && darkQuery && darkQuery.matches);
    d.dataset.theme = dark ? "dark" : "light";
    d.style.setProperty("--scale", prefs.scale || 1);
    if (prefs.contrast) d.dataset.contrast = "high"; else delete d.dataset.contrast;
    if (prefs.motion || osReduce) d.dataset.motion = "reduce"; else delete d.dataset.motion;
    if (prefs.font) { d.dataset.font = "readable"; loadFont("f-atkinson", "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap"); }
    else delete d.dataset.font;
    if (prefs.underline) d.dataset.underline = "on"; else delete d.dataset.underline;
    syncPanel();
  }
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener("change", function () { if ((prefs.theme || "light") === "auto") apply(); });

  function syncPanel() {
    var p = $("#readPanel"); if (!p) return;
    var scale = prefs.scale || 1;
    var pct = $("#sizePct", p); if (pct) pct.textContent = Math.round(scale * 100) + "%";
    $$("[data-size]", p).forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.size === scale)); });
    $$("[data-theme-set]", p).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.themeSet === (prefs.theme || "light"))); });
    $$("[data-pref]", p).forEach(function (s) {
      var k = s.dataset.pref;
      var on = k === "motion" ? !!(prefs.motion || osReduce) : !!prefs[k];
      s.setAttribute("aria-checked", String(on));
    });
  }

  /* ------------------------------------------------------------ popovers and menus */
  var openPop = null;
  function closeAll(except) {
    $$(".menu.open").forEach(function (m) { if (m !== except) { m.classList.remove("open"); var b = m.previousElementSibling; if (b) b.setAttribute("aria-expanded", "false"); } });
    $$(".pop.open").forEach(function (p) { if (p !== except) { p.classList.remove("open"); var t = $('[aria-controls="' + p.id + '"]'); if (t) t.setAttribute("aria-expanded", "false"); } });
    if (except == null) openPop = null;
  }
  function togglePop(id, trigger) {
    var p = document.getElementById(id); if (!p) return;
    var willOpen = !p.classList.contains("open");
    closeAll();
    if (willOpen) {
      p.classList.add("open"); trigger.setAttribute("aria-expanded", "true"); openPop = p;
      p.setAttribute("tabindex", "-1"); setTimeout(function () { p.focus({ preventScroll: true }); }, 30);
    }
  }

  function initNav() {
    $$(".nav-btn").forEach(function (b) {
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        var m = b.nextElementSibling;
        var willOpen = !m.classList.contains("open");
        closeAll(); if (willOpen) { m.classList.add("open"); b.setAttribute("aria-expanded", "true"); }
      });
    });
    var burger = $(".burger"), nav = $(".nav");
    if (burger && nav) burger.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", String(open));
      document.body.style.overflow = open ? "hidden" : "";
      if (open) { var cur = $(".nav-btn.is-current", nav); if (cur) { cur.nextElementSibling.classList.add("open"); cur.setAttribute("aria-expanded", "true"); } }
    });
    $$("[data-pop]").forEach(function (t) { t.addEventListener("click", function (e) { e.stopPropagation(); togglePop(t.dataset.pop, t); }); });
    document.addEventListener("click", function (e) {
      if (e.target.closest(".pop") || e.target.closest(".menu")) return;
      closeAll();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var hadPop = openPop;
      closeAll();
      if (nav && nav.classList.contains("open")) { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; }
      if (hadPop) { var t = $('[aria-controls="' + hadPop.id + '"]'); if (t) t.focus(); }
    });
  }

  function initReadPanel() {
    var p = $("#readPanel"); if (!p) return;
    $$("[data-size]", p).forEach(function (b) { b.addEventListener("click", function () { prefs.scale = +b.dataset.size; save(); apply(); }); });
    $$("[data-step]", p).forEach(function (b) {
      b.addEventListener("click", function () {
        var i = SIZES.indexOf(prefs.scale || 1); if (i < 0) i = 1;
        i = Math.max(0, Math.min(SIZES.length - 1, i + +b.dataset.step));
        prefs.scale = SIZES[i]; save(); apply();
      });
    });
    $$("[data-theme-set]", p).forEach(function (b) { b.addEventListener("click", function () { prefs.theme = b.dataset.themeSet; save(); apply(); }); });
    $$("[data-pref]", p).forEach(function (s) {
      s.addEventListener("click", function () {
        var k = s.dataset.pref;
        prefs[k] = !(s.getAttribute("aria-checked") === "true");
        if (k === "motion" && !prefs.motion) osReduce = false;
        save(); apply();
        if (k === "motion" && prefs.motion) finishAllMotion();
      });
    });
    var r = $("#readReset", p);
    if (r) r.addEventListener("click", function () { prefs = {}; osReduce = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)").matches : false; save(); apply(); toast("Reading settings reset"); });
  }

  /* ------------------------------------------------------------ Google Translate */
  var LANG_FONTS = {
    bn: [["f-kalpurush", "https://fonts.maateen.me/kalpurush/font.css"], ["f-tirobangla", "https://fonts.googleapis.com/css2?family=Tiro+Bangla:ital@0;1&display=swap"]],
    hi: [["f-tirodeva", "https://fonts.googleapis.com/css2?family=Tiro+Devanagari+Hindi:ital@0;1&display=swap"]],
    sat: [["f-olchiki", "https://fonts.googleapis.com/css2?family=Noto+Sans+Ol+Chiki:wght@400;500&display=swap"]]
  };
  function family(code) { if (!code) return ""; if (/^sat/i.test(code)) return "sat"; return code.split("-")[0].toLowerCase(); }
  function currentLang() {
    var m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^\/]*\/([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "en";
  }
  function setScriptFont(code) {
    var f = family(code);
    if (!f || f === "en") { delete d.dataset.tl; return; }
    d.dataset.tl = f;
    (LANG_FONTS[f] || []).forEach(function (x) { loadFont(x[0], x[1]); });
  }
  function writeCookie(val) {
    var host = location.hostname;
    var exp = val ? "" : "; expires=Thu, 01 Jan 1970 00:00:01 GMT";
    var v = "googtrans=" + (val || "") + exp + "; path=/";
    document.cookie = v;
    if (host && host.indexOf(".") > 0) { document.cookie = v + "; domain=" + host; document.cookie = v + "; domain=." + host; }
  }
  var gtLoading = false;
  function loadGoogle() {
    if (gtLoading) return; gtLoading = true;
    window.mmTranslateInit = function () {
      try {
        new google.translate.TranslateElement({ pageLanguage: "en", autoDisplay: false }, "gt-host");
      } catch (e) {}
      watchCombo();
    };
    var s = document.createElement("script");
    s.src = "https://translate.google.com/translate_a/element.js?cb=mmTranslateInit";
    s.async = true;
    s.onerror = function () { toast("The translation service could not be reached"); };
    document.body.appendChild(s);
  }
  function combo() { return $("#gt-host select.goog-te-combo") || $("select.goog-te-combo"); }
  function resolveCode(want) {
    var c = combo(); if (!c) return want;
    var opts = Array.prototype.slice.call(c.options);
    if (family(want) === "sat") {
      var o = opts.find(function (x) { return /ol\s*chiki/i.test(x.text); }) ||
              opts.find(function (x) { return /^sat/i.test(x.value) && !/latn/i.test(x.value); });
      return o ? o.value : want;
    }
    var exact = opts.find(function (x) { return x.value === want; });
    return exact ? exact.value : want;
  }
  function watchCombo() {
    var tries = 0;
    (function poll() {
      var c = combo();
      if (!c && tries++ < 40) return setTimeout(poll, 150);
      if (!c) return;
      c.setAttribute("aria-label", "All languages");
      c.addEventListener("change", function () { if (c.value) { setScriptFont(c.value); markLang(c.value); finishAllMotion(); } });
      var pending = window.__mmWant;
      if (pending) { window.__mmWant = null; choose(pending); }
    })();
  }
  function choose(code) {
    var c = combo();
    var real = resolveCode(code);
    writeCookie("/en/" + real);
    setScriptFont(real); markLang(real); finishAllMotion();
    if (c) { c.value = real; c.dispatchEvent(new Event("change")); }
  }
  function setLang(code) {
    if (code === "en") {
      writeCookie(null);
      delete d.dataset.tl;
      var c = combo();
      location.reload();
      return;
    }
    if (!combo()) {
      window.__mmWant = code;
      writeCookie("/en/" + code);
      setScriptFont(code); markLang(code); finishAllMotion();
      loadGoogle();
      setTimeout(function () { if (window.__mmWant) location.reload(); }, 7000);
      toast("Translating the page…");
    } else choose(code);
    closeAll();
  }
  function markLang(code) {
    var f = family(code);
    $$("[data-lang]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.lang === f || (f === "" && b.dataset.lang === "en"))); });
  }
  function initLang() {
    $$("[data-lang]").forEach(function (b) { b.addEventListener("click", function () { setLang(b.dataset.lang); }); });
    var more = $("#gtMore");
    if (more) more.addEventListener("click", function () { loadGoogle(); more.hidden = true; $("#gt-host").hidden = false; });
    var cur = currentLang();
    markLang(cur === "en" ? "en" : cur);
    if (cur !== "en") { setScriptFont(cur); loadGoogle(); }
  }
  function isTranslated() { return d.classList.contains("translated-ltr") || d.classList.contains("translated-rtl") || currentLang() !== "en"; }

  /* ------------------------------------------------------------ typewriter and line reveal */
  var motionOff = function () { return d.dataset.motion === "reduce" || isTranslated(); };
  var running = [];

  function typewrite(el) {
    var original = el.innerHTML;
    var full = el.textContent.replace(/\s+/g, " ").trim();
    el.setAttribute("aria-label", full);
    var h = el.getBoundingClientRect().height;
    el.style.minHeight = h + "px";
    var nodes = [];
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n; while ((n = walker.nextNode())) { if (n.nodeValue.length) nodes.push({ node: n, text: n.nodeValue }); }
    nodes.forEach(function (x) { x.node.nodeValue = ""; });
    var total = nodes.reduce(function (a, x) { return a + x.text.length; }, 0);
    var step = Math.max(14, Math.min(48, 1500 / Math.max(total, 1)));
    var caret = document.createElement("span"); caret.className = "tw-caret"; caret.setAttribute("aria-hidden", "true");
    el.classList.remove("tw-pending"); el.classList.add("tw-go");
    var i = 0, k = 0, timer;
    var job = { done: false, finish: function () { clearTimeout(timer); el.innerHTML = original; el.style.minHeight = ""; job.done = true; } };
    running.push(job);
    (function tick() {
      if (job.done) return;
      if (i >= nodes.length) { job.finish(); return; }
      var x = nodes[i];
      k++;
      x.node.nodeValue = x.text.slice(0, k);
      if (x.node.parentNode) x.node.parentNode.insertBefore(caret, x.node.nextSibling);
      if (k >= x.text.length) { i++; k = 0; }
      var ch = x.text.charAt(k - 1);
      timer = setTimeout(tick, /[,.;:]/.test(ch) ? step * 5 : step);
    })();
  }

  function splitLines(el) {
    if (el.dataset.lnDone) return;
    el.dataset.lnDone = "1";
    el.classList.add("ln-go");
    var original = el.innerHTML;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var texts = []; var n; while ((n = walker.nextNode())) texts.push(n);
    var words = [];
    texts.forEach(function (t) {
      var parts = t.nodeValue.split(/(\s+)/);
      var frag = document.createDocumentFragment();
      parts.forEach(function (p) {
        if (!p) return;
        if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p));
        else { var s = document.createElement("span"); s.className = "ln"; s.textContent = p; frag.appendChild(s); words.push(s); }
      });
      t.parentNode.replaceChild(frag, t);
    });
    var lines = [], lastTop = null;
    words.forEach(function (w) {
      var top = Math.round(w.offsetTop);
      if (lastTop === null || Math.abs(top - lastTop) > 4) { lines.push([]); lastTop = top; }
      lines[lines.length - 1].push(w);
    });
    var job = { done: false, finish: function () { if (job.done) return; job.done = true; el.innerHTML = original; } };
    running.push(job);
    lines.forEach(function (line, li) {
      setTimeout(function () { if (!job.done) line.forEach(function (w) { w.classList.add("in"); }); }, 120 + li * 110);
    });
    setTimeout(job.finish, 120 + lines.length * 110 + 520);
  }

  var motionFinished = false;
  function finishAllMotion() {
    if (motionFinished) return;
    motionFinished = true;
    running.forEach(function (j) { if (!j.done) j.finish(); });
    $$(".tw-pending").forEach(function (e) { e.classList.remove("tw-pending"); });
    $$(".rise").forEach(function (e) { e.classList.add("in"); });
    $$("[data-type]").forEach(function (e) { e.classList.add("tw-go"); });
    if (d.classList.contains("mm-anim")) d.classList.remove("mm-anim");
  }

  function initMotion() {
    var heads = $$("[data-type]");
    var lines = $$("[data-lines], .lede, .prose > p");
    var rises = $$(".rise");
    if (motionOff() || !("IntersectionObserver" in window)) { finishAllMotion(); return; }
    heads.forEach(function (h) { h.classList.add("tw-pending"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target; io.unobserve(el);
        if (motionOff()) { finishAllMotion(); return; }
        if (el.hasAttribute("data-type")) typewrite(el);
        else if (el.classList.contains("rise")) {
          var sibs = Array.prototype.slice.call(el.parentNode.children).filter(function (c) { return c.classList.contains("rise"); });
          var idx = Math.max(0, sibs.indexOf(el)) % 6;
          setTimeout(function () { el.classList.add("in"); }, idx * 70);
        } else if (el.textContent.length < 1400) splitLines(el);
        else el.classList.add("ln-go");
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    heads.concat(lines, rises).forEach(function (el) { io.observe(el); });
    var mo = new MutationObserver(function () { if (isTranslated()) { mo.disconnect(); finishAllMotion(); } });
    mo.observe(d, { attributes: true, attributeFilter: ["class", "lang"] });
  }

  /* ------------------------------------------------------------ counters */
  function initCounters() {
    var els = $$("[data-count]");
    if (!els.length) return;
    if (motionOff() || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target; io.unobserve(el);
        var target = +el.dataset.count, suffix = el.dataset.suffix || "", t0 = null, dur = 900;
        (function frame(ts) {
          if (!t0) t0 = ts;
          var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * e) + suffix;
          if (p < 1) requestAnimationFrame(frame);
        })(performance.now());
        requestAnimationFrame(function (ts) {});
      });
    }, { threshold: 0.4 });
    els.forEach(function (el) { el.textContent = "0" + (el.dataset.suffix || ""); io.observe(el); });
  }

  /* ------------------------------------------------------------ small pieces */
  var toastTimer;
  function toast(msg) {
    var t = $("#toast"); if (!t) return;
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2600);
  }
  window.mmToast = toast;

  function initTabs() {
    $$("[role=tablist]").forEach(function (list) {
      var tabs = $$("[role=tab]", list);
      function select(t) {
        tabs.forEach(function (x) { var on = x === t; x.setAttribute("aria-selected", String(on)); x.tabIndex = on ? 0 : -1; var p = document.getElementById(x.getAttribute("aria-controls")); if (p) p.hidden = !on; });
      }
      tabs.forEach(function (t, i) {
        t.addEventListener("click", function () { select(t); });
        t.addEventListener("keydown", function (e) {
          var j = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
          if (j === null) return; e.preventDefault(); var nt = tabs[(j + tabs.length) % tabs.length]; select(nt); nt.focus();
        });
      });
    });
  }
  function initCopy() {
    $$("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () {
        var src = document.getElementById(b.dataset.copy); if (!src) return;
        var text = src.innerText.trim();
        var done = function () { var old = b.innerHTML; b.textContent = "Copied"; toast("Citation copied. Add the access date where it says [Day Month Year]"); setTimeout(function () { b.innerHTML = old; }, 2200); };
        if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { fallback(src); done(); });
        else { fallback(src); done(); }
      });
    });
    function fallback(node) { var r = document.createRange(); r.selectNodeContents(node); var s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand("copy"); } catch (e) {} s.removeAllRanges(); }
  }
  function initVideos() {
    var grid = $("#videoGrid"); if (!grid) return;
    var items = $$("li", grid), input = $("#videoSearch"), count = $("#videoCount"), pills = $$("[data-filter]");
    function run(q) {
      q = (q || "").toLowerCase().trim(); var c = 0;
      items.forEach(function (li) { var hit = !q || li.dataset.title.indexOf(q) > -1; li.hidden = !hit; if (hit) c++; });
      count.textContent = c;
      pills.forEach(function (p) { p.setAttribute("aria-pressed", String(p.dataset.filter === q)); });
    }
    if (input) input.addEventListener("input", function () { run(input.value); });
    pills.forEach(function (p) { p.addEventListener("click", function () { if (input) input.value = p.dataset.filter; run(p.dataset.filter); }); });
  }
  function initToc() {
    var links = $$(".toc a"); if (!links.length || !("IntersectionObserver" in window)) return;
    var map = {}; links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { links.forEach(function (a) { a.classList.remove("on"); }); var a = map[en.target.id]; if (a) a.classList.add("on"); } });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }
  /* header turns dark while a dark band sits under it */
  function initDarkHead() {
    var head = $(".site-head"), band = $(".hero-old, .dark-band");
    if (!head || !band) return;
    var ticking = false;
    function check() { ticking = false; var r = band.getBoundingClientRect(); head.classList.toggle("on-dark", r.bottom > head.offsetHeight); }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
    window.addEventListener("resize", check);
    check();
  }
  function initYear() { $$("[data-year]").forEach(function (e) { e.textContent = new Date().getFullYear(); }); }

  function boot() {
    clearTimeout(window.__mmSafety);
    apply();
    initNav(); initReadPanel(); initLang(); initTabs(); initCopy(); initVideos(); initToc(); initYear(); initDarkHead();
    initMotion(); initCounters();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();

/* Tribal art of West Bengal: original motifs drawn for this site, after
   Santal wall painting, Dokra metal casting (Bankura), Purulia Chhau masks,
   Sabai grass weaving (Jhargram) and Mech dokhona weaving. Decorative only. */
(function () {
  "use strict";
  if (document.body && document.body.classList.contains("no-art")) return;
  var NS = "http://www.w3.org/2000/svg";

  function coil() {
    var c = ["#C9A24A", "#B23A2E", "#3E7B45", "#C9A24A", "#2F5D8A"], s = "";
    for (var r = 12, i = 0; r <= 92; r += 8, i++) s += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + c[i % c.length] + '" stroke-width="5.5" stroke-dasharray="11 5" stroke-linecap="round"/>';
    return '<svg viewBox="0 0 200 200">' + s + '<circle cx="100" cy="100" r="5" fill="#B23A2E"/></svg>';
  }
  function chhau() {
    var f = "", cx = 100, cy = 104;
    for (var i = 0; i <= 10; i++) {
      var a = (200 + i * 14) * Math.PI / 180, x = cx + 74 * Math.cos(a), y = cy + 74 * Math.sin(a);
      f += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="#2E8B57" stroke-width="2"/>' +
           '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="10" fill="#1F5FAE"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="6" fill="#2E8B57"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="2.6" fill="#F2B705"/>';
    }
    return '<svg viewBox="0 0 200 200">' + f +
      '<path d="M48 104 A52 40 0 0 1 152 104" fill="none" stroke="#F2B705" stroke-width="12"/>' +
      '<path d="M50 104 A52 40 0 0 1 150 104" fill="none" stroke="#C8281E" stroke-width="3" stroke-dasharray="3 5"/>' +
      '<ellipse cx="100" cy="132" rx="44" ry="52" fill="#F0B429" stroke="#7A1F12" stroke-width="3"/>' +
      '<path d="M100 92 l-6 18 h12 z" fill="#C8281E"/>' +
      '<path d="M66 118 q14 -12 28 -2" fill="none" stroke="#1A120D" stroke-width="5" stroke-linecap="round"/><path d="M134 118 q-14 -12 -28 -2" fill="none" stroke="#1A120D" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M68 128 q12 -9 24 0 q-12 9 -24 0z" fill="#fff" stroke="#1A120D" stroke-width="2"/><circle cx="80" cy="128" r="4" fill="#1A120D"/>' +
      '<path d="M108 128 q12 -9 24 0 q-12 9 -24 0z" fill="#fff" stroke="#1A120D" stroke-width="2"/><circle cx="120" cy="128" r="4" fill="#1A120D"/>' +
      '<circle cx="72" cy="150" r="7" fill="#E0603A" opacity=".55"/><circle cx="128" cy="150" r="7" fill="#E0603A" opacity=".55"/>' +
      '<path d="M78 158 q11 -9 22 0 q11 -9 22 0 q-6 10 -22 4 q-16 6 -22 -4z" fill="#1A120D"/>' +
      '<path d="M90 170 q10 7 20 0" fill="#C8281E" stroke="#C8281E" stroke-width="4" stroke-linecap="round"/>' +
      '<circle cx="54" cy="138" r="6" fill="#F2B705" stroke="#7A1F12" stroke-width="2"/><circle cx="146" cy="138" r="6" fill="#F2B705" stroke="#7A1F12" stroke-width="2"/></svg>';
  }
  function dokra() {
    var dots = "";
    for (var x = 70; x <= 140; x += 9) for (var y = 98; y <= 120; y += 9) dots += '<circle cx="' + x + '" cy="' + y + '" r="3" fill="none" stroke="#6E4E16" stroke-width="1.4"/>';
    return '<svg viewBox="0 0 200 200">' +
      '<path d="M54 112 C36 106 30 122 40 132 C48 140 38 150 32 144" fill="none" stroke="#B8862B" stroke-width="6" stroke-linecap="round"/>' +
      '<rect x="62" y="122" width="8" height="46" rx="3" fill="#A97A24"/><rect x="76" y="122" width="8" height="46" rx="3" fill="#B8862B"/>' +
      '<rect x="124" y="122" width="8" height="46" rx="3" fill="#A97A24"/><rect x="138" y="122" width="8" height="46" rx="3" fill="#B8862B"/>' +
      '<path d="M52 118 C50 98 68 90 94 90 L128 90 C138 90 144 84 146 74 L148 50 C148 42 156 38 162 42 L178 58 C182 64 178 70 172 70 L162 70 L160 96 C160 114 150 124 136 126 L66 126 C58 126 52 124 52 118 Z" fill="#C9962F" stroke="#6E4E16" stroke-width="2.5"/>' +
      '<path d="M150 46 l-4 -12 l9 8 z M158 42 l0 -12 l6 10 z" fill="#B8862B" stroke="#6E4E16" stroke-width="1.5"/>' +
      '<path d="M146 56 l-8 4 l7 4 l-8 4 l7 4 l-8 4 l7 4" fill="none" stroke="#6E4E16" stroke-width="2"/>' +
      '<circle cx="164" cy="52" r="3" fill="#2A1B0A"/>' + dots +
      '<path d="M84 90 q22 -10 44 0" fill="none" stroke="#6E4E16" stroke-width="2" stroke-dasharray="2 4"/></svg>';
  }
  function santal() {
    var p = "", cols = ["#A8432A", "#1F1A17"];
    for (var i = 0; i < 12; i++) p += '<ellipse cx="100" cy="46" rx="11" ry="30" fill="' + cols[i % 2] + '" transform="rotate(' + (i * 30) + ' 100 100)"/>';
    var dots = "";
    for (var j = 0; j < 24; j++) { var a = j * 15 * Math.PI / 180; dots += '<circle cx="' + (100 + 94 * Math.cos(a)).toFixed(1) + '" cy="' + (100 + 94 * Math.sin(a)).toFixed(1) + '" r="3" fill="#3E7B45"/>'; }
    return '<svg viewBox="0 0 200 200">' + dots + '<circle cx="100" cy="100" r="84" fill="none" stroke="#D39B37" stroke-width="4"/>' + p +
      '<circle cx="100" cy="100" r="34" fill="#EFE3CF" stroke="#1F1A17" stroke-width="3"/>' +
      '<circle cx="100" cy="100" r="22" fill="#D39B37"/><circle cx="100" cy="100" r="8" fill="#A8432A"/>' +
      '<circle cx="100" cy="84" r="2.5" fill="#1F1A17"/><circle cx="100" cy="116" r="2.5" fill="#1F1A17"/><circle cx="84" cy="100" r="2.5" fill="#1F1A17"/><circle cx="116" cy="100" r="2.5" fill="#1F1A17"/></svg>';
  }

  function add() {
    var layer = document.createElement("div");
    layer.className = "art-layer";
    layer.setAttribute("aria-hidden", "true");
    layer.innerHTML =
      '<span class="art art-chhau" title="Purulia Chhau mask">' + chhau() + '</span>' +
      '<span class="art art-coil" title="Sabai grass coil, Jhargram">' + coil() + '</span>' +
      '<span class="art art-dokra" title="Dokra horse, Bankura">' + dokra() + '</span>' +
      '<span class="art art-santal" title="Santal wall-painting medallion">' + santal() + '</span>';
    document.body.insertBefore(layer, document.body.firstChild);

    var band = document.querySelector(".hero-old, .page-head.dark-band, main > .dark-band");
    if (band) {
      var r1 = document.createElement("div");
      r1.className = "art-ribbon art-ribbon-santal"; r1.setAttribute("aria-hidden", "true");
      r1.innerHTML = "<span></span>";
      band.parentNode.insertBefore(r1, band.nextSibling);
    }
    var foot = document.querySelector(".site-foot");
    if (foot) {
      var r2 = document.createElement("div");
      r2.className = "art-ribbon art-ribbon-mech"; r2.setAttribute("aria-hidden", "true");
      r2.innerHTML = "<span></span>";
      foot.parentNode.insertBefore(r2, foot);
      var bottom = foot.querySelector(".foot-bottom");
      if (bottom) {
        var note = document.createElement("span");
        note.className = "art-note";
        note.innerHTML = 'Background art drawn for this site after West Bengal’s Santal wall painting, Dokra metal craft of Bankura, Purulia Chhau masks, Sabai grass weaving of Jhargram and Mech dokhona weaving. <a href="cite.html#third-party">Credits</a>';
        bottom.appendChild(note);
      }
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
})();
