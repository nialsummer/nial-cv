/* Nial Darbey CV — vanilla JS, no build step.
   State: the audience lens, plus up to three traces (skill, manner of work, stop/year).
   Everything else on the page is derived from them in apply(). */
(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var state = { lens: "all", skill: null, manner: null, stop: null, year: null, role: null };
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
  /* data.json text supports **bold** and [label](https://url). */
  function rich(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1 <span aria-hidden="true">↗</span></a>');
  }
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
    market: '<rect x="8" y="10" width="66" height="60" rx="4"/><path d="M8 24h66M20 36h42M20 48h30M20 58h36"/><rect class="hot" x="102" y="22" width="36" height="36" rx="18"/><path d="M114 40h12M120 34v12"/><path d="M74 40h28M138 40h30" stroke-dasharray="3 3"/><rect x="168" y="8" width="44" height="64" rx="7"/><path d="M184 15h12M176 28h28M176 38h20M176 48h28M176 58h18"/>',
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
      var hasGallery = a.gallery && a.gallery.length;
      li.innerHTML =
        '<div class="card-art">' +
          (a.image ? '<img src="' + esc(a.image) + '" alt="" loading="lazy" />' : art(a.art)) +
          (a.ribbon
            ? '<span class="card-ribbon" title="' + esc(a.ribbon) + '">' +
                esc(a.ribbon).replace(" &amp; ", "<br />&amp; ") +
              "</span>"
            : "") +
          '<span class="card-status" data-live="' + live + '">' + esc(a.status) + "</span>" +
        "</div>" +
        '<div class="card-body">' +
          '<p class="eyebrow card-kind">' + esc(a.kind) + "</p>" +
          "<h3>" + esc(a.title) + "</h3>" +
          '<p class="card-blurb">' + esc(a.blurb) + "</p>" +
          '<div class="card-foot">' +
            '<button type="button" class="link-btn" data-open="' + esc(a.id) + '" aria-haspopup="dialog">Details</button>' +
            (hasGallery
              ? '<button type="button" class="link-btn" data-gallery="' + esc(a.id) + '" data-gallery-idx="0" aria-haspopup="dialog">Preview</button>'
              : "") +
            (primary
              ? '<a href="' + esc(primary.url) + '"' +
                (primary.embed
                  ? ' data-embed="true" data-embed-title="' + esc(a.title) + '"'
                  : ' target="_blank" rel="noopener noreferrer"') +
                '>Preview' + (primary.embed ? '' : ' <span aria-hidden="true">↗</span>') + '</a>'
              : (!hasGallery ? '<span class="muted">No public link</span>' : "")) +
          "</div>" +
        "</div>";
      li.querySelector("[data-open]").setAttribute("aria-label", "Details: " + a.title);
      if (a.id !== "chai-gateway" && (hasGallery || primary)) {
        li.classList.add("is-previewable");
        li.addEventListener("click", function (e) {
          if (e.target.closest("a, button")) return;
          if (window.getSelection && String(window.getSelection()).trim()) return;
          if (hasGallery) openGallery(a.id, 0);
          else if (primary.embed) openViewer(primary.url, a.title);
          else window.open(primary.url, "_blank", "noopener,noreferrer");
        });
      }
      list.appendChild(li);
      traceables.push({ el: li, rec: a, type: "project" });
    });
  }

  /* ---------- render: Time · Manner · Place plate ---------- */
  var GLYPH = {
    craft: "M5 .8 9.6 9H.4Z",
    engineering: "M1.3 1.3h7.4v7.4H1.3z",
    architecture: "M5 .3 9.7 5 5 9.7.3 5Z",
    founder: "M5 .8a4.2 4.2 0 1 0 0 8.4A4.2 4.2 0 0 0 5 .8Z",
    ai: "M5 0l1.4 3.6L10 5 6.4 6.4 5 10 3.6 6.4 0 5l3.6-1.4Z"
  };
  function glyph(id) {
    return '<svg class="glyph" viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="' + (GLYPH[id] || GLYPH.founder) + '"/></svg>';
  }
  var T0, T1;              // timeline domain: first stop year .. today (fractional year)
  var visits = [];         // every stay at a stop, in time order: { stop, start, end, ... }
  var stopById = {}, mannerLabel = {};
  function pct(y) { return ((y - T0) / (T1 - T0)) * 100; }
  function yearsLong(v) {
    return v.display || ((v.approxStart ? "c. " : "") + v.start + " – " + (v.end ? (v.approxEnd ? "c. " : "") + v.end : "today"));
  }
  function yearsShort(v) { return v.display || (v.start + "–" + (v.end ? String(v.end).slice(2) : "now")); }
  function coord(s) {
    return Math.abs(s.lat).toFixed(2) + "°" + (s.lat >= 0 ? "N" : "S") + "  " + Math.abs(s.lon).toFixed(2) + "°" + (s.lon >= 0 ? "E" : "W");
  }
  function stopAt(y) {
    var f = null;
    visits.forEach(function (v) { if (y >= v.start && y < (v.end || 9999)) f = v.stop; });
    return f;
  }

  function renderMannerLegend() {
    $("manner-legend").innerHTML = data.manners.map(function (m) {
      return '<button type="button" class="manner-chip" data-manner="' + esc(m.id) + '" aria-pressed="false">' + glyph(m.id) + esc(m.label) + "</button>";
    }).join("");
  }

  /* Plate carrée: x = (lon - lon0) * k, y = (lat0 - lat) * k. The land path in
     data.map.land is already in these units; only stops and graticule are projected here. */
  function renderMap() {
    var M = data.map, P = M.projection, W = M.size[0], H = M.size[1];
    var X = function (lon) { return (lon - P.lon0) * P.k; };
    var Y = function (lat) { return (P.lat0 - lat) * P.k; };
    var grat = "", labels = "", lon, lat;
    for (lon = Math.ceil(P.lon0 / 20) * 20; X(lon) < W; lon += 20) {
      if (X(lon) <= 0) continue;
      grat += '<path d="M' + X(lon) + " 0V" + H + '"/>';
      labels += '<text x="' + (X(lon) + 5) + '" y="' + (H - 8) + '">' + Math.abs(lon) + "°" + (lon < 0 ? "W" : lon > 0 ? "E" : "") + "</text>";
    }
    for (lat = Math.floor(P.lat0 / 20) * 20; Y(lat) < H; lat -= 20) {
      if (Y(lat) <= 0) continue;
      grat += '<path d="M0 ' + Y(lat) + "H" + W + '"/>';
      labels += '<text x="6" y="' + (Y(lat) - 5) + '">' + Math.abs(lat) + "°" + (lat > 0 ? "N" : lat < 0 ? "S" : "") + "</text>";
    }
    /* One arc per move between consecutive stays, bowed to the left of travel. */
    var legs = "";
    for (var i = 0; i < visits.length - 1; i++) {
      var a = visits[i].stop, b = visits[i + 1].stop;
      var ax = X(a.lon), ay = Y(a.lat), bx = X(b.lon), by = Y(b.lat);
      var cx = (ax + bx) / 2 - (by - ay) * 0.22, cy = (ay + by) / 2 + (bx - ax) * 0.22;
      legs += '<path class="leg" data-arrive="' + visits[i + 1].start + '" d="M' + ax.toFixed(1) + " " + ay.toFixed(1) +
        "Q" + cx.toFixed(1) + " " + cy.toFixed(1) + " " + bx.toFixed(1) + " " + by.toFixed(1) + '"/>';
    }
    var pins = data.stops.map(function (s, n) {
      return '<button type="button" class="pin' + (has(s.manners, "craft") ? " is-craft" : "") + '" data-stop="' + esc(s.id) + '" aria-pressed="false"' +
        ' style="left:' + (X(s.lon) / W * 100).toFixed(2) + "%;top:" + (Y(s.lat) / H * 100).toFixed(2) + '%"' +
        ' aria-label="Stop ' + (n + 1) + ": " + esc(s.city) + ", " + esc(s.country) + '">' + (n + 1) +
        '<span class="pin-label pin-label-' + esc(s.label || "e") + '" aria-hidden="true">' + esc(s.city) + "</span></button>";
    }).join("");
    $("map").innerHTML =
      '<svg viewBox="0 0 ' + W + " " + H + '" aria-hidden="true" focusable="false">' +
      '<g class="grat">' + grat + '</g><path class="land" d="' + M.land + '"/>' +
      '<g class="grat-labels">' + labels + '</g><g class="legs">' + legs + "</g></svg>" + pins;

    $("stop-list").innerHTML = data.stops.map(function (s, n) {
      return { s: s, n: n };
    }).reverse().map(function (item) {
      var s = item.s, n = item.n;
      return '<li><button type="button" class="stop-row" data-stop="' + esc(s.id) + '" aria-pressed="false">' +
        '<span class="stop-n">' + (n + 1) + "</span>" +
        '<span class="stop-name">' + esc(s.city) + "<small>" + esc(s.country) + "</small></span>" +
        '<span class="stop-meta"><span class="stop-glyphs">' + s.manners.map(glyph).join("") + "</span>" + esc(s.years.map(yearsShort).join(", ")) + "</span>" +
        "</button></li>";
    }).join("");
  }

  var detailFor;
  function renderDetail(id) {
    if (id === detailFor) return;
    detailFor = id;
    var s = stopById[id], box = $("stop-detail");
    if (!s) {
      box.innerHTML = '<p class="stop-hint">Pick a stop on the map, drag the year marker, or choose a role.</p>';
      return;
    }
    box.innerHTML =
      '<p class="stop-coord">' + coord(s) + "</p>" +
      "<h3>" + esc(s.city) + ", " + esc(s.country) + "</h3>" +
      '<ul class="stop-visits">' + s.years.map(function (v) { return "<li><b>" + esc(yearsLong(v)) + "</b>" + esc(v.label) + "</li>"; }).join("") + "</ul>" +
      '<div class="stop-tags">' + s.manners.map(function (m) { return '<span class="manner-tag">' + glyph(m) + esc(mannerLabel[m]) + "</span>"; }).join("") + "</div>" +
      '<p class="stop-note">' + esc(s.note) + "</p>" +
      (s.highlights && s.highlights.length ? '<ul class="stop-high">' + s.highlights.map(function (h) { return "<li>" + esc(h) + "</li>"; }).join("") + "</ul>" : "") +
      (s.roleIds.length ? '<div class="stop-roles">' + s.roleIds.map(function (rid) {
        return '<button type="button" class="stop-role" data-goto-role="' + esc(rid) + '">' + esc(byId[rid].company.split(" · ")[0]) + ' <span aria-hidden="true">↓</span></button>';
      }).join("") + "</div>" : "");
  }

  function renderStrip() {
    var lanes = el("div", "strip-lanes");
    var axis = el("div", "strip-axis");
    for (var y = Math.ceil(T0 / 5) * 5; y < T1; y += 5) {
      var g = el("i", "strip-gridline"); g.style.left = pct(y) + "%"; lanes.appendChild(g);
      var t = el("span", "", String(y)); t.style.left = pct(y) + "%"; axis.appendChild(t);
    }
    var today = el("span", "", "today"); today.style.left = "100%"; axis.appendChild(today);

    /* Place lane: one bar per stay */
    var cityAbbr = {
      "Dublin": "DUB",
      "Seville": "SEV",
      "Heidelberg": "HD",
      "Buenos Aires": "BA",
      "San Francisco": "SF",
      "Okemos": "OKM"
    };
    data.stops.forEach(function (s) {
      s.years.forEach(function (v) {
        var w = pct(v.end || T1) - pct(v.start);
        var code = s.abbr || cityAbbr[s.city] || s.city.slice(0, 3).toUpperCase();
        var bar = el("button", "bar bar-place is-abbr" +
          (has(s.manners, "craft") ? " is-craft" : "") +
          (v.approx || v.approxStart ? " is-approx-start" : "") + (v.approx || v.approxEnd ? " is-approx-end" : "") +
          (v.end ? "" : " is-open-ended"),
          esc(code));
        bar.type = "button";
        bar.dataset.lane = "p";
        bar.dataset.stop = s.id;
        bar.style.left = pct(v.start) + "%";
        bar.style.width = w + "%";
        bar.title = s.city + " · " + yearsLong(v);
        bar.setAttribute("aria-label", s.city + ", " + yearsLong(v) + ": " + v.label);
        lanes.appendChild(bar);
      });
    });

    /* Role lanes */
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

    var head = el("i", "playhead"); head.id = "playhead"; head.hidden = true; lanes.appendChild(head);

    /* Year scrubber: a native range input, so keyboard and touch work for free. */
    var maxY = Math.floor(T1);
    var scrub = el("div", "scrub",
      '<input type="range" id="scrub" min="' + T0 + '" max="' + maxY + '" step="1" value="' + maxY + '" aria-label="Year" ' +
      'style="width:calc(' + pct(maxY) + '% + 14px)" />');
    scrub.firstChild.addEventListener("input", function (e) { setYear(+e.target.value); });

    var gutter = el("div", "strip-gutter", "<span>Place</span><span>Roles</span><span></span><span>Year</span>");
    var main = el("div", "strip-main");
    main.append(lanes, scrub, axis);
    $("strip").append(gutter, main);
  }

  var scrollSettleTimer;
  function scrollRoleInPane(li, smooth) {
    if (!li) return;
    var box = $("roles");
    var top = box.scrollTop + (li.getBoundingClientRect().top - box.getBoundingClientRect().top);
    box.scrollTo({ top: Math.max(0, top), behavior: smooth && !reduceMotion ? "smooth" : "auto" });
  }
  function scrollFirstHitRole(smooth) {
    clearTimeout(scrollSettleTimer);
    requestAnimationFrame(function () {
      var hit = $("roles").querySelector(".role.is-hit");
      if (!hit) return;
      scrollRoleInPane(hit, smooth);
      if (smooth && !reduceMotion) {
        scrollSettleTimer = setTimeout(function () {
          var latest = $("roles").querySelector(".role.is-hit");
          if (latest) scrollRoleInPane(latest, true);
        }, 340);
      }
    });
  }

  function goToRole(id) {
    var li = $("role-" + id), box = $("roles");
    var next = state.role === id ? null : id;
    state.manner = state.stop = state.year = state.skill = null;
    state.role = next;
    manualRoles = {};
    if (next) manualRoles[next] = true;
    apply();
    if (!next) {
      scrollRolesTop();
      return;
    }
    var beh = reduceMotion ? "auto" : "smooth";
    clearTimeout(scrollSettleTimer);
    requestAnimationFrame(function () {
      scrollRoleInPane(li, true);
      if (!reduceMotion) {
        scrollSettleTimer = setTimeout(function () {
          scrollRoleInPane(li, true);
        }, 340);
      }
    });
    var rect = box.getBoundingClientRect();
    if (rect.top > window.innerHeight * 0.7 || rect.bottom < 120) {
      box.scrollIntoView({ behavior: beh, block: "nearest" });
    }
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
      return '<div class="edu-item"><h3>' + esc(e.title) + '</h3><p class="edu-school">' + esc(e.school) + '</p><p class="edu-meta">' + esc(e.meta) + "</p>" +
        (e.award ? '<p class="edu-award">' + esc(e.award) + "</p>" : "") + "</div>";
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
      (function () {
        var pdfs = r.pdfs ? r.pdfs : (r.pdf ? [r.pdf] : []);
        if (!pdfs.length) return "";
        return '<div><p class="sub-label">Document</p><div class="sheet-pdfs">' + pdfs.map(function (p) {
          var label = p.label || r.title;
          return '<button type="button" class="sheet-pdf" data-pdf-url="' + esc(p.url) + '" data-pdf-img="' + esc(p.thumb) + '" data-pdf-title="' + esc(label) + '" data-pdf-sheet="' + esc(r.id) + '" aria-label="Preview document: ' + esc(label) + '">' +
            '<span class="sheet-pdf-frame"><img src="' + esc(p.thumb) + '" alt="' + esc(label) + '" loading="lazy" /></span>' +
            '<span class="sheet-pdf-meta"><span class="sheet-pdf-badge">PDF</span><span class="sheet-pdf-label">' + esc(label) + '</span><span class="sheet-pdf-hint">Click to preview</span></span>' +
          "</button>";
        }).join("") + "</div></div>";
      })() +
      (r.gallery && r.gallery.length
        ? (function () {
            var groups = [], byG = {};
            r.gallery.forEach(function (g, idx) {
              var label = g.group || "Screenshots";
              if (!byG[label]) { byG[label] = []; groups.push({ label: label, items: byG[label] }); }
              byG[label].push({ g: g, idx: idx });
            });
            return groups.map(function (grp) {
              return '<div><p class="sub-label">' + esc(grp.label) + '</p><div class="sheet-gallery">' + grp.items.map(function (it) {
                return '<button type="button" class="sheet-thumb" data-gallery="' + esc(r.id) + '" data-gallery-idx="' + it.idx + '" aria-label="View screenshot: ' + esc(it.g.caption || r.title) + '"><img src="' + esc(it.g.src) + '" alt="' + esc(it.g.caption || r.title) + '" loading="lazy" /></button>';
              }).join("") + "</div></div>";
            }).join("");
          })()
        : "") +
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
  var viewerImgWrap = $("viewer-image-wrap");
  var viewerImg = $("viewer-img");
  var viewerReturnSheet = null;
  function setViewerExpanded(on) {
    viewer.classList.toggle("is-expanded", on);
    if (viewer.classList.contains("is-image")) {
      viewerImg.title = on ? "Click to collapse" : "Click to expand";
    }
  }
  function openViewer(url, title, opts) {
    opts = opts || {};
    viewerReturnSheet = opts.returnSheet || null;
    if (sheet.open) sheet.close();
    var isImg = !!opts.img;
    viewer.classList.toggle("is-image", isImg);
    setViewerExpanded(!!opts.expanded);
    $("viewer-title").textContent = title || "Preview";
    try {
      var u = new URL(url, location.href);
      $("viewer-url").textContent = u.origin === location.origin ? u.pathname.split("/").pop() : u.host;
    } catch (e) { $("viewer-url").textContent = url; }
    var ext = $("viewer-external");
    ext.href = url;
    ext.innerHTML = (isImg ? "Open PDF" : "Open in new tab") + ' <span aria-hidden="true">↗</span>';
    if (isImg) {
      viewerFrame.src = "about:blank";
      viewerImgWrap.hidden = false;
      viewerImg.src = opts.img;
      viewerImg.alt = title || "Document preview";
      viewerImg.title = "Click to expand";
      viewerStage.classList.add("is-loaded");
    } else {
      viewerImgWrap.hidden = true;
      viewerImg.src = "";
      viewerStage.classList.remove("is-loaded");
      var frameUrl = /\.pdf(?:$|[?#])/i.test(url) && url.indexOf("#") === -1
        ? url + "#view=FitH&pagemode=none"
        : url;
      viewerFrame.src = frameUrl;
    }
    if (!viewer.open) viewer.showModal();
  }
  viewerFrame.addEventListener("load", function () {
    if (viewerFrame.src && viewerFrame.src !== "about:blank") viewerStage.classList.add("is-loaded");
  });
  viewerImg.addEventListener("click", function () {
    setViewerExpanded(!viewer.classList.contains("is-expanded"));
  });
  viewerImgWrap.addEventListener("click", function (e) {
    if (viewer.classList.contains("is-expanded") && e.target === viewerImgWrap) {
      setViewerExpanded(false);
    }
  });
  function closeViewer() {
    if (viewer.open) viewer.close();
  }
  viewer.addEventListener("cancel", function (e) {
    if (viewer.classList.contains("is-image") && viewer.classList.contains("is-expanded")) {
      e.preventDefault();
      setViewerExpanded(false);
    }
  });
  viewer.addEventListener("close", function () {
    viewerFrame.src = "about:blank";
    viewerImg.src = "";
    viewerImgWrap.hidden = true;
    viewerStage.classList.remove("is-loaded");
    viewer.classList.remove("is-expanded", "is-image");
    var ret = viewerReturnSheet;
    viewerReturnSheet = null;
    if (ret) openSheet(ret);
  });
  viewer.querySelector(".viewer-head").addEventListener("click", function (e) {
    if (viewer.classList.contains("is-expanded") && !e.target.closest("a, button")) closeViewer();
  });
  $("viewer-close").addEventListener("click", closeViewer);
  viewer.addEventListener("click", function (e) { if (e.target === viewer) closeViewer(); });

  /* ---------- screenshot gallery lightbox ---------- */
  var gModal = $("gallery-modal");
  var gImg = $("gallery-img");
  var gItems = [], gIdx = 0;
  function setGalleryExpanded(on) {
    gModal.classList.toggle("is-expanded", on);
    gImg.title = on ? "Click to collapse" : "Click to expand";
  }
  function showGalleryItem(idx) {
    if (!gItems.length) return;
    gIdx = (idx + gItems.length) % gItems.length;
    var item = gItems[gIdx];
    gImg.src = item.src;
    gImg.alt = item.caption || "";
    $("gallery-caption").textContent = item.caption || "";
    $("gallery-counter").textContent = (gIdx + 1) + " / " + gItems.length;
    $("gallery-thumbs").querySelectorAll(".gallery-thumb").forEach(function (b, i) {
      b.setAttribute("aria-selected", String(i === gIdx));
    });
  }
  function openGallery(assetId, idx) {
    var rec = byId[assetId];
    if (!rec || !rec.gallery || !rec.gallery.length) return;
    if (sheet.open) sheet.close();
    gItems = rec.gallery;
    setGalleryExpanded(false);
    $("gallery-title").textContent = rec.title + " — Screenshots";
    $("gallery-thumbs").innerHTML = gItems.map(function (g, i) {
      return '<button type="button" class="gallery-thumb" role="tab" aria-selected="false" data-gthumb="' + i + '" aria-label="' + esc(g.caption || ("Screenshot " + (i + 1))) + '"><img src="' + esc(g.src) + '" alt="" /></button>';
    }).join("");
    showGalleryItem(Number(idx) || 0);
    if (!gModal.open) gModal.showModal();
  }
  gImg.addEventListener("click", function () {
    setGalleryExpanded(!gModal.classList.contains("is-expanded"));
  });
  gModal.querySelector(".gallery-stage").addEventListener("click", function (e) {
    if (gModal.classList.contains("is-expanded") && (e.target === this || e.target.classList.contains("gallery-figure"))) {
      setGalleryExpanded(false);
    }
  });
  gModal.addEventListener("close", function () { setGalleryExpanded(false); });
  gModal.addEventListener("cancel", function (e) {
    if (gModal.classList.contains("is-expanded")) {
      e.preventDefault();
      setGalleryExpanded(false);
    }
  });
  $("gallery-close").addEventListener("click", function () { gModal.close(); });
  $("gallery-prev").addEventListener("click", function () { showGalleryItem(gIdx - 1); });
  $("gallery-next").addEventListener("click", function () { showGalleryItem(gIdx + 1); });
  $("gallery-thumbs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-gthumb]");
    if (b) showGalleryItem(Number(b.dataset.gthumb));
  });
  gModal.addEventListener("click", function (e) { if (e.target === gModal) gModal.close(); });
  gModal.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); showGalleryItem(gIdx - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); showGalleryItem(gIdx + 1); }
  });

  /* ---------- state ---------- */
  function setLens(id) {
    if (state.lens === id) return;
    state.lens = id;
    manualRoles = {};
    document.body.classList.add("is-swapping");
    setTimeout(function () { apply(); document.body.classList.remove("is-swapping"); }, reduceMotion ? 0 : 160);
  }
  function scrollRolesTop() {
    clearTimeout(scrollSettleTimer);
    $("roles").scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }
  function setSkill(id) {
    var next = state.skill === id ? null : id;
    state.skill = next;
    state.manner = state.stop = state.year = state.role = null;
    manualRoles = {};
    apply();
    if (next) scrollFirstHitRole(true);
    else scrollRolesTop();
  }

  function setManner(id) {
    var next = state.manner === id ? null : id;
    state.manner = next;
    state.skill = state.stop = state.year = state.role = null;
    manualRoles = {};
    apply();
    if (next) scrollFirstHitRole(true);
    else scrollRolesTop();
  }
  /* Selecting a stop parks the year marker at the start of its latest stay. */
  function setStop(id) {
    var next = state.stop === id ? null : id;
    state.manner = state.skill = state.role = null;
    manualRoles = {};
    if (!next) { state.stop = null; state.year = null; }
    else { state.stop = next; var ys = stopById[next].years; state.year = ys[ys.length - 1].start; }
    apply();
    if (next) scrollFirstHitRole(true);
    else scrollRolesTop();
  }
  /* Scrubbing picks whichever stop covers that year (none in a gap). */
  function setYear(y) {
    state.manner = state.skill = state.role = null;
    manualRoles = {};
    state.year = y;
    var s = stopAt(y);
    state.stop = s ? s.id : null;
    apply();
    if (state.stop) scrollFirstHitRole(false);
  }
  function clearTrace() {
    state.skill = state.manner = state.stop = state.year = state.role = null;
    apply();
    scrollRolesTop();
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

  /* How one record fares against the active skill, manner and stop.
     ok  = no active filter rules it out;  hit = ok and at least one filter applies to it. */
  function verdict(rec) {
    var checks = [];
    if (state.skill) checks.push(has(rec._skills || rec.skills, state.skill));
    if (state.manner) {
      var owner = rec.manners ? rec : byId[rec.role];
      if (owner && owner.manners) checks.push(has(owner.manners, state.manner));
    }
    var st = stopById[state.stop];
    if (st && st.roleIds.length) {
      var rid = rec.spans ? rec.id : rec.role;
      if (rid) checks.push(has(st.roleIds, rid));
    }
    var ok = checks.indexOf(false) === -1;
    return { ok: ok, hit: ok && checks.length > 0 };
  }
  function stopVerdict(s) {
    var roles = s.roleIds.map(function (id) { return byId[id]; });
    var lOK = state.lens === "all" || (s.lenses ? has(s.lenses, state.lens) : roles.some(lensOK));
    var checks = [];
    if (state.skill) checks.push(roles.some(function (r) { return has(r._skills, state.skill); }));
    if (state.manner) checks.push(has(s.manners, state.manner));
    if (state.stop) checks.push(state.stop === s.id);
    var ok = checks.indexOf(false) === -1;
    return { dim: !(lOK && ok), hit: ok && checks.length > 0 };
  }

  function apply() {
    var lens = data.lenses.filter(function (l) { return l.id === state.lens; })[0] || data.lenses[0];
    state.lens = lens.id;
    var st = stopById[state.stop];
    var tracing = !!(state.skill || state.manner || (st && st.roleIds.length));

    /* Lens tabs + hero copy */
    Array.prototype.forEach.call($("lens-tabs").children, function (b) {
      var on = b.dataset.lens === lens.id;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    });
    $("lens-headline").textContent = lens.headline;

    /* Trace every role, card, bar, engagement and publication */
    var hits = { role: 0, project: 0 };
    traceables.forEach(function (t) {
      var lOK = lensOK(t.rec), v = verdict(t.rec);
      var forcedOpen = t.type === "role" && manualRoles[t.rec.id] === true;
      t.el.classList.toggle("is-dim", !(lOK && v.ok) && !forcedOpen);
      t.el.classList.toggle("is-hit", v.hit);
      if (t.type === "role" || t.type === "bar") {
        var isSel = state.role === t.rec.id;
        t.el.classList.toggle("is-selected", isSel);
        if (t.type === "bar") t.el.setAttribute("aria-pressed", String(isSel));
      }
      if (v.hit && hits[t.type] != null) hits[t.type]++;

      if (t.type === "role") {
        var open = t.rec.id in manualRoles ? manualRoles[t.rec.id] : (tracing ? v.ok : lOK);
        t.el.classList.toggle("is-collapsed", !open);
        t.el.querySelector(".role-head").setAttribute("aria-expanded", String(open));
        t.el.querySelectorAll(".bullets li[data-lenses]").forEach(function (li) {
          li.classList.toggle("is-off", state.lens !== "all" && !has(li.dataset.lenses.split(" "), state.lens));
        });
      }
    });

    /* Plate: pins, stop rows, place bars, manner chips, arcs, playhead */
    document.querySelectorAll("#plate [data-stop]").forEach(function (n) {
      var sv = stopVerdict(stopById[n.dataset.stop]);
      n.classList.toggle("is-dim", sv.dim);
      n.classList.toggle("is-hit", sv.hit);
      if (n.hasAttribute("aria-pressed")) n.setAttribute("aria-pressed", String(n.dataset.stop === state.stop));
    });
    document.querySelectorAll(".manner-chip").forEach(function (c) {
      c.setAttribute("aria-pressed", String(c.dataset.manner === state.manner));
    });
    document.querySelectorAll("#map .leg").forEach(function (p) {
      p.classList.toggle("is-travelled", state.year != null && +p.dataset.arrive <= state.year);
    });
    var head = $("playhead");
    head.hidden = state.year == null;
    if (state.year != null) { head.style.left = pct(state.year) + "%"; head.dataset.year = state.year; }
    $("scrub").value = state.year != null ? state.year : $("scrub").max;
    $("scrub").setAttribute("aria-valuetext", state.year != null ? state.year + (st ? ", " + st.city : "") : "today");
    renderDetail(state.stop);
    var row = document.querySelector('.stop-row[aria-pressed="true"]'), list = $("stop-list");
    if (row && list.scrollWidth > list.clientWidth) list.scrollTo({ left: row.parentNode.offsetLeft - 16, behavior: reduceMotion ? "auto" : "smooth" });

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
    var parts = [];
    if (state.skill) parts.push(skillLabel[state.skill]);
    if (state.manner) parts.push(mannerLabel[state.manner]);
    if (st) parts.push(st.city);
    if (parts.length) {
      var plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };
      status.innerHTML = "<span>Tracing <b>" + esc(parts.join(" · ")) + "</b>: " +
        (tracing ? plural(hits.role, "role") + ", " + plural(hits.project, "project") : "a chapter outside the role list") + "</span>" +
        '<button type="button" class="clear-btn" id="clear-trace">Clear</button>';
      $("clear-trace").addEventListener("click", clearTrace);
    } else if (state.role && byId[state.role]) {
      var sr = byId[state.role];
      status.innerHTML = "<span>Selected <b>" + esc(sr.company || sr.title) + "</b></span>" +
        '<button type="button" class="clear-btn" id="clear-trace">Clear</button>';
      $("clear-trace").addEventListener("click", clearTrace);
    } else {
      status.textContent = "";
    }

    /* Shareable URL: ?lens=ai&skill=rust&manner=founder&stop=michigan */
    try {
      var q = new URLSearchParams();
      if (state.lens !== "all") q.set("lens", state.lens);
      if (state.skill) q.set("skill", state.skill);
      if (state.manner) q.set("manner", state.manner);
      if (state.stop) q.set("stop", state.stop);
      var qs = q.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    } catch (e) { /* sandboxed previews may refuse; the page works without it */ }
  }

  /* Hover / focus preview: light up the matching pin, bars and role rows without changing state. */
  var peekKey = "";
  function peek(stopIds, roleIds) {
    var key = stopIds.join() + "|" + roleIds.join();
    if (key === peekKey) return;
    peekKey = key;
    document.querySelectorAll("#plate [data-stop]").forEach(function (n) { n.classList.toggle("is-peek", has(stopIds, n.dataset.stop)); });
    document.querySelectorAll("#strip [data-role], #roles .role").forEach(function (n) {
      n.classList.toggle("is-peek", has(roleIds, n.dataset.role || n.id.slice(5)));
    });
    renderDetail(stopIds.length === 1 ? stopIds[0] : state.stop);
  }
  function wirePeek() {
    var over = function (e) {
      if (e.target.closest("#stop-detail")) return;
      var s = e.target.closest("[data-stop]");
      if (s) { var sp = stopById[s.dataset.stop]; return peek([sp.id], sp.roleIds); }
      var r = e.target.closest("[data-role], .role");
      if (r) {
        var rid = r.dataset.role || r.id.slice(5);
        return peek(data.stops.filter(function (x) { return has(x.roleIds, rid); }).map(function (x) { return x.id; }), [rid]);
      }
      peek([], []);
    };
    var out = function () { peek([], []); };
    [$("plate"), $("roles")].forEach(function (n) {
      n.addEventListener("mouseover", over);
      n.addEventListener("mouseleave", out);
      n.addEventListener("focusin", over);
      n.addEventListener("focusout", function (e) { if (!n.contains(e.relatedTarget)) out(); });
    });
  }

  /* ---------- global delegated clicks ---------- */
  document.addEventListener("click", function (e) {
    var embedLink = e.target.closest("a[data-embed='true']");
    if (embedLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      openViewer(embedLink.href, embedLink.dataset.embedTitle || embedLink.textContent.trim());
      return;
    }
    var pdfBtn = e.target.closest("[data-pdf-url]");
    if (pdfBtn) {
      openViewer(pdfBtn.dataset.pdfUrl, pdfBtn.dataset.pdfTitle, {
        img: pdfBtn.dataset.pdfImg || null,
        returnSheet: pdfBtn.dataset.pdfSheet || null
      });
      return;
    }
    var gBtn = e.target.closest("[data-gallery]");
    if (gBtn) {
      openGallery(gBtn.dataset.gallery, gBtn.dataset.galleryIdx || 0);
      return;
    }
    var t = e.target.closest("[data-skill], [data-open], [data-goto-role], [data-stop], [data-manner]");
    if (!t) return;
    if (t.dataset.skill) {
      var inSheet = sheet.contains(t);
      setSkill(t.dataset.skill);
      if (inSheet) { sheet.close(); $("career").scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth" }); }
    } else if (t.dataset.stop) {
      setStop(t.dataset.stop);
    } else if (t.dataset.manner) {
      setManner(t.dataset.manner);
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
    var links = {}, keys = [], lockUntil = 0;
    document.querySelectorAll(".nav a").forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      links[id] = a;
      keys.push(id);
      a.addEventListener("click", function () {
        lockUntil = Date.now() + 800;
        setActive(id);
      });
    });
    function setActive(id) {
      keys.forEach(function (k) { links[k].removeAttribute("aria-current"); });
      if (links[id]) links[id].setAttribute("aria-current", "true");
    }
    var lastId = keys[keys.length - 1];
    function syncFromScroll() {
      if (Date.now() < lockUntil) return;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        setActive(lastId);
        return;
      }
      var current = keys[0];
      for (var i = 0; i < keys.length; i++) {
        var el = $(keys[i]);
        if (el && el.getBoundingClientRect().top <= 160) current = keys[i];
      }
      setActive(current);
    }
    window.addEventListener("wheel", function () { lockUntil = 0; }, { passive: true });
    window.addEventListener("touchmove", function () { lockUntil = 0; }, { passive: true });
    window.addEventListener("scroll", syncFromScroll, { passive: true });
    if (location.hash && links[location.hash.slice(1)]) setActive(location.hash.slice(1));
    else syncFromScroll();
  }

  /* ---------- boot ---------- */
  fetch("data.json")
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (d) {
      data = d;
      data.skillGroups.forEach(function (g) { g.skills.forEach(function (s) { skillLabel[s.id] = s.label; }); });
      data.assets.concat(data.engagements, data.roles).forEach(function (r) { byId[r.id] = r; });
      data.roles.forEach(function (r) { r._skills = allSkills(r); });
      data.manners.forEach(function (m) { mannerLabel[m.id] = m.label; });
      data.stops.forEach(function (s) {
        stopById[s.id] = s;
        s.years.forEach(function (v) { visits.push(Object.assign({ stop: s }, v)); });
      });
      visits.sort(function (a, b) { return a.start - b.start; });
      var now = new Date();
      T0 = visits[0].start;
      T1 = now.getFullYear() + now.getMonth() / 12 + now.getDate() / 365;

      try {
        var q = new URLSearchParams(location.search);
        if (q.get("lens")) state.lens = q.get("lens");
        if (skillLabel[q.get("skill")]) state.skill = q.get("skill");
        if (mannerLabel[q.get("manner")]) state.manner = q.get("manner");
        if (stopById[q.get("stop")]) { state.stop = q.get("stop"); var ys = stopById[state.stop].years; state.year = ys[ys.length - 1].start; }
      } catch (e) {}
      if (!state.stop && !state.manner && !state.skill && stopById.michigan) {
        state.stop = "michigan";
        var mys = stopById.michigan.years;
        state.year = mys[mys.length - 1].start;
      }

      renderFacts();
      renderLensTabs();
      renderShowcase();
      renderMannerLegend();
      renderMap();
      renderStrip();
      renderSkills();
      renderRoles();
      renderPubs();
      renderEdu();
      apply();
      wirePeek();
      navSpy();
    })
    .catch(function () {
      $("showcase").innerHTML = '<li>The CV content could not be loaded. <a href="Nial_Darbey_CV.pdf">Download the PDF instead.</a></li>';
    });
})();
