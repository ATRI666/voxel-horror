import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { bedroomCollisionBlocks, collapseDoor, collapseWindow, crawlOpening, exitKey, frontDoor, houseBlocks, houseDecor, lowerFloor, openingObstacles, sisterDoor, studyDoor } from '../src/house-blockout.ts'
import { bedroomDoor } from '../src/opening.ts'

const target = resolve(process.argv[2] ?? 'design/docs')
mkdirSync(target, { recursive: true })
const upper = {
  title: 'Voxel Horror V5 · 二楼无顶白模',
  level: 0, bounds: [-8.6, 10.8, -.4, 17.65],
  paths: [[[-1.65, 7.7], [-1.65, 10.22], [-2.15, 10.22], [-2.15, 13.8], [-1.4, 13.8], [-1.4, 16.05], [4.73, 16.05], [4.73, 10.23], [6.75, 10.23], [6.75, 14.9]]],
  labels: [[-3.0,3.5,'男主卧室'],[2.48,7.0,'妹妹卧室'],[6.6,5.4,'书房'],[-2.9,14.9,'储物间'],
    [2.4,13.36,'不可通行坍塌'],[3.4,16.62,'底边窄廊'],[7.1,13.05,'楼梯 ↓'],[-3.05,11.0,'攀爬破口'],[-.65,16.62,'低顶']],
  markers: [[2.72,17,'交叉封窗'],[4.73,collapseDoor.center[2],'房门']],
}
const lower = {
  title: 'Voxel Horror V5 · 一楼无顶白模',
  level: lowerFloor, bounds: [-4.5, 10.15, 4.45, 22.95],
  paths: [[[6.75,13.8],[6.75,16.32],[2.9,16.32],[2.9,18.95],[7.2,18.95],[7.2,21.15],[.23,21.15]],
    [[2.9,16.32],[-2.15,16.32],[-2.15,19.05],[-2.75,19.59]]],
  labels: [[-2.4,9,'客厅封闭'],[1.75,10.85,'餐厅封闭'],[6.8,8.75,'厨房封闭'],[6.7,15.15,'楼梯通道'],
    [-.6,16,'主走廊'],[-2.25,18.53,'杂物间'],[2.9,19.62,'玄关隔间'],[7.75,17.1,'永久封路'],[3.9,21.7,'L 形出口走廊']],
  markers: [[exitKey.center[0],exitKey.center[2],'钥匙'],[frontDoor.center[0],frontDoor.center[2],'上锁大门']],
}
const doors = [bedroomDoor, sisterDoor, studyDoor, collapseDoor, frontDoor]
const blocks = [...houseBlocks, ...houseDecor, ...openingObstacles, ...bedroomCollisionBlocks, ...doors]
const round = value => value.toFixed(2)
for (const [index, plan] of [upper, lower].entries()) {
  const [left, right, north, south] = plan.bounds
  const scale = 58
  const width = (right - left) * scale + 48
  const height = (south - north) * scale + 140
  const px = x => (x - left) * scale + 24
  const py = z => (z - north) * scale + 86
  const visible = blocks.filter(block => {
    const [, y] = block.center
    const top = y + block.size[1] / 2
    const bottom = y - block.size[1] / 2
    if (block.id.startsWith('house-link-') || block.id.includes('ceiling') || block.id.endsWith('header-0')) return false
    if (block.id.startsWith('house-stair-tread')) return true
    if (block.surface === 'floor') return Math.abs(top - plan.level) < .01
    return bottom < plan.level + 2.3 && top > plan.level + .001
  })
  const layer = block => block.surface === 'floor' || block.id.startsWith('house-stair-tread') ? 0 : block.surface === 'door' ? 2 : 1
  const rects = visible.sort((a, b) => layer(a) - layer(b)).map(block => {
    const [x,,z] = block.center
    const [w,,d] = block.size
    const fill = block.id.includes('pile') || block.id.includes('-core') ? '#aba49c'
      : block.id === 'house-promise-mantle' || block.id === 'house-2f-crouch-passage' ? '#b5a189'
        : block.surface === 'floor' ? '#efede7' : block.surface === 'door' ? '#789481'
          : block.surface === 'wall' ? '#585751' : '#d2cbc0'
    return `<rect x="${round(px(x-w/2))}" y="${round(py(z-d/2))}" width="${round(w*scale)}" height="${round(d*scale)}" fill="${fill}" stroke="#5a534850" stroke-width=".8"/>`
  }).join('')
  const routes = plan.paths.map((points, route) =>
    `<polyline points="${points.map(([x,z]) => `${round(px(x))},${round(py(z))}`).join(' ')}" fill="none" stroke="${route ? '#467d78' : '#ab6828'}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${route ? '6 6' : 'none'}"/>`
  ).join('')
  const labels = plan.labels.map(([x,z,label]) => `<text x="${round(px(x))}" y="${round(py(z))}" text-anchor="middle" font-size="14" fill="#232520" style="paint-order:stroke;stroke:#f8f5ee;stroke-width:3;stroke-linejoin:round">${label}</text>`).join('')
  const markers = plan.markers.map(([x,z,label]) => `<circle cx="${round(px(x))}" cy="${round(py(z))}" r="5" fill="#18736b"/><text x="${round(px(x)+10)}" y="${round(py(z)-10)}" font-size="13" fill="#145752" style="paint-order:stroke;stroke:#faf8f3;stroke-width:3">${label}</text>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#faf8f3"/><g font-family="Microsoft YaHei, sans-serif"><text x="26" y="41" font-size="26" font-weight="700" fill="#282a25">${plan.title}</text><text x="27" y="65" font-size="14" fill="#5f6254">实装碰撞坐标投影　橘色主线${index ? '　青色虚线为寻钥匙支路' : ''}</text><g>${rects}</g><g>${routes}</g><g>${labels}${markers}</g></g></svg>`
  writeFileSync(resolve(target, `voxel-v5-floor-${index === 0 ? 2 : 1}.svg`), svg)
}
