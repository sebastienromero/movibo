// Carte de notation complète, chargée uniquement hors de la prévisualisation Canvas.
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {createRating, getSegmentAverages, getApprovedSegmentComments} from './client.js'

/**
 * Configuration centralisée de Rate Your Track Bogotá
 *
 * Ce fichier contient toutes les constantes et valeurs configurables de l'application.
 * Modifier ces valeurs permet d'ajuster le comportement global sans chercher dans le code.
 */

const CONFIG = {
    // ===== COULEURS =====
    COLORS: {
        // Couleurs des notes (échelle 1-5)
        EXCELLENT: '#22c55e',  // Vert vif - Notes 4.5-5
        GOOD: '#84cc16',       // Vert lime - Notes 3.5-4.49
        AVERAGE: '#eab308',    // Jaune vif - Notes 2.5-3.49
        POOR: '#f97316',       // Orange vif - Notes 1.5-2.49
        BAD: '#ef4444',        // Rouge vif - Notes 0-1.49
        NEUTRAL: '#757575',    // Gris - Segments non notés

        // Couleurs des boutons
        PRIMARY: '#2563eb',
        DANGER: '#dc2626',
        WARNING: '#f39c12'
    },

    // ===== SEUILS DE NOTATION =====
    THRESHOLDS: {
        EXCELLENT: 4.5,  // À partir de 4.5/5
        GOOD: 3.5,       // À partir de 3.5/5
        AVERAGE: 2.5,    // À partir de 2.5/5
        POOR: 1.5        // À partir de 1.5/5
        // En dessous de 1.5 = BAD
    },

    // ===== CRITÈRES DE NOTATION =====
    CRITERIA: {
        security: {
            label: 'Sécurité',
            emoji: '🛡️',
            description: 'Protection contre les accidents et agressions'
        },
        noise: {
            label: 'Bruit',
            emoji: '🔇',
            description: 'Niveau sonore de l\'environnement'
        },
        air: {
            label: 'Qualité de l\'air',
            emoji: '🌬️',
            description: 'Pollution et qualité de l\'air respiré'
        },
        flow: {
            label: 'Fluidité',
            emoji: '🚴',
            description: 'Facilité et continuité du déplacement'
        },
        inclusion: {
            label: 'Inclusion',
            emoji: '♿',
            description: 'Accessibilité pour tous les usagers'
        }
    },

    // ===== CONFIGURATION CARTE =====
    MAP: {
        // Position initiale (Bogotá)
        center: [4.6097, -74.0817],
        zoom: 12,
        minZoom: 10,
        maxZoom: 18,

        // Styles des segments
        defaultWeight: 4,      // Épaisseur segments non notés
        ratedWeight: 5,        // Épaisseur segments notés
        defaultOpacity: 0.90,  // Opacité segments non notés
        ratedOpacity: 0.95     // Opacité segments notés
    },

    // ===== VUES DISPONIBLES =====
    VIEWS: {
        global: 'Note moyenne',
        security: 'Sécurité',
        noise: 'Bruit',
        air: 'Qualité de l\'air',
        flow: 'Fluidité',
        inclusion: 'Inclusion'
    },

    // ===== TEXTES DE L'INTERFACE =====
    TEXTS: {
        appName: '🚴‍♀️ Rate Your Track Bogotá',
        ratingPanelTitle: 'Noter ce segment',
        noRatingMessage: 'Aucune note pour l\'instant',
        saveButton: '💾 Enregistrer',
        resetButton: '🔄 Réinitialiser',
        commentPlaceholder: 'Votre avis sur ce segment...'
    },

    // ===== STOCKAGE =====
    STORAGE: {
        ratingsKey: 'portionRatings',  // Clé localStorage pour les notes
        darkModeKey: 'darkMode'        // Clé localStorage pour le thème
    }
};

// Export pour utilisation dans notation.html
// Note : Pour le moment on utilise une variable globale
// Dans une future version modulaire, on utilisera export/import ES6
window.CONFIG = CONFIG;

// Textos en español para la página de calificación.

const translations = {
    es: {
        // Textos de la aplicación.

        // Nombres de mapas.
        basemapLabel: "Mapa base",
        basemapVoyager: "🗺️ Voyager",
        basemapNeutral: "🎨 Mapa sin calificaciones",
        basemapStreet: "📍 Mapa de calles",

        // Vistas y criterios de calificación.
        filterLabel: "Ver calificaciones por criterio",
        neutralView: "Vista sin calificaciones",
        basemapControl: "Mapa base",
        hidePanel: "Cerrar el panel",
        rateLabel: "Calificar tu recorrido",
        ratingPanelTitle: "Califica tu ciclorruta 🚴",
        criteria: {
            security: "Seguridad",
            noise: "Tranquilidad",
            air: "Calidad del aire",
            flow: "Fluidez del recorrido",
            inclusion: "Accesibilidad",
            global: "Promedio general"
        },
        // Les explications et les repères des notes se modifient ici.
        criteriaHelp: {
            security: {
                description: "Evalúa qué tan segura te parece esta ciclorruta al circular.",
                rating1: "1: vía compartida con vehículos motorizados.",
                rating5: "5: totalmente seguro; dejaría a mi hijo o hija circular solo/a por esta ciclorruta."
            },
            noise: {
                description: "Evalúa qué tan silencioso y agradable es el recorrido.",
                rating1: "1: El ruido del tráfico es constante, intenso y molesto.",
                rating5: "5: Casi no se escucha ruido del tráfico. Es agradable pedalear."
            },
            air: {
                description: "Evalúa la calidad del aire que respiras en la ciclorruta.",
                rating1: "1: el aire se siente muy contaminado y respirar resulta incómodo.",
                rating5: "5: el aire se siente limpio y respirar resulta agradable."
            },
            flow: {
                description: "Evalúa qué tan fácil y continuo es avanzar por la ciclorruta.",
                rating1: "1: hay interrupciones u obstáculos que dificultan avanzar.",
                rating5: "5: puedo avanzar de forma continua, sin interrupciones ni obstáculos."
            },
            inclusion: {
                description: "Evalúa qué tan fácil es usar la ciclorruta para personas de distintas edades y capacidades.",
                rating1: "1: las barreras dificultan el paso a personas con movilidad reducida, mayores, niñas y niños.",
                rating5: "5: personas de distintas edades y capacidades circulan con facilidad, sin ser expertas."
            }
        },

        // Formulario de calificación.
        commentLabel: "💬 Cuéntanos tu experiencia",
        commentGuidance: "Comparte tu experiencia en esta ciclorruta (puntos positivos, puntos negativos, sugerencias de mejora).",
        commentPlaceholder: "Escribe tu comentario aquí...",
        commentLimit: "Máximo: 500 caracteres.",
        submitButton: "Enviar opinión",
        resetButton: "Limpiar recorrido",
        commentTooLong: "El comentario no puede tener más de 500 caracteres.",
        ratingSubmitted: "Tu opinión se envió para revisión y se publicará cuando la apruebe un moderador. Tramos incluidos: {count}.",
        ratingSubmissionFailed: "No fue posible enviar tu opinión. Revisa tu conexión e inténtalo de nuevo.",
        routePlanningInstruction: "Toca el mapa para trazar el tramo que quieres calificar y pulsa \"Calificar\".",
        continueToRating: "Calificar",
        routeNeedsPoint: "Marca al menos un punto en el mapa antes de continuar.",
        clickForComments: "Selecciona un tramo para leer los comentarios aprobados.",
        commentsLoading: "Cargando comentarios aprobados...",
        noApprovedComments: "Este tramo aún no tiene comentarios aprobados.",
        commentsLoadError: "No se pudieron cargar los comentarios.",

        // Ayudas de la tarjeta.
        tooltipAverageRating: "Promedio general",
        tooltipBasedOn: "Con base en",
        tooltipReviews: "calificaciones",
        tooltipComments: "Comentarios",
        tooltipSecurity: "Seguridad",
        tooltipNoise: "Tranquilidad",
        tooltipAir: "Calidad del aire",
        tooltipFlow: "Fluidez del recorrido",
        tooltipInclusion: "Accesibilidad",
        tooltipNoReviews: "Este tramo de ciclorruta aún no tiene calificaciones.",

        // Mensajes de la consola.
        console: {
            ratingCreated: "✅ Calificación creada",
            ratingsLoaded: "📊 {count} calificaciones recuperadas",
            errorCreating: "❌ Error al crear calificación"
        }
    }
};


        // Todos los textos de la página usan el diccionario español.
        function t(key) {
            const keys = key.split('.');
            let value = translations.es;

            for (const k of keys) {
                value = value[k];
                if (!value) return key;
            }

            return value;
        }

        // Completa el texto visible y alternativo del HTML al cargar la página.
        function applySpanishTexts() {
            document.querySelectorAll('[data-i18n]').forEach(el => {
                const key = el.getAttribute('data-i18n');
                el.textContent = t(key);
            });

            document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
                const key = el.getAttribute('data-i18n-placeholder');
                el.placeholder = t(key);
            });

            document.querySelectorAll('[data-i18n-title]').forEach(el => {
                const key = el.getAttribute('data-i18n-title');
                el.title = t(key);
            });
        }



// js/rating-state-map.js
// Rôle : État de la notation, carte MapLibre et infobulles.
// Variables globales
let mapExistantes = null;

// Système rate_your_track : portions de pistes notées par proximité
let portionRatings = JSON.parse(localStorage.getItem('portionRatings') || '{}');
let portionLayers = []; // Couches visuelles des portions colorées
let segmentAverages = {};
let cachedSegmentAverages = null;
let segmentAveragesRequestId = 0;
let commentsRequestId = 0;

// === MIGRATION: Nettoyer les anciennes données incompatibles ===
(function migrateOldData() {
    /* DÉSACTIVÉ: nettoyage forcé du localStorage
    console.warn('🧹 NETTOYAGE FORCÉ du localStorage pour résoudre les bugs...');
    portionRatings = {};
// === MIGRATION: Nettoyer les anciennes données incompatibles ===
(function migrateOldData() {
    /* DÉSACTIVÉ: nettoyage forcé du localStorage
    console.warn('🧹 NETTOYAGE FORCÉ du localStorage pour résoudre les bugs...');
    portionRatings = {};
    localStorage.setItem('portionRatings', JSON.stringify(portionRatings));
    console.log('✅ localStorage complètement nettoyé');
    */

    // VERSION NORMALE: vérifier si migration nécessaire
    let needsMigration = false;

    // Vérifier si les données ont l'ancien format (avec 'feature' au lieu de 'segment')
    Object.keys(portionRatings).forEach(key => {
        const data = portionRatings[key];
        // Vérifier si c'est l'ancien format OU si segment n'est pas un objet GeoJSON valide
        if (data.feature ||
            !data.segment ||
            !data.segment.geometry ||
            !data.segment.properties ||
            !Array.isArray(data.ratings)) {
            needsMigration = true;
        }
    });

    if (needsMigration) {
        console.log('🔄 Nettoyage automatique: ancien format détecté (normal après mise à jour)');
        portionRatings = {};
        localStorage.setItem('portionRatings', JSON.stringify(portionRatings));
        console.log('✅ localStorage nettoyé - les données sont maintenant en D1');
    } else {
        console.log('✅ Format de données correct');
    }
})();

// Variables pour le tracé interactif
let routePoints = [];
let routeLayer = null;
let routeMarkers = [];
let isTracingMode = true; // Mode tracé activé seulement quand le panneau est ouvert
let isPanelOpen = false; // Le panneau est fermé au démarrage
let showRatings = true;
let currentView = 'security';

// Charge les moyennes seulement pour les vues de notation, jamais pour la vue neutre.
async function loadSegmentAverages() {
    const requestId = ++segmentAveragesRequestId;
    if (currentView === 'neutre') {
        segmentAverages = {};
        return;
    }

    const rows = cachedSegmentAverages || await getSegmentAverages();
    if (requestId !== segmentAveragesRequestId || currentView === 'neutre' || !showRatings) return;
    cachedSegmentAverages = rows;
    segmentAverages = Object.fromEntries(
        rows.map(row => [String(row.segment_id), row])
    );
}

// Fonction pour initialiser la carte des pistes existantes
function initMapExistantes() {
    try {
        if (typeof maplibregl === 'undefined') {
            throw new Error('MapLibre GL JS n’est pas chargé');
        }
        if (typeof pistesLineStrings === 'undefined') {
            throw new Error('Données pistesLineStrings non disponibles');
        }

        mapExistantes = new maplibregl.Map({
            container: 'map-existantes',
            style: 'https://tiles.openfreemap.org/styles/liberty',
            center: [-74.0721, 4.6486],
            zoom: 11.5,
            maxZoom: 18,
            attributionControl: { compact: true },
            locale: {
                'AttributionControl.ToggleAttribution': 'Mostrar atribuciones del mapa',
                'FullscreenControl.Enter': 'Entrar en pantalla completa',
                'FullscreenControl.Exit': 'Salir de pantalla completa',
                'GeolocateControl.FindMyLocation': 'Encontrar mi ubicación',
                'GeolocateControl.LocationNotAvailable': 'Ubicación no disponible',
                'Map.Title': 'Mapa',
                'Marker.Title': 'Marcador del mapa',
                'NavigationControl.ResetBearing': 'Restablecer la orientación al norte',
                'NavigationControl.ZoomIn': 'Acercar el mapa',
                'NavigationControl.ZoomOut': 'Alejar el mapa',
                'Popup.Close': 'Cerrar ventana emergente'
            }
        });
        mapExistantes.addControl(new maplibregl.NavigationControl(), 'bottom-right');
        mapExistantes.addControl(new maplibregl.GeolocateControl({
            positionOptions: { enableHighAccuracy: true },
            trackUserLocation: true,
            showUserHeading: true
        }), 'bottom-right');

        mapExistantes.on('load', () => {
            const features = pistesLineStrings.features.map((feature, index) => {
                const properties = feature.properties || {};
                const ratingId = String(feature.id ?? properties.parentId ?? `seg_${index}`);
                return {
                    ...feature,
                    id: ratingId,
                    properties: { ...properties, _ratingId: ratingId }
                };
            });
            window.trackSegments = features;
            window.pistesLayer = true;

            mapExistantes.addSource('rating-tracks', {
                type: 'geojson',
                data: { type: 'FeatureCollection', features },
                promoteId: '_ratingId',
                tolerance: 0
            });
            mapExistantes.addLayer({
                id: 'rating-tracks-line',
                type: 'line',
                source: 'rating-tracks',
                layout: {
                    'line-cap': 'round',
                    'line-join': 'round'
                },
                paint: {
                    'line-color': ['coalesce', ['feature-state', 'color'], CONFIG.COLORS.NEUTRAL],
                    'line-width': ['coalesce', ['feature-state', 'weight'], CONFIG.MAP.defaultWeight],
                    'line-opacity': ['coalesce', ['feature-state', 'opacity'], CONFIG.MAP.defaultOpacity]
                }
            });
            mapExistantes.addSource('rating-portions', {
                type: 'geojson',
                data: { type: 'FeatureCollection', features: [] },
                tolerance: 0
            });
            mapExistantes.addLayer({
                id: 'rating-portions-line',
                type: 'line',
                source: 'rating-portions',
                layout: {
                    'line-cap': 'round',
                    'line-join': 'round'
                },
                paint: {
                    'line-color': ['get', '_displayColor'],
                    'line-width': 6,
                    'line-opacity': 0.9
                }
            });

            // Le contour distingue le tronçon sélectionné des couleurs de notation.
            for (const [id, color, width] of [['review-border', '#fff', 11], ['review-line', '#2058be', 6]]) {
                mapExistantes.addLayer({
                    id, type: 'line', source: 'rating-tracks',
                    filter: ['==', ['get', '_ratingId'], ''],
                    layout: {'line-cap': 'round', 'line-join': 'round'},
                    paint: {'line-color': color, 'line-width': width}
                });
            }

            mapExistantes.on('click', handleMapClick);
            mapExistantes.on('mouseenter', 'rating-tracks-line', () => {
                mapExistantes.getCanvas().style.cursor = 'pointer';
            });
            mapExistantes.on('mouseleave', 'rating-tracks-line', () => {
                mapExistantes.getCanvas().style.cursor = '';
                if (reviewsSheet.hidden) mapPopup?.remove(); // Ne pas fermer la fiche en quittant la piste.
            });
            // Une souris peut prévisualiser les notes sans ouvrir la fiche.
            mapExistantes.on('mousemove', 'rating-tracks-line', (event) => {
                if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
                if (!reviewsSheet.hidden || !canReadTrackReviews()) return;
                const feature = event.features?.[0];
                if (!feature) return;
                const summary = segmentSummaryHTML(feature.properties._ratingId);
                showMapPopup(event.lngLat, summary + `<em>${t('clickForComments')}</em>`);
            });
            mapExistantes.on('mouseenter', 'rating-portions-line', () => {
                mapExistantes.getCanvas().style.cursor = 'pointer';
            });
            mapExistantes.on('mouseleave', 'rating-portions-line', () => {
                mapExistantes.getCanvas().style.cursor = '';
                mapExistantes.setPaintProperty('rating-portions-line', 'line-width', 6);
                mapExistantes.setPaintProperty('rating-portions-line', 'line-opacity', 0.9);
            });
            mapExistantes.on('mousemove', 'rating-portions-line', (event) => {
                if (routePoints.length) return;
                const feature = event.features && event.features[0];
                if (!feature) return;
                mapExistantes.setPaintProperty('rating-portions-line', 'line-width', 6);
                mapExistantes.setPaintProperty('rating-portions-line', 'line-opacity', 1);
            });

            mapExistantes.on('idle', () => {
                const attribution = document.querySelector('#map-existantes .maplibregl-ctrl-attrib');
                if (!attribution) return;
                attribution.removeAttribute('open');
                attribution.classList.remove('maplibregl-compact-show');
            });

            updateSegmentStyles();
            console.log(`✅ ${features.length} segments prêts pour la notation`);
        });

        mapExistantes.on('error', event => {
            console.error('Erreur MapLibre :', event.error || event);
        });
    } catch (error) {
        console.error('Erreur lors de l\'initialisation de la carte:', error);
        document.getElementById('map-existantes').innerHTML =
            '<div style="padding: 2rem; text-align: center; color: #ef4444;">No se pudo cargar el mapa. Revisa tu conexión a internet.</div>';
    }
}

// Après « Calificar », le tracé est fini mais le formulaire reste visible.
function canReadTrackReviews() {
    return showRatings && currentView !== 'neutre' &&
        document.getElementById('floating-rating-panel').getClientRects().length === 0;
}

let mapPopup = null;

function showMapPopup(lngLat, html) {
    if (!mapPopup) {
        mapPopup = new maplibregl.Popup({
            closeButton: false,
            closeOnClick: false,
            className: 'segment-tooltip',
            maxWidth: '420px'
        });
    }
    mapPopup.setLngLat(lngLat).setHTML(html).addTo(mapExistantes);
}

function closeMapPopup() {
    closeSegmentReviews(); // Fermer aussi la fiche au clic ailleurs ou au changement de vue.
    if (mapPopup) mapPopup.remove();
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[character]);
}


// js/rating-display.js
// Rôle : Calcul et affichage des notes par critère.
// La fiche est indépendante de la position de la piste sur la carte.
const reviewsSheet = document.getElementById('segment-reviews');
const commentsList = document.getElementById('segment-comments');

// Résumé au survol.
function segmentSummaryHTML(segmentId) {
    const averages = segmentAverages[String(segmentId)];
    if (!averages) return t('tooltipNoReviews');

    // Un tiret indique un critère sans note. Garder les nombres au format colombien.
    const score = value => value == null ? '—' : Number(value).toLocaleString('es-CO') + ' / 5';
    const count = Number(averages.nombre_avis);
    // Séparer le nom et la note pour aligner les résultats dans la fiche.
    const row = (label, value) => `<div class="review-score"><span>${t(label)}</span> <b>${score(value)}</b></div>`;
    return `
        <strong>${t('tooltipAverageRating')}: ${score(averages.moyenne_generale)}</strong>
        <div class="review-count">${count} ${count === 1 ? 'calificación' : 'calificaciones'}</div>
        ${row('tooltipSecurity', averages.moyenne_security)}
        ${row('tooltipNoise', averages.moyenne_noise)}
        ${row('tooltipAir', averages.moyenne_air)}
        ${row('tooltipFlow', averages.moyenne_flow)}
        ${row('tooltipInclusion', averages.moyenne_inclusion)}`;
}

const scoresButton = document.getElementById('toggle-scores');
const scoresList = document.getElementById('segment-averages');
const reviewTotal = document.getElementById('review-total');
const reviewCount = document.getElementById('review-count');
const reviewScroll = document.getElementById('reviews-scroll');
const formatScore = new Intl.NumberFormat('es-CO', {maximumFractionDigits: 1});
const formatDate = new Intl.DateTimeFormat('es-CO', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Bogota'
});

function showScores(visible) {
    scoresList.hidden = !visible;
    scoresButton.setAttribute('aria-expanded', String(visible));
    reviewScroll.scrollTop = 0;
}

function renderScores(averages) {
    const total = averages.moyenne_generale;
    reviewTotal.textContent = total == null ? 'Sin nota' : formatScore.format(total);
    if (total != null) {
        const scale = document.createElement('small');
        scale.textContent = ' / 5';
        reviewTotal.append(scale);
    }
    const count = Number(averages.nombre_avis);
    reviewCount.textContent = count + (count === 1 ? ' opinión' : ' opiniones');
    scoresList.replaceChildren();
    for (const key of ['security', 'noise', 'air', 'flow', 'inclusion']) {
        const value = averages['moyenne_' + key];
        const row = document.createElement('div');
        row.className = 'score-line';
        const label = document.createElement('span');
        label.textContent = t('criteria.' + key);
        const bar = document.createElement('span');
        bar.className = 'score-track';
        bar.style.setProperty('--score', (value ?? 0) * 20 + '%');
        const number = document.createElement('b');
        number.textContent = value == null ? '—' : formatScore.format(value);
        row.append(label, bar, number);
        scoresList.append(row);
    }
    showScores(total != null);
}

function renderComments(comments) {
    commentsList.replaceChildren();
    const heading = document.createElement('h3');
    heading.textContent = comments.length ? 'Comentarios · ' + comments.length : 'Sin comentarios todavía';
    commentsList.append(heading);
    for (const item of comments) {
        const article = document.createElement('article');
        const date = new Date(item.created_at);
        if (item.created_at && Number.isFinite(date.getTime())) {
            const time = document.createElement('time');
            time.dateTime = date.toISOString();
            time.textContent = formatDate.format(date);
            article.append(time);
        }
        const text = document.createElement('p');
        text.textContent = item.comment;
        article.append(text);
        commentsList.append(article);
    }
}

function highlightReview(segmentId) {
    for (const layer of ['review-border', 'review-line']) {
        if (mapExistantes?.getLayer(layer)) {
            mapExistantes.setFilter(layer, ['==', ['get', '_ratingId'], String(segmentId)]);
        }
    }
}

async function showSegmentReviews(segmentId, point) {

    closeMapPopup();
    highlightReview(segmentId);
    const averages = segmentAverages[String(segmentId)];
    reviewsSheet.hidden = false;
    reviewScroll.scrollTop = 0;
    if (point && window.matchMedia('(max-width: 699px)').matches) {
        const visibleHeight = window.innerHeight * 0.41;
        if (point.y > visibleHeight - 24) {
            mapExistantes.panBy([0, point.y - visibleHeight * 0.6], {duration: 280});
        }
    }
    scoresButton.disabled = !averages || averages.moyenne_generale == null;
    if (!averages) {
        reviewTotal.textContent = 'Sin opiniones';
        reviewCount.textContent = '';
        showScores(false);
        commentsList.textContent = t('tooltipNoReviews');
        return;
    }
    renderScores(averages);
    const requestId = ++commentsRequestId;
    commentsList.textContent = 'Cargando comentarios…';
    try {
        const comments = await getApprovedSegmentComments(segmentId);
        if (requestId === commentsRequestId) renderComments(comments);
    } catch {
        if (requestId !== commentsRequestId) return;
        const retry = document.createElement('button');
        retry.textContent = 'Reintentar';
        retry.onclick = () => showSegmentReviews(segmentId);
        commentsList.replaceChildren(t('commentsLoadError') + ' ', retry);
    }
}

function closeSegmentReviews() {
    if (!reviewsSheet.hidden) highlightReview('');
    reviewsSheet.hidden = true;
    commentsRequestId++;
    commentsList.replaceChildren();
}

scoresButton.addEventListener('click', () => showScores(scoresList.hidden));
document.getElementById('close-reviews').addEventListener('click', closeSegmentReviews);
document.getElementById('floating-panel-btn').addEventListener('click', closeMapPopup);
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !reviewsSheet.hidden) closeSegmentReviews();
});

function setBaseTracksNeutral() {
    if (!mapExistantes || !window.trackSegments || !mapExistantes.getSource('rating-tracks')) return;
    window.trackSegments.forEach(feature => {
        mapExistantes.setFeatureState(
            { source: 'rating-tracks', id: feature.id },
            { color: '#757575', weight: 4, opacity: 0.9 }
        );
    });
}

function clearPortionLayers() {
    const source = mapExistantes && mapExistantes.getSource('rating-portions');
    if (source) source.setData({ type: 'FeatureCollection', features: [] });
    portionLayers = [];
}

function removeRouteLine() {
    if (!mapExistantes) return;
    if (mapExistantes.getLayer('rating-user-route-line')) {
        mapExistantes.removeLayer('rating-user-route-line');
    }
    if (mapExistantes.getSource('rating-user-route')) {
        mapExistantes.removeSource('rating-user-route');
    }
    routeLayer = null;
}

function setRouteLineColor(color) {
    if (mapExistantes && mapExistantes.getLayer('rating-user-route-line')) {
        mapExistantes.setPaintProperty('rating-user-route-line', 'line-color', color);
    }
}

// Fonctions pour le système de notation
function openRatingPanel(segmentId, segmentName) {
    currentSegment = segmentId;
    document.getElementById('segment-name').textContent = segmentName || `Tramo ${segmentId}`;

    // Charger les notes existantes ou valeurs par défaut
    const ratings = segmentRatings[segmentId] || {
        security: 1,
        noise: 1,
        air: 1,
        flow: 1,
        inclusion: 1
    };

    // Mettre à jour les sliders et valeurs
    ['security', 'noise', 'air', 'flow', 'inclusion'].forEach(criterion => {
        document.getElementById(`${criterion}-slider`).value = ratings[criterion];
        document.getElementById(`${criterion}-value`).textContent = ratings[criterion];
    });

    // Afficher le panneau
    document.getElementById('rating-panel').classList.add('show');
}

function closeRatingPanel() {
    document.getElementById('rating-panel').classList.remove('show');

    // Désactiver le mode tracé
    if (isTracingMode) {
        isTracingMode = false;
        const btn = document.getElementById('toggle-tracing');
        const status = document.getElementById('tracing-status');

        if (btn) {
            btn.textContent = '📍 Modo de trazado: desactivado';
            btn.style.background = '#374151';
        }
        if (status) {
            status.textContent = 'Selecciona un punto en el mapa para empezar a calificar.';
        }
    }
}



function saveRating() {
    if (!currentSegment) return;

    // Collecter les valeurs des sliders
    const ratings = {
        security: parseInt(document.getElementById('security-slider').value),
        noise: parseInt(document.getElementById('noise-slider').value),
        air: parseInt(document.getElementById('air-slider').value),
        flow: parseInt(document.getElementById('flow-slider').value),
        inclusion: parseInt(document.getElementById('inclusion-slider').value)
    };

    // Cas spécial : notation d'un itinéraire tracé
    if (currentSegment === 'route') {
        // Récupérer le commentaire
        const comment = document.getElementById('rating-comment').value.trim();

        // Trouver tous les segments intersectés par le tracé
        const intersectedSegments = findIntersectedSegments(routePoints);

        // Appliquer la note à tous les segments intersectés
        intersectedSegments.forEach(segmentId => {
            segmentRatings[segmentId] = ratings;
        });
        localStorage.setItem('segmentRatings', JSON.stringify(segmentRatings));

        // Sauvegarder l'itinéraire noté
        const routeData = {
            id: `route_${Date.now()}`,
            points: [...routePoints],
            ratings: ratings,
            comment: comment,
            intersectedSegments: intersectedSegments,
            timestamp: new Date().toISOString()
        };

        let routeRatings = JSON.parse(localStorage.getItem('routeRatings') || '{}');
        routeRatings[routeData.id] = routeData;
        localStorage.setItem('routeRatings', JSON.stringify(routeRatings));

        // Calculer la moyenne
        const average = (ratings.security + ratings.noise + ratings.air + ratings.flow + ratings.inclusion) / 5;

        // Colorer l'itinéraire selon la note et mettre à jour le popup
        if (routeLayer) {
            setRouteLineColor(getColorFromRating(average));

            // Nouveau popup avec la note (adapté selon le type)
            let popupContent;
            if (routePoints.length === 1) {
                popupContent = `
                    <strong>📍 Zone notée</strong><br>
                    <strong>📊 Note: ${average.toFixed(1)}/5</strong><br>
                    🛡️ Sécurité: ${ratings.security}/5<br>
                    � Calme: ${ratings.noise}/5<br>
                    🌬️ Air: ${ratings.air}/5<br>
                    ⚡ Fluidité: ${ratings.flow}/5<br>
                    👥 Inclusion: ${ratings.inclusion}/5<br>
                    <small>Rayon d'évaluation: 80m</small>
                `;
            } else {
                popupContent = `
                    <strong>🛣️ Itinéraire noté</strong><br>
                    <strong>📊 Note: ${average.toFixed(1)}/5</strong><br>
                    🛡️ Sécurité: ${ratings.security}/5<br>
                    � Calme: ${ratings.noise}/5<br>
                    🌬️ Air: ${ratings.air}/5<br>
                    ⚡ Fluidité: ${ratings.flow}/5<br>
                    👥 Inclusion: ${ratings.inclusion}/5
                `;
            }
            if (comment) popupContent += `<br><br>💬 <em>"${escapeHTML(comment)}"</em>`;
            showMapPopup(routePoints[routePoints.length - 1], popupContent);
        }

        // Fermer le panneau
        closeRatingPanel();

        // Mettre à jour les couleurs des segments affectés
        updateSegmentStyles();

        // Feedback adapté selon le type
        let feedbackMessage;
        if (routePoints.length === 1) {
            feedbackMessage = `✅ Zona calificada. Promedio: ${average.toFixed(1)}/5\n📍 Tramos actualizados en un radio de 80 m: ${intersectedSegments.length}\n📍 Se conservó el punto en el mapa.`;
        } else {
            feedbackMessage = `✅ Recorrido calificado. Promedio: ${average.toFixed(1)}/5\n📍 Tramos actualizados: ${intersectedSegments.length}\n🛣️ Se conservó el trazado en el mapa.`;
        }
        alert(feedbackMessage);

        // Sortir du mode tracé mais GARDER le tracé visible
        isTracingMode = false;
        const btn = document.getElementById('toggle-tracing');
        const status = document.getElementById('tracing-status');
        btn.textContent = '🛣️ Modo de trazado: desactivado';
        btn.style.background = '#6b7280';
        status.textContent = '';

        return;
    }

    // Cas normal : segment individual
    segmentRatings[currentSegment] = ratings;
    localStorage.setItem('segmentRatings', JSON.stringify(segmentRatings));

    // Calculer la moyenne pour la couleur
    const average = (ratings.security + ratings.noise + ratings.air + ratings.flow + ratings.inclusion) / 5;

    // Mettre à jour la couleur du segment sur la carte
    updateSegmentColor(currentSegment, average);

    // Fermer le panneau
    closeRatingPanel();

    // Feedback utilisateur
    alert(`✅ Calificación guardada. Promedio: ${average.toFixed(1)}/5.`);
}

function updateSegmentColor(segmentId, average) {
    if (!mapExistantes || !window.trackSegments) return;
    const color = getColorFromRating(average);
    window.trackSegments
        .filter(feature => String(feature.id) === String(segmentId))
        .forEach(feature => mapExistantes.setFeatureState(
            { source: 'rating-tracks', id: feature.id },
            { color, weight: 4, opacity: 0.8 }
        ));
}

function getColorFromRating(rating) {
    // Utilise les constantes centralisées depuis config/constants.js
    if (rating >= CONFIG.THRESHOLDS.EXCELLENT) return CONFIG.COLORS.EXCELLENT;
    if (rating >= CONFIG.THRESHOLDS.GOOD) return CONFIG.COLORS.GOOD;
    if (rating >= CONFIG.THRESHOLDS.AVERAGE) return CONFIG.COLORS.AVERAGE;
    if (rating >= CONFIG.THRESHOLDS.POOR) return CONFIG.COLORS.POOR;
    return CONFIG.COLORS.BAD;
}

// NOUVELLES FONCTIONS POUR LE TRACÉ INTERACTIF


// js/route-interactions.js
// Rôle : Clics, marqueurs et tracés sur la carte.
function toggleTracingMode() {
    isTracingMode = !isTracingMode;
    const btn = document.getElementById('toggle-tracing');
    const status = document.getElementById('tracing-status');
    const clearBtn = document.getElementById('clear-route-btn');

    if (isTracingMode) {
        btn.textContent = '🛑 Modo de trazado: activado';
        btn.style.background = '#dc2626';
        status.textContent = 'Marca puntos en el mapa y califica las ciclorrutas cercanas.';

        // Ouvrir le panneau de notation
        const ratingPanel = document.getElementById('rating-panel');
        if (ratingPanel) {
            ratingPanel.classList.add('show');

            // Mettre un titre par défaut
            const segmentNameEl = document.getElementById('segment-name');
            if (segmentNameEl) {
                segmentNameEl.innerHTML = `
                    <strong>Califica las ciclorrutas</strong><br>
                    <small>Marca puntos en el mapa y califica los tramos cercanos.</small>
                `;
            }
        }
    } else {
        btn.textContent = '🛣️ Modo de trazado: desactivado';
        btn.style.background = '#6b7280';
        status.textContent = '';
        if (clearBtn) clearBtn.style.display = 'none';

        // Fermer le panneau de notation si ouvert
        const ratingPanel = document.getElementById('rating-panel');
        if (ratingPanel) {
            ratingPanel.classList.remove('show');
        }

        // Nettoyer le tracé en cours
        clearCurrentRoute();
    }
}

async function toggleRatingsDisplay() {
    showRatings = !showRatings;
    const btn = document.getElementById('toggle-ratings-display');
    const viewSelector = document.getElementById('view-selector');

    if (showRatings) {
        btn.textContent = '🙈 Ocultar calificaciones';
        btn.style.background = '#16a34a';
        if (viewSelector) viewSelector.style.display = 'inline-block';

        if (currentView === 'neutre') {
            setBaseTracksNeutral();
        } else {
            try {
                await loadSegmentAverages();
                updateSegmentStyles();
            } catch (error) {
                console.error('Erreur lors du chargement des moyennes des segments :', error);
            }
        }
    } else {
        btn.textContent = '👁️ Mostrar calificaciones';
        btn.style.background = '#6b7280';
        if (viewSelector) viewSelector.style.display = 'none';

        segmentAveragesRequestId++;
        closeMapPopup();
        setBaseTracksNeutral();
        clearPortionLayers();
        segmentAverages = {};
    }
}

async function changeView() {
    const selector = document.getElementById('view-selector');
    if (selector) {
        currentView = selector.value;
        closeMapPopup();

        // Mettre à jour l'affichage selon la vue sélectionnée
        if (showRatings) {
            if (currentView === 'neutre') {
                console.log('🎨 Vue neutre activée');
                segmentAveragesRequestId++;
                segmentAverages = {};
                setBaseTracksNeutral();
                clearPortionLayers();
            } else {
                try {
                    await loadSegmentAverages();
                    updateSegmentStyles();
                    clearPortionLayers();
                } catch (error) {
                    console.error('Erreur lors du chargement des moyennes des segments :', error);
                    setBaseTracksNeutral();
                }
            }
        } else if (currentView === 'neutre') {
            segmentAveragesRequestId++;
            segmentAverages = {};
        }
    }
}

// Chercher d’abord sur la ligne, puis autour du doigt si la piste est fine.
function findTrackAtClick(event, allowMargin) {
    const { x, y } = event.point;
    // Sur certains téléphones, le navigateur envoie un clic sans préciser le type de pointeur.
    const touch = event.originalEvent?.pointerType === 'touch' || window.matchMedia('(pointer: coarse)').matches;
    const margins = allowMargin && touch ? [0, 5, 10, 15, 20] : [0];
    for (const margin of margins) {
        // Les deux coins délimitent un carré en pixels autour du point touché.
        const area = margin === 0 ? event.point : [[x - margin, y - margin], [x + margin, y + margin]];
        const track = mapExistantes.queryRenderedFeatures(area, { layers: ['rating-tracks-line'] })[0];
        if (track) return track; // Privilégier la plus petite zone qui contient une piste.
    }
}

function handleMapClick(e) {
    // Une seule recherche décide si le clic ouvre la fiche ou la ferme.
    if (!isPanelOpen) {
        const reviewsEnabled = canReadTrackReviews(); // Ne pas élargir la cible pendant la notation.
        const clickedTrack = findTrackAtClick(e, reviewsEnabled);
        if (clickedTrack) {
            if (reviewsEnabled) showSegmentReviews(clickedTrack.properties._ratingId, e.point);
            return;
        }
        closeMapPopup();
    }

    const routeFeature = mapExistantes.getLayer('rating-user-route-line')
        ? mapExistantes.queryRenderedFeatures(e.point, { layers: ['rating-user-route-line'] })[0]
        : null;
    if (routeFeature && routePoints.length >= 2) {
        rateCurrentRoute();
        return;
    }

    // Tracer seulement si le panneau est ouvert
    if (!isPanelOpen) {
        return;
    }

    // Ajouter le point au tracé
    routePoints.push([e.lngLat.lng, e.lngLat.lat]);

    // Créer un marqueur pour ce point
    const markerElement = document.createElement('button');
    markerElement.type = 'button';
    markerElement.className = 'rating-route-marker';
    markerElement.setAttribute('aria-label', `Eliminar el punto ${routePoints.length}`);
    const marker = new maplibregl.Marker({ element: markerElement, anchor: 'bottom' })
        .setLngLat(e.lngLat)
        .addTo(mapExistantes);

    // Clic sur marqueur = supprimer ce point
    markerElement.addEventListener('click', function(evt) {
        evt.stopPropagation();
        const idx = routeMarkers.indexOf(marker);
        if (idx !== -1) removeRoutePoint(idx);
    });

    routeMarkers.push(marker);

    // Redessiner la ligne
    redrawRouteLine();

    // Mettre à jour le statut et la distance dans le panneau
    updateTracingStatus();
    updateRouteDistance();

    // NE PAS modifier les styles des pistes pendant le tracé
}

function removeRoutePoint(index) {
    if (index < 0 || index >= routePoints.length) return;

    // Supprimer le marqueur
    if (routeMarkers[index]) {
        routeMarkers[index].remove();
        routeMarkers.splice(index, 1);
    }

    // Supprimer le point
    routePoints.splice(index, 1);

    // Redessiner
    redrawRouteLine();
    updateTracingStatus();
    updateRouteDistance();

    // NE PAS modifier les styles des pistes pendant le tracé
}

function redrawRouteLine() {
    // Supprimer l'ancienne ligne
    if (routeLayer) {
        removeRouteLine();
    }

    // Dessiner la nouvelle ligne si on a assez de points
    if (routePoints.length >= 2) {
        mapExistantes.addSource('rating-user-route', {
            type: 'geojson',
            data: {
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: routePoints }
            }
        });
        mapExistantes.addLayer({
            id: 'rating-user-route-line',
            type: 'line',
            source: 'rating-user-route',
            paint: {
                'line-color': '#2563eb',
                'line-width': 4,
                'line-opacity': 0.8
            }
        });
        routeLayer = true;
    }
}


// js/route-status.js
// Rôle : Distance et état du tracé en cours.
function updateTracingStatus() {
    const status = document.getElementById('tracing-status');
    const clearBtn = document.getElementById('clear-route-btn');

    if (!isTracingMode || !status) {
        if (clearBtn) clearBtn.style.display = 'none';
        return;
    }

    const pointCount = routePoints.length;
    if (pointCount === 0) {
        status.textContent = 'Selecciona un punto en el mapa para empezar a calificar.';
        if (clearBtn) clearBtn.style.display = 'none';
    } else if (pointCount === 1) {
        status.textContent = '1 punto: formulario de calificación abierto.';
        if (clearBtn) clearBtn.style.display = 'inline-block';
    } else {
        status.textContent = `${pointCount} puntos: continúa trazando o guarda el recorrido.`;
        if (clearBtn) clearBtn.style.display = 'inline-block';
    }
}

// Mettre à jour la distance dans le panneau flottant
function updateRouteDistance() {
    const distanceElem = document.getElementById('route-distance');
    if (!distanceElem) return;

    if (routePoints.length < 2) {
        distanceElem.textContent = '0 km';
        return;
    }

    // Calculer la distance totale de l'itinéraire
    let totalDistance = 0;
    for (let i = 1; i < routePoints.length; i++) {
        const p1 = routePoints[i - 1];
        const p2 = routePoints[i];
        totalDistance += new maplibregl.LngLat(p1[0], p1[1])
            .distanceTo(new maplibregl.LngLat(p2[0], p2[1])) / 1000;
    }

    distanceElem.textContent = `${totalDistance.toFixed(2)} km`;
}

function clearCurrentRoute() {


    // Nettoyer les points et marqueurs (seulement du tracé en cours)
    routePoints = [];
    routeMarkers.forEach(marker => marker.remove());
    routeMarkers = [];

    // Réinitialiser la distance affichée
    const distanceElem = document.getElementById('route-distance');
    if (distanceElem) {
        distanceElem.textContent = '0 km';
    }

    // Nettoyer la ligne EN COURS (toujours, pas seulement en mode tracé)
    if (routeLayer) {
        removeRouteLine();
    }


}

function rateCurrentRoute() {


    if (routePoints.length < 1) {
        alert('Marca al menos un punto en el mapa antes de calificar una zona.');
        return;
    }

    // Trouver les portions de pistes proches
    const nearbyPortions = findNearbyTrackPortions();

    if (nearbyPortions.length === 0) {
        alert('No encontramos ciclorrutas cerca de tu recorrido (radio de 80 m).');
        return;
    }

    // Stocker les portions trouvées pour la sauvegarde
    window.currentNearbyPortions = nearbyPortions;



    // Ouvrir le panneau de notation
    currentSegment = 'route';
    const segmentNameEl = document.getElementById('segment-name');
    if (segmentNameEl) {
        segmentNameEl.innerHTML = `
            <strong>Tramos de ciclorruta para calificar: ${nearbyPortions.length}</strong><br>
            <small>Encontrados en un radio de 80 m alrededor de tu recorrido.</small>
        `;
    }

    // Valeurs par défaut
    ['security', 'noise', 'air', 'flow', 'inclusion'].forEach(criterion => {
        document.getElementById(`${criterion}-slider`).value = 3;
        document.getElementById(`${criterion}-value`).textContent = 3;
    });

    // Vider le champ commentaire
    const commentEl = document.getElementById('rating-comment');
    if (commentEl) {
        commentEl.value = '';
    }

    // Afficher le panneau
    const panelEl = document.getElementById('rating-panel');
    if (panelEl) {

        panelEl.classList.add('show');
    } else {
        console.error('Panneau rating-panel non trouvé !');
    }
}

// Fonction de test simple


// js/nearby-tracks.js
// Rôle : Détection des pistes proches et affichage des avis.
function testFunction() {
    alert('¡Las funciones de JavaScript funcionan correctamente!');

}

// === NOUVEAU SYSTÈME RATE_YOUR_TRACK ===

// Fonction helper: calcule la distance d'un point à un segment de ligne
function distanceToLineSegment(point, lineStart, lineEnd) {
    const x = point.lng;
    const y = point.lat;
    const x1 = lineStart.lng;
    const y1 = lineStart.lat;
    const x2 = lineEnd.lng;
    const y2 = lineEnd.lat;

    const A = x - x1;
    const B = y - y1;
    const C = x2 - x1;
    const D = y2 - y1;

    const dot = A * C + B * D;
    const lenSq = C * C + D * D;
    let param = -1;

    if (lenSq !== 0) {
        param = dot / lenSq;
    }

    let xx, yy;

    if (param < 0) {
        xx = x1;
        yy = y1;
    } else if (param > 1) {
        xx = x2;
        yy = y2;
    } else {
        xx = x1 + param * C;
        yy = y1 + param * D;
    }

    return new maplibregl.LngLat(point.lng, point.lat)
        .distanceTo(new maplibregl.LngLat(xx, yy));
}

// Trouve les segments proches de l'itinéraire tracé
function findNearbyTrackPortions() {
    if (routePoints.length === 0) return [];
    if (!window.trackSegments || window.trackSegments.length === 0) {
        console.warn('⚠️ Segments non initialisés');
        return [];
    }

    const nearbySegments = [];
    const foundSegmentIds = new Set();

    // Buffer de 80m pour détecter les segments proches
    const bufferRadius = 80; // 80 mètres de tolérance

    // Créer des points intermédiaires tous les 50m pour meilleure détection
    const interpolatedPoints = [];

    if (routePoints.length === 1) {
        interpolatedPoints.push(routePoints[0]);
    } else {
        for (let i = 0; i < routePoints.length - 1; i++) {
            const p1 = new maplibregl.LngLat(routePoints[i][0], routePoints[i][1]);
            const p2 = new maplibregl.LngLat(routePoints[i+1][0], routePoints[i+1][1]);
            const distance = p1.distanceTo(p2);

            interpolatedPoints.push(routePoints[i]);

            // Ajouter des points intermédiaires tous les 50m
            const numIntermediatePoints = Math.floor(distance / 50);
            for (let j = 1; j <= numIntermediatePoints; j++) {
                const ratio = j / (numIntermediatePoints + 1);
                const lat = p1.lat + (p2.lat - p1.lat) * ratio;
                const lng = p1.lng + (p2.lng - p1.lng) * ratio;
                interpolatedPoints.push([lng, lat]);
            }
        }
        interpolatedPoints.push(routePoints[routePoints.length - 1]);
    }

    console.log(`📍 ${routePoints.length} points originaux → ${interpolatedPoints.length} points avec interpolation`);

    // Parcourir chaque segment de 100m (structure GeoJSON)
    window.trackSegments.forEach((segment, segIndex) => {
        // Déterminer un id stable pour le segment : id existant, sinon CicCodigo/CicCIV, sinon index
        const stableId = segment.id || (segment.properties && (segment.properties.CicCodigo || segment.properties.CicCIV)) || `seg_${segIndex}`;
        if (foundSegmentIds.has(stableId)) return;

        const coords = segment.geometry && segment.geometry.coordinates ? segment.geometry.coordinates : [];

        // Vérifier si ce segment est proche de l'itinéraire
        let isNearby = false;

        // Tester chaque point interpolé de l'itinéraire
        for (let i = 0; i < interpolatedPoints.length && !isNearby; i++) {
            const pointLatLng = new maplibregl.LngLat(interpolatedPoints[i][0], interpolatedPoints[i][1]);

            // Vérifier la distance aux points du segment
            for (let j = 0; j < coords.length && !isNearby; j++) {
                const coordLatLng = new maplibregl.LngLat(coords[j][0], coords[j][1]);
                if (pointLatLng.distanceTo(coordLatLng) <= bufferRadius) {
                    isNearby = true;
                }
            }

            // Vérifier la distance aux lignes du segment
            if (!isNearby) {
                for (let j = 1; j < coords.length && !isNearby; j++) {
                    const p1 = new maplibregl.LngLat(coords[j-1][0], coords[j-1][1]);
                    const p2 = new maplibregl.LngLat(coords[j][0], coords[j][1]);
                    const distanceToSegment = distanceToLineSegment(pointLatLng, p1, p2);
                    if (distanceToSegment <= bufferRadius) {
                        isNearby = true;
                    }
                }
            }
        }

        if (isNearby) {
            foundSegmentIds.add(stableId);
            // Construire un nom lisible pour la piste
            const props = segment.properties || {};
            const trackName = props.parentName || props.name || props.CicCodigo || `Piste ${stableId}`;
            const segIndexProp = props.segmentIndex !== undefined ? props.segmentIndex : segIndex;
            const distanceKm = (props.length || props.distance || 0) / 1000;
            const parentId = props.parentId || props.CicCodigo || null;

            nearbySegments.push({
                id: stableId,
                trackName: `${trackName} (segment ${segIndexProp})`,
                segment: segment,
                distance: distanceKm,
                parentId: parentId
            });
        }
    });

    console.log(`✅ Trouvé ${nearbySegments.length} segments de 100m à proximité de l'itinéraire`);
    return nearbySegments;
}

// Sauvegarde la notation d'un segment de 100m (NOUVELLE VERSION)
function savePortionRating(segmentData, ratings) {
    const segmentRating = {
        id: segmentData.id,
        trackName: segmentData.trackName,
        segment: segmentData.segment,
        parentId: segmentData.parentId,
        ratings: ratings,
        timestamp: new Date().toISOString()
    };

    portionRatings[segmentData.id] = segmentRating;
    localStorage.setItem('portionRatings', JSON.stringify(portionRatings));
    console.log('✅ Segment noté et sauvegardé:', segmentData.id, segmentData.trackName);
}

// Affiche visuellement les segments notés sur la carte (NOUVELLE VERSION)
function displayPortionRatings() {
    if (!mapExistantes || !mapExistantes.getSource('rating-portions')) return;
    clearPortionLayers();
    if (!showRatings) return;

    const features = [];
    Object.values(portionRatings).forEach(segmentData => {
        if (!segmentData || !Array.isArray(segmentData.ratings) || !segmentData.ratings.length) return;
        const geometry = segmentData.segment || segmentData.segmentData;
        if (!geometry?.geometry?.coordinates) return;

        const averageFor = criterion => {
            const values = segmentData.ratings
                .map(rating => rating[criterion])
                .filter(value => typeof value === 'number' && Number.isFinite(value));
            return values.length
                ? values.reduce((sum, value) => sum + value, 0) / values.length
                : null;
        };
        const averages = {
            security: averageFor('security'),
            noise: averageFor('noise'),
            air: averageFor('air'),
            flow: averageFor('flow'),
            inclusion: averageFor('inclusion')
        };
        const availableAverages = Object.values(averages).filter(value => value !== null);
        const globalAverage = availableAverages.length
            ? availableAverages.reduce((sum, value) => sum + value, 0) / availableAverages.length
            : null;
        const average = currentView === 'global'
            ? globalAverage
            : currentView === 'neutre'
                ? null
                : averages[currentView];
        const color = average === null ? CONFIG.COLORS.NEUTRAL : getColorFromRating(average);

        features.push({
            ...geometry,
            properties: {
                ...(geometry.properties || {}),
                _displayColor: color
            }
        });
    });

    mapExistantes.getSource('rating-portions').setData({
        type: 'FeatureCollection',
        features
    });
    portionLayers = features;
    console.log(`✅ ${features.length} segments notés affichés sur la carte`);
}

// Nouvelle fonction de sauvegarde pour le système rate_your_track (SEGMENTS 100m)


// js/rating-submit.js
// Rôle : Enregistrement des avis et commandes de notation.
async function savePortionRatings() {

    if (routePoints.length === 0) {
        console.log('Erreur: Aucun point tracé');
        alert('Marca al menos un punto en el mapa antes de calificar una ciclorruta.');
        return;
    }

    // Vérifier que les éléments existent
    const securityEl = document.getElementById('security-slider');
    const noiseEl = document.getElementById('noise-slider');
    const airEl = document.getElementById('air-slider');
    const flowEl = document.getElementById('flow-slider');
    const inclusionEl = document.getElementById('inclusion-slider');
    const commentEl = document.getElementById('rating-comment');

    if (!securityEl || !noiseEl || !airEl || !flowEl || !inclusionEl) {
        console.error('Erreur: Éléments de notation manquants');
        alert('No se encontraron los controles para calificar.');
        return;
    }

    // Vérifier les cases à cocher (cochée = noter ce critère)
    const securityCheck = document.getElementById('security-check').checked;
    const noiseCheck = document.getElementById('noise-check').checked;
    const airCheck = document.getElementById('air-check').checked;
    const flowCheck = document.getElementById('flow-check').checked;
    const inclusionCheck = document.getElementById('inclusion-check').checked;

    const comment = commentEl ? commentEl.value.trim() : '';

    if (Array.from(comment).length > 500) {
        alert(t('commentTooLong'));
        return;
    }

    // VALIDATION: Au moins 1 critère coché OU un commentaire
    const hasRating = securityCheck || noiseCheck || airCheck || flowCheck || inclusionCheck;
    const hasComment = comment.length > 0;

    if (!hasRating && !hasComment) {
        alert('Selecciona al menos un criterio o escribe un comentario.');
        return;
    }

    // Créer l'objet avec SEULEMENT les critères cochés
    const newRating = { comment };
    if (securityCheck) newRating.security = parseInt(securityEl.value);
    if (noiseCheck) newRating.noise = parseInt(noiseEl.value);
    if (airCheck) newRating.air = parseInt(airEl.value);
    if (flowCheck) newRating.flow = parseInt(flowEl.value);
    if (inclusionCheck) newRating.inclusion = parseInt(inclusionEl.value);

    // Trouver les SEGMENTS proches du tracé actuel (nouvelle version)
    const nearbySegments = findNearbyTrackPortions();
    console.log('🔍 Segments trouvés:', nearbySegments.length);

    if (nearbySegments.length === 0) {
        console.log('Aucun segment trouvé à proximité');
        alert('No encontramos ciclorrutas cerca de tu recorrido (radio de 80 m).');
        return;
    }

    // DEBUG: Vérifier la structure du premier segment
    if (nearbySegments.length > 0) {
        console.log('🔍 Structure premier segment:', nearbySegments[0]);
    }

    // Une contribution regroupe les identifiants de tous les segments proches du tracé.
    const segmentIds = [...new Set(nearbySegments.map((segmentData, index) => {
        const segmentId = segmentData.id ||
            segmentData.segment?.properties?.CicCodigo ||
            segmentData.segment?.properties?.CicCIV ||
            `seg_fallback_${index}`;
        return String(segmentId);
    }))];
    const avis = {
        segment_ids: segmentIds,
        security: newRating.security ?? null,
        noise: newRating.noise ?? null,
        air: newRating.air ?? null,
        flow: newRating.flow ?? null,
        inclusion: newRating.inclusion ?? null,
        comment: newRating.comment,
        approved: false
    };

    // L’API reçoit une seule insertion, même si plusieurs segments sont concernés.
    let result;
    try {
        result = await createRating(avis);
    } catch (error) {
        console.error('Erreur lors de l’enregistrement de l’avis :', error);
        alert(t('ratingSubmissionFailed'));
        return;
    }

    if (result.error) {
        console.error('Erreur lors de l’enregistrement de l’avis :', result.error);
        alert(t('ratingSubmissionFailed'));
        return;
    }

    alert(t('ratingSubmitted').replace('{count}', segmentIds.length));

    // Effacer le tracé AVANT l'affichage
    clearCurrentRoute();

    // Réinitialiser les sliders à la valeur par défaut (3) IMMÉDIATEMENT
    document.getElementById('security-slider').value = 3;
    document.getElementById('noise-slider').value = 3;
    document.getElementById('air-slider').value = 3;
    document.getElementById('flow-slider').value = 3;
    document.getElementById('inclusion-slider').value = 3;
    document.getElementById('rating-comment').value = '';

    // Mettre à jour les valeurs affichées
    updateRatingValue('security', 3);
    updateRatingValue('noise', 3);
    updateRatingValue('air', 3);
    updateRatingValue('flow', 3);
    updateRatingValue('inclusion', 3);

    // Mettre à jour TOUS les segments pour afficher immédiatement les nouvelles couleurs
    console.log('🎨 Mise à jour GLOBALE des styles après sauvegarde...');
    updateSegmentStyles();

    console.log('=== FIN savePortionRatings ===');
}



// SYSTÈME DE PORTIONS PRÉCISES (inspiré de rate_your_track)

function toggleCriterion(criterion) {
    const checkbox = document.getElementById(`${criterion}-check`);
    const slider = document.getElementById(`${criterion}-slider`);
    const valueSpan = document.getElementById(`${criterion}-value`);

    if (checkbox.checked) {
        // Case cochée = ACTIVER le critère
        slider.disabled = false;
        slider.style.opacity = '1';
        slider.style.cursor = 'pointer';
        valueSpan.textContent = slider.value;
        valueSpan.style.background = '#e0f2fe';
        valueSpan.style.color = '#0c4a6e';
    } else {
        // Case décochée = DÉSACTIVER le critère
        slider.disabled = true;
        slider.style.opacity = '0.3';
        slider.style.cursor = 'not-allowed';
        valueSpan.textContent = 'Sin calificar';
        valueSpan.style.background = '#f1f5f9';
        valueSpan.style.color = '#94a3b8';
    }
}

function updateRatingDisplay(criterion, value) {
    const valueSpan = document.getElementById(`${criterion}-value`);
    const checkbox = document.getElementById(`${criterion}-check`);

    if (valueSpan && checkbox.checked) {
        valueSpan.textContent = value;
        valueSpan.style.background = '#e0f2fe';
        valueSpan.style.color = '#0c4a6e';
    }
}

function updateRatingValue(criterion, value) {
    // Garder l'ancienne fonction pour compatibilité
    updateRatingDisplay(criterion, value);
}

function toggleFullscreen() {
    const mapContainer = document.getElementById('map-existantes');
    const btn = document.getElementById('fullscreen-btn');

    if (!document.fullscreenElement) {
        // Entrer en plein écran
        if (mapContainer.requestFullscreen) {
            mapContainer.requestFullscreen();
        } else if (mapContainer.webkitRequestFullscreen) {
            mapContainer.webkitRequestFullscreen();
        } else if (mapContainer.msRequestFullscreen) {
            mapContainer.msRequestFullscreen();
        }
        btn.textContent = '🔲';
        btn.title = 'Salir de pantalla completa';
    } else {
        // Quitter le plein écran
        if (document.exitFullscreen) {
            document.exitFullscreen();
        } else if (document.webkitExitFullscreen) {
            document.webkitExitFullscreen();
        } else if (document.msExitFullscreen) {
            document.msExitFullscreen();
        }
        btn.textContent = '⛶';
        btn.title = 'Entrar en pantalla completa';
    }
}

// Initialiser la carte et charger les avis au démarrage


// js/page-init.js
// Rôle : Chargement des avis et initialisation du panneau.
// Le module est chargé en parallèle des segments. Attendre les deux avant de démarrer.
export async function startRatings(view, openPanel) {
    applySpanishTexts();
    const selector = document.getElementById('view-selector');
    if (Array.from(selector.options).some(option => option.value === view)) currentView = view;
    selector.value = currentView;
    selector.onchange = changeView;
    initCriteriaHelp();

    if (typeof maplibregl === 'undefined') {
        console.error('MapLibre GL JS n\'est pas chargé !');
        document.getElementById('map-existantes').innerHTML =
            '<div style="padding: 2rem; text-align: center; color: #ef4444;">❌ No se pudo cargar MapLibre GL JS.</div>';
    } else {
        console.log('MapLibre GL JS chargé avec succès !');
    }

    // Les vues par critère chargent les moyennes; la vue neutre n’interroge pas D1.
    if (currentView !== 'neutre') {
        try {
            await loadSegmentAverages();
        } catch (error) {
            console.error('Erreur lors du chargement des moyennes des segments :', error);
        }
    }

    // Initialiser le bouton et le sélecteur selon l'état showRatings
    const toggleBtn = document.getElementById('toggle-ratings-display');
    const viewSelector = document.getElementById('view-selector');
    // Les anciens Safari dimensionnent le sélecteur selon la plus longue option.
    if (viewSelector && !CSS.supports('field-sizing', 'content')) {
        const syncLabel = () => {
            viewSelector.parentElement.dataset.label = viewSelector.selectedOptions[0].textContent;
        };
        syncLabel();
        viewSelector.addEventListener('change', syncLabel);
    }
    if (toggleBtn) {
        if (showRatings) {
            toggleBtn.textContent = '🙈 Ocultar calificaciones';
            toggleBtn.style.background = '#16a34a';
            if (viewSelector) viewSelector.style.display = 'inline-block';
        } else {
            toggleBtn.textContent = '👁️ Mostrar calificaciones';
            toggleBtn.style.background = '#6b7280';
            if (viewSelector) viewSelector.style.display = 'none';
        }
    }

    // Event listener pour les changements de fullscreen
    document.addEventListener('fullscreenchange', function() {
        if (mapExistantes) mapExistantes.resize();
        const btn = document.getElementById('fullscreen-btn');
        if (btn) {
            if (document.fullscreenElement) {
                btn.textContent = '🔲';
                btn.title = 'Salir de pantalla completa';
            } else {
                btn.textContent = '⛶';
                btn.title = 'Entrar en pantalla completa';
            }
        }
    });

    // Event listener pour fermer le panel en cliquant en dehors
    document.addEventListener('click', function(e) {
        const ratingPanel = document.getElementById('rating-panel');
        if (ratingPanel && ratingPanel.classList.contains('show')) {
            // Si le clic n'est pas dans le panel, ses enfants, le bouton tracé ou la carte
            if (!ratingPanel.contains(e.target) &&
                !e.target.closest('#toggle-tracing') &&
                !e.target.closest('#map-existantes')) {
                closeRatingPanel();
            }
        }
    });

    // Initialiser les event listeners pour les sliders de notation
    ['security', 'noise', 'air', 'flow', 'inclusion'].forEach(criterion => {
        const slider = document.getElementById(`${criterion}-slider`);
        if (slider) {
            slider.addEventListener('input', function() {
                updateRatingValue(criterion, this.value);
            });
        }
    });

    // Initialiser automatiquement la carte des pistes existantes puisque c'est la section par défaut
    if (!mapExistantes && document.getElementById('carte-existantes').classList.contains('active')) {
        initMapExistantes();
    }

    // Initialiser le panneau flottant hamburger
    initFloatingPanel();
    if (openPanel) document.getElementById('floating-panel-btn').click();
}

// Ouvre l’aide du critère choisi et ferme la bulle au toucher extérieur.
function initCriteriaHelp() {
    const helpOverlay = document.getElementById('criteria-help-overlay');
    const helpTitle = document.getElementById('criteria-help-title');
    const helpDescription = document.getElementById('criteria-help-description');
    const lowRatingText = document.getElementById('criteria-help-rating-one');
    const highRatingText = document.getElementById('criteria-help-rating-five');
    const closeHelpButton = document.getElementById('close-criteria-help');

    document.querySelectorAll('.criterion-help-button').forEach(button => {
        button.addEventListener('click', () => {
            const criterion = button.dataset.criterionHelp;
            const help = translations.es.criteriaHelp[criterion];
            helpTitle.textContent = translations.es.criteria[criterion];
            helpDescription.textContent = help.description;
            lowRatingText.textContent = help.rating1;
            highRatingText.textContent = help.rating5;
            helpOverlay.hidden = false;
        });
    });

    closeHelpButton.addEventListener('click', () => {
        helpOverlay.hidden = true;
    });

    helpOverlay.addEventListener('click', event => {
        if (event.target === helpOverlay) helpOverlay.hidden = true;
    });
}

// Gestion du panneau flottant hamburger
function initFloatingPanel() {
    const floatingPanel = document.getElementById('floating-rating-panel');
    const floatingBtn = document.getElementById('floating-panel-btn');
    const floatingLabel = document.getElementById('floating-panel-label');
    const closePanelBtn = document.getElementById('close-floating-panel');
    const continueButton = document.getElementById('continue-to-rating');

    // La poignée règle la hauteur du contenu, sans toucher au titre.
    const handle = document.getElementById('rating-handle');
    const content = document.getElementById('rating-content');
    handle.addEventListener('pointerdown', event => {
        // Suivre uniquement le premier doigt ou le bouton gauche de la souris.
        if (!event.isPrimary || event.button !== 0) return;
        handle.setPointerCapture(event.pointerId); // Continuer même hors de la poignée.
        const startY = event.clientY;
        const startHeight = content.getBoundingClientRect().height;
        // En montant, on agrandit le formulaire. À zéro, il reste le titre et la poignée.
        handle.onpointermove = move => {
            if (move.pointerId !== event.pointerId) return; // Ignorer les autres doigts.
            const height = Math.max(0, startHeight + startY - move.clientY);
            floatingPanel.classList.add('resized'); // Autoriser la hauteur maximale après le premier mouvement.
            content.style.setProperty('--content-height', height + 'px');
        };
        // Le navigateur libère la capture au relâchement ou en cas d’annulation.
        handle.onlostpointercapture = () => { handle.onpointermove = null; };
    });
    // Le panneau est fermé au démarrage, donc on affiche le bouton hamburger
    if (floatingBtn) {
        floatingBtn.style.display = 'flex'; // Bouton visible
    }
    if (floatingLabel) {
        floatingLabel.style.display = 'block'; // Label "Noter" visible
    }

    // Gestion du bouton hamburger pour rouvrir
    if (floatingBtn) {
        floatingBtn.addEventListener('click', function() {
            if (floatingPanel) {
                if (window.matchMedia('(max-width: 768px)').matches) {
                    floatingPanel.classList.add('route-planning');
                } else {
                    floatingPanel.classList.remove('route-planning');
                }
                floatingPanel.style.display = 'flex';
                setTimeout(() => {
                    floatingPanel.style.opacity = '1';
                    floatingPanel.style.transform = 'translateX(0)';
                    floatingPanel.style.pointerEvents = 'auto';
                }, 50);
                floatingBtn.style.display = 'none';
                if (floatingLabel) floatingLabel.style.display = 'none';
                isPanelOpen = true; // Le panneau est ouvert
            }
        });
    }

    // Passe de la carte dégagée au formulaire après le tracé du trajet.
    if (continueButton) {
        continueButton.addEventListener('click', function() {
            if (routePoints.length === 0) {
                alert(t('routeNeedsPoint'));
                return;
            }
            if (floatingPanel) floatingPanel.classList.remove('route-planning');
            isPanelOpen = false;
        });
    }

    // Gestion du bouton de fermeture (hamburger dans le panneau)
    if (closePanelBtn) {
        closePanelBtn.addEventListener('click', function() {
            if (floatingPanel) {
                floatingPanel.style.opacity = '0';
                floatingPanel.style.transform = 'translateX(-60px)';
                floatingPanel.style.pointerEvents = 'none';
                setTimeout(() => {
                    floatingPanel.style.display = 'none';
                }, 230); // Durée de la transition
                if (floatingBtn) floatingBtn.style.display = 'flex';
                if (floatingLabel) floatingLabel.style.display = 'block';
                isPanelOpen = false; // Le panneau est fermé
            }
        });
    }
}

// Fonction pour sauvegarder la notation de l'itinéraire
function saveRouteRating() {
    if (routePoints.length === 0) {
        alert('Marca los puntos del recorrido en el mapa antes de calificar la ciclorruta.');
        return;
    }

    // Collecter les valeurs des sliders
    const ratings = {
        security: parseInt(document.getElementById('security-slider').value),
        noise: parseInt(document.getElementById('noise-slider').value),
        air: parseInt(document.getElementById('air-slider').value),
        flow: parseInt(document.getElementById('flow-slider').value),
        inclusion: parseInt(document.getElementById('inclusion-slider').value)
    };

    // Calculer la moyenne pour cette notation
    const avgRating = (ratings.security + ratings.noise + ratings.air + ratings.flow + ratings.inclusion) / 5;

    // Trouver toutes les portions de pistes proches du tracé
    const nearbyPortions = findNearbyTrackPortions();

    console.log(`💾 Sauvegarde de ${nearbyPortions.length} portions notées`);

    // Sauvegarder la note pour chaque portion
    let totalDistance = 0;
    nearbyPortions.forEach(portion => {
        // Récupérer le commentaire
        const comment = document.getElementById('rating-comment').value.trim() || '';

        // Si la piste existe déjà, ajouter l'avis (accumuler)
        if (portionRatings[portion.id]) {
            // Vérifier si c'est l'ancien format (objet) ou nouveau (tableau)
            if (Array.isArray(portionRatings[portion.id].ratings)) {
                // Nouveau format : ajouter à la liste
                portionRatings[portion.id].ratings.push({
                    security: ratings.security,
                    noise: ratings.noise,
                    air: ratings.air,
                    flow: ratings.flow,
                    inclusion: ratings.inclusion,
                    comment: comment,
                    timestamp: Date.now()
                });
            } else {
                // Ancien format : convertir en tableau et ajouter
                const oldRating = portionRatings[portion.id].ratings;
                portionRatings[portion.id].ratings = [
                    {
                        security: oldRating.security,
                        noise: oldRating.noise,
                        air: oldRating.air,
                        flow: oldRating.flow,
                        inclusion: oldRating.inclusion,
                        comment: oldRating.comment || '',
                        timestamp: portionRatings[portion.id].timestamp || Date.now()
                    },
                    {
                        security: ratings.security,
                        noise: ratings.noise,
                        air: ratings.air,
                        flow: ratings.flow,
                        inclusion: ratings.inclusion,
                        comment: comment,
                        timestamp: Date.now()
                    }
                ];
            }
        } else {
            // Première notation de cette piste
            portionRatings[portion.id] = {
                id: portion.id,
                trackName: portion.trackName,
                feature: portion.feature,
                ratings: [{
                    security: ratings.security,
                    noise: ratings.noise,
                    air: ratings.air,
                    flow: ratings.flow,
                    inclusion: ratings.inclusion,
                    comment: comment,
                    timestamp: Date.now()
                }]
            };
        }
        totalDistance += portion.distance || 0;
    });

    // Sauvegarder dans localStorage
    localStorage.setItem('portionRatings', JSON.stringify(portionRatings));

    console.log(`✅ ${nearbyPortions.length} portions sauvegardées (${totalDistance.toFixed(2)} km)`);
    alert(`✅ Recorrido calificado.\nNúmero de tramos calificados: ${nearbyPortions.length}.\nDistancia total: ${totalDistance.toFixed(2)} km.`);

    // Réinitialiser l'itinéraire et rafraîchir l'affichage
    resetCurrentRoute();
    displayPortionRatings();
}

// Fonction pour réinitialiser l'itinéraire actuel


// js/page-settings.js
// Rôle : Réinitialiser la carte, gérer les préférences et exposer les boutons.
function resetCurrentRoute() {
    // Effacer le tracé sur la carte
    if (routeLayer) removeRouteLine();

    // Effacer les marqueurs
    routeMarkers.forEach(marker => marker.remove());
    routeMarkers = [];

    // Réinitialiser les données de l'itinéraire
    routePoints = [];

    // Réinitialiser les sliders à 3 et COCHER les cases (critères actifs par défaut)
    ['security', 'noise', 'air', 'flow', 'inclusion'].forEach(criterion => {
        const slider = document.getElementById(`${criterion}-slider`);
        const checkbox = document.getElementById(`${criterion}-check`);
        if (slider) {
            slider.value = 3;
            slider.disabled = false;
            slider.style.opacity = '1';
            slider.style.cursor = 'pointer';
            updateRatingDisplay(criterion, 3);
        }
        if (checkbox) {
            checkbox.checked = true;
        }
    });

    // Réinitialiser le commentaire
    const commentEl = document.getElementById('rating-comment');
    if (commentEl) {
        commentEl.value = '';
    }

    // Mettre à jour l'affichage de la distance
    const distanceElem = document.getElementById('route-distance');
    if (distanceElem) {
        distanceElem.textContent = '0 km';
    }

    // Réappliquer les styles des pistes
    updateSegmentStyles();

    console.log('🔄 Itinéraire réinitialisé');
}

// Réinitialiser tous les avis enregistrés
function resetAllRatings() {
    if (confirm('¿Seguro que quieres borrar todas las calificaciones guardadas? Esta acción no se puede deshacer.')) {
        // Vider le localStorage
        localStorage.removeItem('portionRatings');
        console.log('🧹 Tous les avis ont été supprimés du localStorage');

        // Réinitialiser la variable portionRatings
        portionRatings = {};

        // Cacher les couches colorées
        showRatings = false;
        console.log('🔄 showRatings défini à false');

        // Mettre à jour l'affichage via updateSegmentStyles
        updateSegmentStyles();

        alert('✅ Se borraron todas las calificaciones guardadas.');
    }
}

// Mettre à jour les styles des segments sur la carte
function updateSegmentStyles(segmentsToUpdate = null) {
    if (!mapExistantes || !window.trackSegments || !mapExistantes.getSource('rating-tracks')) {
        console.warn('⚠️ Source des pistes non disponible');
        return;
    }

    // Créer un ensemble des IDs à mettre à jour (si fourni)
    const updateSet = segmentsToUpdate ? new Set(segmentsToUpdate.map(String)) : null;
    window.trackSegments.forEach(feature => {
        const id = String(feature.id || feature.properties?._ratingId || '');
        // Si une liste spécifique est fournie, sauter les autres
        if (updateSet && !updateSet.has(id)) return;

        let color = CONFIG.COLORS.NEUTRAL;
        let opacity = CONFIG.MAP.defaultOpacity;
        let weight = CONFIG.MAP.defaultWeight;
        const averageColumn = currentView === 'global'
            ? 'moyenne_generale'
            : `moyenne_${currentView}`;
        const score = segmentAverages[id]?.[averageColumn];

        // Une moyenne absente garde le segment dans sa couleur neutre.
        if (score !== null && score !== undefined && Number.isFinite(Number(score))) {
            color = getColorFromRating(Number(score));
            opacity = CONFIG.MAP.ratedOpacity;
            weight = CONFIG.MAP.ratedWeight;
        }

        mapExistantes.setFeatureState(
            { source: 'rating-tracks', id: feature.id },
            { color, weight, opacity }
        );
    });

    console.log('🎨 Styles des segments mis à jour');
}

// Exposer les fonctions appelées depuis les attributs des boutons HTML.
window.rateCurrentRoute = rateCurrentRoute;
window.toggleTracingMode = toggleTracingMode;
window.toggleRatingsDisplay = toggleRatingsDisplay;
window.changeView = changeView;
window.testFunction = testFunction;
window.savePortionRatings = savePortionRatings;
window.closeRatingPanel = closeRatingPanel;


Object.assign(window, {clearCurrentRoute, resetCurrentRoute, toggleCriterion, updateRatingDisplay});
