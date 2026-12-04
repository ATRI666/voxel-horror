const yawLimit = Math.PI / 4
const pitchUp = 25 * Math.PI / 180
const pitchDown = 30 * Math.PI / 180
const transitionSeconds = .30
export type CrawlPassage = 'Crawl_Loop' | 'Pipe_Crawl_Loop'
export type CrawlLook = { passage: CrawlPassage; axis: number; progress: number; offset: number }
export const angleDelta = (angle: number, axis: number) => Math.atan2(Math.sin(angle - axis), Math.cos(angle - axis))
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))

export function crawlLookStep(previous: CrawlLook | null, passage: CrawlPassage | undefined, axis: number,
  yaw: number, pitch: number, lookX: number, lookY: number, elapsed: number, maxDown: number) {
  let crawl = previous
  if (passage && crawl?.passage !== passage) {
    const offset = angleDelta(yaw, axis)
    crawl = { passage, axis, progress: 0, offset }
  }
  if (crawl) {
    const progress = clamp(crawl.progress + (passage ? 1 : -1) * elapsed / transitionSeconds, 0, 1)
    crawl = progress || passage ? { ...crawl, progress } : null
  }
  if (!crawl) return { crawl, yaw: (yaw + lookX) % (2 * Math.PI), pitch: clamp(pitch + lookY, -1.45, maxDown) }

  const weight = crawl.progress ** 2 * (3 - 2 * crawl.progress)
  const sensitivity = 1 - .25 * weight
  // An unwrapped offset cannot pass through the back edge of the shrinking interval.
  const limit = Math.PI * (1 - weight) + yawLimit * weight
  const offset = clamp(crawl.offset + lookX * sensitivity, -limit, limit)
  return {
    crawl: { ...crawl, offset }, yaw: (crawl.axis + offset) % (2 * Math.PI),
    pitch: clamp(pitch + lookY * sensitivity, -1.45 * (1 - weight) - pitchUp * weight,
      maxDown * (1 - weight) + pitchDown * weight),
  }
}
