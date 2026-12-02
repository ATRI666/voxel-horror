#define_import_path voxel_horror::graybox_surface

#import forgeax_material::parameters::{material}
#import forgeax_material::surface_v1::{SurfaceData, SurfaceInput}

fn evaluate_surface(input: SurfaceInput) -> SurfaceData {
  return SurfaceData(
    material.tint.rgb,
    input.vertexNormalWS,
    0.0,
    0.90,
    vec3<f32>(0.0),
    material.tint.a,
    1.0,
    0.0,
    0.0,
  );
}
