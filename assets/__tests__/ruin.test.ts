import { describe, expect, it } from 'vitest'
import { bedroomExposure, insideProtectedBedroom, ruinAdaptationSeconds, ruinApertures, ruinExposure, ruinRevealed, ruinWeather, ruinZone } from '../../src/ruin.ts'
import { bedroomPoint, openingSpawn, startOpening, tutorialMantleHeight } from '../../src/opening.ts'
import { collapseDoor, exitRoofOpening, houseBlocks, lowerFloor, ruinRoofHeight, ruinRoofOpenings, stairs } from '../../src/house-blockout.ts'
import { startGamePlayer, updatePlayer, type Controls } from '../../src/graybox.ts'
import { angleDelta } from '../../src/crawl-look.ts'
import { sisterPhantomDoorSwing, sisterPhantomDoorTime, sisterPhantomPose, sisterPhantomRunEnd, sisterPhantomStart } from '../../src/sister-phantom.ts'
import { chapterCues } from '../../src/chapter-one.ts'
import { scareCue } from '../../src/scare.ts'

describe('protected bedroom and ruin boundaries', () => {
  const crawlControls: Controls = {
    side: 0, forward: 0, lookX: 0, lookY: 0, crouch: true, interact: false, jump: false, sprint: false,
  }
  const crawlSetup = () => {
    const start = startGamePlayer()
    return { ...start, x: .18, y: 0, z: 16.43, yaw: Math.PI / 2, pitch: .02,
      opening: { ...start.opening!, phase: 'tutorial' as const, tip: 2 } }
  }
  it('limits held crawl look on the fixed passage axis and restores full look after reversing out', () => {
    let ordinary = updatePlayer(crawlSetup(), crawlControls, 1 / 60)
    for (let i = 0; i < 28; i++) ordinary = updatePlayer(ordinary, { ...crawlControls, lookX: 200 }, 1 / 60)
    expect(ordinary.crawlLook).toBeNull()
    let player = updatePlayer(crawlSetup(), crawlControls, 1 / 60)
    for (let i = 0; i < 55; i++) player = updatePlayer(player, { ...crawlControls, forward: 1 }, 1 / 60)
    expect(player.x).toBeGreaterThan(.76)
    for (let i = 0; i < 40; i++) player = updatePlayer(player, { ...crawlControls, lookX: 150, lookY: -150 }, 1 / 60)
    expect(player.crawlLook?.axis).toBe(Math.PI / 2)
    expect(angleDelta(player.yaw, Math.PI / 2)).toBeCloseTo(Math.PI / 4)
    expect(player.pitch).toBeCloseTo(-25 * Math.PI / 180)
    for (let i = 0; i < 40; i++) player = updatePlayer(player, { ...crawlControls, lookX: -150, lookY: 150 }, 1 / 60)
    expect(angleDelta(player.yaw, Math.PI / 2)).toBeCloseTo(-Math.PI / 4)
    expect(player.pitch).toBeCloseTo(30 * Math.PI / 180)
    for (let i = 0; i < 95; i++) player = updatePlayer(player, { ...crawlControls, forward: -1 }, 1 / 60)
    expect(player.x).toBeLessThan(.21)
    expect(player.crawlLook).toBeNull()
  })
  it('starts the phantom on the storage-floor touchdown and opens and closes the far door once', () => {
    const approach = { ...crawlSetup(), x: -2.15, z: 10.94, yaw: Math.PI }
    const neutral = { ...crawlControls, crouch: false }
    let player = updatePlayer(approach, { ...neutral, jump: true }, 1 / 60)
    for (let i = 0; i < 60; i++) player = updatePlayer(player, neutral, 1 / 60)
    expect(player.y).toBe(tutorialMantleHeight)
    expect(player.sisterPhantomAge).toBeNull()
    expect(player.sisterPhantomStaged).toBe(true)
    for (let i = 0; i < 150 && player.y > 0; i++) {
      expect(player.sisterPhantomAge).toBeNull()
      player = updatePlayer(player, { ...neutral, forward: 1 }, 1 / 60)
    }
    expect(player.y).toBe(0)
    expect(player.sisterPhantomAge).toBe(0)
    for (let i = 0; i < 255; i++) player = updatePlayer(player, neutral, 1 / 60)
    expect(player.sisterPhantomAge).toBe(sisterPhantomDoorTime)
    expect(player.sisterPhantomDoorPlayed).toBe(true)
    const restarted = updatePlayer({ ...player, housePhase: 'complete' }, { ...crawlControls, restart: true }, 1 / 60)
    expect(restarted.sisterPhantomAge).toBeNull()
    expect(restarted.sisterPhantomStaged).toBe(false)
    expect(restarted.crawlLook).toBeNull()
  })
  it('stages the same pose after a fresh start and runs immediately on touchdown regardless of aim', () => {
    for (const yaw of [0, Math.PI / 2, Math.PI]) {
      const falling = { ...crawlSetup(), x: -2.16, y: .02, z: 12.62, grounded: false, verticalSpeed: -2, yaw }
      const player = updatePlayer(falling, { ...crawlControls, lookY: 110 }, 1 / 60)
      expect(player.sisterPhantomAge).toBe(0)
    }
    expect(sisterPhantomPose(0).at).toEqual(sisterPhantomStart)
    expect(sisterPhantomPose(.12).at[0]).toBeGreaterThan(sisterPhantomStart[0])
    for (const age of [.4, 1.04, 1.7, 2.9, 3.25]) {
      const { at, yaw } = sisterPhantomPose(age)
      const next = sisterPhantomPose(age + .001).at
      const dx = next[0] - at[0], dz = next[2] - at[2]
      expect((-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / Math.hypot(dx, dz)).toBeGreaterThan(.99)
    }
    expect(sisterPhantomPose(2.86).at[2]).toBeCloseTo(collapseDoor.center[2])
    expect(sisterPhantomDoorSwing(2.86)).toBe(1)
    expect(sisterPhantomDoorSwing(sisterPhantomDoorTime)).toBe(0)
    expect(sisterPhantomPose(sisterPhantomRunEnd).at[2]).toBeLessThan(collapseDoor.center[2])
  })
  it('aligns the chapter cues with the closing door, delayed thunder and finale', () => {
    const start = startGamePlayer()
    const reveal = (time: number) => chapterCues({ ...start, opening: { ...start.opening!, phase: 'reveal', time } }, time, false)
    expect(reveal(2.20)).toEqual([])
    expect(reveal(2.84)).toEqual([])
    expect(reveal(2.85)).toEqual(['surprise'])
    expect(reveal(3.89)).toEqual(['surprise'])
    expect(reveal(3.90)).toEqual(['surprise', 'confusion'])
    expect(reveal(5.6)).toContain('hinge')
    expect(reveal(5.6)).not.toContain('slam')
    expect(reveal(6.4)).toEqual(expect.arrayContaining(['slam', 'board-1', 'board-2', 'board-3', 'slamReaction']))
    const explore = { ...start, opening: { ...start.opening!, phase: 'explore' as const } }
    expect(chapterCues({ ...explore, collapseLightningAge: .29 }, 22, false)).not.toContain('thunder')
    expect(chapterCues({ ...explore, collapseLightningAge: .4 }, 22, false)).toContain('thunder')
    expect(chapterCues({ ...explore, housePhase: 'scare', scareTime: scareCue.screamStart }, 22, false)).toEqual(['anyone', 'scream'])
    expect(chapterCues(start, 20, false)).toEqual([])
  })
  it('reveals the lit ruin before the player crosses the bedroom threshold', () => {
    const closed = { x: -1.65, y: 0, z: 8.3, opening: { ...startOpening(), phase: 'leave' as const } }
    const opening = { ...closed, opening: { ...closed.opening, phase: 'reveal' as const } }
    expect(ruinRevealed(closed)).toBe(false)
    expect(insideProtectedBedroom(opening)).toBe(true)
    expect(ruinRevealed(opening)).toBe(true)
    expect(ruinZone(opening)).toBe('corridor')
    expect(ruinApertures(opening)).toBe(ruinApertures({ ...opening, z: 9.3 }))
  })
  it('protects the waking room and ensuite, without classifying the dining floor as bedroom', () => {
    expect(insideProtectedBedroom({...openingSpawn,y:0})).toBe(true)
    const [x,y,z]=bedroomPoint([-8.25,0,13.32])
    expect(insideProtectedBedroom({x,y,z})).toBe(true)
    expect(insideProtectedBedroom({x:.6,y:lowerFloor,z:8.6})).toBe(false)
    expect(insideProtectedBedroom({x:-1.65,y:0,z:9.3})).toBe(false)
  })
  it('keeps the stair landing and both foyer openings clear of furniture', () => {
    for(const [x,z] of [[2.9,17.47],[6.8,15.9],[5.6,18.95]]) {
      const furniture=houseBlocks.filter(b=>b.surface==='furniture'||b.surface==='fixture')
      expect(furniture.filter(b=>Math.abs(x!-b.center[0])<b.size[0]/2+.27&&Math.abs(z!-b.center[2])<b.size[2]/2+.27&&Math.abs(lowerFloor+.8-b.center[1])<b.size[1]/2+.75)).toEqual([])
    }
    expect(stairs.left).toBe(5.5)
  })
  it('fades the single window flash and cues delayed thunder', () => {
    expect(ruinWeather(null)).toEqual({flash:0,thunder:-1})
    expect(ruinWeather(.02).flash).toBeGreaterThan(.5)
    expect(ruinWeather(.02).thunder).toBe(-1)
    expect(ruinWeather(.26).flash).toBe(0)
    expect(ruinWeather(.26).thunder).toBe(0)
    expect(ruinWeather(20)).toEqual({flash:0,thunder:-1})
  })
  it('leaves real gaps above the corridor and stairs inside an otherwise covered roof', () => {
    const roof = houseBlocks.filter(b => b.id.startsWith('house-ruin-ceiling-'))
    const covered = (x: number, z: number) => roof.some(b =>
      Math.abs(x - b.center[0]) < b.size[0] / 2 && Math.abs(z - b.center[2]) < b.size[2] / 2)
    for (const { x, z } of ruinRoofOpenings) {
      expect(covered((x[0] + x[1]) / 2, (z[0] + z[1]) / 2)).toBe(false)
    }
    expect(covered(0, 10.5)).toBe(true)
    expect(covered(6.75, 15)).toBe(true)
    expect(roof.every(b => b.center[1] + b.size[1] / 2 === ruinRoofHeight)).toBe(true)
  })
  it('keeps the narrow exit roof opening clear of rendered slabs', () => {
    const { x, z } = exitRoofOpening
    const centerX = (x[0] + x[1]) / 2
    const centerZ = (z[0] + z[1]) / 2
    const slabs = houseBlocks.filter(b => b.id.startsWith('house-ruin-exit-ceiling-'))
    expect(slabs).toHaveLength(4)
    expect(slabs.some(b => Math.abs(centerX - b.center[0]) < b.size[0] / 2 && Math.abs(centerZ - b.center[2]) < b.size[2] / 2)).toBe(false)
  })

  it('fades into a bounded exposure over three seconds', () => {
    expect(ruinExposure(0)).toBe(bedroomExposure)
    expect(ruinExposure(1)).toBeGreaterThan(bedroomExposure)
    expect(ruinExposure(2)).toBeGreaterThan(ruinExposure(1))
    expect(ruinExposure(ruinAdaptationSeconds)).toBeCloseTo(1.27, 8)
    expect(ruinExposure(60)).toBe(ruinExposure(ruinAdaptationSeconds))
  })

  it('reserves one of the four spot shadows for the flashlight in every ruin sector', () => {
    expect(ruinApertures({ ...openingSpawn, y: 0 })).toHaveLength(0)
    const hall = ruinApertures({ x: -1.65, y: 0, z: 10 })
    const living = ruinApertures({ x: 2, y: lowerFloor, z: 14 })
    const collapse = ruinApertures({ x: 2.7, y: 0, z: 16 })
    const exit = ruinApertures({ x: 2, y: lowerFloor, z: 21.15 })
    for (const group of [hall, collapse, living, exit]) {
      expect(new Set(group).size).toBe(3)
      expect(group).toContain('house-ruin-roof-stairs')
    }
    expect(hall).toContain('house-ruin-west-window')
    expect(collapse).toContain('house-ruin-storm')
    expect(collapse).toContain('house-ruin-roof-collapse')
    expect(ruinApertures({ x: -.4, y: 0, z: 16 })).not.toContain('house-ruin-roof-collapse')
    expect(living).toContain('house-ruin-dining-ray')
    expect(exit).toContain('house-ruin-roof-exit')
  })
})
