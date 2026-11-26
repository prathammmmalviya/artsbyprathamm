/* =========================================================================
   EXPERIENCE LAYER — animations and small enhancements only.

   IMPORTANT: this file never touches artwork loading, Supabase admin,
   storage, the payment form, the QR timer or any logic in script.js.
   It styles/enhances the DOM after script.js has done its work.
   ========================================================================= */
(() => {
  'use strict';

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);

  if (hasGSAP) window.gsap.registerPlugin(window.ScrollTrigger);
  else document.documentElement.classList.add('no-gsap');

  /* ----------------------------------------------------------------------
     Small shared helpers
     ---------------------------------------------------------------------- */
  let toastTimer = null;
  function toast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function escapeAttr(value) {
    return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /* ----------------------------------------------------------------------
     PAPER MODE — persisted, with a charcoal wipe between themes
     ---------------------------------------------------------------------- */
  function initTheme() {
    const root = document.documentElement;
    const button = $('#theme-toggle');
    let saved = '';
    try { saved = localStorage.getItem('abp_theme') || ''; } catch (_) { /* storage blocked */ }

    function setLabel(theme) {
      if (!button) return;
      const paper = theme === 'paper';
      button.setAttribute('aria-pressed', String(paper));
      const state = $('.theme-toggle-state', button);
      if (state) state.textContent = paper ? 'Switch to charcoal mode' : 'Switch to paper mode';
    }
    function apply(theme) {
      if (theme === 'paper') root.dataset.theme = 'paper';
      else delete root.dataset.theme;
      setLabel(theme);
      try { localStorage.setItem('abp_theme', theme); } catch (_) { /* storage blocked */ }
      if (hasGSAP) window.ScrollTrigger.refresh();
    }

    apply(saved === 'paper' ? 'paper' : 'charcoal');

    if (!button) return;
    let wiping = false;
    button.addEventListener('click', () => {
      if (wiping) return;
      const next = root.dataset.theme === 'paper' ? 'charcoal' : 'paper';
      if (reduced || !hasGSAP) { apply(next); return; }
      const wipe = $('.theme-wipe');
      if (!wipe) { apply(next); return; }
      wiping = true;
      window.gsap.timeline({ onComplete: () => { wiping = false; } })
        .set(wipe, { visibility: 'visible', transformOrigin: 'bottom center', scaleY: 0 })
        .to(wipe, { scaleY: 1, duration: .42, ease: 'power3.inOut' })
        .add(() => apply(next))
        .set(wipe, { transformOrigin: 'top center' })
        .to(wipe, { scaleY: 0, duration: .42, ease: 'power3.inOut' })
        .set(wipe, { visibility: 'hidden' });
    });
  }

  /* ----------------------------------------------------------------------
     PRELOADER — one line draws, logo appears, page reveals
     ---------------------------------------------------------------------- */
  function initPreloader() {
    const preloader = $('#preloader');
    if (!preloader) return;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      document.body.classList.add('is-ready');
      if (hasGSAP && !reduced) window.gsap.to(preloader, { opacity: 0, duration: .5, onComplete: () => preloader.remove() });
      else preloader.remove();
    };

    if (reduced) { finish(); return; }

    let started = false;
    const run = () => {
      if (started || finished) return;
      started = true;
      if (!hasGSAP) { setTimeout(finish, 350); return; }
      const path = $('.preloader-mark path', preloader);
      window.gsap.timeline({ onComplete: finish })
        .fromTo(path, { strokeDasharray: 320, strokeDashoffset: 320 }, { strokeDashoffset: 0, duration: .85, ease: 'power2.inOut' })
        .fromTo('.preloader-word', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .38 }, '-=.25')
        .fromTo('.preloader-line', { scaleX: 0 }, { scaleX: 1, duration: .35, ease: 'power2.out' }, '-=.2')
        .to({}, { duration: .16 });
    };

    // Do not hold the page hostage to slow images.
    window.addEventListener('load', run, { once: true });
    setTimeout(run, 1100);
  }

  /* ----------------------------------------------------------------------
     LENIS — inertia scrolling wired into ScrollTrigger
     ---------------------------------------------------------------------- */
  function initLenis() {
    if (reduced || !window.Lenis) return;
    const lenis = new window.Lenis({ duration: 1.15, lerp: .09, smoothWheel: true });
    window.__portfolioLenis = lenis;

    if (hasGSAP) {
      lenis.on('scroll', window.ScrollTrigger.update);
      window.gsap.ticker.add(time => lenis.raf(time * 1000));
      window.gsap.ticker.lagSmoothing(0);
    } else {
      const raf = time => { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }

    // In-page links use Lenis; the original handlers still run normally.
    $$('a[href^="#"]').forEach(link => {
      link.addEventListener('click', event => {
        const hash = link.getAttribute('href');
        if (!hash || hash === '#') return;
        const target = document.querySelector(hash);
        if (!target) return;
        event.preventDefault();
        lenis.scrollTo(target, { offset: -72 });
      });
    });
  }

  /* ----------------------------------------------------------------------
     HERO — signature pencil stroke-draw of the headline
     ---------------------------------------------------------------------- */
  function initHero() {
    if (!hasGSAP || reduced) return;
    const strokes = $$('.hero-sketch .sketch-stroke');
    const fills = $$('.hero-sketch .sketch-fill');
    const smudges = $$('.hero-sketch .sketch-smudge');
    if (!strokes.length) return;

    window.gsap.set(strokes, { opacity: 1, strokeDasharray: 1500, strokeDashoffset: 1500 });
    window.gsap.set(fills, { opacity: 0 });
    window.gsap.set(smudges, { opacity: 0 });

    window.gsap.timeline({ delay: .35 })
      .to(strokes, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: .16 })
      .to(smudges, { opacity: .17, duration: .45 }, '-=.85')
      .to(fills, { opacity: 1, duration: .55 }, '-=.4')
      .to(smudges, { opacity: 0, duration: .7 }, '-=.3')
      .from('.hero-copy .eyebrow, .hero-intro, .hero-actions', { opacity: 0, y: 20, duration: .7, stagger: .1, ease: 'power3.out' }, '-=1.2')
      .from('.hero-collection-note', { opacity: 0, y: 30, duration: .85, ease: 'power3.out' }, '-=1.25')
      .from('.scroll-cue', { opacity: 0, duration: .5 }, '-=.6');
  }

  /* ----------------------------------------------------------------------
     SCROLL REVEALS — restrained text/line reveals
     ---------------------------------------------------------------------- */
  function initScrollReveals() {
    if (!hasGSAP || reduced) return;
    const gsap = window.gsap;

    $$('[data-reveal]').forEach(el => {
      gsap.from(el, {
        opacity: 0, y: 26, duration: .8, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true }
      });
    });

    // Simple word-level reveal for short, plain-text headings only.
    $$('.process-grid h3, .contact-copy').forEach(el => {
      if (el.dataset.splitDone) return;
      const words = el.textContent.trim().split(/\s+/);
      el.innerHTML = words.map(word => `<span class="split-word"><span>${escapeAttr(word)}</span></span>`).join(' ');
      el.dataset.splitDone = '1';
      gsap.from($$('.split-word > span', el), {
        yPercent: 110, opacity: 0, duration: .75, stagger: .055, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 90%', once: true }
      });
    });
  }

  /* ----------------------------------------------------------------------
     GALLERY ENHANCEMENTS
     Wraps each generated card so save/share buttons are siblings (not
     nested buttons). Everything script.js renders keeps working.
     ---------------------------------------------------------------------- */
  const WISHLIST_KEY = 'abp_wishlist';
  function readWishlist() {
    try { return JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]'); }
    catch (_) { return []; }
  }
  function writeWishlist(list) {
    try { localStorage.setItem(WISHLIST_KEY, JSON.stringify(list)); } catch (_) { /* storage blocked */ }
  }
  function badgeClass(text) {
    const value = String(text || '').toLowerCase();
    if (value.includes('made')) return 'badge-made';
    if (value.includes('available')) return 'badge-available';
    if (value.includes('reserved')) return 'badge-reserved';
    if (value.includes('sold')) return 'badge-sold';
    return 'badge-na';
  }

  function initGallery() {
    const gallery = $('#artwork-gallery');
    if (!gallery) return;

    // Gallery images are CSS backgrounds (set by script.js), so we lazy-load
    // them by only applying the URL when the card is near the viewport.
    const imageObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const image = entry.target;
            if (image.dataset.lazyImage) image.style.setProperty('--art-image', image.dataset.lazyImage);
            imageObserver.unobserve(image);
          });
        }, { rootMargin: '300px 0px' })
      : null;

    let refreshTimer = null;
    const scheduleRefresh = () => {
      if (!hasGSAP) return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => window.ScrollTrigger.refresh(), 120);
    };

    function toggleSave(button, id, title) {
      const list = readWishlist();
      const key = String(id);
      const index = list.indexOf(key);
      if (index > -1) {
        list.splice(index, 1);
        button.classList.remove('saved');
        button.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-label', `Save ${title}`);
        button.textContent = '♡';
        toast('Removed from saved works');
      } else {
        list.push(key);
        button.classList.add('saved');
        button.setAttribute('aria-pressed', 'true');
        button.setAttribute('aria-label', `Remove ${title} from saved works`);
        button.textContent = '♥';
        toast('Saved to your collection');
      }
      writeWishlist(list);
    }

    async function share(card) {
      const title = $('.card-meta h3', card)?.textContent.trim() || 'Artwork by Pratham';
      const wrapper = card.closest('.art-card-wrap');
      const url = `${location.href.split('#')[0]}#${wrapper?.id || 'work'}`;
      const data = { title, text: `${title} — original art by Pratham`, url };
      try {
        if (navigator.share) { await navigator.share(data); return; }
        await navigator.clipboard.writeText(url);
        toast('Link copied to clipboard');
      } catch (error) {
        if (error && error.name === 'AbortError') return;
        try {
          await navigator.clipboard.writeText(url);
          toast('Link copied to clipboard');
        } catch (_) {
          toast(`Copy this link: ${url}`);
        }
      }
    }

    function tiltCard(card, image) {
      if (!finePointer || !hasGSAP || reduced) return;
      const gsap = window.gsap;
      const rotateX = gsap.quickTo(image, 'rotationX', { duration: .45, ease: 'power3.out' });
      const rotateY = gsap.quickTo(image, 'rotationY', { duration: .45, ease: 'power3.out' });
      card.addEventListener('pointermove', event => {
        const rect = card.getBoundingClientRect();
        rotateY(((event.clientX - rect.left) / rect.width - .5) * 8);
        rotateX(-((event.clientY - rect.top) / rect.height - .5) * 8);
      }, { passive: true });
      card.addEventListener('pointerleave', () => { rotateX(0); rotateY(0); });
    }

    function enhance() {
      $$('.art-card', gallery).forEach(card => {
        if (card.dataset.enhanced === '1') return;
        card.dataset.enhanced = '1';

        const id = card.dataset.artId || '';
        const title = $('.card-meta h3', card)?.textContent.trim() || 'this artwork';

        const wrapper = document.createElement('div');
        wrapper.className = 'art-card-wrap';
        wrapper.id = `art-${id}`;
        wrapper.dataset.category = card.dataset.category || 'all';
        card.parentNode.insertBefore(wrapper, card);
        wrapper.appendChild(card);

        // Move the inline background into a CSS variable so we can crossfade
        // graphite -> full detail with opacity only (cheap to animate).
        const image = $('.art-image', card);
        if (image && image.style.backgroundImage) {
          const source = image.style.backgroundImage;
          image.style.backgroundImage = 'none';
          image.dataset.lazyImage = source;
          if (imageObserver) imageObserver.observe(image);
          else image.style.setProperty('--art-image', source);
        }

        const badge = $('.card-sale-row span', card);
        if (badge) badge.classList.add('availability', badgeClass(badge.textContent));

        const actions = document.createElement('div');
        actions.className = 'card-actions';
        const saved = readWishlist().includes(String(id));
        actions.innerHTML = `
          <button type="button" class="save-btn${saved ? ' saved' : ''}" aria-pressed="${saved}" aria-label="${saved ? `Remove ${escapeAttr(title)} from saved works` : `Save ${escapeAttr(title)}`}">${saved ? '♥' : '♡'}</button>
          <button type="button" class="share-btn" aria-label="Share ${escapeAttr(title)}">↗</button>`;
        wrapper.appendChild(actions);

        $('.save-btn', actions).addEventListener('click', event => {
          event.stopPropagation();
          toggleSave(event.currentTarget, id, title);
        });
        $('.share-btn', actions).addEventListener('click', event => {
          event.stopPropagation();
          share(card);
        });

        tiltCard(card, image);
        if (hasGSAP && !reduced) {
          window.gsap.from(wrapper, {
            opacity: 0, y: 34, duration: .7, ease: 'power3.out',
            scrollTrigger: { trigger: wrapper, start: 'top 93%', once: true }
          });
        }
      });
      scheduleRefresh();
    }

    enhance();
    new MutationObserver(enhance).observe(gallery, { childList: true });

    // script.js toggles .hidden on the card; mirror it on its wrapper for FLIP.
    new MutationObserver(mutations => {
      mutations.forEach(mutation => {
        if (mutation.attributeName !== 'hidden') return;
        const card = mutation.target;
        const wrapper = card.parentElement;
        if (wrapper && wrapper.classList.contains('art-card-wrap')) wrapper.hidden = card.hidden;
      });
    }).observe(gallery, { attributes: true, attributeFilter: ['hidden'], subtree: true });

    // Design-friendly empty/slow state if Supabase is slow or unreachable.
    setTimeout(() => {
      if ($('.skeleton-card', gallery)) {
        gallery.innerHTML = '<p class="gallery-loading">No artworks yet — the collection is being prepared. Please check back soon.</p>';
      }
    }, 8000);
  }

  /* ----------------------------------------------------------------------
     FLIP FILTER — capture positions before script.js toggles .hidden,
     then animate the surviving cards into their new places.
     ---------------------------------------------------------------------- */
  function initFlipFilters() {
    if (!hasGSAP || reduced) return;
    document.addEventListener('click', event => {
      const button = event.target.closest('.filter');
      if (!button) return;
      const wrappers = $$('.art-card-wrap');
      const before = new Map(
        wrappers.filter(el => !el.hidden).map(el => [el, el.getBoundingClientRect()])
      );
      requestAnimationFrame(() => requestAnimationFrame(() => {
        wrappers.forEach(el => {
          if (el.hidden) return;
          const previous = before.get(el);
          if (!previous) {
            window.gsap.from(el, { opacity: 0, scale: .96, duration: .4, ease: 'power2.out' });
            return;
          }
          const current = el.getBoundingClientRect();
          const dx = previous.left - current.left;
          const dy = previous.top - current.top;
          if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
          window.gsap.fromTo(el, { x: dx, y: dy }, { x: 0, y: 0, duration: .58, ease: 'power3.inOut', overwrite: true });
        });
        window.ScrollTrigger.refresh();
      }));
    }, true);
  }

  /* ----------------------------------------------------------------------
     SHARED-ELEMENT ZOOM — card image into the artwork details dialog
     ---------------------------------------------------------------------- */
  function initDetailsZoom() {
    if (!hasGSAP || reduced) return;
    let origin = null;
    document.addEventListener('click', event => {
      const card = event.target.closest('.art-card');
      if (!card) return;
      const image = $('.art-image', card) || card;
      origin = image.getBoundingClientRect();
    }, true);

    document.addEventListener('click', () => {
      if (!origin) return;
      const dialog = $('#art-details-dialog');
      const target = $('#details-image');
      const from = origin;
      origin = null;
      if (!dialog || !dialog.open || !target) return;
      requestAnimationFrame(() => {
        const to = target.getBoundingClientRect();
        if (!to.width || !to.height) return;
        window.gsap.fromTo(target,
          {
            x: from.left - to.left,
            y: from.top - to.top,
            scaleX: from.width / to.width,
            scaleY: from.height / to.height,
            opacity: .65,
            transformOrigin: 'top left'
          },
          { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, duration: .6, ease: 'power3.inOut' }
        );
      });
    });

    // Gentle zoom/pan inside the open details panel (fine pointers only).
    const image = $('#details-image');
    if (image && finePointer) {
      const gsap = window.gsap;
      const panX = gsap.quickTo(image, 'x', { duration: .4, ease: 'power3.out' });
      const panY = gsap.quickTo(image, 'y', { duration: .4, ease: 'power3.out' });
      image.addEventListener('pointerenter', () => gsap.to(image, { scale: 1.05, duration: .5, ease: 'power3.out' }));
      image.addEventListener('pointermove', event => {
        const rect = image.getBoundingClientRect();
        panX((event.clientX - rect.left - rect.width / 2) * .035);
        panY((event.clientY - rect.top - rect.height / 2) * .035);
      }, { passive: true });
      image.addEventListener('pointerleave', () => {
        panX(0); panY(0);
        gsap.to(image, { scale: 1, duration: .5, ease: 'power3.out' });
      });
    }

    // Smooth close: animate out, then use the original close() method.
    document.addEventListener('click', event => {
      if (!event.target.closest('#details-close')) return;
      const dialog = $('#art-details-dialog');
      if (!dialog || !dialog.open) return;
      event.stopPropagation();
      window.gsap.to(dialog, {
        opacity: 0, scale: .98, duration: .26, ease: 'power2.in',
        onComplete: () => { dialog.close(); window.gsap.set(dialog, { clearProps: 'opacity,scale' }); }
      });
    }, true);
  }

  /* ----------------------------------------------------------------------
     PROCESS — pinned horizontal steps + sketch building with scroll
     ---------------------------------------------------------------------- */
  function initProcess() {
    if (!hasGSAP || reduced) return;
    const gsap = window.gsap;
    const mm = gsap.matchMedia();

    mm.add('(min-width: 861px)', () => {
      const section = $('#process');
      const viewport = $('.process-viewport');
      const track = $('.process-grid');
      if (!section || !viewport || !track) return () => {};
      const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth + 40);
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${distance() + 160}`,
          pin: true,
          scrub: 1,
          invalidateOnRefresh: true
        }
      });
      return () => { if (tween.scrollTrigger) tween.scrollTrigger.kill(); tween.kill(); };
    });

    const lines = $$('.process-visual .sketch-progress');
    if (lines.length) {
      gsap.to(lines, {
        opacity: 1, stagger: .25, ease: 'none',
        scrollTrigger: { trigger: '#process', start: 'top 75%', end: 'bottom 55%', scrub: true }
      });
    }
  }

  /* ----------------------------------------------------------------------
     ABOUT — parallax portrait + very light charcoal dust (desktop only)
     ---------------------------------------------------------------------- */
  function initAbout() {
    if (!hasGSAP || reduced) return;
    const gsap = window.gsap;
    const photo = $('.about-photo-placeholder');
    if (photo) {
      gsap.fromTo(photo, { y: 28 }, {
        y: -28, ease: 'none',
        scrollTrigger: { trigger: '#about', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
    if (!finePointer) return;

    const canvas = $('.dust-canvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, particles = [], frame = null, active = false;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width; height = rect.height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles = Array.from({ length: 34 }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        r: Math.random() * 1.3 + .3, speed: Math.random() * .22 + .07,
        alpha: Math.random() * .22 + .05
      }));
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach(p => {
        p.y -= p.speed;
        p.x += Math.sin(p.y * .02) * .07;
        if (p.y < -4) { p.y = height + 4; p.x = Math.random() * width; }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(232, 226, 212, ${p.alpha})`;
        ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    }
    const observer = new IntersectionObserver(entries => {
      const visible = entries[0] && entries[0].isIntersecting;
      if (visible && !active) { active = true; resize(); draw(); }
      else if (!visible && active) { active = false; cancelAnimationFrame(frame); }
    }, { threshold: .05 });
    observer.observe(canvas);
    window.addEventListener('resize', () => { if (active) resize(); }, { passive: true });
  }

  /* ----------------------------------------------------------------------
     CURSOR + MAGNETIC BUTTONS — fine pointers only
     ---------------------------------------------------------------------- */
  function initCursor() {
    if (!finePointer || reduced || !hasGSAP) return;
    const cursor = $('.cursor');
    if (!cursor) return;
    const gsap = window.gsap;
    const moveX = gsap.quickTo(cursor, 'x', { duration: .22, ease: 'power3.out' });
    const moveY = gsap.quickTo(cursor, 'y', { duration: .22, ease: 'power3.out' });

    window.addEventListener('pointermove', event => {
      moveX(event.clientX);
      moveY(event.clientY);
      cursor.classList.add('visible');
    }, { passive: true });
    document.addEventListener('pointerover', event => {
      cursor.classList.toggle('is-view', !!event.target.closest('.art-card'));
    });
    document.addEventListener('mouseleave', () => cursor.classList.remove('visible'));
  }

  function initMagnetic() {
    if (!finePointer || reduced || !hasGSAP) return;
    const gsap = window.gsap;
    $$('.explore-artwork-switch, .contact-method, .back-to-top').forEach(el => {
      const moveX = gsap.quickTo(el, 'x', { duration: .35, ease: 'power3.out' });
      const moveY = gsap.quickTo(el, 'y', { duration: .35, ease: 'power3.out' });
      el.addEventListener('pointermove', event => {
        const rect = el.getBoundingClientRect();
        moveX((event.clientX - rect.left - rect.width / 2) * .1);
        moveY((event.clientY - rect.top - rect.height / 2) * .1);
      }, { passive: true });
      el.addEventListener('pointerleave', () => { moveX(0); moveY(0); });
    });
  }

  /* ----------------------------------------------------------------------
     COMMISSION ENQUIRY — prefilled email and WhatsApp drafts
     ---------------------------------------------------------------------- */
  function initCommission() {
    const form = $('#commission-form');
    if (!form) return;
    const email = window.PORTFOLIO_EMAIL || 'artsbyprathamm@gmail.com';
    const whatsappNumber = '918989552476'; // from the configured UPI ID; change here if needed

    const compose = () => {
      const name = $('#commission-name').value.trim() || 'Your name';
      const reply = $('#commission-email').value.trim();
      const type = $('#commission-type').value;
      const details = $('#commission-message').value.trim() || 'Please share availability, size options and pricing.';
      return `Hello Pratham,\n\nI would like to enquire about a ${type.toLowerCase()}.\n\nName: ${name}\nEmail: ${reply || 'not provided'}\n\nDetails: ${details}\n\nThank you!`;
    };
    const status = text => { const el = $('#commission-status'); if (el) el.textContent = text; };

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const subject = encodeURIComponent(`Commission enquiry — ${$('#commission-type').value}`);
      window.location.href = `mailto:${email}?subject=${subject}&body=${encodeURIComponent(compose())}`;
      status('Your email draft is ready — press send to complete the enquiry.');
    });

    $('#commission-whatsapp')?.addEventListener('click', () => {
      if (!form.reportValidity()) return;
      window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(compose())}`, '_blank', 'noopener');
      status('Your WhatsApp draft is ready in a new tab.');
    });
  }

  /* ----------------------------------------------------------------------
     DIALOG COMFORT — let Lenis pause while a dialog is open
     ---------------------------------------------------------------------- */
  function initDialogs() {
    const dialogs = $$('dialog');
    $$('dialog img').forEach(image => image.setAttribute('loading', 'lazy'));
    dialogs.forEach(dialog => {
      dialog.setAttribute('data-lenis-prevent', '');
      dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener('toggle', () => {
        const anyOpen = dialogs.some(item => item.open);
        document.body.classList.toggle('dialog-open', anyOpen);
        if (window.__portfolioLenis) {
          if (anyOpen) window.__portfolioLenis.stop();
          else window.__portfolioLenis.start();
        }
      });
    });
  }

  /* ----------------------------------------------------------------------
     SIDE PROGRESS PENCIL
     ---------------------------------------------------------------------- */
  function initProgressRail() {
    const pencil = $('.progress-pencil');
    if (!pencil) return;
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      pencil.style.transform = `scaleY(${Math.max(.02, progress)})`;
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  /* ----------------------------------------------------------------------
     BOOT
     ---------------------------------------------------------------------- */
  initTheme();
  initPreloader();
  initLenis();
  initHero();
  initScrollReveals();
  initGallery();
  initFlipFilters();
  initDetailsZoom();
  initProcess();
  initAbout();
  initCursor();
  initMagnetic();
  initCommission();
  initDialogs();
  initProgressRail();
})();
