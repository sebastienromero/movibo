// Tracé et envoi sur Canvas, chargés seulement à la première ouverture du formulaire.
import { createRating } from './client.js'
import { applySpanishTexts, initCriteriaHelp, t } from './texts.js'
import { initFloatingPanel, toggleCriterion, updateRatingDisplay } from './panel.js'
import { geographic, meters, nearby } from './nearby.js'

const criteria = ['security','noise','air','flow','inclusion']
const element = id => document.getElementById(id)

// Les marqueurs restent des boutons accessibles et se déplacent avec les rues.
export function createDrawing({ root, redraw, close, available, read, aliases }) {
  const points = []
  const panel = element('floating-rating-panel')
  const submit = panel.querySelector('[data-i18n="submitButton"]')
  let drawing = false, busy = false

  // Recalculer la longueur uniquement après un ajout ou une suppression.
  function update() {
    // Si le dernier point disparaît, permettre de retracer sans perdre le brouillon.
    if (!points.length && panel.style.pointerEvents === 'auto' && !drawing) {
      drawing = true
      panel.classList.toggle('route-planning',matchMedia('(max-width: 768px)').matches)
      root.classList.add('drawing')
    }
    let length = 0
    points.forEach((point,i) => {
      point.button.setAttribute('aria-label','Eliminar el punto '+(i+1))
      if (i) length += meters(points[i-1].coords,point.coords)
    })
    element('route-distance').textContent = points.length<2 ? '0 km' : (length/1000).toFixed(2)+' km'
    redraw()
  }

  function clear() {
    if (busy) return
    for (const point of points) point.button.remove()
    points.length = 0
    update()
  }

  // La remise à zéro explicite efface aussi les notes et le commentaire.
  function reset() {
    if (busy) return
    clear()
    element('rating-comment').value = ''
    for (const key of criteria) {
      element(key+'-slider').value = 3
      element(key+'-check').checked = true
      toggleCriterion(key)
    }
  }

  // Inverser la rotation et le zoom pour placer le point sous le doigt.
  function select(x,y,screen) {
    if (panel.style.display === 'none') return false
    if (!drawing || busy || !screen) return true
    const { c,s,width,height,centerX,centerY,scale } = screen
    const dx = x-width/2, dy = y-height/2
    const px = (centerX+dx*c+dy*s)/scale
    const py = (centerY+dy*c-dx*s)/scale
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'rating-route-marker'
    const point = { x:px, y:py, coords:geographic(px,py), button }
    button.onclick = () => {
      if (busy) return
      points.splice(points.indexOf(point),1)
      button.remove()
      update()
    }
    root.querySelector('canvas').after(button)
    points.push(point)
    update()
    return true
  }

  // Les rues sont déjà dessinées quand le parcours est superposé.
  function draw(ctx,screen) {
    if (!points.length) return
    const { c,s,width,height,centerX,centerY,scale } = screen
    ctx.save()
    ctx.beginPath()
    points.forEach((point,i) => {
      const dx = point.x*scale-centerX, dy = point.y*scale-centerY
      const x = width/2+dx*c-dy*s, y = height/2+dx*s+dy*c
      point.button.style.transform = 'translate('+(x-8)+'px,'+(y-8)+'px)'
      if (i) ctx.lineTo(x,y)
      else ctx.moveTo(x,y)
    })
    ctx.lineWidth = 4
    ctx.strokeStyle = '#2563eb'
    ctx.globalAlpha = 0.8
    ctx.stroke()
    ctx.restore()
  }

  // Verrouiller le brouillon pendant la recherche et l’envoi. Aucun renvoi automatique.
  async function save() {
    if (busy) return
    if (!points.length) return alert(t('routeNeedsPoint'))
    const comment = element('rating-comment').value.trim()
    if ([...comment].length>500) return alert(t('commentTooLong'))
    const scores = {}
    for (const key of criteria) {
      scores[key] = element(key+'-check').checked ? Number(element(key+'-slider').value) : null
    }
    if (!comment && !Object.values(scores).some(Boolean))
      return alert('Selecciona al menos un criterio o escribe un comentario.')

    busy = true
    const inputs = panel.querySelectorAll('button:enabled,textarea:enabled,input:enabled')
    for (const input of inputs) input.disabled = true
    const label = submit.textContent
    submit.textContent = 'Enviando…'
    let ids
    try {
      ids = await nearby(points.map(point => point.coords),available,read,aliases)
      if (!ids.length) return alert('No encontramos ciclorrutas cerca de tu recorrido (radio de 80 m).')
      const result = await createRating({segment_ids:ids,...scores,comment,approved:false})
      if (result.error) throw Error('Avis non enregistré')
    } catch {
      alert(t('ratingSubmissionFailed'))
      return
    } finally {
      busy = false
      for (const input of inputs) input.disabled = false
      submit.textContent = label
    }
    element('close-floating-panel').click()
    reset()
    alert(t('ratingSubmitted').replace('{count}',ids.length))
  }

  // Réutiliser le formulaire, les cinq critères et l’aide de la version MapLibre.
  applySpanishTexts()
  initCriteriaHelp()
  initFloatingPanel(() => points.length>0, active => {
    if (active) close()
    drawing = active
    root.classList.toggle('drawing',active)
  })
  Object.assign(window, { clearCurrentRoute:clear, resetCurrentRoute:reset,
    savePortionRatings:save, toggleCriterion, updateRatingDisplay })
  return { select, draw }
}
