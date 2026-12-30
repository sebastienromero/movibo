// Prépare un fond commun et quatre couches indépendantes avant le démarrage de Vite.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { AREA, tilesOf, simplify, write, downloadStreets } from './streets.mjs'

const streets = 'data-source/streets'
const output = 'static/map-tiles'
const levels = [9, 10, 11, 12, 13, 14]
const keys = levels.flatMap(level => tilesOf(AREA, level).map(tile => tile.join('/')))
if (process.argv.includes('--refresh') || keys.some(key => !existsSync(streets + '/' + key + '.json'))) {
  await downloadStreets()
}

// Chaque jeu de données possède sa propre version pour réutiliser les rues entre les cartes.
function version(bytes) {
  return createHash('sha256').update(bytes).digest('hex').slice(0, 12)
}

function save(directory, key, bytes) {
  const file = directory + '/' + key
  if (existsSync(file)) return
  mkdirSync(file.slice(0, file.lastIndexOf('/')), { recursive: true })
  writeFileSync(file, bytes)
}

const streetTiles = keys.map(key => readFileSync(streets + '/' + key + '.json'))
const streetVersion = version(Buffer.concat(streetTiles))
keys.forEach((key, index) => save(output + '/' + streetVersion, key + '.bin', streetTiles[index]))
const source = readFileSync('public/data/Ciclorruta.geojson')
const cyclingVersion = version(Buffer.concat([Buffer.from('pistes-1'), source]))
const directory = output + '/' + cyclingVersion

// Projection de Mercator, identique à celle des rues. La carte utilise le nord en haut.
function project([longitude, latitude]) {
  if (!(longitude >= AREA.west && longitude <= AREA.east && latitude >= AREA.south && latitude <= AREA.north))
    throw Error('Coordonnées hors zone : ' + [longitude, latitude])
  return [(longitude + 180) / 360, (1 - Math.asinh(Math.tan(latitude * Math.PI / 180)) / Math.PI) / 2]
}

function prepareCycling() {
  if (keys.every(key => existsSync(directory + '/' + key + '.bin'))) return
  const polygons = JSON.parse(source).features.flatMap(({ geometry }) => {
    const parts = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
    return parts.map(part => part.map(ring => ring.map(project)))
  })

  for (const level of levels) {
    const grid = 2 ** level
    // Au niveau le plus fin, une unité représente environ 4 cm. On conserve tous les sommets.
    const extent = level === 14 ? 65536 : 4096
    const margin = extent / 128
    const groups = new Map()
    for (const polygon of polygons) {
      const rings = polygon.map(ring => {
        const points = ring.flatMap(point => point.map(value => Math.round(value * grid * extent)))
        return level === 14 ? points : simplify(points, 2)
      })
      const eastings = rings[0].filter((_, index) => index % 2 === 0)
      const northings = rings[0].filter((_, index) => index % 2 === 1)
      const first = values => Math.floor((Math.min(...values) - margin) / extent)
      const last = values => Math.floor((Math.max(...values) + margin) / extent)
      // Dupliquer aux bords évite de créer des traits de coupe à travers les pistes.
      for (let column = first(eastings); column <= last(eastings); column++) {
        for (let row = first(northings); row <= last(northings); row++) {
          const key = [level, column, row].join('/')
          if (!groups.has(key)) groups.set(key, [])
          const lines = rings.map(ring => ring.map((value, index) => value - (index % 2 ? row : column) * extent))
          groups.get(key).push({ lines })
        }
      }
    }
    for (const [zoom, column, row] of tilesOf(AREA, level)) {
      const key = [zoom, column, row].join('/')
      const tracks = write({ cycling: groups.get(key) ?? [] })
      save(directory, key + '.bin', tracks)
    }
  }
}
prepareCycling()

// La carte affiche les points à tous les zooms. Les libellés et services ne sont utiles
// qu'au zoom de proximité ou au toucher. Ils ont donc leurs propres tuiles plus fines.
const stops = readFileSync('public/data/sitp-stops.geojson')
const stopVersion = version(Buffer.concat([Buffer.from('sitp-1'), stops]))
const points = new Map()
const details = new Map()
function append(groups, key, item) {
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(item)
}
for (const {geometry, properties} of JSON.parse(stops).features) {
  const [longitude, latitude] = geometry.coordinates
  const projected = project(geometry.coordinates)
  const key = zoom => projected.map(value => Math.floor(value * 2 ** zoom)).join('/')
  // Deux entiers sur 16 bits suffisent pour les cinq décimales de la source SITP.
  const east = Math.round(longitude * 100000) + 7440000
  const north = Math.round(latitude * 100000) - 434000
  if ((east-7440000)/100000 !== longitude || (north+434000)/100000 !== latitude)
    throw Error('Précision insuffisante pour ' + properties.id)
  append(points, key(12), [east, north])
  append(details, key(14), [longitude, latitude, properties.id, properties.name, properties.services])
}
const folder = output + '/' + stopVersion
for (const [key, records] of points) {
  const bytes = Buffer.alloc(records.length * 4)
  records.forEach(([east, north], index) => {
    bytes.writeUInt16LE(east, index * 4)
    bytes.writeUInt16LE(north, index * 4 + 2)
  })
  save(folder, '12/' + key + '.bin', bytes)
}
for (const [key, records] of details) save(folder, '14/' + key + '.json', JSON.stringify(records))

// Les cellules vides ne nécessitent aucun téléchargement.
writeFileSync('data-source/map-versions.json', JSON.stringify({ streetVersion, cyclingVersion }))
writeFileSync('data-source/sitp-index.json', JSON.stringify({
  stopVersion, points: [...points.keys()], details: [...details.keys()]
}))
console.log(keys.length, 'tuiles de rues,', points.size, 'zones SITP et', details.size, 'zones détaillées')

// TransMilenio : une case par secteur visible, un fichier par service choisi.
function prepareTransmilenio() {
  const read = file => JSON.parse(readFileSync('public/data/' + file))
  const stations = read('Estaciones_Troncales_de_TRANSMILENIO.geojson').features
  const tracks = read('Trazados_Troncales_de_TRANSMILENIO.geojson').features
  const services = read('servicios-por-estacion.json')
  const routes = read('routes-data.json')
  const cells = new Map()
  const grid = 4096
  // Coordonnées projetées au centimètre près, sans recalcul côté téléphone.
  const point = pair => project(pair).map(v => Math.round(v * 2 ** 32))
  const index = value => Math.floor(value / (2 ** 32 / grid))
  function cell(x,y) {
    const key = x + '/' + y
    if (!cells.has(key)) cells.set(key, { stations: [], lines: {} })
    return cells.get(key)
  }
  for (const { properties, geometry } of stations) {
    const { cod_nodo, nom_est, ub_est, id_trazado } = properties
    const [x,y] = point(geometry.coordinates)
    cell(index(x),index(y)).stations.push({ x,y,cod_nodo,nom_est,ub_est,id_trazado,services:services[cod_nodo] })
  }
  // Inclure les segments traversant une frontière dans les deux cases.
  for (const { properties, geometry } of tracks) {
    const parts = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates
    for (const line of parts) {
      let [x,y] = point(line[0])
      for (let i=1; i<line.length; i++) {
        const [u,v] = point(line[i])
        for (let col=index(Math.min(x,u)); col<=index(Math.max(x,u)); col++) {
          for (let row=index(Math.min(y,v)); row<=index(Math.max(y,v)); row++) {
            const lines = cell(col,row).lines
            const paths = lines[properties.id_trazado] ??= []
            const last = paths.at(-1)
            if (last && last.at(-2) === x && last.at(-1) === y) last.push(u,v)
            else paths.push([x,y,u,v])
          }
        }
        x=u
        y=v
      }
    }
  }
  const network = version(JSON.stringify([...cells]))
  for (const [key,data] of cells) save(output + '/' + network,key + '.json',JSON.stringify(data))
  const paths = {}
  for (const [code,route] of Object.entries(routes)) {
    const data = JSON.stringify({ stations:route.stationCodes.map(Number), path:route.geometry.coordinates.flatMap(point) })
    paths[code] = version(data)
    save(output + '/routes',paths[code] + '.json',data)
  }
  writeFileSync('data-source/transmilenio.json', JSON.stringify({ network, cells:[...cells.keys()], paths }))
}
prepareTransmilenio()

// Rate Your Track : lire les données locales sans exécuter le fichier JavaScript.
function prepareRatingTracks() {
  const source = readFileSync('public/data/bici-segments.js','utf8')
  const { features } = JSON.parse(source.replace(/^\s*const pistesLineStrings\s*=\s*/, '').replace(/;\s*$/, ''))
  const cells = new Map()
  const unit = 2 ** 32
  for (const { id, geometry } of features) {
    if (!Number.isInteger(id) || geometry.type !== 'LineString') throw Error('Segment incorrect : ' + id)
    const points = geometry.coordinates.flatMap(pair => project(pair).map(v => Math.round(v*unit)))
    // Garder chaque segment entier aux frontières. Le niveau détaillé conserve tous ses points.
    for (const level of [12,14]) {
      const side = unit / 2 ** level
      const line = level === 12 ? simplify(points,256) : points
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity
      for (let i=0; i<line.length; i+=2) {
        const column = Math.floor(line[i]/side), row = Math.floor(line[i+1]/side)
        left = Math.min(left,column)
        right = Math.max(right,column)
        top = Math.min(top,row)
        bottom = Math.max(bottom,row)
      }
      for (let column=left; column<=right; column++) {
        for (let row=top; row<=bottom; row++) {
          const key = [level,column,row].join('/')
          if (!cells.has(key)) cells.set(key,[])
          // En vue d’ensemble, 16 bits par coordonnée locale suffisent (environ 60 cm).
          const coords = level === 12 ? line.map((v,i) =>
            Math.round((v - (i%2 ? row : column)*side)/64)) : line
          cells.get(key).push(id,line.length/2,...coords)
        }
      }
    }
  }
  // Un identifiant, un nombre de sommets et les paires de coordonnées pour chaque tracé.
  const trackVersion = version('bici-2'+source)
  for (const [key,values] of cells) {
    const Type = key.startsWith('12/') ? Int16Array : Int32Array
    const packed = Type.from(values)
    if (packed.some((v,i) => v !== values[i])) throw Error('Valeur hors limites : '+key)
    save(output+'/'+trackVersion,key+'.bin',Buffer.from(packed.buffer))
  }
  // Seuls les identifiants historiques différents de l’identifiant géographique sont nécessaires.
  const allowed = new Set(JSON.parse(readFileSync('server/bici/ids.json')))
  const aliases = {}
  for (const {id,properties} of features) {
    if (allowed.has(String(id))) continue
    const code = String(properties.CicCodigo)
    if (!allowed.has(code)) throw Error('Identifiant de notation absent : '+id)
    aliases[id] = code
  }
  writeFileSync('data-source/bici-index.json',JSON.stringify({ trackVersion,keys:[...cells.keys()],aliases }))
}
prepareRatingTracks()
