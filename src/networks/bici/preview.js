// Vue neutre expérimentale. Seules les tuiles visibles et le fond commun sont nécessaires.
import { startMap } from '../../shared/canvas.js'
import index from '../../../data-source/bici-index.json'

const unit = 2 ** 32
const available = new Set(index.keys)

// Garder des coordonnées locales pour que Path2D reste précis au zoom maximal.
function decode(buffer, column, row, side) {
  const overview = side === unit/4096
  const values = overview ? new Int16Array(buffer) : new Int32Array(buffer)
  const originX = overview ? 0 : column*side
  const originY = overview ? 0 : row*side
  const path = new Path2D()
  let offset = 0
  while (offset < values.length) {
    offset++ // Identifiant conservé dans le fichier pour les futures vues de notation.
    const count = values[offset++]
    const end = offset + count*2
    if (!(count >= 2) || end > values.length) throw Error('Segment incomplet')
    path.moveTo(values[offset++]-originX,values[offset++]-originY)
    while (offset < end) path.lineTo(values[offset++]-originX,values[offset++]-originY)
  }
  return path
}

// Réutiliser le tracé lors des gestes, sans conserver tout le réseau en mémoire.
function createTracks({ root, redraw, report }) {
  const cache = new Map()
  const failed = new Set()
  function load(key,column,row,side) {
    if (cache.has(key)) {
      const path = cache.get(key)
      cache.delete(key)
      cache.set(key,path)
      return path
    }
    if (failed.has(key)) return
    cache.set(key,null)
    fetch('/map-tiles/'+index.trackVersion+'/'+key+'.bin',{ cache:'force-cache' })
      .then(response => {
        if (!response.ok) throw Error(response.status)
        return response.arrayBuffer()
      })
      .then(buffer => {
        cache.set(key,decode(buffer,column,row,side))
        redraw()
      })
      .catch(() => {
        cache.delete(key)
        failed.add(key)
        report('No se pudo cargar una parte de las ciclorrutas. Toca para reintentar.')
      })
  }
  function retry() {
    if (!failed.size) return
    failed.clear()
    report('')
    redraw()
  }
  root.querySelector('#tile-error').addEventListener('click',retry)
  window.addEventListener('online',retry)

  // Tester aussi les axes de l’écran pour écarter les cases hors champ après rotation.
  function draw(ctx,view,width,height) {
    const level = view.zoom < 13 ? 12 : 14
    const scale = 512 * 2 ** view.zoom
    const size = scale / 2 ** level
    const side = unit / 2 ** level
    const centerX = view.x*scale, centerY = view.y*scale
    const margin = size*(Math.abs(view.c)+Math.abs(view.s))/2+2
    const halfWidth = view.boundsWidth/2+3, halfHeight = view.boundsHeight/2+3
    ctx.save()
    ctx.translate(width/2,height/2)
    ctx.rotate(view.angle)
    ctx.strokeStyle = '#757575'
    ctx.globalAlpha = 0.9
    ctx.lineJoin = ctx.lineCap = 'round'
    // La vue détaillée a 64 fois plus de précision que la vue d’ensemble.
    const pixelScale = scale/unit*(level === 12 ? 64 : 1)
    ctx.lineWidth = 4/pixelScale
    let visible = 0
    for (let column=Math.floor((centerX-halfWidth)/size); column<=(centerX+halfWidth)/size; column++) {
      for (let row=Math.floor((centerY-halfHeight)/size); row<=(centerY+halfHeight)/size; row++) {
        const key = [level,column,row].join('/')
        if (!available.has(key)) continue
        const dx = (column+0.5)*size-centerX, dy = (row+0.5)*size-centerY
        if (Math.abs(dx*view.c-dy*view.s)>width/2+margin ||
            Math.abs(dx*view.s+dy*view.c)>height/2+margin) continue
        visible++
        const path = load(key,column,row,side)
        if (!path) continue
        ctx.save()
        ctx.translate(dx-size/2,dy-size/2)
        ctx.scale(pixelScale,pixelScale)
        ctx.stroke(path)
        ctx.restore()
      }
    }
    ctx.restore()
    while (cache.size>Math.max(16,visible)) cache.delete(cache.keys().next().value)
  }
  return { draw, select() {}, close() {} }
}

// Le moteur partagé utilise le même conteneur que les trois autres cartes Canvas.
export function startPreview() {
  document.getElementById('map-existantes').id = 'map'
  startMap('Califica tu ciclorruta',createTracks)
}
