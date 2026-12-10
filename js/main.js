// The one authored motion: chart bars grow in once when scrolled into view.
// Also highlights the current section in the menu.
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduce && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('grow');
          io.unobserve(e.target);
        }
      }
    }, { threshold: 0.4 });
    document.querySelectorAll('[data-bars]').forEach((f) => io.observe(f));
  }

  const links = [...document.querySelectorAll('.toc a')];
  const secs = links.map((a) => document.querySelector(a.getAttribute('href')));
  const spy = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        for (const a of links) {
          if (a.getAttribute('href') === '#' + e.target.id) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        }
      }
    }
  }, { rootMargin: '-30% 0px -60% 0px' });
  secs.forEach((s) => s && spy.observe(s));
}

// Page map: copies the header and essay into the right-hand rail at a small scale.
// The red frame shows the part of the page on screen; drag or click the map to move.
{
  const rail = document.querySelector('.minimap');
  const wide = matchMedia('(min-width: 1240px)');
  if (rail) {
    const view = rail.querySelector('.mm-view');
    const track = rail.querySelector('.mm-track');
    const page = rail.querySelector('.mm-page');
    const frame = rail.querySelector('.mm-frame');
    const PAGE_WIDTH = 900; // must match .mm-page width in style.css

    for (const source of document.querySelectorAll('body > header, body > main')) {
      const copy = source.cloneNode(true);
      copy.removeAttribute('id');
      for (const el of copy.querySelectorAll('[id]')) el.removeAttribute('id');
      for (const el of copy.querySelectorAll('[data-bars]')) el.removeAttribute('data-bars');
      for (const el of copy.querySelectorAll('a, button, [tabindex]')) el.setAttribute('tabindex', '-1');
      page.appendChild(copy);
    }

    let scale = 1;
    let miniHeight = 0;
    let offset = 0;
    let queued = false;

    const docHeight = () => document.documentElement.scrollHeight;

    const update = () => {
      queued = false;
      if (!wide.matches) return;
      const viewHeight = view.clientHeight;
      const total = docHeight();
      const maxScroll = Math.max(1, total - innerHeight);
      const progress = Math.min(1, Math.max(0, scrollY / maxScroll));
      offset = Math.max(0, miniHeight - viewHeight) * progress;
      track.style.transform = `translateY(${-offset}px)`;
      frame.style.top = `${(scrollY / total) * miniHeight - offset}px`;
      frame.style.height = `${(innerHeight / total) * miniHeight}px`;
    };

    const queue = () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    };

    const measure = () => {
      scale = view.clientWidth / PAGE_WIDTH;
      page.style.transform = `scale(${scale})`;
      miniHeight = page.offsetHeight * scale;
      track.style.height = `${miniHeight}px`;
      update();
    };

    const jumpTo = (clientY) => {
      const y = clientY - view.getBoundingClientRect().top + offset;
      const target = (y / miniHeight) * docHeight() - innerHeight / 2;
      scrollTo({ top: Math.max(0, target), behavior: 'instant' });
    };

    let dragging = false;
    view.addEventListener('pointerdown', (e) => {
      dragging = true;
      view.setPointerCapture(e.pointerId);
      view.classList.add('dragging');
      jumpTo(e.clientY);
    });
    view.addEventListener('pointermove', (e) => {
      if (dragging) jumpTo(e.clientY);
    });
    const stop = () => {
      dragging = false;
      view.classList.remove('dragging');
    };
    view.addEventListener('pointerup', stop);
    view.addEventListener('pointercancel', stop);

    addEventListener('scroll', queue, { passive: true });
    const resizeWatch = new ResizeObserver(measure);
    resizeWatch.observe(document.body);
    resizeWatch.observe(view);
    wide.addEventListener('change', measure);
    document.fonts?.ready.then(measure);
    measure();
  }
}
