(function () {
  'use strict';
  var root = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canAnimate = window.gsap && window.ScrollTrigger && window.SplitText && !reduce;
  var lenis = null;

  /* ---------- Next session at Apollo Clinic, Varthur (Wed and Fri, 12 to 1 PM, India time) ---------- */
  (function () {
    var el = $('[data-next-slot]');
    if (!el) return;
    var ist = new Date(Date.now() + 330 * 60000); // read with getUTC* to get India time
    var minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    for (var i = 0; i < 8; i++) {
      var d = new Date(ist.getTime() + i * 864e5), day = d.getUTCDay();
      if ((day !== 3 && day !== 5) || (i === 0 && minutes >= 780)) continue;
      var name = i === 0 ? 'Today' : i === 1 ? 'Tomorrow'
        : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      el.textContent = name + ', 12\u00a0to\u00a01\u00a0PM';
      return;
    }
  })();

  /* ---------- Dialogs ---------- */
  var book = $('#book'), menu = $('#menu');
  function open(d) { if (d.showModal) { d.showModal(); if (lenis) lenis.stop(); } }
  function shut(d) { if (d.open) d.close(); }
  [book, menu].forEach(function (d) {
    d.addEventListener('close', function () { if (lenis && !book.open && !menu.open) lenis.start(); });
    d.addEventListener('click', function (e) { if (e.target === d) shut(d); });
    $('[data-close]', d).addEventListener('click', function () { shut(d); });
  });
  $$('[data-menu]').forEach(function (b) { b.addEventListener('click', function () { open(menu); }); });
  $$('[data-book]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      if (!book.showModal) return; // very old browsers just follow the link to the clinics section
      e.preventDefault(); e.stopPropagation();
      shut(menu); open(book);
      book.dispatchEvent(new CustomEvent('booking:open', { detail: b.dataset.book }));
    });
  });

  /* ---------- In-page links ---------- */
  $$('a[href^="#"]:not([data-book]):not(#book a)').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href'), target = $(id);
      if (!target) return;
      e.preventDefault();
      shut(menu);
      var y = id === '#top' ? 0 : target;
      if (lenis) {
        lenis.start(); // it is paused while the menu is open
        lenis.scrollTo(y, { duration: 2, onComplete: function () { // honours scroll-padding-top
          // the page can grow while it scrolls, so finish the last bit if the section moved
          if (y && Math.abs(target.getBoundingClientRect().top - 96) > 8) lenis.scrollTo(y, { duration: 0.8 });
        } });
      }
      else window.scrollTo(0, id === '#top' ? 0 : target.getBoundingClientRect().top + scrollY - 96);
      history.replaceState(null, '', id === '#top' ? ' ' : id);
      if (id !== '#top') { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); target.style.outline = 'none'; }
    });
  });

  /* ---------- Compact navigation ---------- */
  var dock = $('#dock');
  new IntersectionObserver(function (en) {
    dock.classList.toggle('on', !en[0].isIntersecting);
  }, { rootMargin: '-90px 0px 0px 0px' }).observe($('.hero,.pf-hero'));
  var spy = new IntersectionObserver(function (en) {
    en.forEach(function (x) {
      var l = $('.dock-links a[href="#' + x.target.id + '"]');
      if (l) l.classList.toggle('here', x.isIntersecting);
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('#about,#treatments,#training,#clinics').forEach(function (s) { spy.observe(s); });

  /* ---------- Clinic finder: opening a clinic moves the map ---------- */
  var map = $('#map');
  $$('.list details').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (!d.open) {
        // browsers without exclusive <details> groups keep the others open, which is fine
        return;
      }
      var src = 'https://www.google.com/maps?q=' + encodeURIComponent(d.dataset.map) + '&z=15&output=embed';
      if (map.src !== src) { map.parentNode.classList.add('loading'); map.src = src; }
      if (window.ScrollTrigger) setTimeout(function () { ScrollTrigger.refresh(); }, 600);
    });
  });
  if (map) map.addEventListener('load', function () { map.parentNode.classList.remove('loading'); });

  /* ---------- Contact page: picking a clinic rolls its number into view ---------- */
  (function () {
    var picks = $$('input[name="ct-clinic"]'), box = $('#ct-digits');
    if (!picks.length) return;
    var CELLS = 11, strip = '0123456789'.split('').map(function (n) { return '<i>' + n + '</i>'; }).join('');
    box.innerHTML = '';
    box.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < CELLS; i++) {
      var c = document.createElement('span');
      c.className = 'ct-d'; c.innerHTML = strip; c.style.setProperty('--i', i);
      box.appendChild(c);
    }
    var cells = $$('.ct-d', box), text = ['name', 'addr', 'when', 'fee', 'note'], maps = $$('.list details');
    function roll(phone) {
      var n = 0, gap = false;
      phone.split('').forEach(function (ch) {
        if (ch === ' ') { gap = true; return; }
        var cell = cells[n++];
        cell.classList.toggle('gap', gap); cell.classList.toggle('one', ch === '1'); cell.classList.remove('off'); gap = false;
        $$('i', cell).forEach(function (d) { d.style.transform = 'translateY(' + -100 * ch + '%)'; });
      });
      for (; n < CELLS; n++) { cells[n].classList.remove('gap', 'one'); cells[n].classList.add('off'); }
    }
    function show(p, first) {
      var d = p.dataset;
      roll(d.phone);
      ['#ct-num', '#ct-call'].forEach(function (s) { $(s).href = 'tel:' + d.tel; });
      $('#ct-num').setAttribute('aria-label', 'Call ' + d.phone);
      $('#ct-book').dataset.book = p.value;
      $('#ct-dir').href = d.dir;
      text.forEach(function (k) { $('#ct-' + k).textContent = d[k]; });
      var alt = $('#ct-alt');
      alt.hidden = !d.alt;
      if (d.alt) { alt.href = 'tel:+91' + d.alt.replace(/\D/g, '').replace(/^0/, ''); alt.textContent = 'Or call ' + d.alt; }
      if (first) return;
      $('#ct-say').textContent = d.name + ', ' + d.phone;
      var at = maps[picks.indexOf(p)]; // the address list below follows the choice
      maps.forEach(function (m) { if (m !== at) m.open = false; });
      at.open = true;
      if (canAnimate) gsap.fromTo('.ct-who > *,.ct-facts dd', { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.04, ease: 'power3.out', overwrite: true });
    }
    picks.forEach(function (p) { p.addEventListener('change', function () { show(p); }); });
    show(picks.filter(function (p) { return p.checked; })[0] || picks[0], true);
  })();

  /* ---------- Motion ---------- */
  clearTimeout(window.__failsafe);
  if (!canAnimate) {
    root.classList.remove('js');
    return;
  }
  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ ease: 'power3.out', duration: 0.9 });

  if (window.Lenis) {
    // wheelMultiplier sets how far one turn of the wheel goes: lower is slower
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.55, anchors: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  function count(el, delay) {
    var end = +el.dataset.count, o = { v: 0 };
    el.textContent = '0';
    gsap.to(o, { v: end, duration: 1.5, delay: delay || 0, ease: 'power2.out', onUpdate: function () { el.textContent = Math.round(o.v); } });
  }

  /* About page entrance */
  function profile() {
    gsap.set('.pf-hero,.top', { visibility: 'visible' });
    gsap.timeline()
      .from('.ab-bg i', { scale: 0.6, autoAlpha: 0, duration: 1.4, stagger: 0.08, ease: 'expo.out' }, 0)
      .from('.ab-shape', { clipPath: 'inset(0% 0% 0% 100%)', duration: 1.2, ease: 'expo.inOut' }, 0.05)
      .from('.ab-doc', { yPercent: 9, autoAlpha: 0, duration: 1.3, ease: 'expo.out' }, 0.7)
      .from('.line-in', { yPercent: 112, duration: 1.2, stagger: 0.1, ease: 'expo.out' }, 0.45)
      .from('.top > *', { y: -18, autoAlpha: 0, stagger: 0.07, duration: 0.7 }, 0.5)
      .from('.ab-copy > :not(h1)', { y: 24, autoAlpha: 0, stagger: 0.09 }, 0.85)
      .fromTo('.ab-arc', { clipPath: 'inset(76% 0% 24% 0%)' }, { clipPath: 'inset(0% 0% 24% 0%)', duration: 1.3, ease: 'power2.inOut', clearProps: 'clipPath' }, 1)
      .from('.ab-points li', { y: 18, autoAlpha: 0, stagger: 0.1 }, 1.15);
  }

  /* Treatments page: entrance, then one photo frame that changes with the condition you are reading */
  function treatments() {
    gsap.set('.pf-hero,.top', { visibility: 'visible' });
    gsap.timeline()
      .from('.tx-blue', { clipPath: 'inset(100% 0% 0% 0% round 26px)', duration: 1.3, ease: 'expo.inOut' }, 0)
      .from('.tx-photo', { clipPath: 'inset(0% 0% 100% 0% round 26px)', duration: 1.3, ease: 'expo.inOut' }, 0.15)
      .from('.tx-photo img', { scale: 1.25, duration: 1.9, ease: 'expo.out' }, 0.5)
      .from('.line-in', { yPercent: 112, duration: 1.2, stagger: 0.1, ease: 'expo.out' }, 0.7)
      .from('.top > *', { y: -18, autoAlpha: 0, stagger: 0.07, duration: 0.7 }, 0.7)
      .from('.tx-blue > .pf-lede,.tx-blue > .btn', { y: 24, autoAlpha: 0, stagger: 0.09 }, 1.05)
      .from('.tx-blue .glass', { scale: 0, autoAlpha: 0, stagger: 0.08, ease: 'expo.out' }, 1);

    var mm = gsap.matchMedia(), list = $('[data-tx-list]'), frame = $('.tx-frame'), items = $$('.tx-item');
    mm.add('(min-width: 861px)', function () {
      var figs = items.map(function (it) { return $('figure', it); });
      figs.forEach(function (f) { frame.appendChild(f); $$('img', f).forEach(function (im) { im.loading = 'eager'; }); });
      list.classList.add('pinned');
      gsap.set(figs.slice(1), { clipPath: 'inset(100% 0% 0% 0%)' });
      items.forEach(function (it, i) {
        if (!i) return;
        var show = function (on) {
          gsap.to(figs[i], { clipPath: on ? 'inset(0% 0% 0% 0%)' : 'inset(100% 0% 0% 0%)', duration: 1, ease: 'expo.inOut', overwrite: true });
          gsap.fromTo($$('img', on ? figs[i] : figs[i - 1]), { scale: 1.18 }, { scale: 1, duration: 1.5, ease: 'expo.out', overwrite: true });
        };
        ScrollTrigger.create({ trigger: it, start: 'top 58%', onEnter: function () { show(true); }, onLeaveBack: function () { show(false); } });
      });
      return function () { // back to one photo per condition
        list.classList.remove('pinned');
        figs.forEach(function (f, i) { items[i].insertBefore(f, items[i].firstChild); });
      };
    });
    mm.add('(max-width: 860px)', function () {
      $$('.tx-item figure').forEach(function (f) {
        gsap.from(f, { clipPath: 'inset(100% 0% 0% 0% round 24px)', duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: f.parentNode, start: 'top 80%', once: true } });
        gsap.from($$('img', f), { scale: 1.2, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: f.parentNode, start: 'top 80%', once: true } });
      });
    });
    gsap.fromTo('.tx-tests-photo img', { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: '.tx-tests', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.fromTo('.tx-how > img', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.tx-how', start: 'top bottom', end: 'bottom top', scrub: true } });
  }

  /* Contact page entrance */
  function contact() {
    gsap.set('.pf-hero,.top', { visibility: 'visible' });
    gsap.timeline()
      .from('.ct-panel', { clipPath: 'inset(0% 0% 0% 100% round 26px)', duration: 1.3, ease: 'expo.inOut' }, 0)
      .from('.line-in', { yPercent: 112, duration: 1.2, stagger: 0.1, ease: 'expo.out' }, 0.35)
      .from('.top > *', { y: -18, autoAlpha: 0, stagger: 0.07, duration: 0.7 }, 0.5)
      .from('.ct-lede', { y: 24, autoAlpha: 0 }, 0.7)
      .from('.ct-pick label', { y: 26, opacity: 0, stagger: 0.06, duration: 0.8 }, 0.75)
      .fromTo('.ct-d', { yPercent: 105, opacity: 0 }, { yPercent: 0, opacity: 1, stagger: 0.035, duration: 1, ease: 'expo.out', clearProps: 'transform,translate,rotate,scale,opacity' }, 0.8)
      .from('.ct-who > *,.ct-facts,.ct-act > *', { y: 22, opacity: 0, stagger: 0.07 }, 0.95)
      .from('.ct-panel .glass', { scale: 0, autoAlpha: 0, stagger: 0.08, ease: 'expo.out' }, 1);
  }

  /* Home page entrance */
  function hero() {
    var small = innerWidth <= 860;
    gsap.set('.hero-copy,.hero-stage,.hero-stats,.top', { visibility: 'visible' });
    var tl = gsap.timeline();
    tl.from('.blue-panel', { clipPath: small ? 'inset(100% 0% 0% 0% round 26px)' : 'inset(0% 0% 0% 100% round 26px)', duration: 1.3, ease: 'expo.inOut' }, 0)
      .from('.doctor img', { yPercent: 9, autoAlpha: 0, duration: 1.3, ease: 'expo.out' }, 0.6)
      .from('.line-in', { yPercent: 112, duration: 1.2, stagger: 0.1, ease: 'expo.out' }, 0.35)
      .from('.top > *', { y: -18, autoAlpha: 0, stagger: 0.07, duration: 0.7 }, 0.7)
      // the sphere rolls in and settles into the word
      .from('.orb-slot .orb', { x: '3.2em', duration: 1.25, ease: 'power2.out' }, 1.05)
      .from('.orb-slot .orb', { y: '-1.15em', duration: 1.25, ease: 'bounce.out' }, 1.05)
      .from('.orb-slot .orb', { autoAlpha: 0, duration: 0.2, ease: 'none' }, 1.05)
      .from('.hero-row > *', { y: 24, autoAlpha: 0, stagger: 0.09 }, 0.95)
      .from('.stage-copy > *,.stage-langs', { y: 24, autoAlpha: 0, stagger: 0.09 }, 1.05)
      .from('.hero-stats', { y: 46, autoAlpha: 0, duration: 1, ease: 'expo.out' }, 1.1)
      .from('.doctor .tag', { scale: 0.7, autoAlpha: 0, stagger: 0.12, duration: 0.8, ease: 'back.out(1.7)' }, 1.45)
      .from('.blue-panel .glass', { scale: 0, autoAlpha: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out' }, 1);
    $$('.hero-stats [data-count]').forEach(function (el, i) { count(el, 1.25 + i * 0.1); });
    // let the ball travel outside its line while it rolls in
    gsap.set('.line', { overflow: 'hidden' });
    tl.set('.line', { overflow: 'visible' }, 1.04);
  }

  /* Motion only the home page has */
  function home() {
    var mm = gsap.matchMedia();

    /* Hero drift on scroll */
    mm.add('(min-width: 861px)', function () {
      var st = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
      gsap.to('.doctor', { yPercent: 7, ease: 'none', scrollTrigger: st });
      gsap.to('.hero-copy', { y: 90, ease: 'none', scrollTrigger: st });
      gsap.to('.stage-copy', { y: 60, ease: 'none', scrollTrigger: st });
    });
    /* Pointer depth, mouse only */
    mm.add('(min-width: 861px) and (hover: hover)', function () {
      var h = $('.hero');
      var movers = [['.doctor img', 7], ['.tag-a', -14], ['.tag-b', 16], ['.tag-c', -10], ['.tag-f', 12], ['.g1', 26], ['.g2', -20], ['.g3', 14], ['.g4', -30]].map(function (m) {
        return { k: m[1], x: gsap.quickTo(m[0], 'x', { duration: 1.1, ease: 'power3.out' }), y: gsap.quickTo(m[0], 'y', { duration: 1.1, ease: 'power3.out' }) };
      });
      var move = function (e) {
        var x = e.clientX / innerWidth - 0.5, y = e.clientY / innerHeight - 0.5;
        movers.forEach(function (m) { m.x(x * m.k * 2); m.y(y * m.k); });
      };
      var ready = setTimeout(function () { h.addEventListener('pointermove', move); }, 2600);
      return function () { clearTimeout(ready); h.removeEventListener('pointermove', move); };
    });

    /* Statement: words come into focus as you read */
    var split = new SplitText('[data-scrub-words]', { type: 'words', ignore: '.inpic', aria: 'none' });
    gsap.from(split.words, { opacity: 0.14, stagger: 0.12, duration: 0.5, ease: 'none', scrollTrigger: { trigger: '.big', start: 'top 82%', end: 'bottom 52%', scrub: 0.5 } });
    gsap.from('.inpic', { scaleX: 0.25, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.25, scrollTrigger: { trigger: '.big', start: 'top 68%' } });
    gsap.fromTo('.hex', { yPercent: -6 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* Cards */
    // opacity only: hidden with visibility, their links could not be reached with the Tab key
    gsap.set('[data-card]', { y: 56, opacity: 0 });
    ScrollTrigger.batch('[data-card]', {
      start: 'top 92%', once: true,
      onEnter: function (b) {
        gsap.to(b, { y: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.09, clearProps: 'transform' });
        b.forEach(function (c, i) {
          var n = $('.crop b', c);
          if (n) gsap.from(n, { yPercent: 70, duration: 1.2, delay: 0.15 + i * 0.09, ease: 'expo.out', clearProps: 'transform' });
        });
      }
    });

    /* About */
    gsap.from('.about-panel', { clipPath: 'inset(12% 8% 0% 8% round 60px)', ease: 'none', scrollTrigger: { trigger: '.about-panel', start: 'top 95%', end: 'top 30%', scrub: true } });
    gsap.from('.about-doc img', { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '.about-panel', start: 'top 80%', end: 'top 10%', scrub: true } });
    gsap.from('.about-doc .tag', { scale: 0.7, autoAlpha: 0, stagger: 0.14, ease: 'back.out(1.7)', scrollTrigger: { trigger: '.about-doc', start: 'top 55%' } });
    $$('[data-fact]').forEach(function (f) {
      var n = $('.crop b', f), c = $('[data-count]', f);
      gsap.from(n, { yPercent: 100, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: f, start: 'top 90%', onEnter: function () { if (c) count(c); }, once: true } });
      gsap.from([$('dt', f), $('p', f)], { y: 16, autoAlpha: 0, delay: 0.15, stagger: 0.06, scrollTrigger: { trigger: f, start: 'top 90%', once: true } });
    });

    /* Training: the sphere travels from 2014 to 2025 */
    var stops = $$('[data-stop]');
    function light(p, at) { stops.forEach(function (s, i) { s.classList.toggle('lit', p >= at[i]); }); }
    mm.add('(min-width: 861px)', function () {
      var rail = $('.rail');
      var at = function () { return stops.map(function (s) { return Math.max(0, s.offsetLeft / (rail.offsetWidth - 40) - 0.01); }); };
      var t = gsap.timeline({ scrollTrigger: { trigger: '.track', start: 'top 82%', end: 'top 28%', scrub: 0.6, onUpdate: function (s) { light(s.progress, at()); }, onRefresh: function (s) { light(s.progress, at()); } } });
      t.fromTo('.rail-fill', { scaleX: 0 }, { scaleX: 1, ease: 'none' }, 0)
       .fromTo('.rail-orb', { x: function () { return -(rail.offsetWidth - 40); }, rotation: -720 }, { x: 0, rotation: 0, ease: 'none' }, 0);
      t.scrollTrigger.vars.invalidateOnRefresh = true;
    });
    mm.add('(max-width: 860px)', function () {
      var rail = $('.rail');
      var at = function () { return stops.map(function (s) { return Math.max(0, s.offsetTop / rail.offsetHeight - 0.03); }); };
      var t = gsap.timeline({ scrollTrigger: { trigger: '.track', start: 'top 70%', end: 'bottom 60%', scrub: 0.5, onUpdate: function (s) { light(s.progress, at()); }, onRefresh: function (s) { light(s.progress, at()); } } });
      t.fromTo('.rail-fill', { scaleY: 0 }, { scaleY: 1, ease: 'none' }, 0)
       .fromTo('.rail-orb', { y: function () { return -(rail.offsetHeight - 32); } }, { y: 0, ease: 'none' }, 0);
    });

  }

  /* Motion shared by every page */
  function build() {
    /* Section headings rise line by line */
    $$('.head h2,.read h2,.about-panel h2,.pf-bio h2,.tx-tests h2,.tx-how h2,.end h2').forEach(function (h) {
      var s = new SplitText(h, { type: 'lines', mask: 'lines', linesClass: 'ln', aria: 'none' });
      gsap.from(s.lines, { yPercent: 110, duration: 1.15, stagger: 0.09, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%' } });
    });

    /* Quiet rise */
    ScrollTrigger.batch('[data-rise]', {
      start: 'top 90%', once: true,
      onEnter: function (b) {
        // after a jump link, whatever was skipped over must not hold up what is on screen
        var past = b.filter(function (e) { return e.getBoundingClientRect().bottom < 0; });
        var seen = b.filter(function (e) { return past.indexOf(e) < 0; });
        if (past.length) gsap.set(past, { y: 0, opacity: 1, overwrite: true });
        if (seen.length) gsap.to(seen, { y: 0, opacity: 1, stagger: Math.min(0.08, 0.6 / seen.length), overwrite: true });
      }
    });
    gsap.set('[data-rise]', { y: 30, opacity: 0 }); // not visibility: links inside must stay reachable with Tab

    /* Glass squares drift at different speeds */
    $$('.about-panel .glass,.tx-tests .glass,.end .glass').forEach(function (g, i) {
      gsap.fromTo(g, { y: 60 + (i % 3) * 40 }, { y: -40 - (i % 4) * 30, rotation: i % 2 ? 14 : -10, ease: 'none', scrollTrigger: { trigger: g.parentNode, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
    });

    /* Contact panel opens up */
    gsap.from('.end-panel', { clipPath: 'inset(14% 5% 0% 5% round 60px)', ease: 'none', scrollTrigger: { trigger: '.end-panel', start: 'top bottom', end: 'top 45%', scrub: true } });
    gsap.from('.end-act > *', { y: 26, opacity: 0, stagger: 0.1, scrollTrigger: { trigger: '.end-act', start: 'top 92%' } });
  }

  var fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise(function (r) { setTimeout(r, 1200); })]).then(function () {
    if ($('.hero')) { hero(); home(); } else if ($('.tx-hero')) treatments(); else if ($('.ct-hero')) contact(); else profile();
    build();
    // the layout above can change after the browser has jumped to a #link, so land on it again once loaded
    var moved = false, goal = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    ['wheel', 'touchstart', 'keydown'].forEach(function (n) { addEventListener(n, function () { moved = true; }, { once: true, passive: true }); });
    function settle() {
      ScrollTrigger.refresh();
      if (!goal || moved) return;
      if (lenis) { lenis.resize(); lenis.scrollTo(goal, { immediate: true, force: true }); } else goal.scrollIntoView();
    }
    settle();
    if (document.readyState !== 'complete') addEventListener('load', function () { setTimeout(settle, 60); });
  });
})();
