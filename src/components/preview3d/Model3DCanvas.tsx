"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export interface LoadedModelInfo {
  clips: Array<{ name: string; duration: number }>;
  meshCount: number;
  triangleCount: number;
  boneCount: number;
  boundingHeight: number;
}

export interface Model3DCanvasProps {
  modelUrl: string;
  activeClip: string | null;
  playbackNonce: number;
  sequence: string[] | null;
  loopMode: "repeat" | "once";
  speed: number;
  paused: boolean;
  scrubTime: number | null;
  showGrid: boolean;
  showSkeleton: boolean;
  wireframe: boolean;
  resetCameraNonce: number;
  onLoaded: (info: LoadedModelInfo) => void;
  onError: (message: string) => void;
  onTimeUpdate: (time: number, duration: number, currentClip: string) => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(0, 1.45, 3.6);
const DEFAULT_CAMERA_TARGET = new THREE.Vector3(0, 0.9, 0);

function disposeMaterial(mat: THREE.Material): void {
  for (const value of Object.values(mat)) {
    if (value instanceof THREE.Texture) {
      value.dispose();
    }
  }
  mat.dispose();
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) disposeMaterial(m);
      } else if (obj.material) {
        disposeMaterial(obj.material);
      }
    }
  });
}

export function Model3DCanvas({
  modelUrl,
  activeClip,
  playbackNonce,
  sequence,
  loopMode,
  speed,
  paused,
  scrubTime,
  showGrid,
  showSkeleton,
  wireframe,
  resetCameraNonce,
  onLoaded,
  onError,
  onTimeUpdate,
}: Model3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const callbacksRef = useRef({ onLoaded, onError, onTimeUpdate });
  callbacksRef.current = { onLoaded, onError, onTimeUpdate };

  const stateRef = useRef({
    speed,
    paused,
    loopMode,
    showGrid,
    showSkeleton,
    wireframe,
  });
  stateRef.current = {
    speed,
    paused,
    loopMode,
    showGrid,
    showSkeleton,
    wireframe,
  };

  const sceneRef = useRef<{
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    grid: THREE.GridHelper;
    skeletonHelper: THREE.SkeletonHelper | null;
    modelRoot: THREE.Object3D | null;
    mixer: THREE.AnimationMixer | null;
    actions: Map<string, THREE.AnimationAction>;
    currentAction: THREE.AnimationAction | null;
    currentClipName: string;
    sequenceQueue: string[];
    sequenceIndex: number;
    playClip: (name: string, fadeSec?: number, forceOnce?: boolean) => void;
    applyWireframe: (enabled: boolean) => void;
  } | null>(null);

  // Inisialisasi WebGLRenderer, scene, kamera, lampu, & muat GLB
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090d1c);
    scene.fog = new THREE.Fog(0x090d1c, 7, 18);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.copy(DEFAULT_CAMERA_POS);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.replaceChildren(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(DEFAULT_CAMERA_TARGET);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.2;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    // Lighting 3 titik RPG malam
    const hemiLight = new THREE.HemisphereLight(0xc7d2fe, 0x1e1b4b, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.2);
    keyLight.position.set(2.8, 5.2, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 16;
    keyLight.shadow.camera.left = -2.5;
    keyLight.shadow.camera.right = 2.5;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -1;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe11d48, 1.15);
    rimLight.position.set(-2.6, 2.8, -3.2);
    scene.add(rimLight);

    // Panggung melingkar gelap + grid opsional
    const stageGeo = new THREE.CircleGeometry(3.2, 64);
    const stageMat = new THREE.MeshStandardMaterial({
      color: 0x11172d,
      roughness: 0.88,
      metalness: 0.12,
    });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.rotation.x = -Math.PI / 2;
    stage.receiveShadow = true;
    scene.add(stage);

    const ringGeo = new THREE.RingGeometry(1.78, 1.84, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.004;
    scene.add(ring);

    const grid = new THREE.GridHelper(10, 20, 0x334155, 0x1e293b);
    grid.position.y = 0.002;
    grid.visible = stateRef.current.showGrid;
    scene.add(grid);

    const ctx: NonNullable<typeof sceneRef.current> = {
      camera,
      controls,
      grid,
      skeletonHelper: null,
      modelRoot: null,
      mixer: null,
      actions: new Map(),
      currentAction: null,
      currentClipName: "",
      sequenceQueue: [],
      sequenceIndex: 0,
      playClip(name: string, fadeSec = 0.2, forceOnce = false) {
        const next = ctx.actions.get(name);
        if (!next) return;

        const useOnce = forceOnce || stateRef.current.loopMode === "once";
        next.reset();
        next.setLoop(
          useOnce ? THREE.LoopOnce : THREE.LoopRepeat,
          useOnce ? 1 : Infinity,
        );
        next.clampWhenFinished = useOnce;
        next.enabled = true;
        next.setEffectiveWeight(1);
        next.setEffectiveTimeScale(stateRef.current.speed);

        if (ctx.currentAction && ctx.currentAction !== next) {
          next.play();
          ctx.currentAction.crossFadeTo(next, fadeSec, false);
        } else {
          next.play();
        }
        ctx.currentAction = next;
        ctx.currentClipName = name;
      },
      applyWireframe(enabled: boolean) {
        if (!ctx.modelRoot) return;
        ctx.modelRoot.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const mats = Array.isArray(obj.material)
            ? obj.material
            : [obj.material];
          for (const mat of mats) {
            if ("wireframe" in mat) {
              mat.wireframe = enabled;
            }
          }
        });
      },
    };
    sceneRef.current = ctx;

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      callbacksRef.current.onError(
        "Konteks WebGL terputus. Coba muat ulang halaman atau tutup tab berat lain.",
      );
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 1);
      const h = Math.max(Math.floor(entry.contentRect.height), 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    resizeObserver.observe(container);

    // Muat file GLB
    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (cancelled) {
          disposeObject3D(gltf.scene);
          return;
        }

        const root = gltf.scene;
        let meshCount = 0;
        let triangleCount = 0;
        const boneSet = new Set<THREE.Bone>();

        root.traverse((obj) => {
          if (obj instanceof THREE.Bone) {
            boneSet.add(obj);
          }
          if (obj instanceof THREE.Mesh) {
            meshCount += 1;
            obj.castShadow = true;
            obj.receiveShadow = true;
            const geo = obj.geometry;
            if (geo.index) {
              triangleCount += Math.round(geo.index.count / 3);
            } else if (geo.attributes.position) {
              triangleCount += Math.round(geo.attributes.position.count / 3);
            }
          }
        });

        // Posisikan kaki tepat di atas lantai Y = 0
        const box = new THREE.Box3().setFromObject(root);
        const boundingHeight = Number.isFinite(box.max.y - box.min.y)
          ? box.max.y - box.min.y
          : 1.7;
        if (Number.isFinite(box.min.y) && Math.abs(box.min.y) > 0.001) {
          root.position.y -= box.min.y;
        }

        scene.add(root);
        ctx.modelRoot = root;
        ctx.applyWireframe(stateRef.current.wireframe);

        if (boneSet.size > 0) {
          const skeletonHelper = new THREE.SkeletonHelper(root);
          skeletonHelper.visible = stateRef.current.showSkeleton;
          scene.add(skeletonHelper);
          ctx.skeletonHelper = skeletonHelper;
        }

        const mixer = new THREE.AnimationMixer(root);
        ctx.mixer = mixer;

        const clipsInfo = gltf.animations.map((clip) => {
          const action = mixer.clipAction(clip);
          ctx.actions.set(clip.name, action);
          return { name: clip.name, duration: clip.duration };
        });

        mixer.addEventListener("finished", (event) => {
          if (cancelled || event.action !== ctx.currentAction) return;
          if (
            ctx.sequenceQueue.length > 0 &&
            ctx.sequenceIndex + 1 < ctx.sequenceQueue.length
          ) {
            ctx.sequenceIndex += 1;
            const nextName = ctx.sequenceQueue[ctx.sequenceIndex];
            const isLast = ctx.sequenceIndex === ctx.sequenceQueue.length - 1;
            if (nextName) {
              // Klip terakhir sequence (mis. victory) ditahan; jika stance maka loop
              const forceOnce = isLast && nextName === "victory";
              ctx.playClip(nextName, 0.2, forceOnce);
            }
          }
        });

        // Target kamera otomatis di pertengahan tinggi karakter
        controls.target.set(0, Math.max(0.6, boundingHeight * 0.54), 0);
        controls.update();

        callbacksRef.current.onLoaded({
          clips: clipsInfo,
          meshCount,
          triangleCount,
          boneCount: boneSet.size,
          boundingHeight,
        });

        const firstClip = clipsInfo[0]?.name;
        if (firstClip) {
          const preferred = ctx.actions.has("fight_stance")
            ? "fight_stance"
            : firstClip;
          ctx.playClip(preferred, 0);
        }
      },
      undefined,
      (err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Berkas GLB gagal dimuat atau format tidak didukung browser.";
        callbacksRef.current.onError(msg);
      },
    );

    const clock = new THREE.Clock();
    let lastEmit = 0;

    const animate = () => {
      if (cancelled) return;
      rafId = requestAnimationFrame(animate);

      const delta = Math.min(clock.getDelta(), 0.1);
      if (ctx.mixer && !stateRef.current.paused) {
        ctx.mixer.update(delta);
      }
      controls.update();
      renderer.render(scene, camera);

      const now = performance.now();
      if (ctx.currentAction && now - lastEmit > 60) {
        lastEmit = now;
        const clip = ctx.currentAction.getClip();
        callbacksRef.current.onTimeUpdate(
          ctx.currentAction.time,
          clip.duration,
          ctx.currentClipName,
        );
      }
    };
    animate();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        handleContextLost,
      );
      if (ctx.mixer) {
        ctx.mixer.stopAllAction();
        ctx.mixer = null;
      }
      controls.dispose();
      if (ctx.skeletonHelper) {
        ctx.skeletonHelper.dispose();
        scene.remove(ctx.skeletonHelper);
        ctx.skeletonHelper = null;
      }
      if (ctx.modelRoot) {
        disposeObject3D(ctx.modelRoot);
        scene.remove(ctx.modelRoot);
        ctx.modelRoot = null;
      }
      disposeObject3D(stage);
      disposeObject3D(ring);
      grid.dispose();
      renderer.dispose();
      container.replaceChildren();
      sceneRef.current = null;
    };
  }, [modelUrl]);

  // Perubahan klip / skenario transisi FF-style
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx?.mixer || playbackNonce < 0) return;
    if (sequence && sequence.length > 0) {
      ctx.sequenceQueue = sequence;
      ctx.sequenceIndex = 0;
      const first = sequence[0];
      if (first) {
        ctx.playClip(first, 0.18, sequence.length > 1);
      }
      return;
    }
    if (activeClip && ctx.actions.has(activeClip)) {
      ctx.sequenceQueue = [];
      ctx.sequenceIndex = 0;
      ctx.playClip(activeClip, 0.2);
    }
  }, [activeClip, sequence, playbackNonce]);

  // Perubahan loop mode / speed / pause / toggle visual
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx?.currentAction) return;
    ctx.currentAction.setEffectiveTimeScale(speed);
  }, [speed]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx?.currentAction) return;
    const isOnce = loopMode === "once";
    ctx.currentAction.setLoop(
      isOnce ? THREE.LoopOnce : THREE.LoopRepeat,
      isOnce ? 1 : Infinity,
    );
    ctx.currentAction.clampWhenFinished = isOnce;
  }, [loopMode]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    ctx.grid.visible = showGrid;
    if (ctx.skeletonHelper) ctx.skeletonHelper.visible = showSkeleton;
    ctx.applyWireframe(wireframe);
  }, [showGrid, showSkeleton, wireframe]);

  // Timeline scrub manual
  useEffect(() => {
    const ctx = sceneRef.current;
    if (scrubTime === null || !ctx?.currentAction || !ctx.mixer) return;
    const dur = ctx.currentAction.getClip().duration;
    ctx.currentAction.time = Math.max(0, Math.min(dur, scrubTime));
    ctx.mixer.update(0);
  }, [scrubTime]);

  // Reset posisi kamera
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx || resetCameraNonce === 0) return;
    ctx.camera.position.copy(DEFAULT_CAMERA_POS);
    ctx.controls.target.copy(DEFAULT_CAMERA_TARGET);
    ctx.controls.update();
  }, [resetCameraNonce]);

  return (
    <div
      ref={containerRef}
      role="img"
      className="h-[460px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#090d1c] sm:h-[540px] lg:h-[600px]"
      aria-label="Viewport Preview Model 3D"
    />
  );
}
