// Recherche locale des pistes à 80 m du parcours, sur les tuiles détaillées uniquement.
const grid = 2 ** 14
const side = 2 ** 32 / grid
const rad = Math.PI / 180
const radius = 6371008.8

// Retrouver les coordonnées géographiques depuis la projection des cartes Canvas.
export function geographic(x,y) {
  return [360*x-180, Math.atan(Math.sinh(Math.PI*(1-2*y)))/rad]
}

// Même distance sphérique et même rayon terrestre que la carte de référence.
export function meters(a,b) {
  const lat1 = a[1]*rad, lat2 = b[1]*rad
  const cosine = Math.sin(lat1)*Math.sin(lat2) +
    Math.cos(lat1)*Math.cos(lat2)*Math.cos((b[0]-a[0])*rad)
  return radius*Math.acos(Math.min(1,cosine))
}

// Associer chaque point aux cases qui peuvent contenir une piste proche.
// À Bogotá, 0,00074 degré couvre plus de 80 m dans les deux directions.
function sectors(points,available) {
  const groups = new Map()
  const margin = grid*0.00074/360
  function add(lon,lat) {
    const x = (lon+180)*grid/360
    const y = (1-Math.asinh(Math.tan(lat*rad))/Math.PI)*grid/2
    for (let col=Math.floor(x-margin); col<=x+margin; col++) {
      for (let row=Math.floor(y-margin); row<=y+margin; row++) {
        const key = '14/'+col+'/'+row
        if (!available.has(key)) continue
        if (!groups.has(key)) groups.set(key,[])
        groups.get(key).push([lon,lat])
      }
    }
  }
  add(...points[0])
  for (let i=1;i<points.length;i++) {
    const from = points[i-1], to = points[i]
    const steps = Math.floor(meters(from,to)/50)+1
    for (let j=1;j<steps;j++) {
      add(from[0]+(to[0]-from[0])*j/steps,from[1]+(to[1]-from[1])*j/steps)
    }
    add(...to)
  }
  return groups
}

// Projeter le point sur la portion, puis mesurer la distance en mètres.
function near(point,a,b) {
  const dx = b[0]-a[0], dy = b[1]-a[1]
  const length = dx*dx+dy*dy
  const projection = length ? ((point[0]-a[0])*dx+(point[1]-a[1])*dy)/length : 0
  const t = Math.max(0,Math.min(1,projection))
  return meters(point,[a[0]+t*dx,a[1]+t*dy])<=80
}

// Écarter les tracés éloignés dans le repère de la tuile avant les calculs sphériques.
function collect(data,key,samples,found) {
  const [,col,row] = key.split('/').map(Number)
  const margin = 0.00074*grid*side/360
  const local = samples.map(point => ({
    point,
    x: ((point[0]+180)*grid/360-col)*side,
    y: ((1-Math.asinh(Math.tan(point[1]*rad))/Math.PI)*grid/2-row)*side
  }))
  const vertex = i => geographic((col+data[i]/side)/grid,(row+data[i+1]/side)/grid)
  for (let i=0;i<data.length;) {
    const id = data[i++], count = data[i++]
    const end = i+count*2
    if (!found.has(id)) {
      let left=Infinity, right=-Infinity, top=Infinity, bottom=-Infinity
      for (let j=i;j<end;j+=2) {
        left=Math.min(left,data[j])
        right=Math.max(right,data[j])
        top=Math.min(top,data[j+1])
        bottom=Math.max(bottom,data[j+1])
      }
      for (const {point,x,y} of local) {
        if (x<left-margin || x>right+margin || y<top-margin || y>bottom+margin) continue
        let a = vertex(i)
        for (let j=i+2;j<end;j+=2) {
          const b = vertex(j)
          if (near(point,a,b)) { found.add(id); break }
          a = b
        }
        if (found.has(id)) break
      }
    }
    i = end
  }
}

// Ne jamais envoyer une sélection incomplète si une tuile manque.
export async function nearby(points,available,read,aliases) {
  const found = new Set()
  const groups = [...sectors(points,available)]
  // Limiter le nombre de téléchargements simultanés sur les longs parcours.
  for (let i=0;i<groups.length;i+=4) {
    await Promise.all(groups.slice(i,i+4).map(async ([key,samples]) => {
      const tile = await read(key)
      collect(tile.values,key,samples,found)
    }))
  }
  return [...found].sort((a,b)=>a-b).map(id => String(aliases[id] ?? id))
}
