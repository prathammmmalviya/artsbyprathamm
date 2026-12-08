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

  // Never let the browser restore a stale scroll position on reload.
  if ('scrollRestoration' in history) {
    try { history.scrollRestoration = 'manual'; } catch (_) { /* ignore */ }
  }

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
     SAFE REVEALS — content stays visible until it is about to enter.
     If an observer or animation ever fails, nothing is left hidden.
     ---------------------------------------------------------------------- */
  const revealVars = new WeakMap();
  const revealObserver = ('IntersectionObserver' in window)
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          revealObserver.unobserve(entry.target);
          playReveal(entry.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.01 })
    : null;

  function playReveal(el) {
    if (!el || el.dataset.revealPlayed === '1') return;
    el.dataset.revealPlayed = '1';
    const vars = revealVars.get(el);
    if (!vars) return;
    window.gsap.from(el, vars);
  }

  function revealOnScroll(elements, vars) {
    if (!hasGSAP || reduced) return;
    elements.forEach(el => {
      if (!el || el.dataset.revealArmed === '1') return;
      el.dataset.revealArmed = '1';
      revealVars.set(el, { ...vars, clearProps: 'opacity,transform' });
      if (!revealObserver || el.getBoundingClientRect().top < window.innerHeight) playReveal(el);
      else revealObserver.observe(el);
    });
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
    let backstop = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(backstop);
      document.body.classList.add('is-ready');
      window.dispatchEvent(new Event('abp:ready'));
      if (hasGSAP && !reduced) window.gsap.to(preloader, { opacity: 0, duration: .5, onComplete: () => preloader.remove() });
      else preloader.remove();
    };

    // CSS already fades the overlay after 3.2s; this is the JS mirror.
    backstop = setTimeout(finish, 4200);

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

    // script.js also listens for this button; stop before its native smooth
    // scroll so Lenis remains the only thing moving the page.
    document.addEventListener('click', event => {
      if (!event.target.closest('#back-to-top')) return;
      event.preventDefault();
      event.stopPropagation();
      lenis.scrollTo(0);
    }, true);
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

    let started = false;
    const start = () => {
      if (started) return;
      started = true;

      window.gsap.set(strokes, { opacity: 1, strokeDasharray: 1500, strokeDashoffset: 1500 });
      window.gsap.set(fills, { opacity: 0 });
      window.gsap.set(smudges, { opacity: 0 });

      window.gsap.timeline({ delay: .15 })
        .to(strokes, { strokeDashoffset: 0, duration: 1.6, ease: 'power2.inOut', stagger: .16 })
        .to(smudges, { opacity: .17, duration: .45 }, '-=.85')
        .to(fills, { opacity: 1, duration: .55 }, '-=.4')
        .to(smudges, { opacity: 0, duration: .7 }, '-=.3')
        .from('.hero-copy .eyebrow, .hero-intro, .hero-actions', { opacity: 0, y: 20, duration: .7, stagger: .1, ease: 'power3.out' }, '-=1.2')
        .from('.hero-collection-note', { opacity: 0, y: 30, duration: .85, ease: 'power3.out' }, '-=1.25')
        .from('.scroll-cue', { opacity: 0, duration: .5 }, '-=.6');
    };

    // Play the signature draw after the preloader, not behind it.
    if (document.body.classList.contains('is-ready')) start();
    else {
      window.addEventListener('abp:ready', start, { once: true });
      setTimeout(start, 4200);
    }
  }

  /* ----------------------------------------------------------------------
     HERO ATMOSPHERE — drifting graphite dust + gentle pointer parallax
     ---------------------------------------------------------------------- */
  function initHeroDust() {
    if (reduced) return;
    const canvas = $('#hero-dust');
    const hero = $('#home');
    if (!canvas || !hero || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let width = 0, height = 0, particles = [], frame = null, active = false;
    const pointer = { x: -9999, y: -9999 };
    // Lighter particle count and pixel ratio on phones keeps it smooth.
    const particleCount = finePointer ? 42 : 20;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5);
      width = rect.width; height = rect.height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles = Array.from({ length: particleCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.4 + .35,
        vx: (Math.random() - .5) * .12,
        vy: -(Math.random() * .2 + .05),
        alpha: Math.random() * .25 + .05
      }));
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach(p => {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const distance = Math.hypot(dx, dy);
        // Dust leans towards the pointer, then drifts back into its own current.
        if (distance < 150 && distance > 0) {
          p.x += (dx / distance) * .28;
          p.y += (dy / distance) * .28;
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -6) { p.y = height + 6; p.x = Math.random() * width; }
        if (p.x < -6) p.x = width + 6;
        if (p.x > width + 6) p.x = -6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(180, 148, 111, ${p.alpha})`;
        ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    }

    const observer = new IntersectionObserver(entries => {
      const visible = entries[0] && entries[0].isIntersecting;
      if (visible && !active) { active = true; resize(); draw(); }
      else if (!visible && active) { active = false; cancelAnimationFrame(frame); }
    }, { threshold: .02 });
    observer.observe(hero);

    const followPointer = event => {
      const rect = hero.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };
    const releasePointer = () => { pointer.x = -9999; pointer.y = -9999; };
    hero.addEventListener('pointermove', followPointer, { passive: true });
    hero.addEventListener('pointerdown', followPointer, { passive: true });
    hero.addEventListener('pointerup', releasePointer, { passive: true });
    hero.addEventListener('pointercancel', releasePointer, { passive: true });
    hero.addEventListener('pointerleave', releasePointer);
    window.addEventListener('resize', () => { if (active) resize(); }, { passive: true });
  }

  function initHeroParallax() {
    if (!hasGSAP || reduced) return;
    const hero = $('#home');
    if (!hero) return;
    const gsap = window.gsap;
    const note = $('.hero-collection-note', hero);
    const bg = $('.pencil-bg', hero);
    if (!note && !bg) return;

    // Scroll parallax works on touch too; pointer parallax adds the desktop layer.
    if (bg) {
      gsap.to(bg, {
        yPercent: 9, ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
      });
    }
    if (note) {
      gsap.to(note, {
        yPercent: -5, ease: 'none',
        scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true }
      });
    }

    const noteX = note ? gsap.quickTo(note, 'x', { duration: .9, ease: 'power3.out' }) : null;
    const noteY = note ? gsap.quickTo(note, 'y', { duration: .9, ease: 'power3.out' }) : null;
    const bgX = bg ? gsap.quickTo(bg, 'x', { duration: 1.4, ease: 'power3.out' }) : null;
    const bgY = bg ? gsap.quickTo(bg, 'y', { duration: 1.4, ease: 'power3.out' }) : null;

    // Wait for the signature intro to finish before taking over transforms.
    let ready = false;
    window.setTimeout(() => { ready = true; }, 2200);

    hero.addEventListener('pointermove', event => {
      if (!ready) return;
      const rect = hero.getBoundingClientRect();
      const nx = (event.clientX - rect.left) / rect.width - .5;
      const ny = (event.clientY - rect.top) / rect.height - .5;
      if (noteX) noteX(nx * 16);
      if (noteY) noteY(ny * 14);
      if (bgX) bgX(nx * -22);
      if (bgY) bgY(ny * -16);
    }, { passive: true });
    hero.addEventListener('pointerleave', () => {
      if (noteX) noteX(0);
      if (noteY) noteY(0);
      if (bgX) bgX(0);
      if (bgY) bgY(0);
    });
  }

  /* ----------------------------------------------------------------------
     SCROLL REVEALS — restrained text/line reveals
     ---------------------------------------------------------------------- */
  function initScrollReveals() {
    if (!hasGSAP || reduced) return;

    revealOnScroll($$('[data-reveal]'), {
      opacity: 0, y: 26, duration: .8, ease: 'power3.out'
    });

    // Section-level reveals also run on phones, where pointer effects are limited.
    revealOnScroll($$('.section-heading, .filters, .about-mark, .about-content, .about-side, .process-visual, .contact-methods, .commission-form, .contact-social, .gallery-hint'), {
      opacity: 0, y: 24, duration: .8, ease: 'power3.out'
    });

    // Simple word-level reveal for short, plain-text headings only.
    $$('.process-grid h3, .contact-copy').forEach(el => {
      if (el.dataset.splitDone) return;
      const words = el.textContent.trim().split(/\s+/);
      el.innerHTML = words.map(word => `<span class="split-word"><span>${escapeAttr(word)}</span></span>`).join(' ');
      el.dataset.splitDone = '1';
      revealOnScroll($$('.split-word > span', el), {
        yPercent: 110, opacity: 0, duration: .75, stagger: .055, ease: 'power3.out'
      });
    });
  }

  /* ----------------------------------------------------------------------
     MARQUEE — reacts to scroll speed, reverses on scroll-up, pauses on hover
     ---------------------------------------------------------------------- */
  function initMarquee() {
    if (!hasGSAP || reduced) return;
    const track = $('.marquee-track');
    const strip = $('.marquee-strip');
    if (!track || !strip) return;
    const gsap = window.gsap;

    track.classList.add('js-marquee');
    const tween = gsap.to(track, { xPercent: -50, duration: 30, ease: 'none', repeat: -1 });
    let target = 1;
    let hovered = false;
    let settle = null;

    strip.addEventListener('pointerenter', () => { hovered = true; });
    strip.addEventListener('pointerleave', () => { hovered = false; });
    window.ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: self => {
        const velocity = self.getVelocity();
        target = Math.abs(velocity) > 40 ? gsap.utils.clamp(-3, 4.5, 1 + velocity / 1000) : 1;
        clearTimeout(settle);
        settle = setTimeout(() => { target = 1; }, 180);
      }
    });
    gsap.ticker.add(() => {
      const goal = hovered ? 0 : target;
      tween.timeScale(tween.timeScale() + (goal - tween.timeScale()) * .08);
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

  // A tiny shower of graphite specks when a work is saved.
  function burstFrom(button) {
    if (!hasGSAP || reduced || !button) return;
    const gsap = window.gsap;
    const rect = button.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    gsap.fromTo(button, { scale: .72 }, {
      scale: 1, duration: .45, ease: 'back.out(3)',
      onComplete: () => gsap.set(button, { clearProps: 'transform' })
    });

    for (let i = 0; i < 9; i++) {
      const dot = document.createElement('span');
      dot.className = 'save-burst';
      dot.setAttribute('aria-hidden', 'true');
      document.body.appendChild(dot);
      const angle = (Math.PI * 2 * i) / 9 + Math.random() * .5;
      const distance = 20 + Math.random() * 22;
      gsap.set(dot, { x: cx, y: cy, scale: 1 });
      gsap.to(dot, {
        x: cx + Math.cos(angle) * distance,
        y: cy + Math.sin(angle) * distance,
        opacity: 0, scale: 0,
        duration: .5 + Math.random() * .25, ease: 'power2.out',
        onComplete: () => dot.remove()
      });
    }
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
        burstFrom(button);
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
      if (!hasGSAP || reduced) return;
      const gsap = window.gsap;
      // Desktop gets a fuller tilt; a tap-and-drag on touch gets a gentler one.
      const strength = finePointer ? 8 : 5.5;
      const rotateX = gsap.quickTo(image, 'rotationX', { duration: .45, ease: 'power3.out' });
      const rotateY = gsap.quickTo(image, 'rotationY', { duration: .45, ease: 'power3.out' });
      const reset = () => {
        rotateX(0); rotateY(0);
        card.classList.remove('is-touched');
      };
      const tilt = event => {
        const rect = card.getBoundingClientRect();
        rotateY(((event.clientX - rect.left) / rect.width - .5) * strength);
        rotateX(-((event.clientY - rect.top) / rect.height - .5) * strength);
      };
      card.addEventListener('pointerdown', event => {
        card.classList.add('is-touched');
        tilt(event);
      }, { passive: true });
      card.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' && event.buttons === 0) return;
        tilt(event);
      }, { passive: true });
      card.addEventListener('pointerup', reset, { passive: true });
      card.addEventListener('pointercancel', reset, { passive: true });
      card.addEventListener('pointerleave', reset);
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

        // A soft spotlight follows the pointer over the drawing.
        if (image) {
          const spotlight = document.createElement('span');
          spotlight.className = 'spotlight';
          spotlight.setAttribute('aria-hidden', 'true');
          image.appendChild(spotlight);
          const moveSpot = event => {
            const rect = image.getBoundingClientRect();
            image.style.setProperty('--spot-x', `${((event.clientX - rect.left) / rect.width) * 100}%`);
            image.style.setProperty('--spot-y', `${((event.clientY - rect.top) / rect.height) * 100}%`);
          };
          image.addEventListener('pointerenter', moveSpot, { passive: true });
          image.addEventListener('pointerdown', moveSpot, { passive: true });
          image.addEventListener('pointermove', moveSpot, { passive: true });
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
        revealOnScroll([wrapper], {
          opacity: 0, y: 34, duration: .7, ease: 'power3.out'
        });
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
     FILTER INDICATOR — the active rule glides between categories
     ---------------------------------------------------------------------- */
  function initFilterIndicator() {
    const filters = $('.filters');
    const indicator = filters && $('.filter-indicator', filters);
    if (!filters || !indicator) return;
    let frame = null;

    const position = () => {
      const active = $('.filter.active', filters);
      if (!active) return;
      indicator.style.width = `${active.offsetWidth}px`;
      indicator.style.transform = `translateX(${active.offsetLeft}px)`;
      indicator.style.opacity = '1';
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(position); };

    filters.addEventListener('click', event => {
      if (event.target.closest('.filter')) setTimeout(schedule, 30);
    });
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('load', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule).catch(() => {});
    schedule();

    // Pop the artwork count whenever the original filter logic updates it.
    const count = $('#work-count');
    if (count && hasGSAP && !reduced) {
      new MutationObserver(() => {
        window.gsap.fromTo(count, { scale: 1.4 }, {
          scale: 1, duration: .45, ease: 'back.out(2.5)', clearProps: 'transform'
        });
      }).observe(count, { childList: true, characterData: true, subtree: true });
    }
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

    // Gentle peek/pan inside the open details panel — hover or touch-drag.
    const image = $('#details-image');
    if (image) {
      const gsap = window.gsap;
      const panX = gsap.quickTo(image, 'x', { duration: .4, ease: 'power3.out' });
      const panY = gsap.quickTo(image, 'y', { duration: .4, ease: 'power3.out' });
      const zoomIn = () => gsap.to(image, { scale: 1.05, duration: .5, ease: 'power3.out' });
      const reset = () => {
        panX(0); panY(0);
        gsap.to(image, { scale: 1, duration: .5, ease: 'power3.out' });
      };
      image.addEventListener('pointerenter', zoomIn);
      image.addEventListener('pointerdown', zoomIn);
      image.addEventListener('pointermove', event => {
        if (event.pointerType === 'touch' && event.buttons === 0) return;
        const rect = image.getBoundingClientRect();
        panX((event.clientX - rect.left - rect.width / 2) * .035);
        panY((event.clientY - rect.top - rect.height / 2) * .035);
      }, { passive: true });
      image.addEventListener('pointerup', () => { if (!finePointer) reset(); });
      image.addEventListener('pointercancel', reset);
      image.addEventListener('pointerleave', reset);
    }

    // Smooth close: animate the contents, then use the original close().
    document.addEventListener('click', event => {
      if (!event.target.closest('#details-close')) return;
      const dialog = $('#art-details-dialog');
      if (!dialog || !dialog.open) return;
      event.stopPropagation();
      const panel = $('.details-layout', dialog) || dialog.firstElementChild || dialog;
      window.gsap.to(panel, {
        opacity: 0, y: 10, duration: .22, ease: 'power2.in',
        onComplete: () => {
          dialog.close();
          window.gsap.set(panel, { clearProps: 'opacity,y' });
        }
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
      let tween = null;

      // Only pin when the three steps are actually wider than the screen.
      // On very wide monitors they fit, so a pin would just freeze the page.
      const build = () => {
        if (tween) {
          if (tween.scrollTrigger) tween.scrollTrigger.kill();
          tween.kill();
          tween = null;
        }
        gsap.set(track, { clearProps: 'transform' });
        const travel = track.scrollWidth - viewport.clientWidth + 40;
        if (travel < 60) return;
        tween = gsap.to(track, {
          x: () => -Math.max(0, track.scrollWidth - viewport.clientWidth + 40),
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${Math.max(0, track.scrollWidth - viewport.clientWidth + 40) + 160}`,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true
          }
        });
      };

      build();

      // Rebuild when the window changes size by a meaningful amount.
      let lastWidth = window.innerWidth;
      let resizeTimer = null;
      const onResize = () => {
        if (Math.abs(window.innerWidth - lastWidth) < 80) return;
        lastWidth = window.innerWidth;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(build, 250);
      };
      window.addEventListener('resize', onResize);

      return () => {
        window.removeEventListener('resize', onResize);
        clearTimeout(resizeTimer);
        if (tween) {
          if (tween.scrollTrigger) tween.scrollTrigger.kill();
          tween.kill();
        }
        gsap.set(track, { clearProps: 'transform' });
      };
    });

    // On phones/tablets the steps stack, so reveal them as they arrive.
    // Desktop uses the pinned horizontal track instead.
    if (window.matchMedia('(max-width: 860px)').matches) {
      revealOnScroll($$('.process-grid article'), {
        opacity: 0, y: 30, duration: .7, stagger: .14, ease: 'power3.out'
      });
    }

    const groups = $$('.process-visual .sketch-progress');
    if (groups.length) {
      gsap.to(groups, {
        opacity: 1, stagger: .25, ease: 'none',
        scrollTrigger: { trigger: '#process', start: 'top 75%', end: 'bottom 55%', scrub: true }
      });
    }

    // The process sketch is actually drawn as the section scrolls.
    const paths = $$('.process-visual .sketch-progress path');
    if (paths.length) {
      paths.forEach(path => {
        if (typeof path.getTotalLength !== 'function') return;
        const length = path.getTotalLength();
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      });
      gsap.to(paths, {
        strokeDashoffset: 0, ease: 'none', stagger: .18,
        scrollTrigger: { trigger: '#process', start: 'top 72%', end: 'bottom 58%', scrub: true }
      });
    }
  }

  /* ----------------------------------------------------------------------
     ABOUT — parallax portrait + charcoal dust (runs on touch too)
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

    const canvas = $('.dust-canvas');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const pointer = { x: -9999, y: -9999 };
    const particleCount = finePointer ? 34 : 16;
    let width = 0, height = 0, particles = [], frame = null, active = false;

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, finePointer ? 2 : 1.5);
      width = rect.width; height = rect.height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      particles = Array.from({ length: particleCount }, () => ({
        x: Math.random() * width, y: Math.random() * height,
        r: Math.random() * 1.3 + .3, speed: Math.random() * .22 + .07,
        alpha: Math.random() * .22 + .05
      }));
    }
    function draw() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach(p => {
        const dx = pointer.x - p.x;
        const dy = pointer.y - p.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 80 && distance > 0) {
          p.x += (dx / distance) * .18;
          p.y += (dy / distance) * .18;
        }
        p.y -= p.speed;
        p.x += Math.sin(p.y * .02) * .07;
        if (p.y < -4) { p.y = height + 4; p.x = Math.random() * width; }
        if (p.x < -4) p.x = width + 4;
        if (p.x > width + 4) p.x = -4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(232, 226, 212, ${p.alpha})`;
        ctx.fill();
      });
      frame = requestAnimationFrame(draw);
    }
    const surface = photo || canvas;
    const follow = event => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
    };
    const release = () => { pointer.x = -9999; pointer.y = -9999; };
    surface.addEventListener('pointermove', follow, { passive: true });
    surface.addEventListener('pointerdown', follow, { passive: true });
    surface.addEventListener('pointerup', release, { passive: true });
    surface.addEventListener('pointercancel', release, { passive: true });
    surface.addEventListener('pointerleave', release);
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
      const overCard = !!event.target.closest('.art-card');
      const overLink = !!event.target.closest('a, button, input, textarea, select, label');
      cursor.classList.toggle('is-view', overCard);
      cursor.classList.toggle('is-link', !overCard && overLink);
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
        if (dialog.open && hasGSAP && !reduced) {
          if (dialog.id === 'art-details-dialog') {
            const copy = $('.details-copy', dialog);
            if (copy) {
              window.gsap.from($$(':scope > *', copy), {
                opacity: 0, y: 16, duration: .5, stagger: .07, delay: .12, ease: 'power3.out'
              });
            }
          } else {
            // Animate the dialog's contents, never the <dialog> itself.
            // Chrome removes a modal dialog from the top layer if GSAP writes
            // transforms/opacity on the dialog element itself, which makes the
            // panel jump to the bottom of the document (looks like "nothing
            // happened" when opening the payment dialog).
            const content = $$(':scope > *', dialog);
            if (content.length) {
              window.gsap.from(content, {
                opacity: 0, y: 18, duration: .4, stagger: .06, ease: 'power3.out'
              });
            }
          }
        }
      });
    });
  }

  /* ----------------------------------------------------------------------
     SIDE PROGRESS PENCIL
     ---------------------------------------------------------------------- */
  function initProgressRail() {
    const pencil = $('.progress-pencil');
    const ring = $('.progress-ring-fill');
    if (!pencil && !ring) return;
    const circumference = 2 * Math.PI * 20;
    let ticking = false;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (pencil) pencil.style.transform = `scaleY(${Math.max(.02, progress)})`;
      if (ring) ring.style.strokeDashoffset = String(circumference * (1 - progress));
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) { requestAnimationFrame(update); ticking = true; }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
    update();
  }

  /* ----------------------------------------------------------------------
     TAP RIPPLE — visible feedback on both mouse and touch
     ---------------------------------------------------------------------- */
  function initTapRipple() {
    if (reduced) return;
    const selector = '.button, .explore-artwork-switch, .contact-method, .filter, .card-actions button, .theme-toggle, .menu-toggle, .buy-btn, .enquire-link, .pay-method, .back-to-top';
    document.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      const target = event.target.closest(selector);
      if (!target) return;
      const size = Math.max(target.offsetWidth, target.offsetHeight, 48) * 1.1;
      const ripple = document.createElement('span');
      ripple.className = 'tap-ripple';
      ripple.setAttribute('aria-hidden', 'true');
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${event.clientX - size / 2}px`;
      ripple.style.top = `${event.clientY - size / 2}px`;
      document.body.appendChild(ripple);
      setTimeout(() => ripple.remove(), 720);
    }, { passive: true });
  }

  /* ----------------------------------------------------------------------
     REFRESH HOOKS — measure again once fonts/images have settled
     ---------------------------------------------------------------------- */
  function initRefreshHooks() {
    if (!hasGSAP) return;
    const refresh = () => window.ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh).catch(() => {});
  }

  /* ----------------------------------------------------------------------
     BOOT
     ---------------------------------------------------------------------- */
  initTheme();
  initPreloader();
  initLenis();
  initRefreshHooks();
  initHero();
  initHeroDust();
  initHeroParallax();
  initScrollReveals();
  initMarquee();
  initGallery();
  initFlipFilters();
  initFilterIndicator();
  initDetailsZoom();
  initProcess();
  initAbout();
  initCursor();
  initMagnetic();
  initCommission();
  initDialogs();
  initProgressRail();
  initTapRipple();
})();
