import { definePack } from '@forgeax/engine/pack/source';
import type { SamplerAsset } from '@forgeax/engine/types';
import { ok } from '@forgeax/engine/types';
import { PACKAGE_IDS } from './shared/asset-refs.ts';
import {
  buildCeilingTexturePair,
  buildClimbTexturePair,
  buildDoorTexturePair,
  buildFixtureTexturePair,
  buildFloorTexturePair,
  buildFurnitureTexturePair,
  buildLintelTexturePair,
  buildTrimTexturePair,
  buildVaultTexturePair,
  buildWallTexturePair,
  buildWindowTexturePair,
} from './shared/procedural-textures.ts';

export default definePack({
  schemaVersion: '2.0.0',
  packageId: PACKAGE_IDS.textures,
  name: 'Voxel Horror / Surface Textures',
  build: () => {
    const floor = buildFloorTexturePair(64);
    const wall = buildWallTexturePair(64);
    const ceiling = buildCeilingTexturePair(64);
    const door = buildDoorTexturePair(64);
    const trim = buildTrimTexturePair(64);
    const fixture = buildFixtureTexturePair(64);
    const furniture = buildFurnitureTexturePair(64);
    const vault = buildVaultTexturePair(64);
    const lintel = buildLintelTexturePair(64);
    const climb = buildClimbTexturePair(64);
    const windowGlass = buildWindowTexturePair(64);

    return ok({
      'sampler/surface-repeat': {
        kind: 'sampler',
        magFilter: 'nearest',
        minFilter: 'nearest',
        mipmapFilter: 'nearest',
        addressModeU: 'repeat',
        addressModeV: 'repeat',
        maxAnisotropy: 1,
      } satisfies SamplerAsset,
      'texture/floor-albedo': floor.albedo,
      'texture/floor-detail': floor.detail,
      'texture/wall-albedo': wall.albedo,
      'texture/wall-detail': wall.detail,
      'texture/ceiling-albedo': ceiling.albedo,
      'texture/ceiling-detail': ceiling.detail,
      'texture/door-albedo': door.albedo,
      'texture/door-detail': door.detail,
      'texture/trim-albedo': trim.albedo,
      'texture/trim-detail': trim.detail,
      'texture/fixture-albedo': fixture.albedo,
      'texture/fixture-detail': fixture.detail,
      'texture/furniture-albedo': furniture.albedo,
      'texture/furniture-detail': furniture.detail,
      'texture/vault-albedo': vault.albedo,
      'texture/vault-detail': vault.detail,
      'texture/lintel-albedo': lintel.albedo,
      'texture/lintel-detail': lintel.detail,
      'texture/climb-albedo': climb.albedo,
      'texture/climb-detail': climb.detail,
      'texture/window-albedo': windowGlass.albedo,
      'texture/window-detail': windowGlass.detail,
    });
  },
});
