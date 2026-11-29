import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ExplorerPartId,
  REPO_NODES,
  RESPIRATORY_PARTS,
  RepoNodeId,
} from '../lib/explorer3DData';

export type ExplorerSceneMode = 'respiratory' | 'repository';

interface Interactive3DExplorerProps {
  mode: ExplorerSceneMode;
}

// Pre-allocated math helpers outside render loop (zero GC in tick)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _targetFocus = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.36)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabelSprite(text: string, accentHex: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(7, 13, 28, 0.9)';
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 16, 488, 80, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 56, 456);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.46, 1);
  return sprite;
}

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => {
        const anyMat = m as THREE.MeshStandardMaterial & { map?: THREE.Texture };
        anyMat.map?.dispose();
        m.dispose();
      });
    } else if (mat) {
      const anyMat = mat as THREE.MeshStandardMaterial & { map?: THREE.Texture };
      anyMat.map?.dispose();
      mat.dispose();
    }
  });
}

export const Interactive3DExplorer: React.FC<Interactive3DExplorerProps> = ({ mode }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [selectedRespId, setSelectedRespId] = useState<ExplorerPartId>('overview_respiratory');
  const [selectedRepoId, setSelectedRepoId] = useState<RepoNodeId>('overview_repo');
  const [breathingPlaying, setBreathingPlaying] = useState(true);
  const [exerciseRate, setExerciseRate] = useState(false);
  const [xrayPleura, setXrayPleura] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [breathPhaseLabel, setBreathPhaseLabel] = useState<'Inhaling (O₂ In)' | 'Exhaling (CO₂ Out)'>('Inhaling (O₂ In)');

  // Mutable refs for WebGL loop without tearing down canvas
  const modeRef = useRef<ExplorerSceneMode>(mode);
  const breathingPlayingRef = useRef(breathingPlaying);
  const exerciseRateRef = useRef(exerciseRate);
  const xrayPleuraRef = useRef(xrayPleura);
  const selectedIdRef = useRef<string>(
    mode === 'respiratory' ? 'overview_respiratory' : 'overview_repo'
  );
  const focusResetTriggerRef = useRef(0);
  const userInteractingRef = useRef(false);
  const cameraMoveActiveRef = useRef(false);

  useEffect(() => {
    modeRef.current = mode;
    selectedIdRef.current = mode === 'respiratory' ? selectedRespId : selectedRepoId;
    cameraMoveActiveRef.current = true;
  }, [mode, selectedRespId, selectedRepoId]);

  useEffect(() => {
    breathingPlayingRef.current = breathingPlaying;
  }, [breathingPlaying]);

  useEffect(() => {
    exerciseRateRef.current = exerciseRate;
  }, [exerciseRate]);

  useEffect(() => {
    xrayPleuraRef.current = xrayPleura;
  }, [xrayPleura]);

  // Build & run Three.js WebGL stage once per mode change
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#060b18');
    scene.fog = new THREE.FogExp2('#060b18', 0.028);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, mode === 'respiratory' ? 0.5 : 2.1, mode === 'respiratory' ? 8.8 : 10.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Mandatory studio environment reflection
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-point balanced studio lighting + cool hemisphere fill
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e0, 2.3);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.25);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    // Grounded contact shadow & subtle base grid ring
    const shadowTex = createRadialShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -3.45;
    scene.add(shadowPlane);

    const baseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.9, 2.98, 64),
      new THREE.MeshBasicMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = -3.43;
    scene.add(baseRing);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 3.6;
    controls.maxDistance = 17;
    controls.target.set(0, -0.2, 0);
    controls.addEventListener('start', () => {
      userInteractingRef.current = true;
      cameraMoveActiveRef.current = false;
    });
    controls.addEventListener('end', () => {
      userInteractingRef.current = false;
    });

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const selectableGroups = new Map<string, THREE.Group>();
    const highlightMaterials = new Map<string, THREE.MeshStandardMaterial[]>();
    const clickableMeshes: THREE.Object3D[] = [];

    const registerSelectable = (id: string, group: THREE.Group) => {
      group.userData.partId = id;
      const mats: THREE.MeshStandardMaterial[] = [];
      group.traverse((child) => {
        child.userData.partId = id;
        if ((child as THREE.Mesh).isMesh) {
          clickableMeshes.push(child);
          const mat = (child as THREE.Mesh).material;
          if (mat && 'emissive' in mat) {
            mats.push(mat as THREE.MeshStandardMaterial);
          }
        }
      });
      selectableGroups.set(id, group);
      highlightMaterials.set(id, mats);
    };

    // Animated handles for Respiratory or Repository scenes
    let rightLungGroup: THREE.Group | null = null;
    let leftLungGroup: THREE.Group | null = null;
    let diaphragmGroup: THREE.Group | null = null;
    let alveoliGroup: THREE.Group | null = null;
    const pleuraMaterials: THREE.MeshPhysicalMaterial[] = [];
    let airwayParticles: THREE.InstancedMesh | null = null;
    const airwayPaths: THREE.CatmullRomCurve3[] = [];
    const repoFloatingNodes: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];
    let repoPackets: THREE.InstancedMesh | null = null;
    const repoCurves: THREE.CatmullRomCurve3[] = [];

    if (mode === 'respiratory') {
      // 1. NASAL CAVITY, PHARYNX & LARYNX (Composite 4-part group)
      const upperGroup = new THREE.Group();
      const upperMat = new THREE.MeshStandardMaterial({
        color: 0x60a5fa,
        roughness: 0.42,
        metalness: 0.12,
      });
      const nasalShape = new THREE.Shape();
      nasalShape.moveTo(0, 0);
      nasalShape.quadraticCurveTo(0.45, 0.08, 0.52, 0.42);
      nasalShape.quadraticCurveTo(0.28, 0.72, -0.18, 0.65);
      nasalShape.quadraticCurveTo(-0.32, 0.35, -0.22, 0.0);
      nasalShape.closePath();
      const nasalChamber = new THREE.Mesh(
        new THREE.ExtrudeGeometry(nasalShape, {
          depth: 0.46,
          bevelEnabled: true,
          bevelThickness: 0.08,
          bevelSize: 0.06,
          bevelSegments: 3,
        }),
        upperMat
      );
      nasalChamber.position.set(-0.08, 2.38, -0.23);
      nasalChamber.rotation.y = Math.PI / 2;

      const pharynxLathe = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            new THREE.Vector2(0.18, 0),
            new THREE.Vector2(0.24, 0.35),
            new THREE.Vector2(0.29, 0.7),
            new THREE.Vector2(0.22, 0.9),
          ],
          24
        ),
        upperMat.clone()
      );
      pharynxLathe.position.set(0, 1.65, -0.04);

      const larynxShield = new THREE.Mesh(
        new THREE.CylinderGeometry(0.29, 0.25, 0.38, 20),
        new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.25, metalness: 0.18 })
      );
      larynxShield.position.set(0, 1.58, 0.02);

      const larynxCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.045, 12, 28),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.2, metalness: 0.35 })
      );
      larynxCollar.rotation.x = Math.PI / 2;
      larynxCollar.position.set(0, 1.72, 0.02);

      upperGroup.add(nasalChamber, pharynxLathe, larynxShield, larynxCollar);
      const upperLabel = createLabelSprite('Nasal Cavity & Larynx', '#60A5FA');
      upperLabel.position.set(0, 3.35, 0);
      upperGroup.add(upperLabel);
      stageGroup.add(upperGroup);
      registerSelectable('nasal_pharynx', upperGroup);

      // 2. TRACHEA + 10 HYALINE CARTILAGE RINGS
      const tracheaGroup = new THREE.Group();
      const tracheaTubeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 1.45, 0),
        new THREE.Vector3(0, 0.8, 0.02),
        new THREE.Vector3(0, 0.25, 0),
      ]);
      const tracheaTube = new THREE.Mesh(
        new THREE.TubeGeometry(tracheaTubeCurve, 24, 0.2, 20, false),
        new THREE.MeshStandardMaterial({ color: 0x0891b2, roughness: 0.55, metalness: 0.08 })
      );
      tracheaGroup.add(tracheaTube);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xa5f3fc,
        roughness: 0.24,
        metalness: 0.22,
      });
      for (let i = 0; i < 9; i++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.215, 0.028, 10, 24, Math.PI * 1.65),
          ringMat
        );
        ring.rotation.x = Math.PI / 2;
        ring.rotation.z = -Math.PI * 0.32;
        ring.position.set(0, 1.32 - i * 0.125, 0.01);
        tracheaGroup.add(ring);
      }

      const tracheaLabel = createLabelSprite('Trachea (C-Rings)', '#22D3EE');
      tracheaLabel.position.set(-1.6, 0.9, 0.2);
      tracheaGroup.add(tracheaLabel);
      stageGroup.add(tracheaGroup);
      registerSelectable('trachea', tracheaGroup);

      // 3. BRONCHI & BRONCHIOLES TREE
      const bronchiGroup = new THREE.Group();
      const bronchiMat = new THREE.MeshStandardMaterial({
        color: 0x34d399,
        roughness: 0.38,
        metalness: 0.14,
      });
      const branchDefs: Array<{ pts: THREE.Vector3[]; r: number }> = [
        // Right primary + branches
        {
          pts: [
            new THREE.Vector3(0, 0.28, 0),
            new THREE.Vector3(-0.65, 0.02, 0.04),
            new THREE.Vector3(-1.15, -0.35, 0.06),
          ],
          r: 0.12,
        },
        {
          pts: [
            new THREE.Vector3(-0.7, 0.0, 0.04),
            new THREE.Vector3(-1.25, 0.42, 0.05),
            new THREE.Vector3(-1.55, 0.65, 0.02),
          ],
          r: 0.065,
        },
        {
          pts: [
            new THREE.Vector3(-1.05, -0.28, 0.05),
            new THREE.Vector3(-1.55, -0.25, 0.12),
            new THREE.Vector3(-1.82, -0.35, 0.05),
          ],
          r: 0.055,
        },
        {
          pts: [
            new THREE.Vector3(-1.15, -0.35, 0.06),
            new THREE.Vector3(-1.38, -0.92, 0.04),
            new THREE.Vector3(-1.58, -1.32, -0.02),
          ],
          r: 0.06,
        },
        // Left primary + branches
        {
          pts: [
            new THREE.Vector3(0, 0.28, 0),
            new THREE.Vector3(0.7, 0.05, 0.04),
            new THREE.Vector3(1.22, -0.35, 0.06),
          ],
          r: 0.11,
        },
        {
          pts: [
            new THREE.Vector3(0.75, 0.03, 0.04),
            new THREE.Vector3(1.25, 0.45, 0.05),
            new THREE.Vector3(1.52, 0.68, 0.02),
          ],
          r: 0.06,
        },
        {
          pts: [
            new THREE.Vector3(1.22, -0.35, 0.06),
            new THREE.Vector3(1.48, -0.92, 0.04),
            new THREE.Vector3(1.66, -1.28, -0.02),
          ],
          r: 0.058,
        },
      ];

      branchDefs.forEach((b, idx) => {
        const curve = new THREE.CatmullRomCurve3(b.pts);
        if (idx === 0 || idx === 4) {
          airwayPaths.push(
            new THREE.CatmullRomCurve3([
              new THREE.Vector3(0, 2.35, 0),
              new THREE.Vector3(0, 1.2, 0.02),
              new THREE.Vector3(0, 0.28, 0),
              ...b.pts.slice(1),
            ])
          );
        }
        const mesh = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 20, b.r, 14, false),
          bronchiMat.clone()
        );
        bronchiGroup.add(mesh);
      });
      stageGroup.add(bronchiGroup);
      registerSelectable('bronchi', bronchiGroup);

      // 4. LEFT & RIGHT LUNGS (Composite Lobed Pleura)
      const lungsContainer = new THREE.Group();
      const createPleuraMat = (hex: number) => {
        const mat = new THREE.MeshPhysicalMaterial({
          color: hex,
          roughness: 0.22,
          metalness: 0.04,
          clearcoat: 0.9,
          clearcoatRoughness: 0.16,
          transmission: isSoftwareGl ? 0 : 0.48,
          transparent: true,
          opacity: isSoftwareGl ? 0.36 : 0.46,
          depthWrite: false,
        });
        pleuraMaterials.push(mat);
        return mat;
      };

      const buildLobe = (rx: number, ry: number, rz: number, colorHex: number) => {
        const geo = new THREE.SphereGeometry(1, 28, 24);
        geo.scale(rx, ry, rz);
        const mesh = new THREE.Mesh(geo, createPleuraMat(colorHex));
        mesh.renderOrder = 2;
        return mesh;
      };

      // Right Lung (viewer's left, 3 distinct lobes)
      rightLungGroup = new THREE.Group();
      rightLungGroup.position.set(-1.35, -0.35, 0);
      const rSup = buildLobe(0.72, 0.78, 0.68, 0xf472b6);
      rSup.position.set(0.08, 0.72, 0);
      const rMid = buildLobe(0.84, 0.56, 0.76, 0xfb7185);
      rMid.position.set(-0.04, 0.02, 0.06);
      const rInf = buildLobe(0.92, 0.68, 0.82, 0xf43f5e);
      rInf.position.set(-0.1, -0.78, -0.04);
      rightLungGroup.add(rSup, rMid, rInf);

      // Left Lung (viewer's right, 2 lobes + cardiac notch space)
      leftLungGroup = new THREE.Group();
      leftLungGroup.position.set(1.38, -0.35, 0);
      const lSup = buildLobe(0.76, 0.88, 0.72, 0xf472b6);
      lSup.position.set(-0.04, 0.62, 0);
      const lInf = buildLobe(0.86, 0.78, 0.78, 0xf43f5e);
      lInf.position.set(0.12, -0.66, -0.02);
      leftLungGroup.add(lSup, lInf);

      lungsContainer.add(rightLungGroup, leftLungGroup);
      const lungLabel = createLabelSprite('Lungs (Right 3L / Left 2L)', '#F472B6');
      lungLabel.position.set(1.9, 1.35, 0.35);
      lungsContainer.add(lungLabel);
      stageGroup.add(lungsContainer);
      registerSelectable('lungs', lungsContainer);

      // 5. ALVEOLI CLUSTERS (Inside Both Lungs)
      alveoliGroup = new THREE.Group();
      const alveoliPositions = [
        [-1.32, 0.55, 0.08],
        [-1.58, 0.2, 0.12],
        [-1.18, -0.32, 0.1],
        [-1.62, -0.75, 0.06],
        [-1.42, -1.2, 0.04],
        [1.36, 0.58, 0.08],
        [1.56, 0.15, 0.1],
        [1.26, -0.35, 0.08],
        [1.64, -0.82, 0.04],
        [1.48, -1.18, 0.04],
      ];
      alveoliPositions.forEach(([ax, ay, az], idx) => {
        const cluster = new THREE.Group();
        cluster.position.set(ax, ay, az);
        const core = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 16, 14),
          new THREE.MeshStandardMaterial({
            color: idx % 2 === 0 ? 0xfbbf24 : 0x38bdf8,
            emissive: idx % 2 === 0 ? 0x78350f : 0x0c4a6e,
            emissiveIntensity: 0.7,
            roughness: 0.3,
          })
        );
        cluster.add(core);
        for (let s = 0; s < 3; s++) {
          const ang = (s / 3) * Math.PI * 2;
          const sac = new THREE.Mesh(
            new THREE.SphereGeometry(0.085, 12, 10),
            new THREE.MeshStandardMaterial({
              color: 0xfde68a,
              roughness: 0.35,
              metalness: 0.05,
            })
          );
          sac.position.set(Math.cos(ang) * 0.13, Math.sin(ang) * 0.11, 0.05);
          cluster.add(sac);
        }
        alveoliGroup!.add(cluster);
      });
      const alveoliLabel = createLabelSprite('Alveoli (O₂ ↔ CO₂ Exchange)', '#FBBF24');
      alveoliLabel.position.set(2.05, -0.85, 0.5);
      alveoliGroup.add(alveoliLabel);
      stageGroup.add(alveoliGroup);
      registerSelectable('alveoli', alveoliGroup);

      // 6. DIAPHRAGM MUSCLE DOME
      diaphragmGroup = new THREE.Group();
      diaphragmGroup.position.set(0, -2.25, 0);
      const diaphPoints = [
        new THREE.Vector2(0, 0.55),
        new THREE.Vector2(0.85, 0.45),
        new THREE.Vector2(1.75, 0.2),
        new THREE.Vector2(2.35, -0.18),
        new THREE.Vector2(2.42, -0.32),
        new THREE.Vector2(2.15, -0.35),
        new THREE.Vector2(1.5, 0.04),
        new THREE.Vector2(0, 0.36),
      ];
      const diaphMesh = new THREE.Mesh(
        new THREE.LatheGeometry(diaphPoints, 36),
        new THREE.MeshStandardMaterial({
          color: 0xa78bfa,
          roughness: 0.48,
          metalness: 0.12,
        })
      );
      diaphMesh.scale.set(1, 1, 0.56);
      const diaphTendon = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 20, 12),
        new THREE.MeshStandardMaterial({ color: 0xddd6fe, roughness: 0.25, metalness: 0.2 })
      );
      diaphTendon.scale.set(1.2, 0.28, 0.65);
      diaphTendon.position.set(0, 0.43, 0);
      diaphragmGroup.add(diaphMesh, diaphTendon);

      const diaphLabel = createLabelSprite('Diaphragm Muscle', '#A78BFA');
      diaphLabel.position.set(0, -0.78, 0.55);
      diaphragmGroup.add(diaphLabel);
      stageGroup.add(diaphragmGroup);
      registerSelectable('diaphragm', diaphragmGroup);

      // 7. AIRFLOW O₂/CO₂ PARTICLES (InstancedMesh)
      const pCount = 24;
      airwayParticles = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.055, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        }),
        pCount
      );
      airwayParticles.frustumCulled = false;
      stageGroup.add(airwayParticles);
    } else {
      // MY REPOSITORY 3D ARCHITECTURE SCENE
      const repoCoords: Record<
        Exclude<RepoNodeId, 'overview_repo'>,
        { pos: [number, number, number]; color: number; hex: string; title: string }
      > = {
        client_shell: { pos: [0, 2.1, 0], color: 0x38bdf8, hex: '#38BDF8', title: 'src/App.tsx (Core Shell)' },
        ai_coaching: { pos: [-3.1, 1.5, 0.8], color: 0x818cf8, hex: '#818CF8', title: 'AI Mentor & Flashcards' },
        progress_achievements: { pos: [-1.7, 1.55, -1.7], color: 0x34d399, hex: '#34D399', title: 'Progress & Achievements' },
        teach_licences: { pos: [3.1, 1.5, 0.8], color: 0xfbbf24, hex: '#FBBF24', title: 'Teach & Mallik Licences' },
        creative_3d: { pos: [1.7, 1.55, -1.7], color: 0xf472b6, hex: '#F472B6', title: '3D, Maps, Arena & Media' },
        express_gemini: { pos: [0, -0.15, 0.3], color: 0xa78bfa, hex: '#A78BFA', title: 'server.ts (Express + Gemini)' },
        firebase_rules: { pos: [0, -2.05, 0], color: 0xfb7185, hex: '#FB7185', title: 'Firestore + Security Rules' },
      };

      const nodeIds = Object.keys(repoCoords) as Array<Exclude<RepoNodeId, 'overview_repo'>>;
      nodeIds.forEach((id, idx) => {
        const cfg = repoCoords[id];
        const nodeGroup = new THREE.Group();
        nodeGroup.position.set(...cfg.pos);

        // Composite 3-part module: core polyhedron + machined collar + orbital accent ring
        const coreGeo =
          id === 'express_gemini'
            ? new THREE.OctahedronGeometry(0.68, 0)
            : id === 'firebase_rules'
            ? new THREE.CylinderGeometry(0.75, 0.88, 0.68, 8)
            : new THREE.DodecahedronGeometry(0.5, 0);
        const coreMat = new THREE.MeshStandardMaterial({
          color: cfg.color,
          roughness: 0.25,
          metalness: 0.42,
        });
        const coreMesh = new THREE.Mesh(coreGeo, coreMat);

        const collar = new THREE.Mesh(
          new THREE.TorusGeometry(id === 'express_gemini' ? 0.92 : 0.72, 0.045, 12, 32),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.85 })
        );
        collar.rotation.x = Math.PI / 2.4;

        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(id === 'express_gemini' ? 1.12 : 0.88, 0.02, 8, 36),
          new THREE.MeshStandardMaterial({
            color: cfg.color,
            emissive: cfg.color,
            emissiveIntensity: 0.45,
            roughness: 0.4,
          })
        );
        halo.rotation.y = Math.PI / 4;

        const label = createLabelSprite(cfg.title, cfg.hex);
        label.position.set(0, 1.05, 0);

        nodeGroup.add(coreMesh, collar, halo, label);
        stageGroup.add(nodeGroup);
        registerSelectable(id, nodeGroup);
        repoFloatingNodes.push({
          group: nodeGroup,
          baseY: cfg.pos[1],
          phase: idx * 0.9,
        });
      });

      // Connecting 3D Dataflow Tubes
      const edges: Array<[Exclude<RepoNodeId, 'overview_repo'>, Exclude<RepoNodeId, 'overview_repo'>]> = [
        ['client_shell', 'ai_coaching'],
        ['client_shell', 'progress_achievements'],
        ['client_shell', 'teach_licences'],
        ['client_shell', 'creative_3d'],
        ['client_shell', 'express_gemini'],
        ['ai_coaching', 'express_gemini'],
        ['creative_3d', 'express_gemini'],
        ['express_gemini', 'firebase_rules'],
        ['progress_achievements', 'firebase_rules'],
        ['teach_licences', 'firebase_rules'],
      ];

      const pipeMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        transparent: true,
        opacity: 0.65,
      });

      edges.forEach(([a, b]) => {
        const pA = new THREE.Vector3(...repoCoords[a].pos);
        const pB = new THREE.Vector3(...repoCoords[b].pos);
        const mid = pA.clone().add(pB).multiplyScalar(0.5);
        mid.z += 0.35;
        const curve = new THREE.CatmullRomCurve3([pA, mid, pB]);
        repoCurves.push(curve);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 18, 0.032, 8, false),
          pipeMat
        );
        stageGroup.add(tube);
      });

      repoPackets = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.075, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x00d4ff,
          emissiveIntensity: 0.95,
          roughness: 0.15,
        }),
        repoCurves.length * 2
      );
      repoPackets.frustumCulled = false;
      stageGroup.add(repoPackets);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Raycasting selection handler
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const handlePointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const handlePointerUp = (e: PointerEvent) => {
      const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (moved > 8) return; // drag orbit, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const partId = hits[0].object.userData.partId as string | undefined;
        if (partId) {
          if (mode === 'respiratory') {
            setSelectedRespId(partId as ExplorerPartId);
          } else {
            setSelectedRepoId(partId as RepoNodeId);
          }
          setDockCollapsed(false);
          cameraMoveActiveRef.current = true;
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop (Clock + Software-WebGL afterDraw pacing)
    const clock = new THREE.Clock();
    let frameId = 0;
    let breathTime = 0;
    let lastPhaseWasInhale = true;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.getElapsedTime();

      // Highlight selected part smoothly
      const activeId = selectedIdRef.current;
      selectableGroups.forEach((_grp, id) => {
        const mats = highlightMaterials.get(id) || [];
        const isSel = id === activeId;
        for (const m of mats) {
          m.emissiveIntensity = THREE.MathUtils.damp(
            m.emissiveIntensity || 0,
            isSel ? 0.55 : 0.08,
            6,
            delta
          );
          if (isSel && m.emissive.getHex() === 0x000000) {
            m.emissive.setHex(0x0284c7);
          }
        }
      });

      // Smooth focus target transition
      if (cameraMoveActiveRef.current && !userInteractingRef.current) {
        const targetGrp = selectableGroups.get(activeId);
        if (targetGrp) {
          targetGrp.getWorldPosition(_targetFocus);
        } else {
          _targetFocus.set(0, -0.2, 0);
        }
        controls.target.lerp(_targetFocus, 1 - Math.exp(-5 * delta));
        if (controls.target.distanceTo(_targetFocus) < 0.02) {
          cameraMoveActiveRef.current = false;
        }
      }

      if (mode === 'respiratory') {
        // Pleura X-Ray transparency smoothing
        const targetOpacity = xrayPleuraRef.current ? 0.16 : isSoftwareGl ? 0.36 : 0.46;
        for (const pMat of pleuraMaterials) {
          pMat.opacity = THREE.MathUtils.damp(pMat.opacity, targetOpacity, 6, delta);
        }

        // Breathing cycle kinematics
        if (breathingPlayingRef.current) {
          const omega = exerciseRateRef.current ? 2.4 : 1.35;
          breathTime += delta * omega;
        }
        const rawWave = (Math.sin(breathTime) + 1) * 0.5; // 0 (exhaled) -> 1 (inhaled)
        const inhalingNow = Math.cos(breathTime) >= 0;
        if (inhalingNow !== lastPhaseWasInhale) {
          lastPhaseWasInhale = inhalingNow;
          setBreathPhaseLabel(inhalingNow ? 'Inhaling (O₂ In)' : 'Exhaling (CO₂ Out)');
        }

        const lungScaleXZ = 0.94 + rawWave * 0.14;
        const lungScaleY = 0.95 + rawWave * 0.11;
        if (rightLungGroup) rightLungGroup.scale.set(lungScaleXZ, lungScaleY, lungScaleXZ);
        if (leftLungGroup) leftLungGroup.scale.set(lungScaleXZ, lungScaleY, lungScaleXZ);
        if (alveoliGroup) {
          const alvScale = 0.96 + rawWave * 0.09;
          alveoliGroup.scale.set(alvScale, alvScale, alvScale);
        }
        if (diaphragmGroup) {
          // Diaphragm contracts downward & flattens on inhalation
          diaphragmGroup.position.y = -2.18 - rawWave * 0.34;
          diaphragmGroup.scale.y = 1.05 - rawWave * 0.24;
        }

        // Airflow O2/CO2 particles traveling along trachea -> bronchi
        if (airwayParticles && airwayPaths.length >= 2) {
          const count = airwayParticles.count;
          for (let i = 0; i < count; i++) {
            const path = airwayPaths[i % airwayPaths.length];
            const progress = ((elapsed * (inhalingNow ? 0.45 : -0.45) + i / count) % 1 + 1) % 1;
            path.getPointAt(progress, _vecA);
            _dummy.position.copy(_vecA);
            const s = 0.75 + 0.35 * Math.sin(elapsed * 4 + i);
            _dummy.scale.setScalar(s);
            _dummy.updateMatrix();
            airwayParticles.setMatrixAt(i, _dummy.matrix);
          }
          airwayParticles.instanceMatrix.needsUpdate = true;
        }
      } else {
        // Repository nodes gentle orbital bob + packet flow
        for (const item of repoFloatingNodes) {
          item.group.position.y = item.baseY + Math.sin(elapsed * 1.4 + item.phase) * 0.1;
          item.group.children[0].rotation.y += delta * 0.45;
          item.group.children[2].rotation.z += delta * 0.35;
        }

        if (repoPackets && repoCurves.length > 0) {
          const total = repoPackets.count;
          for (let i = 0; i < total; i++) {
            const curve = repoCurves[i % repoCurves.length];
            const t = (elapsed * 0.35 + i * 0.27) % 1;
            curve.getPointAt(t, _vecB);
            _dummy.position.copy(_vecB);
            _dummy.scale.setScalar(0.85);
            _dummy.updateMatrix();
            repoPackets.setMatrixAt(i, _dummy.matrix);
          }
          repoPackets.instanceMatrix.needsUpdate = true;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    // Store reset camera helper on ref via focusResetTriggerRef poll or expose inside effect
    const resetCameraCheck = () => {
      camera.position.set(0, mode === 'respiratory' ? 0.5 : 2.1, mode === 'respiratory' ? 8.8 : 10.6);
      controls.target.set(0, -0.2, 0);
      controls.update();
    };
    (container as any).__reset3DCamera = resetCameraCheck;

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      controls.dispose();
      disposeObject3D(scene);
      shadowTex.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [mode]);

  const activeRespInfo = useMemo(
    () =>
      RESPIRATORY_PARTS.find((p) => p.id === selectedRespId) || RESPIRATORY_PARTS[0],
    [selectedRespId]
  );

  const activeRepoInfo = useMemo(
    () => REPO_NODES.find((n) => n.id === selectedRepoId) || REPO_NODES[0],
    [selectedRepoId]
  );

  const handleResetView = () => {
    focusResetTriggerRef.current += 1;
    if (mode === 'respiratory') setSelectedRespId('overview_respiratory');
    else setSelectedRepoId('overview_repo');
    const el = mountRef.current as (HTMLDivElement & { __reset3DCamera?: () => void }) | null;
    el?.__reset3DCamera?.();
  };

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Top-Left Subtle Status Badge (Solid/Translucent RGBA, NO backdrop-filter, NO pulsing dots) */}
      <div
        className="fixed top-20 sm:top-20 left-4 z-20 px-3.5 py-2 rounded-2xl border border-slate-700/80 text-xs pointer-events-none hidden sm:block"
        style={{ backgroundColor: 'rgba(8, 13, 28, 0.88)' }}
      >
        <p className="font-bold text-white">
          {mode === 'respiratory' ? '3D Human Respiratory System' : '3D Repository Architecture'}
        </p>
        <p className="text-[11px] text-cyan-300">
          {mode === 'respiratory'
            ? `Drag to orbit • Scroll to zoom • Click any organ • ${breathPhaseLabel}`
            : 'Drag to orbit • Scroll to zoom • Click any code module node'}
        </p>
      </div>

      {/* Collapsible Bottom Dock (Zero Viewport Occlusion, NO backdrop-filter) */}
      <div
        className="fixed left-1/2 -translate-x-1/2 z-30 transition-transform duration-300"
        style={{
          bottom: '16px',
          width: 'min(920px, 95vw)',
          transform: dockCollapsed ? 'translate(-50%, calc(100% - 36px))' : 'translate(-50%, 0)',
        }}
      >
        {/* Dock Toggle Handle */}
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-4 py-1.5 rounded-t-xl border border-cyan-400/45 text-[11px] font-bold text-cyan-200 hover:text-white transition"
            style={{ backgroundColor: 'rgba(9, 15, 32, 0.94)' }}
          >
            {dockCollapsed ? '▴ Show Full Explanation & Controls' : '▾ Hide Explanation (View Full 3D)'}
          </button>
        </div>

        <div
          className="rounded-3xl border border-cyan-500/35 p-4 sm:p-5 space-y-3 shadow-2xl max-h-[46vh] overflow-y-auto"
          style={{ backgroundColor: 'rgba(8, 13, 28, 0.94)' }}
        >
          {/* Controls & Part Selector Row */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="flex flex-wrap gap-1.5">
              {mode === 'respiratory'
                ? RESPIRATORY_PARTS.map((part) => (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => {
                        setSelectedRespId(part.id);
                        cameraMoveActiveRef.current = true;
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                        selectedRespId === part.id
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                      }`}
                    >
                      {part.id === 'overview_respiratory'
                        ? 'Full System'
                        : part.title.split(' (')[0].split(',')[0]}
                    </button>
                  ))
                : REPO_NODES.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        setSelectedRepoId(node.id);
                        cameraMoveActiveRef.current = true;
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                        selectedRepoId === node.id
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                      }`}
                    >
                      {node.id === 'overview_repo' ? 'Full Repo' : node.title.split(' &')[0]}
                    </button>
                  ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {mode === 'respiratory' && (
                <>
                  <button
                    type="button"
                    onClick={() => setBreathingPlaying((p) => !p)}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold"
                  >
                    {breathingPlaying ? 'Pause Breath' : 'Play Breath'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setExerciseRate((r) => !r)}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                      exerciseRate
                        ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {exerciseRate ? 'Exercise Rate' : 'Rest Rate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setXrayPleura((x) => !x)}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold ${
                      xrayPleura
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-300'
                    }`}
                  >
                    {xrayPleura ? 'X-Ray On' : 'X-Ray Off'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleResetView}
                className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:text-white text-[11px] font-bold"
              >
                Reset Camera
              </button>
            </div>
          </div>

          {/* Full Explanation Content */}
          {mode === 'respiratory' ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white">
                    {activeRespInfo.title}
                  </h3>
                  <p className="text-[11px] text-cyan-300 font-semibold">
                    {activeRespInfo.subtitle}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeRespInfo.keyFacts.map((fact) => (
                    <span
                      key={fact.label}
                      className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-[11px] text-slate-200"
                    >
                      <strong className="text-cyan-300">{fact.label}:</strong> {fact.value}
                    </span>
                  ))}
                </div>
              </div>

              <p className="text-slate-200 font-medium leading-relaxed">
                {activeRespInfo.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {activeRespInfo.fullExplanation.map((para, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] sm:text-xs text-slate-300 leading-relaxed"
                  >
                    {para}
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white">
                    {activeRepoInfo.title}
                  </h3>
                  <p className="text-[11px] text-cyan-300 font-mono">{activeRepoInfo.path}</p>
                </div>
                <span className="px-3 py-1 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-bold text-amber-200 self-start sm:self-center">
                  Layer: {activeRepoInfo.tier}
                </span>
              </div>

              <p className="text-slate-200 font-medium leading-relaxed">
                {activeRepoInfo.summary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {activeRepoInfo.fullExplanation.map((para, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] sm:text-xs text-slate-300 leading-relaxed"
                  >
                    {para}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] text-slate-400">
                <span className="font-semibold text-slate-300">Connected Files / Paths:</span>
                {activeRepoInfo.connections.map((conn) => (
                  <span
                    key={conn}
                    className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-800 font-mono text-cyan-300"
                  >
                    {conn}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
