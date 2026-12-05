'use strict';

document.documentElement.classList.add('js');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

const pad = value => String(value).padStart(2, '0');

// Foto-galerijen: BT-teller met totaal, meelopende streepjes, vegen op telefoon
// en in de hero een groen voortgangsbalkje dat vanzelf doorschuift.
// In de hero mag ook een <video> staan (showreel): die speelt dan als eerste slide.
document.querySelectorAll('[data-gallery]').forEach(gallery => {
  const slides = Array.from(gallery.querySelectorAll('.frame-images > img, .frame-images > video'));
  const button = gallery.querySelector('.frame-action');
  const number = gallery.querySelector('[data-photo-number]');
  const status = gallery.querySelector('[data-photo-status]');
  const indicator = gallery.querySelector('.frame-indicator');
  const isHero = gallery.classList.contains('hero-frame');
  const autoplay = isHero ? 5200 : 0;
  let active = Math.max(0, slides.findIndex(slide => slide.classList.contains('current')));
  let timer = null;
  let paused = false;
  let dots = [];
  let bar = null;

  slides.forEach(slide => { if (slide.tagName === 'IMG') slide.draggable = false; });

  if (slides.length > 1 && indicator && !isHero) {
    const total = document.createElement('span');
    total.className = 'frame-total';
    total.textContent = `/ ${pad(slides.length)}`;
    indicator.firstElementChild.after(total);
  }

  if (slides.length > 1) {
    const track = document.createElement('span');
    track.className = 'frame-dots';
    track.setAttribute('aria-hidden', 'true');
    dots = slides.map(() => track.appendChild(document.createElement('i')));
    dots[active].classList.add('on');
    gallery.appendChild(track);
  } else {
    gallery.classList.add('is-single');
  }

  if (autoplay && slides.length > 1) {
    const progress = document.createElement('span');
    progress.className = 'frame-progress';
    progress.setAttribute('aria-hidden', 'true');
    bar = progress.appendChild(document.createElement('i'));
    gallery.appendChild(progress);
  }

  const isVideo = slide => slide.tagName === 'VIDEO';

  function playVideo(slide, on) {
    if (!isVideo(slide)) return;
    if (on) {
      slide.currentTime = 0;
      slide.play().catch(() => {});
    } else {
      slide.pause();
    }
  }

  // Een showreel gaat door naar de volgende slide zodra de video klaar is.
  slides.filter(isVideo).forEach(video => {
    video.addEventListener('ended', () => { if (video === slides[active]) showSlide(1); });
  });

  function schedule() {
    if (!bar || reducedMotion.matches) return;
    clearTimeout(timer);
    bar.classList.remove('run');
    void bar.offsetWidth;
    if (document.hidden) return;
    const current = slides[active];
    if (isVideo(current)) {
      // Showreel speelt altijd door; het balkje loopt mee met de resterende speeltijd.
      if (current.paused) current.play().catch(() => {});
      if (!current.duration || !Number.isFinite(current.duration)) return;
      const remaining = Math.max(0, current.duration - current.currentTime) * 1000;
      bar.style.transition = 'none';
      bar.style.transform = `scaleX(${current.currentTime / current.duration})`;
      void bar.offsetWidth;
      bar.style.transition = '';
      bar.style.transform = '';
      bar.style.setProperty('--duration', `${Math.round(remaining)}ms`);
      bar.classList.add('run');
      return;
    }
    // Foto's wachten zolang je erop staat.
    if (paused) return;
    bar.style.setProperty('--duration', `${autoplay}ms`);
    bar.classList.add('run');
    timer = setTimeout(() => showSlide(1), autoplay);
  }

  function showSlide(direction) {
    const previous = slides[active];
    previous.classList.remove('current');
    playVideo(previous, false);
    active = (active + direction + slides.length) % slides.length;
    const current = slides[active];
    current.classList.add('current');
    playVideo(current, true);
    number.textContent = pad(active + 1);
    const label = current.alt || current.getAttribute('aria-label') || '';
    status.textContent = `Foto ${active + 1} van ${slides.length}. ${label}`;
    dots.forEach((dot, index) => dot.classList.toggle('on', index === active));
    const upcoming = slides[(active + 1) % slides.length];
    if (upcoming.loading === 'lazy') upcoming.loading = 'eager';
    if (indicator) {
      indicator.classList.remove('bump');
      void indicator.offsetWidth;
      indicator.classList.add('bump');
    }
    schedule();
  }

  button.hidden = false;
  let swiped = false;
  button.addEventListener('click', () => {
    if (swiped) { swiped = false; return; }
    showSlide(1);
  });
  button.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showSlide(event.key === 'ArrowRight' ? 1 : -1);
  });

  let startX = null;
  let startY = null;
  gallery.addEventListener('touchstart', event => {
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
  }, { passive: true });
  gallery.addEventListener('touchend', event => {
    if (startX === null || slides.length < 2) return;
    const dx = event.changedTouches[0].clientX - startX;
    const dy = event.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    swiped = true;
    setTimeout(() => { swiped = false; }, 400);
    showSlide(dx < 0 ? 1 : -1);
  }, { passive: true });

  if (isVideo(slides[active])) {
    const first = slides[active];
    first.addEventListener('loadedmetadata', schedule, { once: true });
    playVideo(first, true);
  }

  if (bar) {
    const pause = () => { paused = true; schedule(); };
    const resume = () => { paused = false; schedule(); };
    gallery.addEventListener('mouseenter', pause);
    gallery.addEventListener('mouseleave', resume);
    gallery.addEventListener('focusin', pause);
    gallery.addEventListener('focusout', resume);
    document.addEventListener('visibilitychange', schedule);
    schedule();
  }
});

// Hero: zwart-wit naar kleur. Met muis bij hover (CSS); op telefoon zodra je
// gaat scrollen of op de foto tikt.
const heroFrame = document.querySelector('.hero-frame');
if (heroFrame && !canHover.matches) {
  const colorize = () => {
    if (window.scrollY > 24) heroFrame.classList.add('is-color');
  };
  window.addEventListener('scroll', colorize, { passive: true });
  heroFrame.addEventListener('touchstart', () => heroFrame.classList.add('is-color'), { passive: true });
  colorize();
}

// Secties en luiken komen één voor één binnen zodra ze in beeld scrollen.
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('is-in');
    revealObserver.unobserve(entry.target);
  });
}, { rootMargin: '0px 0px -10% 0px', threshold: .12 });

document.querySelectorAll('.work-section, .contact').forEach(section => {
  section.querySelectorAll('.work-card').forEach((card, index) => {
    card.style.setProperty('--stagger', `${Math.min(index, 6) * 80}ms`);
  });
  revealObserver.observe(section);
});

// Rails: pijltjes, en op desktop vastpakken en slepen met de muis.
document.querySelectorAll('[data-rail]').forEach(section => {
  const rail = section.querySelector('.work-rail');
  const controls = section.querySelector('.rail-controls');
  const previous = section.querySelector('[data-rail-previous]');
  const next = section.querySelector('[data-rail-next]');
  const cards = Array.from(rail.children);

  function syncControls() {
    const end = rail.scrollWidth - rail.clientWidth;
    controls.hidden = end <= 2;
    rail.classList.toggle('is-draggable', end > 2);
    previous.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft >= end - 2;
  }

  function scrollRail(direction) {
    const start = cards[0].offsetLeft;
    const visibleEdge = rail.scrollLeft + rail.clientWidth;
    const target = direction > 0
      ? cards.find(card => card.offsetLeft - start + card.offsetWidth > visibleEdge + 2)
      : cards.findLast(card => card.offsetLeft - start < rail.scrollLeft - 2);
    if (!target) return;

    const cardsPerStep = Math.max(1, Math.floor(rail.clientWidth / (cards[1].offsetLeft - start)));
    const targetIndex = cards.indexOf(target);
    const destinationIndex = direction > 0 ? targetIndex : Math.max(0, targetIndex - cardsPerStep + 1);
    rail.scrollTo({
      left: cards[destinationIndex].offsetLeft - start,
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
  }

  previous.addEventListener('click', () => scrollRail(-1));
  next.addEventListener('click', () => scrollRail(1));
  rail.addEventListener('scroll', syncControls, { passive: true });
  new ResizeObserver(syncControls).observe(rail);
  syncControls();

  // Slepen met de muis (touch scrolt al vanzelf)
  let pointerId = null;
  let downX = 0;
  let downScroll = 0;
  let lastX = 0;
  let lastTime = 0;
  let velocity = 0;
  let dragged = false;

  function snapToNearest() {
    const start = cards[0].offsetLeft;
    // vaart na loslaten: maximaal ~1 kaart extra doorglijden, niet als je stil hield
    const recent = performance.now() - lastTime < 90;
    const fling = recent ? Math.max(-1.6, Math.min(1.6, velocity)) * 160 : 0;
    const projected = rail.scrollLeft - fling;
    const nearest = cards.reduce((best, card) =>
      Math.abs(card.offsetLeft - start - projected) < Math.abs(best.offsetLeft - start - projected) ? card : best, cards[0]);
    rail.scrollTo({ left: nearest.offsetLeft - start, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    // snap pas weer aanzetten als de scroll klaar is
    setTimeout(() => rail.classList.remove('is-dragging'), 450);
  }

  rail.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !rail.classList.contains('is-draggable')) return;
    pointerId = event.pointerId;
    downX = lastX = event.clientX;
    lastTime = performance.now();
    downScroll = rail.scrollLeft;
    velocity = 0;
    dragged = false;
  });

  rail.addEventListener('pointermove', event => {
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - downX;
    if (!dragged && Math.abs(dx) > 6) {
      dragged = true;
      rail.classList.add('is-dragging');
      rail.setPointerCapture(pointerId);
    }
    if (!dragged) return;
    const now = performance.now();
    velocity = (event.clientX - lastX) / Math.max(1, now - lastTime);
    lastX = event.clientX;
    lastTime = now;
    rail.scrollLeft = downScroll - dx;
  });

  const endDrag = event => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    if (dragged) snapToNearest();
  };
  rail.addEventListener('pointerup', endDrag);
  rail.addEventListener('pointercancel', endDrag);

  // Na slepen geen foto doorklikken
  rail.addEventListener('click', event => {
    if (!dragged) return;
    event.stopPropagation();
    event.preventDefault();
    dragged = false;
  }, true);
});
