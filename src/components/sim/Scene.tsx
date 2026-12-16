import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BODIES, CelestialBody, orbitAngularSpeed } from '@/data/bodies';
import { buildBodyVisuals, glowSpriteTexture, ringTexture } from '@/three/textures';
import { buildWellContours } from '@/three/wellContours';

interface SceneProps {
  selected: string | null;
  onSelect: (id: string | null) => void;
  resetSignal: number;
  showWell: boolean;
  orbitsPlaying: boolean;
  /** Probe distance from the selected body's center, in body radii. */
  probeDistance: number;
}

/* ---------------- Starfield ---------------- */

function buildStarfield(scene: THREE.Scene) {
  const makeLayer = (count: number, radius: number, size: number, opacity: number, color: number) => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = radius * (0.85 + Math.random() * 0.3);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size,
      color,
      transparent: true,
      opacity,
      sizeAttenuation: true,
      depthWrite: false,
    });
    scene.add(new THREE.Points(geo, mat));
  };

  makeLayer(3500, 300, 0.35, 0.9, 0xffffff);
  makeLayer(2500, 340, 0.55, 0.7, 0x9ecbff);
  makeLayer(1200, 380, 0.8, 0.55, 0xffd9a0);
  makeLayer(600, 420, 1.2, 0.4, 0xffffff);
}

/* ---------------- Component ---------------- */

export default function Scene({ selected, onSelect, resetSignal, showWell, orbitsPlaying, probeDistance }: SceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const labelsHostRef = useRef<HTMLDivElement>(null);
  const cameraApiRef = useRef<{ focus: (id: string | null) => void } | null>(null);
  const wellRef = useRef<{ update: (b: CelestialBody | null, t: number) => void } | null>(null);
  const selectedRef = useRef<string | null>(null);
  const showWellRef = useRef(showWell);
  showWellRef.current = showWell;
  const orbitsPlayingRef = useRef(orbitsPlaying);
  orbitsPlayingRef.current = orbitsPlaying;
  const probeDistanceRef = useRef(probeDistance);
  probeDistanceRef.current = probeDistance;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // label selection styling
  useEffect(() => {
    labelsHostRef.current?.querySelectorAll<HTMLDivElement>('[data-body-id]').forEach((el) => {
      const isSel = el.dataset['bodyId'] === selected;
      el.style.color = isSel ? 'rgb(255,255,255)' : '';
      el.style.borderColor = isSel ? 'rgba(103,232,249,0.9)' : '';
      el.style.backgroundColor = isSel ? 'rgba(8,145,178,0.35)' : '';
      el.style.opacity = selected && !isSel ? '0.35' : '1';
    });
  }, [selected]);

  useEffect(() => {
    const mount = mountRef.current!;
    const labelsHost = labelsHostRef.current!;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x02030a, 0.0016);
    scene.background = new THREE.Color(0x02030a);

    const camera = new THREE.PerspectiveCamera(55, mount.clientWidth / mount.clientHeight, 0.1, 2000);
    camera.position.set(0, 85, 150);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(mount.clientWidth, mount.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x334455, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 0.9);
    key.position.set(10, 20, 10);
    scene.add(key);

    buildStarfield(scene);

    /* ----- body groups + orbit rings ----- */
    const bodyMeshes: Record<string, THREE.Mesh> = {};
    const groups: Record<string, THREE.Group> = {};
    const orbitAngles: Record<string, number> = {};
    const animators: Array<(t: number) => void> = [];
    const groupOf = (id: string): THREE.Group => {
      const g = groups[id];
      if (!g) throw new Error(`Unknown body: ${id}`);
      return g;
    };
    const disposables: Array<{ dispose: () => void }> = [];

    // thin glowing orbit rings around the Sun
    BODIES.forEach((b) => {
      if (!b.orbitRadius) return;
      const SEG = 256;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= SEG; s++) {
        const a = (s / SEG) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * b.orbitRadius, 0, Math.sin(a) * b.orbitRadius));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      scene.add(new THREE.Line(geo, mat));
      disposables.push(geo, mat);
    });

    BODIES.forEach((b) => {
      const group = new THREE.Group();
      if (b.orbitRadius !== undefined && b.orbitPhase !== undefined) {
        orbitAngles[b.id] = b.orbitPhase;
        group.position.set(
          Math.cos(b.orbitPhase) * b.orbitRadius,
          b.yLift ?? 0,
          Math.sin(b.orbitPhase) * b.orbitRadius
        );
      } else {
        group.position.set(...b.position);
      }
      scene.add(group);
      groups[b.id] = group;

      const visuals = buildBodyVisuals(b);
      if (visuals.map) disposables.push(visuals.map);
      if (visuals.cloudMap) disposables.push(visuals.cloudMap);

      const mat = new THREE.MeshStandardMaterial({
        map: visuals.map ?? null,
        emissive: new THREE.Color(b.luminous ? '#ffffff' : '#000000'),
        emissiveMap: b.luminous ? visuals.map ?? null : null,
        emissiveIntensity: b.luminous ? 1.4 : 0,
        roughness: b.luminous ? 1 : b.surfaceType === 'gas' || b.surfaceType === 'ice' ? 0.85 : 0.9,
        metalness: 0,
      });
      if (b.luminous) mat.color.set('#ffffff');

      const mesh = new THREE.Mesh(new THREE.SphereGeometry(b.displayRadius, 64, 64), mat);
      mesh.userData['bodyId'] = b.id;
      group.add(mesh);
      bodyMeshes[b.id] = mesh;

      if (visuals.cloudMap) {
        const cloudMat = new THREE.MeshStandardMaterial({
          map: visuals.cloudMap,
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
          roughness: 1,
        });
        const clouds = new THREE.Mesh(new THREE.SphereGeometry(b.displayRadius * 1.02, 48, 48), cloudMat);
        group.add(clouds);
        animators.push((t) => {
          clouds.rotation.y = t * 0.02;
        });
      }

      if (b.rings) {
        const ringGeo = new THREE.RingGeometry(b.displayRadius * 1.4, b.displayRadius * 2.3, 96);
        const posAttr = ringGeo.getAttribute('position');
        const uvAttr = ringGeo.getAttribute('uv');
        const v3 = new THREE.Vector3();
        for (let i = 0; i < posAttr.count; i++) {
          v3.fromBufferAttribute(posAttr, i);
          const dist = v3.length();
          const min = b.displayRadius * 1.4;
          const max = b.displayRadius * 2.3;
          uvAttr.setXY(i, (dist - min) / (max - min), 0.5);
        }
        const ringMap = ringTexture();
        disposables.push(ringMap);
        const ringMat = new THREE.MeshBasicMaterial({
          map: ringMap,
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
          opacity: 0.95,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2 - 0.35;
        ring.rotation.y = 0.12;
        group.add(ring);
      }

      if (b.atmoColor) {
        const atmoMat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(b.atmoColor),
          transparent: true,
          opacity: 0.28 * (b.atmoStrength ?? 0.5),
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const atmo = new THREE.Mesh(new THREE.SphereGeometry(b.displayRadius * 1.06, 48, 48), atmoMat);
        group.add(atmo);
      }

      if (b.luminous) {
        const glowTex = glowSpriteTexture(b.glowColor ?? '#ffcc88');
        disposables.push(glowTex);
        const sprite = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: glowTex,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            opacity: 0.85,
          })
        );
        sprite.scale.setScalar(b.displayRadius * 5.2);
        group.add(sprite);

        const light = new THREE.PointLight(new THREE.Color(b.glowColor ?? '#ffcc88'), 2.4, 260, 1.6);
        group.add(light);
      }

      if (visuals.starAnim) {
        animators.push(visuals.starAnim.update);
      }
    });

    const sunLight = new THREE.PointLight(0xfff2dd, 3.2, 700, 1.2);
    scene.add(sunLight);

    /* ----- observer probe ----- */
    const probe = new THREE.Group();
    const probeCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({ color: 0x7df9ff, emissive: 0x39d8e0, emissiveIntensity: 2.2, metalness: 0.3, roughness: 0.3 })
    );
    probe.add(probeCore);
    const probeGlowTex = glowSpriteTexture('#67e8f9');
    disposables.push(probeGlowTex);
    const probeSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: probeGlowTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.9,
      })
    );
    probeSprite.scale.setScalar(2.2);
    probe.add(probeSprite);
    // tether line from probe to body center
    const tetherGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const tetherMat = new THREE.LineBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tether = new THREE.Line(tetherGeo, tetherMat);
    scene.add(tether);
    scene.add(probe);
    const PROBE_DIR = new THREE.Vector3(1, 0.22, 0.55).normalize();
    probe.visible = false;
    tether.visible = false;

    /* ----- gravity-well contour rings ----- */
    const well = buildWellContours();
    scene.add(well.group);
    wellRef.current = well;

    /* ----- labels ----- */
    const labelEls = BODIES.map((b) => {
      const el = document.createElement('div');
      el.className =
        'pointer-events-auto absolute cursor-pointer select-none whitespace-nowrap px-2 py-0.5 text-[10px] font-medium tracking-[0.18em] uppercase text-cyan-100/85 bg-black/40 border border-cyan-400/25 rounded-sm backdrop-blur-xs transition-colors duration-200 hover:bg-cyan-500/25 hover:border-cyan-300/70 hover:text-white';
      el.style.cssText += 'transform:translate(-50%,-150%);text-shadow:0 0 8px rgba(0,255,255,0.45);';
      el.textContent = b.name;
      el.dataset['bodyId'] = b.id;
      labelsHost.appendChild(el);
      return el;
    });

    /* ----- controls ----- */
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2;
    controls.maxDistance = 500;

    /* ----- camera transitions + follow ----- */
    const camAnim = { active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 1.5 };
    const tgtAnim = { active: false, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, dur: 1.5 };
    const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
    const lastFocusPos = new THREE.Vector3();
    let hasLastFocus = false;

    function focusOn(id: string | null) {
      const b = id ? BODIES.find((x) => x.id === id) : null;
      if (b) {
        const p = groupOf(b.id).position;
        const dist = b.displayRadius * 4.2 + 3;
        const dir = new THREE.Vector3(0.55, 0.4, 1).normalize();
        camAnim.to.copy(p).addScaledVector(dir, dist);
        tgtAnim.to.copy(p);
      } else {
        camAnim.to.set(0, 85, 150);
        tgtAnim.to.set(0, 0, 0);
        hasLastFocus = false;
      }
      camAnim.from.copy(camera.position);
      tgtAnim.from.copy(controls.target);
      camAnim.t = 0;
      tgtAnim.t = 0;
      camAnim.active = true;
      tgtAnim.active = true;
      if (b) {
        lastFocusPos.copy(groupOf(b.id).position);
        hasLastFocus = true;
      }
    }
    cameraApiRef.current = { focus: focusOn };

    /* ----- picking ----- */
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let hovered: string | null = null;
    const dom = renderer.domElement;

    function pick(ev: PointerEvent): string | null {
      const rect = dom.getBoundingClientRect();
      mouse.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouse, camera);
      const hits = raycaster.intersectObjects(Object.values(bodyMeshes), false);
      const hit = hits[0];
      return hit ? (hit.object.userData['bodyId'] as string) : null;
    }

    let downAt: { x: number; y: number } | null = null;
    function onPointerDown(ev: PointerEvent) {
      downAt = { x: ev.clientX, y: ev.clientY };
    }
    function onPointerUp(ev: PointerEvent) {
      if (!downAt) return;
      const moved = Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y);
      downAt = null;
      if (moved > 6) return;
      onSelectRef.current(pick(ev));
    }
    function onPointerMove(ev: PointerEvent) {
      const id = pick(ev);
      if (id !== hovered) {
        hovered = id;
        dom.style.cursor = id ? 'pointer' : 'grab';
      }
    }
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointermove', onPointerMove);

    function onResize() {
      if (!mount.clientWidth) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    }
    window.addEventListener('resize', onResize);

    /* ----- animate ----- */
    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    const probeAnchor = new THREE.Vector3();
    let elapsed = 0;
    let frameId = 0;

    function animate() {
      frameId = requestAnimationFrame(animate);
      const dt = clock.getDelta();
      elapsed += dt;

      // orbital motion
      BODIES.forEach((b) => {
        if (b.orbitRadius) {
          const angle =
            (orbitAngles[b.id] ?? 0) + (orbitsPlayingRef.current ? orbitAngularSpeed(b) * dt : 0);
          orbitAngles[b.id] = angle;
          groupOf(b.id).position.set(
            Math.cos(angle) * b.orbitRadius,
            b.yLift ?? 0,
            Math.sin(angle) * b.orbitRadius
          );
        }
        const mesh = bodyMeshes[b.id];
        if (!mesh) return;
        mesh.rotation.y += dt * b.rotationSpeed;
        const sel = selectedRef.current === b.id;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (b.luminous) {
          const target = sel ? 2.2 : 1.4;
          mat.emissiveIntensity += (target - mat.emissiveIntensity) * Math.min(1, dt * 4);
        }
      });

      // camera follows the focused body between transitions
      const selBody = selectedRef.current ? BODIES.find((b) => b.id === selectedRef.current) ?? null : null;
      if (selBody && hasLastFocus && !camAnim.active) {
        const p = groupOf(selBody.id).position;
        tmp.copy(p).sub(lastFocusPos);
        camera.position.add(tmp);
        controls.target.add(tmp);
        lastFocusPos.copy(p);
      }
      if (camAnim.active) {
        camAnim.t = Math.min(1, camAnim.t + dt / camAnim.dur);
        if (selBody) {
          // chase the moving target while animating
          const p = groupOf(selBody.id).position;
          const dist = selBody.displayRadius * 4.2 + 3;
          const dir = new THREE.Vector3(0.55, 0.4, 1).normalize();
          camAnim.to.copy(p).addScaledVector(dir, dist);
          tgtAnim.to.copy(p);
        }
        camera.position.lerpVectors(camAnim.from, camAnim.to, easeInOut(camAnim.t));
        if (camAnim.t >= 1) camAnim.active = false;
      }
      if (tgtAnim.active) {
        tgtAnim.t = Math.min(1, tgtAnim.t + dt / tgtAnim.dur);
        controls.target.lerpVectors(tgtAnim.from, tgtAnim.to, easeInOut(tgtAnim.t));
        if (tgtAnim.t >= 1) tgtAnim.active = false;
      }
      controls.update();

      animators.forEach((fn) => fn(elapsed));

      // probe placement
      if (selBody) {
        const p = groupOf(selBody.id).position;
        const dist = selBody.displayRadius * Math.max(1.15, probeDistanceRef.current);
        probe.position.copy(p).addScaledVector(PROBE_DIR, dist);
        probe.visible = true;
        tether.visible = true;
        probeAnchor.copy(p).addScaledVector(PROBE_DIR, selBody.displayRadius * 1.02);
        const tArr = tetherGeo.getAttribute('position') as THREE.BufferAttribute;
        (tArr.array as Float32Array).set([probeAnchor.x, probeAnchor.y, probeAnchor.z, probe.position.x, probe.position.y, probe.position.z]);
        tArr.needsUpdate = true;
        probeCore.rotation.y += dt * 1.5;
        probeCore.rotation.x += dt * 0.8;
      } else {
        probe.visible = false;
        tether.visible = false;
      }

      well.update(showWellRef.current ? selBody : null, elapsed);

      // labels track live positions
      BODIES.forEach((b, i) => {
        const el = labelEls[i];
        if (!el) return;
        tmp.copy(groupOf(b.id).position);
        tmp.y += b.displayRadius + 1.1;
        tmp.project(camera);
        const visible = tmp.z < 1;
        el.style.display = visible ? 'block' : 'none';
        el.style.left = `${(tmp.x * 0.5 + 0.5) * 100}%`;
        el.style.top = `${(-tmp.y * 0.5 + 0.5) * 100}%`;
      });

      renderer.render(scene, camera);
    }
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', onResize);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointermove', onPointerMove);
      labelEls.forEach((el) => el.remove());
      disposables.forEach((d) => d.dispose());
      controls.dispose();
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  // selection -> camera
  useEffect(() => {
    selectedRef.current = selected;
    cameraApiRef.current?.focus(selected);
  }, [selected, resetSignal]);

  return (
    <div className="absolute inset-0">
      <div ref={mountRef} className="absolute inset-0" />
      <div
        ref={labelsHostRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        onClick={(e) => {
          const t = e.target as HTMLElement;
          const id = t.dataset['bodyId'];
          if (id) onSelect(id);
        }}
      />
    </div>
  );
}
