#define_import_path voxel_horror::bedroom_surface

#import forgeax_material::parameters::{material}
#import forgeax_material::surface_v1::{SurfaceData, SurfaceInput}

fn voxel_noise(cell: vec3<f32>) -> f32 {
  return fract(sin(dot(cell, vec3<f32>(17.37, 41.73, 69.19))) * 9271.73);
}

fn evaluate_surface(input: SurfaceInput) -> SurfaceData {
  let normal = input.vertexNormalWS;
  let p = input.positionWS;
  let cell = floor(p * 41.0);
  let chip = voxel_noise(cell);
  let mottling = voxel_noise(floor(p * 11.0));
  // Most bedroom boards run along local X, which is world Z after assembly.
  let onEnd = abs(normal.z) > 0.75;
  let grainPoint = select(p, p.zyx, onEnd);
  let fibers = voxel_noise(floor(grainPoint * vec3<f32>(62.0, 61.0, 9.0)));
  let grain = mix(chip * 0.55 + mottling * 0.45, fibers * 0.72 + mottling * 0.28, material.wood);
  let weave = (fract(dot(cell, vec3<f32>(0.5, 0.5, 0.5))) - 0.25) * 0.13 * material.textile;
  let relief = 1.0 + (grain - 0.5) * material.grain + weave;
  let sunSide = max(dot(normal, normalize(vec3<f32>(0.54, 0.72, -0.42))), 0.0);
  let outdoorTint = mix(vec3<f32>(0.61, 0.68, 0.80), vec3<f32>(1.13, 1.03, 0.89), sunSide);
  let bakedTint = mix(vec3<f32>(1.0), outdoorTint, material.shadeSides);
  let ambient = clamp(input.uv1.x, 0.64, 1.0);
  return SurfaceData(
    material.tint.rgb * (1.0 - material.bakedLight) * relief * mix(1.0, ambient, 0.4),
    normal,
    material.finishMetal,
    material.finishRoughness,
    material.tint.rgb * material.bakedLight * bakedTint * relief * ambient,
    ambient,
    material.tint.a,
    0.0,
    0.0,
  );
}
