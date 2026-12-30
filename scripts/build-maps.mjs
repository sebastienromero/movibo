// Prépare un fond commun et deux couches indépendantes avant le démarrage de Vite.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { AREA, tilesOf, simplify, write, downloadStreets } from './streets.mjs'

const streets = 'data-source/streets'
const output = 'public/map-tiles'
const levels = [9, 10, 11, 12, 13, 14]
const keys = levels.flatMap(level => tilesOf(AREA, level).map(tile => tile.join('/')))
if (process.argv.includes('--refresh') || keys.some(key => !existsSync(streets + '/' + key + '.json'))) {
  await downloadStreets()
}

// Chaque jeu de données possède sa propre version pour réutiliser les rues entre les deux cartes.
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
