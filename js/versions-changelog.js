/**
 * Historique officiel des versions de Map & Rando (depuis α2.0)
 * JLDApps 2026 — Mis à jour systématiquement à chaque modification.
 */
(function () {
  window.MAPRANDO_CURRENT_VERSION = 'α3.37';
  window.MAPRANDO_CURRENT_DATE = '10/12/2026';

  window.MAPRANDO_VERSION_HISTORY = [
    {
      version: 'α3.37',
      date: '10/12/2026',
      builds: 'v287',
      title: 'Séparateur vertical coulissant entre la Carte et le Tableau (Vue Mixte)',
      details: 'Ajout d\'une barre de séparation verticale redimensionnable entre la carte et le tableau des randonnées dans RandoFinder (#randonner) : glisser-déposer fluide de 20 % à 80 %, double-clic pour réinitialiser 50/50 et mémorisation automatique.'
    },
    {
      version: 'α3.36',
      date: '10/12/2026',
      builds: 'v286',
      title: 'Option « Faire ceci pour les suivants » sur les doublons lors du chargement GPX multiple',
      details: 'Ajout d\'une case à cocher dans la fenêtre de doublon GPX permettant d\'appliquer automatiquement le choix (Ignorer, Remplacer l\'existante ou Ajouter quand même) à tous les fichiers suivants d\'un même lot.'
    },
    {
      version: 'α3.35',
      date: '07/12/2026',
      builds: 'v285',
      title: 'Export et ré-ouverture des listes de parcelles cadastrales (GeoJSON & CSV Excel)',
      details: 'Ajout dans le panneau Parcelles Cadastre des boutons « 💾 Exporter » (.geojson avec géométries, couleurs et visibilité), « 📂 Ouvrir » (rechargement instantané sur la carte avec choix Remplacer ou Fusionner) et « 📊 CSV » (tableau récapitulatif des parcelles et surfaces compatible Excel).'
    },
    {
      version: 'α3.34',
      date: '07/12/2026',
      builds: 'v284',
      title: 'Mise à jour du mode d\'emploi web et PDF',
      details: 'Actualisation de la documentation utilisateur intégrée et du guide PDF.'
    },
    {
      version: 'α3.33',
      date: '07/12/2026',
      builds: 'v283',
      title: 'Affinage des vitesses moyennes par tranche de pente FFR sur 5 GPX',
      details: 'Ajustement du profil réel de vitesses selon la pente sur la base de 5 traces GPX (87,4 km / 23,3 h) : montée 3,83 / 3,93 / 3,51 / 3,03 / 2,40 km/h ; descente 4,03 / 4,06 / 3,70 / 3,20 / 2,59 km/h pour le calcul automatique du Tableau de Marche FFRandonnée.'
    },
    {
      version: 'α3.32',
      date: '07/12/2026',
      builds: 'v282',
      title: 'Vitesses moyennes par tranche de pente dans le Tableau de Marche FFR',
      details: 'Intégration de votre profil réel de vitesses selon la pente (issu de l\'analyse de vos 3 GPX : montée 4,14 / 3,99 / 3,55 / 3,03 / 2,39 km/h ; descente 4,42 / 4,45 / 3,96 / 3,40 / 2,59 km/h) pour pré-remplir automatiquement chaque tronçon du Tableau de Marche FFRandonnée, avec bouton « 📊 Vitesses pente » pour réappliquer le modèle ou basculer sur une vitesse fixe.'
    },
    {
      version: 'α3.31',
      date: '06/12/2026',
      builds: 'v281',
      title: 'Mesure avec suivi automatique des chemins & suppression par double-clic dans Modifier GPX',
      details: 'Dans l\'outil « 📏 Mesurer », sélecteur entre « 📏 Ligne droite » et « 🥾 Suivi chemin » automatique (IGN BD TOPO® / BRouter) calculant la distance réelle le long des sentiers point par point. Dans « 🛠️ Modifier une trace GPX », un double-clic sur une poignée (ou un point ajouté) le supprime immédiatement et raccorde automatiquement la trace (annulable par Ctrl+Z).'
    },
    {
      version: 'α3.30',
      date: '06/12/2026',
      builds: 'v280',
      title: 'Annotations libres sur la carte & case à cocher « Annotations » à l\'impression',
      details: 'Ajout du bouton « 📝 Annoter » (et de l\'action « 📝 Ajouter une annotation ici » au clic droit sur la carte) pour écrire des textes libres déplaçables (avec couleur, taille, modification, suppression et option par annotation). Ajout d\'une case à cocher « Annotations » dans les deux fenêtres d\'impression (Fiche Randonnée et Imprimer une zone) pour décider de leur impression en PDF.'
    },
    {
      version: 'α3.29',
      date: '05/12/2026',
      builds: 'v279',
      title: 'Case à cocher « Waypoints » dans les deux fenêtres d\'impression',
      details: 'Ajout d\'une case « Waypoints » (cochée par défaut) dans l\'impression de la Fiche Randonnée (Randonner) et dans « Imprimer une zone » (Randonner / Cartes & Outils) : les points d\'intérêt de la trace sont dessinés sur la carte PDF avec leur nom (pastille ambre + étiquette), y compris en format A3 sur 2 feuilles A4 et avec les cadrages serré / corridor.'
    },
    {
      version: 'α3.28',
      date: '04/12/2026',
      builds: 'v278',
      title: 'Kilométrage parcouru affiché en survolant la trace',
      details: 'En déplaçant la souris sur une trace, l\'infobulle du curseur affiche désormais, en plus de l\'altitude, le kilométrage parcouru depuis le départ (ex. « ⛰️ 245 m • 📏 6,40 km »), avec un indicateur 📏 dédié dans la barre d\'information du bas de la carte.'
    },
    {
      version: 'α3.27',
      date: '04/12/2026',
      builds: 'v277',
      title: 'Bouton « ➕ Rajouter à la trace » dans Modifier une trace GPX',
      details: 'Ajout dans l\'éditeur de trace GPX du mode « Rajouter à la trace » permettant de prolonger un itinéraire existant depuis la fin (A) ou le départ (D) en Auto-routage (sentiers IGN BD TOPO® / BRouter) ou en Ligne Droite, avec ruban de points déplaçables (+1, +2…), fermeture d\'un parcours ouvert en boucle (aperçu 2 chemins retour Direct / Alternatif ou ligne droite + réouverture), calcul altimétrique IGN RGE ALTI et annulation Ctrl+Z.'
    },
    {
      version: 'α3.26',
      date: '04/12/2026',
      builds: 'v276',
      title: 'Enrichissement complet du module Patrimoine & Mémoriaux',
      details: 'Exploitation étendue des fiches OSM (inscriptions gravées, sujet et conflit commémorés, auteur, matériau, 19 sous-types de mémoriaux, polygones way, lien Base Mérimée POP), enrichissement automatique au clic via subject:wikipedia/subject:wikidata, Wikidata (description et photo P18), photos terrain Panoramax / Wikimedia Commons et recherche contextuelle par commune + lien OSM direct.'
    },
    {
      version: 'α3.25',
      date: '04/12/2026',
      builds: 'v275',
      title: 'Cadrage PDF minimal autour de la trace (Serré au plus près & Mode Corridor blanc)',
      details: 'Ajout dans Fiche Randonnée (Randonner) et Imprimer une zone (Randonner / Cartes & Outils) du sélecteur « Cadrage autour du tracé » : mode « Serré au plus près de la trace » (zoom continu maximal, marge minimale ~4 % et cadre papier ajusté aux proportions du parcours, libérant une colonne pour le profil en Paysage) et mode « Corridor » (masquage en fond blanc hors d\'une bande de 150 m à 750 m autour du sentier pour économiser l\'encre), avec correction de l\'alignement exact des tuiles et recentrage IGN TOP 25.'
    },
    {
      version: 'α3.24',
      date: '04/12/2026',
      builds: 'v273–v274',
      title: 'Style du tracé PDF personnalisable & Format « A3 sur 2 feuilles A4 (recouvrement 2 cm) »',
      details: 'Dans les deux modules (Randonner et Cartes & Outils), réglage complet du tracé GPX imprimé en PDF (couleur + sélecteur libre, épaisseur 0,5× à 2,5×, opacité/transparence 20 % à 100 % avec aperçu en direct) et ajout du format « A3 sur 2 feuilles A4 (recouvrement 2 cm) » en raccord à ras bord sans découpage (0 mm côté raccord, aucune inscription sur les bords de jonction, croix de calage + uniquement en marge extérieure), échelle vraie préservée et profil altimétrique optionnel sur une 3ᵉ feuille A4.'
    },
    {
      version: 'α3.23',
      date: '03/12/2026',
      builds: 'v272',
      title: 'Remplacement du bouton « Cap » par « Mesure d\'azimut » (interface & mode d\'emploi)',
      details: 'Renommage complet du bouton « Cap » en « Mesure d\'azimut » et harmonisation de tous les libellés associés (panneau de visée 1 à 3 azimuts, étiquettes sur carte et export PDF, mesure de tronçon, mode d\'emploi web intégré et manuel PDF avec nouvelle capture Figure 6).'
    },
    {
      version: 'α3.22',
      date: '02/12/2026',
      builds: 'v271',
      title: 'Affichage de la superficie de la ville dans la fiche de recherche',
      details: 'Affichage automatique de la superficie exacte (en km², ou km² + hectares sous 1 km²) dans la fiche popup d\'une ville/commune recherchée, juste au-dessus du bouton d\'affichage du territoire : valeur officielle IGN en France (geo.api.gouv.fr) et calcul géodésique sphérique à partir du contour OpenStreetMap dans le monde, avec mise en cache partagée pour un affichage instantané du contour.'
    },
    {
      version: 'α3.21',
      date: '02/12/2026',
      builds: 'v270',
      title: 'Limites communales haute visibilité en trait blanc-noir-blanc',
      details: 'Renforcement du contraste des frontières de villes/communes affichées depuis la recherche : double contour superposé blanc (7 px) / noir (3 px) donnant un trait continu blanc-noir-blanc très lisible sur fond IGN, satellite ou cadastre.'
    },
    {
      version: 'α3.20',
      date: '02/12/2026',
      builds: 'v269',
      title: 'Affichage du territoire en grisé translucide lors d\'une recherche de ville',
      details: 'Ajout d\'un bouton bascule dans la popup d\'information après recherche d\'une ville, commune ou zone administrative (« Afficher / Masquer le territoire (grisé) ») : trace la limite officielle exacte en France (geo.api.gouv.fr) et dans le monde (OpenStreetMap Nominatim) sans gêner les clics sur la carte ni l\'affichage des traces.'
    },
    {
      version: 'α3.19',
      date: '02/12/2026',
      builds: 'v268',
      title: 'Chargement paresseux (Lazy Loading) GPX & restauration des 295 randonnées Base JLDApps',
      details: 'Synchronisation allégée par métadonnées seules (~106 Ko en ~0,75 s au lieu de télécharger les 159 Mo de XML GPX en bloc, éliminant l\'erreur timeout HTTP 500 sur Supabase), couplée au téléchargement à la demande du tracé GPX complet au clic/sélection avec mise en cache IndexedDB et stockage localStorage allégé.'
    },
    {
      version: 'α3.18',
      date: '02/12/2026',
      builds: 'v267',
      title: 'Chevrons directionnels d\'écoulement (amont → aval) sur les cours d\'eau',
      details: 'Affichage automatique de chevrons orientés dans le sens réel du courant (amont vers aval) le long des cours d\'eau affichés, avec contrôle altimétrique groupé IGN RGE Alti® / Open-Meteo pour redresser les tronçons inversés et réactualisation adaptative à chaque niveau de zoom.'
    },
    {
      version: 'α3.17',
      date: '02/12/2026',
      builds: 'v266',
      title: 'Détection exacte des communes par contour polygonal GeoJSON (point-in-polygon)',
      details: 'Correction du cache spatial des communes (barre noire du bas et menu clic droit) : remplacement de l\'ancienne boîte englobante rectangulaire (bbox), qui pouvait déborder sur les communes voisines (ex. Le Castellet sur Évenos/Le Beausset), par le contour polygonal GeoJSON officiel complet (Polygon & MultiPolygon avec gestion des enclaves).'
    },
    {
      version: 'α3.16',
      date: '02/12/2026',
      builds: 'v265',
      title: 'Menu clic droit sur carte (Copier GPS / Fiche complète / Coller et centrer)',
      details: 'Ajout d\'un menu contextuel au clic droit (et appui long sur mobile) sur la carte : fige exactement le point visé (WGS84, UTM, altitude IGN RGE ALTI et commune) avec options « Copier GPS », « Copier fiche complète » et « Coller des coordonnées (Aller au point) » (formats décimaux, DMS, UTM et liens Google Maps/OSM), et suppression du bouton redondant « Copier » de la barre noire du bas.'
    },
    {
      version: 'α3.15',
      date: '01/12/2026',
      builds: 'v264',
      title: 'Dédoublonnage base Sanaryens, recherche universelle & épuration carte Randonner',
      details: 'Suppression des 212 doublons JLDApps dans la table Club Randonneurs Sanaryens sur Supabase (15 traces exclusives conservées, Base JLDApps strictement sanctuarisée à 295 randonnées) avec autorité Cloud sur le cache local ; retrait du bouton redondant « Mode d\'emploi » sur la carte Randonner et activation de la barre de recherche universelle (lieux, chemins, GR® et cours d\'eau + Ma position) sans chevauchement avec l\'IBP Index ni les commandes de zoom.'
    },
    {
      version: 'α3.14',
      date: '30/11/2026',
      builds: 'v262 – v263',
      title: 'Altitudes préservées après plan de marche FFR / édition GPX & agrandissement par les 4 coins du profil alti',
      details: 'Correction majeure dans Modifier une trace GPX : lecture des altitudes réelles depuis les points de la trace (au lieu de 0 m) lors de l\'ajout de waypoints, après un plan de marche FFR ou un raccordement par sentiers, avec sécurité IGN RGE ALTI avant export. Agrandissement proportionnel sans déformation du profil altimétrique en tirant sur l\'un des 4 coins (comme sur une image, double-clic = taille par défaut).'
    },
    {
      version: 'α3.13',
      date: '30/11/2026',
      builds: 'v261',
      title: 'Profils altimétriques synthétiques : fusion des micro-tranches de pente',
      details: 'Élimination de l\'effet « code-barres » sur les profils altimétriques des 2 cartes (et impressions A4/A3 / PDF) : fenêtre de lissage élargie (~3,5 %, 200 m à 600 m) et fusion automatique de toute bande couleur/motif trop étroite (< ~4 % du parcours, soit 250 m à 700 m min) dans la zone voisine la plus proche.'
    },
    {
      version: 'α3.12',
      date: '30/11/2026',
      builds: 'v260',
      title: 'Lissage adaptatif des couleurs et motifs de pente sur les profils altimétriques',
      details: 'Remplacement de la fenêtre fixe de 60 m par un lissage proportionnel à la longueur de la randonnée (~2,5 % du tracé, borné entre 150 m et 400 m) sur les 2 systèmes de carte (Cartes & Outils et Randonner), ainsi que sur les fiches topo PDF et impressions A4/A3.'
    },
    {
      version: 'α3.11',
      date: '30/11/2026',
      builds: 'v259',
      title: 'Dénivelé haute précision en création GPX (IGN RGE ALTI tous les ~25 m)',
      details: 'Densification automatique des segments droits (> 35 m) tous les ~30 m, échantillonnage altimétrique haute résolution par distance réelle tous les ~25 m (jusqu\'à 600 relevés IGN RGE ALTI par lots parallèles au lieu de 60 points fixes), interpolation pondérée par la distance et calcul du D+ avec lissage léger + seuil d\'hystérésis 2 m cohérent avec le lecteur GPX.'
    },
    {
      version: 'α3.10',
      date: '28/11/2026',
      builds: 'v256 – v258',
      title: 'Agrandissement proportionnel des barres basses (jusqu\'à 200 %), ordre échelle/Leaflet & documentation',
      details: 'Poignée d\'agrandissement (⇕) au survol du bord supérieur de la barre noire et des boutons blancs : glisser vers le haut/bas agrandit ou réduit proportionnellement toutes les barres (100 % à 200 %, mémorisé, double-clic = 100 %) avec affichage intégral des coordonnées GPS/UTM/Altitude/Commune ; échelle graphique placée à gauche de l\'indication Leaflet ; Mode d\'Emploi Web et PDF (17 pages) mis à jour.'
    },
    {
      version: 'α3.9',
      date: '28/11/2026',
      builds: 'v255',
      title: 'Alignement des barres basses anti-chevauchement & nettoyage en-tête',
      details: 'Barre noire (Échelle/GPS/UTM/Altitude) et boutons blancs (Légende, Imprimer, Cap, Mesurer) unifiés sur la même hauteur (44 px) sans chevauchement ; bouton Cadastre « Parcelles (0/50) » placé juste au-dessus de « Mesurer » ; échelle graphique et mention Leaflet alignées juste au-dessus de la barre noire ; suppression du badge v95 en haut à droite des cartes.'
    },
    {
      version: 'α3.8',
      date: '27/11/2026',
      builds: 'v253 – v254',
      title: 'Historique interactif des versions & harmonisation branding',
      details: 'Tableau interactif de l\'historique des versions depuis α2.0 accessible au clic sur « Map & Rando », mise à jour de la date officielle (27/11/2026), logo JLDApps restauré dans l\'en-tête d\'accueil et placement épuré sur la couverture du PDF (17 pages).'
    },
    {
      version: 'α3.7',
      date: '27/11/2026',
      builds: 'v245 – v252',
      title: 'Catalogue pleine page des 1 538 cartes IGN & Calanques',
      details: 'Nouvelle fiche pleine page (100vw × 100vh) dans Guides & Savoirs recensant les 1 537 feuilles IGN France métropolitaine (580 TOP 25 ET/OT + 957 Série Bleue SB) étendues à la carte spéciale IGN 89035 – Les Calanques (éd. 2025). Recherche instantanée, tri par colonne, info-bulles explicatives au survol et bouton « Voir sur la carte ».'
    },
    {
      version: 'α3.6',
      date: '27/11/2026',
      builds: 'v236 – v244',
      title: 'Clic direct cours d\'eau (IGN BD TOPO) & GR®, logo JLDApps, PPT',
      details: 'Détection et illumination instantanées au clic direct sur un cours d\'eau via l\'API officielle IGN WFS BDTOPO_V3:cours_d_eau et sur les GR® sur toutes les cartes (priorité au cours d\'eau sous le clic), fenêtre d\'info à droite du tracé, effacement complet via la croix ✕, logo JLDApps à gauche de chaque mention et présentation PowerPoint 17 slides.'
    },
    {
      version: 'α3.5',
      date: '26/11/2026',
      builds: 'v232 – v235',
      title: 'Recherche universelle des cours d\'eau & altitude LiDAR GPS',
      details: 'Recherche des cours d\'eau (IGN Hydrographie + OSM) avec classification (Fleuve, Rivière, Ruisseau, Torrent, Canal, Cascade) et animation d\'écoulement haute visibilité, altitude IGN RGE ALTI dans « Ma position GPS », et tracé affiné de la frontière franco-belge.'
    },
    {
      version: 'α3.4',
      date: '25/11/2026',
      builds: 'v226 – v231',
      title: 'Profil altimétrique avancé, pentes paramétrables & impression A4/A3',
      details: 'Auto-enrichissement altimétrique IGN RGE ALTI si profil à 0 m, impression pleine page A4/A3 paysage du profil, projection des sommets/waypoints/POI nommés, coloration et motifs hachurés paramétrables par tranches de pente % (montée & descente) et décodage XML complet.'
    },
    {
      version: 'α3.3',
      date: '24/11/2026',
      builds: 'v220 – v225',
      title: 'Cadastre officiel IGN France & gestionnaire de 50 parcelles',
      details: 'Intégration du calque transparent Cadastre officiel IGN (Parcellaire Express) avec lettres de sections, interrogation au clic (fenêtre flottante déplaçable/minimisable), recherche IGN par commune/section/numéro, coloration personnalisée jusqu\'à 50 parcelles et calcul de surface cumulée.'
    },
    {
      version: 'α3.2',
      date: '23/11/2026',
      builds: 'v209 – v219',
      title: 'Ma position GPS, Satellite IGN BD ORTHO 20 cm & étanchéité vues',
      details: 'Bouton « Ma position GPS » dans les 2 barres de recherche, dissociation stricte Satellite IGN BD ORTHO 20 cm (avec date de prise de vue) vs Esri, bouton œil individuel en multi-traces, étanchéité absolue Randonner / Cartes & Outils et enrichissement Wikipédia conditionnel du patrimoine.'
    },
    {
      version: 'α3.1',
      date: '22/11/2026',
      builds: 'v200 – v208',
      title: 'Patrimoine touristique, 65 sigles officiels & comparatif 10 solutions',
      details: 'Module Patrimoine & Curiosités touristiques (pastilles dorées clignotantes, ajout en 1 clic comme jalon, copie GPS), glossaire exhaustif des 65 sigles & acronymes officiels, grand comparatif 10 solutions dans le Mode d\'Emploi Web & PDF (17 pages) et aperçu des 2 chemins retour au départ.'
    },
    {
      version: 'α3.0',
      date: '22/11/2026',
      builds: 'v190 – v199',
      title: 'Refonte majeure α3.0, Fiche Topo IGN A4 & modale JLDApps',
      details: 'Nouvelle ergonomie en 2 étapes, réduction/agrandissement des panneaux (−/□), Fiche Topo sur fond IGN TOP 25 officiel A4 paysage, modale « Autres applications JLDApps » (WaterMetrics, FuelCoPilot) et ouverture optimisée de Cartes & Outils au 1:25 000.'
    },
    {
      version: 'α2.5',
      date: '22/11/2026',
      builds: 'v189',
      title: 'RGPD complet & politique de confidentialité',
      details: 'Mise à jour exhaustive du paragraphe RGPD (absence de géolocalisation serveur, traitement des emails et stockage des traces du module club).'
    },
    {
      version: 'α2.4',
      date: '22/11/2026',
      builds: 'v188',
      title: 'Info-bulles du comparatif & synchronisation des ressources',
      details: 'Clarification des mentions et info-bulles du tableau comparatif et synchronisation complète CSS / générateur PDF / déploiement.'
    },
    {
      version: 'α2.3',
      date: '22/11/2026',
      builds: 'v187',
      title: 'RGPD dans les CGU & mise à jour waypoints',
      details: 'Intégration des mentions RGPD dans les Mentions Légales & CGU et mise à jour de la section waypoints dans le mode d\'emploi et le comparatif.'
    },
    {
      version: 'α2.2',
      date: '21/11/2026',
      builds: 'v186',
      title: 'Normalisation du contact email RandoFinder',
      details: 'Harmonisation de l\'objet d\'email de contact vers RandoFinder dans la fenêtre de suggestions.'
    },
    {
      version: 'α2.1',
      date: '21/11/2026',
      builds: 'v185',
      title: 'Stabilisation du panneau de contact mailto',
      details: 'Correction de la fermeture intempestive de la bulle de contact email au survol avec pontage fluide.'
    },
    {
      version: 'α2.0',
      date: '21/11/2026',
      builds: 'v184',
      title: 'Waypoints en mode édition & bascule coordonnées GPS',
      details: 'Ajout interactif de waypoints directement en mode édition GPX et bascule rapide d\'affichage des coordonnées GPS sur les traces.'
    }
  ];

  window.openVersionHistoryModal = function () {
    let modal = document.getElementById('modal-version-history');
    if (modal) {
      modal.remove();
    }

    const esc = (s) => String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const rowsHtml = window.MAPRANDO_VERSION_HISTORY.map((item, idx) => {
      const isCurrent = idx === 0;
      const rowBg = isCurrent
        ? 'bg-emerald-950/45 hover:bg-emerald-900/45'
        : 'hover:bg-slate-800/50';
      const badgeCls = isCurrent
        ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
        : 'bg-slate-800 border-slate-700 text-slate-200';
      const currentTag = isCurrent
        ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">Actuelle</span>'
        : '';
      return `
        <tr class="${rowBg} transition">
          <td class="px-4 py-3 whitespace-nowrap align-top">
            <span class="inline-block px-2.5 py-1 rounded-lg border font-mono text-sm font-black ${badgeCls}">${esc(item.version)}</span>${currentTag}
            <div class="text-[11px] text-slate-400 font-mono mt-1">${esc(item.builds)}</div>
          </td>
          <td class="px-4 py-3 whitespace-nowrap align-top font-mono text-sm text-slate-300">${esc(item.date)}</td>
          <td class="px-4 py-3 align-top">
            <div class="font-extrabold text-white text-sm sm:text-[15px] mb-0.5">${esc(item.title)}</div>
            <div class="text-xs sm:text-sm text-slate-300 leading-relaxed">${esc(item.details)}</div>
          </td>
        </tr>`;
    }).join('');

    modal = document.createElement('div');
    modal.id = 'modal-version-history';
    modal.style.cssText = 'position:fixed; inset:0; z-index:100000; background:rgba(2,6,23,0.88); backdrop-filter:blur(6px); display:flex; align-items:center; justify-content:center; padding:16px;';

    modal.innerHTML = `
      <div class="bg-slate-900 border-2 border-emerald-500/60 rounded-3xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden text-slate-200">
        <div class="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800 bg-slate-950/70 flex-shrink-0">
          <div>
            <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-black uppercase tracking-wider mb-1">
              <span>HISTORIQUE DES VERSIONS &bull; DEPUIS α2.0 &bull; <img src="images/logo_jldapps.png" alt="JLDApps" class="inline-block w-[1.2em] h-[1.2em] rounded-[3px] align-[-0.18em] mr-1 select-none" />JLDApps 2026</span>
            </div>
            <h3 class="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
              <span>🗺️</span>
              <span>Évolution de Map &amp; Rando</span>
              <span class="text-xs sm:text-sm font-extrabold text-emerald-300 bg-emerald-950/90 px-2.5 py-0.5 rounded-full border border-emerald-500/40">${esc(window.MAPRANDO_CURRENT_VERSION)} (${esc(window.MAPRANDO_CURRENT_DATE)})</span>
            </h3>
          </div>
          <button type="button" id="btn-close-version-history"
                  class="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-sm cursor-pointer transition border border-slate-700"
                  title="Fermer (Échap)">✕</button>
        </div>

        <div class="flex-1 min-h-0 overflow-auto p-4 sm:p-6">
          <div class="rounded-2xl border border-slate-800 overflow-hidden bg-slate-950/50">
            <table class="w-full text-left border-collapse">
              <thead class="sticky top-0 z-10 bg-slate-900 text-slate-200 border-b border-slate-700 text-xs font-extrabold uppercase tracking-wider">
                <tr>
                  <th class="px-4 py-3 whitespace-nowrap">Version</th>
                  <th class="px-4 py-3 whitespace-nowrap">Date</th>
                  <th class="px-4 py-3">Principales évolutions &amp; nouveautés</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                ${rowsHtml}
              </tbody>
            </table>
          </div>
        </div>

        <div class="px-6 py-3.5 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between gap-3 flex-shrink-0">
          <span class="text-xs text-slate-400">
            ${window.MAPRANDO_VERSION_HISTORY.length} jalons recensés depuis α2.0 (21/11/2026) — mis à jour automatiquement à chaque évolution.
          </span>
          <button type="button" id="btn-close-version-history-footer"
                  class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition shadow-md">
            Fermer
          </button>
        </div>
      </div>
    `;

    const closeModal = () => {
      modal.remove();
      document.removeEventListener('keydown', onEsc);
    };
    const onEsc = (ev) => {
      if (ev.key === 'Escape') closeModal();
    };

    modal.addEventListener('click', (ev) => {
      if (ev.target === modal) closeModal();
    });
    modal.querySelector('#btn-close-version-history').addEventListener('click', closeModal);
    modal.querySelector('#btn-close-version-history-footer').addEventListener('click', closeModal);
    document.addEventListener('keydown', onEsc);

    document.body.appendChild(modal);
  };
})();
