#define_import_path voxel_horror::horror_surface

#import forgeax_material::parameters::{
  material,
  albedoMap,
  albedoMap_sampler,
  detailMap,
  detailMap_sampler,
}
#import forgeax_material::surface_v1::{SurfaceData, SurfaceInput}

// Unified world-space voxel resolution matching the ~3.1 cm Brother & Sister character voxels.
const VOXEL_PER_METER: f32 = 32.0;

fn hash31(p: vec3<f32>) -> f32 {
  var q = fract(p * 0.1031);
  q = q + dot(q, q.yzx + vec3<f32>(33.33));
  return fract((q.x + q.y) * q.z);
}

fn valueNoise(p: vec3<f32>) -> f32 {
  let cell = floor(p);
  let local = fract(p);
  let blend = local * local * (vec3<f32>(3.0) - 2.0 * local);
  let x00 = mix(hash31(cell), hash31(cell + vec3<f32>(1.0, 0.0, 0.0)), blend.x);
  let x10 = mix(hash31(cell + vec3<f32>(0.0, 1.0, 0.0)), hash31(cell + vec3<f32>(1.0, 1.0, 0.0)), blend.x);
  let x01 = mix(hash31(cell + vec3<f32>(0.0, 0.0, 1.0)), hash31(cell + vec3<f32>(1.0, 0.0, 1.0)), blend.x);
  let x11 = mix(hash31(cell + vec3<f32>(0.0, 1.0, 1.0)), hash31(cell + vec3<f32>(1.0, 1.0, 1.0)), blend.x);
  return mix(mix(x00, x10, blend.y), mix(x01, x11, blend.y), blend.z);
}

fn fbm3(p: vec3<f32>) -> f32 {
  var samplePos = p;
  var amplitude = 0.52;
  var sum = 0.0;
  for (var octave = 0u; octave < 3u; octave = octave + 1u) {
    sum = sum + valueNoise(samplePos) * amplitude;
    samplePos = samplePos * 2.07 + vec3<f32>(11.3, 7.1, 5.7);
    amplitude = amplitude * 0.5;
  }
  return sum;
}

fn sampleTex(tex: texture_2d<f32>, smp: sampler, uv: vec2<f32>, dx: vec2<f32>, dy: vec2<f32>) -> vec4<f32> {
#ifdef RAY_SURFACE_CONTEXT
  return textureSampleLevel(tex, smp, uv, 0.0);
#else
  return textureSampleGrad(tex, smp, uv, dx, dy);
#endif
}

fn decodeTangentNormal(rg: vec2<f32>, strength: f32) -> vec3<f32> {
  let xy = (rg * 2.0 - vec2<f32>(1.0)) * strength;
  let z = sqrt(clamp(1.0 - dot(xy, xy), 0.04, 1.0));
  return normalize(vec3<f32>(xy, z));
}

fn evaluate_surface(input: SurfaceInput) -> SurfaceData {
  let n = normalize(input.vertexNormalWS);
  let sx = max(length(input.objectToWorld[0]), 0.001);
  let sy = max(length(input.objectToWorld[1]), 0.001);
  let sz = max(length(input.objectToWorld[2]), 0.001);
  let objSize = vec3<f32>(sx, sy, sz);
  let local01 = clamp(input.positionOS + vec3<f32>(0.5), vec3<f32>(0.0), vec3<f32>(1.0));
  let posMeters = local01 * objSize;
  let isObjectMapped = material.mappingMode >= 0.5;
  let rawMapPos = select(input.positionWS, posMeters, isObjectMapped);
  // Snap mapping coordinates onto the shared voxel grid so world and object blocks share crisp texel steps.
  let mapPos = (floor(rawMapPos * VOXEL_PER_METER) + vec3<f32>(0.5)) / VOXEL_PER_METER;

  let uvX = vec2<f32>(mapPos.z, -mapPos.y) * material.tileScale;
  let uvY = vec2<f32>(mapPos.x, mapPos.z) * material.tileScale;
  let uvZ = vec2<f32>(mapPos.x, -mapPos.y) * material.tileScale;

#ifdef RAY_SURFACE_CONTEXT
  let dxX = vec2<f32>(0.0);
  let dyX = vec2<f32>(0.0);
  let dxY = vec2<f32>(0.0);
  let dyY = vec2<f32>(0.0);
  let dxZ = vec2<f32>(0.0);
  let dyZ = vec2<f32>(0.0);
#else
  let dxX = dpdx(uvX);
  let dyX = dpdy(uvX);
  let dxY = dpdx(uvY);
  let dyY = dpdy(uvY);
  let dxZ = dpdx(uvZ);
  let dyZ = dpdy(uvZ);
#endif

  let albedoX = sampleTex(albedoMap, albedoMap_sampler, uvX, dxX, dyX);
  let albedoY = sampleTex(albedoMap, albedoMap_sampler, uvY, dxY, dyY);
  let albedoZ = sampleTex(albedoMap, albedoMap_sampler, uvZ, dxZ, dyZ);

  let detailX = sampleTex(detailMap, detailMap_sampler, uvX, dxX, dyX);
  let detailY = sampleTex(detailMap, detailMap_sampler, uvY, dxY, dyY);
  let detailZ = sampleTex(detailMap, detailMap_sampler, uvZ, dxZ, dyZ);

  let blendRaw = pow(abs(n), vec3<f32>(16.0));
  let w = blendRaw / max(blendRaw.x + blendRaw.y + blendRaw.z, 1e-5);

  let albedoSample = albedoX * w.x + albedoY * w.y + albedoZ * w.z;
  let detailSample = detailX * w.x + detailY * w.y + detailZ * w.z;

  let tnX = decodeTangentNormal(detailX.rg, material.normalStrength);
  let tnY = decodeTangentNormal(detailY.rg, material.normalStrength);
  let tnZ = decodeTangentNormal(detailZ.rg, material.normalStrength);
  let wnX = vec3<f32>(abs(tnX.z) * n.x, -tnX.y + n.y, tnX.x + n.z);
  let wnY = vec3<f32>(tnY.x + n.x, abs(tnY.z) * n.y, tnY.y + n.z);
  let wnZ = vec3<f32>(tnZ.x + n.x, -tnZ.y + n.y, abs(tnZ.z) * n.z);
  var normalWS = normalize(wnX * w.x + wnY * w.y + wnZ * w.z);

  let sampledAlbedo = albedoSample.rgb;
  let sampledRough = detailSample.a;
  let sampledAo = detailSample.b;

  // Quantize world position onto crisp 3.125 cm voxel grid cells for all staining, wear, and masonry.
  let voxelIdx = floor(input.positionWS * VOXEL_PER_METER);
  let vPos = (voxelIdx + vec3<f32>(0.5)) / VOXEL_PER_METER;

  let macroTone = floor(fbm3(vPos * 0.30 + vec3<f32>(5.1, 2.7, 8.3)) * 5.0) / 5.0;
  let broad = fbm3(vPos * 1.15 + vec3<f32>(1.7, 4.3, 9.1));
  let streak = fbm3(vec3<f32>(vPos.x * 1.4, vPos.y * 0.65, vPos.z * 1.4) + vec3<f32>(13.0, 2.0, 6.0));
  let cellRand = hash31(voxelIdx);
  let voxMicro = floor(cellRand * 4.0) / 3.0;
  let grime = clamp(floor(((broad * 0.55 + streak * 0.45) - 0.46) * 6.0) / 6.0, -0.5, 0.5);

  let amount = material.grimeAmount;
  let macroShift = mix(0.88, 1.12, macroTone);
  let microShift = mix(0.94, 1.06, voxMicro);
  let albedoBase = material.baseColor.rgb * sampledAlbedo * macroShift * microShift;
  var albedo = clamp(
    albedoBase * (1.0 - grime * amount * 0.42),
    vec3<f32>(0.0),
    vec3<f32>(1.0),
  );
  var rough = clamp(mix(material.roughness, sampledRough, 0.85) + grime * amount * 0.12, 0.08, 1.0);
  var ao = clamp(material.occlusion * sampledAo * (1.0 - max(0.0, grime) * amount * 0.24), 0.0, 1.0);
  var alpha = material.baseColor.a;
  var emissive = material.emissive.rgb;

  let rustFactor = step(0.62, sampledRough);
  var metal = select(
    clamp(material.metallic - max(0.0, grime) * amount * 0.30, 0.0, 1.0),
    mix(material.metallic, 0.12, rustFactor),
    material.metallic > 0.5,
  );

  // Voxel-quantized damp stains, corner crevice AO, and stepped exposed red brick masonry.
  if (!isObjectMapped && material.damageAmount > 0.01) {
    let storyY = fract((vPos.y + 3.16) / 3.16) * 3.16;
    let isVertical = 1.0 - abs(n.y);
    let dripField = fbm3(vec3<f32>(vPos.x * 2.4, vPos.y * 0.40, vPos.z * 2.4) + vec3<f32>(4.1, 1.3, 9.7));
    let baseDamp = step(storyY, 0.44) * step(0.44, dripField);
    let topLeak = step(2.50, storyY) * step(0.46, dripField);
    let waterStain = isVertical * clamp(max(baseDamp * 0.85, topLeak * 0.80), 0.0, 1.0) * material.damageAmount;

    // Stepped floor & ceiling corner voxel crevice AO so architecture grounds crisply.
    let floorCorner = step(storyY, 0.065) * 0.42 + step(storyY, 0.13) * 0.20;
    let ceilingCorner = step(2.91, storyY) * 0.36 + step(2.84, storyY) * 0.16;
    let crevice = isVertical * max(floorCorner, ceilingCorner);
    ao = clamp(ao * (1.0 - crevice), 0.0, 1.0);
    albedo = albedo * (1.0 - crevice * 0.24);

    let patchMacro = fbm3(vPos * 0.48 + vec3<f32>(19.3, 5.7, 11.1));
    let patchMid = fbm3(vPos * 2.2 + vec3<f32>(7.1, 13.4, 2.9));
    let patchSig = patchMacro * 0.72 + patchMid * 0.22 + cellRand * 0.06 + waterStain * 0.12;
    let cutoff = 0.72 - material.damageAmount * 0.12;
    let damagePatch = step(cutoff, patchSig);
    let damageRim = step(cutoff - 0.04, patchSig) - damagePatch;

    // Non-repeating sparse world-space stepped voxel cracks on walls and ceilings (never floors).
    let crackMask = step(n.y, 0.5) * step(0.45, patchMacro);
    let crackField = fbm3(vec3<f32>(vPos.x * 1.4, vPos.y * 0.9, vPos.z * 1.4) + vec3<f32>(31.4, 7.2, 19.8));
    let voxelCrack = crackMask * step(abs(crackField - 0.50), 0.008) * (1.0 - damagePatch);
    albedo = albedo * (1.0 - voxelCrack * 0.42);
    ao = clamp(ao * (1.0 - voxelCrack * 0.30), 0.0, 1.0);

    if (material.damageAmount > 0.6 && isVertical > 0.5) {
      let wallVoxU = select(voxelIdx.x, voxelIdx.z, abs(n.x) > abs(n.z));
      let brickRow = floor(voxelIdx.y / 3.0);
      let inRowY = i32(voxelIdx.y) - i32(brickRow) * 3;
      let shiftU = select(0.0, 3.0, (i32(brickRow) & 1) == 1);
      let uShifted = wallVoxU + shiftU;
      let brickCol = floor(uShifted / 6.0);
      let inColU = i32(uShifted) - i32(brickCol) * 6;
      let isMortar = f32(inRowY == 0 || inColU == 0);

      let bHash = hash31(vec3<f32>(brickCol, brickRow, 7.0));
      let bTier = floor(bHash * 4.0) / 3.0;
      let brickColor = mix(vec3<f32>(0.088, 0.036, 0.025), vec3<f32>(0.165, 0.072, 0.045), bTier) * mix(0.92, 1.08, voxMicro);
      let mortarColor = vec3<f32>(0.095, 0.088, 0.078);
      let exposedWall = mix(brickColor, mortarColor, isMortar);

      albedo = mix(albedo, exposedWall, damagePatch * 0.96);
      albedo = clamp(albedo + vec3<f32>(0.034, 0.030, 0.024) * damageRim, vec3<f32>(0.0), vec3<f32>(1.0));
      rough = clamp(mix(rough, mix(0.88, 0.96, isMortar), damagePatch * 0.90), 0.08, 1.0);
      ao = clamp(ao * mix(1.0, mix(0.88, 0.56, isMortar), damagePatch) * (1.0 - damageRim * 0.45), 0.0, 1.0);
    } else {
      albedo = mix(albedo, albedo * vec3<f32>(0.52, 0.46, 0.38), damagePatch * 0.65);
      albedo = clamp(albedo + vec3<f32>(0.024, 0.020, 0.016) * damageRim * material.damageAmount, vec3<f32>(0.0), vec3<f32>(1.0));
      rough = clamp(mix(rough, 0.94, damagePatch * 0.65), 0.08, 1.0);
      ao = clamp(ao * (1.0 - damagePatch * 0.25 - damageRim * 0.20), 0.0, 1.0);
    }

    albedo = albedo * (1.0 - waterStain * 0.34);
    rough = clamp(mix(rough, 0.68, waterStain * 0.35), 0.08, 1.0);
    ao = clamp(ao * (1.0 - waterStain * 0.22), 0.0, 1.0);
  }

  // Stepped voxel prop edge framing & pixel-grid 2x2 windowpane mullions.
  if (isObjectMapped) {
    let qLocal = (floor(local01 * 24.0) + vec3<f32>(0.5)) / 24.0;
    let edgeDist = min(min(qLocal.x, 1.0 - qLocal.x), min(qLocal.y, 1.0 - qLocal.y));
    let kickWear = step(qLocal.y, 0.09) * material.damageAmount;
    albedo = albedo * (1.0 - kickWear * 0.18);
    ao = clamp(ao * (1.0 - kickWear * 0.18), 0.0, 1.0);

    if (material.baseColor.a < 0.99) {
      let frameDirt = step(edgeDist, 0.085);
      let barX = step(abs(qLocal.x - 0.5), 0.038);
      let barY = step(abs(qLocal.y - 0.5), 0.044);
      let mullion = max(barX, barY);

      let paneDust = clamp(albedoSample.a * 0.45 + frameDirt * 0.45, 0.0, 1.0);
      let glassAlbedo = albedo * mix(1.0, 0.52, frameDirt) * mix(1.0, 0.72, paneDust);

      albedo = mix(glassAlbedo, vec3<f32>(0.048, 0.034, 0.024), mullion);
      rough = mix(clamp(detailSample.a, 0.28, 0.85), 0.88, mullion);
      metal = mix(metal, 0.0, mullion);
      ao = mix(ao * (1.0 - frameDirt * 0.28), 0.68, mullion);
      emissive = mix(emissive * (1.0 - frameDirt * 0.75), vec3<f32>(0.0), mullion);
      alpha = 1.0;
    }
  }

  return SurfaceData(
    albedo,
    normalWS,
    metal,
    rough,
    emissive,
    ao,
    alpha,
    0.0,
    0.0,
  );
}
