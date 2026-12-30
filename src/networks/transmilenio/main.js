// Démarrage de la carte Canvas.
import { startMap } from '../../shared/canvas.js'
import { createNetwork } from './network.js'

startMap('TransMilenio', createNetwork)
