import { chapterChannel, chapterCues, type ChapterCue } from '../src/chapter-one.ts'
import { sisterPhantomDoor, sisterPhantomPose, sisterPhantomRunEnd, sisterPhantomSteps } from '../src/sister-phantom.ts'
import { ruinAssets, ruinEntities, ruinRoot } from './ruin-assets.ts'
import { firstPersonBodyShadowChannel, flashlightBeam, flashlightClearance, flashlightEntities, flashlightGrip, flashlightHeldMaterials, flashlightHidden, flashlightHome, flashlightIntensity, flashlightMarker, flashlightMaterials, flashlightPickup, flashlightPickupPos, flashlightPickupPose, flashlightPickupTarget, flashlightTool, pickupContact, pickupDuration } from './flashlight.ts'
import { advanceViewMotion, baseViewFov, sampleViewMotion, stillView, traversalView } from '../src/view-motion.ts'
import { bedroomExposure, flashlightChannel, insideProtectedBedroom, ruinAdaptationSeconds, ruinApertures, ruinChannel, ruinExposure, ruinRevealed, ruinWeather, ruinZone } from '../src/ruin.ts'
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
import { ANTIALIAS_FXAA, Camera, DirectionalLight, DirectionalShadowFilterValue, Fog, FogModeValue, Materials, MeshFilter, MeshRenderer, perspective, PointLight, ShadowParticipation, Skylight, SpotLight, TONEMAP_ACES_FILMIC } from '@forgeax/engine/render'
import { ChildOf, Name, PROPAGATE_TRANSFORMS_SYSTEM, readPresentationWorldMatrix, sceneEntity, Transform, worldDespawnScene, worldResolveSceneEntity } from '@forgeax/engine/scene'
import { ok, RenderQueue, type AssetHandle, type SceneAsset, type SceneEntity } from '@forgeax/engine/types'
import { collapseDoorMotion, crawlAnimationAt, defaultLookSensitivity, facingDoor, heldItemClearance, houseInteraction, lookSettingsChannel, mantleReachEnd, maxLookSensitivity, minLookSensitivity, standingHeight, startGamePlayer, updatePlayer, type Block, type Player, type Vec3 } from '../src/graybox.ts'
import { bedroomBlocks, bedroomDecor, bedroomLights, collapseDoor, collapseWindow, exitKey, exitRoofOpening, frontDoor, houseBlocks, houseChannel, houseDecor, openingObstacles, ruinRoofHeight, ruinRoofOpenings, sisterDoor, storageDoor, storageDoorAngle, storageDoorHinge, studyDoor } from '../src/house-blockout.ts'
import { bedroomDirection, bedroomDoorLocal, bedroomSealBoards, bedroomPoint, cutsPlayerControl, openingCamera, openingChannel, openingSpawn, openingProps, openingView, titleCamera, titleChannel, titleCinematicSeconds, titleFade, titleStartChannel, windowLight } from '../src/opening.ts'
import { bedroomMaterials, bedroomMeshes, bedroomResurfaced, bedroomRoot, bedroomSceneEntities, bedroomSun, bedroomWallCollider } from './opening/bedroom.ts'
import { openingScene, outsideBedroomScenery, sisterActor, sisterSceneGuid } from './opening/opening-scene.ts'
import { p1RubbleCore } from './p1-rubble.ts'
import { doorSwingAt, makeScareSetup, scareCamera, scareChannel, scareDoor, scareOverlay, type Look, type ScareSetup } from '../src/scare.ts'
import { assetGuid, PACKAGE_IDS } from './shared/asset-refs.ts'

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

// Each Block['surface'] binds via MeshRenderer.materials to PACKAGE_IDS.materials (`material/surface-*`),
// with ceiling blocks routed to `material/surface-ceiling` so overhead plaster stays distinct from floors.
const surfaceMaterialKeys = {
  floor: 'material/surface-floor',
  wall: 'material/surface-wall',
  lintel: 'material/surface-lintel',
  door: 'material/surface-door',
  trim: 'material/surface-trim',
  vault: 'material/surface-vault',
  climb: 'material/surface-climb',
  furniture: 'material/surface-furniture',
  fixture: 'material/surface-fixture',
  window: 'material/surface-window',
  dark: 'material/surface-dark',
  shadow: 'material/surface-shadow',
} as const satisfies Record<Block['surface'], string>

const surfaceMaterialGuid = (block: Block) => {
  const key = block.surface === 'floor' && block.id.includes('ceiling')
    ? 'material/surface-ceiling'
    : surfaceMaterialKeys[block.surface]
  return AssetGuid.format(assetGuid(PACKAGE_IDS.materials, key))
}

type LampTuning = { readonly color: Vec3, readonly intensity: number, readonly range: number }
const bedroomLampTuning: Record<string, LampTuning> = {
  'house-2f-bedroom-bed-light': { color: [1, 0.88, 0.77], intensity: 3.7, range: 6.4 },
  'house-2f-bedroom-wardrobe-light': { color: [1, 0.89, 0.78], intensity: 3.4, range: 5.8 },
  'house-2f-bedroom-ensuite-light': { color: [1, 0.91, 0.78], intensity: 9, range: 5.5 },
}

const bedroomSkylight = {
  color: [0.2, 0.25, 0.33], groundColor: [0.08, 0.068, 0.058], intensity: .34, ambientIrradiance: [0, 0, 0],
} as const
const ruinSkylight = {
  color: [.22, .25, .29], groundColor: [.09, .10, .118], intensity: .13, ambientIrradiance: [.020, .023, .027],
} as const
const bedroomFillIntensity = 0.3
const stormWindow = 'house-ruin-storm'
const outsideLight: readonly (readonly [id: string, pos: Vec3, direction: Vec3, range: number, intensity: number])[] = [
  ['house-ruin-west-window', [-4.8, 2.34, 10.45], [1, -.43, .02], 6, 2],
  ['house-ruin-dining-ray', [-3.24, -1.46, 4.33], [.71, -.37, 1], 5.8, 12],
  ['house-ruin-kitchen-ray', [7.02, -1.43, 4.4], [-.16, -.5, 1], 4.5, 8],
  ['house-ruin-roof-exit', [(exitRoofOpening.x[0] + exitRoofOpening.x[1]) / 2, exitRoofOpening.top + .39,
    (exitRoofOpening.z[0] + exitRoofOpening.z[1]) / 2], [.35, -1, 0], 4.8, 8],
  ...ruinRoofOpenings.map(({ id, x, z }) => [
    `house-ruin-roof-${id}`, [(x[0] + x[1]) / 2, ruinRoofHeight + .46, (z[0] + z[1]) / 2],
    id === 'stairs' ? [0, -1, .27] as const : id === 'collapse' ? [-.16, -1, .39] as const : [.22, -1, 0] as const,
    id === 'stairs' ? 7.8 : id === 'collapse' ? 5.4 : 4.1,
    id === 'stairs' ? 16 : id === 'collapse' ? 12 : 7,
  ] as const),
]

const HERO_MESH_GUIDS = {
  PropBasin: '01a236d9-cefd-7099-9df7-07bf4f70ee7a',
  PropBedBase: '01a236d9-cefd-7099-9df7-07c05cb6d60b',
  PropBedroomDeskLeg: '01a236d9-cefd-7099-9df7-07c1106a71fd',
  PropBedroomDeskTop: '01a236d9-cefd-7099-9df7-07c2530cbf59',
  PropBookshelf: '01a236d9-cefd-7099-9df7-07c3262501e8',
  PropClimbCrate: '01a236d9-cefd-7099-9df7-07c42b6feece',
  PropCoffeeTable: '01a236d9-cefd-7099-9df7-07c5ae50e16c',
  PropCrateSmall: '01a236d9-cefd-7099-9df7-07c64a63fb5d',
  PropDiningChair: '01a236d9-cefd-7099-9df7-07c73711a2a4',
  PropDiningTable: '01a236d9-cefd-7099-9df7-07c809491f25',
  PropDoorMain: '01a236d9-cefd-7099-9df7-07c928432c28',
  PropHeadboard: '01a236d9-cefd-7099-9df7-07cad2a510d1',
  PropKitchenCounter: '01a236d9-cefd-7099-9df7-07cbfe3ee95b',
  PropMattress: '01a236d9-cefd-7099-9df7-07cc001e9b90',
  PropMediaUnit: '01a236d9-cefd-7099-9df7-07cd4c60512c',
  PropPillow: '01a236d9-cefe-702c-812f-78efaacdcd19',
  PropScareFigure: '01a236d9-cefe-702c-812f-78f0ab32e98c',
  PropShoeCabinet: '01a236d9-cefe-702c-812f-78f161bfbc85',
  PropSofaBack: '01a236d9-cefe-702c-812f-78f2058b426d',
  PropSofaBase: '01a236d9-cefe-702c-812f-78f34e737ad2',
  PropStudyCabinet: '01a236d9-cefe-702c-812f-78f45f6b6981',
  PropStudyDesk: '01a236d9-cefe-702c-812f-78f5537b1ba0',
  PropToiletBowl: '01a236d9-cefe-702c-812f-78f64dc6eea2',
  PropToiletCistern: '01a236d9-cefe-702c-812f-78f7a2d812d2',
  PropVanity: '01a236d9-cefe-702c-812f-78f8951403c8',
  PropVaultChest: '01a236d9-cefe-702c-812f-78f9e6533abc',
  PropWardrobe: '01a236d9-cefe-702c-812f-78fa756048aa',
} as const

type HeroPropOverride = {
  readonly mesh: string
  readonly scale?: Vec3
  readonly quat?: readonly [number, number, number, number]
  readonly useSurfaceMaterial?: boolean
}

const Y90: readonly [number, number, number, number] = [0, Math.SQRT1_2, 0, Math.SQRT1_2]
const Y180: readonly [number, number, number, number] = [0, 1, 0, 0]

const HERO_PROP_OVERRIDES: Record<string, HeroPropOverride> = {
  'house-2f-sister-door': { mesh: HERO_MESH_GUIDS.PropDoorMain, scale: [0.98 / 1.5, 2.16 / 2.2, 0.16 / 0.22] },
  'house-1f-front-door': { mesh: HERO_MESH_GUIDS.PropDoorMain, quat: Y90, scale: [1.1 / 1.5, 2.16 / 2.2, 0.16 / 0.22] },
  'house-1f-living-vault': { mesh: HERO_MESH_GUIDS.PropVaultChest, quat: Y90, scale: [2.69 / 1.36, 0.65 / 0.86, 0.51 / 0.48] },
  'house-1f-kitchen-climb': { mesh: HERO_MESH_GUIDS.PropClimbCrate, quat: Y90, scale: [2.93 / 1.36, 1.23 / 1.14, 0.92 / 1.12] },
  'house-2f-bedroom-bed-base': { mesh: HERO_MESH_GUIDS.PropBedBase },
  'house-2f-bedroom-mattress': { mesh: HERO_MESH_GUIDS.PropMattress },
  'house-2f-bedroom-headboard': { mesh: HERO_MESH_GUIDS.PropHeadboard },
  'house-2f-bedroom-pillow': { mesh: HERO_MESH_GUIDS.PropPillow },
  'house-2f-bedroom-wardrobe': { mesh: HERO_MESH_GUIDS.PropWardrobe },
  'house-2f-bedroom-desk-top': { mesh: HERO_MESH_GUIDS.PropBedroomDeskTop },
  'house-2f-bedroom-desk-left': { mesh: HERO_MESH_GUIDS.PropBedroomDeskLeg },
  'house-2f-bedroom-desk-right': { mesh: HERO_MESH_GUIDS.PropBedroomDeskLeg },
  'house-2f-bedroom-ensuite-vanity': { mesh: HERO_MESH_GUIDS.PropVanity, quat: [0, 1, 0, 0] },
  'house-2f-bedroom-ensuite-basin': { mesh: HERO_MESH_GUIDS.PropBasin, quat: [0, 1, 0, 0] },
  'house-2f-bedroom-ensuite-toilet': { mesh: HERO_MESH_GUIDS.PropToiletBowl },
  'house-2f-bedroom-ensuite-cistern': { mesh: HERO_MESH_GUIDS.PropToiletCistern },
  'house-2f-study-desk': { mesh: HERO_MESH_GUIDS.PropStudyDesk },
  'house-2f-study-bookshelf': { mesh: HERO_MESH_GUIDS.PropBookshelf },
  'house-2f-study-cabinet': { mesh: HERO_MESH_GUIDS.PropStudyCabinet },
  'house-2f-study-crate': { mesh: HERO_MESH_GUIDS.PropCrateSmall },
  'house-1f-living-sofa-base': { mesh: HERO_MESH_GUIDS.PropSofaBase },
  'house-1f-living-sofa-back': { mesh: HERO_MESH_GUIDS.PropSofaBack },
  'house-1f-living-coffee-table': { mesh: HERO_MESH_GUIDS.PropCoffeeTable },
  'house-1f-living-media-unit': { mesh: HERO_MESH_GUIDS.PropMediaUnit },
  'house-1f-dining-table': { mesh: HERO_MESH_GUIDS.PropDiningTable },
  'house-1f-dining-chair-0': { mesh: HERO_MESH_GUIDS.PropDiningChair },
  'house-1f-dining-chair-1': { mesh: HERO_MESH_GUIDS.PropDiningChair },
  'house-1f-dining-chair-2': { mesh: HERO_MESH_GUIDS.PropDiningChair, quat: Y180 },
  'house-1f-dining-chair-3': { mesh: HERO_MESH_GUIDS.PropDiningChair, quat: Y180 },
  'house-1f-kitchen-counter': { mesh: HERO_MESH_GUIDS.PropKitchenCounter },
  'house-1f-foyer-shoe-cabinet': { mesh: HERO_MESH_GUIDS.PropShoeCabinet },
  'house-scare-shadow': { mesh: HERO_MESH_GUIDS.PropScareFigure, useSurfaceMaterial: true },
}

function box(block: Block, surface: string = block.id.startsWith('house-') ? `house-${block.surface}` : block.surface): SceneEntity {
  if (block.id === openingProps.blanket) {
    return { components: { Name: { value: block.id }, Transform: { pos: block.center, scale: block.size } } }
  }
  const hero = HERO_PROP_OVERRIDES[block.id]
  if (hero !== undefined) {
    // Keep frontEntity as a clean unrotated Transform root so the scare door-swing animation
    // rotates around the north jamb without clobbering the PropDoorMain Y90 orientation.
    if (block.id === frontDoor.id) {
      return { components: {
        Name: { value: block.id },
        Transform: { pos: block.center },
      } }
    }
    return { components: {
      Name: { value: block.id },
      Transform: {
        pos: block.center,
        scale: hero.scale ?? [1, 1, 1],
        ...(hero.quat === undefined ? {} : { quat: hero.quat }),
      },
      MeshFilter: { assetHandle: hero.mesh },
      MeshRenderer: { materials: hero.useSurfaceMaterial ? [surfaceMaterialGuid(block)] : [] },
      ShadowParticipation: { cast: block.surface !== 'shadow', receive: true },
    } }
  }
  return { components: {
    Name: { value: block.id },
    Transform: { pos: block.center, scale: block.size },
    MeshFilter: { assetHandle: guidText(`mesh/${surface}`) },
    MeshRenderer: { materials: [block.id === collarKey ? guidText(`material/${surface}`) : surfaceMaterialGuid(block)] },
    ShadowParticipation: {
      cast: block.surface === 'climb' || block.surface === 'vault' || block.id.startsWith('house-ruin-') ||
        (/^house-(?:1f|2f|stair|scare)-/.test(block.id) && !block.id.startsWith('house-2f-bedroom-') && ['wall', 'floor', 'lintel', 'door'].includes(block.surface)),
      receive: true,
    },
  } }
}

function lamp(name: string, pos: Vec3, color: Vec3, intensity: number, range = 7.5, decay = 1.65): SceneEntity {
  return { components: {
    Name: { value: name },
    Transform: { pos },
    PointLight: { color, intensity, range, decay },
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
    [...houseBlocks, sisterDoor, frontDoor, ...houseDecor, ...openingObstacles]
      .filter(block => block.id !== p1RubbleCore)
      .filter(block => !block.id.startsWith('house-1f-dining-table') && !block.id.startsWith('house-1f-dining-chair-') && block.id !== 'house-1f-kitchen-counter' && block.id !== 'house-2f-wall-west-end' && block.id !== 'house-1f-wall-north-end' && !block.id.startsWith('house-link-') && !block.id.includes('-collider') && !bedroomResurfaced(block.id))
      .map(block => [block.id, box(block)]),
  )
  for (const [id, pos, color, intensity] of bedroomLights) {
    const tuned = bedroomLampTuning[id]
    entities[id] = lamp(id, pos, tuned?.color ?? color, tuned?.intensity ?? intensity, tuned?.range)
  }
  // Keep the original wall collider, but open the visual window recess.
  for (const block of [
    { id: 'house-ruin-window-left', center: [-4,1.49,9.25], size: [.16,2.98,.5], surface: 'wall' },
    { id: 'house-ruin-window-right', center: [-4,1.49,14.25], size: [.16,2.98,5.5], surface: 'wall' },
    { id: 'house-ruin-window-sill', center: [-4,.44,10.5], size: [.16,.88,2], surface: 'wall' },
    { id: 'house-ruin-window-header', center: [-4,2.79,10.5], size: [.16,.38,2], surface: 'wall' },
  ] satisfies Block[]) entities[block.id] = box(block)
  entities[storageDoor.id] = { components: {
    Name: { value: storageDoor.id }, Transform: { pos: storageDoorHinge },
  } }
  entities[studyDoor.id] = box(studyDoor)
  entities[collapseDoor.id] = { components: { Name: { value: collapseDoor.id }, Transform: { pos: collapseDoor.center } } }
  for (const door of [sisterDoor, studyDoor, frontDoor]) {
    const parent = door === frontDoor ? door.id : undefined
    const handles: Vec3 = door === frontDoor ? [.10, -.03, .37]
      : [door.center[0] + .36, door.center[1] - .03, door.center[2] + .11]
    const handle = box({ id: door.id + '-handle', center: handles, size: [.075,.045,.13], surface: 'trim' })
    entities[door.id + '-handle'] = parent
      ? { components: { ...handle.components, ChildOf: { parent } } } : handle
  }
  for (const [id, center, size, finish] of [
    ['paper', [.104, .30, .12], [.009, .282, .218], 'paper'],
    ['tape', [.112, .442, .12], [.012, .042, .094], 'edge'],
  ] as const) {
    const mesh = box({ id: 'house-v5-note-' + id, center, size, surface: 'trim' })
    entities['house-v5-note-' + id] = { components: { ...mesh.components, ChildOf: { parent: frontDoor.id },
      MeshRenderer: { materials: [guidText('material/ruin-' + finish)] } } }
  }
  entities[outsideBedroomScenery] = { components: { Name: { value: outsideBedroomScenery }, Transform: {} } }
  for (const [id, entity] of Object.entries(entities)) {
    if (id === windowLight || id.startsWith('house-2f-bedroom-')) continue
    if (id.startsWith('house-') && !entity.components.ChildOf) entities[id] = { components: { ...entity.components, ChildOf: { parent: outsideBedroomScenery } } }
  }
  Object.assign(entities, ruinEntities(guidText))
  Object.assign(entities, bedroomSceneEntities(guidText))
  for (const block of [...bedroomBlocks, ...bedroomDecor, bedroomDoorLocal]) {
    if (block.id === bedroomWallCollider || block.id.includes('-collider') || bedroomResurfaced(block.id)) continue
    const entity = box(block)
    entities[block.id] = { components: { ...entity.components, ChildOf: { parent: bedroomRoot } } }
  }
  for (const board of bedroomSealBoards) {
    const entity = box(board)
    entities[board.id] = { components: { ...entity.components, Transform: { pos: [0,-50,0], scale: board.size },
      MeshRenderer: { materials: [guidText('material/ruin-oak')] } } }
  }
  entities[bedroomSun] = { components: {
    Name: { value: bedroomSun },
    Transform: { pos: bedroomPoint([-10.98, 2.99, 3.39]) },
    SpotLight: { direction: bedroomDirection([0.46, -0.45, 0.77]), color: [1, 0.80, 0.55], intensity: 21, range: 9.2, innerConeDeg: 22, outerConeDeg: 38, castShadow: true },
  } }
  entities['bedroom-desk-lamp'] = lamp('Bedroom desk lamp', bedroomPoint([-6.65, 1.16, 6.84]), [1, 0.82, 0.57], 1.1, 1.1)
  const frontLeaf = HERO_PROP_OVERRIDES[frontDoor.id]
  if (frontLeaf !== undefined) {
    entities[`${frontDoor.id}-leaf`] = { components: {
      Name: { value: `${frontDoor.id}-leaf` },
      ChildOf: { parent: frontDoor.id },
      Transform: {
        pos: [0, 0, 0],
        scale: frontLeaf.scale ?? [1, 1, 1],
        ...(frontLeaf.quat === undefined ? {} : { quat: frontLeaf.quat }),
      },
      MeshFilter: { assetHandle: frontLeaf.mesh },
      MeshRenderer: { materials: [] },
      ShadowParticipation: { cast: true, receive: true },
    } }
  }
  entities['house-2f-bedroom-lamp-accent'] = lamp('Bedroom bedside accent', bedroomPoint([-12.9, 0.95, 5.95]), [1, 0.74, 0.53], 2.4, 4.1, 1.6)
  for (const [id, pos, direction, range] of [
    [stormWindow, [collapseWindow.x, 2.08, collapseWindow.z + .66], [-.17, -.40, -1], 6.5],
    ...outsideLight,
  ] as const) entities[id] = { components: { Name: {value:id}, Transform:{pos}, SpotLight:{
    direction, color:[.57,.67,.78], intensity:0, range, innerConeDeg:24, outerConeDeg:40,
    castShadow:false, nearPlane:.08, normalBias:.014,
  } } }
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
      ShadowParticipation: { cast: true, receive: false, channels: firstPersonBodyShadowChannel },
    } }
  }
  entities[collarKey] = { components: {
    ...box({ id: collarKey, center: [0, 0.364, 0.006], size: [0.228, 0.028, 0.158], surface: 'trim' }, collarKey).components,
    ChildOf: { parent: brotherBodyKey },
  } }
  entities.camera = { components: {
    Name: { value: 'First-person camera' },
    Transform: { pos: [openingSpawn.x, 0.77, openingSpawn.z], quat: Array.from(quat.fromLookAt(quat.create(), [0, 0, 0], [Math.sin(openingSpawn.yaw) * Math.cos(openingSpawn.pitch), -Math.sin(openingSpawn.pitch), -Math.cos(openingSpawn.yaw) * Math.cos(openingSpawn.pitch)], [0, 1, 0])) },
    Camera: {
      ...perspective({ fov: baseViewFov, aspect: 16 / 9, near: 0.04, far: 32 }),
      tonemap: TONEMAP_ACES_FILMIC,
      exposure: bedroomExposure,
      antialias: ANTIALIAS_FXAA,
      clearColor: [0.012, 0.016, 0.024, 1],
    },
  } }
  Object.assign(entities, flashlightEntities(guidText, ruinRoot))
  entities.skylight = { components: {
    Name: { value: 'Interior ambient skylight' },
    Skylight: bedroomSkylight,
  } }
  entities.fog = { components: {
    Name: { value: 'Interior haze' },
    Fog: { mode: FogModeValue.exp2, color: [0.012, 0.016, 0.024], density: 0.036 },
  } }
  entities.fill = { components: {
    Name: { value: 'Moonlight directional fill' },
    DirectionalLight: {
      direction: [-0.65, -0.74, -0.18], color: [0.48, 0.58, 0.8], intensity: bedroomFillIntensity,
      castShadow: true, shadowDistance: 36, shadowFilter: DirectionalShadowFilterValue.pcfSoft,
    },
  } }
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
      const storageDoorEntity = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, storageDoor.id)).unwrap()
      const frontEntity = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, frontDoor.id)).unwrap()
      const brotherBody = worldResolveSceneEntity(world, root, sceneEntity(sceneKey, brotherBodyKey)).unwrap()
      const resolve = (id: string) => worldResolveSceneEntity(world, root, sceneEntity(sceneKey, id)).unwrap()
      const collapseDoorEntity = resolve(collapseDoor.id)
      const keyEntity = resolve(exitKey.id)
      const lightningEntity = resolve('house-v5-lightning')
      const sisterAsset = (await assets.load(assets.parseGuid(config.sisterScene), 'scene')).unwrap()
      yield () => assets.release(sisterAsset).unwrap()
      const sisterEntity = resolve(sisterActor)
      const sisterRoot = assets.instantiate(sisterAsset, world, sisterEntity).unwrap()
      yield () => worldDespawnScene(world, sisterRoot).unwrap()
      const updateOpeningScene = openingScene(world, resolve, sisterRoot)
      const bedroomFill = resolve('fill')
      const bedroomSky = resolve('skylight')
      const fixedBedroomLights = [...bedroomLights.map(([id]) => id), 'bedroom-desk-lamp', 'house-2f-bedroom-lamp-accent']
        .filter(id => id !== windowLight)
        .map(id => {
          const entity = resolve(id)
          return { entity, intensity: world.get(entity, PointLight).unwrap().intensity }
        })
      const exteriorLights = outsideLight.map(([id, , , , intensity]) => ({ id, entity: resolve(id), intensity }))
      let lastReveal: boolean | undefined
      let lastProtected: boolean | undefined
      let apertureGroup: readonly string[] | undefined
      let adaptationTime = 0
      const heardChapter = new Set<ChapterCue>()
      let weatherTime = 0, weatherSend = 0
      let weather = { flash: 0, thunder: -1 }
      const ruinNodes = { root: resolve(ruinRoot), rain: resolve('house-ruin-rain'), storm: resolve(stormWindow) }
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
        world.addComponent(entity, {
          component: ShadowParticipation,
          data: { channels: firstPersonBodyShadowChannel },
        }).unwrap()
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
      const handFlashlight = resolve(flashlightGrip)
      const heldTool = resolve(flashlightTool)
      const sillFlashlight = resolve(flashlightPickup)
      const handBeam = resolve(flashlightBeam)
      const flashlightMaterialHandles = new Map<string, AssetHandle<'material'>>()
      for (const key of new Set(flashlightHeldMaterials.flatMap(({ off, on }) => [off, on]))) {
        const handle = (await assets.load(guidText(key), 'material')).unwrap()
        flashlightMaterialHandles.set(key, handle)
        yield () => assets.release(handle).unwrap()
      }
      const flashlightMeshes = flashlightHeldMaterials.map(({ id, off, on }) => ({
        entity: resolve(id), off: flashlightMaterialHandles.get(off)!, on: flashlightMaterialHandles.get(on)!,
      }))
      const flashlightLens = resolve('player-flashlight-lens')
      const flashlightPalm = resolve('player-flashlight-palm')
      let pickupTime: number | null = null
      let pickupReady = false
      let lastPickupHud = ''
      let flashlightEnabled = true
      let holdingFlashlight = false
      let flashlightLit = false
      let gripReach = 1
      updateOpeningScene(player)
      let lastOpening = ''
      let lookSensitivity = defaultLookSensitivity
      let keyBindings: KeyBindings = defaultKeyBindings
      let editingKeys = false
      let wasPointerLocked = false
      let viewMotion = stillView
      let viewFov = baseViewFov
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
      // -1 until the title card's start button is pressed; then it counts the blackout.
      let titleStarted = -1
      let titleTime = 0
      let lastTitle = ''
      const postTitle = (fade: number) => {
        const encoded = fade.toFixed(3)
        if (encoded === lastTitle) return
        lastTitle = encoded
        port?.postMessage({ channel: titleChannel, fade: fade })
      }
      let hint = houseInteraction(player)
      const receiveSettings = ({ data }: MessageEvent) => {
        if (data?.channel === titleStartChannel) {
          if (titleStarted < 0) titleStarted = 0
          return
        }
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
          const sister = world.get(sisterEntity, Transform).unwrap()
          return {
            sister: {
              x: sister.pos[0],
              y: sister.pos[1],
              z: sister.pos[2],
              upY: 1 - 2 * ((sister.quat[0] ?? 0) ** 2 + (sister.quat[2] ?? 0) ** 2),
              forwardZ: 2 * ((sister.quat[0] ?? 0) ** 2 + (sister.quat[1] ?? 0) ** 2) - 1,
            },
            sisterPhantom: {
              age: player.sisterPhantomAge,
              staged: player.sisterPhantomStaged,
              running: player.sisterPhantomAge !== null && player.sisterPhantomAge < sisterPhantomRunEnd,
              doorSound: player.sisterPhantomDoorPlayed,
              doorSwing: collapseDoorMotion(player),
            },
            flashlight: {
              held: holdingFlashlight, lit: flashlightLit,
              acquired: pickupTime === pickupDuration, pickupReady, pickupTime,
              onSill: pickupTime === null || pickupTime < pickupContact,
              lensMaterial: world.get(flashlightLens, MeshRenderer).unwrap().materials[0],
              handMaterial: world.get(flashlightPalm, MeshRenderer).unwrap().materials[0],
              direction: Array.from(world.get(handBeam, SpotLight).unwrap().direction),
              intensity: world.get(handBeam, SpotLight).unwrap().intensity,
              castsShadow: world.get(handBeam, SpotLight).unwrap().castShadow,
            },
            chapterCues: [...heardChapter],
            ruin: {
              ...weather, time: weatherTime, zone: ruinZone(player), protected: insideProtectedBedroom(player), revealed: ruinRevealed(player),
              skyFill: world.get(bedroomSky, Skylight).unwrap().intensity,
              ambientIrradiance: Array.from(world.get(bedroomSky, Skylight).unwrap().ambientIrradiance),
              exposure: world.get(camera, Camera).unwrap().exposure,
              directionalFill: world.get(bedroomFill, DirectionalLight).unwrap().intensity,
              exteriorLights: Object.fromEntries(exteriorLights.map(({ id, entity }) => [id, world.get(entity, SpotLight).unwrap().intensity])),
            },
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
          // The title card owns the frame until its blackout hands over to the wake take.
          if (titleStarted < titleCinematicSeconds) {
            const delta = world.getResource(Time).delta
            if (titleStarted >= 0) titleStarted = Math.min(titleCinematicSeconds, titleStarted + delta)
            titleTime += delta
            const frame = titleCamera(titleTime)
            const rotation = quat.fromLookAt(quat.create(), frame.eye,
              [frame.eye[0] + Math.sin(frame.yaw), frame.eye[1], frame.eye[2] - Math.cos(frame.yaw)], [0, 1, 0])
            world.set(camera, Transform, {
              pos: frame.eye,
              quat: [rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0, rotation[3] ?? 1],
            }).unwrap()
            postTitle(titleFade(titleStarted))
            if (titleStarted >= titleCinematicSeconds) lastOpening = ''
            return
          }
          if (!inputActive || editingKeys) return
          const { keyboard, mouse } = world.getResource<InputSnapshot>(INPUT_SNAPSHOT_RESOURCE_KEY)
          const look = mouse.pointerLocked === wasPointerLocked && (mouse.pointerLocked || mouse.button(1))
          wasPointerLocked = mouse.pointerLocked
          const elapsed = world.getResource(Time).delta
          const held = (action: Action) => keyBindings[action].some(code => keyboard.downCode(code))
          const pressed = (action: Action) => keyBindings[action].some(code => keyboard.justPressedCode(code))
          const sprint = held('sprint')
          const restarting = pressed('restart')
          const wasPickingUp = pickupTime !== null && pickupTime < pickupDuration
          const takingFlashlight = pickupReady && pressed('interact')
          const next = wasPickingUp || takingFlashlight ? player : updatePlayer(player, {
            side: Number(held('right')) - Number(held('left')),
            forward: Number(held('forward')) - Number(held('backward')),
            lookX: look ? mouse.movementDelta.x : 0,
            lookY: look ? mouse.movementDelta.y : 0,
            sprint,
            crouch: held('crouch'),
            interact: pressed('interact'),
            jump: pressed('jump'),
            restart: restarting,
            skip: pressed('skip'),
            chores: pressed('chores'),
          }, elapsed, lookSensitivity)
          const protectedRoom = insideProtectedBedroom(next)
          const hadToolInHand = pickupTime !== null && pickupTime >= pickupContact
          if (player.housePhase === 'complete' && next.housePhase === 'explore') {
            flashlightEnabled = true
            pickupTime = null
          } else if (takingFlashlight) pickupTime = 0
          else if (wasPickingUp && pickupTime !== null) pickupTime = Math.min(pickupDuration, pickupTime + elapsed)
          const acquired = pickupTime === pickupDuration
          const pickingUp = pickupTime !== null && !acquired
          const hasToolInHand = pickupTime !== null && pickupTime >= pickupContact
          if (hasToolInHand !== hadToolInHand || takingFlashlight) {
            world.set(sillFlashlight, Transform, { pos: hasToolInHand ? flashlightHidden : flashlightPickupPos }).unwrap()
            world.set(heldTool, Transform, { pos: hasToolInHand ? [0, 0, 0] : flashlightHidden }).unwrap()
          }
          const holding = acquired && !protectedRoom && next.housePhase === 'explore' && !next.traversal
          if (holding && pressed('flashlight')) flashlightEnabled = !flashlightEnabled
          const wasHolding = holdingFlashlight
          holdingFlashlight = holding
          const lit = acquired && !protectedRoom && flashlightEnabled && (next.housePhase === 'explore' || next.housePhase === 'scare')
          const reveal = ruinRevealed(next)
          weatherTime = restarting || !reveal ? 0 : weatherTime + elapsed
          if (!reveal && heardChapter.size) {
            heardChapter.clear()
            port?.postMessage({ channel: chapterChannel, reset: true })
          }
          const triedSister = pressed('interact') && next.housePhase === 'explore' && facingDoor(next, sisterDoor)
          const chapter = chapterCues(next, weatherTime, triedSister).filter(cue => !heardChapter.has(cue))
          for (const cue of chapter) heardChapter.add(cue)
          if (chapter.length || next.housePhase !== player.housePhase) {
            port?.postMessage({ channel: chapterChannel, cues: chapter, phase: next.housePhase })
          }
          if (next.sisterPhantomAge !== null && next.sisterPhantomAge !== player.sisterPhantomAge) {
            const previousAge = player.sisterPhantomAge ?? -1
            for (const [index, time] of next.sisterPhantomDoorPlayed ? [] : sisterPhantomSteps.entries()) {
              if (previousAge < time && next.sisterPhantomAge >= time) {
                const [x, , z] = sisterPhantomPose(time).at
                port?.postMessage({ channel: chapterChannel, sisterSound: { at: [x, .08, z], foot: index % 2 } })
              }
            }
            if (!player.sisterPhantomDoorPlayed && next.sisterPhantomDoorPlayed) {
              port?.postMessage({ channel: chapterChannel, sisterSound: { at: sisterPhantomDoor } })
            }
          }
          if (lastReveal !== reveal) {
            world.set(bedroomSky, Skylight, reveal ? ruinSkylight : bedroomSkylight).unwrap()
            world.set(bedroomFill, DirectionalLight, { intensity: reveal ? 0 : bedroomFillIntensity }).unwrap()
            world.set(ruinNodes.root, Transform, { pos: reveal ? [0, 0, 0] : [0, -60, 0] }).unwrap()
            lastReveal = reveal
          }
          if (lastProtected !== protectedRoom) {
            for (const light of fixedBedroomLights) {
              world.set(light.entity, PointLight, { intensity: protectedRoom ? light.intensity : 0 }).unwrap()
            }
            lastProtected = protectedRoom
          }
          const nextAdaptationTime = reveal ? Math.min(ruinAdaptationSeconds, adaptationTime + elapsed) : 0
          if (nextAdaptationTime !== adaptationTime) {
            world.set(camera, Camera, { exposure: ruinExposure(nextAdaptationTime) }).unwrap()
            adaptationTime = nextAdaptationTime
          }
          const apertures = ruinApertures(next)
          const aperturesChanged = apertures !== apertureGroup
          if (aperturesChanged) {
            for (const light of exteriorLights) {
              const active = apertures.includes(light.id)
              world.set(light.entity, SpotLight, { intensity: active ? light.intensity : 0, castShadow: active }).unwrap()
            }
            apertureGroup = apertures
          }
          const previousFlash = weather.flash
          weather = !reveal ? { flash: 0, thunder: -1 } : ruinWeather(next.collapseLightningAge)
          if (reveal) {
            world.set(ruinNodes.rain, Transform, { pos: [0, -(weatherTime * 3.7 % .24), 0] }).unwrap()
          }
          if (previousFlash !== weather.flash || aperturesChanged) {
            const active = apertures.includes(stormWindow)
            world.set(ruinNodes.storm, SpotLight, { intensity: active ? 1.4 + weather.flash * 43 : 0, castShadow: active }).unwrap()
            world.set(lightningEntity, Transform, { pos: active && weather.flash > .35 ? [0, 0, 0] : [0, -60, 0] }).unwrap()
          }
          weatherSend += elapsed
          if(weatherSend > .1) {
            weatherSend = 0
            port?.postMessage({channel:ruinChannel, zone:ruinZone(next), thunder:weather.thunder, time:weatherTime, x:next.x, y:next.y+next.height-.12, z:next.z, yaw:next.yaw, phase:next.housePhase, nearThunder:next.collapseLightningAge !== null && next.collapseLightningAge < 3})
          }
          if (next.opening) {
            updateOpeningScene(next, elapsed)
            const view = openingView(next.opening, next)
            const encoded = JSON.stringify(view)
            if (encoded !== lastOpening) {
              lastOpening = encoded
              port?.postMessage({ channel: openingChannel, view })
            }
          }
          const nextHint = houseInteraction(next)
          if (nextHint !== hint || next.housePhase !== player.housePhase ||
            next.exitNoteOpen !== player.exitNoteOpen || next.exitNoteRead !== player.exitNoteRead ||
            next.exitLockAttempts !== player.exitLockAttempts || next.exitKeyTaken !== player.exitKeyTaken) {
            hint = nextHint
            port?.postMessage({ channel: houseChannel, hint, phase: next.housePhase, noteOpen: next.exitNoteOpen,
              noteRead: next.exitNoteRead, locked: next.exitLockAttempts !== player.exitLockAttempts, keyTaken: next.exitKeyTaken })
          }
          if (next.storageDoorProgress !== player.storageDoorProgress) {
            const half = storageDoorAngle(next.storageDoorProgress)/2
            world.set(storageDoorEntity, Transform, {
              pos: [storageDoorHinge[0], storageDoorHinge[1], storageDoorHinge[2]+next.storageDoorProgress*.10],
              quat: [0, Math.sin(half), 0, Math.cos(half)],
            }).unwrap()
          }
          const doorSwing = collapseDoorMotion(next)
          if (doorSwing !== collapseDoorMotion(player)) {
            const angle = doorSwing * Math.PI / 2
            const [x, y, z] = collapseDoor.center
            const halfWidth = collapseDoor.size[0] / 2
            world.set(collapseDoorEntity, Transform, {
              pos: [x + halfWidth * (1 - Math.cos(angle)), y, z + halfWidth * Math.sin(angle)],
              quat: [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)],
            }).unwrap()
          }
          if (next.exitKeyTaken !== player.exitKeyTaken) {
            world.set(keyEntity, Transform, { pos: next.exitKeyTaken ? [0, -60, 0] : [0, 0, 0] }).unwrap()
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
            const swing = doorSwingAt(time)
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
          const running = stepping && sprint && next.opening?.phase !== 'reveal' && next.crouchProgress === 0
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

          const scriptedEye = next.opening && openingCamera(next.opening, next)
          const regularView = next.housePhase === 'explore' && !scriptedEye && !(next.opening && cutsPlayerControl(next.opening) && next.opening.phase !== 'reveal')
          viewMotion = regularView && !restarting
            ? advanceViewMotion(viewMotion, dt, distance, !stepping || next.traversal ? 'idle'
              : running ? 'run' : crawling ? 'crawl' : walkingCrouched ? 'crouch' : 'walk')
            : stillView
          const motion = sampleViewMotion(viewMotion, next.crouchProgress, crawling)
          const fov = regularView ? motion.fov : baseViewFov
          if (fov !== viewFov) {
            world.set(camera, Camera, { fov }).unwrap()
            viewFov = fov
          }
          const landingWeight = Math.sin(Math.PI * Math.min(1, landingTime / 0.22)) ** 2
          const anim = next.traversal && regularView ? traversalView(next.traversal.kind, next.traversal.progress) : motion
          const movementOffset = regularView && !next.traversal && !airborne
          let aim: Vec3 = [Math.cos(next.pitch) * Math.sin(next.yaw), -Math.sin(next.pitch), -Math.cos(next.pitch) * Math.cos(next.yaw)]
          let viewForward = aim
          let viewRight: Vec3 = [Math.cos(next.yaw), 0, Math.sin(next.yaw)]
          let viewUp: Vec3 = [0, 1, 0]
          if (scareSetup && next.housePhase !== 'explore') {
            // The take owns the camera: no bob, no player look, just the scripted
            // frame with the impact shake folded in.
            cameraBob = 0
            const frame = scareCamera(scareSetup, scareFrom ?? { yaw: next.yaw, pitch: next.pitch }, next.scareTime)
            const [dx, dy, dz] = frame.focus.map((point, i) => point - frame.eye[i]!) as [number, number, number]
            const length = Math.hypot(dx, dy, dz) || 1
            aim = [dx / length, dy / length, dz / length]
            const rotation = quat.fromLookAt(quat.create(), frame.eye, frame.focus, frame.up)
            world.set(camera, Transform, {
              pos: frame.eye,
              quat: [rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0, rotation[3] ?? 1],
            }).unwrap()
          } else {
            const base = scriptedEye || cameraEye(next, 0, 0.08 * Math.max(runFraming, crawlFraming))
            const offset: Vec3 = movementOffset
              ? [viewRight[0]*motion.side, motion.vertical-landingWeight*.025, viewRight[2]*motion.side]
              : [0,0,0]
            const safe = movementOffset && (offset[0] || offset[1] || offset[2])
              ? heldItemClearance(next, base, [{offset, halfSize: [.05,.05,.05]}]) : 1
            cameraBob = offset[1]*safe
            const eye: Vec3 = [base[0]+offset[0]*safe,base[1]+cameraBob,base[2]+offset[2]*safe]
            const pitch = Math.max(-1.55, Math.min(1.55, next.pitch + (regularView ? anim.pitch : 0)))
            const roll = regularView ? anim.roll : 0
            viewForward = [Math.cos(pitch)*Math.sin(next.yaw),-Math.sin(pitch),-Math.cos(pitch)*Math.cos(next.yaw)]
            const up: Vec3 = [-viewRight[2]*viewForward[1], Math.cos(pitch), viewRight[0]*viewForward[1]]
            viewUp = [up[0]*Math.cos(roll)-viewRight[0]*Math.sin(roll), up[1]*Math.cos(roll), up[2]*Math.cos(roll)-viewRight[2]*Math.sin(roll)]
            viewRight = [viewRight[0]*Math.cos(roll)+up[0]*Math.sin(roll), up[1]*Math.sin(roll), viewRight[2]*Math.cos(roll)+up[2]*Math.sin(roll)]
            const focus: Vec3 = [
              eye[0] + viewForward[0], eye[1] + viewForward[1], eye[2] + viewForward[2],
            ]
            const rotation = quat.fromLookAt(quat.create(), eye, focus, viewUp)
            world.set(camera, Transform, {
              pos: eye,
              quat: [rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0, rotation[3] ?? 1],
            }).unwrap()
          }
          const cameraPose = world.get(camera, Transform).unwrap()
          const eye: Vec3 = [cameraPose.pos[0]!, cameraPose.pos[1]!, cameraPose.pos[2]!]
          const pickupOffset = pickupTime === null ? flashlightPickupTarget(next, eye, viewForward) : null
          pickupReady = pickupOffset !== null
          const marker = pickupOffset ? flashlightMarker(pickupOffset, viewForward, viewRight, viewUp, fov) : null
          const pickupHud = JSON.stringify({ marker, acquired })
          if (pickupHud !== lastPickupHud) {
            lastPickupHud = pickupHud
            port?.postMessage({ channel: flashlightChannel, marker, acquired })
          }
          if (pickingUp && pickupTime !== null) {
            world.set(handFlashlight, Transform, {
              ...flashlightPickupPose(pickupTime, eye, viewForward, viewRight, viewUp, cameraPose.quat), scale: [1,1,1],
            }).unwrap()
          } else if (holding || lit) {
            if (holding) {
              const safeReach = flashlightClearance(next, eye, viewForward, viewRight)
              const reach = Math.min(safeReach, gripReach + (1-gripReach)*(1-Math.exp(-16*elapsed)))
              if (!wasHolding || reach !== gripReach) {
                // Never let the model cross a surface. Recover gently once clear.
                const gripPos: Vec3 = reach < .29 ? flashlightHidden
                  : [flashlightHome[0]*reach, flashlightHome[1]*reach, flashlightHome[2]*reach]
                const scale = reach < .29 ? 1 : reach
                world.set(handFlashlight, Transform, { pos: gripPos, quat: [0,0,0,1], scale: [scale,scale,scale] }).unwrap()
                gripReach = reach
              }
            }
            if (lit) world.set(handBeam, Transform, { pos: eye }).unwrap()
          }
          if (!holding && wasHolding) {
            world.set(handFlashlight, Transform, { pos: flashlightHidden, scale: [1,1,1] }).unwrap()
            gripReach = 1
          }
          if (lit !== flashlightLit) {
            for (const { entity, on, off } of flashlightMeshes) {
              world.set(entity, MeshRenderer, { materials: [lit ? on : off] }).unwrap()
            }
          }
          if (lit) {
            world.set(handBeam, SpotLight, { direction: aim, intensity: flashlightIntensity, castShadow: true }).unwrap()
          } else if (flashlightLit) {
            world.set(handBeam, SpotLight, { intensity: 0, castShadow: false }).unwrap()
          }
          flashlightLit = lit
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
  sceneComponents: [Camera, ChildOf, DirectionalLight, Fog, MeshFilter, MeshRenderer, Name, PointLight, ShadowParticipation, Skylight, SpotLight, Transform],
  build: () => {
    const cube = createBoxGeometry(1, 1, 1)
    if (!cube.ok) return cube
    const whiteboxColors = Object.fromEntries(Object.entries(houseSurfaces).map(([surface, tint]) => [`house-${surface}`, tint]))
    const geometry = Object.entries({ ...surfaces, ...whiteboxColors, [collarKey]: [0.095, 0.083, 0.075, 1] }).flatMap(([surface, color]) => [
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
      ...ruinAssets(guid),
      ...flashlightMaterials(),
      ...bedroomMaterials(),
      ...bedroomMeshes(guid),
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

