import { ADVANCE_ANIMATION_PLAYER_SYSTEM, AnimationPlayer, AnimationTargetId, bindAnimationTargets } from '@forgeax/engine/animation'
import { Skin } from '@forgeax/engine/skinning'
import { Time, Update } from '@forgeax/engine/ecs'
import { actions, defaultKeyBindings, keyBindingsChannel, readKeyBindings, type Action, type KeyBindings } from '../src/key-bindings.ts'
import { createBoxGeometry } from '@forgeax/engine/geometry'
import { FRAME_START_SCAN_SYSTEM_NAME, INPUT_SNAPSHOT_RESOURCE_KEY, type InputSnapshot } from '@forgeax/engine/input'
import { quat } from '@forgeax/engine/math'
import { AssetGuid } from '@forgeax/engine/pack/guid'
import { definePack, definePackageId } from '@forgeax/engine/pack/source'
import type { Plugin } from '@forgeax/engine/plugin'
import { ANTIALIAS_FXAA, Camera, DirectionalLight, DirectionalShadowFilterValue, Materials, MeshFilter, MeshRenderer, perspective, PointLight, ShadowParticipation } from '@forgeax/engine/render'
import { ChildOf, Name, PROPAGATE_TRANSFORMS_SYSTEM, readPresentationWorldMatrix, sceneEntity, Transform, worldDespawnScene, worldResolveSceneEntity } from '@forgeax/engine/scene'
import { ok, RenderQueue, type SceneAsset, type SceneEntity } from '@forgeax/engine/types'
import { blocks, crawlAnimationAt, defaultLookSensitivity, door, houseInteraction, lookSettingsChannel, mantleReachEnd, maxLookSensitivity, minLookSensitivity, standingHeight, startGamePlayer, updatePlayer, type Block, type Player, type Vec3 } from '../src/graybox.ts'
import { frontDoor, houseChannel, houseDecor, houseEntrance, houseLights, openingObstacles, sisterDoor } from '../src/house-blockout.ts'
import { bedroomDoor, cutsPlayerControl, openingCamera, openingChannel, openingSpawn, openingView } from '../src/opening.ts'
import { openingScene, sisterActor, sisterSceneGuid } from './opening/opening-scene.ts'
import { doorSwingAt, makeScareSetup, scareCamera, scareChannel, scareDoor, scareOverlay, type Look, type ScareSetup } from '../src/scare.ts'

const packageId = definePackageId('682eec1a-8b2d-4c1e-9a15-ebecc2c9f358')
const sceneKey = 'scene/graybox'
const guid = (key: string) => AssetGuid.derive(packageId, key)
const guidText = (key: string) => AssetGuid.format(guid(key))
export const engineRootGuid = guidText('plugin/engine')
const brotherBodyKey = 'brother-body'
const brotherScene = '01a23657-be87-7847-9d57-9baef6dbd31f'
const brotherClips = {
  Idle: { guid: '01a23657-be87-7847-9d57-9bb17c3cccd7', duration: 2.4 },
  Walk: { guid: '01a23657-be87-7847-9d57-9bb2309d7212', duration: 1.12 },
  Run: { guid: '01a23657-be87-7847-9d57-9bb3fd7799ca', duration: 0.74 },
  Jump: { guid: '01a23657-be87-7847-9d57-9bb438469c21', duration: 0.64 },
  Land: { guid: '01a23657-be87-7847-9d57-9bb5759c8a17', duration: 0.5 },
  Crouch: { guid: '01a23657-be87-7847-9d57-9bb649b84af0', duration: 0.58 },
  Climb_Start: { guid: '01a23657-be87-7847-9d57-9bb746888713', duration: 0.68 },
  Climb_End: { guid: '01a23657-be87-7847-9d57-9bb985b937c6', duration: 1.18 },
  Vault_Low: { guid: '01a23657-be87-7847-9d57-9bba8172d6b2', duration: 0.83 },
  Crawl_Loop: { guid: '01a23657-be87-7847-9d57-9bbb5c89eaae', duration: 1.54 },
  Pipe_Crawl_Loop: { guid: '01a23657-be87-7847-9d57-9bbc41ecdfdf', duration: 1.85 },
} as const
type BrotherClip = keyof typeof brotherClips
type BrotherAction = BrotherClip | 'Crouch_Walk'
const clipNames = Object.keys(brotherClips) as BrotherClip[]
const brotherHeadMeshes = {
  head: '01a234a7-cdad-768c-b2b5-ef201ef7fe9c',
  hair: '01a234a7-cdad-768c-b2b5-ef22163d9a7b',
} as const
const headShadowMaterial = 'material/brother-head-shadow'
const collarKey = 'brother-collar-lining'
// Skin joint order comes from the imported GLB.
const jointNames = ["Root","Hips","Chest","HeadBone","LeftUpperArm","LeftLowerArm","RightUpperArm","RightLowerArm","LeftUpperLeg","LeftLowerLeg","RightUpperLeg","RightLowerLeg"] as const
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

function brotherBodyTransform({ x, y, z, yaw, height }: Player, setback = 0) {
  // The GLB faces +Z and shares one character-space origin across its meshes.
  const halfTurn = (Math.PI - yaw) / 2
  const lowered = 1 - height / standingHeight
  // Keep the leaning chest clear of the first-person eye as it descends.
  const eyeOffset = 0.12 + 0.31 * lowered + setback
  return {
    pos: [x - Math.sin(yaw) * eyeOffset, y, z + Math.cos(yaw) * eyeOffset] as const,
    quat: [0, Math.sin(halfTurn), 0, Math.cos(halfTurn)] as const,
    scale: [1, 1 - 0.69 * lowered, 1] as const,
  }
}

function cameraEye({ x, y, z, yaw, pitch, height }: Player, bob: number, forwardOffset = 0): Vec3 {
  const lookDown = Math.max(0, Math.min(1, (pitch - 0.72) / 0.77))
  const lean = (0.14 + forwardOffset) * lookDown * lookDown * (3 - 2 * lookDown)
  return [x + Math.sin(yaw) * lean, y + height - 0.12 + bob, z - Math.cos(yaw) * lean]
}

function makeScene(): SceneAsset {
  const entities: Record<string, SceneEntity> = Object.fromEntries(
    [...blocks, door, houseEntrance, sisterDoor, frontDoor, bedroomDoor, ...houseDecor, ...openingObstacles].map(block => [block.id, box(block)]),
  )
  for (const [id, pos, color, intensity] of houseLights) entities[id] = lamp(id, pos, color, intensity)
  entities[sisterActor] = { components: { Name: { value: 'Sister' }, Transform: { pos: [0, -50, 0] } } }
  entities[brotherBodyKey] = { components: {
    Name: { value: 'Brother first-person body' },
    Transform: { ...brotherBodyTransform(startGamePlayer()), pos: [0, -50, 0] },
  } }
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
  entities[collarKey] = { components: {
    ...box({ id: collarKey, center: [0, 0.364, 0.006], size: [0.228, 0.028, 0.158], surface: 'trim' }, collarKey).components,
    ChildOf: { parent: brotherBodyKey },
  } }
  entities.camera = { components: {
    Name: { value: 'First-person camera' },
    Transform: { pos: [openingSpawn.x, 0.77, openingSpawn.z], quat: Array.from(quat.fromLookAt(quat.create(), [0, 0, 0], [Math.cos(openingSpawn.pitch), -Math.sin(openingSpawn.pitch), 0], [0, 1, 0])) },
    Camera: { ...perspective({ fov: Math.PI / 2.7, aspect: 16 / 9, near: 0.04, far: 32 }), antialias: ANTIALIAS_FXAA, clearColor: [0.015, 0.022, 0.03, 1] },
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

export const firstPerson: Plugin.Object<{ readonly scene: string, readonly brotherScene: string, readonly sisterScene: string, readonly clips: Record<BrotherClip, string> }> = {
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
      const resolve = (id: string) => worldResolveSceneEntity(world, root, sceneEntity(sceneKey, id)).unwrap()
      const sisterAsset = (await assets.load(assets.parseGuid(config.sisterScene), 'scene')).unwrap()
      yield () => assets.release(sisterAsset).unwrap()
      const sisterRoot = assets.instantiate(sisterAsset, world, resolve(sisterActor)).unwrap()
      yield () => worldDespawnScene(world, sisterRoot).unwrap()
      const updateOpeningScene = openingScene(world, resolve, sisterRoot)
      const modelScene = (await assets.load(assets.parseGuid(config.brotherScene), 'scene')).unwrap()
      yield () => assets.release(modelScene).unwrap()
      const modelRoot = assets.instantiate(modelScene, world, brotherBody).unwrap()
      yield () => worldDespawnScene(world, modelRoot).unwrap()
      const modelNodes = [...world.iterDescendants(modelRoot)]
      const named = new Map(modelNodes.flatMap(entity => {
        const name = world.get(entity, Name)
        return name.ok ? [[name.value.value, entity] as const] : []
      }))
      const joints = jointNames.map(name => {
        const joint = named.get(name)
        if (joint === undefined) throw new Error('Brother rig is missing ' + name)
        return joint
      })
      const idleLegs = joints.slice(8).map(entity => ({
        entity, quat: Array.from(world.get(entity, Transform).unwrap().quat),
      }))
      for (const entity of modelNodes) {
        if (!world.get(entity, Skin).ok) continue
        const name = world.get(entity, Name).unwrap().value
        if (name === 'Face' || name === 'Head' || name === 'Hair') {
          world.removeComponent(entity, MeshRenderer).unwrap()
          world.removeComponent(entity, Skin).unwrap()
          continue
        }
        world.set(entity, Skin, { joints }).unwrap()
      }
      for (const part of Object.keys(brotherHeadMeshes)) {
        const shadow = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, 'brother-' + part + '-shadow')).unwrap()
        world.set(shadow, ChildOf, { parent: joints[3]! }).unwrap()
        world.set(shadow, Transform, { pos: [0, -1.29, 0] }).unwrap()
      }
      const collar = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, collarKey)).unwrap()
      world.set(collar, ChildOf, { parent: joints[2]! }).unwrap()
      const clipHandles = []
      for (const name of clipNames) {
        const handle = (await assets.load(assets.parseGuid(config.clips[name]), 'animation-clip')).unwrap()
        yield () => assets.release(handle).unwrap()
        clipHandles.push(handle)
      }
      world.addComponent(brotherBody, { component: AnimationPlayer, data: {
        clips: clipHandles, times: clipNames.map(() => 0), speeds: clipNames.map(() => 0),
        weights: clipNames.map(name => Number(name === 'Idle')), looping: false,
      } }).unwrap()
      yield () => world.removeComponent(brotherBody, AnimationPlayer).unwrap()
      bindAnimationTargets(world, brotherBody, joints.filter(joint => world.get(joint, AnimationTargetId).ok)).unwrap()
      gameHost.setPointerLockAllowed?.(true)
      yield () => gameHost.setPointerLockAllowed?.(false)

      let player = startGamePlayer()
      updateOpeningScene(player)
      let lastOpening = ''
      let lookSensitivity = defaultLookSensitivity
      let keyBindings: KeyBindings = defaultKeyBindings
      let editingKeys = false
      let wasPointerLocked = false
      let stridePhase = 0
      let landingTime = Infinity
      let bodyClip: BrotherAction = 'Idle'
      let bodyClipTime = 0
      let cameraBob = 0
      let runFraming = 0
      let crawlFraming = 0
      let lastCrawl: { name: 'Crawl_Loop' | 'Pipe_Crawl_Loop', time: number } | undefined
      // Frozen the instant the take starts; the whole sequence reads it.
      let scareSetup: ScareSetup | null = null
      let scareFrom: Look | null = null
      let lastScarePost = ''
      const port = gameHost.port
      let inputActive = !port
      let hint = houseInteraction(player)
      const receiveSettings = ({ data }: MessageEvent) => {
        if (data?.channel === 'voxel-horror/input-active' && typeof data.active === 'boolean') {
          inputActive = data.active
          if (inputActive) lastOpening = ''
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
          const cameraTransform = world.get(camera, Transform).unwrap()
          const cameraPos = cameraTransform.pos
          const dx = cameraPos[0] - player.x
          const dz = cameraPos[2] - player.z
          return {
            ...player, opening: player.opening ?? null, openingView: player.opening ? openingView(player.opening, player) : null, lookSensitivity, bodyY: body.pos[1], bodyHeightScale: body.scale[1],
            keyBindings: Object.fromEntries(actions.map(action => [action, [...keyBindings[action]]])),
            bodyClip, bodyClipTime, bodyPos: Array.from(body.pos),
            bodyJointRotations: joints.map(joint => Array.from(world.get(joint, Transform).unwrap().quat)),
            cameraBob, cameraPos: Array.from(cameraPos),
            cameraQuat: Array.from(cameraTransform.quat), bodyQuat: Array.from(body.quat),
            cameraPlayerLocal: [dx * Math.cos(player.yaw) + dz * Math.sin(player.yaw),
              cameraPos[1] - player.y, dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw)],
            neckAndChest: [joints[3]!, joints[2]!].map(entity => {
              const joint = world.get(entity, Transform).unwrap()
              return { pos: Array.from(joint.pos), quat: Array.from(joint.quat), world: Array.from(readPresentationWorldMatrix(world, entity) ?? []) }
            }),
            runFraming, crawlFraming,
          }
        },
      })
      if (unregisterRead) yield unregisterRead
      const system = 'voxel-horror-first-person'
      world.addSystem(Update, {
        name: system,
        after: [FRAME_START_SCAN_SYSTEM_NAME],
        before: [ADVANCE_ANIMATION_PLAYER_SYSTEM, PROPAGATE_TRANSFORMS_SYSTEM],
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
          const restarting = pressed('restart')
          const next = updatePlayer(player, {
            side: Number(held('right')) - Number(held('left')),
            forward: Number(held('forward')) - Number(held('backward')),
            lookX: look ? mouse.movementDelta.x : 0,
            lookY: look ? mouse.movementDelta.y : 0,
            sprint,
            crouch: held('crouch'),
            interact: pressed('interact'),
            jump: pressed('jump'),
            restart: restarting,
          }, elapsed, lookSensitivity)
          if (next.opening) {
            updateOpeningScene(next)
            const view = openingView(next.opening, next)
            const encoded = JSON.stringify(view)
            if (encoded !== lastOpening) {
              lastOpening = encoded
              port?.postMessage({ channel: openingChannel, view })
            }
          }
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
            const serialised = JSON.stringify({ channel: scareChannel, overlay })
            if (serialised !== lastScarePost) {
              lastScarePost = serialised
              port?.postMessage(JSON.parse(serialised))
            }
          } else if (scareSetup && next.housePhase === 'explore') {
            scareSetup = null
            scareFrom = null
            lastScarePost = ''
            // Put the leaf back on the jamb for the next attempt.
            world.set(frontEntity, Transform, {
              pos: [frontDoor.center[0], frontDoor.center[1], frontDoor.center[2]],
              quat: [0, 0, 0, 1],
            }).unwrap()
            port?.postMessage({ channel: scareChannel, overlay: null })
          }
          const bodyMoved = next.x !== player.x || next.y !== player.y || next.z !== player.z ||
            next.height !== player.height || next.yaw !== player.yaw
          const dt = Math.max(0, Math.min(0.05, elapsed))
          const distance = Math.hypot(next.x - player.x, next.z - player.z)
          const airborne = !next.grounded
          const stepping = !airborne && distance > 0.0001 && !player.traversal && !restarting
          const running = stepping && sprint && next.crouchProgress === 0
          if (restarting) landingTime = Infinity
          else if (!player.grounded && !airborne && !player.traversal) landingTime = 0
          else landingTime += dt

          let clip: BrotherAction
          let phase: number | undefined
          if (next.traversal) {
            const { kind, progress } = next.traversal
            if (kind === 'vault') {
              clip = 'Vault_Low'
              phase = progress
            } else if (progress < mantleReachEnd) {
              clip = 'Climb_Start'
              phase = progress / mantleReachEnd
            } else {
              clip = 'Climb_End'
              phase = (progress - mantleReachEnd) / (1 - mantleReachEnd)
            }
          } else if (airborne) {
            clip = 'Jump'
          } else if (landingTime < brotherClips.Land.duration) {
            clip = 'Land'
            phase = landingTime / brotherClips.Land.duration
          } else if (next.crouchProgress > 0) {
            clip = (stepping && next.crouchProgress > 0.9 && crawlAnimationAt(next)) || 'Crouch'
            if (clip === 'Crouch' && stepping && next.crouchProgress > 0.9) clip = 'Crouch_Walk'
            if (clip === 'Crouch') phase = next.crouchProgress
          } else {
            clip = running ? 'Run' : stepping ? 'Walk' : 'Idle'
          }
          const walkingCrouched = clip === 'Crouch_Walk'
          const crawling = clip === 'Crawl_Loop' || clip === 'Pipe_Crawl_Loop'
          const blend = (weight: number, active: boolean) => restarting ? 0 :
            Math.max(0, Math.min(1, weight + (active ? 1 : -1) * dt / 0.20))
          const previousRunFraming = runFraming
          const previousCrawlFraming = crawlFraming
          runFraming = blend(runFraming, clip === 'Run')
          crawlFraming = blend(crawlFraming, crawling)
          const framingChanged = runFraming !== previousRunFraming || crawlFraming !== previousCrawlFraming
          const lookDown = Math.max(0, Math.min(1, (next.pitch - 0.72) / 0.77))
          const lookBlend = lookDown * lookDown * (3 - 2 * lookDown)
          const setback = (0.17 * runFraming + 0.36 * crawlFraming) * lookBlend
          if (bodyMoved || framingChanged || next.opening?.phase !== player.opening?.phase || next.pitch !== player.pitch) {
            world.set(brotherBody, Transform, next.opening && ['wake', 'rise'].includes(next.opening.phase)
              ? { pos: [0, -50, 0] } : brotherBodyTransform(next, setback)).unwrap()
          }
          const duration = brotherClips[clip === 'Crouch_Walk' ? 'Walk' : clip].duration
          const changed = restarting || clip !== bodyClip
          if (changed && clip === 'Idle') {
            // Idle has no leg channels, so restore their imported rest rotation.
            for (const { entity, quat } of idleLegs) world.set(entity, Transform, { quat }).unwrap()
          }
          if (phase !== undefined) bodyClipTime = phase * duration
          else if (changed) bodyClipTime = 0
          else if (clip === 'Jump') bodyClipTime = Math.min(duration * 0.94, bodyClipTime + dt)
          else bodyClipTime = (bodyClipTime + dt * (walkingCrouched ? 0.72 : 1)) % duration
          bodyClip = clip
          if (clip === 'Crawl_Loop' || clip === 'Pipe_Crawl_Loop') {
            lastCrawl = { name: clip, time: bodyClipTime }
          } else if (crawlFraming === 0) {
            lastCrawl = undefined
          }
          const outgoingCrawl = crawling ? undefined : lastCrawl
          // Keep the crouch pose dominant while Walk supplies alternating knee and hip motion.
          world.set(brotherBody, AnimationPlayer, {
            times: clipNames.map(name => {
              if (outgoingCrawl && name === outgoingCrawl.name) return outgoingCrawl.time
              if (crawling && name === 'Crouch') return brotherClips.Crouch.duration
              if (!walkingCrouched) return name === clip ? bodyClipTime : 0
              if (name === 'Crouch') return brotherClips.Crouch.duration
              return name === 'Walk' ? bodyClipTime : 0
            }),
            weights: clipNames.map(name => {
              if (crawling) return name === clip ? crawlFraming : name === 'Crouch' ? 1 - crawlFraming : 0
              if (outgoingCrawl && name === outgoingCrawl.name) return crawlFraming
              const weight = walkingCrouched
                ? name === 'Crouch' ? 0.70 : name === 'Walk' ? 0.30 : 0
                : Number(name === clip)
              return weight * (outgoingCrawl ? 1 - crawlFraming : 1)
            }),
          }).unwrap()

          if (stepping) stridePhase = (stridePhase + distance * (running ? 4 : 5)) % (2 * Math.PI)
          const landingWeight = Math.sin(Math.PI * Math.min(1, landingTime / 0.22)) ** 2
          const bob = airborne || next.traversal ? 0 :
            (stepping ? Math.abs(Math.sin(stridePhase)) * (running ? 0.008 + 0.010 * runFraming : 0.008) * (1 - next.crouchProgress) : 0)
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
          } else if (bodyMoved || framingChanged || next.opening?.phase !== player.opening?.phase || next.opening?.active !== player.opening?.active || next.pitch !== player.pitch || Math.abs(bob - cameraBob) > 0.0001 || (next.opening && cutsPlayerControl(next.opening))) {
            cameraBob = bob
            const eye = (next.opening && openingCamera(next.opening, next)) ?? cameraEye(next, cameraBob, 0.08 * Math.max(runFraming, crawlFraming))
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
    const geometry = Object.entries({ ...surfaces, ...floorColors, ...whiteboxColors, [collarKey]: [0.095, 0.083, 0.075, 1] }).flatMap(([surface, color]) => [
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
        config: {
          scene: { $asset: guidText(sceneKey) },
          brotherScene: { $asset: brotherScene },
          sisterScene: { $asset: sisterSceneGuid },
          clips: Object.fromEntries(clipNames.map(name => [name, { $asset: brotherClips[name].guid }])),
        },
      },
    })
  },
})


