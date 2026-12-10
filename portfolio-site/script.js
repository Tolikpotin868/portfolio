// ===========================
// Helpers
// ===========================
const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const header = document.querySelector('.site-header');

function getHeaderOffset() {
  return header ? header.offsetHeight + 16 : 80;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

// ===========================
// Mobile menu toggle
// ===========================
const menuToggle = document.querySelector('.menu-toggle');
const navLinksContainer = document.querySelector('.nav-links');

function closeMenu() {
  if (!menuToggle || !navLinksContainer) return;
  navLinksContainer.classList.remove('open');
  menuToggle.setAttribute('aria-expanded', 'false');
}

function openMenu() {
  if (!menuToggle || !navLinksContainer) return;
  navLinksContainer.classList.add('open');
  menuToggle.setAttribute('aria-expanded', 'true');
}

if (menuToggle && navLinksContainer) {
  menuToggle.addEventListener('click', () => {
    const isOpen = navLinksContainer.classList.contains('open');
    if (isOpen) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  // Close menu when clicking outside
  document.addEventListener('click', (event) => {
    const isClickInside =
      navLinksContainer.contains(event.target) || menuToggle.contains(event.target);
    if (!isClickInside && navLinksContainer.classList.contains('open')) {
      closeMenu();
    }
  });

  // Close menu on Escape
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navLinksContainer.classList.contains('open')) {
      closeMenu();
      menuToggle.focus();
    }
  });
}

// ===========================
// Current year in footer
// ===========================
const yearEl = document.getElementById('year');
if (yearEl) {
  yearEl.textContent = new Date().getFullYear();
}

// ===========================
// Scroll progress + header state
// ===========================
const progressBar = document.getElementById('scrollProgressBar');

function updateScrollUI() {
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const docHeight = document.documentElement.scrollHeight - window.innerHeight;
  const progress = docHeight > 0 ? clamp(scrollTop / docHeight, 0, 1) : 0;

  if (progressBar) {
    progressBar.style.transform = `scaleX(${progress})`;
  }

  if (header) {
    header.classList.toggle('scrolled', scrollTop > 10);
  }
}

window.addEventListener('scroll', updateScrollUI, { passive: true });
window.addEventListener('resize', updateScrollUI);
updateScrollUI();

// ===========================
// Smooth scroll with animation
// ===========================
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function animateScrollTo(targetY, duration) {
  const startY = window.scrollY;
  const distance = targetY - startY;
  const startTime = performance.now();

  return new Promise((resolve) => {
    function step(currentTime) {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeInOutCubic(progress);
      window.scrollTo(0, startY + distance * eased);

      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(step);
  });
}

function pulseSection(section) {
  if (!section || prefersReducedMotion()) return;
  section.classList.remove('section-pulse');
  // Force reflow so the animation can replay
  void section.offsetWidth;
  section.classList.add('section-pulse');
  window.setTimeout(() => {
    section.classList.remove('section-pulse');
  }, 1000);
}

function getTargetSection(hash) {
  if (!hash || hash === '#') return null;
  try {
    return document.querySelector(hash);
  } catch (e) {
    return null;
  }
}

async function scrollToHash(hash, options = {}) {
  const { updateHash = true, animate = true } = options;
  const target = getTargetSection(hash);
  if (!target) return;

  const headerOffset = getHeaderOffset();
  const targetTop = Math.max(
    0,
    target.getBoundingClientRect().top + window.scrollY - headerOffset
  );

  const distance = Math.abs(window.scrollY - targetTop);
  const duration = clamp(distance * 0.45, 450, 1100);

  if (animate && !prefersReducedMotion()) {
    await animateScrollTo(targetTop, duration);
  } else {
    window.scrollTo(0, targetTop);
  }

  // Update active link immediately for responsiveness
  setActiveLinkByHash(hash === '#top' ? '' : hash);

  if (updateHash) {
    const newHash = hash === '#top' ? '#top' : hash;
    history.pushState(null, '', newHash);
  }

  // Trigger a soft transition pulse on the destination section
  if (target.matches('[data-section]')) {
    pulseSection(target);
  }
}

// Bind smooth-scroll links
document.querySelectorAll('[data-scroll-to]').forEach((link) => {
  link.addEventListener('click', (event) => {
    const hash = link.getAttribute('data-scroll-to') || link.getAttribute('href');
    if (!hash || !hash.startsWith('#')) return;

    const target = getTargetSection(hash);
    if (!target) return;

    event.preventDefault();
    closeMenu();
    scrollToHash(hash, { updateHash: true, animate: true });
  });
});

// Handle browser back/forward
window.addEventListener('popstate', () => {
  const hash = window.location.hash;
  if (hash) {
    scrollToHash(hash, { updateHash: false, animate: !prefersReducedMotion() });
  } else {
    if (prefersReducedMotion()) {
      window.scrollTo(0, 0);
    } else {
      animateScrollTo(0, 500);
    }
    setActiveLinkByHash('');
  }
});

// ===========================
// Active nav link on scroll
// ===========================
const navAnchors = Array.from(document.querySelectorAll('.nav-links a[data-scroll-to]'));
const sectionTargets = Array.from(document.querySelectorAll('[data-section][id]'));

function setActiveLinkByHash(hash) {
  navAnchors.forEach((link) => {
    const linkHash = link.getAttribute('data-scroll-to');
    const isActive = Boolean(hash) && linkHash === hash;
    link.classList.toggle('active', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'true');
    } else {
      link.removeAttribute('aria-current');
    }
  });
}

function updateActiveSectionOnScroll() {
  if (!sectionTargets.length) return;

  const offset = getHeaderOffset() + 80;
  let currentId = '';

  // Find the last section whose top is above the offset line
  sectionTargets.forEach((section) => {
    const rect = section.getBoundingClientRect();
    if (rect.top <= offset && rect.bottom > offset) {
      currentId = section.id;
    }
  });

  // Fallback: when near bottom of page, activate last section
  const nearBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
  if (nearBottom) {
    const last = sectionTargets[sectionTargets.length - 1];
    if (last) currentId = last.id;
  }

  if (currentId) {
    setActiveLinkByHash('#' + currentId);
  } else {
    // At the very top (hero) - no nav item active
    const topSection = document.getElementById('top');
    if (topSection) {
      const rect = topSection.getBoundingClientRect();
      if (rect.bottom > offset) {
        setActiveLinkByHash('');
      }
    }
  }
}

// Use scroll listener (reliable for active state) + a light throttle via rAF
let scrollTicking = false;
window.addEventListener(
  'scroll',
  () => {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(() => {
      updateActiveSectionOnScroll();
      scrollTicking = false;
    });
  },
  { passive: true }
);
window.addEventListener('resize', updateActiveSectionOnScroll);
window.addEventListener('load', () => {
  updateActiveSectionOnScroll();

  // If page loads with a hash, smoothly align to it (accounting for sticky header)
  const hash = window.location.hash;
  if (hash && getTargetSection(hash)) {
    // Small delay so layout/fonts settle
    window.setTimeout(() => {
      scrollToHash(hash, { updateHash: false, animate: !prefersReducedMotion() });
    }, 60);
  }
});

// ===========================
// Scroll reveal animations
// ===========================
const revealElements = document.querySelectorAll('.reveal');

function applyStaggerDelays() {
  // Add small stagger delays inside grids/lists for a nicer cascade
  const groups = [
    '.value-grid',
    '.services-grid',
    '.cases-grid',
    '.reviews-grid',
    '.process-grid',
    '.contact-list',
    '.faq-list'
  ];

  groups.forEach((selector) => {
    const container = document.querySelector(selector);
    if (!container) return;
    const items = Array.from(container.children).filter((el) => el.classList.contains('reveal'));
    items.forEach((item, index) => {
      // Respect explicit delays (inline var or helper class)
      const hasInlineDelay = item.style.getPropertyValue('--reveal-delay');
      if (item.classList.contains('reveal-delay') || hasInlineDelay) return;
      item.style.setProperty('--reveal-delay', `${Math.min(index * 80, 320)}ms`);
    });
  });
}

function revealElement(el) {
  el.classList.add('visible');
}

function initReveal() {
  if (!revealElements.length) return;

  if (prefersReducedMotion()) {
    revealElements.forEach(revealElement);
    return;
  }

  applyStaggerDelays();

  // Failsafe: never keep content hidden if observer/script timing fails
  const failsafeTimer = window.setTimeout(() => {
    revealElements.forEach(revealElement);
  }, 2500);

  const revealIfInView = (el) => {
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    return rect.top < vh * 0.92 && rect.bottom > 0;
  };

  if (!('IntersectionObserver' in window)) {
    window.clearTimeout(failsafeTimer);
    revealElements.forEach(revealElement);
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          revealElement(entry.target);
          observer.unobserve(entry.target); // animate once
        }
      });
    },
    {
      threshold: 0.1,
      rootMargin: '0px 0px -8% 0px'
    }
  );

  revealElements.forEach((el) => {
    if (revealIfInView(el)) {
      // Let the initial hidden state paint, then animate in (hero entrance)
      const delay = parseInt(el.style.getPropertyValue('--reveal-delay'), 10) || 0;
      window.setTimeout(() => {
        requestAnimationFrame(() => revealElement(el));
      }, 120 + delay);
    } else {
      observer.observe(el);
    }
  });

  window.addEventListener('load', () => {
    // Ensure hero/top elements animate even on slow initial layout
    revealElements.forEach((el) => {
      if (!el.classList.contains('visible') && revealIfInView(el)) {
        revealElement(el);
      }
    });
  }, { once: true });
}

initReveal();

// ===========================
// Contact form (mailto, no backend)
// ===========================
(function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  const status = document.getElementById('formStatus');
  const submitBtn = form.querySelector('button[type="submit"]');
  const email = form.getAttribute('data-mailto') || 'tolikpotin@email.com';

  const fields = [
    {
      input: form.querySelector('#name'),
      message: 'Укажите, как к вам обращаться.'
    },
    {
      input: form.querySelector('#contact'),
      message: 'Оставьте email или Telegram для ответа.'
    },
    {
      input: form.querySelector('#task'),
      message: 'Опишите задачу хотя бы в двух предложениях.'
    }
  ].filter((field) => field.input);

  function setStatus(text, isError) {
    if (!status) return;
    status.textContent = text;
    status.classList.toggle('is-error', Boolean(isError));
  }

  function clearError(field) {
    field.input.removeAttribute('aria-invalid');
    field.input.removeAttribute('data-error');
  }

  function markError(field) {
    field.input.setAttribute('aria-invalid', 'true');
    field.input.setAttribute('data-error', 'true');
  }

  fields.forEach((field) => {
    field.input.addEventListener('input', () => {
      if (field.input.value.trim()) clearError(field);
      if (status && status.classList.contains('is-error')) setStatus('', false);
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();

    let firstInvalid = null;
    fields.forEach((field) => {
      const value = field.input.value.trim();
      const isEmpty = field.input.id === 'task' ? value.length < 10 : value.length === 0;
      if (isEmpty) {
        markError(field);
        if (!firstInvalid) firstInvalid = field;
      } else {
        clearError(field);
      }
    });

    if (firstInvalid) {
      setStatus(firstInvalid.message, true);
      firstInvalid.input.focus();
      return;
    }

    const name = form.querySelector('#name').value.trim();
    const contact = form.querySelector('#contact').value.trim();
    const task = form.querySelector('#task').value.trim();

    const subject = `Заявка с сайта — ${name}`;
    const body = [
      `Имя: ${name}`,
      `Контакт: ${contact}`,
      '',
      'Задача:',
      task,
      '',
      '— Отправлено с сайта-портфолио'
    ].join('\n');

    const mailto =
      `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    if (submitBtn) submitBtn.disabled = true;

    // Показываем статус и явную ссылку сразу (на случай, если mailto
    // не откроется автоматически из-за настроек браузера/ОС).
    if (status) {
      status.classList.remove('is-error');
      status.textContent = '';
      status.append(document.createTextNode('Письмо готово. Если не открылось автоматически — '));
      const fallback = document.createElement('a');
      fallback.href = mailto;
      fallback.textContent = 'открыть письмо вручную';
      fallback.style.color = '#8fd8f7';
      fallback.style.textDecoration = 'underline';
      fallback.setAttribute('data-mailto-fallback', 'true');
      status.appendChild(fallback);
      status.append(document.createTextNode('.'));
    }

    // Открываем mailto напрямую в том же пользовательском жесте (submit).
    // window.location.href — самый совместимый способ для mailto.
    window.location.href = mailto;

    window.setTimeout(() => {
      if (submitBtn) submitBtn.disabled = false;
    }, 1200);
  });
})();

// ===========================
// Starry sky background (canvas)
// ===========================
(function initStarfield() {
  const canvas = document.getElementById('starfield');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const reduceMotion = prefersReducedMotion();

  let width = 0;
  let height = 0;
  let dpr = 1;
  let stars = [];
  let animationId = null;

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function createStars() {
    const area = width * height;
    // Density-based count, capped for performance
    const count = Math.min(320, Math.max(140, Math.floor(area / 3500)));
    stars = [];

    for (let i = 0; i < count; i++) {
      const isBig = Math.random() < 0.12;
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: isBig ? rand(1.2, 2.2) : rand(0.3, 1.4),
        baseAlpha: rand(0.35, 0.95),
        twinkleSpeed: rand(0.003, 0.012),
        twinklePhase: rand(0, Math.PI * 2),
        // Slight color variation (white to soft blue)
        tint: Math.random() < 0.25 ? '180,220,255' : '255,255,255'
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    createStars();
    if (reduceMotion) {
      drawStatic();
    }
  }

  function drawFrame(time) {
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const twinkle = 0.65 + 0.35 * Math.sin(time * s.twinkleSpeed + s.twinklePhase);
      const alpha = s.baseAlpha * twinkle;

      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.tint}, ${alpha.toFixed(3)})`;
      ctx.fill();

      // Soft glow for bigger stars
      if (s.radius > 1.5) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.tint}, ${(alpha * 0.12).toFixed(3)})`;
        ctx.fill();
      }
    }

    animationId = window.requestAnimationFrame(drawFrame);
  }

  function drawStatic() {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${s.tint}, ${s.baseAlpha.toFixed(3)})`;
      ctx.fill();
    }
  }

  // Debounced resize
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resize();
      if (!reduceMotion && !animationId) {
        animationId = window.requestAnimationFrame(drawFrame);
      }
    }, 150);
  });

  // Pause animation when tab is hidden (saves CPU/battery)
  document.addEventListener('visibilitychange', () => {
    if (reduceMotion) return;
    if (document.hidden) {
      if (animationId) {
        window.cancelAnimationFrame(animationId);
        animationId = null;
      }
    } else if (!animationId) {
      animationId = window.requestAnimationFrame(drawFrame);
    }
  });

  // Init
  resize();
  if (!reduceMotion) {
    animationId = window.requestAnimationFrame(drawFrame);
  }
})();
