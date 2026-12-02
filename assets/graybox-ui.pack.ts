import { AssetGuid } from '@forgeax/engine/pack/guid'
import { definePack, definePackageId } from '@forgeax/engine/pack/source'
import type { Plugin } from '@forgeax/engine/plugin'
import type {} from '@forgeax/engine/app'
import { ok } from '@forgeax/engine/types'
import { defaultLookSensitivity, lookSettingsChannel, maxLookSensitivity, minLookSensitivity } from '../src/graybox.ts'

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
      guide.style.cssText = 'position:absolute;inset:0;pointer-events:none;color:#f2ece2;font:500 14px/1.5 system-ui,sans-serif'
      const panel = document.createElement('section')
      panel.style.cssText = 'position:absolute;left:20px;bottom:20px;max-width:calc(100% - 40px);box-sizing:border-box;padding:10px 14px;background:#111a21e8;border:1px solid #a5bcc15c;border-radius:6px'
      const controls = document.createElement('div')
      controls.textContent = 'WASD 移动 · Shift 疾跑 · Ctrl 蹲伏 · 空格 跳跃／翻越／攀爬 · E 开门'
      const look = document.createElement('div')
      look.style.opacity = '0.8'
      const settings = document.createElement('button')
      settings.type = 'button'
      settings.textContent = '鼠标灵敏度'
      settings.style.cssText = 'pointer-events:auto;margin-top:6px;padding:4px 8px;color:inherit;background:#263741;border:1px solid #a5bcc15c;border-radius:4px;cursor:pointer'
      settings.setAttribute('aria-expanded', 'false')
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
        const port = host?.presentationPort ?? host?.port
        port?.postMessage({ channel: lookSettingsChannel, value: slider.valueAsNumber })
      })
      const update = () => {
        const locked = host?.controlMode?.read() === 'pointer-locked'
        settings.hidden = locked
        if (locked) {
          adjustment.hidden = true
          settings.setAttribute('aria-expanded', 'false')
        }
        look.textContent = locked
          ? 'Esc 释放鼠标并调整灵敏度'
          : '点击场景锁定鼠标，或按住右键转向'
      }
      const crosshair = document.createElement('div')
      crosshair.setAttribute('aria-hidden', 'true')
      crosshair.style.cssText = 'position:absolute;left:50%;top:50%;width:5px;height:5px;transform:translate(-50%,-50%);border:1px solid #f2ece2;border-radius:50%;box-shadow:0 0 3px #000'
      panel.append(controls, look, settings, adjustment)
      guide.append(panel, crosshair)
      root.append(guide)
      yield () => guide.remove()
      const unsubscribe = ctx.gameHost?.controlMode?.subscribe(update)
      if (unsubscribe) yield unsubscribe
      update()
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

