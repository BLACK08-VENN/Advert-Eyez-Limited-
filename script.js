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

    const titleEl = link.querySelector('.work-slide-title');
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

// Contact page: deliver the campaign brief to the team.
const campaignForm = document.querySelector('[data-campaign-form]');

if (campaignForm) {
  const formStatus = campaignForm.querySelector('[data-form-status]');
  const submitButton = campaignForm.querySelector('.contact-submit');
  const submitLabel = submitButton ? submitButton.innerHTML : '';
  const endpoint = campaignForm.dataset.endpoint;
  let sending = false;

  const setStatus = (message, state) => {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.classList.toggle('is-success', state === 'success');
    formStatus.classList.toggle('is-error', state === 'error');
  };

  const resetButton = () => {
    if (!submitButton) return;
    submitButton.innerHTML = submitLabel;
    submitButton.disabled = false;
  };

  campaignForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (sending || !endpoint) return;

    sending = true;
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Sending…';
    }
    setStatus('Sending your brief…');

    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15000);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(Object.fromEntries(new FormData(campaignForm))),
        signal: controller.signal,
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok || String(result.success) !== 'true') {
        throw new Error(result.message || 'Submission failed');
      }

      campaignForm.reset();
      setStatus('Brief sent successfully. We’ll be in touch shortly.', 'success');

      if (submitButton) {
        submitButton.textContent = 'Sent ✓';
        window.setTimeout(() => {
          resetButton();
          sending = false;
        }, 2400);
      } else {
        sending = false;
      }
      return;
    } catch (error) {
      setStatus('We couldn’t send your brief. Please email info@adverteyez.com instead.', 'error');
      resetButton();
      sending = false;
    } finally {
      window.clearTimeout(timeout);
    }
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

// Services slider (adapted from Mohammed-Faysal/image-slider-html-css-javascript)
const servicesSlider = document.querySelector('[data-services-slider]');
if (servicesSlider) {
  const nextBtn = servicesSlider.querySelector('.services-slider-next');
  const prevBtn = servicesSlider.querySelector('.services-slider-prev');
  const list = servicesSlider.querySelector('.services-slider-list');
  const runningTime = servicesSlider.querySelector('.services-slider-time');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const timeRunning = 1000;
  const timeAutoNext = 3500;
  let runTimeOut;
  let runNextAuto;

  const resetTimeAnimation = () => {
    if (!runningTime || reduceMotion.matches) return;
    runningTime.style.animation = 'none';
    // trigger reflow
    void runningTime.offsetHeight;
    runningTime.style.animation = 'servicesSliderRunningTime 3.5s linear 1 forwards';
  };

  const showSlider = (type) => {
    const items = list.querySelectorAll('.services-slider-item');
    if (!items.length) return;

    if (type === 'next') {
      list.appendChild(items[0]);
      servicesSlider.classList.add('next');
    } else {
      list.prepend(items[items.length - 1]);
      servicesSlider.classList.add('prev');
    }

    clearTimeout(runTimeOut);
    runTimeOut = setTimeout(() => {
      servicesSlider.classList.remove('next');
      servicesSlider.classList.remove('prev');
    }, timeRunning);

    clearTimeout(runNextAuto);
    if (!reduceMotion.matches) {
      runNextAuto = setTimeout(() => nextBtn.click(), timeAutoNext);
    }

    resetTimeAnimation();
  };

  nextBtn.addEventListener('click', () => showSlider('next'));
  prevBtn.addEventListener('click', () => showSlider('prev'));

  // Pause on hover/focus for usability
  const stopAuto = () => { clearTimeout(runNextAuto); };
  const startAuto = () => {
    clearTimeout(runNextAuto);
    if (!reduceMotion.matches) runNextAuto = setTimeout(() => nextBtn.click(), timeAutoNext);
  };
  servicesSlider.addEventListener('mouseenter', stopAuto);
  servicesSlider.addEventListener('mouseleave', startAuto);
  servicesSlider.addEventListener('focusin', stopAuto);
  servicesSlider.addEventListener('focusout', startAuto);

  if (reduceMotion.matches) {
    if (runningTime) runningTime.style.display = 'none';
  } else {
    resetTimeAnimation();
    runNextAuto = setTimeout(() => nextBtn.click(), timeAutoNext);
  }
}

// Hero typing effect (TypingText-style: delay + duration reveal).
(() => {
  const el = document.querySelector('[data-typing-text]');
  if (!el) return;
  const lines = Array.from(el.querySelectorAll('[data-typing-line]'));
  if (lines.length === 0) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const fullLines = lines.map((line) => line.textContent || '');
  const delay = Number(el.dataset.typingDelay || 500);
  const duration = Number(el.dataset.typingDuration || 2000);
  const totalChars = fullLines.reduce((sum, s) => sum + s.length, 0) || 1;
  const stepMs = Math.max(18, duration / totalChars);

  const caret = document.createElement('span');
  caret.className = 'typing-caret';
  caret.setAttribute('aria-hidden', 'true');

  if (reduceMotion.matches) {
    lines.forEach((line, i) => { line.textContent = fullLines[i]; });
    el.classList.add('is-typed');
    return;
  }

  lines.forEach((line) => { line.textContent = ''; });
  lines[0].appendChild(caret);

  let lineIndex = 0;
  let charIndex = 0;

  const tick = () => {
    const current = fullLines[lineIndex];
    charIndex += 1;
    lines[lineIndex].textContent = current.slice(0, charIndex);
    lines[lineIndex].appendChild(caret);

    if (charIndex < current.length) {
      window.setTimeout(tick, stepMs);
      return;
    }

    lineIndex += 1;
    charIndex = 0;
    if (lineIndex < fullLines.length) {
      lines[lineIndex].appendChild(caret);
      window.setTimeout(tick, Math.max(stepMs, 120));
      return;
    }

    el.classList.add('is-typed');
  };

  window.setTimeout(tick, delay);
})();

// WebGL fluid smoke cursor (based on the classic WebGL fluid simulation pattern).
// Kept in an IIFE to avoid colliding with the other scripts on this page.
(() => {
  const fluidMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarsePointer = window.matchMedia('(pointer: coarse)');
  if (fluidMotion.matches || coarsePointer.matches) return;

  if (!window.WebGLRenderingContext) return;

  const config = {
    SIM_RESOLUTION: 128,
    DYE_RESOLUTION: 512,
    CAPTURE_RESOLUTION: 256,
    DENSITY_DISSIPATION: 3.5,
    VELOCITY_DISSIPATION: 2,
    PRESSURE: 0.1,
    PRESSURE_ITERATIONS: 10,
    CURL: 3,
    SPLAT_RADIUS: 0.2,
    SPLAT_FORCE: 6000,
    SHADING: true,
    COLOR_UPDATE_SPEED: 10,
    PAUSED: false,
    BACK_COLOR: { r: 0.5, g: 0, b: 0 },
    TRANSPARENT: true,
  };

  const pointerPrototype = () => ({
    id: -1,
    texcoordX: 0,
    texcoordY: 0,
    prevTexcoordX: 0,
    prevTexcoordY: 0,
    deltaX: 0,
    deltaY: 0,
    down: false,
    moved: false,
    color: { r: 0, g: 0, b: 0 },
  });

  let canvas, gl, ext, blit;
  let pointers = [pointerPrototype()];
  let dye, velocity, divergence, curlFBO, pressureFBO;
  let lastUpdateTime = Date.now();
  let colorUpdateTimer = 0;
  let copyProgram, clearProgram, splatProgram, advectionProgram;
  let divergenceProgram, curlProgram, vorticityProgram, pressureProgram;
  let gradienSubtractProgram, displayMaterial;
  let running = false;
  let lastInteraction = Date.now();

  const ensureCanvas = () => {
    canvas = document.getElementById('fluid');
    if (canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'fluid';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.appendChild(canvas);
  };

  const initializeWebGL = () => {
    ensureCanvas();
    const params = {
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      preserveDrawingBuffer: false,
    };

    gl =
      canvas.getContext('webgl2', params) ||
      canvas.getContext('webgl', params) ||
      canvas.getContext('experimental-webgl', params);

    if (!gl) throw new Error('Unable to initialize WebGL.');

    const isWebGL2 = 'drawBuffers' in gl;
    let supportLinearFiltering = false;
    let halfFloat = null;

    if (isWebGL2) {
      gl.getExtension('EXT_color_buffer_float');
      supportLinearFiltering = !!gl.getExtension('OES_texture_float_linear');
    } else {
      halfFloat = gl.getExtension('OES_texture_half_float');
      supportLinearFiltering = !!gl.getExtension('OES_texture_half_float_linear');
    }

    gl.clearColor(0, 0, 0, 1);

    const halfFloatTexType = isWebGL2
      ? gl.HALF_FLOAT
      : (halfFloat && halfFloat.HALF_FLOAT_OES) || 0;

    let formatRGBA, formatRG, formatR;

    if (isWebGL2) {
      formatRGBA = getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, halfFloatTexType);
      formatRG = getSupportedFormat(gl, gl.RG16F, gl.RG, halfFloatTexType);
      formatR = getSupportedFormat(gl, gl.R16F, gl.RED, halfFloatTexType);
    } else {
      formatRGBA = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
      formatRG = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
      formatR = getSupportedFormat(gl, gl.RGBA, gl.RGBA, halfFloatTexType);
    }

    if (!formatRGBA || !formatRG || !formatR) {
      throw new Error('WebGL float textures are not supported.');
    }

    ext = {
      formatRGBA,
      formatRG,
      formatR,
      halfFloatTexType,
      supportLinearFiltering,
    };

    if (!ext.supportLinearFiltering) {
      config.DYE_RESOLUTION = 256;
      config.SHADING = false;
    }
  };

  const getSupportedFormat = (gl, internalFormat, format, type) => {
    if (!supportRenderTextureFormat(gl, internalFormat, format, type)) {
      if ('drawBuffers' in gl) {
        switch (internalFormat) {
          case gl.R16F:
            return getSupportedFormat(gl, gl.RG16F, gl.RG, type);
          case gl.RG16F:
            return getSupportedFormat(gl, gl.RGBA16F, gl.RGBA, type);
          default:
            return null;
        }
      }
      return null;
    }
    return { internalFormat, format };
  };

  const supportRenderTextureFormat = (gl, internalFormat, format, type) => {
    const texture = gl.createTexture();
    if (!texture) return false;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, 4, 4, 0, format, type, null);

    const fbo = gl.createFramebuffer();
    if (!fbo) return false;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    );
    return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  };

  const hashCode = (s) => {
    if (!s.length) return 0;
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
      hash = (hash << 5) - hash + s.charCodeAt(i);
      hash |= 0;
    }
    return hash;
  };

  const addKeywords = (source, keywords) => {
    if (!keywords) return source;
    let keywordsString = '';
    for (const keyword of keywords) keywordsString += `#define ${keyword}\n`;
    return keywordsString + source;
  };

  const compileShader = (type, source, keywords = null) => {
    const shaderSource = addKeywords(source, keywords);
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, shaderSource);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.warn(gl.getShaderInfoLog(shader));
    }
    return shader;
  };

  const createProgram = (vertexShader, fragmentShader) => {
    if (!vertexShader || !fragmentShader) return null;
    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn(gl.getProgramInfoLog(program));
    }
    return program;
  };

  const getUniforms = (program) => {
    const uniforms = {};
    const uniformCount = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < uniformCount; i++) {
      const uniformInfo = gl.getActiveUniform(program, i);
      if (uniformInfo) {
        uniforms[uniformInfo.name] = gl.getUniformLocation(program, uniformInfo.name);
      }
    }
    return uniforms;
  };

  class Program {
    constructor(vertexShader, fragmentShader) {
      this.program = createProgram(vertexShader, fragmentShader);
      this.uniforms = this.program ? getUniforms(this.program) : {};
    }
    bind() {
      if (this.program) gl.useProgram(this.program);
    }
  }

  class Material {
    constructor(vertexShader, fragmentShaderSource) {
      this.vertexShader = vertexShader;
      this.fragmentShaderSource = fragmentShaderSource;
      this.programs = {};
      this.activeProgram = null;
      this.uniforms = {};
    }
    setKeywords(keywords) {
      let hash = 0;
      for (const kw of keywords) hash += hashCode(kw);
      let program = this.programs[hash];
      if (program == null) {
        const fragmentShader = compileShader(
          gl.FRAGMENT_SHADER,
          this.fragmentShaderSource,
          keywords
        );
        program = createProgram(this.vertexShader, fragmentShader);
        this.programs[hash] = program;
      }
      if (program === this.activeProgram) return;
      if (program) this.uniforms = getUniforms(program);
      this.activeProgram = program;
    }
    bind() {
      if (this.activeProgram) gl.useProgram(this.activeProgram);
    }
  }

  const initializeShaders = () => {
    const baseVertexShader = compileShader(
      gl.VERTEX_SHADER,
      `
        precision highp float;
        attribute vec2 aPosition;
        varying vec2 vUv;
        varying vec2 vL;
        varying vec2 vR;
        varying vec2 vT;
        varying vec2 vB;
        uniform vec2 texelSize;
        void main () {
          vUv = aPosition * 0.5 + 0.5;
          vL = vUv - vec2(texelSize.x, 0.0);
          vR = vUv + vec2(texelSize.x, 0.0);
          vT = vUv + vec2(0.0, texelSize.y);
          vB = vUv - vec2(0.0, texelSize.y);
          gl_Position = vec4(aPosition, 0.0, 1.0);
        }
      `
    );

    const copyShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        uniform sampler2D uTexture;
        void main () { gl_FragColor = texture2D(uTexture, vUv); }
      `
    );

    const clearShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        uniform sampler2D uTexture;
        uniform float value;
        void main () { gl_FragColor = value * texture2D(uTexture, vUv); }
      `
    );

    const displayShaderSource = `
      precision highp float;
      precision highp sampler2D;
      varying vec2 vUv;
      varying vec2 vL;
      varying vec2 vR;
      varying vec2 vT;
      varying vec2 vB;
      uniform sampler2D uTexture;
      uniform vec2 texelSize;

      void main () {
        vec3 c = texture2D(uTexture, vUv).rgb;
        #ifdef SHADING
          vec3 lc = texture2D(uTexture, vL).rgb;
          vec3 rc = texture2D(uTexture, vR).rgb;
          vec3 tc = texture2D(uTexture, vT).rgb;
          vec3 bc = texture2D(uTexture, vB).rgb;
          float dx = length(rc) - length(lc);
          float dy = length(tc) - length(bc);
          vec3 n = normalize(vec3(dx, dy, length(texelSize)));
          vec3 l = vec3(0.0, 0.0, 1.0);
          float diffuse = clamp(dot(n, l) + 0.7, 0.7, 1.0);
          c *= diffuse;
        #endif
        float a = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c, a);
      }
    `;

    const splatShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision highp float;
        precision highp sampler2D;
        varying vec2 vUv;
        uniform sampler2D uTarget;
        uniform float aspectRatio;
        uniform vec3 color;
        uniform vec2 point;
        uniform float radius;
        void main () {
          vec2 p = vUv - point.xy;
          p.x *= aspectRatio;
          vec3 splat = exp(-dot(p, p) / radius) * color;
          vec3 base = texture2D(uTarget, vUv).xyz;
          gl_FragColor = vec4(base + splat, 1.0);
        }
      `
    );

    const advectionShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision highp float;
        precision highp sampler2D;
        varying vec2 vUv;
        uniform sampler2D uVelocity;
        uniform sampler2D uSource;
        uniform vec2 texelSize;
        uniform vec2 dyeTexelSize;
        uniform float dt;
        uniform float dissipation;

        vec4 bilerp (sampler2D sam, vec2 uv, vec2 tsize) {
          vec2 st = uv / tsize - 0.5;
          vec2 iuv = floor(st);
          vec2 fuv = fract(st);
          vec4 a = texture2D(sam, (iuv + vec2(0.5, 0.5)) * tsize);
          vec4 b = texture2D(sam, (iuv + vec2(1.5, 0.5)) * tsize);
          vec4 c = texture2D(sam, (iuv + vec2(0.5, 1.5)) * tsize);
          vec4 d = texture2D(sam, (iuv + vec2(1.5, 1.5)) * tsize);
          return mix(mix(a, b, fuv.x), mix(c, d, fuv.x), fuv.y);
        }

        void main () {
          #ifdef MANUAL_FILTERING
            vec2 coord = vUv - dt * bilerp(uVelocity, vUv, texelSize).xy * texelSize;
            vec4 result = bilerp(uSource, coord, dyeTexelSize);
          #else
            vec2 coord = vUv - dt * texture2D(uVelocity, vUv).xy * texelSize;
            vec4 result = texture2D(uSource, coord);
          #endif
          float decay = 1.0 + dissipation * dt;
          gl_FragColor = result / decay;
        }
      `,
      ext.supportLinearFiltering ? null : ['MANUAL_FILTERING']
    );

    const divergenceShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uVelocity;
        void main () {
          float L = texture2D(uVelocity, vL).x;
          float R = texture2D(uVelocity, vR).x;
          float T = texture2D(uVelocity, vT).y;
          float B = texture2D(uVelocity, vB).y;
          vec2 C = texture2D(uVelocity, vUv).xy;
          if (vL.x < 0.0) { L = -C.x; }
          if (vR.x > 1.0) { R = -C.x; }
          if (vT.y > 1.0) { T = -C.y; }
          if (vB.y < 0.0) { B = -C.y; }
          float div = 0.5 * (R - L + T - B);
          gl_FragColor = vec4(div, 0.0, 0.0, 1.0);
        }
      `
    );

    const curlShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uVelocity;
        void main () {
          float L = texture2D(uVelocity, vL).y;
          float R = texture2D(uVelocity, vR).y;
          float T = texture2D(uVelocity, vT).x;
          float B = texture2D(uVelocity, vB).x;
          float vorticity = R - L - T + B;
          gl_FragColor = vec4(0.5 * vorticity, 0.0, 0.0, 1.0);
        }
      `
    );

    const vorticityShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision highp float;
        precision mediump sampler2D;
        varying vec2 vUv;
        varying vec2 vL;
        varying vec2 vR;
        varying vec2 vT;
        varying vec2 vB;
        uniform sampler2D uVelocity;
        uniform sampler2D uCurl;
        uniform float curl;
        uniform float dt;
        void main () {
          float L = texture2D(uCurl, vL).x;
          float R = texture2D(uCurl, vR).x;
          float T = texture2D(uCurl, vT).x;
          float B = texture2D(uCurl, vB).x;
          float C = texture2D(uCurl, vUv).x;
          vec2 force = 0.5 * vec2(abs(T) - abs(B), abs(R) - abs(L));
          force /= length(force) + 0.0001;
          force *= curl * C;
          force.y *= -1.0;
          vec2 velocity = texture2D(uVelocity, vUv).xy;
          velocity += force * dt;
          velocity = min(max(velocity, -1000.0), 1000.0);
          gl_FragColor = vec4(velocity, 0.0, 1.0);
        }
      `
    );

    const pressureShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uPressure;
        uniform sampler2D uDivergence;
        void main () {
          float L = texture2D(uPressure, vL).x;
          float R = texture2D(uPressure, vR).x;
          float T = texture2D(uPressure, vT).x;
          float B = texture2D(uPressure, vB).x;
          float divergence = texture2D(uDivergence, vUv).x;
          float pressure = (L + R + B + T - divergence) * 0.25;
          gl_FragColor = vec4(pressure, 0.0, 0.0, 1.0);
        }
      `
    );

    const gradientSubtractShader = compileShader(
      gl.FRAGMENT_SHADER,
      `
        precision mediump float;
        precision mediump sampler2D;
        varying highp vec2 vUv;
        varying highp vec2 vL;
        varying highp vec2 vR;
        varying highp vec2 vT;
        varying highp vec2 vB;
        uniform sampler2D uPressure;
        uniform sampler2D uVelocity;
        void main () {
          float L = texture2D(uPressure, vL).x;
          float R = texture2D(uPressure, vR).x;
          float T = texture2D(uPressure, vT).x;
          float B = texture2D(uPressure, vB).x;
          vec2 velocity = texture2D(uVelocity, vUv).xy;
          velocity.xy -= vec2(R - L, T - B);
          gl_FragColor = vec4(velocity, 0.0, 1.0);
        }
      `
    );

    copyProgram = new Program(baseVertexShader, copyShader);
    clearProgram = new Program(baseVertexShader, clearShader);
    splatProgram = new Program(baseVertexShader, splatShader);
    advectionProgram = new Program(baseVertexShader, advectionShader);
    divergenceProgram = new Program(baseVertexShader, divergenceShader);
    curlProgram = new Program(baseVertexShader, curlShader);
    vorticityProgram = new Program(baseVertexShader, vorticityShader);
    pressureProgram = new Program(baseVertexShader, pressureShader);
    gradienSubtractProgram = new Program(baseVertexShader, gradientSubtractShader);
    displayMaterial = new Material(baseVertexShader, displayShaderSource);
  };

  const initializeBlit = () => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]),
      gl.STATIC_DRAW
    );
    const elemBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elemBuffer);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint16Array([0, 1, 2, 0, 2, 3]),
      gl.STATIC_DRAW
    );
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    blit = (target, doClear = false) => {
      if (!gl) return;
      if (!target) {
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      } else {
        gl.viewport(0, 0, target.width, target.height);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
      }
      if (doClear) {
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    };
  };

  const createFBO = (w, h, internalFormat, format, type, param) => {
    gl.activeTexture(gl.TEXTURE0);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, param);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, type, null);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      texture,
      0
    );
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);

    const texelSizeX = 1 / w;
    const texelSizeY = 1 / h;

    return {
      texture,
      fbo,
      width: w,
      height: h,
      texelSizeX,
      texelSizeY,
      attach(id) {
        gl.activeTexture(gl.TEXTURE0 + id);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        return id;
      },
    };
  };

  const createDoubleFBO = (w, h, internalFormat, format, type, param) => {
    const fbo1 = createFBO(w, h, internalFormat, format, type, param);
    const fbo2 = createFBO(w, h, internalFormat, format, type, param);
    return {
      width: w,
      height: h,
      texelSizeX: fbo1.texelSizeX,
      texelSizeY: fbo1.texelSizeY,
      read: fbo1,
      write: fbo2,
      swap() {
        const tmp = this.read;
        this.read = this.write;
        this.write = tmp;
      },
    };
  };

  const getResolution = (resolution) => {
    const w = gl.drawingBufferWidth;
    const h = gl.drawingBufferHeight;
    const aspectRatio = w / h;
    const aspect = aspectRatio < 1 ? 1 / aspectRatio : aspectRatio;
    const min = Math.round(resolution);
    const max = Math.round(resolution * aspect);
    if (w > h) return { width: max, height: min };
    return { width: min, height: max };
  };

  const scaleByPixelRatio = (input) => {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    return Math.floor(input * pixelRatio);
  };

  const initFramebuffers = () => {
    const simRes = getResolution(config.SIM_RESOLUTION);
    const dyeRes = getResolution(config.DYE_RESOLUTION);
    const texType = ext.halfFloatTexType;
    const rgba = ext.formatRGBA;
    const rg = ext.formatRG;
    const r = ext.formatR;
    const filtering = ext.supportLinearFiltering ? gl.LINEAR : gl.NEAREST;

    gl.disable(gl.BLEND);

    if (!dye) {
      dye = createDoubleFBO(
        dyeRes.width,
        dyeRes.height,
        rgba.internalFormat,
        rgba.format,
        texType,
        filtering
      );
    }
    if (!velocity) {
      velocity = createDoubleFBO(
        simRes.width,
        simRes.height,
        rg.internalFormat,
        rg.format,
        texType,
        filtering
      );
    }

    divergence = createFBO(
      simRes.width,
      simRes.height,
      r.internalFormat,
      r.format,
      texType,
      gl.NEAREST
    );
    curlFBO = createFBO(
      simRes.width,
      simRes.height,
      r.internalFormat,
      r.format,
      texType,
      gl.NEAREST
    );
    pressureFBO = createDoubleFBO(
      simRes.width,
      simRes.height,
      r.internalFormat,
      r.format,
      texType,
      gl.NEAREST
    );
  };

  const updateKeywords = () => {
    const displayKeywords = [];
    if (config.SHADING) displayKeywords.push('SHADING');
    displayMaterial.setKeywords(displayKeywords);
  };

  // Light lavender smoke (#c8a2ff), kept low-intensity for subtle trails.
  const SMOKE_COLOR = { r: 0.784, g: 0.635, b: 1 };

  const generateColor = () => ({
    r: SMOKE_COLOR.r * 0.15,
    g: SMOKE_COLOR.g * 0.15,
    b: SMOKE_COLOR.b * 0.15,
  });

  const wrap = (value, min, max) => {
    const range = max - min;
    if (range === 0) return min;
    return ((value - min) % range) + min;
  };

  const calcDeltaTime = () => {
    const now = Date.now();
    let dt = (now - lastUpdateTime) / 1000;
    dt = Math.min(dt, 0.016666);
    lastUpdateTime = now;
    return dt;
  };

  const resizeCanvas = () => {
    const width = scaleByPixelRatio(canvas.clientWidth);
    const height = scaleByPixelRatio(canvas.clientHeight);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      return true;
    }
    return false;
  };

  const updateColors = (dt) => {
    colorUpdateTimer += dt * config.COLOR_UPDATE_SPEED;
    if (colorUpdateTimer >= 1) {
      colorUpdateTimer = wrap(colorUpdateTimer, 0, 1);
      pointers.forEach((p) => { p.color = generateColor(); });
    }
  };

  const applyInputs = () => {
    for (const p of pointers) {
      if (p.moved) {
        p.moved = false;
        splatPointer(p);
      }
    }
  };

  const step = (dt) => {
    gl.disable(gl.BLEND);

    curlProgram.bind();
    if (curlProgram.uniforms.texelSize) {
      gl.uniform2f(curlProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    if (curlProgram.uniforms.uVelocity) {
      gl.uniform1i(curlProgram.uniforms.uVelocity, velocity.read.attach(0));
    }
    blit(curlFBO);

    vorticityProgram.bind();
    if (vorticityProgram.uniforms.texelSize) {
      gl.uniform2f(vorticityProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    if (vorticityProgram.uniforms.uVelocity) {
      gl.uniform1i(vorticityProgram.uniforms.uVelocity, velocity.read.attach(0));
    }
    if (vorticityProgram.uniforms.uCurl) {
      gl.uniform1i(vorticityProgram.uniforms.uCurl, curlFBO.attach(1));
    }
    if (vorticityProgram.uniforms.curl) {
      gl.uniform1f(vorticityProgram.uniforms.curl, config.CURL);
    }
    if (vorticityProgram.uniforms.dt) {
      gl.uniform1f(vorticityProgram.uniforms.dt, dt);
    }
    blit(velocity.write);
    velocity.swap();

    divergenceProgram.bind();
    if (divergenceProgram.uniforms.texelSize) {
      gl.uniform2f(divergenceProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    if (divergenceProgram.uniforms.uVelocity) {
      gl.uniform1i(divergenceProgram.uniforms.uVelocity, velocity.read.attach(0));
    }
    blit(divergence);

    clearProgram.bind();
    if (clearProgram.uniforms.uTexture) {
      gl.uniform1i(clearProgram.uniforms.uTexture, pressureFBO.read.attach(0));
    }
    if (clearProgram.uniforms.value) {
      gl.uniform1f(clearProgram.uniforms.value, config.PRESSURE);
    }
    blit(pressureFBO.write);
    pressureFBO.swap();

    pressureProgram.bind();
    if (pressureProgram.uniforms.texelSize) {
      gl.uniform2f(pressureProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    if (pressureProgram.uniforms.uDivergence) {
      gl.uniform1i(pressureProgram.uniforms.uDivergence, divergence.attach(0));
    }
    for (let i = 0; i < config.PRESSURE_ITERATIONS; i++) {
      if (pressureProgram.uniforms.uPressure) {
        gl.uniform1i(pressureProgram.uniforms.uPressure, pressureFBO.read.attach(1));
      }
      blit(pressureFBO.write);
      pressureFBO.swap();
    }

    gradienSubtractProgram.bind();
    if (gradienSubtractProgram.uniforms.texelSize) {
      gl.uniform2f(gradienSubtractProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    if (gradienSubtractProgram.uniforms.uPressure) {
      gl.uniform1i(gradienSubtractProgram.uniforms.uPressure, pressureFBO.read.attach(0));
    }
    if (gradienSubtractProgram.uniforms.uVelocity) {
      gl.uniform1i(gradienSubtractProgram.uniforms.uVelocity, velocity.read.attach(1));
    }
    blit(velocity.write);
    velocity.swap();

    advectionProgram.bind();
    if (advectionProgram.uniforms.texelSize) {
      gl.uniform2f(advectionProgram.uniforms.texelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    if (!ext.supportLinearFiltering && advectionProgram.uniforms.dyeTexelSize) {
      gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, velocity.texelSizeX, velocity.texelSizeY);
    }
    const velocityId = velocity.read.attach(0);
    if (advectionProgram.uniforms.uVelocity) {
      gl.uniform1i(advectionProgram.uniforms.uVelocity, velocityId);
    }
    if (advectionProgram.uniforms.uSource) {
      gl.uniform1i(advectionProgram.uniforms.uSource, velocityId);
    }
    if (advectionProgram.uniforms.dt) {
      gl.uniform1f(advectionProgram.uniforms.dt, dt);
    }
    if (advectionProgram.uniforms.dissipation) {
      gl.uniform1f(advectionProgram.uniforms.dissipation, config.VELOCITY_DISSIPATION);
    }
    blit(velocity.write);
    velocity.swap();

    if (!ext.supportLinearFiltering && advectionProgram.uniforms.dyeTexelSize) {
      gl.uniform2f(advectionProgram.uniforms.dyeTexelSize, dye.texelSizeX, dye.texelSizeY);
    }
    if (advectionProgram.uniforms.uVelocity) {
      gl.uniform1i(advectionProgram.uniforms.uVelocity, velocity.read.attach(0));
    }
    if (advectionProgram.uniforms.uSource) {
      gl.uniform1i(advectionProgram.uniforms.uSource, dye.read.attach(1));
    }
    if (advectionProgram.uniforms.dissipation) {
      gl.uniform1f(advectionProgram.uniforms.dissipation, config.DENSITY_DISSIPATION);
    }
    blit(dye.write);
    dye.swap();
  };

  const drawDisplay = (target) => {
    const width = target ? target.width : gl.drawingBufferWidth;
    const height = target ? target.height : gl.drawingBufferHeight;
    displayMaterial.bind();
    if (config.SHADING && displayMaterial.uniforms.texelSize) {
      gl.uniform2f(displayMaterial.uniforms.texelSize, 1 / width, 1 / height);
    }
    if (displayMaterial.uniforms.uTexture) {
      gl.uniform1i(displayMaterial.uniforms.uTexture, dye.read.attach(0));
    }
    blit(target, false);
  };

  const render = (target) => {
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.BLEND);
    drawDisplay(target);
  };

  const correctRadius = (radius) => {
    const aspectRatio = canvas.width / canvas.height;
    if (aspectRatio > 1) radius *= aspectRatio;
    return radius;
  };

  const correctDeltaX = (delta) => {
    const aspectRatio = canvas.width / canvas.height;
    if (aspectRatio < 1) delta *= aspectRatio;
    return delta;
  };

  const correctDeltaY = (delta) => {
    const aspectRatio = canvas.width / canvas.height;
    if (aspectRatio > 1) delta /= aspectRatio;
    return delta;
  };

  const splat = (x, y, dx, dy, color) => {
    splatProgram.bind();
    if (splatProgram.uniforms.uTarget) {
      gl.uniform1i(splatProgram.uniforms.uTarget, velocity.read.attach(0));
    }
    if (splatProgram.uniforms.aspectRatio) {
      gl.uniform1f(splatProgram.uniforms.aspectRatio, canvas.width / canvas.height);
    }
    if (splatProgram.uniforms.point) {
      gl.uniform2f(splatProgram.uniforms.point, x, y);
    }
    if (splatProgram.uniforms.color) {
      gl.uniform3f(splatProgram.uniforms.color, dx, dy, 0);
    }
    if (splatProgram.uniforms.radius) {
      gl.uniform1f(splatProgram.uniforms.radius, correctRadius(config.SPLAT_RADIUS / 100));
    }
    blit(velocity.write);
    velocity.swap();

    if (splatProgram.uniforms.uTarget) {
      gl.uniform1i(splatProgram.uniforms.uTarget, dye.read.attach(0));
    }
    if (splatProgram.uniforms.color) {
      gl.uniform3f(splatProgram.uniforms.color, color.r, color.g, color.b);
    }
    blit(dye.write);
    dye.swap();
  };

  const splatPointer = (pointer) => {
    const dx = pointer.deltaX * config.SPLAT_FORCE;
    const dy = pointer.deltaY * config.SPLAT_FORCE;
    splat(pointer.texcoordX, pointer.texcoordY, dx, dy, pointer.color);
  };

  const clickSplat = (pointer) => {
    const color = generateColor();
    color.r *= 10;
    color.g *= 10;
    color.b *= 10;
    const dx = 10 * (Math.random() - 0.5);
    const dy = 30 * (Math.random() - 0.5);
    splat(pointer.texcoordX, pointer.texcoordY, dx, dy, color);
  };

  const updatePointerDownData = (pointer, id, posX, posY) => {
    pointer.id = id;
    pointer.down = true;
    pointer.moved = false;
    pointer.texcoordX = posX / canvas.width;
    pointer.texcoordY = 1 - posY / canvas.height;
    pointer.prevTexcoordX = pointer.texcoordX;
    pointer.prevTexcoordY = pointer.texcoordY;
    pointer.deltaX = 0;
    pointer.deltaY = 0;
    pointer.color = generateColor();
  };

  const updatePointerMoveData = (pointer, posX, posY, color) => {
    pointer.prevTexcoordX = pointer.texcoordX;
    pointer.prevTexcoordY = pointer.texcoordY;
    pointer.texcoordX = posX / canvas.width;
    pointer.texcoordY = 1 - posY / canvas.height;
    pointer.deltaX = correctDeltaX(pointer.texcoordX - pointer.prevTexcoordX);
    pointer.deltaY = correctDeltaY(pointer.texcoordY - pointer.prevTexcoordY);
    pointer.moved = Math.abs(pointer.deltaX) > 0 || Math.abs(pointer.deltaY) > 0;
    pointer.color = color;
  };

  const setupEventListeners = () => {
    window.addEventListener('mousedown', (e) => {
      const pointer = pointers[0];
      const posX = scaleByPixelRatio(e.clientX);
      const posY = scaleByPixelRatio(e.clientY);
      updatePointerDownData(pointer, -1, posX, posY);
      clickSplat(pointer);
      lastInteraction = Date.now();
      start();
    });

    window.addEventListener('mousemove', (e) => {
      const pointer = pointers[0];
      const posX = scaleByPixelRatio(e.clientX);
      const posY = scaleByPixelRatio(e.clientY);
      updatePointerMoveData(pointer, posX, posY, pointer.color);
      lastInteraction = Date.now();
      start();
    });

    window.addEventListener('touchstart', (e) => {
      const touches = e.targetTouches;
      const pointer = pointers[0];
      for (let i = 0; i < touches.length; i++) {
        const posX = scaleByPixelRatio(touches[i].clientX);
        const posY = scaleByPixelRatio(touches[i].clientY);
        updatePointerDownData(pointer, touches[i].identifier, posX, posY);
      }
      lastInteraction = Date.now();
      start();
    }, false);

    window.addEventListener('touchmove', (e) => {
      const touches = e.targetTouches;
      const pointer = pointers[0];
      for (let i = 0; i < touches.length; i++) {
        const posX = scaleByPixelRatio(touches[i].clientX);
        const posY = scaleByPixelRatio(touches[i].clientY);
        updatePointerMoveData(pointer, posX, posY, pointer.color);
      }
      lastInteraction = Date.now();
      start();
    }, false);

    window.addEventListener('touchend', () => {
      pointers[0].down = false;
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        running = false;
      } else if (!fluidMotion.matches) {
        start();
      }
    });

    fluidMotion.addEventListener?.('change', (event) => {
      if (event.matches) {
        running = false;
        canvas.style.display = 'none';
      } else {
        canvas.style.display = '';
        start();
      }
    });
  };

  const updateFrame = () => {
    if (!running) return;
    const dt = calcDeltaTime();
    if (resizeCanvas()) initFramebuffers();
    updateColors(dt);
    applyInputs();
    step(dt);
    render(null);
    // The smoke fully dissipates in ~2s, so stop rendering while idle.
    if (Date.now() - lastInteraction > 2000) {
      running = false;
      return;
    }
    requestAnimationFrame(updateFrame);
  };

  const start = () => {
    if (running || fluidMotion.matches) return;
    running = true;
    lastInteraction = Date.now();
    lastUpdateTime = Date.now();
    requestAnimationFrame(updateFrame);
  };

  const init = () => {
    try {
      initializeWebGL();
      initializeShaders();
      initializeBlit();
      updateKeywords();
      initFramebuffers();
      setupEventListeners();
      start();
    } catch (error) {
      console.warn('Fluid cursor disabled:', error);
      canvas?.remove();
    }
  };

  init();
})();
