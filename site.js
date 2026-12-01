/* ==========================================================================
   Swim Smart - website features (site.js)
   Used on every page. Each feature only runs if its HTML is on the page.

   Contents
   1.  Helpers (saving to this browser, toast messages)
   2.  Light / dark theme
   3.  Main menu: strokes drop-down and the small-screen menu
   4.  Lesson progress (saved in this browser)
   5.  In-lesson navigation: highlights the part you are reading
   6.  Swimming words pop-ups
   7.  Animated swimmers (technique players) and still-picture strip
   8.  Common mistakes: "Show the fix" and "See it in the animation"
   9.  Step-by-step guides (one step at a time)
   10. Basics skills and the safety checklist (ticks are saved)
   11. Quick checks (3 questions at the end of each lesson)
   12. Videos (load from YouTube only when you press play)
   13. Swimming words search
   14. Back-to-top button and "reset my progress"
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Helpers
     ------------------------------------------------------------------------ */
  function $(sel, scope) { return (scope || document).querySelector(sel); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }

  var PREFIX = 'swimsmart-';
  var store = {
    get: function (key, fallback) {
      try { var v = localStorage.getItem(PREFIX + key); return v === null ? fallback : JSON.parse(v); } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch (e) { /* storage blocked: the site still works */ }
    },
    clearAll: function () {
      try {
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf(PREFIX) === 0 && k !== PREFIX + 'theme') { localStorage.removeItem(k); }
        });
      } catch (e) { /* ignore */ }
    }
  };

  var toastTimer;
  function toast(message) {
    var el = $('[data-toast]');
    if (!el) { return; }
    el.textContent = message;
    el.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-shown'); }, 3600);
  }

  // The 8 lessons, in order (must match the pages)
  var LESSONS = [
    { id: 'safety', title: 'Safety and water basics', file: 'safety.html' },
    { id: 'freestyle', title: 'Freestyle', file: 'freestyle.html' },
    { id: 'backstroke', title: 'Backstroke', file: 'backstroke.html' },
    { id: 'breaststroke', title: 'Breaststroke', file: 'breaststroke.html' },
    { id: 'butterfly', title: 'Butterfly', file: 'butterfly.html' },
    { id: 'compare', title: 'Compare the strokes', file: 'compare.html' },
    { id: 'quiz', title: 'Final quiz', file: 'quiz.html' }
  ];

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function scrollToEl(el) {
    if (el) { el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
  }

  /* ------------------------------------------------------------------------
     2. Light / dark theme
     ------------------------------------------------------------------------ */
  var themeBtn = $('[data-theme-toggle]');
  function applyThemeLabel() {
    if (!themeBtn) { return; }
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
  }
  if (themeBtn) {
    applyThemeLabel();
    themeBtn.addEventListener('click', function () {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (dark) { document.documentElement.removeAttribute('data-theme'); } else { document.documentElement.setAttribute('data-theme', 'dark'); }
      try { localStorage.setItem(PREFIX + 'theme', dark ? 'light' : 'dark'); } catch (e) { /* ignore */ }
      applyThemeLabel();
    });
  }

  /* ------------------------------------------------------------------------
     3. Main menu
     ------------------------------------------------------------------------ */
  // Drop-down menus (Start here, Strokes, Practise). Only one is open at a time.
  // Keyboard: Enter/Space or Down opens a menu, Up/Down move through it,
  // Escape closes it and goes back to its button.
  var drops = $$('[data-drop-toggle]').map(function (btn) {
    return { btn: btn, menu: document.getElementById(btn.getAttribute('aria-controls')) };
  });
  function setDrop(d, open) {
    d.btn.setAttribute('aria-expanded', String(open));
    d.menu.hidden = !open;
  }
  function closeAllDrops(except) { drops.forEach(function (d) { if (d !== except) { setDrop(d, false); } }); }
  drops.forEach(function (d) {
    var links = $$('a', d.menu);
    d.btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = d.menu.hidden;
      closeAllDrops(d);
      setDrop(d, open);
    });
    d.btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        closeAllDrops(d);
        setDrop(d, true);
        links[0].focus();
      }
    });
    d.menu.addEventListener('keydown', function (e) {
      var i = links.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); links[(i + 1) % links.length].focus(); }
      if (e.key === 'ArrowUp') { e.preventDefault(); links[(i - 1 + links.length) % links.length].focus(); }
      if (e.key === 'Escape') { setDrop(d, false); d.btn.focus(); }
    });
    d.menu.addEventListener('focusout', function (e) {
      if (!d.menu.contains(e.relatedTarget) && e.relatedTarget !== d.btn) { setDrop(d, false); }
    });
  });
  document.addEventListener('click', function (e) {
    drops.forEach(function (d) { if (!d.menu.contains(e.target)) { setDrop(d, false); } });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') { return; }
    drops.forEach(function (d) { if (!d.menu.hidden) { setDrop(d, false); d.btn.focus(); } });
  });

  var menuBtn = $('[data-menu-toggle]');
  var menu = $('#mobile-menu');
  function setMenu(open) {
    if (!menuBtn || !menu) { return; }
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'Close the menu' : 'Open the menu');
    document.body.classList.toggle('menu-open', open);
  }
  if (menuBtn && menu) {
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    window.addEventListener('resize', function () { if (window.innerWidth > 960) { setMenu(false); } });
  }

  /* ------------------------------------------------------------------------
     4. Lesson progress
     ------------------------------------------------------------------------ */
  var progress = {
    all: function () { return store.get('progress', {}); },
    isDone: function (id) { return !!this.all()[id]; },
    count: function () { var p = this.all(); return LESSONS.filter(function (l) { return p[l.id]; }).length; },
    complete: function (id) {
      var p = this.all();
      var wasDone = !!p[id];
      p[id] = true;
      store.set('progress', p);
      updateProgressUI();
      return !wasDone;
    },
    next: function () {
      var p = this.all();
      for (var i = 0; i < LESSONS.length; i++) { if (!p[LESSONS[i].id]) { return LESSONS[i]; } }
      return null;
    }
  };

  function setRing(el, fraction) {
    var c = 94.25;  // circumference of a circle with radius 15
    el.setAttribute('stroke-dashoffset', String(c - c * fraction));
  }

  function updateProgressUI() {
    var p = progress.all(), n = progress.count(), next = progress.next();
    $$('[data-progress-count]').forEach(function (el) { el.textContent = n; });
    $$('[data-ring]').forEach(function (el) { setRing(el, n / LESSONS.length); });
    var pill = $('[data-progress-pill]');
    if (pill) { pill.setAttribute('aria-label', 'Your progress: ' + n + ' of ' + LESSONS.length + ' lessons complete'); }
    $$('[data-progress-only]').forEach(function (el) { el.hidden = n === 0; });

    $$('[data-lesson-item]').forEach(function (item) {
      var id = item.getAttribute('data-lesson-item');
      var done = !!p[id], isNext = next && next.id === id;
      item.classList.toggle('is-done', done);
      item.classList.toggle('is-next', !!isNext && !done && n > 0);
      var status = $('[data-lesson-status]', item);
      if (status) { status.textContent = done ? 'Done' : (isNext && n > 0 ? 'Up next' : ''); }
      var state = $('[data-lesson-state]', item);
      if (state) { state.textContent = done ? 'Done' : ''; }
    });

    var cont = $('[data-continue]');
    if (cont && n > 0) {
      if (next) {
        var idx = LESSONS.indexOf(next) + 1;
        cont.href = next.file;
        cont.firstChild.nodeValue = 'Continue: lesson ' + idx + ', ' + next.title + ' ';
      } else {
        cont.href = 'quiz.html';
        cont.firstChild.nodeValue = 'All done! Try the quiz again ';
      }
    }
    var nextText = $('[data-next-text]');
    if (nextText) {
      nextText.textContent = n === 0 ? '' : (next ? 'Up next: ' + next.title + '.' : 'You have finished every lesson. Brilliant!');
    }

    // On a lesson page: show "Completed" and update the complete button
    $$('[data-complete]').forEach(function (btn) {
      var id = btn.getAttribute('data-complete');
      var done = !!p[id];
      var box = btn.closest('.complete-box') || btn.parentNode;
      var state = $('[data-complete-state]', box);
      btn.hidden = done;
      if (state) { state.hidden = !done; }
    });
    var heroDone = $('[data-lesson-done]');
    var thisLesson = $('[data-complete]') || $('[data-quiz]');
    if (heroDone && thisLesson) {
      var lid = thisLesson.getAttribute('data-complete') || 'quiz';
      heroDone.hidden = !p[lid];
    }
  }

  $$('[data-complete]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var id = btn.getAttribute('data-complete');
      progress.complete(id);
      var next = null;
      for (var i = 0; i < LESSONS.length; i++) { if (LESSONS[i].id === id) { next = LESSONS[i + 1]; } }
      toast(next ? 'Lesson complete! Next up: ' + next.title + '.' : 'Lesson complete!');
      var state = $('[data-complete-state]', btn.closest('.complete-box'));
      if (state) { state.setAttribute('tabindex', '-1'); state.focus(); }
    });
  });

  window.SwimSmart = window.SwimSmart || {};
  window.SwimSmart.progress = progress;
  window.SwimSmart.store = store;
  window.SwimSmart.toast = toast;
  window.SwimSmart.setRing = setRing;
  updateProgressUI();

  /* ------------------------------------------------------------------------
     5. Lessons: one part at a time
        Before you press Start you see the lesson header and a list of its
        parts. Start (or a part in the lesson bar) shows ONE part and hides
        everything else. Back / Next move through the parts in order.
        Links to a part, or to something inside a part, open that part.
     ------------------------------------------------------------------------ */
  var lessonNav = $('[data-lesson-nav]');
  var parts = $$('[data-lesson-part]');
  var flow = null;
  if (lessonNav && parts.length) {
    var hero = $('main > .hero'), intro = $('[data-flow-intro]'), ends = $$('[data-part-end]');
    var navLinks = $$('a[href^="#"]', lessonNav);
    var bar = $('[data-section-bar]', lessonNav), barLabel = $('[data-section-label]', lessonNav), navList = $('ol', lessonNav);
    $$('[data-part-nav]').forEach(function (n) { n.hidden = false; });
    document.body.classList.add('has-flow');

    flow = {
      current: -1,
      partOf: function (el) { var p = el && el.closest ? el.closest('[data-lesson-part]') : null; return p ? parts.indexOf(p) : -1; },
      // i = -1 shows the lesson header and the list of parts
      show: function (i, target, quiet) {
        this.current = i;
        var started = i >= 0;
        if (hero) { hero.hidden = started; }
        if (intro) { intro.hidden = started; }
        parts.forEach(function (p, k) { p.hidden = k !== i; });
        ends.forEach(function (e) { e.hidden = i !== parts.length - 1; });
        navLinks.forEach(function (a, k) {
          a.classList.toggle('is-active', k === i);
          if (k === i) { a.setAttribute('aria-current', 'step'); } else { a.removeAttribute('aria-current'); }
        });
        if (bar) { bar.style.width = (started ? (i + 1) / parts.length * 100 : 0) + '%'; }
        if (barLabel) { barLabel.textContent = started ? 'Part ' + (i + 1) + ' of ' + parts.length : parts.length + ' parts'; }
        var a = navLinks[i];
        if (navList && a) {
          var left = a.offsetLeft - navList.offsetLeft;
          if (left < navList.scrollLeft || left + a.offsetWidth > navList.scrollLeft + navList.clientWidth) { navList.scrollLeft = left - 16; }
        }
        if (quiet) { return; }
        // Remember the place in the address bar, so a refresh opens the same part
        var hashId = started ? (target && target.id ? target.id : parts[i].id) : '';
        try { history.replaceState(null, '', hashId ? '#' + hashId : location.pathname + location.search); } catch (e) { /* ignore */ }
        if (target && target !== parts[i]) { scrollToEl(target); } else { window.scrollTo(0, 0); }
        var h = started ? $('h2', parts[i]) : $('#page-title');
        if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
      }
    };

    document.addEventListener('click', function (e) {
      if (!e.target.closest) { return; }
      var go = e.target.closest('[data-flow-go]');
      if (go) { flow.show(parseInt(go.getAttribute('data-flow-go'), 10), null); return; }
      if (e.target.closest('[data-flow-reset]')) { flow.show(-1, null); return; }
      var a = e.target.closest('a[href^="#"]');
      if (a && a.getAttribute('href').length > 1) {
        var el = document.getElementById(a.getAttribute('href').slice(1));
        var k = flow.partOf(el);
        if (k >= 0) { e.preventDefault(); flow.show(k, el); }
      }
    });

    // Opening the page: go straight to a part if the address points into one
    var fromHash = function (initial) {
      var el = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
      var k = flow.partOf(el);
      if (k >= 0) { flow.show(k, el, false); } else if (initial) { flow.show(-1, null, true); }
    };
    window.addEventListener('hashchange', function () { fromHash(false); });
    fromHash(true);
  } else if (lessonNav) {
    // Pages without parts: highlight the section being read while scrolling
    var links = $$('a[href^="#"]', lessonNav);
    var secs = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var onScroll = function () {
      var line = lessonNav.getBoundingClientRect().bottom + 60, active = 0;
      secs.forEach(function (sec, i) { if (sec && sec.getBoundingClientRect().top <= line) { active = i; } });
      links.forEach(function (a, i) { a.classList.toggle('is-active', i === active); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ------------------------------------------------------------------------
     6. Swimming words pop-ups (click a dotted word)
     ------------------------------------------------------------------------ */
  var words = (window.SwimSmart && window.SwimSmart.glossary) || {};
  var pop = null, popOwner = null;
  function closePop(returnFocus) {
    if (!pop) { return; }
    pop.remove();
    pop = null;
    if (popOwner) {
      popOwner.setAttribute('aria-expanded', 'false');
      if (returnFocus) { popOwner.focus(); }
    }
    popOwner = null;
  }
  function openPop(btn) {
    var key = btn.getAttribute('data-term'), w = words[key];
    if (!w) { return; }
    closePop(false);
    pop = document.createElement('div');
    pop.className = 'term-pop';
    pop.id = 'term-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Meaning of ' + w.term);
    pop.innerHTML = '<button type="button" class="close" aria-label="Close">&times;</button><strong></strong><p></p><a href="words.html#' + key + '">All swimming words</a>';
    pop.querySelector('strong').textContent = w.term;
    pop.querySelector('p').textContent = w.text;
    document.body.appendChild(pop);
    var r = btn.getBoundingClientRect();
    var left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - pop.offsetWidth - 16);
    pop.style.left = Math.max(16, left) + 'px';
    pop.style.top = (window.scrollY + r.bottom + 10) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-controls', 'term-pop');
    popOwner = btn;
    pop.querySelector('.close').addEventListener('click', function () { closePop(true); });
    pop.querySelector('.close').focus();
  }
  $$('.term').forEach(function (btn) {
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (popOwner === btn) { closePop(false); } else { openPop(btn); }
    });
  });
  document.addEventListener('click', function (e) { if (pop && !pop.contains(e.target)) { closePop(false); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pop) { closePop(true); } });
  window.addEventListener('resize', function () { closePop(false); });

  /* ------------------------------------------------------------------------
     7. Animated swimmers and the still-picture strip
     ------------------------------------------------------------------------ */
  var players = [];
  var swimmer = window.SwimSmart && window.SwimSmart.swimmer;
  if (swimmer) {
    $$('[data-player]').forEach(function (el) { players.push(new swimmer.Player(el)); });
    swimmer.drawStills();
  }
  // The main player of a lesson (inside the "See it move" part)
  var lessonPlayer = players.filter(function (p) { return p.root.closest('#see'); })[0] || null;

  $$('[data-goto-phase]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!lessonPlayer) { return; }
      lessonPlayer.show(null, parseInt(btn.getAttribute('data-goto-phase'), 10), 'side');
      scrollToEl(lessonPlayer.root);
    });
  });

  /* ------------------------------------------------------------------------
     8. Common mistakes
     ------------------------------------------------------------------------ */
  $$('.mistake-toggle').forEach(function (btn) {
    var fix = document.getElementById(btn.getAttribute('aria-controls'));
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      fix.hidden = !open;
      $('span', btn).textContent = open ? 'Hide the fix' : 'Show the fix';
    });
  });
  $$('[data-show-focus]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!lessonPlayer) { return; }
      var phase = btn.getAttribute('data-show-phase');
      lessonPlayer.show(btn.getAttribute('data-show-focus'), phase === '' ? null : parseInt(phase, 10), btn.getAttribute('data-show-view'));
      if (phase === '' && !lessonPlayer.playing) { lessonPlayer.setPlaying(true); }
      if (flow) { flow.show(flow.partOf(lessonPlayer.root), lessonPlayer.root); } else { scrollToEl(lessonPlayer.root); }
    });
  });

  /* ------------------------------------------------------------------------
     9. Step-by-step guides: one step at a time (all steps without JavaScript)
     ------------------------------------------------------------------------ */
  $$('[data-guide]').forEach(function (guide) {
    var steps = $$('[data-guide-step]', guide);
    var rail = $('[data-guide-rail]', guide);
    var railBtns = rail ? $$('button', rail) : [];
    var allBtn = guide.parentNode.querySelector('[data-guide-all]');
    var showingAll = false, current = 0;
    guide.classList.add('is-enhanced');
    if (rail) { rail.hidden = false; }
    $$('[data-guide-actions]', guide).forEach(function (a) { a.hidden = false; });
    if (allBtn) { allBtn.hidden = false; }

    function go(i, moveFocus) {
      current = Math.max(0, Math.min(steps.length - 1, i));
      steps.forEach(function (s, k) { s.hidden = !showingAll && k !== current; });
      railBtns.forEach(function (b, k) {
        if (k === current && !showingAll) { b.setAttribute('aria-current', 'step'); } else { b.removeAttribute('aria-current'); }
      });
      if (moveFocus) {
        var h = $('h3', steps[current]);
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
        var top = guide.getBoundingClientRect().top;
        if (top < 0 || top > window.innerHeight * 0.6) { scrollToEl(guide); }
      }
    }
    $$('[data-guide-go]', guide).forEach(function (b) {
      b.addEventListener('click', function () {
        if (showingAll) { toggleAll(); }
        go(parseInt(b.getAttribute('data-guide-go'), 10), true);
      });
    });
    function toggleAll() {
      showingAll = !showingAll;
      $$('[data-guide-actions]', guide).forEach(function (a) { a.hidden = showingAll; });
      if (allBtn) { $('span', allBtn).textContent = showingAll ? 'Show one step at a time' : allBtn.getAttribute('data-label-all') || 'Show all steps at once'; }
      go(current, false);
    }
    if (allBtn) {
      allBtn.setAttribute('data-label-all', $('span', allBtn).textContent);
      allBtn.addEventListener('click', toggleAll);
    }
    // Open the right step if the address points at one (for example safety.html#skill-4)
    function fromHash() {
      var id = location.hash.slice(1);
      steps.forEach(function (s, k) { if (s.id === id) { go(k, false); setTimeout(function () { scrollToEl(guide); }, 50); } });
    }
    window.addEventListener('hashchange', fromHash);
    go(0, false);
    fromHash();
  });

  /* ------------------------------------------------------------------------
     10. Basics skills and the safety checklist (ticks are saved)
     ------------------------------------------------------------------------ */
  var skillBtns = $$('[data-skill]');
  if (skillBtns.length) {
    var renderSkills = function () {
      var ticks = store.get('skills', {});
      var n = 0;
      skillBtns.forEach(function (b) {
        var i = b.getAttribute('data-skill'), on = !!ticks[i];
        if (on) { n++; }
        b.setAttribute('aria-pressed', String(on));
        $('span', b).textContent = on ? 'I can do this (ticked)' : 'I can do this';
        var railItem = $('[data-skill-rail="' + i + '"]');
        if (railItem) { railItem.classList.toggle('is-done', on); }
      });
      $$('[data-skill-count]').forEach(function (el) { el.textContent = n; });
      var done = $('[data-skills-done]');
      if (done) { done.hidden = n < skillBtns.length; }
    };
    skillBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        var ticks = store.get('skills', {}), i = b.getAttribute('data-skill');
        ticks[i] = !ticks[i];
        store.set('skills', ticks);
        renderSkills();
        if (ticks[i]) { toast('Skill ticked. Nice work!'); }
      });
    });
    renderSkills();
  }

  $$('[data-checklist]').forEach(function (box) {
    var inputs = $$('input[data-save]', box), done = $('[data-checklist-done]', box);
    var saved = store.get('checklist', {});
    function render() {
      var all = inputs.every(function (i) { return i.checked; });
      if (done) { done.hidden = !all; }
    }
    inputs.forEach(function (i) {
      i.checked = !!saved[i.getAttribute('data-save')];
      i.addEventListener('change', function () {
        var s = store.get('checklist', {});
        s[i.getAttribute('data-save')] = i.checked;
        store.set('checklist', s);
        render();
      });
    });
    var clear = $('[data-checklist-clear]', box);
    if (clear) {
      clear.addEventListener('click', function () {
        inputs.forEach(function (i) { i.checked = false; });
        store.set('checklist', {});
        render();
      });
    }
    render();
  });

  /* ------------------------------------------------------------------------
     11. Quick checks
     ------------------------------------------------------------------------ */
  $$('[data-check]').forEach(function (check) {
    var qs = $$('[data-q]', check);
    var scoreEl = $('[data-check-score]', check), ring = $('[data-check-ring]', check);
    var msg = $('[data-check-message]', check), resetBtn = $('[data-check-reset]', check);
    var startMsg = msg ? msg.textContent : '';
    function update() {
      var answered = 0, right = 0;
      qs.forEach(function (q) {
        if (q.getAttribute('data-done')) { answered++; if (q.getAttribute('data-done') === 'right') { right++; } }
      });
      scoreEl.textContent = right;
      setRing(ring, right / qs.length);
      if (answered === qs.length) {
        msg.textContent = right === qs.length ? 'Perfect score! You can mark this lesson complete.'
          : (right >= qs.length - 1 ? 'Nearly there! Read the explanations, then mark this lesson complete.'
            : 'Have another look at the lesson, then try again. You can still mark it complete.');
        resetBtn.hidden = false;
      } else {
        msg.textContent = answered ? 'Answered ' + answered + ' of ' + qs.length + '.' : startMsg;
      }
    }
    qs.forEach(function (q) {
      var answer = q.getAttribute('data-answer'), fb = $('[data-feedback]', q);
      var opts = $$('.option', q);
      opts.forEach(function (opt) {
        opt.addEventListener('click', function () {
          if (q.getAttribute('data-done')) { return; }
          var ok = opt.getAttribute('data-opt') === answer;
          q.setAttribute('data-done', ok ? 'right' : 'wrong');
          opts.forEach(function (o) {
            o.disabled = true;
            if (o.getAttribute('data-opt') === answer) { o.classList.add('is-right'); }
          });
          if (!ok) { opt.classList.add('is-wrong'); }
          fb.hidden = false;
          fb.className = 'feedback ' + (ok ? 'good' : 'bad');
          fb.innerHTML = '<strong></strong><span></span>';
          fb.querySelector('strong').textContent = ok ? 'Correct!' : 'Not quite.';
          fb.querySelector('span').textContent = q.getAttribute('data-explain');
          update();
        });
      });
    });
    resetBtn.addEventListener('click', function () {
      qs.forEach(function (q) {
        q.removeAttribute('data-done');
        $$('.option', q).forEach(function (o) { o.disabled = false; o.classList.remove('is-right', 'is-wrong'); });
        var fb = $('[data-feedback]', q); fb.hidden = true;
      });
      resetBtn.hidden = true;
      update();
      $('.option', qs[0]).focus();
    });
    update();
  });

  /* ------------------------------------------------------------------------
     12. Videos: nothing loads from YouTube until you press play
     ------------------------------------------------------------------------ */
  $$('[data-video]').forEach(function (frame) {
    var btn = $('[data-video-start]', frame);
    btn.addEventListener('click', function () {
      var id = frame.getAttribute('data-video');
      // YouTube refuses to play inside pages opened straight from a file (file://),
      // so in that case the video opens on YouTube in a new tab instead.
      if (location.protocol === 'file:') {
        window.open('https://www.youtube.com/watch?v=' + id, '_blank', 'noopener');
        toast('The video opened on YouTube in a new tab.');
        return;
      }
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
      iframe.title = frame.getAttribute('data-video-title');
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      iframe.allowFullscreen = true;
      frame.innerHTML = '';
      frame.appendChild(iframe);
      iframe.focus();
    });
  });

  /* ------------------------------------------------------------------------
     13. Swimming words search
     ------------------------------------------------------------------------ */
  var search = $('[data-word-search]');
  if (search) {
    var items = $$('[data-words] > li'), count = $('[data-word-count]'), none = $('[data-word-none]');
    search.addEventListener('input', function () {
      var q = search.value.trim().toLowerCase(), shown = 0;
      items.forEach(function (li) {
        var match = !q || li.getAttribute('data-word').indexOf(q) !== -1;
        li.hidden = !match;
        if (match) { shown++; }
      });
      count.textContent = shown + (shown === 1 ? ' word' : ' words');
      none.hidden = shown > 0;
    });
  }

  /* ------------------------------------------------------------------------
     14. Back-to-top button and "reset my progress"
     ------------------------------------------------------------------------ */
  var toTop = $('[data-to-top]');
  if (toTop) {
    var onScrollTop = function () { toTop.classList.toggle('is-shown', window.scrollY > 900); };
    window.addEventListener('scroll', onScrollTop, { passive: true });
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
      var main = $('#main'); if (main) { main.focus({ preventScroll: true }); }
    });
    onScrollTop();
  }

  $$('[data-progress-reset]').forEach(function (btn) {
    var armed = false, original = btn.textContent, timer;
    btn.addEventListener('click', function () {
      if (!armed) {
        armed = true;
        btn.textContent = 'Click again to reset everything';
        timer = setTimeout(function () { armed = false; btn.textContent = original; }, 4000);
        return;
      }
      clearTimeout(timer);
      store.clearAll();
      armed = false;
      btn.textContent = original;
      toast('Your progress has been reset.');
      setTimeout(function () { location.reload(); }, 900);
    });
  });
})();
