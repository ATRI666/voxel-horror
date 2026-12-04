import type { Vec3 } from '../src/graybox.ts'
import { lowerFloor } from '../src/house-blockout.ts'
import { storageFurniture, storageKeyTable, storageRackFrameHeight } from '../src/lower-storage.ts'
import type { VoxelFill } from './opening/voxel-surface.ts'

export const lowerStorageOwner = 'house-ruin-lower-storage'
type Finish = 'oak' | 'edge' | 'dark' | 'iron' | 'mold' | 'plaster' | 'red' | 'cloth' | 'paper' | 'cream'
type Add = (origin: Vec3, author: (fill: VoxelFill<Finish>) => void, yaw?: number, roll?: number) => void

export function authorLowerStorage(add: Add) {
  let seed = 29041
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const cargo = (x: number, y: number, z: number, w: number, h: number, d: number, kind: number) => {
    add([x,lowerFloor+y,z],fill=>{
      if (kind === 4) {
        for (const side of [-1,1]) {
          const height = h * (.66 + random()*.22)
          fill(side < 0 ? 'mold' : 'red',[side*w*.24,height/2,0],[w*.33,height,d*.63])
          fill('cream',[side*w*.24,height*.40,0],[w*.34,.05,d*.65])
          fill('iron',[side*w*.24,height+.029,0],[w*.17,.059,d*.30])
        }
      } else if (kind === 5) {
        for (let i=0;i<3;i++) {
          fill(i===1 ? 'dark' : 'cloth',[(i-1)*.025,.038+i*.058,0],[w-i*.025,.076,d-i*.018])
        }
      } else {
        const finish = kind===0 ? 'edge' : kind===1 ? 'oak' : kind===2 ? 'mold' : 'iron'
        fill(finish,[0,h/2,0],[w,h,d])
        if (kind===0) {
          fill('paper',[0,h,0],[w*.23,.016,d])
          fill('paper',[-w*.15,h*.64,-d/2],[w*.22,h*.20,.016])
        } else {
          fill(kind===1 ? 'edge' : 'dark',[0,h-.021,0],[w+.02,.052,d+.02])
          fill(kind===1 ? 'oak' : 'dark',[0,h*.71,-d/2],[w*.32,.053,.019])
        }
      }
    }, (random()-.5)*.27)
  }
  for (const {id,x,z} of storageFurniture.slice(0,3)) {
    const w=x[1]-x[0], d=z[1]-z[0]
    const cx=(x[0]+x[1])/2, cz=(z[0]+z[1])/2
    const wood = id==='wall-shelves'
    const levels = wood ? [.15,.82,1.49,2.15] : [.15,.95,1.72,2.48]
    const frameHeight = wood ? 2.232 : storageRackFrameHeight
    add([cx,lowerFloor,cz],fill=>{
      for (const side of [-1,1]) for (const end of [-1,1]) {
        fill(wood?'oak':'iron',[side*(w/2-.048),frameHeight/2,end*(d/2-.052)],[.083,frameHeight,.095])
      }
      for (const height of levels) {
        fill('oak',[0,height-.048,0],[w-.044,.096,d-.046])
        for (const side of [-1,1]) {
          fill(wood?'edge':'iron',[side*(w/2-.033),height-.067,0],[.058,.093,d-.047])
        }
      }
    })
    for (const [level,y] of levels.entries()) {
      const count = wood ? 6 : 5
      for (let i=0;i<count;i++) {
        const slot = d/count
        const kind = (i*2+level+(id==='rack-right'?2:0))%6
        const h=.28+random()*.18
        cargo(cx+(random()-.5)*.045,y, z[0]+slot*(i+.5),
          w*(.65+random()*.12),h,slot*(.70+random()*.10),kind)
        if ((i+level)%5===0 && kind<4) cargo(cx,y+h+.005,z[0]+slot*(i+.51),w*.40,.12,slot*.48,1)
      }
    }
    if (!wood) add([x[0]+.07,lowerFloor+1.48,z[0]+.06],fill=>{
      for (let i=0;i<7;i++) {
        const drop = .49+(6-i)*.047
        fill(i%3?'cloth':'cream',[i*.065,-drop/2,0],[.064,drop,.046])
      }
    })
  }
  const locker = storageFurniture[3]
  add([-.39,lowerFloor,(locker.z[0]+locker.z[1])/2],fill=>{
    fill('iron',[0,1.06,0],[.65,2.12,1.25])
    for (const z of [-.294,.294]) {
      fill('mold',[-.334,1.09,z],[.035,1.98,.555])
      for (const y of [1.66,1.74,1.82]) fill('dark',[-.355,y,z],[.018,.024,.25])
      fill('iron',[-.37,1.04,z+.17],[.039,.13,.041])
      fill('red',[-.356,.24,z-.08],[.017,.31,.24])
    }
  })
  cargo(-.5,0,locker.z[0]+.27,.56,.53,.44,1)
  cargo(-.49,.53,locker.z[0]+.28,.42,.29,.32,0)
  add([-.78,lowerFloor,19.61],fill=>{
    fill('iron',[0,.14,0],[.21,.28,.23])
    fill('dark',[0,.281,0],[.18,.021,.19])
    fill('oak',[.04,.75,.11],[.033,1.42,.035])
    fill('edge',[.042,.16,.11],[.093,.25,.15])
  },0,-.06)
  add([-6.92,lowerFloor+.81,21.26],fill=>{
    fill('oak',[0,0,0],[.13,1.58,.29])
    fill('edge',[.06,0,-.14],[.066,1.40,.115])
  },0,-.13)
  add([storageKeyTable.x,lowerFloor,storageKeyTable.z],fill=>{
    fill('oak',[0,.731,0],[1.20,.078,.25])
    for(const x of [-.52,.52]) for(const z of [-.087,.087]) fill('edge',[x,.35,z],[.082,.70,.067])
    fill('dark',[0,.60,-.10],[1.05,.13,.043])
    fill('cloth',[.39,.785,.045],[.27,.038,.105])
    fill('paper',[-.37,.778,.027],[.19,.015,.12])
  })
  for(let i=0;i<14;i++) {
    const x=-4.86+random()*3.56, z=18.05+random()*2.96
    add([x,lowerFloor-.012,z],fill=>fill(i%2?'paper':'edge',[0,0,0],[.08+random()*.11,.016,.07+random()*.07]),i*.61)
  }
}
