import type { Vec3 } from '../src/graybox.ts'
import { collapseApproach, collapseExtension, collapseDoor, collapseWindow, collapseWindows, ruinRoofHeight, ruinRoofOpenings } from '../src/house-blockout.ts'
import type { VoxelFill } from './opening/voxel-surface.ts'

export const p3CollapseOwner = 'house-ruin-p3-collapse'
export const p3CollapsePalette = {
  'p3-wood': '#675240',
  'p3-worn': '#88725b',
  'p3-mold': '#4b4b3d',
  'p3-brick': '#795648',
  'p3-mortar': '#777468',
  'p3-slate': '#5b686c',
  'p3-damp': '#4b3d33',
  'p3-glass': '#576878',
  'p3-sky': '#3e5067',
} as const
type Finish = keyof typeof p3CollapsePalette
type Fill = VoxelFill<Finish | 'rain' | 'spark' | 'iron' | 'paper' | 'cloth' | 'red'>
type Add = (origin: Vec3, author: (fill: Fill) => void, yaw?: number, roll?: number, owner?: string) => void

export function authorP3Collapse(add: Add) {
  const roof = ruinRoofOpenings.find(opening => opening.id === 'collapse')!
  const [west, east] = roof.x
  const [north, south] = roof.z
  let seed = 1047
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x100000000
  }
  const beam = (from: Vec3, to: Vec3, wide: number, deep: number) => {
    const dx = to[0]-from[0], dy = to[1]-from[1], dz = to[2]-from[2]
    const run = Math.hypot(dx,dz)
    const length = Math.hypot(run,dy)
    const middle: Vec3 = [(from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2]
    const split = Math.min(.22,length*.15)
    add(middle, fill => {
      fill('p3-wood', [0,0,0], [length-split,wide,deep])
      for (const side of [-1,1]) for (let i=0;i<6;i++) {
        const y = (i%3-1)*wide/3
        const z = (i<3 ? -1 : 1)*deep/4
        const tail = split*(.38+random()*.74)
        const tip = side*((length-split)/2+tail)
        fill('p3-wood',[tip-side*tail/2,y,z],[tail+.018,wide/3,deep/2])
        fill('p3-worn',[tip,y,z],[.022,wide/3,deep/2])
      }
      for (let i=0;i<8;i++) {
        const x = (random()-.5)*(length-split)*.76
        const stripe = length*(.09+random()*.16)
        fill(i%3 ? 'p3-mold' : 'p3-worn', [x,(i%7-3)*wide/8,deep*.50],[stripe,.018,.019])
        fill(i%3 ? 'p3-worn' : 'p3-mold',[-x*.8,wide*.50,(i%3-1)*deep/4],[stripe,.018,.029])
      }
      fill(null,[-length*.32,wide/2,deep*.41],[split,.08,deep*.37])
    },Math.atan2(-dz,dx),Math.atan2(dy,run))
  }
  // Rafters still fastened to the torn roof and rafters that have fallen into
  // the room share the same splintered cross section.
  const beams: readonly [Vec3,Vec3,number,number][] = [
    [[.82,3.06,12.30],[3.92,3.00,12.57],.23,.20],
    [[1.02,3.05,13.49],[2.53,2.61,13.70],.24,.22],
    [[3.97,3.03,13.81],[2.88,2.84,13.96],.19,.18],
    [[.88,3.07,14.96],[3.95,2.92,14.80],.22,.19],
    [[2.16,3.08,11.94],[2.04,2.97,15.46],.14,.11],
    [[3.55,3.07,15.44],[3.50,2.81,14.21],.12,.10],
    [[.84,2.78,13.61],[3.46,.47,14.84],.31,.29],
    [[3.74,2.69,12.83],[1.14,.40,14.47],.25,.30],
    [[.81,2.12,12.18],[2.79,.40,14.42],.23,.25],
    [[1.04,.39,14.65],[3.40,1.17,13.66],.26,.25],
    [[3.83,1.17,13.10],[2.25,.27,15.23],.19,.19],
    [[2.78,.24,14.98],[3.78,.72,15.09],.18,.22],
    [[1.15,.22,14.88],[2.59,.63,14.68],.15,.18],
  ]
  for (const piece of beams) beam(...piece)

  // Irregular edges cantilever a short distance past the intact roof slabs.
  for (let i=0;i<19;i++) {
    const x = west+.09+i*(east-west-.18)/18
    const inv = i%2 ? 1 : -1
    const z = inv>0 ? north : south
    const overhang = .13+random()*.25
    add([x,ruinRoofHeight-.16,z],fill=>{
      fill('p3-wood',[0,-.044,inv*overhang*.25],[.128,.11,overhang+.06])
      fill('p3-mortar',[.014,-.095,inv*overhang*.09],[.143,.063,overhang*.70])
      fill('p3-slate',[-.012,.105,inv*overhang*.29],[.158,.076,overhang])
    })
  }
  for (const x of [west,east]) for (let i=0;i<9;i++) {
    const inward = x===west ? 1 : -1
    const reach = .10+random()*.25
    const z = north+.16+i*(south-north-.34)/8
    add([x,3.02,z],fill=>{
      fill('p3-wood',[inward*reach*.21,-.025,0],[reach,.105,.19])
      fill('p3-slate',[inward*reach*.14,.115,.02],[reach*.93,.069,.23])
      fill('p3-mortar',[inward*reach*.16,-.079,-.019],[reach*.75,.058,.15])
    })
  }

  // The approach's half-height brick stump steers the first turn. The
  // rest of the route runs beside the open room at the chipped footing.
  const [turnWest,turnEast] = collapseApproach.x
  const [turnNear,turnFar] = collapseApproach.z
  add([(turnWest+turnEast)/2,0,(turnNear+turnFar)/2],fill=>{
    for (let course=0;course<10;course++) {
      const count = course<4 ? 4 : course<7 ? 3 : course<9 ? 2 : 1
      for (let i=0;i<count;i++) {
        const z = -.266+i*.170
        const y = .079+course*.154
        const x = (i+course)%3===2 ? -.023 : .012
        fill('p3-mortar',[x,y-.064,z],[.275,.035,.163])
        fill('p3-brick',[x,y,z],[.28+(i%3)*.018,.124,.163])
        fill(null,[x-.145,y+.060,z+.068],[.067,.054,.063])
      }
    }
    fill('p3-mortar',[-.126,.425,-.135],[.049,.84,.27])
  })
  // A stepped pile carries the heavier material nearer the room center.
  // All pieces at the corridor edge rest on the floor or on a masonry course.
  for (let i=0;i<71;i++) {
    const x = .91+random()*2.94
    const edge = x<1.48 ? 15.40 : x<3.22 ? 15.53 : 15.35
    const extension = x < collapseApproach.x[0] ? 0 : collapseExtension
    const z = i<27 ? edge+extension-.09-random()*.42 : 12.03+random()*(3.08+extension)
    const w = .16+random()*.34
    const d = .15+random()*.27
    const h = .074+random()*(i<27 ? .16 : .43)
    const finish = i%4===0 ? 'p3-brick' : i%4===1 ? 'p3-slate' : 'p3-mortar'
    add([x,0,z],fill=>{
      fill(finish,[0,h*.36,0],[w,h*.72,d])
      fill(finish,[-w*.08,h*.74,d*.04],[w*.63,h*.45,d*.73])
      fill(null,[w*.43,h*.68,-d*.40],[w*.36,h*.52,d*.31])
      if (i%3===2) {
        fill('p3-slate',[-w*.10,h*.95,d*.06],[w*.59,.061,d*.81])
        fill('p3-mold',[-w*.20,h*.99,d*.25],[w*.21,.025,d*.29])
      }
    },random()*Math.PI)
  }
  for (let i=0;i<7;i++) {
    const x = 1.35+i*.29
    const footing = .21+(i%3)*.12
    add([x,footing,13.22+(i%2)*.48],fill=>{
      fill('p3-mortar',[0,-footing/2,0],[.28,footing,.70])
      for (let row=0;row<4;row++) {
        const z = -.32+row*.19
        fill('p3-slate',[row*.024,row*.068,z],[.33+row*.048,.082,.23])
        fill('p3-mortar',[-.07,row*.068+.05,z+.063],[.13,.037,.12])
        fill(null,[.15,row*.068+.018,z-.085],[.091,.092,.11])
      }
    },i*.43,.08)
  }
  // A split cabinet and loose books are partly buried below the fallen beams.
  add([1.22,.12,14.60],fill=>{
    for (const x of [-.36,.35]) fill('p3-wood',[x,.50,.01],[.083,.99,.56])
    for (const y of [.09,.44,.77]) fill('p3-worn',[-.036,y,0],[.70,.066,.54])
    fill('p3-mold',[0,.53,-.23],[.75,.98,.079])
    fill(null,[.31,.77,.18],[.34,.13,.29])
    fill('p3-wood',[.09,.22,.25],[.43,.27,.068])
    fill('iron',[.12,.25,.297],[.12,.025,.022])
  },.63,-.21)
  add([3.04,.38,13.32],fill=>{
    for (const x of [-.38,.38]) fill('p3-wood',[x,.50,0],[.067,1.05,.32])
    for (const y of [.12,.53,.89]) fill('p3-worn',[0,y,0],[.83,.057,.33])
    fill(null,[.32,.88,.10],[.26,.11,.18])
  },-.51,.44)
  add([2.15,.026,15.67],fill=>{
    fill('paper',[-.021,0,0],[.24,.025,.16])
    fill('p3-worn',[-.025,-.01,0],[.25,.016,.18])
    fill('cloth',[.053,.012,.025],[.092,.041,.13])
  },-.24)
  add([3.12,.045,15.49],fill=>{
    fill('cloth',[0,.105,0],[.21,.24,.16])
    fill('red',[0,.26,0],[.21,.17,.15])
    for (const x of [-.084,.084]) fill('red',[x,.36,.005],[.07,.07,.07])
    fill('paper',[0,.23,.08],[.09,.06,.017])
  },.49,-.19)

  for (const [i,{left,right,sill,top}] of collapseWindows.entries()) {
    const x = (left+right)/2
    const w = right-left
    const y = (sill+top)/2
    add([x,0,16.94+collapseExtension],fill=>{
      fill('p3-worn',[0,sill-.003,-.033],[w+.14,.106,.21])
      fill('p3-wood',[0,top+.008,0],[w+.10,.094,.147])
      for (const dx of [-w/2,w/2]) {
        fill('p3-wood',[dx,y,-.029],[.082,top-sill,.123])
        fill('p3-mold',[dx,y-.22,-.091],[.024,.38,.022])
      }
      fill('p3-wood',[i%2 ? -.07 : .10,y,.025],[.045,top-sill,.084])
      fill('p3-wood',[.12,1.43,.026],[w*.61,.051,.082])
      // Small disconnected pane remnants leave an outdoor sight line.
      for (let step=0;step<9;step++) {
        const width=.038+(8-step)*.027
        fill('p3-glass',[-w/2+.055+width/2,sill+.11+step*.055,.051],[width,.058,.018])
      }
      for (let step=0;step<6;step++) {
        const width=.041+(5-step)*.035
        fill('p3-glass',[w/2-.045-width/2,top-.10-step*.051,.051],[width,.052,.018])
      }
    })
    const slope = [.26,-.30,.13][i]!
    for (const [h,roll,length] of [[1.53,slope,w+.21],[i===1 ? 1.75 : 1.14,-slope*.54,w*.84]] as const) {
      add([x,h,16.86+collapseExtension],fill=>{
        fill('p3-wood',[0,0,0],[length,.132,.10])
        fill(null,[length*.48,.081,0],[.134,.09,.116])
        fill('p3-worn',[-length*.08,-.037,-.054],[length*.61,.020,.019])
        fill('p3-mold',[length*.16,.041,-.054],[length*.42,.033,.018])
        for (const end of [-1,1]) fill('iron',[end*length*.39,.014,-.054],[.026,.029,.025])
      },0,roll)
    }
  }
  add([3.42,0,16.91+collapseExtension],fill=>{
    for (let i=0;i<31;i++) {
      const x=-1.85+i*.123
      const h=.78+(i%8)*.018
      fill(i%5===0?'p3-mold':'p3-wood',[x,h/2,-.024],[.117,h,.045])
      fill('p3-damp',[x,.12+(i%5)*.037,-.049],[.043,.13+(i%4)*.07,.017])
    }
    fill('p3-worn',[0,.86,-.046],[3.91,.058,.062])
    fill('p3-mold',[0,.065,-.055],[3.91,.084,.078])
    for (let i=0;i<26;i++) {
      const x=-1.94+random()*3.9
      const y=2.26+random()*.59
      fill(i%3 ? 'p3-mortar' : 'p3-mold',[x,y,-.008],[.08+random()*.13,.031+random()*.082,.022])
    }
  })
  for (let i=0;i<17;i++) {
    const x=1.24+random()*3.83, z=15.87+collapseExtension+random()*.98
    add([x,-.014,z],fill=>{
      for (let strip=0;strip<4;strip++) {
        fill('p3-damp',[(strip-1.5)*.065,0,(strip%3-1)*.035],[.070,.014,.18+random()*.31])
      }
    })
  }
  for (let i=0;i<18;i++) {
    const x=1.82+random()*2.12, z=15.56+collapseExtension+random()*.24
    add([x,.01,z],fill=>{
      fill(i%3 ? 'p3-mortar' : 'p3-worn',[0,0,0],[.043+random()*.12,.025,.052+random()*.10])
    },i*.94)
  }

  const [doorX, , doorZ] = collapseDoor.center
  add([doorX,0,doorZ+.074], fill=>{
    for (const dx of [-.572,.572]) fill('p3-worn',[dx,1.07,0],[.084,2.14,.118])
    fill('p3-worn',[0,2.19,0],[1.21,.105,.13])
    fill('p3-mold',[0,.017,0],[1.17,.033,.185])
  })
  add([0,0,0], fill=>{
    fill('p3-wood',[0,0,0],[1.065,2.12,.133])
    for (const side of [-1,1]) {
      for (const x of [-.473,.473]) fill('p3-worn',[x,0,side*.061],[.116,2.12,.044])
      for (const y of [-.929,-.19,.939]) fill('p3-worn',[0,y,side*.063],[.96,.112,.045])
      for (const [y,h] of [[.36,.90],[-.57,.59]]) {
        fill('p3-damp',[0,y!,side*.073],[.75,h!,.022])
        fill('p3-wood',[0,y!,side*.085],[.69,h!-.065,.024])
      }
      fill('iron',[-.413,-.12,side*.084],[.055,.16,.032])
      fill('iron',[-.365,-.085,side*.106],[.12,.027,.051])
    }
  },0,0,collapseDoor.id)

  // Local outdoor backdrops sit behind the openings and outside their lights.
  add([2.44,5.53,13.66],fill=>fill('p3-sky',[0,0,0],[3.83,.021,4.26]))
  add([3.37,2.15,19.05+collapseExtension],fill=>fill('p3-sky',[0,0,0],[6.44,4.24,.022]))
  for (let i=0;i<72;i++) {
    const x=1.65+random()*3.72
    const y=.38+random()*3.16
    const z=17.21+collapseExtension+random()*.61
    add([x,y,z],fill=>fill('rain',[0,0,0],[.014,.11+random()*.16,.014]),0,.14,'house-ruin-rain')
  }
  for (let i=0;i<13;i++) {
    add([collapseWindow.x+(i%5)*.032,2.52-i*.085,18.1+collapseExtension],fill=>fill('spark',[0,0,0],[.039,.11,.03]),0,0,'house-v5-lightning')
  }
}
