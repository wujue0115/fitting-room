import test from 'node:test'
import assert from 'node:assert/strict'
import { createMannequin, disposeMannequin } from '../src/three/mannequin.ts'

const defaults = {
  body: { height: 165, leg: 77, shoulder: 38, bust: 86, waist: 66, hip: 92, foot: 24 },
  garment: { short: 65, long: 87, waist: 32.5, liningLength: 56 },
  kind: 'skirt', skirtStyle: 'asymmetric', color: '#9ba58b', lining: true,
}
for (const style of ['asymmetric', 'aline', 'straight', 'pleated']) {
  test(`${style}: finite geometry with outward skirt faces and welded seam`, () => {
    // A very large high/low difference used to fold the final hem row above the hip row.
    for (const garment of [defaults.garment, { ...defaults.garment, short: 10, long: 97 }]) {
      const model = createMannequin({ ...defaults, skirtStyle: style, garment })
      model.traverse(mesh => {
        if (!mesh.isMesh) return
        for (const key of ['position', 'normal']) assert.ok(Array.from(mesh.geometry.attributes[key].array).every(Number.isFinite))
      })
      const skirt = model.getObjectByName('skirt').geometry
      const positions = skirt.attributes.position, indices = skirt.index
      for (let i = 0; i < indices.count; i += 3) {
        const ids = [indices.getX(i), indices.getX(i + 1), indices.getX(i + 2)]
        const [a, b, c] = ids.map(id => [positions.getX(id), positions.getY(id), positions.getZ(id)])
        const ab = b.map((v, k) => v - a[k]), ac = c.map((v, k) => v - a[k])
        const nx = ab[1] * ac[2] - ab[2] * ac[1], nz = ab[0] * ac[1] - ab[1] * ac[0]
        assert.ok(nx * a[0] + nz * a[2] >= -1e-6, 'skirt triangle folds inward')
      }
      assert.equal(positions.count, 73 * 192, 'periodic seam vertices should be shared')
      disposeMannequin(model)
    }
  })
}
test('extreme body inputs keep torso rings ordered', () => {
  const model = createMannequin({ ...defaults, body: { ...defaults.body, height: 140, leg: 100 } })
  const bodice = model.getObjectByName('bodice').geometry.attributes.position
  assert.ok(Array.from(bodice.array).every(Number.isFinite))
  assert.ok(model.userData.waist < 140 - 29)
  disposeMannequin(model)
})
