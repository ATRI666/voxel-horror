#define_import_path voxel_horror::p2_storage
#import forgeax_material::parameters::{material}
#import forgeax_material::surface_v1::{SurfaceData, SurfaceInput}

fn evaluate_surface(input: SurfaceInput) -> SurfaceData {
  let p = input.positionWS;
  let texel = floor(p * 52.0);
  let grain = fract(sin(dot(texel, vec3<f32>(17.37, 41.73, 69.19))) * 9271.73);
  let mottling = fract(sin(dot(floor(p * vec3<f32>(14.0, 6.0, 16.0)), vec3<f32>(73.9, 19.2, 41.6))) * 7611.1);
  let worn = material.tint.rgb * (0.73 + grain * 0.22 + mottling * 0.24);

  // Baked diffuse spill from the crawl opening into the storage room only.
  // Fade it before it reaches the other fixtures or crosses the actual wall.
  let aperture = vec3<f32>(0.51, 0.49, 16.10);
  let relative = (p - aperture) * vec3<f32>(0.90, 1.53, 1.55);
  let reach = (1.0 - smoothstep(0.15, 1.50, length(relative))) * (1.0 - smoothstep(0.46, 0.54, p.x));
  let facing = max(0.0, dot(input.vertexNormalWS, vec3<f32>(0.60, 0.71, 0.0)));
  let bounce = worn * vec3<f32>(0.024, 0.036, 0.050) * reach * (0.23 + facing * 0.77);
  return SurfaceData(worn, input.vertexNormalWS, material.metal, material.roughness, bounce, 1.0, 1.0, 0.0, 0.0);
}
