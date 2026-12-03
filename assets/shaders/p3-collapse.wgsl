#define_import_path voxel_horror::p3_collapse
#import forgeax_material::parameters::{material}
#import forgeax_material::surface_v1::{SurfaceData, SurfaceInput}

fn pixel_noise(cell: vec3<f32>) -> f32 {
  return fract(sin(dot(cell, vec3<f32>(17.37, 41.73, 69.19))) * 9271.73);
}

fn evaluate_surface(input: SurfaceInput) -> SurfaceData {
  let p = input.positionWS;
  let fleck = pixel_noise(floor(p * 54.0));
  if material.glow > 0.5 {
    let broad_bands = sin(2.2 * p.x + 1.35 * p.z + sin(1.91 * p.x - p.z))
      + 0.30 * sin(4.14 * p.x + 4.95 * p.y - p.z);
    let clouds = 0.30 + 0.23 * smoothstep(-1.1, 1.15, broad_bands) + fleck * 0.046;
    return SurfaceData(vec3<f32>(0.0), input.vertexNormalWS, 0.0, 1.0,
      material.tint.rgb * clouds, 1.0, 1.0, 0.0, 0.0);
  }
  let weathered = pixel_noise(floor(p * vec3<f32>(5.0, 24.0, 12.0)));
  let albedo = material.tint.rgb * (0.76 + 0.23 * fleck + 0.22 * weathered);
  return SurfaceData(albedo, input.vertexNormalWS, material.metal,
    material.roughness, vec3<f32>(0.0), 1.0, 1.0, 0.0, 0.0);
}
