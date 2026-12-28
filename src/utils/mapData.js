export const WORLD = Object.freeze({ width: 2600, height: 1900 })
export const PLAZA = Object.freeze({ x: 1300, y: 950, rx: 520, ry: 390 })
export const FOUNTAIN = Object.freeze({ x: 1300, y: 950, r: 76 })
export const WATERFALL = Object.freeze({ x: 1300, y: 500, w: 340, h: 150 })
export const DOCK = Object.freeze({ x: 0, y: 0, w: 0, h: 0 })
export const COAST = Object.freeze({ landLeft: 80, landTop: 80, landRight: 2520, landBottom: 1820 })
export const BUILDINGS = []
export const INTERIOR_BUILDINGS = []
export const ALL_TREES = [
  [300,330],[650,300],[980,280],[1620,280],[1950,330],[2300,360],
  [280,760],[280,1160],[2320,760],[2320,1160],
  [380,1510],[760,1600],[1120,1660],[1480,1660],[1840,1580],[2220,1510]
].map(([x,y],id)=>({id,x,y,r:26+(id%3)*3}))
export const BENCHES = [
  {x:1070,y:770,a:Math.PI/2},{x:1530,y:770,a:Math.PI/2},
  {x:1070,y:1130,a:Math.PI/2},{x:1530,y:1130,a:Math.PI/2},
  {x:1300,y:700,a:0},{x:1300,y:1200,a:0}
]
export const STREETLIGHTS = []
export const ROADS = []
export const COLLIDERS = []
export function isWalkable(x,y,radius=14) {
  if (x < COAST.landLeft+radius || y < COAST.landTop+radius || x > COAST.landRight-radius || y > COAST.landBottom-radius) return false
  if (Math.hypot(x-FOUNTAIN.x,y-FOUNTAIN.y) < FOUNTAIN.r+radius+8) return false
  if (x > WATERFALL.x-WATERFALL.w/2+24 && x < WATERFALL.x+WATERFALL.w/2-24 && y > WATERFALL.y-WATERFALL.h/2+18 && y < WATERFALL.y+WATERFALL.h/2+18) return false
  for (const t of ALL_TREES) if (Math.hypot(x-t.x,y-t.y)<t.r+radius) return false
  for (const b of BENCHES) if (Math.hypot(x-b.x,y-b.y)<32+radius) return false
  return true
}
export function getSpawnPoint(){ return {x:1300,y:1320} }
