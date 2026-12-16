import * as THREE from 'three';
import { CelestialBody } from '@/data/bodies';

/**
 * Subtle circular concentric contour rings that appear around the selected
 * body, sagging into a shallow gravity-well profile. Replaces the old
 * scene-wide flat grid plate.
 */
export function buildWellContours() {
  const RING_COUNT = 5;
  const group = new THREE.Group();
  const rings: THREE.Line[] = [];
  const mats: THREE.LineBasicMaterial[] = [];
  const geos: THREE.BufferGeometry[] = [];

  for (let i = 0; i < RING_COUNT; i++) {
    const geo = new THREE.BufferGeometry();
    const SEG = 128;
    const positions = new Float32Array((SEG + 1) * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x2fd4d4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const ring = new THREE.Line(geo, mat);
    ring.rotation.x = -Math.PI / 2;
    ring.visible = false;
    group.add(ring);
    rings.push(ring);
    mats.push(mat);
    geos.push(geo);
  }

  function update(body: CelestialBody | null, t: number) {
    if (!body) {
      rings.forEach((r) => (r.visible = false));
      return;
    }
    const norm = Math.min(1, Math.max(0, (Math.log10(body.massKg) - 23) / (31.5 - 23)));
    const depth = 0.3 + norm * 2.2;
    const [cx, , cz] = body.position;
    rings.forEach((ring, i) => {
      ring.visible = true;
      const frac = (i + 1) / RING_COUNT;
      // spiral slightly with time for a living feel
      const phase = t * 0.15 + i * 0.7;
      const posAttr = ring.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const SEG = 128;
      for (let s = 0; s <= SEG; s++) {
        const ang = (s / SEG) * Math.PI * 2;
        const wobble = Math.sin(ang * 3 + phase) * 0.04;
        const r = body.displayRadius * (1.15 + frac * 2.6) * (1 + wobble);
        arr[s * 3] = cx + Math.cos(ang) * r;
        arr[s * 3 + 1] = -depth * Math.exp(-frac * 2.2) + body.position[1] - body.displayRadius * 0.9;
        arr[s * 3 + 2] = cz + Math.sin(ang) * r;
      }
      posAttr.needsUpdate = true;
      const mat = mats[i];
      if (mat) mat.opacity = 0.28 * (1 - frac * 0.6);
    });
  }

  return { group, update };
}
