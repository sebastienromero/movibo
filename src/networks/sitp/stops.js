// Couche SITP. Les points sont dessinés sur le fond local sans créer un élément HTML par arrêt.
import index from '../../../data-source/sitp-index.json'
import * as style from './config.js'

// Retrouver les cases qui touchent l'écran, avec une marge pour les points en bordure.
function visibleCells(view, width, height, level, available) {
  const grid = 2 ** level
  const unit = grid / (512 * 2 ** view.zoom)
  const halfWidth = (view.boundsWidth / 2 + 17) * unit
  const halfHeight = (view.boundsHeight / 2 + 17) * unit
  const keys = []
  for (let column = Math.floor(view.x * grid - halfWidth); column <= view.x * grid + halfWidth; column++) {
    for (let row = Math.floor(view.y * grid - halfHeight); row <= view.y * grid + halfHeight; row++) {
      const key = column + '/' + row
      if (!available.has(key)) continue
      const dx = (column+0.5-view.x*grid)/unit, dy = (row+0.5-view.y*grid)/unit
      const margin = (Math.abs(view.c)+Math.abs(view.s))/(2*unit)+12
      if (Math.abs(dx*view.c-dy*view.s)<=width/2+margin &&
          Math.abs(dx*view.s+dy*view.c)<=height/2+margin) keys.push(key)
    }
  }
  return keys
}

// Un seul dessin de cercle par taille. Les mouvements recopient cette petite image.
function marker(radius, density) {
  const icon = document.createElement('canvas')
  const size = Math.ceil((radius + 2) * density) * 2
  icon.width = icon.height = size
  const context = icon.getContext('2d')
  context.arc(size/2, size/2, (radius + 0.75) * density, 0, 2 * Math.PI)
  context.fillStyle = 'white'
  context.fill()
  context.lineWidth = 1.5 * density
  context.strokeStyle = style.sitpColor
  context.stroke()
  return icon
}

// Conserver la largeur maximale et le halo des noms, sans masquer les points voisins.
function drawNames(context, visible, names) {
  const size = style.stopLabelTextSize
  context.save()
  context.font = size + 'px system-ui'
  context.textAlign = 'center'
  context.textBaseline = 'top'
  context.fillStyle = style.stopLabelColor
  context.strokeStyle = 'white'
  context.lineWidth = 2 * style.stopLabelHaloWidth
  const occupied = []
  for (const { point, x, y } of visible) {
    const name = names.get(point.key)
    if (!name) continue
    const lines = []
    for (const word of name.split(' ')) {
      const last = lines.length - 1
      const next = lines[last] + ' ' + word
      if (last < 0 || context.measureText(next).width > style.stopLabelMaxWidth * size) lines.push(word)
      else lines[last] = next
    }
    const top = y + style.stopLabelOffset[1] * size
    const bottom = top + lines.length * (size + 2)
    const half = Math.max(...lines.map(line => context.measureText(line).width)) / 2 + 3
    if (occupied.some(box => top < box.bottom && bottom > box.top && Math.abs(x-box.x) < half+box.half)) continue
    if (visible.some(other => other.y > top-8 && other.y < bottom+8 && Math.abs(other.x-x) < half+8)) continue
    occupied.push({ x, top, bottom, half })
    lines.forEach((line, row) => {
      context.strokeText(line, x, top + row*(size+2))
      context.fillText(line, x, top + row*(size+2))
    })
  }
  context.restore()
}

export function createStops({ root, canvas, project, redraw, report }) {
  const pointKeys = new Set(index.points)
  const detailKeys = new Set(index.details)
  const cache = new Map()
  const pending = new Set()
  const failed = new Set()
  const prefix = '/map-tiles/' + index.stopVersion + '/'
  const popup = document.createElement('section')
  popup.className = 'stop-popup'
  popup.setAttribute('aria-live', 'polite')
  popup.style.setProperty('--sitp', style.sitpColor)
  popup.hidden = true
  root.append(popup)
  let visible = [], selected, icon, previousRadius, previousDensity

  // Une requête par zone. Éviter toute boucle de chargement en cas de coupure.
  function load(path, parse) {
    if (cache.has(path)) {
      const records = cache.get(path)
      cache.delete(path)
      cache.set(path, records)
      return records
    }
    if (pending.has(path) || failed.has(path)) return []
    pending.add(path)
    fetch(prefix + path, { cache: 'force-cache' }).then(response => {
      if (!response.ok) throw Error(path)
      return parse(response)
    }).then(records => {
      cache.set(path, records)
      if (cache.size > 48) cache.delete(cache.keys().next().value)
      redraw()
    }).catch(() => {
      failed.add(path)
      report('No se pudieron cargar los paraderos. Toca para reintentar.')
    }).finally(() => pending.delete(path))
    return []
  }
  function retry() {
    failed.clear()
    redraw()
  }
  root.querySelector('#tile-error').addEventListener('click', retry)
  window.addEventListener('online', retry)

  // Les coordonnées conservent les cinq décimales de la source. Une position peut avoir deux fiches.
  async function readPoints(response) {
    const data = new DataView(await response.arrayBuffer())
    const points = []
    for (let offset = 0; offset < data.byteLength; offset += 4) {
      const longitude = (data.getUint16(offset, true) - 7440000) / 100000
      const latitude = (data.getUint16(offset+2, true) + 434000) / 100000
      const point = project(latitude, longitude)
      point.key = longitude + ',' + latitude
      point.cell = Math.floor(point.x * 16384) + '/' + Math.floor(point.y * 16384)
      points.push(point)
    }
    return points
  }
  function details(cell) {
    return load('14/' + cell + '.json', response => response.json())
  }

  function close() {
    selected = null
    popup.hidden = true
  }
  // Construire les badges au toucher et garder la liste défilante pendant le déplacement.
  function showPopup(view, width, height, scale) {
    const dx = (selected.x-view.x)*scale, dy = (selected.y-view.y)*scale
    const x = width/2 + dx*view.c-dy*view.s
    const y = height/2 + dx*view.s+dy*view.c
    if (x < 0 || y < 0 || x > width || y > height) return close()
    if (popup.hidden) {
      const records = details(selected.cell).filter(([lon, lat]) => lon + ',' + lat === selected.key)
      if (!records.length) return
      const button = document.createElement('button')
      button.textContent = '×'
      button.setAttribute('aria-label', 'Cerrar')
      button.onclick = close
      popup.replaceChildren(button)
      for (const [, , id, name, services] of records) {
        const title = document.createElement('strong')
        title.textContent = name
        title.dataset.stop = id
        const badges = document.createElement('div')
        for (const service of services.split(',')) {
          const badge = document.createElement('span')
          badge.textContent = service
          badges.append(badge)
        }
        popup.append(title, 'Arrêt de :', badges)
      }
      popup.hidden = false
      popup.scrollTop = 0
    }
    const left = Math.max(8, Math.min(width-popup.offsetWidth-8, x-popup.offsetWidth/2))
    const top = y > popup.offsetHeight+20 ? y-popup.offsetHeight-12 : y+12
    popup.style.left = left + 'px'
    popup.style.top = Math.min(height-popup.offsetHeight-26,top) + 'px'
  }

  // Garder le point le plus proche du doigt en zone dense, sans regrouper les arrêts.
  function nearest(x,y,limit) {
    let result
    let best = limit * limit
    for (const hit of visible) {
      const distance = (hit.x-x)**2 + (hit.y-y)**2
      if (distance < best) { best = distance; result = hit.point }
    }
    return result
  }
  function select(x,y) {
    close()
    selected = nearest(x,y,16)
    redraw()
  }
  canvas.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' && !event.buttons)
      canvas.style.cursor = nearest(event.clientX,event.clientY,9) ? 'pointer' : ''
  })

  function draw(context, view, width, height, density, moving) {
    const scale = 512 * 2 ** view.zoom
    const progress = (view.zoom-style.stopRadiusMinZoom)/(style.stopRadiusMaxZoom-style.stopRadiusMinZoom)
    const radius = style.stopRadiusAtMinZoom + Math.max(0, Math.min(progress, 1)) *
      (style.stopRadiusAtMaxZoom-style.stopRadiusAtMinZoom)
    if (radius !== previousRadius || density !== previousDensity) {
      icon = marker(radius,density)
      previousDensity = density
      previousRadius = radius
    }
    const side = icon.width/density
    visible = []
    for (const key of visibleCells(view,width,height,12,pointKeys)) {
      for (const point of load('12/' + key + '.bin', readPoints)) {
        const dx = (point.x-view.x)*scale, dy = (point.y-view.y)*scale
        const x = width/2 + dx*view.c-dy*view.s
        const y = height/2 + dx*view.s+dy*view.c
        if (x < -side || x > width+side || y < -side || y > height+side) continue
        context.drawImage(icon,x-side/2,y-side/2,side,side)
        visible.push({ point, x, y })
      }
    }
    if (view.zoom >= style.stopLabelMinZoom && !moving) {
      const names = new Map()
      for (const cell of visibleCells(view,width,height,14,detailKeys)) {
        for (const [lon,lat,,name] of details(cell)) names.set(lon + ',' + lat, name)
      }
      drawNames(context, visible, names)
    }
    if (selected) showPopup(view,width,height,scale)
  }
  return { draw, select, close }
}
