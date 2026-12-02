import { Time, Update } from '@forgeax/engine/ecs'
import { actions, defaultKeyBindings, keyBindingsChannel, readKeyBindings, type Action, type KeyBindings } from '../src/key-bindings.ts'
import { createBoxGeometry } from '@forgeax/engine/geometry'
import { FRAME_START_SCAN_SYSTEM_NAME, INPUT_SNAPSHOT_RESOURCE_KEY, type InputSnapshot } from '@forgeax/engine/input'
import { quat } from '@forgeax/engine/math'
import { AssetGuid } from '@forgeax/engine/pack/guid'
import { definePack, definePackageId } from '@forgeax/engine/pack/source'
import type { Plugin } from '@forgeax/engine/plugin'
import { ANTIALIAS_FXAA, Camera, DirectionalLight, DirectionalShadowFilterValue, Materials, MeshFilter, MeshRenderer, perspective, PointLight, ShadowParticipation } from '@forgeax/engine/render'
import { ChildOf, Name, PROPAGATE_TRANSFORMS_SYSTEM, sceneEntity, Transform, worldDespawnScene, worldResolveSceneEntity } from '@forgeax/engine/scene'
import { ok, RenderQueue, type SceneAsset, type SceneEntity } from '@forgeax/engine/types'
import { blocks, defaultLookSensitivity, door, houseInteraction, lookSettingsChannel, maxLookSensitivity, minLookSensitivity, spawn, standingHeight, startPlayer, updatePlayer, type Block, type Player, type Vec3 } from '../src/graybox.ts'
import { frontDoor, houseChannel, houseDecor, houseEntrance, houseLights, sisterDoor } from '../src/house-blockout.ts'
import { doorSwingAt, makeScareSetup, scareCamera, scareChannel, scareDoor, scareOverlay, type Look, type ScareSetup } from '../src/scare.ts'

const packageId = definePackageId('682eec1a-8b2d-4c1e-9a15-ebecc2c9f358')
const sceneKey = 'scene/graybox'
const guid = (key: string) => AssetGuid.derive(packageId, key)
const guidText = (key: string) => AssetGuid.format(guid(key))
export const engineRootGuid = guidText('plugin/engine')
const brotherBodyKey = 'brother-body'
const brotherMeshes = {
  'right-leg': '01a234a7-cdab-76b9-9770-b9f6d79c33af',
  torso: '01a234a7-cdad-768c-b2b5-ef1a699348ba',
  'right-arm': '01a234a7-cdad-768c-b2b5-ef1b371b3649',
  'left-leg': '01a234a7-cdad-768c-b2b5-ef1c7b591e74',
  'left-arm': '01a234a7-cdad-768c-b2b5-ef1ddcbbf9cd',
  backpack: '01a234a7-cdad-768c-b2b5-ef1ed4f0e9f8',
  hood: '01a234a7-cdad-768c-b2b5-ef1fdaa20e7c',
  tie: '01a234a7-cdad-768c-b2b5-ef217430cf05',
} as const
const brotherHeadMeshes = {
  head: '01a234a7-cdad-768c-b2b5-ef201ef7fe9c',
  hair: '01a234a7-cdad-768c-b2b5-ef22163d9a7b',
} as const
const headShadowMaterial = 'material/brother-head-shadow'
const brotherJoints = {
  'right-leg': [-0.0825, 0.83, 0],
  'left-leg': [0.0825, 0.83, 0],
  'right-arm': [-0.23, 1.22, 0],
  'left-arm': [0.23, 1.22, 0],
} as const satisfies Record<string, Vec3>
type BrotherJoint = keyof typeof brotherJoints
const animatedJoints = Object.keys(brotherJoints) as BrotherJoint[]
const brotherJointKey = (joint: BrotherJoint) => `brother-${joint}-joint`
const surfaces = {
  floor: [0.10, 0.13, 0.15, 1],
  wall: [0.21, 0.26, 0.28, 1],
  lintel: [0.39, 0.24, 0.08, 1],
  door: [0.30, 0.08, 0.045, 1],
  trim: [0.10, 0.16, 0.17, 1],
  vault: [0.34, 0.24, 0.16, 1],
  climb: [0.20, 0.35, 0.29, 1],
} as const
const testFloorTints = [
  [0.25, 0.25, 0.23, 1],
  [0.22, 0.23, 0.22, 1],
] as const
const houseSurfaces = {
  floor: [0.30, 0.31, 0.33, 1],
  wall: [0.58, 0.58, 0.56, 1],
  lintel: [0.49, 0.40, 0.26, 1],
  door: [0.38, 0.29, 0.22, 1],
  trim: [0.32, 0.34, 0.36, 1],
  vault: [0.45, 0.35, 0.26, 1],
  climb: [0.33, 0.43, 0.41, 1],
  furniture: [0.36, 0.37, 0.39, 1],
  fixture: [0.48, 0.47, 0.44, 1],
  window: [0.55, 0.65, 0.72, 1],
  dark: [0.065, 0.053, 0.05, 1],
  shadow: [0.001, 0.001, 0.001, 1],
} as const satisfies Record<Block['surface'], readonly number[]>

function box(block: Block, surface: string = block.id.startsWith('house-') ? `house-${block.surface}` : block.surface): SceneEntity {
  return { components: {
    Name: { value: block.id },
    Transform: { pos: block.center, scale: block.size },
    MeshFilter: { assetHandle: guidText(`mesh/${surface}`) },
    MeshRenderer: { materials: [] },
    ShadowParticipation: { cast: block.surface === 'climb' || block.surface === 'vault', receive: true },
  } }
}

function lamp(name: string, pos: Vec3, color: Vec3, intensity: number): SceneEntity {
  return { components: {
    Name: { value: name },
    Transform: { pos },
    PointLight: { color, intensity, range: 7 },
  } }
}

function brotherBodyTransform({ x, y, z, yaw, height }: Player) {
  // The GLB faces +Z and shares one character-space origin across its meshes.
  const halfTurn = (Math.PI - yaw) / 2
  const eyeOffset = 0.1
  return {
    pos: [x - Math.sin(yaw) * eyeOffset, y, z + Math.cos(yaw) * eyeOffset] as const,
    quat: [0, Math.sin(halfTurn), 0, Math.cos(halfTurn)] as const,
    scale: [1, height / standingHeight, 1] as const,
  }
}

function cameraEye({ x, y, z, yaw, pitch, height }: Player, bob: number): Vec3 {
  const lookDown = Math.max(0, Math.min(1, (pitch - 0.72) / 0.77))
  const lean = 0.14 * lookDown * lookDown * (3 - 2 * lookDown)
  return [x + Math.sin(yaw) * lean, y + height - 0.12 + bob, z - Math.cos(yaw) * lean]
}

function makeScene(): SceneAsset {
  const entities: Record<string, SceneEntity> = Object.fromEntries(
    [...blocks, door, houseEntrance, sisterDoor, frontDoor, ...houseDecor].map(block => [block.id, box(block)]),
  )
  for (const [id, pos, color, intensity] of houseLights) entities[id] = lamp(id, pos, color, intensity)
  entities[brotherBodyKey] = { components: {
    Name: { value: 'Brother first-person body' },
    Transform: brotherBodyTransform(startPlayer()),
  } }
  for (const joint of animatedJoints) {
    entities[brotherJointKey(joint)] = { components: {
      ChildOf: { parent: brotherBodyKey },
      Transform: { pos: brotherJoints[joint] },
    } }
  }
  for (const [part, meshGuid] of Object.entries(brotherMeshes)) {
    const joint = animatedJoints.find(key => key === part)
    const [x, y, z] = joint ? brotherJoints[joint] : [0, 0, 0]
    entities[`brother-${part}`] = { components: {
      Name: { value: `Brother ${part}` },
      ChildOf: { parent: joint ? brotherJointKey(joint) : brotherBodyKey },
      Transform: { pos: [-x, -y, -z] },
      MeshFilter: { assetHandle: meshGuid },
      MeshRenderer: { materials: [] },
      ShadowParticipation: { cast: true, receive: true },
    } }
  }
  for (const [part, meshGuid] of Object.entries(brotherHeadMeshes)) {
    entities[`brother-${part}-shadow`] = { components: {
      Name: { value: `Brother ${part} shadow` },
      ChildOf: { parent: brotherBodyKey },
      Transform: {},
      MeshFilter: { assetHandle: meshGuid },
      MeshRenderer: { materials: [guidText(headShadowMaterial)] },
      ShadowParticipation: { cast: true, receive: false },
    } }
  }
  entities.camera = { components: {
    Name: { value: 'First-person camera' },
    Transform: { pos: [spawn.x, standingHeight - 0.12, spawn.z] },
    Camera: { ...perspective({ fov: Math.PI / 2.7, aspect: 16 / 9, far: 32 }), antialias: ANTIALIAS_FXAA, clearColor: [0.015, 0.022, 0.03, 1] },
  } }
  entities.fill = { components: {
    Name: { value: 'Side overhead light' },
    DirectionalLight: {
      direction: [-0.65, -0.74, -0.18], color: [0.9, 0.92, 1], intensity: 0.95,
      castShadow: true, shadowDistance: 24, shadowFilter: DirectionalShadowFilterValue.pcfSoft,
    },
  } }
  entities.spawnlight = lamp('Spawn room light', [0.9, 2.55, 0.8], [0.87, 0.87, 0.8], 18)
  entities.crawllight = lamp('Low passage light', [0, 2.42, -6.35], [1, 0.59, 0.31], 19)
  entities.doorlight = lamp('Door light', [0, 2.55, -10.9], [1, 0.56, 0.37], 14)
  entities.exitlight = lamp('Exit room light', [0, 2.6, -14.3], [0.55, 0.92, 0.83], 22)
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 6; col++) {
      const id = `practice-tile-${row}-${col}`
      entities[id] = box({
        id, surface: 'floor', center: [col - 2.5, -0.018, row - 1.15], size: [0.978, 0.04, 0.978],
      }, `practice-floor-${(row + col) % testFloorTints.length}`)
    }
  }
  entities['practice-platform-edge'] = box({
    id: 'practice-platform-edge', surface: 'lintel', center: [1.52, 1.105, 0.882], size: [1.25, 0.065, 0.012],
  })
  for (let step = 2; step < 8; step++) {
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
      const linkEntity = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, houseEntrance.id)).unwrap()
      const frontEntity = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, frontDoor.id)).unwrap()
      const brotherBody = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, brotherBodyKey)).unwrap()
      const joints = animatedJoints.map(joint =>
        worldResolveSceneEntity(world, root, sceneEntity(sceneKey, brotherJointKey(joint))).unwrap())
      gameHost.setPointerLockAllowed?.(true)
      yield () => gameHost.setPointerLockAllowed?.(false)

      let player = startPlayer()
      let lookSensitivity = defaultLookSensitivity
      let keyBindings: KeyBindings = defaultKeyBindings
      let editingKeys = false
      let wasPointerLocked = false
      let stridePhase = 0
      let strideWeight = 0
      let runningWeight = 0
      let landingTime = Infinity
      let cameraBob = 0
      // Frozen the instant the take starts; the whole sequence reads it.
      let scareSetup: ScareSetup | null = null
      let scareFrom: Look | null = null
      let lastScarePost = ''
      let lastScream = false
      const airAngles = [-0.28, 0.15, -1.13, -0.92]
      const previousAngles = [0, 0, 0, 0]
      const port = gameHost.port
      let inputActive = !port
      let hint = houseInteraction(player)
      const receiveSettings = ({ data }: MessageEvent) => {
        if (data?.channel === 'voxel-horror/input-active' && typeof data.active === 'boolean') {
          inputActive = data.active
          wasPointerLocked = false
          player.jumpBuffer = 0
        }
        if (data?.channel === lookSettingsChannel && Number.isFinite(data.value)) {
          lookSensitivity = Math.max(minLookSensitivity, Math.min(maxLookSensitivity, data.value))
        }
        if (data?.channel === keyBindingsChannel) {
          keyBindings = readKeyBindings(data.bindings)
          editingKeys = data.editing === true
          if (editingKeys) {
            wasPointerLocked = false
            player.jumpBuffer = 0
          }
        }
      }
      port?.addEventListener('message', receiveSettings)
      port?.start()
      yield () => port?.removeEventListener('message', receiveSettings)
      const unregisterRead = gameHost.gameProjection?.registerRead({
        id: 'voxel-horror.player',
        title: 'First-person player',
        read: () => {
          const body = world.get(brotherBody, Transform).unwrap()
          const cameraPos = world.get(camera, Transform).unwrap().pos
          return {
            ...player, lookSensitivity, bodyY: body.pos[1], bodyHeightScale: body.scale[1],
            keyBindings: Object.fromEntries(actions.map(action => [action, [...keyBindings[action]]])),
            bodyJointAngles: [...previousAngles], cameraBob, cameraPos: Array.from(cameraPos),
          }
        },
      })
      if (unregisterRead) yield unregisterRead
      const system = 'voxel-horror-first-person'
      world.addSystem(Update, {
        name: system,
        after: [FRAME_START_SCAN_SYSTEM_NAME],
        before: [PROPAGATE_TRANSFORMS_SYSTEM],
        queries: [],
        fn: () => {
          if (!inputActive || editingKeys) return
          const { keyboard, mouse } = world.getResource<InputSnapshot>(INPUT_SNAPSHOT_RESOURCE_KEY)
          const look = mouse.pointerLocked === wasPointerLocked && (mouse.pointerLocked || mouse.button(1))
          wasPointerLocked = mouse.pointerLocked
          const elapsed = world.getResource(Time).delta
          const held = (action: Action) => keyBindings[action].some(code => keyboard.downCode(code))
          const pressed = (action: Action) => keyBindings[action].some(code => keyboard.justPressedCode(code))
          const sprint = held('sprint')
          const next = updatePlayer(player, {
            side: Number(held('right')) - Number(held('left')),
            forward: Number(held('forward')) - Number(held('backward')),
            lookX: look ? mouse.movementDelta.x : 0,
            lookY: look ? mouse.movementDelta.y : 0,
            sprint,
            crouch: held('crouch'),
            interact: pressed('interact'),
            jump: pressed('jump'),
            restart: pressed('restart'),
          }, elapsed, lookSensitivity)
          if (next.doorOpen !== player.doorOpen) {
            world.set(doorEntity, Transform, { pos: [door.center[0], door.center[1] + (next.doorOpen ? 2.2 : 0), door.center[2]] }).unwrap()
          }
          if (next.houseLinkOpen !== player.houseLinkOpen) {
            world.set(linkEntity, Transform, { pos: [houseEntrance.center[0] + (next.houseLinkOpen ? 1.28 : 0), houseEntrance.center[1], houseEntrance.center[2]] }).unwrap()
          }
          const nextHint = houseInteraction(next)
          if (nextHint !== hint || next.housePhase !== player.housePhase) {
            hint = nextHint
            port?.postMessage({ channel: houseChannel, hint, phase: next.housePhase })
          }
          if (next.housePhase !== player.housePhase && next.housePhase === 'scare') {
            // Freeze the frame the take starts with: the lens stays put for the
            // whole sequence, whatever the player was standing on.
            scareSetup = makeScareSetup(cameraEye(next, 0))
            scareFrom = next.scareFrom ?? { yaw: next.yaw, pitch: next.pitch }
            lastScarePost = ''
            lastScream = false
          }
          if (next.housePhase !== 'explore' && scareSetup) {
            const time = next.scareTime
            // Swing the leaf toward the corridor, so the opening is readable.
            const swing = -doorSwingAt(time)
            const half = scareDoor.leafWidth / 2
            // Rotate the leaf's own centre around the hinge on the north jamb.
            world.set(frontEntity, Transform, {
              pos: [
                scareDoor.x + half * Math.sin(swing),
                scareDoor.midY,
                scareDoor.hingeZ + half * Math.cos(swing),
              ],
              quat: [0, Math.sin(swing / 2), 0, Math.cos(swing / 2)],
            }).unwrap()
            const overlay = scareOverlay(scareSetup, time)
            if (overlay.scream !== lastScream) {
              lastScream = overlay.scream
              port?.postMessage({ channel: scareChannel, scream: overlay.scream })
            }
            const serialised = JSON.stringify({ channel: scareChannel, overlay })
            if (serialised !== lastScarePost) {
              lastScarePost = serialised
              port?.postMessage(JSON.parse(serialised))
            }
          } else if (scareSetup && next.housePhase === 'explore') {
            scareSetup = null
            scareFrom = null
            lastScarePost = ''
            lastScream = false
            // Put the leaf back on the jamb for the next attempt.
            world.set(frontEntity, Transform, {
              pos: [frontDoor.center[0], frontDoor.center[1], frontDoor.center[2]],
              quat: [0, 0, 0, 1],
            }).unwrap()
            port?.postMessage({ channel: scareChannel, overlay: null })
          }
          const bodyMoved = next.x !== player.x || next.y !== player.y || next.z !== player.z ||
            next.height !== player.height || next.yaw !== player.yaw
          if (bodyMoved) world.set(brotherBody, Transform, brotherBodyTransform(next)).unwrap()
          const dt = Math.max(0, Math.min(0.05, elapsed))
          const distance = Math.hypot(next.x - player.x, next.z - player.z)
          const airborne = !next.grounded
          const stepping = !airborne && distance > 0.0001 && !player.traversal
          const running = stepping && sprint && next.crouchProgress === 0
          const blend = 1 - Math.exp(-dt * 15)
          strideWeight += (Number(stepping) - strideWeight) * blend
          runningWeight += (Number(running) - runningWeight) * blend
          if (stepping) stridePhase = (stridePhase + distance * (running ? 4 : 5)) % (2 * Math.PI)
          if (!player.grounded && !airborne && !player.traversal) landingTime = 0
          else landingTime += dt
          const landingPhase = Math.min(1, landingTime / 0.22)
          const landingWeight = Math.sin(Math.PI * landingPhase) ** 2
          const poseRecovery = Math.min(1, landingPhase * 2)
          const poseBlend = poseRecovery * poseRecovery * (3 - 2 * poseRecovery)

          const swing = Math.sin(stridePhase) * strideWeight
          const crouch = next.crouchProgress
          const legSwing = swing * (0.35 + 0.22 * runningWeight) * (1 - 0.65 * crouch)
          const armSwing = swing * (0.28 + 0.62 * runningWeight) * (1 - crouch)
          const forwardReach = 0.67 * runningWeight + landingWeight * 0.55
          const angles = airborne
            ? [...airAngles]
            : [
                legSwing - 0.26 * crouch,
                -legSwing - 0.34 * crouch,
                -armSwing - forwardReach - 0.38 * crouch,
                armSwing - forwardReach - 1.15 * crouch,
              ].map((angle, index) => {
                const airAngle = airAngles[index]!
                return airAngle + (angle - airAngle) * poseBlend
              })
          if (next.traversal) {
            const { kind, progress } = next.traversal
            const reach = Math.sin(Math.PI * progress)
            if (kind === 'vault') {
              angles[0] = -0.95 * reach
              angles[1] = -0.48 * reach
              angles[2] = -1.85 * reach
              angles[3] = -0.55 * reach
            } else {
              angles[0] = -0.82 * reach
              angles[1] = -0.49 * reach
              angles[2] = -1.95 * reach
              angles[3] = -2.08 * reach
            }
          }
          joints.forEach((entity, index) => {
            const angle = angles[index] ?? 0
            if (Math.abs(angle - (previousAngles[index] ?? 0)) < 0.0001) return
            world.set(entity, Transform, { quat: [Math.sin(angle / 2), 0, 0, Math.cos(angle / 2)] }).unwrap()
            previousAngles[index] = angle
          })

          const bob = airborne ? 0 : Math.abs(swing) * (0.008 + 0.022 * runningWeight) * (1 - crouch)
            - landingWeight * 0.025
          if (scareSetup && next.housePhase !== 'explore') {
            // The take owns the camera: no bob, no player look, just the scripted
            // frame with the impact shake folded in.
            cameraBob = 0
            const frame = scareCamera(scareSetup, scareFrom ?? { yaw: next.yaw, pitch: next.pitch }, next.scareTime)
            const rotation = quat.fromLookAt(quat.create(), frame.eye, frame.focus, frame.up)
            world.set(camera, Transform, {
              pos: frame.eye,
              quat: [rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0, rotation[3] ?? 1],
            }).unwrap()
          } else if (bodyMoved || next.pitch !== player.pitch || Math.abs(bob - cameraBob) > 0.0001) {
            cameraBob = bob
            const eye = cameraEye(next, cameraBob)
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
  sceneComponents: [Camera, ChildOf, DirectionalLight, MeshFilter, MeshRenderer, Name, PointLight, ShadowParticipation, Transform],
  build: () => {
    const cube = createBoxGeometry(1, 1, 1)
    if (!cube.ok) return cube
    const floorColors = Object.fromEntries(testFloorTints.map((tint, index) => [`practice-floor-${index}`, tint]))
    const whiteboxColors = Object.fromEntries(Object.entries(houseSurfaces).map(([surface, tint]) => [`house-${surface}`, tint]))
    const geometry = Object.entries({ ...surfaces, ...floorColors, ...whiteboxColors }).flatMap(([surface, color]) => [
      [`material/${surface}`, Materials.standard({
        surfaceModule: 'voxel_horror::graybox_surface',
        parameters: [{ name: 'tint', type: 'color' }],
        values: { tint: color },
      })],
      [`mesh/${surface}`, {
        ...cube.value,
        materialSlots: [{ slotName: 'surface', sourceKey: `graybox:${surface}`, defaultMaterial: guid(`material/${surface}`) }],
      }],
    ] as const)
    return ok({
      ...Object.fromEntries(geometry),
      [headShadowMaterial]: Materials.standard({
        surfaceModule: 'voxel_horror::graybox_surface',
        parameters: [{ name: 'tint', type: 'color' }],
        values: { tint: [1, 1, 1, 1] },
        queue: RenderQueue.Transparent,
        // Camera passes write neither color nor depth. The shadow pass owns its depth writes.
        renderState: { colorWriteMask: 0, depthWriteEnabled: false },
      }),
      [sceneKey]: makeScene(),
      'plugin/engine': {
        kind: 'plugin',
        module: { specifier: './graybox.pack.ts', export: 'firstPerson' },
        config: { scene: { $asset: guidText(sceneKey) } },
      },
    })
  },
})


