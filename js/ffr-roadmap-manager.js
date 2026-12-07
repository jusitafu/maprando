/**
 * Module Tableau de Marche Officiel - Fédération Française de Randonnée (FFRandonnée)
 * Map & Rando by JLDApps 2026
 * 
 * Nouvelle logique en 2 étapes :
 * - ÉTAPE 1 : Calage visuel des points d'arrêt sur la carte pleine page
 *     - Affichage de la trace sur la carte épurée
 *     - Proposition automatique des points d'arrêt (~1 pt tous les 1.5 km, départ, arrivée, POIs)
 *     - Déplacement magnétique des points le long de la trace GPX
 *     - Renommage en Waypoints (avec boîte de dialogue et pastilles de suggestions)
 *     - Ajout de nouveaux points d'arrêt par clic sur la trace (+ Ajouter un arrêt)
 *     - Suppression de points d'arrêt inutiles (✕)
 *     - Bandeau de validation flottant : « ✅ Valider et générer le tableau de marche »
 * 
 * - ÉTAPE 2 : Tableau de marche généré & personnalisé
 *     - Vitesse moyenne personnalisable par tronçon (pré-remplie à 3.2 km/h)
 *     - Heure de départ modifiable en tête
 *     - Ligne « Pause (mn) » placée immédiatement après « Heure d'arrivée » (pré-remplie à 10 mn par défaut)
 *     - Recalcul dynamique en cascade des heures d'arrivée
 *     - Champ Informations / Remarques modifiable par étape
 *     - Bouton « ✏️ Modifier les arrêts sur carte » pour revenir ajuster à tout moment
 *     - Export GPX enrichi avec les Waypoints d'arrêt (<wpt>)
 *     - Export CSV officiel FFRandonnée
 *     - Impression / Fiche Topo complète (Tableau officiel + Carte Leaflet + Profil altimétrique normalisé)
 */

class FfrRoadmapManager {
  escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  escapeXml(str) {
    return this.escapeHtml(str);
  }

  escapeCsv(str) {
    if (!str) return '';
    return String(str).replace(/"/g, '""');
  }
  constructor() {
    this.modalEl = null;
    this.currentTrack = null;
    this.points = [];
    this.calibratedPoints = [];
    this.startTime = "09:30:00";
    this.refSpeed = 3.2; // km/h (repli si mode fixe)
    this.useSlopeSpeedModel = true; // Profil de vitesses mesurées selon la pente (3 GPX réels)
    this.slopeSpeedProfile = [
      { label: '+0 % à +5 %',   min: 0,    max: 5,    speed: 4.14 },
      { label: '+5 % à +10 %',  min: 5,    max: 10,   speed: 3.99 },
      { label: '+10 % à +15 %', min: 10,   max: 15,   speed: 3.55 },
      { label: '+15 % à +20 %', min: 15,   max: 20,   speed: 3.03 },
      { label: '> +20 %',       min: 20,   max: 999,  speed: 2.39 },
      { label: '0 % à -5 %',    min: -5,   max: 0,    speed: 4.42 },
      { label: '-5 % à -10 %',  min: -10,  max: -5,   speed: 4.45 },
      { label: '-10 % à -15 %', min: -15,  max: -10,  speed: 3.96 },
      { label: '-15 % à -20 %', min: -20,  max: -15,  speed: 3.40 },
      { label: '< -20 %',       min: -999, max: -20,  speed: 2.59 }
    ];
    this.animatorName = "";
    this.hikeName = "";
    this.miniMap = null;
    this.miniMapMarkers = [];
    this.mapHighlightMarker = null;

    // État du mode calage sur la carte
    this.isCalibrating = false;
    this.isAddingStop = false;
    this.calibrationLayerGroup = null;
    this.calibrationBarEl = null;
    this.hiddenElementsBeforeCalibration = [];

    this.initTrigger();
  }

  initTrigger() {
    const btn = document.getElementById('btn-ffr-roadmap');
    if (btn) {
      btn.addEventListener('click', () => this.startRoadmapWorkflow());
    }
  }

  // Calcul d'azimut / cap géographique (0-360°)
  calculateBearing(lat1, lon1, lat2, lon2) {
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const lat1Rad = (lat1 * Math.PI) / 180;
    const lat2Rad = (lat2 * Math.PI) / 180;
    const y = Math.sin(dLon) * Math.cos(lat2Rad);
    const x = Math.cos(lat1Rad) * Math.sin(lat2Rad) - Math.sin(lat1Rad) * Math.cos(lat2Rad) * Math.cos(dLon);
    let brng = (Math.atan2(y, x) * 180) / Math.PI;
    return Math.round((brng + 360) % 360);
  }

  // Distance haversine en kilomètres
  calculateHaversine(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  formatTime(dateObj) {
    const hh = String(dateObj.getHours()).padStart(2, '0');
    const mm = String(dateObj.getMinutes()).padStart(2, '0');
    const ss = String(dateObj.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  }

  addMinutesToTime(timeStr, minutesToAdd) {
    const parts = (timeStr || "09:30:00").split(':').map(Number);
    const d = new Date();
    d.setHours(parts[0] || 0, parts[1] || 0, parts[2] || 0, 0);
    d.setTime(d.getTime() + Math.round(minutesToAdd * 60 * 1000));
    return this.formatTime(d);
  }

  /**
   * Point d'entrée : lance le workflow du Tableau de Marche FFR
   */
  startRoadmapWorkflow() {
    const mapMgr = window.MapManagerInstance;
    const track = mapMgr?.standaloneHike || (mapMgr?.standaloneTracks && mapMgr.standaloneTracks[0]) || mapMgr?.currentHike;

    if (!track || !track.points || track.points.length < 2) {
      alert("⚠️ Aucune trace GPX n'est actuellement affichée sur la carte.\n\nVeuillez d'abord charger ou sélectionner une trace GPX pour générer son Tableau de Marche FFR.");
      return;
    }

    this.currentTrack = track;
    this.hikeName = track.name || 'Randonnée';
    this.animatorName = window.AuthManagerInstance?.getCurrentUser()?.username || 'Animateur FFR';

    // Démarrer l'Étape 1 : Calage visuel sur la carte pleine page
    this.startCalibrationMode(track);
  }

  /**
   * Prépare les points de la trace avec distances cumulées
   */
  prepareTrackPoints(track) {
    const rawPts = track.points || [];
    const trackPts = [];
    let cumDist = 0;

    for (let i = 0; i < rawPts.length; i++) {
      const p = rawPts[i];
      const lat = p.lat !== undefined ? p.lat : p[0];
      const lon = p.lon !== undefined ? (p.lon !== undefined ? p.lon : p.lng) : p[1];
      const ele = p.ele !== undefined ? p.ele : (p[2] || 0);

      if (i > 0) {
        cumDist += this.calculateHaversine(trackPts[i - 1].lat, trackPts[i - 1].lon, lat, lon);
      }
      trackPts.push({ lat, lon, ele, dist: cumDist, idx: i });
    }

    // Lissage des altitudes (moyenne mobile 5 points)
    for (let i = 0; i < trackPts.length; i++) {
      let sum = 0, count = 0;
      for (let w = -2; w <= 2; w++) {
        const j = i + w;
        if (j >= 0 && j < trackPts.length) {
          sum += trackPts[j].ele;
          count++;
        }
      }
      trackPts[i].smoothEle = count > 0 ? Math.round(sum / count) : Math.round(trackPts[i].ele);
    }

    return trackPts;
  }

  /**
   * Trouve le point le plus proche sur la trace pour un lat/lon donné
   */
  findNearestTrackPoint(lat, lon, trackPts) {
    let bestIdx = 0;
    let minD = Infinity;
    for (let i = 0; i < trackPts.length; i++) {
      const d = this.calculateHaversine(lat, lon, trackPts[i].lat, trackPts[i].lon);
      if (d < minD) {
        minD = d;
        bestIdx = i;
      }
    }
    return trackPts[bestIdx];
  }

  /**
   * Détection automatique initiale des points clés (~1 pt / 1.5 km)
   */
  detectInitialStopPoints(trackPts) {
    const totalDistance = trackPts[trackPts.length - 1].dist;

    // Détection enrichie des points remarquables sur le trajet :
    // 1) Sommets / Crêtes (point haut après côte et avant redescente)
    // 2) Virages en épingle (angle aigu >= 110°)
    // 3) Virages marqués (75° à 110°)
    // 4) Cols / Vallons (creux avant remontée)
    // 5) Waypoints / POI GPX existants
    const stepMeters = 35;
    for (let i = 5; i < trackPts.length - 5; i++) {
      let prevI = i - 1;
      while (prevI > 0 && (trackPts[i].dist - trackPts[prevI].dist) * 1000 < stepMeters) prevI--;
      let nextI = i + 1;
      while (nextI < trackPts.length - 1 && (trackPts[nextI].dist - trackPts[i].dist) * 1000 < stepMeters) nextI++;

      // Fenêtre plus large pour détecter le profil de côte préalable + redescente
      let farPrevI = i - 1;
      while (farPrevI > 0 && (trackPts[i].dist - trackPts[farPrevI].dist) * 1000 < 160) farPrevI--;
      let farNextI = i + 1;
      while (farNextI < trackPts.length - 1 && (trackPts[farNextI].dist - trackPts[i].dist) * 1000 < 160) farNextI++;

      const pPrev = trackPts[prevI];
      const pCurr = trackPts[i];
      const pNext = trackPts[nextI];
      const pFarPrev = trackPts[farPrevI];
      const pFarNext = trackPts[farNextI];

      const bIn = this.calculateBearing(pPrev.lat, pPrev.lon, pCurr.lat, pCurr.lon);
      const bOut = this.calculateBearing(pCurr.lat, pCurr.lon, pNext.lat, pNext.lon);
      const angleDiff = Math.abs(((bOut - bIn + 540) % 360) - 180);

      // Côte préalable d'au moins +6m et redescente d'au moins -5m -> Point haut après côte
      const eleGainBefore = pCurr.smoothEle - pFarPrev.smoothEle;
      const eleDropAfter = pCurr.smoothEle - pFarNext.smoothEle;
      const isPeakAfterClimb = (eleGainBefore >= 6 && eleDropAfter >= 5);

      if (isPeakAfterClimb) {
        trackPts[i].feature = `Point haut (${Math.round(pCurr.smoothEle)}m)`;
        trackPts[i].featureScore = 14;
      } else if (angleDiff >= 110) {
        trackPts[i].feature = 'Virage en épingle';
        trackPts[i].featureScore = 11;
      } else if (angleDiff >= 75 && angleDiff < 110) {
        trackPts[i].feature = 'Virage à 90°';
        trackPts[i].featureScore = 7;
      } else if (pCurr.smoothEle > pPrev.smoothEle + 6 && pCurr.smoothEle > pNext.smoothEle + 6) {
        trackPts[i].feature = `Sommet / Crête (${Math.round(pCurr.smoothEle)}m)`;
        trackPts[i].featureScore = 9;
      } else if (pCurr.smoothEle < pPrev.smoothEle - 6 && pCurr.smoothEle < pNext.smoothEle - 6) {
        trackPts[i].feature = 'Col / Vallon';
        trackPts[i].featureScore = 8;
      }
    }

    // Intégrer les Waypoints explicites du GPX si présents
    const waypoints = (this.currentTrack && this.currentTrack.waypoints) ? this.currentTrack.waypoints : [];
    waypoints.forEach(wp => {
      let bestIdx = -1;
      let minD = Infinity;
      for (let i = 0; i < trackPts.length; i++) {
        const d = this.calculateHaversine(wp.lat, wp.lon, trackPts[i].lat, trackPts[i].lon);
        if (d < minD) {
          minD = d;
          bestIdx = i;
        }
      }
      if (bestIdx !== -1 && minD < 0.25) {
        trackPts[bestIdx].poiName = wp.name || 'Carrefour / Repère';
        trackPts[bestIdx].featureScore = 16;
      }
    });

    // Règle stricte : les points d'arrêt suggérés ne doivent pas être espacés de moins d'1.5 km
    const selectedIndices = [0]; // Point 0 : Départ
    let currentIdx = 0;

    while (currentIdx < trackPts.length - 1) {
      const currentDist = trackPts[currentIdx].dist;
      const remainingDist = totalDistance - currentDist;

      // Si la distance restante est inférieure à 3.0 km, impossible de créer un point intermédiaire
      // sans qu'un des deux tronçons fasse moins d'1.5 km -> on termine directement sur l'arrivée.
      if (remainingDist < 3.0) {
        break;
      }

      // Intervalle de sélection : [currentDist + 1.50, min(currentDist + 2.50, totalDistance - 1.50)]
      const targetMinDist = currentDist + 1.50;
      const targetMaxDist = Math.min(currentDist + 2.60, totalDistance - 1.50);

      if (targetMaxDist < targetMinDist) {
        break;
      }

      const targetIdealDist = Math.min(currentDist + 1.90, targetMaxDist);

      let bestCandidateIdx = -1;
      let bestScore = 0;
      let closestToIdealIdx = -1;
      let minDiffToIdeal = Infinity;

      for (let i = currentIdx + 1; i < trackPts.length - 1; i++) {
        const d = trackPts[i].dist;
        if (d >= targetMinDist && d <= targetMaxDist) {
          const diff = Math.abs(d - targetIdealDist);
          if (diff < minDiffToIdeal) {
            minDiffToIdeal = diff;
            closestToIdealIdx = i;
          }
          const score = trackPts[i].featureScore || 0;
          if (score > bestScore) {
            bestScore = score;
            bestCandidateIdx = i;
          }
        }
        if (d > targetMaxDist) break;
      }

      let chosenIdx = (bestCandidateIdx !== -1 && bestScore > 0) ? bestCandidateIdx : closestToIdealIdx;
      if (chosenIdx === -1) {
        let safeIdx = currentIdx + 1;
        while (safeIdx < trackPts.length - 1 && trackPts[safeIdx].dist - currentDist < 1.50) safeIdx++;
        chosenIdx = safeIdx;
      }

      // Vérification anti-régression : distance >= 1.49 km
      if (trackPts[chosenIdx].dist - currentDist >= 1.49) {
        selectedIndices.push(chosenIdx);
        currentIdx = chosenIdx;
      } else {
        break;
      }
    }

    // Toujours ajouter l'arrivée
    selectedIndices.push(trackPts.length - 1);

    // Créer la liste des objets points calibrés
    return selectedIndices.map((ptIdx, i) => {
      const pt = trackPts[ptIdx];
      const isStart = i === 0;
      const isEnd = i === selectedIndices.length - 1;
      let designation = `Point ${i}`;
      if (isStart) designation = 'Départ';
      else if (isEnd) designation = 'Arrivée';
      else if (pt.poiName) designation = pt.poiName;
      else if (pt.feature) designation = pt.feature;
      else designation = `Point de repère (km ${pt.dist.toFixed(1)})`;

      return {
        id: 'stop_' + i + '_' + Date.now(),
        lat: pt.lat,
        lon: pt.lon,
        ele: pt.smoothEle,
        trackIdx: pt.idx,
        cumulDist: pt.dist,
        designation: designation,
        isStart: isStart,
        isEnd: isEnd,
        vitesse: this.refSpeed, // 3.2 km/h
        pause: (isStart || isEnd) ? 0 : 10, // 10 mn par défaut pour les arrêts intermédiaires
        info: isStart ? 'Rassemblement et consignes' : (isEnd ? 'Fin de la randonnée' : '')
      };
    });
  }

  // =========================================================================
  // ÉTAPE 1 : MODE CALAGE VISUEL DES POINTS D'ARRÊT SUR CARTE PLEINE PAGE
  // =========================================================================

  startCalibrationMode(track) {
    const mapMgr = window.MapManagerInstance;
    if (!mapMgr || !mapMgr.map) return;

    this.currentTrack = track;
    this.hikeName = track?.name || 'Randonnée';
    this.isCalibrating = true;
    this.isAddingStop = false;

    // Fermer ou masquer les fenêtres secondaires pour laisser la carte en pleine page
    this.hiddenElementsBeforeCalibration = [];
    const elementsToHide = [
      '#floating-track-list',
      '#elevation-profile-container',
      '#slope-legend-container',
      '#btn-toggle-profile'
    ];
    elementsToHide.forEach(sel => {
      const el = document.querySelector(sel);
      if (el && !el.classList.contains('hidden')) {
        el.classList.add('hidden');
        this.hiddenElementsBeforeCalibration.push(el);
      }
    });

    // Basculer vers la vue carte principale si nécessaire
    const portalContainer = document.getElementById('portal-home');
    const mainMapContainer = document.getElementById('main-map-app-container');
    if (portalContainer && !portalContainer.classList.contains('hidden')) {
      portalContainer.classList.add('hidden');
    }
    if (mainMapContainer && mainMapContainer.classList.contains('hidden')) {
      mainMapContainer.classList.remove('hidden');
    }

    this.trackPts = this.prepareTrackPoints(track);

    // Si on a déjà des points calibrés (ex: retour depuis l'étape 2), on les conserve, sinon on détecte
    if (!this.calibratedPoints || this.calibratedPoints.length === 0) {
      this.calibratedPoints = this.detectInitialStopPoints(this.trackPts);
    }

    // Centrer la carte sur la trace avec un bon cadrage
    const latlngs = this.trackPts.map(p => [p.lat, p.lon]);
    mapMgr.map.fitBounds(L.latLngBounds(latlngs), { padding: [70, 70] });

    // Afficher les marqueurs interactifs sur la carte
    this.renderCalibrationMarkers();

    // Afficher le bandeau de commande flottant en haut
    this.renderCalibrationControlBar();
  }

  /**
   * Affiche les marqueurs déplaçables et cliquables sur la carte principale
   */
  renderCalibrationMarkers() {
    const mapMgr = window.MapManagerInstance;
    if (!mapMgr || !mapMgr.map) return;

    if (this.calibrationLayerGroup) {
      this.calibrationLayerGroup.clearLayers();
    } else {
      this.calibrationLayerGroup = L.layerGroup().addTo(mapMgr.map);
    }

    this.calibratedPoints.forEach((pt, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === this.calibratedPoints.length - 1;
      const color = isStart ? '#10b981' : (isEnd ? '#ef4444' : '#0284c7');
      const numLabel = isStart ? 'D' : (isEnd ? 'A' : idx);

      const prevLabel = (idx - 1 === 0) ? 'D' : (idx - 1);
      const currLabel = isEnd ? 'A' : idx;
      let distPrevText = '';
      if (idx > 0) {
        const prevPt = this.calibratedPoints[idx - 1];
        const segD = Math.abs(pt.cumulDist - prevPt.cumulDist);
        distPrevText = `distance ${prevLabel}-${currLabel} : ${segD.toFixed(1).replace('.', ',')} km`;
      }

      const icon = L.divIcon({
        className: 'ffr-calib-pin',
        html: `
          <div style="background:${color}; color:white; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:12px; border:2.5px solid white; box-shadow:0 4px 12px rgba(0,0,0,0.6); cursor:grab;" title="Glisser pour déplacer sur la trace • Cliquer pour modifier">
            ${numLabel}
          </div>
        `,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      });

      const marker = L.marker([pt.lat, pt.lon], {
        icon: icon,
        draggable: true,
        zIndexOffset: isStart || isEnd ? 1000 : 500
      });

      // Tooltip affichant la distance depuis le point précédent
      const tooltipContent = isStart
        ? `<div style="font-weight:900; font-size:12px;">🏁 Départ (0 km)</div><div style="font-size:11px; color:#475569;">${this.escapeHtml(pt.designation)}</div>`
        : `<div style="font-weight:900; font-size:12px; color:#0284c7;">📍 ${distPrevText}</div><div style="font-size:11px; font-weight:700; color:#0f172a;">${this.escapeHtml(pt.designation)}</div><div style="font-size:10px; color:#64748b;">Cumul: ${pt.cumulDist.toFixed(1).replace('.', ',')} km • Alt: ${pt.ele} m</div>`;

      marker.bindTooltip(tooltipContent, {
        direction: 'top',
        offset: [0, -16],
        className: 'ffr-marker-tooltip',
        opacity: 0.95
      });

      // Déplacement magnétique le long de la trace GPX avec mise à jour en direct de la pastille
      marker.on('drag', (e) => {
        const nearest = this.findNearestTrackPoint(e.latlng.lat, e.latlng.lng, this.trackPts);
        marker.setLatLng([nearest.lat, nearest.lon]);
        pt.lat = nearest.lat;
        pt.lon = nearest.lon;
        pt.ele = nearest.smoothEle;
        pt.trackIdx = nearest.idx;
        pt.cumulDist = nearest.dist;

        if (idx > 0) {
          const prevPt = this.calibratedPoints[idx - 1];
          const liveSegD = Math.abs(pt.cumulDist - prevPt.cumulDist);
          const liveDistText = `distance ${prevLabel}-${currLabel} : ${liveSegD.toFixed(1).replace('.', ',')} km`;
          marker.setTooltipContent(
            `<div style="font-weight:900; font-size:12px; color:#0284c7;">📍 ${liveDistText}</div><div style="font-size:11px; font-weight:700; color:#0f172a;">${this.escapeHtml(pt.designation)}</div><div style="font-size:10px; color:#64748b;">Cumul: ${pt.cumulDist.toFixed(1).replace('.', ',')} km • Alt: ${pt.ele} m</div>`
          );
          marker.openTooltip();
        }
      });

      marker.on('dragend', () => {
        // Re-trier les points par distance cumulée le long de la trace pour maintenir l'ordre chronologique
        this.reorderCalibratedPoints();
        this.renderCalibrationMarkers();
        this.updateCalibrationCounter();
      });

      // Clic pour renommer ou supprimer
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        this.openEditStopPointDialog(pt, idx);
      });

      this.calibrationLayerGroup.addLayer(marker);
    });
  }

  /**
   * Réordonne les points par ordre chronologique de la trace et renumérote
   */
  reorderCalibratedPoints() {
    if (this.calibratedPoints.length < 2) return;

    // Le départ (indice 0) et l'arrivée (dernier) restent aux extrémités
    const startPt = this.calibratedPoints.find(p => p.isStart) || this.calibratedPoints[0];
    const endPt = this.calibratedPoints.find(p => p.isEnd) || this.calibratedPoints[this.calibratedPoints.length - 1];
    const intermediates = this.calibratedPoints.filter(p => !p.isStart && !p.isEnd);

    // Trier les intermédiaires par leur distance cumulée
    intermediates.sort((a, b) => a.cumulDist - b.cumulDist);

    this.calibratedPoints = [startPt, ...intermediates, endPt];
    this.calibratedPoints.forEach((p, i) => {
      p.num = i;
      p.isStart = (i === 0);
      p.isEnd = (i === this.calibratedPoints.length - 1);
    });
  }

  /**
   * Boîte de dialogue pour renommer le point d'arrêt en Waypoint ou le supprimer
   */
  openEditStopPointDialog(pt, idx) {
    const isStart = idx === 0;
    const isEnd = idx === this.calibratedPoints.length - 1;

    const prevLabel = (idx - 1 === 0) ? 'D' : (idx - 1);
    const currLabel = isEnd ? 'A' : (isStart ? 'D' : idx);
    let distBadgeHtml = '';
    if (idx > 0) {
      const prevPt = this.calibratedPoints[idx - 1];
      const segD = Math.abs(pt.cumulDist - prevPt.cumulDist);
      const distPrevText = `distance ${prevLabel}-${currLabel} : ${segD.toFixed(1).replace('.', ',')} km`;
      distBadgeHtml = `
        <div class="px-3.5 py-2.5 rounded-xl bg-sky-950/80 border-2 border-sky-400 text-sky-200 text-xs font-black flex items-center justify-between shadow-lg">
          <span class="flex items-center gap-1.5">
            <span class="text-base">📏</span> <span class="text-sm font-black text-sky-300">${distPrevText}</span>
          </span>
          <span class="text-slate-400 text-[11px] font-medium">Cumul: ${pt.cumulDist.toFixed(1).replace('.', ',')} km</span>
        </div>
      `;
    }

    const existingModal = document.getElementById('modal-edit-ffr-stop');
    if (existingModal) existingModal.remove();

    const dialog = document.createElement('div');
    dialog.id = 'modal-edit-ffr-stop';
    dialog.className = 'fixed inset-0 z-[10000] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150';
    dialog.innerHTML = `
      <div class="bg-slate-900 border-2 border-emerald-500 rounded-2xl max-w-sm w-full p-5 shadow-2xl text-white space-y-4">
        <div class="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div class="flex items-center gap-2">
            <span class="w-6 h-6 rounded-full ${isStart ? 'bg-emerald-600' : (isEnd ? 'bg-rose-600' : 'bg-sky-600')} text-white font-black text-xs flex items-center justify-center">
              ${isStart ? 'D' : (isEnd ? 'A' : idx)}
            </span>
            <h3 class="font-extrabold text-sm text-white">
              ${isStart ? 'Point de Départ' : (isEnd ? 'Point d\'Arrivée' : 'Modifier le Jalon ' + idx)}
            </h3>
          </div>
          <button type="button" class="btn-close-edit text-slate-400 hover:text-white font-bold p-1">✕</button>
        </div>

        ${distBadgeHtml}

        <div class="text-xs text-slate-300 space-y-2">
          <div>
            <label class="block text-[11px] font-bold text-slate-400 mb-1">Nom du Waypoint / Désignation :</label>
            <input type="text" id="input-edit-stop-name" class="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-bold text-xs focus:ring-2 focus:ring-emerald-500 focus:outline-none" value="${this.escapeHtml(pt.designation)}" />
          </div>

          <!-- Suggestions rapides d'icônes et toponymes -->
          <div>
            <span class="text-[10px] text-slate-400 font-semibold mb-1 block">Suggestions rapides :</span>
            <div class="flex flex-wrap gap-1.5 pt-0.5">
              ${['🏔️ Sommet', '🏕️ Refuge', '💧 Source', '🧭 Col', '👁️ Belvédère', '🅿️ Parking', '🍴 Pique-nique', '⚠️ Danger'].map(chip => `
                <button type="button" class="chip-suggestion px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10.5px] text-slate-200 border border-slate-700 transition cursor-pointer">
                  ${chip}
                </button>
              `).join('')}
            </div>
          </div>

          <div class="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
            <span>Altitude : <strong class="text-white">${pt.ele} m</strong></span>
            <span>Position : <strong class="text-sky-400">km ${pt.cumulDist.toFixed(2)}</strong></span>
          </div>
        </div>

        <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          ${(!isStart && !isEnd) ? `
            <button type="button" id="btn-delete-stop-pt" class="px-3 py-1.5 rounded-xl bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 text-xs font-bold transition flex items-center gap-1 cursor-pointer">
              <span>🗑️</span> <span>Supprimer</span>
            </button>
          ` : '<div></div>'}
          <div class="flex items-center gap-2">
            <button type="button" class="btn-close-edit px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer">
              Annuler
            </button>
            <button type="button" id="btn-save-stop-name" class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition cursor-pointer shadow">
              Enregistrer
            </button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(dialog);

    const inputName = dialog.querySelector('#input-edit-stop-name');
    inputName?.focus();

    dialog.querySelectorAll('.chip-suggestion').forEach(chip => {
      chip.addEventListener('click', () => {
        if (inputName) {
          inputName.value = chip.innerText.trim();
        }
      });
    });

    dialog.querySelectorAll('.btn-close-edit').forEach(b => {
      b.addEventListener('click', () => dialog.remove());
    });

    dialog.querySelector('#btn-save-stop-name')?.addEventListener('click', () => {
      const newName = inputName?.value.trim();
      if (newName) {
        pt.designation = newName;
      }
      dialog.remove();
      this.renderCalibrationMarkers();
    });

    dialog.querySelector('#btn-delete-stop-pt')?.addEventListener('click', () => {
      if (confirm(`Confirmez-vous la suppression du point d'arrêt "${pt.designation}" ?`)) {
        this.calibratedPoints.splice(idx, 1);
        this.reorderCalibratedPoints();
        dialog.remove();
        this.renderCalibrationMarkers();
        this.updateCalibrationCounter();
      }
    });
  }

  renderCalibrationControlBar() {
    if (this.calibrationBarEl) this.calibrationBarEl.remove();

    const bar = document.createElement('div');
    bar.id = 'ffr-calibration-bar';
    bar.className = 'fixed top-16 left-1/2 -translate-x-1/2 z-[1050] bg-slate-900/95 border-2 border-emerald-500/80 rounded-2xl p-2 sm:px-4 shadow-2xl flex flex-wrap items-center gap-2 sm:gap-3 text-white backdrop-blur-md animate-in slide-in-from-top-4 duration-200';
    bar.innerHTML = `
      <div class="flex items-center gap-2">
        <span class="w-7 h-7 rounded-xl bg-emerald-600 flex items-center justify-center text-sm font-black shadow">📋</span>
        <div>
          <div class="text-xs font-black text-white flex items-center gap-2">
            <span>Tableau de Marche FFR</span>
            <span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-500/40">Étape 1/2 : Calage des Arrêts</span>
          </div>
          <div id="ffr-calibration-counter" class="text-[11px] text-slate-300">
            ${this.calibratedPoints.length} jalons • Glissez un point sur la trace pour le caler • Clic pour renommer
          </div>
        </div>
      </div>

      <div class="h-6 w-px bg-slate-700 hidden sm:block"></div>

      <div class="flex items-center gap-2">
        <button id="btn-ffr-add-stop" type="button" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer" title="Cliquer puis cliquer sur la trace pour ajouter un point d'arrêt">
          <span>📍</span> <span>+ Ajouter un arrêt</span>
        </button>

        <button id="btn-ffr-validate-calibration" type="button" class="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-emerald-950/60 cursor-pointer">
          <span>✅</span> <span>Valider &amp; Générer le tableau</span>
        </button>

        <button id="btn-ffr-cancel-calibration" type="button" class="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-white text-xs font-bold transition cursor-pointer" title="Quitter sans générer">
          ✕ Annuler
        </button>
      </div>
    `;

    document.body.appendChild(bar);
    this.calibrationBarEl = bar;

    // Bouton Ajouter un arrêt
    const btnAdd = bar.querySelector('#btn-ffr-add-stop');
    btnAdd?.addEventListener('click', () => {
      this.isAddingStop = !this.isAddingStop;
      if (this.isAddingStop) {
        btnAdd.classList.add('bg-amber-600', 'text-white', 'border-amber-400');
        btnAdd.classList.remove('bg-slate-800', 'text-sky-300');
        btnAdd.innerHTML = '<span>🎯</span> <span>Cliquez sur la trace...</span>';
        if (window.MapManagerInstance?.map) {
          window.MapManagerInstance.map.getContainer().style.cursor = 'crosshair';
        }
      } else {
        this.resetAddStopBtn(btnAdd);
      }
    });

    // Écouteur de clic sur la carte pour ajouter un arrêt
    const map = window.MapManagerInstance?.map;
    if (map) {
      this.mapClickHandler = (e) => {
        if (!this.isAddingStop) return;
        const nearest = this.findNearestTrackPoint(e.latlng.lat, e.latlng.lng, this.trackPts);
        const newPt = {
          id: 'stop_' + Date.now(),
          lat: nearest.lat,
          lon: nearest.lon,
          ele: nearest.smoothEle,
          trackIdx: nearest.idx,
          cumulDist: nearest.dist,
          designation: `Point d'arrêt (km ${nearest.dist.toFixed(1)})`,
          isStart: false,
          isEnd: false,
          vitesse: this.refSpeed,
          pause: 10,
          info: ''
        };
        this.calibratedPoints.push(newPt);
        this.reorderCalibratedPoints();
        this.renderCalibrationMarkers();
        this.updateCalibrationCounter();
        this.resetAddStopBtn(btnAdd);
      };
      map.on('click', this.mapClickHandler);
    }

    // Bouton Valider
    bar.querySelector('#btn-ffr-validate-calibration')?.addEventListener('click', () => {
      this.finishCalibrationAndOpenRoadmap();
    });

    // Bouton Annuler
    bar.querySelector('#btn-ffr-cancel-calibration')?.addEventListener('click', () => {
      this.cancelCalibrationMode();
    });
  }

  resetAddStopBtn(btn) {
    this.isAddingStop = false;
    if (btn) {
      btn.classList.remove('bg-amber-600', 'text-white', 'border-amber-400');
      btn.classList.add('bg-slate-800', 'text-sky-300');
      btn.innerHTML = '<span>📍</span> <span>+ Ajouter un arrêt</span>';
    }
    if (window.MapManagerInstance?.map) {
      window.MapManagerInstance.map.getContainer().style.cursor = '';
    }
  }

  updateCalibrationCounter() {
    const counter = document.getElementById('ffr-calibration-counter');
    if (counter) {
      counter.innerText = `${this.calibratedPoints.length} jalons • Glissez un point sur la trace pour le caler • Clic pour renommer`;
    }
  }

  cancelCalibrationMode() {
    this.isCalibrating = false;
    this.isAddingStop = false;

    if (this.calibrationLayerGroup) {
      this.calibrationLayerGroup.clearLayers();
    }
    if (this.calibrationBarEl) {
      this.calibrationBarEl.remove();
      this.calibrationBarEl = null;
    }

    const map = window.MapManagerInstance?.map;
    if (map && this.mapClickHandler) {
      map.off('click', this.mapClickHandler);
      map.getContainer().style.cursor = '';
    }

    // Restaurer les éléments masqués
    this.hiddenElementsBeforeCalibration.forEach(el => {
      el.classList.remove('hidden');
    });
    this.hiddenElementsBeforeCalibration = [];
  }

  finishCalibrationAndOpenRoadmap() {
    // Nettoyer l'affichage de l'étape 1
    if (this.calibrationLayerGroup) {
      this.calibrationLayerGroup.clearLayers();
    }
    if (this.calibrationBarEl) {
      this.calibrationBarEl.remove();
      this.calibrationBarEl = null;
    }
    const map = window.MapManagerInstance?.map;
    if (map && this.mapClickHandler) {
      map.off('click', this.mapClickHandler);
      map.getContainer().style.cursor = '';
    }

    // Calculer les données complètes du tableau de marche
    this.generateRoadmapFromCalibratedPoints();

    // Ouvrir la modale Tableau de Marche (Étape 2)
    this.renderRoadmapModal();
  }

  // =========================================================================
  // ÉTAPE 2 : TABLEAU DE MARCHE GÉNÉRÉ & PERSONNALISÉ
  // =========================================================================

  getSpeedForSlope(pentePct) {
    const p = Number(pentePct);
    if (isNaN(p)) return this.refSpeed;
    const list = this.slopeSpeedProfile || [];
    for (const band of list) {
      if (p >= band.min && p < band.max) {
        return band.speed;
      }
    }
    return this.refSpeed;
  }

  generateRoadmapFromCalibratedPoints() {
    this.reorderCalibratedPoints();

    const pts = this.calibratedPoints;
    const roadmapPoints = [];
    let cumulDPlus = 0;
    let cumulDMoins = 0;

    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      const isStart = i === 0;
      const isEnd = i === pts.length - 1;

      // Azimut de sortie immédiat du sentier (sur 30 à 50 mètres)
      let exitAzimuth = '-';
      if (!isEnd) {
        let fwdIdx = pt.trackIdx + 1;
        while (fwdIdx < this.trackPts.length - 1 && (this.trackPts[fwdIdx].dist - pt.cumulDist) * 1000 < 45) {
          fwdIdx++;
        }
        if (fwdIdx < this.trackPts.length) {
          exitAzimuth = this.calculateBearing(pt.lat, pt.lon, this.trackPts[fwdIdx].lat, this.trackPts[fwdIdx].lon);
        }
      }

      // Métriques relatives au tronçon précédent
      let distTroncon = 0;
      let deniveleTroncon = 0;
      let pentePct = 0;

      if (!isStart) {
        const prevPt = roadmapPoints[i - 1];
        distTroncon = Math.round((pt.cumulDist - prevPt.cumulDist) * 100) / 100;
        deniveleTroncon = Math.round(pt.ele - prevPt.altitude);
        if (distTroncon > 0) {
          pentePct = Math.round((deniveleTroncon / (distTroncon * 1000)) * 100);
        }

        // Cumuls D+ et D- réels
        const prevIdx = pts[i - 1].trackIdx;
        const curIdx = pt.trackIdx;
        for (let s = prevIdx + 1; s <= curIdx; s++) {
          const diff = this.trackPts[s].ele - this.trackPts[s - 1].ele;
          if (diff > 0) cumulDPlus += diff;
          else cumulDMoins += Math.abs(diff);
        }
      }

      const computedSpeed = (pt.manualSpeed && pt.vitesse > 0)
        ? pt.vitesse
        : (this.useSlopeSpeedModel ? this.getSpeedForSlope(pentePct) : (pt.vitesse || this.refSpeed));

      roadmapPoints.push({
        num: i,
        designation: pt.designation || (isStart ? 'Départ' : (isEnd ? 'Arrivée' : 'Point ' + i)),
        azimuth: exitAzimuth,
        altitude: Math.round(pt.ele),
        distTroncon: distTroncon,
        vitesse: computedSpeed,
        manualSpeed: !!pt.manualSpeed,
        pause: pt.pause !== undefined ? pt.pause : (isStart || isEnd ? 0 : 10), // 10 mn pré-rempli
        deniveleTroncon: deniveleTroncon,
        pentePct: pentePct,
        cumulDPlus: Math.round(cumulDPlus),
        cumulDMoins: Math.round(cumulDMoins),
        cumulDist: Math.round(pt.cumulDist * 100) / 100,
        tempsTronconMin: 0,
        heureArrivee: '',
        info: pt.info || (isStart ? 'Rassemblement et consignes' : (isEnd ? 'Fin de la randonnée' : '')),
        lat: pt.lat,
        lon: pt.lon
      });
    }

    this.points = roadmapPoints;
    this.recalculateTimes();
    return this.points;
  }

  /**
   * Recalcule tous les temps de marche et heures d'arrivée avec les pauses en cascade
   */
  recalculateTimes() {
    let currentHeure = this.startTime;

    for (let i = 0; i < this.points.length; i++) {
      const p = this.points[i];
      if (i === 0) {
        p.tempsTronconMin = 0;
        p.heureArrivee = this.startTime;
        // La pause au départ (si > 0) décale l'heure de départ effectif
        if (p.pause > 0) {
          currentHeure = this.addMinutesToTime(currentHeure, p.pause);
        }
      } else {
        const vit = p.vitesse > 0 ? p.vitesse : this.refSpeed;
        const tempsMarcheMin = (p.distTroncon / vit) * 60;
        const tempsDPlusMin = (this.useSlopeSpeedModel && !p.manualSpeed)
          ? 0
          : ((p.deniveleTroncon > 0) ? (p.deniveleTroncon / 300) * 60 : 0);
        p.tempsTronconMin = Math.round(tempsMarcheMin + tempsDPlusMin);

        // L'heure d'arrivée est l'heure de départ de l'étape précédente + le temps de marche
        p.heureArrivee = this.addMinutesToTime(currentHeure, p.tempsTronconMin);

        // La pause de l'étape s'ajoute pour fixer l'heure de départ vers l'étape suivante (Option 2B)
        const pauseMin = p.pause || 0;
        currentHeure = this.addMinutesToTime(p.heureArrivee, pauseMin);
      }
    }
  }

  renderRoadmapModal() {
    if (this.modalEl) this.modalEl.remove();

    const modal = document.createElement('div');
    modal.id = 'modal-ffr-roadmap';
    modal.className = 'fixed inset-0 z-[9999] bg-slate-950/95 backdrop-blur-md flex flex-col p-2 sm:p-3 text-white animate-in fade-in duration-200 overflow-hidden';
    modal.innerHTML = `
      <!-- Entête du Tableau de Marche -->
      <div class="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-slate-800 flex-shrink-0">
        <div class="flex items-center gap-2.5">
          <div class="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center text-base shadow-lg shadow-emerald-950/60 font-black">
            📋
          </div>
          <div>
            <h2 class="text-sm sm:text-base font-black text-white flex items-center gap-2">
              <span>Tableau de Marche FFRandonnée</span>
              <span class="px-2 py-0.5 rounded-full bg-emerald-900/60 text-emerald-300 text-[10px] font-bold border border-emerald-700/50">${this.points.length} jalons validés</span>
            </h2>
            <div class="text-[11px] text-slate-400 flex items-center gap-2.5">
              <span>Rando : <strong class="text-slate-200">${this.escapeHtml(this.hikeName)}</strong></span>
              <span>•</span>
              <span>Distance : <strong class="text-sky-400">${this.points[this.points.length - 1]?.cumulDist || 0} km</strong></span>
              <span>•</span>
              <span>D+ : <strong class="text-emerald-400">+${this.points[this.points.length - 1]?.cumulDPlus || 0} m</strong></span>
              <span>•</span>
              <span>Arrivée estimée : <strong class="text-amber-400">${this.points[this.points.length - 1]?.heureArrivee || '--:--'}</strong></span>
            </div>
          </div>
        </div>

        <!-- Paramètres et Actions -->
        <div class="flex items-center gap-2 flex-wrap">
          <div class="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-700 text-xs">
            <span class="text-slate-400 font-semibold text-[11px]">Départ :</span>
            <input id="ffr-input-start-time" type="time" step="1" value="${this.startTime}" class="bg-transparent text-white font-bold text-xs focus:outline-none w-20 cursor-pointer" />
          </div>

          <div class="flex items-center gap-1.5 bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-700 text-xs">
            <span class="text-slate-400 font-semibold text-[11px]">Vitesse réf :</span>
            <input id="ffr-input-ref-speed" type="number" step="0.1" value="${this.refSpeed}" class="bg-transparent text-white font-bold text-xs focus:outline-none w-12 cursor-pointer text-center" />
            <span class="text-slate-500 text-[10px]">km/h</span>
          </div>

          <button id="btn-ffr-slope-speeds" type="button" class="px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border ${this.useSlopeSpeedModel ? 'bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400 shadow-sm' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'}" title="Appliquer vos vitesses moyennes selon la pente (0-5%: 4.14 | 5-10%: 3.99 | 10-15%: 3.55 | 15-20%: 3.03 | >20%: 2.39 ; descente 0/-5%: 4.42 | -5/-10%: 4.45 | -10/-15%: 3.96 | -15/-20%: 3.40 | <-20%: 2.59 km/h)">
            <span>📊</span> <span>Vitesses pente</span>
          </button>

          <!-- Bouton pour revenir caler sur la carte -->
          <button id="btn-ffr-re-calibrate" type="button" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer" title="Revenir ajuster les points d'arrêt sur la carte pleine page">
            <span>✏️</span> <span>Ajuster sur carte</span>
          </button>

          <!-- Export GPX enrichi avec les points intermédiaires (Waypoints <wpt>) -->
          <button id="btn-ffr-export-gpx" type="button" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition cursor-pointer" title="Télécharger la trace GPX incluant tous les points intermédiaires renommés (balises <wpt>)">
            <span>💾</span> <span>Export GPX + Points</span>
          </button>

          <!-- Export CSV -->
          <button id="btn-ffr-export-csv" type="button" class="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition cursor-pointer" title="Télécharger le fichier CSV officiel FFR">
            <span>📥</span> <span>CSV</span>
          </button>

          <!-- Fiche Topo Complète / Impression -->
          <button id="btn-ffr-print" type="button" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer" title="Imprimer la fiche topo complète (Tableau, Profil et Carte)">
            <span>🖨️</span> <span>Fiche Topo</span>
          </button>

          <button id="btn-ffr-close" type="button" class="w-7 h-7 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-white flex items-center justify-center font-bold text-sm transition cursor-pointer" title="Fermer">✕</button>
        </div>
      </div>

      <!-- Zone Principale : 3 NIVEAUX EN REGARD VERTICAL (Tableau -> Profil -> Carte) -->
      <div class="flex-1 flex flex-col min-h-0 overflow-hidden my-2 gap-2">
        <!-- 1. TABLEAU TRANSPOSÉ (En haut, défilement horizontal) -->
        <div id="ffr-transposed-table-container" class="flex-[1.1] min-h-[150px] overflow-x-auto overflow-y-auto rounded-xl border border-slate-800 bg-slate-900/60 relative select-none">
          ${this.buildTransposedTableHtml()}
        </div>

        <!-- 2. PROFIL ALTIMÉTRIQUE EN REGARD ALIGNÉ (Au milieu) -->
        <div id="ffr-aligned-profile-container" class="h-32 sm:h-36 bg-slate-900/90 rounded-xl border border-slate-800 p-2 flex flex-col flex-shrink-0 relative">
          <div class="flex items-center justify-between text-[11px] text-slate-400 px-2 pb-0.5 border-b border-slate-800/60">
            <span class="font-bold text-emerald-300 flex items-center gap-1.5">
              <span>▲</span> <span>Profil Altimétrique &amp; Repères Verticaux des Jalons</span>
            </span>
            <span class="text-[10px] text-slate-500">Survol = synchronisation Profil / Carte</span>
          </div>
          <div id="ffr-svg-profile-wrapper" class="flex-1 relative w-full h-full min-h-0 mt-0.5">
            ${this.buildSvgProfileHtml()}
          </div>
        </div>

        <!-- 3. LA CARTE INTERACTIVE EN-DESSOUS DU PROFIL (En bas) -->
        <div id="ffr-roadmap-map-container" class="flex-1 min-h-[180px] bg-slate-900 rounded-xl border border-slate-800 overflow-hidden relative flex flex-col">
          <div class="absolute top-2 left-3 z-[400] bg-slate-900/90 text-white px-2.5 py-1 rounded-lg border border-slate-700 text-[10px] font-bold shadow flex items-center gap-1.5 pointer-events-none">
            <span>🗺️</span> <span>Carte du tracé • ${this.points.length} points jalonnés</span>
          </div>
          <div id="ffr-roadmap-map" class="w-full h-full min-h-[170px]"></div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);
    this.modalEl = modal;

    // Initialiser la mini-carte Leaflet en bas
    this.initMiniMap();

    // Événements
    this.bindModalEvents();
  }

  /**
   * Initialise la mini-carte Leaflet affichée en dessous du profil
   */
  initMiniMap() {
    const mapEl = document.getElementById('ffr-roadmap-map');
    if (!mapEl || typeof L === 'undefined') return;

    if (this.miniMap) {
      this.miniMap.remove();
      this.miniMap = null;
    }

    const miniMap = L.map('ffr-roadmap-map', {
      zoomControl: true,
      attributionControl: false
    });
    this.miniMap = miniMap;

    // Couche de tuiles OpenStreetMap
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(miniMap);

    const rawPts = this.currentTrack?.points || [];
    const latlngs = rawPts.map(p => [
      p.lat !== undefined ? p.lat : p[0],
      p.lon !== undefined ? (p.lon !== undefined ? p.lon : p.lng) : p[1]
    ]);

    if (latlngs.length > 0) {
      L.polyline(latlngs, { color: '#ffffff', weight: 6, opacity: 0.9 }).addTo(miniMap);
      L.polyline(latlngs, { color: '#0284c7', weight: 4, opacity: 1.0 }).addTo(miniMap);

      this.miniMapMarkers = [];
      this.points.forEach((p, idx) => {
        const isStart = idx === 0;
        const isEnd = idx === this.points.length - 1;
        const color = isStart ? '#10b981' : (isEnd ? '#ef4444' : '#0284c7');
        const numLabel = isStart ? 'D' : (isEnd ? 'A' : p.num);

        const m = L.marker([p.lat, p.lon], {
          icon: L.divIcon({
            className: 'ffr-map-pin',
            html: `
              <div style="background:${color}; color:white; width:22px; height:22px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:10px; border:2px solid white; box-shadow:0 2px 6px rgba(0,0,0,0.5); cursor:pointer;">
                ${numLabel}
              </div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11]
          })
        }).addTo(miniMap);

        m.bindPopup(`
          <div style="font-family:sans-serif; text-align:left; min-width:140px; padding:3px;">
            <div style="font-weight:900; color:${color}; font-size:12px;">Point ${p.num} : ${this.escapeHtml(p.designation)}</div>
            <div style="font-size:11px; color:#475569; margin-top:2px;">Altitude : <strong>${p.altitude} m</strong></div>
            <div style="font-size:11px; color:#475569;">Azimut départ : <strong>${p.azimuth}°</strong></div>
            <div style="font-size:11px; color:#475569;">Arrivée : <strong>${p.heureArrivee}</strong></div>
            ${p.pause > 0 ? `<div style="font-size:11px; color:#d97706;">Pause : <strong>${p.pause} mn</strong></div>` : ''}
          </div>
        `);

        m.on('click', () => {
          this.setHighlightIdx(idx, true);
          this.scrollToColumn(idx);
        });

        this.miniMapMarkers.push(m);
      });

      miniMap.fitBounds(L.latLngBounds(latlngs), { padding: [25, 25] });
      setTimeout(() => miniMap.invalidateSize(), 200);
    }
  }

  /**
   * Génère le HTML du tableau transposé
   * Nouvelle disposition demandée : ligne « Pause (Mn) » placée juste après « Heure arrivée »
   */
  buildTransposedTableHtml() {
    const totalPoints = this.points.length;
    if (totalPoints === 0) return '<div class="p-4 text-center text-slate-400 text-xs">Aucun point détecté.</div>';

    const rows = [
      { key: 'num', label: 'Points N°', header: true },
      { key: 'designation', label: '✏️ Désignation (Renommer)', isEditableText: true },
      { key: 'azimuth', label: 'Azimut (°)', isBadge: true },
      { key: 'altitude', label: 'Altitude (M)', suffix: ' m' },
      { key: 'distTroncon', label: 'Dist. tronçon (kM)', suffix: ' km' },
      { key: 'deniveleTroncon', label: 'Dénivelé (M)', formatDenivele: true },
      { key: 'pentePct', label: 'Pente (%)', formatPente: true },
      { key: 'vitesse', label: 'Vitesse moy. (Km/H)', isEditableSpeed: true },
      { key: 'tempsTronconMin', label: 'Temps Tronçon (Mn)', suffix: ' mn', isHighlight: true },
      { key: 'heureArrivee', label: 'Heure arrivée', isTime: true },
      // LIGNE PAUSE DEMANDÉE IMMÉDIATEMENT APRÈS HEURE ARRIVÉE (Option 2B)
      { key: 'pause', label: 'Pause (Mn)', isEditablePause: true },
      { key: 'cumulDPlus', label: 'D+ cumulé (M)', prefix: '+' },
      { key: 'cumulDMoins', label: 'D- cumulé (M)', prefix: '-' },
      { key: 'cumulDist', label: 'Dist. cumulée (kM)', suffix: ' km', isHighlight: true },
      { key: 'info', label: 'Information', isEditableInfo: true }
    ];

    let html = `
      <table class="w-full text-left text-xs border-collapse">
        <tbody>
    `;

    rows.forEach((row, rIdx) => {
      const isAltBg = rIdx % 2 === 1;
      const rowBg = isAltBg ? 'bg-slate-900/80' : 'bg-slate-950/60';

      html += `<tr class="${rowBg} border-b border-slate-800/60 hover:bg-slate-800/50 transition">`;
      html += `
        <th class="sticky left-0 z-20 ${rowBg} px-3 py-1.5 text-[11px] font-extrabold text-slate-300 border-r border-slate-800 whitespace-nowrap min-w-[160px] shadow-sm">
          ${row.label}
        </th>
      `;

      this.points.forEach((p, cIdx) => {
        const isStart = cIdx === 0;
        const isEnd = cIdx === totalPoints - 1;
        const colClass = `ffr-col-${cIdx} px-2.5 py-1 text-center whitespace-nowrap border-r border-slate-800/40 min-w-[110px] transition-colors`;

        let cellContent = '';

        if (row.key === 'num') {
          const badgeBg = isStart ? 'bg-emerald-600' : (isEnd ? 'bg-rose-600' : 'bg-sky-600');
          cellContent = `
            <div class="flex items-center justify-center gap-1.5 cursor-pointer ffr-btn-center-point" data-idx="${cIdx}" title="Cliquer pour centrer sur la carte">
              <span class="w-5 h-5 rounded-full ${badgeBg} text-white font-black text-[10px] flex items-center justify-center shadow">${isStart ? 'D' : (isEnd ? 'A' : p.num)}</span>
              <span class="font-extrabold text-white text-[11px]">${isStart ? 'Départ' : (isEnd ? 'Arrivée' : 'Pt ' + p.num)}</span>
            </div>
          `;
        } else if (row.isEditableText) {
          cellContent = `<input type="text" class="ffr-input-cell ffr-edit-name bg-slate-800/95 hover:bg-slate-800 text-amber-200 font-bold text-[11px] px-2 py-1 rounded-lg border border-sky-500/70 w-full min-w-[130px] text-center focus:border-amber-400 focus:ring-1 focus:ring-amber-400 focus:outline-none transition cursor-text" data-idx="${cIdx}" value="${this.escapeHtml(p.designation)}" title="Cliquer pour renommer ce point intermédiaire" />`;
        } else if (row.isBadge) {
          cellContent = p.azimuth !== '-' ? `<span class="px-2 py-0.5 rounded bg-sky-950 border border-sky-700/80 text-sky-300 font-mono font-black text-[11px]">🧭 ${p.azimuth}°</span>` : '<span class="text-slate-600 font-mono">-</span>';
        } else if (row.isEditableSpeed) {
          cellContent = isStart ? '<span class="text-slate-600">-</span>' : `<input type="number" step="0.1" min="1" max="10" class="ffr-input-cell ffr-edit-speed bg-slate-900/90 text-amber-300 font-bold text-[11px] px-1.5 py-0.5 rounded border border-slate-700/80 w-16 text-center focus:border-amber-400 focus:outline-none" data-idx="${cIdx}" value="${p.vitesse}" />`;
        } else if (row.isEditablePause) {
          cellContent = `<input type="number" step="5" min="0" max="180" class="ffr-input-cell ffr-edit-pause bg-amber-950/40 text-amber-300 font-bold text-[11px] px-1.5 py-0.5 rounded border border-amber-600/60 w-16 text-center focus:border-amber-400 focus:outline-none shadow-xs" data-idx="${cIdx}" value="${p.pause || 0}" title="Durée de la pause à cette étape (en minutes)" />`;
        } else if (row.formatDenivele) {
          const val = p.deniveleTroncon;
          const color = val > 0 ? 'text-emerald-400' : (val < 0 ? 'text-rose-400' : 'text-slate-400');
          cellContent = isStart ? '<span class="text-slate-600">-</span>' : `<span class="font-bold ${color}">${val > 0 ? '+' : ''}${val} m</span>`;
        } else if (row.formatPente) {
          const val = p.pentePct;
          const color = val > 0 ? 'text-emerald-400' : (val < 0 ? 'text-rose-400' : 'text-slate-400');
          cellContent = isStart ? '<span class="text-slate-600">-</span>' : `<span class="font-bold ${color}">${val > 0 ? '+' : ''}${val} %</span>`;
        } else if (row.isTime) {
          cellContent = `<span class="font-mono font-black text-emerald-400 text-xs px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-800/80 shadow-xs">${p.heureArrivee}</span>`;
        } else if (row.isHighlight) {
          const val = row.key === 'cumulDist' ? `${p.cumulDist.toFixed(2)} km` : `${p.tempsTronconMin} mn`;
          cellContent = `<span class="font-black text-sky-300">${val}</span>`;
        } else if (row.isEditableInfo) {
          cellContent = `<input type="text" placeholder="Note..." class="ffr-input-cell ffr-edit-info bg-slate-900/90 text-slate-300 text-[10px] px-2 py-0.5 rounded border border-slate-700/80 w-full text-center focus:border-sky-400 focus:outline-none" data-idx="${cIdx}" value="${this.escapeHtml(p.info)}" />`;
        } else {
          let val = p[row.key];
          if (row.prefix) val = `${row.prefix}${val}`;
          if (row.suffix) val = `${val}${row.suffix}`;
          cellContent = `<span class="text-slate-300 font-medium">${val}</span>`;
        }

        html += `<td class="${colClass}">${cellContent}</td>`;
      });

      html += `</tr>`;
    });

    html += `
        </tbody>
      </table>
    `;

    return html;
  }

  /**
   * Construit le profil altimétrique SVG aligné avec les points FFR
   */
  buildSvgProfileHtml() {
    const rawPts = this.currentTrack?.points || [];
    if (rawPts.length < 2) return '';

    const width = 1000;
    const height = 140;
    const paddingLeft = 35;
    const paddingRight = 25;
    const paddingTop = 20;
    const paddingBottom = 20;

    const totalDist = this.points[this.points.length - 1]?.cumulDist || 1;

    let minEle = Infinity;
    let maxEle = -Infinity;
    rawPts.forEach(p => {
      const e = p.ele !== undefined ? p.ele : (p[2] || 0);
      if (e < minEle) minEle = e;
      if (e > maxEle) maxEle = e;
    });

    if (minEle === Infinity) { minEle = 0; maxEle = 500; }
    const eleSpan = Math.max(maxEle - minEle, 40);
    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;

    let pathD = '';
    const numSamples = Math.min(rawPts.length, 300);
    const step = Math.max(1, Math.floor(rawPts.length / numSamples));

    for (let i = 0; i < rawPts.length; i += step) {
      const p = rawPts[i];
      const dist = p.dist !== undefined ? p.dist : (i / (rawPts.length - 1)) * totalDist;
      const ele = p.ele !== undefined ? p.ele : (p[2] || 0);

      const x = paddingLeft + (dist / totalDist) * plotWidth;
      const y = paddingTop + plotHeight - ((ele - minEle) / eleSpan) * plotHeight;

      if (pathD === '') pathD = `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      else pathD += ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }

    const areaD = `${pathD} L ${(paddingLeft + plotWidth).toFixed(1)} ${(paddingTop + plotHeight).toFixed(1)} L ${paddingLeft} ${(paddingTop + plotHeight).toFixed(1)} Z`;

    let pinsSvg = '';
    this.points.forEach((p, idx) => {
      const x = paddingLeft + (p.cumulDist / totalDist) * plotWidth;
      const y = paddingTop + plotHeight - ((p.altitude - minEle) / eleSpan) * plotHeight;
      const isStart = idx === 0;
      const isEnd = idx === this.points.length - 1;
      const pinColor = isStart ? '#10b981' : (isEnd ? '#ef4444' : '#0284c7');
      const pinLabel = isStart ? 'D' : (isEnd ? 'A' : p.num);

      pinsSvg += `
        <!-- Ligne guide verticale -->
        <line x1="${x.toFixed(1)}" y1="${paddingTop}" x2="${x.toFixed(1)}" y2="${(paddingTop + plotHeight).toFixed(1)}" stroke="#334155" stroke-dasharray="3,3" stroke-width="1.2" class="ffr-guide-line ffr-guide-${idx}" />
        
        <!-- Pastille numérotée sur la courbe -->
        <g class="ffr-pin-group ffr-pin-${idx} cursor-pointer" data-idx="${idx}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
          <circle r="8" fill="${pinColor}" stroke="#ffffff" stroke-width="1.8" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.5))" />
          <text text-anchor="middle" dy="3.2" fill="#ffffff" font-size="8.5" font-weight="900" font-family="sans-serif">${pinLabel}</text>
        </g>
      `;
    });

    return `
      <svg viewBox="0 0 ${width} ${height}" class="w-full h-full select-none" preserveAspectRatio="none">
        <defs>
          <linearGradient id="ffrProfileGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#0284c7" stop-opacity="0.45" />
            <stop offset="100%" stop-color="#0284c7" stop-opacity="0.05" />
          </linearGradient>
        </defs>

        <line x1="${paddingLeft}" y1="${paddingTop + plotHeight}" x2="${paddingLeft + plotWidth}" y2="${paddingTop + plotHeight}" stroke="#475569" stroke-width="1.2" />
        <line x1="${paddingLeft}" y1="${paddingTop}" x2="${paddingLeft}" y2="${paddingTop + plotHeight}" stroke="#475569" stroke-width="1.2" />

        <path d="${areaD}" fill="url(#ffrProfileGrad)" />
        <path d="${pathD}" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />

        ${pinsSvg}

        <text x="${paddingLeft - 4}" y="${paddingTop + 4}" text-anchor="end" fill="#94a3b8" font-size="8.5" font-weight="bold">${Math.round(maxEle)}m</text>
        <text x="${paddingLeft - 4}" y="${paddingTop + plotHeight}" text-anchor="end" fill="#94a3b8" font-size="8.5" font-weight="bold">${Math.round(minEle)}m</text>
        <text x="${paddingLeft + plotWidth}" y="${paddingTop + plotHeight + 12}" text-anchor="end" fill="#94a3b8" font-size="8.5" font-weight="bold">${totalDist.toFixed(1)} km</text>
      </svg>
    `;
  }

  /**
   * Événements de la modale Étape 2
   */
  bindModalEvents() {
    if (!this.modalEl) return;

    this.modalEl.querySelector('#btn-ffr-close')?.addEventListener('click', () => {
      this.closeModal();
    });

    // Revenir caler les arrêts sur la carte
    this.modalEl.querySelector('#btn-ffr-re-calibrate')?.addEventListener('click', () => {
      this.closeModal();
      this.startCalibrationMode(this.currentTrack);
    });

    this.modalEl.querySelector('#ffr-input-start-time')?.addEventListener('change', (e) => {
      this.startTime = e.target.value || "09:30:00";
      this.recalculateTimes();
      this.refreshTableAndProfile();
    });

    this.modalEl.querySelector('#ffr-input-ref-speed')?.addEventListener('change', (e) => {
      const v = parseFloat(e.target.value);
      if (!isNaN(v) && v > 0) {
        this.useSlopeSpeedModel = false;
        this.refSpeed = v;
        this.points.forEach((p, idx) => {
          if (idx > 0) {
            p.vitesse = v;
            p.manualSpeed = true;
          }
        });
        const btnSlope = this.modalEl.querySelector('#btn-ffr-slope-speeds');
        if (btnSlope) {
          btnSlope.className = 'px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700';
        }
        this.recalculateTimes();
        this.refreshTableAndProfile();
      }
    });

    this.modalEl.querySelector('#btn-ffr-slope-speeds')?.addEventListener('click', () => {
      this.useSlopeSpeedModel = true;
      this.points.forEach((p, idx) => {
        if (idx > 0) {
          p.manualSpeed = false;
          p.vitesse = this.getSpeedForSlope(p.pentePct);
        }
      });
      this.calibratedPoints.forEach((cp, idx) => {
        if (idx > 0) {
          cp.manualSpeed = false;
          if (this.points[idx]) cp.vitesse = this.points[idx].vitesse;
        }
      });
      const btnSlope = this.modalEl.querySelector('#btn-ffr-slope-speeds');
      if (btnSlope) {
        btnSlope.className = 'px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition cursor-pointer border bg-emerald-600/90 hover:bg-emerald-500 text-white border-emerald-400 shadow-sm';
      }
      this.recalculateTimes();
      this.refreshTableAndProfile();
    });

    this.modalEl.querySelectorAll('.ffr-edit-name').forEach(inp => {
      const syncName = () => {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const val = inp.value;
        if (this.points[idx]) {
          this.points[idx].designation = val;
          if (this.calibratedPoints[idx]) this.calibratedPoints[idx].designation = val;
          // Synchronisation immédiate sur la mini-carte si active
          if (this.miniMapMarkers && this.miniMapMarkers[idx]) {
            const p = this.points[idx];
            const numLabel = idx === 0 ? 'D' : (idx === this.points.length - 1 ? 'A' : p.num);
            this.miniMapMarkers[idx].setTooltipContent(`<b>${numLabel} • ${this.escapeHtml(val || ('Point ' + numLabel))}</b><br/>Alt: ${p.altitude}m • Arr: ${p.heureArrivee}`);
          }
        }
      };
      inp.addEventListener('input', syncName);
      inp.addEventListener('change', syncName);
    });

    this.modalEl.querySelectorAll('.ffr-edit-speed').forEach(inp => {
      inp.addEventListener('change', () => {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const v = parseFloat(inp.value);
        if (this.points[idx] && !isNaN(v) && v > 0) {
          this.points[idx].vitesse = v;
          this.points[idx].manualSpeed = true;
          if (this.calibratedPoints[idx]) {
            this.calibratedPoints[idx].vitesse = v;
            this.calibratedPoints[idx].manualSpeed = true;
          }
          this.recalculateTimes();
          this.refreshTableAndProfile();
        }
      });
    });

    this.modalEl.querySelectorAll('.ffr-edit-pause').forEach(inp => {
      inp.addEventListener('change', () => {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        const p = parseInt(inp.value, 10);
        if (this.points[idx] && !isNaN(p) && p >= 0) {
          this.points[idx].pause = p;
          if (this.calibratedPoints[idx]) this.calibratedPoints[idx].pause = p;
          this.recalculateTimes();
          this.refreshTableAndProfile();
        }
      });
    });

    this.modalEl.querySelectorAll('.ffr-edit-info').forEach(inp => {
      inp.addEventListener('change', () => {
        const idx = parseInt(inp.getAttribute('data-idx'), 10);
        if (this.points[idx]) {
          this.points[idx].info = inp.value;
          if (this.calibratedPoints[idx]) this.calibratedPoints[idx].info = inp.value;
        }
      });
    });

    this.modalEl.querySelectorAll('.ffr-btn-center-point, .ffr-pin-group').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = parseInt(btn.getAttribute('data-idx'), 10);
        this.highlightPointOnMap(idx);
      });
    });

    this.modalEl.querySelectorAll('[class*="ffr-col-"]').forEach(colEl => {
      const match = colEl.className.match(/ffr-col-(\d+)/);
      if (match) {
        const idx = match[1];
        colEl.addEventListener('mouseenter', () => this.setHighlightIdx(idx, true));
        colEl.addEventListener('mouseleave', () => this.setHighlightIdx(idx, false));
      }
    });

    this.modalEl.querySelectorAll('.ffr-pin-group').forEach(pinEl => {
      const idx = pinEl.getAttribute('data-idx');
      pinEl.addEventListener('mouseenter', () => this.setHighlightIdx(idx, true));
      pinEl.addEventListener('mouseleave', () => this.setHighlightIdx(idx, false));
    });

    // Bouton Export GPX enrichi
    this.modalEl.querySelector('#btn-ffr-export-gpx')?.addEventListener('click', () => {
      this.exportEnrichedGpx();
    });

    // Bouton Export CSV
    this.modalEl.querySelector('#btn-ffr-export-csv')?.addEventListener('click', () => {
      this.exportCsv();
    });

    // Bouton Fiche Topo (Impression / PDF)
    this.modalEl.querySelector('#btn-ffr-print')?.addEventListener('click', () => {
      this.printRoadmap();
    });
  }

  scrollToColumn(idx) {
    const tableContainer = this.modalEl?.querySelector('#ffr-transposed-table-container');
    const targetCell = this.modalEl?.querySelector(`.ffr-col-${idx}`);
    if (tableContainer && targetCell) {
      targetCell.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  setHighlightIdx(idx, active) {
    if (!this.modalEl) return;
    const colCells = this.modalEl.querySelectorAll(`.ffr-col-${idx}`);
    colCells.forEach(c => {
      c.classList.toggle('bg-sky-950/70', active);
      c.classList.toggle('ring-1', active);
      c.classList.toggle('ring-sky-400', active);
    });

    const guide = this.modalEl.querySelector(`.ffr-guide-${idx}`);
    if (guide) {
      guide.setAttribute('stroke', active ? '#38bdf8' : '#334155');
      guide.setAttribute('stroke-width', active ? '2.5' : '1.2');
    }

    const pin = this.modalEl.querySelector(`.ffr-pin-${idx} circle`);
    if (pin) {
      pin.setAttribute('stroke-width', active ? '3.5' : '1.8');
      pin.setAttribute('r', active ? '10' : '8');
    }

    if (this.miniMapMarkers && this.miniMapMarkers[idx]) {
      const m = this.miniMapMarkers[idx];
      const el = m.getElement();
      if (el) {
        el.style.transform = active ? 'scale(1.35)' : 'scale(1.0)';
        el.style.zIndex = active ? '999' : '100';
      }
    }
  }

  highlightPointOnMap(idx) {
    const pt = this.points[idx];
    if (!pt) return;

    this.scrollToColumn(idx);
    this.setHighlightIdx(idx, true);

    if (this.miniMap) {
      this.miniMap.panTo([pt.lat, pt.lon], { animate: true });
      if (this.miniMapMarkers && this.miniMapMarkers[idx]) {
        this.miniMapMarkers[idx].openPopup();
      }
    }

    const map = window.MapManagerInstance?.map;
    if (map) {
      map.panTo([pt.lat, pt.lon], { animate: true });
    }
  }

  refreshTableAndProfile() {
    const tableContainer = this.modalEl?.querySelector('#ffr-transposed-table-container');
    if (tableContainer) {
      tableContainer.innerHTML = this.buildTransposedTableHtml();
    }
    const profileContainer = this.modalEl?.querySelector('#ffr-svg-profile-wrapper');
    if (profileContainer) {
      profileContainer.innerHTML = this.buildSvgProfileHtml();
    }
    this.bindModalEvents();
  }

  closeModal() {
    if (this.miniMap) {
      this.miniMap.remove();
      this.miniMap = null;
    }
    this.miniMapMarkers = [];
    if (this.modalEl) {
      this.modalEl.remove();
      this.modalEl = null;
    }

    // Restaurer les fenêtres masquées avant le calage
    this.hiddenElementsBeforeCalibration.forEach(el => {
      el.classList.remove('hidden');
    });
    this.hiddenElementsBeforeCalibration = [];
  }

  /**
   * Export de la trace GPX enrichie avec les Waypoints d'arrêt (<wpt>)
   */
  exportEnrichedGpx() {
    const track = this.currentTrack;
    if (!track) return;

    let gpx = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    gpx += `<gpx version="1.1" creator="Map &amp; Rando by JLDApps 2026 - Tableau de Marche FFR" xmlns="http://www.topografix.com/GPX/1/1">\n`;
    gpx += `  <metadata>\n    <name>${this.escapeXml(this.hikeName)} (Waypoints FFR)</name>\n    <time>${new Date().toISOString()}</time>\n  </metadata>\n`;

    // 1. Waypoints balisés (<wpt>) avec noms personnalisés
    this.points.forEach((p, idx) => {
      const labelNum = idx === 0 ? 'D' : (idx === this.points.length - 1 ? 'A' : p.num);
      gpx += `  <wpt lat="${Number(p.lat).toFixed(6)}" lon="${Number(p.lon).toFixed(6)}">\n`;
      if (p.altitude !== undefined && p.altitude !== null && !isNaN(p.altitude)) gpx += `    <ele>${p.altitude}</ele>\n`;
      gpx += `    <name>${this.escapeXml(p.designation || ('Point ' + labelNum))}</name>\n`;
      const extraInfo = p.info ? ` • ${this.escapeXml(p.info)}` : '';
      gpx += `    <desc>Jalon ${labelNum} • Arrivée estimée: ${p.heureArrivee}${p.pause > 0 ? ' (Pause ' + p.pause + ' mn)' : ''} • Dist: ${p.cumulDist} km${extraInfo}</desc>\n`;
      gpx += `    <sym>${idx === 0 ? 'Flag, Green' : (idx === this.points.length - 1 ? 'Flag, Red' : 'Waypoint')}</sym>\n`;
      gpx += `  </wpt>\n`;
    });

    // 2. Tracé vectoriel (<trk>)
    gpx += `  <trk>\n    <name>${this.escapeXml(this.hikeName)}</name>\n    <trkseg>\n`;
    const rawPts = track.points || [];
    rawPts.forEach(p => {
      const lat = p.lat !== undefined ? p.lat : p[0];
      const lon = p.lon !== undefined ? p.lon : (p.lng !== undefined ? p.lng : p[1]);
      const ele = p.ele !== undefined ? p.ele : (p[2] || 0);
      gpx += `      <trkpt lat="${Number(lat).toFixed(6)}" lon="${Number(lon).toFixed(6)}"><ele>${Number(ele).toFixed(1)}</ele></trkpt>\n`;
    });
    gpx += `    </trkseg>\n  </trk>\n</gpx>`;

    const blob = new Blob([gpx], { type: 'application/gpx+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.hikeName.replace(/[^a-zA-Z0-9_-]/g, '_')}_avec_${this.points.length}_points_FFR.gpx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
      window.GpxCreatorEditorInstance.showUndoFeedback(`💾 GPX exporté avec ${this.points.length} points intermédiaires (<wpt>)`);
    }
  }

  /**
   * Export CSV officiel 100% conforme au modèle FFRandonnée
   */
  exportCsv() {
    let csv = `\uFEFF`; // BOM UTF-8 pour Excel
    csv += `,Rando :,"${this.escapeCsv(this.hikeName)}",,,,,Tableau de marche,,,,,,Heure Départ   ==>  ,${this.startTime},\n`;
    csv += `,Animateur,"${this.escapeCsv(this.animatorName)}",,,,,,,,,,,,,\n`;
    csv += `,,,,,,,,,,,,,,,\n`;
    csv += `Points N°,Désignation,Azimut (°),Altitude (M),Distance tronçon (kM),Vitesse (Km/H),Temps Tronçon (Mn),Heure arrivée,Pause (Mn),Dénivelé (M),Pente (%),D+ cumulé (M),D- cumulé (M),Distance cumulée (kM),Information\n`;

    this.points.forEach(p => {
      const isStart = p.num === 0;
      const az = p.azimuth !== '-' ? p.azimuth : '';
      const dist = isStart ? '' : p.distTroncon;
      const vit = isStart ? '' : p.vitesse;
      const pau = (p.pause > 0) ? p.pause : 0;
      const deniv = isStart ? '' : p.deniveleTroncon;
      const pente = isStart ? '' : p.pentePct;

      csv += `${p.num},"${this.escapeCsv(p.designation)}",${az},${p.altitude},${dist},${vit},${p.tempsTronconMin},${p.heureArrivee},${pau},${deniv},${pente},${p.cumulDPlus},${p.cumulDMoins},${p.cumulDist},"${this.escapeCsv(p.info)}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Tableau_de_marche_FFR_${this.hikeName.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * Fiche Topo Complète : Impression / Export PDF en mode paysage
   * Comprend : Le Tableau de marche officiel, le Profil altimétrique normalisé avec jalons et la Carte du tracé
   */
  printRoadmap() {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    let rowsHtml = '';
    this.points.forEach((p, idx) => {
      rowsHtml += `
        <tr>
          <td style="font-weight:bold; text-align:center;">${p.num === 0 ? 'D' : (p.num === this.points.length - 1 ? 'A' : p.num)}</td>
          <td style="font-weight:bold;">${this.escapeHtml(p.designation)}</td>
          <td style="text-align:center; font-family:monospace;">${p.azimuth !== '-' ? p.azimuth + '°' : '-'}</td>
          <td style="text-align:center;">${p.altitude} m</td>
          <td style="text-align:center;">${p.num === 0 ? '-' : p.distTroncon + ' km'}</td>
          <td style="text-align:center;">${p.num === 0 ? '-' : p.vitesse + ' km/h'}</td>
          <td style="text-align:center; font-weight:bold;">${p.tempsTronconMin} mn</td>
          <td style="text-align:center; font-family:monospace; font-weight:bold; background:#f0fdf4;">${p.heureArrivee}</td>
          <td style="text-align:center; font-weight:bold; color:#d97706; background:#fffbeb;">${p.pause > 0 ? p.pause + ' mn' : '-'}</td>
          <td style="text-align:center;">${p.num === 0 ? '-' : (p.deniveleTroncon > 0 ? '+' : '') + p.deniveleTroncon + ' m'}</td>
          <td style="text-align:center;">${p.num === 0 ? '-' : (p.pentePct > 0 ? '+' : '') + p.pentePct + ' %'}</td>
          <td style="text-align:center; color:#047857;">+${p.cumulDPlus} m</td>
          <td style="text-align:center; color:#b91c1c;">-${p.cumulDMoins} m</td>
          <td style="text-align:center; font-weight:bold;">${p.cumulDist} km</td>
          <td>${this.escapeHtml(p.info)}</td>
        </tr>
      `;
    });

    const svgProfile = this.buildSvgProfileHtml();
    const rawPts = this.currentTrack?.points || [];
    const latlngsJson = JSON.stringify(rawPts.map(p => [
      p.lat !== undefined ? p.lat : p[0],
      p.lon !== undefined ? p.lon : (p.lng !== undefined ? p.lng : p[1])
    ]).filter(pt => pt[0] != null && pt[1] != null && !isNaN(pt[0]) && !isNaN(pt[1])));

    // Inclure la distance depuis le point précédent dans markersJson pour affichage sur la carte imprimée
    const markersJson = JSON.stringify(this.points.map((p, idx) => {
      const prevLabel = (idx - 1 === 0) ? 'D' : (idx - 1);
      const currLabel = (idx === this.points.length - 1) ? 'A' : (idx === 0 ? 'D' : idx);
      let distPrev = '';
      if (idx > 0) {
        distPrev = `distance ${prevLabel}-${currLabel} : ${p.distTroncon} km`;
      }
      return {
        num: p.num === 0 ? 'D' : (p.num === this.points.length - 1 ? 'A' : p.num),
        lat: p.lat,
        lon: p.lon,
        desig: p.designation,
        distPrev: distPrev,
        cumulDist: p.cumulDist,
        isStart: p.num === 0,
        isEnd: p.num === this.points.length - 1
      };
    }));

    // Règle d'or : si le tableau dépasse 5 étapes (moins de la moitié de la page disponible),
    // la carte du tracé est placée PLEINE PAGE sur la page suivante (Page 2 A4 paysage) !
    const isMultiPage = this.points.length > 5;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Fiche Officielle • Tableau de Marche FFR • ${this.escapeHtml(this.hikeName)}</title>
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <style>
          @page { size: landscape; margin: 6mm 8mm; }
          * { box-sizing: border-box; }
          body {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-size: 10px;
            color: #1e293b;
            margin: 0;
            padding: 0;
            background: #e2e8f0;
          }

          /* BARRE DE CONTRÔLE FLOTTANTE SUR ÉCRAN (AVEC BOUTON IMPRIMER) */
          .print-control-bar {
            position: sticky;
            top: 0;
            z-index: 10000;
            background: #0f172a;
            color: #ffffff;
            padding: 10px 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            box-shadow: 0 4px 18px rgba(0,0,0,0.35);
            border-bottom: 2.5px solid #0284c7;
          }
          .btn-print-action {
            background: #059669;
            color: #ffffff;
            border: none;
            padding: 9px 22px;
            border-radius: 10px;
            font-weight: 900;
            font-size: 13px;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 8px;
            box-shadow: 0 3px 10px rgba(5,150,105,0.4);
            transition: all 0.15s ease;
          }
          .btn-print-action:hover {
            background: #047857;
            transform: translateY(-1px);
          }
          .btn-close-action {
            background: #334155;
            color: #cbd5e1;
            border: 1px solid #475569;
            padding: 9px 16px;
            border-radius: 10px;
            font-weight: 700;
            font-size: 12px;
            cursor: pointer;
          }
          .btn-close-action:hover {
            background: #475569;
            color: #ffffff;
          }

          /* FEUILLES PAGES A4 PAYSAGE SÉPARÉES NETTEMENT SANS AUCUN CHEVAUCHEMENT */
          .print-sheet {
            background: #ffffff;
            width: 284mm;
            min-height: 196mm;
            margin: 15px auto 25px auto;
            padding: 6mm 8mm;
            box-shadow: 0 6px 25px rgba(0,0,0,0.18);
            border-radius: 8px;
            overflow: hidden;
            position: relative;
            display: flex;
            flex-direction: column;
          }

          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #0284c7;
            padding-bottom: 5px;
            margin-bottom: 5px;
          }
          .title { font-size: 13.5px; font-weight: 900; color: #0f172a; }
          .meta { font-size: 9.5px; color: #475569; margin-top: 2px; }

          table { width: 100%; border-collapse: collapse; margin-top: 4px; margin-bottom: 6px; }
          th { background: #0f172a; color: #ffffff; font-size: 8.5px; font-weight: 800; border: 1px solid #cbd5e1; padding: 3px 2px; text-align: center; }
          td { border: 1px solid #cbd5e1; padding: 2.5px 3.5px; font-size: 8.5px; }
          tr:nth-child(even) { background: #f8fafc; }

          .section-title { font-size: 10.5px; font-weight: 800; color: #0369a1; margin-top: 2px; margin-bottom: 2px; display: flex; align-items: center; gap: 4px; }
          
          /* Boîte de profil altimétrique isolée et hermétique (zéro débordement) */
          .profile-box-full {
            width: 100%;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 4px 6px;
            background: #ffffff;
            margin-top: 6px;
            height: 130px;
            overflow: hidden;
          }

          /* Disposition compacte 1 page (si <= 5 points) */
          .visu-grid { display: flex; gap: 8px; margin-top: 4px; flex: 1; }
          .profile-box-split { flex: 1.2; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px; height: 155px; background: #ffffff; overflow: hidden; }
          .map-box-split { flex: 1; border: 1px solid #cbd5e1; border-radius: 6px; height: 155px; }

          /* Page 2 : Carte pleine page IGN TOP 25 */
          .map-box-full {
            width: 100%;
            height: 172mm;
            min-height: 168mm;
            border: 2px solid #0284c7;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            margin-top: 3px;
            margin-bottom: 2px;
            flex: 1;
          }

          .footer-note {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-top: auto;
            padding-top: 4px;
            border-top: 1px solid #e2e8f0;
            font-size: 8.5px;
            color: #64748b;
          }

          .map-print-pin { display: flex; align-items: center; justify-content: center; }
          .ffr-print-tooltip {
            background: rgba(255,255,255,0.95) !important;
            border: 1.5px solid #0284c7 !important;
            border-radius: 6px !important;
            box-shadow: 0 2px 6px rgba(0,0,0,0.2) !important;
            padding: 2px 6px !important;
          }

          @media print {
            body { background: #ffffff !important; padding: 0 !important; margin: 0 !important; }
            .no-print { display: none !important; }
            .print-sheet {
              width: 100% !important;
              max-width: none !important;
              min-height: 195mm !important;
              height: 195mm !important;
              margin: 0 !important;
              padding: 4mm 6mm !important;
              box-shadow: none !important;
              border-radius: 0 !important;
              page-break-after: always !important;
              break-after: page !important;
            }
            .map-box-full {
              height: 170mm !important;
              min-height: 168mm !important;
            }
            .print-sheet:last-child {
              page-break-after: auto !important;
              break-after: auto !important;
            }
          }
        </style>
      </head>
      <body>
        <!-- BANDEAU SUPÉRIEUR D'ACTION FIXE SUR ÉCRAN (AVEC BOUTON D'IMPRESSION) -->
        <div class="no-print print-control-bar">
          <div style="display: flex; align-items: center; gap: 12px;">
            <span style="font-size: 22px;">📋</span>
            <div>
              <div style="font-weight: 900; font-size: 14px; letter-spacing: 0.3px;">Fiche Officielle • Tableau de Marche FFRandonnée</div>
              <div style="font-size: 11px; color: #94a3b8;">${this.escapeHtml(this.hikeName)} • 2 Pages A4 Paysage</div>
            </div>
          </div>
          <div style="display: flex; align-items: center; gap: 12px;">
            <button type="button" onclick="window.print()" class="btn-print-action">
              <span style="font-size: 16px;">🖨️</span> <span>Imprimer la Fiche Topo</span>
            </button>
            <button type="button" onclick="window.close()" class="btn-close-action">
              ✕ Fermer
            </button>
          </div>
        </div>

        ${isMultiPage ? `
          <!-- ==================== FEUILLE 1 : TABLEAU & PROFIL ==================== -->
          <div class="print-sheet">
            <div class="header">
              <div>
                <div class="title">📋 Fiche Officielle • Tableau de Marche FFRandonnée : ${this.escapeHtml(this.hikeName)}</div>
                <div class="meta">
                  Animateur : <strong>${this.escapeHtml(this.animatorName || 'Animateur FFR')}</strong> • 
                  Heure de départ : <strong>${this.startTime}</strong> • 
                  Distance : <strong>${this.points[this.points.length - 1]?.cumulDist || 0} km</strong> • 
                  D+ : <strong>+${this.points[this.points.length - 1]?.cumulDPlus || 0} m</strong> • 
                  Arrivée estimée : <strong>${this.points[this.points.length - 1]?.heureArrivee || '--:--'}</strong>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:bold; color:#0284c7; font-size:10.5px;">Map &amp; Rando by JLDApps 2026</div>
                <div style="font-size:8px; color:#64748b;">Page 1 / 2 • Tableau &amp; Profil</div>
              </div>
            </div>

            <!-- 1. TABLEAU DE MARCHE OFFICIEL -->
            <table>
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Désignation (Waypoint)</th>
                  <th>Azimut</th>
                  <th>Alt.</th>
                  <th>Dist.</th>
                  <th>Vitesse</th>
                  <th>Temps</th>
                  <th style="background:#065f46;">Arrivée</th>
                  <th style="background:#92400e;">Pause</th>
                  <th>Déniv.</th>
                  <th>Pente</th>
                  <th>D+ cum.</th>
                  <th>D- cum.</th>
                  <th>Dist. cum.</th>
                  <th>Information / Consignes</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>

            <!-- Profil Altimétrique Normalisé Pleine Largeur Hermétique -->
            <div class="profile-box-full">
              <div class="section-title">▲ Profil Altimétrique Normalisé avec Repères des Jalons</div>
              <div style="height: 105px; width: 100%; overflow: hidden;">
                ${svgProfile}
              </div>
            </div>

            <div class="footer-note">
              <div>Map &amp; Rando by JLDApps 2026 • Document Certifié Conforme aux Normes FFRandonnée</div>
              <div><strong>Page 1 / 2</strong> • Édité le ${new Date().toLocaleDateString('fr-FR')}</div>
            </div>
          </div>

          <!-- ==================== FEUILLE 2 : CARTE PLEINE PAGE ==================== -->
          <div class="print-sheet">
            <div class="header">
              <div>
                <div class="title">🗺️ Fiche Officielle • Carte Topographique &amp; Jalons : ${this.escapeHtml(this.hikeName)}</div>
                <div class="meta">
                  Animateur : <strong>${this.escapeHtml(this.animatorName || 'Animateur FFR')}</strong> • 
                  Distance : <strong>${this.points[this.points.length - 1]?.cumulDist || 0} km</strong> • 
                  D+ : <strong>+${this.points[this.points.length - 1]?.cumulDPlus || 0} m</strong> • 
                  <strong>${this.points.length} jalons répertoriés</strong> (Départ D, ${this.points.length - 2} étapes balisées, Arrivée A)
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:bold; color:#0284c7; font-size:10.5px;">Map &amp; Rando by JLDApps 2026</div>
                <div style="font-size:8px; color:#64748b;">Page 2 / 2 • Carte Pleine Page</div>
              </div>
            </div>

            <div id="print-map" class="map-box-full"></div>

            <div class="footer-note">
              <div>Fond cartographique officiel IGN TOP 25 (SCAN 25®) &amp; Relevés Topographiques • Grand Format Animateur</div>
              <div><strong>Page 2 / 2</strong> • Édité le ${new Date().toLocaleDateString('fr-FR')}</div>
            </div>
          </div>
        ` : `
          <!-- Disposition compacte 1 feuille -->
          <div class="print-sheet">
            <div class="header">
              <div>
                <div class="title">📋 Fiche Officielle • Tableau de Marche FFRandonnée : ${this.escapeHtml(this.hikeName)}</div>
                <div class="meta">
                  Animateur : <strong>${this.escapeHtml(this.animatorName || 'Animateur FFR')}</strong> • 
                  Distance : <strong>${this.points[this.points.length - 1]?.cumulDist || 0} km</strong> • 
                  D+ : <strong>+${this.points[this.points.length - 1]?.cumulDPlus || 0} m</strong> • 
                  Arrivée estimée : <strong>${this.points[this.points.length - 1]?.heureArrivee || '--:--'}</strong>
                </div>
              </div>
              <div style="text-align:right;">
                <div style="font-weight:bold; color:#0284c7; font-size:10.5px;">Map &amp; Rando by JLDApps 2026</div>
                <div style="font-size:8px; color:#64748b;">Édité le ${new Date().toLocaleDateString('fr-FR')}</div>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  <th>N°</th>
                  <th>Désignation (Waypoint)</th>
                  <th>Azimut</th>
                  <th>Alt.</th>
                  <th>Dist.</th>
                  <th>Vitesse</th>
                  <th>Temps</th>
                  <th style="background:#065f46;">Arrivée</th>
                  <th style="background:#92400e;">Pause</th>
                  <th>Déniv.</th>
                  <th>Pente</th>
                  <th>D+ cum.</th>
                  <th>D- cum.</th>
                  <th>Dist. cum.</th>
                  <th>Information / Consignes</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>

            <div class="visu-grid">
              <div class="profile-box-split">
                <div class="section-title">▲ Profil Altimétrique Normalisé</div>
                <div style="height: 125px; width: 100%; overflow: hidden;">
                  ${svgProfile}
                </div>
              </div>
              <div class="map-box-split" id="print-map"></div>
            </div>

            <div class="footer-note">
              <div>Fond cartographique officiel IGN TOP 25 (SCAN 25®) • Map &amp; Rando by JLDApps 2026</div>
              <div>Édité le ${new Date().toLocaleDateString('fr-FR')}</div>
            </div>
          </div>
        `}

        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <script>
          window.onload = function() {
            try {
              const latlngs = ${latlngsJson};
              const markers = ${markersJson};
              
              // Initialisation avec zoom fractionnaire haute précision (zoomSnap: 0.05)
              // pour permettre à la trace de s'ajuster au millimètre près et occuper 100% du format A4
              const map = L.map('print-map', { 
                zoomControl: false, 
                attributionControl: false,
                zoomSnap: 0.05,
                zoomDelta: 0.1
              });

              // Fond IGN TOP 25 officiel Géoplateforme (SCAN 25®)
              const ignTop25Url = 'https://data.geopf.fr/private/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fjpeg&apikey=ign_scan_ws';
              const top25Layer = L.tileLayer(ignTop25Url, {
                maxZoom: 19,
                maxNativeZoom: 18,
                attribution: 'IGN France - Carte TOP 25 (SCAN 25®)'
              }).addTo(map);

              // Sécurité : bascule automatique transparente sur OpenStreetMap si hors de France métropolitaine ou coupure IGN
              top25Layer.on('tileerror', function() {
                if (!map._hasOsmFallback) {
                  map._hasOsmFallback = true;
                  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
                }
              });

              if (latlngs.length > 0) {
                // Tracé haute lisibilité (halo blanc + rouge carmin vif qui tranche sur le bleu/vert IGN TOP 25)
                L.polyline(latlngs, { color: '#ffffff', weight: 7.5, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(map);
                L.polyline(latlngs, { color: '#dc2626', weight: 4.0, opacity: 1.0, lineCap: 'round', lineJoin: 'round' }).addTo(map);

                markers.forEach(m => {
                  const color = m.isStart ? '#10b981' : (m.isEnd ? '#ef4444' : '#0284c7');
                  const pinIcon = L.divIcon({
                    className: 'map-print-pin',
                    html: '<div style="background:' + color + '; color:white; width:24px; height:24px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:900; font-size:11px; border:2px solid white; box-shadow:0 2px 6px rgba(0,0,0,0.55);">' + m.num + '</div>',
                    iconSize: [24, 24],
                    iconAnchor: [12, 12]
                  });
                  const marker = L.marker([m.lat, m.lon], { icon: pinIcon }).addTo(map);

                  const labelHtml = '<div style="font-weight:900; font-size:10.5px; color:#0f172a;">' + m.num + ' • ' + m.desig + '</div>' + 
                    (m.distPrev ? '<div style="font-size:9.5px; font-weight:800; color:#0284c7;">' + m.distPrev + '</div>' : '');

                  marker.bindTooltip(labelHtml, {
                    permanent: true,
                    direction: 'top',
                    offset: [0, -13],
                    className: 'ffr-print-tooltip'
                  });
                });

                // Cadrage exact pour que la trace entière occupe toute la page (écran + avant impression)
                const bounds = L.latLngBounds(latlngs);
                const fitFullTrace = function() {
                  map.invalidateSize(true);
                  map.fitBounds(bounds, { padding: [22, 22], maxZoom: 17, animate: false });
                };
                fitFullTrace();
                setTimeout(fitFullTrace, 300);
                setTimeout(fitFullTrace, 800);
                window.addEventListener('beforeprint', fitFullTrace);
              }
            } catch(e) {
              console.error('Erreur rendu carte impression:', e);
            }
          };
        </script>
      </body>
      </html>
    `);
    printWindow.document.close();
  }
}

// Initialisation globale
if (typeof window !== 'undefined') {
  window.FfrRoadmapManagerInstance = new FfrRoadmapManager();
}
