import { AssetGuid } from '@forgeax/engine/pack/guid'
import { definePack, definePackageId } from '@forgeax/engine/pack/source'
import type { Plugin } from '@forgeax/engine/plugin'
import type {} from '@forgeax/engine/app'
import { ok } from '@forgeax/engine/types'
import { defaultLookSensitivity, lookSettingsChannel, maxLookSensitivity, minLookSensitivity } from '../src/graybox.ts'
import { actions, actionNames, canBindKey, defaultKeyBindings, keyBindingsChannel, keyBindingsStorage, keyLabel, readKeyBindings, type Action } from '../src/key-bindings.ts'
import { installOpeningHud } from './opening/opening-hud.ts'
import { bindBrowserGameInput } from './browser-game-input.ts'
import { houseChannel } from '../src/house-blockout.ts'
import { scareChannel, scareShape, type ScareOverlay } from '../src/scare.ts'
import { rushScareAudioBase64 } from './scare/rush-scare.wav.base64.ts'
import { createGameAudioBus, installRuinAudio } from './ruin-audio.ts'
import { silhouetteMarkup } from './scare/silhouette.ts'

const packageId = definePackageId('3121aef7-7698-4fe8-a18c-2ae4cd913304')
export const uiRootGuid = AssetGuid.format(AssetGuid.derive(packageId, 'plugin/frontend'))

export const guide: Plugin = {
  name: 'voxel-horror/controls',
  inject: ['gameHost'],
  apply(ctx) {
    const host = ctx.gameHost
    const root = host?.uiRoot
    if (!root) throw new Error('Voxel Horror requires the frontend UI root')
    ctx.effect(function* () {
      const guide = document.createElement('div')
      guide.style.cssText = 'position:absolute;inset:0;pointer-events:none;user-select:none;color:#f2ece2;font:500 14px/1.5 system-ui,sans-serif'
      const panel = document.createElement('section')
      panel.hidden = true
      panel.setAttribute('aria-label', '设置')
      panel.style.cssText = 'position:absolute;left:20px;bottom:20px;max-width:calc(100% - 40px);box-sizing:border-box;padding:10px 14px;background:#111a21e8;border:1px solid #a5bcc15c;border-radius:6px;pointer-events:auto;z-index:4'
      const controls = document.createElement('div')
      const look = document.createElement('div')
      look.style.opacity = '0.8'
      const settings = document.createElement('button')
      settings.type = 'button'
      settings.textContent = '鼠标灵敏度'
      settings.style.cssText = 'pointer-events:auto;margin-top:6px;padding:4px 8px;color:inherit;background:#263741;border:1px solid #a5bcc15c;border-radius:4px;cursor:pointer'
      settings.setAttribute('aria-expanded', 'false')
      const keySettings = document.createElement('button')
      keySettings.type = 'button'
      keySettings.textContent = '更改键位'
      keySettings.style.cssText = settings.style.cssText + ';margin-left:8px'
      keySettings.setAttribute('aria-expanded', 'false')
      const keyPanel = document.createElement('section')
      keyPanel.hidden = true
      keyPanel.setAttribute('aria-label', '键位设置')
      keyPanel.style.cssText = 'pointer-events:auto;margin:6px 0 10px;max-height:52vh;overflow:auto'
      const keyRows = document.createElement('div')
      keyRows.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:4px 12px'
      const message = document.createElement('div')
      message.setAttribute('role', 'status')
      const resetKeys = document.createElement('button')
      resetKeys.type = 'button'
      resetKeys.textContent = '恢复默认'
      resetKeys.style.cssText = settings.style.cssText
      keyPanel.append(keyRows, message, resetKeys)
      const port = host?.presentationPort ?? host?.port
      let bindings = readKeyBindings(null)
      try {
        bindings = readKeyBindings(JSON.parse(window.localStorage.getItem(keyBindingsStorage) ?? 'null'))
      } catch {
        // Defaults also work when embedded storage is unavailable.
      }
      let pendingAction: Action | undefined
      const keyButtons = new Map<Action, HTMLButtonElement>()
      const labels = (action: Action) => bindings[action].map(keyLabel).join(' / ')
      const showKeys = () => {
        for (const [action, button] of keyButtons) {
          button.textContent = pendingAction === action ? '按下新键' : labels(action)
          button.setAttribute('aria-label', `${actionNames[action]}：${button.textContent}`)
        }
        const movement = (['forward', 'left', 'backward', 'right'] as const).map(labels).join(' ')
        renderHouse()
        openingHud.render()
        controls.textContent = `${movement} 移动 · ${labels('sprint')} 疾跑 · ${labels('crouch')} 蹲伏 · ${labels('jump')} 跳跃／翻越／攀爬 · ${labels('interact')} 开门 · ${labels('flashlight')} 手电筒`
      }
      const sendKeys = () => port?.postMessage({ channel: keyBindingsChannel, bindings, editing: !keyPanel.hidden })
      const saveKeys = () => {
        try {
          window.localStorage.setItem(keyBindingsStorage, JSON.stringify(bindings))
          return true
        } catch {
          return false
        }
      }
      for (const action of actions) {
        const row = document.createElement('div')
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px'
        const label = document.createElement('span')
        label.textContent = actionNames[action]
        const button = document.createElement('button')
        button.type = 'button'
        button.style.cssText = settings.style.cssText + ';margin-top:0'
        row.append(label, button)
        keyRows.append(row)
        keyButtons.set(action, button)
        button.addEventListener('click', () => {
          pendingAction = action
          showKeys()
          message.textContent = '按下新键，或按 Esc 取消。'
        })
      }
      const setKeyPanelOpen = (open: boolean) => {
        keyPanel.hidden = !open
        pendingAction = undefined
        keySettings.setAttribute('aria-expanded', String(open))
        message.textContent = '选择一个操作来修改按键。'
        showKeys()
        sendKeys()
      }
      keySettings.addEventListener('click', () => setKeyPanelOpen(Boolean(keyPanel.hidden)))
      resetKeys.addEventListener('click', () => {
        bindings = { ...defaultKeyBindings }
        pendingAction = undefined
        showKeys()
        sendKeys()
        message.textContent = saveKeys() ? '已恢复默认键位。' : '已恢复默认，当前浏览器无法保存。'
      })
      const captureKey = (event: KeyboardEvent) => {
        if (keyPanel.hidden || (!pendingAction && event.code !== 'Escape')) return
        event.preventDefault()
        event.stopImmediatePropagation()
        if (event.repeat) return
        if (event.code === 'Escape') {
          if (!pendingAction) {
            setKeyPanelOpen(false)
            keySettings.focus()
            return
          }
          pendingAction = undefined
          message.textContent = '已取消改键。'
          showKeys()
          return
        }
        const action = pendingAction
        if (!action) return
        if (!canBindKey(event.code) || event.altKey || event.metaKey ||
          (event.ctrlKey && !event.code.startsWith('Control')) ||
          (event.shiftKey && !event.code.startsWith('Shift'))) {
          message.textContent = '请按一个可用的单键。'
          return
        }
        const conflict = actions.find(other => other !== action && bindings[other].includes(event.code))
        if (conflict) {
          message.textContent = `${keyLabel(event.code)} 已用于${actionNames[conflict]}，请换一个键。`
          return
        }
        bindings = { ...bindings, [action]: [event.code] }
        pendingAction = undefined
        showKeys()
        sendKeys()
        message.textContent = saveKeys() ? '已保存键位。' : '键位已生效，当前浏览器无法保存。'
      }
      window.addEventListener('keydown', captureKey, true)
      yield () => window.removeEventListener('keydown', captureKey, true)
      const adjustment = document.createElement('label')
      adjustment.hidden = true
      adjustment.style.cssText = 'pointer-events:auto;margin-left:8px'
      const slider = document.createElement('input')
      slider.type = 'range'
      slider.min = String(minLookSensitivity)
      slider.max = String(maxLookSensitivity)
      slider.step = '5'
      slider.value = String(defaultLookSensitivity)
      slider.setAttribute('aria-label', '鼠标灵敏度')
      const value = document.createElement('output')
      value.textContent = `${slider.value}%`
      adjustment.append(slider, value)
      settings.addEventListener('click', () => {
        adjustment.hidden = !adjustment.hidden
        settings.setAttribute('aria-expanded', String(!adjustment.hidden))
        if (!adjustment.hidden) slider.focus()
      })
      slider.addEventListener('input', () => {
        value.textContent = `${slider.value}%`
        port?.postMessage({ channel: lookSettingsChannel, value: slider.valueAsNumber })
      })
      const update = () => {
        const locked = host?.controlMode?.read() === 'pointer-locked'
        settings.hidden = locked
        keySettings.hidden = locked
        if (locked) {
          if (!keyPanel.hidden) setKeyPanelOpen(false)
          adjustment.hidden = true
          settings.setAttribute('aria-expanded', 'false')
        }
        look.textContent = locked
          ? 'Esc 释放鼠标并打开设置'
          : '点击场景锁定鼠标，或按住鼠标中键转向'
      }
      const crosshair = document.createElement('div')
      crosshair.setAttribute('aria-hidden', 'true')
      crosshair.style.cssText = 'position:absolute;left:50%;top:50%;width:5px;height:5px;transform:translate(-50%,-50%);border:1px solid #f2ece2;border-radius:50%;box-shadow:0 0 3px #000'
      const hint = document.createElement('div')
      hint.style.cssText = 'position:absolute;top:calc(50% + 18px);width:100%;text-align:center;text-shadow:0 1px 5px #000'
      const blackout = document.createElement('div')
      blackout.hidden = true
      blackout.style.cssText = 'position:absolute;inset:0;background:#000;align-content:center;text-align:center'
      // The take's overlay: a pure-black doorway, her silhouette, and the black
      // that eats the frame. All three are positioned from the engine's numbers.
      const scareLayer = document.createElement('div')
      scareLayer.hidden = true
      scareLayer.dataset.scareLayer = ''
      scareLayer.setAttribute('aria-hidden', 'true')
      scareLayer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none'
      const doorVoid = document.createElement('div')
      doorVoid.dataset.scareDoor = ''
      doorVoid.style.cssText = 'position:absolute;inset:0;background:#000'
      const figure = document.createElement('div')
      figure.dataset.scareFigure = ''
      figure.style.cssText = 'position:absolute;transform-origin:50% 100%'
      figure.innerHTML = silhouetteMarkup
      const swallow = document.createElement('div')
      swallow.dataset.scareSwallow = ''
      swallow.style.cssText = 'position:absolute;inset:0;background:#000;opacity:0'
      scareLayer.append(doorVoid, figure, swallow)
      let houseHint: unknown
      let housePhase: unknown
      const note = document.createElement('section')
      note.setAttribute('role', 'dialog')
      note.setAttribute('aria-label', '妹妹贴在门上的纸条')
      note.hidden = true
      note.style.cssText = 'position:absolute;inset:0;align-content:center;justify-items:center;background:#0c0d10ce;pointer-events:none'
      const paper = document.createElement('div')
      paper.style.cssText = 'position:relative;width:min(84vw,460px);box-sizing:border-box;padding:36px 36px 24px;background:#eadcbb;color:#4c3d2c;box-shadow:0 8px 35px #000b;transform:rotate(-1deg);font:clamp(19px,3vw,29px)/1.75 "KaiTi","STKaiti","Microsoft YaHei",serif;white-space:pre-line'
      paper.textContent = '哥哥：\n钥匙放在杂物间了。\n不要又忘记了哦！'
      const tape = document.createElement('div')
      tape.style.cssText = 'position:absolute;top:-10px;left:38%;width:24%;height:22px;background:#ae936679;transform:rotate(-4deg)'
      const heart = document.createElement('span')
      heart.textContent = '♡'
      heart.style.cssText = 'display:block;text-align:right;color:#98635c;font-size:36px;line-height:1'
      const dismissNote = document.createElement('div')
      dismissNote.style.cssText = 'margin-top:22px;text-align:center;font-size:14px;color:#e5dbcc'
      paper.append(tape, heart)
      note.append(paper, dismissNote)
      const renderHouse = () => {
        const hints = {
          link: `${labels('interact')} 打开住宅测试入口`,
          locked: '门前的废墟挡住了去路',
          'storage-open': `${labels('interact')} 打开杂物间`,
          'storage-close': `${labels('interact')} 关闭杂物间`,
          'collapse-open': `${labels('interact')} 打开房门`,
          'collapse-close': `${labels('interact')} 关上房门`,
          'try-lock': `${labels('interact')} 检查入户门`,
          'no-key': '门锁住了，去一楼杂物间找钥匙',
          note: `门锁住了 · ${labels('interact')} 阅读纸条`,
          key: `${labels('interact')} 拾取入户门钥匙`,
          finish: `${labels('interact')} 打开入户门`,
        }
        hint.textContent = note.hidden && typeof houseHint === 'string' && Object.hasOwn(hints, houseHint)
          ? hints[houseHint as keyof typeof hints] : ''
        dismissNote.textContent = `去一楼杂物间找钥匙 · ${labels('interact')} 收起纸条`
        blackout.hidden = housePhase !== 'blackout' && housePhase !== 'complete'
        blackout.textContent = housePhase === 'complete' ? `住宅白盒体验结束 · 按 ${labels('restart')} 返回测试房间` : ''
      }
      const receiveHouse = ({ data }: MessageEvent) => {
        if (data?.channel !== houseChannel) return
        houseHint = data.hint
        housePhase = data.phase
        note.hidden = data.noteOpen !== true
        renderHouse()
      }
      // Decode during the first input gesture so the rush never waits on media playback.
      let audio: AudioContext | undefined
      let gameAudio: DynamicsCompressorNode | undefined
      let scream: AudioBuffer | undefined
      let activeScream: AudioBufferSourceNode | undefined
      const unlockScream = () => {
        if (!audio) {
          audio = new AudioContext()
          gameAudio = createGameAudioBus(audio)
          const bytes = Uint8Array.from(atob(rushScareAudioBase64), char => char.charCodeAt(0))
          void audio.decodeAudioData(bytes.buffer).then(buffer => { scream = buffer }).catch(() => {})
        }
        if (audio.state !== 'running') void audio.resume().catch(() => {})
      }
      window.addEventListener('pointerdown', unlockScream)
      window.addEventListener('keydown', unlockScream)
      const stopScream = () => {
        activeScream?.stop()
        activeScream = undefined
      }
      yield () => {
        window.removeEventListener('pointerdown', unlockScream)
        window.removeEventListener('keydown', unlockScream)
        stopScream()
        if (audio) void audio.close().catch(() => {})
      }
      const playScream = () => {
        if (!audio || audio.state !== 'running' || !scream) return
        const source = audio.createBufferSource()
        source.buffer = scream
        const level = audio.createGain()
        level.gain.value = .88
        source.connect(level).connect(gameAudio ?? audio.destination)
        source.onended = () => {
          source.disconnect()
          level.disconnect()
          if (activeScream === source) activeScream = undefined
        }
        activeScream = source
        source.start(0, scareShape.screamAttackOffset)
      }
      const renderScare = (overlay: ScareOverlay | null) => {
        scareLayer.hidden = !overlay
        if (!overlay) return
        const { shift } = overlay
        scareLayer.style.transform = `translate(${shift.x.toFixed(4)}%, ${shift.y.toFixed(4)}%) rotate(${shift.roll.toFixed(4)}deg)`
        doorVoid.style.clipPath = overlay.voidPath ?? 'inset(100%)'
        // The rush already fills the frame with the silhouette; this only seals
        // whatever sliver of the corridor her outline leaves open.
        swallow.style.opacity = overlay.blackout.toFixed(4)
        const box = overlay.figure
        figure.hidden = !box
        if (box) {
          figure.style.left = `${box.left.toFixed(3)}%`
          figure.style.top = `${box.top.toFixed(3)}%`
          figure.style.width = `${box.width.toFixed(3)}%`
          figure.style.height = `${box.height.toFixed(3)}%`
          figure.style.opacity = box.opacity.toFixed(3)
          figure.style.filter = overlay.scream ? 'none' : 'drop-shadow(0 0 1.3px #555151)'
          figure.style.transform = `rotate(${box.roll.toFixed(3)}deg)`
        }
      }
      let screamTriggered = false
      const receiveScare = ({ data }: MessageEvent) => {
        if (data?.channel !== scareChannel || !('overlay' in data)) return
        const overlay = (data.overlay ?? null) as ScareOverlay | null
        renderScare(overlay)
        if (overlay?.scream && !screamTriggered) playScream()
        if (!overlay) stopScream()
        screamTriggered = overlay?.scream ?? false
      }
      port?.addEventListener('message', receiveScare)
      yield () => port?.removeEventListener('message', receiveScare)
      port?.addEventListener('message', receiveHouse)
      port?.start()
      yield () => port?.removeEventListener('message', receiveHouse)
      panel.append(keyPanel, controls, look, settings, keySettings, adjustment)
      guide.append(panel, crosshair, hint, note, scareLayer, blackout)
      const openingHud = installOpeningHud(guide, controls, crosshair, port, labels, () => audio, () => gameAudio)
      yield openingHud.dispose
      yield installRuinAudio(guide, port, () => audio, () => gameAudio)
      root.append(guide)
      yield () => guide.remove()
      yield bindBrowserGameInput(guide, port, panel)
      const unsubscribe = ctx.gameHost?.controlMode?.subscribe(update)
      if (unsubscribe) yield unsubscribe
      update()
      showKeys()
      sendKeys()
    }, 'voxel-horror/controls')
  },
}

export default definePack({
  schemaVersion: '2.0.0',
  packageId,
  name: 'Voxel Horror / Controls',
  plugins: true,
  build: () => ok({
    'plugin/frontend': {
      kind: 'plugin',
      module: { specifier: './graybox-ui.pack.ts', export: 'guide' },
    },
  }),
})
