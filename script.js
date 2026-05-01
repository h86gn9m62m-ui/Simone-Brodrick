/* =====================================================================
   FILAMENT — bespoke fine line tattoo atelier
   ===================================================================== */

(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------
     Gallery designs — each is a fine-line SVG drawn inline.
     ------------------------------------------------------------------ */
  const designs = [
    {
      title: 'Sois douce',
      category: 'mantra',
      categoryLabel: 'Mantra · Script',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round">
          <path d="M40 170 C 60 150 78 162 70 178 C 62 192 50 188 50 170 C 50 152 70 142 90 152 C 108 162 100 184 86 188" stroke-width="0.95"/>
          <path d="M86 188 C 96 196 112 192 116 178 C 120 164 110 152 100 156"/>
          <path d="M120 174 C 130 160 142 156 150 168 C 158 180 148 192 138 188 C 130 184 132 174 142 168"/>
          <path d="M155 168 C 165 158 178 156 182 168 C 186 178 178 188 168 184"/>
          <path d="M180 178 C 190 170 200 172 200 184 C 200 192 192 196 186 192"/>
          <path d="M58 218 L 200 218" stroke-width="0.4" opacity="0.35"/>
          <circle cx="120" cy="234" r="1" fill="currentColor" stroke="none"/>
          <path d="M60 138 C 62 134 70 132 74 134" stroke-width="0.5"/>
          <path d="M158 138 C 160 134 168 132 172 134" stroke-width="0.5"/>
        </svg>`,
    },
    {
      title: 'Olive sprig',
      category: 'botanical',
      categoryLabel: 'Botanical · Sprig',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M120 280 C 118 240 122 200 116 156 C 112 122 110 88 122 60"/>
          <path d="M118 240 C 100 232 84 220 76 200" stroke-width="0.55"/>
          <path d="M120 210 C 138 200 150 188 158 168" stroke-width="0.55"/>
          <path d="M118 178 C 100 168 84 152 78 130" stroke-width="0.55"/>
          <path d="M120 148 C 138 138 152 122 160 102" stroke-width="0.55"/>
          <path d="M118 116 C 102 108 90 92 88 76" stroke-width="0.55"/>
          <path d="M122 84 C 138 76 150 60 154 44" stroke-width="0.55"/>
          <!-- leaves -->
          <path d="M88 218 C 76 210 70 196 78 184 C 84 196 90 208 88 218Z" stroke-width="0.5"/>
          <path d="M150 184 C 162 174 168 158 160 148 C 152 158 146 174 150 184Z" stroke-width="0.5"/>
          <path d="M86 152 C 76 144 72 130 80 120 C 86 130 90 142 86 152Z" stroke-width="0.5"/>
          <path d="M152 120 C 162 110 168 96 160 86 C 152 96 146 108 152 120Z" stroke-width="0.5"/>
          <path d="M94 92 C 86 84 82 72 90 64 C 96 72 100 82 94 92Z" stroke-width="0.5"/>
          <path d="M148 60 C 156 52 162 40 154 32 C 146 40 142 50 148 60Z" stroke-width="0.5"/>
          <!-- olives -->
          <ellipse cx="78" cy="200" rx="3" ry="4.5" stroke-width="0.5"/>
          <ellipse cx="160" cy="168" rx="3" ry="4.5" stroke-width="0.5"/>
          <ellipse cx="78" cy="130" rx="3" ry="4.5" stroke-width="0.5"/>
          <!-- stem dots -->
          <circle cx="120" cy="290" r="1.2" fill="currentColor" stroke="none"/>
        </svg>`,
    },
    {
      title: 'Sun & moon',
      category: 'celestial',
      categoryLabel: 'Celestial · Pair',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round">
          <line x1="120" y1="44" x2="120" y2="100" stroke-width="0.55"/>
          <line x1="120" y1="220" x2="120" y2="278" stroke-width="0.55"/>
          <circle cx="120" cy="130" r="34" stroke-width="0.7"/>
          <path d="M96 196 C 96 174 106 158 120 154 C 134 158 144 174 144 196 C 144 218 134 234 120 238 C 106 234 96 218 96 196Z" stroke-width="0.7"/>
          <path d="M108 194 C 108 176 113 162 120 158 C 127 162 132 176 132 194 C 132 212 127 226 120 230 C 113 226 108 212 108 194Z" stroke-width="0.55"/>
          <!-- rays -->
          <g stroke-width="0.5">
            <line x1="120" y1="86" x2="120" y2="96"/>
            <line x1="120" y1="166" x2="120" y2="156" />
            <line x1="80" y1="130" x2="90" y2="130"/>
            <line x1="160" y1="130" x2="150" y2="130"/>
            <line x1="92" y1="102" x2="98" y2="108"/>
            <line x1="148" y1="102" x2="142" y2="108"/>
            <line x1="92" y1="158" x2="98" y2="152"/>
            <line x1="148" y1="158" x2="142" y2="152"/>
          </g>
          <!-- dots -->
          <circle cx="120" cy="58" r="1" fill="currentColor" stroke="none"/>
          <circle cx="120" cy="72" r="0.8" fill="currentColor" stroke="none"/>
          <circle cx="120" cy="262" r="1" fill="currentColor" stroke="none"/>
          <circle cx="120" cy="248" r="0.8" fill="currentColor" stroke="none"/>
          <circle cx="76" cy="200" r="0.9" fill="currentColor" stroke="none"/>
          <circle cx="164" cy="200" r="0.9" fill="currentColor" stroke="none"/>
          <circle cx="78" cy="226" r="0.7" fill="currentColor" stroke="none"/>
          <circle cx="162" cy="226" r="0.7" fill="currentColor" stroke="none"/>
        </svg>`,
    },
    {
      title: 'Ankle band — wisteria',
      category: 'band',
      categoryLabel: 'Band · Botanical',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="120" cy="160" rx="92" ry="14" stroke-width="0.7"/>
          <ellipse cx="120" cy="146" rx="92" ry="11" stroke-width="0.4" opacity="0.55"/>
          <ellipse cx="120" cy="174" rx="92" ry="11" stroke-width="0.4" opacity="0.55"/>
          <!-- repeating petals -->
          ${[36, 70, 104, 138, 172, 206].map(x => `
            <path d="M${x} 160 C ${x + 5} 150 ${x + 12} 148 ${x + 16} 156 C ${x + 18} 164 ${x + 12} 170 ${x + 6} 168 C ${x + 0} 166 ${x - 2} 158 ${x + 4} 156" stroke-width="0.55"/>
            <circle cx="${x + 9}" cy="160" r="0.9" fill="currentColor" stroke="none"/>
          `).join('')}
        </svg>`,
    },
    {
      title: 'Crescent & florals',
      category: 'celestial',
      categoryLabel: 'Celestial · Crescent',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M86 160 C 86 124 108 100 142 100 C 122 110 110 132 110 160 C 110 188 122 210 142 220 C 108 220 86 196 86 160Z" stroke-width="0.8"/>
          <!-- floral inside arc -->
          <path d="M138 152 C 142 144 152 144 154 152 C 156 160 148 166 142 162 C 138 158 138 154 138 152Z" stroke-width="0.5"/>
          <circle cx="146" cy="156" r="1" fill="currentColor" stroke="none"/>
          <path d="M148 168 C 150 178 152 188 148 196" stroke-width="0.45"/>
          <path d="M148 168 C 156 172 162 178 162 184" stroke-width="0.45"/>
          <path d="M148 168 C 140 172 134 178 134 184" stroke-width="0.45"/>
          <!-- leaves -->
          <path d="M156 184 C 162 178 168 174 174 178 C 170 184 164 188 156 184Z" stroke-width="0.45"/>
          <path d="M140 184 C 134 178 128 174 122 178 C 126 184 132 188 140 184Z" stroke-width="0.45"/>
          <!-- stars -->
          <g stroke-width="0.4">
            <path d="M64 90 L 64 102 M58 96 L 70 96"/>
            <path d="M180 240 L 180 252 M174 246 L 186 246"/>
            <path d="M174 80 L 174 88 M170 84 L 178 84"/>
          </g>
          <circle cx="64" cy="200" r="0.9" fill="currentColor" stroke="none"/>
          <circle cx="190" cy="120" r="0.9" fill="currentColor" stroke="none"/>
        </svg>`,
    },
    {
      title: 'Stay soft',
      category: 'mantra',
      categoryLabel: 'Mantra · Script',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round">
          <path d="M44 168 C 56 154 70 152 76 162 C 80 172 70 178 62 174 C 54 170 60 158 72 158 C 88 158 96 172 88 184 C 80 196 64 192 60 184"/>
          <path d="M96 178 C 102 168 112 162 120 168 C 128 174 124 184 116 184 C 108 184 110 174 118 172"/>
          <path d="M132 168 C 142 158 154 156 158 168 C 162 178 152 188 144 184 C 138 182 138 174 144 170"/>
          <path d="M168 168 C 178 158 190 156 196 166 C 200 174 192 184 182 182"/>
          <!-- flourish -->
          <path d="M40 210 C 70 222 110 218 138 210 C 168 200 196 200 200 212" stroke-width="0.5" opacity="0.6"/>
          <circle cx="76" cy="210" r="0.9" fill="currentColor" stroke="none"/>
          <circle cx="164" cy="210" r="0.9" fill="currentColor" stroke="none"/>
        </svg>`,
    },
    {
      title: 'Wildflower trio',
      category: 'botanical',
      categoryLabel: 'Botanical · Trio',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M70 280 C 72 240 70 200 76 160 C 80 130 86 102 92 78"/>
          <path d="M120 280 C 120 230 122 180 122 130 C 122 100 122 70 122 50"/>
          <path d="M170 280 C 168 240 172 200 168 162 C 164 132 162 100 156 78"/>
          <!-- left flower -->
          <circle cx="92" cy="74" r="6" stroke-width="0.55"/>
          <ellipse cx="92" cy="60" rx="3" ry="7" stroke-width="0.5"/>
          <ellipse cx="92" cy="60" rx="3" ry="7" transform="rotate(60 92 74)" stroke-width="0.5"/>
          <ellipse cx="92" cy="60" rx="3" ry="7" transform="rotate(-60 92 74)" stroke-width="0.5"/>
          <ellipse cx="92" cy="60" rx="3" ry="7" transform="rotate(120 92 74)" stroke-width="0.5"/>
          <ellipse cx="92" cy="60" rx="3" ry="7" transform="rotate(-120 92 74)" stroke-width="0.5"/>
          <ellipse cx="92" cy="60" rx="3" ry="7" transform="rotate(180 92 74)" stroke-width="0.5"/>
          <!-- mid flower bigger -->
          <circle cx="122" cy="46" r="9" stroke-width="0.6"/>
          <circle cx="122" cy="46" r="3" fill="currentColor" stroke="none"/>
          <g stroke-width="0.5">
            <ellipse cx="122" cy="28" rx="4" ry="9"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(45 122 46)"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(90 122 46)"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(135 122 46)"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(180 122 46)"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(225 122 46)"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(270 122 46)"/>
            <ellipse cx="122" cy="28" rx="4" ry="9" transform="rotate(315 122 46)"/>
          </g>
          <!-- right bud -->
          <ellipse cx="156" cy="74" rx="6" ry="10" stroke-width="0.55"/>
          <path d="M156 64 C 150 70 150 78 156 84"/>
          <path d="M156 64 C 162 70 162 78 156 84"/>
          <!-- leaves on stems -->
          <path d="M76 200 C 64 192 56 178 64 168 C 70 178 78 188 76 200Z" stroke-width="0.45"/>
          <path d="M122 180 C 134 172 142 158 134 148 C 128 158 122 168 122 180Z" stroke-width="0.45"/>
          <path d="M168 220 C 156 212 148 198 156 188 C 162 198 170 208 168 220Z" stroke-width="0.45"/>
        </svg>`,
    },
    {
      title: 'Forearm band — lines',
      category: 'band',
      categoryLabel: 'Band · Geometric',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round">
          <line x1="36" y1="140" x2="204" y2="140"/>
          <line x1="36" y1="180" x2="204" y2="180"/>
          <line x1="36" y1="160" x2="204" y2="160" stroke-width="0.4" opacity="0.6"/>
          <!-- repeating arrow pattern between -->
          ${Array.from({ length: 7 }, (_, i) => {
            const x = 50 + i * 24;
            return `
              <path d="M${x} 152 L ${x + 8} 160 L ${x} 168" stroke-width="0.55"/>
              <circle cx="${x + 14}" cy="160" r="0.8" fill="currentColor" stroke="none"/>
            `;
          }).join('')}
          <!-- end caps -->
          <line x1="36" y1="132" x2="36" y2="188" stroke-width="0.55"/>
          <line x1="204" y1="132" x2="204" y2="188" stroke-width="0.55"/>
        </svg>`,
    },
    {
      title: 'Sternum bloom',
      category: 'botanical',
      categoryLabel: 'Botanical · Bloom',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round">
          <line x1="120" y1="56" x2="120" y2="120" stroke-width="0.55"/>
          <line x1="120" y1="200" x2="120" y2="266" stroke-width="0.55"/>
          <!-- central bloom -->
          <circle cx="120" cy="160" r="14" stroke-width="0.7"/>
          <circle cx="120" cy="160" r="6" stroke-width="0.5"/>
          <g stroke-width="0.55">
            <path d="M120 146 C 110 130 102 120 88 118 C 96 132 108 142 120 146Z"/>
            <path d="M120 146 C 130 130 138 120 152 118 C 144 132 132 142 120 146Z"/>
            <path d="M120 174 C 110 190 102 200 88 202 C 96 188 108 178 120 174Z"/>
            <path d="M120 174 C 130 190 138 200 152 202 C 144 188 132 178 120 174Z"/>
            <path d="M106 160 C 90 156 78 152 70 142 C 78 154 90 162 106 160Z"/>
            <path d="M134 160 C 150 156 162 152 170 142 C 162 154 150 162 134 160Z"/>
            <path d="M106 160 C 90 164 78 168 70 178 C 78 168 90 162 106 160Z"/>
            <path d="M134 160 C 150 164 162 168 170 178 C 162 168 150 162 134 160Z"/>
          </g>
          <circle cx="120" cy="160" r="1.6" fill="currentColor" stroke="none"/>
          <!-- accents -->
          <circle cx="120" cy="92" r="1.2" fill="currentColor" stroke="none"/>
          <circle cx="120" cy="228" r="1.2" fill="currentColor" stroke="none"/>
          <path d="M104 90 L 136 90" stroke-width="0.4" opacity="0.5"/>
          <path d="M104 230 L 136 230" stroke-width="0.4" opacity="0.5"/>
        </svg>`,
    },
    {
      title: 'Breathe',
      category: 'mantra',
      categoryLabel: 'Mantra · Single word',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.85" stroke-linecap="round" stroke-linejoin="round">
          <path d="M48 170 C 56 156 72 152 80 160 C 88 168 80 180 72 178 C 64 176 64 168 70 164"/>
          <path d="M82 170 C 90 158 100 158 102 170 C 102 178 96 184 92 178 C 88 174 90 168 96 168"/>
          <path d="M104 178 C 108 168 116 158 124 168 C 130 176 124 184 118 184"/>
          <path d="M126 168 C 132 156 144 156 146 168 C 146 178 140 184 136 178 C 132 174 134 168 140 168"/>
          <path d="M148 178 C 152 170 160 162 170 168 C 178 174 174 184 168 186"/>
          <path d="M170 168 C 176 158 188 154 192 162 C 196 170 188 178 182 176"/>
          <!-- soft underline -->
          <path d="M50 206 C 80 214 130 212 188 206" stroke-width="0.4" opacity="0.5"/>
          <circle cx="120" cy="232" r="1" fill="currentColor" stroke="none"/>
        </svg>`,
    },
    {
      title: 'Compass · north',
      category: 'celestial',
      categoryLabel: 'Celestial · Geometric',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="120" cy="160" r="60" stroke-width="0.7"/>
          <circle cx="120" cy="160" r="42" stroke-width="0.4" opacity="0.55"/>
          <circle cx="120" cy="160" r="22" stroke-width="0.55"/>
          <circle cx="120" cy="160" r="2" fill="currentColor" stroke="none"/>
          <line x1="120" y1="84" x2="120" y2="100"/>
          <line x1="120" y1="220" x2="120" y2="236"/>
          <line x1="44" y1="160" x2="60" y2="160"/>
          <line x1="180" y1="160" x2="196" y2="160"/>
          <path d="M120 100 L 132 160 L 120 144 L 108 160 Z" stroke-width="0.55"/>
          <path d="M120 220 L 132 160 L 120 176 L 108 160 Z" stroke-width="0.4" opacity="0.55"/>
          <g stroke-width="0.4">
            <line x1="74" y1="114" x2="84" y2="124"/>
            <line x1="166" y1="114" x2="156" y2="124"/>
            <line x1="74" y1="206" x2="84" y2="196"/>
            <line x1="166" y1="206" x2="156" y2="196"/>
          </g>
          <!-- text indicator -->
          <text x="120" y="80" text-anchor="middle" font-family="Cinzel, serif" font-size="9" letter-spacing="2" fill="currentColor" stroke="none">N</text>
        </svg>`,
    },
    {
      title: 'Wrist band — vine',
      category: 'band',
      categoryLabel: 'Band · Vine',
      svg: `
        <svg viewBox="0 0 240 320" fill="none" stroke="currentColor" stroke-width="0.65" stroke-linecap="round" stroke-linejoin="round">
          <ellipse cx="120" cy="160" rx="92" ry="16" stroke-width="0.6" opacity="0.5"/>
          <path d="M30 160 C 50 152 70 168 90 160 C 110 152 130 168 150 160 C 170 152 190 168 210 160" stroke-width="0.7"/>
          <path d="M30 160 C 50 168 70 152 90 160 C 110 168 130 152 150 160 C 170 168 190 152 210 160" stroke-width="0.4" opacity="0.6"/>
          <!-- leaves at peaks -->
          ${[60, 100, 140, 180].map((x, i) => `
            <path d="M${x} 152 C ${x - 4} 144 ${x - 6} 136 ${x} 130 C ${x + 4} 138 ${x + 4} 146 ${x} 152Z" stroke-width="0.5"/>
            <circle cx="${x}" cy="${i % 2 ? 168 : 152}" r="0.8" fill="currentColor" stroke="none"/>
          `).join('')}
        </svg>`,
    },
  ];

  /* ------------------------------------------------------------------
     Render gallery
     ------------------------------------------------------------------ */
  const galleryEl = document.getElementById('gallery');
  if (galleryEl) {
    designs.forEach((design, idx) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'gallery-item reveal';
      item.dataset.index = String(idx);
      item.dataset.category = design.category;
      item.setAttribute('aria-label', `View ${design.title}`);
      item.innerHTML = `
        ${design.svg}
        <span class="gallery-item-zoom" aria-hidden="true">+</span>
        <span class="gallery-item-meta">
          <strong>${design.title}</strong>
          <span>${design.categoryLabel}</span>
        </span>
      `;
      galleryEl.appendChild(item);
    });
  }

  /* ------------------------------------------------------------------
     Reveal-on-scroll
     ------------------------------------------------------------------ */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('is-visible');
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -60px 0px' }
    );
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-visible'));
  }

  /* ------------------------------------------------------------------
     Loader fade out
     ------------------------------------------------------------------ */
  const loader = document.getElementById('loader');
  window.addEventListener('load', () => {
    setTimeout(() => loader && loader.classList.add('is-done'), reduceMotion ? 0 : 1700);
  });

  /* ------------------------------------------------------------------
     Custom cursor
     ------------------------------------------------------------------ */
  const cursor = document.getElementById('cursor');
  const cursorRing = document.getElementById('cursorRing');
  const fineHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (fineHover && cursor && cursorRing) {
    let mx = -100, my = -100, rx = -100, ry = -100;
    document.addEventListener('mousemove', (e) => {
      mx = e.clientX; my = e.clientY;
      cursor.style.left = mx + 'px';
      cursor.style.top = my + 'px';
    });
    const animate = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      cursorRing.style.left = rx + 'px';
      cursorRing.style.top = ry + 'px';
      requestAnimationFrame(animate);
    };
    animate();

    const hoverables = 'a, button, .size-option, .filter, .gallery-item, summary, label, [data-magnetic]';
    document.addEventListener('mouseover', (e) => {
      if (e.target.closest(hoverables)) document.body.classList.add('cursor-hover');
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest(hoverables)) document.body.classList.remove('cursor-hover');
    });
  }

  /* ------------------------------------------------------------------
     Magnetic buttons
     ------------------------------------------------------------------ */
  if (fineHover && !reduceMotion) {
    document.querySelectorAll('[data-magnetic]').forEach((btn) => {
      btn.addEventListener('mousemove', (e) => {
        const rect = btn.getBoundingClientRect();
        const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.18;
        const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.18;
        btn.style.transform = `translate(${dx}px, ${dy}px)`;
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = '';
      });
    });
  }

  /* ------------------------------------------------------------------
     Scroll progress + nav style
     ------------------------------------------------------------------ */
  const progress = document.getElementById('scrollProgress');
  const nav = document.getElementById('nav');
  const onScroll = () => {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const scrolled = docHeight > 0 ? (window.scrollY / docHeight) * 100 : 0;
    if (progress) progress.style.width = scrolled + '%';
    if (nav) nav.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ------------------------------------------------------------------
     Mobile nav
     ------------------------------------------------------------------ */
  const navToggle = document.getElementById('navToggle');
  const navLinks = document.getElementById('navLinks');
  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => {
      const open = navLinks.classList.toggle('is-open');
      navToggle.setAttribute('aria-expanded', String(open));
    });
    navLinks.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => {
        navLinks.classList.remove('is-open');
        navToggle.setAttribute('aria-expanded', 'false');
      })
    );
  }

  /* ------------------------------------------------------------------
     Gallery filters
     ------------------------------------------------------------------ */
  const filterEls = document.querySelectorAll('.filter');
  filterEls.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterEls.forEach((b) => {
        b.classList.remove('is-active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('is-active');
      btn.setAttribute('aria-selected', 'true');
      const filter = btn.dataset.filter;
      document.querySelectorAll('.gallery-item').forEach((item) => {
        const match = filter === 'all' || item.dataset.category === filter;
        item.classList.toggle('is-hidden', !match);
      });
    });
  });

  /* ------------------------------------------------------------------
     Lightbox
     ------------------------------------------------------------------ */
  const lightbox = document.getElementById('lightbox');
  const lbArt = document.getElementById('lightboxArt');
  const lbTitle = document.getElementById('lightboxTitle');
  const lbCat = document.getElementById('lightboxCat');
  const lbClose = document.getElementById('lightboxClose');
  const lbPrev = document.getElementById('lightboxPrev');
  const lbNext = document.getElementById('lightboxNext');
  let currentIdx = 0;

  const openLightbox = (idx) => {
    currentIdx = idx;
    const d = designs[idx];
    if (!d) return;
    lbArt.innerHTML = d.svg;
    lbTitle.textContent = d.title;
    lbCat.textContent = d.categoryLabel;
    lightbox.classList.add('is-open');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };
  const closeLightbox = () => {
    lightbox.classList.remove('is-open');
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  };
  const stepLightbox = (dir) => {
    let next = currentIdx;
    for (let i = 0; i < designs.length; i++) {
      next = (next + dir + designs.length) % designs.length;
      // Skip filtered-out items
      const item = document.querySelector(`.gallery-item[data-index="${next}"]`);
      if (item && !item.classList.contains('is-hidden')) {
        openLightbox(next);
        return;
      }
    }
  };

  if (galleryEl) {
    galleryEl.addEventListener('click', (e) => {
      const item = e.target.closest('.gallery-item');
      if (item) openLightbox(parseInt(item.dataset.index, 10));
    });
  }
  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', () => stepLightbox(-1));
  if (lbNext) lbNext.addEventListener('click', () => stepLightbox(1));
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (!lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowRight') stepLightbox(1);
    if (e.key === 'ArrowLeft') stepLightbox(-1);
  });

  /* ------------------------------------------------------------------
     Pricing tier prefill / size selector sync
     ------------------------------------------------------------------ */
  const sizeOptions = document.getElementById('sizeOptions');
  const setSelectedSize = (value) => {
    if (!sizeOptions) return;
    sizeOptions.querySelectorAll('.size-option').forEach((opt) => {
      const input = opt.querySelector('input');
      const isMatch = input.value === value;
      input.checked = isMatch;
      opt.classList.toggle('is-selected', isMatch);
    });
  };
  if (sizeOptions) {
    sizeOptions.addEventListener('change', (e) => {
      if (e.target.matches('input[name="size"]')) setSelectedSize(e.target.value);
    });
    sizeOptions.querySelectorAll('.size-option').forEach((opt) => {
      opt.addEventListener('click', () => {
        const input = opt.querySelector('input');
        if (input) setSelectedSize(input.value);
      });
    });
  }

  document.querySelectorAll('[data-prefill]').forEach((el) => {
    el.addEventListener('click', () => {
      const value = el.dataset.prefill;
      if (value) setSelectedSize(value);
    });
  });

  /* ------------------------------------------------------------------
     Brief character counter
     ------------------------------------------------------------------ */
  const briefEl = document.getElementById('brief');
  const briefCount = document.getElementById('briefCount');
  if (briefEl && briefCount) {
    const MAX = 600;
    briefEl.setAttribute('maxlength', String(MAX));
    briefEl.addEventListener('input', () => {
      briefCount.textContent = String(briefEl.value.length);
    });
  }

  /* ------------------------------------------------------------------
     Form validation + submission (no backend; demo only)
     ------------------------------------------------------------------ */
  const form = document.getElementById('commissionForm');
  const formStatus = document.getElementById('formStatus');

  const validators = {
    name: (v) => v.trim().length >= 2 || 'Please share your name.',
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) || 'A valid email, please.',
    brief: (v) => v.trim().length >= 12 || 'A few more words about the piece would help.',
  };

  const showError = (name, message) => {
    const errEl = form.querySelector(`.field-error[data-for="${name}"]`);
    const fieldEl = form.querySelector(`#${name}`)?.closest('.field');
    if (errEl) errEl.textContent = message || '';
    if (fieldEl) fieldEl.classList.toggle('is-invalid', Boolean(message));
  };

  if (form) {
    ['name', 'email', 'brief'].forEach((name) => {
      const el = form.querySelector(`#${name}`);
      if (!el) return;
      el.addEventListener('blur', () => {
        const result = validators[name](el.value);
        showError(name, result === true ? '' : result);
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstError = null;

      ['name', 'email', 'brief'].forEach((name) => {
        const el = form.querySelector(`#${name}`);
        if (!el) return;
        const result = validators[name](el.value);
        if (result !== true) {
          showError(name, result);
          if (!firstError) firstError = el;
        } else {
          showError(name, '');
        }
      });

      const consent = form.querySelector('#consent');
      if (consent && !consent.checked) {
        formStatus.className = 'form-status is-error';
        formStatus.textContent = 'Please confirm you understand designs are sold as artwork only.';
        if (!firstError) firstError = consent;
        firstError.focus();
        return;
      }

      if (firstError) {
        formStatus.className = 'form-status is-error';
        formStatus.textContent = 'A few details are missing — see above.';
        firstError.focus();
        return;
      }

      formStatus.className = 'form-status is-success';
      formStatus.textContent = 'Brief received. We’ll be in touch within two working days.';
      form.reset();
      if (briefCount) briefCount.textContent = '0';
      setSelectedSize('Small');
    });
  }

  /* ------------------------------------------------------------------
     Newsletter (demo)
     ------------------------------------------------------------------ */
  const newsletter = document.getElementById('newsletter');
  const newsletterStatus = document.getElementById('newsletterStatus');
  if (newsletter) {
    newsletter.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = newsletter.querySelector('input');
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((input.value || '').trim());
      if (!valid) {
        newsletterStatus.textContent = 'Please enter a valid email address.';
        return;
      }
      newsletterStatus.textContent = 'Thank you — letters in spring and autumn.';
      newsletter.reset();
    });
  }

  /* ------------------------------------------------------------------
     Year
     ------------------------------------------------------------------ */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
})();
