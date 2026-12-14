// 聯絡選單、手機選單、產品篩選
(function () {
  var menu = document.querySelector(".contact-menu");
  if (menu) {
    var btn = menu.querySelector("button");
    var panel = menu.querySelector(".contact-panel");
    btn.addEventListener("click", function () {
      var open = panel.hidden;
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", function (e) {
      if (!menu.contains(e.target)) { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); }
    });
  }

  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  var filters = document.querySelector(".filters");
  if (filters) {
    var items = document.querySelectorAll(".product");
    var count = document.querySelector(".count");
    filters.addEventListener("click", function (e) {
      var chip = e.target.closest(".chip");
      if (!chip) return;
      filters.querySelectorAll(".chip").forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
      var value = chip.dataset.value;
      var shown = 0;
      items.forEach(function (item) {
        var show = value === "all" || item.dataset.group === value;
        item.hidden = !show;
        if (show) shown++;
      });
      if (count) count.textContent = "共 " + shown + " 款";
      document.querySelectorAll(".cat-group").forEach(function (g) { g.hidden = !g.querySelector(".product:not([hidden])"); });
    });
    // 從選單點小分類進來（網址帶 #g2）：直接篩到那一組
    var want = location.hash.slice(1), hit = want && filters.querySelector('.chip[data-value="' + want + '"]');
    if (hit) hit.click();
  }

  try { if (localStorage.getItem("sd_member")) { var ml = document.querySelector("[data-member-link] span"); if (ml) ml.textContent = "會員中心"; } } catch (e) {}

  var form = document.querySelector(".form:not([data-wired])"); // 會員表單等已串後端的表單標了 data-wired，不要被蓋成「尚未串接」提示
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var note = form.querySelector(".form-note");
      if (note) note.textContent = "表單尚未串接寄送服務，這是初版畫面。請先用 LINE 或 Email 聯絡。";
    });
  }
})();

// 大選單（公版紙盒、塑膠包裝共用）：滑過打開（有延遲、不會一滑就關）、點按鈕可固定、左欄切換右欄內容
document.querySelectorAll(".has-mega").forEach(function (li) {
  var link = li.querySelector(".nav-link");
  var mega = li.querySelector(".mega");
  var tabs = [].slice.call(mega.querySelectorAll(".mega-tab"));
  var desk = window.matchMedia("(min-width: 961px)");
  var openT, closeT, tabT, pinned = false;

  function setOpen(v) {
    li.classList.toggle("is-open", v);
    link.setAttribute("aria-expanded", String(v));
    if (!v) pinned = false;
  }
  function pick(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute("aria-selected", String(on));
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
    var body = mega.querySelector(".mega-body");
    if (body && desk.matches) body.scrollTop = 0;
  }

  li.addEventListener("mouseenter", function () {
    if (!desk.matches) return;
    clearTimeout(closeT);
    openT = setTimeout(function () { setOpen(true); }, 90);
  });
  li.addEventListener("mouseleave", function () {
    if (!desk.matches || pinned) return;
    clearTimeout(openT);
    closeT = setTimeout(function () { setOpen(false); }, 380);
  });
  // 第一次點：打開並固定；已經打開時再點才進「公版紙盒」頁
  link.addEventListener("click", function (e) {
    if (li.classList.contains("is-open") && (pinned || desk.matches === false)) {
      if (!desk.matches) { e.preventDefault(); setOpen(false); }
      return;
    }
    e.preventDefault();
    clearTimeout(closeT);
    setOpen(true);
    pinned = true;
  });
  tabs.forEach(function (t, i) {
    // 左欄大項是連結：點下去進那一類的總頁；滑過才只是切換右欄

    t.addEventListener("focus", function () { pick(t); });
    // 滑過左欄稍等一下才切換，斜著移到右欄時不會誤切
    t.addEventListener("mouseenter", function () {
      if (!desk.matches) return;
      clearTimeout(tabT);
      tabT = setTimeout(function () { pick(t); }, 140);
    });
    t.addEventListener("mouseleave", function () { clearTimeout(tabT); });
    t.addEventListener("keydown", function (e) {
      var n = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (!n) return;
      e.preventDefault();
      tabs[(i + n + tabs.length) % tabs.length].focus();
    });
  });
  document.addEventListener("click", function (e) {
    if (desk.matches && !li.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && li.classList.contains("is-open")) { setOpen(false); link.focus(); }
  });
});

// 舊站版型：分類頁篩選＋排序＋標籤篩選、商品頁縮圖切換
(function () {
  var grid = document.querySelector("[data-oc-grid]");
  var side = document.querySelector(".oc-side");
  if (grid && side) {
    var items = [].slice.call(grid.children), attr = { shape: "data-shape", spec: "data-spec-v", fL: "data-fl", fW: "data-fw", fH: "data-fh" };
    var count = document.querySelector("[data-count]"), cm = document.querySelector("[data-count-m]"), fc = document.querySelector("[data-fcount]");
    var colTags = [].slice.call(document.querySelectorAll(".oc-tag[data-col]")), col = "";
    function apply() {
      var want = {}, k = 0;
      side.querySelectorAll("input[data-f]:checked").forEach(function (i) { (want[i.dataset.f] = want[i.dataset.f] || []).push(i.value); k++; });
      var n = 0;
      items.forEach(function (li) {
        var ok = Object.keys(want).every(function (f) { return want[f].indexOf(li.getAttribute(attr[f])) > -1; });
        if (ok && col) ok = (" " + (li.getAttribute("data-c") || "") + " ").indexOf(" " + col + " ") > -1;
        li.hidden = !ok; if (ok) n++;
      });
      if (count) count.textContent = n; if (cm) cm.textContent = n; if (fc) fc.textContent = k ? k : "";
      colTags.forEach(function (t) { t.classList.toggle("is-on", t.dataset.col === col); });
    }
    function sortBy(v) {
      var list = items.slice();
      list.sort(function (a, b) {
        if (v === "spec") return (a.dataset.spec - b.dataset.spec) || (a.dataset.i - b.dataset.i);
        if (v === "size") return (a.dataset.size - b.dataset.size) || (a.dataset.i - b.dataset.i);
        return a.dataset.i - b.dataset.i;
      });
      list.forEach(function (li) { grid.appendChild(li); });
    }
    var sd = side.querySelector("[data-sort]"), sm = document.querySelector("[data-sort-m]");
    side.addEventListener("change", function (e) { if (e.target === sd) { sortBy(sd.value); if (sm) sm.value = sd.value; } else apply(); });
    if (sm) sm.addEventListener("change", function () { sd.value = sm.value; sortBy(sm.value); });
    var fo = document.querySelector("[data-filter-open]");
    if (fo) fo.addEventListener("click", function () { var o = side.classList.toggle("is-open"); fo.setAttribute("aria-expanded", String(o)); });
    // 標籤（天地盒、雙掀平放盒…）：網址帶 #g2 就篩到那一組；再點一次取消
    function fromHash() { var h = location.hash.slice(1); col = colTags.some(function (t) { return t.dataset.col === h; }) ? h : ""; apply(); }
    colTags.forEach(function (t) { t.addEventListener("click", function (e) { if (t.dataset.col === col) { e.preventDefault(); history.replaceState(null, "", location.pathname); fromHash(); } }); });
    window.addEventListener("hashchange", fromHash); fromHash();
  }
  var gal = document.querySelector("[data-gallery]");
  if (gal && gal.querySelector("[data-main]")) {
    var main = gal.querySelector("[data-main]"), thumbs = [].slice.call(gal.querySelectorAll(".op-thumb")), cur = 0;
    var srcs = thumbs.length ? thumbs.map(function (t) { return t.querySelector("img").src; }) : [main.src];
    function show(i) { if (!thumbs.length) return; cur = (i + thumbs.length) % thumbs.length; main.src = srcs[cur]; thumbs.forEach(function (t, k) { t.classList.toggle("is-on", k === cur); }); thumbs[cur].scrollIntoView({ block: "nearest", inline: "nearest" }); }
    thumbs.forEach(function (t, i) { t.addEventListener("click", function () { show(i); }); });
    var pv = gal.querySelector("[data-prev]"), nx = gal.querySelector("[data-next]");
    if (pv) pv.addEventListener("click", function () { show(cur - 1); });
    if (nx) nx.addEventListener("click", function () { show(cur + 1); });

    /* 商品圖放大（2026-11-29，照舊站：點主圖或右下放大鏡開全螢幕；電腦點一下放大、移動滑鼠看細節，再點一下縮回；手機左右滑換圖、點兩下放大；Esc 或 × 關閉） */
    var lb = document.createElement("div");
    lb.className = "op-lb"; lb.hidden = true; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", "商品圖放大檢視");
    lb.innerHTML = '<div class="op-lb-stage"><img alt=""></div><button type="button" class="op-lb-x" aria-label="關閉">×</button>' + (srcs.length > 1 ? '<button type="button" class="op-lb-nav op-lb-prev" aria-label="上一張">‹</button><button type="button" class="op-lb-nav op-lb-next" aria-label="下一張">›</button>' : '') + '<p class="op-lb-n"></p>';
    document.body.appendChild(lb);
    var stage = lb.querySelector(".op-lb-stage"), big = lb.querySelector("img"), n = lb.querySelector(".op-lb-n"), li = 0, zoomed = false, lastFocus = null;
    function setZoom(on, x, y) { zoomed = on; lb.classList.toggle("is-zoomed", on); if (on && x != null) pan(x, y); if (!on) big.style.transformOrigin = "50% 50%"; }
    function pan(x, y) { var r = big.getBoundingClientRect(); var px = Math.min(100, Math.max(0, (x - r.left) / r.width * 100)), py = Math.min(100, Math.max(0, (y - r.top) / r.height * 100)); big.style.transformOrigin = px + "% " + py + "%"; }
    function go(i) { li = (i + srcs.length) % srcs.length; setZoom(false); big.src = srcs[li]; n.textContent = srcs.length > 1 ? (li + 1) + " / " + srcs.length : ""; }
    function open() { lastFocus = document.activeElement; go(thumbs.length ? cur : 0); lb.hidden = false; document.documentElement.classList.add("lb-lock"); requestAnimationFrame(function () { lb.classList.add("is-in"); }); lb.querySelector(".op-lb-x").focus(); }
    function close() { lb.classList.remove("is-in"); document.documentElement.classList.remove("lb-lock"); setTimeout(function () { lb.hidden = true; }, 200); if (thumbs.length && li !== cur) show(li); if (lastFocus) lastFocus.focus(); }
    main.addEventListener("click", open);
    gal.querySelector("[data-zoom]").addEventListener("click", open);
    lb.querySelector(".op-lb-x").addEventListener("click", close);
    if (srcs.length > 1) { lb.querySelector(".op-lb-prev").addEventListener("click", function () { go(li - 1); }); lb.querySelector(".op-lb-next").addEventListener("click", function () { go(li + 1); }); }
    stage.addEventListener("click", function (e) { if (e.target === stage) { close(); return; } if (matchMedia("(hover: hover)").matches) setZoom(!zoomed, e.clientX, e.clientY); });
    stage.addEventListener("mousemove", function (e) { if (zoomed) pan(e.clientX, e.clientY); });
    var tx = 0, ty = 0, tt = 0, lastTap = 0;
    stage.addEventListener("touchstart", function (e) { var t = e.touches[0]; tx = t.clientX; ty = t.clientY; tt = Date.now(); }, { passive: true });
    stage.addEventListener("touchmove", function (e) { if (zoomed) { e.preventDefault(); pan(e.touches[0].clientX, e.touches[0].clientY); } }, { passive: false });
    stage.addEventListener("touchend", function (e) {
      var t = e.changedTouches[0], dx = t.clientX - tx, dy = t.clientY - ty, now = Date.now();
      if (!zoomed && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && now - tt < 600) { go(li + (dx < 0 ? 1 : -1)); return; }
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) { if (now - lastTap < 300) { setZoom(!zoomed, t.clientX, t.clientY); lastTap = 0; } else lastTap = now; }
    });
    document.addEventListener("keydown", function (e) { if (lb.hidden) return; if (e.key === "Escape") close(); else if (e.key === "ArrowLeft" && srcs.length > 1) go(li - 1); else if (e.key === "ArrowRight" && srcs.length > 1) go(li + 1); });
  }
})();
