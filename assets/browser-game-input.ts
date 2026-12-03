import { titleStartChannel } from '../src/opening.ts'

const shortcutCodes = ['KeyR', 'KeyW', 'KeyT', 'KeyN', 'KeyL', 'KeyS', 'KeyP', 'KeyF', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract']
const scrollCodes = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function bindBrowserGameInput(root: HTMLElement, port: MessagePort | undefined, settingsPanel?: HTMLElement) {
  const listeners = new AbortController()
  const options = { signal: listeners.signal, capture: true }
  const keyboard = (navigator as Navigator & {
    keyboard?: { lock(codes: string[]): Promise<void>; unlock(): void }
  }).keyboard
  const button = (text: string) => {
    const element = document.createElement('button')
    element.type = 'button'
    element.textContent = text
    element.style.cssText = 'pointer-events:auto;padding:10px 18px;color:#f2ece2;background:#1b262ee6;border:1px solid #a5bcc18c;border-radius:5px;cursor:pointer;font:500 16px/1.4 system-ui,sans-serif;letter-spacing:.08em'
    return element
  }
  const keyboardLock = button('锁定游戏快捷键')
  keyboardLock.style.cssText = 'pointer-events:auto;padding:6px 10px;color:#f2ece2;background:#263741;border:1px solid #a5bcc1;border-radius:4px;cursor:pointer;font:500 13px/1.4 system-ui,sans-serif;letter-spacing:0'
  const toolbar = document.createElement('div')
  toolbar.style.cssText = 'position:absolute;top:16px;right:16px;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100% - 32px);pointer-events:none'
  toolbar.append(keyboardLock)

  // Title card: the three keys the player sees before the story starts.
  const titleLayer = document.createElement('div')
  titleLayer.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:2'
  const titleCard = document.createElement('div')
  titleCard.style.cssText = 'display:grid;gap:12px;justify-items:stretch;width:min(72vw,268px)'
  const start = button('开始游戏')
  const titleFullscreen = button('全屏')
  const titleSettings = button('设置')
  titleCard.append(start, titleFullscreen, titleSettings)
  titleLayer.append(titleCard)

  // Esc menu: dim plate whose buttons float above the settings panel.
  const menuLayer = document.createElement('div')
  menuLayer.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;pointer-events:none;z-index:3;background:#05060780'
  const menuCard = document.createElement('div')
  menuCard.style.cssText = 'display:grid;gap:12px;justify-items:stretch;width:min(72vw,268px)'
  const resume = button('继续游戏')
  const menuFullscreen = button('全屏')
  const menuSettings = button('设置')
  const quit = button('退出游戏')
  menuCard.append(resume, menuFullscreen, menuSettings, quit)
  menuLayer.append(menuCard)

  root.append(toolbar, titleLayer, menuLayer)

  let active = false
  let started = false
  let settingsPeek = false
  let canvas: HTMLCanvasElement | null = null
  let ownedLock = false
  let wasFullscreen = false
  let generation = 0
  const locked = () => canvas !== null && document.pointerLockElement === canvas
  const refreshSettings = () => {
    // The settings card only appears while the 设置 key is toggled on.
    if (settingsPanel) settingsPanel.hidden = !settingsPeek
  }
  const refresh = () => {
    titleLayer.style.display = started ? 'none' : 'grid'
    // An inline `display` beats the [hidden] UA rule, so the layers toggle display directly.
    menuLayer.style.display = active ? 'none' : started ? 'grid' : 'none'
    keyboardLock.hidden = !active || locked() || !document.fullscreenElement || window.top !== window || !keyboard?.lock
    menuFullscreen.textContent = document.fullscreenElement ? '退出全屏' : '全屏'
    refreshSettings()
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
    if (started) menuLayer.style.display = 'grid'
    refresh()
  }
  const begin = (full: boolean) => {
    canvas = document.querySelector('canvas')
    if (!canvas) return
    if (canvas.tabIndex < 0) canvas.tabIndex = 0
    canvas.focus({ preventScroll: true })
    active = true
    menuLayer.style.display = 'none'
    refreshSettings()
    port?.postMessage({ channel: 'voxel-horror/input-active', active: true })
    try { void canvas.requestPointerLock?.()?.catch(refresh) } catch { /* Window mode still accepts input. */ }
    if (full) void document.documentElement.requestFullscreen?.().catch(refresh)
    refresh()
  }
  const startGame = () => {
    canvas = document.querySelector('canvas')
    if (!canvas) return
    started = true
    settingsPeek = false
    // The pack fades out, holds black and hands the fade to the wake take.
    port?.postMessage({ channel: titleStartChannel })
    begin(false)
  }
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen?.().catch(refresh)
    else void document.documentElement.requestFullscreen?.().catch(refresh)
  }
  start.addEventListener('click', startGame, options)
  titleFullscreen.addEventListener('click', toggleFullscreen, options)
  titleSettings.addEventListener('click', () => { settingsPeek = !settingsPeek; refreshSettings() }, options)
  resume.addEventListener('click', () => begin(false), options)
  menuFullscreen.addEventListener('click', toggleFullscreen, options)
  menuSettings.addEventListener('click', () => { settingsPeek = !settingsPeek; refreshSettings() }, options)
  quit.addEventListener('click', () => window.location.reload(), options)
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
  if (settingsPanel) settingsPanel.hidden = true
  port?.postMessage({ channel: 'voxel-horror/input-active', active: false })
  refresh()
  return () => {
    stop()
    listeners.abort()
    toolbar.remove()
    titleLayer.remove()
    menuLayer.remove()
  }
}
