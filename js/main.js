/* Dara Ashley personal site: interactions ("Listening" direction, Dec 6, 2026).
   No dependencies required. Lenis (smooth scroll, self-hosted in js/lenis.min.js) is used only if it loaded. */
(function () {
  'use strict';
  window.__siteReady = true; // tells the head failsafe that this script started

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var root = document.documentElement;

  /* ---------- Motion state (v2) ----------
     motionOn: the visitor has not asked for reduced motion.
     motionPaused: the visitor pressed the pause control (remembered for this browser session). */
  var motionOn = !reduceMotion;
  var motionPaused = false;
  var PAUSE_KEY = 'site-motion-paused';
  try { motionPaused = motionOn && window.sessionStorage.getItem(PAUSE_KEY) === '1'; } catch (e) { motionPaused = false; }
  if (motionOn) root.classList.add('motion-v2');
  if (motionPaused) root.classList.add('motion-paused');

  // The pause control is built here, before the menu code collects what to make inert.
  var motionBtn = null;
  if (motionOn && document.body) {
    motionBtn = document.createElement('button');
    motionBtn.type = 'button';
    motionBtn.className = 'motion-toggle';
    motionBtn.innerHTML = '<span aria-hidden="true"></span>';
    var menuBtn = $('.header-actions #menu-open');
    if (menuBtn) {
      // Normal case: in the header, next to the menu button, so it never covers page content.
      menuBtn.parentNode.insertBefore(motionBtn, menuBtn);
    } else {
      // Fallback if the header ever changes: a floating button in the bottom-left corner.
      motionBtn.classList.add('is-floating');
      var skip = $('.skip-link');
      if (skip && skip.parentNode) skip.parentNode.insertBefore(motionBtn, skip.nextSibling);
      else document.body.insertBefore(motionBtn, document.body.firstChild);
    }
  }

  /* ---------- Smooth scroll (optional) ---------- */
  var lenis = null;
  if (window.Lenis && !reduceMotion && finePointer) {
    try {
      lenis = new window.Lenis({ duration: 1.1 });
      var raf = function (time) { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    } catch (e) { lenis = null; }
  }

  function scrollToTarget(target) {
    var header = $('#site-header');
    var offset = header ? header.offsetHeight : 0;
    if (target.id === 'top') offset = 0;
    if (lenis) {
      lenis.scrollTo(target.id === 'top' ? 0 : target, { offset: -offset });
    } else {
      var y = target.id === 'top' ? 0 : target.getBoundingClientRect().top + window.pageYOffset - offset;
      window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('a[href^="#"]');
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    var target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    var go = function () {
      scrollToTarget(target);
      if (id !== 'top') history.replaceState(null, '', '#' + id);
      else history.replaceState(null, '', location.pathname + location.search);
      // Move keyboard focus to the section so the next Tab continues from there.
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    if (menu && menu.classList.contains('is-open')) { closeMenu(false); go(); }
    else go();
  });

  /* ---------- Off-canvas menu ---------- */
  var menu = $('#site-menu');
  var scrim = $('#menu-scrim');
  var openBtn = $('#menu-open');
  var closeBtn = $('#menu-close');
  var outside = $$('.skip-link, .motion-toggle, .site-header, main, .site-footer');

  function openMenu() {
    menu.inert = false;
    menu.classList.add('is-open');
    scrim.hidden = false;
    document.body.classList.add('menu-open');
    openBtn.setAttribute('aria-expanded', 'true');
    outside.forEach(function (el) { el.inert = true; });
    if (lenis) lenis.stop();
    closeBtn.focus();
  }

  function closeMenu(returnFocus) {
    menu.classList.remove('is-open');
    menu.inert = true;
    scrim.hidden = true;
    document.body.classList.remove('menu-open');
    openBtn.setAttribute('aria-expanded', 'false');
    outside.forEach(function (el) { el.inert = false; });
    if (lenis) lenis.start();
    if (returnFocus !== false) openBtn.focus();
  }

  if (menu && openBtn && closeBtn && scrim) {
    openBtn.addEventListener('click', openMenu);
    closeBtn.addEventListener('click', function () { closeMenu(); });
    scrim.addEventListener('click', function () { closeMenu(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) closeMenu();
    });
  }

  /* ---------- Scroll reveals ---------- */
  // Footer blocks join the reveal system (classes are added here so the page markup stays untouched).
  if (motionOn) {
    $$('.footer-grid > *').forEach(function (el) {
      el.classList.add('reveal');
      el.setAttribute('data-reveal', '');
    });
  }

  // Split titles into words so each word can rise on its own. Words keep their own clip mask.
  function splitWords(inner, state) {
    var nodes = Array.prototype.slice.call(inner.childNodes);
    var group = null;
    function open() {
      var w = document.createElement('span'); w.className = 'w';
      var wi = document.createElement('span'); wi.className = 'w-i';
      wi.style.setProperty('--wi', state.i++);
      w.appendChild(wi);
      inner.appendChild(w);
      group = wi;
    }
    nodes.forEach(function (node) {
      if (node.nodeType === 3) {
        inner.removeChild(node);
        node.nodeValue.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { group = null; inner.appendChild(document.createTextNode(' ')); return; }
          if (!group) open();
          group.appendChild(document.createTextNode(part));
        });
      } else if (node.nodeType === 1) {
        if (/\s/.test(node.textContent.replace(/^\s+|\s+$/g, ''))) {
          // An inline element holding several words: split inside it.
          group = null;
          inner.appendChild(node);
          splitWords(node, state);
          group = null;
        } else {
          if (!group) open();
          group.appendChild(node);
        }
      } else {
        inner.appendChild(node);
      }
    });
  }
  if (motionOn) {
    $$('.reveal-lines').forEach(function (title) {
      try {
        var state = { i: 0 };
        $$('.line-inner', title).forEach(function (inner) { splitWords(inner, state); state.i += 1; });
        title.classList.add('is-split');
      } catch (e) { /* leave the title as it was: the line reveal still works */ }
    });
  }

  var revealEls = $$('[data-reveal]');
  var STAGGER = 110; // ms between items that enter together

  // Page hero: a set entrance sequence (label, headline, then the rest), timed to follow the page wipe.
  $$('.hero-inner').forEach(function (group) {
    var t = 520;
    $$(':scope > [data-reveal]', group).forEach(function (el) {
      el.setAttribute('data-seq', '');
      el.style.setProperty('--delay', t + 'ms');
      if (el.classList.contains('reveal-lines')) t += 100 + 40 * $$('.w-i', el).length;
      else t += 130;
    });
  });

  function show(el) {
    el.classList.add('is-in');
    var delay = parseFloat(el.style.getPropertyValue('--delay')) || 0;
    var counts = $$('[data-count]', el);
    if (counts.length) {
      if (delay && motionOn) setTimeout(function () { counts.forEach(countUp); }, delay);
      else counts.forEach(countUp);
    }
    // Once the entrance has finished, hover and filter transitions take over.
    if (motionOn) setTimeout(function () { el.classList.add('is-settled'); }, delay + 1300);
  }

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      // Items that enter in the same moment come in one after another.
      var n = 0;
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        if (!el.hasAttribute('data-seq')) {
          el.style.setProperty('--delay', (Math.min(n, 7) * STAGGER) + 'ms');
          n++;
        }
        show(el);
        io.unobserve(el);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(function (el) {
      // The hero sequence always plays on load, even when part of it starts below the fold.
      if (el.hasAttribute('data-seq')) show(el);
      else io.observe(el);
    });

    // Safety net: at the very bottom of the page nothing on screen may still be waiting to appear.
    window.addEventListener('scroll', function () {
      if (window.pageYOffset + window.innerHeight < root.scrollHeight - 4) return;
      $$('[data-reveal]:not(.is-in)').forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight + 200) { show(el); io.unobserve(el); }
      });
    }, { passive: true });
  }

  /* ---------- Stat count-up ---------- */
  function countUp(el) {
    if (el.dataset.counted) return;
    el.dataset.counted = '1';
    var end = parseFloat(el.dataset.count);
    if (reduceMotion || isNaN(end)) return; // final value is already in the HTML
    var duration = 1600;
    var start = null;
    var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
    el.textContent = fmt(0);
    function tick(now) {
      if (start === null) start = now;
      var p = Math.min((now - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(end * eased);
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = fmt(end);
    }
    requestAnimationFrame(tick);
  }

  /* ---------- Global pause control (pauses all looping motion) ---------- */
  var onPauseChange = []; // callbacks run when the pause state changes

  function setMotionPaused(paused, initial) {
    motionPaused = paused;
    root.classList.toggle('motion-paused', paused);
    if (motionBtn) {
      motionBtn.setAttribute('aria-pressed', String(paused));
      motionBtn.setAttribute('aria-label', paused ? 'Play animations' : 'Pause animations');
      motionBtn.title = paused ? 'Play animations' : 'Pause animations';
    }
    if (!initial) { try { window.sessionStorage.setItem(PAUSE_KEY, paused ? '1' : '0'); } catch (e) {} }
    onPauseChange.forEach(function (fn) { fn(paused); });
  }

  if (motionBtn) {
    setMotionPaused(motionPaused, true);
    motionBtn.addEventListener('click', function () { setMotionPaused(!motionPaused); });
  }

  /* ---------- Accordion ---------- */
  $$('.acc-item').forEach(function (item) {
    var trigger = $('.acc-trigger', item);
    if (!trigger) return;
    item.classList.toggle('is-open', trigger.getAttribute('aria-expanded') === 'true');
    trigger.addEventListener('click', function () {
      var open = trigger.getAttribute('aria-expanded') !== 'true';
      trigger.setAttribute('aria-expanded', String(open));
      item.classList.toggle('is-open', open);
    });
  });

  /* ---------- Cursor ring (fine pointers only): a ring that follows and listens ---------- */
  var ring = $('.cursor-ring');
  if (ring && finePointer && !reduceMotion) {
    var mx = 0, my = 0, rx = 0, ry = 0, started = false, looping = false;
    window.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (!started) {
        started = true; rx = mx; ry = my;
        root.classList.add('has-cursor');
        if (!looping) { looping = true; requestAnimationFrame(follow); }
      }
    }, { passive: true });
    function follow() {
      rx += (mx - rx) * 0.2;
      ry += (my - ry) * 0.2;
      ring.style.transform = 'translate(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px)';
      requestAnimationFrame(follow);
    }
    document.addEventListener('pointerover', function (e) {
      var hit = e.target.closest && e.target.closest('a, button, input, select, textarea');
      ring.classList.toggle('is-active', !!hit);
    });
    document.addEventListener('mouseleave', function () { root.classList.remove('has-cursor'); started = false; });
  }

  /* ==================================================================
     MOTION: the wave and the arc draw as you scroll, rings ripple from
     the pointer, pages open and close like an iris.
     Everything here is skipped when reduced motion is on.
     ================================================================== */
  if (motionOn) {
    var SVG_NS = 'http://www.w3.org/2000/svg';
    var clamp = function (n) { return Math.min(Math.max(n, 0), 1); };

    /* ----- The arc: two strands (science and service) weave down one line ----- */
    var arcs = $$('[data-arc]');
    function buildWeave(arc) {
      try {
        var old = $('.arc-weave', arc);
        if (old) old.parentNode.removeChild(old);
        var first = $('.arc-year', arc);
        if (!first) return;
        var w = arc.offsetWidth, h = arc.offsetHeight;
        var cx = first.offsetLeft + first.offsetWidth / 2;
        var p = first.offsetParent;
        while (p && p !== arc) { cx += p.offsetLeft; p = p.offsetParent; }
        var small = w < 700;
        var amp = small ? 7 : 14, wl = small ? 150 : 220;
        var a = [], b = [];
        for (var y = 0; y <= h; y += 6) {
          var dx = amp * Math.sin((y / wl) * Math.PI * 2);
          a.push((cx + dx).toFixed(1) + ',' + y);
          b.push((cx - dx).toFixed(1) + ',' + y);
        }
        var svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('class', 'arc-weave');
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
        svg.setAttribute('aria-hidden', 'true');
        svg.setAttribute('focusable', 'false');
        var pa = document.createElementNS(SVG_NS, 'path');
        pa.setAttribute('class', 'strand-sci'); pa.setAttribute('d', 'M' + a.join(' L'));
        var pb = document.createElementNS(SVG_NS, 'path');
        pb.setAttribute('class', 'strand-svc'); pb.setAttribute('d', 'M' + b.join(' L'));
        svg.appendChild(pa); svg.appendChild(pb);
        arc.insertBefore(svg, arc.firstChild);
        arc.style.setProperty('--cx', cx.toFixed(1) + 'px');
        arc.classList.add('has-weave');
        if (!$('.arc-head', arc)) {
          var head = document.createElement('li');
          head.className = 'arc-head';
          head.setAttribute('aria-hidden', 'true');
          head.setAttribute('role', 'presentation');
          arc.appendChild(head);
        }
      } catch (e) { /* decoration only: the plain line stays */ }
    }
    arcs.forEach(buildWeave);
    window.addEventListener('load', function () { arcs.forEach(buildWeave); requestTick(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { arcs.forEach(buildWeave); requestTick(); });

    /* ----- Scroll progress bar ----- */
    var bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    /* ----- Scroll-linked motion (one rAF loop, passive listener) ----- */
    var heroEl = $('.hero, .page-hero');
    var heroInner = heroEl ? $('.hero-inner', heroEl) : null;
    var heroH = heroEl ? heroEl.offsetHeight : 0;
    var waves = $$('.wave');
    var vh = window.innerHeight;
    var vw = window.innerWidth;
    var ticking = false;
    var fxDirty = false;

    function resetFx() {
      if (heroEl) heroEl.style.removeProperty('--sy');
      if (heroInner) { heroInner.style.transform = ''; heroInner.style.opacity = ''; }
      waves.forEach(function (w) { w.style.removeProperty('--draw'); });
      arcs.forEach(function (a) { a.style.removeProperty('--draw'); a.style.setProperty('--head', '0'); });
    }

    function frame() {
      ticking = false;
      var y = window.pageYOffset;
      var max = root.scrollHeight - vh;
      bar.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max) : 0).toFixed(4) + ')';

      if (motionPaused) {
        if (fxDirty) { resetFx(); fxDirty = false; }
        return;
      }
      fxDirty = true;

      // Read first.
      var wRects = waves.map(function (w) { return w.getBoundingClientRect(); });
      var aRects = arcs.map(function (a) { return a.getBoundingClientRect(); });

      // Then write.
      if (heroEl && y < heroH * 1.2) {
        heroEl.style.setProperty('--sy', y.toFixed(1));
        if (heroInner) {
          heroInner.style.transform = 'translate3d(0,' + (y * 0.16).toFixed(1) + 'px,0)';
          heroInner.style.opacity = Math.max(0, 1 - y / (heroH * 0.85)).toFixed(3);
        }
      }
      // The wave line draws from left to right as its section arrives.
      waves.forEach(function (w, i) {
        var r = wRects[i];
        var d = Math.max(w._draw || 0, clamp((vh * 0.96 - r.top) / (vh * 0.6))); // once drawn, it stays drawn
        w._draw = d;
        w.style.setProperty('--draw', d.toFixed(3));
      });
      // The arc draws downward, with a small pulse at its tip.
      arcs.forEach(function (a, i) {
        var r = aRects[i];
        var p = r.height > 0 ? clamp((vh * 0.66 - r.top) / r.height) : 1;
        p = Math.max(a._draw || 0, p);
        a._draw = p;
        a.style.setProperty('--draw', p.toFixed(4));
        a.style.setProperty('--head', p > 0.004 && p < 0.996 ? '1' : '0');
      });
    }
    function requestTick() {
      if (!ticking) { ticking = true; requestAnimationFrame(frame); }
    }
    window.addEventListener('scroll', requestTick, { passive: true });
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      vh = window.innerHeight; vw = window.innerWidth;
      heroH = heroEl ? heroEl.offsetHeight : 0;
      requestTick();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { arcs.forEach(buildWeave); requestTick(); }, 200);
    }, { passive: true });
    onPauseChange.push(requestTick);
    requestTick();

    /* ----- Ripples: rings spread from where the pointer lands ----- */
    function ripple(host, x, y, size, fixed) {
      for (var i = 0; i < 2; i++) {
        var s = document.createElement('span');
        s.className = 'ripple' + (fixed ? ' ripple-fixed' : '');
        s.setAttribute('aria-hidden', 'true');
        s.style.left = x + 'px';
        s.style.top = y + 'px';
        s.style.setProperty('--ripple-size', size + 'px');
        host.appendChild(s);
        (function (el) { setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1500); })(s);
      }
    }
    // Any click or tap leaves a small ripple.
    document.addEventListener('pointerdown', function (e) {
      if (motionPaused || e.button > 0) return;
      ripple(document.body, e.clientX, e.clientY, 150, true);
    }, { passive: true });

    /* ----- Pointer life (fine pointers only) ----- */
    if (finePointer) {
      // Magnetic buttons: the button leans toward the pointer.
      $$('.btn, .menu-toggle').forEach(function (btn) {
        btn.addEventListener('pointermove', function (e) {
          if (motionPaused) return;
          var r = btn.getBoundingClientRect();
          var dx = e.clientX - (r.left + r.width / 2);
          var dy = e.clientY - (r.top + r.height / 2);
          btn.style.translate = (dx * 0.24).toFixed(1) + 'px ' + (dy * 0.32).toFixed(1) + 'px';
        });
        btn.addEventListener('pointerleave', function () { btn.style.translate = ''; });
      });

      // Cards answer the pointer with rings from the point where it entered.
      $$('.tile, .plate, .bento-card, .press-card, .talk-card, .talk-feature, .cta-inner, .calling').forEach(function (el) {
        el.addEventListener('pointerenter', function (e) {
          if (motionPaused) return;
          var r = el.getBoundingClientRect();
          ripple(el, e.clientX - r.left, e.clientY - r.top, Math.min(Math.max(r.width, r.height) * 1.3, 900), false);
        });
      });

      // Hero glow leans away from the pointer.
      if (heroEl) {
        var glow = $('.hero-glow', heroEl);
        if (glow) {
          heroEl.addEventListener('pointermove', function (e) {
            if (motionPaused) return;
            var px = e.clientX / vw - 0.5;
            var py = e.clientY / vh - 0.5;
            glow.style.translate = (px * -60).toFixed(1) + 'px ' + (py * -40).toFixed(1) + 'px';
          });
          heroEl.addEventListener('pointerleave', function () { glow.style.translate = ''; });
        }
      }
    }

    /* ----- Page wipe on internal links -----
       Only plain left-clicks on same-site pages are touched. New tabs, downloads, files,
       hash links and modified clicks behave exactly as before. Navigation waits 300ms
       while a dark circle grows from the point that was clicked. */
    var wipe = document.createElement('div');
    wipe.className = 'page-wipe';
    wipe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(wipe);

    document.addEventListener('click', function (e) {
      if (motionPaused || e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var raw = a.getAttribute('href');
      if (!raw || raw.charAt(0) === '#') return;
      if (a.hasAttribute('download')) return;
      if (a.target && a.target !== '_self') return;
      if (a.protocol !== location.protocol || a.host !== location.host) return;
      var path = a.pathname || '';
      if (/\.[a-z0-9]+$/i.test(path) && !/\.html?$/i.test(path)) return; // a file, not a page
      if (path === location.pathname && a.search === location.search && a.hash) return; // same-page anchor
      e.preventDefault();
      var href = a.href;
      if (e.clientX || e.clientY) {
        wipe.style.setProperty('--wx', e.clientX + 'px');
        wipe.style.setProperty('--wy', e.clientY + 'px');
      }
      wipe.classList.add('is-on');
      setTimeout(function () { window.location.href = href; }, 300);
      setTimeout(function () { wipe.classList.remove('is-on'); }, 2600); // never leave the cover up
    });
    // Coming back with the browser's back button: make sure the cover is gone.
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) wipe.classList.remove('is-on');
    });
  }
})();
