// Afficher immédiatement les pistes, puis colorer les tronçons selon le critère choisi.
import './css/main.css'
import './css/notation.css'
import './css/map-controls.css'
import './css/mobile-responsive.css'
import { getSegmentAverages } from './client.js'
import { bindReviews, openReviews, getColorFromRating } from './reviews.js'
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
  // Conserver les coordonnées pour le toucher, sans créer un objet par sommet.
  let offset = 0
  while (offset < values.length) {
    const count = values[offset+1]
    offset += 2
    const end = offset + count*2
    if (!(count >= 2) || end > values.length) throw Error('Segment incomplet')
    while (offset < end) {
      values[offset++] -= originX
      values[offset++] -= originY
    }
  }
  return { values }
}

// Réunir les pistes par couleur pour limiter le nombre de traits à chaque image.
function pathsFor(tile, colors) {
  if (tile.colors === colors) return tile.paths
  const paths = new Map()
  const data = tile.values
  for (let i=0; i<data.length;) {
    const id = data[i++]
    const color = colors.get(Number(index.aliases[id] ?? id)) || '#757575'
    const count = data[i++]
    const end = i+count*2
    if (!paths.has(color)) paths.set(color,new Path2D())
    const path = paths.get(color)
    path.moveTo(data[i++],data[i++])
    while (i<end) path.lineTo(data[i++],data[i++])
  }
  tile.colors = colors
  tile.paths = paths
  return paths
}

// Mesurer la distance à chaque portion de ligne une seule fois au toucher.
function nearest(tiles,x,y,radius) {
  let best = radius*radius, hit
  for (const { tile,left,top,scale } of tiles) {
    const data = tile.values
    const px = (x-left)/scale, py = (y-top)/scale
    for (let i=0; i<data.length;) {
      const id = data[i++], count = data[i++]
      const end = i+count*2
      let ax = data[i++], ay = data[i++]
      while (i<end) {
        const bx = data[i++], by = data[i++]
        const dx = bx-ax, dy = by-ay
        const length2 = dx*dx+dy*dy
        const t = length2 ? Math.max(0,Math.min(1,((px-ax)*dx+(py-ay)*dy)/length2)) : 0
        const distance = ((px-ax-t*dx)**2+(py-ay-t*dy)**2)*scale*scale
        if (distance<best) {
          hit = { id }
          best = distance
        }
        ax = bx
        ay = by
      }
    }
  }
  return hit
}

// Réutiliser le tracé lors des gestes, sans conserver tout le réseau en mémoire.
function createTracks({ root, redraw, report, panUp }, selector) {
  let averages, pending, selected, screen, drawing
  let colors = new Map()
  const neutral = () => selector.value === 'neutre'
  const close = bindReviews(() => {
    selected = null
    redraw()
  })

  // Partager la demande en cours et ignorer son résultat si la vue est redevenue neutre.
  function changeView() {
    close()
    updateColors()
  }
  function updateColors() {
    colors = new Map()
    if (screen) redraw()
    message.hidden = true
    if (neutral()) return
    if (!averages) {
      if (pending) return
      pending = true
      getSegmentAverages().then(rows => {
        averages = new Map(rows.map(row => [String(row.segment_id),row]))
        pending = false
        if (neutral()) return
        updateColors()
        if (selected) openReviews(selected.code,averages.get(selected.code))
      }).catch(() => {
        pending = false
        close()
        message.hidden = neutral()
      })
      return
    }
    const column = selector.value === 'global' ? 'moyenne_generale' : 'moyenne_'+selector.value
    for (const [id,row] of averages) {
      if (row[column] != null && Number.isFinite(Number(row[column])))
        colors.set(Number(id),getColorFromRating(Number(row[column])))
    }
  }
  // Distinguer les erreurs de notes des erreurs de téléchargement du fond.
  const message = document.createElement('button')
  message.className = 'retry-ratings'
  message.textContent = 'No se pudieron cargar las calificaciones. Reintentar'
  message.onclick = changeView
  root.append(message)
  selector.onchange = changeView
  window.addEventListener('online', () => { if (!message.hidden) changeView() })

  // Revenir au repère de la carte avant de chercher la piste sous le doigt.
  function select(x,y) {
    if (drawing?.select(x,y,screen)) return
    if (!screen || neutral() || (!averages && !pending)) return
    const { tiles, c, s, width, height } = screen
    const dx = x-width/2, dy = y-height/2
    const hit = nearest(tiles,dx*c+dy*s,dy*c-dx*s,matchMedia('(pointer: coarse)').matches ? 20 : 5)
    if (!hit) return close()
    if (hit.id === selected?.id) return
    const id = String(index.aliases[hit.id] ?? hit.id)
    selected = { id:hit.id, code:id }
    openReviews(id,averages ? averages.get(id) : null)
    const visibleHeight = height*0.41
    if (width<700 && y>visibleHeight-24) panUp(y-visibleHeight*0.6)
    redraw()
  }
  const cache = new Map()
  const failed = new Set()
  // Partager entre affichage et notation les téléchargements en cours.
  const requests = new Map()
  async function read(key) {
    if (cache.get(key)) return cache.get(key)
    if (requests.has(key)) return requests.get(key)
    const [,column,row] = key.split('/').map(Number)
    const promise = download(key,column,row,unit/2**14)
    requests.set(key,promise)
    try { return await promise } finally { requests.delete(key) }
  }
  async function download(key,column,row,side) {
    const response = await fetch('/map-tiles/'+index.trackVersion+'/'+key+'.bin',{cache:'force-cache'})
    if (!response.ok) throw Error(response.status)
    return decode(await response.arrayBuffer(),column,row,side)
  }

  // Différer le formulaire et la recherche spatiale jusqu’au premier tracé.
  const panelButton = document.getElementById('floating-panel-btn')
  panelButton.onclick = async () => {
    if (panelButton.disabled) return
    panelButton.disabled = true
    try {
      const { createDrawing } = await import('./drawing.js')
      drawing = createDrawing({root,redraw,close,available,read,aliases:index.aliases})
      panelButton.onclick = null
    } catch {
      alert('No se pudo abrir el formulario. Inténtalo de nuevo.')
    } finally {
      panelButton.disabled = false
    }
    if (drawing) panelButton.click()
  }
  function load(key,column,row,side) {
    if (cache.has(key)) {
      const path = cache.get(key)
      cache.delete(key)
      cache.set(key,path)
      return path
    }
    if (failed.has(key)) return
    cache.set(key,null)
    const request = key.startsWith('14/') ? read(key) : download(key,column,row,side)
    request.then(tile => {
        cache.set(key,tile)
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
    const tiles = []
    ctx.lineJoin = ctx.lineCap = 'round'
    // La vue détaillée a 64 fois plus de précision que la vue d’ensemble.
    const pixelScale = scale/unit*(level === 12 ? 64 : 1)
    let visible = 0
    for (let column=Math.floor((centerX-halfWidth)/size); column<=(centerX+halfWidth)/size; column++) {
      for (let row=Math.floor((centerY-halfHeight)/size); row<=(centerY+halfHeight)/size; row++) {
        const key = [level,column,row].join('/')
        if (!available.has(key)) continue
        const dx = (column+0.5)*size-centerX, dy = (row+0.5)*size-centerY
        if (Math.abs(dx*view.c-dy*view.s)>width/2+margin ||
            Math.abs(dx*view.s+dy*view.c)>height/2+margin) continue
        visible++
        const tile = load(key,column,row,side)
        if (!tile) continue
        tiles.push({tile,left:dx-size/2,top:dy-size/2,scale:pixelScale})
        ctx.save()
        ctx.translate(dx-size/2,dy-size/2)
        ctx.scale(pixelScale,pixelScale)
        for (const [color,path] of pathsFor(tile,colors)) {
          const rated = color !== '#757575'
          ctx.strokeStyle = color
          ctx.lineWidth = (rated ? 5 : 4)/pixelScale
          ctx.globalAlpha = rated ? 0.95 : 0.9
          ctx.stroke(path)
        }
        ctx.restore()
      }
    }
    screen = { tiles, c:view.c, s:view.s, width, height, centerX, centerY, scale }
    if (selected) highlight(ctx,tiles,selected)
    ctx.restore()
    drawing?.draw(ctx,screen)
    while (cache.size>Math.max(16,visible)) cache.delete(cache.keys().next().value)
  }
  changeView()
  return { draw, select, close }
}

// Retrouver la même piste après un changement de détail, puis réutiliser le tracé.
function highlight(ctx,tiles,selected) {
  for (const { tile,left,top,scale } of tiles) {
    if (tile.selectedId !== selected.id) {
      tile.selectedId = selected.id
      tile.highlight = null
      const values = tile.values
      for (let i=0; i<values.length;) {
        const id = values[i++], count = values[i++]
        if (id !== selected.id) { i += count*2; continue }
        const path = new Path2D()
        path.moveTo(values[i++],values[i++])
        for (let n=1;n<count;n++) path.lineTo(values[i++],values[i++])
        tile.highlight = path
        break
      }
    }
    if (!tile.highlight) continue
    ctx.save()
    ctx.translate(left,top)
    ctx.scale(scale,scale)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 11/scale
    ctx.stroke(tile.highlight)
    ctx.strokeStyle = '#2058be'
    ctx.lineWidth = 6/scale
    ctx.stroke(tile.highlight)
    ctx.restore()
    return
  }
}

// Ne demander les moyennes que si un critère est choisi.
const selector = document.getElementById('view-selector')
selector.value = new URLSearchParams(location.search).get('view') || 'neutre'
if (!selector.value) selector.value = 'neutre'
startMap('Califica tu ciclorruta',options => createTracks(options,selector))
