const heroReel = document.querySelector('[data-hero-reel]');

if (heroReel) {
  const frames = Array.from(heroReel.querySelectorAll('[data-hero-frame]'));
  const hero = document.querySelector('.hero');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const heroCount = document.querySelector('[data-hero-count]');

  const IMAGE_HOLD = 600;
  const VIDEO_HOLD = 1200;
  const VIDEO_RATE = 0.35;

  let index = 0;
  let timer = null;
  let running = false;
  let inView = true;
  let prepared = false;
  let readyFrames = [];

  // Decode the complete reel before starting, avoiding late-loading blank cuts.
  const prepareFrame = async (frame, frameIndex) => {
    const img = frame.querySelector('img');
    if (!img) return frameIndex;
    img.loading = 'eager';
    try {
      if (typeof img.decode === 'function') await img.decode();
      else if (!img.complete) await new Promise((resolve, reject) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', reject, { once: true });
      });
      return img.naturalWidth > 0 ? frameIndex : null;
    } catch (error) {
      return null;
    }
  };

  const kindOf = (frame) => frame.dataset.kind || (frame.querySelector('video') ? 'video' : 'image');
  const videoOf = (frame) => frame.querySelector('video');
  const rateOf = (frame) => {
    const rate = Number(frame.dataset.rate);
    return rate > 0 ? rate : VIDEO_RATE;
  };
  const holdOf = (frame) => {
    const hold = Number(frame.dataset.hold);
    if (hold > 0) return hold;
    return kindOf(frame) === 'video' ? VIDEO_HOLD : IMAGE_HOLD;
  };

  const playFrame = (frameIndex) => {
    const video = videoOf(frames[frameIndex]);
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.playbackRate = rateOf(frames[frameIndex]);
    const played = video.play();
    if (played && played.catch) played.catch(() => {});
  };

  const pauseVideos = () => {
    frames.forEach((frame) => {
      const video = videoOf(frame);
      if (video) video.pause();
    });
  };

  const updateCount = () => {
    if (!heroCount) return;
    const total = readyFrames.length || frames.length;
    const position = readyFrames.length ? readyFrames.indexOf(index) : index;
    heroCount.textContent = `${String(Math.max(position, 0) + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`;
  };

  const show = (nextIndex) => {
    const current = frames[index];
    const next = frames[nextIndex];

    if (current && current !== next) {
      current.classList.remove('is-active');
      const currentVideo = videoOf(current);
      if (currentVideo) currentVideo.pause();
    }

    next.classList.add('is-active');
    index = nextIndex;
    updateCount();

    const video = videoOf(next);
    if (video) {
      try {
        video.currentTime = 0;
      } catch (error) {}
      playFrame(nextIndex);
    }
  };

  const schedule = () => {
    if (timer) clearTimeout(timer);
    if (!running) return;
    const frame = frames[index];
    if (!frame) return;
    timer = setTimeout(() => {
      const position = readyFrames.indexOf(index);
      show(readyFrames[(position + 1) % readyFrames.length]);
      schedule();
    }, holdOf(frame));
  };

  const start = () => {
    if (running || !prepared || readyFrames.length < 2) return;
    if (!readyFrames.includes(index)) show(readyFrames[0]);
    running = true;
    playFrame(index);
    schedule();
  };

  const stop = () => {
    running = false;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const sync = () => {
    if (!frames.length) return;

    if (reduceMotion.matches) {
      stop();
      pauseVideos();
      frames.forEach((frame, frameIndex) => frame.classList.toggle('is-active', frameIndex === 0));
      index = 0;
      return;
    }

    if (document.hidden || !inView) {
      stop();
      pauseVideos();
      return;
    }

    if (!prepared) return;
    if (readyFrames.length === 1) {
      stop();
      show(readyFrames[0]);
      return;
    }

    start();
  };

  frames.forEach((frame) => {
    const video = videoOf(frame);
    if (!video) return;
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.loop = true;
    video.preload = 'auto';
    video.playbackRate = rateOf(frame);
    if (video.readyState === 0) {
      video.addEventListener(
        'loadedmetadata',
        () => {
          video.playbackRate = rateOf(frame);
        },
        { once: true }
      );
    }
  });

  frames.forEach((frame, frameIndex) => frame.classList.toggle('is-active', frameIndex === 0));
  index = 0;
  playFrame(0);
  Promise.all(frames.map(prepareFrame)).then((results) => {
    readyFrames = results.filter((result) => result !== null);
    prepared = true;
    updateCount();
    sync();
  });
  sync();

  document.addEventListener('visibilitychange', sync);

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', sync);
  }

  if ('IntersectionObserver' in window && hero) {
    const heroObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          inView = entry.isIntersecting;
        });
        sync();
      },
      { threshold: 0.05 }
    );

    heroObserver.observe(hero);
  }
}

const navToggle = document.querySelector('.nav-toggle');
const mainNav = document.querySelector('.main-nav');
const siteHeader = document.querySelector('.site-header');
const year = document.getElementById('year');

if (year) {
  year.textContent = new Date().getFullYear();
}

const closeMenu = () => {
  document.body.classList.remove('menu-open');
  mainNav?.classList.remove('open');
  navToggle?.setAttribute('aria-expanded', 'false');
  navToggle?.setAttribute('aria-label', 'Open menu');
};

if (navToggle && mainNav) {
  navToggle.addEventListener('click', () => {
    const isOpen = !document.body.classList.contains('menu-open');
    document.body.classList.toggle('menu-open', isOpen);
    mainNav.classList.toggle('open', isOpen);
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
  });

  mainNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && document.body.classList.contains('menu-open')) {
      closeMenu();
      navToggle.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 860 && document.body.classList.contains('menu-open')) {
      closeMenu();
    }
  });
}

const heroEl = document.querySelector('.hero');

if (siteHeader) {
  const updateHeader = () => {
    const threshold = heroEl
      ? heroEl.offsetHeight - siteHeader.offsetHeight
      : 24;
    siteHeader.classList.toggle('is-scrolled', window.scrollY > threshold);
  };

  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
  window.addEventListener('resize', updateHeader);
}

const revealItems = Array.from(document.querySelectorAll('[data-reveal]'));

if ('IntersectionObserver' in window && revealItems.length) {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting || entry.boundingClientRect.top < 0) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );

  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add('is-in'));
}

const serviceShowcase = document.querySelector('[data-service-showcase]');

if (serviceShowcase) {
  const panels = Array.from(serviceShowcase.querySelectorAll('[data-service-panel]'));
  const tracks = panels.map(panel => panel.querySelector('[data-service-track]'));
  const wheel = serviceShowcase.querySelector('[data-service-wheel]');
  const label = serviceShowcase.querySelector('[data-service-label]');
  const position = serviceShowcase.querySelector('[data-service-position]');
  const status = serviceShowcase.querySelector('[data-service-status]');
  const prevSample = serviceShowcase.querySelector('[data-sample-prev]');
  const nextSample = serviceShowcase.querySelector('[data-sample-next]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const degreesPerService = 360 / panels.length;
  let selection = 0;
  let activeIndex = 0;
  let drag;

  const spin = steps => wheel.style.setProperty('--wheel-angle', `${steps * degreesPerService}deg`);

  let sampleIndex = 0;

  const sampleCenter = (track, card) => card.offsetLeft + card.offsetWidth / 2 - track.clientWidth / 2;

  const syncSampleButtons = () => {
    const track = tracks[activeIndex];
    const cards = Array.from(track.children);
    sampleIndex = cards.reduce((nearest, card, index) =>
      Math.abs(sampleCenter(track, card) - track.scrollLeft) <
      Math.abs(sampleCenter(track, cards[nearest]) - track.scrollLeft) ? index : nearest, 0);
    cards.forEach((card, index) => card.classList.toggle('is-featured', index === sampleIndex));
    prevSample.disabled = sampleIndex === 0;
    nextSample.disabled = sampleIndex === cards.length - 1;
  };

  const centerInitialSample = () => {
    const track = tracks[activeIndex];
    track.scrollLeft = sampleCenter(track, track.children[1] ?? track.firstElementChild);
    syncSampleButtons();
  };

  const selectService = steps => {
    const previousSelection = selection;
    selection = steps;
    spin(selection);
    const nextIndex = ((selection % panels.length) + panels.length) % panels.length;
    if (nextIndex === activeIndex) return;

    panels[activeIndex].hidden = true;
    activeIndex = nextIndex;
    const panel = panels[activeIndex];
    panel.hidden = false;
    centerInitialSample();

    const name = panel.dataset.serviceName;
    label.textContent = name;
    position.textContent = String(activeIndex + 1).padStart(2, '0') + ' / ' + String(panels.length).padStart(2, '0');
    wheel.setAttribute('aria-valuenow', activeIndex + 1);
    wheel.setAttribute('aria-valuetext', name);
    status.textContent = `${name}. ${tracks[activeIndex].children.length} sample projects.`;

    if (!reduceMotion.matches && panel.animate) {
      const direction = Math.sign(selection - previousSelection);
      panel.animate([
        { opacity: 0, transform: `translateX(${direction * 32}px)` },
        { opacity: 1, transform: 'translateX(0)' },
      ], { duration: 390, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
  };

  const scrollSamples = direction => {
    const track = tracks[activeIndex];
    const card = track.children[sampleIndex + direction];
    if (card) {
      track.scrollTo({ left: sampleCenter(track, card), behavior: reduceMotion.matches ? 'instant' : 'smooth' });
    }
  };

  prevSample.addEventListener('click', () => scrollSamples(-1));
  nextSample.addEventListener('click', () => scrollSamples(1));
  tracks.forEach(track => track.addEventListener('scroll', syncSampleButtons, { passive: true }));
  window.addEventListener('resize', syncSampleButtons);
  centerInitialSample();

  serviceShowcase.querySelector('[data-service-prev]').addEventListener('click', () => selectService(selection - 1));
  serviceShowcase.querySelector('[data-service-next]').addEventListener('click', () => selectService(selection + 1));

  wheel.addEventListener('keydown', event => {
    const directions = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    const step = directions[event.key];
    if (step === undefined && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    if (event.key === 'Home') selectService(selection - activeIndex);
    else if (event.key === 'End') selectService(selection - activeIndex + panels.length - 1);
    else selectService(selection + step);
  });

  wheel.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    const bounds = wheel.getBoundingClientRect();
    drag = { id: event.pointerId, startX: event.clientX, pixelsPerStep: bounds.width / 4, travel: 0 };
    wheel.setPointerCapture(event.pointerId);
    wheel.classList.add('is-spinning');
  });

  wheel.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    drag.travel = (event.clientX - drag.startX) / drag.pixelsPerStep;
    spin(selection + drag.travel);
  });

  const finishSpin = event => {
    if (event.pointerId !== drag?.id) return;
    const steps = event.type === 'pointerup' ? Math.round(drag.travel) : 0;
    drag = undefined;
    wheel.classList.remove('is-spinning');
    selectService(selection + steps);
  };

  wheel.addEventListener('pointerup', finishSpin);
  wheel.addEventListener('pointercancel', finishSpin);
  wheel.addEventListener('lostpointercapture', finishSpin);
}


document.querySelectorAll('[data-work-carousel]').forEach((workCarousel) => {
  const viewport = workCarousel.querySelector('[data-work-viewport]');
  const track = workCarousel.querySelector('[data-work-track]');
  const prevBtn = workCarousel.querySelector('[data-work-prev]');
  const nextBtn = workCarousel.querySelector('[data-work-next]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hoverMedia = window.matchMedia('(hover: hover)');

  const CLONE = 4;
  const SPEED = 800;
  const AUTOPLAY = 6500;

  const originals = Array.from(track.children);
  const cloneSlide = (slide) => {
    const clone = slide.cloneNode(true);
    clone.setAttribute('aria-hidden', 'true');
    clone.setAttribute('tabindex', '-1');
    return clone;
  };

  track.prepend(...originals.slice(-CLONE).map(cloneSlide));
  track.append(...originals.slice(0, CLONE).map(cloneSlide));

  const total = originals.length;
  let index = CLONE;
  let offset = 0;
  let timer = null;
  let hovering = false;
  let focusWithin = false;
  let inView = false;
  let animating = false;
  let drag = null;
  let suppressClick = false;
  let resizeTimer;

  const visibleCount = () => {
    if (window.innerWidth >= 992) return 4;
    if (window.innerWidth >= 768) return 3;
    return 2;
  };

  const stepSize = () => viewport.clientWidth / visibleCount();

  const allSlides = () => Array.from(track.querySelectorAll('.work-slide'));

  const updateActiveSlide = () => {
    const slides = allSlides();
    const visible = visibleCount();
    const activeStart = index;
    const activeEnd = index + Math.max(1, Math.floor(visible / 2));
    slides.forEach((s, i) => {
      const inActive = i >= activeStart && i < activeStart + visible;
      s.classList.toggle('is-active-slide', inActive);
    });
  };

  const setOffset = (value, animate = true) => {
    offset = value;

    if (!animate) {
      track.style.transition = 'none';
    }

    track.style.transform = `translate3d(${offset}px, 0, 0)`;

    if (!animate) {
      requestAnimationFrame(() => {
        track.style.transition = '';
        updateActiveSlide();
      });
    } else {
      updateActiveSlide();
    }
  };

  const goTo = (nextIndex, animate = true) => {
    index = nextIndex;
    setOffset(-index * stepSize(), animate);
  };

  const normalize = () => {
    if (index >= CLONE + total) {
      index -= total;
      setOffset(-index * stepSize(), false);
    } else if (index < CLONE) {
      index += total;
      setOffset(-index * stepSize(), false);
    }
  };

  const next = () => {
    if (animating) return;
    animating = true;
    goTo(index + 1);
    window.setTimeout(() => {
      animating = false;
    }, SPEED);
  };

  const prev = () => {
    if (animating) return;
    animating = true;
    goTo(index - 1);
    window.setTimeout(() => {
      animating = false;
    }, SPEED);
  };

  const stop = () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  };

  const start = () => {
    stop();

    if (hovering || focusWithin || !inView || reduceMotion.matches) {
      return;
    }

    timer = window.setInterval(next, AUTOPLAY);
  };

  const restart = () => {
    stop();
    start();
  };

  track.addEventListener('transitionend', (event) => {
    if (event.target !== track || event.propertyName !== 'transform') {
      return;
    }
    normalize();
    updateActiveSlide();
  });

  if (prevBtn) {
    prevBtn.addEventListener('click', () => {
      prev();
      restart();
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      next();
      restart();
    });
  }

  viewport.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    stop();
    suppressClick = false;
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startOffset: offset,
      moved: false,
    };
    track.style.transition = 'none';
    workCarousel.classList.add('is-dragging');
  });

  window.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) {
      return;
    }

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.moved) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        workCarousel.classList.remove('is-dragging');
        track.style.transition = '';
        start();
        return;
      }

      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        drag.moved = true;
      }
    }

    if (drag.moved) {
      offset = drag.startOffset + dx;
      track.style.transform = `translate3d(${offset}px, 0, 0)`;
    }
  });

  const endDrag = (event) => {
    if (!drag || event.pointerId !== drag.id) {
      return;
    }

    const wasMoved = drag.moved;
    drag = null;
    workCarousel.classList.remove('is-dragging');
    track.style.transition = '';

    if (wasMoved) {
      const step = stepSize();
      const target = Math.min(Math.max(Math.round(-offset / step), 0), CLONE + total);
      goTo(target);
      suppressClick = true;
      window.setTimeout(() => {
        suppressClick = false;
      }, 400);
    }

    start();
  };

  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);

  viewport.addEventListener(
    'click',
    (event) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopPropagation();
        suppressClick = false;
      }
    },
    true
  );

  viewport.addEventListener('dragstart', (event) => {
    event.preventDefault();
  });

  workCarousel.addEventListener('mouseenter', () => {
    if (!hoverMedia.matches) {
      return;
    }
    hovering = true;
    stop();
  });

  workCarousel.addEventListener('mouseleave', () => {
    hovering = false;
    start();
  });

  workCarousel.addEventListener('focusin', () => {
    focusWithin = true;
    stop();
  });

  workCarousel.addEventListener('focusout', (event) => {
    if (!workCarousel.contains(event.relatedTarget)) {
      focusWithin = false;
      start();
    }
  });

  workCarousel.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      next();
      restart();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      prev();
      restart();
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  });

  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      workCarousel.style.setProperty('--work-visible', visibleCount());
      goTo(index, false);
      updateActiveSlide();
    }, 150);
  });

  if (reduceMotion.addEventListener) {
    reduceMotion.addEventListener('change', () => {
      if (reduceMotion.matches) {
        stop();
      } else {
        start();
      }
    });
  }

  workCarousel.style.setProperty('--work-visible', visibleCount());
  setOffset(-index * stepSize(), false);
  updateActiveSlide();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          inView = entry.isIntersecting;
        });

        if (inView) {
          start();
        } else {
          stop();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(workCarousel);
  } else {
    inView = true;
    start();
  }
});

const headerAnimation = document.querySelector('[data-header-animation]');

if (headerAnimation) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const syncHeaderAnimation = async () => {
    if (reducedMotion.matches) {
      headerAnimation.pause();
      headerAnimation.hidden = true;
      return;
    }

    if (!headerAnimation.hasAttribute('src')) {
      headerAnimation.src = headerAnimation.dataset.headerAnimation;
    }

    try {
      await headerAnimation.play();
      headerAnimation.hidden = reducedMotion.matches;
    } catch {
      headerAnimation.hidden = true;
    }
  };

  reducedMotion.addEventListener('change', syncHeaderAnimation);
  syncHeaderAnimation();
}

const workIndexGrid = document.querySelector('[data-work-index-grid]');

if (workIndexGrid) {
  const cards = Array.from(workIndexGrid.querySelectorAll('.work-index-card'));
  const filterButtons = Array.from(document.querySelectorAll('[data-work-filter]'));
  const countLabel = document.querySelector('[data-work-count]');
  const emptyMessage = document.querySelector('[data-work-empty]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const applyFilter = filter => {
    let shown = 0;

    cards.forEach(card => {
      const matches = filter === 'all' || card.dataset.category === filter;
      card.hidden = !matches;

      if (!matches) return;
      shown += 1;

      if (!reducedMotion.matches && card.animate) {
        card.animate(
          [
            { opacity: 0, transform: 'translateY(14px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
      }
    });

    if (countLabel) countLabel.textContent = `${shown} project${shown === 1 ? '' : 's'}`;
    if (emptyMessage) emptyMessage.hidden = shown !== 0;
  };

  filterButtons.forEach(button => {
    button.addEventListener('click', () => {
      filterButtons.forEach(other => {
        const isActive = other === button;
        other.classList.toggle('is-active', isActive);
        other.setAttribute('aria-pressed', String(isActive));
      });
      applyFilter(button.dataset.workFilter);
    });
  });
}

// Shared-element page transition: the clicked work image morphs into the
// destination page's lead image when the browser supports view transitions.
const vtStorageKey = 'ae-view-transition-media';

if ('startViewTransition' in document) {
  const vtLinks = document.querySelectorAll('a.work-index-card');
  let namedMedia = null;

  vtLinks.forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const media = link.querySelector('img');
      const href = link.getAttribute('href');
      if (!media || !href) return;

      if (namedMedia) namedMedia.style.viewTransitionName = '';
      namedMedia = media;
      media.style.viewTransitionName = 'work-media';

      try {
        sessionStorage.setItem(
          vtStorageKey,
          JSON.stringify({ name: 'work-media', path: new URL(href, location.href).pathname })
        );
      } catch (error) {}
    });
  });

  try {
    const stored = JSON.parse(sessionStorage.getItem(vtStorageKey) || 'null');
    if (stored) {
      if (stored.path === location.pathname) {
        const target = document.querySelector('.portfolio-hero-photo, .service-gallery img');
        if (target) target.style.viewTransitionName = stored.name;
      }
      sessionStorage.removeItem(vtStorageKey);
    }
  } catch (error) {}
}

// Gallery-to-detail zoom transition: the clicked card image flies into a
// centred detail view, then continues into the destination page's hero image.
const zoomKey = 'ae-zoom-transition';
const zoomMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const ZOOM_OUT_MS = 620;
const ZOOM_IN_MS = 680;

const rectOf = element => {
  const rect = element.getBoundingClientRect();
  return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
};

const detailRectOf = from => {
  const maxW = Math.min(window.innerWidth * 0.78, 1100);
  const maxH = window.innerHeight * 0.68;
  const ratio = from.width / from.height || 1.4;
  let width = maxW;
  let height = width / ratio;
  if (height > maxH) {
    height = maxH;
    width = height * ratio;
  }
  return {
    left: (window.innerWidth - width) / 2,
    top: (window.innerHeight - height) / 2,
    width,
    height
  };
};

const makeZoomLayer = (rect, src, title) => {
  const layer = document.createElement('div');
  layer.className = 'zoom-layer';
  layer.setAttribute('aria-hidden', 'true');

  const backdrop = document.createElement('div');
  backdrop.className = 'zoom-backdrop';
  layer.appendChild(backdrop);

  const media = document.createElement('img');
  media.className = 'zoom-media';
  media.src = src;
  media.alt = '';
  media.style.left = `${rect.left}px`;
  media.style.top = `${rect.top}px`;
  media.style.width = `${rect.width}px`;
  media.style.height = `${rect.height}px`;
  layer.appendChild(media);

  let caption = null;
  if (title) {
    caption = document.createElement('div');
    caption.className = 'zoom-title';
    caption.textContent = title;
    caption.style.top = `${rect.top + rect.height + 18}px`;
    layer.appendChild(caption);
  }

  document.body.appendChild(layer);
  return { layer, media, caption };
};

// Departure: intercept gallery cards and zoom them into a detail view.
document.addEventListener('click', event => {
  if (zoomMotion.matches || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  const link = event.target.closest('a.work-index-card');
  if (!link || link.dataset.zooming) return;

  const img = link.querySelector('img');
  const href = link.getAttribute('href');
  if (!img || !href) return;

  const url = new URL(href, location.href);
  if (url.origin !== location.origin) return;

  event.preventDefault();
  link.dataset.zooming = 'true';
  link.classList.add('is-pressed');

  const from = rectOf(img);
  const to = detailRectOf(from);
  const titleEl = link.querySelector('.work-slide-title, .work-index-title, h2, h3');
  const title = titleEl ? titleEl.textContent.trim() : '';
  const src = img.currentSrc || img.src;

  try {
    sessionStorage.setItem(zoomKey, JSON.stringify({ path: url.pathname, rect: to, src, time: Date.now() }));
  } catch (error) {}

  const { layer, media } = makeZoomLayer(from, src, title);

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      layer.classList.add('is-zoomed');
      const scale = to.width / from.width;
      const dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      const dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      media.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
    });
  });

  window.setTimeout(() => {
    window.location.href = href;
  }, ZOOM_OUT_MS);
});

// Arrival: when the page loads, the detail view settles into the hero image.
if (!zoomMotion.matches) {
  let stored = null;
  try {
    stored = JSON.parse(sessionStorage.getItem(zoomKey) || 'null');
    sessionStorage.removeItem(zoomKey);
  } catch (error) {}

  if (stored && Date.now() - stored.time < 6000 && stored.path === location.pathname) {
    const target = document.querySelector('.portfolio-hero-photo, .service-gallery img, .work-index-hero img');
    if (target && target.complete) {
      const targetRect = rectOf(target);
      target.style.visibility = 'hidden';

      const { layer, media } = makeZoomLayer(stored.rect, stored.src, '');
      layer.classList.add('is-zoomed');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          layer.classList.remove('is-zoomed');
          const scale = targetRect.width / stored.rect.width;
          const dx = (targetRect.left + targetRect.width / 2) - (stored.rect.left + stored.rect.width / 2);
          const dy = (targetRect.top + targetRect.height / 2) - (stored.rect.top + stored.rect.height / 2);
          media.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
          media.style.opacity = '0';
        });
      });

      window.setTimeout(() => {
        layer.remove();
        target.style.visibility = '';
      }, ZOOM_IN_MS);
    }
  }
}

// Split-screen transition: the clicked service tile flies into the left panel
// while the name, title and year slide in, then the portfolio page loads.
const splitTriggers = document.querySelectorAll('a.work-slide');

if (splitTriggers.length) {
  const splitMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const SPLIT_MS = 620;
  const SPLIT_HOLD_MS = 420;
  let splitViewer = null;
  let splitImage = null;
  let splitSource = null;
  let splitOpen = false;
  let splitClosing = false;
  let splitNavigating = false;
  let splitTimer = 0;

  const panelRect = () => {
    const panel = splitViewer.querySelector('.split-left').getBoundingClientRect();
    const pad = Math.min(panel.width, panel.height) * 0.06;
    return {
      left: panel.left + pad,
      top: panel.top + pad,
      width: panel.width - pad * 2,
      height: panel.height - pad * 2
    };
  };

  const ensureSplitViewer = () => {
    if (splitViewer) return;

    splitViewer = document.createElement('div');
    splitViewer.className = 'split-screen-container';
    splitViewer.setAttribute('aria-hidden', 'true');
    splitViewer.innerHTML = `
      <div class="split-left"></div>
      <div class="split-right">
        <h1 class="split-name"><span class="copy-wrap">Advert Eyez</span></h1>
        <div class="split-square" aria-hidden="true"></div>
        <div class="split-card">
          <h2 class="split-card-title"><span class="copy-wrap"></span></h2>
        </div>
        <h2 class="split-copyright mono"><span class="copy-wrap"></span></h2>
      </div>`;
    document.body.appendChild(splitViewer);

    splitViewer.inert = true;
  };

  // The carousel media is Ken-Burns animated, so anchor the flight to the tile
  // itself rather than the drifting image.
  const sourceRectOf = link => {
    const anchor = link.classList.contains('work-slide') ? link : link.querySelector('img');
    return anchor ? anchor.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
  };

  const openSplit = link => {
    const img = link.querySelector('img');
    const href = link.getAttribute('href');
    if (!img || !href || splitOpen || splitClosing) return;

    splitSource = link;
    splitOpen = true;
    ensureSplitViewer();

    const titleEl = link.querySelector('.work-slide-title, .work-index-title');
    const title = (titleEl ? titleEl.textContent : img.alt || '').trim() || 'Advert Eyez';

    splitViewer.querySelector('.split-card-title .copy-wrap').textContent = title;
    splitViewer.querySelector('.split-copyright .copy-wrap').textContent = String(new Date().getFullYear());

    const from = sourceRectOf(link);

    if (splitImage) splitImage.remove();
    splitImage = document.createElement('img');
    splitImage.className = 'split-zoom-image';
    splitImage.src = img.currentSrc || img.src;
    splitImage.alt = '';
    splitImage.style.left = `${from.left}px`;
    splitImage.style.top = `${from.top}px`;
    splitImage.style.width = `${from.width}px`;
    splitImage.style.height = `${from.height}px`;
    document.body.appendChild(splitImage);

    const to = panelRect();

    splitViewer.classList.add('is-open');
    splitViewer.setAttribute('aria-hidden', 'false');
    splitViewer.inert = false;
    document.documentElement.classList.add('is-split-open');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        splitImage.style.left = `${to.left}px`;
        splitImage.style.top = `${to.top}px`;
        splitImage.style.width = `${to.width}px`;
        splitImage.style.height = `${to.height}px`;
      });
    });

    splitTimer = window.setTimeout(() => {
      splitNavigating = true;
      window.location.href = href;
    }, splitMotion.matches ? 150 : SPLIT_MS + SPLIT_HOLD_MS);
  };

  // Escape cancels the pending navigation and flies the image back.
  const closeSplit = () => {
    if (!splitOpen || splitClosing) return;
    window.clearTimeout(splitTimer);
    splitOpen = false;
    splitClosing = true;

    const to = sourceRectOf(splitSource);

    if (splitImage) {
      splitImage.style.left = `${to.left}px`;
      splitImage.style.top = `${to.top}px`;
      splitImage.style.width = `${to.width}px`;
      splitImage.style.height = `${to.height}px`;
    }

    splitViewer.classList.remove('is-open');
    splitViewer.setAttribute('aria-hidden', 'true');
    splitViewer.inert = true;
    document.documentElement.classList.remove('is-split-open');

    window.setTimeout(() => {
      if (splitImage) {
        splitImage.remove();
        splitImage = null;
      }
      splitClosing = false;
      splitSource = null;
    }, splitMotion.matches ? 0 : SPLIT_MS);
  };

  splitTriggers.forEach(link => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      openSplit(link);
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && splitOpen) closeSplit();
  });

  // The split view already animated the hand-off; skip the browser's root
  // crossfade so the two don't stack.
  window.addEventListener('pageswap', event => {
    if (splitNavigating && event.viewTransition) event.viewTransition.skipTransition();
  });
}

// Service gallery: the clicked image expands into a detail view with a short
// description of the work.
const serviceGallery = document.querySelector('.service-gallery');

if (serviceGallery) {
  const galleryMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const GALLERY_MS = 620;
  const galleryLinks = Array.from(serviceGallery.querySelectorAll('a[href]'));
  const serviceName = (document.querySelector('#service-title')?.textContent || '').trim();
  const serviceIntro = (document.querySelector('.service-intro p')?.textContent || '').trim();

  let detail = null;
  let detailImage = null;
  let detailSource = null;
  let detailOpen = false;
  let detailClosing = false;

  const fitRect = (box, ratio) => {
    let width = box.width;
    let height = width / ratio;
    if (height > box.height) {
      height = box.height;
      width = height * ratio;
    }
    return {
      left: box.left + (box.width - width) / 2,
      top: box.top + (box.height - height) / 2,
      width,
      height
    };
  };

  const targetRectOf = img => {
    const slot = detail.querySelector('.gallery-detail-slot').getBoundingClientRect();
    const ratio = img.naturalWidth && img.naturalHeight
      ? img.naturalWidth / img.naturalHeight
      : slot.width / slot.height || 1.4;
    return fitRect(slot, ratio);
  };

  const ensureDetail = () => {
    if (detail) return;

    detail = document.createElement('div');
    detail.className = 'gallery-detail';
    detail.setAttribute('aria-hidden', 'true');
    detail.innerHTML = `
      <div class="gallery-detail-backdrop" data-gallery-close></div>
      <div class="gallery-detail-layout">
        <div class="gallery-detail-slot" aria-hidden="true"></div>
        <div class="gallery-detail-content">
          <p class="gallery-detail-index mono"></p>
          <h2 class="gallery-detail-title"><span class="copy-wrap"></span></h2>
          <p class="gallery-detail-meta mono"></p>
          <p class="gallery-detail-desc"></p>
          <button class="gallery-detail-close mono" type="button">Close <span aria-hidden="true">&times;</span></button>
        </div>
      </div>`;
    document.body.appendChild(detail);
    detail.inert = true;

    detail.querySelector('[data-gallery-close]').addEventListener('click', () => closeDetail());
    detail.querySelector('.gallery-detail-close').addEventListener('click', () => closeDetail());
  };

  const openDetail = (link, index) => {
    const img = link.querySelector('img');
    if (!img || detailOpen || detailClosing) return;

    detailSource = link;
    detailOpen = true;
    detailClosing = false;
    ensureDetail();

    const title = (img.alt || 'Selected work').trim();
    detail.querySelector('.gallery-detail-index').textContent =
      `${String(index + 1).padStart(2, '0')} / ${String(galleryLinks.length).padStart(2, '0')}`;
    detail.querySelector('.gallery-detail-title .copy-wrap').textContent = title;
    detail.querySelector('.gallery-detail-meta').textContent =
      serviceName ? `Advert Eyez \u00b7 ${serviceName}` : 'Advert Eyez';
    detail.querySelector('.gallery-detail-desc').textContent =
      (link.dataset.description || serviceIntro || 'Selected work from this service.').trim();

    const from = img.getBoundingClientRect();
    const to = targetRectOf(img);

    if (detailImage) detailImage.remove();
    detailImage = document.createElement('img');
    detailImage.className = 'split-zoom-image';
    detailImage.src = img.currentSrc || img.src;
    detailImage.alt = '';
    detailImage.style.left = `${from.left}px`;
    detailImage.style.top = `${from.top}px`;
    detailImage.style.width = `${from.width}px`;
    detailImage.style.height = `${from.height}px`;
    document.body.appendChild(detailImage);

    detail.classList.add('is-open');
    detail.setAttribute('aria-hidden', 'false');
    detail.inert = false;
    document.documentElement.classList.add('is-split-open');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        detailImage.style.left = `${to.left}px`;
        detailImage.style.top = `${to.top}px`;
        detailImage.style.width = `${to.width}px`;
        detailImage.style.height = `${to.height}px`;
      });
    });

    window.setTimeout(() => {
      if (detailOpen) detail.querySelector('.gallery-detail-close').focus({ preventScroll: true });
    }, galleryMotion.matches ? 0 : GALLERY_MS);
  };

  const closeDetail = () => {
    if (!detailOpen || detailClosing || !detailSource) return;
    detailClosing = true;
    detailOpen = false;

    const img = detailSource.querySelector('img');
    const to = img ? img.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };

    if (detailImage) {
      detailImage.style.left = `${to.left}px`;
      detailImage.style.top = `${to.top}px`;
      detailImage.style.width = `${to.width}px`;
      detailImage.style.height = `${to.height}px`;
    }

    detail.classList.remove('is-open');
    detail.setAttribute('aria-hidden', 'true');
    detail.inert = true;
    document.documentElement.classList.remove('is-split-open');

    const source = detailSource;
    window.setTimeout(() => {
      if (detailImage) {
        detailImage.remove();
        detailImage = null;
      }
      detailClosing = false;
      detailSource = null;
      source.focus({ preventScroll: true });
    }, galleryMotion.matches ? 0 : GALLERY_MS);
  };

  galleryLinks.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      event.preventDefault();
      openDetail(link, index);
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && detailOpen) closeDetail();
  });
}

// Contact page: compose a structured campaign brief into an email.
const campaignForm = document.querySelector('[data-campaign-form]');

if (campaignForm) {
  const formStatus = campaignForm.querySelector('[data-form-status]');

  campaignForm.addEventListener('submit', event => {
    event.preventDefault();

    const data = new FormData(campaignForm);
    const value = key => String(data.get(key) || '').trim();
    const lines = [
      `Name: ${value('name')}`,
      `Company: ${value('company') || '—'}`,
      `Email: ${value('email')}`,
      `Phone: ${value('phone') || '—'}`,
      `Service: ${value('service')}`,
      `Budget: ${value('budget')}`,
      '',
      'Brief:',
      value('message'),
    ];
    const subject = `Campaign brief — ${value('service')} — ${value('name')}`;
    const href = `mailto:info@adverteyez.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`;

    if (formStatus) {
      formStatus.textContent = 'Opening your email app. If nothing happens, write to info@adverteyez.com.';
    }

    window.location.href = href;
  });
}

// Tap-to-copy email with a graceful fallback.
document.querySelectorAll('[data-copy-email]').forEach(button => {
  button.addEventListener('click', async () => {
    const email = button.dataset.copyEmail;
    const original = button.textContent;

    try {
      await navigator.clipboard.writeText(email);
      button.textContent = 'Copied';
    } catch (error) {
      button.textContent = email;
    }

    window.setTimeout(() => {
      button.textContent = original;
    }, 1600);
  });
});
