// Dictionnaire des correspondances commerciales IGN TOP 25 / Série Bleue (OT / ET / SB)

window.IGN_COMMERCIAL_REFS = {

  "085_086": "3245 ET",  // Aubagne / Massif de la Sainte-Baume

  "085_088": "3245 ET",  // Aubagne / La Ciotat

  "087_088": "3346 OT",  // Toulon / Le Gros Cerveau / Mont Faron

  "089_088": "3446 OT",  // Hyères / Ile de Porquerolles

  "091_088": "3446 OT",  // La Londe-les-Maures / Bormes-les-Mimosas

  "065_034": "3218 SB",  // Bourbonne-les-Bains

  "083_086": "3145 ET",  // Marseille / Les Calanques

  "091_086": "3545 OT",  // Saint-Tropez / Sainte-Maxime / Massif des Maures

  "091_084": "3544 ET",  // Fréjus / Saint-Raphaël

  "093_082": "3643 ET",  // Cannes / Grasse

  "095_080": "3742 OT",  // Nice / Monaco / Menton

  "093_056": "3630 OT",  // Chamonix / Mont-Blanc

  "087_086": "3345 OT",  // Signes / Tourves / Brignoles

  "089_086": "3445 OT",  // Le Luc / Cuers

  "083_084": "3144 OT",  // Aix-en-Provence / Sainte-Victoire

  "085_084": "3244 ET",  // Sainte-Victoire

  "089_082": "3442 OT",  // Gorges du Verdon / Moustiers-Sainte-Marie

  "091_082": "3542 ET",  // Castellane / Lac de Castillon

  "095_078": "3841 OT",  // Vallée de la Roya / Vallée de la Bévéra

  "093_078": "3741 OT",  // Vallée de la Vésubie / Mercantour

  "065_032": "3218 SB"   // Bourbonne-les-Bains / Fresnes-sur-Apance

};

const IGN_COMMERCIAL_REFS = window.IGN_COMMERCIAL_REFS || {};

function getSheetCommercialLabel(num, title) {
  if (IGN_COMMERCIAL_REFS[num]) {
    return `${IGN_COMMERCIAL_REFS[num]} • ${title}`;
  }
  if (window.IGN_TOP25_SHEETS) {
    if (!window._ignSheetsByNum) {
      window._ignSheetsByNum = {};
      window.IGN_TOP25_SHEETS.forEach(s => { window._ignSheetsByNum[s.n] = s; });
    }
    const s = window._ignSheetsByNum[num];
    if (s && s.r) {
      return `${s.r} • ${title}`;
    }
  }
  return `TOP 25 ${title}`;
}



/**

 * Leaflet Map Manager with IGN, OpenStreetMap, Clean GPX Polylines & Selection Halo

 * Les Randonneurs Sanaryens - RandoFinder - JLD Apps 2026

 */



class MapManager {

  constructor(mapContainerId) {

    this.containerId = mapContainerId;

    this.map = null;

        // -------------------------------------------------------------

    this.baseLayers = {};

    this.markersLayer = null;

    this.selectionHaloLayer = null;

    this.trackLayer = null;
    this.showWaypointCoords = false;
    this.showWaypointNames = false;

    this.activeTrackPolyline = null;

    this.searchCircle = null;

    this.searchOriginMarker = null;

    this.cursorMarker = null;

    this.clickModeActive = false;



    this.selectedHike = null;

    this.hoveredHike = null;

    this.currentHikesList = [];

    this.onHikeSelectCallback = null;

    this.onHikeHoverCallback = null;

    this.onHikeHoverEndCallback = null;

    this.onSearchOriginChangeCallback = null;

    this.onMapBackgroundClickCallback = null;



    // Default center: Sanary-sur-Mer (43.1189, 5.8033)

    this.searchOrigin = { lat: 43.1189, lon: 5.8033, name: 'Sanary-sur-Mer' };

    this.searchRadiusKm = 100;



    // Area selection state (2-click rectangle print mode)

    this.currentBaseLayer = 'igntop25';

    this.areaSelectionActive = false;

    this.areaSelectionCorner1 = null;

    this.areaSelectionLayer = null;

    this.areaSelectionRect = null;

    this.areaSelectionOnComplete = null;

    this.areaSelectionOnCancel = null;

    this._areaAutoPanTimer = null;
    this._areaPanDelta = null;
    this._stopAreaAutoPan = () => {
      if (this._areaAutoPanTimer) {
        clearInterval(this._areaAutoPanTimer);
        this._areaAutoPanTimer = null;
      }
      this._areaPanDelta = null;
    };



    // Carroyage UTM & HUD

    this.utmGridLayer = null;

    this._lastCoords = null;

    this._cursorRafId = null;

    this._pendingCursorLatLng = null;

    this._isProgrammaticZoom = false;



    // Mesure de Cap / Azimut (2 clics entre Point A et Point B)

    this.bearingMeasurementActive = false;

    this.bearingMeasurements = [];

    this.bearingPointA = null;

    this.bearingPointB = null;

    this.bearingLayer = null;

    this.bearingPreviewLine = null;

    // Annotations libres sur la carte (imprimables ou non en PDF)
    this.annotationModeActive = false;
    this.mapAnnotations = [];
    this.annotationLayer = null;



    // Mesure d'itinéraire par clics successifs

    this.measurePathActive = false;

    this.measureAutoRoute = false;

    this.measureSegments = [];

    this._isProcessingMeasure = false;

    this.isHudMinimized = false;

    this.measurePoints = [];

    this.measureMarkers = [];

    this.measurePolyline = null;

    this.measurePreviewLine = null;

    this.measureLayer = null;

    this._onMeasureMouseMove = null;

    this.measureTotalDistance = 0;

    this._onBearingMouseMove = null;

    this._onBearingKeyDown = null;



    // Altimétrie en direct (IGN RGE Alti® & Open-Meteo)

    this._elevationCache = new Map();

    this._cityCache = new Map();

    this._cityAbortCtrl = null;

    this._cityTimeout = null;

    this.currentCity = '';

    this._elevationDebounceTimer = null;

    this._elevationAbortCtrl = null;

    this._currentElevation = null;



    // Date edition carte papier IGN (Scan 25 WFS graphe_scan25)

    this._ignSheetCache = new Map();

    this._ignSheetTimeout = null;

    this._sheetsCache = new Map();

    this._sheetsTimeout = null;

    // Surcouche et interrogation interactive du Cadastre
    this.cadastreLayer = null;
    this.cadastreHighlightLayer = null;
    this._cadastrePopup = null;
    this._cadastreAbortController = null;
    this.savedCadastreParcels = [];
    this.savedParcelsLayerGroup = null;
    this.isCadastrePanelMinimized = false;
    this.isParcelInfoMinimized = false;
    this.currentParcelInfoData = null;
    this._selectedCommuneInsee = null;
    this._selectedCommuneNom = null;
    this._lastQueriedParcel = null;

    this.currentBaseLayer = 'igntop25';

    this._currentIgnAttribution = '&copy; IGN France - Carte TOPO 25 (SCAN 25® • <span id="ign-paper-date-badge" class="font-bold text-slate-700 hover:text-sky-600 cursor-pointer" onclick="window.MapManagerInstance && window.MapManagerInstance.togglePaperSheetBounds()" title="Feuille IGN : TOULON (087_088) • Édition papier : 2020 • Cliquer pour afficher/masquer les limites papier">Édition papier : 2020</span>)';

  }



  init() {

    if (this.map) return;



    // 1. Define Base Layers

    // Véritable IGN TOP 25 officiel (Scan 25 Touristique papier avec balisages GR® roses et rochers)

    
    // Rechargement automatique des tuiles en cas de micro-coupure réseau IGN
    const attachTileAutoRetry = (layer, maxRetries = 2, delayMs = 600) => {
      if (!layer) return;
      layer.on('tileerror', (error) => {
        const tile = error.tile;
        if (!tile) return;
        const count = parseInt(tile.dataset.retryCount || '0', 10);
        if (count < maxRetries) {
          tile.dataset.retryCount = count + 1;
          setTimeout(() => {
            const rawSrc = tile.src.split('&_retry=')[0];
            const sep = rawSrc.includes('?') ? '&' : '?';
            tile.src = `${rawSrc}${sep}_retry=${count + 1}_${Date.now()}`;
          }, delayMs);
        }
      });
    };

    const ignTop25 = L.tileLayer('https://data.geopf.fr/private/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.MAPS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fjpeg&apikey=ign_scan_ws', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: this._currentIgnAttribution

    });



    const ignPlan = L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fpng', {

      maxZoom: 19,

      attribution: '&copy; IGN France - Plan Numérique v2'

    });



    const osmFr = L.tileLayer('https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png', {

      maxZoom: 19,

      subdomains: 'abc',

      attribution: '&copy; OpenStreetMap France'

    });



    const openTopo = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {

      maxZoom: 19,

      maxNativeZoom: 17,

      subdomains: 'abc',

      attribution: '&copy; OpenTopoMap'

    });



    const esriSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: '&copy; Esri World Imagery (Monde 🌍 & France)'

    });



    const ignSat = L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fjpeg', {

      maxZoom: 19,

      attribution: '&copy; IGN France (BD ORTHO® 20 cm)'

    });



    // Carte des GR sur fond épuré (IGN Plan v2 atténué monochrome + Esri Light Gray + Waymarked Trails Hiking)

    const esriLightGray = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {

      maxZoom: 19,

      maxNativeZoom: 16,

      attribution: '&copy; Esri, HERE, Garmin'

    });

    const ignPlanEpure = L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fpng', {

      maxZoom: 19,

      opacity: 0.58,

      className: 'leaflet-layer-epure',

      attribution: '&copy; IGN France (Fond Plan épuré)'

    });

    const waymarkedGrOverlay = (typeof GrManager !== 'undefined' && GrManager.createFilteredGrTileLayer)

      ? GrManager.createFilteredGrTileLayer()

      : L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', {

          maxZoom: 19,

          maxNativeZoom: 18,

          opacity: 0.92,

          attribution: '&copy; Waymarked Trails (Réseau GR® & Sentiers balisés)'

        });

    this.waymarkedGrOverlay = waymarkedGrOverlay;

    const grMapLayer = L.layerGroup([esriLightGray, ignPlanEpure, waymarkedGrOverlay]);

    // Références directes vers les couches de fond pour gestion fine et cohérence des attributions
    this.ignTop25Layer = ignTop25;
    this.ignPlanLayer = ignPlan;
    this.osmFrLayer = osmFr;
    this.openTopoLayer = openTopo;
    this.esriSatLayer = esriSat;
    this.ignSatLayer = ignSat;
    this.esriLightGrayLayer = esriLightGray;
    this.ignPlanEpureLayer = ignPlanEpure;
    this.grMapLayer = grMapLayer;



    // -------------------------------------------------------------

    // DRAPEAUX SVG VECTORIELS (Compatibilité 100% Windows, Mac & Mobile)

    // -------------------------------------------------------------

    const flagFr = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 2'%3E%3Crect width='1' height='2' fill='%23002654'/%3E%3Crect x='1' width='1' height='2' fill='%23ffffff'/%3E%3Crect x='2' width='1' height='2' fill='%23ce1126'/%3E%3C/svg%3E";

    const flagDe = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 5 3'%3E%3Crect width='5' height='1' fill='%23000'/%3E%3Crect y='1' width='5' height='1' fill='%23d00'/%3E%3Crect y='2' width='5' height='1' fill='%23ffce00'/%3E%3C/svg%3E";

    const flagAt = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 2'%3E%3Crect width='3' height='2' fill='%23ed2939'/%3E%3Crect y='0.667' width='3' height='0.667' fill='%23fff'/%3E%3C/svg%3E";

    const flagBe = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 2'%3E%3Crect width='1' height='2' fill='%23000'/%3E%3Crect x='1' width='1' height='2' fill='%23ffd90c'/%3E%3Crect x='2' width='1' height='2' fill='%23f31830'/%3E%3C/svg%3E";

    const flagEs = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 2'%3E%3Crect width='3' height='2' fill='%23aa151b'/%3E%3Crect y='0.5' width='3' height='1' fill='%23f1bf00'/%3E%3C/svg%3E";

    const flagIt = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 3 2'%3E%3Crect width='1' height='2' fill='%23009246'/%3E%3Crect x='1' width='1' height='2' fill='%23fff'/%3E%3Crect x='2' width='1' height='2' fill='%23ce2b37'/%3E%3C/svg%3E";

    const flagLu = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 5 3'%3E%3Crect width='5' height='1' fill='%23ea141d'/%3E%3Crect y='1' width='5' height='1' fill='%23fff'/%3E%3Crect y='2' width='5' height='1' fill='%2300a1de'/%3E%3C/svg%3E";

    const flagNo = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 22 16'%3E%3Crect width='22' height='16' fill='%23ba0c2f'/%3E%3Cpath d='M0,8h22M8,0v16' stroke='%23fff' stroke-width='4'/%3E%3Cpath d='M0,8h22M8,0v16' stroke='%2300205b' stroke-width='2'/%3E%3C/svg%3E";

    const flagCh = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%23d52b1e' rx='2'/%3E%3Cpath d='M13,6h6v7h7v6h-7v7h-6v-7h-7v-6h7z' fill='%23fff'/%3E%3C/svg%3E";



    const flagBadge = (dataUri, alt) => `<img src="${dataUri}" alt="${alt}" style="display:inline-block;width:17px;height:12px;vertical-align:middle;margin-right:6px;border-radius:2px;border:1px solid rgba(0,0,0,0.25);box-shadow:0 1px 2px rgba(0,0,0,0.15)">`;



    // -------------------------------------------------------------

    // FONDS NATIONAUX OFFICIELS (France, Limitrophes & Europe)

    // -------------------------------------------------------------

    // 1. Suisse - Swisstopo Pixelkarte 1:25 000 officiel (Open Data Confédération Suisse)

    const swisstopo = L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: '&copy; <a href="https://www.swisstopo.admin.ch" target="_blank">Swisstopo</a>'

    });



    // 2. Espagne - IGN España MTN Mapa Ráster 1:25 000 officiel (Open Data Espagne / CNIG)

    const ignSpain = L.tileLayer('https://www.ign.es/wmts/mapa-raster?request=getTile&layer=MTN&TileMatrixSet=GoogleMapsCompatible&TileMatrix={z}&TileCol={x}&TileRow={y}&format=image/jpeg', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: '&copy; <a href="https://www.ign.es" target="_blank">IGN España - CNIG</a>'

    });



    // 3. Belgique - IGN Belgique CartoWeb Topo 1:25 000 officiel (Open Data Belgique / NGI)

    const ignBelgium = L.tileLayer('https://cartoweb.wmts.ngi.be/1.0.0/topo/default/3857/{z}/{y}/{x}.png', {

      maxZoom: 19,

      maxNativeZoom: 17,

      attribution: '&copy; <a href="https://www.ngi.be" target="_blank">IGN Belgique - CartoWeb</a>'

    });



    // 4. Allemagne - BKG basemap.de Web Raster officiel (Open Data Allemagne)

    const ignGermany = L.tileLayer('https://sgx.geodatenzentrum.de/wmts_basemapde/tile/1.0.0/de_basemapde_web_raster_farbe/default/GLOBAL_WEBMERCATOR/{z}/{y}/{x}.png', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: '&copy; <a href="https://www.bkg.bund.de" target="_blank">BKG / basemap.de</a>'

    });



    // 5. Autriche - Carte de randonnée alpine (Relief Topo & Sentiers balisés ÖAV Alpenverein)

    const austriaTopoBase = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {

      maxZoom: 17,

      subdomains: 'abc',

      attribution: '&copy; OpenTopoMap'

    });

    const austriaTrails = L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', {

      maxZoom: 18,

      opacity: 0.95,

      attribution: '&copy; Sentiers ÖAV (Alpenverein) • Waymarked Trails'

    });

    const ignAustria = L.layerGroup([austriaTopoBase, austriaTrails]);



    // 6. Italie - Carte de randonnée alpine (Relief Topo & Sentiers balisés CAI Club Alpino Italiano)

    const italyTopoBase = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {

      maxZoom: 17,

      subdomains: 'abc',

      attribution: '&copy; OpenTopoMap'

    });

    const italyCaiTrails = L.tileLayer('https://tile.waymarkedtrails.org/hiking/{z}/{x}/{y}.png', {

      maxZoom: 18,

      opacity: 0.95,

      attribution: '&copy; Sentiers CAI (Club Alpino Italiano) • Waymarked Trails'

    });

    const ignItaly = L.layerGroup([italyTopoBase, italyCaiTrails]);



    // 7. Luxembourg - ACT Geoportail.lu Topo 1:20 000 officiel (Open Data Luxembourg)

    const ignLuxembourg = L.tileLayer('https://wmts.geoportail.lu/opendata/wmts/topomap/GLOBAL_WEBMERCATOR/{z}/{x}/{y}.png', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: '&copy; <a href="https://www.geoportail.lu" target="_blank">ACT Geoportail.lu (Luxembourg)</a>'

    });



    // 8. Norvège - Kartverket Toporaster officiel (Open Data Norvège)

    const ignNorway = L.tileLayer('https://cache.kartverket.no/v1/wmts/1.0.0/toporaster/default/webmercator/{z}/{y}/{x}.png', {

      maxZoom: 19,

      maxNativeZoom: 18,

      attribution: '&copy; <a href="https://www.kartverket.no" target="_blank">Kartverket (Norvège)</a>'

    });

    this.swisstopoLayer = swisstopo;
    this.ignSpainLayer = ignSpain;
    this.ignBelgiumLayer = ignBelgium;
    this.ignGermanyLayer = ignGermany;
    this.ignAustriaLayer = ignAustria;
    this.ignItalyLayer = ignItaly;
    this.ignLuxembourgLayer = ignLuxembourg;
    this.ignNorwayLayer = ignNorway;

    this.baseLayers = {

      // 1er : France

      [`${flagBadge(flagFr, 'FR')} France (IGN TOP 25 officiel)`]: ignTop25,

      [`${flagBadge(flagFr, 'FR')} France (IGN Plan moderne)`]: ignPlan,

      [`${flagBadge(flagFr, 'FR')} France (Carte des GR® épurée)`]: grMapLayer,

      // Puis par ordre alphabétique des pays

      [`${flagBadge(flagDe, 'DE')} Allemagne (basemap.de Topo)`]: ignGermany,

      [`${flagBadge(flagAt, 'AT')} Autriche (Topo & Sentiers ÖAV)`]: ignAustria,

      [`${flagBadge(flagBe, 'BE')} Belgique (IGN CartoWeb 1:25 000)`]: ignBelgium,

      [`${flagBadge(flagEs, 'ES')} Espagne (IGN MTN 1:25 000)`]: ignSpain,

      [`${flagBadge(flagIt, 'IT')} Italie (Topo & Sentiers CAI)`]: ignItaly,

      [`${flagBadge(flagLu, 'LU')} Luxembourg (ACT Topo 1:20 000)`]: ignLuxembourg,

      [`${flagBadge(flagNo, 'NO')} Norvège (Kartverket Topo)`]: ignNorway,

      [`${flagBadge(flagCh, 'CH')} Suisse (Swisstopo 1:25 000)`]: swisstopo,

      // Après les pays : fonds mondiaux & satellites

      "🌍 OpenTopoMap (Relief mondial)": openTopo,

      "🌍 OpenStreetMap France (Sentiers)": osmFr,

      "🛰️ Satellite Mondial (Esri 🌍)": esriSat,

      "🛰️ Satellite France (IGN Ortho)": ignSat

    };



    // 2. Init Map centered on Sanary-sur-Mer with official IGN Top 25 layer

    this.map = L.map(this.containerId, {

      center: [this.searchOrigin.lat, this.searchOrigin.lon],

      zoom: 11,

      maxZoom: 19,

      layers: [ignTop25],

      zoomControl: true,

      zoomSnap: 0,

      zoomDelta: 0.25,

      wheelPxPerZoomLevel: 60

    });

    // Synchronisation initiale immédiate de la barre d'attribution avec le calque actif
    this.syncAttribution();

    this.utmGridLayer = L.layerGroup();

    this.paperSheetLayer = L.layerGroup();

    // -------------------------------------------------------------
    // SURCOUCHE OFFICIELLE DU CADASTRE (Parcellaire Express & Sections IGN France)
    // Flux WMTS transparent : lettres de sections + parcelles et numéros
    // -------------------------------------------------------------
    const cadastreSections = L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=CADASTRAL.PARCELS.SECTIONS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fpng', {
      minZoom: 13,
      maxZoom: 19,
      maxNativeZoom: 18,
      opacity: 0.95,
      zIndex: 449
    });

    const cadastreParcels = L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=CADASTRALPARCELS.PARCELLAIRE_EXPRESS&STYLE=normal&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image%2Fpng', {
      minZoom: 12,
      maxZoom: 19,
      maxNativeZoom: 19,
      opacity: 0.85,
      zIndex: 450,
      attribution: '&copy; IGN France (Cadastre Parcellaire)'
    });

    const cadastreLayer = L.layerGroup([cadastreSections, cadastreParcels]);
    cadastreLayer.getAttribution = () => '&copy; IGN France (Cadastre Parcellaire)';
    this.cadastreLayer = cadastreLayer;

    const overlayLayers = {

      "🌐 Carroyage UTM (Grille kilométrique)": this.utmGridLayer,

      "📐 Cadastre (Parcelles IGN France)": this.cadastreLayer,

      "🗺️ Limites feuille papier (TOP 25)": this.paperSheetLayer

    };



    this.layerControl = L.control.layers(this.baseLayers, overlayLayers, { position: 'topright' }).addTo(this.map);

    L.control.scale({ imperial: false, metric: true, position: 'bottomleft' }).addTo(this.map);
    if (this.map.attributionControl && typeof this.map.attributionControl.setPosition === 'function') {
      this.map.attributionControl.setPosition('bottomleft');
    }
    this.initTrueCmScaleControl();



    this.markersLayer = L.layerGroup().addTo(this.map);

    this.selectionHaloLayer = L.layerGroup().addTo(this.map);

    this.trackLayer = L.layerGroup().addTo(this.map);

    this.cadastreHighlightLayer = L.layerGroup().addTo(this.map);
    this.savedParcelsLayerGroup = L.layerGroup().addTo(this.map);

    // Activer la grille kilométrique UTM par défaut (conforme carte papier IGN Top 25)

    this.utmGridLayer.addTo(this.map);

    // Initialiser les parcelles cadastre sauvegardées
    this.initSavedCadastreParcels();

    // Activer le cadastre si précédemment mémorisé par l'utilisateur
    const showCadastre = localStorage.getItem('rf_show_cadastre_parcels') === 'true';
    if (showCadastre) {
      this.cadastreLayer.addTo(this.map);
      this.syncCadastreMenuVisibility(true);
    }



    // Activer les limites de la carte papier TOP 25 si souhaite (actif par defaut)

    const showPaperLimits = localStorage.getItem('rf_show_paper_sheet_bounds') !== 'false';

    if (showPaperLimits) {

      this.paperSheetLayer.addTo(this.map);

    }



        // Détection automatique du pays lors du déplacement libre de la carte (pan/zoom)

    this.map.on('moveend', () => {

      if (this.currentBaseLayer === 'satellite' || this.currentBaseLayer === 'grmap') return;

      const center = this.map.getCenter();

      if (!center) return;

      const rec = this.getCountryForCoords(center.lat, center.lng);

      if (rec && rec !== this.currentBaseLayer && this.map.getZoom() >= 8) {

        this.setBaseLayer(rec);

      }

    });



    this.updateSearchRadiusVisuals(false);
    this.initCalanquesDetection();



    // Track active base layer & quadrillage IGN TOP 25

    this.map.on('baselayerchange', (e) => {

      const name = (e.name || '').toLowerCase();

      if (name.includes('top 25') || name.includes('top25')) {

        this.currentBaseLayer = 'igntop25';

        this.scheduleIgnPaperDateUpdate();

        // Si activé, ré-afficher le quadrillage des feuilles IGN TOP 25

        const showPaperLimits = localStorage.getItem('rf_show_paper_sheet_bounds') !== 'false';

        if (showPaperLimits && !this.map.hasLayer(this.paperSheetLayer)) {

          this.paperSheetLayer.addTo(this.map);

        }

        if (this.map.hasLayer(this.paperSheetLayer)) {

          this.renderPaperSheetBounds();

        }

      } else {

        if (name.includes('satellite') || name.includes('ortho')) this.currentBaseLayer = 'satellite';

        else if (name.includes('swisstopo') || name.includes('suisse')) this.currentBaseLayer = 'swisstopo';

        else if (name.includes('espagne') || name.includes('spain')) this.currentBaseLayer = 'ignspain';

        else if (name.includes('belgique') || name.includes('belgium')) this.currentBaseLayer = 'ignbelgium';

        else if (name.includes('allemagne') || name.includes('germany') || name.includes('basemap.de')) this.currentBaseLayer = 'igngermany';

        else if (name.includes('autriche') || name.includes('austria') || name.includes('basemap.at')) this.currentBaseLayer = 'ignaustria';

        else if (name.includes('italie') || name.includes('italy') || name.includes('igm') || name.includes('cai')) this.currentBaseLayer = 'ignitaly';

        else if (name.includes('luxembourg') || name.includes('geoportail.lu')) this.currentBaseLayer = 'ignluxembourg';

        else if (name.includes('norvège') || name.includes('norvege') || name.includes('norway') || name.includes('kartverket')) this.currentBaseLayer = 'ignnorway';

        else if (name.includes('plan')) this.currentBaseLayer = 'ignplan';

        else if (name.includes('carte des gr') || name.includes('fond épuré') || name.includes('gr®')) this.currentBaseLayer = 'grmap';

        else if (name.includes('opentopo')) this.currentBaseLayer = 'opentopo';

        else if (name.includes('openstreetmap') || name.includes('sentiers') || name.includes('osm')) this.currentBaseLayer = 'osmfr';

        else this.currentBaseLayer = 'other';



        // Les limites des feuilles papier IGN sont spécifiques à IGN TOP 25

        if (this.paperSheetLayer) {

          this.paperSheetLayer.clearLayers();

        }

        // Le carroyage UTM kilométrique est universel (WGS84 mondial) et s'affiche sur tous les fonds de carte

        if (this.map.hasLayer(this.utmGridLayer)) {

          this.renderUtmGrid();

        }

        if (this.currentBaseLayer === 'satellite') {

          this.updateSatelliteDate();

        }

      }



      if (typeof GrManager !== 'undefined' && GrManager.setColorFilterPanelVisible) {

        GrManager.setColorFilterPanelVisible(this.currentBaseLayer === 'grmap', this.map);

      }

      if (typeof this.onBaseLayerChangeCallback === 'function') {

        this.onBaseLayerChangeCallback(this.currentBaseLayer);

      }

      // Synchronisation stricte de la barre d'attribution Leaflet avec le fond sélectionné
      this.syncAttribution();

    });



    // Map Click Listener (Background click deselects or sets search origin)

    this.map.on('dblclick', (e) => {

      if (this.annotationModeActive) {
        L.DomEvent.stop(e);
        return;
      }

      if (this.measurePathActive) {

        L.DomEvent.stop(e);

        this.finishMeasurePath();

      }

      if (this.bearingMeasurementActive) {

        L.DomEvent.stop(e);

      }

    });



    this.map.on('click', (e) => {

      if (this.annotationModeActive) {
        L.DomEvent.stop(e);
        this.openAnnotationModal({ lat: e.latlng.lat, lon: e.latlng.lng });
        return;
      }

      if (this.measurePathActive) {

        L.DomEvent.stop(e);

        this.handleMeasureClick(e.latlng);

        return;

      }

      if (this.bearingMeasurementActive) {

        L.DomEvent.stop(e);

        this.handleBearingClick(e.latlng);

        return;

      }

      if (this.areaSelectionActive) {
        if (Date.now() - (this._areaLastActionTime || 0) > 120) {
          this.handleAreaSelectionClick(e.latlng);
        }
        return;
      }

      if (this.clickModeActive) {

        this.setSearchOrigin(e.latlng.lat, e.latlng.lng, 'Point choisi sur carte');

        this.setClickMode(false);

      } else {

        // Interrogation interactive du Cadastre si le calque est activé et qu'on ne dessine/modifie pas une trace
        if (this.map.hasLayer(this.cadastreLayer) && (!window.GpxCreatorEditorInstance || !window.GpxCreatorEditorInstance.mode)) {
          this.queryCadastreAtPoint(e.latlng);
        } else if (!window.GpxCreatorEditorInstance || !window.GpxCreatorEditorInstance.mode) {
          // Clic direct sur un cours d'eau OU un GR/sentier balisé (zoom >= 11 ou fond Carte GR)
          const z = this.map.getZoom();
          if (this.currentBaseLayer === 'grmap' || z >= 11) {
            (async () => {
              // Sur le fond dédié "Carte GR", priorité aux GR ; sur toutes les autres cartes (IGN TOP 25, etc.),
              // tester le cours d'eau EN PREMIER (contrôle strict de distance au lit) pour qu'un GR éloigné ne vole jamais le clic !
              if (this.currentBaseLayer === 'grmap') {
                let foundGr = false;
                if (typeof GrManager !== 'undefined' && GrManager.handleMapClickForGr) {
                  foundGr = await GrManager.handleMapClickForGr(e.latlng, this.map);
                  if (foundGr) {
                    const clearBtn = document.getElementById('btn-clear-world-search');
                    if (clearBtn) clearBtn.classList.remove('hidden');
                  }
                }
                if (!foundGr && typeof window.queryWaterwayAtPoint === 'function') {
                  await window.queryWaterwayAtPoint(e.latlng);
                }
              } else {
                let foundWaterway = false;
                if (typeof window.queryWaterwayAtPoint === 'function') {
                  foundWaterway = await window.queryWaterwayAtPoint(e.latlng);
                }
                if (!foundWaterway && typeof GrManager !== 'undefined' && GrManager.handleMapClickForGr) {
                  const foundGr = await GrManager.handleMapClickForGr(e.latlng, this.map);
                  if (foundGr) {
                    const clearBtn = document.getElementById('btn-clear-world-search');
                    if (clearBtn) clearBtn.classList.remove('hidden');
                  }
                }
              }
            })();
          }
        }

        if (this.onMapBackgroundClickCallback) {

          this.onMapBackgroundClickCallback();

        }

      }

    });



    // Déplacement de la carte (pan/glisser) : mise à jour UTM & HUD sans altérer le curseur de rayon

    this.map.on('moveend', () => {

      if (this.map.hasLayer(this.utmGridLayer)) {

        this.renderUtmGrid();

      }

      if (this.map.hasLayer(this.paperSheetLayer)) {

        this.schedulePaperSheetBoundsUpdate();

      }

      this.updateMapHud();

      this.updateCursorCoords(null);

      if (typeof GrManager !== 'undefined' && GrManager.scheduleViewportShieldsUpdate) {

        GrManager.scheduleViewportShieldsUpdate(this.map);

      }

      if (this.currentBaseLayer === 'igntop25') {

        this.scheduleIgnPaperDateUpdate();

      }

      if (this.currentBaseLayer === 'satellite') {

        this.scheduleSatelliteDateUpdate();

      }

    });



    // Zoom/Dézoom de la carte (molette de la souris, boutons +/-)

    this.map.on('zoomend', () => {

      if (this.map.hasLayer(this.utmGridLayer)) {

        this.renderUtmGrid();

      }

      if (this.map.hasLayer(this.paperSheetLayer)) {

        this.schedulePaperSheetBoundsUpdate();

      }

      this.updateMapHud();

      this.updateCursorCoords(null);

      if (typeof GrManager !== 'undefined' && GrManager.scheduleViewportShieldsUpdate) {

        GrManager.scheduleViewportShieldsUpdate(this.map);

      }



      // Si le zoom a été déclenché par le curseur ou la sélection d'une rando, ne pas reboucler

      if (this._isProgrammaticZoom) {

        this._isProgrammaticZoom = false;

        return;

      }



      if (this.onMapZoomChangeCallback) {

        this.onMapZoomChangeCallback(this.map.getZoom());

      }

    });



    this.map.on('overlayadd', (e) => {

      if (e.layer === this.utmGridLayer) {

        this.renderUtmGrid();

      } else if (e.layer === this.cadastreLayer) {

        localStorage.setItem('rf_show_cadastre_parcels', 'true');

        this.syncCadastreMenuVisibility(true);

        this.syncAttribution();

      } else if (e.layer === this.paperSheetLayer) {

        localStorage.setItem('rf_show_paper_sheet_bounds', 'true');

        this.renderPaperSheetBounds();

      }

    });



    this.map.on('overlayremove', (e) => {

      if (e.layer === this.utmGridLayer) {

        this.utmGridLayer.clearLayers();

      } else if (e.layer === this.cadastreLayer) {

        localStorage.setItem('rf_show_cadastre_parcels', 'false');

        this.syncCadastreMenuVisibility(false);

        if (this.cadastreHighlightLayer) {
          this.cadastreHighlightLayer.clearLayers();
        }

        if (this._cadastrePopup && this.map && this.map.hasLayer(this._cadastrePopup)) {
          this.map.closePopup(this._cadastrePopup);
        }

        this.syncAttribution();

      } else if (e.layer === this.paperSheetLayer) {

        localStorage.setItem('rf_show_paper_sheet_bounds', 'false');

        this.paperSheetLayer.clearLayers();

      }

    });



    // Écouteur de position du curseur en direct sur la carte
    this.map.on('mousemove', (e) => {
      this.updateCursorCoords(e.latlng);
      this.handleMapMouseMoveForTrack(e);
    });

    this.map.on('mouseout', () => {
      this.updateCursorCoords(null);
      this.handleMapMouseOutForTrack();
    });

    this.initMapContextMenu();
    this.initMapAnnotations();



    setTimeout(() => {

      if (this.map) {

        this.map.invalidateSize();

        this.renderUtmGrid();

        this.updateMapHud();

        this.updateCursorCoords(null);

        this.setupScaleInputListeners();

        this.scheduleIgnPaperDateUpdate();

        if (this.map.hasLayer(this.paperSheetLayer)) {

          this.schedulePaperSheetBoundsUpdate();

        }

      }

    }, 250);

  }



  getCurrentBaseLayerKey() {

    return this.currentBaseLayer || 'igntop25';

  }



  /**

   * Start 2-click rectangular area selection on the map

   * @param {Function} onComplete - Callback with final bounds [[minLat, minLon], [maxLat, maxLon]]

   * @param {Function} onCancel - Callback on cancel

   */

  startAreaSelection(onComplete, onCancel) {

    if (this.measurePathActive) {

      this.cancelMeasurePath();

    }

    if (this.bearingMeasurementActive) {

      this.cancelBearingMeasurement();

    }

    this.areaSelectionActive = true;

    this.areaSelectionCorner1 = null;

    this.areaSelectionOnComplete = onComplete;

    this.areaSelectionOnCancel = onCancel;



    // Change cursor to crosshair

    L.DomUtil.addClass(this.map.getContainer(), 'area-selection-cursor');



    // Layer group for selection rectangle and corner markers

    if (!this.areaSelectionLayer) {

      this.areaSelectionLayer = L.layerGroup().addTo(this.map);

    }

    this.areaSelectionLayer.clearLayers();

    this.areaSelectionRect = null;



    // Show banner & update button in UI
    const banner = document.getElementById('map-selection-banner');
    const msg = document.getElementById('map-selection-msg');
    const btnText = document.getElementById('btn-map-area-print-text');
    if (banner) banner.classList.remove('hidden');
    if (msg) msg.innerHTML = '<span class="font-bold text-emerald-300">Zone d\'impression :</span> Cliquez et glissez pour encadrer la zone (ou cliquez sur 2 coins opposés).';
    if (btnText) btnText.textContent = 'Annuler la sélection';

    // Désactiver le déplacement par clic gauche standard de Leaflet pour permettre le tracé par clic-glissé
    if (this.map && this.map.dragging) {
      this.map.dragging.disable();
    }
    this._isAreaDragging = false;
    this._areaStartScreenPoint = null;
    this._areaAutoPanTimer = null;
    this._areaPanDelta = null;
    this._areaLastPointer = null;
    this._isAreaManualPanning = false;
    this._manualPanStart = null;
    this._areaLastActionTime = 0;

    // Arrêt immédiat de l'auto-pan
    this._stopAreaAutoPan = () => {
      if (this._areaAutoPanTimer) {
        clearInterval(this._areaAutoPanTimer);
        this._areaAutoPanTimer = null;
      }
      this._areaPanDelta = null;
    };

    // Mise à jour visuelle du rectangle et du bandeau d'information
    this._updateAreaSelectionRect = (corner2) => {
      if (!this.areaSelectionCorner1 || !corner2) return;
      const bounds = L.latLngBounds(this.areaSelectionCorner1, corner2);

      if (!this.areaSelectionRect) {
        this.areaSelectionRect = L.rectangle(bounds, {
          color: '#10b981',
          weight: 2,
          dashArray: '5, 5',
          fillColor: '#10b981',
          fillOpacity: 0.2
        }).addTo(this.areaSelectionLayer);
      } else {
        this.areaSelectionRect.setBounds(bounds);
      }

      // Calcul des dimensions approximatives en km
      const dKmWidth = GPXParser.haversineDistance(
        this.areaSelectionCorner1.lat, this.areaSelectionCorner1.lng,
        this.areaSelectionCorner1.lat, corner2.lng
      );
      const dKmHeight = GPXParser.haversineDistance(
        this.areaSelectionCorner1.lat, this.areaSelectionCorner1.lng,
        corner2.lat, this.areaSelectionCorner1.lng
      );

      const msgEl = document.getElementById('map-selection-msg');
      if (msgEl) {
        msgEl.innerHTML = `<span class="font-bold text-emerald-300">Zone d'impression :</span> ${this._isAreaDragging ? 'Relâchez pour valider' : 'Cliquez pour valider le 2ᵉ point'} • <span class="bg-slate-800 px-2 py-0.5 rounded text-white font-mono">${dKmWidth.toFixed(1)} km × ${dKmHeight.toFixed(1)} km</span> <span class="text-xs text-emerald-200 hidden md:inline">• Défilement auto au bord de l'écran (ou flèches clavier / clic-droit)</span>`;
      }
    };

    // Détection d'approche du bord d'écran et défilement automatique continu
    this._checkAndRunAreaAutoPan = (clientX, clientY) => {
      if (!this.areaSelectionActive || !this.areaSelectionCorner1) return;
      this._areaLastPointer = { clientX, clientY };

      const container = this.map.getContainer();
      const rect = container.getBoundingClientRect();
      const EDGE_MARGIN = 70; // Détection dès 70px du bord de la carte

      let panX = 0;
      let panY = 0;

      // Bord gauche ou droit (y compris curseur sorti de l'écran)
      if (clientX < rect.left + EDGE_MARGIN) {
        const diff = Math.max(1, (rect.left + EDGE_MARGIN) - clientX);
        panX = -Math.min(35, Math.max(6, Math.round(diff * 0.45)));
      } else if (clientX > rect.right - EDGE_MARGIN) {
        const diff = Math.max(1, clientX - (rect.right - EDGE_MARGIN));
        panX = Math.min(35, Math.max(6, Math.round(diff * 0.45)));
      }

      // Bord haut ou bas (y compris curseur sorti de l'écran)
      if (clientY < rect.top + EDGE_MARGIN) {
        const diff = Math.max(1, (rect.top + EDGE_MARGIN) - clientY);
        panY = -Math.min(35, Math.max(6, Math.round(diff * 0.45)));
      } else if (clientY > rect.bottom - EDGE_MARGIN) {
        const diff = Math.max(1, clientY - (rect.bottom - EDGE_MARGIN));
        panY = Math.min(35, Math.max(6, Math.round(diff * 0.45)));
      }

      if (panX !== 0 || panY !== 0) {
        this._areaPanDelta = { x: panX, y: panY };
        if (!this._areaAutoPanTimer) {
          this._areaAutoPanTimer = setInterval(() => {
            if (!this.areaSelectionActive || !this.areaSelectionCorner1 || !this._areaPanDelta) {
              this._stopAreaAutoPan();
              return;
            }
            // Défilement continu et fluide de la carte
            this.map.panBy([this._areaPanDelta.x, this._areaPanDelta.y], { animate: false });

            // Recalcul immédiat du point sous le curseur après défilement
            if (this._areaLastPointer) {
              const cPoint = this.map.mouseEventToContainerPoint(this._areaLastPointer);
              const currentLatLng = this.map.containerPointToLatLng(cPoint);
              this._updateAreaSelectionRect(currentLatLng);
            }
          }, 25);
        }
      } else {
        this._stopAreaAutoPan();
      }
    };

    // Gestion du mousedown sur la carte
    this._onAreaMouseDown = (e) => {
      if (!this.areaSelectionActive) return;

      const orig = e.originalEvent || e;
      const btn = orig.button !== undefined ? orig.button : 0;

      // Déplacement manuel au clic droit (button === 2) ou clic molette (button === 1)
      if (btn === 2 || btn === 1) {
        this._isAreaManualPanning = true;
        this._manualPanStart = { x: orig.clientX, y: orig.clientY };
        return;
      }

      // Clic gauche normal : initialiser le Coin 1 si non défini
      if (btn === 0) {
        if (!this.areaSelectionCorner1) {
          this.areaSelectionCorner1 = e.latlng;
          this._areaStartScreenPoint = e.containerPoint;
          this._isAreaDragging = true;
          this._areaLastPointer = { clientX: orig.clientX, clientY: orig.clientY };

          L.circleMarker(e.latlng, {
            radius: 6,
            color: '#ffffff',
            weight: 2,
            fillColor: '#10b981',
            fillOpacity: 1
          }).addTo(this.areaSelectionLayer);

          const msgEl = document.getElementById('map-selection-msg');
          if (msgEl) {
            msgEl.innerHTML = "<span class=\"font-bold text-emerald-300\">Coin 1 fixé :</span> Glissez ou déplacez la souris vers l'angle opposé. <span class=\"text-xs text-emerald-200 hidden md:inline\">Approchez du bord pour faire défiler la carte au-delà de l'écran.</span>";
          }
        }
      }
    };

    // Écouteur global window de déplacement souris
    this._onAreaWindowMouseMove = (e) => {
      if (!this.areaSelectionActive) return;

      // Si déplacement manuel au clic-droit en cours
      if (this._isAreaManualPanning && this._manualPanStart) {
        const dx = e.clientX - this._manualPanStart.x;
        const dy = e.clientY - this._manualPanStart.y;
        this._manualPanStart = { x: e.clientX, y: e.clientY };
        this.map.panBy([-dx, -dy], { animate: false });
        if (this.areaSelectionCorner1) {
          const cPoint = this.map.mouseEventToContainerPoint(e);
          this._updateAreaSelectionRect(this.map.containerPointToLatLng(cPoint));
        }
        return;
      }

      if (!this.areaSelectionCorner1) return;

      // Tester l'auto-pan aux bords de l'écran
      this._checkAndRunAreaAutoPan(e.clientX, e.clientY);

      // Calcul de la position géographique actuelle du pointeur
      const cPoint = this.map.mouseEventToContainerPoint(e);
      const currentLatLng = this.map.containerPointToLatLng(cPoint);
      this._updateAreaSelectionRect(currentLatLng);
    };

    // Écouteur global window de relâchement souris
    this._onAreaWindowMouseUp = (e) => {
      if (!this.areaSelectionActive) return;

      const btn = e.button !== undefined ? e.button : 0;
      if (btn === 2 || btn === 1) {
        this._isAreaManualPanning = false;
        this._manualPanStart = null;
        return;
      }

      this._stopAreaAutoPan();

      if (this._isAreaDragging && this.areaSelectionCorner1) {
        this._isAreaDragging = false;
        const endPoint = this.map.mouseEventToContainerPoint(e);
        const dragDist = this._areaStartScreenPoint ? this._areaStartScreenPoint.distanceTo(endPoint) : 0;

        // Si l'utilisateur a glissé d'au moins 20 pixels, on finalise la sélection immédiatement
        if (dragDist > 20) {
          this._areaLastActionTime = Date.now();
          const finalLatLng = this.map.containerPointToLatLng(endPoint);
          this.handleAreaSelectionClick(finalLatLng);
        }
      }
    };

    // Suppression du menu contextuel au clic droit pendant la sélection
    this._onAreaContextMenu = (e) => {
      if (this.areaSelectionActive) {
        e.preventDefault();
      }
    };

    // Écouteur clavier (Échap pour annuler, Flèches pour défiler au clavier)
    this._onAreaKeyDown = (e) => {
      if (!this.areaSelectionActive) return;

      if (e.key === 'Escape') {
        this.cancelAreaSelection();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
        const panStep = e.shiftKey ? 140 : 60;
        let dx = 0, dy = 0;
        if (e.key === 'ArrowUp') dy = -panStep;
        if (e.key === 'ArrowDown') dy = panStep;
        if (e.key === 'ArrowLeft') dx = -panStep;
        if (e.key === 'ArrowRight') dx = panStep;

        this.map.panBy([dx, dy], { animate: false });
        if (this.areaSelectionCorner1 && this._areaLastPointer) {
          const cPoint = this.map.mouseEventToContainerPoint(this._areaLastPointer);
          this._updateAreaSelectionRect(this.map.containerPointToLatLng(cPoint));
        }
      }
    };

    this.map.on('mousedown', this._onAreaMouseDown);
    window.addEventListener('mousemove', this._onAreaWindowMouseMove, { passive: false });
    window.addEventListener('mouseup', this._onAreaWindowMouseUp);
    window.addEventListener('contextmenu', this._onAreaContextMenu);
    window.addEventListener('keydown', this._onAreaKeyDown);
  }

  cancelAreaSelection() {
    this.areaSelectionActive = false;
    this.areaSelectionCorner1 = null;
    this._isAreaDragging = false;
    this._areaStartScreenPoint = null;
    if (typeof this._stopAreaAutoPan === 'function') {
      try { this._stopAreaAutoPan(); } catch (e) { /* ignore */ }
    } else if (this._areaAutoPanTimer) {
      clearInterval(this._areaAutoPanTimer);
      this._areaAutoPanTimer = null;
    }

    if (this.map) {
      if (this.map.dragging) this.map.dragging.enable();
      L.DomUtil.removeClass(this.map.getContainer(), 'area-selection-cursor');
      if (this._onAreaMouseDown) {
        this.map.off('mousedown', this._onAreaMouseDown);
        this._onAreaMouseDown = null;
      }
    }

    if (this._onAreaWindowMouseMove) {
      window.removeEventListener('mousemove', this._onAreaWindowMouseMove);
      this._onAreaWindowMouseMove = null;
    }
    if (this._onAreaWindowMouseUp) {
      window.removeEventListener('mouseup', this._onAreaWindowMouseUp);
      this._onAreaWindowMouseUp = null;
    }
    if (this._onAreaContextMenu) {
      window.removeEventListener('contextmenu', this._onAreaContextMenu);
      this._onAreaContextMenu = null;
    }
    if (this._onAreaKeyDown) {
      window.removeEventListener('keydown', this._onAreaKeyDown);
      this._onAreaKeyDown = null;
    }

    if (this.areaSelectionLayer) {
      this.areaSelectionLayer.clearLayers();
    }
    this.areaSelectionRect = null;

    const banner = document.getElementById('map-selection-banner');
    const btnText = document.getElementById('btn-map-area-print-text');
    if (banner) banner.classList.add('hidden');
    if (btnText) btnText.textContent = 'Imprimer une zone';

    if (this.areaSelectionOnCancel) {
      this.areaSelectionOnCancel();
    }
  }

  handleAreaSelectionClick(latlng) {
    if (!this.areaSelectionCorner1) {
      // 1er clic : fixer le coin 1
      this.areaSelectionCorner1 = latlng;
      L.circleMarker(latlng, {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: '#10b981',
        fillOpacity: 1
      }).addTo(this.areaSelectionLayer);

      const msg = document.getElementById('map-selection-msg');
      if (msg) {
        msg.innerHTML = '<span class="font-bold text-emerald-300">Étape 2 sur 2 :</span> Déplacez la souris vers l\'angle opposé et cliquez. <span class="text-xs text-emerald-200 hidden md:inline">Approchez du bord de l\'écran pour faire défiler la carte au-delà de l\'affichage (ou flèches clavier / clic-droit).</span>';
      }
    } else {
      // 2ème clic : valider la sélection
      this._stopAreaAutoPan();
      const corner2 = latlng;
      const bounds = L.latLngBounds(this.areaSelectionCorner1, corner2);

      // Verrouiller le rectangle
      if (this.areaSelectionRect) {
        this.areaSelectionRect.setBounds(bounds);
        this.areaSelectionRect.setStyle({
          dashArray: null,
          weight: 3,
          color: '#059669',
          fillOpacity: 0.15
        });
      }

      // Marqueur au coin 2
      L.circleMarker(corner2, {
        radius: 6,
        color: '#ffffff',
        weight: 2,
        fillColor: '#059669',
        fillOpacity: 1
      }).addTo(this.areaSelectionLayer);

      // Réactivation du déplacement standard de la carte et nettoyage
      if (this.map && this.map.dragging) {
        this.map.dragging.enable();
      }
      this._isAreaDragging = false;
      this._areaStartScreenPoint = null;

      L.DomUtil.removeClass(this.map.getContainer(), 'area-selection-cursor');

      if (this._onAreaMouseDown) {
        this.map.off('mousedown', this._onAreaMouseDown);
        this._onAreaMouseDown = null;
      }
      if (this._onAreaWindowMouseMove) {
        window.removeEventListener('mousemove', this._onAreaWindowMouseMove);
        this._onAreaWindowMouseMove = null;
      }
      if (this._onAreaWindowMouseUp) {
        window.removeEventListener('mouseup', this._onAreaWindowMouseUp);
        this._onAreaWindowMouseUp = null;
      }
      if (this._onAreaContextMenu) {
        window.removeEventListener('contextmenu', this._onAreaContextMenu);
        this._onAreaContextMenu = null;
      }
      if (this._onAreaKeyDown) {
        window.removeEventListener('keydown', this._onAreaKeyDown);
        this._onAreaKeyDown = null;
      }

      const banner = document.getElementById('map-selection-banner');
      const btnText = document.getElementById('btn-map-area-print-text');
      if (banner) banner.classList.add('hidden');
      if (btnText) btnText.textContent = 'Imprimer une zone';

      const finalBounds = [
        [Math.min(bounds.getSouth(), bounds.getNorth()), Math.min(bounds.getWest(), bounds.getEast())],
        [Math.max(bounds.getSouth(), bounds.getNorth()), Math.max(bounds.getWest(), bounds.getEast())]
      ];

      this.areaSelectionActive = false;
      this.areaSelectionCorner1 = null;

      if (this.areaSelectionOnComplete) {
        this.areaSelectionOnComplete(finalBounds);
      }
    }
  }



    clearAreaSelectionVisuals() {

    if (this.areaSelectionLayer) {

      this.areaSelectionLayer.clearLayers();

    }

    this.areaSelectionRect = null;

  }



  setClickMode(active) {

    if (active && this.bearingMeasurementActive) {

      this.cancelBearingMeasurement();

    }

    if (active && this.areaSelectionActive) {

      this.cancelAreaSelection();

    }

    this.clickModeActive = active;

    const mapEl = document.getElementById(this.containerId);

    if (mapEl) {

      if (active) mapEl.classList.add('cursor-crosshair');

      else mapEl.classList.remove('cursor-crosshair');

    }

  }



  isInsideFrance(lat, lon) {
    if (typeof lat !== 'number' || typeof lon !== 'number') return false;
    return this.getCountryForCoords(lat, lon) === 'igntop25';
  }



  setBaseLayer(key) {

    if (!this.map || !this.baseLayers) return;

    let targetLayer = null;

    let targetKey = key;

    // Correspondance directe haute précision
    if (key === 'swisstopo' || key === 'ch') { targetLayer = this.swisstopoLayer; targetKey = 'swisstopo'; }
    else if (key === 'ignspain' || key === 'es') { targetLayer = this.ignSpainLayer; targetKey = 'ignspain'; }
    else if (key === 'ignbelgium' || key === 'be') { targetLayer = this.ignBelgiumLayer; targetKey = 'ignbelgium'; }
    else if (key === 'igngermany' || key === 'de') { targetLayer = this.ignGermanyLayer; targetKey = 'igngermany'; }
    else if (key === 'ignaustria' || key === 'at') { targetLayer = this.ignAustriaLayer; targetKey = 'ignaustria'; }
    else if (key === 'ignitaly' || key === 'it') { targetLayer = this.ignItalyLayer; targetKey = 'ignitaly'; }
    else if (key === 'ignluxembourg' || key === 'lu') { targetLayer = this.ignLuxembourgLayer; targetKey = 'ignluxembourg'; }
    else if (key === 'ignnorway' || key === 'no') { targetLayer = this.ignNorwayLayer; targetKey = 'ignnorway'; }
    else if (key === 'opentopo' || key === 'opentopomap') { targetLayer = this.openTopoLayer; targetKey = 'opentopo'; }
    else if (key === 'igntop25' || key === 'ign' || key === 'fr') { targetLayer = this.ignTop25Layer; targetKey = 'igntop25'; }
    else if (key === 'ignplan') { targetLayer = this.ignPlanLayer; targetKey = 'ignplan'; }
    else if (key === 'grmap') { targetLayer = this.grMapLayer; targetKey = 'grmap'; }
    else if (key === 'osmfr' || key === 'osm') { targetLayer = this.osmFrLayer; targetKey = 'osmfr'; }
    else if (key === 'satellite' || key === 'esri') { targetLayer = this.esriSatLayer; targetKey = 'satellite'; }
    else if (key === 'ignsat') { targetLayer = this.ignSatLayer; targetKey = 'satellite'; }

    if (!targetLayer) {
      for (const [name, layer] of Object.entries(this.baseLayers)) {
        const lower = name.toLowerCase();
        if ((key === 'swisstopo' || key === 'ch') && (lower.includes('swisstopo') || lower.includes('suisse'))) { targetLayer = layer; targetKey = 'swisstopo'; break; }
        if ((key === 'ignspain' || key === 'es') && (lower.includes('espagne') || lower.includes('spain'))) { targetLayer = layer; targetKey = 'ignspain'; break; }
        if ((key === 'ignbelgium' || key === 'be') && (lower.includes('belgique') || lower.includes('belgium'))) { targetLayer = layer; targetKey = 'ignbelgium'; break; }
        if ((key === 'igngermany' || key === 'de') && (lower.includes('allemagne') || lower.includes('germany') || lower.includes('basemap.de'))) { targetLayer = layer; targetKey = 'igngermany'; break; }
        if ((key === 'ignaustria' || key === 'at') && (lower.includes('autriche') || lower.includes('austria') || lower.includes('öav') || lower.includes('oav'))) { targetLayer = layer; targetKey = 'ignaustria'; break; }
        if ((key === 'ignitaly' || key === 'it') && (lower.includes('italie') || lower.includes('italy') || lower.includes('cai') || lower.includes('igm'))) { targetLayer = layer; targetKey = 'ignitaly'; break; }
        if ((key === 'ignluxembourg' || key === 'lu') && (lower.includes('luxembourg') || lower.includes('geoportail.lu'))) { targetLayer = layer; targetKey = 'ignluxembourg'; break; }
        if ((key === 'ignnorway' || key === 'no') && (lower.includes('norvège') || lower.includes('norvege') || lower.includes('norway') || lower.includes('kartverket'))) { targetLayer = layer; targetKey = 'ignnorway'; break; }
        if ((key === 'opentopo' || key === 'opentopomap') && lower.includes('opentopo')) { targetLayer = layer; targetKey = 'opentopo'; break; }
        if ((key === 'igntop25' || key === 'ign' || key === 'fr') && (lower.includes('top 25') || lower.includes('top25'))) { targetLayer = layer; targetKey = 'igntop25'; break; }
        if (key === 'ignplan' && lower.includes('plan')) { targetLayer = layer; targetKey = 'ignplan'; break; }
        if (key === 'grmap' && (lower.includes('carte des gr') || lower.includes('fond épuré') || lower.includes('gr®'))) { targetLayer = layer; targetKey = 'grmap'; break; }
        if (key === 'osmfr' && (lower.includes('openstreetmap') || lower.includes('osm'))) { targetLayer = layer; targetKey = 'osmfr'; break; }
        if (key === 'satellite' && lower.includes('satellite')) { targetLayer = layer; targetKey = 'satellite'; break; }
      }
    }

    if (targetLayer && !this.map.hasLayer(targetLayer)) {

      for (const [_, l] of Object.entries(this.baseLayers)) {

        if (this.map.hasLayer(l)) this.map.removeLayer(l);

      }

      this.map.addLayer(targetLayer);

      this.currentBaseLayer = targetKey;

      if (targetKey === 'igntop25') {

        this.scheduleIgnPaperDateUpdate();

        const showPaperLimits = localStorage.getItem('rf_show_paper_sheet_bounds') !== 'false';

        if (showPaperLimits && !this.map.hasLayer(this.paperSheetLayer)) {

          this.paperSheetLayer.addTo(this.map);

        }

        if (this.map.hasLayer(this.paperSheetLayer)) {

          this.renderPaperSheetBounds();

        }

      } else {

        // Le quadrillage carte IGN ne doit apparaître que lorsqu'on est en affichage IGN TOP 25

        if (this.paperSheetLayer) {

          this.paperSheetLayer.clearLayers();

        }

        if (this.utmGridLayer) {

          this.utmGridLayer.clearLayers();

        }

        if (targetKey === 'satellite') {

          this.updateSatelliteDate();

        }

      }

      if (typeof GrManager !== 'undefined' && GrManager.setColorFilterPanelVisible) {

        GrManager.setColorFilterPanelVisible(this.currentBaseLayer === 'grmap', this.map);

      }

      if (typeof this.onBaseLayerChangeCallback === 'function') {

        this.onBaseLayerChangeCallback(this.currentBaseLayer);

      }

      // Synchronisation stricte de la barre d'attribution Leaflet avec le fond sélectionné
      this.syncAttribution();

    }

  }



    getCountryForCoords(lat, lon) {

    // 1. Luxembourg (territoire précis entre Belgique, France et Allemagne)

    if (lat >= 49.44 && lat <= 50.22 && lon >= 5.73 && lon <= 6.54) {

      return 'ignluxembourg';

    }

    // 2. Suisse (Valais, Genève, Tessin, Grisons, Alpes suisses)

    // Frontière nord avec l'Allemagne : le Rhin (lat ~ 47.58, sauf Schaffhouse jusqu'à 47.81 entre 8.45 et 8.75)

    // Frontière ouest avec la France : Chamonix exclu (< 6.93 et lat < 46.05)

    if (lat >= 45.81 && lat <= 47.81 && lon >= 5.95 && lon <= 10.50) {

      const isChamonix = (lon < 6.93 && lat < 46.05);

      const isGermanSchwarzwald = (lat > 47.60 && lon < 8.45);

      const isGermanBodensee = (lat > 47.60 && lon > 8.75);

      if (!isChamonix && !isGermanSchwarzwald && !isGermanBodensee) return 'swisstopo';

    }

    // 3. Autriche (Tyrol, Tauern, Alpes autrichiennes - exclure la Bavière allemande au nord de 47.75)

    if (lat >= 46.37 && lat <= 49.03 && lon >= 9.53 && lon <= 17.17) {

      if (!(lat > 47.75 && lon < 12.8)) return 'ignaustria';

    }

    // 4. Belgique (frontière franco-belge réelle par segments afin de ne jamais capturer Lille, la Deûle, Valenciennes, Maubeuge ou les Ardennes françaises)
    if (lat >= 49.49 && lat <= 51.51 && lon >= 2.54 && lon <= 6.41) {
      const frBeBorder = [
        [2.54, 51.09], // Bray-Dunes / La Panne
        [2.74, 50.76], // Bailleul / Poperinge
        [2.88, 50.70], // Armentières
        [3.18, 50.75], // Tourcoing / Halluin (Nord de Lille & Deûle)
        [3.27, 50.65], // Toufflers / Est de Lille
        [3.66, 50.41], // Quiévrain / Est de Valenciennes
        [4.12, 50.32], // Nord-Est de Maubeuge
        [4.20, 49.98], // Est d'Hirson / Chimay
        [4.83, 50.14], // Pointe de Givet (France)
        [4.95, 49.82], // Nord de Charleville-Mézières
        [5.30, 49.68], // Nord de Sedan
        [5.82, 49.55], // Longwy / Virton
        [6.41, 49.55]
      ];
      let borderLat = 49.55;
      for (let i = 0; i < frBeBorder.length - 1; i++) {
        const [x1, y1] = frBeBorder[i];
        const [x2, y2] = frBeBorder[i + 1];
        if (lon >= x1 && lon <= x2) {
          const t = (x2 === x1) ? 0 : (lon - x1) / (x2 - x1);
          borderLat = y1 + t * (y2 - y1);
          break;
        }
      }
      if (lat > borderLat) {
        return 'ignbelgium';
      }
    }

    // 5. Espagne (Pyrénées espagnoles, Picos de Europa, Sierras)

    if (lat >= 35.9 && lat <= 43.8 && lon >= -9.3 && lon <= 3.35) {

      return 'ignspain';

    }

    // 6. Italie (Val d'Aoste, Piémont, Dolomites, Apennins)

    if (lat >= 36.6 && lat <= 47.1 && lon >= 6.62 && lon <= 18.53) {

      if (!(lat > 45.8 && lon < 6.93)) return 'ignitaly';

    }

    // 7. Allemagne (Forêt Noire, Bavière, Harz)

    if (lat >= 47.27 && lat <= 55.06 && lon >= 5.86 && lon <= 15.05) {

      return 'igngermany';

    }

    // 8. Norvège (Fjords, Lofoten, Jotunheimen)

    if (lat >= 57.9 && lat <= 71.2 && lon >= 4.5 && lon <= 31.1) {

      return 'ignnorway';

    }

    // 9. France métropolitaine, Corse & DOM
    if ((lat >= 41.3 && lat <= 51.1 && lon >= -5.2 && lon <= 9.6) ||
        (lat >= -21.5 && lat <= -20.8 && lon >= 55.1 && lon <= 55.9) ||
        (lat >= 14.3 && lat <= 16.6 && lon >= -61.9 && lon <= -60.7)) {
      return 'igntop25';
    }
    // 10. Reste du monde

    return 'opentopo';

  }



  setSearchOrigin(lat, lon, name = 'Lieu sélectionné', autoZoom = false) {

    this.searchOrigin = { lat, lon, name };



    // Si le lieu est hors de France (ex: Rome, Tokyo, Madrid, New York, Aoste, Genève)

    // et que le fond de carte actif est IGN (qui ne couvre que la France),

    // basculer automatiquement sur OpenTopoMap (Relief mondial) pour afficher le relief et la topographie

    // Auto-détection intelligente du pays et bascule automatique sur sa carte de randonnée

    if (this.currentBaseLayer !== 'satellite' && this.currentBaseLayer !== 'grmap') {

      const rec = this.getCountryForCoords(lat, lon);

      if (rec && rec !== this.currentBaseLayer) {

        this.setBaseLayer(rec);

      }

    }



    this.updateSearchRadiusVisuals(autoZoom);

    if (this.onSearchOriginChangeCallback) {

      this.onSearchOriginChangeCallback(this.searchOrigin);

    }

  }



  zoomToLocation(lat, lon, zoom = null) {

    if (!this.map) return;

    this.map.invalidateSize();

    this._isProgrammaticZoom = true;

    const targetZoom = (zoom !== null) 

      ? zoom 

      : ((this.map.getMaxZoom && this.map.getMaxZoom() !== Infinity) ? this.map.getMaxZoom() : 19);

    this.map.setView([lat, lon], targetZoom, { animate: true });

    if (this.searchOriginMarker) {

      this.searchOriginMarker.openTooltip();

    }

  }



  setSearchRadius(radiusKm, autoZoom = true) {

    this.searchRadiusKm = Number(radiusKm);

    this.updateSearchRadiusVisuals(autoZoom);

  }



  updateSearchRadiusVisuals(autoZoom = false) {

    if (!this.map) return;

    if (window.PortalRouterInstance && window.PortalRouterInstance.currentView === 'carte') {

      if (this.searchOriginMarker) { this.searchOriginMarker.remove(); this.searchOriginMarker = null; }

      if (this.searchCircle) { this.searchCircle.remove(); this.searchCircle = null; }

      return;

    }



    if (this.searchOriginMarker) {

      this.searchOriginMarker.remove();

    }



    const originIcon = L.divIcon({

      className: 'custom-origin-icon',

      html: `

        <div class="relative flex items-center justify-center w-8 h-8 -translate-x-1/2 -translate-y-1/2">

          <div class="absolute w-8 h-8 bg-blue-500 rounded-full opacity-30 animate-ping"></div>

          <div class="w-6 h-6 bg-blue-600 border-2 border-white rounded-full shadow-lg flex items-center justify-center text-white text-xs font-bold">

            📍

          </div>

        </div>

      `,

      iconSize: [0, 0]

    });



    this.searchOriginMarker = L.marker([this.searchOrigin.lat, this.searchOrigin.lon], {

      icon: originIcon,

      zIndexOffset: 1000

    }).addTo(this.map);



    this.searchOriginMarker.bindTooltip(`<b>Centre :</b> ${this.searchOrigin.name}`, {

      direction: 'top',

      offset: [0, -15]

    });



    if (this.searchCircle) {

      this.searchCircle.remove();

      this.searchCircle = null;

    }



    if (this.searchRadiusKm < 2500) {

      this.searchCircle = L.circle([this.searchOrigin.lat, this.searchOrigin.lon], {

        radius: this.searchRadiusKm * 1000,

        color: '#2563eb',

        weight: 1.5,

        dashArray: '5, 5',

        fillColor: '#3b82f6',

        fillOpacity: 0.05,

        interactive: false

      }).addTo(this.map);



      if (autoZoom && this.searchCircle) {

        this._isProgrammaticZoom = true;

        this.map.fitBounds(this.searchCircle.getBounds(), { padding: [30, 30], maxZoom: 14 });

      }

    } else {

      // Rayon Continental / Mondial (>= 2500 km et jusqu'à 20 000 km / Monde entier)

      if (autoZoom) {

        this._isProgrammaticZoom = true;

        this.fitBoundsToAllMarkers();

      }

    }

  }



  fitBoundsToAllMarkers() {

    this._isProgrammaticZoom = true;

    if (this.markersLayer && this.markersLayer.getLayers().length > 0) {

      try {

        this.map.fitBounds(this.markersLayer.getBounds(), { padding: [40, 40], maxZoom: 6 });

      } catch (e) {

        this.map.setView([25, 10], 2);

      }

    } else {

      this.map.setView([25, 10], 2);

    }

  }



  clearMarkers() {

    if (this.markersLayer) {

      this.markersLayer.clearLayers();

    }

    this.currentHikesList = [];

    this.clearTrack();

    this.clearCursorPosition();

  }



  renderHikeMarkers(hikes) {
    if (window.location.hash.startsWith('#carte') || window.PortalRouterInstance?.currentView === 'carte') {
      if (this.markersLayer) this.markersLayer.clearLayers();
      return;
    }
    if (!this.markersLayer) return;

    this.currentHikesList = hikes || [];

    this.markersLayer.clearLayers();



    this.currentHikesList.forEach((hike) => {

      if (!hike.startPoint || isNaN(hike.startPoint.lat) || isNaN(hike.startPoint.lon)) return;



      const isSelected = this.selectedHike && (this.selectedHike.id === hike.id || this.selectedHike.name === hike.name);



      const ibpVal = (typeof hike.ibp === 'number') ? hike.ibp : (typeof GPXParser !== 'undefined' ? GPXParser.calculateIBP(hike) : 50);

      const ibpInfo = (typeof GPXParser !== 'undefined') ? GPXParser.getIBPLevel(ibpVal) : { level: 3, label: 'Peu difficile', color: '#ea580c' };



      const pinTooltip = `${hike.name} (${hike.distanceKm} km, +${hike.elevationGain}m) • IBP : ${ibpVal} (Niveau ${ibpInfo.level} - ${ibpInfo.label})`;



      // Marker HTML - 5 Couleurs Officielles IBP Index avec le Niveau (1 à 5)

      const icon = L.divIcon({

        className: 'custom-hike-start-icon',

        html: `

          <div class="relative cursor-pointer -translate-x-1/2 -translate-y-full group" title="${pinTooltip}">

            <!-- Pin Body -->

            <div class="relative ${isSelected ? 'w-8 h-8 scale-110 ring-4 ring-yellow-400 shadow-2xl' : 'w-7 h-7 shadow-lg'} text-white rounded-full flex items-center justify-center border-2 border-white text-xs font-black transition-transform duration-150 transform group-hover:scale-125" style="background-color: ${ibpInfo.color};">

              ${ibpInfo.level}

            </div>

            <!-- Bottom Anchor Shadow -->

            <div class="w-1.5 h-1.5 bg-slate-900 rounded-full mx-auto -mt-0.5 opacity-80"></div>

          </div>

        `,

        iconSize: [0, 0]

      });



      const marker = L.marker([hike.startPoint.lat, hike.startPoint.lon], { 

        icon: icon,

        title: pinTooltip,

        zIndexOffset: isSelected ? 2500 : 500

      });



      // Hover displays clean GPX track and preview card

      marker.on('mouseover', () => {

        this.hoveredHike = hike;

        if (this.onHikeHoverCallback) {

          this.onHikeHoverCallback(hike);

        } else {

          this.displayTrack(hike, false);

        }

      });



      marker.on('mouseout', () => {

        if (this.onHikeHoverEndCallback) {

          this.onHikeHoverEndCallback(hike);

        } else if (this.onHikeHoverCallback) {

          this.onHikeHoverCallback(this.selectedHike || null);

        } else {

          if (this.selectedHike) {

            this.displayTrack(this.selectedHike, true);

          } else {

            this.clearTrack();

          }

        }

      });



      marker.on('click', (e) => {

        L.DomEvent.stopPropagation(e);

        if (this.areaSelectionActive) {

          this.handleAreaSelectionClick(e.latlng);

          return;

        }

        this.selectHike(hike, true, true);

      });



      this.markersLayer.addLayer(marker);

    });

  }



  /**

   * Display High-Contrast Clean GPX Polyline (Authentic GPS Track)

   */

  async displayTrack(hike, isSelected = false) {

    if (!hike) return;

    this._trackDisplaySeq = (this._trackDisplaySeq || 0) + 1;
    const reqSeq = this._trackDisplaySeq;
    const wasLazy = !hike.points || hike.points.length < 5;

    if (wasLazy && typeof StorageManager !== 'undefined') {

      await StorageManager.ensureHikeTrackLoaded(hike);

    }

    if (reqSeq !== this._trackDisplaySeq) return;

    if (!hike.points || hike.points.length < 5) {

      this.clearTrack();

      return;

    }



    this.clearTrack();



    const latLngs = hike.points.map(p => [p.lat, p.lon]);

    

    // GPS Track Colors: Bleu Roi Électrique (#1d4ed8 / #2563eb) pour un contraste absolu sur le fond Top 25

    const trackColor = isSelected ? '#1d4ed8' : '#2563eb';



    // 1. Bordure d'ombre externe sombre
    L.polyline(latLngs, {
      color: '#0f172a',
      weight: isSelected ? 10 : 8,
      opacity: 0.35,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: false
    }).addTo(this.trackLayer);

    // 2. Halo blanc pur très contrasté (interactif)
    const haloPolyline = L.polyline(latLngs, {
      color: '#ffffff',
      weight: isSelected ? 14 : 12,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: true
    }).addTo(this.trackLayer);

    // 3. Tracé GPS principal en Bleu Roi Électrique
    this.activeTrackPolyline = L.polyline(latLngs, {
      color: trackColor,
      weight: isSelected ? 6 : 5,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: true
    }).addTo(this.trackLayer);

    // 4. Hitbox invisible très large (24px) pour confort maximal de survol
    const trackHitbox = L.polyline(latLngs, {
      color: '#000000',
      weight: 24,
      opacity: 0.001,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: true
    }).addTo(this.trackLayer);

    if (wasLazy && isSelected && this.selectedHike && this.selectedHike.id === hike.id) {
      try {
        this._isProgrammaticZoom = true;
        const bounds = L.latLngBounds(latLngs);
        if (bounds && bounds.isValid()) {
          this.map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15, animate: true, duration: 0.3 });
        }
      } catch (e) {}
    }

    // Assurer que le tracé a ses distances cumulées calculées pour le profil altimétrique
    if (hike.points && hike.points.length > 0 && typeof hike.points[0].dist === 'undefined') {
      let cumulative = 0;
      hike.points[0].dist = 0;
      for (let i = 1; i < hike.points.length; i++) {
        const p1 = hike.points[i - 1];
        const p2 = hike.points[i];
        const p1Lon = p1.lon !== undefined ? p1.lon : p1.lng;
        const p2Lon = p2.lon !== undefined ? p2.lon : p2.lng;
        const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
        const dLon = ((p2Lon - p1Lon) * Math.PI) / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos((p1.lat * Math.PI) / 180) * Math.cos((p2.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
        cumulative += 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        p2.dist = Math.round(cumulative * 100) / 100;
      }
      hike.distanceKm = Math.round(cumulative * 10) / 10;
    }
    this.selectedHike = hike;

    let trackLeaveTimer = null;

    const handleTrackHover = (e) => {
      this._isOverTrackPolyline = true;
      if (trackLeaveTimer) {
        clearTimeout(trackLeaveTimer);
        trackLeaveTimer = null;
      }
      if (window.App) {
        window.App.cancelHoverClear();
        const previewPanel = document.getElementById('hike-preview-panel');
        const isAlreadyShowing = previewPanel && !previewPanel.classList.contains('hidden') &&
          (window.ElevationProfileInstance && window.ElevationProfileInstance.currentHike === hike);
        if (!isAlreadyShowing) {
          window.App.showHikePreviewPanel(hike);
        }
      }
      if (e && e.latlng) {
        const closest = this.findClosestTrackPoint(e.latlng, hike.points, hike);
        if (closest && closest.point) {
          this.setCursorPosition(closest.point);
          if (window.ElevationProfileInstance) {
            window.ElevationProfileInstance.setCursorDist(closest.dist);
          }
        }
      }
    };

    const handleTrackLeave = () => {
      if (trackLeaveTimer) clearTimeout(trackLeaveTimer);
      trackLeaveTimer = setTimeout(() => {
        this._isOverTrackPolyline = false;
        if (window.App && !window.App.isHikePinned) {
          window.App.scheduleHoverClear(500);
        }
      }, 150);
    };

    const handleTrackClick = (e) => {
      if (window.GpxCreatorEditorInstance && window.GpxCreatorEditorInstance._isAppendTrackMode) return;
      L.DomEvent.stopPropagation(e);
      this._isOverTrackPolyline = true;
      if (trackLeaveTimer) {
        clearTimeout(trackLeaveTimer);
        trackLeaveTimer = null;
      }
      if (window.App) {
        window.App.isHikePinned = true;
        window.App.selectedHike = hike;
        window.App.cancelHoverClear();
        window.App.showHikePreviewPanel(hike);
      }
      if (e && e.latlng) {
        const closest = this.findClosestTrackPoint(e.latlng, hike.points, hike);
        if (closest) {
          this.setCursorPosition(closest.point);
          if (window.ElevationProfileInstance) {
            window.ElevationProfileInstance.setCursorDist(closest.dist);
          }
        }
      }
    };

    [this.activeTrackPolyline, haloPolyline, trackHitbox].forEach(lyr => {
      lyr.on('mouseover', handleTrackHover);
      lyr.on('mousemove', handleTrackHover);
      lyr.on('mouseout', handleTrackLeave);
      lyr.on('click', handleTrackClick);
    });



    // 4. Marqueur de départ (Pastille verte 'D' avec halo blanc)

    const startPt = hike.points[0];

    const startIcon = L.divIcon({

      className: 'custom-start-marker',

      html: '<div style="width:20px;height:20px;background:#10b981;border:2.5px solid #ffffff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);color:#ffffff;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;">D</div>',

      iconSize: [20, 20],

      iconAnchor: [10, 10]

    });

    L.marker([startPt.lat, startPt.lon], { icon: startIcon, interactive: false }).addTo(this.trackLayer);



    // 5. Marqueur d'arrivée (si hors boucle : Pastille rouge 'A')

    if (!hike.isLoop && hike.points.length > 1) {

      const endPt = hike.points[hike.points.length - 1];

      const endIcon = L.divIcon({

        className: 'custom-end-marker',

        html: '<div style="width:20px;height:20px;background:#ef4444;border:2.5px solid #ffffff;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,0.4);color:#ffffff;font-size:11px;font-weight:900;display:flex;align-items:center;justify-content:center;line-height:1;">A</div>',

        iconSize: [20, 20],

        iconAnchor: [10, 10]

      });

      L.marker([endPt.lat, endPt.lon], { icon: endIcon, interactive: false }).addTo(this.trackLayer);

    }



  }



  clearTrack() {

    if (this.trackLayer) {

      this.trackLayer.clearLayers();

    }

    this.activeTrackPolyline = null;

  }



  /**

   * Select a hike: draw GPX track, zoom into track, and surround start marker with flashing red circle

   */

  selectHike(hike, fitBounds = true, triggerCallback = true) {

    if (!hike) return;



    // Bascule automatique sur la carte de randonnée officielle du pays de la randonnée

    if (this.currentBaseLayer !== 'satellite' && this.currentBaseLayer !== 'grmap') {

      const hLat = (hike.startPoint && hike.startPoint.lat) || hike.lat || (hike.points && hike.points[0] && hike.points[0].lat);

      const hLon = (hike.startPoint && hike.startPoint.lon) || hike.lon || (hike.points && hike.points[0] && hike.points[0].lon);

      if (hLat != null && hLon != null) {

        const recLayer = this.getCountryForCoords(hLat, hLon);

        if (recLayer && recLayer !== this.currentBaseLayer) {

          this.setBaseLayer(recLayer);

        }

      }

    }



    this.selectedHike = hike;

    this.displayTrack(hike, true);



    // 1. Nettoyage de l'ancien calque de sélection

    if (this.selectionHaloLayer) {

      this.selectionHaloLayer.clearLayers();

    }



    // 2. Re-render markers so the selected one has highlighted pin styling

    this.renderHikeMarkers(this.currentHikesList);



    // 3. Centrage fluide sur le tracé ou le point de départ de la randonnée

    if (fitBounds && hike) {

      this._isProgrammaticZoom = true;

      let b = hike.bounds;

      if (!b && hike.points && hike.points.length > 0) {

        b = L.latLngBounds(hike.points.map(p => [p.lat, p.lon]));

      }

      if (b && typeof b.isValid === 'function' && b.isValid()) {

        this.map.fitBounds(b, { padding: [50, 50], maxZoom: 15, animate: true, duration: 0.3 });

      } else if (hike.startPoint) {

        this.map.setView([hike.startPoint.lat, hike.startPoint.lon], 13);

      }

    }



    if (triggerCallback && this.onHikeSelectCallback) {

      this.onHikeSelectCallback(hike);

    }

  }



  deselectHike() {

    this.selectedHike = null;

    this.clearTrack();

    this.clearCursorPosition();

    if (this.selectionHaloLayer) {

      this.selectionHaloLayer.clearLayers();

    }

    this.renderHikeMarkers(this.currentHikesList);

  }



  setCursorPosition(point) {
    if (!this.map || !point) return;
    const lat = point.lat;
    const lon = point.lon !== undefined ? point.lon : point.lng;
    if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return;

    if (!this.cursorMarker) {
      this.cursorMarker = L.circleMarker([lat, lon], {
        radius: 8,
        fillColor: '#ef4444',
        color: '#ffffff',
        weight: 3,
        fillOpacity: 1,
        interactive: false,
        zIndexOffset: 3000
      }).addTo(this.map);
    } else {
      this.cursorMarker.setLatLng([lat, lon]);
      if (!this.map.hasLayer(this.cursorMarker)) {
        this.cursorMarker.addTo(this.map);
      }
    }

    // Affichage permanent de l'altitude et du kilométrage parcouru au point du curseur sur la carte
    const ele = (point.ele != null && !isNaN(point.ele)) ? Math.round(point.ele) : null;
    const distKmRaw = (point.dist != null && !isNaN(point.dist)) ? Number(point.dist) : null;
    const distKmTxt = distKmRaw != null ? `${distKmRaw.toFixed(2).replace('.', ',')} km` : null;
    const tooltipParts = [];
    if (ele != null) tooltipParts.push(`⛰️ ${ele} m`);
    if (distKmTxt) tooltipParts.push(`📏 ${distKmTxt}`);
    const tooltipText = tooltipParts.length > 0 ? tooltipParts.join(' • ') : null;

    if (tooltipText) {
      if (!this.cursorMarker.getTooltip()) {
        this.cursorMarker.bindTooltip(tooltipText, {
          permanent: true,
          direction: 'top',
          offset: [0, -10],
          interactive: false,
          className: 'map-cursor-altitude-tooltip'
        }).openTooltip();
      } else {
        this.cursorMarker.setTooltipContent(tooltipText);
        if (!this.cursorMarker.isTooltipOpen()) {
          this.cursorMarker.openTooltip();
        }
      }
    } else {
      this.cursorMarker.unbindTooltip();
    }

    const hudEle = document.getElementById('map-hud-elevation-val');
    if (hudEle && ele != null) {
      hudEle.textContent = `${ele} m`;
    }
    const hudKmBadge = document.getElementById('map-hud-trackdist');
    const hudKmVal = document.getElementById('map-hud-trackdist-val');
    if (hudKmBadge && hudKmVal) {
      if (distKmTxt) {
        hudKmVal.textContent = distKmTxt;
        hudKmBadge.classList.remove('hidden');
        hudKmBadge.style.display = 'flex';
      } else {
        hudKmBadge.classList.add('hidden');
        hudKmBadge.style.display = '';
      }
    }
  }

  clearCursorPosition() {
    const hudKmBadgeOff = document.getElementById('map-hud-trackdist');
    if (hudKmBadgeOff) {
      hudKmBadgeOff.classList.add('hidden');
      hudKmBadgeOff.style.display = '';
    }
    if (this.cursorMarker) {
      try {
        if (this.map && this.map.hasLayer(this.cursorMarker)) {
          this.map.removeLayer(this.cursorMarker);
        } else if (typeof this.cursorMarker.remove === 'function') {
          this.cursorMarker.remove();
        }
      } catch (e) {}
      this.cursorMarker = null;
    }
  }

  getClosestTrackForCoordinates(latlng) {
    if (!latlng) return null;
    // 1. En mode Cartes & Outils (#carte) : plusieurs traces peuvent être affichées
    if (this.standaloneTracks && this.standaloneTracks.length > 0) {
      if (this.standaloneTracks.length === 1) {
        return this.standaloneTracks[0];
      }
      let bestTrack = this.standaloneTracks[0];
      let bestDistSq = Infinity;
      const lat = latlng.lat;
      const lng = latlng.lng !== undefined ? latlng.lng : latlng.lon;

      for (const track of this.standaloneTracks) {
        if (!track.points || track.points.length === 0) continue;
        const closest = this.findClosestTrackPoint(latlng, track.points, track);
        if (closest && closest.point) {
          const dLat = closest.point.lat - lat;
          const cLon = closest.point.lon !== undefined ? closest.point.lon : closest.point.lng;
          const dLon = cLon - lng;
          const distSq = dLat * dLat + dLon * dLon;
          if (distSq < bestDistSq) {
            bestDistSq = distSq;
            bestTrack = track;
          }
        }
      }
      return bestTrack;
    }
    // 2. En mode Randonner (#randonner) : randonnée sélectionnée ou en aperçu
    if (this.selectedHike && this.selectedHike.points && this.selectedHike.points.length > 0) {
      return this.selectedHike;
    }
    if (window.App && window.App.selectedHike && window.App.selectedHike.points && window.App.selectedHike.points.length > 0) {
      return window.App.selectedHike;
    }
    return null;
  }

  handleMapMouseMoveForTrack(e) {
    if (!this.map || !e || !e.latlng) return;

    const activeHike = this.getClosestTrackForCoordinates(e.latlng);
    if (!activeHike || !activeHike.points || activeHike.points.length === 0) return;

    const closest = this.findClosestTrackPoint(e.latlng, activeHike.points, activeHike);
    if (!closest || !closest.point) return;

    const pMouse = this.map.latLngToContainerPoint(e.latlng);
    const cLat = closest.point.lat;
    const cLon = closest.point.lon !== undefined ? closest.point.lon : closest.point.lng;
    const pTrack = this.map.latLngToContainerPoint([cLat, cLon]);
    const screenDist = Math.hypot(pMouse.x - pTrack.x, pMouse.y - pTrack.y);

    // Rayon d'accroche magnétique de 40 pixels écran
    if (screenDist <= 40) {
      if (this._trackLeaveTimer) {
        clearTimeout(this._trackLeaveTimer);
        this._trackLeaveTimer = null;
      }
      if (window.App) {
        window.App.cancelHoverClear();
        const previewPanel = document.getElementById('hike-preview-panel');
        const isAlreadyShowing = previewPanel && !previewPanel.classList.contains('hidden') &&
          (window.ElevationProfileInstance && window.ElevationProfileInstance.currentHike === activeHike);
        if (!isAlreadyShowing) {
          window.App.showHikePreviewPanel(activeHike);
        }
      }
      this.setCursorPosition(closest.point);
      if (window.ElevationProfileInstance) {
        window.ElevationProfileInstance.setCursorDist(closest.dist);
      }
    } else {
      // La souris s'est éloignée au-delà du rayon d'accroche
      if (this.cursorMarker) {
        this.clearCursorPosition();
        if (window.ElevationProfileInstance) {
          window.ElevationProfileInstance.clearCursor();
        }
      }
    }
  }

  handleMapMouseOutForTrack() {
    if (this.cursorMarker) {
      this.clearCursorPosition();
      if (window.ElevationProfileInstance) {
        window.ElevationProfileInstance.clearCursor();
      }
    }
  }



  // =========================================================================

  // CARROYAGE UTM & OUTILS CARTOGRAPHIQUES (TOP 25)

  // =========================================================================



  /**

   * Conversion WGS84 (Lat, Lon) vers UTM (Zone, Band, Easting, Northing)

   * Précision sub-millimétrique basée sur l'ellipsoïde WGS84 standard IGN/OTAN

   */

  static latLonToUtm(lat, lon) {

    const a = 6378137.0;

    const f = 1 / 298.257223563;

    const b = a * (1 - f);

    const e2 = (a * a - b * b) / (a * a);

    const e_prime2 = (a * a - b * b) / (b * b);

    const k0 = 0.9996;



    let zone = Math.floor((lon + 180) / 6) + 1;

    if (lat >= 56.0 && lat < 64.0 && lon >= 3.0 && lon < 12.0) zone = 32;



    const lon0 = (zone - 1) * 6 - 180 + 3;

    const lon0_rad = (lon0 * Math.PI) / 180;

    const lat_rad = (lat * Math.PI) / 180;

    const lon_rad = (lon * Math.PI) / 180;



    const N = a / Math.sqrt(1 - e2 * Math.sin(lat_rad) * Math.sin(lat_rad));

    const T = Math.tan(lat_rad) * Math.tan(lat_rad);

    const C = e_prime2 * Math.cos(lat_rad) * Math.cos(lat_rad);

    const A = (lon_rad - lon0_rad) * Math.cos(lat_rad);



    const M = a * (

      (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256) * lat_rad

      - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(2 * lat_rad)

      + (15 * e2 * e2 / 256 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(4 * lat_rad)

      - (35 * Math.pow(e2, 3) / 3072) * Math.sin(6 * lat_rad)

    );



    const easting = k0 * N * (

      A + (1 - T + C) * Math.pow(A, 3) / 6

      + (5 - 18 * T + T * T + 72 * C - 58 * e_prime2) * Math.pow(A, 5) / 120

    ) + 500000.0;



    let northing = k0 * (

      M + N * Math.tan(lat_rad) * (

        (A * A) / 2

        + (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24

        + (61 - 58 * T + T * T + 600 * C - 330 * e_prime2) * Math.pow(A, 6) / 720

      )

    );



    if (lat < 0) {

      northing += 10000000.0;

    }



    const bands = 'CDEFGHJKLMNPQRSTUVWX';

    let band = 'N';

    if (lat >= -80 && lat <= 84) {

      const idx = Math.floor((lat + 80) / 8);

      band = bands[Math.min(idx, bands.length - 1)];

    }



    return {

      zone,

      band,

      easting: Math.round(easting),

      northing: Math.round(northing),

      formatted: `${zone}${band} ${Math.round(easting)} E  ${Math.round(northing)} N`

    };

  }



  /**

   * Conversion Inverse UTM vers WGS84 (Lat, Lon)

   */

  static utmToLatLon(easting, northing, zone, isNorthern = true) {

    const a = 6378137.0;

    const f = 1 / 298.257223563;

    const b = a * (1 - f);

    const e2 = (a * a - b * b) / (a * a);

    const e_prime2 = (a * a - b * b) / (b * b);

    const k0 = 0.9996;



    const x = easting - 500000.0;

    const y = isNorthern ? northing : northing - 10000000.0;

    const lon0 = (zone - 1) * 6 - 180 + 3;

    const lon0_rad = (lon0 * Math.PI) / 180;



    const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

    const M = y / k0;

    const mu = M / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256));



    const phi1_rad = mu

      + (3 * e1 / 2 - 27 * Math.pow(e1, 3) / 32) * Math.sin(2 * mu)

      + (21 * e1 * e1 / 16 - 55 * Math.pow(e1, 4) / 32) * Math.sin(4 * mu)

      + (151 * Math.pow(e1, 3) / 96) * Math.sin(6 * mu);



    const N1 = a / Math.sqrt(1 - e2 * Math.sin(phi1_rad) * Math.sin(phi1_rad));

    const T1 = Math.tan(phi1_rad) * Math.tan(phi1_rad);

    const C1 = e_prime2 * Math.cos(phi1_rad) * Math.cos(phi1_rad);

    const R1 = a * (1 - e2) / Math.pow(1 - e2 * Math.sin(phi1_rad) * Math.sin(phi1_rad), 1.5);

    const D = x / (N1 * k0);



    const lat_rad = phi1_rad - (N1 * Math.tan(phi1_rad) / R1) * (

      (D * D) / 2

      - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * e_prime2) * Math.pow(D, 4) / 24

      + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * e_prime2 - 3 * C1 * C1) * Math.pow(D, 6) / 720

    );



    const lon_rad = lon0_rad + (

      D

      - (1 + 2 * T1 + C1) * Math.pow(D, 3) / 6

      + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * e_prime2 + 24 * T1 * T1) * Math.pow(D, 5) / 120

    ) / Math.cos(phi1_rad);



    return {

      lat: (lat_rad * 180) / Math.PI,

      lon: (lon_rad * 180) / Math.PI

    };

  }



  /**

   * Rendu dynamique du Carroyage UTM kilométrique sur la carte

   */

  renderUtmGrid() {

    if (!this.map || !this.utmGridLayer || !this.map.hasLayer(this.utmGridLayer)) return;

    this.utmGridLayer.clearLayers();



    // Le carroyage UTM kilométrique est universel (WGS84 mondial) et actif sur tous les calques



    const zoom = this.map.getZoom();

    // Le carroyage kilométrique officiel TOP 25 (1 km x 1 km) est actif aux échelles de randonnée

    // (zoom >= 13, soit échelle 1:50 000 et 1:25 000 TOP 25).

    // Aux échelles régionales ou départementales (zoom < 13, échelle > 1:100 000), il est masqué

    // pour éviter tout quadrillage serré et illisible.

    if (zoom < 13) return;



    const step = 1000; // Strictement 1 km x 1 km officiel TOP 25



    const bounds = this.map.getBounds();

    const sw = bounds.getSouthWest();

    const ne = bounds.getNorthEast();

    const center = bounds.getCenter();



    const centerUtm = MapManager.latLonToUtm(center.lat, center.lng);

    const zone = centerUtm.zone;



    const utmSW = MapManager.latLonToUtm(sw.lat, sw.lng);

    const utmNE = MapManager.latLonToUtm(ne.lat, ne.lng);

    const utmNW = MapManager.latLonToUtm(ne.lat, sw.lng);

    const utmSE = MapManager.latLonToUtm(sw.lat, ne.lng);



    const minE = Math.min(utmSW.easting, utmNE.easting, utmNW.easting, utmSE.easting);

    const maxE = Math.max(utmSW.easting, utmNE.easting, utmNW.easting, utmSE.easting);

    const minN = Math.min(utmSW.northing, utmNE.northing, utmNW.northing, utmSE.northing);

    const maxN = Math.max(utmSW.northing, utmNE.northing, utmNW.northing, utmSE.northing);



    const startE = Math.floor(minE / step) * step;

    const endE = Math.ceil(maxE / step) * step;

    const startN = Math.floor(minN / step) * step;

    const endN = Math.ceil(maxN / step) * step;



    // Protection surcharge

    const countE = Math.round((endE - startE) / step);

    const countN = Math.round((endN - startN) / step);

    if (countE > 60 || countN > 60 || countE < 1 || countN < 1) return;



    // Marges de sécurité intérieures pour que les étiquettes restent en permanence

    // visibles dans l'écran (cadre topographique permanent façon carte IGN papier),

    // dégagées de l'en-tête (55px), du filtre haut et du HUD bas (48px)

    const size = this.map.getSize();

    const padTop = 55;

    const padBottom = 48;

    const padLeft = 28;

    const padRight = 28;



    const visTopLat = this.map.containerPointToLatLng([size.x / 2, padTop]).lat;

    const visBottomLat = this.map.containerPointToLatLng([size.x / 2, size.y - padBottom]).lat;

    const visLeftLon = this.map.containerPointToLatLng([padLeft, size.y / 2]).lng;

    const visRightLon = this.map.containerPointToLatLng([size.x - padRight, size.y / 2]).lng;



    const utmVisTop = MapManager.latLonToUtm(visTopLat, center.lng);

    const utmVisBottom = MapManager.latLonToUtm(visBottomLat, center.lng);

    const utmVisLeft = MapManager.latLonToUtm(center.lat, visLeftLon);

    const utmVisRight = MapManager.latLonToUtm(center.lat, visRightLon);



    const safeBottomN = utmVisBottom.northing;

    const safeTopN = utmVisTop.northing;

    const safeLeftE = utmVisLeft.easting;

    const safeRightE = utmVisRight.easting;



    // Lignes verticales de carroyage (Easting constant)

    const nSteps = 6;

    for (let e = startE; e <= endE; e += step) {

      const linePts = [];

      for (let s = 0; s <= nSteps; s++) {

        const currN = startN + (s / nSteps) * (endN - startN);

        const ll = MapManager.utmToLatLon(e, currN, zone, center.lat >= 0);

        linePts.push([ll.lat, ll.lon]);

      }



      // 1. Liseré sous-jacent blanc pour contraste maximal sur forêts, reliefs et rochers

      L.polyline(linePts, {

        color: '#ffffff',

        weight: 3.5,

        opacity: 0.8,

        interactive: false

      }).addTo(this.utmGridLayer);



      // 2. Ligne principale continue Bleu Cartographique TOP 25

      L.polyline(linePts, {

        color: '#0284c7', // Bleu Cyan officiel TOP 25

        weight: 1.8,

        opacity: 0.95,

        interactive: false

      }).addTo(this.utmGridLayer);



      // Étiquette kilométrique en haut et en bas (ancrées en permanence sur les bords visibles de l'écran)

      const km = Math.round(e / 1000);

      const icon = L.divIcon({

        className: 'utm-grid-label',

        html: `<span>${km}</span>`,

        iconSize: [32, 18],

        iconAnchor: [16, 9]

      });

      const ptBottom = MapManager.utmToLatLon(e, safeBottomN, zone, center.lat >= 0);

      const ptTop = MapManager.utmToLatLon(e, safeTopN, zone, center.lat >= 0);

      L.marker([ptBottom.lat, ptBottom.lon], { icon, interactive: false }).addTo(this.utmGridLayer);

      L.marker([ptTop.lat, ptTop.lon], { icon, interactive: false }).addTo(this.utmGridLayer);

    }



    // Lignes horizontales de carroyage (Northing constant)

    for (let n = startN; n <= endN; n += step) {

      const linePts = [];

      for (let s = 0; s <= nSteps; s++) {

        const currE = startE + (s / nSteps) * (endE - startE);

        const ll = MapManager.utmToLatLon(currE, n, zone, center.lat >= 0);

        linePts.push([ll.lat, ll.lon]);

      }



      // 1. Liseré sous-jacent blanc pour contraste maximal

      L.polyline(linePts, {

        color: '#ffffff',

        weight: 3.5,

        opacity: 0.8,

        interactive: false

      }).addTo(this.utmGridLayer);



      // 2. Ligne principale continue Bleu Cartographique TOP 25

      L.polyline(linePts, {

        color: '#0284c7',

        weight: 1.8,

        opacity: 0.95,

        interactive: false

      }).addTo(this.utmGridLayer);



      // Étiquette kilométrique à gauche et à droite (ancrées en permanence sur les bords visibles de l'écran)

      const km = Math.round(n / 1000);

      const icon = L.divIcon({

        className: 'utm-grid-label',

        html: `<span>${km}</span>`,

        iconSize: [42, 18],

        iconAnchor: [21, 9]

      });

      const ptLeft = MapManager.utmToLatLon(safeLeftE, n, zone, center.lat >= 0);

      const ptRight = MapManager.utmToLatLon(safeRightE, n, zone, center.lat >= 0);

      L.marker([ptLeft.lat, ptLeft.lon], { icon, interactive: false }).addTo(this.utmGridLayer);

      L.marker([ptRight.lat, ptRight.lon], { icon, interactive: false }).addTo(this.utmGridLayer);

    }

  }



  /**

   * Calcul du ratio d'échelle cartographique dynamique selon le zoom et la latitude

   */

  getNumericScaleRatio() {

    if (!this.map) return 25000;

    const center = this.map.getCenter();

    const zoom = this.map.getZoom();

    const metersPerPixel = (40075016.686 * Math.cos((center.lat * Math.PI) / 180)) / (256 * Math.pow(2, zoom));

    const cssPxPerCm = this.getScreenCssPxPerCm();

    // 1 cm sur écran = (cssPxPerCm * metersPerPixel) mètres sur le terrain -> en cm: x 100

    const scale = cssPxPerCm * metersPerPixel * 100;

    return Math.round(scale);

  }



  /**

   * Mise à jour du bandeau HUD sur la carte (Échelle dynamique & saisissable)

   */

  updateMapHud() {

    if (!this.map) return;

    this.setupScaleInputListeners();

    const scaleInput = document.getElementById('map-hud-scale-input');

    const scale = this.getNumericScaleRatio();

    if (scaleInput && document.activeElement !== scaleInput) {

      scaleInput.value = scale.toLocaleString('fr-FR');

      const calib = this.getScreenCalibration();

      const calibText = calib.isCalibrated ? ` • Écran étalonné : ${calib.name}` : '';

      if (scale >= 22000 && scale <= 28000) {

        scaleInput.title = `Échelle 1 : ${scale.toLocaleString('fr-FR')} (proche TOP 25)${calibText}. Saisissez une valeur et appuyez sur Entrée pour ajuster la carte.`;

      } else {

        scaleInput.title = `Échelle 1 : ${scale.toLocaleString('fr-FR')}${calibText}. Saisissez une valeur et appuyez sur Entrée pour ajuster la carte.`;

      }

    }



    const btnCalib = document.getElementById('btn-open-screen-calib');

    if (btnCalib) {

      const calib = this.getScreenCalibration();

      if (calib.isCalibrated) {

        btnCalib.classList.add('text-emerald-300', 'border-emerald-400', 'bg-emerald-950/70');

        btnCalib.title = `Écran étalonné : ${calib.name} (1 cm sur l'écran = vraie mesure terrain). Cliquez pour modifier.`;

      } else {

        btnCalib.classList.remove('text-emerald-300', 'border-emerald-400', 'bg-emerald-950/70');

        btnCalib.title = "Étalonner mon écran pour avoir 1 cm vrai sur la vitre (Règle physique)";

      }

    }

  }



  /**

   * Mise à jour des coordonnées GPS et UTM du curseur en direct (optimisé requestAnimationFrame)

   */

  updateCursorCoords(latlng) {

    this._pendingCursorLatLng = latlng;

    const now = performance.now();

    if (!latlng || !this._lastCursorRenderTs || (now - this._lastCursorRenderTs) >= 16) {

      this._lastCursorRenderTs = now;

      if (this._cursorRafId) {

        cancelAnimationFrame(this._cursorRafId);

        this._cursorRafId = null;

      }

      this._renderCursorCoords(latlng);

      return;

    }

    if (this._cursorRafId) return;

    this._cursorRafId = requestAnimationFrame(() => {

      this._cursorRafId = null;

      this._lastCursorRenderTs = performance.now();

      this._renderCursorCoords(this._pendingCursorLatLng);

    });

  }



  _renderCursorCoords(latlng) {

    const wgsEl = document.getElementById('map-hud-wgs84');

    const utmEl = document.getElementById('map-hud-utm');

    if (!wgsEl || !utmEl) return;



    const pt = latlng || (this.map ? this.map.getCenter() : { lat: 43.1189, lng: 5.8033 });

    const lat = pt.lat;

    const lon = pt.lng;



    const latStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;

    const lonStr = `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'O'}`;

    wgsEl.innerHTML = `<span>📍</span> <span>${latStr}, ${lonStr}</span>`;



    const utm = MapManager.latLonToUtm(lat, lon);
    utmEl.innerHTML = `<span>🌐</span> <span>${utm.zone}${utm.band} ${utm.easting} E ${utm.northing} N</span>`;



    this._lastCoords = {

      lat,

      lon,

      latStr,

      lonStr,

      utm,

      elevation: this._currentElevation

    };



    // Actualisation altimétrique temporisée (uniquement en France métropolitaine et DOM)
    if (!this.isInsideFrance(lat, lon)) {
      if (this._elevationDebounceTimer) {
        clearTimeout(this._elevationDebounceTimer);
        this._elevationDebounceTimer = null;
      }
      if (this._elevationAbortCtrl) {
        this._elevationAbortCtrl.abort();
        this._elevationAbortCtrl = null;
      }
      this._applyElevationResult(null);
    } else {
      this.scheduleElevationFetch(lat, lon);
    }



    // N'afficher la commune française que lorsque le curseur (ou la zone) est en France

    if (!this.isInsideFrance(lat, lon)) {

      if (this._cityTimeout) {

        clearTimeout(this._cityTimeout);

        this._cityTimeout = null;

      }

      if (this._cityAbortCtrl) {

        this._cityAbortCtrl.abort();

        this._cityAbortCtrl = null;

      }

      this._applyCityResult('');

    } else {

      this.scheduleCityFetch(lat, lon);

    }

  }



  /**

   * Copie dans le presse-papier des coordonnées actuelles

   */

  copyCurrentCoordsToClipboard() {

    const c = this._lastCoords;

    if (!c) return;

    const altText = (c.elevation !== null && c.elevation !== undefined) ? ` • Alt. ${c.elevation} m` : '';

    const cityText = this.currentCity ? ` • ${this.currentCity}` : '';

    const text = `GPS WGS84 : ${c.lat.toFixed(5)}°, ${c.lon.toFixed(5)}° (${c.latStr}, ${c.lonStr}${altText}) | Carroyage UTM : ${c.utm.zone}${c.utm.band} ${c.utm.easting} m E, ${c.utm.northing} m N`;

    if (navigator.clipboard && navigator.clipboard.writeText) {

      navigator.clipboard.writeText(text).then(() => {

        if (window.App && window.App.showToast) {

          window.App.showToast(`📋 Coordonnées copiées : ${c.latStr}, ${c.lonStr} (UTM ${c.utm.zone}${c.utm.band} ${c.utm.easting}E ${c.utm.northing}N)`, "success");

        }

      }).catch(() => {

        prompt("Coordonnées GPS & UTM :", text);

      });

    } else {

      prompt("Coordonnées GPS & UTM :", text);

    }

  }

  /**
   * Parse des coordonnées GPS (décimales, cardinales, DMS, fiche RandoFinder), UTM ou URL Maps/OSM
   * Retourne { lat, lon, format } ou null si invalide
   */
  static parseCoordinatesText(raw) {
    if (typeof raw !== 'string') return null;
    const text = raw.trim();
    if (!text) return null;

    const toNum = (s) => parseFloat(String(s).replace(',', '.'));
    const validResult = (lat, lon, format) => {
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        lat >= -90 &&
        lat <= 90 &&
        lon >= -180 &&
        lon <= 180
      ) {
        return { lat, lon, format };
      }
      return null;
    };

    // 1. URLs Google Maps (@lat,lon / ?q=lat,lon) et OpenStreetMap (#map=zoom/lat/lon)
    const urlAt = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (urlAt) {
      const res = validResult(parseFloat(urlAt[1]), parseFloat(urlAt[2]), 'url');
      if (res) return res;
    }
    const urlQuery = text.match(/[?&](?:q|ll|query)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (urlQuery) {
      const res = validResult(parseFloat(urlQuery[1]), parseFloat(urlQuery[2]), 'url');
      if (res) return res;
    }
    const urlOsm = text.match(/#map=\d+\/(-?\d+(?:\.\d+)?)\/(-?\d+(?:\.\d+)?)/);
    if (urlOsm) {
      const res = validResult(parseFloat(urlOsm[1]), parseFloat(urlOsm[2]), 'url');
      if (res) return res;
    }

    // 2. Fiche complète copiée depuis RandoFinder
    const rfMatch = text.match(/GPS\s+WGS84\s*:\s*([+-]?\d+(?:[.,]\d+)?)°?\s*,\s*([+-]?\d+(?:[.,]\d+)?)°?/i);
    if (rfMatch) {
      const res = validResult(toNum(rfMatch[1]), toNum(rfMatch[2]), 'randofinder');
      if (res) return res;
    }

    // 3. Degrés Minutes Secondes (DMS) : ex. 43°08'00.6"N 5°42'59.0"E
    const dmsMatch = text.match(/(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:"|″|'')?\s*([NSEOW])\b[^0-9+-]*?(\d{1,3})\s*°\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:"|″|'')?\s*([NSEOW])/i);
    if (dmsMatch) {
      const m1 = parseInt(dmsMatch[2], 10);
      const s1 = toNum(dmsMatch[3]);
      const d1 = dmsMatch[4].toUpperCase();
      const m2 = parseInt(dmsMatch[6], 10);
      const s2 = toNum(dmsMatch[7]);
      const d2 = dmsMatch[8].toUpperCase();
      if (m1 < 60 && s1 < 60 && m2 < 60 && s2 < 60) {
        let v1 = parseInt(dmsMatch[1], 10) + m1 / 60 + s1 / 3600;
        let v2 = parseInt(dmsMatch[5], 10) + m2 / 60 + s2 / 3600;
        if (d1 === 'S' || d1 === 'O' || d1 === 'W') v1 = -v1;
        if (d2 === 'S' || d2 === 'O' || d2 === 'W') v2 = -v2;
        const isFirstLat = d1 === 'N' || d1 === 'S';
        const isSecondLat = d2 === 'N' || d2 === 'S';
        if (isFirstLat !== isSecondLat) {
          const res = isFirstLat ? validResult(v1, v2, 'dms') : validResult(v2, v1, 'dms');
          if (res) return res;
        }
      }
    }

    // 4. Coordonnées UTM : ex. 31T 728057 E 4777833 N
    const utmMatch = text.match(/\b(\d{1,2})\s*([C-X])\s+(\d{5,7}(?:[.,]\d+)?)\s*(?:m\s*)?E?[,\s]+(\d{6,7}(?:[.,]\d+)?)\s*(?:m\s*)?N?\b/i);
    if (utmMatch) {
      const zone = parseInt(utmMatch[1], 10);
      const band = utmMatch[2].toUpperCase();
      const easting = toNum(utmMatch[3]);
      const northing = toNum(utmMatch[4]);
      if (zone >= 1 && zone <= 60 && Number.isFinite(easting) && Number.isFinite(northing)) {
        const ll = MapManager.utmToLatLon(easting, northing, zone, band >= 'N');
        const res = validResult(ll.lat, ll.lon, 'utm');
        if (res) return res;
      }
    }

    // 5. Degrés décimaux avec lettres cardinales : ex. 43.1335° N, 5.7164° O
    const cardMatch = text.match(/([+-]?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([NSEOW])\b\s*[,;\s/]+\s*([+-]?\d{1,3}(?:[.,]\d+)?)\s*°?\s*([NSEOW])\b/i);
    if (cardMatch) {
      const d1 = cardMatch[2].toUpperCase();
      const d2 = cardMatch[4].toUpperCase();
      let v1 = Math.abs(toNum(cardMatch[1]));
      let v2 = Math.abs(toNum(cardMatch[3]));
      if (d1 === 'S' || d1 === 'O' || d1 === 'W') v1 = -v1;
      if (d2 === 'S' || d2 === 'O' || d2 === 'W') v2 = -v2;
      const isFirstLat = d1 === 'N' || d1 === 'S';
      const isSecondLat = d2 === 'N' || d2 === 'S';
      if (isFirstLat !== isSecondLat) {
        const res = isFirstLat ? validResult(v1, v2, 'cardinal') : validResult(v2, v1, 'cardinal');
        if (res) return res;
      }
    }

    // 6. Paire décimale simple : virgules françaises (43,1335 ; 5,7164) puis points standard (43.1335, 5.7164)
    const frDecimalMatch = text.match(/^\s*([+-]?\d+,\d+)\s*[;\s/]+\s*([+-]?\d+,\d+)\s*$/);
    if (frDecimalMatch) {
      const res = validResult(toNum(frDecimalMatch[1]), toNum(frDecimalMatch[2]), 'decimal');
      if (res) return res;
    }
    const stdDecimalMatch = text.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s/]+\s*([+-]?\d+(?:\.\d+)?)\s*$/);
    if (stdDecimalMatch) {
      const res = validResult(parseFloat(stdDecimalMatch[1]), parseFloat(stdDecimalMatch[2]), 'decimal');
      if (res) return res;
    }

    return null;
  }

  /**
   * Initialise le menu contextuel au clic droit (et appui long mobile) sur la carte
   */
  initMapContextMenu() {
    if (this._contextMenuInitialized || !this.map) return;
    this._contextMenuInitialized = true;

    this.map.on('contextmenu', (e) => {
      if (this.areaSelectionActive) return;

      const orig = e.originalEvent;
      if (orig && orig.target) {
        if (orig.target.closest('.leaflet-control, #map-context-menu, #map-paste-coords-modal, #map-bottom-dock, #map-world-search-box, .floating-window')) {
          return;
        }
        if (orig.target.closest('.leaflet-marker-icon') && window.GpxCreatorEditorInstance && (window.GpxCreatorEditorInstance.mode === 'create' || window.GpxCreatorEditorInstance._isAppendTrackMode)) {
          return;
        }
      }

      if (orig) {
        if (typeof orig.preventDefault === 'function') orig.preventDefault();
        if (typeof orig.stopPropagation === 'function') orig.stopPropagation();
      }

      this.openMapContextMenu(e.latlng, orig);
    });

    this.map.on('click movestart zoomstart', () => this.closeMapContextMenu());

    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        this.closeMapContextMenu();
        this.closePasteCoordsModal();
      }
    });

    document.addEventListener('mousedown', (ev) => {
      const menu = document.getElementById('map-context-menu');
      if (menu && !menu.classList.contains('hidden') && !menu.contains(ev.target)) {
        this.closeMapContextMenu();
      }
    });
  }

  _ensureContextMenuElement() {
    let menu = document.getElementById('map-context-menu');
    if (menu) return menu;

    menu = document.createElement('div');
    menu.id = 'map-context-menu';
    menu.className = 'hidden';
    menu.style.cssText = 'position:fixed;z-index:9999;width:280px;background:rgba(15,23,42,0.96);color:#f8fafc;border:2px solid rgba(51,65,85,0.95);border-radius:16px;box-shadow:0 20px 45px rgba(2,6,23,0.65);backdrop-filter:blur(12px);overflow:hidden;user-select:none;font-family:system-ui,-apple-system,sans-serif;';
    menu.innerHTML = `
      <div style="padding:10px 12px;border-bottom:1px solid rgba(51,65,85,0.85);background:rgba(30,41,59,0.55);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
          <span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.04em;color:#34d399;">📍 Point sélectionné</span>
          <button id="ctx-menu-close" type="button" title="Fermer (Échap)" style="background:transparent;border:none;color:#94a3b8;font-size:13px;font-weight:900;cursor:pointer;padding:2px 6px;border-radius:6px;line-height:1;">✕</button>
        </div>
        <div id="ctx-menu-wgs84" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;font-weight:800;color:#ffffff;"></div>
        <div id="ctx-menu-utm" style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;font-weight:700;color:#7dd3fc;margin-top:2px;"></div>
        <div id="ctx-menu-meta" style="display:none;font-size:11px;font-weight:600;color:#fcd34d;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"></div>
      </div>
      <div style="padding:6px;display:flex;flex-direction:column;gap:4px;">
        <button id="ctx-btn-copy-gps" type="button" style="width:100%;text-align:left;background:transparent;border:none;color:#f8fafc;padding:8px 10px;border-radius:10px;cursor:pointer;display:flex;flex-direction:column;gap:1px;">
          <span style="font-size:12.5px;font-weight:800;">📍 Copier GPS</span>
          <span id="ctx-hint-copy-gps" style="font-size:10.5px;color:#94a3b8;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;"></span>
        </button>
        <button id="ctx-btn-copy-full" type="button" style="width:100%;text-align:left;background:transparent;border:none;color:#f8fafc;padding:8px 10px;border-radius:10px;cursor:pointer;display:flex;flex-direction:column;gap:1px;">
          <span style="font-size:12.5px;font-weight:800;">📋 Copier fiche complète</span>
          <span style="font-size:10.5px;color:#94a3b8;">GPS + Altitude + Commune + UTM</span>
        </button>
        <div style="border-top:1px solid rgba(51,65,85,0.8);margin:2px 4px;"></div>
        <button id="ctx-btn-paste-go" type="button" style="width:100%;text-align:left;background:transparent;border:none;color:#f8fafc;padding:8px 10px;border-radius:10px;cursor:pointer;display:flex;flex-direction:column;gap:1px;">
          <span style="font-size:12.5px;font-weight:800;color:#6ee7b7;">📌 Coller des coordonnées</span>
          <span style="font-size:10.5px;color:#94a3b8;">Aller au point (GPS ou UTM)</span>
        </button>
        <div style="border-top:1px solid rgba(51,65,85,0.8);margin:2px 4px;"></div>
        <button id="ctx-btn-add-annotation" type="button" style="width:100%;text-align:left;background:transparent;border:none;color:#f8fafc;padding:8px 10px;border-radius:10px;cursor:pointer;display:flex;flex-direction:column;gap:1px;">
          <span style="font-size:12.5px;font-weight:800;color:#fbbf24;">📝 Ajouter une annotation ici</span>
          <span style="font-size:10.5px;color:#94a3b8;">Texte libre imprimable ou non en PDF</span>
        </button>
      </div>
    `;

    menu.addEventListener('contextmenu', (ev) => ev.preventDefault());
    menu.querySelectorAll('#ctx-btn-copy-gps, #ctx-btn-copy-full, #ctx-btn-paste-go, #ctx-btn-add-annotation').forEach((btn) => {
      btn.addEventListener('mouseenter', () => { btn.style.background = 'rgba(51,65,85,0.75)'; });
      btn.addEventListener('mouseleave', () => { btn.style.background = 'transparent'; });
    });

    document.body.appendChild(menu);

    menu.querySelector('#ctx-menu-close').addEventListener('click', () => this.closeMapContextMenu());
    menu.querySelector('#ctx-btn-copy-gps').addEventListener('click', () => this.copyContextMenuCoords('gps'));
    menu.querySelector('#ctx-btn-copy-full').addEventListener('click', () => this.copyContextMenuCoords('full'));
    menu.querySelector('#ctx-btn-paste-go').addEventListener('click', () => this.pasteCoordsFromClipboardAndGo());
    menu.querySelector('#ctx-btn-add-annotation').addEventListener('click', () => {
      const pt = this._contextMenuPoint;
      this.closeMapContextMenu();
      if (pt && pt.lat != null && pt.lon != null) {
        this.openAnnotationModal({ lat: pt.lat, lon: pt.lon });
      }
    });

    return menu;
  }

  _updateContextMenuMeta() {
    const metaEl = document.getElementById('ctx-menu-meta');
    const pt = this._contextMenuPoint;
    if (!metaEl || !pt) return;

    const parts = [];
    if (pt.elevation !== null && pt.elevation !== undefined) {
      parts.push(`⛰️ ${pt.elevation} m`);
    }
    if (pt.city) {
      parts.push(`🏛️ ${pt.city}`);
    }

    if (parts.length > 0) {
      metaEl.textContent = parts.join(' • ');
      metaEl.style.display = 'block';
    } else {
      metaEl.textContent = '';
      metaEl.style.display = 'none';
    }
  }

  async _fetchContextMenuMetadata(lat, lon, token) {
    if (!this.isInsideFrance(lat, lon) || !this._contextMenuPoint) return;

    if (this._ctxAbortCtrl) {
      try { this._ctxAbortCtrl.abort(); } catch (_) {}
    }
    this._ctxAbortCtrl = new AbortController();
    const signal = this._ctxAbortCtrl.signal;

    const needElev = this._contextMenuPoint.elevation === null;
    const needCity = !this._contextMenuPoint.city;

    if (needElev) {
      fetch(`https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${lon}&lat=${lat}&resource=ign_rge_alti_wld`, {
        signal,
        headers: { 'Accept': 'application/json' }
      }).then((resp) => resp.ok ? resp.json() : null).then((data) => {
        if (!this._contextMenuPoint || this._contextMenuPoint._token !== token) return;
        const rawZ = data?.elevations?.[0]?.z;
        if (typeof rawZ === 'number' && rawZ > -9999) {
          this._contextMenuPoint.elevation = Math.round(rawZ);
          this._updateContextMenuMeta();
        }
      }).catch(() => {});
    }

    if (needCity) {
      fetch(`https://geo.api.gouv.fr/communes?lat=${lat}&lon=${lon}&fields=nom,code,codeDepartement,contour`, {
        signal,
        headers: { 'Accept': 'application/json' }
      }).then((resp) => resp.ok ? resp.json() : null).then((data) => {
        if (!this._contextMenuPoint || this._contextMenuPoint._token !== token) return;
        if (Array.isArray(data) && data.length > 0 && data[0].nom) {
          const item = data[0];
          const cached = this._cacheCommuneFromApiItem(item);
          this._contextMenuPoint.city = cached ? cached.name : `${item.nom}${item.codeDepartement ? ` (${item.codeDepartement})` : ''}`;
          this._updateContextMenuMeta();
        }
      }).catch(() => {});
    }
  }

  openMapContextMenu(latlng, originalEvent) {
    if (!this.map || !latlng) return;
    this.closeMapContextMenu();

    const lat = latlng.lat;
    const lon = latlng.lng;
    const latStr = `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(lon).toFixed(5)}° ${lon >= 0 ? 'E' : 'O'}`;
    const utm = MapManager.latLonToUtm(lat, lon);
    const elevKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;
    const cachedElev = (this._elevationCache && this._elevationCache.has(elevKey)) ? this._elevationCache.get(elevKey) : null;

    const cachedCityEntry = this.findCachedCity(lat, lon);
    const cachedCity = cachedCityEntry ? cachedCityEntry.name : '';

    const token = Date.now() + Math.random();
    this._contextMenuPoint = {
      lat,
      lon,
      latStr,
      lonStr,
      utm,
      elevation: cachedElev,
      city: cachedCity,
      _token: token
    };

    const targetIcon = L.divIcon({
      className: 'rf-ctx-target-marker',
      html: '<div style="width:18px;height:18px;border-radius:9999px;background:rgba(16,185,129,0.28);border:2px solid #10b981;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px rgba(15,23,42,0.55);"><div style="width:6px;height:6px;border-radius:9999px;background:#34d399;border:1px solid #ffffff;"></div></div>',
      iconSize: [18, 18],
      iconAnchor: [9, 9]
    });
    this._contextMenuMarker = L.marker([lat, lon], {
      icon: targetIcon,
      interactive: false,
      zIndexOffset: 2000
    }).addTo(this.map);

    const menu = this._ensureContextMenuElement();
    const gpsShort = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    menu.querySelector('#ctx-menu-wgs84').textContent = `${latStr}, ${lonStr}`;
    menu.querySelector('#ctx-menu-utm').textContent = `🌐 ${utm.zone}${utm.band} ${utm.easting} E ${utm.northing} N`;
    menu.querySelector('#ctx-hint-copy-gps').textContent = gpsShort;
    this._updateContextMenuMeta();

    let rawX = null;
    let rawY = null;
    if (originalEvent) {
      if (typeof originalEvent.clientX === 'number' && typeof originalEvent.clientY === 'number') {
        rawX = originalEvent.clientX;
        rawY = originalEvent.clientY;
      } else if (originalEvent.touches && originalEvent.touches[0]) {
        rawX = originalEvent.touches[0].clientX;
        rawY = originalEvent.touches[0].clientY;
      } else if (originalEvent.changedTouches && originalEvent.changedTouches[0]) {
        rawX = originalEvent.changedTouches[0].clientX;
        rawY = originalEvent.changedTouches[0].clientY;
      }
    }
    if (rawX === null || rawY === null) {
      const cPt = this.map.latLngToContainerPoint(latlng);
      const rect = this.map.getContainer().getBoundingClientRect();
      rawX = rect.left + cPt.x;
      rawY = rect.top + cPt.y;
    }

    menu.classList.remove('hidden');
    const pad = 10;
    const mw = menu.offsetWidth || 280;
    const mh = menu.offsetHeight || 220;
    const posX = Math.max(pad, Math.min(rawX + 4, window.innerWidth - mw - pad));
    const posY = Math.max(pad, Math.min(rawY + 4, window.innerHeight - mh - pad));
    menu.style.left = `${posX}px`;
    menu.style.top = `${posY}px`;

    if (this.isInsideFrance(lat, lon) && (cachedElev === null || !cachedCity)) {
      this._fetchContextMenuMetadata(lat, lon, token);
    }
  }

  closeMapContextMenu() {
    if (this._ctxAbortCtrl) {
      try { this._ctxAbortCtrl.abort(); } catch (_) {}
      this._ctxAbortCtrl = null;
    }
    const menu = document.getElementById('map-context-menu');
    if (menu) menu.classList.add('hidden');
    if (this._contextMenuMarker && this.map) {
      try { this.map.removeLayer(this._contextMenuMarker); } catch (_) {}
    }
    this._contextMenuMarker = null;
  }

  async _writeTextToClipboard(text, fallbackLabel = 'Coordonnées GPS :') {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch (_) {}
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) return true;
    } catch (_) {}

    prompt(fallbackLabel, text);
    return false;
  }

  async copyContextMenuCoords(mode = 'gps') {
    const pt = this._contextMenuPoint;
    if (!pt) return;

    const gpsShort = `${pt.lat.toFixed(5)}, ${pt.lon.toFixed(5)}`;
    const altText = (pt.elevation !== null && pt.elevation !== undefined) ? ` • Alt. ${pt.elevation} m` : '';
    const cityText = pt.city ? ` • ${pt.city}` : '';
    const fullText = `GPS WGS84 : ${pt.lat.toFixed(5)}°, ${pt.lon.toFixed(5)}° (${pt.latStr}, ${pt.lonStr}${altText}${cityText}) | Carroyage UTM : ${pt.utm.zone}${pt.utm.band} ${pt.utm.easting} m E, ${pt.utm.northing} m N`;
    const text = mode === 'full' ? fullText : gpsShort;

    const saved = { lat: pt.lat, lon: pt.lon, label: gpsShort, fullText };
    this._copiedMapCoords = saved;
    try { localStorage.setItem('rf_last_copied_coords', JSON.stringify(saved)); } catch (_) {}

    await this._writeTextToClipboard(text, mode === 'full' ? 'Fiche coordonnées GPS & UTM :' : 'Coordonnées GPS :');
    this.closeMapContextMenu();

    if (window.App && typeof window.App.showToast === 'function') {
      const msg = mode === 'full'
        ? `📋 Fiche complète copiée : ${gpsShort}${altText}${cityText}`
        : `📍 Coordonnées GPS copiées : ${gpsShort}`;
      window.App.showToast(msg, 'success');
    }
  }

  copyPastedPointGps(lat, lon) {
    const label = `${Number(lat).toFixed(5)}, ${Number(lon).toFixed(5)}`;
    this._writeTextToClipboard(label, 'Coordonnées GPS :');
    if (window.App && typeof window.App.showToast === 'function') {
      window.App.showToast(`📍 Coordonnées GPS copiées : ${label}`, 'success');
    }
  }

  async pasteCoordsFromClipboardAndGo() {
    this.closeMapContextMenu();
    let clipText = '';
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        clipText = await navigator.clipboard.readText();
      } catch (_) {}
    }

    const parsed = MapManager.parseCoordinatesText(clipText);
    if (parsed) {
      this.goToPastedCoords(parsed.lat, parsed.lon, clipText.trim());
      return;
    }

    this.openPasteCoordsModal(clipText || '');
  }

  _ensurePasteCoordsModal() {
    let modal = document.getElementById('map-paste-coords-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'map-paste-coords-modal';
    modal.className = 'hidden';
    modal.style.cssText = 'position:fixed;inset:0;z-index:10000;background:rgba(2,6,23,0.72);backdrop-filter:blur(4px);display:none;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif;';
    modal.innerHTML = `
      <div style="width:100%;max-width:440px;background:#0f172a;color:#f8fafc;border:2px solid #334155;border-radius:18px;box-shadow:0 24px 55px rgba(0,0,0,0.6);overflow:hidden;">
        <div style="padding:14px 16px;border-bottom:1px solid #334155;display:flex;align-items:center;justify-content:space-between;background:#1e293b;">
          <div style="font-size:14px;font-weight:900;color:#6ee7b7;">📌 Coller des coordonnées (Aller au point)</div>
          <button id="btn-close-paste-modal" type="button" style="background:transparent;border:none;color:#94a3b8;font-size:15px;font-weight:900;cursor:pointer;padding:2px 6px;">✕</button>
        </div>
        <div style="padding:16px;display:flex;flex-direction:column;gap:10px;">
          <p style="margin:0;font-size:12px;color:#cbd5e1;line-height:1.45;">
            Collez des coordonnées <strong>GPS</strong> (décimales, DMS, fiche RandoFinder, lien Google Maps/OSM) ou <strong>UTM</strong> :
          </p>
          <input id="input-paste-coords" type="text" autocomplete="off" spellcheck="false"
            placeholder="Ex: 43.1335, 5.7164 ou 31T 728057 E 4777833 N"
            style="width:100%;box-sizing:border-box;padding:10px 12px;border-radius:12px;background:#020617;color:#ffffff;border:2px solid #475569;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12.5px;font-weight:700;outline:none;">
          <div id="paste-coords-error" style="display:none;font-size:11.5px;font-weight:700;color:#fda4af;background:rgba(136,19,55,0.35);border:1px solid rgba(251,113,133,0.4);padding:7px 10px;border-radius:10px;"></div>
          <button id="btn-use-last-copied-coords" type="button" style="display:none;width:100%;text-align:left;padding:8px 10px;border-radius:10px;background:rgba(16,185,129,0.14);border:1px solid rgba(52,211,153,0.45);color:#6ee7b7;font-size:11.5px;font-weight:800;cursor:pointer;"></button>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
            <button id="btn-cancel-paste-coords" type="button" style="padding:8px 14px;border-radius:10px;background:#1e293b;border:1px solid #475569;color:#cbd5e1;font-size:12.5px;font-weight:800;cursor:pointer;">Annuler</button>
            <button id="btn-submit-paste-coords" type="button" style="padding:8px 16px;border-radius:10px;background:#059669;border:1px solid #10b981;color:#ffffff;font-size:12.5px;font-weight:900;cursor:pointer;">Aller au point</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const submit = () => {
      const input = modal.querySelector('#input-paste-coords');
      const errEl = modal.querySelector('#paste-coords-error');
      const rawVal = input ? input.value : '';
      const parsed = MapManager.parseCoordinatesText(rawVal);
      if (!parsed) {
        if (errEl) {
          errEl.textContent = "Format non reconnu. Exemples : 43.1335, 5.7164 ou 31T 728057 E 4777833 N";
          errEl.style.display = 'block';
        }
        return;
      }
      if (errEl) errEl.style.display = 'none';
      this.closePasteCoordsModal();
      this.goToPastedCoords(parsed.lat, parsed.lon, rawVal.trim());
    };

    modal.addEventListener('mousedown', (ev) => {
      if (ev.target === modal) this.closePasteCoordsModal();
    });
    modal.querySelector('#btn-close-paste-modal').addEventListener('click', () => this.closePasteCoordsModal());
    modal.querySelector('#btn-cancel-paste-coords').addEventListener('click', () => this.closePasteCoordsModal());
    modal.querySelector('#btn-submit-paste-coords').addEventListener('click', submit);
    modal.querySelector('#input-paste-coords').addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        submit();
      }
    });

    return modal;
  }

  openPasteCoordsModal(initialText = '') {
    const modal = this._ensurePasteCoordsModal();
    const input = modal.querySelector('#input-paste-coords');
    const errEl = modal.querySelector('#paste-coords-error');
    const lastBtn = modal.querySelector('#btn-use-last-copied-coords');

    if (errEl) errEl.style.display = 'none';
    if (input) input.value = initialText || '';

    let lastSaved = this._copiedMapCoords || null;
    if (!lastSaved) {
      try {
        const raw = localStorage.getItem('rf_last_copied_coords');
        if (raw) lastSaved = JSON.parse(raw);
      } catch (_) {}
    }

    if (lastBtn && lastSaved && typeof lastSaved.lat === 'number' && typeof lastSaved.lon === 'number') {
      const label = lastSaved.label || `${lastSaved.lat.toFixed(5)}, ${lastSaved.lon.toFixed(5)}`;
      lastBtn.textContent = `📍 Dernier point copié : ${label}`;
      lastBtn.style.display = 'block';
      lastBtn.onclick = () => {
        this.closePasteCoordsModal();
        this.goToPastedCoords(lastSaved.lat, lastSaved.lon, label);
      };
    } else if (lastBtn) {
      lastBtn.style.display = 'none';
    }

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    setTimeout(() => {
      if (input) {
        input.focus();
        input.select();
      }
    }, 30);
  }

  closePasteCoordsModal() {
    const modal = document.getElementById('map-paste-coords-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
  }

  clearPastedPointMarker() {
    if (this._pastedPointMarker && this.map) {
      try { this.map.removeLayer(this._pastedPointMarker); } catch (_) {}
    }
    this._pastedPointMarker = null;
  }

  goToPastedCoords(lat, lon, rawLabel = '') {
    if (!this.map || !Number.isFinite(lat) || !Number.isFinite(lon)) return;

    this.clearPastedPointMarker();

    const targetZoom = Math.max(this.map.getZoom() || 13, 15);
    this.map.setView([lat, lon], targetZoom, { animate: true });

    const latStr = `${Math.abs(lat).toFixed(5)}° ${lat >= 0 ? 'N' : 'S'}`;
    const lonStr = `${Math.abs(lon).toFixed(5)}° ${lon >= 0 ? 'E' : 'O'}`;
    const utm = MapManager.latLonToUtm(lat, lon);
    const gpsShort = `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

    const pinIcon = L.divIcon({
      className: 'rf-pasted-point-pin',
      html: '<div style="width:26px;height:26px;border-radius:9999px;background:#059669;color:#ffffff;border:3px solid #ffffff;box-shadow:0 6px 14px rgba(2,6,23,0.45);display:flex;align-items:center;justify-content:center;font-size:13px;">📌</div>',
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const popupHtml = `
      <div style="min-width:210px;font-family:system-ui,-apple-system,sans-serif;">
        <div style="font-weight:900;font-size:12.5px;color:#065f46;margin-bottom:4px;">📌 Point collé</div>
        <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;font-weight:800;color:#0f172a;">${gpsShort}</div>
        <div style="font-size:11px;color:#475569;margin-top:1px;">${latStr}, ${lonStr}</div>
        <div style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#0369a1;margin-top:2px;">UTM ${utm.zone}${utm.band} ${utm.easting} E ${utm.northing} N</div>
        <div style="display:flex;gap:6px;margin-top:8px;">
          <button type="button" onclick="window.MapManagerInstance?.copyPastedPointGps(${lat.toFixed(6)}, ${lon.toFixed(6)})" style="flex:1;padding:5px 8px;border-radius:8px;background:#0f172a;color:#ffffff;border:none;font-size:11px;font-weight:800;cursor:pointer;">📋 Copier GPS</button>
          <button type="button" onclick="window.MapManagerInstance?.clearPastedPointMarker()" style="padding:5px 8px;border-radius:8px;background:#fee2e2;color:#991b1b;border:1px solid #fecaca;font-size:11px;font-weight:800;cursor:pointer;">🗑️ Effacer</button>
        </div>
      </div>
    `;

    this._pastedPointMarker = L.marker([lat, lon], {
      icon: pinIcon,
      zIndexOffset: 1800
    }).addTo(this.map).bindPopup(popupHtml).openPopup();

    this.updateCursorCoords({ lat, lng: lon });

    if (window.App && typeof window.App.showToast === 'function') {
      window.App.showToast(`📌 Centré sur ${gpsShort}`, 'success');
    }
  }

  // =========================================================================

  // SAISIE DE L'ÉCHELLE NUMÉRIQUE

  // =========================================================================



  /**

   * Configuration de la saisie manuelle de l'échelle dans le HUD

   */

  setupScaleInputListeners() {

    const scaleInput = document.getElementById('map-hud-scale-input');

    if (!scaleInput || scaleInput._hasScaleListeners) return;

    scaleInput._hasScaleListeners = true;



    scaleInput.addEventListener('focus', () => {

      setTimeout(() => {

        try { scaleInput.select(); } catch (_) {}

      }, 50);

    });



    scaleInput.addEventListener('keydown', (e) => {

      if (e.key === 'Enter') {

        e.preventDefault();

        this.applyScaleFromInput();

        scaleInput.blur();

      } else if (e.key === 'Escape') {

        scaleInput.blur();

        this.updateMapHud();

      }

    });



    scaleInput.addEventListener('blur', () => {

      this.applyScaleFromInput();

    });

  }



  /**

   * Applique l'échelle saisie par l'utilisateur (seule la valeur après 1 : est attendue)

   */

  applyScaleFromInput() {
    const scaleInput = document.getElementById('map-hud-scale-input');
    if (!scaleInput || !this.map) return;
    let raw = (scaleInput.value || '').trim();
    if (!raw) {
      this.updateMapHud();
      return;
    }

    // Accepte tous les formats : "1/25000", "1/25 000", "1 / 25000", "1:25000", "1 : 25 000", "25000", "25 000", "25k"
    if (raw.includes('/')) {
      const parts = raw.split('/');
      raw = parts[parts.length - 1];
    } else if (raw.includes(':')) {
      const parts = raw.split(':');
      raw = parts[parts.length - 1];
    }
    raw = raw.trim();

    if (/k$/i.test(raw)) {
      const numPart = raw.replace(/k$/i, '').replace(',', '.').trim();
      const kVal = parseFloat(numPart);
      if (!isNaN(kVal)) {
        raw = String(Math.round(kVal * 1000));
      }
    }

    const cleaned = raw.replace(/[\s\u00A0\u202F\.]+/g, '').replace(/,/g, '');
    const val = parseInt(cleaned, 10);
    if (isNaN(val) || val < 500 || val > 50000000) {
      this.updateMapHud();
      return;
    }
    this.setScaleRatio(val);
  }



  /**

   * Ajuste le niveau de zoom de la carte pour correspondre exactement à l'échelle numérique 1 : targetScale

   * @param {number} targetScale - Ex: 25000 pour 1:25 000

   */

  setScaleRatio(targetScale) {

    if (!this.map || !targetScale || targetScale <= 0) return;

    const center = this.map.getCenter();

    const lat = center.lat;

    // Formule inverse exacte tenant compte du profil d'écran étalonné (cssPxPerCm)

    const cssPxPerCm = this.getScreenCssPxPerCm();

    const K = (40075016.686 * Math.cos((lat * Math.PI) / 180) * cssPxPerCm * 100) / 256;

    const targetZoom = Math.log2(K / targetScale);



    const minZoom = this.map.getMinZoom() || 1;

    const maxZoom = this.map.getMaxZoom() || 19;

    const clampedZoom = Math.max(minZoom, Math.min(maxZoom, targetZoom));



    this._isProgrammaticZoom = true;
    if (this.map.options) { this.map.options.zoomSnap = 0; }
    this.map.setZoom(clampedZoom, { animate: false });

    this.updateMapHud();



    if (window.App && typeof window.App.showToast === 'function') {

      window.App.showToast(`🔍 Échelle ajustée à 1 : ${Math.round(targetScale).toLocaleString('fr-FR')}`, "info");

    }

  }



  // =========================================================================

  // OUTIL MESURE DE CAP (AZIMUT) ENTRE 2 POINTS

  // =========================================================================



  /**

   * Active le mode de mesure de cap entre 2 points

   */

  startBearingMeasurement() {

    if (!this.map) return;



    // Désactiver les autres modes exclusifs

    if (this.measurePathActive) {

      this.cancelMeasurePath();

    }

    if (this.areaSelectionActive) {

      this.cancelAreaSelection();

    }

    if (this.clickModeActive) {

      this.setClickMode(false);

    }



    this.bearingMeasurementActive = true;

    if (!this.bearingMeasurements) {

      this.bearingMeasurements = [];

    }

    this.bearingPointA = null;

    this.bearingPointB = null;



    // Désactiver le zoom au double-clic

    if (this.map.doubleClickZoom) {

      this.map.doubleClickZoom.disable();

    }

    if (this.map.getPane('markerPane')) this.map.getPane('markerPane').style.pointerEvents = 'none';

    if (this.map.getPane('overlayPane')) this.map.getPane('overlayPane').style.pointerEvents = 'none';



    // Curseur réticule

    L.DomUtil.addClass(this.map.getContainer(), 'bearing-selection-cursor');



    // Calque dédié pour les lignes et marqueurs

    if (!this.bearingLayer) {

      this.bearingLayer = L.layerGroup().addTo(this.map);

    }

    this.bearingPreviewLine = null;



    // Afficher le panneau flottant

    const panel = document.getElementById('map-bearing-panel');

    const btn = document.getElementById('btn-map-bearing');

    const btnText = document.getElementById('btn-map-bearing-text');



    if (panel) panel.classList.remove('hidden');

    if (btn) {

      btn.classList.add('bg-emerald-50', 'text-emerald-700', 'border-emerald-400');

    }

    if (btnText) btnText.textContent = `Mesure d'azimut (${this.bearingMeasurements.length}/3)`;



    this.updateBearingInstructionText();

    this.renderBearingListUI();



    // Suivi de la souris pour la ligne en temps réel

    if (this._onBearingMouseMove) {

      this.map.off('mousemove', this._onBearingMouseMove);

    }

    this._onBearingMouseMove = (e) => {

      if (!this.bearingMeasurementActive || !this.bearingPointA || this.bearingPointB) return;

      if (this.bearingMeasurements.length >= 3) return;



      const currentPoint = e.latlng;

      const colors = ['#059669', '#2563eb', '#dc2626'];

      const curColor = colors[this.bearingMeasurements.length] || '#059669';



      if (!this.bearingPreviewLine) {

        this.bearingPreviewLine = L.polyline([this.bearingPointA, currentPoint], {

          color: curColor,

          weight: 3,

          dashArray: '6, 6',

          opacity: 0.85

        }).addTo(this.bearingLayer);

      } else {

        this.bearingPreviewLine.setLatLngs([this.bearingPointA, currentPoint]);

      }



      this.updateBearingDisplay(this.bearingPointA, currentPoint, true);

      // Défilement automatique (auto-pan) vers le bord de la carte
      const containerPoint = e.containerPoint;
      const size = this.map.getSize();
      const margin = 55;
      let panX = 0;
      let panY = 0;

      if (containerPoint.x < margin) {
        panX = -Math.min(22, Math.max(4, Math.round((margin - containerPoint.x) / 2.2)));
      } else if (containerPoint.x > size.x - margin) {
        panX = Math.min(22, Math.max(4, Math.round((containerPoint.x - (size.x - margin)) / 2.2)));
      }

      if (containerPoint.y < margin) {
        panY = -Math.min(22, Math.max(4, Math.round((margin - containerPoint.y) / 2.2)));
      } else if (containerPoint.y > size.y - margin) {
        panY = Math.min(22, Math.max(4, Math.round((containerPoint.y - (size.y - margin)) / 2.2)));
      }

      if (panX !== 0 || panY !== 0) {
        this._startBearingAutoPan(panX, panY, containerPoint);
      } else {
        this._stopBearingAutoPan();
      }
    };

    this.map.on('mousemove', this._onBearingMouseMove);



    // Échap pour annuler la mesure en cours

    if (this._onBearingKeyDown) {

      window.removeEventListener('keydown', this._onBearingKeyDown);

    }

    this._onBearingKeyDown = (e) => {

      if (e.key === 'Escape') {

        if (this.bearingPointA) {

          // Annuler le point A en cours

          if (this.currentPendingMarkerA) {

            this.bearingLayer.removeLayer(this.currentPendingMarkerA);

            this.currentPendingMarkerA = null;

          }

          if (this.bearingPreviewLine) {

            this.bearingLayer.removeLayer(this.bearingPreviewLine);

            this.bearingPreviewLine = null;

          }

          this.bearingPointA = null;

          this.updateBearingInstructionText();

        } else {

          this.cancelBearingMeasurement();

        }

      }

    };

    window.addEventListener('keydown', this._onBearingKeyDown);

  }



  updateBearingInstructionText() {

    const instrText = document.getElementById('map-bearing-instruction-text');

    const liveTitle = document.getElementById('map-bearing-live-title');

    const restartBtn = document.getElementById('btn-restart-map-bearing');

    const restartBtnText = document.getElementById('btn-restart-map-bearing-text');

    const btnText = document.getElementById('btn-map-bearing-text');



    const count = (this.bearingMeasurements && this.bearingMeasurements.length) || 0;

    if (btnText) btnText.textContent = count > 0 ? `Mesure d'azimut (${count}/3)` : "Mesure d'azimut (actif)";



    if (count >= 3) {

      if (instrText) instrText.textContent = '✅ Maximum de 3 azimuts atteint. Tous sont visibles sur la carte.';

      if (liveTitle) liveTitle.textContent = '3/3 azimuts enregistrés';

      if (restartBtn) {

        restartBtn.disabled = true;

        restartBtn.classList.add('opacity-50', 'cursor-not-allowed');

      }

      if (restartBtnText) restartBtnText.textContent = '3/3 azimuts mesurés';

      return;

    }



    if (restartBtn) {

      restartBtn.disabled = false;

      restartBtn.classList.remove('opacity-50', 'cursor-not-allowed');

    }

    if (restartBtnText) restartBtnText.textContent = `Azimut suivant (${count + 1}/3)`;



    const capNum = count + 1;

    if (liveTitle) liveTitle.textContent = `Azimut ${capNum} en cours`;



    if (!this.bearingPointA) {

      if (instrText) instrText.textContent = `Azimut ${capNum}/3 : Cliquez sur la carte pour poser A${capNum} (départ).`;

    } else {

      if (instrText) instrText.textContent = `Azimut ${capNum}/3 : Déplacez le curseur et cliquez pour poser B${capNum} (arrivée).`;

    }

  }



  _startBearingAutoPan(panX, panY, containerPoint) {
    this._bearingPanVelocity = { x: panX, y: panY, point: containerPoint };
    if (this._bearingAutoPanRaf) return;

    const step = () => {
      if (!this.bearingMeasurementActive || !this.bearingPointA || !this._bearingPanVelocity) {
        this._bearingAutoPanRaf = null;
        return;
      }
      this.map.panBy([this._bearingPanVelocity.x, this._bearingPanVelocity.y], { animate: false });
      if (this._bearingPanVelocity.point) {
        const curLatLng = this.map.containerPointToLatLng(this._bearingPanVelocity.point);
        if (this.bearingPreviewLine) {
          this.bearingPreviewLine.setLatLngs([this.bearingPointA, curLatLng]);
        }
        this.updateBearingDisplay(this.bearingPointA, curLatLng, true);
      }
      this._bearingAutoPanRaf = requestAnimationFrame(step);
    };
    this._bearingAutoPanRaf = requestAnimationFrame(step);
  }

  _stopBearingAutoPan() {
    if (this._bearingAutoPanRaf) {
      cancelAnimationFrame(this._bearingAutoPanRaf);
      this._bearingAutoPanRaf = null;
    }
    this._bearingPanVelocity = null;
  }

  cancelBearingMeasurement() {
    this.bearingMeasurementActive = false;
    this.bearingPointA = null;
    this.bearingPointB = null;
    this._stopBearingAutoPan();



    if (this.map) {

      if (this.map.doubleClickZoom) {

        this.map.doubleClickZoom.enable();

      }

      if (this.map.getPane('markerPane')) this.map.getPane('markerPane').style.pointerEvents = '';

      if (this.map.getPane('overlayPane')) this.map.getPane('overlayPane').style.pointerEvents = '';

      L.DomUtil.removeClass(this.map.getContainer(), 'bearing-selection-cursor');

      if (this._onBearingMouseMove) {

        this.map.off('mousemove', this._onBearingMouseMove);

        this._onBearingMouseMove = null;

      }

    }



    if (this._onBearingKeyDown) {

      window.removeEventListener('keydown', this._onBearingKeyDown);

      this._onBearingKeyDown = null;

    }



    if (this.bearingPreviewLine && this.bearingLayer) {

      this.bearingLayer.removeLayer(this.bearingPreviewLine);

      this.bearingPreviewLine = null;

    }

    if (this.currentPendingMarkerA && this.bearingLayer) {

      this.bearingLayer.removeLayer(this.currentPendingMarkerA);

      this.currentPendingMarkerA = null;

    }



    const panel = document.getElementById('map-bearing-panel');

    const btn = document.getElementById('btn-map-bearing');

    const btnText = document.getElementById('btn-map-bearing-text');

    if (panel) panel.classList.add('hidden');

    if (btn) {

      btn.classList.remove('bg-emerald-50', 'text-emerald-700', 'border-emerald-400');

    }

    if (btnText) btnText.textContent = "Mesure d'azimut";

  }



  clearBearingVisuals() {

    if (this.bearingLayer) {

      this.bearingLayer.clearLayers();

    }

    this.bearingPreviewLine = null;

    this.currentPendingMarkerA = null;

    this.bearingPointA = null;

    this.bearingPointB = null;

    this.bearingMeasurements = [];



    const valEl = document.getElementById('map-bearing-val');

    const compassEl = document.getElementById('map-bearing-compass');

    const revEl = document.getElementById('map-bearing-reverse');

    const distEl = document.getElementById('map-bearing-distance');

    const arrowEl = document.getElementById('map-bearing-arrow');



    if (valEl) valEl.textContent = '--°';

    if (compassEl) compassEl.textContent = '';

    if (revEl) revEl.textContent = '--°';

    if (distEl) distEl.textContent = '-- km';

    if (arrowEl) arrowEl.style.transform = 'rotate(0deg)';



    this.updateBearingInstructionText();

    this.renderBearingListUI();



    if (this.bearingMeasurementActive && this.map) {

      L.DomUtil.addClass(this.map.getContainer(), 'bearing-selection-cursor');

    }

  }



  resetAllMapTools() {
    // Réinitialisation intégrale des outils interactifs temporaires (Caps, Mesures, Zones)
    try { if (typeof this.clearBearingVisuals === 'function') this.clearBearingVisuals(); } catch (e) { console.warn("clearBearingVisuals:", e); }
    try { if (typeof this.cancelBearingMeasurement === 'function') this.cancelBearingMeasurement(); } catch (e) { console.warn("cancelBearingMeasurement:", e); }
    try { if (typeof this.cancelMeasurePath === 'function') this.cancelMeasurePath(); } catch (e) { console.warn("cancelMeasurePath:", e); }
    try { if (typeof this.resetMeasurePath === 'function') this.resetMeasurePath(); } catch (e) { console.warn("resetMeasurePath:", e); }
    try { if (typeof this.cancelAreaSelection === 'function') this.cancelAreaSelection(); } catch (e) { console.warn("cancelAreaSelection:", e); }
    try { if (this.clickModeActive && typeof this.setClickMode === 'function') this.setClickMode(false); } catch (e) { console.warn("setClickMode:", e); }
    try { if (typeof this.closeMapContextMenu === 'function') this.closeMapContextMenu(); } catch (e) {}
    try { if (typeof this.clearPastedPointMarker === 'function') this.clearPastedPointMarker(); } catch (e) {}
  }



  removeSingleBearing(capNum) {

    if (!this.bearingMeasurements) return;

    const idx = this.bearingMeasurements.findIndex(c => c.num === capNum);

    if (idx === -1) return;



    const removed = this.bearingMeasurements.splice(idx, 1)[0];

    if (removed && removed.layers && this.bearingLayer) {

      removed.layers.forEach(l => {

        try { this.bearingLayer.removeLayer(l); } catch (e) {}

      });

    }



    this.updateBearingInstructionText();

    this.renderBearingListUI();

  }



  toggleMinimizeBearing(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.isBearingMinimized = forceState;
    } else {
      this.isBearingMinimized = !this.isBearingMinimized;
    }

    const panel = document.getElementById('map-bearing-panel');
    const fullContent = document.getElementById('map-bearing-full-content');
    const minContent = document.getElementById('map-bearing-minimized-content');
    const btnMin = document.getElementById('btn-minimize-map-bearing');

    if (!panel) return;

    if (this.isBearingMinimized) {
      if (fullContent) fullContent.classList.add('hidden');
      if (minContent) minContent.classList.remove('hidden');
      panel.classList.remove('sm:w-88', 'max-w-sm');
      panel.classList.add('sm:w-auto', 'max-w-[95vw]');
      if (btnMin) {
        btnMin.innerHTML = '&#x25A1;';
        btnMin.title = "Agrandir à la taille d'origine";
        btnMin.classList.add('bg-emerald-600', 'text-white', 'hover:bg-emerald-500');
        btnMin.classList.remove('bg-slate-800', 'text-slate-200');
      }
    } else {
      if (fullContent) fullContent.classList.remove('hidden');
      if (minContent) minContent.classList.add('hidden');
      panel.classList.add('sm:w-88', 'max-w-sm');
      panel.classList.remove('sm:w-auto', 'max-w-[95vw]');
      if (btnMin) {
        btnMin.innerHTML = '&minus;';
        btnMin.title = "Réduire la boîte azimut";
        btnMin.classList.remove('bg-emerald-600', 'text-white', 'hover:bg-emerald-500');
        btnMin.classList.add('bg-slate-800', 'text-slate-200');
      }
    }

    this.renderBearingListUI();
  }

  toggleMinimizeMeasure(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.isMeasureMinimized = forceState;
    } else {
      this.isMeasureMinimized = !this.isMeasureMinimized;
    }

    const panel = document.getElementById('map-measure-panel');
    const bodyContent = document.getElementById('map-measure-body-content');
    const minContent = document.getElementById('map-measure-minimized-content');
    const btnMin = document.getElementById('btn-minimize-map-measure');
    const minDist = document.getElementById('map-measure-min-dist');
    const totalDist = document.getElementById('map-measure-total-dist');

    if (!panel) return;

    if (this.isMeasureMinimized) {
      if (bodyContent) bodyContent.classList.add('hidden');
      if (minContent) minContent.classList.remove('hidden');
      if (minDist && totalDist) minDist.innerText = totalDist.innerText;
      if (btnMin) {
        btnMin.innerHTML = '&#x25A1;';
        btnMin.title = "Agrandir à la taille d'origine";
        btnMin.classList.add('bg-emerald-600', 'text-white', 'hover:bg-emerald-500');
        btnMin.classList.remove('bg-slate-800', 'text-slate-300');
      }
    } else {
      if (bodyContent) bodyContent.classList.remove('hidden');
      if (minContent) minContent.classList.add('hidden');
      if (btnMin) {
        btnMin.innerHTML = '&minus;';
        btnMin.title = "Réduire la boîte mesure";
        btnMin.classList.remove('bg-emerald-600', 'text-white', 'hover:bg-emerald-500');
        btnMin.classList.add('bg-slate-800', 'text-slate-300');
      }
    }
  }



  renderBearingListUI() {

    const listEl = document.getElementById('map-bearing-list');

    const minBadgesEl = document.getElementById('map-bearing-min-badges');

    const titleEl = document.getElementById('map-bearing-panel-title');

    const count = (this.bearingMeasurements && this.bearingMeasurements.length) || 0;



    if (titleEl) {

      titleEl.textContent = count > 0 ? `Azimuts mesurés (${count}/3)` : "Mesure d'Azimut (1 à 3)";

    }



    if (minBadgesEl) {

      if (!this.bearingMeasurements || this.bearingMeasurements.length === 0) {

        minBadgesEl.innerHTML = '<span class="text-slate-400 text-[10px]">Aucun azimut mesuré</span>';

      } else {

        minBadgesEl.innerHTML = this.bearingMeasurements.map(cap => `

          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-white shadow-xs" style="background:${cap.color}">

            <span>${cap.num}: ${cap.metrics.bearingRound}°</span>

            <span class="opacity-80">${cap.metrics.compass}</span>

          </span>

        `).join('');

      }

    }



    if (!listEl) return;



    if (!this.bearingMeasurements || this.bearingMeasurements.length === 0) {

      listEl.innerHTML = '';

      return;

    }



    let html = '';

    this.bearingMeasurements.forEach(cap => {

      html += `

        <div class="p-2 rounded-xl border flex items-center justify-between text-[11px]" style="background:rgba(15,23,42,0.8);border-color:${cap.color};box-shadow:0 2px 6px rgba(0,0,0,0.25);">

          <div class="flex items-center gap-2">

            <span class="w-5 h-5 rounded-full text-white font-black text-[10px] flex items-center justify-center shrink-0 shadow-sm" style="background:${cap.color}">${cap.num}</span>

            <div>

              <div class="font-bold text-white flex items-center gap-1.5 font-mono">

                <span>Azimut : ${cap.metrics.bearingRound}°</span>

                <span class="text-xs" style="color:${cap.color}">(${cap.metrics.compass})</span>

                <span class="text-slate-400 font-sans font-normal">• ${cap.metrics.distStr}</span>

              </div>

              <div class="text-[10px] text-slate-300 font-mono">

                Retour : ${cap.metrics.reverseRound}° (${cap.metrics.reverseCompass})

              </div>

            </div>

          </div>

          <button type="button" class="w-5 h-5 rounded-md bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-200 flex items-center justify-center text-xs transition cursor-pointer" onclick="window.MapManagerInstance.removeSingleBearing(${cap.num});" title="Supprimer cet azimut">✕</button>

        </div>

      `;

    });



    listEl.innerHTML = html;

  }



  handleBearingClick(latlng) {

    if (!this.bearingMeasurements) {

      this.bearingMeasurements = [];

    }



    if (this.bearingMeasurements.length >= 3) {

      this.updateBearingInstructionText();

      return;

    }



    const currentCapNum = this.bearingMeasurements.length + 1;

    const colors = ['#059669', '#2563eb', '#dc2626'];

    const curColor = colors[this.bearingMeasurements.length] || '#059669';



    if (!this.bearingPointA) {

      // 1er clic de ce cap : Point A

      this.bearingPointA = latlng;



      const iconA = L.divIcon({

        className: 'bearing-marker-icon',

        html: `<div class="bearing-marker-badge" style="background:${curColor};color:#ffffff;border:2px solid #ffffff;border-radius:9999px;font-weight:900;font-size:11px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.4);">A${currentCapNum}</div>`,

        iconSize: [26, 26],

        iconAnchor: [13, 13]

      });

      const markerA = L.marker(latlng, { icon: iconA, interactive: false }).addTo(this.bearingLayer);

      this.currentPendingMarkerA = markerA;



      this.updateBearingInstructionText();

    } else {

      // 2e clic : Point B

      const pointA = this.bearingPointA;

      const pointB = latlng;

      const markerA = this.currentPendingMarkerA;

      this.currentPendingMarkerA = null;



      if (this.bearingPreviewLine) {

        this.bearingLayer.removeLayer(this.bearingPreviewLine);

        this.bearingPreviewLine = null;

      }



      const iconB = L.divIcon({

        className: 'bearing-marker-icon',

        html: `<div class="bearing-marker-badge" style="background:${curColor};color:#ffffff;border:2px solid #ffffff;border-radius:9999px;font-weight:900;font-size:11px;width:26px;height:26px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(0,0,0,0.4);">B${currentCapNum}</div>`,

        iconSize: [26, 26],

        iconAnchor: [13, 13]

      });

      const markerB = L.marker(pointB, { icon: iconB, interactive: false }).addTo(this.bearingLayer);



      // Tracé plein A -> B avec sa couleur dédiée

      const polyline = L.polyline([pointA, pointB], {

        color: curColor,

        weight: 4,

        opacity: 0.95

      }).addTo(this.bearingLayer);



      const metrics = this.updateBearingDisplay(pointA, pointB, false);



      // Badge au milieu de la ligne

      const midLat = (pointA.lat + pointB.lat) / 2;

      const midLng = (pointA.lng + pointB.lng) / 2;

      const midIcon = L.divIcon({

        className: 'bearing-line-label',

        html: `<span style="background:rgba(15,23,42,0.92);color:#ffffff;padding:3px 8px;border-radius:8px;font-weight:800;font-size:10.5px;box-shadow:0 2px 8px rgba(0,0,0,0.4);white-space:nowrap;border:1.5px solid ${curColor};">🧭 Azimut ${currentCapNum} : ${metrics.bearingRound}° (${metrics.compass}) • ${metrics.distStr}</span>`,

        iconSize: [185, 24],

        iconAnchor: [92, 12]

      });

      const badgeMarker = L.marker([midLat, midLng], { icon: midIcon, interactive: false }).addTo(this.bearingLayer);



      // Enregistrer ce cap (reste affiché sur la carte !)

      this.bearingMeasurements.push({

        num: currentCapNum,

        color: curColor,

        pointA: pointA,

        pointB: pointB,

        metrics: metrics,

        layers: [markerA, markerB, polyline, badgeMarker].filter(Boolean)

      });



      // Réinitialiser pour le cap suivant
      this._stopBearingAutoPan();
      this.bearingPointA = null;
      this.bearingPointB = null;



      this.updateBearingInstructionText();

      this.renderBearingListUI();

    }

  }



  updateBearingDisplay(pointA, pointB, isLive) {

    const bearing = MapManager.calculateBearing(pointA.lat, pointA.lng, pointB.lat, pointB.lng);

    const reverseBearing = (bearing + 180) % 360;

    const compass = MapManager.getCompassDirection(bearing);

    const reverseCompass = MapManager.getCompassDirection(reverseBearing);

    const bearingRound = Math.round(bearing);

    const reverseRound = Math.round(reverseBearing);



    const distKm = MapManager.haversineDistance(pointA.lat, pointA.lng, pointB.lat, pointB.lng);

    const distMeters = distKm * 1000;

    const distStr = distMeters < 1000 

      ? `${Math.round(distMeters)} m` 

      : `${distKm.toFixed(2)} km`;



    const valEl = document.getElementById('map-bearing-val');

    const compassEl = document.getElementById('map-bearing-compass');

    const revEl = document.getElementById('map-bearing-reverse');

    const distEl = document.getElementById('map-bearing-distance');

    const arrowEl = document.getElementById('map-bearing-arrow');



    if (valEl) valEl.textContent = `${bearingRound}°`;

    if (compassEl) compassEl.textContent = `(${compass})`;

    if (revEl) revEl.textContent = `${reverseRound}°`;

    if (distEl) distEl.textContent = distStr;

    if (arrowEl) arrowEl.style.transform = `rotate(${bearingRound}deg)`;



    return { bearing, bearingRound, reverseBearing, reverseRound, compass, reverseCompass, distKm, distMeters, distStr };

  }



    static calculateBearing(lat1, lon1, lat2, lon2) {

    const dLon = ((lon2 - lon1) * Math.PI) / 180;

    const phi1 = (lat1 * Math.PI) / 180;

    const phi2 = (lat2 * Math.PI) / 180;



    const y = Math.sin(dLon) * Math.cos(phi2);

    const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);



    let brng = (Math.atan2(y, x) * 180) / Math.PI;

    brng = (brng + 360) % 360;

    return brng;

  }



  /**

   * Rose des vents en français (16 divisions cardinales)

   */

  static getCompassDirection(deg) {

    const directions = [

      'N', 'NNE', 'NE', 'ENE',

      'E', 'ESE', 'SE', 'SSE',

      'S', 'SSO', 'SO', 'OSO',

      'O', 'ONO', 'NO', 'NNO'

    ];

    const idx = Math.round(deg / 22.5) % 16;

    return directions[idx];

  }



  /**

   * Distance haversine géodésique en km

   */

  static haversineDistance(lat1, lon1, lat2, lon2) {

    if (typeof GPXParser !== 'undefined' && GPXParser.haversineDistance) {

      return GPXParser.haversineDistance(lat1, lon1, lat2, lon2);

    }

    const R = 6371;

    const dLat = (lat2 - lat1) * Math.PI / 180;

    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +

              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *

              Math.sin(dLon / 2) * Math.sin(dLon / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;

  }





  // =========================================================================

  // METHODES D ETALONNAGE D ECRAN

  // =========================================================================



  getScreenCssPxPerCm() {

    if (window.ScreenCalibManager && window.ScreenCalibManager.activeCalib) {

      return window.ScreenCalibManager.activeCalib.cssPxPerCm || 37.795275;

    }

    return 37.795275;

  }



  getScreenCalibration() {

    if (window.ScreenCalibManager && window.ScreenCalibManager.activeCalib) {

      return window.ScreenCalibManager.activeCalib;

    }

    return { isCalibrated: false, name: 'Standard 96 DPI' };

  }

  /**
   * Initialise le widget d'échelle « 1 cm vrai » dont la barre a une longueur STRICTEMENT IMMUABLE sur la vitre
   */
  initTrueCmScaleControl() {
    if (!this.map || this.trueScaleControl) return;

    const TrueScaleControl = L.Control.extend({
      options: {
        position: 'bottomleft'
      },
      onAdd: (map) => {
        const container = L.DomUtil.create('div', 'leaflet-control true-cm-scale-control');
        container.id = 'true-cm-scale-widget';
        container.title = 'Échelle « 1 cm vrai » sur votre vitre (longueur immuable). Cliquez pour réétalonner à la règle.';

        container.innerHTML = `
          <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px;">
            <div id="true-cm-label" style="font-size:10px; font-weight:800; color:#38bdf8; white-space:nowrap;">1 cm = ...</div>
            <div id="true-cm-bar" class="true-cm-scale-bar"></div>
            <div style="font-size:8px; font-weight:700; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px;">1 cm vitre</div>
          </div>
        `;

        container.onclick = (e) => {
          if (e) {
            e.stopPropagation();
            e.preventDefault();
          }
          window.ScreenCalibManager?.openModal();
        };
        L.DomEvent.disableClickPropagation(container);
        L.DomEvent.on(container, 'click', (e) => {
          L.DomEvent.stopPropagation(e);
          window.ScreenCalibManager?.openModal();
        });

        return container;
      }
    });

    this.trueScaleControl = new TrueScaleControl();
    this.trueScaleControl.addTo(this.map);

    this.map.on('zoom move zoomend', () => this.updateTrueCmScale());
    setTimeout(() => this.updateTrueCmScale(), 150);
  }

  /**
   * Met à jour la valeur métrique du 1 cm vrai tout en maintenant sa taille en pixels strictement immuable
   */
  updateTrueCmScale() {
    if (!this.map) return;
    const barEl = document.getElementById('true-cm-bar');
    const labelEl = document.getElementById('true-cm-label');
    if (!barEl || !labelEl) return;

    const cssPxPerCm = this.getScreenCssPxPerCm();
    // Longueur strictement invariable sur l'écran : correspond toujours exactement à 1.0 cm mesuré à la règle
    barEl.style.width = `${cssPxPerCm.toFixed(1)}px`;

    const center = this.map.getCenter();
    const zoom = this.map.getZoom();
    const metersPerPixel = (40075016.686 * Math.cos((center.lat * Math.PI) / 180)) / (256 * Math.pow(2, zoom));
    const distMeters = cssPxPerCm * metersPerPixel;

    let distText = '';
    if (distMeters < 1) {
      distText = `${(distMeters * 100).toFixed(0)} cm`;
    } else if (distMeters < 1000) {
      distText = `${Math.round(distMeters)} m`;
    } else {
      const km = distMeters / 1000;
      distText = km >= 10 ? `${km.toFixed(1)} km` : `${km.toFixed(2)} km`;
    }

    labelEl.textContent = `1 cm = ${distText}`;
  }

  /**
   * Bascule d'affichage des noms / badges des waypoints sur la carte (traces créées et affichées)
   * Quand Noms = NON : masque tous les repères et noms de points pour n'avoir QUE la trace seule
   */
  toggleWaypointNames() {
    this.showWaypointNames = !this.showWaypointNames;
    const isHidden = !this.showWaypointNames;
    document.body.classList.toggle('hide-wp-labels', isHidden);
    document.getElementById('map-view')?.classList.toggle('hide-wp-labels', isHidden);
    document.getElementById('map-column')?.classList.toggle('hide-wp-labels', isHidden);

    this.syncWaypointVisibility();

    const standaloneBtn = document.getElementById('btn-toggle-standalone-wp-names');
    if (standaloneBtn) {
      standaloneBtn.className = `px-2.5 py-1.5 rounded-xl ${this.showWaypointNames ? 'bg-indigo-600 hover:bg-indigo-500 text-white font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium'} text-xs flex items-center gap-1 shadow-md transition cursor-pointer`;
      standaloneBtn.innerHTML = `<span>🏷️</span> <span>${this.showWaypointNames ? 'Noms : OUI' : 'Noms : NON'}</span>`;
      standaloneBtn.title = this.showWaypointNames ? 'Afficher les points et noms d\'étapes' : 'Masquer les points (trace seule)';
    }

    if (window.GpxCreatorEditorInstance) {
      window.GpxCreatorEditorInstance.showWaypointNames = this.showWaypointNames;
      window.GpxCreatorEditorInstance.createWaypoints.forEach(wp => {
        if (wp.marker) {
          const el = wp.marker.getElement();
          if (el) el.style.display = isHidden ? 'none' : '';
        }
      });
      const createBtn = document.getElementById('btn-toggle-create-names');
      if (createBtn) {
        createBtn.className = `px-2 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition ${this.showWaypointNames ? 'bg-indigo-600 text-white' : 'bg-slate-700 text-slate-300'}`;
        createBtn.innerHTML = this.showWaypointNames ? '🏷️ Noms : OUI' : '🏷️ Noms : NON';
        createBtn.title = this.showWaypointNames ? 'Afficher les noms et repères de points' : 'Masquer les points (trace seule)';
      }
    }
  }

  syncWaypointVisibility() {
    const showNames = !!this.showWaypointNames;
    const showCoords = !!this.showWaypointCoords;
    const shouldShowBadge = showNames || showCoords;

    if (this.standaloneTracks) {
      this.standaloneTracks.forEach(t => {
        if (t.waypointMarkers && Array.isArray(t.waypointMarkers)) {
          t.waypointMarkers.forEach(m => {
            const el = m.getElement();
            if (el) {
              el.style.display = '';
              const badge = el.querySelector('.standalone-wpt-label, .wp-poi-badge');
              const nameEl = el.querySelector('.wpt-badge-name');
              const coordsEl = el.querySelector('.wpt-badge-coords');

              if (badge) {
                badge.style.display = shouldShowBadge ? 'block' : 'none';
              }
              if (nameEl) {
                nameEl.style.display = showNames ? 'block' : 'none';
              }
              if (coordsEl) {
                coordsEl.style.display = showCoords ? 'block' : 'none';
              }
            }
          });
        }
      });
    }

    // Synchroniser avec l'éditeur GPX
    if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.syncEditWaypointsVisibility === 'function') {
      window.GpxCreatorEditorInstance.showWaypointNames = showNames;
      window.GpxCreatorEditorInstance.showWaypointCoords = showCoords;
      window.GpxCreatorEditorInstance.syncEditWaypointsVisibility();
    }
  }

  /**
   * Bascule d'affichage des coordonnées GPS des waypoints
   * Affiche ou masque les coordonnées (lat, lon, ele) dans le badge de chaque waypoint
   */
  toggleWaypointCoords() {
    this.showWaypointCoords = !this.showWaypointCoords;
    document.body.classList.toggle('show-wpt-coords', this.showWaypointCoords);

    const btn = document.getElementById('btn-toggle-standalone-wp-coords');
    if (btn) {
      btn.className = `px-2.5 py-1.5 rounded-xl ${this.showWaypointCoords ? 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold ring-2 ring-emerald-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium'} text-xs flex items-center gap-1 shadow-md transition cursor-pointer`;
      btn.innerHTML = `<span>🧭</span> <span>${this.showWaypointCoords ? 'Coords WP : OUI' : 'Coords WP : NON'}</span>`;
      btn.title = this.showWaypointCoords ? 'Masquer les coordonnées GPS des waypoints' : 'Afficher les coordonnées GPS des waypoints';
    }

    this.syncWaypointVisibility();
  }



  // =========================================================================

  // GESTION ALTIMÉTRIQUE EN TEMPS RÉEL (IGN RGE ALTI® & FALLBACK)

  // =========================================================================



  /**

   * Planifie l'interrogation de l'altitude avec un debounce de 200 ms

   */

  scheduleElevationFetch(lat, lon) {
    if (!this.isInsideFrance(lat, lon)) {
      this._applyElevationResult(null);
      return;
    }
    if (this._elevationDebounceTimer) {
      clearTimeout(this._elevationDebounceTimer);
    }
    this._elevationDebounceTimer = setTimeout(() => {
      this.fetchElevation(lat, lon);
    }, 200);
  }



  /**

   * Interroge l'API altimétrique officielle IGN (ou fallback mondial)

   */

  async fetchElevation(lat, lon) {
    if (!this.isInsideFrance(lat, lon)) {
      this._applyElevationResult(null);
      return;
    }
    if (!this.isInsideFrance(lat, lon)) {
      this._applyElevationResult(null);
      return;
    }

    const key = `${lat.toFixed(4)},${lon.toFixed(4)}`;



    if (this._elevationCache.has(key)) {

      const z = this._elevationCache.get(key);

      this._applyElevationResult(z);

      return;

    }



    if (this._elevationAbortCtrl) {

      this._elevationAbortCtrl.abort();

    }

    this._elevationAbortCtrl = new AbortController();



    try {

      let z = null;



      // 1. En France métropolitaine et DOM-TOM : API RGE Alti® Géoplateforme IGN

      if (this.isInsideFrance(lat, lon)) {

        try {

          const ignUrl = `https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${lon}&lat=${lat}&resource=ign_rge_alti_wld`;

          const resp = await fetch(ignUrl, {

            signal: this._elevationAbortCtrl.signal,

            headers: { 'Accept': 'application/json' }

          });

          if (resp.ok) {

            const data = await resp.json();

            if (data && data.elevations && data.elevations.length > 0 && typeof data.elevations[0].z === 'number') {

              const rawZ = data.elevations[0].z;

              if (rawZ > -9999) {

                z = Math.round(rawZ);

              }

            }

          }

        } catch (ignErr) {

          if (ignErr.name === 'AbortError') return;

        }

      }



      if (z !== null) {

        if (this._elevationCache.size > 600) {

          const firstKey = this._elevationCache.keys().next().value;

          this._elevationCache.delete(firstKey);

        }

        this._elevationCache.set(key, z);

        this._applyElevationResult(z);

      }

    } catch (_) {}

  }



  _applyElevationResult(z) {
    this._currentElevation = z;
    const altiValEl = document.getElementById('map-hud-elevation-val');
    const altiBadge = document.getElementById('map-hud-elevation');
    if (z === null || z === undefined) {
      if (altiValEl) altiValEl.textContent = '-- m';
      if (altiBadge) {
        altiBadge.classList.add('hidden');
        altiBadge.style.setProperty('display', 'none', 'important');
      }
    } else {
      if (altiValEl) altiValEl.textContent = `${z} m`;
      if (altiBadge) {
        altiBadge.classList.remove('hidden');
        altiBadge.style.removeProperty('display');
      }
    }
    if (this._lastCoords) {
      this._lastCoords.elevation = z;
    }
  }



  // ========================================================================

  // MESURE D'ITINÉRAIRE PAR CLICS SUCCESSIFS

  // ========================================================================



  /**

   * Active ou désactive le mode mesure de trajet

   */

  toggleMeasurePath() {

    if (this._lastMeasureToggle && Date.now() - this._lastMeasureToggle < 250) return;

    this._lastMeasureToggle = Date.now();

    if (this.measurePathActive) {

      this.cancelMeasurePath();

    } else {

      this.startMeasurePath();

    }

  }



  /**

   * Démarre la mesure d'itinéraire

   */

  startMeasurePath() {

    if (!this.map) return;



    if (this.bearingMeasurementActive) {

      this.cancelBearingMeasurement();

    }

    if (this.areaSelectionActive) {

      this.cancelAreaSelection();

    }

    if (this.clickModeActive) {

      this.setClickMode(false);

    }



    this.measurePathActive = true;

    this.measurePoints = [];

    this.measureMarkers = [];

    this.measureSegments = [];

    this.measureTotalDistance = 0;

    this._isProcessingMeasure = false;

    this.setMeasureAutoRoute(!!this.measureAutoRoute);



    this.map.doubleClickZoom.disable();

    if (this.map.getPane('markerPane')) this.map.getPane('markerPane').style.pointerEvents = 'none';

    if (this.map.getPane('overlayPane')) this.map.getPane('overlayPane').style.pointerEvents = 'none';

    L.DomUtil.addClass(this.map.getContainer(), 'measure-selection-cursor');



    if (!this.measureLayer) {

      this.measureLayer = L.layerGroup().addTo(this.map);

    }

    this.measureLayer.clearLayers();

    this.measurePolyline = null;

    this.measurePreviewLine = null;



    const panel = document.getElementById('map-measure-panel');

    const btn = document.getElementById('btn-map-measure');

    const btnText = document.getElementById('btn-map-measure-text');

    const instrText = document.getElementById('map-measure-instruction-text');

    const totalDistEl = document.getElementById('map-measure-total-dist');

    const countEl = document.getElementById('map-measure-points-count');

    const lastSegEl = document.getElementById('map-measure-last-seg');

    const lastBearingEl = document.getElementById('map-measure-last-bearing');



    if (panel) panel.classList.remove('hidden');

    if (btn) {

      btn.classList.add('bg-indigo-600', 'text-white', 'border-indigo-400');

      btn.classList.remove('bg-white/95', 'text-slate-800');

    }

    if (btnText) btnText.textContent = 'En mesure...';

    if (instrText) instrText.textContent = 'Cliquez sur la carte pour poser le 1er point.';

    if (totalDistEl) totalDistEl.textContent = '0.00 km';

    if (countEl) countEl.textContent = '0';

    if (lastSegEl) lastSegEl.textContent = '-- m';

    if (lastBearingEl) lastBearingEl.textContent = '--°';



    this._onMeasureMouseMove = (e) => {

      if (!this.measurePathActive || this.measurePoints.length === 0) return;

      const lastPoint = this.measurePoints[this.measurePoints.length - 1];

      const previewPoints = [lastPoint, e.latlng];



      if (!this.measurePreviewLine) {

        this.measurePreviewLine = L.polyline(previewPoints, {

          color: '#818cf8',

          weight: 3,

          dashArray: '5, 6',

          opacity: 0.85,

          interactive: false,

          className: 'measure-preview-line pointer-events-none'

        }).addTo(this.measureLayer);

      } else {

        this.measurePreviewLine.setLatLngs(previewPoints);

      }



      // Preview distance dynamique en direct

      const segDist = lastPoint.distanceTo(e.latlng);

      const liveTotal = this.measureTotalDistance + segDist;

      if (totalDistEl) {

        totalDistEl.textContent = liveTotal >= 1000 

          ? (liveTotal / 1000).toFixed(2) + ' km' 

          : Math.round(liveTotal) + ' m';

      }

    };

    this.map.on('mousemove', this._onMeasureMouseMove);

  }



  setMeasureAutoRoute(enabled) {
    this.measureAutoRoute = !!enabled;
    const btnStraight = document.getElementById('btn-measure-mode-straight');
    const btnAuto = document.getElementById('btn-measure-mode-autoroute');
    if (btnStraight && btnAuto) {
      if (this.measureAutoRoute) {
        btnAuto.className = 'flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer bg-emerald-600 text-white shadow-xs';
        btnStraight.className = 'flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer text-slate-300 hover:text-white';
      } else {
        btnStraight.className = 'flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer bg-indigo-600 text-white shadow-xs';
        btnAuto.className = 'flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer text-slate-300 hover:text-white';
      }
    }
    const instrText = document.getElementById('map-measure-instruction-text');
    if (instrText && this.measurePathActive && this.measurePoints.length === 0) {
      instrText.textContent = this.measureAutoRoute
        ? 'Mode suivi chemin actif : cliquez sur la carte pour poser le 1er point.'
        : 'Cliquez sur la carte pour poser le 1er point.';
    }
  }

  async _computeMeasureLegCoords(p1, p2, useAutoRoute) {
    let raw = null;
    if (useAutoRoute && window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.querySingleLeg === 'function') {
      try {
        raw = await window.GpxCreatorEditorInstance.querySingleLeg(
          { lat: p1.lat, lon: p1.lng },
          { lat: p2.lat, lon: p2.lng }
        );
      } catch (e) {}
    }
    let latlngs;
    if (Array.isArray(raw) && raw.length >= 2) {
      latlngs = raw.map(c => L.latLng(c[0], c[1]));
      if (latlngs[0].distanceTo(p1) > 5) latlngs.unshift(p1);
      else latlngs[0] = p1;
      if (latlngs[latlngs.length - 1].distanceTo(p2) > 5) latlngs.push(p2);
      else latlngs[latlngs.length - 1] = p2;
    } else {
      latlngs = [p1, p2];
    }
    let distMeters = 0;
    for (let i = 1; i < latlngs.length; i++) {
      distMeters += latlngs[i - 1].distanceTo(latlngs[i]);
    }
    return { latlngs, distMeters, autoRoute: !!useAutoRoute };
  }

  _rebuildMeasurePolylineAndDistance() {
    if (!this.measureSegments || this.measureSegments.length === 0) {
      this.measureTotalDistance = 0;
      if (this.measurePolyline) {
        this.measurePolyline.setLatLngs(this.measurePoints.slice(0, 1));
      }
      return;
    }
    const fullLatLngs = [];
    let total = 0;
    this.measureSegments.forEach((seg, i) => {
      total += seg.distMeters;
      if (i === 0) {
        fullLatLngs.push(...seg.latlngs);
      } else {
        fullLatLngs.push(...seg.latlngs.slice(1));
      }
    });
    this.measureTotalDistance = total;
    if (!this.measurePolyline) {
      this.measurePolyline = L.polyline(fullLatLngs, {
        color: '#6366f1',
        weight: 4,
        opacity: 0.95,
        lineCap: 'round',
        lineJoin: 'round',
        interactive: false
      }).addTo(this.measureLayer);
    } else {
      this.measurePolyline.setLatLngs(fullLatLngs);
    }
  }

  async handleMeasureClick(latlng) {
    if (!this.measurePathActive || this._isProcessingMeasure) return;

    this.measurePoints.push(latlng);
    const idx = this.measurePoints.length;

    const isStart = (idx === 1);
    const icon = L.divIcon({
      className: 'measure-marker-icon',
      html: `<div class="measure-marker-badge ${isStart ? 'marker-start' : ''}">${idx}</div>`,
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });
    const marker = L.marker(latlng, { icon: icon, interactive: false }).addTo(this.measureLayer);
    this.measureMarkers.push(marker);

    let lastSegDist = 0;
    let lastBearing = null;
    const instrText = document.getElementById('map-measure-instruction-text');

    if (idx > 1) {
      const prev = this.measurePoints[idx - 2];
      this._isProcessingMeasure = true;
      if (this.measureAutoRoute && instrText) {
        instrText.textContent = '⏳ Calcul du suivi de chemin...';
      }
      try {
        const seg = await this._computeMeasureLegCoords(prev, latlng, this.measureAutoRoute);
        this.measureSegments.push(seg);
        lastSegDist = seg.distMeters;
      } finally {
        this._isProcessingMeasure = false;
      }
      const deg = MapManager.calculateBearing(prev.lat, prev.lng, latlng.lat, latlng.lng);
      lastBearing = { azimuthDeg: Math.round(deg), compass: MapManager.getCompassDirection(deg) };
    }

    this._rebuildMeasurePolylineAndDistance();

    const totalDistEl = document.getElementById('map-measure-total-dist');
    const minDistEl = document.getElementById('map-measure-min-dist');
    const countEl = document.getElementById('map-measure-points-count');
    const lastSegEl = document.getElementById('map-measure-last-seg');
    const lastBearingEl = document.getElementById('map-measure-last-bearing');

    if (instrText) {
      instrText.textContent = `Point ${idx} posé. Cliquez pour continuer ou double-cliquez pour terminer.`;
    }
    const distFormatted = this.measureTotalDistance >= 1000
      ? (this.measureTotalDistance / 1000).toFixed(2) + ' km'
      : Math.round(this.measureTotalDistance) + ' m';
    if (totalDistEl) totalDistEl.textContent = distFormatted;
    if (minDistEl) minDistEl.textContent = distFormatted;
    if (countEl) countEl.textContent = idx.toString();
    if (lastSegEl) {
      lastSegEl.textContent = idx > 1
        ? (lastSegDist >= 1000 ? (lastSegDist / 1000).toFixed(2) + ' km' : Math.round(lastSegDist) + ' m')
        : '-- m';
    }
    if (lastBearingEl && lastBearing !== null) {
      lastBearingEl.textContent = `${lastBearing.azimuthDeg}° (${lastBearing.compass})`;
    }
  }

  undoLastMeasurePoint() {
    if (!this.measurePathActive || this.measurePoints.length === 0 || this._isProcessingMeasure) return;

    this.measurePoints.pop();
    const lastMarker = this.measureMarkers.pop();
    if (lastMarker && this.measureLayer) {
      this.measureLayer.removeLayer(lastMarker);
    }
    if (this.measureSegments && this.measureSegments.length > 0) {
      this.measureSegments.pop();
    }

    this._rebuildMeasurePolylineAndDistance();

    const idx = this.measurePoints.length;
    const countEl = document.getElementById('map-measure-points-count');
    const totalDistEl = document.getElementById('map-measure-total-dist');
    const minDistEl = document.getElementById('map-measure-min-dist');
    const instrText = document.getElementById('map-measure-instruction-text');
    const lastSegEl = document.getElementById('map-measure-last-seg');
    const lastBearingEl = document.getElementById('map-measure-last-bearing');

    const distFormatted = this.measureTotalDistance >= 1000
      ? (this.measureTotalDistance / 1000).toFixed(2) + ' km'
      : Math.round(this.measureTotalDistance) + ' m';
    if (countEl) countEl.textContent = idx.toString();
    if (totalDistEl) totalDistEl.textContent = distFormatted;
    if (minDistEl) minDistEl.textContent = distFormatted;
    if (instrText) {
      instrText.textContent = idx === 0
        ? 'Cliquez sur la carte pour poser le 1er point.'
        : `Point ${idx} actif. Cliquez pour continuer.`;
    }
    if (lastSegEl) {
      if (idx > 1 && this.measureSegments.length > 0) {
        const seg = this.measureSegments[this.measureSegments.length - 1].distMeters;
        lastSegEl.textContent = seg >= 1000 ? (seg / 1000).toFixed(2) + ' km' : Math.round(seg) + ' m';
      } else {
        lastSegEl.textContent = '-- m';
      }
    }
    if (lastBearingEl) {
      if (idx > 1) {
        const pA = this.measurePoints[idx - 2];
        const pB = this.measurePoints[idx - 1];
        const deg = MapManager.calculateBearing(pA.lat, pA.lng, pB.lat, pB.lng);
        lastBearingEl.textContent = `${Math.round(deg)}° (${MapManager.getCompassDirection(deg)})`;
      } else {
        lastBearingEl.textContent = '--°';
      }
    }
  }

  /**

   * Efface le tracé en cours pour recommencer à zéro

   */

  resetMeasurePath() {

    this.measurePoints = [];

    this.measureMarkers = [];

    this.measureSegments = [];

    this.measureTotalDistance = 0;

    if (this.measureLayer) {

      this.measureLayer.clearLayers();

    }

    this.measurePolyline = null;

    this.measurePreviewLine = null;



    const totalDistEl = document.getElementById('map-measure-total-dist');

    const countEl = document.getElementById('map-measure-points-count');

    const lastSegEl = document.getElementById('map-measure-last-seg');

    const lastBearingEl = document.getElementById('map-measure-last-bearing');

    const instrText = document.getElementById('map-measure-instruction-text');



    if (totalDistEl) totalDistEl.textContent = '0.00 km';

    if (countEl) countEl.textContent = '0';

    if (lastSegEl) lastSegEl.textContent = '-- m';

    if (lastBearingEl) lastBearingEl.textContent = '--°';

    if (instrText) instrText.textContent = 'Tracé effacé. Cliquez pour poser le 1er point.';

  }



  /**

   * Fige le tracé terminé

   */

  finishMeasurePath() {

    if (this.measurePreviewLine && this.measureLayer) {

      this.measureLayer.removeLayer(this.measurePreviewLine);

      this.measurePreviewLine = null;

    }

    if (this._onMeasureMouseMove && this.map) {

      this.map.off('mousemove', this._onMeasureMouseMove);

      this._onMeasureMouseMove = null;

    }

    if (this.map) {

      this.map.doubleClickZoom.enable();

      if (this.map.getPane('markerPane')) this.map.getPane('markerPane').style.pointerEvents = 'auto';

      if (this.map.getPane('overlayPane')) this.map.getPane('overlayPane').style.pointerEvents = 'auto';

      L.DomUtil.removeClass(this.map.getContainer(), 'measure-selection-cursor');

    }



    const instrText = document.getElementById('map-measure-instruction-text');

    const totalDistEl = document.getElementById('map-measure-total-dist');

    if (instrText) {

      instrText.textContent = `✔ Tracé terminé (${this.measurePoints.length} points).`;

    }

    if (totalDistEl) {

      totalDistEl.textContent = this.measureTotalDistance >= 1000 

        ? (this.measureTotalDistance / 1000).toFixed(2) + ' km' 

        : Math.round(this.measureTotalDistance) + ' m';

    }

  }



  /**

   * Annule et ferme le mode mesure

   */

  cancelMeasurePath() {

    this.finishMeasurePath();

    this.measurePathActive = false;

    this.measureAutoRoute = false;

    this.measureSegments = [];

    this._isProcessingMeasure = false;

    this.isHudMinimized = false;

    this.measurePoints = [];

    this.measureMarkers = [];

    this.measureSegments = [];

    this.measureTotalDistance = 0;



    if (this.measureLayer) {

      this.measureLayer.clearLayers();

    }

    this.measurePolyline = null;

    this.measurePreviewLine = null;



    if (this.map) {

      this.map.doubleClickZoom.enable();

      if (this.map.getPane('markerPane')) this.map.getPane('markerPane').style.pointerEvents = 'auto';

      if (this.map.getPane('overlayPane')) this.map.getPane('overlayPane').style.pointerEvents = 'auto';

      L.DomUtil.removeClass(this.map.getContainer(), 'measure-selection-cursor');

    }



    const panel = document.getElementById('map-measure-panel');

    const btn = document.getElementById('btn-map-measure');

    const btnText = document.getElementById('btn-map-measure-text');

    if (panel) panel.classList.add('hidden');

    if (btn) {

      btn.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-400');

      btn.classList.add('bg-white/95', 'text-slate-800');

    }

    if (btnText) btnText.textContent = 'Mesurer';

  }



  /**

   * Bascule l'affichage des limites de la carte papier

   */

  togglePaperSheetBounds() {

    if (!this.map || !this.paperSheetLayer) return;

    if (this.map.hasLayer(this.paperSheetLayer)) {

      this.map.removeLayer(this.paperSheetLayer);

      localStorage.setItem('rf_show_paper_sheet_bounds', 'false');

    } else {

      this.paperSheetLayer.addTo(this.map);

      localStorage.setItem('rf_show_paper_sheet_bounds', 'true');

      this.renderPaperSheetBounds();

    }

  }

  /**
   * Bascule l'affichage du calque Cadastre officiel IGN France (Parcellaire Express)
   */
  toggleCadastre(force) {
    if (!this.map || !this.cadastreLayer) return;
    const shouldShow = typeof force === 'boolean' ? force : !this.map.hasLayer(this.cadastreLayer);
    if (shouldShow) {
      if (!this.map.hasLayer(this.cadastreLayer)) {
        this.cadastreLayer.addTo(this.map);
      }
      localStorage.setItem('rf_show_cadastre_parcels', 'true');
      this.syncCadastreMenuVisibility(true);
    } else {
      if (this.map.hasLayer(this.cadastreLayer)) {
        this.map.removeLayer(this.cadastreLayer);
      }
      if (this.cadastreHighlightLayer) {
        this.cadastreHighlightLayer.clearLayers();
      }
      if (this._cadastrePopup && this.map.hasLayer(this._cadastrePopup)) {
        this.map.closePopup(this._cadastrePopup);
      }
      this.closeParcelInfo();
      localStorage.setItem('rf_show_cadastre_parcels', 'false');
      this.syncCadastreMenuVisibility(false);
    }
    this.syncAttribution();
  }

  /**
   * Ferme la fenêtre flottante d'information de parcelle et efface le surlignage
   */
  closeParcelInfo() {
    const panel = document.getElementById('cadastre-parcel-info-panel');
    if (panel) panel.classList.add('hidden');
    if (this.cadastreHighlightLayer) {
      this.cadastreHighlightLayer.clearLayers();
    }
    if (this._cadastreAbortController) {
      this._cadastreAbortController.abort();
      this._cadastreAbortController = null;
    }
    this.currentParcelInfoData = null;
  }

  /**
   * Réduit ou agrandit la fiche d'information parcelle
   */
  toggleMinimizeParcelInfo(force) {
    const panel = document.getElementById('cadastre-parcel-info-panel');
    const fullContent = document.getElementById('cadastre-parcel-info-body');
    const minContent = document.getElementById('cadastre-parcel-info-minimized');
    const minBtn = document.getElementById('btn-minimize-parcel-info');
    if (!panel || !fullContent || !minContent) return;

    if (force !== undefined) {
      this.isParcelInfoMinimized = force;
    } else {
      this.isParcelInfoMinimized = !this.isParcelInfoMinimized;
    }

    if (this.isParcelInfoMinimized) {
      fullContent.classList.add('hidden');
      minContent.classList.remove('hidden');
      if (minBtn) {
        minBtn.innerHTML = '&#x25A1;';
        minBtn.title = 'Agrandir la fiche parcelle';
      }
    } else {
      fullContent.classList.remove('hidden');
      minContent.classList.add('hidden');
      if (minBtn) {
        minBtn.innerHTML = '&minus;';
        minBtn.title = 'Réduire la fiche parcelle';
      }
    }
  }

  /**
   * Affiche la fiche d'information d'une parcelle dans la fenêtre flottante déplaçable
   */
  showCadastreParcelInfo(state, payload = {}) {
    const panel = document.getElementById('cadastre-parcel-info-panel');
    const titleEl = document.getElementById('cadastre-parcel-info-title');
    const bodyEl = document.getElementById('cadastre-parcel-info-body');
    const minTextEl = document.getElementById('cadastre-parcel-info-min-text');
    if (!panel || !bodyEl) return;

    panel.classList.remove('hidden');
    this.toggleMinimizeParcelInfo(false);

    if (state === 'loading') {
      if (titleEl) titleEl.innerText = 'Interrogation Cadastre...';
      if (minTextEl) minTextEl.innerText = 'Recherche en cours...';
      bodyEl.innerHTML = `
        <div class="p-3 text-slate-300 flex items-center gap-3 text-xs">
          <div class="w-5 h-5 border-2 border-amber-400 border-t-transparent rounded-full animate-spin flex-shrink-0"></div>
          <div>
            <div class="font-bold text-amber-300">Recherche parcellaire IGN...</div>
            <div class="text-[11px] text-slate-400">Interrogation des limites cadastrales</div>
          </div>
        </div>
      `;
      return;
    }

    if (state === 'not_found') {
      if (titleEl) titleEl.innerText = 'Cadastre Officiel';
      if (minTextEl) minTextEl.innerText = 'Aucune parcelle trouvée';
      bodyEl.innerHTML = `
        <div class="p-2.5 text-xs text-slate-300 space-y-1.5 leading-relaxed bg-slate-950/60 rounded-xl border border-slate-800">
          <div class="font-bold text-amber-300 flex items-center gap-1.5">
            <span>ℹ️</span> <span>Aucune parcelle à ce point</span>
          </div>
          <p class="text-[11px] text-slate-400">Le point cliqué est probablement situé sur le domaine public non cadastré (route, chemin communal, cours d'eau, mer) ou hors emprise cadastrale.</p>
        </div>
      `;
      return;
    }

    if (state === 'error') {
      if (titleEl) titleEl.innerText = 'Cadastre Officiel';
      if (minTextEl) minTextEl.innerText = 'Erreur réseau';
      bodyEl.innerHTML = `
        <div class="p-2.5 text-xs text-rose-300 space-y-1 bg-rose-950/50 rounded-xl border border-rose-800">
          <div class="font-bold flex items-center gap-1.5">
            <span>⚠️</span> <span>Impossible d'interroger le cadastre</span>
          </div>
          <p class="text-[11px] text-rose-200/80">${payload.message || 'Le serveur IGN Apicarto est momentanément indisponible.'}</p>
        </div>
      `;
      return;
    }

    if (state === 'success') {
      const p = payload.props || {};
      const latlng = payload.latlng || (this.map ? this.map.getCenter() : { lat: 0, lng: 0 });
      const section = p.section || '—';
      const numero = p.numero || '—';
      const idu = p.idu || `${p.code_insee || ''}${section}${numero}`;
      const nomCom = p.nom_com || 'Commune';
      const codeDep = p.code_dep || '';
      const isSaved = this.savedCadastreParcels && this.savedCadastreParcels.some(item => item.idu === idu);
      const isListFull = this.savedCadastreParcels && this.savedCadastreParcels.length >= 50;
      const savedCount = this.savedCadastreParcels ? this.savedCadastreParcels.length : 0;

      let surfaceFormatted = 'Non renseignée';
      let surfaceHa = '';
      if (p.contenance != null) {
        const c = Number(p.contenance);
        if (!isNaN(c)) {
          surfaceFormatted = `${c.toLocaleString('fr-FR')} m²`;
          if (c >= 10000) {
            const ha = (c / 10000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            surfaceHa = `(${ha} ha)`;
          }
        }
      }

      if (titleEl) titleEl.innerText = `Parcelle ${section} n° ${numero}`;
      if (minTextEl) minTextEl.innerText = `${nomCom} • Sec. ${section} n° ${numero} (${surfaceFormatted})`;

      this.currentParcelInfoData = payload;

      bodyEl.innerHTML = `
        <!-- Ligne 1 : Commune & Département -->
        <div class="flex items-center justify-between gap-2">
          <div class="font-black text-sm text-white flex items-center gap-1.5 truncate">
            <span class="text-amber-400">📍</span>
            <span class="truncate">${nomCom}</span>
            ${codeDep ? `<span class="text-xs text-slate-400 font-mono font-semibold">(${codeDep})</span>` : ''}
          </div>
          ${p.code_insee ? `<span class="text-[10px] text-slate-400 font-mono bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">INSEE ${p.code_insee}</span>` : ''}
        </div>

        <!-- Ligne 2 : Badges Section & Numéro -->
        <div class="flex items-center gap-2 pt-0.5">
          <div class="flex-1 px-2.5 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-center font-bold text-xs">
            Section <span class="font-black text-sm text-white tracking-wider underline decoration-amber-400">${section}</span>
          </div>
          <div class="flex-1 px-2.5 py-1.5 rounded-xl bg-slate-800 text-white border border-slate-700 text-center font-mono font-bold text-xs">
            Parcelle <span class="font-black text-sm text-amber-300">n° ${numero}</span>
          </div>
        </div>

        <!-- Ligne 3 : Surface / Contenance -->
        <div class="bg-slate-950/70 p-2 rounded-xl border border-slate-800 text-xs flex items-center justify-between">
          <span class="text-slate-400 font-medium">Contenance officielle :</span>
          <div class="text-right">
            <span class="font-black text-amber-300 font-mono text-xs">${surfaceFormatted}</span>
            ${surfaceHa ? `<span class="text-[10.5px] text-slate-400 font-normal ml-1">${surfaceHa}</span>` : ''}
          </div>
        </div>

        <!-- Ligne 4 : Boutons Copie IDU & Coordonnées GPS -->
        <div class="grid grid-cols-2 gap-1.5 text-[10.5px]">
          <button type="button" 
            title="Copier la référence cadastrale nationale unique (${idu})" 
            class="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 hover:border-amber-400 font-mono font-bold flex items-center justify-center gap-1 transition cursor-pointer truncate active:scale-95" 
            onclick="window.MapManagerInstance.copyCadastreRef('${idu}', this)">
            <span>📋</span> <span class="truncate">IDU: ${idu}</span>
          </button>
          <button type="button" 
            title="Copier les coordonnées GPS (${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)})" 
            class="px-2 py-1.5 rounded-xl bg-slate-800 hover:bg-emerald-950/80 text-slate-200 hover:text-emerald-300 border border-slate-700 hover:border-emerald-400 font-mono font-bold flex items-center justify-center gap-1 transition cursor-pointer truncate active:scale-95" 
            onclick="window.MapManagerInstance.copyGpsCoords(${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}, this)">
            <span>📍</span> <span>${latlng.lat.toFixed(5)}, ${latlng.lng.toFixed(5)}</span>
          </button>
        </div>

        <!-- Ligne 5 : Action Ajouter ou Déjà enregistrée -->
        <div class="pt-1">
          ${isSaved ? `
            <div class="flex items-center justify-between p-2 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-xs text-emerald-300 font-bold">
              <div class="flex items-center gap-1.5">
                <span>✅</span> <span>Enregistrée dans mes parcelles</span>
              </div>
              <button type="button" onclick="window.MapManagerInstance.toggleCadastrePanel(true)" class="text-[11px] text-amber-300 hover:underline cursor-pointer font-medium">
                Voir liste ➔
              </button>
            </div>
          ` : (isListFull ? `
            <div class="p-2 rounded-xl bg-amber-950/60 border border-amber-500/50 text-xs text-amber-300 text-center font-bold">
              ⚠️ Liste pleine (50/50 parcelles)
            </div>
          ` : `
            <button type="button" 
              id="btn-parcel-info-add"
              onclick="window.MapManagerInstance.addCurrentParcelToSavedList(this)"
              class="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-black text-xs shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95">
              <span>➕</span> <span>Ajouter à mes parcelles (<span id="cadastre-popup-count">${savedCount}</span>/50)</span>
            </button>
          `)}
        </div>
      `;
    }
  }

  /**
   * Interroge l'API officielle IGN Apicarto pour identifier la parcelle cadastrale au clic
   * Affiche la section, le numéro de parcelle, la contenance (surface) et surligne son contour.
   */
  async queryCadastreAtPoint(latlng) {
    if (!this.map || !latlng) return;

    // Annuler la requête précédente si elle était en cours
    if (this._cadastreAbortController) {
      this._cadastreAbortController.abort();
    }
    this._cadastreAbortController = new AbortController();

    // Effacer le surlignage précédent
    if (this.cadastreHighlightLayer) {
      this.cadastreHighlightLayer.clearLayers();
    }

    // Afficher la fenêtre flottante en état de chargement
    this.showCadastreParcelInfo('loading', { latlng });

    try {
      const geomParam = JSON.stringify({
        type: 'Point',
        coordinates: [Number(latlng.lng.toFixed(6)), Number(latlng.lat.toFixed(6))]
      });
      const url = `https://apicarto.ign.fr/api/cadastre/parcelle?geom=${encodeURIComponent(geomParam)}`;

      const res = await fetch(url, { signal: this._cadastreAbortController.signal });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      if (!this.map.hasLayer(this.cadastreLayer)) {
        this.closeParcelInfo();
        return;
      }

      if (!data || !data.features || data.features.length === 0) {
        this.showCadastreParcelInfo('not_found', { latlng });
        return;
      }

      const feature = data.features[0];
      const props = feature.properties || {};
      this._lastQueriedParcel = feature;

      // Surlignage de la parcelle (contour orange net + fond ambré translucide)
      if (this.cadastreHighlightLayer) {
        const highlightStyle = {
          color: '#ea580c',
          weight: 3,
          opacity: 0.95,
          fillColor: '#f97316',
          fillOpacity: 0.32,
          dashArray: null
        };
        const geoLayer = L.geoJSON(feature, {
          style: highlightStyle,
          interactive: false
        });
        this.cadastreHighlightLayer.addLayer(geoLayer);
      }

      // Afficher la fiche complète dans la fenêtre flottante déplaçable
      this.showCadastreParcelInfo('success', { feature, props, latlng });

    } catch (err) {
      if (err.name === 'AbortError') return;
      console.warn('Erreur interrogation cadastre :', err);
      this.showCadastreParcelInfo('error', { message: err.message });
    }
  }

  /**
   * Copie la référence cadastrale (IDU) dans le presse-papier avec retour visuel
   */
  copyCadastreRef(idu, btnEl) {
    if (!idu) return;
    const showFeedback = () => {
      if (btnEl) {
        const origHtml = btnEl.innerHTML;
        btnEl.innerHTML = `<span>✅</span> <span>Copié !</span>`;
        btnEl.classList.add('bg-amber-200', 'text-amber-950');
        setTimeout(() => {
          btnEl.innerHTML = origHtml;
          btnEl.classList.remove('bg-amber-200', 'text-amber-950');
        }, 1800);
      }
      if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
        window.GpxCreatorEditorInstance.showUndoFeedback(`Référence cadastrale copiée : ${idu}`);
      }
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(idu).then(showFeedback).catch(() => {
        showFeedback();
      });
    } else {
      showFeedback();
    }
  }

  // Palette de 8 couleurs vives pour les parcelles enregistrées
  static CADASTRE_PALETTE = ['#ef4444', '#f97316', '#eab308', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];

  /**
   * Initialise la liste des parcelles sauvegardées depuis le localStorage
   */
  initSavedCadastreParcels() {
    try {
      const saved = localStorage.getItem('rf_saved_cadastre_parcels');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          this.savedCadastreParcels = parsed.slice(0, 50);
        }
      }
    } catch (e) {
      this.savedCadastreParcels = [];
    }

    this.updateSavedParcelsUi();
    this.initCadastreSearchEvents();
  }

  /**
   * Synchronise l'affichage du bouton de menu et du calque des parcelles
   */
  syncCadastreMenuVisibility(show) {
    const btn = document.getElementById('btn-cadastre-menu');
    const panel = document.getElementById('cadastre-parcels-panel');
    if (show) {
      if (btn) btn.classList.remove('hidden');
      this.renderSavedParcels();
      this.updateSavedParcelsUi();
    } else {
      if (btn) btn.classList.add('hidden');
      if (panel) panel.classList.add('hidden');
      this.closeParcelInfo();
      if (this.savedParcelsLayerGroup) {
        this.savedParcelsLayerGroup.clearLayers();
      }
    }
  }

  /**
   * Ouvre ou ferme le panneau de gestion des parcelles
   */
  toggleCadastrePanel(force) {
    const panel = document.getElementById('cadastre-parcels-panel');
    if (!panel) return;
    const shouldOpen = typeof force === 'boolean' ? force : panel.classList.contains('hidden');
    if (shouldOpen) {
      panel.classList.remove('hidden');
      window.FloatingWindowManagerInstance?.enhance(panel);
      window.FloatingWindowManagerInstance?.clampWindow(panel);
      this.updateSavedParcelsUi();
      // Focus premier champ recherche si vide
      const communeInput = document.getElementById('cadastre-search-commune');
      if (communeInput && !communeInput.value) {
        setTimeout(() => communeInput.focus(), 100);
      }
    } else {
      panel.classList.add('hidden');
    }
  }

  /**
   * Réduit ou agrandit le panneau des parcelles
   */
  toggleMinimizeCadastrePanel(force) {
    const full = document.getElementById('cadastre-panel-full-content');
    const min = document.getElementById('cadastre-panel-minimized-content');
    const btn = document.getElementById('btn-minimize-cadastre-panel');
    if (!full || !min) return;

    const shouldMinimize = typeof force === 'boolean' ? force : !this.isCadastrePanelMinimized;
    this.isCadastrePanelMinimized = shouldMinimize;

    if (shouldMinimize) {
      full.classList.add('hidden');
      min.classList.remove('hidden');
      if (btn) btn.innerHTML = '&square;';
    } else {
      full.classList.remove('hidden');
      min.classList.add('hidden');
      if (btn) btn.innerHTML = '&minus;';
    }
  }

  /**
   * Attache les écouteurs pour la recherche de communes
   */
  initCadastreSearchEvents() {
    const communeInput = document.getElementById('cadastre-search-commune');
    const suggestionsBox = document.getElementById('cadastre-commune-suggestions');
    if (!communeInput || !suggestionsBox || communeInput._cadastreBound) return;
    communeInput._cadastreBound = true;

    let debounceTimer = null;
    communeInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      clearTimeout(debounceTimer);
      if (val.length < 2) {
        suggestionsBox.innerHTML = '';
        suggestionsBox.classList.add('hidden');
        this._selectedCommuneInsee = null;
        this._selectedCommuneNom = null;
        return;
      }

      debounceTimer = setTimeout(async () => {
        try {
          const isZip = /^\d{2,5}$/.test(val);
          const url = isZip 
            ? `https://geo.api.gouv.fr/communes?codePostal=${encodeURIComponent(val)}&fields=nom,code,codesPostaux,departement&limit=6`
            : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(val)}&boost=population&fields=nom,code,codesPostaux,departement&limit=6`;
          const res = await fetch(url);
          if (!res.ok) return;
          const list = await res.json();
          if (!Array.isArray(list) || list.length === 0) {
            suggestionsBox.innerHTML = `<div class="p-2 text-slate-400 italic text-center">Aucune commune trouvée</div>`;
            suggestionsBox.classList.remove('hidden');
            return;
          }

          suggestionsBox.innerHTML = list.map(c => `
            <div class="px-2.5 py-1.5 hover:bg-slate-800 cursor-pointer flex items-center justify-between text-xs transition" data-insee="${c.code}" data-nom="${c.nom}">
              <div class="font-bold text-white flex items-center gap-1.5">
                <span>📍</span> <span>${c.nom}</span> <span class="text-slate-400 font-normal">(${c.departement?.code || ''})</span>
              </div>
              <span class="text-[10px] text-amber-400 font-mono font-semibold">${c.code}</span>
            </div>
          `).join('');
          suggestionsBox.classList.remove('hidden');

          suggestionsBox.querySelectorAll('[data-insee]').forEach(item => {
            item.addEventListener('click', () => {
              communeInput.value = item.dataset.nom;
              this._selectedCommuneInsee = item.dataset.insee;
              this._selectedCommuneNom = item.dataset.nom;
              suggestionsBox.classList.add('hidden');
              document.getElementById('cadastre-search-section')?.focus();
            });
          });
        } catch (err) {
          console.warn('Erreur suggestions commune:', err);
        }
      }, 250);
    });

    // Fermer les suggestions au clic en dehors
    document.addEventListener('click', (e) => {
      if (!communeInput.contains(e.target) && !suggestionsBox.contains(e.target)) {
        suggestionsBox.classList.add('hidden');
      }
    });

    // Touche Entrée sur les champs
    const secInput = document.getElementById('cadastre-search-section');
    const numInput = document.getElementById('cadastre-search-numero');
    [communeInput, secInput, numInput].forEach(inp => {
      if (inp) {
        inp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            this.searchAndAddCadastreParcel();
          }
        });
      }
    });
  }

  /**
   * Recherche une parcelle via le formulaire et l'ajoute à la liste des 50 max
   */
  async searchAndAddCadastreParcel() {
    const communeInput = document.getElementById('cadastre-search-commune');
    const secInput = document.getElementById('cadastre-search-section');
    const numInput = document.getElementById('cadastre-search-numero');
    const feedback = document.getElementById('cadastre-search-feedback');
    const addBtn = document.getElementById('btn-cadastre-add-search');

    const showMsg = (msg, isErr = false) => {
      if (!feedback) return;
      feedback.className = `text-[11px] leading-tight px-2 py-1 rounded-lg ${isErr ? 'bg-rose-950/80 text-rose-300 border border-rose-800' : 'bg-emerald-950/80 text-emerald-300 border border-emerald-800'}`;
      feedback.innerHTML = msg;
      feedback.classList.remove('hidden');
    };

    if (this.savedCadastreParcels.length >= 50) {
      showMsg('⚠️ Limite de 50 parcelles atteinte. Supprimez-en une pour en ajouter une nouvelle.', true);
      return;
    }

    const rawCommune = (communeInput?.value || '').trim();
    let rawSec = (secInput?.value || '').trim().toUpperCase();
    let rawNum = (numInput?.value || '').trim();

    if (!rawCommune) {
      showMsg('⚠️ Veuillez indiquer une commune ou un code postal.', true);
      communeInput?.focus();
      return;
    }
    if (!rawSec) {
      showMsg('⚠️ Veuillez indiquer une section (ex: AS, B...).', true);
      secInput?.focus();
      return;
    }
    if (!rawNum) {
      showMsg('⚠️ Veuillez indiquer un numéro de parcelle (ex: 302).', true);
      numInput?.focus();
      return;
    }

    // Formatage section : 1 lettre -> "0X", 2 lettres -> "XX"
    const section = rawSec.length === 1 ? '0' + rawSec : rawSec;
    // Formatage numéro : complété à 4 chiffres (ex: 302 -> 0302)
    const numero = rawNum.padStart(4, '0');

    // Résolution code INSEE commune si non sélectionné par le menu déroulant
    let insee = this._selectedCommuneInsee;
    let nomCom = this._selectedCommuneNom;

    if (!insee || nomCom !== rawCommune) {
      try {
        const isZip = /^\d{5}$/.test(rawCommune);
        const geoUrl = isZip 
          ? `https://geo.api.gouv.fr/communes?codePostal=${rawCommune}`
          : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(rawCommune)}&boost=population&limit=1`;
        const geoRes = await fetch(geoUrl);
        const geoList = await geoRes.json();
        if (Array.isArray(geoList) && geoList.length > 0) {
          insee = geoList[0].code;
          nomCom = geoList[0].nom;
        } else {
          showMsg(`⚠️ Commune "${rawCommune}" introuvable.`, true);
          return;
        }
      } catch (e) {
        showMsg('⚠️ Erreur lors de la recherche de la commune.', true);
        return;
      }
    }

    // Vérifier si déjà enregistrée
    const iduExpected = `${insee}000${section}${numero}`;
    const already = this.savedCadastreParcels.find(p => p.idu === iduExpected || (p.code_insee === insee && p.section === section && p.numero === numero));
    if (already) {
      showMsg(`ℹ️ Cette parcelle est déjà dans votre liste (${already.nom_com} - Sec. ${section} n° ${numero}).`, true);
      this.centerOnSavedParcel(this.savedCadastreParcels.indexOf(already));
      return;
    }

    // Appel API Apicarto
    if (addBtn) {
      addBtn.disabled = true;
      addBtn.innerHTML = `<span>⏳</span> <span>Recherche...</span>`;
    }

    try {
      const apiUrl = `https://apicarto.ign.fr/api/cadastre/parcelle?code_insee=${encodeURIComponent(insee)}&section=${encodeURIComponent(section)}&numero=${encodeURIComponent(numero)}`;
      const res = await fetch(apiUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!data || !data.features || data.features.length === 0) {
        showMsg(`⚠️ Parcelle introuvable : ${nomCom} - Section ${section} n° ${numero}.`, true);
        return;
      }

      const feat = data.features[0];
      const p = feat.properties || {};

      // Attribution de la couleur (cycle dans la palette)
      const colorIndex = this.savedCadastreParcels.length % MapManager.CADASTRE_PALETTE.length;
      const color = MapManager.CADASTRE_PALETTE[colorIndex];

      const newParcel = {
        idu: p.idu || iduExpected,
        nom_com: p.nom_com || nomCom,
        code_dep: p.code_dep || insee.slice(0, 2),
        code_insee: p.code_insee || insee,
        section: p.section || section,
        numero: p.numero || numero,
        contenance: p.contenance || null,
        feuille: p.feuille || null,
        color: color,
        visible: true,
        geometry: feat.geometry
      };

      this.savedCadastreParcels.push(newParcel);
      this.saveSavedCadastreParcels();
      this.renderSavedParcels();
      this.updateSavedParcelsUi();

      showMsg(`✅ Parcelle ajoutée : ${newParcel.nom_com} (${section} n° ${numero}) !`);
      if (secInput) secInput.value = '';
      if (numInput) numInput.value = '';

      // Centrage de la carte
      this.centerOnSavedParcel(this.savedCadastreParcels.length - 1);

    } catch (err) {
      console.warn('Erreur recherche parcelle:', err);
      showMsg('⚠️ Impossible de récupérer la parcelle auprès de l\'IGN.', true);
    } finally {
      if (addBtn) {
        addBtn.disabled = false;
        addBtn.innerHTML = `<span>➕</span> <span>Ajouter</span>`;
      }
    }
  }

  /**
   * Ajoute la dernière parcelle interrogée au clic sur la carte à la liste des parcelles
   */
  addCurrentParcelToSavedList(btnEl) {
    if (!this._lastQueriedParcel) return;
    if (this.savedCadastreParcels.length >= 50) {
      if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
        window.GpxCreatorEditorInstance.showUndoFeedback('⚠️ Limite de 50 parcelles atteinte.');
      }
      return;
    }

    const feat = this._lastQueriedParcel;
    const p = feat.properties || {};
    const section = p.section || '—';
    const numero = p.numero || '—';
    const idu = p.idu || `${p.code_insee || ''}${section}${numero}`;

    if (this.savedCadastreParcels.some(item => item.idu === idu)) {
      if (btnEl) btnEl.outerHTML = `<div class="py-1.5 px-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5"><span>✅</span> <span>Déjà dans mes parcelles</span></div>`;
      return;
    }

    const colorIndex = this.savedCadastreParcels.length % MapManager.CADASTRE_PALETTE.length;
    const color = MapManager.CADASTRE_PALETTE[colorIndex];

    const newParcel = {
      idu: idu,
      nom_com: p.nom_com || 'Commune',
      code_dep: p.code_dep || '',
      code_insee: p.code_insee || '',
      section: section,
      numero: numero,
      contenance: p.contenance || null,
      feuille: p.feuille || null,
      color: color,
      visible: true,
      geometry: feat.geometry
    };

    this.savedCadastreParcels.push(newParcel);
    this.saveSavedCadastreParcels();
    this.renderSavedParcels();
    this.updateSavedParcelsUi();

    if (btnEl) {
      btnEl.outerHTML = `<div class="flex items-center justify-between p-2 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-xs text-emerald-300 font-bold"><div class="flex items-center gap-1.5"><span>✅</span> <span>Ajoutée avec succès !</span></div><button type="button" onclick="window.MapManagerInstance.toggleCadastrePanel(true)" class="text-[11px] text-amber-300 hover:underline cursor-pointer font-medium">Voir liste ➔</button></div>`;
    }

    if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
      window.GpxCreatorEditorInstance.showUndoFeedback(`Parcelle ${newParcel.nom_com} (${section} n° ${numero}) ajoutée aux parcelles (${this.savedCadastreParcels.length}/50)`);
    }
  }

  /**
   * Sauvegarde la liste dans le localStorage
   */
  saveSavedCadastreParcels() {
    try {
      localStorage.setItem('rf_saved_cadastre_parcels', JSON.stringify(this.savedCadastreParcels));
    } catch (e) {
      console.warn('Erreur sauvegarde parcelles:', e);
    }
  }

  /**
   * Supprime une parcelle de la liste
   */
  removeSavedParcel(idx) {
    if (idx < 0 || idx >= this.savedCadastreParcels.length) return;
    const removed = this.savedCadastreParcels.splice(idx, 1)[0];
    this.saveSavedCadastreParcels();
    this.renderSavedParcels();
    this.updateSavedParcelsUi();
    if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
      window.GpxCreatorEditorInstance.showUndoFeedback(`Parcelle supprimée : ${removed.nom_com} (Sec. ${removed.section} n° ${removed.numero})`);
    }
  }

  /**
   * Vide l'intégralité des parcelles enregistrées
   */
  clearAllSavedCadastreParcels() {
    if (this.savedCadastreParcels.length === 0) return;
    this.savedCadastreParcels = [];
    this.saveSavedCadastreParcels();
    this.renderSavedParcels();
    this.updateSavedParcelsUi();
    if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
      window.GpxCreatorEditorInstance.showUndoFeedback('Toutes les parcelles ont été effacées');
    }
  }

  /**
   * Bascule la visibilité / coloration d'une parcelle sur la carte
   */
  toggleSavedParcelVisibility(idx) {
    if (!this.savedCadastreParcels[idx]) return;
    this.savedCadastreParcels[idx].visible = this.savedCadastreParcels[idx].visible === false ? true : false;
    this.saveSavedCadastreParcels();
    this.renderSavedParcels();
    this.updateSavedParcelsUi();
  }

  /**
   * Applique une couleur spécifique à une parcelle
   */
  setSavedParcelColor(idx, color) {
    if (!this.savedCadastreParcels[idx]) return;
    this.savedCadastreParcels[idx].color = color;
    this.saveSavedCadastreParcels();
    this.renderSavedParcels();
    this.updateSavedParcelsUi();
  }

  /**
   * Cycle la couleur d'une parcelle vers la suivante dans la palette
   */
  cycleSavedParcelColor(idx) {
    if (!this.savedCadastreParcels[idx]) return;
    const cur = this.savedCadastreParcels[idx].color;
    const palette = MapManager.CADASTRE_PALETTE;
    const curIdx = palette.indexOf(cur);
    const nextColor = palette[(curIdx + 1) % palette.length];
    this.setSavedParcelColor(idx, nextColor);
  }

  /**
   * Centre la carte sur le polygone de la parcelle
   */
  centerOnSavedParcel(idx) {
    const parcel = this.savedCadastreParcels[idx];
    if (!parcel || !parcel.geometry || !this.map) return;
    try {
      const geo = L.geoJSON(parcel.geometry);
      const bounds = geo.getBounds();
      if (bounds.isValid()) {
        this.map.fitBounds(bounds, { padding: [60, 60], maxZoom: 18 });
        const center = bounds.getCenter();
        this.openSavedParcelDetails(parcel, center);
      }
    } catch (e) {
      console.warn('Erreur centrage parcelle:', e);
    }
  }

  /**
   * Ouvre la fiche de détails d'une parcelle enregistrée dans la fenêtre flottante déplaçable
   */
  openSavedParcelDetails(parcel, latlng) {
    if (!this.map || !parcel) return;

    // Surlignage temporaire sur la parcelle
    if (this.cadastreHighlightLayer) {
      this.cadastreHighlightLayer.clearLayers();
      if (parcel.geometry) {
        const highlightStyle = {
          color: parcel.color || '#ea580c',
          weight: 3.5,
          opacity: 0.95,
          fillColor: parcel.color || '#f97316',
          fillOpacity: 0.35
        };
        const geoLayer = L.geoJSON(parcel.geometry, {
          style: highlightStyle,
          interactive: false
        });
        this.cadastreHighlightLayer.addLayer(geoLayer);
      }
    }

    // Affichage dans la fenêtre flottante déplaçable avec boutons - et ✕
    this.showCadastreParcelInfo('success', { props: parcel, latlng });
  }

  /**
   * Dessine les polygones colorés des parcelles sur la couche Leaflet
   */
  renderSavedParcels() {
    if (!this.savedParcelsLayerGroup || !this.map) return;
    this.savedParcelsLayerGroup.clearLayers();

    // N'afficher les polygones que si le calque cadastre est activé
    if (!this.map.hasLayer(this.cadastreLayer)) return;

    this.savedCadastreParcels.forEach((parcel, idx) => {
      if (parcel.visible === false || !parcel.geometry) return;

      const color = parcel.color || '#f97316';
      const geoLayer = L.geoJSON(parcel.geometry, {
        style: {
          color: color,
          weight: 3,
          opacity: 0.95,
          fillColor: color,
          fillOpacity: 0.38,
          dashArray: null
        }
      });

      const surfaceStr = parcel.contenance ? ` (${parcel.contenance.toLocaleString('fr-FR')} m²)` : '';
      geoLayer.bindTooltip(`📍 ${parcel.nom_com} • Section ${parcel.section} n° ${parcel.numero}${surfaceStr}`, {
        sticky: true,
        direction: 'top',
        className: 'cadastre-tooltip-label'
      });

      geoLayer.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        this.openSavedParcelDetails(parcel, e.latlng);
      });

      this.savedParcelsLayerGroup.addLayer(geoLayer);
    });
  }

  /**
   * Met à jour les compteurs, la liste HTML et les badges réduits
   */
  updateSavedParcelsUi() {
    const count = this.savedCadastreParcels.length;
    const btnCount = document.getElementById('cadastre-saved-count');
    const panelCount = document.getElementById('cadastre-panel-count');
    const listCount = document.getElementById('cadastre-list-count');
    const clearBtn = document.getElementById('btn-cadastre-clear-all');
    const listContainer = document.getElementById('cadastre-parcels-list');
    const minBadges = document.getElementById('cadastre-panel-min-badges');
    const totalBox = document.getElementById('cadastre-total-surface');
    const totalVal = document.getElementById('cadastre-total-surface-val');

    if (btnCount) btnCount.textContent = count;
    if (panelCount) panelCount.textContent = count;
    if (listCount) listCount.textContent = count;
    if (clearBtn) {
      if (count > 0) clearBtn.classList.remove('hidden');
      else clearBtn.classList.add('hidden');
    }
    const expGeoBtn = document.getElementById('btn-cadastre-export-geojson');
    const expCsvBtn = document.getElementById('btn-cadastre-export-csv');
    [expGeoBtn, expCsvBtn].forEach(b => {
      if (!b) return;
      b.disabled = count === 0;
      b.classList.toggle('opacity-40', count === 0);
      b.classList.toggle('pointer-events-none', count === 0);
    });

    // Mise à jour de la liste
    if (listContainer) {
      if (count === 0) {
        listContainer.innerHTML = `
          <div class="py-4 px-2 text-center text-slate-400 text-xs italic bg-slate-950/40 rounded-xl border border-dashed border-slate-800">
            <div>📐 Aucune parcelle enregistrée</div>
            <div class="text-[10.5px] text-slate-500 mt-1">Recherchez une parcelle ci-dessus ou cliquez sur une parcelle sur la carte pour l'ajouter.</div>
          </div>
        `;
      } else {
        const palette = MapManager.CADASTRE_PALETTE;
        listContainer.innerHTML = this.savedCadastreParcels.map((parcel, idx) => {
          const isVis = parcel.visible !== false;
          const paletteHtml = palette.map(c => `
            <button type="button" 
              class="w-3.5 h-3.5 rounded-full transition-transform hover:scale-125 border ${c === parcel.color ? 'border-white scale-110 ring-1 ring-white' : 'border-black/40'}" 
              style="background-color: ${c};" 
              onclick="window.MapManagerInstance.setSavedParcelColor(${idx}, '${c}')" 
              title="Colorier en cette couleur">
            </button>
          `).join('');

          return `
            <div class="flex items-center justify-between gap-1.5 p-2 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 transition ${!isVis ? 'opacity-50' : ''}">
              <!-- Coche d'activation / œil -->
              <button type="button" 
                class="w-7 h-7 rounded-lg ${isVis ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40' : 'bg-slate-800 text-slate-500 border border-slate-700'} text-xs flex items-center justify-center transition shadow cursor-pointer active:scale-95 flex-shrink-0"
                onclick="window.MapManagerInstance.toggleSavedParcelVisibility(${idx})"
                title="${isVis ? 'Masquer la coloration sur la carte' : 'Colorier sur la carte'}">
                ${isVis ? '👁️' : '🙈'}
              </button>

              <!-- Pastille couleur courante -->
              <button type="button"
                class="w-5 h-5 rounded-full border-2 border-white/90 shadow flex-shrink-0 cursor-pointer hover:scale-125 transition-transform"
                style="background-color: ${parcel.color};"
                onclick="window.MapManagerInstance.cycleSavedParcelColor(${idx})"
                title="Cliquer pour changer de couleur">
              </button>

              <!-- Mini palette de choix rapide -->
              <div class="flex items-center gap-1 bg-slate-900/90 p-1 rounded-lg border border-slate-800/80 flex-shrink-0">
                ${paletteHtml}
              </div>

              <!-- Infos parcelle cliquables pour centrage -->
              <div class="min-w-0 flex-1 ml-1 cursor-pointer select-none" onclick="window.MapManagerInstance.centerOnSavedParcel(${idx})" title="Cliquer pour centrer sur la carte">
                <div class="font-extrabold text-xs text-white truncate leading-tight">${parcel.nom_com}</div>
                <div class="text-[10px] text-amber-400 font-mono font-bold flex items-center gap-1 truncate">
                  <span>Sec. ${parcel.section}</span>
                  <span>•</span>
                  <span>n° ${parcel.numero}</span>
                  ${parcel.contenance ? `<span class="text-slate-400 font-normal">(${parcel.contenance.toLocaleString('fr-FR')} m²)</span>` : ''}
                </div>
              </div>

              <!-- Bouton centrer -->
              <button type="button" 
                class="w-6 h-6 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white flex items-center justify-center text-xs transition cursor-pointer flex-shrink-0"
                onclick="window.MapManagerInstance.centerOnSavedParcel(${idx})"
                title="Centrer la carte sur cette parcelle">
                🎯
              </button>

              <!-- Bouton supprimer -->
              <button type="button" 
                class="w-6 h-6 rounded-md hover:bg-rose-900/70 text-slate-400 hover:text-rose-300 flex items-center justify-center text-xs font-bold transition cursor-pointer flex-shrink-0"
                onclick="window.MapManagerInstance.removeSavedParcel(${idx})"
                title="Supprimer cette parcelle">
                ✕
              </button>
            </div>
          `;
        }).join('');
      }
    }

    // Badges en mode minimisé
    if (minBadges) {
      if (count === 0) {
        minBadges.innerHTML = `<span class="text-xs text-slate-500 italic">0 parcelle</span>`;
      } else {
        minBadges.innerHTML = this.savedCadastreParcels.map((p, idx) => `
          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-white shadow-2xs cursor-pointer hover:scale-105 transition" style="background-color: ${p.color};" onclick="window.MapManagerInstance.centerOnSavedParcel(${idx})" title="${p.nom_com} - Sec. ${p.section} n° ${p.numero}">
            <span>${p.section}-${p.numero}</span>
          </span>
        `).join('');
      }
    }

    // Calcul de la surface cumulée
    if (totalBox && totalVal) {
      const sum = this.savedCadastreParcels.reduce((acc, p) => acc + (Number(p.contenance) || 0), 0);
      if (sum > 0) {
        if (sum >= 10000) {
          const ha = (sum / 10000).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
          totalVal.innerHTML = `${sum.toLocaleString('fr-FR')} m² <span class="text-[11px] text-slate-400 font-normal">(${ha} ha)</span>`;
        } else {
          totalVal.textContent = `${sum.toLocaleString('fr-FR')} m²`;
        }
        totalBox.classList.remove('hidden');
      } else {
        totalBox.classList.add('hidden');
      }
    }
  }

  /**
   * Affiche un message temporaire dans le panneau Cadastre
   */
  showCadastreListFeedback(msg, isError = false) {
    const fb = document.getElementById('cadastre-search-feedback');
    if (!fb) return;
    fb.textContent = msg;
    fb.className = isError
      ? 'text-[11px] leading-tight text-rose-400 font-semibold mt-1'
      : 'text-[11px] leading-tight text-emerald-400 font-semibold mt-1';
    fb.classList.remove('hidden');
  }

  /**
   * Génère un horodatage YYYYMMDD_HHMM pour les fichiers exportés
   */
  _getCadastreExportTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
  }

  /**
   * Déclenche le téléchargement d'un Blob côté navigateur
   */
  _downloadCadastreBlob(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  /**
   * Exporte la liste des parcelles sélectionnées au format GeoJSON ré-ouvrable
   */
  exportSavedCadastreGeoJson() {
    if (!this.savedCadastreParcels || this.savedCadastreParcels.length === 0) {
      this.showCadastreListFeedback('⚠️ Aucune parcelle à exporter.', true);
      return;
    }
    const geojson = {
      type: 'FeatureCollection',
      metadata: {
        app: 'Map & Rando',
        type: 'cadastre-parcels',
        exportedAt: new Date().toISOString(),
        count: this.savedCadastreParcels.length
      },
      features: this.savedCadastreParcels.map(p => ({
        type: 'Feature',
        geometry: p.geometry || null,
        properties: {
          idu: p.idu || '',
          nom_com: p.nom_com || '',
          code_dep: p.code_dep || '',
          code_insee: p.code_insee || '',
          section: p.section || '',
          numero: p.numero || '',
          contenance: p.contenance != null ? Number(p.contenance) : null,
          feuille: p.feuille || null,
          color: p.color || '#f97316',
          visible: p.visible !== false
        }
      }))
    };
    const filename = `parcelles_cadastre_${this._getCadastreExportTimestamp()}.geojson`;
    this._downloadCadastreBlob(JSON.stringify(geojson, null, 2), 'application/geo+json;charset=utf-8', filename);
    this.showCadastreListFeedback(`💾 ${this.savedCadastreParcels.length} parcelle(s) exportée(s) (${filename}).`);
  }

  /**
   * Exporte le tableau des parcelles et surfaces au format CSV (compatible Excel FR)
   */
  exportSavedCadastreCsv() {
    if (!this.savedCadastreParcels || this.savedCadastreParcels.length === 0) {
      this.showCadastreListFeedback('⚠️ Aucune parcelle à exporter en CSV.', true);
      return;
    }
    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = ['Commune', 'Code INSEE', 'Section', 'Numéro', 'IDU', 'Feuille', 'Surface (m²)', 'Surface (ha)', 'Couleur', 'Visible'];
    const rows = [headers.join(';')];
    let totalM2 = 0;

    this.savedCadastreParcels.forEach(p => {
      const m2 = p.contenance != null ? Number(p.contenance) : 0;
      totalM2 += m2;
      const ha = m2 > 0 ? (m2 / 10000).toFixed(4).replace('.', ',') : '';
      rows.push([
        esc(p.nom_com || ''),
        esc(p.code_insee || ''),
        esc(p.section || ''),
        esc(p.numero || ''),
        esc(p.idu || ''),
        esc(p.feuille || ''),
        m2 > 0 ? m2 : '',
        ha,
        esc(p.color || '#f97316'),
        p.visible !== false ? 'Oui' : 'Non'
      ].join(';'));
    });

    const totalHa = (totalM2 / 10000).toFixed(4).replace('.', ',');
    rows.push(['TOTAL', '', '', '', `${this.savedCadastreParcels.length} parcelle(s)`, '', totalM2, totalHa, '', ''].join(';'));

    const filename = `parcelles_cadastre_${this._getCadastreExportTimestamp()}.csv`;
    this._downloadCadastreBlob('\uFEFF' + rows.join('\r\n'), 'text/csv;charset=utf-8', filename);
    this.showCadastreListFeedback(`📊 Tableau CSV exporté (${filename}).`);
  }

  /**
   * Ouvre le sélecteur de fichier pour ré-importer une liste de parcelles
   */
  triggerCadastreImport() {
    const input = document.getElementById('cadastre-import-file-input');
    if (!input) return;
    input.value = '';
    input.click();
  }

  /**
   * Normalise une entrée GeoJSON Feature ou objet parcelle brut vers le format interne
   */
  _normalizeImportedParcel(item, fallbackIdx) {
    if (!item || typeof item !== 'object') return null;
    const isFeature = item.type === 'Feature' && item.properties;
    const props = isFeature ? item.properties : item;
    const geometry = isFeature ? item.geometry : item.geometry;
    if (!geometry || !geometry.type || !geometry.coordinates) return null;

    const palette = MapManager.CADASTRE_PALETTE || ['#f97316'];
    const section = String(props.section || '—').trim();
    const numero = String(props.numero || '—').trim();
    const codeInsee = String(props.code_insee || '').trim();
    const idu = String(props.idu || `${codeInsee}${section}${numero}` || `IMP-${fallbackIdx}`).trim();

    return {
      idu,
      nom_com: String(props.nom_com || props.commune || 'Commune inconnue'),
      code_dep: String(props.code_dep || (codeInsee ? codeInsee.slice(0, 2) : '')),
      code_insee: codeInsee,
      section,
      numero,
      contenance: props.contenance != null && !isNaN(Number(props.contenance)) ? Number(props.contenance) : null,
      feuille: props.feuille || null,
      color: props.color || palette[fallbackIdx % palette.length],
      visible: props.visible !== false,
      geometry
    };
  }

  /**
   * Traite le fichier .geojson / .json sélectionné pour ré-afficher les parcelles
   */
  async handleCadastreImportFile(event) {
    const file = event?.target?.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const rawItems = Array.isArray(parsed)
        ? parsed
        : (parsed && parsed.type === 'FeatureCollection' && Array.isArray(parsed.features) ? parsed.features : null);

      if (!rawItems) {
        this.showCadastreListFeedback('⚠️ Format invalide : utilisez un fichier .geojson ou .json exporté.', true);
        return;
      }

      const normalized = rawItems
        .map((it, i) => this._normalizeImportedParcel(it, i))
        .filter(Boolean);

      if (normalized.length === 0) {
        this.showCadastreListFeedback('⚠️ Aucune parcelle avec géométrie valide trouvée dans ce fichier.', true);
        return;
      }

      if (this.savedCadastreParcels.length > 0) {
        this._pendingCadastreImport = normalized;
        const choiceBox = document.getElementById('cadastre-import-choice');
        const choiceText = document.getElementById('cadastre-import-choice-text');
        if (choiceText) {
          choiceText.textContent = `${normalized.length} parcelle(s) dans « ${file.name} ». Que faire avec la liste actuelle ?`;
        }
        if (choiceBox) choiceBox.classList.remove('hidden');
      } else {
        this._commitCadastreImport(normalized, 'replace');
      }
    } catch (err) {
      console.warn('Erreur import parcelles:', err);
      this.showCadastreListFeedback('⚠️ Impossible de lire ce fichier de parcelles.', true);
    }
  }

  /**
   * Applique le choix utilisateur (Remplacer / Fusionner / Annuler) lors d'un import
   */
  applyPendingCadastreImport(mode) {
    const choiceBox = document.getElementById('cadastre-import-choice');
    if (choiceBox) choiceBox.classList.add('hidden');

    const pending = this._pendingCadastreImport;
    this._pendingCadastreImport = null;
    if (!pending || mode === 'cancel') return;

    this._commitCadastreImport(pending, mode);
  }

  /**
   * Enregistre, affiche sur la carte et cadre la vue sur les parcelles importées
   */
  _commitCadastreImport(importedParcels, mode) {
    let nextList = mode === 'merge' ? [...this.savedCadastreParcels] : [];
    const seen = new Set(nextList.map(p => p.idu));
    let addedCount = 0;

    for (const p of importedParcels) {
      if (nextList.length >= 50) break;
      if (mode === 'merge' && seen.has(p.idu)) continue;
      seen.add(p.idu);
      nextList.push(p);
      addedCount++;
    }

    this.savedCadastreParcels = nextList.slice(0, 50);
    this.saveSavedCadastreParcels();

    // S'assurer que la couche Cadastre est active pour que les polygones soient visibles
    if (this.map && this.cadastreLayer && !this.map.hasLayer(this.cadastreLayer)) {
      this.cadastreLayer.addTo(this.map);
    }

    this.renderSavedParcels();
    this.updateSavedParcelsUi();

    // Centrer la carte sur l'ensemble des parcelles visibles importées
    if (this.map && this.savedParcelsLayerGroup) {
      try {
        const layers = this.savedParcelsLayerGroup.getLayers();
        if (layers.length > 0) {
          const group = L.featureGroup(layers);
          const bounds = group.getBounds();
          if (bounds.isValid()) {
            this.map.fitBounds(bounds, { padding: [50, 50], maxZoom: 18 });
          }
        }
      } catch (e) {
        console.warn('Cadastre fitBounds import error:', e);
      }
    }

    const cappedMsg = importedParcels.length > 50 ? ' (plafonné à 50 max)' : '';
    const msg = mode === 'merge'
      ? `📂 ${addedCount} parcelle(s) ajoutée(s) à votre liste${cappedMsg}.`
      : `📂 ${this.savedCadastreParcels.length} parcelle(s) ré-affichée(s) sur la carte${cappedMsg}.`;
    this.showCadastreListFeedback(msg);
  }



  /**

   * Planifie la mise a jour des limites des feuilles papier

   */

  schedulePaperSheetBoundsUpdate() {

    if (!this.map || !this.map.hasLayer(this.paperSheetLayer) || this.currentBaseLayer !== 'igntop25') return;

    if (this._sheetsTimeout) {

      clearTimeout(this._sheetsTimeout);

    }

    this._sheetsTimeout = setTimeout(() => {

      this.renderPaperSheetBounds();

    }, 350);

  }



  /**

   * Rendu visuel adaptatif des limites de la carte papier TOP 25 pour toute la France

   * - Fonctionne a tous les niveaux de zoom (zoom 3 a 19)

   * - Epaisseur adaptee selon le niveau de zoom

   * - Le cartouche texte est masque des lors qu il depasse la largeur de la feuille sur l ecran

   */

  renderPaperSheetBounds() {

    if (!this.map || !this.paperSheetLayer) return;

    // Le quadrillage carte IGN ne doit apparaître que lorsqu'on est en affichage IGN TOP 25

    if (this.currentBaseLayer !== 'igntop25') {

      this.paperSheetLayer.clearLayers();

      return;

    }

    if (!this.map.hasLayer(this.paperSheetLayer)) return;



    const allSheets = window.IGN_TOP25_SHEETS;

    if (!Array.isArray(allSheets) || allSheets.length === 0) {

      return;

    }



    const bounds = this.map.getBounds();

    const minLat = bounds.getSouth();

    const minLon = bounds.getWest();

    const maxLat = bounds.getNorth();

    const maxLon = bounds.getEast();



    const zoom = this.map.getZoom();



    // 1. Calcul de l'epaisseur adaptee selon le niveau de zoom

    let outerWeight, innerWeight, showInnerDashed;

    if (zoom >= 13) {

      outerWeight = 14;

      innerWeight = 2;

      showInnerDashed = true;

    } else if (zoom >= 11) {

      outerWeight = 9;

      innerWeight = 1.5;

      showInnerDashed = true;

    } else if (zoom >= 9) {

      outerWeight = 5;

      innerWeight = 1;

      showInnerDashed = true;

    } else if (zoom >= 7) {

      outerWeight = 2.5;

      innerWeight = 0;

      showInnerDashed = false;

    } else { // zoom <= 6 (France entiere)

      outerWeight = 1.2;

      innerWeight = 0;

      showInnerDashed = false;

    }



    this.paperSheetLayer.clearLayers();



    // 2. Parcourir toutes les feuilles visibles dans la zone BBOX

    for (let i = 0; i < allSheets.length; i++) {

      const s = allSheets[i];

      const sb = s.b; // [minLat, minLon, maxLat, maxLon]



      // Test d'intersection rapide

      if (sb[2] < minLat || sb[0] > maxLat || sb[3] < minLon || sb[1] > maxLon) {

        continue;

      }



      const sheetBounds = [[sb[0], sb[1]], [sb[2], sb[3]]];



      // A. Bande translucide adaptee (interactive: false pour ne jamais bloquer les clics sur la carte)

      const outerBand = L.rectangle(sheetBounds, {

        color: '#0284c7',

        weight: outerWeight,

        opacity: zoom >= 8 ? 0.35 : 0.55,

        fill: true,

        fillColor: '#0284c7',

        fillOpacity: zoom >= 10 ? 0.025 : 0.001,

        interactive: false

      });



      // B. Trait interieur en pointilles (si zoom suffisant)

      if (showInnerDashed) {

        const innerBorder = L.rectangle(sheetBounds, {

          color: '#0369a1',

          weight: innerWeight,

          opacity: 0.85,

          dashArray: '8, 6',

          fill: false,

          interactive: false

        });

        this.paperSheetLayer.addLayer(innerBorder);

      }



      // C. Verification de la largeur du cartouche texte vs largeur de la feuille sur l'ecran

      const pTopLeft = this.map.latLngToContainerPoint([sb[2], sb[1]]);

      const pTopRight = this.map.latLngToContainerPoint([sb[2], sb[3]]);

      const sheetWidthPx = Math.abs(pTopRight.x - pTopLeft.x);



      // Largeur requise estimee pour le cartouche texte (ref commerciale + titre + annee)

      const labelText = `${getSheetCommercialLabel(s.n, s.t)} Éd. ${s.a}`;

      const labelEstimatedWidth = Math.max(160, labelText.length * 7.5 + 44);



      // REGLE STRICTE DEMANDEE : "la mention de la carte ne sera plus affichée dès lors que le cartouche texte correspondant dépasse la largeur de la carte"

      // Ne tracer le badge que si :

      // 1. Le cartouche ne depasse pas la largeur de la feuille (avec marge de securite de 20px)

      // 2. Le point d'ancrage est visible a l'ecran sans chevaucher les bordures d'ecran ni la barre d'attribution du bas

      if (labelEstimatedWidth + 20 <= sheetWidthPx) {

        const topLat = sb[2];

        const centerLon = (sb[1] + sb[3]) / 2;

        const pMarker = this.map.latLngToContainerPoint([topLat, centerLon]);

        const mapSize = this.map.getSize();



        // Evite tout depassement d'ecran ou chevauchement avec la barre basse d'attribution / HUD

        if (pMarker.y >= 20 && pMarker.y <= mapSize.y - 48 &&

            pMarker.x >= (labelEstimatedWidth / 2) && pMarker.x <= mapSize.x - (labelEstimatedWidth / 2)) {

          const labelHtml = `

            <div class="paper-sheet-badge-label" title="Feuille IGN : ${getSheetCommercialLabel(s.n, s.t)}\nÉdition papier : ${s.a}\nCliquer pour recadrer toute la feuille">

              <span class="mr-1">📄</span>

              <strong>${getSheetCommercialLabel(s.n, s.t)}</strong>

              <span class="ml-1 px-1 py-0.5 rounded bg-sky-100 text-sky-800 font-mono text-[9px] font-bold">Éd. ${s.a}</span>

            </div>

          `;



          const sheetMarker = L.marker([topLat, centerLon], {

            icon: L.divIcon({

              className: 'paper-sheet-label-container',

              html: labelHtml,

              iconSize: [labelEstimatedWidth, 26],

              iconAnchor: [labelEstimatedWidth / 2, 13]

            }),

            interactive: true

          });



          const fitSheet = () => {

            this.map.fitBounds(sheetBounds, { padding: [30, 30], maxZoom: 14 });

          };

          sheetMarker.on('click', fitSheet);

          this.paperSheetLayer.addLayer(sheetMarker);

        }

      }



      // Recadrage uniquement via le badge central si non en mode mesure

      const fitSheet = () => {

        if (this.bearingMeasurementActive || this.measurePathActive || this.areaSelectionActive) return;

        this.map.fitBounds(sheetBounds, { padding: [30, 30], maxZoom: 14 });

      };



      // Infobulle complete toujours disponible au survol meme si le badge texte est masque

      const tooltipText = `<b>Feuille IGN : ${getSheetCommercialLabel(s.n, s.t)}</b><br>Édition papier : <b>${s.a}</b><br><i>Cliquez pour recadrer toute la feuille</i>`;

      outerBand.bindTooltip(tooltipText, { sticky: true, opacity: 0.95 });



      this.paperSheetLayer.addLayer(outerBand);

    }

  }



  /**

   * Planifie la mise a jour de la date d'edition de la carte papier IGN

   */

  scheduleIgnPaperDateUpdate() {

    if (this.currentBaseLayer !== 'igntop25' || !this.map) return;

    if (this._ignSheetTimeout) {

      clearTimeout(this._ignSheetTimeout);

    }

    this._ignSheetTimeout = setTimeout(() => {

      this.updateIgnPaperDate();

    }, 350);

  }



  /**

   * Met a jour dynamiquement la date de la feuille papier dans le cartouche Leaflet

   */

  async updateIgnPaperDate() {

    if (this.currentBaseLayer !== 'igntop25' || !this.map) return;

    const center = this.map.getCenter();

    if (!center || !this.isInsideFrance(center.lat, center.lng)) return;



    const lat = center.lat;

    const lon = center.lng;



    // 1. Recherche instantanee dans les 1861 feuilles de France

    let annee = '2020';

    let titre = 'TOULON (087_088)';

    let fullTooltip = `Édition papier : ${annee}`;



    if (window.IGN_TOP25_SHEETS && Array.isArray(window.IGN_TOP25_SHEETS)) {

      const match = window.IGN_TOP25_SHEETS.find(s =>

        lat >= s.b[0] && lat <= s.b[2] && lon >= s.b[1] && lon <= s.b[3]

      );

      if (match) {

        annee = match.a;

        titre = match.t ? getSheetCommercialLabel(match.n, match.t) : match.n;

        fullTooltip = `Feuille IGN : ${titre} • Édition papier : ${annee}`;

      }

    }



    // 2. Mettre a jour immediatement le badge dans le cartouche DOM

    const badgeEl = document.getElementById('ign-paper-date-badge');

    if (badgeEl) {

      badgeEl.textContent = `Édition papier : ${annee}`;

      badgeEl.setAttribute('title', `${fullTooltip} • Cliquer pour afficher/masquer les limites papier`);

    }



    const newAttr = `&copy; IGN France - Carte TOPO 25 (SCAN 25® • <span id="ign-paper-date-badge" class="font-bold text-slate-700 hover:text-sky-600 cursor-pointer" onclick="window.MapManagerInstance && window.MapManagerInstance.togglePaperSheetBounds()" title="${fullTooltip} • Cliquer pour afficher/masquer les limites papier">Édition papier : ${annee}</span>)`;



    const top25Layer = this.ignTop25Layer || (this.baseLayers && Object.entries(this.baseLayers).find(([k]) => k.includes('TOP 25') || k.includes('top25'))?.[1]);

    if (top25Layer) {

      top25Layer.options.attribution = newAttr;

    }

    this._currentIgnAttribution = newAttr;

    // Actualiser le cartouche Leaflet uniquement si le fond actif est bien IGN TOP 25
    if (this.currentBaseLayer === 'igntop25') {

      this.syncAttribution();

    }



    // 3. Enrichir via le flux WFS en arriere-plan pour obtenir les dates precises de Scan HD et sentiers

    const cacheKey = `${lat.toFixed(2)},${lon.toFixed(2)}`;

    let info = this._ignSheetCache ? this._ignSheetCache.get(cacheKey) : null;

    if (!info) {

      info = await this.fetchIgnSheetInfo(lat, lon);

      if (info && this._ignSheetCache) {

        this._ignSheetCache.set(cacheKey, info);

      }

    }

    if (info && (info.dateScan || info.dateMajThematique)) {

      const scanYear = info.dateScan ? String(info.dateScan).slice(0, 4) : '';

      const majYear = info.dateMajThematique ? String(info.dateMajThematique).slice(0, 4) : '';

      let enrichedParts = [`Feuille IGN : ${titre}`, `Édition papier : ${annee}`];

      if (scanYear) enrichedParts.push(`Scan HD : ${scanYear}`);

      if (majYear) enrichedParts.push(`Sentiers : ${majYear}`);

      const enrichedTooltip = enrichedParts.join(' • ');

      if (badgeEl) {

        badgeEl.setAttribute('title', `${enrichedTooltip} • Cliquer pour afficher/masquer les limites papier`);

      }

    }

  }



  /**

   * Interroge l'API WFS IGN graphe_scan25 pour obtenir la date et le titre de la feuille papier

   */

  /**
   * Synchronise strictement la barre d'attribution Leaflet avec les couches réellement actives sur la carte.
   * Élimine radicalement tout résidu ou texte fantôme (ex: mention TOP 25 persistant sur un fond Esri, OSM ou Swisstopo).
   */
  syncAttribution() {
    if (!this.map || !this.map.attributionControl) return;

    const ctrl = this.map.attributionControl;

    // 1. Réinitialiser complètement le registre interne Leaflet des attributions
    ctrl._attributions = {};

    // 2. Parcourir toutes les couches actuellement actives et affichées sur la carte
    this.map.eachLayer((layer) => {
      if (layer && typeof layer.getAttribution === 'function') {
        const attr = layer.getAttribution();
        if (attr) {
          ctrl.addAttribution(attr);
        }
      }
    });

    // 3. Forcer la mise à jour visuelle du conteneur DOM Leaflet
    if (typeof ctrl._update === 'function') {
      ctrl._update();
    }
  }

  async fetchIgnSheetInfo(lat, lon) {

    try {

      const delta = 0.01;

      const url = `https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAME=GEOGRAPHICALGRIDSYSTEMS.MAPS.SCAN25.GRAPHE-MOSAIQUAGE:graphe_scan25&BBOX=${lat - delta},${lon - delta},${lat + delta},${lon + delta},urn:ogc:def:crs:EPSG::4326&OUTPUTFORMAT=application/json`;

      const resp = await fetch(url);

      if (!resp.ok) return null;

      const data = await resp.json();

      if (data && data.features && data.features.length > 0) {

        const props = data.features[0].properties;

        return {

          titre: props.titre,

          numero: props.numero,

          anneeEdition: props.annee_edition,

          dateScan: props.date_int_scan,

          dateMajThematique: props.date_int_a || props.thema_a,

          numDep: props.num_dep

        };

      }

    } catch (e) {

      console.warn('Erreur lecture feuille IGN:', e);

    }

    return null;

  }



  /**

   * Planifie la récupération du nom de la commune avec temporisation

   */

  /**
   * Test point-in-ring (ray casting) sur coordonnées GeoJSON [lon, lat]
   */
  static _pointInRing(lon, lat, ring) {
    if (!Array.isArray(ring) || ring.length < 3) return false;
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      if (((yi > lat) !== (yj > lat)) && (lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  }

  /**
   * Test point-in-polygon avec prise en compte des enclaves (trous GeoJSON)
   */
  static _pointInPolygonCoords(lon, lat, polyRings) {
    if (!Array.isArray(polyRings) || polyRings.length === 0) return false;
    if (!MapManager._pointInRing(lon, lat, polyRings[0])) return false;
    for (let h = 1; h < polyRings.length; h++) {
      if (MapManager._pointInRing(lon, lat, polyRings[h])) return false;
    }
    return true;
  }

  /**
   * Vérifie si (lat, lon) se trouve exactement dans un contour GeoJSON Polygon ou MultiPolygon
   */
  static isPointInGeoJsonContour(lat, lon, contour) {
    if (!contour || !Array.isArray(contour.coordinates)) return false;
    if (contour.type === 'Polygon') {
      return MapManager._pointInPolygonCoords(lon, lat, contour.coordinates);
    }
    if (contour.type === 'MultiPolygon') {
      for (let i = 0; i < contour.coordinates.length; i++) {
        if (MapManager._pointInPolygonCoords(lon, lat, contour.coordinates[i])) return true;
      }
      return false;
    }
    return false;
  }

  /**
   * Recherche exacte dans le cache des contours communaux (pré-filtre bbox puis test polygonal réel)
   */
  findCachedCity(lat, lon) {
    if (!this._spatialCityBboxes || this._spatialCityBboxes.length === 0) return null;
    for (let i = this._spatialCityBboxes.length - 1; i >= 0; i--) {
      const entry = this._spatialCityBboxes[i];
      if (!entry || !entry.contour) continue;
      if (lat >= entry.minLat && lat <= entry.maxLat && lon >= entry.minLon && lon <= entry.maxLon) {
        if (MapManager.isPointInGeoJsonContour(lat, lon, entry.contour)) {
          return entry;
        }
      }
    }
    return null;
  }

  /**
   * Enregistre une commune et son contour GeoJSON exact dans le cache spatial (jamais en bbox seule)
   */
  _cacheCommuneFromApiItem(item) {
    if (!item || !item.nom || !item.contour || !Array.isArray(item.contour.coordinates)) return null;
    const geom = item.contour;
    const polys = geom.type === 'Polygon'
      ? [geom.coordinates]
      : (geom.type === 'MultiPolygon' ? geom.coordinates : null);
    if (!polys || polys.length === 0) return null;

    let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
    let hasPoint = false;
    for (let i = 0; i < polys.length; i++) {
      const outerRing = polys[i] && polys[i][0];
      if (!Array.isArray(outerRing)) continue;
      for (let k = 0; k < outerRing.length; k++) {
        const pt = outerRing[k];
        if (!Array.isArray(pt) || pt.length < 2) continue;
        hasPoint = true;
        if (pt[0] < minLon) minLon = pt[0];
        if (pt[0] > maxLon) maxLon = pt[0];
        if (pt[1] < minLat) minLat = pt[1];
        if (pt[1] > maxLat) maxLat = pt[1];
      }
    }
    if (!hasPoint) return null;

    const cityStr = `${item.nom}${item.codeDepartement ? ` (${item.codeDepartement})` : ''}`;
    const newEntry = { name: cityStr, minLat, maxLat, minLon, maxLon, contour: geom };

    if (!this._spatialCityBboxes) this._spatialCityBboxes = [];
    const existingIdx = this._spatialCityBboxes.findIndex(b => b.name === cityStr);
    if (existingIdx !== -1) {
      this._spatialCityBboxes.splice(existingIdx, 1);
    }
    while (this._spatialCityBboxes.length >= 150) {
      this._spatialCityBboxes.shift();
    }
    this._spatialCityBboxes.push(newEntry);
    return newEntry;
  }

  /**
   * Planifie la récupération du nom de la commune avec cache spatial par contour polygonal exact (0 ms)
   */
  scheduleCityFetch(lat, lon) {
    // 1. Vérification spatiale exacte dans le cache des contours communaux (0 ms)
    const hit = this.findCachedCity(lat, lon);
    if (hit) {
      if (this._cityTimeout) {
        clearTimeout(this._cityTimeout);
        this._cityTimeout = null;
      }
      this._currentCommuneBbox = hit;
      this._applyCityResult(hit.name);
      return;
    }

    // 2. Si le curseur a quitté le polygone exact de la commune précédente,
    // effacer immédiatement pour ne pas laisser affichée l'ancienne commune pendant le voyage
    if (this._currentCommuneBbox) {
      const cur = this._currentCommuneBbox;
      const inCurrent = cur.contour &&
        lat >= cur.minLat && lat <= cur.maxLat &&
        lon >= cur.minLon && lon <= cur.maxLon &&
        MapManager.isPointInGeoJsonContour(lat, lon, cur.contour);
      if (!inCurrent) {
        this._currentCommuneBbox = null;
        this._applyCityResult('');
      }
    }

    // 3. Cadencement anti-famine : pendant le mouvement continu, interroger toutes les 120 ms
    const now = performance.now();
    if (!this._lastCityFetchTs || (now - this._lastCityFetchTs) >= 120) {
      if (this._cityTimeout) {
        clearTimeout(this._cityTimeout);
        this._cityTimeout = null;
      }
      this._lastCityFetchTs = now;
      this.fetchCity(lat, lon);
      return;
    }

    // 4. Temporisation courte (50 ms) dès que le curseur s'arrête ou ralentit
    if (this._cityTimeout) {
      clearTimeout(this._cityTimeout);
    }
    this._cityTimeout = setTimeout(() => {
      this._cityTimeout = null;
      this._lastCityFetchTs = performance.now();
      this.fetchCity(lat, lon);
    }, 50);
  }

  /**
   * Récupère le nom et le contour polygonal exact de la commune (geo.api.gouv.fr)
   */
  async fetchCity(lat, lon) {
    if (this._cityAbortCtrl) {
      this._cityAbortCtrl.abort();
    }
    this._cityAbortCtrl = new AbortController();

    try {
      let cityStr = '';
      if (this.isInsideFrance(lat, lon)) {
        const url = `https://geo.api.gouv.fr/communes?lat=${lat}&lon=${lon}&fields=nom,code,codeDepartement,contour`;
        const resp = await fetch(url, {
          signal: this._cityAbortCtrl.signal,
          headers: { 'Accept': 'application/json' }
        });
        if (resp.ok) {
          const data = await resp.json();
          if (Array.isArray(data) && data.length > 0 && data[0].nom) {
            const item = data[0];
            cityStr = `${item.nom}${item.codeDepartement ? ` (${item.codeDepartement})` : ''}`;

            const cached = this._cacheCommuneFromApiItem(item);
            this._currentCommuneBbox = cached || null;
          } else {
            this._currentCommuneBbox = null;
          }
        }
      }

      this._applyCityResult(cityStr);
    } catch (e) {
      if (e.name === 'AbortError') return;
      this._applyCityResult('');
    }
  }



  /**

   * Met à jour l'étiquette de la commune dans le bandeau inférieur

   */

  _applyCityResult(cityStr) {

    this.currentCity = cityStr || '';

    const cityEl = document.getElementById('map-hud-city');

    const valEl = document.getElementById('map-hud-city-val');

    if (!cityEl || !valEl) return;



    cityEl.classList.remove('sm:flex');

    if (cityStr) {

      valEl.textContent = cityStr;

      cityEl.classList.remove('hidden');

      cityEl.classList.add('flex');

      cityEl.style.display = '';

    } else {

      valEl.textContent = '';

      cityEl.classList.add('hidden');

      cityEl.classList.remove('flex');

      cityEl.style.display = 'none';

    }

  }



  /**

   * Bascule le mode mesure de cap

   */

  toggleBearingMeasurement() {

    if (this._lastBearingToggle && Date.now() - this._lastBearingToggle < 250) return;

    this._lastBearingToggle = Date.now();

    if (this.bearingMeasurementActive) {

      this.cancelBearingMeasurement();

    } else {

      this.startBearingMeasurement();

    }

  }



  /* =========================================================================

   * MODULE VISUALISEUR MULTI-TRACES GPX (JUSQU'À 3 TRACES + COULEURS AU CLIC)

   * ========================================================================= */

    findClosestTrackPoint(latlng, points, hike = null) {
    if (!latlng || !points || points.length === 0) return null;
    const lat = latlng.lat;
    const lng = latlng.lng !== undefined ? latlng.lng : latlng.lon;
    if (points.length === 1) return { point: points[0], dist: points[0].dist || 0, index: 0 };

    let bestDistSq = Infinity;
    let bestPoint = points[0];
    let bestDistAlongTrack = points[0].dist || 0;
    let bestIndex = 0;

    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const p1Lon = p1.lon !== undefined ? p1.lon : p1.lng;
      const p2Lon = p2.lon !== undefined ? p2.lon : p2.lng;
      const dx = p2Lon - p1Lon;
      const dy = p2.lat - p1.lat;
      const lenSq = dx * dx + dy * dy;
      let t = 0;
      if (lenSq > 0) {
        t = ((lng - p1Lon) * dx + (lat - p1.lat) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
      }
      const projLon = p1Lon + t * dx;
      const projLat = p1.lat + t * dy;
      const distSq = (projLat - lat) ** 2 + (projLon - lng) ** 2;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestIndex = i;
        const p1Ele = p1.ele != null ? p1.ele : 0;
        const p2Ele = p2.ele != null ? p2.ele : p1Ele;
        const p1Dist = p1.dist != null ? p1.dist : (hike && hike.distanceKm ? (i / (points.length - 1)) * hike.distanceKm : 0);
        const p2Dist = p2.dist != null ? p2.dist : (hike && hike.distanceKm ? ((i + 1) / (points.length - 1)) * hike.distanceKm : p1Dist);
        bestPoint = {
          lat: projLat,
          lon: projLon,
          ele: Math.round(p1Ele + t * (p2Ele - p1Ele)),
          dist: Math.round((p1Dist + t * (p2Dist - p1Dist)) * 100) / 100
        };
        bestDistAlongTrack = bestPoint.dist;
      }
    }
    return { point: bestPoint, dist: bestDistAlongTrack, index: bestIndex };
  }

  loadStandaloneGpxContent(xmlString, fileName = 'parcours.gpx') {
    const parser = (typeof GPXParser !== 'undefined') ? GPXParser : ((typeof GpxParser !== 'undefined') ? GpxParser : null);
    if (parser) {
      try {
        const parsed = parser.parse(xmlString, fileName);
        if (parsed) {
          this.displayStandaloneGpxTrack(parsed, fileName);
        }
      } catch (err) {
        console.error("Erreur parsing GPX :", err);
      }
    }
  }

displayStandaloneGpxTrack(gpxData, fileName, preferredColor = null) {

    if (!this.map || !gpxData) return;



    if (!this.standaloneTracks) {

      this.standaloneTracks = [];

    }

    // Couleurs vives et contrastées (optimisées pour fond TOP 25 et IGN)

    const DEFAULT_COLORS = ['#ff0033', '#0066ff', '#00d655']; // Rouge néon, Bleu roi électrique, Vert lime éclatant

    const PALETTE = ['#ff0033', '#0066ff', '#00d655', '#ff6a00', '#a020f0', '#00d4ff', '#0f172a'];



    // Récupérer les points GPS

    let pts = gpxData.points || [];

    if (pts.length === 0 && gpxData.tracks) {

      gpxData.tracks.forEach(track => {

        track.segments.forEach(seg => {

          seg.points.forEach(p => pts.push(p));

        });

      });

    }

    if (pts.length === 0) return;



    // Limite max : 3 traces. Si déjà 3, retirer la plus ancienne

    if (this.standaloneTracks.length >= 3) {

      const removed = this.standaloneTracks.shift();

      if (removed && removed.layer && this.map.hasLayer(removed.layer)) {

        this.map.removeLayer(removed.layer);

      }

    }



    const trackIndex = this.standaloneTracks.length;

    const assignedColor = preferredColor || DEFAULT_COLORS[trackIndex % DEFAULT_COLORS.length];



    const latlngs = pts.map(p => [p.lat, p.lon]);



    // Créer les volets (panes) dédiés pour séparer les halos blancs sous-jacents des tracés colorés
    if (this.map && !this.map.getPane('gpxBorderPane')) {
      const p = this.map.createPane('gpxBorderPane');
      p.style.zIndex = '410';
    }
    if (this.map && !this.map.getPane('gpxPolylinePane')) {
      const p = this.map.createPane('gpxPolylinePane');
      p.style.zIndex = '420';
    }

    // Halo blanc sous-jacent ultra-large et opaque (14px) pour détacher nettement la trace des fonds très denses (IGN TOP 25)
    const borderPolyline = L.polyline(latlngs, {
      pane: 'gpxBorderPane',
      color: '#ffffff',
      weight: 14,
      opacity: 1.0,
      lineCap: 'round',
      lineJoin: 'round',
      offset: 0
    });

    // Tracé principal élargi (7px) en couleur néon éclatante
    const polyline = L.polyline(latlngs, {
      pane: 'gpxPolylinePane',
      color: assignedColor,
      weight: 7,
      opacity: 1.0,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: true,
      offset: 0
    });

    // Hitbox invisible très large (24px) pour capter le survol confortablement
    const hitboxPolyline = L.polyline(latlngs, {
      pane: 'gpxPolylinePane',
      color: '#000000',
      weight: 24,
      opacity: 0.001,
      lineCap: 'round',
      lineJoin: 'round',
      interactive: true,
      offset: 0
    });

    const startPt = latlngs[0];
    const endPt = latlngs[latlngs.length - 1];

    const startMarker = L.circleMarker(startPt, {
      radius: 8.5,
      fillColor: assignedColor,
      color: '#ffffff',
      weight: 3,
      fillOpacity: 1
    }).bindTooltip('<b>Départ : ' + (gpxData.name || fileName || 'Trace') + '</b>');

    const endMarker = L.circleMarker(endPt, {
      radius: 8.5,
      fillColor: '#0f172a',
      color: '#ffffff',
      weight: 3,
      fillOpacity: 1
    }).bindTooltip('<b>Arrivée : ' + (gpxData.name || fileName || 'Trace') + '</b>');

    const trackLayer = L.featureGroup([borderPolyline, polyline, hitboxPolyline, startMarker, endMarker]);

    // Affichage des points d'intérêt / waypoints (POIs) si présents dans le fichier GPX
    const waypointMarkers = [];
    if (gpxData.waypoints && Array.isArray(gpxData.waypoints) && gpxData.waypoints.length > 0) {
      gpxData.waypoints.forEach(wp => {
        const wptName = wp.name || 'Point d\'intérêt';
        const wptDesc = wp.desc || '';
        const coordsText = `${wp.lat.toFixed(5)}°, ${wp.lon.toFixed(5)}°${(wp.ele != null && !isNaN(wp.ele)) ? ` • ${Math.round(wp.ele)} m` : ''}`;
        const wptMarker = L.marker([wp.lat, wp.lon], {
          icon: L.divIcon({
            className: 'standalone-wpt-pin',
            html: `
              <div style="position:relative; width:26px; height:26px;">
                <div style="background:${assignedColor}; color:white; width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; border:2px solid white; box-shadow:0 3px 8px rgba(0,0,0,0.45);">
                  📍
                </div>
                <div class="standalone-wpt-label wp-poi-badge" style="position:absolute; left:29px; top:1px; white-space:nowrap; background:rgba(15,23,42,0.92); color:#f8fafc; font-size:11px; font-weight:800; padding:2px 7px; border-radius:6px; border:1px solid ${assignedColor}; box-shadow:0 2px 6px rgba(0,0,0,0.35); pointer-events:none; max-width:240px; overflow:hidden; text-overflow:ellipsis;">
                  <span class="wpt-badge-name">${wptName}</span>
                  <span class="wpt-badge-coords text-[9.5px] text-emerald-300 font-mono font-bold block mt-0.5" style="${this.showWaypointCoords ? 'display:block;' : 'display:none;'}">
                    📍 ${coordsText}
                  </span>
                </div>
              </div>
            `,
            iconSize: [26, 26],
            iconAnchor: [13, 13]
          })
        }).bindPopup(`
          <div style="font-family:sans-serif; text-align:left; min-width:140px; padding:3px;">
            <div style="font-weight:900; color:${assignedColor}; font-size:13px; margin-bottom:2px;">📍 ${wptName}</div>
            ${wptDesc ? `<div style="font-size:11px; color:#475569; margin-bottom:4px;">${wptDesc}</div>` : ''}
            <div style="margin-top:4px; padding-top:4px; border-top:1px solid #f1f5f9;">
              <button type="button" title="Cliquer pour copier les coordonnées GPS (${wp.lat.toFixed(5)}, ${wp.lon.toFixed(5)})" style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:2px 6px; font-size:10px; font-family:monospace; color:#334155; cursor:pointer; display:inline-flex; align-items:center; gap:4px;" onclick="window.MapManagerInstance.copyGpsCoords(${wp.lat.toFixed(5)}, ${wp.lon.toFixed(5)}, this)">
                <span>📋</span> <span>${wp.lat.toFixed(5)}°, ${wp.lon.toFixed(5)}°${wp.ele ? ` • ${Math.round(wp.ele)} m` : ''}</span>
              </button>
            </div>
          </div>
        `);
        trackLayer.addLayer(wptMarker);
        waypointMarkers.push(wptMarker);
        if (this.showWaypointNames === false) {
          setTimeout(() => {
            const el = wptMarker.getElement();
            if (el) el.style.display = 'none';
          }, 0);
        }
      });
    }

    this.map.addLayer(trackLayer);

    const trackName = (gpxData.name || fileName || ('Trace ' + (trackIndex + 1))).replace(/\.gpx$/i, '');
    const distVal = (gpxData.distanceKm !== undefined) ? gpxData.distanceKm : ((gpxData.distance !== undefined) ? gpxData.distance : '0');
    const eleVal = (gpxData.elevationGain !== undefined) ? Math.round(gpxData.elevationGain) : 0;

    const trackItem = {
      id: gpxData.id || ('gpx_user_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6)),
      name: trackName,
      distance: String(distVal),
      distanceKm: parseFloat(distVal) || 0,
      elevationGain: eleVal,
      ibp: (gpxData.ibp !== undefined) ? gpxData.ibp : null,
      color: assignedColor,
      points: pts,
      waypoints: (gpxData.waypoints && Array.isArray(gpxData.waypoints)) ? gpxData.waypoints : [],
      waypointMarkers: waypointMarkers,
      startPoint: gpxData.startPoint || { lat: startPt[0], lon: startPt[1] },
      endPoint: gpxData.endPoint || { lat: endPt[0], lon: endPt[1] },
      layer: trackLayer,
      borderPolyline: borderPolyline,
      polyline: polyline,
      hitboxPolyline: hitboxPolyline,
      startMarker: startMarker,
      endMarker: endMarker
    };

    // Calcul systématique des distances cumulées et altitudes pour le profil altimétrique
    if (pts && pts.length > 0 && typeof pts[0].dist === 'undefined') {
      let cumulative = 0;
      pts[0].dist = 0;
      for (let i = 1; i < pts.length; i++) {
        const p1 = pts[i - 1];
        const p2 = pts[i];
        const p1Lon = p1.lon !== undefined ? p1.lon : p1.lng;
        const p2Lon = p2.lon !== undefined ? p2.lon : p2.lng;
        const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
        const dLon = ((p2Lon - p1Lon) * Math.PI) / 180;
        const a = Math.sin(dLat / 2) ** 2 + Math.cos((p1.lat * Math.PI) / 180) * Math.cos((p2.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
        cumulative += 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        p2.dist = Math.round(cumulative * 100) / 100;
      }
      trackItem.distanceKm = Math.round(cumulative * 10) / 10;
    }
    if ((!trackItem.minElevation || !trackItem.maxElevation) && pts && pts.length > 0) {
      let minE = Infinity, maxE = -Infinity;
      pts.forEach(p => {
        if (p.ele != null) {
          if (p.ele < minE) minE = p.ele;
          if (p.ele > maxE) maxE = p.ele;
        }
      });
      if (minE !== Infinity) {
        trackItem.minElevation = Math.round(minE);
        trackItem.maxElevation = Math.round(maxE);
      }
    }

    // Gestion du survol et du clic interactif sur la trace (synchronisation profil altimétrique)
    let standaloneLeaveTimer = null;

    const handleTrackHover = (e) => {
      this._isOverTrackPolyline = true;
      if (standaloneLeaveTimer) {
        clearTimeout(standaloneLeaveTimer);
        standaloneLeaveTimer = null;
      }
      if (window.App) {
        window.App.cancelHoverClear();
        const previewPanel = document.getElementById('hike-preview-panel');
        const isAlreadyShowing = previewPanel && !previewPanel.classList.contains('hidden') &&
          (window.ElevationProfileInstance && window.ElevationProfileInstance.currentHike === trackItem);
        if (!isAlreadyShowing) {
          window.App.showHikePreviewPanel(trackItem);
        }
      }
      if (e && e.latlng) {
        const closest = this.findClosestTrackPoint(e.latlng, pts, trackItem);
        if (closest && closest.point) {
          this.setCursorPosition(closest.point);
          if (window.ElevationProfileInstance) {
            window.ElevationProfileInstance.setCursorDist(closest.dist);
          }
        }
      }
    };

    const handleTrackLeave = () => {
      this._isOverTrackPolyline = false;
      if (standaloneLeaveTimer) clearTimeout(standaloneLeaveTimer);
      standaloneLeaveTimer = setTimeout(() => {
        if (window.App && !window.App.isHikePinned) {
          window.App.scheduleHoverClear(500);
        }
      }, 300);
    };

    const handleTrackClick = (e) => {
      if (window.GpxCreatorEditorInstance && window.GpxCreatorEditorInstance._isAppendTrackMode) return;
      L.DomEvent.stopPropagation(e);
      this._isOverTrackPolyline = true;
      if (standaloneLeaveTimer) {
        clearTimeout(standaloneLeaveTimer);
        standaloneLeaveTimer = null;
      }
      if (polyline && typeof polyline.bringToFront === 'function') {
        polyline.bringToFront();
      }
      if (window.App) {
        window.App.isHikePinned = true;
        window.App.selectedHike = trackItem;
        window.App.cancelHoverClear();
        window.App.showHikePreviewPanel(trackItem);
      }
      if (e && e.latlng) {
        const closest = this.findClosestTrackPoint(e.latlng, pts, trackItem);
        if (closest && closest.point) {
          this.setCursorPosition(closest.point);
          if (window.ElevationProfileInstance) {
            window.ElevationProfileInstance.setCursorDist(closest.dist);
          }
        }
      }
    };

    [polyline, borderPolyline, hitboxPolyline].forEach(lyr => {
      lyr.on('mouseover', handleTrackHover);
      lyr.on('mousemove', handleTrackHover);
      lyr.on('mouseout', handleTrackLeave);
      lyr.on('click', handleTrackClick);
    });

    trackItem.isNewlyLoaded = true;
    this.standaloneTracks.push(trackItem);
    this.standaloneHike = trackItem;
    this.selectedHike = trackItem;

    // Dès le chargement de la trace dans Cartes & Outils : ouvrir immédiatement le profil altimétrique
    if (window.App) {
      window.App.isHikePinned = true;
      window.App.selectedHike = trackItem;
      window.App.showHikePreviewPanel(trackItem);
    }

    if (typeof this.updateAllStandaloneOffsets === 'function') {
      this.updateAllStandaloneOffsets();
    }

    if (this.standaloneTracks.length === 0) {

      this.clearStandaloneGpxTrack();

    } else {
      this.standaloneHike = this.standaloneTracks[this.standaloneTracks.length - 1];
      this.selectedHike = this.standaloneHike;

      // Au chargement d'une trace, réinitialiser la position pour centrer parfaitement la fenêtre
      const hudEl = document.getElementById('standalone-gpx-hud');
      if (hudEl) {
        delete hudEl.dataset.userMoved;
        delete hudEl.dataset.userLeft;
        delete hudEl.dataset.userTop;
        hudEl.style.removeProperty('left');
        hudEl.style.removeProperty('right');
        hudEl.style.removeProperty('top');
        hudEl.style.removeProperty('bottom');
        hudEl.style.removeProperty('transform');
        hudEl.style.removeProperty('margin-left');
        hudEl.style.removeProperty('margin-right');
      }

      this.syncWaypointVisibility();
      this.showStandaloneGpxHud();
    }

  }

  updateAllStandaloneOffsets() {
    if (!this.standaloneTracks || this.standaloneTracks.length === 0) return;

    const visibleTracks = this.standaloneTracks.filter(t => t.visible !== false);
    const count = visibleTracks.length;
    let baseOffsets = [0];
    if (count === 2) {
      baseOffsets = [-3.5, 3.5];
    } else if (count >= 3) {
      baseOffsets = [-5, 0, 5];
    }

    const refTrack = visibleTracks[0];

    // Détection de l'alignement vectoriel (sens identique ou inverse) sur les tronçons communs
    const getTrackAlignment = (ptsA, ptsB) => {
      if (!ptsA || !ptsB || ptsA.length < 2 || ptsB.length < 2) return 1;
      let dotSum = 0;
      let matchCount = 0;
      const stepA = Math.max(1, Math.floor(ptsA.length / 100));
      const stepB = Math.max(1, Math.floor(ptsB.length / 100));
      for (let i = 0; i < ptsA.length - 1; i += stepA) {
        const a1 = ptsA[i], a2 = ptsA[i + 1];
        const a1Lon = a1.lon !== undefined ? a1.lon : a1.lng;
        const a2Lon = a2.lon !== undefined ? a2.lon : a2.lng;
        const dxA = a2Lon - a1Lon, dyA = a2.lat - a1.lat;
        const magA = Math.hypot(dxA, dyA);
        if (magA === 0) continue;
        const uxA = dxA / magA, uyA = dyA / magA;

        for (let j = 0; j < ptsB.length - 1; j += stepB) {
          const b1 = ptsB[j], b2 = ptsB[j + 1];
          const b1Lon = b1.lon !== undefined ? b1.lon : b1.lng;
          const b2Lon = b2.lon !== undefined ? b2.lon : b2.lng;
          const dist = Math.hypot(b1Lon - a1Lon, b1.lat - a1.lat);
          // Distance seuil ~150 mètres (~0.0015 degrés)
          if (dist < 0.0015) {
            const dxB = b2Lon - b1Lon, dyB = b2.lat - b1.lat;
            const magB = Math.hypot(dxB, dyB);
            if (magB === 0) continue;
            const uxB = dxB / magB, uyB = dyB / magB;
            dotSum += (uxA * uxB + uyA * uyB);
            matchCount++;
          }
        }
      }
      return matchCount > 0 && (dotSum / matchCount) < 0 ? -1 : 1;
    };

    visibleTracks.forEach((t, i) => {
      const nominal = baseOffsets[i] !== undefined ? baseOffsets[i] : 0;
      const align = (i === 0 || !refTrack) ? 1 : getTrackAlignment(refTrack.points, t.points);
      const actualOffset = nominal * align;
      t.currentOffset = actualOffset;

      if (t.polyline && typeof t.polyline.setOffset === 'function') {
        t.polyline.setOffset(actualOffset);
      }
      if (t.borderPolyline && typeof t.borderPolyline.setOffset === 'function') {
        t.borderPolyline.setOffset(actualOffset);
      }
      if (t.hitboxPolyline && typeof t.hitboxPolyline.setOffset === 'function') {
        t.hitboxPolyline.setOffset(actualOffset);
      }
      if (t.slopeLayer && typeof t.slopeLayer.eachLayer === 'function') {
        t.slopeLayer.eachLayer(layer => {
          if (typeof layer.setOffset === 'function') {
            layer.setOffset(actualOffset);
          }
        });
      }
    });
  }

  toggleMinimizeHud(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.isHudMinimized = forceState;
    } else {
      this.isHudMinimized = !this.isHudMinimized;
    }
    const hud = document.getElementById('standalone-gpx-hud');
    if (hud) {
      delete hud.dataset.userResized;
      hud.style.removeProperty('height');
      hud.style.removeProperty('min-height');
      hud.style.removeProperty('max-height');
      hud.style.removeProperty('width');
      hud.style.removeProperty('min-width');
      hud.style.height = '';
      hud.style.width = '';
      if (this.isHudMinimized) {
        hud.classList.add('is-minimized');
      } else {
        hud.classList.remove('is-minimized');
      }
    }
    this.showStandaloneGpxHud();
  }

  autoFitHud() {
    const hud = document.getElementById('standalone-gpx-hud');
    if (hud) {
      delete hud.dataset.userResized;
      hud.style.removeProperty('height');
      hud.style.height = '';
      this.isHudMinimized = false;
      this.showStandaloneGpxHud();
      window.FloatingWindowManagerInstance?.autoFit(hud);
    }
  }



  showStandaloneGpxHud(ignoredParam = null) {

    if (!this.standaloneTracks || this.standaloneTracks.length === 0) {

      const hud = document.getElementById('standalone-gpx-hud');

      if (hud) hud.classList.add('hidden');

      return;

    }



    const PALETTE = ['#ff0033', '#0066ff', '#00d655', '#ff6a00', '#a020f0', '#00d4ff', '#0f172a'];

    let hud = document.getElementById('standalone-gpx-hud');
    const container = document.getElementById('map-column') || document.body;
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'standalone-gpx-hud';
      container.appendChild(hud);
    } else if (hud.parentElement !== container) {
      container.appendChild(hud);
    }

    const count = this.standaloneTracks.length;

    // MODE RÉDUIT (Minimisé : n'affiche strictement que la ligne d'en-tête sans hauteur résiduelle)
    if (this.isHudMinimized) {
      delete hud.dataset.userResized;
      hud.classList.add('is-minimized');
      hud.style.removeProperty('height');
      hud.style.removeProperty('min-height');
      hud.style.removeProperty('max-height');
      hud.style.removeProperty('width');
      hud.style.removeProperty('min-width');
      hud.style.setProperty('height', 'auto', 'important');
      hud.style.setProperty('min-height', '0px', 'important');
      hud.style.setProperty('width', 'fit-content', 'important');
      hud.style.setProperty('max-width', '95vw', 'important');

      const isMoved = hud.dataset.userMoved === 'true';
      if (!isMoved) {
        hud.className = 'absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-slate-900/95 backdrop-blur-md border-2 border-emerald-500 rounded-2xl px-3.5 sm:px-4 py-1.5 shadow-2xl flex items-center justify-between gap-3 text-sm text-white is-minimized movable-floating-window';
        hud.style.setProperty('top', '16px', 'important');
        hud.style.setProperty('left', '50%', 'important');
        hud.style.setProperty('transform', 'translateX(-50%)', 'important');
      } else {
        hud.className = 'absolute z-30 bg-slate-900/95 backdrop-blur-md border-2 border-emerald-500 rounded-2xl px-3.5 sm:px-4 py-1.5 shadow-2xl flex items-center justify-between gap-3 text-sm text-white is-minimized movable-floating-window';
        hud.style.removeProperty('transform');
        if (hud.dataset.userLeft) hud.style.setProperty('left', `${hud.dataset.userLeft}px`, 'important');
        if (hud.dataset.userTop) hud.style.setProperty('top', `${hud.dataset.userTop}px`, 'important');
      }
      window.FloatingWindowManagerInstance?.clampWindow(hud);

      hud.innerHTML = `
        <div class="flex items-center gap-2.5 cursor-pointer select-none" onclick="window.MapManagerInstance.toggleMinimizeHud(false)" title="Cliquer pour agrandir le cartouche">
          <span class="text-base sm:text-lg">📊</span>
          <span class="text-amber-400 font-black text-xs sm:text-sm uppercase tracking-wider">Traces GPX (${count}/3)</span>
          <div class="flex items-center gap-1.5 ml-1">
            ${this.standaloneTracks.map(t => `
              <span class="w-4 h-4 sm:w-5 sm:h-5 rounded-full border-2 border-white shadow-md inline-block cursor-pointer hover:scale-125 transition-transform" style="background-color: ${t.color};" onclick="event.stopPropagation(); window.MapManagerInstance.cycleTrackColor('${t.id}')" title="Trace: ${t.name} (cliquez pour changer de couleur)"></span>
            `).join('')}
          </div>
          <span class="text-xs text-slate-200 font-bold hidden sm:inline ml-1">
            (${this.standaloneTracks.map(t => `${t.distance} km`).join(' • ')})
          </span>
        </div>
        <div class="flex items-center gap-1.5 ml-2 pl-2 border-l border-slate-700">
          <button type="button" onclick="window.MapManagerInstance.toggleMinimizeHud(true)" title="Réduire (déjà réduit)" class="hud-win-btn bg-slate-800 text-slate-500 cursor-default opacity-50" disabled>
            &minus;
          </button>
          <button type="button" onclick="window.MapManagerInstance.toggleMinimizeHud(false)" title="Agrandir / Afficher les détails" class="hud-win-btn bg-emerald-600 hover:bg-emerald-500 text-white shadow-md">
            &#x25A1;
          </button>
          <button type="button" onclick="window.MapManagerInstance.clearStandaloneGpxTrack()" title="Fermer et effacer les traces GPX" class="hud-win-btn bg-rose-950/80 hover:bg-rose-700 text-rose-300 hover:text-white">
            &#x2715;
          </button>
        </div>
      `;
      hud.classList.remove('hidden');
      window.FloatingWindowManagerInstance?.enhance(hud);
      return;
    }

    // MODE NORMAL AGRANDI (Centrage automatique garanti en haut de carte)
    hud.classList.remove('is-minimized');
    const isMoved = hud.dataset.userMoved === 'true';
    if (!isMoved) {
      hud.className = 'absolute top-4 z-30 bg-slate-900/95 backdrop-blur-md border-2 border-slate-700/90 rounded-3xl px-4 sm:px-6 py-3.5 sm:py-4 shadow-2xl flex flex-col gap-3 text-sm text-white w-auto max-w-[94vw] sm:max-w-3xl overflow-hidden';
      hud.style.removeProperty('transform');
      hud.style.setProperty('left', '0', 'important');
      hud.style.setProperty('right', '0', 'important');
      hud.style.setProperty('margin-left', 'auto', 'important');
      hud.style.setProperty('margin-right', 'auto', 'important');
      hud.style.setProperty('top', '16px', 'important');
      hud.style.setProperty('width', 'fit-content', 'important');
    } else {
      hud.className = 'absolute z-30 bg-slate-900/95 backdrop-blur-md border-2 border-slate-700/90 rounded-3xl px-4 sm:px-6 py-3.5 sm:py-4 shadow-2xl flex flex-col gap-3 text-sm text-white w-auto max-w-[94vw] sm:max-w-3xl overflow-hidden';
      hud.style.removeProperty('margin-left');
      hud.style.removeProperty('margin-right');
      hud.style.removeProperty('right');
      hud.style.setProperty('transform', 'none', 'important');
      if (hud.dataset.userLeft) hud.style.setProperty('left', `${hud.dataset.userLeft}px`, 'important');
      if (hud.dataset.userTop) hud.style.setProperty('top', `${hud.dataset.userTop}px`, 'important');
      window.FloatingWindowManagerInstance?.clampWindow(hud);
    }

    // Si la fenêtre n'a pas été explicitement redimensionnée à la main par l'utilisateur,
    // on retire toute contrainte de hauteur pour afficher TOUTES les randonnées (1, 2 ou 3) sans scrollbar !
    if (hud.dataset.userResized !== 'true') {
      hud.style.removeProperty('height');
      hud.style.height = '';
    }



    let tracksHtml = this.standaloneTracks.map((t, i) => {
      const isVis = t.visible !== false;

      const palettePicker = PALETTE.map(c => `
        <button type="button" class="w-5 h-5 rounded-full transition-transform hover:scale-125 border-2 ${c === t.color ? 'border-white scale-110 shadow-sm ring-2 ring-white/80' : 'border-black/50'}" style="background-color: ${c};" onclick="window.MapManagerInstance.setTrackColor('${t.id}', '${c}')" title="Appliquer cette couleur"></button>
      `).join('');

      return `
        <div class="flex items-center justify-between gap-3.5 p-2.5 rounded-2xl bg-slate-950/75 border border-slate-800 hover:border-slate-700 transition ${!isVis ? 'opacity-55' : ''}">
          <div class="flex items-center gap-3 min-w-0">
            <!-- Pastille de couleur cliquable grand format 28px -->
            <button type="button" class="w-7 h-7 rounded-full border-2 border-white shadow-lg flex-shrink-0 cursor-pointer hover:scale-125 transition-transform ${!isVis ? 'grayscale contrast-50' : ''}" style="background-color: ${t.color};" onclick="window.MapManagerInstance.cycleTrackColor('${t.id}')" title="Cliquez pour changer la couleur">
            </button>

            <span class="font-black text-base text-white truncate max-w-[150px] sm:max-w-[260px] ${!isVis ? 'line-through text-slate-400' : ''}" title="${t.name}">
              ${t.name}
            </span>

            <span class="px-2.5 py-1 rounded-xl bg-slate-800 text-sm font-mono text-emerald-300 font-bold whitespace-nowrap shadow-xs">
              ${t.distance} km • +${t.elevationGain}m${t.ibp ? ` • <strong class="text-amber-400 font-extrabold">IBP ${t.ibp}</strong>` : ''}
            </span>
          </div>

          <div class="flex items-center gap-2 flex-shrink-0">
            <!-- Palette rapide de couleurs -->
            <div class="hidden sm:flex items-center gap-1.5 bg-slate-900 px-2.5 py-1.5 rounded-2xl border border-slate-800">
              ${palettePicker}
            </div>

            <!-- Bouton Visibilité : Œil (Afficher / Masquer la trace) -->
            <button type="button" class="w-8 h-8 rounded-xl ${isVis ? 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 border border-amber-400/40' : 'bg-slate-800 hover:bg-slate-700 text-slate-400 border border-slate-700'} text-sm flex items-center justify-center transition shadow cursor-pointer active:scale-95" onclick="window.MapManagerInstance.toggleTrackVisibility('${t.id}')" title="${isVis ? 'Masquer cette trace sur la carte' : 'Afficher cette trace sur la carte'}">
              ${isVis ? `
                <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              ` : `
                <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                </svg>
              `}
            </button>

            <!-- Bouton modifier cette trace -->
            <button type="button" class="w-8 h-8 rounded-xl bg-violet-900/60 hover:bg-violet-700 text-sm text-violet-200 hover:text-white flex items-center justify-center transition shadow cursor-pointer" onclick="window.MapManagerInstance.standaloneHike = window.MapManagerInstance.standaloneTracks[${i}]; window.GpxCreatorEditorInstance?.startEditMode();" title="Modifier cette trace en déplaçant un point vers un sentier voisin">
              🛠️
            </button>

            <!-- Bouton centrer la vue sur cette trace (clignote au chargement de la trace) -->
            <button type="button" class="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-base text-slate-100 hover:text-white flex items-center justify-center transition shadow cursor-pointer ${t.isNewlyLoaded ? 'center-btn-pulse-blink ring-2 ring-amber-400' : ''}" onclick="this.classList.remove('center-btn-pulse-blink', 'ring-2', 'ring-amber-400'); if(window.MapManagerInstance.standaloneTracks[${i}]) window.MapManagerInstance.standaloneTracks[${i}].isNewlyLoaded=false; if(window.MapManagerInstance.standaloneTracks[${i}]?.layer) window.MapManagerInstance.map.fitBounds(window.MapManagerInstance.standaloneTracks[${i}].layer.getBounds(), {padding:[40,40]});" title="Centrer la carte sur cette trace">
              🎯
            </button>

            <!-- Bouton supprimer cette trace -->
            <button type="button" class="w-8 h-8 rounded-xl hover:bg-rose-900/70 text-slate-300 hover:text-rose-300 text-base font-black flex items-center justify-center transition cursor-pointer" onclick="window.MapManagerInstance.removeStandaloneTrack('${t.id}')" title="Fermer cette trace">
              ✕
            </button>
          </div>
        </div>
      `;
    }).join('');



    hud.innerHTML = `
      <!-- LIGNE 1 : EN-TÊTE FIXE AVEC TITRE ET BOUTONS - ET X TOUJOURS VERROUILLÉS DANS LA FENÊTRE -->
      <div class="flex items-center justify-between gap-3 pb-2 border-b border-slate-800">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="text-amber-400 font-black text-sm sm:text-base uppercase tracking-wider whitespace-nowrap">Traces GPX (${count}/3)</span>
          <span class="text-xs text-slate-400 hidden xl:inline">Cliquez sur une pastille pour changer de couleur</span>
        </div>
        <div class="flex items-center gap-1.5 flex-shrink-0 ml-auto">
          <button type="button" onclick="window.MapManagerInstance.toggleMinimizeHud(true)" title="Réduire la boîte" class="hud-win-btn bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-600">
            &minus;
          </button>
          <button type="button" onclick="window.MapManagerInstance.clearStandaloneGpxTrack()" title="Fermer et effacer les traces GPX" class="hud-win-btn bg-rose-950/90 hover:bg-rose-700 text-rose-300 hover:text-white border border-rose-800">
            &#x2715;
          </button>
        </div>
      </div>

      <!-- LIGNE 2 : BARRE D'OUTILS ET ACTIONS WRAPPABLES SANS AUCUN DÉBORDEMENT -->
      <div class="flex items-center flex-wrap gap-2 pt-0.5">
        ${count < 3 ? `
          <button type="button" onclick="document.getElementById('input-quick-gpx-viewer')?.click()" class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer">
            <span class="text-sm font-black">+</span> <span>Ajouter trace</span>
          </button>
        ` : ''}

        <!-- Bouton Masquer/Afficher les Noms des points (Par défaut : NON) -->
        <button id="btn-toggle-standalone-wp-names" type="button" class="px-2.5 py-1.5 rounded-xl ${this.showWaypointNames === true ? 'bg-indigo-600 hover:bg-indigo-500 text-white font-bold' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium'} text-xs flex items-center gap-1 shadow-md transition cursor-pointer" onclick="window.MapManagerInstance.toggleWaypointNames()" title="Afficher ou masquer les noms des points sur la carte">
          <span>🏷️</span> <span>${this.showWaypointNames === true ? 'Noms : OUI' : 'Noms : NON'}</span>
        </button>

        <!-- Bouton Bascule Coordonnées des Waypoints -->
        <button id="btn-toggle-standalone-wp-coords" type="button" class="px-2.5 py-1.5 rounded-xl ${this.showWaypointCoords ? 'bg-emerald-600 hover:bg-emerald-500 text-white font-bold ring-2 ring-emerald-300' : 'bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium'} text-xs flex items-center gap-1 shadow-md transition cursor-pointer" onclick="window.MapManagerInstance.toggleWaypointCoords()" title="Afficher ou masquer les coordonnées GPS des waypoints">
          <span>🧭</span> <span>${this.showWaypointCoords ? 'Coords WP : OUI' : 'Coords WP : NON'}</span>
        </button>

        <!-- Bouton Colorer les Pentes -->
        <button id="btn-toggle-slope-colors" type="button" class="px-2.5 py-1.5 rounded-xl ${this.slopeColoringActive ? 'bg-gradient-to-r from-emerald-600 via-amber-600 to-rose-600 text-white ring-2 ring-white font-black' : 'bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold'} text-xs flex items-center gap-1 shadow-md transition cursor-pointer" onclick="window.MapManagerInstance.toggleSlopeColoring()" title="Colorer la trace selon les pourcentages de pente du relief">
          <span>📈</span> <span>${this.slopeColoringActive ? 'Pentes : ON' : 'Pentes'}</span>
        </button>

        <!-- Bouton Patrimoine & Curiosités clignotant -->
        <button id="btn-toggle-heritage-hud" type="button" class="px-2.5 py-1.5 rounded-xl ${this.heritageActive ? 'bg-gradient-to-r from-amber-600 to-yellow-500 text-white font-black ring-2 ring-amber-300 shadow-lg shadow-amber-500/30' : 'bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 font-bold'} text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer" onclick="window.MapManagerInstance.toggleHeritageCuriosities()" title="Afficher les monuments historiques, châteaux, ruines, belvédères et curiosités avec halos clignotants">
          <span class="${this.heritageActive ? 'animate-bounce' : ''}">🏛️</span>
          <span>${this.heritageActive ? `Patrimoine (${this._heritageCount})` : 'Patrimoine'}</span>
        </button>

        <!-- Bouton Fusionner 2 traces -->
        ${count >= 2 ? `
          <button id="btn-merge-standalone-gpx" type="button" class="px-2.5 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-black text-xs flex items-center gap-1 shadow-md transition cursor-pointer" onclick="window.MapManagerInstance.openMergeModal()" title="Fusionner 2 traces en un seul parcours continu">
            <span>🔀</span> <span>Fusionner</span>
          </button>
        ` : ''}

        <button id="btn-print-standalone-gpx" type="button" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center gap-1 shadow-md transition cursor-pointer">
          <span class="text-sm">🖨️</span> <span>Imprimer</span>
        </button>

        <button id="btn-clear-standalone-gpx" type="button" class="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-700 text-rose-300 hover:text-white font-black text-xs transition cursor-pointer ml-auto" title="Fermer toutes les traces">
          Tout effacer
        </button>
      </div>

      <!-- Légende Pentes active -->
      ${this.slopeColoringActive ? `
        <div id="standalone-slope-legend" class="flex items-center justify-center flex-wrap gap-2.5 text-xs bg-slate-950/90 px-3 py-1.5 rounded-2xl border border-slate-700 text-slate-200 shadow-sm animate-in fade-in">
          <span class="font-bold text-slate-400 flex items-center gap-1">📈 <span>Pentes :</span></span>
          <span class="flex items-center gap-1 font-semibold"><span class="w-3 h-3 rounded-full bg-[#10b981] inline-block shadow-sm"></span> &lt; 5% Plat</span>
          <span class="flex items-center gap-1 font-semibold"><span class="w-3 h-3 rounded-full bg-[#eab308] inline-block shadow-sm"></span> 5-12% Modéré</span>
          <span class="flex items-center gap-1 font-semibold"><span class="w-3 h-3 rounded-full bg-[#f97316] inline-block shadow-sm"></span> 12-20% Raide</span>
          <span class="flex items-center gap-1 font-semibold"><span class="w-3 h-3 rounded-full bg-[#ef4444] inline-block shadow-sm"></span> &gt; 20% Très raide</span>
        </div>
      ` : ''}

      <div class="gpx-tracks-container flex-1 min-h-0 flex flex-col gap-2.5 overflow-y-auto pr-1">
        ${tracksHtml}
      </div>

    `;

    hud.classList.remove('hidden');
    window.FloatingWindowManagerInstance?.enhance(hud);



    const printBtn = document.getElementById('btn-print-standalone-gpx');

    if (printBtn) {

      printBtn.onclick = () => this.printAroundStandaloneGpx();

    }

    const clearBtn = document.getElementById('btn-clear-standalone-gpx');

    if (clearBtn) {

      clearBtn.onclick = () => this.clearStandaloneGpxTrack();

    }

  }



  printAroundStandaloneGpx() {

    if (!this.standaloneTracks || this.standaloneTracks.length === 0) return;

    const allBounds = L.latLngBounds([]);

    this.standaloneTracks.forEach(t => {

      if (t.layer) allBounds.extend(t.layer.getBounds());

    });

    if (!allBounds.isValid()) return;

    const padLat = (allBounds.getNorth() - allBounds.getSouth()) * 0.15;

    const padLng = (allBounds.getEast() - allBounds.getWest()) * 0.15;

    const paddedBounds = [

      [allBounds.getSouth() - padLat, allBounds.getWest() - padLng],

      [allBounds.getNorth() + padLat, allBounds.getEast() + padLng]

    ];

    if (window.App) {
      window.App.areaPrintHike = this.standaloneHike || this.standaloneTracks[0];
      window.App.openMapAreaModal(paddedBounds);
    }
  }

  setTrackColor(trackId, newColor) {
    if (!this.standaloneTracks || !this.standaloneTracks.length) return;
    const track = this.standaloneTracks.find(t => String(t.id) === String(trackId));
    if (!track) return;

    track.color = newColor;

    // 1. Mettre à jour la polyligne principale Leaflet sur la carte
    if (track.polyline) {
      track.polyline.setStyle({ color: newColor });
    }

    // 2. Mettre à jour le marqueur de départ (qui reprend la couleur de la trace)
    if (track.startMarker) {
      track.startMarker.setStyle({ fillColor: newColor });
    }

    // 3. Mettre à jour les références d'objets actives
    if (this.standaloneHike && String(this.standaloneHike.id) === String(trackId)) {
      this.standaloneHike.color = newColor;
    }
    if (this.selectedHike && String(this.selectedHike.id) === String(trackId)) {
      this.selectedHike.color = newColor;
    }
    if (window.App && window.App.selectedHike && String(window.App.selectedHike.id) === String(trackId)) {
      window.App.selectedHike.color = newColor;
    }

    // 4. Si la coloration des pentes est active, actualiser l'affichage
    if (this.slopeColoringActive && typeof this.updateSlopeColoringVisibility === 'function') {
      this.updateSlopeColoringVisibility();
    }

    // 5. Ré-afficher le HUD pour actualiser la pastille et la sélection active de la palette
    this.showStandaloneGpxHud();
    if (typeof this.updateAllStandaloneOffsets === 'function') {
      this.updateAllStandaloneOffsets();
    }
  }

  cycleTrackColor(trackId) {
    if (!this.standaloneTracks || !this.standaloneTracks.length) return;
    const track = this.standaloneTracks.find(t => String(t.id) === String(trackId));
    if (!track) return;

    const PALETTE = ['#ff0033', '#0066ff', '#00d655', '#ff6a00', '#a020f0', '#00d4ff', '#0f172a'];
    let idx = PALETTE.indexOf(track.color);
    if (idx === -1) {
      idx = 0;
    } else {
      idx = (idx + 1) % PALETTE.length;
    }
    this.setTrackColor(trackId, PALETTE[idx]);
  }

  removeStandaloneTrack(trackId) {
    if (!this.standaloneTracks || this.standaloneTracks.length === 0) return;
    const idx = this.standaloneTracks.findIndex(t => t.id === trackId);
    if (idx !== -1) {
      const removed = this.standaloneTracks.splice(idx, 1)[0];
      if (removed && removed.layer && this.map && this.map.hasLayer(removed.layer)) {
        this.map.removeLayer(removed.layer);
      }
      if (removed && removed.slopeLayer && this.map && this.map.hasLayer(removed.slopeLayer)) {
        this.map.removeLayer(removed.slopeLayer);
      }
    }
    this.clearCursorPosition();
    if (window.ElevationProfileInstance) {
      window.ElevationProfileInstance.clearCursor();
    }
    if (this.standaloneTracks.length === 0) {
      this.clearStandaloneGpxTrack();
      if (window.App) {
        window.App.deselectHike();
      }
    } else {
      const remaining = this.standaloneTracks[this.standaloneTracks.length - 1];
      this.standaloneHike = remaining;
      this.selectedHike = remaining;
      if (window.App) {
        window.App.selectedHike = remaining;
        window.App.showHikePreviewPanel(remaining);
      }
      this.showStandaloneGpxHud();
      if (typeof this.updateAllStandaloneOffsets === 'function') {
        this.updateAllStandaloneOffsets();
      }
    }
  }

  toggleTrackVisibility(trackId) {
    if (!this.standaloneTracks || this.standaloneTracks.length === 0) return;
    const t = this.standaloneTracks.find(item => String(item.id) === String(trackId));
    if (!t) return;

    t.visible = (t.visible === false) ? true : false;

    if (t.visible === false) {
      if (t.layer && this.map && this.map.hasLayer(t.layer)) {
        this.map.removeLayer(t.layer);
      }
      if (t.slopeLayer && this.map && this.map.hasLayer(t.slopeLayer)) {
        this.map.removeLayer(t.slopeLayer);
      }
      // Si le profil altimétrique affiche actuellement cette trace masquée
      if (window.ElevationProfileInstance && window.ElevationProfileInstance.currentHike === t) {
        const nextVis = this.standaloneTracks.find(item => item.visible !== false);
        if (nextVis && window.App && typeof window.App.showHikePreviewPanel === 'function') {
          window.App.showHikePreviewPanel(nextVis);
        } else if (window.App && typeof window.App.hideHikePreviewPanel === 'function') {
          window.App.hideHikePreviewPanel();
        }
      }
    } else {
      if (t.layer && this.map && !this.map.hasLayer(t.layer)) {
        this.map.addLayer(t.layer);
      }
      if (this.slopeColoringActive && t.slopeLayer && this.map && !this.map.hasLayer(t.slopeLayer)) {
        this.map.addLayer(t.slopeLayer);
      }
    }

    if (typeof this.updateAllStandaloneOffsets === 'function') {
      this.updateAllStandaloneOffsets();
    }
    this.showStandaloneGpxHud();

    if (window.GpxCreatorEditorInstance) {
      window.GpxCreatorEditorInstance.showUndoFeedback(
        t.visible === false ? `🙈 Trace « ${t.name} » masquée` : `👁️ Trace « ${t.name} » affichée`
      );
    }
  }

  clearStandaloneGpxTrack() {
    if (this.standaloneTracks && this.standaloneTracks.length > 0) {
      this.standaloneTracks.forEach(t => {
        if (t && t.layer && this.map && this.map.hasLayer(t.layer)) {
          this.map.removeLayer(t.layer);
        }
        if (t && t.slopeLayer && this.map && this.map.hasLayer(t.slopeLayer)) {
          this.map.removeLayer(t.slopeLayer);
        }
      });
      this.standaloneTracks = [];
    }
    if (this.waterToiletsLayer && this.map && this.map.hasLayer(this.waterToiletsLayer)) {
      this.map.removeLayer(this.waterToiletsLayer);
    }
    this.waterToiletsActive = false;
    this._waterCount = 0;
    this._toiletsCount = 0;
    this._waterToiletsSummary = null;
    this.updateWaterToiletsUi();

    if (this.heritageLayer && this.map && this.map.hasLayer(this.heritageLayer)) {
      this.map.removeLayer(this.heritageLayer);
    }
    this.heritageActive = false;
    this._heritageCount = 0;
    this.updateHeritageUi();
    this.standaloneHike = null;
    if (this.selectedHike && String(this.selectedHike.id).startsWith('gpx_user_')) {
      this.selectedHike = null;
    }
    this.clearCursorPosition();
    if (window.ElevationProfileInstance) {
      window.ElevationProfileInstance.clearCursor();
    }
    const hud = document.getElementById('standalone-gpx-hud');
    if (hud) hud.classList.add('hidden');
    if (window.App && window.App.selectedHike && String(window.App.selectedHike.id).startsWith('gpx_user_')) {
      window.App.deselectHike();
    }
  }

  // =========================================================================
  // COLORATION DES PENTES LE LONG DE LA TRACE
  // =========================================================================

  calculateSlopeSegments(pts) {
    if (!pts || pts.length < 2) return [];

    const getSlopeCategory = (slopePct) => {
      if (slopePct < 5) return { color: '#10b981', label: '< 5% Plat / Facile', classId: 0 };
      if (slopePct < 12) return { color: '#eab308', label: '5-12% Modéré', classId: 1 };
      if (slopePct < 20) return { color: '#f97316', label: '12-20% Raide', classId: 2 };
      return { color: '#ef4444', label: '> 20% Très raide', classId: 3 };
    };

    const segments = [];
    let currentCat = null;
    let currentLatLngs = [];
    const n = pts.length;

    for (let i = 0; i < n - 1; i++) {
      const p1 = pts[i];
      const p1Lon = p1.lon !== undefined ? p1.lon : p1.lng;
      const p1LatLng = L.latLng(p1.lat, p1Lon);

      // Fenêtre glissante de 25-30m pour lisser les micro-variations altimétriques du GPS
      let j = i + 1;
      let cumDist = 0;
      while (j < n - 1) {
        const pjPrev = pts[j - 1];
        const pj = pts[j];
        const stepDist = L.latLng(pjPrev.lat, pjPrev.lon !== undefined ? pjPrev.lon : pjPrev.lng)
          .distanceTo(L.latLng(pj.lat, pj.lon !== undefined ? pj.lon : pj.lng));
        cumDist += stepDist;
        if (cumDist >= 25) break;
        j++;
      }

      const pTarget = pts[j];
      const targetLon = pTarget.lon !== undefined ? pTarget.lon : pTarget.lng;
      const targetLatLng = L.latLng(pTarget.lat, targetLon);
      const spanDist = p1LatLng.distanceTo(targetLatLng);

      const ele1 = p1.ele !== undefined ? p1.ele : (p1.alt || 0);
      const eleTarget = pTarget.ele !== undefined ? pTarget.ele : (pTarget.alt || 0);
      const dEle = eleTarget - ele1;

      const slopePct = spanDist > 3 ? (dEle / spanDist) * 100 : 0;
      const cat = getSlopeCategory(slopePct);

      const p2 = pts[i + 1];
      const p2Lon = p2.lon !== undefined ? p2.lon : p2.lng;
      const p2LatLng = L.latLng(p2.lat, p2Lon);

      if (!currentCat || currentCat.classId !== cat.classId) {
        if (currentLatLngs.length > 0) {
          segments.push({ color: currentCat.color, latlngs: currentLatLngs, label: currentCat.label });
        }
        currentCat = cat;
        currentLatLngs = [p1LatLng, p2LatLng];
      } else {
        currentLatLngs.push(p2LatLng);
      }
    }

    if (currentLatLngs.length > 0 && currentCat) {
      segments.push({ color: currentCat.color, latlngs: currentLatLngs, label: currentCat.label });
    }

    return segments;
  }

  toggleSlopeColoring(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.slopeColoringActive = forceState;
    } else {
      this.slopeColoringActive = !this.slopeColoringActive;
    }

    if (!this.standaloneTracks || this.standaloneTracks.length === 0) return;

    this.standaloneTracks.forEach(t => {
      if (this.slopeColoringActive) {
        // Masquer le tracé unicolore
        if (t.polyline) t.polyline.setStyle({ opacity: 0 });

        // Générer ou afficher le calque multi-couleurs des pentes
        if (!t.slopeLayer) {
          const segments = this.calculateSlopeSegments(t.points);
          const polylines = segments.map(s => {
            const poly = L.polyline(s.latlngs, {
              pane: 'gpxPolylinePane',
              color: s.color,
              weight: 7,
              opacity: 1.0,
              lineCap: 'round',
              lineJoin: 'round',
              interactive: true,
              offset: t.currentOffset || 0
            });
            poly.bindTooltip(`<b>Pente : ${s.label}</b>`, { sticky: true });
            return poly;
          });
          t.slopeLayer = L.featureGroup(polylines);
        }

        if (t.visible !== false && this.map && !this.map.hasLayer(t.slopeLayer)) {
          this.map.addLayer(t.slopeLayer);
        }
      } else {
        // Rétablir le tracé unicolore
        if (t.polyline) t.polyline.setStyle({ opacity: 1.0 });
        if (t.slopeLayer && this.map && this.map.hasLayer(t.slopeLayer)) {
          this.map.removeLayer(t.slopeLayer);
        }
      }
    });

    this.showStandaloneGpxHud();
  }

  // =========================================================================
  // POINTS D'EAU POTABLE & TOILETTES PUBLIQUES (OPENSTREETMAP)
  // =========================================================================

  async toggleWaterAndToilets(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.waterToiletsActive = forceState;
    } else {
      this.waterToiletsActive = !this.waterToiletsActive;
    }

    if (!this.waterToiletsActive) {
      if (this.waterToiletsLayer && this.map && this.map.hasLayer(this.waterToiletsLayer)) {
        this.map.removeLayer(this.waterToiletsLayer);
      }
      this._waterCount = 0;
      this._toiletsCount = 0;
      this._waterToiletsSummary = null;
      this.updateWaterToiletsUi();
      return;
    }

    await this.loadWaterAndToilets();
  }

  async loadWaterAndToilets() {
    if (!this.map) return;

    if (!this.waterToiletsLayer) {
      this.waterToiletsLayer = L.featureGroup();
    }
    this.waterToiletsLayer.clearLayers();

    // 1. Déterminer la zone de recherche (bbox)
    let minLat, maxLat, minLon, maxLon;
    const allPts = [];
    if (this.standaloneTracks && this.standaloneTracks.length > 0) {
      this.standaloneTracks.forEach(t => {
        if (t.points && t.points.length > 0) {
          t.points.forEach(p => {
            const lat = p.lat !== undefined ? p.lat : p[0];
            const lon = p.lon !== undefined ? p.lon : (p.lng !== undefined ? p.lng : p[1]);
            allPts.push({ lat, lon });
          });
        }
      });
    }

    if (allPts.length > 0) {
      minLat = Math.min(...allPts.map(p => p.lat));
      maxLat = Math.max(...allPts.map(p => p.lat));
      minLon = Math.min(...allPts.map(p => p.lon));
      maxLon = Math.max(...allPts.map(p => p.lon));
      // Marge de recherche de ~350 m autour de la trace
      minLat -= 0.003;
      maxLat += 0.003;
      minLon -= 0.004;
      maxLon += 0.004;
    } else {
      const b = this.map.getBounds();
      minLat = b.getSouth();
      maxLat = b.getNorth();
      minLon = b.getWest();
      maxLon = b.getEast();
    }

    // Limiter la taille d'une requête OSM pour ne jamais dépasser la limite de 50 000 nœuds de l'API OSM
    const latSpan = maxLat - minLat;
    const lonSpan = maxLon - minLon;
    const maxAllowedSpan = 0.025; // ~2.5 km
    if (latSpan > maxAllowedSpan || lonSpan > maxAllowedSpan) {
      const cLat = (minLat + maxLat) / 2;
      const cLon = (minLon + maxLon) / 2;
      minLat = cLat - (maxAllowedSpan / 2);
      maxLat = cLat + (maxAllowedSpan / 2);
      minLon = cLon - (maxAllowedSpan / 2);
      maxLon = cLon + (maxAllowedSpan / 2);
    }

    if (window.GpxCreatorEditorInstance) {
      window.GpxCreatorEditorInstance.showUndoFeedback("💧 Recherche eau potable & toilettes...");
    }

    try {
      const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${minLon.toFixed(4)},${minLat.toFixed(4)},${maxLon.toFixed(4)},${maxLat.toFixed(4)}`;
      let resp = await fetch(url);
      if (!resp.ok && resp.status === 400) {
        const smallSpan = 0.012; // ~1.2 km
        const cLat = (minLat + maxLat) / 2;
        const cLon = (minLon + maxLon) / 2;
        const fallbackUrl = `https://api.openstreetmap.org/api/0.6/map?bbox=${(cLon - smallSpan/2).toFixed(4)},${(cLat - smallSpan/2).toFixed(4)},${(cLon + smallSpan/2).toFixed(4)},${(cLat + smallSpan/2).toFixed(4)}`;
        resp = await fetch(fallbackUrl);
      }
      if (!resp.ok) throw new Error("OSM status: " + resp.status);
      const xmlText = await resp.text();
      const parser = new DOMParser();
      const xml = parser.parseFromString(xmlText, 'text/xml');
      const nodes = xml.querySelectorAll('node');

      let waterCount = 0;
      let toiletsCount = 0;

      nodes.forEach(node => {
        const tags = {};
        node.querySelectorAll('tag').forEach(t => {
          tags[t.getAttribute('k')] = t.getAttribute('v');
        });

        const isWater = tags.amenity === 'drinking_water' || tags.drinking_water === 'yes' || tags.amenity === 'water_point' || (tags.natural === 'spring' && tags.drinking_water !== 'no');
        const isToilet = tags.amenity === 'toilets';

        if (!isWater && !isToilet) return;

        const lat = parseFloat(node.getAttribute('lat'));
        const lon = parseFloat(node.getAttribute('lon'));
        if (isNaN(lat) || isNaN(lon)) return;

        if (isWater) waterCount++;
        if (isToilet) toiletsCount++;

        // Calcul de la distance minimale au tracé GPX si actif
        let distMsg = '';
        if (allPts.length > 0) {
          const ptLoc = L.latLng(lat, lon);
          let minDist = Infinity;
          const step = Math.max(1, Math.floor(allPts.length / 100));
          for (let i = 0; i < allPts.length; i += step) {
            const d = ptLoc.distanceTo(L.latLng(allPts[i].lat, allPts[i].lon));
            if (d < minDist) minDist = d;
          }
          if (minDist < 1000) {
            distMsg = `<div class="mt-1 text-[11px] font-bold text-emerald-600 flex items-center gap-1"><span>📏</span> À ~${Math.round(minDist)} m de votre trace GPX</div>`;
          } else {
            distMsg = `<div class="mt-1 text-[11px] text-slate-500 flex items-center gap-1"><span>📏</span> À ${(minDist/1000).toFixed(1)} km de votre trace GPX</div>`;
          }
        }

        const iconHtml = isWater 
          ? `<div style="background: linear-gradient(135deg, #0284c7, #06b6d4); color: white; border: 2px solid white; border-radius: 9999px; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.35); font-size: 16px; cursor: pointer;">💧</div>`
          : `<div style="background: linear-gradient(135deg, #7c3aed, #4f46e5); color: white; border: 2px solid white; border-radius: 9999px; width: 32px; height: 32px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.35); font-size: 16px; cursor: pointer;">🚻</div>`;

        const icon = L.divIcon({
          html: iconHtml,
          className: 'poi-water-toilet-icon',
          iconSize: [32, 32],
          iconAnchor: [16, 16],
          popupAnchor: [0, -16]
        });

        const name = tags.name || (isWater ? "Point d'eau potable" : "Toilettes publiques");
        const fee = tags.fee === 'no' ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">Gratuit</span>' : (tags.fee === 'yes' ? '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">Payant</span>' : '');
        const access = tags.wheelchair === 'yes' || tags.wheelchair === 'designated' ? '<span class="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">♿ PMR</span>' : '';

        const popupHtml = `
          <div class="p-1 min-w-[200px] text-slate-800">
            <div class="flex items-center gap-1.5 font-black text-sm ${isWater ? 'text-sky-700' : 'text-violet-700'} border-b border-slate-200 pb-1 mb-1.5">
              <span>${isWater ? '💧 Point d\'Eau Potable' : '🚻 Toilettes Publiques'}</span>
            </div>
            <div class="font-bold text-xs text-slate-900">${name}</div>
            ${tags.operator ? `<div class="text-[11px] text-slate-500">${tags.operator}</div>` : ''}
            <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
              ${fee}
              ${access}
            </div>
            ${distMsg}
            <div class="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between">
              <button type="button" title="Cliquer pour copier la position GPS (${lat.toFixed(5)}, ${lon.toFixed(5)})" class="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 text-[10px] font-mono font-bold flex items-center gap-1 transition cursor-pointer" onclick="window.MapManagerInstance.copyGpsCoords(${lat.toFixed(5)}, ${lon.toFixed(5)}, this)">
                <span>📋</span> <span>${lat.toFixed(5)}, ${lon.toFixed(5)}</span>
              </button>
            </div>
          </div>
        `;

        const marker = L.marker([lat, lon], { icon }).bindPopup(popupHtml);
        this.waterToiletsLayer.addLayer(marker);
      });

      this._waterCount = waterCount;
      this._toiletsCount = toiletsCount;
      this._waterToiletsSummary = `💧 ${waterCount} • 🚻 ${toiletsCount}`;

      if (this.map && !this.map.hasLayer(this.waterToiletsLayer)) {
        this.map.addLayer(this.waterToiletsLayer);
      }

      this.updateWaterToiletsUi();

      if (window.GpxCreatorEditorInstance) {
        window.GpxCreatorEditorInstance.showUndoFeedback(`Trouvé : ${waterCount} point(s) d'eau et ${toiletsCount} toilette(s)`);
      }

    } catch (err) {
      console.warn("Échec requête Eau & Toilettes OSM :", err);
      if (window.GpxCreatorEditorInstance) {
        window.GpxCreatorEditorInstance.showUndoFeedback("⚠️ Info eau & toilettes indisponible temporairement");
      }
    }
  }

  updateWaterToiletsUi() {
    const hudBtn = document.getElementById('btn-toggle-water-toilets');
    if (hudBtn) {
      if (this.waterToiletsActive) {
        hudBtn.className = 'px-3 py-2 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 text-white ring-2 ring-white font-black text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition cursor-pointer';
        hudBtn.innerHTML = `<span>💧</span> <span>${this._waterToiletsSummary || 'Eau & Toilettes : ON'}</span>`;
      } else {
        hudBtn.className = 'px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-md transition cursor-pointer';
        hudBtn.innerHTML = `<span>💧</span> <span>Eau & Toilettes</span>`;
      }
    }

    const hud = document.getElementById('standalone-gpx-hud');
    let legend = document.getElementById('standalone-water-toilets-legend');
    if (this.waterToiletsActive) {
      if (!legend && hud) {
        legend = document.createElement('div');
        legend.id = 'standalone-water-toilets-legend';
        legend.className = 'flex items-center justify-between flex-wrap gap-2.5 text-xs bg-slate-950/90 px-3.5 py-1.5 rounded-2xl border border-sky-500/50 text-slate-200 shadow-sm animate-in fade-in';
        const slopeLegend = document.getElementById('standalone-slope-legend');
        if (slopeLegend) {
          slopeLegend.insertAdjacentElement('afterend', legend);
        } else {
          const header = hud.querySelector('.flex.items-center.justify-between');
          if (header) header.insertAdjacentElement('afterend', legend);
        }
      }
      if (legend) {
        legend.innerHTML = `
          <div class="flex items-center gap-3">
            <span class="font-bold text-sky-400 flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block"></span> 💧 <span>Eau potable :</span> <span class="text-white font-black font-mono text-sm">${this._waterCount || 0}</span></span>
            <span class="text-slate-600">•</span>
            <span class="font-bold text-violet-400 flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-violet-400 inline-block"></span> 🚻 <span>Toilettes :</span> <span class="text-white font-black font-mono text-sm">${this._toiletsCount || 0}</span></span>
          </div>
          <span class="text-[11px] text-slate-400 hidden sm:inline">Survolez ou cliquez pour la distance au sentier</span>
        `;
      }
    } else if (legend) {
      legend.remove();
    }

    const floatBtn = document.getElementById('btn-map-water-toilets');
    if (floatBtn) {
      if (this.waterToiletsActive) {
        floatBtn.classList.add('bg-sky-600', 'text-white', 'border-sky-400', 'ring-2', 'ring-sky-300');
        floatBtn.classList.remove('bg-white/95', 'text-slate-900', 'border-slate-400');
      } else {
        floatBtn.classList.remove('bg-sky-600', 'text-white', 'border-sky-400', 'ring-2', 'ring-sky-300');
        floatBtn.classList.add('bg-white/95', 'text-slate-900', 'border-slate-400');
      }
    }
  }

  // =========================================================================
  // PATRIMOINE HISTORIQUE & CURIOSITÉS TOURISTIQUES (SYMBOLOGIE CLIGNOTANTE)
  // =========================================================================

  _escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  _formatHeritageOsmDetails(tags) {
    if (!tags) return '';
    const parts = [];

    const subject = (tags['memorial:subject'] || tags['subject:fr'] || tags.subject || '').trim();
    if (subject) {
      parts.push(`<div class="text-[11px] font-semibold text-amber-900 mt-1 flex items-start gap-1"><span>🎗️</span><span>Commémore : <strong>${this._escapeHtml(subject)}</strong></span></div>`);
    }

    const CONFLICT_MAP = {
      ww1: 'Première Guerre mondiale (1914-1918)',
      wwi: 'Première Guerre mondiale (1914-1918)',
      world_war_1: 'Première Guerre mondiale (1914-1918)',
      ww2: 'Seconde Guerre mondiale (1939-1945)',
      wwii: 'Seconde Guerre mondiale (1939-1945)',
      world_war_2: 'Seconde Guerre mondiale (1939-1945)',
      resistance: 'Résistance (1940-1945)',
      algerian_war: "Guerre d'Algérie",
      'algerian war': "Guerre d'Algérie",
      indochina_war: "Guerre d'Indochine",
      'indochina war': "Guerre d'Indochine",
      'franco-prussian war': 'Guerre franco-prussienne (1870)',
      franco_prussian_war: 'Guerre franco-prussienne (1870)'
    };
    const conflictRaw = (tags['memorial:conflict'] || tags.conflict || '').trim();
    if (conflictRaw) {
      const conflictLabel = CONFLICT_MAP[conflictRaw.toLowerCase()] || conflictRaw;
      parts.push(`<div class="text-[11px] text-slate-700 mt-0.5 flex items-start gap-1"><span>⚔️</span><span>Conflit : <strong>${this._escapeHtml(conflictLabel)}</strong></span></div>`);
    }

    const inscription = (tags['inscription:fr'] || tags.inscription || '').trim();
    if (inscription) {
      parts.push(`<blockquote class="mt-1.5 text-[11px] text-amber-950 bg-amber-50/90 border-l-2 border-amber-500 px-2 py-1 rounded-r-md italic leading-snug select-text">📜 « ${this._escapeHtml(inscription)} »</blockquote>`);
    }

    const description = (tags['description:fr'] || tags.description || tags['note:fr'] || tags.note || '').trim();
    if (description) {
      parts.push(`<div class="text-[11.5px] text-slate-600 mt-1.5 italic leading-tight bg-slate-50 p-1.5 rounded-lg border border-slate-100 select-text">${this._escapeHtml(description)}</div>`);
    }

    const MATERIAL_MAP = {
      stone: 'Pierre',
      limestone: 'Calcaire',
      granite: 'Granit',
      marble: 'Marbre',
      sandstone: 'Grès',
      bronze: 'Bronze',
      metal: 'Métal',
      iron: 'Fer / Fonte',
      steel: 'Acier',
      wood: 'Bois',
      concrete: 'Béton',
      brick: 'Brique'
    };
    const chips = [];
    if (tags.start_date) chips.push(`⏳ ${this._escapeHtml(tags.start_date)}`);
    const artist = (tags.artist_name || tags.architect || '').trim();
    if (artist) chips.push(`🎨 ${this._escapeHtml(artist)}`);
    const matRaw = (tags.material || '').trim();
    if (matRaw) {
      const matLabel = MATERIAL_MAP[matRaw.toLowerCase()] || matRaw;
      chips.push(`🪨 ${this._escapeHtml(matLabel)}`);
    }
    if (tags.heritage === '2' || tags['heritage:operator'] === 'mhs') {
      chips.push(tags.heritage === '2' ? '🏛️ Classé MH' : (tags.heritage === '3' ? '🏛️ Inscrit MH' : '🏛️ Protégé MH'));
    } else if (tags.heritage === '3') {
      chips.push('🏛️ Inscrit MH');
    }
    if (chips.length > 0) {
      parts.push(`<div class="mt-1.5 flex flex-wrap gap-1">${chips.map(c => `<span class="inline-block px-1.5 py-0.5 rounded bg-amber-100/70 text-amber-900 border border-amber-200/80 text-[10px] font-semibold">${c}</span>`).join('')}</div>`);
    }

    const refMhs = (tags['ref:mhs'] || tags['ref:FR:MHS'] || '').trim();
    const rawSite = (tags.website || tags['contact:website'] || tags.url || '').trim();
    const safeSite = /^https?:\/\//i.test(rawSite) ? rawSite : '';
    if (refMhs || safeSite) {
      const badgeLinks = [];
      if (refMhs) {
        badgeLinks.push(`<a href="https://pop.culture.gouv.fr/notice/merimee/${encodeURIComponent(refMhs)}" target="_blank" rel="noopener noreferrer" style="color:#ffffff" class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-700 hover:bg-amber-800 text-white text-[10px] font-bold transition shadow-2xs">🏛️ Base Mérimée (${this._escapeHtml(refMhs)}) ↗</a>`);
      }
      if (safeSite) {
        badgeLinks.push(`<a href="${this._escapeHtml(safeSite)}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8" class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10px] font-bold transition">🌐 Site officiel ↗</a>`);
      }
      parts.push(`<div class="mt-1.5 flex flex-wrap gap-1">${badgeLinks.join('')}</div>`);
    }

    return parts.join('');
  }

  async toggleHeritageCuriosities(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.heritageActive = forceState;
    } else {
      this.heritageActive = !this.heritageActive;
    }

    if (!this.heritageActive) {
      if (this.heritageLayer && this.map && this.map.hasLayer(this.heritageLayer)) {
        this.map.removeLayer(this.heritageLayer);
      }
      this._heritageCount = 0;
      this.updateHeritageUi();
      return;
    }

    await this.loadHeritageCuriosities();
  }

  async loadHeritageCuriosities() {
    if (!this.map) return;

    if (!this.heritageLayer) {
      this.heritageLayer = L.featureGroup();
    }
    this.heritageLayer.clearLayers();

    // 1. Déterminer la zone de recherche (bbox) autour de la trace active
    let minLat, maxLat, minLon, maxLon;
    const allPts = [];
    if (this.standaloneTracks && this.standaloneTracks.length > 0) {
      this.standaloneTracks.forEach(t => {
        if (t.points && t.points.length > 0) {
          t.points.forEach(p => {
            const lat = p.lat !== undefined ? p.lat : p[0];
            const lon = p.lon !== undefined ? p.lon : (p.lng !== undefined ? p.lng : p[1]);
            allPts.push({ lat, lon });
          });
        }
      });
    }

    if (window.GpxCreatorEditorInstance && Array.isArray(window.GpxCreatorEditorInstance.trackPoints)) {
      window.GpxCreatorEditorInstance.trackPoints.forEach(p => {
        if (p && (p.lat !== undefined || p[0] !== undefined)) {
          const lat = p.lat !== undefined ? p.lat : p[0];
          const lon = p.lon !== undefined ? p.lon : (p.lng !== undefined ? p.lng : p[1]);
          allPts.push({ lat, lon });
        }
      });
    }

    if (allPts.length > 0) {
      minLat = Math.min(...allPts.map(p => p.lat));
      maxLat = Math.max(...allPts.map(p => p.lat));
      minLon = Math.min(...allPts.map(p => p.lon));
      maxLon = Math.max(...allPts.map(p => p.lon));
      // Marge de recherche de ~400 m autour de la trace
      minLat -= 0.0035;
      maxLat += 0.0035;
      minLon -= 0.0045;
      maxLon += 0.0045;
    } else {
      const b = this.map.getBounds();
      minLat = b.getSouth();
      maxLat = b.getNorth();
      minLon = b.getWest();
      maxLon = b.getEast();
    }

    // Protection taille bbox pour API OSM (limite stricte sous les 50 000 nœuds OSM)
    const latSpan = maxLat - minLat;
    const lonSpan = maxLon - minLon;
    const maxAllowedSpan = 0.022; // ~2.2 km
    if (latSpan > maxAllowedSpan || lonSpan > maxAllowedSpan) {
      const mapC = this.map.getCenter();
      const cLat = mapC ? mapC.lat : ((minLat + maxLat) / 2);
      const cLon = mapC ? mapC.lng : ((minLon + maxLon) / 2);
      minLat = cLat - (maxAllowedSpan / 2);
      maxLat = cLat + (maxAllowedSpan / 2);
      minLon = cLon - (maxAllowedSpan / 2);
      maxLon = cLon + (maxAllowedSpan / 2);
    }

    if (window.GpxCreatorEditorInstance) {
      window.GpxCreatorEditorInstance.showUndoFeedback("🏛️ Recherche patrimoine & curiosités...");
    }

    try {
      const url = `https://api.openstreetmap.org/api/0.6/map?bbox=${minLon.toFixed(4)},${minLat.toFixed(4)},${maxLon.toFixed(4)},${maxLat.toFixed(4)}`;
      let resp = await fetch(url);
      if (!resp.ok && resp.status === 400) {
        // En cas de zone urbaine très dense (>50 000 nœuds OSM), réduction automatique de l'emprise
        const smallSpan = 0.012; // ~1.2 km
        const cLat = (minLat + maxLat) / 2;
        const cLon = (minLon + maxLon) / 2;
        const fallbackUrl = `https://api.openstreetmap.org/api/0.6/map?bbox=${(cLon - smallSpan/2).toFixed(4)},${(cLat - smallSpan/2).toFixed(4)},${(cLon + smallSpan/2).toFixed(4)},${(cLat + smallSpan/2).toFixed(4)}`;
        resp = await fetch(fallbackUrl);
      }
      if (!resp.ok) throw new Error("OSM status: " + resp.status);
      const xmlText = await resp.text();
      const parser = new DOMParser();
      const xml = parser.parseFromString(xmlText, 'text/xml');
      const nodes = xml.querySelectorAll('node');
      const ways = xml.querySelectorAll('way');

      const nodeCoords = new Map();
      nodes.forEach(node => {
        const nid = node.getAttribute('id');
        const nlat = parseFloat(node.getAttribute('lat'));
        const nlon = parseFloat(node.getAttribute('lon'));
        if (nid && !isNaN(nlat) && !isNaN(nlon)) {
          nodeCoords.set(nid, { lat: nlat, lon: nlon });
        }
      });

      const extractTags = (el) => {
        const tags = {};
        el.querySelectorAll('tag').forEach(t => {
          const k = t.getAttribute('k');
          if (k) tags[k] = t.getAttribute('v');
        });
        return tags;
      };

      const candidates = [];
      nodes.forEach(node => {
        if (!node.querySelector('tag')) return;
        const lat = parseFloat(node.getAttribute('lat'));
        const lon = parseFloat(node.getAttribute('lon'));
        if (isNaN(lat) || isNaN(lon)) return;
        candidates.push({ osmType: 'node', osmId: node.getAttribute('id') || '', lat, lon, tags: extractTags(node) });
      });
      ways.forEach(way => {
        if (!way.querySelector('tag')) return;
        const nds = way.querySelectorAll('nd');
        let sumLat = 0, sumLon = 0, nPts = 0;
        nds.forEach(nd => {
          const c = nodeCoords.get(nd.getAttribute('ref'));
          if (c) {
            sumLat += c.lat;
            sumLon += c.lon;
            nPts++;
          }
        });
        if (nPts === 0) return;
        candidates.push({
          osmType: 'way',
          osmId: way.getAttribute('id') || '',
          lat: sumLat / nPts,
          lon: sumLon / nPts,
          tags: extractTags(way)
        });
      });

      const MEMORIAL_TYPES = {
        war_memorial: 'Monument aux morts',
        stele: 'Stèle commémorative',
        plaque: 'Plaque commémorative',
        blue_plaque: 'Plaque commémorative',
        cenotaph: 'Cénotaphe',
        statue: 'Statue commémorative',
        bust: 'Buste commémoratif',
        obelisk: 'Obélisque commémoratif',
        stone: 'Pierre commémorative',
        boulder: 'Rocher commémoratif',
        cross: 'Croix commémorative',
        bench: 'Banc commémoratif',
        sculpture: 'Sculpture commémorative',
        stolperstein: 'Pavé de mémoire',
        vehicle: 'Engin / Vestige commémoratif',
        tank: 'Char commémoratif',
        aircraft: 'Appareil commémoratif',
        column: 'Colonne commémorative',
        shrine: 'Chapelle / Autel commémoratif'
      };

      let count = 0;
      const seen = new Set();

      candidates.forEach(({ osmType, osmId, lat, lon, tags }) => {
        const historic = tags.historic;
        const tourism = tags.tourism;
        const natural = tags.natural;
        const heritage = tags.heritage;

        // Détection si c'est un POI patrimonial ou touristique
        const isHistoric = !!historic;
        const isViewpoint = tourism === 'viewpoint';
        const isAttraction = tourism === 'attraction' || tourism === 'artwork' || tourism === 'museum';
        const isNaturalCuriosity = natural === 'cave_entrance' || natural === 'waterfall' || (natural === 'peak' && tags.name) || natural === 'stone';
        const isHeritage = !!heritage;

        if (!isHistoric && !isViewpoint && !isAttraction && !isNaturalCuriosity && !isHeritage) return;

        const key = `${lat.toFixed(5)}_${lon.toFixed(5)}`;
        if (seen.has(key)) return;
        seen.add(key);

        // Distance minimale à la trace active
        let minDist = Infinity;
        if (allPts.length > 0) {
          const ptLoc = L.latLng(lat, lon);
          const step = Math.max(1, Math.floor(allPts.length / 100));
          for (let i = 0; i < allPts.length; i += step) {
            const d = ptLoc.distanceTo(L.latLng(allPts[i].lat, allPts[i].lon));
            if (d < minDist) minDist = d;
          }
        }

        // Catégorisation, Iconographie et Identification précise en français
        let iconEmoji = '🏛️';
        let categoryName = 'Patrimoine historique';
        let specificType = 'Édifice patrimonial';
        let gradient = 'linear-gradient(135deg, #d97706, #b45309)';
        let borderColor = '#fef3c7';

        // 1. Mémoriaux, monuments et commémoration
        if (historic === 'memorial' || tags.memorial) {
          iconEmoji = '🎖️';
          categoryName = 'Mémorial & Commémoration';
          const memKey = (tags.memorial || '').trim().toLowerCase();
          specificType = MEMORIAL_TYPES[memKey] || 'Mémorial commémoratif';
          gradient = 'linear-gradient(135deg, #b45309, #78350f)';
          borderColor = '#fde68a';
        } else if (historic === 'monument') {
          iconEmoji = '🏛️';
          categoryName = 'Monument historique';
          specificType = 'Monument historique';
          gradient = 'linear-gradient(135deg, #d97706, #92400e)';
          borderColor = '#fef3c7';
        }
        // 2. Châteaux, fortifications et militaire
        else if (historic === 'castle') {
          iconEmoji = '🏰';
          categoryName = 'Château & Forteresse';
          specificType = 'Château historique';
          gradient = 'linear-gradient(135deg, #b45309, #78350f)';
          borderColor = '#fde68a';
        } else if (historic === 'fort') {
          iconEmoji = '🏰';
          categoryName = 'Fortification militaire';
          specificType = 'Fort militaire';
          gradient = 'linear-gradient(135deg, #9a3412, #6c2710)';
          borderColor = '#fed7aa';
        } else if (historic === 'battery') {
          iconEmoji = '🛡️';
          categoryName = 'Batterie militaire';
          specificType = 'Batterie militaire côtière';
          gradient = 'linear-gradient(135deg, #9a3412, #6c2710)';
          borderColor = '#fed7aa';
        } else if (historic === 'bunker' || historic === 'pillbox') {
          iconEmoji = '🛡️';
          categoryName = 'Casemate & Blockhaus';
          specificType = 'Blockhaus / Casemate';
          gradient = 'linear-gradient(135deg, #57534e, #292524)';
          borderColor = '#e7e5e4';
        } else if (historic === 'cannon') {
          iconEmoji = '⚔️';
          categoryName = 'Artillerie historique';
          specificType = 'Canon historique';
          gradient = 'linear-gradient(135deg, #78350f, #451a03)';
          borderColor = '#fef3c7';
        } else if (historic === 'city_gate' || historic === 'citywalls') {
          iconEmoji = '🏰';
          categoryName = 'Rempart & Porte historique';
          specificType = 'Porte historique / Rempart';
          gradient = 'linear-gradient(135deg, #b45309, #78350f)';
          borderColor = '#fde68a';
        }
        // 3. Édifices religieux, oratoires, calvaires
        else if (historic === 'church' || tags.building === 'church') {
          iconEmoji = '⛪';
          categoryName = 'Édifice religieux';
          specificType = 'Église historique';
          gradient = 'linear-gradient(135deg, #4338ca, #312e81)';
          borderColor = '#e0e7ff';
        } else if (historic === 'chapel' || tags.building === 'chapel') {
          iconEmoji = '⛪';
          categoryName = 'Chapelle';
          specificType = 'Chapelle historique';
          gradient = 'linear-gradient(135deg, #4338ca, #312e81)';
          borderColor = '#e0e7ff';
        } else if (historic === 'wayside_shrine') {
          iconEmoji = '⛪';
          categoryName = 'Oratoire';
          specificType = 'Oratoire traditionnel';
          gradient = 'linear-gradient(135deg, #4f46e5, #3730a3)';
          borderColor = '#e0e7ff';
        } else if (historic === 'wayside_cross') {
          iconEmoji = '✝️';
          categoryName = 'Calvaire & Croix';
          specificType = 'Croix de chemin / Calvaire';
          gradient = 'linear-gradient(135deg, #6366f1, #4338ca)';
          borderColor = '#e0e7ff';
        } else if (historic === 'monastery' || historic === 'abbey') {
          iconEmoji = '⛪';
          categoryName = 'Abbaye & Monastère';
          specificType = 'Abbaye / Monastère';
          gradient = 'linear-gradient(135deg, #3730a3, #1e1b4b)';
          borderColor = '#c7d2fe';
        }
        // 4. Ruines, archéologie, mégalithes
        else if (historic === 'ruins') {
          iconEmoji = '🪨';
          categoryName = 'Ruines historiques';
          specificType = tags.ruins === 'castle' ? 'Ruines de château' : 'Vestiges / Ruines historiques';
          gradient = 'linear-gradient(135deg, #78716c, #44403c)';
          borderColor = '#f5f5f4';
        } else if (historic === 'archaeological_site') {
          iconEmoji = '🪨';
          categoryName = 'Site archéologique';
          specificType = 'Site archéologique';
          gradient = 'linear-gradient(135deg, #78716c, #44403c)';
          borderColor = '#f5f5f4';
        } else if (historic === 'dolmen') {
          iconEmoji = '🪨';
          categoryName = 'Mégalithe & Dolmen';
          specificType = 'Dolmen préhistorique';
          gradient = 'linear-gradient(135deg, #78716c, #292524)';
          borderColor = '#f5f5f4';
        } else if (historic === 'menhir') {
          iconEmoji = '🪨';
          categoryName = 'Mégalithe & Menhir';
          specificType = 'Menhir préhistorique';
          gradient = 'linear-gradient(135deg, #78716c, #292524)';
          borderColor = '#f5f5f4';
        } else if (historic === 'tomb') {
          iconEmoji = '🪦';
          categoryName = 'Sépulture historique';
          specificType = 'Tombe / Sépulture historique';
          gradient = 'linear-gradient(135deg, #57534e, #292524)';
          borderColor = '#e7e5e4';
        }
        // 5. Petit patrimoine rural, moulins, fours, lavoirs
        else if (historic === 'mill' || historic === 'windmill' || historic === 'watermill') {
          iconEmoji = '🌾';
          categoryName = 'Moulin traditionnel';
          specificType = historic === 'windmill' ? 'Moulin à vent' : (historic === 'watermill' ? 'Moulin à eau' : 'Moulin historique');
          gradient = 'linear-gradient(135deg, #d97706, #92400e)';
          borderColor = '#fde68a';
        } else if (historic === 'lime_kiln') {
          iconEmoji = '🛖';
          categoryName = 'Four à chaux';
          specificType = 'Ancien four à chaux';
          gradient = 'linear-gradient(135deg, #ea580c, #9a3412)';
          borderColor = '#fed7aa';
        } else if (historic === 'washhouse') {
          iconEmoji = '💧';
          categoryName = 'Lavoir traditionnel';
          specificType = 'Lavoir d\'époque';
          gradient = 'linear-gradient(135deg, #0284c7, #0369a1)';
          borderColor = '#bae6fd';
        } else if (historic === 'fountain' || tags.amenity === 'fountain') {
          iconEmoji = '💧';
          categoryName = 'Fontaine historique';
          specificType = 'Fontaine d\'époque';
          gradient = 'linear-gradient(135deg, #0284c7, #0369a1)';
          borderColor = '#bae6fd';
        } else if (historic === 'tower') {
          iconEmoji = '🗼';
          categoryName = 'Tour de guet / Donjon';
          specificType = 'Tour de guet historique';
          gradient = 'linear-gradient(135deg, #b45309, #78350f)';
          borderColor = '#fde68a';
        } else if (historic === 'building' || historic === 'manor') {
          iconEmoji = '🛖';
          categoryName = 'Bâti remarquable & Borie';
          specificType = tags.building === 'hut' ? 'Borie en pierre sèche' : 'Bâti traditionnel remarquable';
          gradient = 'linear-gradient(135deg, #ea580c, #c2410c)';
          borderColor = '#ffedd5';
        } else if (historic === 'aqueduct') {
          iconEmoji = '🏛️';
          categoryName = 'Aqueduc';
          specificType = 'Aqueduc historique';
          gradient = 'linear-gradient(135deg, #0284c7, #1e3a8a)';
          borderColor = '#bfdbfe';
        } else if (historic === 'bridge') {
          iconEmoji = '🌉';
          categoryName = 'Pont historique';
          specificType = 'Pont d\'époque';
          gradient = 'linear-gradient(135deg, #475569, #1e293b)';
          borderColor = '#cbd5e1';
        } else if (historic === 'milestone' || historic === 'boundary_stone') {
          iconEmoji = '🪧';
          categoryName = 'Borne historique';
          specificType = 'Borne historique / Milliaire';
          gradient = 'linear-gradient(135deg, #78716c, #44403c)';
          borderColor = '#f5f5f4';
        }
        // 6. Tourisme & Panoramas
        else if (isViewpoint) {
          iconEmoji = '👁️';
          categoryName = 'Belvédère & Point de vue';
          specificType = 'Belvédère / Table d\'orientation';
          gradient = 'linear-gradient(135deg, #0284c7, #0369a1)';
          borderColor = '#bae6fd';
        } else if (isAttraction) {
          iconEmoji = tourism === 'artwork' ? '🎨' : '🌟';
          categoryName = tourism === 'artwork' ? 'Œuvre d\'art & Sculpture' : 'Curiosité touristique';
          specificType = tourism === 'artwork' ? 'Sculpture / Œuvre d\'art' : 'Site touristique d\'intérêt';
          gradient = 'linear-gradient(135deg, #9333ea, #6b21a8)';
          borderColor = '#f3e8ff';
        } else if (tourism === 'museum') {
          iconEmoji = '🏛️';
          categoryName = 'Musée & Exposition';
          specificType = 'Musée / Espace culturel';
          gradient = 'linear-gradient(135deg, #7c3aed, #4c1d95)';
          borderColor = '#ede9fe';
        }
        // 7. Curiosités naturelles
        else if (natural === 'cave_entrance') {
          iconEmoji = '🕳️';
          categoryName = 'Grotte & Cavité naturelle';
          specificType = 'Entrée de grotte / Aven';
          gradient = 'linear-gradient(135deg, #475569, #1e293b)';
          borderColor = '#cbd5e1';
        } else if (natural === 'waterfall') {
          iconEmoji = '💧';
          categoryName = 'Cascade remarquable';
          specificType = 'Cascade naturelle';
          gradient = 'linear-gradient(135deg, #0d9488, #0f766e)';
          borderColor = '#ccfbf1';
        } else if (natural === 'peak') {
          iconEmoji = '⛰️';
          categoryName = 'Sommet remarquable';
          specificType = 'Sommet / Pic';
          gradient = 'linear-gradient(135deg, #059669, #047857)';
          borderColor = '#d1fae5';
        } else if (natural === 'stone' || natural === 'rock') {
          iconEmoji = '🪨';
          categoryName = 'Rocher remarquable';
          specificType = 'Rocher singulier / Chaos rocheux';
          gradient = 'linear-gradient(135deg, #78716c, #44403c)';
          borderColor = '#f5f5f4';
        } else if (isHeritage) {
          iconEmoji = '🏛️';
          categoryName = 'Patrimoine classé';
          specificType = 'Édifice ou site classé';
          gradient = 'linear-gradient(135deg, #d97706, #b45309)';
          borderColor = '#fef3c7';
        }

        const rawName = (tags['name:fr'] || tags.name || '').trim();
        const subjectName = (tags['memorial:subject'] || tags['subject:fr'] || tags.subject || '').trim();
        const isUnnamed = !rawName;
        const name = rawName || (subjectName ? `${specificType} — ${subjectName}` : (specificType || categoryName));
        const osmDetailsHtml = this._formatHeritageOsmDetails(tags);

        count++;

        // Distance formatée
        let distMsg = '';
        if (minDist !== Infinity) {
          if (minDist < 1000) {
            distMsg = `<div class="mt-1 text-[11px] font-bold text-amber-600 flex items-center gap-1"><span>📏</span> À ~${Math.round(minDist)} m de votre trace GPX</div>`;
          } else {
            distMsg = `<div class="mt-1 text-[11px] text-slate-500 flex items-center gap-1"><span>📏</span> À ${(minDist/1000).toFixed(1)} km de votre trace GPX</div>`;
          }
        }

        const iconHtml = `
          <div class="heritage-pulse-marker" style="width: 38px; height: 38px;">
            <div class="heritage-pulse-badge" style="background:${gradient}; border-color:${borderColor};">
              ${iconEmoji}
            </div>
          </div>
        `;

        const icon = L.divIcon({
          html: iconHtml,
          className: 'heritage-custom-div-icon',
          iconSize: [38, 38],
          iconAnchor: [19, 19],
          popupAnchor: [0, -22]
        });

        const safeKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeNameAttr = this._escapeHtml(JSON.stringify(name));
        const safeNameHtml = this._escapeHtml(name);
        const panoFallbackUrl = `https://api.panoramax.xyz/#focus=map&map=18/${lat.toFixed(5)}/${lon.toFixed(5)}`;
        const webSearchUrl = `https://www.google.com/search?q=${encodeURIComponent(name)}`;
        const osmUrl = osmId ? `https://www.openstreetmap.org/${osmType}/${encodeURIComponent(osmId)}` : '';

        const popupEl = document.createElement('div');
        popupEl.className = 'p-1 min-w-[225px] max-w-[300px] text-slate-800';
        popupEl.style.maxHeight = '330px';
        popupEl.style.overflowY = 'auto';
        popupEl.style.paddingRight = '4px';
        popupEl.innerHTML = `
          <div class="flex items-center gap-1.5 font-black text-xs text-amber-700 border-b border-amber-200/80 pb-1.5 mb-1.5 uppercase tracking-wide">
            <span>${iconEmoji}</span> <span>${categoryName}</span>
          </div>

          <div class="font-black text-sm text-slate-900 leading-snug">${safeNameHtml}</div>
          ${isUnnamed ? `<div class="text-[10.5px] text-slate-400 italic mt-0.5">${this._escapeHtml(specificType)} répertorié(e) sur le sentier</div>` : ''}

          ${osmDetailsHtml}
          ${distMsg}

          <div id="heritage-enrich-${safeKey}" class="empty:hidden"></div>

          <div class="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-1.5 text-[10px]">
            <a id="heritage-pano-link-${safeKey}" href="${panoFallbackUrl}" target="_blank" rel="noopener noreferrer" style="color:#0369a1" class="px-1.5 py-0.5 rounded bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 font-semibold transition" title="Voir les photos géolocalisées autour de ce point">📷 Panoramax ↗</a>
            <a id="heritage-web-link-${safeKey}" href="${webSearchUrl}" target="_blank" rel="noopener noreferrer" style="color:#334155" class="px-1.5 py-0.5 rounded bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold transition" title="Rechercher ce lieu sur le Web">🔎 Web ↗</a>
            ${osmUrl ? `<a href="${osmUrl}" target="_blank" rel="noopener noreferrer" style="color:#047857" class="px-1.5 py-0.5 rounded bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold transition" title="Consulter ou compléter la fiche OpenStreetMap">🗺️ OSM ↗</a>` : ''}
          </div>

          <div class="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2">
            <button type="button" title="Cliquer pour copier les coordonnées GPS (${lat.toFixed(5)}, ${lon.toFixed(5)})" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 hover:border-emerald-300 text-[10.5px] font-mono font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs active:scale-95 group" onclick="window.MapManagerInstance.copyGpsCoords(${lat.toFixed(5)}, ${lon.toFixed(5)}, this)"><span style="font-size: 12px;">📋</span> <span>${lat.toFixed(5)}, ${lon.toFixed(5)}</span></button>
            <button type="button" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] shadow transition cursor-pointer flex items-center gap-1" onclick="window.MapManagerInstance.addHeritageAsWaypoint(${safeNameAttr}, ${lat}, ${lon})">
              <span>➕</span> <span>Jalon</span>
            </button>
          </div>
        `;

        const marker = L.marker([lat, lon], { icon })
          .bindPopup(popupEl, { autoPanPaddingTopLeft: [15, 78], autoPanPaddingBottomRight: [15, 35], maxWidth: 325 })
          .bindTooltip(safeNameHtml, {
            permanent: false,
            direction: 'top',
            offset: [0, -18],
            className: 'heritage-tooltip-label'
          });

        marker.on('popupopen', () => {
          if (marker._enrichData) {
            this._renderHeritageEnrichmentCard(safeKey, name, marker._enrichData, marker);
          } else if (!marker._enrichChecked) {
            this.enrichHeritageMarker(safeKey, name, rawName, tags, marker, lat, lon);
          }
        });

        this.heritageLayer.addLayer(marker);
      });

      this._heritageCount = count;

      if (this.map && !this.map.hasLayer(this.heritageLayer)) {
        this.map.addLayer(this.heritageLayer);
      }

      this.updateHeritageUi();

      if (window.GpxCreatorEditorInstance) {
        if (count === 0) {
          window.GpxCreatorEditorInstance.showUndoFeedback("🏛️ Aucun élément de patrimoine répertorié dans ce secteur");
        } else {
          window.GpxCreatorEditorInstance.showUndoFeedback(`🏛️ ${count} élément(s) de patrimoine trouvés`);
        }
      }

    } catch (err) {
      console.warn("Échec requête Patrimoine OSM :", err);
      if (window.GpxCreatorEditorInstance) {
        window.GpxCreatorEditorInstance.showUndoFeedback("⚠️ Info patrimoine indisponible (serveur OSM occupé ou hors ligne)");
      }
    }
  }

  updateHeritageUi() {
    const hudBtn = document.getElementById('btn-toggle-heritage-hud');
    if (hudBtn) {
      if (this.heritageActive) {
        hudBtn.className = 'px-2.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-500 text-white font-black ring-2 ring-amber-300 text-xs flex items-center gap-1.5 shadow-lg shadow-amber-500/30 transition cursor-pointer';
        hudBtn.innerHTML = `<span class="animate-bounce">🏛️</span> <span>Patrimoine (${this._heritageCount})</span>`;
      } else {
        hudBtn.className = 'px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer';
        hudBtn.innerHTML = `<span>🏛️</span> <span>Patrimoine</span>`;
      }
    }

    const editBtn = document.getElementById('btn-toggle-edit-heritage');
    if (editBtn) {
      if (this.heritageActive) {
        editBtn.className = 'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition bg-amber-600 text-white ring-2 ring-amber-300 shadow-sm flex items-center gap-1';
        editBtn.innerHTML = `<span>🏛️</span> <span>Patrimoine (${this._heritageCount})</span>`;
      } else {
        editBtn.className = 'px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition bg-slate-700 text-amber-200 hover:text-white flex items-center gap-1';
        editBtn.innerHTML = `<span>🏛️</span> <span>Patrimoine</span>`;
      }
    }
  }

  copyGpsCoords(lat, lon, btnEl) {
    const coordsStr = `${Number(lat).toFixed(5)}, ${Number(lon).toFixed(5)}`;
    const showFeedback = () => {
      if (btnEl) {
        const origHtml = btnEl.innerHTML;
        const origClass = btnEl.className;
        btnEl.innerHTML = `<span>✅</span> <span class="font-bold text-emerald-700">Copié !</span>`;
        btnEl.classList.remove('bg-slate-100', 'text-slate-700');
        btnEl.classList.add('bg-emerald-100', 'border-emerald-400', 'text-emerald-800');
        setTimeout(() => {
          btnEl.innerHTML = origHtml;
          btnEl.className = origClass;
        }, 1800);
      }
      const msg = `📋 Position GPS copiée : ${coordsStr}`;
      if (window.App && typeof window.App.showToast === 'function') {
        window.App.showToast(msg, 'info');
      } else if (window.GpxCreatorEditorInstance && typeof window.GpxCreatorEditorInstance.showUndoFeedback === 'function') {
        window.GpxCreatorEditorInstance.showUndoFeedback(msg);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(coordsStr).then(showFeedback).catch(() => {
        this._fallbackCopyText(coordsStr);
        showFeedback();
      });
    } else {
      this._fallbackCopyText(coordsStr);
      showFeedback();
    }
  }

  _fallbackCopyText(text) {
    try {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      textArea.style.position = 'fixed';
      textArea.style.left = '-9999px';
      textArea.style.top = '0';
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    } catch (e) {
      console.warn('Echec copie presse-papier :', e);
    }
  }

  addHeritageAsWaypoint(name, lat, lon) {
    if (window.GpxCreatorEditorInstance && window.GpxCreatorEditorInstance.mode === 'edit') {
      window.GpxCreatorEditorInstance.promptWaypointLabel({
        lat: lat,
        lng: lon,
        ele: 0,
        name: name
      });
      return;
    }

    // Sinon, ajout direct au tracé standalone actif
    const track = this.standaloneHike || (this.standaloneTracks && this.standaloneTracks[0]);
    if (!track) {
      alert("⚠️ Aucune trace GPX active pour rattacher ce jalon.");
      return;
    }

    if (!track.waypoints) track.waypoints = [];
    track.waypoints.push({
      name: name,
      lat: lat,
      lon: lon,
      ele: 0
    });

    if (track.layer) {
      const assignedColor = track.color || '#0284c7';
      const wptMarker = L.marker([lat, lon], {
        icon: L.divIcon({
          className: 'standalone-wpt-pin',
          html: `
            <div style="position:relative; width:26px; height:26px;">
              <div style="background:${assignedColor}; color:white; width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:12px; border:2px solid white; box-shadow:0 3px 8px rgba(0,0,0,0.45);">
                📍
              </div>
              <div class="standalone-wpt-label wp-poi-badge" style="position:absolute; left:29px; top:1px; white-space:nowrap; background:rgba(15,23,42,0.92); color:#f8fafc; font-size:11px; font-weight:800; padding:2px 7px; border-radius:6px; border:1px solid ${assignedColor}; box-shadow:0 2px 6px rgba(0,0,0,0.35); pointer-events:none; max-width:240px; overflow:hidden; text-overflow:ellipsis;">
                <span class="wpt-badge-name">${name}</span>
              </div>
            </div>
          `,
          iconSize: [26, 26],
          iconAnchor: [13, 13]
        })
      });
      track.layer.addLayer(wptMarker);
      if (!track.waypointMarkers) track.waypointMarkers = [];
      track.waypointMarkers.push(wptMarker);
    }

    this.showStandaloneGpxHud();
    if (window.GpxCreatorEditorInstance) {
      window.GpxCreatorEditorInstance.showUndoFeedback(`✅ Jalon "${name}" ajouté à la randonnée !`);
    }
  }

  // =========================================================================
  // ENRICHISSEMENT MULTI-SOURCES PATRIMOINE (WIKIPÉDIA / WIKIDATA / PANORAMAX / COMMUNE)
  // =========================================================================
  enablePatrimoineWikipedia = true;

  async _fetchJsonWithTimeout(url, timeoutMs = 6000) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, {
        headers: { Accept: 'application/json' },
        signal: ctrl ? ctrl.signal : undefined
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  _resolveDirectWikiRef(rawWiki) {
    if (!rawWiki || typeof rawWiki !== 'string') return null;
    let lang = 'fr';
    let title = rawWiki.trim();
    if (!title) return null;
    if (title.startsWith('http://') || title.startsWith('https://')) {
      const match = title.match(/([a-z]{2})\.wikipedia\.org\/wiki\/(.+)/i);
      if (match) {
        lang = match[1].toLowerCase();
        title = decodeURIComponent(match[2]);
      }
    } else if (title.includes(':')) {
      const parts = title.split(':');
      lang = parts[0].toLowerCase();
      title = parts.slice(1).join(':').trim();
    }
    return { lang, title: title.replace(/_/g, ' ') };
  }

  async _fetchWikidataEntity(qid) {
    if (!qid || typeof qid !== 'string' || !/^Q\d+$/.test(qid.trim())) return null;
    const id = qid.trim();
    const wUrl = `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${id}&props=sitelinks|descriptions|labels|claims&languages=fr|en&sitefilter=frwiki|enwiki&format=json&origin=*`;
    const data = await this._fetchJsonWithTimeout(wUrl, 6000);
    const entity = data && data.entities && data.entities[id];
    if (!entity) return null;

    let wikiRef = null;
    if (entity.sitelinks) {
      if (entity.sitelinks.frwiki) wikiRef = { lang: 'fr', title: entity.sitelinks.frwiki.title };
      else if (entity.sitelinks.enwiki) wikiRef = { lang: 'en', title: entity.sitelinks.enwiki.title };
    }
    const label = (entity.labels && ((entity.labels.fr && entity.labels.fr.value) || (entity.labels.en && entity.labels.en.value))) || '';
    const description = (entity.descriptions && ((entity.descriptions.fr && entity.descriptions.fr.value) || (entity.descriptions.en && entity.descriptions.en.value))) || '';
    const p18Arr = entity.claims && entity.claims.P18;
    const p18File = (Array.isArray(p18Arr) && p18Arr[0] && p18Arr[0].mainsnak && p18Arr[0].mainsnak.datavalue)
      ? p18Arr[0].mainsnak.datavalue.value
      : null;

    return { qid: id, label, description, wikiRef, p18File };
  }

  async _fetchCommonsFileThumb(rawCommons) {
    if (!rawCommons || typeof rawCommons !== 'string') return null;
    const val = rawCommons.trim();
    if (!val) return null;

    let apiUrl = '';
    if (/^Category:/i.test(val)) {
      apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=${encodeURIComponent(val)}&gcmtype=file&gcmlimit=1&prop=imageinfo&iiprop=url&iiurlwidth=360&format=json&origin=*`;
    } else {
      const fileTitle = /^File:/i.test(val) ? val : `File:${val}`;
      apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(fileTitle)}&prop=imageinfo&iiprop=url&iiurlwidth=360&format=json&origin=*`;
    }
    const data = await this._fetchJsonWithTimeout(apiUrl, 6000);
    const pages = data && data.query && data.query.pages;
    if (!pages) return null;
    for (const p of Object.values(pages)) {
      const ii = p && p.imageinfo && p.imageinfo[0];
      if (ii && (ii.thumburl || ii.url)) {
        return {
          thumbUrl: ii.thumburl || ii.url,
          viewerUrl: ii.descriptionurl || ii.url,
          sourceLabel: 'Photo Wikimedia Commons'
        };
      }
    }
    return null;
  }

  async _fetchPanoramaxPhoto(lat, lon) {
    if (isNaN(lat) || isNaN(lon)) return null;
    const url = `https://api.panoramax.xyz/api/search?place_position=${lon.toFixed(6)},${lat.toFixed(6)}&place_distance=0-50&limit=3`;
    const data = await this._fetchJsonWithTimeout(url, 6000);
    const features = data && Array.isArray(data.features) ? data.features : [];
    for (const f of features) {
      const assets = f && f.assets;
      const thumbUrl = (assets && ((assets.thumb && assets.thumb.href) || (assets.sd && assets.sd.href))) || null;
      if (!thumbUrl || !/^https?:\/\//i.test(thumbUrl)) continue;
      const rawDt = f.properties && f.properties.datetime;
      let dateStr = '';
      if (rawDt) {
        const d = new Date(rawDt);
        if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString('fr-FR');
      }
      const viewerUrl = `https://api.panoramax.xyz/#focus=pic&pic=${encodeURIComponent(f.id)}&xyz=18/${lat.toFixed(5)}/${lon.toFixed(5)}`;
      return {
        thumbUrl,
        viewerUrl,
        dateStr,
        sourceLabel: dateStr ? `Photo terrain Panoramax (${dateStr})` : 'Photo terrain Panoramax'
      };
    }
    return null;
  }

  async _fetchCommonsGeoPhoto(lat, lon) {
    if (isNaN(lat) || isNaN(lon)) return null;
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${lat}|${lon}&ggsradius=45&ggsnamespace=6&ggslimit=2&prop=imageinfo&iiprop=url&iiurlwidth=360&format=json&origin=*`;
    const data = await this._fetchJsonWithTimeout(url, 6000);
    const pages = data && data.query && data.query.pages;
    if (!pages) return null;
    for (const p of Object.values(pages)) {
      const ii = p && p.imageinfo && p.imageinfo[0];
      if (ii && (ii.thumburl || ii.url)) {
        return {
          thumbUrl: ii.thumburl || ii.url,
          viewerUrl: ii.descriptionurl || ii.url,
          sourceLabel: 'Photo géolocalisée Commons'
        };
      }
    }
    return null;
  }

  async _fetchCommuneForHeritage(lat, lon) {
    if (isNaN(lat) || isNaN(lon)) return null;
    const isFrance = (lat >= 41.0 && lat <= 51.5 && lon >= -5.5 && lon <= 10.0);
    if (!isFrance) return null;
    if (!this._heritageCommuneCache) this._heritageCommuneCache = new Map();
    const cacheKey = `${lat.toFixed(3)}_${lon.toFixed(3)}`;
    if (this._heritageCommuneCache.has(cacheKey)) return this._heritageCommuneCache.get(cacheKey);
    const url = `https://geo.api.gouv.fr/communes?lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}&fields=nom,codeDepartement&format=json`;
    const data = await this._fetchJsonWithTimeout(url, 4000);
    const nom = (Array.isArray(data) && data[0] && data[0].nom) ? data[0].nom : null;
    this._heritageCommuneCache.set(cacheKey, nom);
    return nom;
  }

  async _resolveWikiOrWikidata(rawWiki, rawQid) {
    const directRef = this._resolveDirectWikiRef(rawWiki);
    if (directRef) {
      const summary = await this.fetchWikipediaSummary(directRef);
      if (summary) return Object.assign({ source: 'Wikipédia' }, summary);
    }
    const wd = await this._fetchWikidataEntity(rawQid);
    if (!wd) return null;
    if (wd.wikiRef) {
      const summary = await this.fetchWikipediaSummary(wd.wikiRef);
      if (summary) return Object.assign({ source: 'Wikipédia' }, summary);
    }
    if (wd.description || wd.p18File) {
      const thumbInfo = wd.p18File ? await this._fetchCommonsFileThumb(wd.p18File) : null;
      return {
        title: wd.label || wd.qid,
        extract: wd.description || '',
        thumbnail: thumbInfo ? thumbInfo.thumbUrl : null,
        url: `https://www.wikidata.org/wiki/${wd.qid}`,
        source: 'Wikidata'
      };
    }
    return null;
  }

  async _fetchGeoWikiFallback(rawName, lat, lon) {
    if (!rawName || rawName.length < 4 || isNaN(lat) || isNaN(lon)) return null;
    const STOPS = new Set([
      'statue', 'stele', 'plaque', 'memorial', 'chapelle', 'eglise', 'fontaine',
      'monument', 'morts', 'croix', 'tour', 'fort', 'chateau', 'ruines', 'place',
      'parc', 'pont', 'lavoir', 'moulin', 'grotte', 'table', 'orientation'
    ]);
    const tokenize = (s) => s
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(t => t.length >= 4 && !STOPS.has(t));
    const nameTokens = tokenize(rawName);
    if (nameTokens.length === 0) return null;

    const url = `https://fr.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lon}&gsradius=40&gslimit=3&format=json&origin=*`;
    const data = await this._fetchJsonWithTimeout(url, 4500);
    const items = (data && data.query && data.query.geosearch) || [];
    for (const item of items) {
      if (!item || Number(item.dist) > 35 || !item.title) continue;
      const titleTokens = new Set(tokenize(item.title));
      if (nameTokens.some(tok => titleTokens.has(tok))) {
        const summary = await this.fetchWikipediaSummary({ lang: 'fr', title: item.title });
        if (summary) return Object.assign({ source: 'Wikipédia (à proximité)' }, summary);
      }
    }
    return null;
  }

  async enrichHeritageMarkerWithWiki(safeKey, name, tags, marker, lat, lon) {
    const rawName = (tags && (tags['name:fr'] || tags.name)) || '';
    return this.enrichHeritageMarker(safeKey, name, rawName, tags, marker, lat, lon);
  }

  async enrichHeritageMarker(safeKey, name, rawName, tags, marker, lat, lon) {
    if (marker._enrichChecked) return;
    marker._enrichChecked = true;
    tags = tags || {};

    const container = document.getElementById(`heritage-enrich-${safeKey}`);
    if (container) {
      container.innerHTML = `<div class="mt-2 text-[10.5px] text-amber-700/80 italic">⏳ Recherche d'infos &amp; photo terrain…</div>`;
    }

    try {
      const resolvePhoto = async () => {
        const rawImg = (tags.image || '').trim();
        if (/^https?:\/\/.+\.(jpe?g|png|webp|gif)(\?.*)?$/i.test(rawImg)) {
          return { thumbUrl: rawImg, viewerUrl: rawImg, sourceLabel: 'Photo liée OSM' };
        }
        if (tags.wikimedia_commons) {
          const cf = await this._fetchCommonsFileThumb(tags.wikimedia_commons);
          if (cf) return cf;
        }
        const pano = await this._fetchPanoramaxPhoto(lat, lon);
        if (pano) return pano;
        return await this._fetchCommonsGeoPhoto(lat, lon);
      };

      const [directSummary0, subjectSummary0, fieldPhoto, commune] = await Promise.all([
        this.enablePatrimoineWikipedia
          ? this._resolveWikiOrWikidata(tags.wikipedia || tags['wikipedia:fr'] || tags['wikipedia:en'], tags.wikidata)
          : Promise.resolve(null),
        this.enablePatrimoineWikipedia
          ? this._resolveWikiOrWikidata(tags['subject:wikipedia'] || tags['subject:wikipedia:fr'] || tags['subject:wikipedia:en'], tags['subject:wikidata'])
          : Promise.resolve(null),
        resolvePhoto(),
        this._fetchCommuneForHeritage(lat, lon)
      ]);

      let directSummary = directSummary0;
      const subjectSummary = (subjectSummary0 && (!directSummary || subjectSummary0.title !== directSummary.title))
        ? subjectSummary0
        : null;

      if (this.enablePatrimoineWikipedia && !directSummary && !subjectSummary && rawName) {
        directSummary = await this._fetchGeoWikiFallback(rawName, lat, lon);
      }

      marker._enrichData = { directSummary, subjectSummary, fieldPhoto, commune };
      this._renderHeritageEnrichmentCard(safeKey, name, marker._enrichData, marker);
    } catch (e) {
      if (container) container.innerHTML = '';
    }
  }

  _renderHeritageEnrichmentCard(safeKey, name, enrichData, marker = null) {
    const container = document.getElementById(`heritage-enrich-${safeKey}`);
    const data = enrichData || {};

    const panoLink = document.getElementById(`heritage-pano-link-${safeKey}`);
    if (panoLink && data.fieldPhoto && data.fieldPhoto.viewerUrl && /^https?:\/\//i.test(data.fieldPhoto.viewerUrl)) {
      panoLink.href = data.fieldPhoto.viewerUrl;
    }
    const webLink = document.getElementById(`heritage-web-link-${safeKey}`);
    if (webLink && data.commune) {
      webLink.href = `https://www.google.com/search?q=${encodeURIComponent(`${name} ${data.commune}`)}`;
    }

    if (!container || container.dataset.rendered === '1') return;

    const blocks = [];

    if (data.commune) {
      blocks.push(`<div class="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1"><span>📍</span><span>Commune : <strong class="text-slate-700">${this._escapeHtml(data.commune)}</strong></span></div>`);
    }

    const wikiThumb = data.directSummary && data.directSummary.thumbnail;
    if (data.fieldPhoto && data.fieldPhoto.thumbUrl && !wikiThumb) {
      const safeThumb = this._escapeHtml(data.fieldPhoto.thumbUrl);
      const safeViewer = this._escapeHtml(data.fieldPhoto.viewerUrl || data.fieldPhoto.thumbUrl);
      const safeSrc = this._escapeHtml(data.fieldPhoto.sourceLabel || 'Photo terrain');
      blocks.push(`
        <div class="mt-2 rounded-lg overflow-hidden border border-amber-200/80 bg-slate-100 shadow-2xs">
          <a href="${safeViewer}" target="_blank" rel="noopener noreferrer" class="block group" title="Ouvrir la photo en grand">
            <img src="${safeThumb}" class="w-full h-20 object-cover group-hover:opacity-95 transition" alt="${this._escapeHtml(name)}" onerror="this.closest('div').style.display='none'"/>
            <div class="px-2 py-0.5 bg-slate-900/80 text-white text-[9.5px] font-semibold flex items-center justify-between">
              <span>📷 ${safeSrc}</span><span>↗</span>
            </div>
          </a>
        </div>
      `);
    }

    const renderWikiBox = (summary, headingLabel, compact = false) => {
      if (!summary || (!summary.extract && !summary.thumbnail)) return '';
      const safeUrl = /^https?:\/\//i.test(summary.url || '') ? this._escapeHtml(summary.url) : '#';
      const safeTitle = this._escapeHtml(summary.title || '');
      const safeExtract = this._escapeHtml(summary.extract || '');
      const thumbImgClass = compact
        ? 'max-h-20 w-auto max-w-full object-contain rounded shadow-xs'
        : 'w-full h-16 object-cover rounded shadow-xs';
      const thumbHtml = summary.thumbnail ? `
        <div class="mb-1.5 rounded overflow-hidden max-h-20 bg-slate-100 flex items-center justify-center border border-amber-200/50">
          <img src="${this._escapeHtml(summary.thumbnail)}" class="${thumbImgClass}" alt="${safeTitle}" onerror="this.parentElement.style.display='none'"/>
        </div>
      ` : '';
      return `
        <div class="mt-2 pt-2 border-t border-amber-200/80 bg-gradient-to-b from-amber-50/90 to-amber-100/50 px-2 py-1.5 rounded-lg shadow-inner">
          <div class="flex items-center justify-between text-[11px] font-bold text-slate-800 mb-1">
            <span class="flex items-center gap-1 text-amber-900 font-black"><span>${compact ? '🎗️' : '📖'}</span> <span>${this._escapeHtml(headingLabel)}</span></span>
            <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8" class="text-[10px] text-blue-600 hover:text-blue-800 hover:underline flex items-center gap-0.5 font-bold">
              <span>Voir fiche</span> <span>↗</span>
            </a>
          </div>
          ${compact && safeTitle ? `<div class="text-[11px] font-bold text-slate-900 mb-0.5">${safeTitle}</div>` : ''}
          ${thumbHtml}
          ${safeExtract ? `<div class="text-[11px] text-slate-700 leading-snug ${compact ? 'line-clamp-2' : 'line-clamp-3'} font-normal select-text">${safeExtract}</div>` : ''}
        </div>
      `;
    };

    if (data.directSummary) {
      blocks.push(renderWikiBox(data.directSummary, data.directSummary.source || 'Wikipédia', false));
    }
    if (data.subjectSummary) {
      blocks.push(renderWikiBox(data.subjectSummary, `Sujet commémoré (${data.subjectSummary.source || 'Wikipédia'})`, true));
    }

    container.innerHTML = blocks.join('');
    container.dataset.rendered = '1';
    if (blocks.length > 0) {
      container.classList.remove('empty:hidden');
    }
    const popup = marker && marker.getPopup && marker.getPopup();
    if (popup && popup.isOpen && popup.isOpen()) {
      try {
        popup.update();
      } catch (e) {}
    }
  }

  async resolveWikipediaReference(name, tags) {
    if (!this.enablePatrimoineWikipedia) return null;
    if (!tags) tags = {};
    const direct = this._resolveDirectWikiRef(tags.wikipedia || tags['wikipedia:fr'] || tags['wikipedia:en']);
    if (direct) return direct;
    const wd = await this._fetchWikidataEntity(tags.wikidata);
    return (wd && wd.wikiRef) ? wd.wikiRef : null;
  }

  async fetchWikipediaSummary(wikiRef) {
    if (!wikiRef || !wikiRef.title) return null;
    const lang = wikiRef.lang || 'fr';
    const encTitle = encodeURIComponent(wikiRef.title.replace(/ /g, '_'));
    const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encTitle}`;
    const data = await this._fetchJsonWithTimeout(url, 6000);
    if (!data || data.type === 'disambiguation' || !data.extract) return null;
    return {
      title: data.title || wikiRef.title,
      extract: data.extract,
      description: data.description || '',
      thumbnail: (data.thumbnail && data.thumbnail.source) ? data.thumbnail.source : null,
      url: (data.content_urls && data.content_urls.desktop) ? data.content_urls.desktop.page : `https://${lang}.wikipedia.org/wiki/${encTitle}`
    };
  }

  // =========================================================================
  // FUSION DE 2 TRACES GPX
  // =========================================================================

  openMergeModal() {
    if (!this.standaloneTracks || this.standaloneTracks.length < 2) {
      alert("⚠️ La fusion nécessite au moins 2 traces GPX chargées sur la carte.\n\nVeuillez d'abord cliquer sur « Charger 1 à 3 traces GPX » pour ajouter une seconde trace.");
      return;
    }

    this._mergeTrack1Idx = 0;
    this._mergeTrack2Idx = 1;
    this._mergeReverseTrack1 = false;
    this._mergeReverseTrack2 = false;
    this._mergeMode = 'autoroute'; // 'autoroute' ou 'straight'

    let modal = document.getElementById('modal-merge-gpx');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-merge-gpx';
      modal.className = 'fixed inset-0 z-[10000] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-in fade-in';
      document.body.appendChild(modal);
    }

    this.renderMergeModalContent();
    modal.classList.remove('hidden');
  }

  closeMergeModal() {
    const modal = document.getElementById('modal-merge-gpx');
    if (modal) modal.classList.add('hidden');
  }

  swapMergeTracks() {
    const tmp = this._mergeTrack1Idx;
    this._mergeTrack1Idx = this._mergeTrack2Idx;
    this._mergeTrack2Idx = tmp;

    const tmpRev = this._mergeReverseTrack1;
    this._mergeReverseTrack1 = this._mergeReverseTrack2;
    this._mergeReverseTrack2 = tmpRev;

    this.renderMergeModalContent();
  }

  renderMergeModalContent() {
    const modal = document.getElementById('modal-merge-gpx');
    if (!modal) return;

    const tracks = this.standaloneTracks || [];
    const t1 = tracks[this._mergeTrack1Idx] || tracks[0];
    const t2 = tracks[this._mergeTrack2Idx] || tracks[1];

    if (!t1 || !t2) return;

    const pts1 = t1 && t1.points ? (this._mergeReverseTrack1 ? [...t1.points].reverse() : t1.points) : [];
    const pts2 = t2 && t2.points ? (this._mergeReverseTrack2 ? [...t2.points].reverse() : t2.points) : [];

    let gapMeters = 0;
    let p1End = null;
    let p2Start = null;

    if (pts1.length > 0 && pts2.length > 0) {
      p1End = pts1[pts1.length - 1];
      p2Start = pts2[0];
      const p1EndLon = p1End.lon !== undefined ? p1End.lon : p1End.lng;
      const p2StartLon = p2Start.lon !== undefined ? p2Start.lon : p2Start.lng;
      gapMeters = L.latLng(p1End.lat, p1EndLon).distanceTo(L.latLng(p2Start.lat, p2StartLon));
    }

    const distEst = ((t1.distanceKm || parseFloat(t1.distance) || 0) + (t2.distanceKm || parseFloat(t2.distance) || 0) + (gapMeters / 1000)).toFixed(1);
    const eleEst = ((t1.elevationGain || 0) + (t2.elevationGain || 0));

    modal.innerHTML = `
      <div class="bg-slate-900 border-2 border-violet-500 rounded-3xl p-4 sm:p-6 max-w-xl w-full shadow-2xl text-white flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
        
        <!-- En-tête -->
        <div class="flex items-center justify-between pb-3 border-b border-slate-800">
          <div class="flex items-center gap-2.5">
            <span class="text-2xl">🔀</span>
            <div>
              <h3 class="font-black text-base sm:text-lg text-violet-300 leading-tight">Fusion de 2 Traces GPX</h3>
              <p class="text-xs text-slate-400">Assemblez vos traces en un seul itinéraire continu</p>
            </div>
          </div>
          <button type="button" onclick="window.MapManagerInstance.closeMergeModal()" class="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold flex items-center justify-center transition cursor-pointer">✕</button>
        </div>

        <!-- Trace 1 (Départ) -->
        <div class="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black uppercase text-violet-400 tracking-wider">1️⃣ Première partie (Départ)</span>
            <label class="text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer hover:text-white select-none">
              <input type="checkbox" id="merge-chk-rev1" ${this._mergeReverseTrack1 ? 'checked' : ''} onchange="window.MapManagerInstance._mergeReverseTrack1 = this.checked; window.MapManagerInstance.renderMergeModalContent();" class="rounded text-violet-600 focus:ring-0">
              <span>🔄 Inverser le sens</span>
            </label>
          </div>
          <select id="merge-select-t1" onchange="window.MapManagerInstance._mergeTrack1Idx = parseInt(this.value); window.MapManagerInstance.renderMergeModalContent();" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-bold cursor-pointer">
            ${tracks.map((t, idx) => `
              <option value="${idx}" ${idx === this._mergeTrack1Idx ? 'selected' : ''}>
                ${t.name} (${t.distance} km • +${t.elevationGain}m)
              </option>
            `).join('')}
          </select>
        </div>

        <!-- Bouton intervertir -->
        <div class="flex items-center justify-center -my-2 z-10">
          <button type="button" onclick="window.MapManagerInstance.swapMergeTracks()" class="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-violet-700 border border-slate-700 hover:border-violet-500 text-violet-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md cursor-pointer" title="Inverser l'ordre des deux traces">
            <span>⇄</span> <span>Intervertir l'ordre</span>
          </button>
        </div>

        <!-- Trace 2 (Suite) -->
        <div class="p-3.5 bg-slate-950/80 rounded-2xl border border-slate-800 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-black uppercase text-emerald-400 tracking-wider">2️⃣ Seconde partie (Arrivée)</span>
            <label class="text-xs text-slate-300 flex items-center gap-1.5 cursor-pointer hover:text-white select-none">
              <input type="checkbox" id="merge-chk-rev2" ${this._mergeReverseTrack2 ? 'checked' : ''} onchange="window.MapManagerInstance._mergeReverseTrack2 = this.checked; window.MapManagerInstance.renderMergeModalContent();" class="rounded text-emerald-600 focus:ring-0">
              <span>🔄 Inverser le sens</span>
            </label>
          </div>
          <select id="merge-select-t2" onchange="window.MapManagerInstance._mergeTrack2Idx = parseInt(this.value); window.MapManagerInstance.renderMergeModalContent();" class="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-bold cursor-pointer">
            ${tracks.map((t, idx) => `
              <option value="${idx}" ${idx === this._mergeTrack2Idx ? 'selected' : ''}>
                ${t.name} (${t.distance} km • +${t.elevationGain}m)
              </option>
            `).join('')}
          </select>
        </div>

        <!-- Diagnostic de raccordement -->
        <div class="p-3.5 rounded-2xl ${gapMeters < 35 ? 'bg-emerald-950/60 border border-emerald-700/60' : 'bg-amber-950/60 border border-amber-700/60'} text-xs flex flex-col gap-2">
          ${gapMeters < 35 ? `
            <div class="text-emerald-300 font-bold flex items-center gap-1.5">
              <span>✅</span> <span>Traces déjà jointives (${Math.round(gapMeters)} m d'écart). Raccordement direct parfait !</span>
            </div>
          ` : `
            <div class="text-amber-300 font-bold flex items-center gap-1.5">
              <span>⚠️</span> <span>Écart de ${gapMeters >= 1000 ? (gapMeters / 1000).toFixed(2) + ' km' : Math.round(gapMeters) + ' m'} entre la fin de la 1ère trace et le début de la 2nde.</span>
            </div>
            <div class="flex flex-col sm:flex-row gap-2 mt-1">
              <label class="flex items-center gap-2 cursor-pointer p-2 bg-slate-900/80 rounded-xl border border-slate-700 select-none">
                <input type="radio" name="merge-mode" value="autoroute" ${this._mergeMode === 'autoroute' ? 'checked' : ''} onchange="window.MapManagerInstance._mergeMode = 'autoroute';" class="text-violet-600">
                <span class="font-bold text-slate-200">🥾 Relier par sentiers (Auto-routage IGN/BRouter)</span>
              </label>
              <label class="flex items-center gap-2 cursor-pointer p-2 bg-slate-900/80 rounded-xl border border-slate-700 select-none">
                <input type="radio" name="merge-mode" value="straight" ${this._mergeMode === 'straight' ? 'checked' : ''} onchange="window.MapManagerInstance._mergeMode = 'straight';" class="text-violet-600">
                <span class="text-slate-300">📏 Ligne droite directe</span>
              </label>
            </div>
          `}
        </div>

        <!-- Résumé fusion -->
        <div class="flex items-center justify-between p-3 bg-slate-950/70 rounded-2xl border border-slate-800 text-xs text-slate-300">
          <span>Total estimé après fusion :</span>
          <span class="font-black text-white font-mono text-sm sm:text-base text-emerald-400">
            ~${distEst} km • +${eleEst} m
          </span>
        </div>

        <!-- Boutons d'action -->
        <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800 flex-wrap">
          <button type="button" onclick="window.MapManagerInstance.closeMergeModal()" class="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer">
            Annuler
          </button>
          <button id="btn-do-merge-display" type="button" onclick="window.MapManagerInstance.executeMerge('display')" class="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-black text-xs transition shadow-lg cursor-pointer flex items-center gap-1.5">
            <span>🔀</span> <span>Afficher sur la carte</span>
          </button>
          <button id="btn-do-merge-download" type="button" onclick="window.MapManagerInstance.executeMerge('download')" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition shadow-lg cursor-pointer flex items-center gap-1.5">
            <span>💾</span> <span>Télécharger le GPX</span>
          </button>
        </div>

      </div>
    `;
  }

  async executeMerge(action = 'display') {
    const tracks = this.standaloneTracks || [];
    const t1 = tracks[this._mergeTrack1Idx];
    const t2 = tracks[this._mergeTrack2Idx];

    if (!t1 || !t2 || this._mergeTrack1Idx === this._mergeTrack2Idx) {
      alert("Veuillez sélectionner deux traces différentes à fusionner.");
      return;
    }

    const btnDisplay = document.getElementById('btn-do-merge-display');
    const btnDownload = document.getElementById('btn-do-merge-download');
    if (btnDisplay) { btnDisplay.disabled = true; btnDisplay.innerHTML = '🔄 Fusion en cours...'; }
    if (btnDownload) { btnDownload.disabled = true; }

    const pts1 = this._mergeReverseTrack1 ? [...t1.points].reverse() : t1.points;
    const pts2 = this._mergeReverseTrack2 ? [...t2.points].reverse() : t2.points;

    const coords1 = pts1.map(p => [p.lat, p.lon !== undefined ? p.lon : p.lng, p.ele !== undefined ? p.ele : (p.alt || 0)]);
    const coords2 = pts2.map(p => [p.lat, p.lon !== undefined ? p.lon : p.lng, p.ele !== undefined ? p.ele : (p.alt || 0)]);

    const p1End = { lat: coords1[coords1.length - 1][0], lon: coords1[coords1.length - 1][1] };
    const p2Start = { lat: coords2[0][0], lon: coords2[0][1] };
    const gapMeters = L.latLng(p1End.lat, p1End.lon).distanceTo(L.latLng(p2Start.lat, p2Start.lon));

    let bridgeCoords = [];
    if (gapMeters > 35 && this._mergeMode === 'autoroute' && window.GpxCreatorEditorInstance) {
      try {
        const bridge = await window.GpxCreatorEditorInstance.querySingleLeg(p1End, p2Start);
        if (bridge && bridge.length > 0) {
          bridgeCoords = bridge;
        }
      } catch (err) {
        console.warn("Échec auto-routage jonction fusion :", err);
      }
    }

    const mergedCoords = [...coords1, ...bridgeCoords, ...coords2];
    this.closeMergeModal();

    if (action === 'download' && window.GpxCreatorEditorInstance) {
      const defaultName = await window.GpxCreatorEditorInstance.buildProposedGpxName(mergedCoords);
      const chosenName = await window.GpxCreatorEditorInstance.promptGpxFilename(defaultName, 'violet');
      if (!chosenName) return;

      const gpxXml = window.GpxCreatorEditorInstance.generateGpxXml(chosenName, mergedCoords, []);
      window.GpxCreatorEditorInstance.downloadGpxFile(`${chosenName}.gpx`, gpxXml);
      window.GpxCreatorEditorInstance.showUndoFeedback(`Trace fusionnée exportée : ${chosenName}.gpx`);
    } else {
      // Afficher sur la carte
      const defaultName = (await window.GpxCreatorEditorInstance?.buildProposedGpxName(mergedCoords)) || `${t1.name} + ${t2.name}`;
      const gpxXml = window.GpxCreatorEditorInstance?.generateGpxXml(defaultName, mergedCoords, []) || '';
      
      // Retirer les 2 traces sources de la carte pour faire place à la trace fusionnée
      this.removeStandaloneTrack(t1.id);
      this.removeStandaloneTrack(t2.id);

      // Charger la trace fusionnée
      this.loadStandaloneGpxContent(gpxXml, `${defaultName}.gpx`);
      window.GpxCreatorEditorInstance?.showUndoFeedback(`Traces fusionnées avec succès !`);
    }
  }



  /**

   * Planifie la mise à jour de la date de prise de vue de l'imagerie satellite

   */

  scheduleSatelliteDateUpdate() {

    if (!this.map) return;

    if (this._satDateTimeout) clearTimeout(this._satDateTimeout);

    this._satDateTimeout = setTimeout(() => {

      this.updateSatelliteDate();

    }, 400);

  }



  /**

   * Récupère et affiche la date exacte de prise de vue satellite (IGN Ortho HR en France ou Esri World)

   */

  async updateSatelliteDate() {

    if (!this.map) return;

    const center = this.map.getCenter();

    if (!center) return;



    const lat = center.lat;

    const lon = center.lng;

    const isEsriActive = this.esriSatLayer && this.map.hasLayer(this.esriSatLayer);
    const isIgnSatActive = this.ignSatLayer && this.map.hasLayer(this.ignSatLayer);

    let dateStr = '';

    let provider = '';



    try {

      if (isIgnSatActive && this.isInsideFrance(lat, lon)) {

        // Calque IGN Orthophoto HD actif -> Flux officiel IGN WFS Ortho
        const delta = 0.01;

        const url = `https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAME=ORTHOIMAGERY.ORTHOPHOTOS.GRAPHE-MOSAIQUAGE:graphe_bdortho&BBOX=${lat-delta},${lon-delta},${lat+delta},${lon+delta},urn:ogc:def:crs:EPSG::4326&OUTPUTFORMAT=application/json`;

        const resp = await fetch(url);

        if (resp.ok) {

          const data = await resp.json();

          if (data && data.features && data.features.length > 0) {

            const p = data.features[0].properties;

            if (p.date_vol) {

              const dParts = String(p.date_vol).replace('Z', '').split('-');

              if (dParts.length >= 3) {

                dateStr = `${dParts[2]}/${dParts[1]}/${dParts[0]}`;

              } else {

                dateStr = String(p.date_vol);

              }

              provider = 'BD ORTHO® 20 cm';

            } else if (p.pva) {

              dateStr = String(p.pva);

              provider = 'BD ORTHO®';

            }

          }

        }

      } else if (isEsriActive || (!isIgnSatActive && !this.isInsideFrance(lat, lon))) {

        // Calque Esri World Imagery actif -> API Identify officielle Esri ArcGIS Online (sans mélange avec IGN)
        const esriUrl = `https://server.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/identify?geometry=${lon},${lat}&geometryType=esriGeometryPoint&sr=4326&layers=top&tolerance=2&mapExtent=${lon-0.05},${lat-0.05},${lon+0.05},${lat+0.05}&imageDisplay=800,600,96&returnGeometry=false&f=json`;

        const eResp = await fetch(esriUrl);

        if (eResp.ok) {

          const eData = await eResp.json();

          if (eData && eData.results && eData.results.length > 0) {

            const attr = eData.results[0].attributes || {};

            const dVal = attr['DATE (YYYYMMDD)'] || attr['SRC_DATE2'];

            if (dVal) {

              if (String(dVal).length === 8) {

                const y = String(dVal).substring(0, 4);

                const m = String(dVal).substring(4, 6);

                const d = String(dVal).substring(6, 8);

                dateStr = `${d}/${m}/${y}`;

              } else {

                dateStr = String(dVal);

              }

              provider = attr['SOURCE'] ? attr['SOURCE'] : 'Maxar';

            }

          }

        }

      }

    } catch (e) {

      console.warn('Erreur lecture date satellite:', e);

    }



    if (isEsriActive && this.esriSatLayer) {
      if (dateStr) {
        this.currentSatelliteDateStr = `Prise de vue : ${dateStr} (Esri ${provider})`;
        this.esriSatLayer.options.attribution = `&copy; Esri World Imagery (${provider} • <span class="font-bold text-slate-800">Date : ${dateStr}</span>)`;
      } else {
        this.esriSatLayer.options.attribution = `&copy; Esri World Imagery (Monde 🌍 & France)`;
      }
    } else if (isIgnSatActive && this.ignSatLayer) {
      if (dateStr) {
        this.currentSatelliteDateStr = `Prise de vue : ${dateStr} (IGN ${provider})`;
        this.ignSatLayer.options.attribution = `&copy; IGN France (${provider} • <span class="font-bold text-slate-800">Date : ${dateStr}</span>)`;
      } else {
        this.ignSatLayer.options.attribution = `&copy; IGN France (BD ORTHO® 20 cm)`;
      }
    }

    if (this.currentBaseLayer === 'satellite') {
      this.syncAttribution();
    }

  }




                      /* =========================================================================
   * DÉTECTION ET BASCULE SPÉCIALE CARTE DES CALANQUES (IGN 89035 - 1:15 000)
   * ========================================================================= */
  initCalanquesDetection() {
    this._calanquesBounds = L.latLngBounds([43.175, 5.335], [43.275, 5.625]);
    this._calanquesAlertDismissed = false;
    this._calanquesActive = false;
    this._calanquesEverActivated = false;

    // Suppression défensive de tout ancien bouton légende résiduel dans le bandeau
    const oldBtn = document.getElementById('btn-calanques-chip-legend');
    if (oldBtn) oldBtn.remove();

    // Déplacement et zoom carte : détection continue en direct
    this.map.on('move', () => {
      this.checkCalanquesProximity();
    });

    this.map.on('moveend', () => {
      this.checkCalanquesProximity();
      if (this._calanquesActive) {
        this.renderCalanquesDelimitation();
      }
    });

    this.map.on('zoomend', () => {
      if (this._calanquesActive) {
        this.renderCalanquesDelimitation();
      }
      this.checkCalanquesProximity();
    });

    // Survol souris
    let moveThrottle = null;
    this.map.on('mousemove', (e) => {
      if (this._calanquesAlertDismissed || this._calanquesActive) return;
      if (moveThrottle) return;
      moveThrottle = setTimeout(() => {
        moveThrottle = null;
        if (this._calanquesBounds && this._calanquesBounds.contains(e.latlng)) {
          this.showCalanquesAlert();
        }
      }, 500);
    });
  }

  checkCalanquesProximity() {
    if (!this.map || !this._calanquesBounds) return;
    const center = this.map.getCenter();
    if (!center) return;

    const zoom = this.map.getZoom();
    // On est dans la zone des Calanques si le centre de la carte est dans le massif des Calanques
    // à une échelle de randonnée (zoom >= 12)
    const inZone = zoom >= 12 && this._calanquesBounds.contains(center);

    const legendBtnUnderMap = document.getElementById('btn-open-calanques-legend');

    if (!inZone) {
      // REGLE STRICTE DEMANDÉE PAR L'UTILISATEUR :
      // "quand on a quitté la zone, le bandeau bordeau 89035 doit disparaître de même que la légende"
      this.hideCalanquesFloatingBadge();
      this.hideCalanquesAlert();
      if (legendBtnUnderMap) {
        legendBtnUnderMap.classList.add('hidden');
        legendBtnUnderMap.style.display = 'none';
      }
    } else {
      // On est DANS la zone des Calanques
      if (this._calanquesActive) {
        // La carte 89035 est active : afficher le bandeau bordeaux avec [✕] et la légende sous la carte
        this.showCalanquesFloatingBadge(true);
        if (legendBtnUnderMap) {
          legendBtnUnderMap.classList.remove('hidden');
          legendBtnUnderMap.style.display = 'inline-flex';
        }
      } else {
        // La carte 89035 n'est pas active : la légende sous la carte reste masquée
        if (legendBtnUnderMap) {
          legendBtnUnderMap.classList.add('hidden');
          legendBtnUnderMap.style.display = 'none';
        }
        // Si l'utilisateur avait précédemment activé la carte puis cliqué sur le carré pour masquer le calque
        // tout en restant dans les Calanques, on maintient le bandeau avec le carré vide [ ]
        if (this._calanquesEverActivated) {
          this.showCalanquesFloatingBadge(false);
        } else if (!this._calanquesAlertDismissed && zoom >= 12 && zoom < 15) {
          this.showCalanquesAlert();
        }
      }
    }
  }

  showCalanquesAlert() {
    if (this._calanquesAlertDismissed || this._calanquesActive) return;
    let hud = document.getElementById('calanques-alert-hud');
    if (!hud) {
      hud = document.createElement('div');
      hud.id = 'calanques-alert-hud';
      hud.className = 'fixed bottom-14 left-1/2 -translate-x-1/2 z-[1050] bg-slate-900/95 backdrop-blur-md border-2 border-rose-800 rounded-2xl px-3.5 sm:px-5 py-2.5 shadow-2xl flex items-center gap-2.5 sm:gap-4 text-xs sm:text-sm text-white transition-all transform duration-300';
      hud.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="text-base sm:text-xl">🏖️</span>
          <div>
            <span class="font-black text-rose-300">Zone Calanques</span>
            <span class="text-slate-300 text-xs hidden sm:inline"> (Carte IGN 89035)</span>
            <div class="text-[11px] text-slate-300">Voulez-vous passer à l'échelle détaillée 1:15 000 ?</div>
          </div>
        </div>
        <div class="flex items-center gap-2 ml-1">
          <button id="btn-confirm-calanques" type="button" class="px-3 py-1.5 bg-gradient-to-r from-rose-800 to-amber-700 hover:from-rose-700 hover:to-amber-600 text-white font-extrabold text-xs rounded-xl shadow-md transition cursor-pointer flex items-center gap-1">
            <span>Oui, basculer</span>
            <span>&rarr;</span>
          </button>
          <button id="btn-close-calanques-alert" type="button" class="w-6 h-6 rounded-lg bg-slate-800 hover:bg-rose-900/80 text-slate-400 hover:text-white flex items-center justify-center font-bold text-xs transition cursor-pointer" title="Ignorer pour cette session">
            &#x2715;
          </button>
        </div>
      `;
      document.body.appendChild(hud);

      document.getElementById('btn-confirm-calanques').addEventListener('click', () => {
        this.activateCalanquesMode();
      });
      document.getElementById('btn-close-calanques-alert').addEventListener('click', () => {
        this._calanquesAlertDismissed = true;
        this.hideCalanquesAlert();
      });
    }
    hud.classList.remove('hidden');
    window.FloatingWindowManagerInstance?.enhance(hud);
    hud.style.display = 'flex';
  }

  hideCalanquesAlert() {
    const hud = document.getElementById('calanques-alert-hud');
    if (hud) {
      hud.classList.add('hidden');
      hud.style.display = 'none';
    }
  }

  activateCalanquesMode() {
    this._calanquesActive = true;
    this._calanquesEverActivated = true;
    this.hideCalanquesAlert();

    // 1. S'assurer d'être sur la carte IGN TOP 25
    if (this.currentBaseLayer !== 'igntop25') {
      this.setBaseLayer('igntop25');
    }

    // 2. Afficher la délimitation officielle feuille 89035 en BORDEAUX
    this.renderCalanquesDelimitation();

    // 3. Afficher l'UNIQUE bandeau en haut avec le carré coché (✕) - sans bouton légende
    this.showCalanquesFloatingBadge(true);

    // 4. Afficher le bouton Légende sous la carte
    const legendBtnUnderMap = document.getElementById('btn-open-calanques-legend');
    if (legendBtnUnderMap) {
      legendBtnUnderMap.classList.remove('hidden');
      legendBtnUnderMap.style.display = 'inline-flex';
    }

    // 5. Cadrer sur les Calanques
    this._isProgrammaticZoom = true;
    this.map.fitBounds(this._calanquesBounds, { padding: [30, 30], animate: true });
    this.updateMapHud();
  }

  showCalanquesFloatingBadge(isActive = true) {
    let chip = document.getElementById('calanques-floating-chip');
    if (!chip) {
      chip = document.createElement('div');
      chip.id = 'calanques-floating-chip';
      chip.className = 'fixed top-14 left-1/2 -translate-x-1/2 z-[1000] bg-gradient-to-r from-[#2b040e] to-[#4c0519] text-[#ffe4e6] border-2 border-[#be123c] px-3.5 py-1.5 rounded-2xl text-xs font-black shadow-2xl flex items-center gap-2.5 transition-all pointer-events-auto';
      document.body.appendChild(chip);
    }

    // Définir STRICTEMENT le contenu sans bouton légende (uniquement titre et carré toggle [✕] ou [ ])
    chip.innerHTML = `
      <span class="text-sm">🗺️</span>
      <span class="whitespace-nowrap font-black">IGN 89035 &bull; Traversée des Calanques</span>

      <button type="button" id="btn-toggle-calanques-square" 
              title="${isActive ? "Désactiver la carte IGN 89035 (revenir à TOP 25)" : "Réafficher la carte IGN 89035 (1:15 000)"}" 
              style="margin-left:4px;background:${isActive ? '#881337' : 'rgba(43,4,14,0.5)'};border:2px solid ${isActive ? '#fecdd3' : '#fda4af'};color:#ffffff;border-radius:5px;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;cursor:pointer;transition:all 0.2s;" 
              onmouseover="this.style.transform='scale(1.1)'" 
              onmouseout="this.style.transform='scale(1)'">${isActive ? '✕' : ''}</button>
    `;

    const squareBtn = document.getElementById('btn-toggle-calanques-square');
    if (squareBtn) {
      squareBtn.onclick = (e) => {
        e.stopPropagation();
        this.toggleCalanquesLayer();
      };
    }

    chip.classList.remove('hidden');
    chip.style.display = 'flex';
  }

  hideCalanquesFloatingBadge() {
    const chip = document.getElementById('calanques-floating-chip');
    if (chip) {
      chip.classList.add('hidden');
      chip.style.display = 'none';
    }
  }

  updateCalanquesSquare(isActive) {
    const square = document.getElementById('btn-toggle-calanques-square');
    const underMapLegendBtn = document.getElementById('btn-open-calanques-legend');

    if (isActive) {
      if (square) {
        square.textContent = '✕';
        square.title = "Désactiver la carte IGN 89035 (revenir à TOP 25)";
        square.style.background = '#881337';
        square.style.borderColor = '#fecdd3';
        square.style.color = '#ffffff';
      }
      if (underMapLegendBtn) {
        underMapLegendBtn.style.display = 'inline-flex';
        underMapLegendBtn.classList.remove('hidden');
      }
    } else {
      if (square) {
        square.textContent = ''; // Carré vide sans X
        square.title = "Réafficher la carte IGN 89035 (1:15 000)";
        square.style.background = 'rgba(43, 4, 14, 0.4)';
        square.style.borderColor = '#fda4af';
        square.style.color = 'transparent';
      }
      // La légende sous la carte ne doit apparaître QUE quand la carte calanques est active
      if (underMapLegendBtn) {
        underMapLegendBtn.style.display = 'none';
        underMapLegendBtn.classList.add('hidden');
      }
    }
  }

  toggleCalanquesLayer() {
    if (this._calanquesActive) {
      // Désactiver la carte 89035 : retirer les contours mais GARDER le bandeau avec le carré sans X tant qu'on est dans la zone
      this._calanquesActive = false;
      this._calanquesEverActivated = true;
      if (this._calanquesDelimLayer) {
        this.map.removeLayer(this._calanquesDelimLayer);
        this._calanquesDelimLayer = null;
      }
      // Revenir à l'échelle standard TOP 25 (zoom 14)
      this._isProgrammaticZoom = true;
      this.map.setZoom(14, { animate: true, duration: 0.5 });
      // Mettre à jour le bouton carré : carré vide sans X et masquer la légende
      this.updateCalanquesSquare(false);
    } else {
      // Réactiver la carte 89035 : afficher les contours Bordeaux et zoomer au 1:15 000
      this._calanquesActive = true;
      this._calanquesEverActivated = true;
      this.renderCalanquesDelimitation();
      this._isProgrammaticZoom = true;
      this.map.setView([43.218, 5.465], 15, { animate: true, duration: 0.5 });
      // Mettre à jour le bouton carré : carré avec ✕ et afficher la légende
      this.updateCalanquesSquare(true);
    }
    this.updateMapHud();
  }

  renderCalanquesDelimitation() {
    if (!this.map || !this._calanquesActive) return;
    if (this._calanquesDelimLayer) {
      this.map.removeLayer(this._calanquesDelimLayer);
    }
    this._calanquesDelimLayer = L.layerGroup();

    // MÊMES CARACTÉRISTIQUES D'ÉPAISSEUR ET TRANSPARENCE QUE LE TRAIT BLEU DES FEUILLES TOP 25 (en Bordeaux #800020)
    const zoom = this.map.getZoom();
    let outerWeight, innerWeight, showInnerDashed;

    if (zoom >= 13) {
      outerWeight = 14;
      innerWeight = 2;
      showInnerDashed = true;
    } else if (zoom >= 11) {
      outerWeight = 9;
      innerWeight = 1.5;
      showInnerDashed = true;
    } else if (zoom >= 9) {
      outerWeight = 5;
      innerWeight = 1;
      showInnerDashed = true;
    } else if (zoom >= 7) {
      outerWeight = 2.5;
      innerWeight = 0;
      showInnerDashed = false;
    } else {
      outerWeight = 1.2;
      innerWeight = 0;
      showInnerDashed = false;
    }

    // A. Bande extérieure translucide Bordeaux (strictement identique au '#0284c7' des TOP 25)
    L.rectangle(this._calanquesBounds, {
      color: '#800020',
      weight: outerWeight,
      opacity: zoom >= 8 ? 0.35 : 0.55,
      fill: true,
      fillColor: '#800020',
      fillOpacity: zoom >= 10 ? 0.025 : 0.001,
      interactive: false
    }).addTo(this._calanquesDelimLayer);

    // B. Trait intérieur en pointillés Bordeaux (strictement identique au '#0369a1' des TOP 25 : dashArray '8, 6', opacity 0.85)
    if (showInnerDashed) {
      L.rectangle(this._calanquesBounds, {
        color: '#800020',
        weight: innerWeight,
        opacity: 0.85,
        dashArray: '8, 6',
        fill: false,
        interactive: false
      }).addTo(this._calanquesDelimLayer);
    }

    // C. CARTOUCHE DE LA CARTE DES CALANQUES (STRICTEMENT MÊME RÈGLE QUE LES CARTOUCHES TOP 25)
    const labelEstimatedWidth = 200;
    const pTopLeft = this.map.latLngToContainerPoint([43.275, 5.335]);
    const pTopRight = this.map.latLngToContainerPoint([43.275, 5.625]);
    const sheetWidthPx = Math.abs(pTopRight.x - pTopLeft.x);

    // RÈGLE STRICTE IDENTIQUE AUX CARTES TOP 25 :
    // Le cartouche ne s'affiche que s'il ne dépasse pas la largeur de la feuille (avec marge de sécurité de 20px).
    // Au dézoom, dès que la feuille devient trop petite (comme à zoom <= 11), le cartouche disparaît
    // exactement de la même manière que pour toutes les autres cartes !
    if (labelEstimatedWidth + 20 <= sheetWidthPx) {
      const topLat = 43.275;
      const centerLon = (5.335 + 5.625) / 2;
      const pMarker = this.map.latLngToContainerPoint([topLat, centerLon]);
      const mapSize = this.map.getSize();

      // Évite tout débordement d'écran ou chevauchement avec la barre basse d'attribution / HUD
      if (pMarker.y >= 20 && pMarker.y <= mapSize.y - 48 &&
          pMarker.x >= (labelEstimatedWidth / 2) && pMarker.x <= mapSize.x - (labelEstimatedWidth / 2)) {
        
        const labelHtml = `
          <div class="calanques-sheet-badge-label" title="Feuille IGN : 89035 • LES CALANQUES
Édition : Spéciale 1:15 000
Cliquer pour recadrer toute la feuille">
            <span class="mr-1">📄</span>
            <strong>89035 &bull; LES CALANQUES</strong>
            <span class="ml-1 px-1 py-0.5 rounded bg-rose-100 text-rose-800 font-mono text-[9px] font-bold">1:15 000</span>
          </div>
        `;

        const calanquesMarker = L.marker([topLat, centerLon], {
          icon: L.divIcon({
            className: 'paper-sheet-label-container',
            html: labelHtml,
            iconSize: [labelEstimatedWidth, 26],
            iconAnchor: [labelEstimatedWidth / 2, 13]
          }),
          interactive: true
        });

        calanquesMarker.on('click', () => {
          if (this.bearingMeasurementActive || this.measurePathActive || this.areaSelectionActive) return;
          this.map.fitBounds(this._calanquesBounds, { padding: [30, 30] });
        });

        this._calanquesDelimLayer.addLayer(calanquesMarker);
      }
    }

    this._calanquesDelimLayer.addTo(this.map);
  }

  deactivateCalanquesMode() {
    this.toggleCalanquesLayer();
  }

  // =========================================================================
  // ANNOTATIONS LIBRES SUR LA CARTE (IMPRIMABLES OU NON EN PDF)
  // =========================================================================

  initMapAnnotations() {
    if (!this.map) return;
    if (!this.annotationLayer) {
      this.annotationLayer = L.layerGroup().addTo(this.map);
    }
    this._loadMapAnnotations();
    this._renderAllMapAnnotations();
    this._updateAnnotationButtonUI();

    const btn = document.getElementById('btn-map-annotations');
    if (btn && !btn.dataset.annBound) {
      btn.dataset.annBound = '1';
      btn.addEventListener('click', () => {
        if (this.annotationModeActive) {
          this.toggleAnnotationMode(false);
        } else {
          this.toggleAnnotationPanel();
          if (this.mapAnnotations.length === 0) {
            this.toggleAnnotationMode(true);
          }
        }
      });
    }

    if (!this._annotationEscBound) {
      this._annotationEscBound = true;
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && this.annotationModeActive) {
          this.toggleAnnotationMode(false);
        }
      });
    }
  }

  _loadMapAnnotations() {
    try {
      const raw = localStorage.getItem('maprando_map_annotations_v1');
      if (!raw) {
        this.mapAnnotations = [];
        return;
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.mapAnnotations = parsed
          .filter(a => a && a.lat != null && a.lon != null && typeof a.text === 'string' && a.text.trim())
          .map(a => ({
            id: String(a.id || ('ann_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6))),
            lat: Number(a.lat),
            lon: Number(a.lon),
            text: String(a.text).trim().slice(0, 180),
            color: String(a.color || '#dc2626'),
            fontSize: ['sm', 'md', 'lg'].includes(a.fontSize) ? a.fontSize : 'md',
            print: a.print !== false,
            marker: null
          }));
      }
    } catch (e) {
      this.mapAnnotations = [];
    }
  }

  _saveMapAnnotations() {
    try {
      const payload = (this.mapAnnotations || []).map(a => ({
        id: a.id,
        lat: Number(a.lat),
        lon: Number(a.lon),
        text: a.text,
        color: a.color || '#dc2626',
        fontSize: a.fontSize || 'md',
        print: a.print !== false
      }));
      localStorage.setItem('maprando_map_annotations_v1', JSON.stringify(payload));
    } catch (e) {}
  }

  getPrintableAnnotations() {
    return (this.mapAnnotations || [])
      .filter(a => a && a.print !== false && a.text && a.text.trim())
      .map(a => ({
        id: a.id,
        lat: Number(a.lat),
        lon: Number(a.lon),
        text: a.text.trim(),
        color: a.color || '#dc2626',
        fontSize: a.fontSize || 'md',
        print: true
      }));
  }

  toggleAnnotationMode(forceState = null) {
    const next = forceState !== null ? !!forceState : !this.annotationModeActive;
    if (next && this.measurePathActive && typeof this.clearMeasurePath === 'function') {
      this.clearMeasurePath();
    }
    if (next && this.bearingMeasurementActive && typeof this.cancelBearingMeasurement === 'function') {
      this.cancelBearingMeasurement();
    }
    this.annotationModeActive = next;
    const container = this.map ? this.map.getContainer() : null;
    if (container) container.style.cursor = next ? 'crosshair' : '';
    this._updateAnnotationButtonUI();
    this._renderAnnotationListPanel();
    if (next && window.App?.showToast) {
      window.App.showToast('📝 Cliquez sur la carte pour poser une annotation', 'info');
    }
  }

  _updateAnnotationButtonUI() {
    const btn = document.getElementById('btn-map-annotations');
    const txt = document.getElementById('btn-map-annotations-text');
    const count = (this.mapAnnotations || []).length;
    if (txt) {
      txt.textContent = count > 0 ? `Annoter (${count})` : 'Annoter';
    }
    if (btn) {
      if (this.annotationModeActive) {
        btn.className = 'map-floating-tool-btn h-11 px-3 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl shadow-xl border-2 border-amber-200 ring-2 ring-amber-300 text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 cursor-pointer backdrop-blur-md active:scale-95 group whitespace-nowrap';
      } else {
        btn.className = 'map-floating-tool-btn h-11 px-3 bg-white/95 hover:bg-white text-slate-900 hover:text-amber-700 rounded-2xl shadow-xl hover:shadow-2xl border-2 border-slate-400 text-xs sm:text-sm font-black transition-all flex items-center gap-1.5 cursor-pointer backdrop-blur-md active:scale-95 group whitespace-nowrap';
      }
    }
  }

  toggleAnnotationPanel() {
    const existing = document.getElementById('map-annotations-panel');
    if (existing && !existing.classList.contains('hidden')) {
      existing.classList.add('hidden');
      if (this.annotationModeActive) this.toggleAnnotationMode(false);
      return;
    }
    this._renderAnnotationListPanel(true);
  }

  _renderAnnotationListPanel(forceShow = false) {
    let panel = document.getElementById('map-annotations-panel');
    if (!panel) {
      if (!forceShow) return;
      const parent = document.getElementById('map-column') || document.getElementById('main-map-app-container') || document.body;
      panel = document.createElement('div');
      panel.id = 'map-annotations-panel';
      panel.className = 'absolute top-16 right-3 z-40 bg-slate-900/95 text-white p-3 rounded-2xl shadow-2xl border-2 border-amber-400/80 backdrop-blur-md w-[290px] max-w-[90vw]';
      parent.appendChild(panel);
      window.FloatingWindowManagerInstance?.enhance(panel);
    } else if (forceShow) {
      panel.classList.remove('hidden');
    } else if (panel.classList.contains('hidden')) {
      return;
    }

    const list = this.mapAnnotations || [];
    const printableCount = list.filter(a => a.print !== false).length;

    panel.innerHTML = `
      <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-800 window-drag-header">
        <div class="flex items-center gap-1.5">
          <span>📝</span>
          <span class="font-extrabold text-xs text-amber-300">Annotations carte (${list.length})</span>
        </div>
        <button id="btn-close-annotations-panel" type="button" class="text-slate-400 hover:text-white text-sm font-bold w-6 h-6 flex items-center justify-center rounded-lg hover:bg-slate-800 cursor-pointer" title="Fermer">✕</button>
      </div>

      <div class="flex items-center gap-1.5 mb-2">
        <button id="btn-toggle-add-annotation-mode" type="button" class="flex-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer flex items-center justify-center gap-1.5 ${this.annotationModeActive ? 'bg-amber-500 text-white ring-2 ring-amber-300' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}">
          <span>${this.annotationModeActive ? '✕ Arrêter la pose' : '➕ Poser sur la carte'}</span>
        </button>
        ${list.length > 0 ? `<button id="btn-clear-all-annotations" type="button" class="px-2 py-1.5 rounded-xl bg-rose-950/80 hover:bg-rose-800 border border-rose-700/80 text-rose-200 text-[11px] font-bold cursor-pointer" title="Tout supprimer">🗑️</button>` : ''}
      </div>

      <div class="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
        ${list.length === 0
          ? `<div class="text-[11px] text-slate-400 italic py-2 text-center">Aucune annotation.<br>Cliquez sur « Poser » ou clic droit sur la carte.</div>`
          : list.map(a => `
            <div class="flex items-center gap-1.5 bg-slate-950/80 border border-slate-800 rounded-xl px-2 py-1.5 text-[11px]">
              <input type="checkbox" class="ann-print-chk w-3.5 h-3.5 accent-amber-500 cursor-pointer shrink-0" data-id="${this._escapeHtml(a.id)}" ${a.print !== false ? 'checked' : ''} title="Inclure dans l'impression PDF" />
              <span class="w-2.5 h-2.5 rounded-full shrink-0 border border-white/60" style="background:${this._escapeHtml(a.color)}"></span>
              <button type="button" class="ann-focus-btn flex-1 text-left truncate font-semibold text-slate-100 hover:text-amber-300 cursor-pointer" data-id="${this._escapeHtml(a.id)}" title="${this._escapeHtml(a.text)}">${this._escapeHtml(a.text)}</button>
              <button type="button" class="ann-edit-btn text-slate-400 hover:text-sky-300 px-1 cursor-pointer" data-id="${this._escapeHtml(a.id)}" title="Modifier">✏️</button>
              <button type="button" class="ann-del-btn text-slate-400 hover:text-rose-400 px-1 cursor-pointer" data-id="${this._escapeHtml(a.id)}" title="Supprimer">✕</button>
            </div>
          `).join('')}
      </div>

      <div class="mt-2 pt-1.5 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
        <span>🖨️ Imprimées en PDF : <strong class="text-amber-300">${printableCount}/${list.length}</strong></span>
        <span>Glisser = déplacer</span>
      </div>
    `;

    panel.querySelector('#btn-close-annotations-panel')?.addEventListener('click', () => {
      panel.classList.add('hidden');
      if (this.annotationModeActive) this.toggleAnnotationMode(false);
    });
    panel.querySelector('#btn-toggle-add-annotation-mode')?.addEventListener('click', () => this.toggleAnnotationMode());
    panel.querySelector('#btn-clear-all-annotations')?.addEventListener('click', () => this.clearAllMapAnnotations());

    panel.querySelectorAll('.ann-print-chk').forEach(chk => {
      chk.addEventListener('change', () => {
        const id = chk.getAttribute('data-id');
        const ann = this.mapAnnotations.find(x => x.id === id);
        if (ann) {
          ann.print = chk.checked;
          this._saveMapAnnotations();
          this._renderAllMapAnnotations();
          this._renderAnnotationListPanel();
        }
      });
    });
    panel.querySelectorAll('.ann-focus-btn').forEach(b => {
      b.addEventListener('click', () => {
        const ann = this.mapAnnotations.find(x => x.id === b.getAttribute('data-id'));
        if (ann && this.map) {
          this.map.panTo([ann.lat, ann.lon]);
          if (ann.marker) ann.marker.openPopup();
        }
      });
    });
    panel.querySelectorAll('.ann-edit-btn').forEach(b => {
      b.addEventListener('click', () => {
        const ann = this.mapAnnotations.find(x => x.id === b.getAttribute('data-id'));
        if (ann) this.openAnnotationModal({ lat: ann.lat, lon: ann.lon, existingAnnotation: ann });
      });
    });
    panel.querySelectorAll('.ann-del-btn').forEach(b => {
      b.addEventListener('click', () => this.deleteMapAnnotation(b.getAttribute('data-id')));
    });
  }

  openAnnotationModal({ lat, lon, existingAnnotation = null }) {
    const old = document.getElementById('modal-map-annotation');
    if (old) old.remove();

    const colors = ['#dc2626', '#1d4ed8', '#059669', '#d97706', '#7c3aed', '#0f172a'];
    let selectedColor = existingAnnotation ? (existingAnnotation.color || '#dc2626') : '#dc2626';
    let selectedSize = existingAnnotation ? (existingAnnotation.fontSize || 'md') : 'md';
    const initialText = existingAnnotation ? (existingAnnotation.text || '') : '';
    const initialPrint = existingAnnotation ? (existingAnnotation.print !== false) : true;

    const modal = document.createElement('div');
    modal.id = 'modal-map-annotation';
    modal.className = 'fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm';
    modal.innerHTML = `
      <div class="bg-slate-900 border-2 border-amber-400 rounded-2xl shadow-2xl p-5 max-w-md w-full text-white">
        <div class="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
          <h3 class="text-base font-black text-amber-300 flex items-center gap-2">
            <span>📝</span> <span>${existingAnnotation ? 'Modifier l\'annotation' : 'Ajouter une annotation'}</span>
          </h3>
          <button id="btn-ann-modal-close" type="button" class="text-slate-400 hover:text-white text-lg font-bold px-2 py-0.5 rounded-lg hover:bg-slate-800 cursor-pointer">✕</button>
        </div>

        <label for="input-annotation-text" class="block text-xs font-bold text-slate-300 mb-1">Texte sur la carte :</label>
        <textarea id="input-annotation-text" rows="2" maxlength="180" placeholder="Ex : Point d'eau fermé, Raccourci balisé, Attention chiens..."
          class="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-400 text-sm font-semibold focus:outline-none focus:border-amber-400 mb-3">${this._escapeHtml(initialText)}</textarea>

        <div class="flex items-center justify-between gap-3 mb-3 flex-wrap">
          <div>
            <div class="text-[11px] font-bold text-slate-400 mb-1">Couleur :</div>
            <div id="ann-color-swatches" class="flex items-center gap-1.5">
              ${colors.map(c => `<button type="button" data-color="${c}" class="w-6 h-6 rounded-full border-2 cursor-pointer transition-transform hover:scale-110 ${c === selectedColor ? 'border-white scale-110 ring-2 ring-amber-300' : 'border-slate-700'}" style="background:${c}"></button>`).join('')}
            </div>
          </div>
          <div>
            <div class="text-[11px] font-bold text-slate-400 mb-1">Taille :</div>
            <div id="ann-size-btns" class="flex items-center gap-1">
              ${[['sm', 'Petite'], ['md', 'Moyenne'], ['lg', 'Grande']].map(([k, lbl]) => `
                <button type="button" data-size="${k}" class="px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${k === selectedSize ? 'bg-amber-500 text-white border-amber-300' : 'bg-slate-800 text-slate-300 border-slate-700'}">${lbl}</button>
              `).join('')}
            </div>
          </div>
        </div>

        <label class="flex items-center gap-2 cursor-pointer bg-slate-800/80 px-3 py-2 rounded-xl border border-slate-700 mb-4 text-xs">
          <input type="checkbox" id="input-annotation-print" ${initialPrint ? 'checked' : ''} class="w-4 h-4 accent-amber-500 cursor-pointer" />
          <span class="font-bold text-amber-200">🖨️ Inclure cette annotation dans l'impression PDF</span>
        </label>

        <div class="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
          <button id="btn-ann-modal-cancel" type="button" class="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer">Annuler</button>
          <button id="btn-ann-modal-save" type="button" class="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black shadow-lg cursor-pointer">✓ Enregistrer</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const ta = modal.querySelector('#input-annotation-text');
    setTimeout(() => { if (ta) { ta.focus(); ta.select(); } }, 40);

    modal.querySelectorAll('#ann-color-swatches button').forEach(b => {
      b.addEventListener('click', () => {
        selectedColor = b.getAttribute('data-color');
        modal.querySelectorAll('#ann-color-swatches button').forEach(o => {
          o.className = `w-6 h-6 rounded-full border-2 cursor-pointer transition-transform hover:scale-110 ${o === b ? 'border-white scale-110 ring-2 ring-amber-300' : 'border-slate-700'}`;
        });
      });
    });

    modal.querySelectorAll('#ann-size-btns button').forEach(b => {
      b.addEventListener('click', () => {
        selectedSize = b.getAttribute('data-size');
        modal.querySelectorAll('#ann-size-btns button').forEach(o => {
          o.className = `px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ${o === b ? 'bg-amber-500 text-white border-amber-300' : 'bg-slate-800 text-slate-300 border-slate-700'}`;
        });
      });
    });

    const close = () => modal.remove();
    const save = () => {
      const txt = (ta?.value || '').trim();
      if (!txt) {
        if (ta) ta.focus();
        return;
      }
      const printVal = !!modal.querySelector('#input-annotation-print')?.checked;
      this._upsertAnnotation({
        id: existingAnnotation ? existingAnnotation.id : null,
        lat,
        lon,
        text: txt,
        color: selectedColor,
        fontSize: selectedSize,
        print: printVal
      });
      close();
      if (this.annotationModeActive) {
        this.toggleAnnotationMode(false);
      }
    };

    modal.querySelector('#btn-ann-modal-close')?.addEventListener('click', close);
    modal.querySelector('#btn-ann-modal-cancel')?.addEventListener('click', close);
    modal.querySelector('#btn-ann-modal-save')?.addEventListener('click', save);
    modal.addEventListener('click', (ev) => { if (ev.target === modal) close(); });
    ta?.addEventListener('keydown', (ke) => {
      if (ke.key === 'Enter' && !ke.shiftKey) {
        ke.preventDefault();
        save();
      } else if (ke.key === 'Escape') {
        ke.preventDefault();
        close();
      }
    });
  }

  _upsertAnnotation({ id, lat, lon, text, color, fontSize, print }) {
    if (!this.mapAnnotations) this.mapAnnotations = [];
    let ann = id ? this.mapAnnotations.find(a => a.id === id) : null;
    if (ann) {
      ann.lat = Number(lat);
      ann.lon = Number(lon);
      ann.text = text;
      ann.color = color;
      ann.fontSize = fontSize;
      ann.print = print !== false;
    } else {
      ann = {
        id: 'ann_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        lat: Number(lat),
        lon: Number(lon),
        text,
        color: color || '#dc2626',
        fontSize: fontSize || 'md',
        print: print !== false,
        marker: null
      };
      this.mapAnnotations.push(ann);
    }
    this._saveMapAnnotations();
    this._renderAllMapAnnotations();
    this._updateAnnotationButtonUI();
    this._renderAnnotationListPanel(true);
  }

  deleteMapAnnotation(id) {
    if (!this.mapAnnotations) return;
    const idx = this.mapAnnotations.findIndex(a => a.id === id);
    if (idx === -1) return;
    const [removed] = this.mapAnnotations.splice(idx, 1);
    if (removed && removed.marker && this.annotationLayer) {
      try { this.annotationLayer.removeLayer(removed.marker); } catch (e) {}
    }
    this._saveMapAnnotations();
    this._updateAnnotationButtonUI();
    this._renderAnnotationListPanel();
  }

  clearAllMapAnnotations() {
    if (this.annotationLayer) {
      this.annotationLayer.clearLayers();
    }
    this.mapAnnotations = [];
    this._saveMapAnnotations();
    this._updateAnnotationButtonUI();
    this._renderAnnotationListPanel();
  }

  _renderAllMapAnnotations() {
    if (!this.map) return;
    if (!this.annotationLayer) {
      this.annotationLayer = L.layerGroup().addTo(this.map);
    }
    this.annotationLayer.clearLayers();
    (this.mapAnnotations || []).forEach(ann => {
      const fs = ann.fontSize === 'lg' ? '13px' : (ann.fontSize === 'sm' ? '10.5px' : '11.5px');
      const noPrintTag = ann.print === false
        ? `<span style="margin-left:4px;font-size:10px;opacity:0.8;" title="Non imprimée en PDF">🚫</span>`
        : '';
      const icon = L.divIcon({
        className: 'map-free-annotation-pin',
        html: `
          <div style="position:relative; display:inline-flex; align-items:center; gap:5px; transform:translate(-6px, -50%); pointer-events:auto;">
            <span style="width:11px; height:11px; border-radius:50%; background:${this._escapeHtml(ann.color)}; border:2px solid #ffffff; box-shadow:0 2px 5px rgba(0,0,0,0.45); flex-shrink:0;"></span>
            <span style="background:rgba(255,255,255,0.95); color:#0f172a; border:2px solid ${this._escapeHtml(ann.color)}; border-radius:8px; padding:2px 7px; font-size:${fs}; font-weight:800; line-height:1.25; white-space:pre-wrap; max-width:210px; box-shadow:0 3px 10px rgba(15,23,42,0.28); cursor:grab;">${this._escapeHtml(ann.text)}${noPrintTag}</span>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0]
      });

      const m = L.marker([ann.lat, ann.lon], { draggable: true, icon, zIndexOffset: 850 });
      m.on('dragend', (ev) => {
        const pos = ev.target.getLatLng();
        ann.lat = pos.lat;
        ann.lon = pos.lng;
        this._saveMapAnnotations();
      });

      const popEl = document.createElement('div');
      popEl.style.cssText = 'font-family:sans-serif; min-width:190px; max-width:250px; padding:2px;';
      popEl.innerHTML = `
        <div style="font-weight:900; color:${this._escapeHtml(ann.color)}; font-size:12px; margin-bottom:4px;">📝 Annotation</div>
        <div style="font-size:12px; color:#0f172a; font-weight:700; margin-bottom:6px; white-space:pre-wrap;">${this._escapeHtml(ann.text)}</div>
        <div style="display:flex; flex-direction:column; gap:4px;">
          <button type="button" class="ann-pop-print" style="background:${ann.print !== false ? '#ecfdf5' : '#fef2f2'}; color:${ann.print !== false ? '#047857' : '#b91c1c'}; border:1px solid ${ann.print !== false ? '#6ee7b7' : '#fca5a5'}; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:800; cursor:pointer;">
            ${ann.print !== false ? '🖨️ Imprimée en PDF : OUI' : '🚫 Imprimée en PDF : NON'}
          </button>
          <div style="display:flex; gap:4px;">
            <button type="button" class="ann-pop-edit" style="flex:1; background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">✏️ Modifier</button>
            <button type="button" class="ann-pop-del" style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:4px 8px; border-radius:6px; font-size:11px; font-weight:700; cursor:pointer;">🗑️</button>
          </div>
        </div>
      `;
      popEl.querySelector('.ann-pop-print').addEventListener('click', () => {
        ann.print = (ann.print === false);
        this._saveMapAnnotations();
        this._renderAllMapAnnotations();
        this._renderAnnotationListPanel();
      });
      popEl.querySelector('.ann-pop-edit').addEventListener('click', () => {
        m.closePopup();
        this.openAnnotationModal({ lat: ann.lat, lon: ann.lon, existingAnnotation: ann });
      });
      popEl.querySelector('.ann-pop-del').addEventListener('click', () => {
        m.closePopup();
        this.deleteMapAnnotation(ann.id);
      });

      m.bindPopup(popEl);
      ann.marker = m;
      this.annotationLayer.addLayer(m);
    });
  }
}

window.MapManager = MapManager;


if (typeof window !== 'undefined') {
  window.copyGpsCoords = function(lat, lon, btnEl) {
    if (window.MapManagerInstance && typeof window.MapManagerInstance.copyGpsCoords === 'function') {
      window.MapManagerInstance.copyGpsCoords(lat, lon, btnEl);
    }
  };
  window.copyCadastreRef = function(idu, btnEl) {
    if (window.MapManagerInstance && typeof window.MapManagerInstance.copyCadastreRef === 'function') {
      window.MapManagerInstance.copyCadastreRef(idu, btnEl);
    }
  };
}
