export const storageWest = -7.25
export const storageRear = 22.97
export const storageRecessWall = -1.01
export const storageRackDepth = [19.23, 21.50] as const
export const storageRackFrameHeight = 2.232 * 1.30
export const storageKeyTable = { x: -3.03, z: 22.67 } as const
export const storageRearEntry = { x: -4.72, z: storageRear, width: 1.10, height: 2.16, landing: 1.50 } as const
export const storageAisles = [-5.915, -3.74, -1.575] as const
export const storageFurniture = [
  { id: 'rack-left', x: [-5.23, -4.44], z: storageRackDepth, height: 3.06 },
  { id: 'rack-right', x: [-3.04, -2.26], z: storageRackDepth, height: 3.06 },
  { id: 'wall-shelves', x: [-7.04, -6.60], z: [18.24, 21.55], height: 2.70 },
  { id: 'wall-lockers', x: [-.89, -.02], z: [19.38, 20.55], height: 2.12 },
  { id: 'key-table', x: [-3.63, -2.43], z: [storageKeyTable.z-.125, storageKeyTable.z+.125], height: .77 },
] as const
