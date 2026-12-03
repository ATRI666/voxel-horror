import type { Vec3 } from '../src/graybox.ts'
import { p2Fixtures } from '../src/p2-storage.ts'
import type { VoxelFill } from './opening/voxel-surface.ts'

export const p2StorageOwner = 'house-ruin-p2-storage'
export const p2StoragePalette = {
  'p2-wood': '#69513d',
  'p2-worn': '#8b735b',
  'p2-dark': '#3e3731',
  'p2-metal': '#59605a',
  'p2-rust': '#795444',
  'p2-cloth': '#80766b',
  'p2-paper': '#9a876e',
  'p2-plaster': '#686c63',
  'p2-brick': '#765e51',
  'p2-damp': '#463b33',
} as const
type Finish = keyof typeof p2StoragePalette
type StorageFill = VoxelFill<Finish>
type AddSolid = (origin: Vec3, author: (fill: StorageFill) => void, yaw?: number, roll?: number) => void

export function authorP2Storage(add: AddSolid, opening: { x: number, z: readonly [number, number], height: number }) {
  // Each rack module shares the same shelf spacing. Props sit on the authored
  // shelves and can be rearranged without creating extra render entities.
  const shelves = [.14, .76, 1.38, 2.04]
  const rack = (key: 'sideRack' | 'backRack') => {
    const { pos, span, depth, height, yaw } = p2Fixtures[key]
    const metal = key === 'backRack'
    const upright = metal ? 'p2-metal' : 'p2-wood'
    add(pos, fill => {
      for (const side of [-1, 1]) for (const edge of [-1, 1]) {
        const x = side * (span / 2 - .073), z = edge * (depth / 2 - .058)
        fill(upright, [x,height / 2 - .16,z], [.072,height - .32,.070])
        for (const y of shelves) {
          fill('p2-dark', [x,y-.065,z], [.091,.084,.093])
          fill(metal ? 'p2-rust' : 'p2-worn', [x,y-.055,z+.042], [.027,.04,.02])
        }
        fill('p2-dark', [x,.047,z], [.087,.094,.089])
      }
      for (const y of shelves) {
        fill(upright, [0,y-.069,depth / 2-.058], [span-.08,.075,.062])
        for (let row = 0; row < 4; row++) {
          const plank = (depth - .106) / 4
          const z = (row - 1.5) * plank
          fill(row === 1 ? 'p2-worn' : 'p2-wood', [0,y-.026,z], [span-.075,.052,plank-.016])
          fill('p2-dark', [span*(row%2 ? -.23 : .18),y,z], [span*.27,.018,.020])
        }
      }
    }, yaw)
  }
  function place(key: keyof typeof p2Fixtures, [x,y,z]: Vec3, author: (fill: StorageFill) => void, yaw = 0, roll = 0) {
    const fixture = p2Fixtures[key]
    const c = Math.cos(fixture.yaw), s = Math.sin(fixture.yaw)
    add([fixture.pos[0]+x*c+z*s,y,fixture.pos[2]+z*c-x*s],author,fixture.yaw+yaw,roll)
  }
  function crate(fill: StorageFill, w: number, h: number, d: number, cardboard = false) {
    const timber = cardboard ? 'p2-paper' : 'p2-wood'
    fill(timber,[0,h/2,0],[w,h,d])
    if (cardboard) {
      fill('p2-dark',[0,h*.90,d/2],[w*.24,.045,.019])
      fill('p2-cloth',[-w*.18,h*.65,d/2],[w*.21,.068,.018])
      fill('p2-worn',[0,h,.003],[w*.24,.019,d])
      fill(null,[w*.43,h,d*.44],[w*.18,.052,d*.22])
      return
    }
    for (const y of [.046,h-.046]) {
      fill('p2-worn',[0,y,0],[w+.016,.092,d+.022])
    }
    for (const x of [-w*.42,w*.42]) {
      fill('p2-worn',[x,h/2,d/2],[.073,h-.15,.025])
    }
    for (const x of [-w*.23,0,w*.23]) {
      fill('p2-dark',[x,h/2,d/2],[.018,h-.18,.023])
    }
    fill('p2-dark',[0,h-.12,d/2],[w*.33,.042,.024])
    fill(null,[w*.39,h,d*.41],[w*.19,.066,d*.26])
  }
  const can = (fill: StorageFill, h: number, w: number, label = false) => {
    fill('p2-metal',[0,h/2,0],[w,h,w*.68])
    fill('p2-metal',[0,h/2,0],[w*.68,h,w])
    fill('p2-dark',[0,h,0],[w*.76,.036,w*.76])
    fill(label ? 'p2-paper' : 'p2-rust',[0,h*.52,w*.34],[w*.8,h*.32,.015])
  }
  const folded = (fill: StorageFill, w: number, d: number) => {
    for (let i = 0; i < 3; i++) {
      const height = .063 + i*.009
      fill(i === 1 ? 'p2-dark' : 'p2-cloth',[(i%2)*.024,.038+i*.06,(i%2)*.026],[w-i*.041,height,d-i*.055])
      fill('p2-worn',[.015,.037+i*.06,d*.46-i*.027],[w*.84-i*.034,.019,.027])
    }
  }

  rack('sideRack')
  rack('backRack')
  for (const [key,x,y,z,w,h,d,cardboard,angle] of [
    ['sideRack',-.47,.14,.00,.62,.47,.47,false,-.08],
    ['sideRack',.41,.14,.02,.43,.34,.41,true,.04],
    ['sideRack',.53,.76,.04,.48,.33,.42,true,-.05],
    ['sideRack',-.40,1.38,-.01,.56,.39,.40,true,.08],
    ['sideRack',-.47,2.04,-.01,.42,.34,.37,true,-.11],
    ['backRack',.76,.14,.02,.58,.39,.38,false,-.07],
    ['backRack',-.73,.76,.01,.48,.36,.37,true,.03],
    ['backRack',.32,.76,.01,.57,.39,.36,false,.05],
    ['backRack',.72,1.38,-.01,.46,.43,.33,false,.11],
    ['backRack',-.54,2.04,-.025,.52,.36,.31,true,-.10],
    ['crates',.43,0,.025,.80,.63,.53,false,-.09],
    ['crates',.46,.63,-.045,.62,.57,.44,false,.025],
    ['crates',-.52,0,-.035,.54,.42,.49,true,.13],
  ] as const) place(key,[x,y,z],fill=>crate(fill,w,h,d,cardboard),angle)

  for (const [key,x,y,w,d] of [
    ['sideRack',.40,2.04,.63,.36], ['sideRack',.46,1.38,.62,.36],
    ['backRack',-.67,.14,.68,.32], ['backRack',.13,1.38,.54,.31],
  ] as const) place(key,[x,y,.025],fill=>folded(fill,w,d),.07)
  for (const [key,x,y,z,h,w] of [
    ['sideRack',-.50,.76,.10,.22,.105],['sideRack',-.35,.76,.05,.18,.12],
    ['sideRack',-.18,.76,.00,.25,.087],['backRack',-.67,1.38,.04,.24,.139],
    ['backRack',-.46,1.38,-.07,.18,.108],['backRack',.61,2.04,.05,.25,.117],
    ['backRack',.77,2.04,.07,.18,.099],['backRack',-.07,.14,.09,.25,.22],
  ] as const) place(key,[x,y,z],fill=>can(fill,h,w,w<.15))
  place('sideRack',[.30,1.37,.292],fill=>{
    for (let i=0;i<15;i++) {
      const width = .031
      const drop = .35 + .25*Math.sin(i*.225) + (i%4)*.024
      const z = .008 + (i%3)*.012
      fill(i%4 ? 'p2-cloth' : 'p2-worn',[(i-7)*width,-drop/2,z],[width,drop,.028])
      if (i%3===0) fill('p2-dark',[(i-7)*width,-drop*.66,z+.013],[.015,drop*.48,.016])
    }
  })

  const locker = p2Fixtures.locker
  add(locker.pos,fill=>{
    fill('p2-dark',[0,1.08,-.014],[1.02,2.10,.558])
    fill('p2-metal',[0,2.117,-.014],[1.03,.055,.573])
    for (const x of [-.257,.257]) {
      fill('p2-metal',[x,1.08,.278],[.476,1.976,.049])
      fill('p2-dark',[x*.19,1.01,.308],[.036,.24,.027])
      fill('p2-worn',[x*.19,.98,.318],[.028,.045,.018])
      for (let i=0;i<4;i++) fill('p2-dark',[x,1.76-i*.045,.296],[.20,.022,.025])
      for (let i=0;i<8;i++) {
        const y = .14+i*.22
        fill('p2-rust',[x + (i%4-.5)*.069 -.05,y,.290],[.039+(i%3)*.027,.045+(i%2)*.021,.033])
      }
    }
    for (const x of [-.46,.46]) fill('p2-rust',[x,.11,.297],[.07,.19,.036])
  },locker.yaw)

  place('crates',[-.47,.42,-.038],fill=>{
    fill('p2-metal',[0,.092,0],[.44,.185,.29])
    fill('p2-rust',[0,.183,0],[.454,.04,.30])
    for (const x of [-.132,.132]) fill('p2-worn',[x,.144,.152],[.038,.066,.029])
    fill('p2-dark',[0,.253,0],[.18,.036,.044])
    for (const x of [-.072,.072]) fill('p2-dark',[x,.217,0],[.030,.058,.042])
  },.07)
  place('crates',[-.66,0,-.247],fill=>{
    for (let i=0;i<10;i++) {
      const y = .13+i*.154, z = .048-i*.009
      for (const x of [-.205,.205]) fill(i%4 ? 'p2-wood' : 'p2-worn',[x,y,z],[.066,.167,.071])
      if (i>0 && i%2===0) fill('p2-worn',[0,y,z],[.42,.062,.072])
    }
    fill('p2-cloth',[.29,.19,.04],[.13,.24,.086])
    fill('p2-wood',[.29,.84,-.04],[.043,1.13,.042])
  })
  place('backRack',[.45,1.38,.032],fill=>{
    for (let i=0;i<6;i++) {
      const y = .03+i*.028
      const w = .20-i*.012
      fill('p2-cloth',[0,y,0],[w,.033,.20])
      fill(null,[0,y,0],[w-.055,.053,.145])
    }
  })

  // The room-facing plaster is applied to the existing lintel. Chips just
  // outside the opening and at the floor leave the crouch envelope intact.
  const [near,far] = opening.z
  const center = (near + far) / 2
  const lintelFace = opening.x - .127
  add([lintelFace,0,center],fill=>{
    fill('p2-plaster',[0,2.18,0],[.030,1.60,far-near])
    for (let i=0;i<14;i++) {
      const z = (i-6.5)*.104
      const lip = .086+(i*7%9)*.021
      fill('p2-brick',[.003,opening.height+.046+lip/2,z],[.047,lip,.086])
      fill('p2-plaster',[-.020,1.44+(i%4)*.038,z],[.020,.185,.104])
      if (i%3===1) fill('p2-dark',[-.032,1.49+i*.018,z],[.017,.27,.017])
    }
  })
  for (const side of [-1,1]) {
    const z = side<0 ? near : far
    for (let i=0;i<12;i++) {
      const y = .13 + i*.137
      const w = .044+(i*5%7)*.018
      const pz = z+side*(w/2+.022)
      add([opening.x-.095,y,pz],fill=>{
        fill('p2-brick',[0,0,0],[.106,.083,w])
        fill('p2-plaster',[-.050,.035,side*.027],[.025,.055,w*.82])
        fill('p2-dark',[-.061,-.036,side*.012],[.014,.017,w*.68])
      })
    }
  }
  for (let i=0;i<18;i++) {
    const z = i%2 ? near+.075+(i%5)*.037 : far-.045-(i%5)*.035
    const x = .385-(i*11%19)*.035
    add([x,0,z],fill=>{
      fill(i%3 ? 'p2-brick' : 'p2-plaster',[0,.019,0],[.044+(i%4)*.014,.039,.038+(i%3)*.028])
      fill('p2-plaster',[.016,.043,-.008],[.027,.022,.025])
    },i*.77)
  }

  // Mottled wall paper and flat worn patches are concentrated along the racks
  // and the opening. Loose papers and grit stay small and non-blocking.
  for (const [x,z,yaw] of [[.510,14.8,-Math.PI/2],[-3.907,15.57,Math.PI/2],[-.74,16.913,Math.PI]] as const) {
    add([x,0,z],fill=>{
      for (let i=0;i<12;i++) {
        const u = (i*7%13-6)*.054
        const y = .14+i*.038
        fill(i%3 ? 'p2-plaster' : 'p2-dark',[u,y,.001],[.073,.12+(i%5)*.04,.017])
        fill('p2-damp',[u,.07+i*.013,.010],[.049,.093,.018])
      }
    },yaw)
  }
  for (const [x,z,w,d] of [[-.25,16.29,.44,.53],[-.72,15.67,.31,.50],[-2.35,14.67,.30,.65],[-3.07,13.71,.25,.71],[-1.71,15.36,.23,.32]] as const) {
    add([x,-.013,z],fill=>{
      for (let i=0;i<7;i++) {
        const offset = (i*5%7-3)*.042
        fill('p2-damp',[(i-3)*w/8,0,offset],[w/8+.02,.012,d*(.48+(i*7%11)*.046)])
      }
    })
  }
  for (let i=0;i<21;i++) {
    const x = i%2 ? -3.06+(i%4)*.12 : -.54-(i%5)*.13
    const z = 12.53+(i*17%31)*.11
    add([x,-.011,z],fill=>{
      fill(i%3 ? 'p2-paper' : 'p2-worn',[0,0,0],[.09+(i%4)*.023,.014,.074+(i%5)*.015])
      fill(null,[.046,.003,.032],[.052,.031,.048])
    },i*.53)
  }
}
