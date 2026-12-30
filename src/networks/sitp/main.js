// Démarrage de la carte Canvas.
import { startMap } from '../../shared/canvas.js'
import { createStops } from './stops.js'
import './stops.css'

startMap('Paraderos SITP', createStops)
