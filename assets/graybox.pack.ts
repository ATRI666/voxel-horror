import { Time, Update } from '@forgeax/engine/ecs'
import { createBoxGeometry } from '@forgeax/engine/geometry'
import { FRAME_START_SCAN_SYSTEM_NAME, INPUT_SNAPSHOT_RESOURCE_KEY, type InputSnapshot } from '@forgeax/engine/input'
import { quat } from '@forgeax/engine/math'
import { AssetGuid } from '@forgeax/engine/pack/guid'
import { definePack, definePackageId } from '@forgeax/engine/pack/source'
import type { Plugin } from '@forgeax/engine/plugin'
import { ANTIALIAS_FXAA, Camera, DirectionalLight, Materials, MeshFilter, MeshRenderer, perspective, PointLight } from '@forgeax/engine/render'
import { Name, PROPAGATE_TRANSFORMS_SYSTEM, sceneEntity, Transform, worldDespawnScene, worldResolveSceneEntity } from '@forgeax/engine/scene'
import { ok, type SceneAsset, type SceneEntity } from '@forgeax/engine/types'
import { blocks, defaultLookSensitivity, door, lookSettingsChannel, maxLookSensitivity, minLookSensitivity, spawn, standingHeight, startPlayer, updatePlayer, type Block, type Vec3 } from '../src/graybox.ts'

const packageId = definePackageId('682eec1a-8b2d-4c1e-9a15-ebecc2c9f358')
const sceneKey = 'scene/graybox'
const guid = (key: string) => AssetGuid.derive(packageId, key)
const guidText = (key: string) => AssetGuid.format(guid(key))
export const engineRootGuid = guidText('plugin/engine')
const surfaces = {
  floor: [0.10, 0.13, 0.15, 1],
  wall: [0.21, 0.26, 0.28, 1],
  lintel: [0.39, 0.24, 0.08, 1],
  door: [0.30, 0.08, 0.045, 1],
  trim: [0.10, 0.16, 0.17, 1],
} as const

function box(block: Block): SceneEntity {
  return { components: {
    Name: { value: block.id },
    Transform: { pos: block.center, scale: block.size },
    MeshFilter: { assetHandle: guidText(`mesh/${block.surface}`) },
    MeshRenderer: { materials: [] },
  } }
}

function lamp(name: string, pos: Vec3, color: Vec3, intensity: number): SceneEntity {
  return { components: {
    Name: { value: name },
    Transform: { pos },
    PointLight: { color, intensity, range: 7 },
  } }
}

function makeScene(): SceneAsset {
  const entities: Record<string, SceneEntity> = Object.fromEntries([...blocks, door].map(block => [block.id, box(block)]))
  entities.camera = { components: {
    Name: { value: 'First-person camera' },
    Transform: { pos: [spawn.x, standingHeight - 0.12, spawn.z] },
    Camera: { ...perspective({ fov: Math.PI / 2.7, aspect: 16 / 9 }), antialias: ANTIALIAS_FXAA, clearColor: [0.015, 0.022, 0.03, 1] },
  } }
  entities.fill = { components: {
    Name: { value: 'Overhead fill' },
    DirectionalLight: { direction: [-0.3, -0.9, -0.2], color: [0.66, 0.78, 1], intensity: 0.65 },
  } }
  entities.spawnlight = lamp('Spawn room light', [0.9, 2.55, 0.8], [0.68, 0.83, 1], 16)
  entities.crawllight = lamp('Low passage light', [0, 2.42, -6.35], [1, 0.59, 0.31], 19)
  entities.doorlight = lamp('Door light', [0, 2.55, -10.9], [1, 0.56, 0.37], 14)
  entities.exitlight = lamp('Exit room light', [0, 2.6, -14.3], [0.55, 0.92, 0.83], 22)
  for (let step = 0; step < 8; step++) {
    const id = `path-marker-${step}`
    entities[id] = box({ id, surface: 'trim', center: [-0.60, 0.009, 0.2 - 1.5 * step], size: [0.14, 0.018, 0.62] })
  }
  return { kind: 'scene', entities }
}

export const firstPerson: Plugin.Object<{ readonly scene: string }> = {
  name: 'voxel-horror/graybox',
  inject: ['assets', 'world', 'gameHost'],
  async apply(ctx, config) {
    const { assets, world, gameHost } = ctx
    if (!assets || !gameHost) throw new Error('Voxel Horror requires the asset registry and game host')
    await ctx.effect(async function* () {
      const scene = (await assets.load(assets.parseGuid(config.scene), 'scene')).unwrap()
      yield () => assets.release(scene).unwrap()
      const root = assets.instantiate(scene, world).unwrap()
      yield () => worldDespawnScene(world, root).unwrap()
      const camera = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, 'camera')).unwrap()
      const doorEntity = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, door.id)).unwrap()
      gameHost.setPointerLockAllowed?.(true)
      yield () => gameHost.setPointerLockAllowed?.(false)

      let player = startPlayer()
      let lookSensitivity = defaultLookSensitivity
      let wasPointerLocked = false
      const port = gameHost.port
      const receiveSensitivity = ({ data }: MessageEvent) => {
        if (data?.channel === lookSettingsChannel && Number.isFinite(data.value)) {
          lookSensitivity = Math.max(minLookSensitivity, Math.min(maxLookSensitivity, data.value))
        }
      }
      port?.addEventListener('message', receiveSensitivity)
      port?.start()
      yield () => port?.removeEventListener('message', receiveSensitivity)
      const unregisterRead = gameHost.gameProjection?.registerRead({
        id: 'voxel-horror.player',
        title: 'First-person player',
        read: () => ({ ...player, lookSensitivity }),
      })
      if (unregisterRead) yield unregisterRead
      const system = 'voxel-horror-first-person'
      world.addSystem(Update, {
        name: system,
        after: [FRAME_START_SCAN_SYSTEM_NAME],
        before: [PROPAGATE_TRANSFORMS_SYSTEM],
        queries: [],
        fn: () => {
          const { keyboard, mouse } = world.getResource<InputSnapshot>(INPUT_SNAPSHOT_RESOURCE_KEY)
          const look = mouse.pointerLocked === wasPointerLocked && (mouse.pointerLocked || mouse.button(2))
          wasPointerLocked = mouse.pointerLocked
          const next = updatePlayer(player, {
            side: Number(keyboard.downCode('KeyD')) - Number(keyboard.downCode('KeyA')),
            forward: Number(keyboard.downCode('KeyW')) - Number(keyboard.downCode('KeyS')),
            lookX: look ? mouse.movementDelta.x : 0,
            lookY: look ? mouse.movementDelta.y : 0,
            sprint: keyboard.downCode('ShiftLeft') || keyboard.downCode('ShiftRight'),
            crouch: keyboard.downCode('ControlLeft') || keyboard.downCode('ControlRight'),
            interact: keyboard.justPressedCode('KeyE'),
            jump: keyboard.justPressedCode('Space'),
          }, world.getResource(Time).delta, lookSensitivity)
          if (next.doorOpen && !player.doorOpen) {
            world.set(doorEntity, Transform, { pos: [door.center[0], door.center[1] + 2.2, door.center[2]] }).unwrap()
          }
          if (next.x !== player.x || next.y !== player.y || next.z !== player.z || next.height !== player.height ||
            next.yaw !== player.yaw || next.pitch !== player.pitch) {
            const eye: Vec3 = [next.x, next.y + next.height - 0.12, next.z]
            const focus: Vec3 = [
              eye[0] + Math.cos(next.pitch) * Math.sin(next.yaw),
              eye[1] - Math.sin(next.pitch),
              eye[2] - Math.cos(next.pitch) * Math.cos(next.yaw),
            ]
            const rotation = quat.fromLookAt(quat.create(), eye, focus, [0, 1, 0])
            world.set(camera, Transform, {
              pos: eye,
              quat: [rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0, rotation[3] ?? 1],
            }).unwrap()
          }
          player = next
        },
      }).unwrap()
      yield () => world.removeSystem(Update, system).unwrap()
    }, 'voxel-horror/graybox')
  },
}

export default definePack({
  schemaVersion: '2.0.0',
  packageId,
  name: 'Voxel Horror / Graybox',
  plugins: true,
  sceneComponents: [Camera, DirectionalLight, MeshFilter, MeshRenderer, Name, PointLight, Transform],
  build: () => {
    const cube = createBoxGeometry(1, 1, 1)
    if (!cube.ok) return cube
    const geometry = Object.entries(surfaces).flatMap(([surface, color]) => [
      [`material/${surface}`, Materials.standard({ baseColor: color, roughness: 0.90 })],
      [`mesh/${surface}`, {
        ...cube.value,
        materialSlots: [{ slotName: 'surface', sourceKey: `graybox:${surface}`, defaultMaterial: guid(`material/${surface}`) }],
      }],
    ] as const)
    return ok({
      ...Object.fromEntries(geometry),
      [sceneKey]: makeScene(),
      'plugin/engine': {
        kind: 'plugin',
        module: { specifier: './graybox.pack.ts', export: 'firstPerson' },
        config: { scene: { $asset: guidText(sceneKey) } },
      },
    })
  },
})


