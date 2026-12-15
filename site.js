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
    var theme = prefs.theme || "auto";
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
  if (darkQuery && darkQuery.addEventListener) darkQuery.addEventListener("change", function () { if ((prefs.theme || "auto") === "auto") apply(); });

  function syncPanel() {
    var p = $("#readPanel"); if (!p) return;
    var scale = prefs.scale || 1;
    var pct = $("#sizePct", p); if (pct) pct.textContent = Math.round(scale * 100) + "%";
    $$("[data-size]", p).forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.size === scale)); });
    $$("[data-theme-set]", p).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.themeSet === (prefs.theme || "auto"))); });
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
