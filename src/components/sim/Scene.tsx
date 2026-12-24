import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BLACK_HOLE_DISPLAY_SCALE,
  BODIES,
  CelestialBody,
  M_SUN_KG,
  SandboxState,
  clamp01,
  collapseEase,
  horizonDisplayRadius,
  orbitAngularSpeed,
  sandboxDisplayScale,
} from '@/data/bodies';
import { buildBlackHole } from '@/three/blackHole';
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
  /** Mass override for the selected star (Stellar Mass & Collapse panel), if any. */
  sandbox: SandboxState | null;
  /** 0–1 progress of the running collapse transition for the selected body (1 = finished). */
  collapseProgress: number;
  /** Visual-only size mode; never changes SI values. */
  compactSizes: boolean;
}

/* ---------------- Starfield ---------------- */

function buildStarfield(scene: THREE.Scene, disposables: Array<{ dispose: () => void }>) {
  // round, soft points (plain points render as little squares)
  const dot = glowSpriteTexture('#ffffff');
  disposables.push(dot);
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
      size: size * 2.6,
      color,
      map: dot,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity,
      sizeAttenuation: true,
      depthWrite: false,
    });
    scene.add(new THREE.Points(geo, mat));
    disposables.push(geo, mat);
  };

  makeLayer(3500, 300, 0.35, 0.9, 0xffffff);
  makeLayer(2500, 340, 0.55, 0.7, 0x9ecbff);
  makeLayer(1200, 380, 0.8, 0.55, 0xffd9a0);
  makeLayer(600, 420, 1.2, 0.4, 0xffffff);
}

/* ---------------- Component ---------------- */

export default function Scene({ selected, onSelect, resetSignal, showWell, orbitsPlaying, probeDistance, sandbox, collapseProgress, compactSizes }: SceneProps) {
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
  const sandboxRef = useRef(sandbox);
  sandboxRef.current = sandbox;
  const collapseRef = useRef(collapseProgress);
  collapseRef.current = collapseProgress;
  const compactSizesRef = useRef(compactSizes);
  compactSizesRef.current = compactSizes;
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


    /* ----- body groups + orbit rings ----- */
    const bodyMeshes: Record<string, THREE.Mesh> = {};
    const groups: Record<string, THREE.Group> = {};
    const orbitAngles: Record<string, number> = {};
    const animators: Array<(t: number) => void> = [];
    const starAnimators: Array<{ id: string; update: (t: number) => void }> = [];
    const starHandles: Record<
      string,
      { sprite: THREE.Sprite; light: THREE.PointLight | null; spriteBase: number }
    > = {};
    const groupOf = (id: string): THREE.Group => {
      const g = groups[id];
      if (!g) throw new Error(`Unknown body: ${id}`);
      return g;
    };
    const disposables: Array<{ dispose: () => void }> = [];
    buildStarfield(scene, disposables);
    const presetHoles: Array<{ id: string; r: number; visR: number; hole: ReturnType<typeof buildBlackHole> }> = [];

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

      if (b.blackHole) {
        // catalog black hole: horizon, photon ring and disk, plus an unseen sphere to click on
        const r = b.displayRadius * BLACK_HOLE_DISPLAY_SCALE;
        const hole = buildBlackHole(b.glowColor);
        hole.group.visible = true;
        hole.group.scale.setScalar(r);
        group.add(hole.group);
        presetHoles.push({ id: b.id, r, visR: r, hole });
        const pickGeo = new THREE.SphereGeometry(r * 1.6, 24, 24);
        const pickMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
        const pickMesh = new THREE.Mesh(pickGeo, pickMat);
        pickMesh.userData['bodyId'] = b.id;
        group.add(pickMesh);
        bodyMeshes[b.id] = pickMesh;
        disposables.push(...hole.disposables, pickGeo, pickMat);
        return;
      }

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

        const light = b.noLight
          ? null
          : new THREE.PointLight(new THREE.Color(b.glowColor ?? '#ffcc88'), 2.4, 260, 1.6);
        if (light) group.add(light);
        starHandles[b.id] = { sprite, light, spriteBase: b.displayRadius * 5.2 };
      }

      if (visuals.starAnim) {
        visuals.starAnim.update(0);
        starAnimators.push({ id: b.id, update: visuals.starAnim.update });
      }
    });

    const sunLight = new THREE.PointLight(0xfff2dd, 3.2, 700, 1.2);
    scene.add(sunLight);

    /* ----- stellar collapse sandbox ----- */
    const blackHole = buildBlackHole();
    scene.add(blackHole.group, blackHole.shock);
    disposables.push(...blackHole.disposables);
    const sbState = { id: null as string | null, scale: 1, visR: 0 };
    let starCursor = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function restoreStar(id: string | null) {
      blackHole.group.visible = false;
      blackHole.shock.visible = false;
      if (!id) return;
      const mesh = bodyMeshes[id];
      const h = starHandles[id];
      if (!mesh || !h) return;
      mesh.visible = true;
      mesh.scale.setScalar(1);
      (mesh.material as THREE.MeshStandardMaterial).emissive.setRGB(1, 1, 1);
      h.sprite.visible = true;
      h.sprite.scale.setScalar(h.spriteBase);
      h.sprite.material.opacity = 0.85;
      h.sprite.material.color.setRGB(1, 1, 1);
      if (h.light) h.light.intensity = 2.4;
    }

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
        'pointer-events-auto absolute cursor-pointer select-none whitespace-nowrap px-1.5 py-px text-[8px] font-medium tracking-[0.06em] uppercase text-cyan-100/85 bg-black/40 border border-cyan-400/25 rounded-sm backdrop-blur-xs transition-colors duration-200 hover:bg-cyan-500/25 hover:border-cyan-300/70 hover:text-white';
      el.style.cssText += 'transform:translate(-50%,-150%);text-shadow:0 0 8px rgba(0,255,255,0.45);';
      el.textContent = b.name;
      el.dataset['bodyId'] = b.id;
      if (b.id === 'betelgeuse') el.title = 'Try collapsing me into a black hole';
      labelsHost.appendChild(el);
      return el;
    });
    const labelSizes = labelEls.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
    // who gets a label first when space is tight: the Sun, then stars and black holes, then planets
    const labelOrder = BODIES.map((b, i) => ({
      i,
      score: (b.id === 'sun' ? 1000 : 0) + (b.luminous || b.blackHole ? 100 : 0) + b.displayRadius,
    }))
      .sort((a, z) => z.score - a.score)
      .map((x) => x.i);
    type Box = { l: number; t: number; r: number; b: number };
    const placed: Box[] = [];
    let hudBoxes: Box[] = [];
    let frameNo = 0;
    const hits = (a: Box, o: Box, pad: number) =>
      a.l < o.r + pad && a.r > o.l - pad && a.t < o.b + pad && a.b > o.t - pad;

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

      // stellar mass & collapse sandbox: resize, tint and (past the threshold) collapse the star
      const sb = sandboxRef.current;
      const visualScale = compactSizesRef.current ? 0.65 : 1;
      BODIES.forEach((b) => groupOf(b.id).scale.setScalar(visualScale));
      const guideStar = starHandles['betelgeuse'];
      if (guideStar && sb?.bodyId !== 'betelgeuse') {
        guideStar.sprite.material.opacity = reducedMotion.matches ? 0.85 : 0.78 + 0.12 * Math.sin(elapsed * 1.7);
        guideStar.sprite.scale.setScalar(guideStar.spriteBase * (reducedMotion.matches ? 1 : 1 + 0.025 * Math.sin(elapsed * 1.7)));
      }
      const sbId = sb?.bodyId ?? null;
      let shellOn = false;
      if (sbState.id !== sbId) {
        restoreStar(sbState.id);
        sbState.id = sbId;
        sbState.scale = 1;
        sbState.visR = BODIES.find((x) => x.id === sbId)?.displayRadius ?? 0;
      }
      if (sb) {
        const b = BODIES.find((x) => x.id === sb.bodyId);
        const mesh = bodyMeshes[sb.bodyId];
        const h = starHandles[sb.bodyId];
        if (b && mesh && h) {
          const mat = mesh.material as THREE.MeshStandardMaterial;
          const ease = Math.min(1, dt * 5);
          sbState.scale += (sandboxDisplayScale(b, sb.solarMass) - sbState.scale) * ease;
          // collapseProgress (0 → 1 over ~2.5 s) drives every part, so nothing pops in
          const c = sb.collapsed ? clamp01(collapseRef.current) : 0;

          // hotter (bluer) when heavier than the catalog star, cooler (redder) when lighter
          const d = Math.min(1, Math.max(-1, (sb.solarMass - b.massKg / M_SUN_KG) / 39));
          const tr = d >= 0 ? 1 - 0.3 * d : 1;
          const tg = d >= 0 ? 1 - 0.15 * d : 1 + 0.25 * d;
          const tb = d >= 0 ? 1 : 1 + 0.45 * d;
          // the surface goes dark as the horizon fades in over it
          const lit = 1 - collapseEase((c - 0.3) / 0.5);
          mat.emissive.setRGB(tr * lit, tg * lit, tb * lit);
          h.sprite.material.color.setRGB(tr, tg, tb);

          // the core contracts smoothly from the star's size to the horizon
          const horizonR = horizonDisplayRadius(b, sb.solarMass);
          const starR = b.displayRadius * sbState.scale;
          const coreR = starR + (horizonR - starR) * collapseEase(c / 0.75);
          const pulse = 1 + 0.05 * Math.sin(elapsed * 10) * Math.sin(Math.PI * c);
          mesh.scale.setScalar(coreR / b.displayRadius);
          mesh.visible = c < 0.95;
          if (c > 0) mat.emissiveIntensity = 2.2 + 2.5 * Math.sin(Math.PI * Math.min(1, c / 0.5));
          h.sprite.visible = c < 0.8;
          h.sprite.scale.setScalar(h.spriteBase * (coreR / b.displayRadius) * pulse);
          h.sprite.material.opacity = 0.85 * (1 - collapseEase((c - 0.25) / 0.5));
          if (h.light) h.light.intensity = 2.4 * (1 - 0.7 * collapseEase(c / 0.6));

          // subtle outer shell that swells, pulses and fades away
          if (c > 0 && c < 1) {
            shellOn = true;
            blackHole.shock.position.copy(groupOf(b.id).position);
            blackHole.shock.scale.setScalar(b.displayRadius * (2.5 + c * 9) * pulse * visualScale);
            blackHole.shock.material.opacity = 0.4 * Math.sin(Math.PI * c);
          }

          // event horizon, photon ring and accretion disk fade in around the shrinking core
          const fade = collapseEase((c - 0.3) / 0.6);
          blackHole.group.visible = fade > 0;
          if (blackHole.group.visible) {
            blackHole.group.position.copy(groupOf(b.id).position);
            blackHole.group.scale.setScalar(coreR * 1.01 * visualScale);
            blackHole.update(dt, elapsed, fade, camera);
          }

          sbState.visR += (coreR - sbState.visR) * ease;
        }
      }

      // black hole presets replay their formation with the same collapseProgress
      presetHoles.forEach((ph) => {
        const p = selectedRef.current === ph.id ? clamp01(collapseRef.current) : 1;
        const coreR = ph.r * (1 + 1.4 * (1 - collapseEase(p)));
        ph.visR = coreR;
        ph.hole.group.scale.setScalar(coreR);
        ph.hole.update(dt, elapsed, collapseEase((p - 0.25) / 0.65), camera);
        if (p > 0 && p < 1) {
          shellOn = true;
          const pulse = 1 + 0.05 * Math.sin(elapsed * 10);
          blackHole.shock.position.copy(groupOf(ph.id).position);
          // a glowing core that shrinks and dims as the horizon takes over
          blackHole.shock.scale.setScalar(coreR * (4 + 2 * Math.sin(Math.PI * p)) * pulse * visualScale);
          blackHole.shock.material.opacity = 0.9 * Math.sin(Math.PI * Math.min(1, p / 0.8 + 0.12));
        }
      });
      blackHole.shock.visible = shellOn;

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

      // boiling star surfaces: the star in focus every frame, the rest in rotation
      const sel = selectedRef.current;
      const primaryId = sel && starHandles[sel] ? sel : 'sun';
      const primary = starAnimators.find((s) => s.id === primaryId);
      primary?.update(elapsed);
      for (let k = 0; k < 2 && starAnimators.length > 1; k++) {
        starCursor = (starCursor + 1) % starAnimators.length;
        const next = starAnimators[starCursor];
        if (next && next !== primary) next.update(elapsed);
      }
      const selR =
        selBody && sbState.id === selBody.id && sbState.visR > 0
          ? sbState.visR
          : selBody
            ? presetHoles.find((ph) => ph.id === selBody.id)?.visR ?? selBody.displayRadius
            : 0;

      // probe placement
      if (selBody) {
        const p = groupOf(selBody.id).position;
        const dist = selR * visualScale * Math.max(1.15, probeDistanceRef.current);
        probe.position.copy(p).addScaledVector(PROBE_DIR, dist);
        probe.visible = true;
        tether.visible = true;
        probeAnchor.copy(p).addScaledVector(PROBE_DIR, selR * 1.02 * visualScale);
        const tArr = tetherGeo.getAttribute('position') as THREE.BufferAttribute;
        (tArr.array as Float32Array).set([probeAnchor.x, probeAnchor.y, probeAnchor.z, probe.position.x, probe.position.y, probe.position.z]);
        tArr.needsUpdate = true;
        probeCore.rotation.y += dt * 1.5;
        probeCore.rotation.x += dt * 0.8;
      } else {
        probe.visible = false;
        tether.visible = false;
      }

      if (showWellRef.current && selBody) {
        // the well follows the body's live position and the sandbox mass
        const p = groupOf(selBody.id).position;
        well.update(
          {
            ...selBody,
            position: [p.x, p.y, p.z],
            massKg: sb && sb.bodyId === selBody.id ? sb.solarMass * M_SUN_KG : selBody.massKg,
          },
          elapsed
        );
      } else {
        well.update(null, elapsed);
      }

      // labels: the selected and hovered bodies always show theirs; the rest only where
      // they fit without touching another label or sitting under a panel
      if (frameNo++ % 20 === 0) {
        const host = labelsHost.getBoundingClientRect();
        hudBoxes = Array.from(document.querySelectorAll<HTMLElement>('[data-hud]')).filter((el) => el.getClientRects().length > 0).map((el) => {
          const r = el.getBoundingClientRect();
          return { l: r.left - host.left, t: r.top - host.top, r: r.right - host.left, b: r.bottom - host.top };
        });
      }
      const viewW = mount.clientWidth;
      const viewH = mount.clientHeight;
      const zoom = camera.position.distanceTo(controls.target);
      placed.length = 0;
      const selIdx = BODIES.findIndex((b) => b.id === selectedRef.current);
      const hovIdx = BODIES.findIndex((b) => b.id === hovered);
      const order = [selIdx, hovIdx, ...labelOrder];
      const seen = new Set<number>();
      for (const i of order) {
        if (i < 0 || seen.has(i)) continue;
        seen.add(i);
        const b = BODIES[i];
        const el = labelEls[i];
        const size = labelSizes[i];
        if (!b || !el || !size) continue;
        tmp.copy(groupOf(b.id).position);
        tmp.y += (presetHoles.find((ph) => ph.id === b.id)?.visR ?? b.displayRadius) * visualScale + 1.1;
        tmp.project(camera);
        let px = (tmp.x * 0.5 + 0.5) * viewW;
        let py = (-tmp.y * 0.5 + 0.5) * viewH;
        const boxAt = (x: number, y: number): Box => ({ l: x - size.w / 2, t: y - size.h * 1.5, r: x + size.w / 2, b: y - size.h * 0.5 });
        let box = boxAt(px, py);
        const clear = (candidate: Box) => candidate.l >= 8 && candidate.r <= viewW - 8 && candidate.t >= 8 && candidate.b <= viewH - 8 && !placed.some((o) => hits(candidate, o, 6)) && !hudBoxes.some((o) => hits(candidate, o, 8));
        const forced = i === selIdx || i === hovIdx;
        let show = tmp.z > -1 && tmp.z < 1;
        if (show && forced && !clear(box)) {
          const positions = [[0, -28], [0, 32], [-70, 0], [70, 0], [0, -64], [0, 64]];
          for (const [dx = 0, dy = 0] of positions) {
            const x = Math.max(size.w / 2 + 8, Math.min(viewW - size.w / 2 - 8, px + dx));
            const y = Math.max(size.h * 1.5 + 8, Math.min(viewH - 8, py + dy));
            const candidate = boxAt(x, y);
            if (clear(candidate)) { px = x; py = y; box = candidate; break; }
          }
        }
        if (!clear(box)) show = false;
        if (show && !forced) {
          const inner = b.orbitRadius !== undefined && b.orbitRadius < 25;
          const planet = b.orbitRadius !== undefined;
          if ((inner && zoom > 90) || (planet && zoom > 260)) show = false;
          else if (box.l < 4 || box.r > viewW - 4 || box.t < 4 || box.b > viewH - 4) show = false;
          else if (placed.some((o) => hits(box, o, 8)) || hudBoxes.some((o) => hits(box, o, 6))) show = false;
        }
        el.style.display = show ? 'block' : 'none';
        if (show) {
          el.style.left = `${px}px`;
          el.style.top = `${py}px`;
          placed.push(box);
        }
      }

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
