// Fiche commune aux deux moteurs : notes, commentaires approuvés et sélection.
import { getApprovedSegmentComments } from './client.js'

export const noReviews = 'Este tramo de ciclorruta aún no tiene calificaciones.'
export const reviewsSheet = document.getElementById('segment-reviews')
const commentsList = document.getElementById('segment-comments')
let commentsRequestId = 0

// Conserver les mêmes seuils et couleurs pour toutes les vues de notation.
export function getColorFromRating(rating) {
    if (rating >= 4.5) return '#22c55e'
    if (rating >= 3.5) return '#84cc16'
    if (rating >= 2.5) return '#eab308'
    if (rating >= 1.5) return '#f97316'
    return '#ef4444'
}

// Les intitulés sont ceux du sélecteur de la page.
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
        label.textContent = document.querySelector('#view-selector option[value="' + key + '"]').textContent;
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

// Un changement de segment invalide les réponses encore en transit.
export async function openReviews(segmentId, averages) {
    reviewsSheet.hidden = false;
    reviewScroll.scrollTop = 0;
    const requestId = ++commentsRequestId;
    scoresButton.disabled = !averages || averages.moyenne_generale == null;
    if (averages === null) {
        reviewTotal.textContent = 'Cargando…';
        reviewCount.textContent = '';
        showScores(false);
        commentsList.replaceChildren();
        return;
    }
    if (!averages) {
        reviewTotal.textContent = 'Sin opiniones';
        reviewCount.textContent = '';
        showScores(false);
        commentsList.textContent = noReviews;
        return;
    }
    renderScores(averages);
    commentsList.textContent = 'Cargando comentarios…';
    try {
        const comments = await getApprovedSegmentComments(segmentId);
        if (requestId === commentsRequestId) renderComments(comments);
    } catch {
        if (requestId !== commentsRequestId) return;
        const retry = document.createElement('button');
        retry.textContent = 'Reintentar';
        retry.onclick = () => openReviews(segmentId, averages);
        commentsList.replaceChildren('No se pudieron cargar los comentarios. ', retry);
    }
}


// Chaque moteur enlève sa propre surbrillance à la fermeture de la fiche.
export function bindReviews(clearSelection) {
    function close() {
        if (reviewsSheet.hidden) return;
        reviewsSheet.hidden = true;
        commentsRequestId++;
        commentsList.replaceChildren();
        clearSelection();
    }
    scoresButton.onclick = () => showScores(scoresList.hidden);
    document.getElementById('close-reviews').onclick = close;
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') close();
    });
    return close;
}
