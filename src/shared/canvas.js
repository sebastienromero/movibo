// Moteur commun aux deux cartes locales : navigation, canevas et GPS.
import './canvas.css'
import { createRenderer } from './tiles.js'

// Projection normalisée identique à celle du script de préparation.
function project(latitude, longitude) {
  return {
    x: (longitude + 180) / 360,
    y: (1 - Math.asinh(Math.tan(latitude * Math.PI / 180)) / Math.PI) / 2
  }
}

export function startMap(label, createOverlay) {
  const root = document.getElementById('map')
  root.classList.add('local-map')
  root.innerHTML = `<canvas tabindex="0" aria-label="${label}. Usa las flechas y las teclas + y −."></canvas>
    <div class="controls">
      <button id="zoom-in" aria-label="Acercar">+</button>
      <button id="zoom-out" aria-label="Alejar">−</button>
      <button id="reset" aria-label="Volver a la vista inicial" title="Vista inicial">⌂</button>
      <button id="locate" aria-label="Seguir mi ubicación" aria-pressed="false">◎</button>
    </div>
    <div class="credits"><a href="https://openfreemap.org/">OpenFreeMap</a> <a href="https://openmaptiles.org/">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a></div>
    <button id="tile-error" hidden></button><div id="gps-status" role="status"></div>`
  const canvas = root.querySelector('canvas')
  const context = canvas.getContext('2d')
  const initial = { ...project(4.6486, -74.0721), zoom: 11.5 }
  const view = { ...initial, nw: project(4.94, -74.4), se: project(4.34, -73.92) }
  const scale = () => 512 * 2 ** view.zoom
  const warning = root.querySelector('#tile-error')
  const report = message => {
    warning.hidden = !message
    warning.textContent = message
  }
  const overlay = createOverlay?.({ root, canvas, project, redraw, report })
  const render = createRenderer(redraw, report, !overlay)
  let width, height, density, pending = false, moving = false
  let position, watch = null, tracking = false, follow = false
  const gps = root.querySelector('#locate')
  const status = root.querySelector('#gps-status')

  // Limiter la carte au secteur couvert, même après un changement de taille.
  function clamp() {
    const minimum = Math.log2(Math.min(width/(view.se.x-view.nw.x),height/(view.se.y-view.nw.y))/512)
    view.zoom = Math.min(18,Math.max(9,minimum,view.zoom))
    const halfWidth = Math.min(width/scale(),view.se.x-view.nw.x)/2
    const halfHeight = Math.min(height/scale(),view.se.y-view.nw.y)/2
    view.x = Math.max(view.nw.x+halfWidth, Math.min(view.se.x-halfWidth, view.x))
    view.y = Math.max(view.nw.y+halfHeight, Math.min(view.se.y-halfHeight, view.y))
  }

  // Une seule image par rafraîchissement, aucun calcul en continu au repos.
  function redraw() {
    if (pending || document.hidden) return
    pending = true
    requestAnimationFrame(() => {
      pending = false
      if (!width || !height || document.hidden) return
      render(context,view,width,height,density,moving)
      overlay?.draw(context, view, width, height, density, moving)
      if (position) drawLocation()
    })
  }
  function resize() {
    width = root.clientWidth
    height = root.clientHeight
    density = Math.min(devicePixelRatio, 2, Math.sqrt(4000000/(width*height)))
    canvas.width = Math.round(width*density)
    canvas.height = Math.round(height*density)
    context.scale(density,density)
    clamp()
    redraw()
  }

  // Position et précision du GPS, avec indication du cap lorsqu'il est fourni.
  function drawLocation() {
    context.save()
    context.translate(width/2+(position.x-view.x)*scale(),height/2+(position.y-view.y)*scale())
    const accuracy = position.accuracy*scale()/39940000
    context.fillStyle = '#1671d92e'
    context.beginPath()
    context.arc(0,0,Math.min(accuracy,250),0,2*Math.PI)
    context.fill()
    context.fillStyle = '#1671d9'
    context.strokeStyle = '#fff'
    context.lineWidth = 3
    if (Number.isFinite(position.heading)) {
      context.rotate(position.heading*Math.PI/180)
      context.beginPath()
      context.moveTo(0,-22)
      context.lineTo(7,-9)
      context.lineTo(-7,-9)
      context.closePath()
      context.stroke()
      context.fill()
    }
    context.beginPath()
    context.arc(0,0,8,0,2*Math.PI)
    context.fill()
    context.stroke()
    context.restore()
  }
  function pauseGPS() {
    if (watch !== null) navigator.geolocation.clearWatch(watch)
    watch = null
  }
  function stopGPS(message = '') {
    pauseGPS()
    gps.setAttribute('aria-pressed','false')
    tracking = follow = false
    position = null
    status.textContent = message
    redraw()
  }
  function startGPS() {
    if (!navigator.geolocation) return stopGPS('La ubicación requiere HTTPS y permiso del navegador.')
    tracking = follow = true
    gps.setAttribute('aria-pressed','true')
    status.textContent = 'Buscando tu ubicación…'
    watch = navigator.geolocation.watchPosition(({coords}) => {
      if (!tracking || document.hidden) return
      const point = project(coords.latitude, coords.longitude)
      if (point.x < view.nw.x || point.x > view.se.x || point.y < view.nw.y || point.y > view.se.y)
        return stopGPS('Tu ubicación está fuera del mapa de Bogotá.')
      if (follow) {
        Object.assign(view, point)
        if (!position) view.zoom = Math.max(view.zoom,15)
        clamp()
      }
      position = { ...point, accuracy: coords.accuracy, heading: coords.heading }
      status.textContent = ''
      redraw()
    }, error => stopGPS(error.code === 1 ? 'Permite el acceso a tu ubicación.' : 'No se pudo obtener tu ubicación.'),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 5000 })
  }
  gps.onclick = () => {
    if (tracking && follow) return stopGPS()
    pauseGPS()
    startGPS()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGPS()
    else {
      if (tracking && watch === null) startGPS()
      redraw()
    }
  })
  window.addEventListener('pagehide',pauseGPS)
  window.addEventListener('pageshow', () => {
    if (tracking && watch === null && !document.hidden) startGPS()
  })

  // Conserver sous les doigts le même point de la carte pendant un pincement.
  function transform(from, to, change) {
    follow = false
    const previous = scale()
    view.zoom += change
    const centerX = view.x, centerY = view.y
    clamp()
    view.x = centerX + (from.x-width/2)/previous - (to.x-width/2)/scale()
    view.y = centerY + (from.y-height/2)/previous - (to.y-height/2)/scale()
    clamp()
    redraw()
  }
  const center = () => ({ x: width/2, y: height/2 })
  function zoom(change, anchor = center()) { transform(anchor,anchor,change) }
  root.querySelector('#zoom-in').onclick = () => zoom(1)
  root.querySelector('#zoom-out').onclick = () => zoom(-1)
  root.querySelector('#reset').onclick = () => {
    follow = false
    Object.assign(view,initial)
    clamp()
    redraw()
  }
  canvas.onkeydown = event => {
    if (event.key === 'Escape') overlay?.close()
    const delta = { ArrowLeft: [60,0], ArrowRight: [-60,0], ArrowUp: [0,60], ArrowDown: [0,-60] }[event.key]
    if (delta) transform(center(),{ x: width/2+delta[0], y: height/2+delta[1] },0)
    else if (['+','=','-'].includes(event.key)) zoom(event.key === '-' ? -1 : 1)
    else return
    event.preventDefault()
  }

  // Les pointeurs unifient les gestes tactiles et la souris.
  const pointers = new Map()
  let lastTap, tap, wheelTimer
  function gesture() {
    const [first,second] = pointers.values()
    if (!second) return first
    return { x: (first.x+second.x)/2, y: (first.y+second.y)/2,
      span: Math.max(12,Math.hypot(first.x-second.x,first.y-second.y)) }
  }
  canvas.onpointerdown = event => {
    if (event.button || pointers.size >= 2) return
    canvas.setPointerCapture(event.pointerId)
    const point = { x: event.clientX, y: event.clientY }
    pointers.set(event.pointerId,point)
    tap = pointers.size === 1 ? { ...point, time: performance.now() } : null
    moving = true
  }
  canvas.onpointermove = event => {
    if (!pointers.has(event.pointerId)) return
    const before = gesture()
    pointers.set(event.pointerId,{ x: event.clientX, y: event.clientY })
    const after = gesture()
    if (tap && Math.hypot(after.x-tap.x,after.y-tap.y)>6) tap = null
    transform(before,after,before.span ? Math.log2(after.span/before.span) : 0)
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = event => {
    if (!pointers.delete(event.pointerId) || pointers.size) return
    moving = false
    if (event.type === 'pointerup' && tap && performance.now()-tap.time < 350) {
      if (lastTap && tap.time-lastTap.time < 350 && Math.hypot(lastTap.x-tap.x,lastTap.y-tap.y)<35) {
        overlay?.close()
        zoom(1,tap)
        lastTap = null
      } else {
        lastTap = tap
        overlay?.select(tap.x, tap.y)
      }
    } else lastTap = null
    redraw()
  }
  canvas.addEventListener('wheel', event => {
    event.preventDefault()
    moving = true
    const delta = event.deltaY * (event.deltaMode ? 30 : 1)
    zoom(-Math.max(-0.5,Math.min(0.5,delta/(event.ctrlKey ? 100 : 400))),{ x:event.clientX, y:event.clientY })
    clearTimeout(wheelTimer)
    wheelTimer = setTimeout(() => { moving = pointers.size > 0; redraw() },140)
  }, { passive: false })
  resize()
  new ResizeObserver(() => {
    if (root.clientWidth !== width || root.clientHeight !== height) resize()
  }).observe(root)
}
