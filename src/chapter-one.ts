import { collapseWindow, frontDoor, lowerFloor, stairs } from './house-blockout.ts'
import { bedroomDoor, bedroomExitDuration, bedroomReactionTime, bedroomSealProgress, bedroomWalkOutTime, boardStart, doorCloseTime } from './opening.ts'
import { scareCue } from './scare.ts'
import type { Player } from './graybox.ts'

export const chapterChannel = 'voxel-horror/chapter-one'
export const chapterLines = {
  surprise: ['……诶？', 2, 1.05],
  confusion: ['等一下……这是怎么回事？', 2, 2.15],
  slamReaction: ['什么声音？！', 3, 1.3],
  sealed: ['不对……我刚刚明明还在房间里……', 2, 2.55],
  call: ['喂！你在楼下吗？', 2, 1.6],
  unanswered: ['……别吓我啊。', 2, 1.45],
  decide: ['总之……先下楼看看吧。', 2, 1.9],
  collapse: ['这里……到底发生过什么？', 1, 2.1],
  thunderReaction: ['呃——！……只是打雷吗？', 3, 2.15],
  sister: ['喂？你在里面吗？……回答我啊。', 1, 2.4],
  sisterBlocked: ['该死……被堵住了。', 1, 1.65],
  stairs: ['她刚才说……会在楼下等我。', 1, 2.2],
  living: ['明明刚才还好好的……', 1, 1.9],
  storage: ['应该能从这里绕过去……', 1, 1.9],
  exit: ['那边……是出口吗？', 1, 1.7],
  anyone: ['……有人吗？', 4, 1.55],
  scream: ['——啊！', 5, .58],
} as const
export type ChapterLine = keyof typeof chapterLines
export type ChapterCue = ChapterLine | 'hinge' | 'slam' | 'board-1' | 'board-2' | 'board-3' | 'thunder'

export function chapterCues(p: Player, elapsed: number, triedSister: boolean): ChapterCue[] {
  const opening = p.opening
  if (!opening || !['reveal', 'tutorial', 'explore'].includes(opening.phase)) return []
  const cues: ChapterCue[] = []
  const add = (condition: boolean, cue: ChapterCue) => { if (condition) cues.push(cue) }
  if (p.housePhase !== 'explore') {
    if (p.housePhase === 'scare') {
      add(p.scareTime >= scareCue.doorStart, 'anyone')
      add(p.scareTime >= scareCue.screamStart, 'scream')
    }
    return cues
  }
  const revealTime = opening.phase === 'reveal' ? opening.time : bedroomExitDuration
  add(revealTime >= bedroomReactionTime, 'surprise')
  add(revealTime >= bedroomWalkOutTime, 'confusion')
  if (opening.phase === 'reveal') {
    add(opening.time >= doorCloseTime, 'hinge')
    add(opening.time >= boardStart, 'slam')
    for (const [i, cue] of (['board-1', 'board-2', 'board-3'] as const).entries()) {
      add(bedroomSealProgress(opening, i) >= .98, cue)
    }
    add(opening.time >= boardStart+.25, 'slamReaction')
    return cues
  }
  add(elapsed >= bedroomExitDuration+.95, 'sealed')
  add(elapsed >= bedroomExitDuration+3.70, 'call')
  add(elapsed >= bedroomExitDuration+7.30, 'unanswered')
  add(elapsed >= bedroomExitDuration+9.00, 'decide')
  const upstairs = p.y >= -.08
  const downstairs = p.y <= lowerFloor + .14
  add(upstairs && p.x > .96 && p.x < 5.4 && p.z > 15.35 && p.z < collapseWindow.z, 'collapse')
  if (p.collapseLightningAge !== null) {
    add(p.collapseLightningAge >= .30, 'thunder')
    add(p.collapseLightningAge >= .66, 'thunderReaction')
  }
  add(triedSister, 'sister')
  add(triedSister, 'sisterBlocked')
  add(upstairs && p.x > stairs.left && p.x < stairs.right && p.z > stairs.opening-.8 && p.z < stairs.slopeStart+.25, 'stairs')
  // In Chapter One the living room openings are blocked. Use the first close view from the hall.
  add(downstairs && p.x < -.6 && p.z > 15.70 && p.z < 17.72, 'living')
  add(downstairs && p.x < -.8 && p.z > 18.8 && p.z < 22.5, 'storage')
  add(downstairs && Math.abs(p.z-frontDoor.center[2]) < 1.55 && p.x > .4 && p.x < 10.9, 'exit')
  return cues
}

export const chapterDoorAudio = bedroomDoor.center
