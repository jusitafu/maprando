/**
 * PDF Exporter for "Fiche Randonnée"
 * Includes IGN / Topo Map snapshot, Elevation Profile & Notes
 * Les Randonneurs Sanaryens - JLD Apps 2026
 */

class PDFExporter {
  /**
   * Formate un entier avec separateurs milliers ASCII (WinAnsi safe pour jsPDF Helvetica,
   * evite U+202F de fr-FR qui s'affiche en "/" et fausse align:'right').
   */
  static _fmtScaleInt(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  /**
   * Extrait l'ensemble des points {lat, lon} d'une fiche rando ou d'une collection multi-traces.
   */
  static _extractTrackPoints(source) {
    const out = [];
    if (!source) return out;
    const pushPts = (arr) => {
      if (!Array.isArray(arr)) return;
      for (const p of arr) {
        if (p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon))) {
          out.push({ lat: Number(p.lat), lon: Number(p.lon) });
        }
      }
    };
    if (Array.isArray(source.tracks) && source.tracks.length > 0) {
      source.tracks.forEach(t => pushPts(t && t.points));
    }
    if (out.length === 0 && Array.isArray(source.points)) {
      pushPts(source.points);
    }
    if (out.length === 0 && source.rawGpx && typeof GPXParser !== 'undefined') {
      try {
        const parsed = GPXParser.parse(source.rawGpx, source.filename || 'trace.gpx');
        pushPts(parsed && parsed.points);
      } catch (e) {}
    }
    return out;
  }

  /**
   * Prépare un objet pseudoHike unifié à partir de options.tracks ou options.hike pour les exports de zone.
   */
  static _buildAreaPseudoHike(bounds, options = {}) {
    const pseudoHike = { bounds: bounds, points: [], tracks: [] };
    if (options.tracks && options.tracks.length > 0) {
      pseudoHike.tracks = options.tracks;
      const t0 = options.tracks[0];
      if (t0 && t0.points && t0.points.length > 0) {
        pseudoHike.points = t0.points;
        pseudoHike.startPoint = t0.startPoint || { lat: t0.points[0].lat, lon: t0.points[0].lon };
        pseudoHike.endPoint = t0.endPoint || { lat: t0.points[t0.points.length - 1].lat, lon: t0.points[t0.points.length - 1].lon };
        pseudoHike.isLoop = !!t0.isLoop;
      }
    } else if (options.hike) {
      const srcHike = options.hike;
      if (srcHike.tracks && srcHike.tracks.length > 0) pseudoHike.tracks = srcHike.tracks;
      let pts = srcHike.points;
      if ((!pts || pts.length === 0) && srcHike.rawGpx && typeof GPXParser !== 'undefined') {
        try { pts = GPXParser.parse(srcHike.rawGpx, srcHike.filename || 'trace.gpx').points || []; } catch (e) { pts = []; }
      }
      if (pts && pts.length > 0) {
        pseudoHike.points = pts;
        pseudoHike.startPoint = srcHike.startPoint || { lat: pts[0].lat, lon: pts[0].lon };
        pseudoHike.endPoint = srcHike.endPoint || { lat: pts[pts.length - 1].lat, lon: pts[pts.length - 1].lon };
        pseudoHike.isLoop = !!srcHike.isLoop;
        if (!pseudoHike.tracks || pseudoHike.tracks.length === 0) {
          pseudoHike.tracks = [{
            name: srcHike.name || 'Tracé GPX',
            points: pts,
            color: options.trackColor || '#1d4ed8',
            distance: srcHike.distance || srcHike.distanceKm || null,
            startPoint: pseudoHike.startPoint,
            endPoint: pseudoHike.endPoint,
            isLoop: pseudoHike.isLoop
          }];
        }
      }
    }
    return pseudoHike;
  }

  /**
   * Calcule l'emprise Mercator conforme et le cadre papier optimisé au plus près de la trace.
   */
  static _computeTightTrackBox(source, maxBoxW_mm, maxBoxH_mm, framingMode = 'tight', corridorRadiusM = 350, opts = {}) {
    const pts = this._extractTrackPoints(source);
    if (pts.length === 0) return null;

    let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
    for (const p of pts) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lon < minLon) minLon = p.lon;
      if (p.lon > maxLon) maxLon = p.lon;
    }

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const metersPerLat = 111139;
    const metersPerLon = Math.max(1000, 111139 * Math.cos((centerLat * Math.PI) / 180));

    const trackW_m = Math.max(20, (maxLon - minLon) * metersPerLon);
    const trackH_m = Math.max(20, (maxLat - minLat) * metersPerLat);

    const isCorridor = (framingMode === 'corridor');
    const radM = Math.max(80, Number(corridorRadiusM) || 350);
    const padM = isCorridor ? (radM + 45) : Math.max(55, Math.max(trackW_m, trackH_m) * 0.04);

    const needW_m = trackW_m + (2 * padM);
    const needH_m = trackH_m + (2 * padM);

    const minW = Number.isFinite(opts.minW) ? opts.minW : 55;
    const minH = Number.isFinite(opts.minH) ? opts.minH : 55;
    const fixedScale = Number(opts.fixedScale) || 0;

    let boxW, boxH, finalScale, groundW_m, groundH_m;
    if (fixedScale > 0) {
      finalScale = fixedScale;
      const reqW = (needW_m / finalScale) * 1000;
      const reqH = (needH_m / finalScale) * 1000;
      boxW = Math.round(Math.max(minW, Math.min(maxBoxW_mm, reqW)) * 10) / 10;
      boxH = Math.round(Math.max(minH, Math.min(maxBoxH_mm, reqH)) * 10) / 10;
      groundW_m = (boxW / 1000) * finalScale;
      groundH_m = (boxH / 1000) * finalScale;
    } else {
      if ((needW_m / maxBoxW_mm) >= (needH_m / maxBoxH_mm)) {
        boxW = Math.round(maxBoxW_mm * 10) / 10;
        boxH = Math.round(Math.max(minH, Math.min(maxBoxH_mm, maxBoxW_mm * (needH_m / needW_m))) * 10) / 10;
      } else {
        boxH = Math.round(maxBoxH_mm * 10) / 10;
        boxW = Math.round(Math.max(minW, Math.min(maxBoxW_mm, maxBoxH_mm * (needW_m / needH_m))) * 10) / 10;
      }
      groundW_m = Math.max(needW_m, needH_m * (boxW / boxH));
      groundH_m = groundW_m * (boxH / boxW);
      finalScale = Math.max(1000, Math.round((groundH_m / (boxH / 1000)) / 100) * 100);
    }

    const lon2n = (lon) => (lon + 180) / 360;
    const lat2n = (lat) => (1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2;
    const n2lon = (x) => x * 360 - 180;
    const n2lat = (y) => (180 / Math.PI) * Math.atan(0.5 * (Math.exp(Math.PI - 2 * Math.PI * y) - Math.exp(-(Math.PI - 2 * Math.PI * y))));

    const txC = lon2n(centerLon);
    const tyC = lat2n(centerLat);
    const dTx = (groundW_m / metersPerLon) / 360;
    const dTy = dTx * (boxH / boxW);

    const bMinLon = n2lon(txC - dTx / 2);
    const bMaxLon = n2lon(txC + dTx / 2);
    const bMaxLat = n2lat(tyC - dTy / 2);
    const bMinLat = n2lat(tyC + dTy / 2);

    return {
      bounds: [[bMinLat, bMinLon], [bMaxLat, bMaxLon]],
      boxW,
      boxH,
      finalScale,
      centerLat,
      centerLon
    };
  }

  /**
   * Trace la référence verticale IGN TOP 25 centrée dans [bandTop, bandBot] en angle 270° sans débordement.
   */
  static _drawVerticalIgnText(doc, ignSheetInfo, xIgn, bandTop, bandBot, fontSize = 5.2, colorRgb = [30, 41, 59]) {
    if (!ignSheetInfo || !ignSheetInfo.verticalText) return;
    const availH = bandBot - bandTop;
    if (availH < 35) return;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(fontSize);
    doc.setTextColor(colorRgb[0], colorRgb[1], colorRgb[2]);
    let vTxt = ignSheetInfo.verticalText;
    while (doc.getTextWidth(vTxt) > availH && vTxt.length > 6) {
      vTxt = vTxt.slice(0, -4).trimEnd() + '...';
    }
    const finalW = doc.getTextWidth(vTxt);
    const yStart = bandTop + (availH - finalW) / 2;
    doc.text(vTxt, xIgn, yStart, { angle: 270 });
  }

  /**
   * Identifie la (ou les) feuille(s) IGN TOP 25 / Série Bleue couvrant l'emprise géographique
   * Retourne la référence commerciale (ex: 3346 OT), le titre officiel, l'année d'édition papier
   * et le libellé à apposer sur le côté droit de la carte imprimée.
   */
  static getIgnSheetInfoForBounds(bounds) {
    if (!bounds || !bounds[0] || !bounds[1] || typeof window === 'undefined' || !window.IGN_TOP25_SHEETS) {
      return null;
    }
    const minLat = bounds[0][0];
    const minLon = bounds[0][1];
    const maxLat = bounds[1][0];
    const maxLon = bounds[1][1];
    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;

    const sheets = window.IGN_TOP25_SHEETS;
    const commRefs = window.IGN_COMMERCIAL_REFS || {};
    const matches = [];

    for (let i = 0; i < sheets.length; i++) {
      const s = sheets[i];
      const b = s.b;
      if (!(b[2] < minLat || b[0] > maxLat || b[3] < minLon || b[1] > maxLon)) {
        const interLat = Math.min(maxLat, b[2]) - Math.max(minLat, b[0]);
        const interLon = Math.min(maxLon, b[3]) - Math.max(minLon, b[1]);
        const area = interLat * interLon;
        const containsCenter = (b[0] <= centerLat && centerLat <= b[2] && b[1] <= centerLon && centerLon <= b[3]);
        
        const commRef = commRefs[s.n] || null;
        const label = commRef ? `${commRef} « ${s.t} »` : `TOP 25 « ${s.t} » (${s.n})`;
        matches.push({
          num: s.n,
          title: s.t,
          annee: s.a,
          commercialRef: commRef,
          label: label,
          area: area,
          containsCenter: containsCenter
        });
      }
    }

    if (matches.length === 0) return null;

    matches.sort((a, b) => {
      if (a.containsCenter && !b.containsCenter) return -1;
      if (!a.containsCenter && b.containsCenter) return 1;
      return b.area - a.area;
    });

    const primary = matches[0];
    let verticalText = '';
    if (matches.length === 1) {
      verticalText = `CARTE IGN TOP 25 n° ${primary.label} — Édition papier : ${primary.annee}`;
    } else {
      const parts = matches.slice(0, 3).map(m => `${m.label} (Éd. ${m.annee})`);
      verticalText = `FEUILLES IGN TOP 25 : ${parts.join(' • ')}`;
    }

    return {
      primary: primary,
      allMatches: matches,
      verticalText: verticalText
    };
  }

  /**
   * Generate and download the Fiche Randonnée PDF
   * Supports Format (A4, A3) and Orientation (Portrait, Landscape)
   * @param {Object} hike - Hike data
   * @param {Object} options - { includeMap: bool, mapLayer: string, format: string, orientation: string, includeProfile: bool, includeNotes: bool }
   */
    /**
   * Tracé vectoriel universel du Carroyage UTM et Coordonnées en périphérie de carte
   * Conforme aux normes cartographiques officielles TOP 25 de l'IGN (1 km x 1 km)
   */
  static drawUtmGridVector(doc, bounds, mapX, mapY, mapW, mapH, options = {}) {
    if (!doc || !bounds || typeof MapManager === 'undefined') return;

    const minLat = bounds[0][0];
    const minLon = bounds[0][1];
    const maxLat = bounds[1][0];
    const maxLon = bounds[1][1];
    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;
    const isA3 = options.isA3 || false;
    const skipLeftTicks = !!options.skipLeftTicks;
    const skipRightTicks = !!options.skipRightTicks;
    const skipTopTicks = !!options.skipTopTicks;
    const skipBottomTicks = !!options.skipBottomTicks;
    const minTickX = Number.isFinite(options.minTickX) ? options.minTickX : (mapX + 3);
    const maxTickX = Number.isFinite(options.maxTickX) ? options.maxTickX : (mapX + mapW - 3);

    const centerUtm = MapManager.latLonToUtm(centerLat, centerLon);
    const zone = centerUtm.zone;

    const utmSW = MapManager.latLonToUtm(minLat, minLon);
    const utmNE = MapManager.latLonToUtm(maxLat, maxLon);
    const utmNW = MapManager.latLonToUtm(maxLat, minLon);
    const utmSE = MapManager.latLonToUtm(minLat, maxLon);

    const minE = Math.min(utmSW.easting, utmNE.easting, utmNW.easting, utmSE.easting);
    const maxE = Math.max(utmSW.easting, utmNE.easting, utmNW.easting, utmSE.easting);
    const minN = Math.min(utmSW.northing, utmNE.northing, utmNW.northing, utmSE.northing);
    const maxN = Math.max(utmSW.northing, utmNE.northing, utmNW.northing, utmSE.northing);

    const utmStep = 1000; // Carroyage 1 km x 1 km officiel TOP 25
    const startE = Math.floor(minE / utmStep) * utmStep;
    const endE = Math.ceil(maxE / utmStep) * utmStep;
    const startN = Math.floor(minN / utmStep) * utmStep;
    const endN = Math.ceil(maxN / utmStep) * utmStep;

    const lon2tileNorm = (lon) => (lon + 180) / 360;
    const lat2tileNorm = (lat) => (1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2;

    const minTx = lon2tileNorm(minLon);
    const maxTx = lon2tileNorm(maxLon);
    const minTy = lat2tileNorm(maxLat);
    const maxTy = lat2tileNorm(minLat);

    const latLonToPdfMm = (lat, lon) => {
      const tx = lon2tileNorm(lon);
      const ty = lat2tileNorm(lat);
      const xFrac = (tx - minTx) / (maxTx - minTx);
      const yFrac = (ty - minTy) / (maxTy - minTy);
      return {
        x: mapX + xFrac * mapW,
        y: mapY + yFrac * mapH
      };
    };

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA3 ? 7.5 : 6.0);

    // Lignes horizontales (Northing N) et graduations / valeurs sur les bords latéraux
    for (let n = startN; n <= endN; n += utmStep) {
      const nSteps = 10;
      const pts = [];
      for (let s = 0; s <= nSteps; s++) {
        const currE = minE + (s / nSteps) * (maxE - minE);
        const ll = MapManager.utmToLatLon(currE, n, zone, centerLat >= 0);
        pts.push(latLonToPdfMm(ll.lat, ll.lon));
      }

      // 1. Tracé de la ligne de carroyage bleue TOP 25
      doc.setDrawColor(2, 132, 199); // Bleu Cyan TOP 25
      doc.setLineWidth(0.18);
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const x1 = Math.max(mapX, Math.min(mapX + mapW, p1.x));
        const y1 = Math.max(mapY, Math.min(mapY + mapH, p1.y));
        const x2 = Math.max(mapX, Math.min(mapX + mapW, p2.x));
        const y2 = Math.max(mapY, Math.min(mapY + mapH, p2.y));
        doc.line(x1, y1, x2, y2);
      }

      // 2. Graduations et Valeurs sur les BORDS LATÉRAUX (Gauche et Droite)
      const kmN = Math.round(n / 1000);
      const leftLl = MapManager.utmToLatLon(minE, n, zone, centerLat >= 0);
      const leftPt = latLonToPdfMm(leftLl.lat, leftLl.lon);
      const rightLl = MapManager.utmToLatLon(maxE, n, zone, centerLat >= 0);
      const rightPt = latLonToPdfMm(rightLl.lat, rightLl.lon);

      // Bord latéral gauche
      if (!skipLeftTicks && leftPt.y >= mapY + 2 && leftPt.y <= mapY + mapH - 2) {
        doc.setDrawColor(2, 132, 199);
        doc.setLineWidth(0.4);
        doc.line(mapX - 2.5, leftPt.y, mapX, leftPt.y); // Tick vers l'extérieur

        doc.setTextColor(2, 132, 199);
        doc.text(String(kmN), mapX - 3.0, leftPt.y + 0.8, { align: 'right' });
      }

      // Bord latéral droit
      if (!skipRightTicks && rightPt.y >= mapY + 2 && rightPt.y <= mapY + mapH - 2) {
        doc.setDrawColor(2, 132, 199);
        doc.setLineWidth(0.4);
        doc.line(mapX + mapW, rightPt.y, mapX + mapW + 2.5, rightPt.y); // Tick vers l'extérieur

        doc.setTextColor(2, 132, 199);
        doc.text(String(kmN), mapX + mapW + 3.0, rightPt.y + 0.8, { align: 'left' });
      }
    }

    // Lignes verticales (Easting E) et graduations / valeurs sur les bords Haut et Bas
    for (let e = startE; e <= endE; e += utmStep) {
      const nSteps = 10;
      const pts = [];
      for (let s = 0; s <= nSteps; s++) {
        const currN = minN + (s / nSteps) * (maxN - minN);
        const ll = MapManager.utmToLatLon(e, currN, zone, centerLat >= 0);
        pts.push(latLonToPdfMm(ll.lat, ll.lon));
      }

      doc.setDrawColor(2, 132, 199);
      doc.setLineWidth(0.18);
      for (let i = 0; i < pts.length - 1; i++) {
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const x1 = Math.max(mapX, Math.min(mapX + mapW, p1.x));
        const y1 = Math.max(mapY, Math.min(mapY + mapH, p1.y));
        const x2 = Math.max(mapX, Math.min(mapX + mapW, p2.x));
        const y2 = Math.max(mapY, Math.min(mapY + mapH, p2.y));
        doc.line(x1, y1, x2, y2);
      }

      const kmE = Math.round(e / 1000);
      const topLl = MapManager.utmToLatLon(e, maxN, zone, centerLat >= 0);
      const topPt = latLonToPdfMm(topLl.lat, topLl.lon);
      const botLl = MapManager.utmToLatLon(e, minN, zone, centerLat >= 0);
      const botPt = latLonToPdfMm(botLl.lat, botLl.lon);

      // Bord supérieur
      if (!skipTopTicks && topPt.x >= minTickX && topPt.x <= maxTickX) {
        doc.setDrawColor(2, 132, 199);
        doc.setLineWidth(0.4);
        doc.line(topPt.x, mapY - 2.5, topPt.x, mapY);

        doc.setTextColor(2, 132, 199);
        doc.text(String(kmE), topPt.x, mapY - 3.0, { align: 'center' });
      }

      // Bord inférieur
      if (!skipBottomTicks && botPt.x >= minTickX && botPt.x <= maxTickX) {
        doc.setDrawColor(2, 132, 199);
        doc.setLineWidth(0.4);
        doc.line(botPt.x, mapY + mapH, botPt.x, mapY + mapH + 2.5);

        doc.setTextColor(2, 132, 199);
        doc.text(String(kmE), botPt.x, mapY + mapH + 4.5, { align: 'center' });
      }
    }
  }

  /**
   * Découpe un sous-rectangle exact d'un canvas source vers un JPEG haute qualité
   */
  static _sliceCanvasToJpeg(srcCanvas, sx, sy, sw, sh) {
    const tmp = document.createElement('canvas');
    tmp.width = Math.max(1, Math.round(sw));
    tmp.height = Math.max(1, Math.round(sh));
    const tCtx = tmp.getContext('2d');
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = 'high';
    tCtx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, tmp.width, tmp.height);
    const data = tmp.toDataURL('image/jpeg', 0.95);
    tmp.width = 0;
    tmp.height = 0;
    return data;
  }

  /**
   * Calcule les sous-bornes exactes [minLat, minLon] / [maxLat, maxLon] en projection Web Mercator
   */
  static _computeMercatorSubBounds(bounds, fracX0, fracX1, fracY0, fracY1) {
    const minLat = bounds[0][0];
    const minLon = bounds[0][1];
    const maxLat = bounds[1][0];
    const maxLon = bounds[1][1];
    const lon2n = (lon) => (lon + 180) / 360;
    const lat2n = (lat) => (1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2;
    const n2lon = (x) => x * 360 - 180;
    const n2lat = (y) => (180 / Math.PI) * Math.atan(0.5 * (Math.exp(Math.PI - 2 * Math.PI * y) - Math.exp(-(Math.PI - 2 * Math.PI * y))));

    const tx0 = lon2n(minLon);
    const tx1 = lon2n(maxLon);
    const ty0 = lat2n(maxLat);
    const ty1 = lat2n(minLat);

    const sMinLon = n2lon(tx0 + fracX0 * (tx1 - tx0));
    const sMaxLon = n2lon(tx0 + fracX1 * (tx1 - tx0));
    const sMaxLat = n2lat(ty0 + fracY0 * (ty1 - ty0));
    const sMinLat = n2lat(ty0 + fracY1 * (ty1 - ty0));
    return [[sMinLat, sMinLon], [sMaxLat, sMaxLon]];
  }

  /**
   * Trace uniquement 2 petites croix (+) de calage en marge extérieure sur l'axe exact du recouvrement de 2 cm
   * (zéro trait ni inscription sur la carte ni dans la zone de collage)
   */
  static _drawOverlapGuides(doc, { isHorizontalSplit, pageIdx, mapX, mapY, mapW, mapH, pageWidth, pageHeight, overlapMm = 20 }) {
    doc.saveGraphicsState && doc.saveGraphicsState();
    const drawCross = (cx, cy) => {
      doc.setDrawColor(220, 38, 38);
      doc.setLineWidth(0.35);
      doc.line(cx - 1.8, cy, cx + 1.8, cy);
      doc.line(cx, cy - 1.8, cx, cy + 1.8);
    };

    if (isHorizontalSplit) {
      const seamX = pageIdx === 0 ? (mapX + mapW - overlapMm) : (mapX + overlapMm);
      drawCross(seamX, mapY - 7.0);
      drawCross(seamX, mapY + mapH + 7.2);
    } else {
      const seamY = pageIdx === 0 ? (mapY + mapH - overlapMm) : (mapY + overlapMm);
      const cxL = Math.max(3.5, mapX - 11.8);
      const cxR = Math.min(pageWidth - 3.5, mapX + mapW + 11.8);
      drawCross(cxL, seamY);
      drawCross(cxR, seamY);
    }

    if (doc.setLineDashPattern) doc.setLineDashPattern([], 0);
    doc.restoreGraphicsState && doc.restoreGraphicsState();
  }

  /**
   * Trace le cartouche d'échelle vraie et coordonnées coin sur une feuille A4 issue du découpage A3 sur 2xA4
   */
  static _drawTiledSheetExtras(doc, {
    pageWidth, pageHeight, isHorizontalSplit, pageIdx,
    mapX, mapY, mapW, mapH, subBounds, finalScale,
    mapLayer, ignSheetInfo, showUtm, showCoords, centerLat, centerLon
  }) {
    const sMinLat = subBounds[0][0];
    const sMinLon = subBounds[0][1];
    const sMaxLat = subBounds[1][0];
    const sMaxLon = subBounds[1][1];

    if (showCoords) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(5.4);
      const corners = [
        { txt: `Lat ${sMaxLat.toFixed(4)}° • Lon ${sMinLon.toFixed(4)}°`, left: true, top: true },
        { txt: `Lat ${sMaxLat.toFixed(4)}° • Lon ${sMaxLon.toFixed(4)}°`, left: false, top: true },
        { txt: `Lat ${sMinLat.toFixed(4)}° • Lon ${sMinLon.toFixed(4)}°`, left: true, top: false },
        { txt: `Lat ${sMinLat.toFixed(4)}° • Lon ${sMaxLon.toFixed(4)}°`, left: false, top: false }
      ].filter(c => isHorizontalSplit ? (c.left === (pageIdx === 0)) : (c.top === (pageIdx === 0)));
      corners.forEach(c => {
        const w = doc.getTextWidth(c.txt) + 3;
        const bx = c.left ? (mapX + 1.5) : (mapX + mapW - w - 1.5);
        const by = c.top ? (mapY + 1.5) : (mapY + mapH - 5.5);
        doc.setFillColor(15, 23, 42);
        doc.roundedRect(bx, by, w, 4.0, 0.8, 0.8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.text(c.txt, bx + 1.5, by + 2.9);
      });
    }

    // Référence IGN TOP 25 verticale sur le bord droit extérieur de la Feuille 2/2 uniquement
    if (ignSheetInfo && ignSheetInfo.verticalText && pageIdx === 1) {
      const bandTop = !isHorizontalSplit ? Math.max(mapY + 6, 26) : (mapY + 6);
      const bandBot = mapY + mapH - 6;
      this._drawVerticalIgnText(doc, ignSheetInfo, pageWidth - 4.2, bandTop, bandBot, 5.2, [30, 41, 59]);
    }

    // Barre d'échelle vraie + carroyage UTM en pied de carte (sauf Feuille 1/2 NORD dont le bas est à ras bord)
    if (isHorizontalSplit || pageIdx === 1) {
      const xLeft = isHorizontalSplit ? (pageIdx === 0 ? 16 : 24) : 16;
      const xRight = isHorizontalSplit ? (pageIdx === 0 ? (pageWidth - 24) : (pageWidth - 16)) : (pageWidth - 16);
      const calibY = isHorizontalSplit ? Math.min(pageHeight - 11.5, mapY + mapH + 8.5) : Math.min(pageHeight - 13.0, mapY + mapH + 11.5);
      const calibX = xLeft;
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.65);
      doc.line(calibX, calibY, calibX + 10, calibY);
      doc.line(calibX, calibY - 2.2, calibX, calibY + 2.2);
      doc.line(calibX + 10, calibY - 2.2, calibX + 10, calibY + 2.2);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.4);
      doc.setTextColor(15, 23, 42);
      doc.text('1 cm', calibX + 5, calibY - 2.6, { align: 'center' });

      const metersPerCm = finalScale / 100;
      doc.setFontSize(5.8);
      doc.setTextColor(5, 150, 105);
      const cmInMetersText = '= ' + (metersPerCm >= 1000 ? (metersPerCm / 1000) + ' km' : metersPerCm + ' m');
      doc.text(cmInMetersText, calibX + 5, calibY + 3.8, { align: 'center' });

      const barX = calibX + 18;
      const barY = calibY - 1.3;
      const barH = 2.4;
      const cmSegments = isHorizontalSplit ? 3 : 4;
      for (let c = 0; c < cmSegments; c++) {
        const segX = barX + (c * 10);
        doc.setFillColor(c % 2 === 0 ? 15 : 255, c % 2 === 0 ? 23 : 255, c % 2 === 0 ? 42 : 255);
        doc.rect(segX, barY, 10, barH, 'F');
        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.2);
        doc.rect(segX, barY, 10, barH, 'S');
        const distM = c * metersPerCm;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(4.8);
        doc.setTextColor(71, 85, 105);
        doc.text(distM === 0 ? '0' : (distM >= 1000 ? (distM / 1000) + 'km' : distM + 'm'), segX, barY - 0.9, { align: 'center' });
      }
      const totalDistM = cmSegments * metersPerCm;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(4.8);
      doc.setTextColor(71, 85, 105);
      doc.text(totalDistM >= 1000 ? (totalDistM / 1000) + ' km' : totalDistM + ' m', barX + (cmSegments * 10), barY - 0.9, { align: 'center' });

      const infoX = barX + (cmSegments * 10) + 5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.0);
      doc.setTextColor(15, 23, 42);
      doc.text('ECHELLE VRAIE 1 : ' + this._fmtScaleInt(finalScale), infoX, calibY - 0.6);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.2);
      doc.setTextColor(71, 85, 105);
      doc.text('A3 sur 2xA4 (recouvrement 2 cm) • Imprimer a 100% sans bordure', infoX, calibY + 2.3);

      if (ignSheetInfo && ignSheetInfo.primary) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.0);
        doc.setTextColor(30, 41, 59);
        const refTxt = `TOP 25 n° ${ignSheetInfo.primary.label} (Ed. ${ignSheetInfo.primary.annee})`;
        doc.text(refTxt.length > 46 ? refTxt.substring(0, 44) + '...' : refTxt, infoX, calibY + 4.9);
      }

      if (showUtm && typeof MapManager !== 'undefined') {
        const cUtm = (typeof MapManager.latLonToUtm === 'function') ? MapManager.latLonToUtm(centerLat, centerLon) : null;
        const zoneStr = (cUtm && cUtm.zone) ? (cUtm.zone + (cUtm.band || '')) : '31T';
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.6);
        doc.setTextColor(2, 132, 199);
        doc.text(`UTM WGS84 ${zoneStr} (1 km)`, xRight, calibY - 0.3, { align: 'right' });
      }
    }
  }

  /**
   * Coeur de découpage et génération d'une carte A3 sur 2 feuilles A4 avec recouvrement exact de 2 cm (ras bord 0 mm sans découpage)
   */
  static async _renderA3SplitPages(doc, cfg) {
    const {
      isHorizontalSplit, sheetOrient,
      tileMaxW, tileMaxH, maxTotalW, maxTotalH, overlapMm,
      effMapW, effMapH, actualBounds, finalScale,
      pseudoHike, mapLayer, trackColor, renderOpts,
      ignSheetInfo, showUtm, showCoords,
      centerLat, centerLon, drawHeaderFn
    } = cfg;

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const pxW = Math.max(800, Math.round(effMapW * 7.5));
    const pxH = Math.max(800, Math.round(effMapH * 7.5));
    const fullResult = await this.renderStaticMap(
      pseudoHike, pxW, pxH, mapLayer, 1.0, trackColor,
      Object.assign({}, renderOpts, { showUtmGrid: false, fitExactBounds: true, returnCanvas: true, canvasBottomOffsetPx: 48, hideCanvasAttribution: true })
    );

    const srcCanvas = fullResult && fullResult.canvas;
    const halfW = isHorizontalSplit ? ((effMapW + overlapMm) / 2) : effMapW;
    const halfH = isHorizontalSplit ? effMapH : ((effMapH + overlapMm) / 2);

    for (let pageIdx = 0; pageIdx < 2; pageIdx++) {
      if (pageIdx === 1) {
        doc.addPage('a4', sheetOrient);
      }

      const halfLabel = pageIdx === 0
        ? (isHorizontalSplit ? 'FEUILLE 1/2 (OUEST)' : 'FEUILLE 1/2 (NORD)')
        : (isHorizontalSplit ? 'FEUILLE 2/2 (EST)' : 'FEUILLE 2/2 (SUD)');

      drawHeaderFn(pageIdx, halfLabel, pageWidth, pageHeight);

      let pMapX, pMapY, pMapW, pMapH, fracX0, fracX1, fracY0, fracY1;
      if (isHorizontalSplit) {
        pMapW = halfW;
        pMapH = effMapH;
        pMapY = 34 + (tileMaxH - effMapH) / 2;
        fracY0 = 0;
        fracY1 = 1;
        if (pageIdx === 0) {
          pMapX = pageWidth - halfW;
          fracX0 = 0;
          fracX1 = halfW / effMapW;
        } else {
          pMapX = 0;
          fracX0 = (effMapW - halfW) / effMapW;
          fracX1 = 1;
        }
      } else {
        pMapW = effMapW;
        pMapH = halfH;
        pMapX = 16 + (tileMaxW - effMapW) / 2;
        fracX0 = 0;
        fracX1 = 1;
        if (pageIdx === 0) {
          pMapY = pageHeight - halfH;
          fracY0 = 0;
          fracY1 = halfH / effMapH;
        } else {
          pMapY = 0;
          fracY0 = (effMapH - halfH) / effMapH;
          fracY1 = 1;
        }
      }

      if (srcCanvas) {
        const sx = fracX0 * srcCanvas.width;
        const sy = fracY0 * srcCanvas.height;
        const sw = Math.max(1, (fracX1 - fracX0) * srcCanvas.width);
        const sh = Math.max(1, (fracY1 - fracY0) * srcCanvas.height);
        const sliceJpg = this._sliceCanvasToJpeg(srcCanvas, sx, sy, sw, sh);
        doc.addImage(sliceJpg, 'JPEG', pMapX, pMapY, pMapW, pMapH, undefined, 'SLOW');
      }

      const subBounds = this._computeMercatorSubBounds(actualBounds, fracX0, fracX1, fracY0, fracY1);

      if (showUtm && typeof MapManager !== 'undefined') {
        this.drawUtmGridVector(doc, subBounds, pMapX, pMapY, pMapW, pMapH, {
          isA3: true,
          skipLeftTicks: isHorizontalSplit && pageIdx === 1,
          skipRightTicks: isHorizontalSplit && pageIdx === 0,
          skipTopTicks: !isHorizontalSplit && pageIdx === 1,
          skipBottomTicks: !isHorizontalSplit && pageIdx === 0,
          minTickX: (isHorizontalSplit && pageIdx === 1) ? (pMapX + 24) : (pMapX + 3),
          maxTickX: (isHorizontalSplit && pageIdx === 0) ? (pMapX + pMapW - 24) : (pMapX + pMapW - 3)
        });
      }

      // Cadre extérieur uniquement (pas de trait noir sur le bord de raccord pour un assemblage continu)
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.5);
      if (!(!isHorizontalSplit && pageIdx === 1)) {
        doc.line(pMapX, pMapY, pMapX + pMapW, pMapY);
      }
      if (!(!isHorizontalSplit && pageIdx === 0)) {
        doc.line(pMapX, pMapY + pMapH, pMapX + pMapW, pMapY + pMapH);
      }
      if (!(isHorizontalSplit && pageIdx === 1)) {
        doc.line(pMapX, pMapY, pMapX, pMapY + pMapH);
      }
      if (!(isHorizontalSplit && pageIdx === 0)) {
        doc.line(pMapX + pMapW, pMapY, pMapX + pMapW, pMapY + pMapH);
      }

      this._drawOverlapGuides(doc, {
        isHorizontalSplit, pageIdx,
        mapX: pMapX, mapY: pMapY, mapW: pMapW, mapH: pMapH,
        pageWidth, pageHeight,
        overlapMm
      });

      this._drawTiledSheetExtras(doc, {
        pageWidth, pageHeight, isHorizontalSplit, pageIdx,
        mapX: pMapX, mapY: pMapY, mapW: pMapW, mapH: pMapH,
        subBounds, finalScale, mapLayer, ignSheetInfo,
        showUtm, showCoords, centerLat, centerLon
      });
    }

    if (srcCanvas) {
      srcCanvas.width = 0;
      srcCanvas.height = 0;
    }
  }

  /**
   * Export Fiche Randonnée en A3 découpé sur 2 feuilles A4 (recouvrement 2 cm) + 3e feuille optionnelle (Profil / Notes)
   */
  static async _exportFicheA3On2xA4(hike, options = {}) {
    const { jsPDF } = window.jspdf;
    const orientation = (options.orientation || 'landscape').toLowerCase();
    const isHorizontalSplit = (orientation === 'landscape');
    const sheetOrient = isHorizontalSplit ? 'portrait' : 'landscape';
    const mapLayer = options.mapLayer || 'igntop25';
    const includeProfile = options.includeProfile === true;
    const includeNotes = options.includeNotes !== false;
    const showUtm = options.showUtmGrid !== false;
    const trackFraming = options.trackFraming || 'standard';
    const corridorRadiusM = parseInt(options.corridorRadiusM, 10) || 350;

    const doc = new jsPDF({
      orientation: sheetOrient,
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const overlapMm = 20;
    const tileMaxW = isHorizontalSplit ? 194 : 265;
    const tileMaxH = isHorizontalSplit ? 241 : 178;
    const maxTotalW = isHorizontalSplit ? 368 : 265;
    const maxTotalH = isHorizontalSplit ? 241 : 336;

    // Déterminer l'emprise centrée sur la trace
    let pts = hike.points || [];
    if (pts.length === 0 && hike.rawGpx && typeof GPXParser !== 'undefined') {
      try {
        const parsed = GPXParser.parse(hike.rawGpx, hike.filename || 'trace.gpx');
        pts = parsed.points || [];
      } catch (e) {}
    }
    let bounds = hike.bounds;
    if ((!bounds || !bounds[0] || !bounds[1]) && pts.length > 0) {
      let minLa = 90, maxLa = -90, minLo = 180, maxLo = -180;
      for (const p of pts) {
        if (p.lat < minLa) minLa = p.lat;
        if (p.lat > maxLa) maxLa = p.lat;
        if (p.lon < minLo) minLo = p.lon;
        if (p.lon > maxLo) maxLo = p.lon;
      }
      bounds = [[minLa, minLo], [maxLa, maxLo]];
    }
    if (!bounds || !bounds[0] || !bounds[1]) {
      const sp = hike.startPoint || { lat: 43.1189, lon: 5.8033 };
      bounds = [[sp.lat - 0.015, sp.lon - 0.015], [sp.lat + 0.015, sp.lon + 0.015]];
    }

    let centerLat = (bounds[0][0] + bounds[1][0]) / 2;
    let centerLon = (bounds[0][1] + bounds[1][1]) / 2;
    const metersPerLat = 111139;
    const metersPerLon = 111139 * Math.cos((centerLat * Math.PI) / 180);

    const rawSpanLat = Math.max(0.004, Math.abs(bounds[1][0] - bounds[0][0]) * 1.16);
    const rawSpanLon = Math.max(0.005, Math.abs(bounds[1][1] - bounds[0][1]) * 1.16);
    const rawMetersY = rawSpanLat * metersPerLat;
    const rawMetersX = rawSpanLon * metersPerLon;

    const reqScaleMPerMm = Math.max(rawMetersX / maxTotalW, rawMetersY / maxTotalH);
    const targetGroundW = reqScaleMPerMm * maxTotalW;
    const targetGroundH = reqScaleMPerMm * maxTotalH;

    const dLatHalf = (targetGroundH / metersPerLat) / 2;
    const dLonHalf = (targetGroundW / metersPerLon) / 2;
    let effMapW = maxTotalW;
    let effMapH = maxTotalH;
    let actualBounds = [
      [centerLat - dLatHalf, centerLon - dLonHalf],
      [centerLat + dLatHalf, centerLon + dLonHalf]
    ];
    let finalScale = Math.max(1000, Math.round((targetGroundH / (maxTotalH / 1000)) / 100) * 100);

    if ((trackFraming === 'tight' || trackFraming === 'corridor') && (pts.length > 0 || (hike.tracks && hike.tracks.length > 0))) {
      const tight = this._computeTightTrackBox(
        { points: pts, tracks: hike.tracks, rawGpx: hike.rawGpx },
        maxTotalW, maxTotalH, trackFraming, corridorRadiusM,
        { minW: isHorizontalSplit ? 80 : 60, minH: isHorizontalSplit ? 60 : 80 }
      );
      if (tight) {
        effMapW = tight.boxW;
        effMapH = tight.boxH;
        actualBounds = tight.bounds;
        finalScale = tight.finalScale;
        centerLat = tight.centerLat;
        centerLon = tight.centerLon;
      }
    }

    const isInsideFrance = (centerLat >= 41.0 && centerLat <= 51.5 && centerLon >= -5.5 && centerLon <= 10.0);
    const layerNames = {
      igntop25: isInsideFrance ? 'IGN TOP 25' : 'OpenTopoMap',
      ign: isInsideFrance ? 'IGN TOP 25' : 'OpenTopoMap',
      ignplan: isInsideFrance ? 'Plan IGN v2' : 'OpenTopoMap',
      grmap: 'Carte des GR',
      satellite: 'Satellite HD'
    };
    const shortLayer = layerNames[mapLayer] || mapLayer.toUpperCase();
    const ignSheetInfo = (mapLayer === 'igntop25' || mapLayer === 'ign') ? this.getIgnSheetInfoForBounds(actualBounds) : null;

    const ibpVal = (typeof hike.ibp === 'number') ? hike.ibp : ((typeof GPXParser !== 'undefined') ? GPXParser.calculateIBP(hike) : 50);
    const ibpInfo = (typeof GPXParser !== 'undefined') ? GPXParser.getIBPLevel(ibpVal) : { level: 3 };
    const startPt = hike.startPoint || (pts[0] ? { lat: pts[0].lat, lon: pts[0].lon } : { lat: centerLat, lon: centerLon });
    const pseudoHike = Object.assign({}, hike, { bounds: actualBounds, points: pts, startPoint: startPt });

    await this._renderA3SplitPages(doc, {
      isHorizontalSplit,
      sheetOrient,
      tileMaxW,
      tileMaxH,
      maxTotalW,
      maxTotalH,
      overlapMm,
      effMapW,
      effMapH,
      actualBounds,
      finalScale,
      pseudoHike,
      mapLayer,
      trackColor: options.trackColor || '#1d4ed8',
      renderOpts: options,
      ignSheetInfo,
      showUtm,
      showCoords: true,
      centerLat,
      centerLon,
      drawHeaderFn: (pageIdx, halfLabel, pW) => {
        if (!isHorizontalSplit && pageIdx === 1) {
          return;
        }
        const xStart = !isHorizontalSplit ? 16 : (pageIdx === 0 ? 16 : 24);
        const xEnd = !isHorizontalSplit ? (pW - 16) : (pageIdx === 0 ? (pW - 24) : (pW - 16));
        const cw = xEnd - xStart;
        const bH = isHorizontalSplit ? 10 : 8.5;
        doc.setFillColor(15, 23, 42);
        doc.rect(xStart, 8, cw, bH, 'F');

        try {
          const logoImg = document.getElementById('app-logo-white') || document.getElementById('app-logo');
          if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
            const asp = logoImg.naturalWidth / logoImg.naturalHeight;
            const lh = bH - 2.5;
            doc.addImage(logoImg, 'PNG', xStart + 2.5, 9.25, Math.min(lh * asp, 38), lh);
          }
        } catch (e) {}

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isHorizontalSplit ? 8.8 : 8.2);
        doc.text(`FICHE RANDONNEE A3 SUR 2xA4 — ${halfLabel}`, xEnd - 3, 8 + bH * 0.45, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.4);
        doc.setTextColor(203, 213, 225);
        doc.text(`${shortLayer} • Echelle 1:${this._fmtScaleInt(finalScale)} • Recouvrement 2 cm • Sans bordure`, xEnd - 3, 8 + bH * 0.82, { align: 'right' });

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isHorizontalSplit ? 10 : 9);
        const tStr = doc.splitTextToSize(hike.name || 'Randonnee', cw)[0];
        doc.text(tStr, xStart, 8 + bH + 4.2);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(71, 85, 105);
        const metaLine = `${hike.distanceKm || '?'} km • D+ ${hike.elevationGain || 0} m • IBP ${ibpVal} (Niv. ${ibpInfo.level}) • Alt ${hike.minElevation || '-'}m/${hike.maxElevation || '-'}m • Depart ${startPt.lat.toFixed(4)}°, ${startPt.lon.toFixed(4)}°`;
        doc.text(doc.splitTextToSize(metaLine, cw)[0], xStart, 8 + bH + 7.6);
      }
    });

    // Page 3 optionnelle : Profil altimétrique et/ou Notes
    const hasCustomNotes = includeNotes && !!(hike.notes && hike.notes.trim().length > 0);
    if (includeProfile || hasCustomNotes) {
      doc.addPage('a4', 'portrait');
      const pW = doc.internal.pageSize.getWidth();
      const pH = doc.internal.pageSize.getHeight();
      const m = 14;
      const cw = pW - m * 2;
      let y = 14;

      doc.setFillColor(15, 23, 42);
      doc.rect(m, y, cw, 16, 'F');
      try {
        const logoImg = document.getElementById('app-logo-white') || document.getElementById('app-logo');
        if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
          const asp = logoImg.naturalWidth / logoImg.naturalHeight;
          doc.addImage(logoImg, 'PNG', m + 3, y + 2.5, Math.min(11 * asp, 50), 11);
        }
      } catch (e) {}
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('PROFIL ALTIMETRIQUE & INFOS PRATIQUES', pW - m - 4, y + 7.2, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(203, 213, 225);
      doc.text('Annexe Feuille 3/3 — Accompagnement carte A3 sur 2xA4', pW - m - 4, y + 12.6, { align: 'right' });
      y += 22;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      const tLines = doc.splitTextToSize(hike.name || 'Randonnee', cw);
      doc.text(tLines, m, y);
      y += tLines.length * 5.5 + 4;

      const metrics = [
        { label: 'DISTANCE', val: `${hike.distanceKm} km` },
        { label: 'DENIVELE D+', val: `+${hike.elevationGain} m` },
        { label: 'IBP INDEX', val: `${ibpVal} (Niv. ${ibpInfo.level})` },
        { label: 'ALTITUDE', val: `${hike.minElevation}m / ${hike.maxElevation}m` },
        { label: 'DUREE EST.', val: hike.estimatedDuration || '3h30' }
      ];
      const boxW = (cw - 8) / 5;
      metrics.forEach((mt, idx) => {
        const bx = m + idx * (boxW + 2);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(bx, y, boxW, 16, 2, 2, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(mt.label, bx + boxW / 2, y + 6, { align: 'center' });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(mt.val, bx + boxW / 2, y + 13, { align: 'center' });
      });
      y += 22;

      if (includeProfile) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text(`PROFIL ALTIMETRIQUE (${hike.distanceKm || '?'} km • D+ ${hike.elevationGain || 0} m)`, m, y);
        y += 4;
        const profH = 92;
        try {
          const profImg = ElevationProfile.renderStaticChart(hike, 1200, 440);
          if (profImg) {
            doc.addImage(profImg, 'PNG', m, y, cw, profH);
            doc.setDrawColor(203, 213, 225);
            doc.rect(m, y, cw, profH);
            y += profH + 8;
          }
        } catch (err) {
          console.warn('Erreur profil page 3 :', err);
        }
      }

      if (includeNotes) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(15, 23, 42);
        doc.text('NOTES LIBRES & CONSEILS PRATIQUES', m, y);
        y += 4;
        const notesH = Math.max(30, pH - y - 18);
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(m, y, cw, notesH, 2, 2, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(51, 65, 85);
        const notesText = (hike.notes && hike.notes.trim().length > 0)
          ? hike.notes
          : "Aucune note particuliere pour cette randonnee. Pensez a emporter de l'eau en quantite suffisante, de bonnes chaussures de marche et a verifier la meteo avant le depart.";
        doc.text(doc.splitTextToSize(notesText, cw - 8), m + 4, y + 6);
      }
    }

    const totalPages = doc.internal.getNumberOfPages();
    const todayStr = new Date().toLocaleDateString('fr-FR');
    for (let p = 1; p <= totalPages; p++) {
      if (!isHorizontalSplit && p === 1) continue;
      doc.setPage(p);
      const pw = doc.internal.pageSize.getWidth();
      const ph = doc.internal.pageSize.getHeight();
      let fLeft = 14;
      let fRight = pw - 14;
      if (p <= 2) {
        if (!isHorizontalSplit) {
          fLeft = 16;
          fRight = pw - 16;
        } else if (p === 1) {
          fLeft = 16;
          fRight = pw - 24;
        } else {
          fLeft = 24;
          fRight = pw - 16;
        }
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.0);
      doc.setTextColor(148, 163, 184);
      const rightTxt = `Genere le ${todayStr} • A3 sur 2xA4 (${isHorizontalSplit ? 'Paysage' : 'Portrait'})`;
      const maxLeftW = Math.max(40, (fRight - fLeft) - doc.getTextWidth(rightTxt) - 6);
      let leftTxt = `RandoFinder - ${hike.name || 'Randonnee'} | Page ${p}/${totalPages}`;
      while (doc.getTextWidth(leftTxt) > maxLeftW && leftTxt.length > 12) {
        leftTxt = leftTxt.slice(0, -4).trimEnd() + '...';
      }
      doc.text(leftTxt, fLeft, ph - 4.5);
      doc.text(rightTxt, fRight, ph - 4.5, { align: 'right' });
    }

    const safeName = (hike.name || 'Fiche_Randonnee').replace(/[\\/:*?"<>|]/g, '_');
    doc.save(`Fiche_${safeName}_A3_2xA4_${isHorizontalSplit ? 'Paysage' : 'Portrait'}.pdf`);
  }

  /**
   * Export Extrait de carte ("Imprimer une zone") en A3 sur 2 feuilles A4 avec recouvrement de 2 cm
   */
  static async _exportMapAreaA3On2xA4(bounds, options = {}) {
    const { jsPDF } = window.jspdf;
    const orientation = (options.orientation || 'landscape').toLowerCase();
    const isHorizontalSplit = (orientation === 'landscape');
    const sheetOrient = isHorizontalSplit ? 'portrait' : 'landscape';
    const mapLayer = options.mapLayer || 'igntop25';
    const title = options.title || 'Extrait de Carte';
    const showCoords = options.showCoords !== false;
    const showUtm = options.showUtmGrid !== false;
    const scaleMode = options.scaleMode || 'custom';
    const userScaleDenom = parseInt(options.scaleDenom, 10) || 25000;
    const trackFraming = options.trackFraming || 'standard';
    const corridorRadiusM = parseInt(options.corridorRadiusM, 10) || 350;

    const doc = new jsPDF({
      orientation: sheetOrient,
      unit: 'mm',
      format: 'a4',
      compress: true
    });

    const overlapMm = 20;
    const tileMaxW = isHorizontalSplit ? 194 : 265;
    const tileMaxH = isHorizontalSplit ? 241 : 178;
    const maxTotalW = isHorizontalSplit ? 368 : 265;
    const maxTotalH = isHorizontalSplit ? 241 : 336;

    const pseudoHike = this._buildAreaPseudoHike(bounds, options);
    const hasTrackPts = this._extractTrackPoints(pseudoHike).length > 0;

    let minLat = bounds[0][0];
    let minLon = bounds[0][1];
    let maxLat = bounds[1][0];
    let maxLon = bounds[1][1];
    let origCenterLat = (minLat + maxLat) / 2;
    let origCenterLon = (minLon + maxLon) / 2;
    const metersPerLat = 111139;
    const metersPerLon = 111139 * Math.cos((origCenterLat * Math.PI) / 180);

    let effMapW = maxTotalW;
    let effMapH = maxTotalH;
    let finalScale = userScaleDenom;
    let actualBounds;

    if (hasTrackPts && (trackFraming === 'tight' || trackFraming === 'corridor')) {
      const tight = this._computeTightTrackBox(
        pseudoHike, maxTotalW, maxTotalH, trackFraming, corridorRadiusM,
        {
          minW: isHorizontalSplit ? 80 : 60,
          minH: isHorizontalSplit ? 60 : 80,
          fixedScale: (scaleMode === 'custom' && userScaleDenom > 0) ? userScaleDenom : 0
        }
      );
      if (tight) {
        effMapW = tight.boxW;
        effMapH = tight.boxH;
        actualBounds = tight.bounds;
        finalScale = tight.finalScale;
        minLat = actualBounds[0][0];
        minLon = actualBounds[0][1];
        maxLat = actualBounds[1][0];
        maxLon = actualBounds[1][1];
        origCenterLat = tight.centerLat;
        origCenterLon = tight.centerLon;
      }
    }

    if (!actualBounds) {
      if (scaleMode === 'custom' && userScaleDenom > 0) {
        finalScale = userScaleDenom;
        const groundW_m = (maxTotalW / 1000) * finalScale;
        const groundH_m = (maxTotalH / 1000) * finalScale;
        const dLat = groundH_m / metersPerLat;
        const dLon = groundW_m / metersPerLon;
        minLat = origCenterLat - dLat / 2;
        maxLat = origCenterLat + dLat / 2;
        minLon = origCenterLon - dLon / 2;
        maxLon = origCenterLon + dLon / 2;
        actualBounds = [[minLat, minLon], [maxLat, maxLon]];
      } else {
        const origMetersY = Math.max(1, Math.abs(maxLat - minLat) * metersPerLat);
        const origMetersX = Math.max(1, Math.abs(maxLon - minLon) * metersPerLon);
        const aspectSel = origMetersX / origMetersY;
        const aspectMax = maxTotalW / maxTotalH;

        if (aspectSel >= aspectMax) {
          effMapW = maxTotalW;
          effMapH = Math.max(60, Math.round((effMapW / aspectSel) * 10) / 10);
        } else {
          effMapH = maxTotalH;
          effMapW = Math.max(60, Math.round((effMapH * aspectSel) * 10) / 10);
        }

        const targetGroundX = Math.max(origMetersX, origMetersY * (effMapW / effMapH));
        const targetGroundY = targetGroundX * (effMapH / effMapW);
        const dLat = targetGroundY / metersPerLat;
        const dLon = targetGroundX / metersPerLon;
        minLat = origCenterLat - dLat / 2;
        maxLat = origCenterLat + dLat / 2;
        minLon = origCenterLon - dLon / 2;
        maxLon = origCenterLon + dLon / 2;
        actualBounds = [[minLat, minLon], [maxLat, maxLon]];
        finalScale = Math.round((targetGroundY / (effMapH / 1000)) / 100) * 100;
      }
    }

    pseudoHike.bounds = actualBounds;
    const ignSheetInfo = (mapLayer === 'igntop25' || mapLayer === 'ign') ? this.getIgnSheetInfoForBounds(actualBounds) : null;

    const dKmW = Math.abs(maxLon - minLon) * 111.139 * Math.cos((origCenterLat * Math.PI) / 180);
    const dKmH = Math.abs(maxLat - minLat) * 111.139;
    const today = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const renderOpts = Object.assign({}, options, {
      bearings: options.bearings || ((typeof window !== 'undefined' && window.MapManagerInstance) ? window.MapManagerInstance.bearingMeasurements : [])
    });

    await this._renderA3SplitPages(doc, {
      isHorizontalSplit,
      sheetOrient,
      tileMaxW,
      tileMaxH,
      maxTotalW,
      maxTotalH,
      overlapMm,
      effMapW,
      effMapH,
      actualBounds,
      finalScale,
      pseudoHike,
      mapLayer,
      trackColor: options.trackColor || '#1d4ed8',
      renderOpts,
      ignSheetInfo,
      showUtm,
      showCoords,
      centerLat: origCenterLat,
      centerLon: origCenterLon,
      drawHeaderFn: (pageIdx, halfLabel, pW) => {
        if (!isHorizontalSplit && pageIdx === 1) {
          return;
        }
        const xStart = !isHorizontalSplit ? 16 : (pageIdx === 0 ? 16 : 24);
        const xEnd = !isHorizontalSplit ? (pW - 16) : (pageIdx === 0 ? (pW - 24) : (pW - 16));
        const cw = xEnd - xStart;
        const bH = isHorizontalSplit ? 10 : 8.5;
        doc.setFillColor(15, 23, 42);
        doc.rect(xStart, 8, cw, bH, 'F');

        try {
          const logoImg = document.getElementById('app-logo-white') || document.getElementById('app-logo');
          if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
            const asp = logoImg.naturalWidth / logoImg.naturalHeight;
            const lh = bH - 2.5;
            doc.addImage(logoImg, 'PNG', xStart + 2.5, 9.25, Math.min(lh * asp, 38), lh);
          }
        } catch (e) {}

        doc.setTextColor(255, 255, 255);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isHorizontalSplit ? 8.8 : 8.2);
        doc.text(`EXTRAIT A3 SUR 2xA4 — ${halfLabel}`, xEnd - 3, 8 + bH * 0.45, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.setTextColor(203, 213, 225);
        doc.text(`Echelle ~ 1:${this._fmtScaleInt(finalScale)} • Recouvrement 2 cm • Sans bordure • Edite le ${today}`, xEnd - 3, 8 + bH * 0.82, { align: 'right' });

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isHorizontalSplit ? 10 : 9);
        const tStr = doc.splitTextToSize(title, cw)[0];
        doc.text(tStr, xStart, 8 + bH + 4.2);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        const subAreaLine = `Zone totale A3 : ${dKmW.toFixed(1)} km × ${dKmH.toFixed(1)} km • Centre ${origCenterLat.toFixed(4)}°, ${origCenterLon.toFixed(4)}° • Imprimer a 100% sans bordure`;
        doc.text(doc.splitTextToSize(subAreaLine, cw)[0], xStart, 8 + bH + 7.6);
      }
    });

    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      if (!isHorizontalSplit && p === 1) continue;
      doc.setPage(p);
      const pw = doc.internal.pageSize.getWidth();
      const ph = doc.internal.pageSize.getHeight();
      let fLeft = 14;
      let fRight = pw - 14;
      if (p <= 2) {
        if (!isHorizontalSplit) {
          fLeft = 16;
          fRight = pw - 16;
        } else if (p === 1) {
          fLeft = 16;
          fRight = pw - 24;
        } else {
          fLeft = 24;
          fRight = pw - 16;
        }
      }
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.0);
      doc.setTextColor(148, 163, 184);
      const rightTxt = `A3 sur 2xA4 (${isHorizontalSplit ? 'Paysage' : 'Portrait'}) • Recouvrement 2 cm`;
      const maxLeftW = Math.max(40, (fRight - fLeft) - doc.getTextWidth(rightTxt) - 6);
      let leftTxt = `${title} | Page ${p}/${totalPages}`;
      while (doc.getTextWidth(leftTxt) > maxLeftW && leftTxt.length > 10) {
        leftTxt = leftTxt.slice(0, -4).trimEnd() + '...';
      }
      doc.text(leftTxt, fLeft, ph - 4.5);
      doc.text(rightTxt, fRight, ph - 4.5, { align: 'right' });
    }

    const safeTitle = (title || 'carte_extrait').replace(/[\\/:*?"<>|]/g, '_').substring(0, 40);
    doc.save(`${safeTitle}_1-${finalScale}_A3_2xA4.pdf`);
  }

static async exportFichePDF(hike, options = {}) {
    const { jsPDF } = window.jspdf;
    const rawFormat = (options.format || 'a4').toLowerCase(); // 'a4', 'a3', or 'a3_2xa4'
    const includeMap = options.includeMap !== false;
    if (rawFormat === 'a3_2xa4') {
      if (includeMap) {
        return await this._exportFicheA3On2xA4(hike, options);
      }
      options = Object.assign({}, options, { format: 'a4', orientation: 'portrait' });
    }
    const format = (options.format || 'a4').toLowerCase();
    const orientation = (options.orientation || 'portrait').toLowerCase(); // 'portrait' or 'landscape'
    const mapLayer = options.mapLayer || 'igntop25';
    const includeProfile = options.includeProfile !== false;
    const includeNotes = options.includeNotes !== false;
    const layoutStyle = options.layoutStyle || 'overlay'; // 'overlay' or 'columns'
    const trackFraming = options.trackFraming || 'standard';
    const corridorRadiusM = parseInt(options.corridorRadiusM, 10) || 350;
    const isMinimalFraming = (trackFraming === 'tight' || trackFraming === 'corridor');

    const doc = new jsPDF({
      orientation: orientation,
      unit: 'mm',
      format: format
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const isA3 = format === 'a3';
    const isLandscape = orientation === 'landscape';
    const margin = isA3 ? 18 : 12;
    const contentWidth = pageWidth - (margin * 2);

    let currentY = margin;

    // Détection si la randonnée est en France métropolitaine / Corse
    const isInsideFrance = (hike.startPoint && hike.startPoint.lat >= 41.0 && hike.startPoint.lat <= 51.5 && hike.startPoint.lon >= -5.5 && hike.startPoint.lon <= 10.0);
    const layerLabels = {
      'igntop25': isInsideFrance ? "FOND OFFICIEL IGN TOP 25 (CARTE PAPIER)" : "FOND OPENTOPOMAP (RELIEF MONDIAL)",
      'ign': isInsideFrance ? "FOND OFFICIEL IGN TOP 25 (CARTE PAPIER)" : "FOND OPENTOPOMAP (RELIEF MONDIAL)",
      'ignplan': isInsideFrance ? "FOND OFFICIEL PLAN IGN (NUMÉRIQUE V2)" : "FOND OPENTOPOMAP (RELIEF MONDIAL)",
      'grmap': "CARTE DES GR® & SENTIERS BALISÉS (FOND ÉPURÉ)",
      'igngermany': "CARTE ALLEMAGNE OFFICIELLE (BASEMAP.DE TOPO)",
      'ignaustria': "CARTE AUTRICHE (TOPOGRAPHIE & SENTIERS ÖAV)",
      'ignbelgium': "CARTE BELGIQUE OFFICIELLE (IGN BELGIQUE CARTOWEB 1:25 000)",
      'ignspain': "CARTE ESPAGNE OFFICIELLE (IGN ESPAÑA MTN 1:25 000)",
      'ignitaly': "CARTE ITALIE (TOPOGRAPHIE & SENTIERS CAI)",
      'ignluxembourg': "CARTE LUXEMBOURG OFFICIELLE (ACT TOPO 1:20 000)",
      'ignnorway': "CARTE NORVÈGE OFFICIELLE (KARTVERKET TOPO)",
      'swisstopo': "CARTE SUISSE OFFICIELLE (SWISSTOPO 1:25 000)",
      'opentopo': "FOND OPENTOPOMAP (RELIEF MONDIAL)",
      'osmfr': "FOND OPENSTREETMAP FRANCE (SENTIERS)",
      'satellite': "FOND SATELLITE HAUTE DÉFINITION (IGN / ESRI)"
    };
    const layerLabel = layerLabels[mapLayer] || "FOND TOPOGRAPHIQUE";

    if (isLandscape) {
      // =========================================================================
      // DISPOSITION PAYSAGE (DASHBOARD 2 COLONNES HAUTE DÉFINITION)
      // =========================================================================

      // 1. Bandeau supérieur (Header Banner)
      const bannerH = isA3 ? 20 : 15;
      doc.setFillColor(15, 23, 42); // Slate 900
      doc.rect(margin, currentY, contentWidth, bannerH, 'F');

      // Club Logo or Text
      try {
        const logoImg = document.getElementById('app-logo-white') || document.getElementById('app-logo');
        if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
          const logoAspect = logoImg.naturalWidth / logoImg.naturalHeight;
          const logoH = bannerH - 4;
          const logoW = logoH * logoAspect;
          doc.addImage(logoImg, 'PNG', margin + 3, currentY + 2, Math.min(logoW, 60), logoH);
        }
      } catch (e) {}

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 14 : 11);
      doc.text("FICHE RANDONNÉE", pageWidth - margin - 5, currentY + (bannerH * 0.44), { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA3 ? 9 : 7.2);
      doc.setTextColor(203, 213, 225); // Slate 300
      doc.text("RandoFinder - JLDApps 2026", pageWidth - margin - 5, currentY + (bannerH * 0.80), { align: 'right' });

      currentY += bannerH + 3;

      // 2. Bandeau Titre & Badges Métriques
      const metricsW = isA3 ? 175 : 126;
      const titleW = contentWidth - metricsW - 6;

      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 15 : 12);
      const titleLines = doc.splitTextToSize(hike.name || "Randonnée", titleW);
      doc.text(titleLines, margin, currentY + 4);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA3 ? 8 : 6.8);
      doc.setTextColor(100, 116, 139);
      const startCoord = `Départ GPS : Lat ${hike.startPoint.lat.toFixed(5)}°, Lon ${hike.startPoint.lon.toFixed(5)}° • ${hike.isLoop ? 'Boucle' : 'Traversée'}`;
      doc.text(startCoord, margin, currentY + 5 + (titleLines.length * 4.5));

      // 5 Badges métriques alignés à droite
      const ibpVal = (typeof hike.ibp === 'number') ? hike.ibp : ((typeof GPXParser !== 'undefined') ? GPXParser.calculateIBP(hike) : 50);
      const ibpInfo = (typeof GPXParser !== 'undefined') ? GPXParser.getIBPLevel(ibpVal) : { level: 3, label: 'Peu difficile' };

      const badgeH = isA3 ? 14 : 11.5;
      const colW = (metricsW - 8) / 5;
      const metricsStartX = pageWidth - margin - metricsW;

      const metrics = [
        { label: "DISTANCE", val: `${hike.distanceKm} km` },
        { label: "DÉNIVELÉ D+", val: `+${hike.elevationGain} m` },
        { label: "IBP INDEX", val: `${ibpVal} (Niv. ${ibpInfo.level})` },
        { label: "ALTITUDE", val: `${hike.minElevation}m / ${hike.maxElevation}m` },
        { label: "DURÉE EST.", val: hike.estimatedDuration || "3h30" }
      ];

      metrics.forEach((m, idx) => {
        const bx = metricsStartX + (idx * (colW + 2));
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(bx, currentY, colW, badgeH, 1.5, 1.5, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(isA3 ? 6.5 : 5.5);
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, bx + (colW / 2), currentY + (badgeH * 0.38), { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isA3 ? 9 : 7.2);
        doc.setTextColor(15, 23, 42);
        doc.text(m.val, bx + (colW / 2), currentY + (badgeH * 0.82), { align: 'center' });
      });

      currentY += Math.max(badgeH, (titleLines.length * 4.5) + 6) + 4;

      // 3. Corps principal : Panoramique avec incrustation OU 2 Colonnes
      const availableH = pageHeight - margin - 8 - currentY;
      const colGap = isA3 ? 6 : 5;

      if (layoutStyle === 'overlay' && includeMap) {
        // -----------------------------------------------------------------------
        // OPTION 1 : CARTE PANORAMIQUE AVEC PROFIL INCRUSTÉ EN COIN LIBRE OU EN COLONNE LIBÉRÉE
        // -----------------------------------------------------------------------
        const mapX = margin;
        const mapY = currentY;
        const mapW = contentWidth;
        const mapH = availableH;
        const actualMapY = mapY + 9.0;
        const actualMapH = mapH - 10.0;

        let drawMapX = mapX;
        let drawMapY = actualMapY;
        let drawMapW = mapW;
        let drawMapH = actualMapH;
        let renderCustomPad = null;
        let sideColumnMode = false;
        let tightScaleInfo = null;
        let hikeForRender = hike;
        const hasCustomNotes = includeNotes && !!(hike.notes && hike.notes.trim().length > 0);

        if (isMinimalFraming) {
          const tight = this._computeTightTrackBox(hike, mapW, actualMapH, trackFraming, corridorRadiusM, { minW: 70, minH: 55 });
          if (tight) {
            tightScaleInfo = tight;
            drawMapW = tight.boxW;
            drawMapH = tight.boxH;
            if ((includeProfile || hasCustomNotes) && (mapW - drawMapW >= 74)) {
              sideColumnMode = true;
              drawMapX = mapX;
              drawMapY = actualMapY + (actualMapH - drawMapH) / 2;
            } else {
              drawMapX = mapX + (mapW - drawMapW) / 2;
              drawMapY = actualMapY + (actualMapH - drawMapH) / 2;
            }
            renderCustomPad = 1.0;
            hikeForRender = Object.assign({}, hike, { bounds: tight.bounds });
          }
        }

        const framingBadge = trackFraming === 'corridor'
          ? ` • CORRIDOR ±${corridorRadiusM} m`
          : (trackFraming === 'tight' ? ' • CADRAGE SERRÉ' : '');
        const scaleInfoStr = tightScaleInfo ? ` • 1:${this._fmtScaleInt(tightScaleInfo.finalScale)}` : '';

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isA3 ? 10.5 : 9);
        doc.setTextColor(15, 23, 42);
        doc.text(`1. CARTE & ITINÉRAIRE (${layerLabel}${framingBadge}${scaleInfoStr})`, mapX, mapY + 2.8);

        let mapResult = null;
        try {
          const pxW = Math.round(drawMapW * 8.5);
          const pxH = Math.round(drawMapH * 8.5);
          const renderStaticOpts = Object.assign({}, options, { showUtmGrid: false, fitExactBounds: !!tightScaleInfo, paperWidthMm: drawMapW });
          mapResult = await this.renderStaticMap(hikeForRender, pxW, pxH, mapLayer, renderCustomPad, options.trackColor, renderStaticOpts);
          const mapImgData = mapResult && mapResult.imgData ? mapResult.imgData : mapResult;
          if (mapImgData) {
            doc.addImage(mapImgData, 'JPEG', drawMapX, drawMapY, drawMapW, drawMapH, undefined, 'SLOW');
            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.5);
            doc.rect(drawMapX, drawMapY, drawMapW, drawMapH);

            // Carroyage vectoriel UTM et valeurs en périphérie de carte (TOP 25)
            if (options.showUtmGrid !== false) {
              const boundsForUtm = (mapResult && mapResult.renderedBounds) ? mapResult.renderedBounds : (hikeForRender.bounds || [[hike.points[0].lat, hike.points[0].lon], [hike.points[hike.points.length - 1].lat, hike.points[hike.points.length - 1].lon]]);
              this.drawUtmGridVector(doc, boundsForUtm, drawMapX, drawMapY, drawMapW, drawMapH, { isA3 });
            }

            // Mention verticale IGN TOP 25 sur le bord droit extérieur
            if ((mapLayer === 'igntop25' || mapLayer === 'ign') && (hikeForRender.bounds || (hike.points && hike.points.length > 0))) {
              const b = (mapResult && mapResult.renderedBounds) ? mapResult.renderedBounds : (hikeForRender.bounds || [[hike.points[0].lat, hike.points[0].lon], [hike.points[hike.points.length - 1].lat, hike.points[hike.points.length - 1].lon]]);
              const sheetInfo = this.getIgnSheetInfoForBounds(b);
              this._drawVerticalIgnText(doc, sheetInfo, pageWidth - (isA3 ? 6.5 : 5.0), drawMapY + 4, drawMapY + drawMapH - 4, isA3 ? 6.2 : 4.8, [100, 116, 139]);
            }
          }
        } catch (err) {
          console.warn("Erreur image carte panoramique :", err);
        }

        if (sideColumnMode) {
          // Colonne droite libérée automatiquement par le cadrage serré : profil & notes sans masquer la carte !
          const rightX = mapX + drawMapW + 12;
          const rightW = mapW - drawMapW - 12;
          let rightY = actualMapY;

          if (includeProfile) {
            const profH = hasCustomNotes ? Math.round((availableH - 10) * 0.42) : Math.min(availableH - 10, Math.round(rightW * 0.56));
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(isA3 ? 9 : 7.8);
            doc.setTextColor(15, 23, 42);
            doc.text(`2. PROFIL ALTIMÉTRIQUE (${hike.distanceKm} km • D+ ${hike.elevationGain || 0} m)`, rightX, rightY + 3.5);
            const pChartY = rightY + 5;
            const pChartH = Math.max(24, profH - 6);
            try {
              const profileImgData = ElevationProfile.renderStaticChart(hike, 800, 280);
              if (profileImgData) {
                doc.addImage(profileImgData, 'PNG', rightX, pChartY, rightW, pChartH);
                doc.setDrawColor(203, 213, 225);
                doc.rect(rightX, pChartY, rightW, pChartH);
              }
            } catch (e) {}
            rightY += profH + 3;
          }

          if (hasCustomNotes) {
            const notesH = Math.max(24, (pageHeight - margin - 8) - rightY);
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(isA3 ? 9 : 7.8);
            doc.setTextColor(15, 23, 42);
            doc.text("3. NOTES & INFOS PRATIQUES", rightX, rightY + 3.5);
            const nBoxY = rightY + 5;
            const nBoxH = Math.max(18, notesH - 6);
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(rightX, nBoxY, rightW, nBoxH, 2, 2, 'FD');
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(isA3 ? 8 : 6.8);
            doc.setTextColor(51, 65, 85);
            doc.text(doc.splitTextToSize(hike.notes.trim(), rightW - 6), rightX + 3, nBoxY + 5);
          }
        } else if (includeProfile && mapResult && mapResult.zoom) {
          // Incrustation intelligente du profil altimétrique dans un coin sans trace
          const cardW = Math.min(isA3 ? 130 : 96, Math.max(50, drawMapW - 8));
          const cardH = isA3 ? 50 : 38;
          const sortedCorners = this.findBestCorners(
            hikeForRender, drawMapW, drawMapH, cardW, cardH,
            mapResult.imgWidth, mapResult.imgHeight,
            mapResult.zoom, mapResult.centerTileX, mapResult.centerTileY,
            tightScaleInfo ? mapResult.renderedBounds : null
          );
          const best = sortedCorners[0];
          const cardX = drawMapX + best.rx;
          const cardY = drawMapY + best.ry;

          // Ombre portée discrète et cadre blanc arrondi
          doc.setFillColor(15, 23, 42);
          doc.roundedRect(cardX + 0.8, cardY + 0.8, cardW, cardH, 2.5, 2.5, 'F');
          doc.setFillColor(255, 255, 255);
          doc.setDrawColor(203, 213, 225);
          doc.roundedRect(cardX, cardY, cardW, cardH, 2.5, 2.5, 'FD');

          // Header du carton de profil
          const headerH = isA3 ? 7.5 : 6;
          doc.setFillColor(248, 250, 252);
          doc.roundedRect(cardX, cardY, cardW, headerH, 2.5, 2.5, 'F');
          doc.rect(cardX, cardY + headerH - 1, cardW, 1, 'F');
          doc.setDrawColor(226, 232, 240);
          doc.line(cardX, cardY + headerH, cardX + cardW, cardY + headerH);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(isA3 ? 7.5 : 6.2);
          doc.setTextColor(15, 23, 42);
          doc.text(`PROFIL ALTIMÉTRIQUE (${hike.distanceKm} km • D+ ${hike.elevationGain || 0} m)`, cardX + 3, cardY + (headerH * 0.65));

          // Graphique haute définition
          try {
            const profileImgData = ElevationProfile.renderStaticChart(hike, 960, 320);
            if (profileImgData) {
              const chartY = cardY + headerH + 0.5;
              const chartH = cardH - headerH - 1.5;
              doc.addImage(profileImgData, 'PNG', cardX + 1.5, chartY, cardW - 3, chartH);
            }
          } catch (e) {
            console.warn("Erreur incrustation profil :", e);
          }

          // Si des notes sont demandées et non vides, tenter de les incruster dans le 2ème coin libre
          if (hasCustomNotes && sortedCorners.length > 1) {
            const secondBest = sortedCorners[1];
            if (secondBest.inside === 0) {
              const noteW = Math.min(isA3 ? 120 : 88, Math.max(50, drawMapW - 8));
              const noteH = isA3 ? 36 : 28;
              const noteX = drawMapX + secondBest.rx;
              const noteY = drawMapY + secondBest.ry;

              doc.setFillColor(15, 23, 42);
              doc.roundedRect(noteX + 0.8, noteY + 0.8, noteW, noteH, 2.5, 2.5, 'F');
              doc.setFillColor(255, 255, 255);
              doc.setDrawColor(203, 213, 225);
              doc.roundedRect(noteX, noteY, noteW, noteH, 2.5, 2.5, 'FD');

              const nHeaderH = isA3 ? 6.5 : 5.2;
              doc.setFillColor(248, 250, 252);
              doc.roundedRect(noteX, noteY, noteW, nHeaderH, 2.5, 2.5, 'F');
              doc.rect(noteX, noteY + nHeaderH - 1, noteW, 1, 'F');
              doc.setDrawColor(226, 232, 240);
              doc.line(noteX, noteY + nHeaderH, noteX + noteW, noteY + nHeaderH);

              doc.setFont('helvetica', 'bold');
              doc.setFontSize(isA3 ? 7 : 5.8);
              doc.setTextColor(15, 23, 42);
              doc.text("NOTES & INFOS PRATIQUES", noteX + 3, noteY + (nHeaderH * 0.65));

              doc.setFont('helvetica', 'normal');
              doc.setFontSize(isA3 ? 7.5 : 6.2);
              doc.setTextColor(51, 65, 85);
              const splitNotes = doc.splitTextToSize(hike.notes.trim(), noteW - 6);
              doc.text(splitNotes, noteX + 3, noteY + nHeaderH + 3.5);
            }
          }
        }
      } else {
        // -----------------------------------------------------------------------
        // OPTION 2 : DEUX COLONNES (CARTE 70% + PROFIL RÉDUIT À DROITE 28%)
        // -----------------------------------------------------------------------
        let leftColW, rightColW;
        if (includeMap && (includeProfile || includeNotes)) {
          leftColW = Math.round((contentWidth - colGap) * 0.70); // Carte agrandie à 70% !
          rightColW = contentWidth - colGap - leftColW;
        } else {
          leftColW = contentWidth;
          rightColW = contentWidth;
        }

        // --- Colonne Gauche : Carte Topographique ---
        if (includeMap) {
          const mapX = margin;
          const mapY = currentY;
          const mapW = (includeProfile || includeNotes) ? leftColW : contentWidth;
          const mapH = availableH;
          const actualMapY = mapY + 9.0;
          const actualMapH = mapH - 10.0;

          let drawMapX = mapX;
          let drawMapY = actualMapY;
          let drawMapW = mapW;
          let drawMapH = actualMapH;
          let renderCustomPad = null;
          let tightScaleInfo = null;
          let hikeForRender = hike;

          if (isMinimalFraming) {
            const tight = this._computeTightTrackBox(hike, mapW, actualMapH, trackFraming, corridorRadiusM, { minW: 55, minH: 55 });
            if (tight) {
              tightScaleInfo = tight;
              drawMapW = tight.boxW;
              drawMapH = tight.boxH;
              drawMapX = mapX + (mapW - drawMapW) / 2;
              drawMapY = actualMapY + (actualMapH - drawMapH) / 2;
              renderCustomPad = 1.0;
              hikeForRender = Object.assign({}, hike, { bounds: tight.bounds });
            }
          }

          const framingBadge = trackFraming === 'corridor'
            ? ` • CORRIDOR ±${corridorRadiusM} m`
            : (trackFraming === 'tight' ? ' • CADRAGE SERRÉ' : '');
          const scaleInfoStr = tightScaleInfo ? ` • 1:${this._fmtScaleInt(tightScaleInfo.finalScale)}` : '';

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(isA3 ? 10 : 8.5);
          doc.setTextColor(15, 23, 42);
          doc.text(`1. CARTE DE L'ITINÉRAIRE (${layerLabel}${framingBadge}${scaleInfoStr})`, mapX, mapY + 2.8);

          try {
            const pxW = Math.round(drawMapW * 8.5);
            const pxH = Math.round(drawMapH * 8.5);
            const renderStaticOpts = Object.assign({}, options, { showUtmGrid: false, fitExactBounds: !!tightScaleInfo, paperWidthMm: drawMapW });
            const mapResult = await this.renderStaticMap(hikeForRender, pxW, pxH, mapLayer, renderCustomPad, options.trackColor, renderStaticOpts);
            const mapImgData = mapResult && mapResult.imgData ? mapResult.imgData : mapResult;
            if (mapImgData) {
              doc.addImage(mapImgData, 'JPEG', drawMapX, drawMapY, drawMapW, drawMapH, undefined, 'SLOW');
              doc.setDrawColor(15, 23, 42);
              doc.setLineWidth(0.5);
              doc.rect(drawMapX, drawMapY, drawMapW, drawMapH);

              // Carroyage vectoriel UTM et valeurs en périphérie de carte (TOP 25)
              if (options.showUtmGrid !== false) {
                const boundsForUtm = (mapResult && mapResult.renderedBounds) ? mapResult.renderedBounds : (hikeForRender.bounds || [[hike.points[0].lat, hike.points[0].lon], [hike.points[hike.points.length - 1].lat, hike.points[hike.points.length - 1].lon]]);
                this.drawUtmGridVector(doc, boundsForUtm, drawMapX, drawMapY, drawMapW, drawMapH, { isA3 });
              }
            }
          } catch (err) {
            console.warn("Erreur image carte paysage :", err);
          }
        }

        // --- Colonne Droite : Profil Réduit & Notes ---
        if (includeProfile || includeNotes) {
          const rightX = includeMap ? (margin + leftColW + colGap) : margin;
          let rightY = currentY;
          const rightW = includeMap ? rightColW : contentWidth;

          // Profil Altimétrique (taille réduite par rapport à avant)
          if (includeProfile) {
            const profH = includeNotes ? Math.round(availableH * 0.30) : availableH - 6; // Réduit à 30% au lieu de 45%

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(isA3 ? 9 : 7.8);
            doc.setTextColor(15, 23, 42);
            doc.text(`2. PROFIL (${hike.distanceKm} km • D+ ${hike.elevationGain || 0} m)`, rightX, rightY + 3.5);

            const actualProfY = rightY + 5;
            const actualProfH = profH - 6;

            try {
              const profileImgData = ElevationProfile.renderStaticChart(hike, 800, 260);
              if (profileImgData) {
                doc.addImage(profileImgData, 'PNG', rightX, actualProfY, rightW, actualProfH);
                doc.setDrawColor(203, 213, 225);
                doc.rect(rightX, actualProfY, rightW, actualProfH);
              }
            } catch (err) {
              console.warn("Erreur profil paysage :", err);
            }

            rightY += profH + 3;
          }

          // Notes & Conseils
          if (includeNotes) {
            const notesH = pageHeight - margin - 8 - rightY;

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(isA3 ? 9 : 7.8);
            doc.setTextColor(15, 23, 42);
            doc.text("3. NOTES & INFOS PRATIQUES", rightX, rightY + 3.5);

            const actualNotesY = rightY + 5;
            const actualNotesH = notesH - 6;

            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(226, 232, 240);
            doc.roundedRect(rightX, actualNotesY, rightW, actualNotesH, 2, 2, 'FD');

            doc.setFont('helvetica', 'normal');
            doc.setFontSize(isA3 ? 8 : 6.8);
            doc.setTextColor(51, 65, 85);

            const notesText = hike.notes && hike.notes.trim().length > 0
              ? hike.notes
              : "Aucune note particulière pour cette randonnée. Pensez à emporter de l'eau en quantité suffisante, de bonnes chaussures de marche et à vérifier la météo avant le départ.";

            const splitNotes = doc.splitTextToSize(notesText, rightW - 6);
            doc.text(splitNotes, rightX + 3, actualNotesY + 5);
          }
        }
      }

    } else {
      // =========================================================================
      // DISPOSITION PORTRAIT (A4 / A3 VERTICAL)
      // =========================================================================

      // 1. Header Banner
      const bannerH = isA3 ? 26 : 20;
      doc.setFillColor(15, 23, 42); // Slate 900
      doc.rect(margin, currentY, contentWidth, bannerH, 'F');

      // Logo sur bandeau
      try {
        const logoImg = document.getElementById('app-logo-white') || document.getElementById('app-logo');
        if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
          const logoAspect = logoImg.naturalWidth / logoImg.naturalHeight;
          const logoH = bannerH - 6;
          const logoW = logoH * logoAspect;
          doc.addImage(logoImg, 'PNG', margin + 4, currentY + 3, Math.min(logoW, 60), logoH);
        }
      } catch (e) {}

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 16 : 13);
      doc.text("FICHE RANDONNÉE", pageWidth - margin - 6, currentY + (bannerH * 0.45), { align: 'right' });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA3 ? 9.5 : 7.8);
      doc.setTextColor(203, 213, 225); // Slate 300
      doc.text("RandoFinder - JLDApps 2026", pageWidth - margin - 6, currentY + (bannerH * 0.80), { align: 'right' });

      currentY += bannerH + (isA3 ? 6 : 4);

      // 2. Hike Title & Place
      doc.setTextColor(15, 23, 42);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 18 : 14);

      const titleLines = doc.splitTextToSize(hike.name || "Randonnée", contentWidth);
      doc.text(titleLines, margin, currentY);
      currentY += (titleLines.length * (isA3 ? 7 : 5.5)) + 3;

      // 3. Metrics Summary Box (Grid of 5 badges)
      const ibpVal = (typeof hike.ibp === 'number') ? hike.ibp : ((typeof GPXParser !== 'undefined') ? GPXParser.calculateIBP(hike) : 50);
      const ibpInfo = (typeof GPXParser !== 'undefined') ? GPXParser.getIBPLevel(ibpVal) : { level: 3, label: 'Peu difficile' };

      const boxH = isA3 ? 22 : 16;
      const colW = (contentWidth - 8) / 5;

      const metrics = [
        { label: "DISTANCE", val: `${hike.distanceKm} km` },
        { label: "DÉNIVELÉ D+", val: `+${hike.elevationGain} m` },
        { label: "IBP INDEX", val: `${ibpVal} (Niv. ${ibpInfo.level})` },
        { label: "ALTITUDE", val: `${hike.minElevation}m / ${hike.maxElevation}m` },
        { label: "DURÉE ESTIMÉE", val: hike.estimatedDuration || "3h30" }
      ];

      metrics.forEach((m, idx) => {
        const bx = margin + (idx * (colW + 2));
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(bx, currentY, colW, boxH, 2, 2, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(isA3 ? 8 : 6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(m.label, bx + (colW / 2), currentY + (boxH * 0.38), { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isA3 ? 12 : 9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(m.val, bx + (colW / 2), currentY + (boxH * 0.82), { align: 'center' });
      });

      currentY += boxH + (isA3 ? 5 : 4);

      // 4. GPS Departure Info
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA3 ? 9 : 7.5);
      doc.setTextColor(71, 85, 105);
      const startCoord = `Point de départ GPS : Lat ${hike.startPoint.lat.toFixed(5)}°, Lon ${hike.startPoint.lon.toFixed(5)}° (${hike.isLoop ? 'Boucle' : 'Aller simple / Traversée'})`;
      doc.text(startCoord, margin, currentY);
      currentY += (isA3 ? 6 : 5);

      // 5. Option 1: Map Snapshot with Route (IGN / OpenTopoMap / OSM)
      if (includeMap) {
        const hasCustomNotes = includeNotes && !!(hike.notes && hike.notes.trim().length > 0);
        const headGap = options.showUtmGrid !== false ? 6.5 : 4;
        const maxMapH = (isMinimalFraming && !includeProfile && !hasCustomNotes)
          ? Math.max(isA3 ? 125 : 74, pageHeight - margin - 14 - (currentY + headGap))
          : (isA3 ? 125 : 74);

        let drawMapX = margin;
        let drawMapW = contentWidth;
        let drawMapH = maxMapH;
        let renderCustomPad = null;
        let tightScaleInfo = null;
        let hikeForRender = hike;

        if (isMinimalFraming) {
          const tight = this._computeTightTrackBox(hike, contentWidth, maxMapH, trackFraming, corridorRadiusM, { minW: 55, minH: 55 });
          if (tight) {
            tightScaleInfo = tight;
            drawMapW = tight.boxW;
            drawMapH = tight.boxH;
            drawMapX = margin + (contentWidth - drawMapW) / 2;
            renderCustomPad = 1.0;
            hikeForRender = Object.assign({}, hike, { bounds: tight.bounds });
          }
        }

        const framingBadge = trackFraming === 'corridor'
          ? ` • CORRIDOR ±${corridorRadiusM} m`
          : (trackFraming === 'tight' ? ' • CADRAGE SERRÉ' : '');
        const scaleInfoStr = tightScaleInfo ? ` • 1:${this._fmtScaleInt(tightScaleInfo.finalScale)}` : '';

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isA3 ? 11 : 9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`1. CARTE DE L'ITINÉRAIRE (${layerLabel}${framingBadge}${scaleInfoStr})`, margin, currentY);
        currentY += headGap;

        try {
          const pxW = Math.round(drawMapW * 8.5);
          const pxH = Math.round(drawMapH * 8.5);
          const renderStaticOpts = Object.assign({}, options, { showUtmGrid: false, fitExactBounds: !!tightScaleInfo, paperWidthMm: drawMapW });
          const mapResult = await this.renderStaticMap(hikeForRender, pxW, pxH, mapLayer, renderCustomPad, options.trackColor, renderStaticOpts);
          const mapImgData = mapResult && mapResult.imgData ? mapResult.imgData : mapResult;
          if (mapImgData) {
            doc.addImage(mapImgData, 'JPEG', drawMapX, currentY, drawMapW, drawMapH, undefined, 'SLOW');
            doc.setDrawColor(15, 23, 42);
            doc.setLineWidth(0.5);
            doc.rect(drawMapX, currentY, drawMapW, drawMapH);

            // Carroyage vectoriel UTM et valeurs en périphérie de carte (TOP 25)
            if (options.showUtmGrid !== false) {
              const boundsForUtm = (mapResult && mapResult.renderedBounds) ? mapResult.renderedBounds : (hikeForRender.bounds || [[hike.points[0].lat, hike.points[0].lon], [hike.points[hike.points.length - 1].lat, hike.points[hike.points.length - 1].lon]]);
              this.drawUtmGridVector(doc, boundsForUtm, drawMapX, currentY, drawMapW, drawMapH, { isA3 });
            }
            currentY += drawMapH + (isA3 ? 6 : 5);
          }
        } catch (err) {
          console.warn("Erreur image carte :", err);
        }
      }

      // 6. Option 2: Elevation Profile
      if (includeProfile) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isA3 ? 11 : 9.5);
        doc.setTextColor(15, 23, 42);
        doc.text(`2. PROFIL ALTIMÉTRIQUE (${hike.distanceKm} km • D+ ${hike.elevationGain || 0} m)`, margin, currentY);
        currentY += 4;

        const profH = isA3 ? 70 : 44; // mm

        try {
          const profileImgData = ElevationProfile.renderStaticChart(hike, 1000, 360);
          if (profileImgData) {
            doc.addImage(profileImgData, 'PNG', margin, currentY, contentWidth, profH);
            doc.setDrawColor(203, 213, 225);
            doc.rect(margin, currentY, contentWidth, profH);
            currentY += profH + (isA3 ? 6 : 5);
          }
        } catch (err) {
          console.warn("Erreur profil altimétrique :", err);
        }
      }

      // 7. Option 3: Free Notes & Practical Info
      if (includeNotes) {
        if (currentY > pageHeight - 35) {
          doc.addPage();
          currentY = margin + 5;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(isA3 ? 11 : 9.5);
        doc.setTextColor(15, 23, 42);
        doc.text("3. NOTES LIBRES & CONSEILS PRATIQUES", margin, currentY);
        currentY += 4;

        const notesH = Math.max(20, Math.min(isA3 ? 55 : 34, pageHeight - currentY - margin - 12));
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, currentY, contentWidth, notesH, 2, 2, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(isA3 ? 9 : 7.8);
        doc.setTextColor(51, 65, 85);

        const notesText = hike.notes && hike.notes.trim().length > 0
          ? hike.notes
          : "Aucune note particulière pour cette randonnée. Pensez à emporter de l'eau en quantité suffisante, de bonnes chaussures de marche et à vérifier la météo avant le départ.";

        const splitNotes = doc.splitTextToSize(notesText, contentWidth - 8);
        doc.text(splitNotes, margin + 4, currentY + 5);
      }
    }

    // Footer on all pages
    const totalPages = doc.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA3 ? 9 : 7.5);
      doc.setTextColor(148, 163, 184); // Slate 400
      doc.text(`RandoFinder - ${hike.name} | Page ${p}/${totalPages}`, margin, pageHeight - 6);
      const dateStr = new Date().toLocaleDateString('fr-FR');
      const layoutStr = `${format.toUpperCase()} ${isLandscape ? 'Paysage' : 'Portrait'}`;
      doc.text(`Généré le ${dateStr} • ${layoutStr}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
    }

    // Clean filename for PDF
    const safeName = (hike.name || 'Fiche_Randonnee').replace(/[\\/:*?"<>|]/g, '_');
    const fileSuffix = `${format.toUpperCase()}_${isLandscape ? 'Paysage' : 'Portrait'}`;
    doc.save(`Fiche_${safeName}_${fileSuffix}.pdf`);
  }

  /**
   * Export an extracted map area to a high-definition PDF
   * Supports Format (A4, A3) and Orientation (Landscape, Portrait)
   * @param {Array} bounds - [[minLat, minLon], [maxLat, maxLon]]
   * @param {Object} options - { title, format, orientation, mapLayer, showCoords }
   */
  static async exportMapAreaPDF(bounds, options = {}) {
    if ((options.format || '').toLowerCase() === 'a3_2xa4') {
      return await this._exportMapAreaA3On2xA4(bounds, options);
    }
    const { jsPDF } = window.jspdf;
    const format = options.format || 'a4';
    const orientation = options.orientation || 'landscape';
    const mapLayer = options.mapLayer || 'igntop25';
    const title = options.title || 'Extrait de Carte';
    const showCoords = options.showCoords !== false;
    const showUtm = options.showUtmGrid !== false;
    const scaleMode = options.scaleMode || 'custom';
    const userScaleDenom = parseInt(options.scaleDenom, 10) || 25000;

    const doc = new jsPDF({
      orientation: orientation,
      unit: 'mm',
      format: format,
      compress: true
    });

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const isA3 = format === 'a3';

    // Marges physiques en millimètres (24 mm sur A3 et 20 mm sur A4 pour garantir 0 chevauchement entre UTM et référence verticale)
    const marginX = isA3 ? 24 : 20;
    const marginTop = isA3 ? 14 : 12;
    const marginBottom = isA3 ? 14 : 12;
    const contentWidth = pageWidth - (marginX * 2);

    let currentY = marginTop;

    let minLat = bounds[0][0];
    let minLon = bounds[0][1];
    let maxLat = bounds[1][0];
    let maxLon = bounds[1][1];
    let origCenterLat = (minLat + maxLat) / 2;
    let origCenterLon = (minLon + maxLon) / 2;
    const pseudoHike = this._buildAreaPseudoHike(bounds, options);
    const hasTrackPts = this._extractTrackPoints(pseudoHike).length > 0;
    const trackFraming = options.trackFraming || 'standard';
    const corridorRadiusM = parseInt(options.corridorRadiusM, 10) || 350;
    const isMinimalFraming = hasTrackPts && (trackFraming === 'tight' || trackFraming === 'corridor');

    const layerLabels = {
      'igntop25': "CARTE IGN TOP 25 OFFICIELLE (FLUX SCAN 25)",
      'ignplan': "PLAN IGN MULTI-ÉCHELLES (IGN EXPRESS)",
      'grmap': "CARTE DES GR® & SENTIERS BALISÉS (FOND ÉPURÉ)",
      'igngermany': "CARTE ALLEMAGNE OFFICIELLE (BASEMAP.DE TOPO)",
      'ignaustria': "CARTE AUTRICHE (TOPOGRAPHIE & SENTIERS ÖAV)",
      'ignbelgium': "CARTE BELGIQUE OFFICIELLE (IGN BELGIQUE CARTOWEB 1:25 000)",
      'ignspain': "CARTE ESPAGNE OFFICIELLE (IGN ESPAÑA MTN 1:25 000)",
      'ignitaly': "CARTE ITALIE (TOPOGRAPHIE & SENTIERS CAI)",
      'ignluxembourg': "CARTE LUXEMBOURG OFFICIELLE (ACT TOPO 1:20 000)",
      'ignnorway': "CARTE NORVÈGE OFFICIELLE (KARTVERKET TOPO)",
      'swisstopo': "CARTE SUISSE OFFICIELLE (SWISSTOPO 1:25 000)",
      'opentopo': "OPENTOPO MAP (RELIEF ET COURBES DE NIVEAU)",
      'osm': "OPENSTREETMAP MONDE",
      'satellite': "FOND SATELLITE HAUTE DÉFINITION (IGN / ESRI)"
    };
    const layerLabel = layerLabels[mapLayer] || "FOND TOPOGRAPHIQUE";

    // 1. Bandeau supérieur (Header Banner)
    const bannerH = isA3 ? 17 : 13;
    doc.setFillColor(15, 23, 42); // Slate 900
    doc.rect(marginX, currentY, contentWidth, bannerH, 'F');

    // Logo
    try {
      const logoImg = document.getElementById('app-logo-white') || document.getElementById('app-logo');
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        const logoAspect = logoImg.naturalWidth / logoImg.naturalHeight;
        const logoH = bannerH - 3.5;
        const logoW = logoH * logoAspect;
        doc.addImage(logoImg, 'PNG', marginX + 3, currentY + 1.75, Math.min(logoW, 55), logoH);
      }
    } catch (e) {}

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA3 ? 12 : 9.5);
    doc.text("EXTRAIT DE CARTE TOPOGRAPHIQUE", pageWidth - marginX - 5, currentY + (bannerH * 0.44), { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isA3 ? 8 : 6.8);
    doc.setTextColor(203, 213, 225);
    doc.text("Map & Rando by JLDApps 2026", pageWidth - marginX - 5, currentY + (bannerH * 0.80), { align: 'right' });

    currentY += bannerH + 3;

    // 2. Titre personnalisé & Sous-titre
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA3 ? 14 : 11);
    const titleLines = doc.splitTextToSize(title, contentWidth);
    doc.text(titleLines, marginX, currentY + 3.2);

    const subY = currentY + 3.8 + (titleLines.length * 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isA3 ? 7.5 : 6.5);
    doc.setTextColor(100, 116, 139);

    currentY = subY + (showUtm ? 6.5 : 3.5);

    // 3. Cadre de la carte : dimensions physiques précises sur le papier
    let mapX = marginX;
    const mapY = currentY;
    let mapW = contentWidth;
    const footerH = isA3 ? 14 : 11.5; // Espace réservé pour la règle en cm, l'échelle et les mentions UTM
    let mapH = pageHeight - marginBottom - footerH - mapY;

    // 4. Calcul de l'Échelle Vraie Physique et Cadrage Exact
    let finalScale = userScaleDenom;
    let actualBounds;
    const maxMapW = contentWidth;
    const maxMapH = pageHeight - marginBottom - footerH - mapY;

    if (isMinimalFraming) {
      const tight = this._computeTightTrackBox(
        pseudoHike, maxMapW, maxMapH, trackFraming, corridorRadiusM,
        {
          minW: 55,
          minH: 55,
          fixedScale: (scaleMode === 'custom' && userScaleDenom > 0) ? userScaleDenom : 0
        }
      );
      if (tight) {
        mapW = tight.boxW;
        mapH = tight.boxH;
        mapX = marginX + (maxMapW - mapW) / 2;
        actualBounds = tight.bounds;
        finalScale = tight.finalScale;
        minLat = actualBounds[0][0];
        minLon = actualBounds[0][1];
        maxLat = actualBounds[1][0];
        maxLon = actualBounds[1][1];
        origCenterLat = tight.centerLat;
        origCenterLon = tight.centerLon;
      }
    }

    if (!actualBounds) {
      if (scaleMode === 'custom' && userScaleDenom > 0) {
        finalScale = userScaleDenom;
        const groundW_m = (mapW / 1000) * finalScale;
        const groundH_m = (mapH / 1000) * finalScale;

        const metersPerLat = 111139;
        const metersPerLon = 111139 * Math.cos((origCenterLat * Math.PI) / 180);

        const deltaLat = groundH_m / metersPerLat;
        const deltaLon = groundW_m / metersPerLon;

        minLat = origCenterLat - deltaLat / 2;
        maxLat = origCenterLat + deltaLat / 2;
        minLon = origCenterLon - deltaLon / 2;
        maxLon = origCenterLon + deltaLon / 2;
        actualBounds = [[minLat, minLon], [maxLat, maxLon]];
      } else {
        const metersPerLat = 111139;
        const metersPerLon = 111139 * Math.cos((origCenterLat * Math.PI) / 180);

        const origMetersY = Math.abs(maxLat - minLat) * metersPerLat;
        const origMetersX = Math.abs(maxLon - minLon) * metersPerLon;
        const aspectSel = origMetersX / Math.max(1, origMetersY);
        const aspectMax = maxMapW / maxMapH;

        if (aspectSel >= aspectMax) {
          mapW = maxMapW;
          mapH = Math.round((mapW / aspectSel) * 10) / 10;
          mapX = marginX;
        } else {
          mapH = maxMapH;
          mapW = Math.round((mapH * aspectSel) * 10) / 10;
          mapX = marginX + (maxMapW - mapW) / 2;
        }

        actualBounds = [[minLat, minLon], [maxLat, maxLon]];
        const totalMetersY = origMetersY;
        finalScale = Math.round((totalMetersY / (mapH / 1000)) / 100) * 100;
      }
    }

    pseudoHike.bounds = actualBounds;

    const dKmWidth = (Math.abs(maxLon - minLon) * 111.139 * Math.cos((origCenterLat * Math.PI) / 180));
    const dKmHeight = (Math.abs(maxLat - minLat) * 111.139);
    const today = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const areaFramingNote = isMinimalFraming
      ? (trackFraming === 'corridor' ? ` • Mode Corridor ±${corridorRadiusM} m` : ' • Cadrage serré')
      : '';
    const areaSubtitle = 'Zone cadrée : ' + dKmWidth.toFixed(1) + ' km × ' + dKmHeight.toFixed(1) + ' km • Centre : Lat ' + origCenterLat.toFixed(4) + '°, Lon ' + origCenterLon.toFixed(4) + '° • Échelle ~ 1 : ' + this._fmtScaleInt(finalScale) + areaFramingNote + ' • ' + layerLabel + ' • Édité le ' + today;
    doc.text(doc.splitTextToSize(areaSubtitle, contentWidth)[0], marginX, subY);

    // Détection de la (ou des) feuille(s) IGN TOP 25
    let ignSheetInfo = null;
    if (mapLayer === 'igntop25' || mapLayer === 'ign') {
      ignSheetInfo = this.getIgnSheetInfoForBounds(actualBounds);
    }

    // 5. Génération du fond de carte haute résolution
    try {
      const pxW = Math.round(mapW * 8.5);
      const pxH = Math.round(mapH * 8.5);
      const renderOpts = Object.assign({}, options, { showUtmGrid: false, fitExactBounds: true, paperWidthMm: mapW, canvasBottomOffsetPx: showCoords ? 52 : 0, hideCanvasAttribution: true, bearings: options.bearings || ((typeof window !== 'undefined' && window.MapManagerInstance) ? window.MapManagerInstance.bearingMeasurements : []) });
      const mapResult = await this.renderStaticMap(pseudoHike, pxW, pxH, mapLayer, 1.0, options.trackColor, renderOpts);
      const mapImgData = mapResult && mapResult.imgData ? mapResult.imgData : mapResult;

      if (mapImgData) {
        doc.addImage(mapImgData, 'JPEG', mapX, mapY, mapW, mapH, undefined, 'SLOW');
      }
    } catch (err) {
      console.warn("Erreur export carte zone :", err);
    }

    // 6. Tracé vectoriel du Carroyage UTM et Coordonnées sur les Bords Latéraux (universel WGS84 mondial)
    if (showUtm && typeof MapManager !== 'undefined') {
      this.drawUtmGridVector(doc, actualBounds, mapX, mapY, mapW, mapH, { isA3 });
    }

    // 6.C MENTION VERTICALE DE LA FEUILLE IGN TOP 25 SUR LE CÔTÉ DROIT DE LA CARTE IMPRIMÉE
    if (ignSheetInfo && ignSheetInfo.verticalText) {
      this._drawVerticalIgnText(doc, ignSheetInfo, pageWidth - (isA3 ? 7.5 : 6.2), mapY + 3, mapY + mapH - 3, isA3 ? 7.2 : 5.8, [30, 41, 59]);
    }

    // 7. Cadre principal de la carte
    doc.setDrawColor(15, 23, 42); // Slate 900
    doc.setLineWidth(0.5);
    doc.rect(mapX, mapY, mapW, mapH);

    // 8. Coordonnées GPS (Lat/Lon) aux quatre coins
    if (showCoords) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 6.5 : 5.2);

      const tlText = 'Lat ' + maxLat.toFixed(4) + '° • Lon ' + minLon.toFixed(4) + '°';
      const tlW = doc.getTextWidth(tlText) + 3;
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(mapX + 1.5, mapY + 1.5, tlW, 4.2, 0.8, 0.8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.text(tlText, mapX + 3, mapY + 4.5);

      const trText = 'Lat ' + maxLat.toFixed(4) + '° • Lon ' + maxLon.toFixed(4) + '°';
      const trW = doc.getTextWidth(trText) + 3;
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(mapX + mapW - trW - 1.5, mapY + 1.5, trW, 4.2, 0.8, 0.8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.text(trText, mapX + mapW - trW, mapY + 4.5);

      const blText = 'Lat ' + minLat.toFixed(4) + '° • Lon ' + minLon.toFixed(4) + '°';
      const blW = doc.getTextWidth(blText) + 3;
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(mapX + 1.5, mapY + mapH - 5.7, blW, 4.2, 0.8, 0.8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.text(blText, mapX + 3, mapY + mapH - 2.7);

      const brText = 'Lat ' + minLat.toFixed(4) + '° • Lon ' + maxLon.toFixed(4) + '°';
      const brW = doc.getTextWidth(brText) + 3;
      doc.setFillColor(15, 23, 42);
      doc.roundedRect(mapX + mapW - brW - 1.5, mapY + mapH - 5.7, brW, 4.2, 0.8, 0.8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.text(brText, mapX + mapW - brW, mapY + mapH - 2.7);
    }

    // 9. CARTOUCHE BAS : ÉCHELLE VRAIE AVEC LE CENTIMÈTRE, RÈGLE GRADUÉE ET MENTION UTM
    const calibY = mapY + mapH + 6.5;
    const footerLeft = mapW < 185 ? marginX : mapX;
    const footerRight = mapW < 185 ? (pageWidth - marginX) : (mapX + mapW);

    // 9.A Segment d'étalonnage physique : EXACTEMENT 1 CM SUR LE PAPIER (10 mm)
    const calibX = footerLeft;
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.7);
    doc.line(calibX, calibY, calibX + 10, calibY); // 10 mm = 1.0 cm strict
    doc.line(calibX, calibY - 2.5, calibX, calibY + 2.5);
    doc.line(calibX + 10, calibY - 2.5, calibX + 10, calibY + 2.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA3 ? 7.5 : 6.5);
    doc.setTextColor(15, 23, 42);
    doc.text("1 cm", calibX + 5, calibY - 3, { align: 'center' });

    const metersPerCm = finalScale / 100;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA3 ? 7 : 6);
    doc.setTextColor(5, 150, 105); // Émeraude foncé
    const cmInMetersText = '= ' + (metersPerCm >= 1000 ? (metersPerCm / 1000) + ' km' : metersPerCm + ' m');
    doc.text(cmInMetersText, calibX + 5, calibY + 4.2, { align: 'center' });

    // 9.B Règle graduée multi-centimètres (4 cm = 40 mm)
    const barX = calibX + 22;
    const barY = calibY - 1.5;
    const barH = 2.8;
    const cmSegments = 4;
    for (let c = 0; c < cmSegments; c++) {
      const segX = barX + (c * 10);
      doc.setFillColor(c % 2 === 0 ? 15 : 255, c % 2 === 0 ? 23 : 255, c % 2 === 0 ? 42 : 255);
      doc.rect(segX, barY, 10, barH, 'F');
      doc.setDrawColor(15, 23, 42);
      doc.setLineWidth(0.2);
      doc.rect(segX, barY, 10, barH, 'S');

      const distM = c * metersPerCm;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5);
      doc.setTextColor(71, 85, 105);
      const label = distM === 0 ? '0' : (distM >= 1000 ? (distM / 1000) + 'km' : distM + 'm');
      doc.text(label, segX, barY - 1, { align: 'center' });
    }
    const totalDistM = cmSegments * metersPerCm;
    const finalLabel = totalDistM >= 1000 ? (totalDistM / 1000) + ' km' : totalDistM + ' m';
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(5);
    doc.setTextColor(71, 85, 105);
    doc.text(finalLabel, barX + (cmSegments * 10), barY - 1, { align: 'center' });

    // 9.C Descriptif d'échelle vraie & Feuille IGN
    const infoX = barX + (cmSegments * 10) + 7;
    const paperW = Math.round(pageWidth);
    const paperH = Math.round(pageHeight);

    // Espace horizontal maximal disponible avant le bloc UTM de droite
    const utmBlockW = (showUtm && typeof MapManager !== 'undefined') ? (isA3 ? 72 : 58) : 0;
    const maxInfoW = (footerRight - utmBlockW - 5) - infoX;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(isA3 ? 8.5 : 7.2);
    doc.setTextColor(15, 23, 42);
    doc.text('ÉCHELLE VRAIE 1 : ' + this._fmtScaleInt(finalScale), infoX, calibY - 0.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(isA3 ? 6.2 : 5.2);
    doc.setTextColor(71, 85, 105);
    const scaleLine = '1 cm papier = ' + (metersPerCm >= 1000 ? (metersPerCm / 1000) + ' km' : metersPerCm + ' m') + ' terrain • Format ' + format.toUpperCase() + ' (' + paperW + ' × ' + paperH + ' mm)';
    doc.text(scaleLine, infoX, calibY + 2.2);

    // Ligne complémentaire : Référence officielle IGN TOP 25 ou Satellite
    if (ignSheetInfo && ignSheetInfo.primary) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 6 : 5);
      doc.setTextColor(30, 41, 59);
      let ignRefText = 'Réf. commerciale : TOP 25 n° ' + ignSheetInfo.primary.label + ' (Éd. ' + ignSheetInfo.primary.annee + ')';
      while (doc.getTextWidth(ignRefText) > Math.max(30, maxInfoW) && ignRefText.length > 10) {
        ignRefText = ignRefText.slice(0, -4).trimEnd() + '...';
      }
      doc.text(ignRefText, infoX, calibY + 5.0);
    } else if (mapLayer === 'satellite') {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 6 : 5);
      doc.setTextColor(14, 116, 144);
      const satText = 'Satellite HD : ' + (window.MapManagerInstance && window.MapManagerInstance.currentSatelliteDateStr ? window.MapManagerInstance.currentSatelliteDateStr : 'Imagerie Haute Définition');
      doc.text(satText, infoX, calibY + 5.0);
    }

    // 9.D Mention UTM et fuseau
    if (showUtm && typeof MapManager !== 'undefined') {
      const centerUtm = (typeof MapManager.latLonToUtm === 'function') ? MapManager.latLonToUtm(origCenterLat, origCenterLon) : null;
      const utmZoneStr = (centerUtm && centerUtm.zone) ? (centerUtm.zone + (centerUtm.band || '')) : '31T';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(isA3 ? 7 : 6);
      doc.setTextColor(2, 132, 199);
      doc.text('Carroyage UTM WGS84 • Fuseau ' + utmZoneStr + ' (1 km × 1 km)', footerRight, calibY - 0.5, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isA3 ? 6 : 5);
      doc.setTextColor(100, 116, 139);
      doc.text('Valeurs kilométriques indiquées sur les bords latéraux', footerRight, calibY + 3.0, { align: 'right' });
    }

    // 10. Téléchargement immédiat
    const safeTitle = (title || 'carte_extrait').replace(/[\\/:*?"<>|]/g, '_').substring(0, 40);
    const filename = safeTitle + '_1-' + finalScale + '_' + format + '.pdf';
    doc.save(filename);
  }

  static async renderStaticMap(hike, imgWidth = 720, imgHeight = 420, mapLayer = 'igntop25', customPadding = null, trackColor = null, options = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = imgWidth;
    canvas.height = imgHeight;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Fond immédiat avant tout chargement
    ctx.fillStyle = '#e2e8f0'; // Fond neutre terre/mer
    ctx.fillRect(0, 0, imgWidth, imgHeight);

    if (!hike) return null;

    // 2. Assurer que les points de trace existent
    if ((!hike.points || hike.points.length === 0) && hike.rawGpx && typeof GPXParser !== 'undefined') {
      try {
        const parsed = GPXParser.parse(hike.rawGpx, hike.filename || 'trace.gpx');
        if (parsed.points && parsed.points.length > 0) {
          hike.points = parsed.points;
          hike.bounds = parsed.bounds;
        }
      } catch (e) {}
    }

    // 3. Calculer ou sécuriser les bounds
    let bounds = hike.bounds;
    if ((!bounds || !bounds[0] || !bounds[1]) && hike.points && hike.points.length > 0) {
      let minLat = 90, maxLat = -90, minLon = 180, maxLon = -180;
      for (const p of hike.points) {
        if (p.lat < minLat) minLat = p.lat;
        if (p.lat > maxLat) maxLat = p.lat;
        if (p.lon < minLon) minLon = p.lon;
        if (p.lon > maxLon) maxLon = p.lon;
      }
      bounds = [[minLat, minLon], [maxLat, maxLon]];
      hike.bounds = bounds;
    }

    if (!bounds || !bounds[0] || !bounds[1]) {
      const sp = hike.startPoint || { lat: 43.1189, lon: 5.8033 };
      bounds = [[sp.lat - 0.015, sp.lon - 0.015], [sp.lat + 0.015, sp.lon + 0.015]];
    }

    const minLat = bounds[0][0];
    const minLon = bounds[0][1];
    const maxLat = bounds[1][0];
    const maxLon = bounds[1][1];

    const centerLat = (minLat + maxLat) / 2;
    const centerLon = (minLon + maxLon) / 2;

    // Convertisseurs lat/lon vers coordonnées de tuiles Web Mercator
    const lon2tile = (lon, z) => ((lon + 180) / 360) * Math.pow(2, z);
    const lat2tile = (lat, z) =>
      ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
      Math.pow(2, z);

    const isExactFit = (customPadding === 1.0 || (options && options.fitExactBounds));

    let zoom = 8;
    let minTileX, maxTileX, minTileY, maxTileY, spanTileX, spanTileY, scaleX = 1.0, scaleY = 1.0;
    let startTileX, endTileX, startTileY, endTileY, tilesAcross, tilesDown;
    let centerTileX, centerTileY;

    if (isExactFit) {
      // Calcul du zoom optimal pour remplir 100% de la zone avec une résolution HD
      let foundZ = 17;
      for (let testZ = 8; testZ <= 18; testZ++) {
        const dx = Math.abs(lon2tile(maxLon, testZ) - lon2tile(minLon, testZ));
        const dy = Math.abs(lat2tile(maxLat, testZ) - lat2tile(minLat, testZ));
        if (dx * 256 >= imgWidth * 0.92 || dy * 256 >= imgHeight * 0.92) {
          foundZ = testZ;
          break;
        }
      }
      zoom = Math.max(8, Math.min(18, foundZ));
      if ((mapLayer === 'igntop25' || mapLayer === 'ign') && zoom > 16) zoom = 16;

      minTileX = lon2tile(minLon, zoom);
      maxTileX = lon2tile(maxLon, zoom);
      minTileY = lat2tile(maxLat, zoom);
      maxTileY = lat2tile(minLat, zoom);

      spanTileX = maxTileX - minTileX;
      spanTileY = maxTileY - minTileY;

      scaleX = imgWidth / (spanTileX * 256);
      scaleY = imgHeight / (spanTileY * 256);

      startTileX = Math.floor(minTileX);
      endTileX = Math.ceil(maxTileX);
      startTileY = Math.floor(minTileY);
      endTileY = Math.ceil(maxTileY);

      tilesAcross = Math.max(1, (endTileX - startTileX) + 1);
      tilesDown = Math.max(1, (endTileY - startTileY) + 1);
      centerTileX = (minTileX + maxTileX) / 2;
      centerTileY = (minTileY + maxTileY) / 2;
    } else {
      // Calcul du zoom pour tracé de randonnée avec marge de sécurité
      const padding = customPadding || 0.86;
      for (let z = 8; z <= 17; z++) {
        const tileDx = Math.abs(lon2tile(maxLon, z) - lon2tile(minLon, z));
        const tileDy = Math.abs(lat2tile(maxLat, z) - lat2tile(minLat, z));
        const pixW = tileDx * 256;
        const pixH = tileDy * 256;
        if (pixW <= imgWidth * padding && pixH <= imgHeight * padding) {
          zoom = z;
        } else {
          break;
        }
      }
      zoom = Math.max(7, Math.min(17, zoom));
      if ((mapLayer === 'igntop25' || mapLayer === 'ign') && zoom > 16) zoom = 16;

      centerTileX = (lon2tile(minLon, zoom) + lon2tile(maxLon, zoom)) / 2;
      centerTileY = (lat2tile(minLat, zoom) + lat2tile(maxLat, zoom)) / 2;

      tilesAcross = Math.ceil(imgWidth / 256) + 2;
      tilesDown = Math.ceil(imgHeight / 256) + 2;

      startTileX = Math.floor(centerTileX - tilesAcross / 2);
      startTileY = Math.floor(centerTileY - tilesDown / 2);
    }

    const centerPixelX = imgWidth / 2;
    const centerPixelY = imgHeight / 2;

    // Détection si la zone est en France (IGN dessert la France métropolitaine + DOM)
    const isInsideFrance = (centerLat >= 41.0 && centerLat <= 51.5 && centerLon >= -5.5 && centerLon <= 10.0);

        // URLs des serveurs de tuiles cartographiques
    // Véritable IGN TOP 25 officiel (Scan 25 Touristique avec balisage GR® rose et rochers)
    // Cartes nationales des pays limitrophes
    const swisstopoUrl = (x, y, z) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/${z}/${x}/${y}.jpeg`;
    const ignSpainUrl = (x, y, z) => `https://www.ign.es/wmts/mapa-raster?request=getTile&layer=MTN&TileMatrixSet=GoogleMapsCompatible&TileMatrix=${z}&TileCol=${x}&TileRow=${y}&format=image/jpeg`;
    const ignBelgiumUrl = (x, y, z) => `https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/${z}/${y}/${x}.png`;
    const ignGermanyUrl = (x, y, z) => `https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_farbe/default/GLOBAL_WEBMERCATOR/${z}/${y}/${x}.png`;
    const ignAustriaUrl = (x, y, z) => `https://mapsneu.wien.gv.at/basemap/geolandbasemap/normal/google3857/${z}/${y}/${x}.png`;
    const ignLuxembourgUrl = (x, y, z) => `https://wmts.geoportail.lu/opendata/wmts/topomap/GLOBAL_WEBMERCATOR/${z}/${x}/${y}.png`;
    const ignNorwayUrl = (x, y, z) => `https://cache.kartverket.no/v1/wmts/1.0.0/toporaster/default/webmercator/${z}/${y}/${x}.png`;
    const ignItalyUrl = (x, y, z) => {
      const world_size = 20037508.342789244 * 2;
      const tile_size = world_size / (2 ** z);
      const min_x = -20037508.342789244 + x * tile_size;
      const max_x = min_x + tile_size;
      const max_y = 20037508.342789244 - y * tile_size;
      const min_y = max_y - tile_size;
      return `https://wms.pcn.minambiente.it/ogc?map=/ms_ogc/WMS_v1.3/raster/IGM_25000.map&service=WMS&version=1.3.0&request=GetMap&layers=CB.IGM25000.32,CB.IGM25000.33&styles=&crs=EPSG:3857&bbox=${min_x},${min_y},${max_x},${max_y}&width=256&height=256&format=image/jpeg`;
    };

    const ignTop25Url = (x, y, z) => `https://data.geopf.fr/private/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image%2Fjpeg&apikey=ign_scan_ws`;

    const ignPlanUrl = (x, y, z) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image%2Fpng`;
    
    const openTopoUrl = (x, y, z) => {
      const sub = ['a', 'b', 'c'][Math.abs(x + y) % 3];
      return `https://${sub}.tile.opentopomap.org/${z}/${x}/${y}.png`;
    };
    
    const osmFrUrl = (x, y, z) => {
      const sub = ['a', 'b', 'c'][Math.abs(x + y) % 3];
      return `https://${sub}.tile.openstreetmap.fr/osmfr/${z}/${x}/${y}.png`;
    };
    
    const osmStdUrl = (x, y, z) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;

    const esriSatUrl = (x, y, z) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

    const cartoLightUrl = (x, y, z) => {
      const sub = ['a', 'b', 'c', 'd'][Math.abs(x + y) % 4];
      return `https://${sub}.basemaps.cartocdn.com/light_all/${z}/${x}/${y}.png`;
    };
    const waymarkedHikingUrl = (x, y, z) => `https://tile.waymarkedtrails.org/hiking/${z}/${x}/${y}.png`;

    // Établir la cascade de fournisseurs selon le choix demandé
    let primaryUrlFn, fallbackUrlFn1, fallbackUrlFn2;
    let overlayUrlFn = null;
    let attributionText = '© IGN France / OpenStreetMap';

    if (mapLayer === 'swisstopo') {
      primaryUrlFn = swisstopoUrl;
      fallbackUrlFn1 = openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© Swisstopo (Suisse 1:25 000)';
    } else if (mapLayer === 'ignspain') {
      primaryUrlFn = ignSpainUrl;
      fallbackUrlFn1 = openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© IGN España - CNIG (MTN 1:25 000)';
    } else if (mapLayer === 'igngermany') {
      primaryUrlFn = ignGermanyUrl;
      fallbackUrlFn1 = openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© BKG / basemap.de (Allemagne)';
    } else if (mapLayer === 'ignaustria') {
      primaryUrlFn = openTopoUrl;
      fallbackUrlFn1 = osmFrUrl;
      fallbackUrlFn2 = osmStdUrl;
      overlayUrlFn = waymarkedHikingUrl;
      attributionText = '© Topographie OpenTopoMap • Sentiers ÖAV (Alpenverein Autriche)';
    } else if (mapLayer === 'ignbelgium') {
      primaryUrlFn = ignBelgiumUrl;
      fallbackUrlFn1 = openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© IGN Belgique - CartoWeb (1:25 000)';
    } else if (mapLayer === 'ignitaly') {
      primaryUrlFn = openTopoUrl;
      fallbackUrlFn1 = osmFrUrl;
      fallbackUrlFn2 = osmStdUrl;
      overlayUrlFn = waymarkedHikingUrl;
      attributionText = '© Topographie OpenTopoMap • Sentiers CAI (Club Alpino Italiano)';
    } else if (mapLayer === 'ignluxembourg') {
      primaryUrlFn = ignLuxembourgUrl;
      fallbackUrlFn1 = openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© ACT Geoportail.lu (Luxembourg Topo 1:20 000)';
    } else if (mapLayer === 'ignnorway') {
      primaryUrlFn = ignNorwayUrl;
      fallbackUrlFn1 = openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© Kartverket (Norvège Topo)';
    } else if (mapLayer === 'ignplan') {
      if (isInsideFrance) {
        primaryUrlFn = ignPlanUrl;
        fallbackUrlFn1 = osmFrUrl;
        fallbackUrlFn2 = openTopoUrl;
        attributionText = '© IGN France - Plan Numérique v2';
      } else {
        primaryUrlFn = openTopoUrl;
        fallbackUrlFn1 = osmFrUrl;
        fallbackUrlFn2 = osmStdUrl;
        attributionText = '© OpenTopoMap / OpenStreetMap';
      }
    } else if (mapLayer === 'grmap') {
      primaryUrlFn = isInsideFrance ? ignPlanUrl : osmFrUrl;
      fallbackUrlFn1 = osmFrUrl;
      fallbackUrlFn2 = osmStdUrl;
      overlayUrlFn = waymarkedHikingUrl;
      attributionText = '© IGN France (Fond épuré) • Réseau GR® : Waymarked Trails';
    } else if (mapLayer === 'opentopo') {
      primaryUrlFn = openTopoUrl;
      fallbackUrlFn1 = isInsideFrance ? ignTop25Url : osmFrUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© OpenTopoMap / OpenStreetMap';
    } else if (mapLayer === 'osmfr') {
      primaryUrlFn = osmFrUrl;
      fallbackUrlFn1 = isInsideFrance ? ignTop25Url : openTopoUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© OpenStreetMap France';
    } else if (mapLayer === 'satellite') {
      primaryUrlFn = esriSatUrl;
      fallbackUrlFn1 = isInsideFrance ? ignTop25Url : osmStdUrl;
      fallbackUrlFn2 = osmStdUrl;
      attributionText = '© Esri World Imagery / IGN';
    } else {
      // 'igntop25' ou 'ign' par défaut : Vrai IGN TOP 25 officiel pour la France
      if (isInsideFrance) {
        primaryUrlFn = ignTop25Url;
        fallbackUrlFn1 = ignPlanUrl; // secours si besoin
        fallbackUrlFn2 = osmFrUrl;   // secours pour la mer / côtes
        attributionText = '© IGN France - Carte TOPO 25 (SCAN 25®)';
      } else {
        primaryUrlFn = openTopoUrl;
        fallbackUrlFn1 = osmFrUrl;
        fallbackUrlFn2 = osmStdUrl;
        attributionText = '© OpenTopoMap / OpenStreetMap';
      }
    }

    // Chargement d'une image avec délai maximal (évite les requêtes bloquées)
    const fetchTileImage = (url, timeoutMs = 8000) => {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        let settled = false;
        const timer = setTimeout(() => {
          if (!settled) { settled = true; img.src = ''; resolve(null); }
        }, timeoutMs);
        img.onload = () => {
          if (settled) return;
          settled = true; clearTimeout(timer); resolve(img);
        };
        img.onerror = () => {
          if (settled) return;
          settled = true; clearTimeout(timer); resolve(null);
        };
        img.src = url;
      });
    };
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));

    // Fonction de chargement résiliente pour chaque tuile :
    // le fournisseur principal (ex: IGN) est réessayé plusieurs fois avant de basculer
    // sur un fournisseur de secours, pour garder un style cartographique homogène.
    const loadTile = async (tileX, tileY) => {
      const px = isExactFit ? ((tileX - minTileX) * 256 * scaleX) : (centerPixelX + (tileX - centerTileX) * 256);
      const py = isExactFit ? ((tileY - minTileY) * 256 * scaleY) : (centerPixelY + (tileY - centerTileY) * 256);
      const drawW = isExactFit ? (256 * scaleX + 0.6) : 256;
      const drawH = isExactFit ? (256 * scaleY + 0.6) : 256;

      const draw = (img, isBaseForGr = false) => {
        try {
          ctx.save();
          if (isBaseForGr) {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(px, py, drawW, drawH);
            ctx.filter = 'grayscale(82%) brightness(108%) contrast(85%)';
            ctx.globalAlpha = 0.58;
          }
          ctx.drawImage(img, px, py, drawW, drawH);
          ctx.restore();
        } catch (e) {}
      };

      let baseDrawn = false;
      // 1. Fournisseur principal : 3 tentatives avec temporisation progressive
      const retryDelays = [0, 600, 1500];
      for (const delay of retryDelays) {
        if (delay) await sleep(delay);
        const img = await fetchTileImage(primaryUrlFn(tileX, tileY, zoom));
        if (img) { draw(img, mapLayer === 'grmap'); baseDrawn = true; break; }
      }

      // 2. Secours uniquement si le principal reste indisponible (ex: mer hors couverture IGN)
      if (!baseDrawn) {
        for (const fn of [fallbackUrlFn1, fallbackUrlFn2]) {
          if (!fn) continue;
          const img = await fetchTileImage(fn(tileX, tileY, zoom));
          if (img) { draw(img, mapLayer === 'grmap'); baseDrawn = true; break; }
        }
      }

      // 3. Surcouche éventuelle (ex: Réseau GR® Waymarked Trails sur fond épuré)
      if (overlayUrlFn && zoom <= 18) {
        const ovImg = await fetchTileImage(overlayUrlFn(tileX, tileY, zoom));
        if (ovImg) draw(ovImg);
      }
    };

    // File d'attente des tuiles, triées du centre vers l'extérieur
    const tileQueue = [];
    for (let tx = 0; tx < tilesAcross; tx++) {
      for (let ty = 0; ty < tilesDown; ty++) {
        tileQueue.push([startTileX + tx, startTileY + ty]);
      }
    }
    tileQueue.sort((a, b) =>
      Math.hypot(a[0] + 0.5 - centerTileX, a[1] + 0.5 - centerTileY) -
      Math.hypot(b[0] + 0.5 - centerTileX, b[1] + 0.5 - centerTileY)
    );

    // Téléchargement avec 6 requêtes simultanées maximum (évite la limitation du serveur IGN)
    const CONCURRENCY = 6;
    const worker = async () => {
      while (tileQueue.length > 0) {
        const [x, y] = tileQueue.shift();
        await loadTile(x, y);
      }
    };
    const workers = [];
    for (let i = 0; i < CONCURRENCY; i++) workers.push(worker());

    // Attendre jusqu'à 45 secondes max (grands formats A3)
    await Promise.race([
      Promise.all(workers),
      new Promise(r => setTimeout(r, 45000))
    ]);

    // Helper: conversion (lat, lon) vers pixels canvas
    const latLonToPixel = (lat, lon) => {
      if (isExactFit) {
        const tx = lon2tile(lon, zoom);
        const ty = lat2tile(lat, zoom);
        return {
          x: ((tx - minTileX) / spanTileX) * imgWidth,
          y: ((ty - minTileY) / spanTileY) * imgHeight
        };
      }
      const tx = lon2tile(lon, zoom);
      const ty = lat2tile(lat, zoom);
      return {
        x: centerPixelX + (tx - centerTileX) * 256,
        y: centerPixelY + (ty - centerTileY) * 256
      };
    };

    // 0. Carroyage UTM kilométrique (si activé)
    if (typeof MapManager !== 'undefined' && options && options.showUtmGrid !== false) {
      try {
        const centerUtm = MapManager.latLonToUtm(centerLat, centerLon);
        const zone = centerUtm.zone;

        const utmSW = MapManager.latLonToUtm(minLat, minLon);
        const utmNE = MapManager.latLonToUtm(maxLat, maxLon);
        const utmNW = MapManager.latLonToUtm(maxLat, minLon);
        const utmSE = MapManager.latLonToUtm(minLat, maxLon);

        const minE = Math.min(utmSW.easting, utmNE.easting, utmNW.easting, utmSE.easting);
        const maxE = Math.max(utmSW.easting, utmNE.easting, utmNW.easting, utmSE.easting);
        const minN = Math.min(utmSW.northing, utmNE.northing, utmNW.northing, utmSE.northing);
        const maxN = Math.max(utmSW.northing, utmNE.northing, utmNW.northing, utmSE.northing);

        let step = 1000;
        if (zoom <= 9) step = 10000;
        else if (zoom <= 12) step = 2000;
        else step = 1000;

        const startE = Math.floor(minE / step) * step;
        const endE = Math.ceil(maxE / step) * step;
        const startN = Math.floor(minN / step) * step;
        const endN = Math.ceil(maxN / step) * step;

        const countE = Math.round((endE - startE) / step);
        const countN = Math.round((endN - startN) / step);

        if (countE <= 60 && countN <= 60 && countE >= 1 && countN >= 1) {
          ctx.save();
          const nSteps = 6;

          // 1. Liseré sous-jacent blanc pour contraste maximal sur forêts, reliefs et rochers
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
          ctx.lineWidth = 3;
          ctx.setLineDash([]);

          for (let e = startE; e <= endE; e += step) {
            ctx.beginPath();
            let started = false;
            for (let s = 0; s <= nSteps; s++) {
              const currN = startN + (s / nSteps) * (endN - startN);
              const ll = MapManager.utmToLatLon(e, currN, zone, centerLat >= 0);
              const pix = latLonToPixel(ll.lat, ll.lon);
              if (!started) {
                ctx.moveTo(pix.x, pix.y);
                started = true;
              } else {
                ctx.lineTo(pix.x, pix.y);
              }
            }
            ctx.stroke();
          }

          for (let n = startN; n <= endN; n += step) {
            ctx.beginPath();
            let started = false;
            for (let s = 0; s <= nSteps; s++) {
              const currE = startE + (s / nSteps) * (endE - startE);
              const ll = MapManager.utmToLatLon(currE, n, zone, centerLat >= 0);
              const pix = latLonToPixel(ll.lat, ll.lon);
              if (!started) {
                ctx.moveTo(pix.x, pix.y);
                started = true;
              } else {
                ctx.lineTo(pix.x, pix.y);
              }
            }
            ctx.stroke();
          }

          // 2. Lignes principales Bleu Cartographique TOP 25
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([]);

          // Lignes verticales (Easting)
          for (let e = startE; e <= endE; e += step) {
            ctx.beginPath();
            let started = false;
            for (let s = 0; s <= nSteps; s++) {
              const currN = startN + (s / nSteps) * (endN - startN);
              const ll = MapManager.utmToLatLon(e, currN, zone, centerLat >= 0);
              const pix = latLonToPixel(ll.lat, ll.lon);
              if (!started) {
                ctx.moveTo(pix.x, pix.y);
                started = true;
              } else {
                ctx.lineTo(pix.x, pix.y);
              }
            }
            ctx.stroke();

            // Label kilométrique en bordure supérieure (toujours dégagée) et inférieure
            const botLL = MapManager.utmToLatLon(e, startN, zone, centerLat >= 0);
            const botPix = latLonToPixel(botLL.lat, botLL.lon);
            if (botPix.x >= 30 && botPix.x <= imgWidth - 30) {
              const labelText = String(Math.round(e / 1000));
              ctx.font = 'bold 12px monospace';
              const textW = ctx.measureText(labelText).width;
              const boxW = Math.max(textW + 10, 32);
              const boxH = 16;

              // Bordure haute (invariablement visible)
              ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
              ctx.fillRect(botPix.x - boxW / 2, 4, boxW, boxH);
              ctx.strokeStyle = '#0284c7';
              ctx.lineWidth = 1.2;
              ctx.strokeRect(botPix.x - boxW / 2, 4, boxW, boxH);
              ctx.fillStyle = '#0369a1';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(labelText, botPix.x, 4 + boxH / 2);

              // Bordure basse (si non recouverte par les badges d'angle)
              if (botPix.x > 280 && botPix.x < imgWidth - 250) {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
                ctx.fillRect(botPix.x - boxW / 2, imgHeight - boxH - 4, boxW, boxH);
                ctx.strokeStyle = '#0284c7';
                ctx.lineWidth = 1.2;
                ctx.strokeRect(botPix.x - boxW / 2, imgHeight - boxH - 4, boxW, boxH);
                ctx.fillStyle = '#0369a1';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(labelText, botPix.x, imgHeight - boxH / 2 - 4);
              }
            }
          }

          // Lignes horizontales (Northing)
          for (let n = startN; n <= endN; n += step) {
            ctx.beginPath();
            let started = false;
            for (let s = 0; s <= nSteps; s++) {
              const currE = startE + (s / nSteps) * (endE - startE);
              const ll = MapManager.utmToLatLon(currE, n, zone, centerLat >= 0);
              const pix = latLonToPixel(ll.lat, ll.lon);
              if (!started) {
                ctx.moveTo(pix.x, pix.y);
                started = true;
              } else {
                ctx.lineTo(pix.x, pix.y);
              }
            }
            ctx.stroke();

            // Label kilométrique en bordure gauche
            const leftLL = MapManager.utmToLatLon(startE, n, zone, centerLat >= 0);
            const leftPix = latLonToPixel(leftLL.lat, leftLL.lon);
            if (leftPix.y >= 30 && leftPix.y <= imgHeight - 30) {
              const labelText = String(Math.round(n / 1000));
              ctx.font = 'bold 12px monospace';
              const textW = ctx.measureText(labelText).width;
              const boxW = Math.max(textW + 10, 42);
              const boxH = 16;
              ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
              ctx.fillRect(4, leftPix.y - boxH / 2, boxW, boxH);
              ctx.strokeStyle = '#0284c7';
              ctx.lineWidth = 1.2;
              ctx.strokeRect(4, leftPix.y - boxH / 2, boxW, boxH);
              ctx.fillStyle = '#0369a1';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(labelText, 4 + boxW / 2, leftPix.y);
            }
          }

          ctx.restore();
        }
      } catch (e) {
        console.warn("Erreur tracé carroyage UTM :", e);
      }
    }

    // Dessiner le tracé GPX avec contraste et style personnalisable (couleur, épaisseur, opacité)
    const widthScale = Math.max(0.4, Math.min(3.0, Number(options.trackWidthScale) || 1.0));
    const opacityVal = Math.max(0.15, Math.min(1.0, (options.trackOpacity != null && !isNaN(Number(options.trackOpacity))) ? Number(options.trackOpacity) : 1.0));

    const tracksToDraw = (hike.tracks && hike.tracks.length > 0)
      ? hike.tracks
      : (hike.points && hike.points.length > 0 ? [{
          name: hike.name || 'Tracé GPX',
          points: hike.points,
          color: trackColor || '#1d4ed8',
          startPoint: hike.startPoint || { lat: hike.points[0].lat, lon: hike.points[0].lon },
          endPoint: hike.endPoint || { lat: hike.points[hike.points.length - 1].lat, lon: hike.points[hike.points.length - 1].lon },
          isLoop: !!hike.isLoop,
          distance: hike.distance || hike.distanceKm || null
        }] : []);

    if (tracksToDraw.length > 0) {
      // Mode Corridor : masque la carte en blanc pur au-delà du rayon demandé autour du sentier
      if (options && options.trackFraming === 'corridor') {
        const corrRadM = Math.max(50, Math.min(2000, Number(options.corridorRadiusM) || 350));
        const mPerPx = (40075016.686 * Math.cos((centerLat * Math.PI) / 180)) / (256 * Math.pow(2, zoom) * (isExactFit ? scaleX : 1.0));
        const radiusPx = Math.max(18, Math.round(corrRadM / Math.max(0.1, mPerPx)));
        const borderExpand = Math.max(3, Math.round(imgWidth / 450));

        const maskCanvas = document.createElement('canvas');
        maskCanvas.width = imgWidth;
        maskCanvas.height = imgHeight;
        const mCtx = maskCanvas.getContext('2d');

        const borderCanvas = document.createElement('canvas');
        borderCanvas.width = imgWidth;
        borderCanvas.height = imgHeight;
        const bCtx = borderCanvas.getContext('2d');

        mCtx.lineCap = 'round';
        mCtx.lineJoin = 'round';
        mCtx.strokeStyle = '#000000';
        mCtx.fillStyle = '#000000';
        mCtx.lineWidth = radiusPx * 2;

        bCtx.lineCap = 'round';
        bCtx.lineJoin = 'round';
        bCtx.strokeStyle = 'rgba(100, 116, 139, 0.55)';
        bCtx.fillStyle = 'rgba(100, 116, 139, 0.55)';
        bCtx.lineWidth = (radiusPx * 2) + borderExpand;

        tracksToDraw.forEach(trk => {
          const pts = trk && trk.points;
          if (!pts || pts.length === 0) return;
          const pix = pts.map(p => latLonToPixel(p.lat, p.lon));
          if (pix.length === 1) {
            mCtx.beginPath();
            mCtx.arc(pix[0].x, pix[0].y, radiusPx, 0, Math.PI * 2);
            mCtx.fill();
            bCtx.beginPath();
            bCtx.arc(pix[0].x, pix[0].y, radiusPx + borderExpand / 2, 0, Math.PI * 2);
            bCtx.fill();
          } else {
            mCtx.beginPath();
            mCtx.moveTo(pix[0].x, pix[0].y);
            bCtx.beginPath();
            bCtx.moveTo(pix[0].x, pix[0].y);
            for (let i = 1; i < pix.length; i++) {
              mCtx.lineTo(pix[i].x, pix[i].y);
              bCtx.lineTo(pix[i].x, pix[i].y);
            }
            mCtx.stroke();
            bCtx.stroke();
          }
        });

        ctx.save();
        ctx.globalCompositeOperation = 'destination-in';
        ctx.drawImage(maskCanvas, 0, 0);
        ctx.globalCompositeOperation = 'destination-over';
        ctx.drawImage(borderCanvas, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, imgWidth, imgHeight);
        ctx.restore();

        maskCanvas.width = 0;
        maskCanvas.height = 0;
        borderCanvas.width = 0;
        borderCanvas.height = 0;
      }

      const isMultiTrack = tracksToDraw.length > 1;
      // Échelle proportionnelle maîtrisée (ne devient plus gigantesque en HD / A3)
      const trkScale = Math.max(0.85, Math.min(2.2, imgWidth / 1200));

      // Calque temporaire pour appliquer l'opacité globale proprement (sans voir le halo à travers le trait)
      let strokeCanvas = null;
      let sCtx = ctx;
      if (opacityVal < 0.99) {
        strokeCanvas = document.createElement('canvas');
        strokeCanvas.width = imgWidth;
        strokeCanvas.height = imgHeight;
        sCtx = strokeCanvas.getContext('2d');
      }

      // Fonction utilitaire de décalage latéral perpendiculaire (en pixels canvas)
      // Permet de distinguer nettement 2 ou 3 traces qui se chevauchent sur un même sentier
      const buildOffsetPixels = (pts, offsetPx) => {
        const raw = pts.map(p => latLonToPixel(p.lat, p.lon));
        if (!offsetPx || raw.length < 2) return raw;
        const out = [];
        for (let i = 0; i < raw.length; i++) {
          const prev = raw[Math.max(0, i - 1)];
          const next = raw[Math.min(raw.length - 1, i + 1)];
          const dx = next.x - prev.x;
          const dy = next.y - prev.y;
          const len = Math.hypot(dx, dy);
          if (len > 0.001) {
            const nx = -dy / len;
            const ny = dx / len;
            out.push({ x: raw[i].x + nx * offsetPx, y: raw[i].y + ny * offsetPx });
          } else {
            out.push(raw[i]);
          }
        }
        return out;
      };

      const multiOffsets = tracksToDraw.length === 2
        ? [-2.4 * trkScale * widthScale, 2.4 * trkScale * widthScale]
        : (tracksToDraw.length >= 3 ? [-3.4 * trkScale * widthScale, 0, 3.4 * trkScale * widthScale] : [0]);

      const markerInfos = [];

      tracksToDraw.forEach((trk, trkIdx) => {
        const pts = trk.points;
        if (!pts || pts.length === 0) return;
        const curColor = (!isMultiTrack && trackColor) ? trackColor : (trk.color || trackColor || '#1d4ed8');
        markerInfos.push({ trk, trkIdx, pts, curColor });

        // Épaisseurs personnalisables (style carte topo IGN) :
        const outerW = isMultiTrack ? 0 : Math.max(2.6, 6.2 * trkScale * widthScale);
        const haloW = isMultiTrack ? Math.max(2.0, 4.0 * trkScale * widthScale) : Math.max(2.2, 4.8 * trkScale * widthScale);
        const mainW = isMultiTrack ? Math.max(1.2, 2.4 * trkScale * widthScale) : Math.max(1.4, 3.0 * trkScale * widthScale);

        const offsetPx = isMultiTrack ? (multiOffsets[trkIdx] || 0) : 0;
        const pixPts = buildOffsetPixels(pts, offsetPx);

        // 1. Ombre externe très discrète (mono-trace uniquement)
        if (outerW > 0) {
          sCtx.beginPath();
          sCtx.moveTo(pixPts[0].x, pixPts[0].y);
          for (let i = 1; i < pixPts.length; i++) {
            sCtx.lineTo(pixPts[i].x, pixPts[i].y);
          }
          sCtx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
          sCtx.lineWidth = outerW;
          sCtx.lineCap = 'round';
          sCtx.lineJoin = 'round';
          sCtx.stroke();
        }

        // 2. Halo blanc fin protecteur (détache nettement chaque trace du fond IGN)
        sCtx.beginPath();
        sCtx.moveTo(pixPts[0].x, pixPts[0].y);
        for (let i = 1; i < pixPts.length; i++) {
          sCtx.lineTo(pixPts[i].x, pixPts[i].y);
        }
        sCtx.strokeStyle = isMultiTrack ? 'rgba(255, 255, 255, 0.88)' : '#ffffff';
        sCtx.lineWidth = haloW;
        sCtx.lineCap = 'round';
        sCtx.lineJoin = 'round';
        sCtx.stroke();

        // 3. Tracé principal fin et net avec sa propre couleur
        sCtx.beginPath();
        sCtx.moveTo(pixPts[0].x, pixPts[0].y);
        for (let i = 1; i < pixPts.length; i++) {
          sCtx.lineTo(pixPts[i].x, pixPts[i].y);
        }
        sCtx.strokeStyle = curColor;
        sCtx.lineWidth = mainW;
        sCtx.lineCap = 'round';
        sCtx.lineJoin = 'round';
        sCtx.stroke();

        // 4. Chevrons directionnels proportionnés
        let accumulatedDist = 0;
        const arrowSpacing = Math.round((isMultiTrack ? 115 : 90) * trkScale);
        for (let i = 1; i < pixPts.length; i++) {
          const p1 = pixPts[i - 1];
          const p2 = pixPts[i];
          const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
          accumulatedDist += segLen;
          if (accumulatedDist >= arrowSpacing && segLen > 4) {
            accumulatedDist = 0;
            const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
            const midX = (p1.x + p2.x) / 2;
            const midY = (p1.y + p2.y) / 2;
            const chevScale = (isMultiTrack ? 0.65 : 0.8) * trkScale * Math.max(0.75, Math.min(1.45, widthScale));
            sCtx.save();
            sCtx.translate(midX, midY);
            sCtx.rotate(angle);
            sCtx.beginPath();
            sCtx.moveTo(-3.6 * chevScale, -2.8 * chevScale);
            sCtx.lineTo(2.4 * chevScale, 0);
            sCtx.lineTo(-3.6 * chevScale, 2.8 * chevScale);
            sCtx.strokeStyle = '#ffffff';
            sCtx.lineWidth = Math.max(1.2, 1.6 * chevScale);
            sCtx.lineCap = 'round';
            sCtx.lineJoin = 'round';
            sCtx.stroke();
            sCtx.restore();
          }
        }
      });

      if (strokeCanvas) {
        ctx.save();
        ctx.globalAlpha = opacityVal;
        ctx.drawImage(strokeCanvas, 0, 0);
        ctx.restore();
        strokeCanvas.width = 0;
        strokeCanvas.height = 0;
      }

      // 5 & 6. Marqueurs Départ / Arrivée nets par-dessus la trace
      markerInfos.forEach(({ trk, trkIdx, pts, curColor }) => {
        const sPt = trk.startPoint || { lat: pts[0].lat, lon: pts[0].lon };
        const startPix = latLonToPixel(sPt.lat, sPt.lon);
        const markerR = Math.max(8, Math.round(9 * trkScale));
        ctx.beginPath();
        ctx.arc(startPix.x, startPix.y, markerR, 0, Math.PI * 2);
        ctx.fillStyle = tracksToDraw.length > 1 ? curColor : '#10b981';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.8, Math.round(2.2 * trkScale));
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(markerR * 0.95)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const startLabel = tracksToDraw.length > 1 ? `D${trkIdx + 1}` : 'D';
        ctx.fillText(startLabel, startPix.x, startPix.y + 0.5);

        if (!trk.isLoop && (trk.endPoint || pts.length > 1)) {
          const ePt = trk.endPoint || { lat: pts[pts.length - 1].lat, lon: pts[pts.length - 1].lon };
          const endPix = latLonToPixel(ePt.lat, ePt.lon);
          ctx.beginPath();
          ctx.arc(endPix.x, endPix.y, markerR, 0, Math.PI * 2);
          ctx.fillStyle = '#ef4444';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(1.8, Math.round(2.2 * trkScale));
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = `bold ${Math.round(markerR * 0.95)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const endLabel = tracksToDraw.length > 1 ? `A${trkIdx + 1}` : 'A';
          ctx.fillText(endLabel, endPix.x, endPix.y + 0.5);
        }
      });

      // 7. Légende élégante en bas à gauche
      const legendBottomPad = (options && Number.isFinite(options.canvasBottomOffsetPx)) ? options.canvasBottomOffsetPx : 0;
      const legBaseY = imgHeight - legendBottomPad;
      if (tracksToDraw.length === 1) {
        const finalTrackColor = trackColor || tracksToDraw[0].color || '#1d4ed8';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        if (ctx.roundRect) {
          ctx.roundRect(10, legBaseY - 30, 260, 22, 5);
        } else {
          ctx.rect(10, legBaseY - 30, 260, 22);
        }
        ctx.fill();

        ctx.beginPath();
        ctx.arc(22, legBaseY - 19, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#10b981';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(92, legBaseY - 19, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.save();
        ctx.globalAlpha = opacityVal;
        const swatchH = Math.max(2, Math.min(5.5, 3 * widthScale));
        ctx.beginPath();
        ctx.moveTo(160, legBaseY - 19);
        ctx.lineTo(182, legBaseY - 19);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = swatchH + 2;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(160, legBaseY - 19);
        ctx.lineTo(182, legBaseY - 19);
        ctx.strokeStyle = finalTrackColor;
        ctx.lineWidth = swatchH;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText("Départ", 32, legBaseY - 16);
        ctx.fillText("Arrivée", 102, legBaseY - 16);
        ctx.fillText("Tracé GPX", 190, legBaseY - 16);
      } else {
        // Multi-traces : cartouche de légende multi-parcours
        const badgeWidth = Math.min(imgWidth - 20, tracksToDraw.length * 190 + 20);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.90)';
        if (ctx.roundRect) {
          ctx.roundRect(10, legBaseY - 30, badgeWidth, 22, 5);
        } else {
          ctx.rect(10, legBaseY - 30, badgeWidth, 22);
        }
        ctx.fill();

        let curX = 18;
        tracksToDraw.forEach((trk, idx) => {
          const trkColor = trk.color || '#1d4ed8';
          // Pastille départ
          ctx.beginPath();
          ctx.arc(curX, legBaseY - 19, 5, 0, Math.PI * 2);
          ctx.fillStyle = trkColor;
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 7px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`D${idx + 1}`, curX, legBaseY - 18.5);

          // Trait de couleur
          ctx.beginPath();
          ctx.moveTo(curX + 9, legBaseY - 19);
          ctx.lineTo(curX + 25, legBaseY - 19);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(curX + 9, legBaseY - 19);
          ctx.lineTo(curX + 25, legBaseY - 19);
          ctx.strokeStyle = trkColor;
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Libellé de la trace
          let nameStr = trk.name || `Trace ${idx + 1}`;
          if (nameStr.length > 15) nameStr = nameStr.substring(0, 13) + '…';
          if (trk.distance) nameStr += ` (${trk.distance}k)`;

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';
          ctx.fillText(nameStr, curX + 30, legBaseY - 16);

          curX += 185;
        });
      }
    }

    // 6. Mention de copyright & Échelle cartographique en bas à droite
    if (!(options && options.hideCanvasAttribution)) {
      const metersPerPixel = (40075016.686 * Math.cos((centerLat * Math.PI) / 180)) / (256 * Math.pow(2, zoom) * (isExactFit ? scaleX : 1.0));
      const pxPerMeter = (options && Number(options.paperWidthMm) > 0)
        ? ((imgWidth / Number(options.paperWidthMm)) * 1000)
        : 3779.5275;
      const numericScale = Math.max(500, Math.round((metersPerPixel * pxPerMeter) / 100) * 100);
      let scaleBadgeText = `Échelle ~ 1 : ${this._fmtScaleInt(numericScale)}`;
      if (numericScale >= 21000 && numericScale <= 29000) {
        scaleBadgeText = `Échelle 1 : 25 000 (TOP 25)`;
      }
      const fullAttribution = `${scaleBadgeText} • ${attributionText}`;

      ctx.font = 'bold 9px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      const textWidth = ctx.measureText(fullAttribution).width;
      const leftLegendRight = tracksToDraw.length > 0
        ? (tracksToDraw.length === 1 ? 278 : Math.min(imgWidth - 20, tracksToDraw.length * 190 + 38))
        : 0;
      if ((imgWidth - textWidth - 22) > (leftLegendRight + 12)) {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        if (ctx.roundRect) {
          ctx.roundRect(imgWidth - textWidth - 22, imgHeight - 22, textWidth + 16, 16, 3);
        } else {
          ctx.rect(imgWidth - textWidth - 22, imgHeight - 22, textWidth + 16, 16);
        }
        ctx.fill();

        ctx.fillStyle = '#f8fafc';
        ctx.fillText(fullAttribution, imgWidth - textWidth - 14, imgHeight - 10);
      }
    }

    
    // =========================================================================
    // ANNOTATIONS LIBRES SUR LE FOND DE CARTE PDF (case « Annotations »)
    // =========================================================================
    if (options && options.showAnnotations === true) {
      const annList = Array.isArray(options.annotations)
        ? options.annotations
        : ((typeof window !== 'undefined' && window.MapManagerInstance && typeof window.MapManagerInstance.getPrintableAnnotations === 'function')
            ? window.MapManagerInstance.getPrintableAnnotations()
            : []);

      annList.forEach((ann) => {
        if (!ann || ann.print === false || !ann.text || !String(ann.text).trim()) return;
        const pix = latLonToPixel(Number(ann.lat), Number(ann.lon != null ? ann.lon : ann.lng));
        if (!pix || pix.x < -20 || pix.y < -20 || pix.x > imgWidth + 20 || pix.y > imgHeight + 20) return;

        const color = ann.color || '#dc2626';
        const scaleMult = ann.fontSize === 'lg' ? 1.25 : (ann.fontSize === 'sm' ? 0.85 : 1.0);
        const fontPx = Math.max(11, Math.round((imgWidth / 135) * scaleMult));
        const dotRad = Math.max(5, Math.round(imgWidth / 240));
        const lines = String(ann.text).trim().split(/\r?\n/).slice(0, 4);

        ctx.save();
        ctx.setLineDash([]);
        ctx.font = `bold ${fontPx}px Arial, sans-serif`;
        const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width), 24);
        const padX = 9;
        const padY = 5;
        const lineH = fontPx * 1.28;
        const boxW = maxLineW + padX * 2;
        const boxH = lines.length * lineH + padY * 2;

        let boxX = pix.x + dotRad + 5;
        if (boxX + boxW > imgWidth - 4) boxX = Math.max(4, pix.x - dotRad - 5 - boxW);
        let boxY = Math.max(4, Math.min(imgHeight - boxH - 4, pix.y - boxH / 2));

        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, imgWidth / 520);
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(boxX, boxY, boxW, boxH, 6);
        } else {
          ctx.rect(boxX, boxY, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        lines.forEach((line, li) => {
          ctx.fillText(line, boxX + padX, boxY + padY + lineH * (li + 0.5));
        });

        ctx.beginPath();
        ctx.arc(pix.x, pix.y, dotRad, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();
      });
    }

    // =========================================================================
    // DESSIN VECTORIEL DES LIGNES DE CAP (1 A 3 CAPS SIMULTANES SUR LE FOND DE CARTE PDF)
    // =========================================================================
    // =========================================================================
    // WAYPOINTS (POINTS D'INTÉRÊT) SUR LE FOND DE CARTE PDF (case « Waypoints »)
    // =========================================================================
    if (options && options.showWaypoints === true) {
      let wptList = [];
      if (Array.isArray(options.waypoints) && options.waypoints.length > 0) {
        wptList = options.waypoints;
      } else if (hike && Array.isArray(hike.waypoints) && hike.waypoints.length > 0) {
        wptList = hike.waypoints;
      } else if (hike && hike.rawGpx && typeof GPXParser !== 'undefined') {
        try { wptList = GPXParser.parse(hike.rawGpx, hike.filename || 'trace.gpx').waypoints || []; } catch (e) { wptList = []; }
      }

      const wptRad = Math.max(7, Math.round(imgWidth / 190));
      const wptFont = Math.max(11, Math.round(imgWidth / 150));
      let wptNum = 0;
      wptList.forEach((wp) => {
        if (!wp || wp.lat == null || (wp.lon == null && wp.lng == null)) return;
        const pix = latLonToPixel(Number(wp.lat), Number(wp.lon != null ? wp.lon : wp.lng));
        if (!pix || pix.x < -10 || pix.y < -10 || pix.x > imgWidth + 10 || pix.y > imgHeight + 10) return;
        wptNum++;
        const wName = String(wp.name && String(wp.name).trim() ? String(wp.name).trim() : ('Waypoint ' + wptNum)).slice(0, 48);

        ctx.save();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(pix.x, pix.y, wptRad, 0, Math.PI * 2);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        ctx.lineWidth = Math.max(2, wptRad / 3.2);
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(pix.x, pix.y, wptRad * 0.38, 0, Math.PI * 2);
        ctx.fillStyle = '#7c2d12';
        ctx.fill();

        ctx.font = `bold ${wptFont}px Arial, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(wName).width;
        const boxW = tw + 12;
        const boxH = wptFont * 1.65;
        let boxX = pix.x + wptRad + 4;
        if (boxX + boxW > imgWidth - 4) boxX = pix.x - wptRad - 4 - boxW;
        let boxY = pix.y - boxH / 2;
        boxY = Math.max(2, Math.min(imgHeight - boxH - 2, boxY));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(boxX, boxY, boxW, boxH, 5);
        } else {
          ctx.rect(boxX, boxY, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(wName, boxX + 6, boxY + boxH / 2 + 0.5);
        ctx.restore();
      });
    }

    const bearingsToDraw = (options && options.bearings && options.bearings.length > 0)
      ? options.bearings
      : ((typeof window !== 'undefined' && window.MapManagerInstance && window.MapManagerInstance.bearingMeasurements) ? window.MapManagerInstance.bearingMeasurements : []);

    if (bearingsToDraw && bearingsToDraw.length > 0) {
      bearingsToDraw.forEach((b, bIdx) => {
        const ptA = b.pointA;
        const ptB = b.pointB;
        if (!ptA || !ptB) return;

        const pixA = latLonToPixel(ptA.lat, (ptA.lng != null ? ptA.lng : ptA.lon));
        const pixB = latLonToPixel(ptB.lat, (ptB.lng != null ? ptB.lng : ptB.lon));
        const bColor = b.color || '#059669';
        const capNum = b.num || (bIdx + 1);

        // 1. Casing sombre sous la ligne pour lisibilité optimale sur fond IGN
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pixA.x, pixA.y);
        ctx.lineTo(pixB.x, pixB.y);
        ctx.lineWidth = Math.max(5, Math.round(imgWidth / 220));
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.setLineDash([]);
        ctx.stroke();

        // 2. Ligne de visée de cap colorée en pointillés haute visibilité
        ctx.beginPath();
        ctx.moveTo(pixA.x, pixA.y);
        ctx.lineTo(pixB.x, pixB.y);
        ctx.lineWidth = Math.max(3, Math.round(imgWidth / 360));
        ctx.strokeStyle = bColor;
        ctx.setLineDash([14, 8]);
        ctx.stroke();
        ctx.restore();

        // 3. Pastille Point A (Départ)
        const radA = Math.max(12, Math.round(imgWidth / 120));
        ctx.beginPath();
        ctx.arc(pixA.x, pixA.y, radA, 0, Math.PI * 2);
        ctx.fillStyle = bColor;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(radA * 1.1)}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`A${capNum}`, pixA.x, pixA.y);

        // 4. Pastille Point B (Visée)
        ctx.beginPath();
        ctx.arc(pixB.x, pixB.y, radA, 0, Math.PI * 2);
        ctx.fillStyle = '#0f172a';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = bColor;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `bold ${Math.round(radA * 1.1)}px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`B${capNum}`, pixB.x, pixB.y);

        // 5. Cartouche étiquette au milieu de la ligne
        const midX = (pixA.x + pixB.x) / 2;
        const midY = (pixA.y + pixB.y) / 2;
        const metrics = b.metrics || {};
        const capDeg = metrics.bearingRound != null ? metrics.bearingRound : '?';
        const compass = metrics.compass ? ` (${metrics.compass})` : '';
        const distStr = metrics.distStr ? ` • ${metrics.distStr}` : '';
        const labelText = `🧭 Azimut ${capNum} : ${capDeg}°${compass}${distStr}`;

        const fontSize = Math.max(12, Math.round(imgWidth / 130));
        ctx.font = `bold ${fontSize}px Arial, sans-serif`;
        const textMetrics = ctx.measureText(labelText);
        const padX = 12, padY = 6;
        const boxW = textMetrics.width + padX * 2;
        const boxH = fontSize * 1.8;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
        ctx.strokeStyle = bColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(midX - boxW / 2, midY - boxH / 2, boxW, boxH, 8);
        } else {
          ctx.rect(midX - boxW / 2, midY - boxH / 2, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, midX, midY);
      });
    }

    // Calcul des coordonnées géographiques réelles englobées par l'image
    let renderedBounds;
    if (isExactFit) {
      renderedBounds = [[minLat, minLon], [maxLat, maxLon]];
    } else {
      const tileSpanX = imgWidth / 256;
      const tileSpanY = imgHeight / 256;
      const minTx = centerTileX - tileSpanX / 2;
      const maxTx = centerTileX + tileSpanX / 2;
      const minTy = centerTileY - tileSpanY / 2;
      const maxTy = centerTileY + tileSpanY / 2;

      const tileToLon = (tx, z) => (tx / Math.pow(2, z)) * 360 - 180;
      const tileToLat = (ty, z) => {
        const n = Math.PI - 2 * Math.PI * (ty / Math.pow(2, z));
        return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
      };

      const rMinLon = tileToLon(minTx, zoom);
      const rMaxLon = tileToLon(maxTx, zoom);
      const rMaxLat = tileToLat(minTy, zoom);
      const rMinLat = tileToLat(maxTy, zoom);
      renderedBounds = [[rMinLat, rMinLon], [rMaxLat, rMaxLon]];
    }

    return {
      imgData: canvas.toDataURL('image/jpeg', 0.96),
      canvas: (options && options.returnCanvas) ? canvas : null,
      zoom,
      centerTileX,
      centerTileY,
      imgWidth,
      imgHeight,
      renderedBounds
    };
  }

  /**
   * Find the best corners on the map that have zero collision with the GPS track
   * Returns a list of corners sorted from best (furthest from track, zero collision) to worst
   */
  static findBestCorners(hike, mapW, mapH, cardW, cardH, imgWidth, imgHeight, zoom, centerTileX, centerTileY, renderedBounds = null) {
    const lon2tile = (lon, z) => ((lon + 180) / 360) * Math.pow(2, z);
    const lat2tile = (lat, z) =>
      ((1 - Math.log(Math.tan((lat * Math.PI) / 180) + 1 / Math.cos((lat * Math.PI) / 180)) / Math.PI) / 2) *
      Math.pow(2, z);

    const centerPixelX = imgWidth / 2;
    const centerPixelY = imgHeight / 2;

    let latLonToPix;
    if (renderedBounds && renderedBounds[0] && renderedBounds[1]) {
      const bMinLat = renderedBounds[0][0], bMinLon = renderedBounds[0][1];
      const bMaxLat = renderedBounds[1][0], bMaxLon = renderedBounds[1][1];
      const bMinTx = lon2tile(bMinLon, zoom), bMaxTx = lon2tile(bMaxLon, zoom);
      const bMinTy = lat2tile(bMaxLat, zoom), bMaxTy = lat2tile(bMinLat, zoom);
      const spanX = Math.max(1e-9, bMaxTx - bMinTx);
      const spanY = Math.max(1e-9, bMaxTy - bMinTy);
      latLonToPix = (lat, lon) => ({
        x: ((lon2tile(lon, zoom) - bMinTx) / spanX) * imgWidth,
        y: ((lat2tile(lat, zoom) - bMinTy) / spanY) * imgHeight
      });
    } else {
      latLonToPix = (lat, lon) => {
        const tx = lon2tile(lon, zoom);
        const ty = lat2tile(lat, zoom);
        return {
          x: centerPixelX + (tx - centerTileX) * 256,
          y: centerPixelY + (ty - centerTileY) * 256
        };
      };
    }

    // Candidate corners (relative mm coordinates within the map area)
    const corners = [
      { name: 'top-left', rx: 4, ry: 4 },
      { name: 'top-right', rx: mapW - cardW - 4, ry: 4 },
      { name: 'bottom-right', rx: mapW - cardW - 4, ry: mapH - cardH - 4 },
      { name: 'bottom-left', rx: 4, ry: mapH - cardH - 12 } // Above the bottom-left legend bar
    ];

    const pts = (hike.points && hike.points.length > 0) ? hike.points : [];
    if (pts.length === 0) {
      return corners.map(c => ({ ...c, cardW, cardH, inside: 0, minDist: 9999, score: 100000 }));
    }

    // Sample up to 300 points for high accuracy & fast performance
    const step = Math.max(1, Math.floor(pts.length / 300));
    const sampledPix = [];
    for (let i = 0; i < pts.length; i += step) {
      sampledPix.push(latLonToPix(pts[i].lat, pts[i].lon));
    }

    const scored = corners.map(c => {
      // Convert mm to pixels on canvas
      const cpx = (c.rx / mapW) * imgWidth;
      const cpy = (c.ry / mapH) * imgHeight;
      const cpw = (cardW / mapW) * imgWidth;
      const cph = (cardH / mapH) * imgHeight;

      // 15px security buffer around the card
      const buf = 15;
      const bx1 = cpx - buf;
      const bx2 = cpx + cpw + buf;
      const by1 = cpy - buf;
      const by2 = cpy + cph + buf;

      const ccx = cpx + cpw / 2;
      const ccy = cpy + cph / 2;

      let inside = 0;
      let minDist = 999999;

      for (const p of sampledPix) {
        if (p.x >= bx1 && p.x <= bx2 && p.y >= by1 && p.y <= by2) {
          inside++;
        }
        const d = Math.hypot(p.x - ccx, p.y - ccy);
        if (d < minDist) minDist = d;
      }

      // Priority: 0 points inside, then maximize distance from track
      const score = inside === 0 ? (100000 + minDist) : (-inside * 1000 + minDist);

      return {
        ...c,
        cardW,
        cardH,
        inside,
        minDist,
        score
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored;
  }
}

window.PDFExporter = PDFExporter;
