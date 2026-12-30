// Lance Canvas par défaut et garde la carte précédente pour les essais comparatifs.
import { startMap } from '../../shared/canvas.js'
import { createNetwork } from './network.js'

if (new URLSearchParams(location.search).get('map') === 'original') {
  import('./original.js')
} else {
  startMap('TransMilenio', createNetwork)
}
