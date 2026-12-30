// Couche TransMilenio sur le fond Canvas commun.
import index from '../../../data-source/transmilenio.json'
import * as style from './config.js'
import { buildStationPopupHtml } from './popup.js'
import './style.css'

// Même échelle entière que lors de la préparation des tuiles.
const unit = 2 ** 32
const color = id => style.troncalColors[style.troncalLetterByTrazadoId[id]] ?? style.defaultLineColor

// Le nom du fichier change avec son contenu. Le navigateur peut réutiliser sa copie.
async function read(path, signal) {
  const response = await fetch('/map-tiles/' + path + '.json', { cache:'force-cache', signal })
  if (!response.ok) throw Error(response.status)
  return response.json()
}

// Tester les quatre axes des rectangles pour ne charger que les secteurs visibles.
const cells = index.cells.map(key => {
  const [col,row] = key.split('/').map(Number)
  return { key, x:(col+0.5)/4096, y:(row+0.5)/4096 }
})
function visibleCells(view,width,height,scale) {
  const half = scale/8192
  const margin = half*(Math.abs(view.c)+Math.abs(view.s))+24
  return cells.filter(cell => {
    const x = (cell.x-view.x)*scale, y = (cell.y-view.y)*scale
    return Math.abs(x)<=view.boundsWidth/2+half+24 && Math.abs(y)<=view.boundsHeight/2+half+24 &&
      Math.abs(x*view.c-y*view.s)<=width/2+margin && Math.abs(y*view.c+x*view.s)<=height/2+margin
  })
}

// Réserver la place des noms sans masquer les points des stations voisines.
function drawLabels(ctx,hits,zoom) {
  const boxes = []
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.strokeStyle = 'white'
  ctx.lineWidth = style.stationLabelHaloWidth*2
  // Donner la priorité aux stations du service choisi et aux portails.
  hits.sort((a,b) => a.dim-b.dim || b.portal-a.portal)
  for (const { station,x,y,portal,closed,dim,radius } of hits) {
    if (!portal && zoom < style.stationLabelMinZoom) continue
    const size = portal ? 12 : style.stationLabelTextSize
    ctx.font = size + 'px system-ui'
    const lines = []
    for (const word of station.nom_est.split(' ')) {
      const last = lines.length-1
      const next = lines[last] + ' ' + word
      if (last<0 || ctx.measureText(next).width>size*style.stationLabelMaxWidth) lines.push(word)
      else lines[last] = next
    }
    const half = Math.max(...lines.map(line => ctx.measureText(line).width))/2+2
    const top = y+Math.max(radius+3, size*(portal ? 1.5 : style.stationLabelOffset[1]))
    const bottom = top+lines.length*(size+2)
    if (hits.some(hit => hit.station!==station && !hit.dim && Math.abs(hit.x-x)<half+hit.radius &&
        hit.y+hit.radius>top && hit.y-hit.radius<bottom)) continue
    if (boxes.some(b => Math.abs(b.x-x)<b.half+half && b.bottom>top && b.top<bottom)) continue
    boxes.push({x,half,top,bottom})
    ctx.globalAlpha = dim ? style.dimmedStationLabelOpacity : 1
    ctx.fillStyle = closed ? style.closedStationLabelColor : portal ? '#000' : style.stationLabelColor
    lines.forEach((line,i) => {
      ctx.strokeText(line,x,top+i*(size+2))
      ctx.fillText(line,x,top+i*(size+2))
    })
  }
}

// Conserver seulement les secteurs consultés (huit au maximum) et le dernier parcours.
export function createNetwork({ root,canvas,redraw,report }) {
  const cache = new Map()
  const failed = new Set()
  let hits = [], selected, route, pending
  // Une valeur nulle empêche les demandes en double pendant un déplacement.
  function load(key) {
    if (!cache.has(key) && !failed.has(key)) {
      cache.set(key,null)
      read(index.network+'/'+key).then(data => {
        cache.set(key,data)
        redraw()
      }).catch(() => {
        cache.delete(key)
        failed.add(key)
        report('No se pudo cargar la red. Toca para reintentar.')
      })
    }
    return cache.get(key)
  }
  // Conserver les secteurs valides quand le réseau revient.
  function retry() {
    if (!failed.size) return
    failed.clear()
    report('')
    redraw()
  }
  root.querySelector('#tile-error').addEventListener('click',retry)
  window.addEventListener('online',retry)

  const popup = document.createElement('div')
  popup.className = 'station-popup'
  popup.hidden = true
  root.append(popup)
  // Annuler la demande en cours pour éviter de surligner un service après fermeture.
  function close() {
    selected = null
    popup.hidden = true
    pending?.abort()
  }
  // Élargir la cible au doigt et départager les stations proches par la distance.
  function nearest(x,y) {
    let best = Infinity, found
    for (const hit of hits) {
      const d = (hit.x-x)**2+(hit.y-y)**2
      if (d<best && d<Math.max(15,hit.radius+3)**2) {
        best = d
        found = hit.station
      }
    }
    return found
  }
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType==='mouse' && !event.buttons)
      canvas.style.cursor = nearest(event.clientX,event.clientY) ? 'pointer' : ''
  })
  // Un appui dans le vide rétablit les couleurs de toutes les troncales.
  function select(x,y) {
    close()
    selected = nearest(x,y)
    if (!selected) {
      route = null
      redraw()
      return
    }
    popup.innerHTML = '<button class="dismiss" aria-label="Cerrar">×</button>' +
      buildStationPopupHtml(selected,selected.services) + '<div role="status"></div>'
    popup.hidden = false
    popup.scrollTop = 0
    redraw()
  }
  // Seul le dernier service touché peut actualiser le parcours.
  popup.onclick = async event => {
    if (event.target.closest('.dismiss')) return close()
    const badge = event.target.closest('.service-badge')
    if (!badge) return
    pending?.abort()
    const code = badge.dataset.service
    const path = index.paths[code]
    const status = popup.querySelector('[role=status]')
    route = null
    redraw()
    if (!path) {
      status.textContent = 'Tracé indisponible pour ' + code
      return
    }
    status.textContent = 'Chargement…'
    pending = new AbortController()
    const { signal } = pending
    try {
      const data = await read('routes/'+path,signal)
      if (signal.aborted) return
      route = { path:data.path, stations:new Set(data.stations),
        color:style.troncalColors[code[0]] ?? style.defaultLineColor }
      status.textContent = ''
      redraw()
    } catch {
      if (!signal.aborted) status.textContent = 'Chargement impossible. Touchez la ligne pour réessayer.'
    }
  }

  // Faire tourner les lignes avec le fond, puis dessiner les libellés dans le repère de l’écran.
  function draw(ctx,view,width,height,density,moving) {
    const scale = 512 * 2 ** view.zoom
    const tiles = visibleCells(view,width,height,scale).map(cell => load(cell.key)).filter(Boolean)
    ctx.save()
    ctx.lineJoin = ctx.lineCap = 'round'
    ctx.save()
    ctx.translate(width/2,height/2)
    ctx.rotate(view.angle)
    // Convertir les paires de coordonnées en pixels autour du centre actuel.
    function trace(path) {
      ctx.moveTo((path[0]/unit-view.x)*scale,(path[1]/unit-view.y)*scale)
      for (let i=2; i<path.length; i+=2)
        ctx.lineTo((path[i]/unit-view.x)*scale,(path[i+1]/unit-view.y)*scale)
    }
    ctx.globalAlpha = route ? style.dimmedLinesOpacity : 0.8
    ctx.lineWidth = Math.max(2,Math.min(5,2+(view.zoom-6)/2))
    // Un seul trait par troncale, même pour les segments communs à deux cases.
    const ids = new Set(tiles.flatMap(tile => Object.keys(tile.lines)))
    for (const id of ids) {
      ctx.strokeStyle = color(id)
      ctx.beginPath()
      for (const tile of tiles) tile.lines[id]?.forEach(trace)
      ctx.stroke()
    }
    if (route) {
      ctx.globalAlpha = 0.9
      ctx.strokeStyle = route.color
      ctx.lineWidth = 6
      ctx.beginPath()
      trace(route.path)
      ctx.stroke()
    }
    ctx.restore()
    const progress = (view.zoom-style.stationRadiusMinZoom)/(style.stationRadiusMaxZoom-style.stationRadiusMinZoom)
    const base = style.stationRadiusAtMinZoom + Math.min(1,Math.max(0,progress)) *
      (style.stationRadiusAtMaxZoom-style.stationRadiusAtMinZoom)
    ctx.lineWidth = 2
    hits = []
    for (const tile of tiles) {
      for (const station of tile.stations) {
        const dx = (station.x/unit-view.x)*scale, dy = (station.y/unit-view.y)*scale
        const x = width/2+dx*view.c-dy*view.s, y = height/2+dx*view.s+dy*view.c
        if (x < -24 || y < -24 || x>width+24 || y>height+24) continue
        const closed = style.closedStationCodes.includes(station.cod_nodo)
        const portal = station.nom_est.startsWith('Portal')
        const radius = base*(portal ? style.portalRadiusFactor : 1)
        const dim = !!route && !route.stations.has(station.cod_nodo)
        const stroke = closed ? style.closedStationStrokeColor : color(station.id_trazado)
        ctx.globalAlpha = dim ? style.dimmedStationOpacity : 1
        ctx.strokeStyle = dim ? style.dimmedStationStrokeColor : route?.color ?? stroke
        ctx.fillStyle = closed ? style.closedStationFillColor : portal ? stroke : 'white'
        ctx.beginPath()
        ctx.arc(x,y,radius+1,0,Math.PI*2)
        ctx.fill()
        ctx.stroke()
        hits.push({ station,x,y,radius,portal,closed,dim })
      }
    }
    if (!moving) drawLabels(ctx,hits,view.zoom)
    ctx.restore()
    if (!selected) return
    const point = hits.find(hit => hit.station===selected)
    if (!point) return close()
    const w = popup.offsetWidth, h = popup.offsetHeight
    popup.style.left = Math.max(8,Math.min(width-w-8,point.x-w/2))+'px'
    const top = point.y-h-point.radius-8
    popup.style.top = Math.max(8,Math.min(height-h-38,top>8 ? top : point.y+point.radius+8))+'px'
  }
  return { draw,select,close }
}
