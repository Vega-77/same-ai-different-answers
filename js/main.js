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
