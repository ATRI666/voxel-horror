import { createMeshBuilder } from '@forgeax/engine/geometry'
import { Materials } from '@forgeax/engine/render'
import { RenderQueue, type AssetGuid, type SceneEntity } from '@forgeax/engine/types'
import type { Vec3 } from '../src/graybox.ts'
import { crawlOpening, exitKey, lowerFloor, lowerHallSouth, ruinWindows, storageDoor } from '../src/house-blockout.ts'
import { voxelSurface, type VoxelFill } from './opening/voxel-surface.ts'
import { authorP1Rubble, p1RubbleOwner, p1RubblePalette } from './p1-rubble.ts'
import { authorP2Storage, p2StorageOwner, p2StoragePalette } from './p2-storage.ts'
import { authorP3Collapse, p3CollapseOwner, p3CollapsePalette } from './p3-collapse.ts'
import { storageRearEntry } from '../src/lower-storage.ts'
import { authorLowerStorage, lowerStorageOwner } from './lower-storage.ts'

export const ruinRoot = 'house-ruin-root'
const palette = { oak: '#67503a', edge: '#927453', dark: '#25272a', plaster: '#867c68', mold: '#39413a', cream: '#b0aa90', iron: '#444e50', porcelain: '#c1bba4', cloth: '#555966', paper: '#c6b38a', red: '#794b3b', glass: '#566774', rain: '#6e889d', dust: '#a5b6c4', beam: '#c0cfdd', spark: '#b4d4ff', ...p1RubblePalette, ...p2StoragePalette, ...p3CollapsePalette } as const
type Finish = keyof typeof palette
type Batch = { position: number[]; normal: number[]; uv: number[]; indices: number[]; finish: Finish; owner: string }
const groups = new Map<string, Batch>()
function solid(origin: Vec3, author: (fill: VoxelFill<Finish>) => void, yaw = 0, owner = ruinRoot, roll = 0) {
  const turn = ([x,y,z]: Vec3): Vec3 => {
    const horizontal = x * Math.cos(roll) - y * Math.sin(roll)
    return [horizontal * Math.cos(yaw) + z * Math.sin(yaw), x * Math.sin(roll) + y * Math.cos(roll), z * Math.cos(yaw) - horizontal * Math.sin(yaw)]
  }
  voxelSurface(author, (finish, corners, normal) => {
    const key = `${owner}-${finish}`
    let group = groups.get(key)
    if (!group) { group = { position: [], normal: [], uv: [], indices: [], finish, owner }; groups.set(key, group) }
    const start = group.position.length/3
    for (const [i, point] of corners.entries()) {
      const p = turn(point)
      group.position.push(p[0]+origin[0],p[1]+origin[1],p[2]+origin[2]); group.normal.push(...turn(normal)); group.uv.push(i%2, i>1?1:0)
    }
    group.indices.push(start,start+1,start+2,start,start+2,start+3)
  })
}
const box = (f: Finish, p: Vec3, s: Vec3, yaw = 0, owner = ruinRoot) => solid(p, fill=>fill(f,[0,0,0],s),yaw,owner)
const base = lowerFloor
function cabinet(x:number,z:number,w:number,h:number,d:number,y=base) {
  solid([x,y,z], fill=>{
    fill('oak',[0,h/2,0],[w,h,d]); fill('dark',[0,h/2,d/2],[w-.09,h-.12,.025])
    for (const side of [-1,1]) {
      fill('edge',[side*w/4,h/2,d/2+.025],[w/2-.035,h-.10,.045])
      fill('oak',[side*w/4,h/2,d/2+.052],[w/2-.13,h-.22,.02])
      fill('iron',[side*.07,h*.6,d/2+.08],[.035,.14,.04])
    }
    fill('cream',[0,h+.025,0],[w+.05,.05,d+.05])
    for(let i=0;i<7;i++) fill('dark',[-w/2+.1+i*w/8,.09+(i%3)*.03,d/2+.065],[.025,.11,.018])
  })
}
function bowl(x:number,y:number,z:number) {
  solid([x,y,z], f=>{
    f('porcelain',[0,.016,0],[.17,.032,.17]); f('porcelain',[0,.06,0],[.24,.07,.24]);
    f(null,[0,.10,0],[.17,.10,.17]); f('dark',[0,.045,0],[.14,.016,.14])
  })
}
function cup(x:number,y:number,z:number) {
  solid([x,y,z], f=>{ f('cream',[0,.06,0],[.10,.12,.10]); f(null,[0,.10,0],[.065,.1,.065]); f('cream',[.07,.065,0],[.06,.07,.035]); f(null,[.073,.065,0],[.025,.035,.05]) })
}
function picture(x:number,y:number,z:number,w=.65) {
  solid([x,y,z], f=>{
    f('oak',[0,0,0],[w,.48,.06]); f('paper',[0,0,.035],[w-.07,.41,.02]);
    for(let i=0;i<3;i++) { f(i===1?'cloth':'red',[-.17+i*.17,-.06,.052],[.13,.20,.015]); f('cream',[-.17+i*.17,.09,.052],[.10,.11,.015]) }
  })
}
// Dining: plank seams, apron, four legs and four deliberately displaced chairs.
solid([.615,base,8.635], f=>{
  for(let i=0;i<7;i++) f(i%3?'oak':'edge',[-.84+i*.28,.735,0],[.27,.075,1.05])
  for(const x of [-.82,.82]) for(const z of [-.41,.41]) { f('oak',[x,.35,z],[.10,.70,.10]); f('edge',[x,.12,z],[.12,.08,.12]) }
  for(const z of [-.44,.44]) f('dark',[0,.64,z],[1.74,.12,.06])
})
export const diningChairs = [[-.23,7.45,.05],[.93,7.32,-.10],[-.32,9.45,3.06],[1.1,9.5,3.25]] as const
for(const [x,z,yaw] of diningChairs) solid([x+.235,base,z+.245],f=>{
  f('oak',[0,.42,0],[.47,.075,.49]);
  for(const a of [-.18,.18]) for(const b of [-.18,.18]) f('edge',[a,.20,b],[.055,.40,.055])
  for(const a of [-.18,.18]) f('oak',[a,.65,.20],[.06,.45,.06])
  for(const a of [-.11,0,.11]) f('edge',[a,.68,.20],[.04,.32,.035])
  f('oak',[0,.85,.20],[.46,.08,.07])
},yaw)
for(const [x,z] of [[.02,8.35],[1.1,8.92],[1.18,8.3]]) {
  bowl(x!,base+.78,z!); cup(x!+.24,base+.78,z!+.05)
  for(const dz of [0,.045]) box('edge',[x!-.19,base+.79,z!+dz],[.024,.024,.27],.15)
  box('porcelain',[x!,base+.78,z!-.23],[.30,.025,.20])
}
cabinet(4.95,5.45,1.38,.86,.61)
cabinet(6.92,5.44,1.66,.85,.62)
cabinet(4.95,5.30,1.38,.57,.40,base+1.72)
// Sink is a hollow voxel basin; faucet has neck and spout.
solid([6.55,base+.91,5.44], f=>{
  f('iron',[0,0,0],[.68,.07,.43]); f(null,[0,.04,0],[.55,.08,.31]); f('dark',[0,-.03,0],[.53,.02,.30]);
  f('iron',[0,.17,-.17],[.04,.32,.04]); f('iron',[0,.31,-.08],[.04,.04,.20])
})
for(const x of [4.65,5.2]) for(const z of [5.28,5.60]) solid([x,base+.90,z],f=>{ f('iron',[0,0,0],[.22,.025,.22]); f('dark',[0,.025,0],[.14,.025,.14]); f('iron',[0,.045,0],[.25,.025,.035]); f('iron',[0,.045,0],[.035,.025,.25]) })
// Refrigerator, two recessed doors, handles, magnets and old notes.
solid([7.49,base,6.28], f=>{
  f('iron',[0,.94,0],[.72,1.88,.70]);
  for(const [y,h] of [[.62,1.16],[1.53,.59]]) { f('cream',[0,y!, .37],[.68,h!, .075]); f('iron',[-.25,y!,.43],[.035,.25,.04]) }
  f('paper',[.08,1.30,.42],[.23,.28,.02]); f('red',[.08,1.43,.44],[.045,.035,.02]);
  for(let i=0;i<4;i++) f('oak',[.08,1.36-i*.04,.44],[.16,.016,.016]);
  f('glass',[.05,1.66,.42],[.24,.17,.02]); f('cream',[.05,1.67,.44],[.07,.07,.015])
})
// Microwave and shelf, bottles, stockpot and refuse bin.
solid([7.15,base+1.12,5.47], f=>{f('cream',[0,0,0],[.56,.34,.41]); f('dark',[-.06,0,.22],[.36,.23,.025]); f('iron',[.21,.07,.23],[.05,.05,.025]); f('iron',[.21,-.06,.23],[.05,.05,.025])})
box('oak',[6.55,base+1.76,5.21],[1.43,.06,.3])
for(let i=0;i<6;i++) solid([6.03+i*.18,base+1.8,5.23],f=>{f(i%2?'glass':'red',[0,.10,0],[.10,.20,.10]); f('cream',[0,.22,0],[.065,.04,.065])})
solid([4.67,base+1.02,5.4],f=>{f('iron',[0,.08,0],[.26,.19,.26]);f(null,[0,.18,0],[.20,.19,.20]);for(const x of [-.17,.17])f('dark',[x,.1,0],[.10,.04,.04])})
solid([7.55,base,7.35],f=>{ f('iron',[0,.23,0],[.36,.46,.36]);f('dark',[0,.47,0],[.39,.03,.39]);f('paper',[.03,.5,.02],[.22,.06,.17]) })
// Living room: CRT on existing cabinet, folded cardigan, books, toy and family photos.
solid([-1.82,base+.80,13.58],f=>{ f('oak',[0,0,0],[.82,.54,.45]);f('dark',[0,0,-.24],[.67,.41,.04]);f('glass',[-.04,.02,-.27],[.53,.31,.025]); for(const y of [-.1,.03])f('iron',[.31,y,-.28],[.05,.06,.03]);f('iron',[0,-.31,0],[.46,.08,.28]) })
box('cloth',[-3.03,base+.46,14.25],[.48,.07,.70]);box('cloth',[-3.04,base+.53,14.25],[.40,.07,.52])
for(let i=0;i<3;i++) { box(i%2?'red':'cloth',[-1.55,base+.45+i*.05,14.70],[.38,.035,.27],i*.08); box('paper',[-1.55,base+.465+i*.05,14.70],[.34,.02,.25],i*.08) }
cup(-1.94,base+.44,15.04)
cabinet(-3.45,11.9,.70,1.37,.42)
picture(-3.42,base+1.67,12.1); picture(-1.3,base+1.85,16.89,.8)
solid([-2.7,base+.08,12.6],f=>{ f('red',[0,.07,0],[.24,.1,.14]);for(const x of [-.08,.08])for(const z of [-.09,.09])f('dark',[x,.025,z],[.055,.055,.04]) })
for(let i=0;i<5;i++)box('cloth',[-1.2+i*.35,base+.012,14.7],[.32,.02,2.5])
solid([-3.45,base+1.4,11.9],f=>{ f('glass',[0,.10,0],[.15,.2,.15]);f('glass',[0,.23,0],[.08,.08,.08]); f('oak',[0,.40,0],[.018,.30,.018]);f('mold',[.07,.43,0],[.15,.025,.06]) })
// Corridor window on west wall, boarded from inside. World geometry stays outside bedroom.
for(const z of [9.55,11.35]) box('oak',[-3.89,1.73,z],[.17,1.66,.10])
for(const y of [.92,2.55])box('edge',[-3.89,y,10.45],[.17,.10,1.9])
for(let i=0;i<6;i++) solid([-3.73,1.05+i*.25,10.45+(i%2?.06:-.04)],f=>{
  f('oak',[0,0,0],[.10,.18,1.86]);
  for(let j=0;j<8;j++)f(j%3?'edge':'mold',[.055,-.055+(j%3)*.04,-.8+j*.21],[.025,.025,.15]);
  f(null,[0,.06,.22+i*.09],[.14,.04,.20]);
  for(const z of [-.79,.79])f('iron',[.065,0,z],[.025,.035,.035])
})
for(let i=0;i<7;i++)box('mold',[-3.90,.7-i*.07,9.7+i*.23],[.025,.5+(i%3)*.12,.07])
for(let i=0;i<6;i++) { box('dark',[-6-i*.6,.8,8.3+i*.9],[.6,2.7+(i%3)*.5,.68]);box('glass',[-5.68-i*.6,1.4,8.3+i*.9],[.025,.30,.20]) }
for(let i=0;i<70;i++)box('rain',[-4.18-(i%5)*.16,.5+(i%11)*.24,9.6+(i*17%100)/55],[.018,.18+(i%3)*.05,.018],0,'house-ruin-rain')

authorP1Rubble((origin, author, yaw, roll) => solid(origin, author, yaw, p1RubbleOwner, roll))
authorP2Storage((origin, author, yaw, roll) => solid(origin, author, yaw, p2StorageOwner, roll), crawlOpening)
authorP3Collapse((origin, author, yaw, roll, owner = p3CollapseOwner) => solid(origin, author, yaw, owner, roll))
authorLowerStorage((origin, author, yaw, roll) => solid(origin, author, yaw, lowerStorageOwner, roll))
// Surface fragments on the remaining architectural rubble volumes.
for (const [x, z, width] of [[-2.35,15.61,1.42],[2.01,15.61,1.52],[7.56,17.86,3.8]] as const) {
  for (let i = 0; i < 23; i++) {
    const along = ((i * 17 % 23) / 22 - .5) * width
    const level = base + .16 + (i % 7) * .35
    box(i % 4 === 0 ? 'oak' : i % 3 === 0 ? 'mold' : 'plaster', [x + along, level, z + .018], [.32,.22,.16], i * .37)
  }
}
for (const [x,z] of [[1.99,9], [6.35,9]] as const) {
  solid([x,.41,z+.41], f=>f('oak',[0,0,0],[1.29,.19,.14]), 0, ruinRoot, .27)
  solid([x,.49,z+.48], f=>f('edge',[0,0,0],[1.13,.14,.12]), 0, ruinRoot, -.38)
  for (let i=0;i<5;i++) box(i%2?'plaster':'mold',[x-.49+i*.23,.105,z+.32],[.22,.21,.29],i*.29)
}
for (let i=0;i<7;i++)box('dark',[-1.88+i*.17,1.008,11.37],[.18,.12,.19],i*.24)
cabinet(8.95,13.88,.72,1.16,.53)
solid([1.78,base,18.49],f=>{f('iron',[0,.14,0],[.24,.28,.30]);f('cloth',[.04,.52,0],[.054,.74,.054]);f('iron',[.08,.92,0],[.16,.04,.045])},0,ruinRoot,-.12)
// D1 is hinged with its shape authored on the negative-X side of the pivot.
solid([-.695,1.08,0], f=>{
  f('oak',[0,0,0],[1.39,2.14,.068])
  for (const face of [-1,1]) {
    for (const x of [-.62,.62]) f('dark',[x,0,face*.033],[.09,2.10,.019])
    for (const y of [-.94,-.22,.95]) f('edge',[0,y,face*.038],[1.22,.085,.018])
    f('iron',[-.52,-.13,face*.047],[.084,.15,.026])
    f('iron',[-.46,-.12,face*.070],[.12,.032,.042])
  }
  for (let i=0;i<13;i++) f(i%3 ? 'dark' : 'mold',[(i%6-3)*.182,-.91+i*.10,-.036],[.025+(i%3)*.019,.09,.009])
},0,storageDoor.id)
for (const x of [-2.88,-1.40]) box('edge',[x,base+1.08,lowerHallSouth],[.035,2.16,.20])
box('edge',[-2.14,base+2.17,lowerHallSouth],[1.52,.07,.20])
const storageSignGlyphs = [["0000000000000000","0000011000000000","0011111111100000","0011111111100000","0000010000100000","0000110000100100","0011100100111100","0111000100111000","0111111111111100","0000001110000000","0001100100100000","0011100100110000","0111000100011100","0100001100000100","0000001000000000","0000000000000000"],["0000000000000000","0000100011000000","0000100010000000","0110100111111100","0111111101011100","0111101101010100","0100100011010100","0000100010010100","0001111110110100","0111101100100100","0100100001101100","0000100001001100","0000100110001100","0000101100111000","0000100000000000","0000000000000000"],["0000000000000000","0001001111111000","0001101111111100","0000000000001100","0110000000001100","0110111111101100","0110110001101100","0110111111101100","0110111111101100","0110110001101100","0110111111101100","0110011111001100","0110000000001100","0110000000011000","0000000000010000","0000000000000000"]] as const
// Fix the sign to the corridor wall beside D1, clear of the leaf's swing.
solid([-1.00,base+1.62,lowerHallSouth-.097], f=>{
  f('dark',[0,0,0],[.71,.25,.063])
  f('edge',[0,-.112,-.025],[.70,.022,.018])
  f('iron',[.314,.085,-.039],[.022,.022,.014])
  f('iron',[-.314,.085,-.039],[.022,.022,.014])
  for (const [column, glyph] of storageSignGlyphs.entries()) {
    for (const [y,row] of glyph.entries()) for (let x=0;x<16;x++) {
      if (row[x]==='1') f('cream',[(1-column)*.218+(.5-x/16)*.196,(.5-y/16)*.196,-.040],[.015625,.015625,.016])
    }
  }
})
solid([storageRearEntry.x,base,storageRearEntry.z-.104], f=>{
  f('dark',[0,1.08,0],[storageRearEntry.width,storageRearEntry.height,.056])
  for (const d of [-1,1]) f('edge',[d*.55,1.08,-.014],[.11,2.16,.064])
  f('edge',[0,2.18,-.016],[1.20,.09,.065])
  for (const y of [.68,1.49]) f('oak',[0,y,-.065],[1.23,.115,.065])
})
solid([4.65,base,20.37],f=>{
  for (const x of [-.55,.55]) f('dark',[x,.49,0],[.095,.98,.37])
  for (const y of [.10,.37,.66,.96]) f('oak',[0,y,0],[1.18,.065,.36])
  for (const [x,y] of [[-.42,.14],[.03,.41],[-.13,.70],[.30,.14]] as const) {
    for (const shift of [-.068,.068]) {
      f('dark',[x+shift,y+.039,-.025],[.102,.075,.24])
      f('cloth',[x+shift,y+.077,.028],[.095,.070,.129])
    }
  }
  f('iron',[.40,.42,.04],[.019,.74,.019])
  f('mold',[.40,.24,.04],[.078,.34,.071])
})
solid(exitKey.center,f=>{f('edge',[-.055,0,0],[.091,.032,.084]);f(null,[-.052,.01,0],[.04,.06,.035]);f('edge',[.050,0,0],[.129,.028,.030]);f('edge',[.087,0,.026],[.037,.026,.039])},0,exitKey.id)
// Blinds cast onto furniture. A few translucent ribbons suggest dust in the gaps.
const rayBatch: Batch = { position: [], normal: [], uv: [], indices: [], finish: 'beam', owner: ruinRoot }
groups.set('house-ruin-window-beams', rayBatch)
for (const { id, left, right } of ruinWindows) {
  const center = (left + right) / 2
  const width = right - left
  const side = id === 'dining' ? .64 : -.2
  for (const x of [left, center, right]) box('edge', [x, base + 1.76, 5.12], [.065, 1, .14])
  for (const y of [1.28, 2.24]) box('edge', [center, base + y, 5.12], [width + .1, .065, .2])
  for (let i = 0; i < 7; i++) box('oak', [center, base + 1.34 + i * .14, 5.16], [width, .055, .10])
  for (const i of [0, 2, 4]) {
    const y = base + 1.42 + .14 * i
    const length = 2.7 + .22 * i
    const z = 5.19 + length
    const start = rayBatch.position.length / 3
    rayBatch.position.push(left + .04, y, 5.19, right - .04, y, 5.19,
      right + length * side + .18, base + .016, z, left + length * side - .18, base + .016, z)
    for (let vertex = 0; vertex < 4; vertex++) rayBatch.normal.push(0, 1, 0)
    rayBatch.uv.push(0, 0, 1, 0, 1, 1, 0, 1)
    rayBatch.indices.push(start, start + 1, start + 2, start, start + 2, start + 3)
    for (let j = 0; j < 3; j++) {
      const t = .22 + (((i + 1) * (j + 5) * 47) % 60) / 100
      const size = .008 + j * .003
      box('dust', [left + width * (.16 + .27 * j) + length * side * t, y + (base - y) * t, 5.19 + length * t], [size, size, size])
    }
  }
}
// Exposed laths and plaster cling to the edge of the open roof.
for(let i=0;i<5;i++)box('oak',[-3.6+i*.35,2.87,10.45],[.10,.18,1.60])
for(let i=0;i<12;i++)box('plaster',[-3.6+(i%4)*.43,2.80+(i%3)*.035,9.8+Math.floor(i/4)*.52],[.30,.08,.20])
for(let i=0;i<20;i++)box(i%3?'plaster':'oak',[-3.6+(i%5)*.15,.02+(i%3)*.02,10.3+Math.floor(i/5)*.16],[.13,.04,.08],i*.7)
for(let i=0;i<16;i++)box('mold',[-3.90,base+.12+(i%3)*.1,5.3+i*.70],[.018,.2,.23])
for(let i=0;i<11;i++)box(i%2?'plaster':'dark',[4.04,base+.35+i*.075,6.1+(i%4)*.10],[.025,.10,.15])
// Stepped thin strands keep the cobweb in the same voxel vocabulary.
for(let i=0;i<18;i++) {box('cream',[-3.85+i*.035,2.9-i*.028,11.2],[.055,.016,.016]);box('cream',[-3.85+i*.035,2.9-i*.012,11.2],[.055,.016,.016])}

export function ruinAssets(guid:(key:string)=>AssetGuid) {
  const linear = (hex:string) => [...[1,3,5].map(i=>{const s=parseInt(hex.slice(i,i+2),16)/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4}),1]
  return {
    ...Object.fromEntries(Object.entries(palette).map(([name, color]) => {
      const [r, g, b] = linear(color) as [number, number, number, number]
      const material = name === 'beam'
        ? Materials.unlit([r, g, b, .008], { blendMode: 'additive', renderState: { cullMode: 'none' } })
        : name === 'spark' ? Materials.unlit([r,g,b,1])
        : name === 'p3-glass' ? Materials.unlit([r,g,b,.30], {
          queue: RenderQueue.Transparent,
          renderState: {
            cullMode: 'none', depthWriteEnabled: false,
            blend: {
              color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha' },
              alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
            },
          },
        })
        : Materials.standard({
          surfaceModule: name.startsWith('p3-') ? 'voxel_horror::p3_collapse'
            : name.startsWith('p2-') ? 'voxel_horror::p2_storage' : 'voxel_horror::ruin_surface',
          colorSpace: 'linear',
          parameters: [{ name: 'tint', type: 'color' }, { name: 'metal', type: 'f32' }, { name: 'roughness', type: 'f32' }, { name: 'glow', type: 'f32' }],
          values: {
            tint: [r, g, b, 1],
            metal: name === 'iron' ? .35 : name === 'p2-metal' ? .23 : 0,
            roughness: name === 'glass' ? .35 : name === 'p3-damp' ? .56 : name === 'p2-damp' ? .60 : name === 'p1-damp' ? .70 : .88,
            glow: name === 'p3-sky' ? 1 : name === 'rain' ? .10 : 0,
          },
        })
      return [`material/ruin-${name}`, material]
    })),
    ...Object.fromEntries([...groups].map(([key,g])=>[`mesh/${key}`,createMeshBuilder({attributes:{position:new Float32Array(g.position),normal:new Float32Array(g.normal),uv:new Float32Array(g.uv)},indices:new Uint32Array(g.indices),materialSlots:[{slotName:'surface',defaultMaterial:guid(`material/ruin-${g.finish}`)}]}).build().unwrap()]))
  }
}
export function ruinEntities(guid:(key:string)=>string):Record<string,SceneEntity> {
  return {
    [ruinRoot]:{components:{Name:{value:ruinRoot},Transform:{pos:[0,-60,0]}}},
    [p1RubbleOwner]:{components:{Name:{value:p1RubbleOwner},Transform:{},ChildOf:{parent:ruinRoot}}},
    [p2StorageOwner]:{components:{Name:{value:p2StorageOwner},Transform:{},ChildOf:{parent:ruinRoot}}},
    [p3CollapseOwner]:{components:{Name:{value:p3CollapseOwner},Transform:{},ChildOf:{parent:ruinRoot}}},
    [lowerStorageOwner]:{components:{Name:{value:lowerStorageOwner},Transform:{},ChildOf:{parent:ruinRoot}}},
    [exitKey.id]:{components:{Name:{value:exitKey.id},Transform:{},ChildOf:{parent:ruinRoot}}},
    'house-v5-lightning':{components:{Name:{value:'house-v5-lightning'},Transform:{pos:[0,-60,0]},ChildOf:{parent:ruinRoot}}},
    'house-ruin-rain':{components:{Name:{value:'house-ruin-rain'},Transform:{},ChildOf:{parent:ruinRoot}}},
    ...Object.fromEntries([...groups].map(([key,g])=>[key,{components:{Name:{value:key},Transform:{},ChildOf:{parent:g.owner},MeshFilter:{assetHandle:guid(`mesh/${key}`)},MeshRenderer:{materials:[guid(`material/ruin-${g.finish}`)]},ShadowParticipation:{cast:!['rain','dust','beam','p3-sky','p3-glass','p3-damp'].includes(g.finish),receive:g.finish!=='beam'}}}]))
  }
}
