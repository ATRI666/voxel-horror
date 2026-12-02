import { describe, expect, it } from 'vitest';
import { AssetGuid } from '@forgeax/engine/pack/guid';
import type { MaterialAsset, MaterialTextureValue, SamplerAsset, TextureAsset } from '@forgeax/engine/types';
import { PACKAGE_IDS } from '../shared/asset-refs.ts';
import texturesPack from '../textures.pack.ts';
import materialsPack from '../materials.pack.ts';

describe('Procedural horror surface textures & materials', () => {
  it('builds deterministic nearest-sampled voxel texture pairs for every surface', async () => {
    const first = (await texturesPack.build(undefined as never)).unwrap();
    const second = (await texturesPack.build(undefined as never)).unwrap();
    expect(Object.keys(first)).toEqual(Object.keys(second));

    const sampler = first['sampler/surface-repeat'] as SamplerAsset;
    expect(sampler.kind).toBe('sampler');
    expect(sampler.magFilter).toBe('nearest');
    expect(sampler.minFilter).toBe('nearest');
    expect(sampler.mipmapFilter).toBe('nearest');
    expect(sampler.addressModeU).toBe('repeat');
    expect(sampler.addressModeV).toBe('repeat');

    const surfaces = [
      'floor', 'wall', 'ceiling', 'door', 'trim', 'fixture',
      'furniture', 'vault', 'lintel', 'climb', 'window',
    ] as const;

    for (const surface of surfaces) {
      const albedo = first[`texture/${surface}-albedo`] as TextureAsset;
      const albedo2 = second[`texture/${surface}-albedo`] as TextureAsset;
      const detail = first[`texture/${surface}-detail`] as TextureAsset;
      const detail2 = second[`texture/${surface}-detail`] as TextureAsset;
      expect(albedo.kind).toBe('texture');
      expect(albedo.format).toBe('rgba8unorm-srgb');
      expect(albedo.colorSpace).toBe('srgb');
      expect(albedo.shape).toEqual({ viewDimension: '2d', extent: { width: 64, height: 64 } });
      expect(albedo.mips.kind).toBe('packed');
      expect(Buffer.from(albedo.data).equals(Buffer.from(albedo2.data))).toBe(true);

      expect(detail.kind).toBe('texture');
      expect(detail.format).toBe('rgba8unorm');
      expect(detail.colorSpace).toBe('linear');
      expect(detail.mips.kind).toBe('packed');
      expect(detail.shape).toEqual(albedo.shape);
      expect(Buffer.from(detail.data).equals(Buffer.from(detail2.data))).toBe(true);
    }
  }, 30_000);

  it('binds valid texture and sampler GUIDs on every house surface material', async () => {
    const textures = (await texturesPack.build(undefined as never)).unwrap();
    const materials = (await materialsPack.build(undefined as never)).unwrap();

    const validGuids = new Set(
      Object.keys(textures).map((key) => AssetGuid.format(AssetGuid.derive(PACKAGE_IDS.textures, key))),
    );

    for (const surface of [
      'floor', 'wall', 'ceiling', 'lintel', 'door', 'trim', 'vault',
      'climb', 'furniture', 'fixture', 'window', 'dark', 'shadow',
    ]) {
      const mat = materials[`material/surface-${surface}`] as MaterialAsset;
      expect(mat).toBeDefined();
      const albedoVal = mat.values?.albedoMap as MaterialTextureValue | undefined;
      const detailVal = mat.values?.detailMap as MaterialTextureValue | undefined;
      expect(albedoVal?.texture).toBeDefined();
      expect(detailVal?.texture).toBeDefined();
      expect(validGuids.has(AssetGuid.format(albedoVal!.texture as AssetGuid))).toBe(true);
      expect(validGuids.has(AssetGuid.format(detailVal!.texture as AssetGuid))).toBe(true);
      expect(validGuids.has(AssetGuid.format(albedoVal!.sampler as AssetGuid))).toBe(true);
    }
  });

  it('configures horror_surface parameters without stale voxel-wood fields', async () => {
    const materials = (await materialsPack.build(undefined as never)).unwrap();

    for (const surface of ['floor', 'wall', 'ceiling', 'lintel', 'door', 'trim', 'vault', 'climb', 'furniture', 'fixture', 'window']) {
      const mat = materials[`material/surface-${surface}`] as MaterialAsset;
      expect(mat.values?.surfaceSource).toBeUndefined();
      expect(typeof mat.values?.tileScale).toBe('number');
      expect(typeof mat.values?.normalStrength).toBe('number');
    }
  });
});
