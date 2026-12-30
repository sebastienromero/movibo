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
      <button id="compass" hidden aria-label="Orientar al norte"><span>↑</span></button>
      <button id="locate" aria-label="Seguir mi ubicación" aria-pressed="false">◎</button>
    </div>
    <div class="credits"><span id="sources"><a href="https://openfreemap.org/">OpenFreeMap</a> <a href="https://openmaptiles.org/">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a></span><button aria-controls="sources" aria-label="Fuentes del mapa" aria-expanded="true">ⓘ</button></div>
    <button id="tile-error" hidden></button><div id="gps-status" role="status"></div>`
  const canvas = root.querySelector('canvas')
  const context = canvas.getContext('2d')
  const compass = root.querySelector('#compass')
  const sources = root.querySelector('#sources')
  const info = root.querySelector('.credits button')
  function credits(open) {
    clearTimeout(timer)
    sources.hidden = !open
    info.setAttribute('aria-expanded', String(open))
  }
  const timer = setTimeout(() => {
    if (!sources.matches(':focus-within')) credits(false)
  }, 5000)
  info.onclick = () => credits(sources.hidden)
  function collapse() { if (!sources.hidden) credits(false) }
  canvas.addEventListener('pointerdown', collapse)
  root.querySelector('.controls').addEventListener('click', collapse)
  const initial = { ...project(4.6486, -74.0721), zoom: 11.5 }
  const view = { ...initial, angle: 0, nw: project(4.94, -74.4), se: project(4.34, -73.92) }
  const scale = () => 512 * 2 ** view.zoom
  const warning = root.querySelector('#tile-error')
  const report = message => {
    warning.hidden = !message
    warning.textContent = message
  }
  // Décaler le point touché au-dessus de la fiche sans changer le zoom ni le cap.
  const panUp = pixels => transform(center(), { x: width/2, y: height/2-pixels }, 0)
  const overlay = createOverlay?.({ root, canvas, project, redraw, report, panUp })
  const render = createRenderer(redraw, report, !overlay)
  let width, height, density, pending = false, moving = false
  let position, watch = null, tracking = false, follow = false
  const gps = root.querySelector('#locate')
  const status = root.querySelector('#gps-status')

  // Limiter la carte au secteur couvert, même après un changement de taille.
  function clamp() {
    view.c = Math.cos(view.angle)
    view.s = Math.sin(view.angle)
    const c = Math.abs(view.c), s = Math.abs(view.s)
    view.boundsWidth = width*c + height*s
    view.boundsHeight = width*s + height*c
    const minimum = Math.log2(Math.min(width/(view.se.x-view.nw.x),height/(view.se.y-view.nw.y))/512)
    view.zoom = Math.min(18,Math.max(9,minimum,view.zoom))
    const halfWidth = Math.min(view.boundsWidth/scale(),view.se.x-view.nw.x)/2
    const halfHeight = Math.min(view.boundsHeight/scale(),view.se.y-view.nw.y)/2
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
      context.save()
      context.translate(width/2,height/2)
      context.rotate(view.angle)
      context.translate(-width/2,-height/2)
      render(context,view,width,height,density,moving)
      context.restore()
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
    context.translate(width/2,height/2)
    context.rotate(view.angle)
    context.translate((position.x-view.x)*scale(),(position.y-view.y)*scale())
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
  function offset(point) {
    const x = point.x-width/2, y = point.y-height/2
    return { x: (x*view.c+y*view.s)/scale(), y: (y*view.c-x*view.s)/scale() }
  }
  function orient(angle) {
    view.angle = angle
    compass.hidden = !angle
    compass.firstElementChild.style.transform = 'rotate(' + angle + 'rad)'
  }
  function transform(from, to, change, turn = 0) {
    follow = false
    const before = offset(from)
    const x = view.x, y = view.y
    if (turn) orient(view.angle + turn)
    view.zoom += change
    clamp()
    const after = offset(to)
    view.x = x + before.x - after.x
    view.y = y + before.y - after.y
    clamp()
    redraw()
  }
  const center = () => ({ x: width/2, y: height/2 })
  function zoom(change, anchor = center()) { transform(anchor,anchor,change) }
  root.querySelector('#zoom-in').onclick = () => zoom(1)
  root.querySelector('#zoom-out').onclick = () => zoom(-1)
  compass.onclick = () => {
    orient(0)
    canvas.focus()
    clamp()
    redraw()
  }
  canvas.onkeydown = event => {
    if (event.key === 'Escape') overlay?.close()
    const delta = { ArrowLeft: [60,0], ArrowRight: [-60,0], ArrowUp: [0,60], ArrowDown: [0,-60] }[event.key]
    if (delta) transform(center(),{ x: width/2+delta[0], y: height/2+delta[1] },0)
    else if (['+','=','-'].includes(event.key)) zoom(event.key === '-' ? -1 : 1)
    else return
    collapse()
    event.preventDefault()
  }

  // Les pointeurs unifient les gestes tactiles et la souris.
  const pointers = new Map()
  let lastTap, tap, wheelTimer
  function gesture() {
    const [first,second] = pointers.values()
    if (!second) return first
    return { x: (first.x+second.x)/2, y: (first.y+second.y)/2,
      angle: Math.atan2(second.y-first.y,second.x-first.x),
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
    transform(before,after,before.span ? Math.log2(after.span/before.span) : 0, before.span ? after.angle-before.angle : 0)
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = event => {
    if (!pointers.delete(event.pointerId) || pointers.size) return
    const angle = Math.atan2(Math.sin(view.angle),Math.cos(view.angle))
    if (view.angle && Math.abs(angle) < 0.05) {
      orient(0)
      clamp()
    }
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
    collapse()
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
