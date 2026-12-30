// Commandes du formulaire et poignée de redimensionnement pour les deux moteurs.
import { t } from './texts.js'

export function toggleCriterion(criterion) {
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

export function updateRatingDisplay(criterion, value) {
    const valueSpan = document.getElementById(`${criterion}-value`);
    const checkbox = document.getElementById(`${criterion}-check`);

    if (valueSpan && checkbox.checked) {
        valueSpan.textContent = value;
        valueSpan.style.background = '#e0f2fe';
        valueSpan.style.color = '#0c4a6e';
    }
}

// Gestion du panneau flottant hamburger
export function initFloatingPanel(hasPoints, setDrawing) {
    const floatingPanel = document.getElementById('floating-rating-panel');
    const floatingBtn = document.getElementById('floating-panel-btn');
    const floatingLabel = document.getElementById('floating-panel-label');
    const closePanelBtn = document.getElementById('close-floating-panel');
    const continueButton = document.getElementById('continue-to-rating');

    let hideTimer;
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
                clearTimeout(hideTimer);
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
                setDrawing(true); // Le panneau est ouvert
            }
        });
    }

    // Passe de la carte dégagée au formulaire après le tracé du trajet.
    if (continueButton) {
        continueButton.addEventListener('click', function() {
            if (!hasPoints()) {
                alert(t('routeNeedsPoint'));
                return;
            }
            if (floatingPanel) floatingPanel.classList.remove('route-planning');
            setDrawing(false);
        });
    }

    // Gestion du bouton de fermeture (hamburger dans le panneau)
    if (closePanelBtn) {
        closePanelBtn.addEventListener('click', function() {
            if (floatingPanel) {
                floatingPanel.style.opacity = '0';
                floatingPanel.style.transform = 'translateX(-60px)';
                floatingPanel.style.pointerEvents = 'none';
                hideTimer = setTimeout(() => {
                    floatingPanel.style.display = 'none';
                }, 230); // Durée de la transition
                if (floatingBtn) floatingBtn.style.display = 'flex';
                if (floatingLabel) floatingLabel.style.display = 'block';
                setDrawing(false); // Le panneau est fermé
            }
        });
    }
}
