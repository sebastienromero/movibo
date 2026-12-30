// La carte cyclable utilise le fond partagé et sa couche de pistes.
import { startMap } from '../../shared/canvas.js'

if (new URLSearchParams(location.search).get('map') === 'original') {
  import('./original.js')
} else {
  startMap('Ciclorrutas de Bogotá')
}
