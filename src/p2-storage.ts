import type { Block, Vec3 } from './graybox.ts'

// All bounds stay outside the center aisle and the eastbound crawl approach.
export const p2Fixtures = {
  sideRack: { pos: [-3.55, 0, 12.94], span: 1.80, depth: .68, height: 2.54, yaw: Math.PI / 2 },
  locker: { pos: [-3.55, 0, 14.62], span: 1.08, depth: .66, height: 2.15, yaw: Math.PI / 2 },
  backRack: { pos: [-2.50, 0, 16.64], span: 2.52, depth: .50, height: 2.48, yaw: Math.PI },
  crates: { pos: [.13, 0, 13.92], span: 1.94, depth: .72, height: 1.30, yaw: -Math.PI / 2 },
} as const satisfies Record<string, { pos: Vec3, span: number, depth: number, height: number, yaw: number }>

export const p2StorageColliders: Block[] = Object.entries(p2Fixtures).map(([name, fixture]) => {
  const sideFacing = Math.abs(fixture.yaw) === Math.PI / 2
  const [x, , z] = fixture.pos
  return {
    id: `house-2f-p2-${name.toLowerCase()}-collider`,
    center: [x, fixture.height / 2, z],
    size: [sideFacing ? fixture.depth : fixture.span, fixture.height, sideFacing ? fixture.span : fixture.depth],
    surface: 'dark',
  }
})
