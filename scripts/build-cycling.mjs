// Combine rues et pistes dans un seul fichier par zone, avant le démarrage de Vite.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { AREA, tilesOf, simplify, write, downloadStreets } from './streets.mjs'

const streets = 'data-source/streets'
const output = 'public/cycling-tiles'
const levels = [9, 10, 11, 12, 13, 14]
const keys = levels.flatMap(level => tilesOf(AREA, level).map(tile => tile.join('/')))
if (process.argv.includes('--refresh') || keys.some(key => !existsSync(streets + '/' + key + '.json'))) {
  await downloadStreets()
}

// Une nouvelle version de la géométrie ou du fond invalide le cache du téléphone.
const source = readFileSync('public/data/Ciclorruta.geojson')
const digest = createHash('sha256').update(source).update(readFileSync(new URL(import.meta.url)))
const backgrounds = new Map()
for (const key of keys) {
  const bytes = readFileSync(streets + '/' + key + '.json')
  digest.update(bytes)
  backgrounds.set(key, bytes)
}
const version = digest.digest('hex').slice(0, 12)
const directory = output + '/' + version
if (keys.every(key => existsSync(directory + '/' + key + '.bin'))) {
  writeFileSync('data-source/cycling-version.json', JSON.stringify(version))
  console.log('Tuiles locales déjà prêtes.')
  process.exit(0)
}

// Projection de Mercator, identique à celle des rues. La carte utilise le nord en haut.
function project([longitude, latitude]) {
  if (!(longitude >= AREA.west && longitude <= AREA.east && latitude >= AREA.south && latitude <= AREA.north))
    throw Error('Piste hors zone : ' + [longitude, latitude])
  return [(longitude + 180) / 360, (1 - Math.asinh(Math.tan(latitude * Math.PI / 180)) / Math.PI) / 2]
}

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
    mkdirSync(directory + '/' + zoom + '/' + column, { recursive: true })
    writeFileSync(directory + '/' + key + '.bin', Buffer.concat([backgrounds.get(key), tracks]))
  }
}
writeFileSync('data-source/cycling-version.json', JSON.stringify(version))
console.log(polygons.length, 'polygones dans', keys.length, 'tuiles locales', version)
