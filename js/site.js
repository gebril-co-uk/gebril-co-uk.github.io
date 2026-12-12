// Shared behaviour. Each block is a no-op on pages without its markup.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Local preview only: opened from disk or localhost, "group" has to be
  // "group.html". The deployed site keeps its clean links.
  if (location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
    $$('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      if (/^([a-z]+:|\/\/|#)/i.test(href)) return; // external, mailto, tel, same page
      // add .html to a last path segment that has no extension
      a.setAttribute('href', href.replace(/(^|\/)([^/.?#]+)(?=$|[?#])/, '$1$2.html'));
    });
  }

  // Mobile menu
  const toggle = $('.nav-toggle');
  toggle?.addEventListener('click', () => {
    const open = $('.site-nav').classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });

  // Research highlights carousel
  const carousel = $('.carousel');
  if (carousel) {
    const track = $('.carousel-track', carousel);
    const slides = $$('.slide', carousel);
    const dots = $$('.carousel-dots button', carousel);
    let index = 0;
    let timer;

    const show = (i) => {
      index = (i + slides.length) % slides.length;
      track.style.transform = `translateX(-${index * 100}%)`;
      slides.forEach((slide, n) => {
        slide.inert = n !== index;
        const video = $('video', slide);
        if (!video) return;
        if (n === index && !reduceMotion) video.play().catch(() => {});
        else video.pause();
      });
      dots.forEach((dot, n) => dot.setAttribute('aria-current', n === index));
    };
    const stop = () => clearInterval(timer);
    const start = () => {
      stop();
      if (!reduceMotion) timer = setInterval(() => show(index + 1), 6000);
    };

    $('[data-prev]', carousel).addEventListener('click', () => show(index - 1));
    $('[data-next]', carousel).addEventListener('click', () => show(index + 1));
    dots.forEach((dot, n) => dot.addEventListener('click', () => show(n)));
    carousel.addEventListener('mouseenter', stop);
    carousel.addEventListener('mouseleave', start);
    carousel.addEventListener('focusin', stop);
    carousel.addEventListener('focusout', start);
    show(0);
    start();
  }

  // Click an image to view it full size
  const zooms = $$('a.zoom');
  if (zooms.length && window.HTMLDialogElement) {
    const box = document.createElement('dialog');
    box.className = 'lightbox';
    box.innerHTML = '<button class="btn" type="button">Close</button><img alt="">';
    document.body.append(box);
    box.addEventListener('click', (e) => { if (e.target.tagName !== 'IMG') box.close(); });
    zooms.forEach((link) => link.addEventListener('click', (e) => {
      e.preventDefault();
      const img = $('img', box);
      img.src = link.href;
      img.alt = $('img', link).alt;
      box.showModal();
    }));
  }

  // Phone / WeChat reveal on the group page
  $$('[data-reveal]').forEach((button) => button.addEventListener('click', () => {
    const panel = document.getElementById(button.dataset.reveal);
    panel.hidden = !panel.hidden;
    button.setAttribute('aria-expanded', !panel.hidden);
  }));

  // Thesis guidelines: search and save as PDF
  const search = $('#search');
  if (search) {
    const sections = $$('.accordion details');
    let openBefore = null;

    const clearMarks = () => $$('.accordion mark').forEach((mark) => {
      const parent = mark.parentNode;
      mark.replaceWith(mark.textContent);
      parent.normalize();
    });

    const mark = (root, query) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: (node) => node.parentElement.closest('mjx-container')
          ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
      });
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      nodes.forEach((node) => {
        let rest = node;
        let at = rest.data.toLowerCase().indexOf(query);
        while (at !== -1) {
          const hit = rest.splitText(at);
          rest = hit.splitText(query.length);
          const el = document.createElement('mark');
          hit.replaceWith(el);
          el.append(hit);
          at = rest.data.toLowerCase().indexOf(query);
        }
      });
    };

    const run = () => {
      const query = search.value.trim().toLowerCase();
      clearMarks();
      if (query && !openBefore) openBefore = sections.map((s) => s.open);
      sections.forEach((section, i) => {
        const match = section.textContent.toLowerCase().includes(query);
        section.hidden = !match;
        if (query) {
          section.open = match;
          if (match) mark(section, query);
        } else if (openBefore) {
          section.open = openBefore[i];
        }
      });
      if (!query) openBefore = null;
    };

    search.addEventListener('input', run);
    $('#clearSearch').addEventListener('click', () => { search.value = ''; run(); });
    $('#downloadPDF').addEventListener('click', () => window.print());

    // Print every section, then put the page back as it was
    let printState;
    addEventListener('beforeprint', () => {
      printState = sections.map((s) => [s.open, s.hidden]);
      sections.forEach((s) => { s.open = true; s.hidden = false; });
    });
    addEventListener('afterprint', () => {
      sections.forEach((s, i) => { [s.open, s.hidden] = printState[i]; });
    });
  }

  // Martensite start temperature predictor
  const form = $('#msForm');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const v = (name) => parseFloat(form.elements[name].value) || 0;
    const [C, Cr, Co, Mn, Ni, Si, Mo, Cu, Nb, V, Al, W, Ti] =
      ['C', 'Cr', 'Co', 'Mn', 'Ni', 'Si', 'Mo', 'Cu', 'Nb', 'V', 'Al', 'W', 'Ti'].map(v);
    const Ms = 419.5 - 195.5 * C - 0.27 * Cr - Co - 29.66 * C * Mn - 13.4 * C * Ni - 2.99 * Mn * Cr
      - 1.29 * Si ** 2 - 1.5 * Cr * Ni - 0.5 * Ni ** 2 + 7.25 * Mo * Cu + 3.3 * Mo * Nb + 53.5 * V * Cu
      + 2592.5 * Al * Cu + 90 * W * Nb + 11.2 * W * Ti + 118.7 * Nb * Ti;
    const result = $('#result');
    result.textContent = `Predicted \\(M_s\\) Temperature: \\(${Ms.toFixed(2)}\\ ^{\\circ}\\text{C}\\)`;
    window.MathJax?.typesetPromise?.([result]);
  });

  // Steel-making process: one stage at a time, addressable by #hash
  const stages = $$('.stage');
  if (stages.length) {
    const links = $$('.steps a');
    const show = () => {
      const current = stages.find((s) => `#${s.id}` === location.hash) || stages[0];
      stages.forEach((s) => { s.hidden = s !== current; });
      links.forEach((a) => {
        if (a.hash === `#${current.id}`) a.setAttribute('aria-current', 'step');
        else a.removeAttribute('aria-current');
      });
    };
    // replaceState keeps the page from jumping to the panel on each click
    links.forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      history.replaceState(null, '', a.hash);
      show();
    }));
    addEventListener('hashchange', show);
    show();
  }
})();
