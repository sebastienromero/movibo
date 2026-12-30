// Séparer l’essai Canvas de la carte de notation et de son jeu de données complet.
import './css/main.css'
import './css/notation.css'
import './css/map-controls.css'
import './css/mobile-responsive.css'

const params = new URLSearchParams(location.search)
const selector = document.getElementById('view-selector')
const panel = document.getElementById('floating-panel-btn')

// Le fichier historique déclare pistesLineStrings dans un script classique.
function loadSegments() {
  return new Promise((resolve,reject) => {
    const script = document.createElement('script')
    script.src = '/data/bici-segments.js'
    script.onload = resolve
    script.onerror = reject
    document.head.append(script)
  })
}

// La saisie seule nécessite encore le moteur de la carte complète.
async function start() {
  if (params.get('map') === 'canvas') {
    const { startPreview } = await import('./preview.js')
    selector.value = params.get('view') || 'neutre'
    if (!selector.value) selector.value = 'neutre'
    panel.onclick = () => { location.href = '?panel=1&view=' + selector.value }
    startPreview(selector)
  } else {
    const [ratings] = await Promise.all([import('./main.js'),loadSegments()])
    await ratings.startRatings(params.get('view'),params.has('panel'))
  }
}

start().catch(error => {
  console.error(error)
  const map = document.querySelector('#carte-existantes > div')
  map.textContent = 'No se pudo cargar el mapa. '
  const retry = document.createElement('button')
  retry.textContent = 'Reintentar'
  retry.onclick = () => location.reload()
  map.append(retry)
})
