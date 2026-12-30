// Libellés et aide communs aux deux cartes de notation.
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

        // Mensajes de la consola.
        console: {
            ratingCreated: "✅ Calificación creada",
            ratingsLoaded: "📊 {count} calificaciones recuperadas",
            errorCreating: "❌ Error al crear calificación"
        }
    }
};


// Todos los textos de la página usan el diccionario español.
export function t(key) {
    const keys = key.split('.');
    let value = translations.es;

    for (const k of keys) {
        value = value[k];
        if (!value) return key;
    }

    return value;
}

// Completa el texto visible y alternativo del HTML al cargar la página.
export function applySpanishTexts() {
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

// Ouvre l’aide du critère choisi et ferme la bulle au toucher extérieur.
export function initCriteriaHelp() {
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
