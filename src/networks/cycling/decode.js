// Décode les couches binaires locales. Les coordonnées sont stockées par différences.
const text = new TextDecoder()

export function decode(buffer) {
  const bytes = new Uint8Array(buffer)
  let cursor = 0
  // Chaque octet réserve son bit de poids fort à la continuation du nombre.
  function integer() {
    let value = 0
    for (let shift = 0; shift <= 28 && cursor < bytes.length; shift += 7) {
      const byte = bytes[cursor++]
      value += (byte & 127) * 2 ** shift
      if (byte < 128) return value
    }
    throw Error('Tuile incomplète')
  }
  function delta() {
    const code = integer()
    return code % 2 ? -(code+1)/2 : code/2
  }
  // Les fichiers locaux contiennent uniquement des champs de longueur connue.
  function fields(end, visit) {
    while (cursor < end) {
      const tag = integer()
      const length = integer()
      const stop = cursor + length
      if ((tag & 7) !== 2 || stop > end) throw Error('Format de tuile inconnu')
      visit(tag >> 3, stop)
      cursor = stop
    }
  }
  // Mémoriser les limites de chaque ligne pour ignorer les parties hors écran.
  function geometry(end) {
    const lines = []
    let east = 0, south = 0
    while (cursor < end) {
      const command = integer()
      if ((command & 7) === 1) {
        const points = []
        points.bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }
        lines.push(points)
      }
      const points = lines[lines.length-1]
      const box = points.bounds
      for (let remaining = command >>> 3; remaining; remaining--) {
        east += delta()
        south += delta()
        points.push(east, south)
        box.left = Math.min(box.left, east)
        box.right = Math.max(box.right, east)
        box.top = Math.min(box.top, south)
        box.bottom = Math.max(box.bottom, south)
      }
    }
    return lines
  }
  // Les noms communs aux éléments d'une couche ne sont stockés qu'une fois.
  const tile = Object.create(null)
  fields(bytes.length, (_, end) => {
    let layer
    const names = [], features = []
    fields(end, (field, stop) => {
      if (field === 1) layer = text.decode(bytes.subarray(cursor, stop))
      if (field === 4) fields(stop, (_, limit) => names.push(text.decode(bytes.subarray(cursor, limit))))
      if (field === 2) {
        const feature = { lines: [] }
        fields(stop, (kind, limit) => {
          if (kind === 2) { integer(); feature.index = integer() }
          if (kind === 4) feature.lines = geometry(limit)
        })
        features.push(feature)
      }
    })
    for (const feature of features) feature.name = names[feature.index]
    tile[layer] = features
  })
  return tile
}
