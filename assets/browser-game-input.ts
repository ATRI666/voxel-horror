const shortcutCodes = ['KeyR', 'KeyW', 'KeyT', 'KeyN', 'KeyL', 'KeyS', 'KeyP', 'KeyF', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract']
const scrollCodes = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function bindBrowserGameInput(root: HTMLElement, port: MessagePort | undefined) {
  const listeners = new AbortController()
  const options = { signal: listeners.signal, capture: true }
  const keyboard = (navigator as Navigator & {
    keyboard?: { lock(codes: string[]): Promise<void>; unlock(): void }
  }).keyboard
  const start = document.createElement('button')
  const fullscreen = document.createElement('button')
  const pause = document.createElement('button')
  const keyboardLock = document.createElement('button')
  const toolbar = document.createElement('div')
  toolbar.style.cssText = 'position:absolute;top:16px;right:16px;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100% - 32px);pointer-events:none'
  for (const button of [start, fullscreen, pause, keyboardLock]) {
    button.type = 'button'
    button.style.cssText = 'pointer-events:auto;padding:6px 10px;color:#f2ece2;background:#263741;border:1px solid #a5bcc1;border-radius:4px;cursor:pointer'
    toolbar.append(button)
  }
  start.textContent = '开始游戏'
  fullscreen.textContent = '全屏游戏'
  pause.textContent = '暂停游戏'
  keyboardLock.textContent = '锁定游戏快捷键'
  root.append(toolbar)

  let active = false
  let canvas: HTMLCanvasElement | null = null
  let ownedLock = false
  let wasFullscreen = false
  let generation = 0
  const locked = () => canvas !== null && document.pointerLockElement === canvas
  const refresh = () => {
    start.hidden = active
    fullscreen.hidden = active || Boolean(document.fullscreenElement) || !document.fullscreenEnabled
    pause.hidden = !active || locked()
    // Embedded previews use the normal event fallback.
    keyboardLock.hidden = !active || locked() || !document.fullscreenElement || window.top !== window || !keyboard?.lock
  }
  const releaseKeyboard = () => {
    generation++
    keyboard?.unlock?.()
  }
  const stop = () => {
    if (active) port?.postMessage({ channel: 'voxel-horror/input-active', active: false })
    active = false
    releaseKeyboard()
    if (locked()) document.exitPointerLock()
    ownedLock = false
    refresh()
  }
  const begin = (full: boolean) => {
    canvas = document.querySelector('canvas')
    if (!canvas) return
    if (canvas.tabIndex < 0) canvas.tabIndex = 0
    canvas.focus({ preventScroll: true })
    active = true
    start.textContent = '继续游戏'
    port?.postMessage({ channel: 'voxel-horror/input-active', active: true })
    try { void canvas.requestPointerLock?.()?.catch(refresh) } catch { /* Window mode still accepts input. */ }
    if (full) void document.documentElement.requestFullscreen?.().catch(refresh)
    refresh()
  }
  start.addEventListener('click', () => begin(false), options)
  fullscreen.addEventListener('click', () => begin(true), options)
  pause.addEventListener('click', stop, options)
  const requestKeyboard = async () => {
    if (!active || window.top !== window || !document.fullscreenElement || !keyboard?.lock) return
    canvas?.focus({ preventScroll: true })
    const request = ++generation
    try {
      await keyboard.lock([...shortcutCodes, 'F5'])
      if (request !== generation || !active || !document.fullscreenElement || !document.hasFocus()) releaseKeyboard()
    } catch { refresh() }
  }
  keyboardLock.addEventListener('click', requestKeyboard, options)
  window.addEventListener('blur', stop, options)
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop() }, options)
  document.addEventListener('fullscreenchange', () => {
    const full = Boolean(document.fullscreenElement)
    if (wasFullscreen && !full) stop()
    if (full && !wasFullscreen) void requestKeyboard()
    wasFullscreen = full
    refresh()
  }, options)
  document.addEventListener('pointerlockchange', () => {
    if (locked() && !active) document.exitPointerLock()
    if (ownedLock && !locked()) stop()
    ownedLock = locked()
    refresh()
  }, options)
  document.addEventListener('pointerlockerror', refresh, options)
  document.addEventListener('fullscreenerror', refresh, options)
  document.addEventListener('focusin', event => {
    if (active && event.target !== canvas && event.target !== keyboardLock) stop()
  }, options)

  const inGame = (event: Event) => active && !document.hidden && document.hasFocus() &&
    !event.composedPath().some(target => target instanceof HTMLElement &&
      (target.matches('input, textarea, select, button') || target.isContentEditable)) &&
    (locked() || (event instanceof MouseEvent ? event.composedPath().includes(canvas!) : document.activeElement === canvas))
  document.addEventListener('keydown', event => {
    if (!inGame(event)) return
    if (event.code === 'Escape') { stop(); return }
    const modified = event.ctrlKey || event.metaKey
    if (event.cancelable && (scrollCodes.includes(event.code) || event.code === 'F5' ||
        (modified && shortcutCodes.includes(event.code)))) event.preventDefault()
  }, options)
  const mouseDefault = (event: MouseEvent) => {
    if (event.cancelable && inGame(event) && (event.type === 'contextmenu' || event.button > 0)) event.preventDefault()
  }
  for (const type of ['mousedown', 'pointerup', 'auxclick', 'contextmenu'] as const) {
    document.addEventListener(type, mouseDefault, options)
  }
  document.addEventListener('pointerdown', event => {
    // Preserve the middle-button mouse event used by ForgeAX for windowed look.
    if (event.button >= 2) mouseDefault(event)
  }, options)
  document.addEventListener('wheel', event => {
    if (event.cancelable && inGame(event)) event.preventDefault()
  }, { ...options, passive: false })
  port?.postMessage({ channel: 'voxel-horror/input-active', active: false })
  refresh()
  return () => {
    stop()
    listeners.abort()
    toolbar.remove()
  }
}
