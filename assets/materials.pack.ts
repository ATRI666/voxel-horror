import { definePack } from '@forgeax/engine/pack/source';
import { Materials } from '@forgeax/engine/render';
import type { MaterialAsset, MaterialParameter, MaterialRenderState } from '@forgeax/engine/types';
import { ok } from '@forgeax/engine/types';
import { assetGuid, PACKAGE_IDS } from './shared/asset-refs.ts';

const HORROR_SURFACE_PARAMETERS: readonly MaterialParameter[] = [
  { name: 'baseColor', type: 'color' },
  { name: 'metallic', type: 'f32' },
  { name: 'roughness', type: 'f32' },
  { name: 'emissive', type: 'color' },
  { name: 'occlusion', type: 'f32' },
  { name: 'grimeAmount', type: 'f32' },
  { name: 'tileScale', type: 'f32' },
  { name: 'normalStrength', type: 'f32' },
  { name: 'mappingMode', type: 'f32' },
  { name: 'damageAmount', type: 'f32' },
  { name: 'albedoMap', type: 'texture' },
  { name: 'detailMap', type: 'texture' },
];

const SURFACE_SAMPLER = assetGuid(PACKAGE_IDS.textures, 'sampler/surface-repeat');

function surfaceTex(key: string) {
  return {
    texture: assetGuid(PACKAGE_IDS.textures, key),
    sampler: SURFACE_SAMPLER,
  };
}

function horrorSurface(values: {
  readonly baseColor: readonly [number, number, number, number];
  readonly metallic: number;
  readonly roughness: number;
  readonly albedoKey: string;
  readonly detailKey: string;
  readonly tileScale?: number;
  readonly normalStrength?: number;
  readonly mappingMode?: 'world' | 'object';
  readonly damageAmount?: number;
  readonly emissive?: readonly [number, number, number, number];
  readonly occlusion?: number;
  readonly grimeAmount?: number;
  readonly renderState?: MaterialRenderState;
  readonly queue?: number;
}): MaterialAsset {
  return Materials.standard({
    surfaceModule: 'voxel_horror::horror_surface',
    colorSpace: 'linear',
    parameters: HORROR_SURFACE_PARAMETERS,
    values: {
      baseColor: values.baseColor,
      metallic: values.metallic,
      roughness: values.roughness,
      emissive: values.emissive ?? [0, 0, 0, 1],
      occlusion: values.occlusion ?? 1,
      grimeAmount: values.grimeAmount ?? 0.28,
      tileScale: values.tileScale ?? 0.75,
      normalStrength: values.normalStrength ?? 1.0,
      mappingMode: values.mappingMode === 'object' ? 1 : 0,
      damageAmount: values.damageAmount ?? 0.45,
      albedoMap: surfaceTex(values.albedoKey),
      detailMap: surfaceTex(values.detailKey),
    },
    ...(values.renderState === undefined ? {} : { renderState: values.renderState }),
    ...(values.queue === undefined ? {} : { queue: values.queue }),
  });
}

function skinned(material: MaterialAsset): MaterialAsset {
  if (material.passes === undefined) return material;
  const [first, ...rest] = material.passes;
  const withSkinProgram = (pass: (typeof material.passes)[number]) =>
    pass.name === 'shadow-caster'
      ? pass
      : {
          ...pass,
          program: { ...pass.program, module: 'forgeax::pbr-skin' },
        };
  return {
    ...material,
    passes: [withSkinProgram(first), ...rest.map(withSkinProgram)],
  };
}

export default definePack({
  schemaVersion: '2.0.0',
  packageId: PACKAGE_IDS.materials,
  name: 'Game 3D / Materials',
  build: () =>
    ok({
      'material/standard-root': Materials.standard({
        baseColor: [1, 1, 1, 1],
        metallic: 0,
        roughness: 0.5,
      }),
      'material/ground': Materials.standard({
        baseColor: [0.055, 0.075, 0.07, 1],
        metallic: 0.06,
        roughness: 0.82,
      }),
      'material/painted': Materials.standard({ staticSwitches: { clearcoat: true },
        baseColor: [0.28, 0.035, 0.075, 1],
        metallic: 0.12,
        roughness: 0.18,
        clearcoat: 0.82,
        clearcoatRoughness: 0.08,
      }),
      'material/metal': Materials.standard({ staticSwitches: { clearcoat: true },
        baseColor: [0.86, 0.9, 0.96, 1],
        metallic: 0.98,
        roughness: 0.06,
        clearcoat: 0.35,
        clearcoatRoughness: 0.04,
      }),
      'material/white': Materials.standard({
        baseColor: [0.72, 0.61, 0.48, 1],
        metallic: 0,
        roughness: 0.62,
      }),
      'material/light': Materials.standard({
        baseColor: [1, 0.46, 0.12, 1],
        emissive: [1, 0.14, 0.018],
        emissiveIntensity: 5,
        metallic: 0,
        roughness: 0.2,
      }),
      'material/player-body': skinned(
        Materials.standard({ baseColor: [0.72, 0.78, 0.73, 1], metallic: 0.22, roughness: 0.36 }),
      ),
      'material/player-accent': skinned(
        Materials.standard({
          baseColor: [0.018, 0.027, 0.033, 1],
          metallic: 0.5,
          roughness: 0.48,
        }),
      ),
      'material/player-signal': skinned(
        Materials.standard({ baseColor: [1, 0.36, 0.035, 1], metallic: 0.5, roughness: 0.27 }),
      ),
      'material/fantasy-azure': Materials.standard({ staticSwitches: { clearcoat: true },
        baseColor: [0.025, 0.48, 0.82, 1],
        emissive: [0.01, 0.18, 0.42],
        emissiveIntensity: 1.4,
        metallic: 0.42,
        roughness: 0.2,
        clearcoat: 0.65,
        clearcoatRoughness: 0.12,
      }),
      'material/fantasy-violet': Materials.standard({ staticSwitches: { clearcoat: true },
        baseColor: [0.34, 0.045, 0.72, 1],
        emissive: [0.16, 0.01, 0.38],
        emissiveIntensity: 1.7,
        metallic: 0.26,
        roughness: 0.24,
        clearcoat: 0.5,
        clearcoatRoughness: 0.16,
      }),
      'material/fantasy-gold': Materials.standard({ staticSwitches: { clearcoat: true },
        baseColor: [0.95, 0.48, 0.055, 1],
        emissive: [0.72, 0.16, 0.012],
        emissiveIntensity: 2.2,
        metallic: 0.78,
        roughness: 0.18,
        clearcoat: 0.3,
        clearcoatRoughness: 0.2,
      }),
      'material/obstacle': Materials.standard({
        baseColor: [0.42, 0.23, 0.11, 1],
        metallic: 0.04,
        roughness: 0.72,
      }),
      'material/player-cloth': skinned(
        Materials.standard({ staticSwitches: { clearcoat: true },
          baseColor: [0.025, 0.145, 0.17, 1],
          metallic: 0.4,
          roughness: 0.38,
          clearcoat: 0.04,
          clearcoatRoughness: 0.48,
        }),
      ),
      'material/rusted-iron': Materials.standard({
        surfaceModule: 'game_3d::rusted_iron_surface',
        parameters: [
          { name: 'ironColor', type: 'color' },
          { name: 'rustDark', type: 'color' },
          { name: 'rustBright', type: 'color' },
          { name: 'noiseScale', type: 'f32' },
        ],
        values: {
          ironColor: [0.4, 0.45, 0.47, 1],
          rustDark: [0.42, 0.085, 0.018, 1],
          rustBright: [0.95, 0.34, 0.055, 1],
          noiseScale: 1.85,
        },
      }),
      // House & graybox semantic surface materials mapped onto crisp 3.125 cm voxel grid tiles.
      'material/surface-floor': horrorSurface({
        baseColor: [0.94, 0.90, 0.86, 1],
        metallic: 0,
        roughness: 0.84,
        grimeAmount: 0.28,
        tileScale: 0.50,
        normalStrength: 0.72,
        mappingMode: 'world',
        damageAmount: 0.42,
        albedoKey: 'texture/floor-albedo',
        detailKey: 'texture/floor-detail',
      }),
      'material/surface-wall': horrorSurface({
        baseColor: [0.94, 0.92, 0.88, 1],
        metallic: 0,
        roughness: 0.90,
        grimeAmount: 0.30,
        tileScale: 0.50,
        normalStrength: 0.65,
        mappingMode: 'world',
        damageAmount: 0.72,
        albedoKey: 'texture/wall-albedo',
        detailKey: 'texture/wall-detail',
      }),
      'material/surface-ceiling': horrorSurface({
        baseColor: [0.90, 0.88, 0.84, 1],
        metallic: 0,
        roughness: 0.94,
        grimeAmount: 0.30,
        tileScale: 0.50,
        normalStrength: 0.60,
        mappingMode: 'world',
        damageAmount: 0.35,
        albedoKey: 'texture/ceiling-albedo',
        detailKey: 'texture/ceiling-detail',
      }),
      'material/surface-lintel': horrorSurface({
        baseColor: [0.94, 0.90, 0.86, 1],
        metallic: 0,
        roughness: 0.86,
        grimeAmount: 0.26,
        tileScale: 0.50,
        normalStrength: 0.75,
        mappingMode: 'world',
        damageAmount: 0.35,
        albedoKey: 'texture/lintel-albedo',
        detailKey: 'texture/lintel-detail',
      }),
      'material/surface-door': horrorSurface({
        baseColor: [0.94, 0.90, 0.84, 1],
        metallic: 0,
        roughness: 0.82,
        grimeAmount: 0.24,
        tileScale: 0.50,
        normalStrength: 0.72,
        mappingMode: 'object',
        damageAmount: 0.36,
        albedoKey: 'texture/door-albedo',
        detailKey: 'texture/door-detail',
      }),
      'material/surface-trim': horrorSurface({
        baseColor: [0.92, 0.88, 0.84, 1],
        metallic: 0,
        roughness: 0.86,
        grimeAmount: 0.22,
        tileScale: 0.50,
        normalStrength: 0.65,
        mappingMode: 'object',
        damageAmount: 0.26,
        albedoKey: 'texture/trim-albedo',
        detailKey: 'texture/trim-detail',
      }),
      'material/surface-vault': horrorSurface({
        baseColor: [0.94, 0.90, 0.86, 1],
        metallic: 0.02,
        roughness: 0.86,
        grimeAmount: 0.28,
        tileScale: 0.50,
        normalStrength: 0.75,
        mappingMode: 'world',
        damageAmount: 0.38,
        albedoKey: 'texture/vault-albedo',
        detailKey: 'texture/vault-detail',
      }),
      'material/surface-climb': horrorSurface({
        baseColor: [0.94, 0.94, 0.90, 1],
        metallic: 0.02,
        roughness: 0.84,
        grimeAmount: 0.24,
        tileScale: 0.50,
        normalStrength: 0.70,
        mappingMode: 'object',
        damageAmount: 0.32,
        albedoKey: 'texture/climb-albedo',
        detailKey: 'texture/climb-detail',
      }),
      'material/surface-furniture': horrorSurface({
        baseColor: [0.92, 0.88, 0.84, 1],
        metallic: 0,
        roughness: 0.80,
        grimeAmount: 0.24,
        tileScale: 0.50,
        normalStrength: 0.65,
        mappingMode: 'object',
        damageAmount: 0.30,
        albedoKey: 'texture/furniture-albedo',
        detailKey: 'texture/furniture-detail',
      }),
      'material/surface-fixture': horrorSurface({
        baseColor: [0.92, 0.90, 0.88, 1],
        metallic: 0.22,
        roughness: 0.74,
        grimeAmount: 0.26,
        tileScale: 0.50,
        normalStrength: 0.68,
        mappingMode: 'object',
        damageAmount: 0.32,
        albedoKey: 'texture/fixture-albedo',
        detailKey: 'texture/fixture-detail',
      }),
      'material/surface-window': horrorSurface({
        baseColor: [0.72, 0.82, 0.90, 0.85],
        metallic: 0.06,
        roughness: 0.42,
        emissive: [0.010, 0.018, 0.030, 1],
        grimeAmount: 0.20,
        tileScale: 0.50,
        normalStrength: 0.50,
        mappingMode: 'object',
        damageAmount: 0.24,
        albedoKey: 'texture/window-albedo',
        detailKey: 'texture/window-detail',
      }),
      'material/surface-dark': horrorSurface({
        baseColor: [0.006, 0.005, 0.005, 1],
        metallic: 0,
        roughness: 1,
        occlusion: 0,
        grimeAmount: 0,
        tileScale: 1,
        normalStrength: 0,
        mappingMode: 'world',
        damageAmount: 0,
        albedoKey: 'texture/trim-albedo',
        detailKey: 'texture/trim-detail',
      }),
      'material/surface-shadow': horrorSurface({
        baseColor: [0.001, 0.001, 0.001, 1],
        metallic: 0,
        roughness: 1,
        occlusion: 0,
        grimeAmount: 0,
        tileScale: 1,
        normalStrength: 0,
        mappingMode: 'world',
        damageAmount: 0,
        albedoKey: 'texture/trim-albedo',
        detailKey: 'texture/trim-detail',
      }),
    }),
});
