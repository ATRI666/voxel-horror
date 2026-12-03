export const storageWest = -5.72
export const storageRear = 21.75
export const storageRecessWall = -1.01
export const storageRackDepth = [18.43, 20.70] as const
export const storageAisles = [-4.72, -3.03, -1.45] as const
export const storageFurniture = [
  { id: 'rack-left', x: [-4.27, -3.48], z: storageRackDepth, height: 2.70 },
  { id: 'rack-right', x: [-2.58, -1.80], z: storageRackDepth, height: 2.70 },
  { id: 'wall-shelves', x: [-5.61, -5.17], z: [17.90, 20.92], height: 2.44 },
  { id: 'wall-lockers', x: [-.89, -.02], z: [18.36, 20.20], height: 2.12 },
  { id: 'key-table', x: [-3.63, -2.43], z: [21.40, 21.65], height: .77 },
] as const
