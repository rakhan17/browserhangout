export const WORLD = Object.freeze({ width: 2600, height: 1900 })
export const PLAZA = Object.freeze({ x: 1300, y: 950, rx: 520, ry: 390 })
export const FOUNTAIN = Object.freeze({ x: 1300, y: 950, r: 76 })
export const WATERFALL = Object.freeze({ x: 1300, y: 500, w: 340, h: 150 })
export const DOCK = Object.freeze({ x: 0, y: 0, w: 0, h: 0 })
export const COAST = Object.freeze({ landLeft: 80, landTop: 80, landRight: 2520, landBottom: 1820 })
export const BUILDINGS = []
export const INTERIOR_BUILDINGS = []
export const ALL_TREES = [
  ...Array.from({length:18},(_,i)=>({id:'tree-n-'+i,x:500+(i%6)*320,y:620+Math.floor(i/6)*500,r:24+(i%3)*4})),
  ...Array.from({length:12},(_,i)=>({id:'tree-s-'+i,x:430+(i%6)*350,y:1450+(Math.floor(i/6)*90),r:25+(i%3)*3}))
]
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
