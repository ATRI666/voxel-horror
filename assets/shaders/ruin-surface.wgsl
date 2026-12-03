#define_import_path voxel_horror::ruin_surface
#import forgeax_material::parameters::{material}
#import forgeax_material::surface_v1::{SurfaceData, SurfaceInput}

fn evaluate_surface(input: SurfaceInput) -> SurfaceData {
  let cell = floor(input.positionWS * vec3<f32>(64.0, 64.0, 13.0));
  let fleck = fract(sin(dot(cell, vec3<f32>(17.37,41.73,69.19))) * 9271.73);
  let worn = material.tint.rgb * (0.86 + fleck * 0.25);
  return SurfaceData(worn, input.vertexNormalWS, material.metal,
    material.roughness, material.tint.rgb * material.glow, 1.0, 1.0, 0.0, 0.0);
}
