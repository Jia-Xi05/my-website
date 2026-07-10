(function () {
  'use strict';

  function reducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /* ================= View navigation ================= */
  var navItems = document.querySelectorAll('.nav-item');
  var views = document.querySelectorAll('.view');
  var validViews = Array.prototype.map.call(navItems, function (el) {
    return el.getAttribute('data-view');
  });

  function resetScroll() {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }

  function goTo(view, opts) {
    var shouldReset = !opts || !opts.silent;

    /* Reset before changing document height so long-to-short view changes
       do not get clamped by the browser and feel like a sudden jump. */
    if (shouldReset) {
      resetScroll();
    }

    views.forEach(function (el) {
      el.classList.toggle('active', el.id === 'view-' + view);
    });

    navItems.forEach(function (el) {
      var active = el.getAttribute('data-view') === view;
      el.classList.toggle('active', active);
      if (active) {
        el.setAttribute('aria-current', 'page');
        el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
        document.title = view === 'home'
          ? 'Jia-Xi Yang — Academic Homepage'
          : el.textContent.trim() + ' — Jia-Xi Yang';
      } else {
        el.removeAttribute('aria-current');
      }
    });

    /* Run once more after layout is complete. Every view also has a stable
       minimum scroll length, so the scrollbar no longer disappears. */
    if (shouldReset) {
      window.requestAnimationFrame(function () {
        resetScroll();
        window.dispatchEvent(new Event('scroll'));
      });
    }
  }

  navItems.forEach(function (el) {
    el.addEventListener('click', function () {
      var view = el.getAttribute('data-view');
      if (window.location.hash === '#' + view) {
        goTo(view);
      } else {
        window.location.hash = view;
      }
    });
  });

  function viewFromHash() {
    var hash = window.location.hash.replace('#', '');
    return validViews.indexOf(hash) !== -1 ? hash : 'home';
  }

  window.addEventListener('hashchange', function () {
    goTo(viewFromHash());
  });

  goTo(viewFromHash(), { silent: true });

  /* ================= Accordion (Coursework) ================= */
  (function initAccordion() {
    var items = document.querySelectorAll('.accordion-item');
    items.forEach(function (item) {
      var trigger = item.querySelector('.accordion-trigger');
      var panel = item.querySelector('.accordion-panel');
      if (!trigger || !panel) return;

      trigger.addEventListener('click', function () {
        var willOpen = !item.classList.contains('is-open');
        item.classList.toggle('is-open', willOpen);
        trigger.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        if (willOpen) {
          panel.removeAttribute('inert');
        } else {
          panel.setAttribute('inert', '');
        }
      });
    });
  })();

  /* ================= Scroll reveal ================= */
  (function initScrollReveal() {
    var els = document.querySelectorAll('[data-reveal]');
    if (!els.length) return;

    if (reducedMotion() || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    els.forEach(function (el) { observer.observe(el); });
  })();

  /* ================= Scroll progress bar ================= */
  (function initScrollProgress() {
    var bar = document.querySelector('[data-scroll-progress]');
    if (!bar) return;

    function update() {
      var doc = document.documentElement;
      var scrollable = doc.scrollHeight - doc.clientHeight;
      var pct = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
      bar.style.width = Math.min(100, Math.max(0, pct)) + '%';
    }

    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  })();

  /* ================= Back to top ================= */
  (function initBackToTop() {
    var btn = document.querySelector('[data-back-to-top]');
    if (!btn) return;
    var threshold = 480;

    function update() {
      btn.classList.toggle('is-visible', window.scrollY > threshold);
    }

    window.addEventListener('scroll', update, { passive: true });
    update();

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    });
  })();

  /* ================= Projects: category filter ================= */
  (function initProjectFilter() {
    var bar = document.querySelector('[data-proj-filter-bar]');
    var grid = document.querySelector('[data-proj-grid]');
    var emptyState = document.querySelector('[data-proj-empty]');
    if (!bar || !grid) return;

    var buttons = bar.querySelectorAll('.proj-filter-btn');
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.proj-card'));

    /* FLIP helpers: grid auto-placement repacks cards the instant one is
       added to/removed from the flow, which would otherwise read as a
       snap. Capture positions before the DOM change, then invert+play so
       surviving cards visibly slide into their new slot. */
    function captureRects() {
      var rects = new Map();
      cards.forEach(function (card) {
        if (!card.classList.contains('is-filter-collapsed')) {
          rects.set(card, card.getBoundingClientRect());
        }
      });
      return rects;
    }

    function playReflow(before) {
      cards.forEach(function (card) {
        var from = before.get(card);
        if (!from || card.classList.contains('is-filter-collapsed')) return;
        var to = card.getBoundingClientRect();
        var dx = from.left - to.left;
        var dy = from.top - to.top;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        card.style.transition = 'none';
        card.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
        void card.offsetHeight;
        card.style.transition = '';
        requestAnimationFrame(function () {
          card.style.transform = '';
        });
      });
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var filter = btn.getAttribute('data-filter');
        var instant = reducedMotion();
        var beforeShow = captureRects();

        buttons.forEach(function (b) {
          var active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        var visibleCount = 0;
        var toCollapse = [];
        cards.forEach(function (card) {
          var match = filter === 'all' || card.getAttribute('data-category') === filter;
          if (match) visibleCount++;

          if (match) {
            /* Re-enter the grid flow immediately (so the layout reflows and
               closes any gap), then fade in on the next frame. */
            card.classList.remove('is-filter-collapsed');
            if (instant) {
              card.classList.remove('is-filter-hidden');
            } else {
              void card.offsetHeight;
              requestAnimationFrame(function () {
                card.classList.remove('is-filter-hidden');
              });
            }
          } else {
            card.classList.add('is-filter-hidden');
            if (instant) {
              card.classList.add('is-filter-collapsed');
            } else {
              toCollapse.push(card);
            }
          }
        });

        if (emptyState) {
          emptyState.hidden = visibleCount !== 0;
        }

        if (instant) return;

        /* Cards that just popped back into flow may have pushed siblings
           into a new slot this tick — slide those from their old spot. */
        playReflow(beforeShow);

        if (toCollapse.length) {
          /* Wait for the fade/scale-out transition to finish before
             removing the card from the grid flow, so remaining cards
             reflow into place instead of leaving a gap. */
          window.setTimeout(function () {
            var beforeCollapse = captureRects();
            toCollapse.forEach(function (card) {
              if (card.classList.contains('is-filter-hidden')) {
                card.classList.add('is-filter-collapsed');
              }
            });
            playReflow(beforeCollapse);
          }, 320);
        }
      });
    });
  })();

  /* ================= Projects: detail drawer ================= */
  (function initProjectDrawer() {
    var overlay = document.querySelector('[data-drawer-overlay]');
    var drawer = document.querySelector('[data-drawer]');
    var closeBtn = document.querySelector('[data-drawer-close]');
    var openButtons = document.querySelectorAll('[data-open-drawer]');
    if (!overlay || !drawer || !openButtons.length) return;

    var fields = {
      tag: drawer.querySelector('[data-drawer-tag]'),
      status: drawer.querySelector('[data-drawer-status]'),
      title: drawer.querySelector('[data-drawer-title]'),
      summary: drawer.querySelector('[data-drawer-summary]'),
      period: drawer.querySelector('[data-drawer-period]'),
      org: drawer.querySelector('[data-drawer-org]'),
      grant: drawer.querySelector('[data-drawer-grant]'),
      grantLabel: drawer.querySelector('[data-drawer-grant-label]'),
      tech: drawer.querySelector('[data-drawer-tech]')
    };

    var lastFocused = null;

    function populateFromCard(card) {
      var tag = card.querySelector('.proj-tag');
      var status = card.querySelector('.proj-status');
      var title = card.querySelector('.proj-title');
      var summary = card.querySelector('.proj-summary');
      var period = card.querySelector('[data-meta="period"]');
      var org = card.querySelector('[data-meta="org"]');
      var grant = card.querySelector('[data-meta="grant"]');
      var techTags = card.querySelectorAll('.tech-tag');

      if (fields.tag) fields.tag.textContent = tag ? tag.textContent : '';
      if (fields.status) {
        fields.status.textContent = status ? status.textContent : '';
        fields.status.setAttribute('style', status ? status.getAttribute('style') || '' : '');
      }
      if (fields.title) fields.title.textContent = title ? title.textContent : '';
      if (fields.summary) fields.summary.textContent = summary ? summary.textContent : '';
      if (fields.period) fields.period.textContent = period ? period.textContent.trim() : '';
      if (fields.org) fields.org.textContent = org ? org.textContent.trim() : '';
      if (fields.grant) fields.grant.textContent = grant ? grant.textContent.trim() : '';
      if (fields.grantLabel && grant) {
        var grantRow = grant.closest('.proj-meta-row');
        var grantLabel = grantRow ? grantRow.querySelector('.proj-meta-label') : null;
        fields.grantLabel.textContent = grantLabel ? grantLabel.textContent : 'Grant No.';
      }
      if (fields.tech) {
        fields.tech.innerHTML = '';
        techTags.forEach(function (tagEl) {
          fields.tech.appendChild(tagEl.cloneNode(true));
        });
      }
    }

    function lockScroll(lock) {
      document.documentElement.style.overflow = lock ? 'hidden' : '';
      document.body.style.overflow = lock ? 'hidden' : '';
    }

    function openDrawer(card) {
      lastFocused = document.activeElement;
      populateFromCard(card);
      overlay.hidden = false;
      requestAnimationFrame(function () {
        overlay.classList.add('is-visible');
        drawer.classList.add('is-open');
      });
      drawer.setAttribute('aria-hidden', 'false');
      lockScroll(true);
      if (closeBtn) closeBtn.focus();
      document.addEventListener('keydown', onKeydown);
    }

    function closeDrawer() {
      overlay.classList.remove('is-visible');
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      lockScroll(false);
      document.removeEventListener('keydown', onKeydown);
      var hideDelay = reducedMotion() ? 0 : 350;
      window.setTimeout(function () {
        overlay.hidden = true;
      }, hideDelay);
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus();
      }
    }

    function onKeydown(e) {
      if (e.key === 'Escape') {
        closeDrawer();
        return;
      }
      if (e.key !== 'Tab') return;

      var focusable = drawer.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    openButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.proj-card');
        if (card) openDrawer(card);
      });
    });

    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    overlay.addEventListener('click', closeDrawer);
  })();

  /* ================= Projects: cards show only leading keywords =================
     The full list stays in the card DOM (the drawer reads it); extras are
     hidden on the card and summarised by a "+N" chip. */
  (function initCardTagTrim() {
    var CARD_MAX_TAGS = 3;
    var groups = document.querySelectorAll('.proj-card .proj-tech-tags');

    groups.forEach(function (group) {
      var tags = group.querySelectorAll('.tech-tag');
      if (tags.length <= CARD_MAX_TAGS) return;

      for (var i = CARD_MAX_TAGS; i < tags.length; i++) {
        tags[i].classList.add('is-extra-tag');
      }

      var more = document.createElement('span');
      more.className = 'pill tech-tag-more';
      more.textContent = '+' + (tags.length - CARD_MAX_TAGS);
      more.setAttribute('title', 'See "View details" for the full list');
      group.appendChild(more);
    });
  })();

  /* ================= Stats: count-up on reveal ================= */
  (function initCountUp() {
    var els = document.querySelectorAll('[data-countup]');
    if (!els.length || reducedMotion() || !('IntersectionObserver' in window)) return;

    function pad(value, length) {
      var s = String(value);
      while (s.length < length) s = '0' + s;
      return s;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        observer.unobserve(el);

        var text = el.textContent.trim();
        var target = parseInt(text, 10);
        if (isNaN(target)) return;
        var length = text.length;
        var duration = 700;
        var start = null;

        function step(ts) {
          if (start === null) start = ts;
          var progress = Math.min(1, (ts - start) / duration);
          var eased = 1 - Math.pow(1 - progress, 3);
          el.textContent = pad(Math.round(target * eased), length);
          if (progress < 1) window.requestAnimationFrame(step);
        }
        window.requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });

    els.forEach(function (el) { observer.observe(el); });
  })();

  /* ================= Accordion: credit bars fill on reveal ================= */
  (function initBarFill() {
    var bars = document.querySelectorAll('.accordion-bar-fill');
    if (!bars.length || reducedMotion() || !('IntersectionObserver' in window)) return;

    bars.forEach(function (bar) {
      bar.setAttribute('data-target-width', bar.style.width);
      bar.style.width = '0%';
      bar.style.transition = 'width 0.7s cubic-bezier(0.22, 0.61, 0.36, 1)';
    });

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var bar = entry.target;
        observer.unobserve(bar);
        window.requestAnimationFrame(function () {
          bar.style.width = bar.getAttribute('data-target-width');
        });
      });
    }, { threshold: 0.4 });

    bars.forEach(function (bar) { observer.observe(bar); });
  })();

  /* ================= Skills tags -> project filter shortcuts ================= */
  (function initSkillLinks() {
    var links = document.querySelectorAll('[data-goto-filter]');
    if (!links.length) return;

    links.forEach(function (el) {
      el.addEventListener('click', function () {
        var filter = el.getAttribute('data-goto-filter');
        if (window.location.hash === '#projects') {
          goTo('projects');
        } else {
          window.location.hash = 'projects';
        }
        window.setTimeout(function () {
          var btn = document.querySelector('.proj-filter-btn[data-filter="' + filter + '"]');
          if (btn) btn.click();
        }, 60);
      });
    });
  })();
})();
