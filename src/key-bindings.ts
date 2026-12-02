export const keyBindingsChannel = 'voxel-horror/key-bindings'
export const keyBindingsStorage = 'voxel-horror.key-bindings.v1'

export const defaultKeyBindings = {
  forward: ['KeyW'],
  backward: ['KeyS'],
  left: ['KeyA'],
  right: ['KeyD'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  crouch: ['ControlLeft', 'ControlRight'],
  jump: ['Space', 'KeyJ'],
  interact: ['KeyE'],
  restart: ['KeyR'],
  skip: ['Enter'],
} as const

export type Action = keyof typeof defaultKeyBindings
export type KeyBindings = Record<Action, readonly string[]>
export const actions = Object.keys(defaultKeyBindings) as Action[]

export const actionNames: Record<Action, string> = {
  forward: '前进', backward: '后退', left: '向左', right: '向右',
  sprint: '疾跑', crouch: '蹲伏', jump: '跳跃／翻越／攀爬', interact: '开门', restart: '返回测试房间',
  skip: '跳过剧情',
}

export function canBindKey(code: string) {
  return /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(?:Up|Down|Left|Right)|Space|(?:Shift|Control)(?:Left|Right)|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Enter)$/.test(code)
}

export function readKeyBindings(value: unknown): KeyBindings {
  const raw = value && typeof value === 'object' ? value as Partial<Record<Action, unknown>> : {}
  const bindings: KeyBindings = { ...defaultKeyBindings }
  for (const action of actions) {
    const keys = raw[action]
    if (Array.isArray(keys) && keys.length > 0 && keys.length <= 2 &&
      keys.every((key: unknown) => typeof key === 'string' && canBindKey(key)) &&
      new Set(keys).size === keys.length) {
      bindings[action] = keys
    }
  }
  const allKeys = actions.flatMap(action => [...bindings[action]])
  return new Set(allKeys).size === allKeys.length ? bindings : { ...defaultKeyBindings }
}

export function keyLabel(code: string): string {
  const labels: Record<string, string> = {
    Space: '空格', ShiftLeft: '左 Shift', ShiftRight: '右 Shift', ControlLeft: '左 Ctrl', ControlRight: '右 Ctrl',
    Enter: '回车',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
    Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
    Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
  }
  return labels[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, '小键盘 ')
}
