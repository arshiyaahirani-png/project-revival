import * as THREE from 'three';
import { accretionDiskTexture, glowSpriteTexture, photonRingTexture } from '@/three/textures';

/**
 * Black-hole visuals (collapse sandbox and catalog black holes), built at unit size
 * (horizon radius = 1) so the scene can scale the whole group to the horizon.
 */
export function buildBlackHole(haloColor: string = '#ff9a4a') {
  const group = new THREE.Group();
  group.visible = false;
  const disposables: Array<{ dispose: () => void }> = [];

  // event horizon: a sphere that emits and reflects nothing
  const horizonGeo = new THREE.SphereGeometry(1, 64, 64);
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, transparent: true });
  const horizon = new THREE.Mesh(horizonGeo, horizonMat);
  // drawn before the ring and disk so it hides only what is behind it
  horizon.renderOrder = -1;
  group.add(horizon);

  // photon ring: always faces the camera, hugging the horizon
  const ringTex = photonRingTexture();
  const ringMat = new THREE.SpriteMaterial({
    map: ringTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const photonRing = new THREE.Sprite(ringMat);
  photonRing.scale.setScalar(3.2);
  group.add(photonRing);

  // accretion disk: hot inner edge fading to dull red
  const INNER = 1.5;
  const OUTER = 4.4;
  const diskGeo = new THREE.RingGeometry(INNER, OUTER, 128, 1);
  const pos = diskGeo.getAttribute('position');
  const uv = diskGeo.getAttribute('uv');
  const v3 = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    uv.setXY(i, (v3.length() - INNER) / (OUTER - INNER), 0.5);
  }
  const diskTex = accretionDiskTexture();
  const diskMat = new THREE.MeshBasicMaterial({
    map: diskTex,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const disk = new THREE.Mesh(diskGeo, diskMat);
  disk.rotation.x = Math.PI / 2 - 0.28;
  disk.rotation.y = 0.1;
  group.add(disk);

  // soft glow behind everything
  const haloTex = glowSpriteTexture(haloColor);
  const haloMat = new THREE.SpriteMaterial({
    map: haloTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(11);
  group.add(halo);

  // supernova shockwave (lives outside the group: it is sized by the scene)
  const shockTex = glowSpriteTexture('#ffffff');
  const shockMat = new THREE.SpriteMaterial({
    map: shockTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const shock = new THREE.Sprite(shockMat);
  shock.visible = false;

  disposables.push(horizonGeo, horizonMat, ringTex, ringMat, diskGeo, diskTex, diskMat, haloTex, haloMat, shockTex, shockMat);

  /** fade: 0–1 as the horizon, photon ring and disk fade in during collapse. */
  function update(dt: number, t: number, fade: number, _camera: THREE.Camera) {
    disk.rotation.z += dt * 0.35;
    const flicker = 0.9 + Math.sin(t * 2.3) * 0.06 + Math.sin(t * 5.1) * 0.04;
    horizonMat.opacity = fade;
    diskMat.opacity = fade * flicker;
    ringMat.opacity = fade;
    haloMat.opacity = fade * 0.35;
  }

  return { group, shock, update, disposables };
}
