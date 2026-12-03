import { describe, expect, it } from 'vitest'
import { readKeyBindings } from '../../src/key-bindings.ts'

describe('flashlight key binding', () => {
  it('adds F to existing settings that leave it free', () => {
    expect(readKeyBindings({ interact: ['KeyQ'] })).toMatchObject({
      interact: ['KeyQ'],
      flashlight: ['KeyF'],
    })
  })

  it('preserves existing custom bindings when F is already in use', () => {
    const bindings = readKeyBindings({ interact: ['KeyF'], jump: ['KeyK'] })
    expect(bindings.interact).toEqual(['KeyF'])
    expect(bindings.jump).toEqual(['KeyK'])
    expect(bindings.flashlight).toHaveLength(1)
    const keys = Object.values(bindings).flat()
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('keeps a user-selected flashlight binding', () => {
    expect(readKeyBindings({ flashlight: ['KeyG'] }).flashlight).toEqual(['KeyG'])
  })
})
