/**
 * FLOATING WINDOW MANAGER (JLDApps 2026 - v157)
 * Gestionnaire universel de déplacement fluide et de redimensionnement des fenêtres flottantes
 * Permet de :
 * 1. Déplacer n'importe quelle fenêtre en tirant son contour haut / bandeau de titre (ultra-fluide 60-120 FPS).
 * 2. Redimensionner la hauteur par le bas (tirer sur le contour bas) pour afficher facilement toutes les traces (1, 2 ou 3).
 * 3. Redimensionner la hauteur par le haut (tirer sur la fine bordure supérieure).
 * 4. Redimensionner librement largeur et hauteur par le coin inférieur droit.
 * 5. Ajuster automatiquement la fenêtre au contenu (double-clic sur l'en-tête ou bouton Agrandir □).
 * Fonctionne sur toutes les fenêtres (Cartes & Outils, Visualiseur GPX, Créateur, Éditeur, Espace Randonner, Profil alti).
 */
class FloatingWindowManager {
  constructor() {
    this.enhancedElements = new WeakSet();
    this.activeDrag = null;
    this.activeResize = null;
    this.rafPending = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    // Scan initial
    this.scanAndEnhanceAll();

    // Observer pour toute nouvelle fenêtre injectée dynamiquement (avec garde anti-boucle)
    this._observer = new MutationObserver((mutations) => {
      if (this._isScanning) return;
      let shouldScan = false;
      for (const m of mutations) {
        if (m.addedNodes.length > 0) {
          shouldScan = true;
          break;
        }
      }
      if (shouldScan) {
        this.scanAndEnhanceAll();
      }
    });

    this._observerTarget = document.getElementById('main-map-app-container') || document.body;
    this._observer.observe(this._observerTarget, { childList: true, subtree: true });

    // Événements globaux de déplacement et redimensionnement
    window.addEventListener('mousemove', (e) => this.handleGlobalMouseMove(e), { passive: false });
    window.addEventListener('mouseup', (e) => this.handleGlobalMouseUp(e));
    window.addEventListener('touchmove', (e) => this.handleGlobalMouseMove(e), { passive: false });
    window.addEventListener('touchend', (e) => this.handleGlobalMouseUp(e));
    window.addEventListener('resize', () => this.clampAllMovedWindows());
  }

  scanAndEnhanceAll() {
    if (this._isScanning) return;
    this._isScanning = true;
    if (this._observer) this._observer.disconnect();
    try {
      const selectors = [
        '#standalone-gpx-hud',
        '#hike-preview-panel',
        '#elevation-profile-container',
        '#gpx-creator-floating-panel',
        '#gpx-editor-panel',
        '#gpx-editor-floating-panel',
        '#map-bearing-panel',
        '#map-measure-panel',
        '#cadastre-parcels-panel',
        '#cadastre-parcel-info-panel',
        '#gr-floating-banner',
        '#gr-color-filter-panel',
        '#map-selection-banner',
        '#screen-calib-modal > div',
        '#map-area-export-modal > div',
        '#map-legend-modal > div',
        '.movable-floating-window'
      ];

      selectors.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => this.enhance(el));
      });
    } finally {
      this._isScanning = false;
      if (this._observer && this._observerTarget) {
        this._observer.observe(this._observerTarget, { childList: true, subtree: true });
      }
    }
  }

  enhance(el) {
    if (!el) return;

    el.classList.add('movable-floating-window');

    // Désactiver la propagation des clics vers Leaflet
    if (typeof L !== 'undefined' && L.DomEvent) {
      L.DomEvent.disableClickPropagation(el);
      L.DomEvent.disableScrollPropagation(el);
    }

    // 1. Bordure supérieure active pour le redimensionnement vertical par le haut
    let topResize = el.querySelector(':scope > .window-top-resize-handle');
    if (!topResize) {
      topResize = document.createElement('div');
      topResize.className = 'window-top-resize-handle';
      topResize.title = 'Tirer vers le haut pour agrandir la fenêtre';
      topResize.addEventListener('mousedown', (e) => this.startTopResize(e, el));
      topResize.addEventListener('touchstart', (e) => this.startTopResize(e, el), { passive: false });
      el.prepend(topResize);
    }

    // 2. Bordure inférieure active pour le redimensionnement vertical par le bas (Traces & Hauteur)
    let bottomResize = el.querySelector(':scope > .window-bottom-resize-handle');
    if (!bottomResize) {
      bottomResize = document.createElement('div');
      bottomResize.className = 'window-bottom-resize-handle';
      bottomResize.title = 'Tirer vers le bas pour agrandir la fenêtre et voir toutes les randonnées';
      bottomResize.addEventListener('mousedown', (e) => this.startBottomResize(e, el));
      bottomResize.addEventListener('touchstart', (e) => this.startBottomResize(e, el), { passive: false });
      el.appendChild(bottomResize);
    }

    // 3. Poignée(s) de redimensionnement en coin
    if (el.id === 'hike-preview-panel') {
      // Sur le profil altimétrique : 4 poignées d'angle façon image (proportionnelles, sans déformation)
      const oldSingle = el.querySelector(':scope > .window-corner-resize-handle');
      if (oldSingle) oldSingle.remove();
      ['nw', 'ne', 'sw', 'se'].forEach((dir) => {
        if (!el.querySelector(`:scope > .window-img-corner-${dir}`)) {
          const h = document.createElement('div');
          h.className = `window-img-corner-handle window-img-corner-${dir}`;
          h.title = 'Tirer ce coin pour agrandir ou réduire le profil altimétrique sans déformation (double-clic = taille par défaut)';
          h.addEventListener('mousedown', (e) => this.startProportionalCornerResize(e, el, dir));
          h.addEventListener('touchstart', (e) => this.startProportionalCornerResize(e, el, dir), { passive: false });
          h.addEventListener('dblclick', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.resetPreviewPanelSize(el);
          });
          el.appendChild(h);
        }
      });
    } else {
      let cornerResize = el.querySelector(':scope > .window-corner-resize-handle');
      if (!cornerResize) {
        cornerResize = document.createElement('div');
        cornerResize.className = 'window-corner-resize-handle';
        cornerResize.title = 'Tirer pour redimensionner la fenêtre';
        cornerResize.addEventListener('mousedown', (e) => this.startCornerResize(e, el));
        cornerResize.addEventListener('touchstart', (e) => this.startCornerResize(e, el), { passive: false });
        el.appendChild(cornerResize);
      }
    }

    // 4. Identifier ou équiper la barre de titre pour le déplacement
    let header = el.querySelector('.window-drag-header') ||
                 el.querySelector('#preview-drag-handle') ||
                 el.querySelector('.flex.items-center.justify-between') ||
                 el.querySelector('.flex.items-start');

    if (header) {
      header.classList.add('window-drag-header');
      header.setAttribute('title', 'Maintenir et tirer avec la souris pour déplacer cette fenêtre sur la carte (double-clic pour ajuster la taille)');

      if (!header.querySelector('.window-drag-grip') && !header.querySelector('#preview-drag-handle')) {
        const grip = document.createElement('span');
        grip.className = 'window-drag-grip text-slate-400 hover:text-white mr-1.5 text-xs opacity-75 select-none cursor-grab';
        grip.innerText = '⠿';
        grip.title = 'Déplacer';
        header.prepend(grip);
      }

      // Double-clic sur l'en-tête pour auto-ajustement de la taille
      if (!header.dataset.hasDblClick) {
        header.dataset.hasDblClick = 'true';
        header.addEventListener('dblclick', (e) => {
          if (e.target.closest('button, a, input, select, [type="button"], .hud-win-btn')) return;
          this.autoFit(el);
        });
      }
    }

    // 5. Écouteur principal de déplacement par le contour haut
    if (!el.dataset.dragListening) {
      el.dataset.dragListening = 'true';
      el.addEventListener('mousedown', (e) => this.handlePanelMouseDown(e, el));
      el.addEventListener('touchstart', (e) => this.handlePanelMouseDown(e, el), { passive: false });
    }
  }

  handlePanelMouseDown(e, el) {
    // Ignorer clics sur boutons, inputs, liens, cases à cocher, pastilles de couleur, fermetures, poignées d'angle
    const ignored = e.target.closest('button, input, select, a, [type="button"], .hud-win-btn, .custom-edit-handle, .window-corner-resize-handle, .window-img-corner-handle, .window-bottom-resize-handle, .window-top-resize-handle');
    if (ignored) return;

    const panelRect = el.getBoundingClientRect();
    const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;
    const relY = clientY - panelRect.top;
    const relBottom = panelRect.bottom - clientY;

    // Si clic très proche du bas (0-8px) -> redimensionnement par le bas
    if (relBottom <= 8) {
      this.startBottomResize(e, el);
      return;
    }

    // Si clic dans les 55 premiers pixels ou en-tête -> DÉPLACEMENT
    if (relY <= 55 || e.target.closest('.window-drag-header')) {
      this.startDrag(e, el);
    }
  }

  // --- DÉPLACEMENT PAR LE CONTOUR HAUT (FLUIDITÉ MAXIMALE 60-120 FPS) ---
  startDrag(e, el) {
    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;

    const offsetParent = el.offsetParent || document.body;
    const parentRect = offsetParent.getBoundingClientRect();
    const panelRect = el.getBoundingClientRect();

    const initialLeft = panelRect.left - parentRect.left;
    const initialTop = panelRect.top - parentRect.top;

    // Retirer toutes les classes Tailwind de positionnement relatif pour éviter les conflits
    el.classList.remove('right-2', 'sm:right-16', 'right-auto', 'left-1/2', '-translate-x-1/2', 'top-4', 'bottom-11', 'sm:bottom-12', 'transition-all', 'transition', 'duration-200', 'duration-300');

    el.style.setProperty('transition', 'none', 'important');
    el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('bottom', 'auto', 'important');
    el.style.setProperty('right', 'auto', 'important');
    el.style.setProperty('left', `${initialLeft}px`, 'important');
    el.style.setProperty('top', `${initialTop}px`, 'important');
    el.style.setProperty('width', `${panelRect.width}px`, 'important');

    el.dataset.userMoved = 'true';
    el.dataset.userLeft = String(initialLeft);
    el.dataset.userTop = String(initialTop);

    el.classList.add('window-is-moving');
    const header = el.querySelector('.window-drag-header') || el;
    header.classList.add('is-dragging');

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';

    this.activeDrag = {
      el,
      header,
      startX: clientX,
      startY: clientY,
      initialLeft,
      initialTop,
      parentLeft: parentRect.left,
      parentTop: parentRect.top,
      panelWidth: panelRect.width,
      panelHeight: panelRect.height,
      targetX: initialLeft,
      targetY: initialTop
    };

    e.preventDefault();
    e.stopPropagation();
  }

  getHeaderBottom() {
    // 1. En priorité, le header de l'application cartographique (mode #carte)
    const mapHeader = document.getElementById('main-map-header') ||
                      document.querySelector('#main-map-app-container header');
    if (mapHeader) {
      const rect = mapHeader.getBoundingClientRect();
      if (rect.height > 0) return Math.max(rect.bottom, rect.top + rect.height);
    }
    // 2. Sinon, tout header visible
    const anyHeader = document.querySelector('header');
    if (anyHeader) {
      const rect = anyHeader.getBoundingClientRect();
      if (rect.height > 0) return Math.max(rect.bottom, rect.top + rect.height);
    }
    return 0;
  }

  // --- REDIMENSIONNEMENT PAR LA BORDURE BASSE (TRACES & HAUTEUR) ---
  startBottomResize(e, el) {
    if (el.classList.contains('is-minimized')) return;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
    const offsetParent = el.offsetParent || document.body;
    const parentRect = offsetParent.getBoundingClientRect();
    const panelRect = el.getBoundingClientRect();

    const initialTop = panelRect.top - parentRect.top;
    const initialHeight = panelRect.height;

    el.classList.remove('transition-all', 'transition', 'duration-200', 'duration-300', 'bottom-11', 'sm:bottom-12');
    el.style.setProperty('transition', 'none', 'important');
    el.style.setProperty('bottom', 'auto', 'important');
    el.style.setProperty('top', `${initialTop}px`, 'important');
    el.style.setProperty('left', `${panelRect.left - parentRect.left}px`, 'important');
    el.style.setProperty('width', `${panelRect.width}px`, 'important');
    el.style.setProperty('height', `${initialHeight}px`, 'important');

    el.dataset.userResized = 'true';

    el.classList.add('window-is-moving');
    const handle = el.querySelector('.window-bottom-resize-handle');
    if (handle) handle.classList.add('is-resizing');

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ns-resize';

    this.activeResize = {
      type: 'bottom',
      el,
      handle,
      startY: clientY,
      initialHeight,
      minHeight: 80,
      targetHeight: initialHeight
    };

    e.preventDefault();
    e.stopPropagation();
  }

  // --- REDIMENSIONNEMENT PAR LA BORDURE HAUTE ---
  startTopResize(e, el) {
    if (el.classList.contains('is-minimized')) return;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
    const offsetParent = el.offsetParent || document.body;
    const parentRect = offsetParent.getBoundingClientRect();
    const panelRect = el.getBoundingClientRect();

    const initialTop = panelRect.top - parentRect.top;
    const initialHeight = panelRect.height;

    el.classList.remove('right-2', 'sm:right-16', 'right-auto', 'left-1/2', '-translate-x-1/2', 'top-4', 'bottom-11', 'sm:bottom-12', 'transition-all', 'transition', 'duration-200', 'duration-300');

    el.style.setProperty('transition', 'none', 'important');
    el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('bottom', 'auto', 'important');
    el.style.setProperty('right', 'auto', 'important');
    el.style.setProperty('left', `${panelRect.left - parentRect.left}px`, 'important');
    el.style.setProperty('top', `${initialTop}px`, 'important');
    el.style.setProperty('width', `${panelRect.width}px`, 'important');
    el.style.setProperty('height', `${initialHeight}px`, 'important');

    el.dataset.userResized = 'true';

    el.classList.add('window-is-moving');
    const handle = el.querySelector('.window-top-resize-handle');
    if (handle) handle.classList.add('is-resizing');

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'ns-resize';

    this.activeResize = {
      type: 'top',
      el,
      handle,
      startY: clientY,
      initialTop,
      initialHeight,
      minHeight: 80,
      targetTop: initialTop,
      targetHeight: initialHeight
    };

    e.preventDefault();
    e.stopPropagation();
  }

  // --- REDIMENSIONNEMENT PAR LE COIN INFÉRIEUR DROIT ---
  startCornerResize(e, el) {
    if (el.classList.contains('is-minimized')) return;
    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
    const panelRect = el.getBoundingClientRect();

    el.classList.remove('transition-all', 'transition', 'duration-200', 'duration-300');
    el.style.setProperty('transition', 'none', 'important');

    el.dataset.userResized = 'true';

    const handle = el.querySelector('.window-corner-resize-handle');
    if (handle) handle.classList.add('is-resizing');
    el.classList.add('window-is-moving');

    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'se-resize';

    this.activeResize = {
      type: 'corner',
      el,
      handle,
      startX: clientX,
      startY: clientY,
      initialWidth: panelRect.width,
      initialHeight: panelRect.height,
      minWidth: 200,
      minHeight: 80,
      targetWidth: panelRect.width,
      targetHeight: panelRect.height
    };

    e.preventDefault();
    e.stopPropagation();
  }

  // --- REDIMENSIONNEMENT PROPORTIONNEL PAR LES 4 COINS (COMME UNE IMAGE) ---
  startProportionalCornerResize(e, el, dir) {
    if (el.classList.contains('is-minimized')) return;
    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;
    const offsetParent = el.offsetParent || document.body;
    const parentRect = offsetParent.getBoundingClientRect();
    const panelRect = el.getBoundingClientRect();

    const initialLeft = panelRect.left - parentRect.left;
    const initialTop = panelRect.top - parentRect.top;
    const initialWidth = panelRect.width;
    const initialHeight = panelRect.height;

    if (!el.dataset.baseAspectRatio && initialHeight > 0) {
      el.dataset.baseAspectRatio = String(initialWidth / initialHeight);
    }
    const aspectRatio = parseFloat(el.dataset.baseAspectRatio) || (initialWidth / Math.max(1, initialHeight));

    el.classList.remove('right-3', 'sm:right-auto', 'bottom-11', 'sm:bottom-12', 'bottom-14', 'sm:max-w-md', 'transition-all', 'transition', 'duration-200', 'duration-300');
    el.style.setProperty('transition', 'none', 'important');
    el.style.setProperty('transform', 'none', 'important');
    el.style.setProperty('max-width', 'none', 'important');
    el.style.setProperty('bottom', 'auto', 'important');
    el.style.setProperty('right', 'auto', 'important');
    el.style.setProperty('left', `${initialLeft}px`, 'important');
    el.style.setProperty('top', `${initialTop}px`, 'important');
    el.style.setProperty('width', `${initialWidth}px`, 'important');
    el.style.setProperty('height', `${initialHeight}px`, 'important');

    el.dataset.userResized = 'true';
    el.dataset.userMoved = 'true';
    el.dataset.userLeft = String(initialLeft);
    el.dataset.userTop = String(initialTop);

    const resetBtn = document.getElementById('btn-reset-preview-pos');
    if (resetBtn) resetBtn.classList.remove('hidden');

    const handle = el.querySelector(`.window-img-corner-${dir}`);
    if (handle) handle.classList.add('is-resizing');
    el.classList.add('window-is-moving');

    document.body.style.userSelect = 'none';
    document.body.style.cursor = (dir === 'nw' || dir === 'se') ? 'nwse-resize' : 'nesw-resize';

    this.activeResize = {
      type: 'proportional-corner',
      dir,
      el,
      handle,
      startX: clientX,
      startY: clientY,
      parentLeft: parentRect.left,
      parentTop: parentRect.top,
      parentWidth: parentRect.width || window.innerWidth,
      parentHeight: parentRect.height || window.innerHeight,
      initialLeft,
      initialTop,
      initialRight: initialLeft + initialWidth,
      initialBottom: initialTop + initialHeight,
      initialWidth,
      initialHeight,
      aspectRatio,
      minWidth: 340,
      targetWidth: initialWidth,
      targetHeight: initialHeight
    };

    e.preventDefault();
    e.stopPropagation();
  }

  resetPreviewPanelSize(el) {
    if (!el) return;
    delete el.dataset.userResized;
    delete el.dataset.baseAspectRatio;
    el.style.removeProperty('width');
    el.style.removeProperty('height');
    el.style.removeProperty('max-width');
    if (window.ElevationProfileInstance) {
      setTimeout(() => window.ElevationProfileInstance.resizeAndDraw(), 20);
    }
    if (typeof window.App?.showToast === 'function') {
      window.App.showToast('📏 Profil altimétrique réinitialisé à sa taille par défaut', 'info');
    }
  }

  handleGlobalMouseMove(e) {
    if (!this.activeDrag && !this.activeResize) return;

    const clientX = e.type.startsWith('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.startsWith('touch') ? e.touches[0].clientY : e.clientY;

    if (this.activeDrag) {
      const d = this.activeDrag;
      const dx = clientX - d.startX;
      const dy = clientY - d.startY;

      // Dimensions réelles actuelles de la fenêtre
      const currentWidth = d.el.offsetWidth || d.panelWidth || 320;
      const currentHeight = d.el.offsetHeight || d.panelHeight || 180;

      // CONFINEMENT STRICT DANS LE VIEWPORT (Image 2) :
      // La fenêtre ne doit JAMAIS sortir de la zone utile (sous la barre d'en-tête, ni au-delà des bords)
      const headerBottom = this.getHeaderBottom();
      
      const minMargin = 8;
      const minViewportX = minMargin;
      const maxViewportX = Math.max(minMargin, window.innerWidth - currentWidth - minMargin);
      const minViewportY = Math.max(minMargin, Math.round(headerBottom) + minMargin);
      const maxViewportY = Math.max(minViewportY, window.innerHeight - currentHeight - minMargin);

      const targetViewportX = Math.min(Math.max(minViewportX, d.initialLeft + dx + d.parentLeft), maxViewportX);
      const targetViewportY = Math.min(Math.max(minViewportY, d.initialTop + dy + d.parentTop), maxViewportY);

      let newX = targetViewportX - d.parentLeft;
      let newY = targetViewportY - d.parentTop;

      d.targetX = newX;
      d.targetY = newY;

      d.el.style.setProperty('left', `${newX}px`, 'important');
      d.el.style.setProperty('top', `${newY}px`, 'important');
      d.el.dataset.userLeft = String(newX);
      d.el.dataset.userTop = String(newY);

      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (this.activeResize) {
      const r = this.activeResize;
      if (r.type === 'top') {
        const dy = clientY - r.startY;
        const headerBottom = this.getHeaderBottom();
        const minViewportY = headerBottom + 8;
        const parentTop = r.el.offsetParent ? r.el.offsetParent.getBoundingClientRect().top : 0;
        const minTop = Math.max(8, minViewportY - parentTop);

        r.targetTop = Math.max(minTop, r.initialTop + dy);
        r.targetHeight = Math.max(r.minHeight, r.initialHeight - (r.targetTop - r.initialTop));
        if (r.targetHeight >= r.minHeight) {
          r.el.style.setProperty('top', `${r.targetTop}px`, 'important');
          r.el.style.setProperty('height', `${r.targetHeight}px`, 'important');
          r.el.dataset.userTop = String(r.targetTop);
        }
      } else if (r.type === 'bottom') {
        const dy = clientY - r.startY;
        r.targetHeight = Math.max(r.minHeight, r.initialHeight + dy);
        r.el.style.setProperty('height', `${r.targetHeight}px`, 'important');
      } else if (r.type === 'corner') {
        const dx = clientX - r.startX;
        const dy = clientY - r.startY;
        r.targetWidth = Math.max(r.minWidth, r.initialWidth + dx);
        r.targetHeight = Math.max(r.minHeight, r.initialHeight + dy);
        r.el.style.setProperty('width', `${r.targetWidth}px`, 'important');
        r.el.style.setProperty('height', `${r.targetHeight}px`, 'important');
      } else if (r.type === 'proportional-corner') {
        const dx = clientX - r.startX;
        const dy = clientY - r.startY;
        const dir = r.dir;

        // Sens d'étirement par rapport au coin opposé fixe
        const signX = (dir === 'ne' || dir === 'se') ? 1 : -1;
        const signY = (dir === 'sw' || dir === 'se') ? 1 : -1;

        const widthFromX = r.initialWidth + signX * dx;
        const widthFromY = (r.initialHeight + signY * dy) * r.aspectRatio;
        let nextWidth = (Math.abs(dx) >= Math.abs(dy * r.aspectRatio)) ? widthFromX : widthFromY;

        // Limites dans la zone utile de la carte (sans déformation)
        const margin = 8;
        const headerBottom = this.getHeaderBottom();
        const minTopRel = Math.max(margin, Math.round(headerBottom) + margin - r.parentTop);
        const maxBottomRel = Math.min(r.parentHeight - margin, window.innerHeight - r.parentTop - margin);

        const maxWByX = (signX > 0)
          ? Math.max(r.minWidth, Math.min(r.parentWidth - margin, window.innerWidth - r.parentLeft - margin) - r.initialLeft)
          : Math.max(r.minWidth, r.initialRight - Math.max(margin, margin - r.parentLeft));
        const maxHByY = (signY > 0)
          ? Math.max(120, maxBottomRel - r.initialTop)
          : Math.max(120, r.initialBottom - minTopRel);
        const maxWByY = maxHByY * r.aspectRatio;

        const hardMaxW = Math.max(r.minWidth, Math.min(maxWByX, maxWByY, window.innerWidth - 24));
        nextWidth = Math.max(r.minWidth, Math.min(hardMaxW, nextWidth));
        const nextHeight = nextWidth / r.aspectRatio;

        const nextLeft = (signX > 0) ? r.initialLeft : (r.initialRight - nextWidth);
        const nextTop = (signY > 0) ? r.initialTop : (r.initialBottom - nextHeight);

        r.targetWidth = nextWidth;
        r.targetHeight = nextHeight;

        r.el.style.setProperty('left', `${Math.round(nextLeft)}px`, 'important');
        r.el.style.setProperty('top', `${Math.round(nextTop)}px`, 'important');
        r.el.style.setProperty('width', `${Math.round(nextWidth)}px`, 'important');
        r.el.style.setProperty('height', `${Math.round(nextHeight)}px`, 'important');
        r.el.dataset.userLeft = String(Math.round(nextLeft));
        r.el.dataset.userTop = String(Math.round(nextTop));
      }

      if (r.el.id === 'hike-preview-panel' && window.ElevationProfileInstance) {
        window.ElevationProfileInstance.resizeAndDraw();
      }

      e.preventDefault();
      e.stopPropagation();
    }
  }

  handleGlobalMouseUp() {
    document.body.style.userSelect = '';
    document.body.style.cursor = '';

    if (this.activeDrag) {
      const d = this.activeDrag;
      d.el.style.setProperty('left', `${d.targetX}px`, 'important');
      d.el.style.setProperty('top', `${d.targetY}px`, 'important');
      d.el.dataset.userLeft = String(d.targetX);
      d.el.dataset.userTop = String(d.targetY);
      d.el.classList.remove('window-is-moving');
      if (d.header) d.header.classList.remove('is-dragging');
      this.activeDrag = null;
    }
    if (this.activeResize) {
      const r = this.activeResize;
      r.el.classList.remove('window-is-moving');
      if (r.handle) r.handle.classList.remove('is-resizing');
      if (r.el.id === 'hike-preview-panel' && window.ElevationProfileInstance) {
        window.ElevationProfileInstance.resizeAndDraw();
      }
      this.activeResize = null;
    }
  }

  /**
   * Ajuste automatiquement la taille de la fenêtre à son contenu complet
   */
  autoFit(el) {
    if (!el) return;
    delete el.dataset.userResized;
    el.style.removeProperty('height');
    el.style.height = '';

    const tracksContainer = el.querySelector('.gpx-tracks-container');
    if (tracksContainer) {
      tracksContainer.style.removeProperty('max-height');
    }

    if (el.id === 'hike-preview-panel' && window.ElevationProfileInstance) {
      window.ElevationProfileInstance.resizeAndDraw();
    }

    if (typeof window.App?.showToast === 'function') {
      window.App.showToast('Fenêtre ajustée automatiquement à son contenu', 'info');
    }
  }

  /**
   * Confinement strict d'une fenêtre dans les limites visibles de l'écran (Image 2)
   */
  clampWindow(el) {
    if (!el || el.classList.contains('hidden') || el.style.display === 'none') return;
    const rect = el.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w <= 0 || h <= 0) return;

    const headerBottom = this.getHeaderBottom();

    const minMargin = 8;
    const minX = minMargin;
    const maxX = Math.max(minMargin, window.innerWidth - w - minMargin);
    const minY = Math.max(minMargin, Math.round(headerBottom) + minMargin);
    const maxY = Math.max(minY, window.innerHeight - h - minMargin);

    const curViewportX = rect.left;
    const curViewportY = rect.top;

    const clampedX = Math.min(Math.max(minX, curViewportX), maxX);
    const clampedY = Math.min(Math.max(minY, curViewportY), maxY);

    const deltaX = clampedX - curViewportX;
    const deltaY = clampedY - curViewportY;

    if (Math.abs(deltaX) > 0.5 || Math.abs(deltaY) > 0.5) {
      const curLeft = el.offsetLeft;
      const curTop = el.offsetTop;
      const newLeft = Math.round(curLeft + deltaX);
      const newTop = Math.round(curTop + deltaY);
      el.style.setProperty('left', `${newLeft}px`, 'important');
      el.style.setProperty('top', `${newTop}px`, 'important');
      el.dataset.userLeft = String(newLeft);
      el.dataset.userTop = String(newTop);
    }
  }

  /**
   * Confinement automatique de toutes les fenêtres déplacées ou ouvertes
   */
  clampAllMovedWindows() {
    const selectors = [
      '#standalone-gpx-hud',
      '#hike-preview-panel',
      '#elevation-profile-container',
      '#gpx-creator-floating-panel',
      '#gpx-editor-panel',
      '#gpx-editor-floating-panel',
      '#map-bearing-panel',
      '#map-measure-panel',
      '#cadastre-parcels-panel',
      '#cadastre-parcel-info-panel',
      '#gr-floating-banner',
      '#gr-color-filter-panel',
      '#map-selection-banner',
      '.movable-floating-window'
    ];
    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        this.clampWindow(el);
      });
    });
  }
}

window.FloatingWindowManagerInstance = new FloatingWindowManager();
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => window.FloatingWindowManagerInstance.init());
} else {
  window.FloatingWindowManagerInstance.init();
}
