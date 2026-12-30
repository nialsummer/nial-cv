/* Nial Darbey CV — vanilla JS, no build step.
   State is two values: the audience lens and one traced skill.
   Everything else on the page is derived from them in apply(). */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = { lens: "all", skill: null };
  var data = null;
  var skillLabel = {};   // id -> label
  var byId = {};         // asset / engagement / role id -> record
  var traceables = [];   // { el, rec, type } for everything a lens or skill can touch
  var manualRoles = {};  // role id -> true/false when the visitor toggled it by hand

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  /* data.json text supports **bold** only. */
  function rich(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>"); }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function has(list, v) { return !!list && list.indexOf(v) !== -1; }
  function ym(s) { var p = s.split("-"); return +p[0] + ((+p[1] || 1) - 1) / 12; }

  /* A role also carries the skills of its engagements and linked work. */
  function allSkills(rec) {
    var out = (rec.skills || []).slice();
    (rec.engagements || []).concat(rec.assets || []).forEach(function (id) {
      (byId[id] ? byId[id].skills : []).forEach(function (s) { if (!has(out, s)) out.push(s); });
    });
    return out;
  }
  function lensOK(rec) { return state.lens === "all" || has(rec.lenses, state.lens); }
  function skillOK(rec) { return !state.skill || has(rec._skills || rec.skills, state.skill); }

  /* ---------- schematic thumbnails (one per asset `art` key) ---------- */
  var S = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"';
  var ART = {
    rag: '<rect x="8" y="10" width="38" height="14" rx="2"/><rect x="8" y="33" width="38" height="14" rx="2"/><rect x="8" y="56" width="38" height="14" rx="2"/><path d="M46 17h28l14 23M46 40h42M46 63h28l14-23"/><circle class="hot" cx="104" cy="40" r="15"/><path d="M119 40h37"/><rect x="156" y="22" width="76" height="36" rx="3"/><path d="M168 34h52M168 46h34"/>',
    talk: '<rect x="50" y="6" width="140" height="52" rx="3"/><path class="hot" d="M110 21v22l20-11z"/><path d="M20 74c0-7 6-11 12-11s12 4 12 11M70 74c0-7 6-11 12-11s12 4 12 11M120 74c0-7 6-11 12-11s12 4 12 11M170 74c0-7 6-11 12-11s12 4 12 11"/><circle cx="32" cy="55" r="4"/><circle cx="82" cy="55" r="4"/><circle cx="132" cy="55" r="4"/><circle cx="182" cy="55" r="4"/>',
    plugin: '<rect x="8" y="14" width="74" height="52" rx="4"/><path d="M20 30h50M20 42h34M20 54h42"/><path d="M82 40h26"/><rect class="hot" x="108" y="28" width="24" height="24" rx="3"/><path d="M132 40h20M152 14v52M152 14h18M152 31h18M152 49h18M152 66h18"/><rect x="170" y="8" width="62" height="12" rx="2"/><rect x="170" y="25" width="62" height="12" rx="2"/><rect x="170" y="43" width="62" height="12" rx="2"/><rect x="170" y="60" width="62" height="12" rx="2"/>',
    gateway: '<path d="M8 22h60M8 40h60M8 58h60"/><path d="M52 16l8 6-8 6M52 34l8 6-8 6M52 52l8 6-8 6"/><rect class="hot" x="78" y="8" width="26" height="64" rx="3"/><path d="M104 40h28M132 16v48M132 16h26M132 40h26M132 64h26"/><rect x="158" y="7" width="74" height="18" rx="9"/><rect x="158" y="31" width="74" height="18" rx="9"/><rect x="158" y="55" width="74" height="18" rx="9"/>',
    ide: '<rect x="8" y="6" width="224" height="68" rx="4"/><path d="M8 20h224M70 20v54"/><path d="M20 32h38M20 42h28M20 52h34M20 62h24"/><rect x="86" y="32" width="40" height="18" rx="3"/><path d="M126 41h24"/><rect class="hot" x="150" y="32" width="40" height="18" rx="3"/><path d="M190 41h14l8 8v13"/><circle cx="212" cy="64" r="3"/><circle cx="17" cy="13" r="1.5"/><circle cx="25" cy="13" r="1.5"/>',
    lab: '<rect x="8" y="8" width="96" height="64" rx="3"/><path d="M20 22h40M28 32h52M28 42h36M20 52h30M28 62h44"/><path d="M104 40h32"/><path class="hot" d="M120 32l4 8-4 8-4-8z"/><rect x="136" y="8" width="96" height="64" rx="3"/><path d="M148 22h12M166 22h54M148 34h12M166 34h40M148 46h12M166 46h48M148 58h12M166 58h30"/>',
    docs: '<rect x="8" y="6" width="224" height="68" rx="4"/><path d="M68 6v68"/><path d="M20 20h36M20 31h28M20 42h32M20 53h24"/><path class="hot" d="M84 22h70"/><path d="M84 36h136M84 46h124M84 56h130M84 66h80"/>',
    ios: '<rect x="92" y="2" width="56" height="76" rx="9"/><path d="M112 9h16"/><rect class="hot" x="101" y="18" width="38" height="10" rx="5"/><path d="M101 38h38M101 47h30M101 56h38M101 65h22"/><rect x="14" y="16" width="52" height="48" rx="3"/><path d="M24 28h32M24 38h24M24 48h30"/><rect x="174" y="16" width="52" height="48" rx="3"/><path d="M184 28h32M184 38h24M184 48h30"/><path d="M66 40h26M148 40h26" stroke-dasharray="3 4"/>'
  };
  function art(key) {
    return '<svg viewBox="0 0 240 80" ' + S + ' aria-hidden="true" focusable="false">' + (ART[key] || ART.docs) + "</svg>";
  }

  /* ---------- render: hero facts + lens tabs ---------- */
  function renderFacts() {
    $("facts").innerHTML = data.facts.map(function (f) {
      return "<div><dt>" + esc(f.k) + "</dt><dd>" + esc(f.v) + "</dd></div>";
    }).join("");
  }

  function renderLensTabs() {
    var box = $("lens-tabs");
    data.lenses.forEach(function (l) {
      var b = el("button", "lens-tab", esc(l.label));
      b.type = "button";
      b.setAttribute("role", "radio");
      b.dataset.lens = l.id;
      b.addEventListener("click", function () { setLens(l.id); });
      box.appendChild(b);
    });
    /* Radio group keyboard model: arrows move and select, one tab stop. */
    box.addEventListener("keydown", function (e) {
      var tabs = Array.prototype.slice.call(box.children);
      var i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      var n = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1
            : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1
            : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
      if (n === null) return;
      e.preventDefault();
      n = (n + tabs.length) % tabs.length;
      tabs[n].focus();
      setLens(tabs[n].dataset.lens);
    });
  }

  /* ---------- render: showcase ---------- */
  function renderShowcase() {
    var list = $("showcase");
    data.assets.forEach(function (a) {
      var li = el("li", "card");
      li.id = "work-" + a.id;
      var primary = a.links && a.links[0];
      var live = /live/i.test(a.status);
      li.innerHTML =
        '<div class="card-art">' +
          (a.image ? '<img src="' + esc(a.image) + '" alt="" loading="lazy" />' : art(a.art)) +
          '<span class="card-status" data-live="' + live + '">' + esc(a.status) + "</span>" +
        "</div>" +
        '<div class="card-body">' +
          '<p class="eyebrow card-kind">' + esc(a.kind) + "</p>" +
          "<h3>" + esc(a.title) + "</h3>" +
          '<p class="card-blurb">' + esc(a.blurb) + "</p>" +
          '<div class="card-foot">' +
            '<button type="button" class="link-btn" data-open="' + esc(a.id) + '" aria-haspopup="dialog">Details</button>' +
            (primary
              ? '<a href="' + esc(primary.url) + '"' +
                (primary.embed
                  ? ' data-embed="true" data-embed-title="' + esc(a.title) + '"'
                  : ' target="_blank" rel="noopener noreferrer"') +
                '>' + esc(primary.label) + (primary.embed ? '' : ' <span aria-hidden="true">↗</span>') + '</a>'
              : '<span class="muted">No public link</span>') +
          "</div>" +
        "</div>";
      li.querySelector("[data-open]").setAttribute("aria-label", "Details: " + a.title);
      list.appendChild(li);
      traceables.push({ el: li, rec: a, type: "project" });
    });
  }

  /* ---------- render: career strip ---------- */
  var T0 = 2000;
  function renderStrip() {
    var now = new Date();
    var nowY = now.getFullYear() + now.getMonth() / 12;
    var T1 = Math.ceil(nowY + 0.25);
    var pct = function (y) { return ((y - T0) / (T1 - T0)) * 100; };

    var lanes = el("div", "strip-lanes");
    var axis = el("div", "strip-axis");
    for (var y = T0; y <= T1; y += 5) {
      var g = el("i", "strip-gridline"); g.style.left = pct(y) + "%"; lanes.appendChild(g);
      var t = el("span", "", String(y)); t.style.left = pct(y) + "%"; axis.appendChild(t);
    }
    var today = el("span", "", "today"); today.style.left = "100%"; axis.appendChild(today);

    data.roles.forEach(function (r) {
      r.spans.forEach(function (s) {
        var a = ym(s.start), b = s.end ? ym(s.end) : T1;
        var w = pct(b) - pct(a);
        var bar = el("button", "bar" + (w < 4.5 ? " is-tiny" : "") + (s.end ? "" : " is-open-ended"), esc(s.label));
        bar.type = "button";
        bar.dataset.lane = s.lane;
        bar.dataset.role = r.id;
        bar.style.left = pct(a) + "%";
        bar.style.width = w + "%";
        bar.title = s.label + " · " + r.dates;
        bar.setAttribute("aria-label", s.label + ", " + r.title + ", " + r.dates + ". Go to role.");
        bar.addEventListener("click", function () { goToRole(r.id); });
        lanes.appendChild(bar);
        traceables.push({ el: bar, rec: r, type: "bar" });
      });
    });
    $("strip").append(lanes, axis);
  }

  function goToRole(id) {
    var li = $("role-" + id);
    manualRoles[id] = true;
    apply();
    li.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    li.classList.remove("is-flash");
    void li.offsetWidth;
    li.classList.add("is-flash");
    li.querySelector(".role-head").focus({ preventScroll: true });
  }

  /* ---------- render: skills rail ---------- */
  function countFor(skillId) {
    var n = 0;
    data.roles.forEach(function (r) { if (has(r._skills, skillId)) n++; });
    data.assets.forEach(function (a) { if (has(a.skills, skillId)) n++; });
    return n;
  }
  function chip(id, withCount) {
    return '<button type="button" class="chip" data-skill="' + esc(id) + '" aria-pressed="false">' +
      esc(skillLabel[id] || id) +
      (withCount ? '<span class="chip-n" aria-hidden="true">' + countFor(id) + "</span>" : "") +
      "</button>";
  }
  function renderSkills() {
    $("skills").innerHTML = data.skillGroups.map(function (g) {
      return '<div class="skill-group"><h3>' + esc(g.label) + '</h3><div class="chip-row">' +
        g.skills.map(function (s) { return chip(s.id, true); }).join("") + "</div>" +
        (g.also ? '<p class="skill-also">Also: ' + esc(g.also) + "</p>" : "") + "</div>";
    }).join("");
  }

  /* ---------- render: roles ---------- */
  function renderRoles() {
    var list = $("roles");
    data.roles.forEach(function (r) {
      var li = el("li", "role");
      li.id = "role-" + r.id;
      var bodyId = "role-body-" + r.id;

      var eng = r.engagements.length
        ? '<div><p class="sub-label">Key engagements</p><div class="engagements">' +
          r.engagements.map(function (id) {
            var e = byId[id];
            return '<button type="button" class="eng" data-open="' + esc(id) + '" data-trace="' + esc(id) + '" aria-haspopup="dialog">' +
              '<span class="eyebrow eng-client">' + esc(e.client) + "</span>" +
              '<span class="eng-title">' + esc(e.title) + "</span>" +
              '<span class="eng-blurb">' + esc(e.blurb) + "</span>" +
              '<span class="eng-more">Deep dive <span aria-hidden="true">→</span></span></button>';
          }).join("") + "</div></div>"
        : "";

      var work = r.assets.length
        ? '<div><p class="sub-label">Work from this role</p><div class="work-links">' +
          r.assets.map(function (id) {
            return '<button type="button" class="work-link" data-open="' + esc(id) + '" data-trace="' + esc(id) + '" aria-haspopup="dialog">' + esc(byId[id].title) + "</button>";
          }).join("") + "</div></div>"
        : "";

      li.innerHTML =
        '<p class="role-when">' + esc(r.dates) + (r.location ? "<span>" + esc(r.location) + "</span>" : "") + "</p>" +
        '<div class="role-main">' +
          '<h3 class="role-h"><button type="button" class="role-head" aria-expanded="true" aria-controls="' + bodyId + '">' +
            '<span><span class="role-title">' + esc(r.title) + '</span><span class="role-company">' + esc(r.company) + "</span></span>" +
            '<svg class="role-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' +
          "</button></h3>" +
          '<div class="role-body" id="' + bodyId + '"><div><div class="role-inner">' +
            (r.note ? '<p class="role-note">' + esc(r.note) + "</p>" : "") +
            '<ul class="bullets">' + r.bullets.map(function (b) {
              return '<li data-lenses="' + esc((b.lenses || []).join(" ")) + '">' + rich(b.text) + "</li>";
            }).join("") + "</ul>" +
            eng + work +
            '<div class="chip-row">' + r.tags.map(function (t) { return chip(t, false); }).join("") + "</div>" +
          "</div></div></div>" +
        "</div>";

      li.querySelector(".role-head").addEventListener("click", function () {
        manualRoles[r.id] = li.classList.contains("is-collapsed");
        apply();
      });
      list.appendChild(li);
      traceables.push({ el: li, rec: r, type: "role" });
      li.querySelectorAll("[data-trace]").forEach(function (n) {
        traceables.push({ el: n, rec: byId[n.dataset.trace], type: "nested" });
      });
    });
  }

  /* ---------- render: writing + education ---------- */
  function renderPubs() {
    var list = $("pubs");
    data.publications.forEach(function (p) {
      var li = el("li", "pub",
        '<p class="eyebrow pub-meta">' + esc(p.meta) + "</p><div><h3>" +
        (p.url
          ? (p.embed
              ? '<a href="' + esc(p.url) + '" data-embed="true" data-embed-title="' + esc(p.title) + '">' + esc(p.title) + ' <span aria-hidden="true">↗</span></a>'
              : '<a href="' + esc(p.url) + '" target="_blank" rel="noopener noreferrer">' + esc(p.title) + ' <span aria-hidden="true">↗</span></a>')
          : esc(p.title)) +
        "</h3><p>" + esc(p.text) + "</p></div>");
      list.appendChild(li);
      traceables.push({ el: li, rec: p, type: "pub" });
    });
  }
  function renderEdu() {
    $("edu").innerHTML = data.education.map(function (e) {
      return '<div class="edu-item"><h3>' + esc(e.title) + '</h3><p class="edu-school">' + esc(e.school) + '</p><p class="edu-meta">' + esc(e.meta) + "</p></div>";
    }).join("") +
      '<div class="edu-item"><h3>Languages</h3><ul class="langs">' +
      data.languages.map(function (l) { return "<li><strong>" + esc(l.name) + "</strong> · " + esc(l.level) + "</li>"; }).join("") +
      "</ul></div>";
  }

  /* ---------- detail sheet ---------- */
  var sheet = $("sheet");
  function openSheet(id) {
    var r = byId[id];
    if (!r) return;
    var role = byId[r.role];
    $("sheet-kind").textContent = r.kind + (r.status ? " · " + r.status : "");
    $("sheet-body").innerHTML =
      '<h2 id="sheet-title">' + esc(r.title) + "</h2>" +
      '<p class="sheet-summary">' + esc(r.summary) + "</p>" +
      (r.facts && r.facts.length ? '<dl class="sheet-facts">' + r.facts.map(function (f) {
        return "<div><dt>" + esc(f.k) + "</dt><dd>" + esc(f.v) + "</dd></div>";
      }).join("") + "</dl>" : "") +
      (r.points && r.points.length ? '<ul class="bullets">' + r.points.map(function (p) { return "<li>" + rich(p) + "</li>"; }).join("") + "</ul>" : "") +
      '<div><p class="sub-label">Trace a skill</p><div class="chip-row">' + r.skills.map(function (s) { return chip(s, false); }).join("") + "</div></div>" +
      '<div class="sheet-actions">' +
        (r.links || []).map(function (l) {
          return '<a class="btn btn-primary" href="' + esc(l.url) + '"' +
            (l.embed
              ? ' data-embed="true" data-embed-title="' + esc(r.title) + '"'
              : ' target="_blank" rel="noopener noreferrer"') +
            '>' + esc(l.label) + (l.embed ? '' : ' <span aria-hidden="true">↗</span>') + '</a>';
        }).join("") +
        (role ? '<button type="button" class="btn btn-ghost" data-goto-role="' + esc(role.id) + '">See role: ' + esc(role.company) + "</button>" : "") +
      "</div>";
    syncChips();
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  $("sheet-close").addEventListener("click", function () { sheet.close(); });
  /* Click on the backdrop (the dialog element itself) closes. Esc is native. */
  sheet.addEventListener("click", function (e) { if (e.target === sheet) sheet.close(); });

  /* ---------- in-page overlay viewer ---------- */
  var viewer = $("viewer");
  var viewerFrame = $("viewer-frame");
  var viewerStage = $("viewer-stage");
  function openViewer(url, title) {
    if (sheet.open) sheet.close();
    $("viewer-title").textContent = title || "Preview";
    try {
      var u = new URL(url, location.href);
      $("viewer-url").textContent = u.origin === location.origin ? u.pathname.split("/").pop() : u.host;
    } catch (e) { $("viewer-url").textContent = url; }
    $("viewer-external").href = url;
    viewerStage.classList.remove("is-loaded");
    viewerFrame.src = url;
    if (!viewer.open) viewer.showModal();
  }
  viewerFrame.addEventListener("load", function () {
    if (viewerFrame.src && viewerFrame.src !== "about:blank") viewerStage.classList.add("is-loaded");
  });
  function closeViewer() {
    if (viewer.open) viewer.close();
  }
  viewer.addEventListener("close", function () {
    viewerFrame.src = "about:blank";
    viewerStage.classList.remove("is-loaded");
  });
  $("viewer-close").addEventListener("click", closeViewer);
  viewer.addEventListener("click", function (e) { if (e.target === viewer) closeViewer(); });

  /* ---------- state ---------- */
  function setLens(id) {
    if (state.lens === id) return;
    state.lens = id;
    manualRoles = {};
    document.body.classList.add("is-swapping");
    setTimeout(function () { apply(); document.body.classList.remove("is-swapping"); }, reduceMotion ? 0 : 160);
  }
  function setSkill(id) {
    state.skill = state.skill === id ? null : id;
    apply();
  }

  function syncChips() {
    document.querySelectorAll(".chip[data-skill]").forEach(function (c) {
      c.setAttribute("aria-pressed", String(c.dataset.skill === state.skill));
    });
  }

  /* FLIP: reorder the showcase so lens matches come first, animating the move. */
  function reorderShowcase() {
    var list = $("showcase");
    var cards = Array.prototype.slice.call(list.children);
    var first = cards.map(function (c) { return c.getBoundingClientRect(); });
    var order = data.assets.slice().sort(function (a, b) {
      return (lensOK(b) - lensOK(a)) || (data.assets.indexOf(a) - data.assets.indexOf(b));
    });
    order.forEach(function (a) { list.appendChild($("work-" + a.id)); });
    if (reduceMotion || !cards[0].animate) return;
    cards.forEach(function (c, i) {
      var last = c.getBoundingClientRect();
      var dx = first[i].left - last.left, dy = first[i].top - last.top;
      if (dx || dy) c.animate(
        [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }],
        { duration: 420, easing: "cubic-bezier(.2,.7,.2,1)" }
      );
    });
  }

  function apply() {
    var lens = data.lenses.filter(function (l) { return l.id === state.lens; })[0] || data.lenses[0];
    state.lens = lens.id;

    /* Lens tabs + hero copy */
    Array.prototype.forEach.call($("lens-tabs").children, function (b) {
      var on = b.dataset.lens === lens.id;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $("lens-headline").textContent = lens.headline;
    $("lens-summary").textContent = lens.summary;

    /* Trace every item */
    var hits = { role: 0, project: 0 };
    traceables.forEach(function (t) {
      var lOK = lensOK(t.rec), sOK = skillOK(t.rec);
      var hit = !!state.skill && sOK;
      var forcedOpen = t.type === "role" && manualRoles[t.rec.id] === true;
      t.el.classList.toggle("is-dim", !(lOK && sOK) && !forcedOpen);
      t.el.classList.toggle("is-hit", hit);
      if (hit && hits[t.type] != null) hits[t.type]++;

      if (t.type === "role") {
        var open = t.rec.id in manualRoles ? manualRoles[t.rec.id] : (state.skill ? sOK : lOK);
        t.el.classList.toggle("is-collapsed", !open);
        t.el.querySelector(".role-head").setAttribute("aria-expanded", String(open));
        t.el.querySelectorAll(".bullets li[data-lenses]").forEach(function (li) {
          li.classList.toggle("is-off", state.lens !== "all" && !has(li.dataset.lenses.split(" "), state.lens));
        });
      }
    });

    /* Skill chips: pressed state, and which ones this lens features */
    syncChips();
    var featured = {};
    if (state.lens !== "all") {
      data.roles.concat(data.assets).forEach(function (r) {
        if (lensOK(r)) (r.skills || []).forEach(function (s) { featured[s] = true; });
      });
    }
    document.querySelectorAll("#skills .chip").forEach(function (c) {
      c.classList.toggle("is-featured", !!featured[c.dataset.skill]);
    });

    reorderShowcase();

    /* Status line */
    var status = $("filter-status");
    if (state.skill) {
      var plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
      status.innerHTML = "<span>Tracing <b>" + esc(skillLabel[state.skill]) + "</b>: " +
        plural(hits.role, "role") + ", " + plural(hits.project, "project") + "</span>" +
        '<button type="button" class="clear-btn" id="clear-skill">Clear</button>';
      $("clear-skill").addEventListener("click", function () { setSkill(state.skill); });
    } else {
      status.textContent = "";
    }

    /* Shareable URL: ?lens=ai&skill=rust */
    try {
      var q = new URLSearchParams();
      if (state.lens !== "all") q.set("lens", state.lens);
      if (state.skill) q.set("skill", state.skill);
      var qs = q.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    } catch (e) { /* sandboxed previews may refuse; the page works without it */ }
  }

  /* ---------- global delegated clicks ---------- */
  document.addEventListener("click", function (e) {
    var embedLink = e.target.closest("a[data-embed='true']");
    if (embedLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      openViewer(embedLink.href, embedLink.dataset.embedTitle || embedLink.textContent.trim());
      return;
    }
    var t = e.target.closest("[data-skill], [data-open], [data-goto-role]");
    if (!t) return;
    if (t.dataset.skill) {
      var inSheet = sheet.contains(t);
      setSkill(t.dataset.skill);
      if (inSheet) { sheet.close(); $("career").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); }
    } else if (t.dataset.open) {
      openSheet(t.dataset.open);
    } else if (t.dataset.gotoRole) {
      sheet.close();
      goToRole(t.dataset.gotoRole);
    }
  });

  /* ---------- theme, copy, nav spy ---------- */
  function isDark() {
    var t = root.getAttribute("data-theme");
    return t ? t === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  function labelTheme() { $("theme-toggle").setAttribute("aria-label", isDark() ? "Switch to light theme" : "Switch to dark theme"); }
  $("theme-toggle").addEventListener("click", function () {
    var next = isDark() ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("cv-theme", next); } catch (e) {}
    labelTheme();
  });
  labelTheme();

  var toastTimer;
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }
  $("copy-email").addEventListener("click", function () {
    var addr = data ? data.person.email : "nial@summersolt.com";
    (navigator.clipboard ? navigator.clipboard.writeText(addr) : Promise.reject())
      .then(function () { toast("Email address copied"); })
      .catch(function () { toast(addr); });
  });

  function navSpy() {
    if (!("IntersectionObserver" in window)) return;
    var links = {};
    document.querySelectorAll(".nav a").forEach(function (a) { links[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        Object.keys(links).forEach(function (k) { links[k].removeAttribute("aria-current"); });
        if (links[en.target.id]) links[en.target.id].setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(links).forEach(function (k) { var s = $(k); if (s) io.observe(s); });
  }

  /* ---------- boot ---------- */
  fetch("data.json")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      data = d;
      data.skillGroups.forEach(function (g) { g.skills.forEach(function (s) { skillLabel[s.id] = s.label; }); });
      data.assets.concat(data.engagements, data.roles).forEach(function (r) { byId[r.id] = r; });
      data.roles.forEach(function (r) { r._skills = allSkills(r); });

      try {
        var q = new URLSearchParams(location.search);
        if (q.get("lens")) state.lens = q.get("lens");
        if (skillLabel[q.get("skill")]) state.skill = q.get("skill");
      } catch (e) {}

      renderFacts();
      renderLensTabs();
      renderShowcase();
      renderStrip();
      renderSkills();
      renderRoles();
      renderPubs();
      renderEdu();
      apply();
      navSpy();
    })
    .catch(function () {
      $("showcase").innerHTML = '<li>The CV content could not be loaded. <a href="Nial_Darbey_CV.pdf">Download the PDF instead.</a></li>';
    });
})();
