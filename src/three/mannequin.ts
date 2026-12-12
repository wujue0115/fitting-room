import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'

export interface FittingSettings {
  body: { height: number; leg: number; shoulder: number; bust: number; waist: number; hip: number; foot: number }
  garment: { short: number; long: number; waist: number; liningLength: number }
  kind: string
  skirtStyle: string
  color: string
  lining: boolean
}

const TAU = Math.PI * 2
const smooth = (t: number) => t * t * (3 - 2 * t)
const mix = THREE.MathUtils.lerp
const clamp = THREE.MathUtils.clamp

/** Weld the periodic seam before calculating normals to avoid a visible lighting stripe. */
function surface(sample: (u: number, angle: number) => THREE.Vector3, rows = 48, segments = 128) {
  const positions: number[] = [], indices: number[] = []
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= segments; col++) {
      const p = sample(row / rows, col / segments * TAU)
      positions.push(p.x, p.y, p.z)
    }
  }
  for (let row = 0; row < rows; row++) for (let col = 0; col < segments; col++) {
    const a = row * (segments + 1) + col, b = a + segments + 1
    indices.push(a, b, a + 1, b, b + 1, a + 1)
  }
  const raw = new THREE.BufferGeometry()
  raw.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  raw.setIndex(indices)
  const geometry = mergeVertices(raw, .0001)
  raw.dispose()
  geometry.computeVertexNormals()
  return geometry
}

type Ring = { y: number; x: number; z: number }
function profile(rings: Ring[], u: number) {
  const v = u * (rings.length - 1), i = Math.min(Math.floor(v), rings.length - 2)
  const a = rings[i]!, b = rings[i + 1]!, t = smooth(v - i)
  return { y: mix(a.y, b.y, v - i), x: mix(a.x, b.x, t), z: mix(a.z, b.z, t) }
}

export function createMannequin(settings: FittingSettings, useRealBody = false) {
  const group = new THREE.Group()
  const { body: b, garment: g } = settings
  const skin = new THREE.MeshStandardMaterial({ color: '#e5ded2', roughness: .64 })
  const cloth = new THREE.MeshStandardMaterial({ color: settings.color, roughness: .91, side: THREE.DoubleSide })
  const shirt = settings.kind === 'dress' ? cloth : new THREE.MeshStandardMaterial({ color: '#f5f1e7', roughness: .95, side: THREE.DoubleSide })
  const liningMat = new THREE.MeshStandardMaterial({ color: '#dad3c4', roughness: 1, side: THREE.DoubleSide })
  const seamMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(settings.color).multiplyScalar(.86), roughness: .95 })
  // These constraints keep inconsistent measurement combinations from inverting the torso.
  const height = clamp(b.height, 140, 195)
  const shoulder = height - 29
  const crotch = clamp(b.leg, 45, shoulder - 43)
  const waist = crotch + 23
  const hipY = waist - 15
  // Ellipse perimeter ≈ 2π sqrt((a²+b²)/2), with depth/width = .74.
  const radius = (circumference: number) => circumference / (TAU * Math.sqrt((1 + .74 ** 2) / 2))
  const wr = radius(b.waist), hr = radius(b.hip), br = radius(b.bust)
  const shoulderWidth = Math.max(b.shoulder / 2, br * .93)
  function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, name: string) {
    const object = new THREE.Mesh(geometry, material)
    object.name = name
    object.castShadow = true
    object.receiveShadow = true
    group.add(object)
    return object
  }
  function oval(x: number, y: number, z: number, sx: number, sy: number, sz: number, name: string) {
    const object = mesh(new THREE.SphereGeometry(1, 40, 32), skin, name)
    object.position.set(x, y, z)
    object.scale.set(sx, sy, sz)
  }
  function tube(points: THREE.Vector3[], radii: number[], name: string, depth = 1) {
    const curve = new THREE.CatmullRomCurve3(points)
    const geometry = surface((u, angle) => {
      const center = curve.getPoint(u)
      const n = Math.min(Math.floor(u * (radii.length - 1)), radii.length - 2)
      const r = mix(radii[n]!, radii[n + 1]!, smooth(u * (radii.length - 1) - n))
      return new THREE.Vector3(center.x + Math.sin(angle) * r, center.y, center.z + Math.cos(angle) * r * depth)
    }, 64, 48)
    mesh(geometry, skin, name)
  }

  if (!useRealBody) {
  oval(0, height - 10.5, 0, 7.1, 10.5, 7, 'head')
  oval(0, height - 23, 0, 4.1, 7, 4, 'neck')
  // The bodice replaces the hidden torso surface, so skin cannot flicker through it.
  }
  const topRings = [
    { y: shoulder + 2, x: shoulderWidth, z: 7.6 },
    { y: shoulder - 11, x: br + .8, z: br * .74 + .8 },
    { y: waist + (shoulder - waist) * .25, x: wr + 1.5, z: wr * .74 + 1.2 },
    { y: waist - .8, x: wr + .8, z: wr * .74 + .8 },
  ]
  mesh(surface((u, angle) => {
    const ring = profile(topRings, u)
    const shoulderSlope = Math.abs(Math.sin(angle)) * 2.4 * (1 - u) ** 5
    return new THREE.Vector3(Math.sin(angle) * ring.x, ring.y - shoulderSlope, Math.cos(angle) * ring.z)
  }), shirt, 'bodice')
  // Close the former open shoulder tube with a gently curved shoulder/neckline surface.
  mesh(surface((u, angle) => {
    const front = (Math.cos(angle) + 1) / 2
    const x = mix(4.8, shoulderWidth, smooth(u)), z = mix(4.5, 7.6, smooth(u))
    const y = mix(shoulder + 4 - front * 2.5, shoulder + 2 - Math.abs(Math.sin(angle)) * 2.4, u) + Math.sin(Math.PI * u) * .7
    return new THREE.Vector3(Math.sin(angle) * x, y, Math.cos(angle) * z)
  }, 16), shirt, 'shoulders')

  if (!useRealBody) {
  const pelvisRings = [
    { y: waist - .5, x: wr, z: wr * .74 },
    { y: hipY, x: hr, z: hr * .74 },
    { y: crotch + 1, x: hr * .72, z: hr * .55 },
    { y: crotch - 3, x: 0, z: 0 },
  ]
  mesh(surface((u, angle) => {
    const ring = profile(pelvisRings, u)
    return new THREE.Vector3(Math.sin(angle) * ring.x, ring.y, Math.cos(angle) * ring.z)
  }), skin, 'pelvis')

  for (const side of [-1, 1]) {
    const upperArm = shoulder - 4
    const handY = waist - 20
    // Soft, continuous arm profiles, including the wrist and a simplified mitten hand.
    const armX = Math.max(shoulderWidth, br + 2)
    tube([
      new THREE.Vector3(side * (shoulderWidth - 2.4), shoulder + .3, 0),
      new THREE.Vector3(side * (armX + 2.5), upperArm - 8, 0),
      new THREE.Vector3(side * (armX + 5.5), (upperArm + handY) / 2, .2),
      new THREE.Vector3(side * (armX + 7.5), handY + 8, 1),
      new THREE.Vector3(side * (armX + 7.6), handY + 2, 1.2),
      new THREE.Vector3(side * (armX + 7.6), handY - 3, 1.3),
      new THREE.Vector3(side * (armX + 7.5), handY - 7, 1.4),
    ], [0, 4.2, 3.2, 2.1, 2.6, 2.3, 0], 'arm', .85)
    const legX = Math.max(6, Math.min(9, hr * .45))
    tube([
      new THREE.Vector3(side * legX, crotch + 7, 0),
      new THREE.Vector3(side * legX, crotch * .82, 0),
      new THREE.Vector3(side * legX, crotch * .53, .5),
      new THREE.Vector3(side * legX, crotch * .32, -.5),
      new THREE.Vector3(side * legX, 6, 0),
      new THREE.Vector3(side * legX, 2.5, 1),
    ], [7, 6.6, 4.1, 4.6, 2.5, 0], 'leg', .9)
    oval(side * legX, 3, b.foot * .24, 3.8, 3, b.foot / 2, 'foot')
  }

  }
  const garmentWaist = Math.max(wr + 1.3, radius(g.waist * 2))
  const hip = Math.max(hr + 1.8, garmentWaist + .8)
  const straight = settings.kind === 'skirt' && settings.skirtStyle === 'straight'
  const pleated = settings.kind === 'skirt' && settings.skirtStyle === 'pleated'
  const uneven = settings.kind === 'dress' || settings.skirtStyle === 'asymmetric'
  const length = clamp(settings.kind === 'dress' ? g.long - (shoulder - waist) : g.long, 6, 150)
  const delta = uneven ? clamp(g.long - g.short, 0, length - 4) : 0
  const flare = straight ? 1 : pleated ? 13 : 10
  function skirtPoint(u: number, angle: number, inset = 0) {
    // Parameterize every vertical row against its own hem. Short hems never fold over a hip row.
    const localLength = length - delta * Math.cos(angle) ** 2
    const distance = u * localLength
    const hipProgress = smooth(clamp(distance / Math.min(17, localLength * .7), 0, 1))
    const spread = smooth(clamp((distance - 8) / Math.max(10, length - 8), 0, 1))
    const fold = (pleated ? Math.cos(angle * 24) * 1.05 : Math.cos(angle * 10 + .2) * .35) * smooth(clamp(distance / 22, 0, 1))
    const x = mix(garmentWaist, hip, hipProgress) + flare * spread + fold - inset
    const z = mix(garmentWaist * .74, hip * .74, hipProgress) + flare * .75 * spread + fold - inset
    return new THREE.Vector3(Math.sin(angle) * x, waist - distance, Math.cos(angle) * z)
  }
  mesh(surface((u, a) => skirtPoint(u, a), 72, 192), cloth, 'skirt')
  // Turned hem: a narrow return surface hides the infinitely thin open edge.
  mesh(surface((u, a) => {
    const edge = skirtPoint(1, a, u * .35)
    edge.y += Math.sin(u * Math.PI / 2) * .3
    return edge
  }, 4, 192), cloth, 'hem')
  mesh(surface((u, a) => new THREE.Vector3(Math.sin(a) * (garmentWaist + .13), waist + 1.2 - u * 2.3, Math.cos(a) * (garmentWaist * .74 + .13)), 4), seamMat, 'waistband')
  // The lining follows an inset of the outer skirt. It cannot cross the outer skirt at the hips.
  if (settings.lining) {
    const liningLength = clamp(g.liningLength, 4, 120)
    mesh(surface((u, a) => {
      const distance = u * liningLength
      const localLength = length - delta * Math.cos(a) ** 2
      const point = skirtPoint(clamp(distance / localLength, 0, 1), a, 1)
      point.y = waist - distance - .5
      return point
    }, 48, 192), liningMat, 'lining')
  }
  group.userData = { waist, hipY, height, length }
  return group
}

export function disposeMannequin(group: THREE.Group) {
  const materials = new Set<THREE.Material>()
  group.traverse(object => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose()
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
    }
  })
  materials.forEach(material => material.dispose())
  group.clear()
}
