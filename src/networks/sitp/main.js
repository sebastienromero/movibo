// Démarre la carte locale des arrêts ou la version MapLibre pour comparaison.
import { startMap } from '../../shared/canvas.js'
import { createStops } from './stops.js'
import './stops.css'

if (new URLSearchParams(location.search).get('map') === 'original') {
  import('./original.js')
} else {
  startMap('Paraderos SITP', createStops)
}
