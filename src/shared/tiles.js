// Dessine les rues et le réseau cyclable une seule fois par carré et niveau de zoom.
import versions from '../../data-source/map-versions.json'
import { decode } from './decode.js'

const colors = { land: '#fff', green: '#e6f1de', water: '#bcd9ec', road: '#dcdcdc' }
const widths = { minor: [0.3, 10], tertiary: [0.8, 16], secondary: [0.8, 16],
  primary: [1.5, 20], trunk: [1.5, 20], motorway: [1.5, 20] }

// Place d'abord les quartiers, puis les rues suffisamment longues, sans empiler les noms.
function layoutLabels(context, tile, factor) {
  if (tile.labelScale === factor) return tile.labels
  const occupied = []
  for (const layer of ['place', 'transportation_name']) {
    const district = layer === 'place'
    context.font = district ? 'bold 12px system-ui' : '11px system-ui'
    for (const { name, lines } of tile[layer] || []) {
      for (const line of lines) {
        const last = line.length - 2
        const dx = (line[last] - line[0]) * factor
        const dy = (line[last + 1] - line[1]) * factor
        const x = line[0] * factor + dx / 2
        const y = line[1] * factor + dy / 2
        const width = context.measureText(name).width
        if (!district && Math.hypot(dx, dy) < width + 12) continue
        const halfWidth = width / 2 + 6
        const halfHeight = 7
        if (x < halfWidth || x + halfWidth > 4096 * factor ||
            y < halfHeight || y + halfHeight > 4096 * factor) continue
        if (occupied.some(box => Math.abs(box.x-x) < box.halfWidth+halfWidth &&
            Math.abs(box.y-y) < box.halfHeight+halfHeight)) continue
        occupied.push({ x, y, halfWidth, halfHeight, name, district,
          font: context.font })
      }
    }
  }
  tile.labelScale = factor
  tile.labels = occupied
  return occupied
}

// Les textes restent horizontaux, indépendamment des carrés de rues en cache.
function labels(context, sources, view, width, height, scale) {
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.lineWidth = 3
  context.strokeStyle = colors.land
  const occupied = []
  for (const { names, column, line, count, factor } of sources.values()) {
    const ratio = scale / count / 4096 / factor
    for (const { x, y, halfWidth, name, font, district } of names) {
      const dx = (column/count-view.x)*scale + x*ratio
      const dy = (line/count-view.y)*scale + y*ratio
      const left = dx*view.c-dy*view.s, top = dx*view.s+dy*view.c
      if (Math.abs(left)>width/2+halfWidth || Math.abs(top)>height/2+8) continue
      if (view.angle && occupied.some(box => Math.abs(box.left-left)<box.halfWidth+halfWidth &&
          Math.abs(box.top-top)<14)) continue
      if (view.angle) occupied.push({ left, top, halfWidth })
      context.save()
      context.translate(width/2+dx,height/2+dy)
      context.rotate(-view.angle)
      context.font = font
      context.fillStyle = district ? '#333' : '#666'
      context.strokeText(name, 0, 0)
      context.fillText(name, 0, 0)
      context.restore()
    }
  }
}

// Au zoom rapproché on ne dessine que la partie visible de la tuile de niveau 14.
function rasterize(tile, zoom, side, density, subdivisions, column, row) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = Math.round(side * density)
  const context = canvas.getContext('2d')
  context.scale(canvas.width / side, canvas.height / side)
  context.fillStyle = colors.land
  context.fillRect(0, 0, side, side)
  context.lineJoin = context.lineCap = 'round'
  const offsetX = column * side
  const offsetY = row * side
  const factor = side * subdivisions / 4096

  // Un même polygone peut couvrir plusieurs carrés. Le canevas découpe ses bords.
  function trace(points, scale) {
    const box = points.bounds
    if (box.right * scale < offsetX - 25 || box.bottom * scale < offsetY - 25 ||
        box.left * scale > offsetX + side + 25 || box.top * scale > offsetY + side + 25) return
    context.moveTo(points[0]*scale-offsetX, points[1]*scale-offsetY)
    for (let index = 2; index < points.length; index += 2)
      context.lineTo(points[index]*scale-offsetX, points[index+1]*scale-offsetY)
  }
  for (const layer of ['landcover', 'water']) {
    context.fillStyle = layer === 'water' ? colors.water : colors.green
    for (const { lines } of tile[layer] || []) {
      context.beginPath()
      for (const ring of lines) trace(ring, factor)
      context.fill('evenodd')
    }
  }
  context.strokeStyle = colors.road
  for (const { name, lines } of tile.transportation || []) {
    const [thin, wide] = widths[name] || widths.minor
    context.lineWidth = Math.max(0.3, thin + (wide-thin)*(1.5**(zoom-11)-1)/(1.5**6-1))
    context.beginPath()
    for (const line of lines) trace(line, factor)
    context.stroke()
  }


  // Même remplissage noir et même épaisseur que dans la carte d'origine.
  context.fillStyle = context.strokeStyle = '#000'
  context.lineWidth = Math.max(2.5, 3.5 - (zoom-9)/3)
  for (const { lines } of tile.cycling || []) {
    context.beginPath()
    for (const ring of lines) trace(ring, zoom >= 14 ? factor / 16 : factor)
    context.fill('evenodd')
    context.stroke()
  }
  return canvas
}

// Deux caches bornés : géométrie décodée et petits carrés déjà dessinés.
async function fetchTile(version, key) {
  const response = await fetch('/map-tiles/' + version + '/' + key + '.bin', { cache: 'force-cache' })
  if (!response.ok) throw Error(key)
  return decode(await response.arrayBuffer())
}

// Les deux cartes utilisent la même URL pour les rues. Seule la carte vélo demande les pistes.
export function createRenderer(redraw, report, cycling) {
  const tiles = new Map()
  const squares = new Map()
  let previousZoom
  const failures = new Set()
  function load(key) {
    if (tiles.has(key)) {
      const tile = tiles.get(key)
      tiles.delete(key)
      tiles.set(key, tile)
      return tile
    }
    if (failures.has(key)) return
    tiles.set(key, null)
    const layers = [fetchTile(versions.streetVersion, key)]
    if (cycling) layers.push(fetchTile(versions.cyclingVersion, key))
    Promise.all(layers)
      .then(([background, tracks]) => {
        tiles.set(key, Object.assign(background, tracks))
        if (tiles.size > 32) tiles.delete(tiles.keys().next().value)
        redraw()
      })
      .catch(() => {
        failures.add(key)
        tiles.delete(key)
        report('No se pudo cargar una parte del mapa. Toca para reintentar.')
      })
  }
  function retry() {
    failures.clear()
    report('')
    redraw()
  }
  window.addEventListener('online', retry)
  document.getElementById("tile-error").addEventListener("click", retry)

  // Pendant un geste, étirer les carrés existants avant de recalculer le détail.
  return function render(context, view, width, height, density, moving) {
    if (!moving || previousZoom === undefined || Math.abs(previousZoom - view.zoom) > 0.8)
      previousZoom = view.zoom
    const zoom = previousZoom
    const gridZoom = Math.floor(zoom) + 1
    const sourceZoom = Math.min(gridZoom - 1, 14)
    const subdivisions = 2 ** (gridZoom - sourceZoom)
    const side = 512 * 2 ** (zoom - gridZoom)
    const scale = 512 * 2 ** view.zoom
    const originX = view.x * scale - width / 2, originY = view.y * scale - height / 2
    const size = scale / 2 ** gridZoom
    const visible = []
    const started = performance.now()
    const cx = view.x*scale, cy = view.y*scale
    const margin = size*(Math.abs(view.c)+Math.abs(view.s))/2
    for (let col = Math.floor((cx-view.boundsWidth/2)/size); col < (cx+view.boundsWidth/2)/size; col++) {
      for (let row = Math.floor((cy-view.boundsHeight/2)/size); row < (cy+view.boundsHeight/2)/size; row++) {
        const dx = (col+0.5)*size-cx, dy = (row+0.5)*size-cy
        if (Math.abs(dx*view.c-dy*view.s)>width/2+margin ||
            Math.abs(dx*view.s+dy*view.c)>height/2+margin) continue
        const column = Math.floor(col/subdivisions), line = Math.floor(row/subdivisions)
        const count = 2 ** sourceZoom
        if ((column+1)/count <= view.nw.x || column/count >= view.se.x ||
            (line+1)/count <= view.nw.y || line/count >= view.se.y) continue
        const key = [sourceZoom, column, line].join('/')
        const distance = Math.abs((col+0.5)*size-originX-width/2) + Math.abs((row+0.5)*size-originY-height/2)
        visible.push({ key, col, row, distance, column, line, count })
      }
    }
    visible.sort((a,b) => a.distance-b.distance)
    let painted = false
    const ready = []
    const sources = new Map()
    const factor = side * subdivisions / 4096
    for (const {key, col, row, column, line, count} of visible) {
      const id = [zoom, density, col, row].join('/')
      let square = squares.get(id)
      if (!square) {
        const tile = load(key)
        if (!tile) continue
        if (performance.now()-started > (moving ? 6 : 16) && painted) {
          redraw()
          continue
        }
        const image = rasterize(tile, zoom, side, density, subdivisions, col%subdivisions, row%subdivisions)
        square = { image, col, row, gridZoom, names: layoutLabels(context,tile,factor) }
        painted = true
      }
      squares.delete(id)
      squares.set(id, square)
      ready.push(square)
      sources.set(key, { names: square.names, column, line, count, factor })
    }
    function draw(square) {
      const span = scale / 2 ** square.gridZoom
      const left = Math.round((span*square.col-originX)*density)
      const top = Math.round((span*square.row-originY)*density)
      const right = Math.round((span*(square.col+1)-originX)*density)
      const bottom = Math.round((span*(square.row+1)-originY)*density)
      context.drawImage(square.image,left/density,top/density,(right-left)/density,(bottom-top)/density)
    }
    context.fillStyle = colors.land
    context.fillRect((width-view.boundsWidth)/2,(height-view.boundsHeight)/2,view.boundsWidth,view.boundsHeight)
    if (ready.length < visible.length) {
      for (const square of squares.values()) if (!ready.includes(square)) draw(square)
    }
    for (const square of ready) draw(square)
    labels(context,sources,view,width,height,scale)
    while (squares.size > Math.max(16,visible.length+4)) {
      const oldest = squares.keys().next().value
      squares.get(oldest).image.width = 0
      squares.delete(oldest)
    }
  }
}
