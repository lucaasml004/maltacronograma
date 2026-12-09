"use client";
import {useEffect, useRef} from "react";
import type {Mesh, BufferGeometry, Material} from "three";

export default function MaltaScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stopped = false;
    let cleanup = () => {};
    void (async () => {
      try {
        const THREE = await import("three");
        if (stopped) return;
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const compact = host.clientWidth < 600;
        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, compact ? 1.25 : 1.75));
        renderer.setClearColor(0x000000, 0);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.35;
        renderer.shadowMap.enabled = !compact;
        renderer.shadowMap.type = THREE.PCFShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);
        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x170713, 0.025);
        const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
        camera.position.set(0, 1.05, 11.8);
        camera.lookAt(0, 0, 0);
        scene.add(new THREE.AmbientLight(0xffc7df, 0.65));
        const key = new THREE.SpotLight(0xffffff, 110, 30, Math.PI / 4, 0.7, 1.3);
        key.position.set(1, 6, 6);
        key.castShadow = !compact;
        key.shadow.mapSize.set(1024, 1024);
        scene.add(key);
        const red = new THREE.PointLight(0xff1649, 75, 18, 1.3);
        red.position.set(-5, 1.2, 4);
        scene.add(red);
        const rim = new THREE.PointLight(0xff75b4, 105, 20, 1.3);
        rim.position.set(4, 3, -2);
        scene.add(rim);
        const blue = new THREE.PointLight(0x8d7cff, 18, 16, 1.3);
        blue.position.set(3, -1, 5);
        scene.add(blue);
        const model = new THREE.Group();
        scene.add(model);
        const p = (x: number, y: number): [number, number] => [(x - 540) / 150, (540 - y) / 150];
        const shape = new THREE.Shape();
        shape.moveTo(...p(83, 776));
        shape.bezierCurveTo(...p(159, 430), ...p(418, 304), ...p(578, 304));
        shape.lineTo(...p(661, 304));
        shape.lineTo(...p(645, 400));
        shape.bezierCurveTo(...p(734, 336), ...p(831, 304), ...p(908, 304));
        shape.lineTo(...p(997, 304));
        shape.lineTo(...p(911, 776));
        shape.lineTo(...p(758, 776));
        shape.lineTo(...p(817, 479));
        shape.bezierCurveTo(...p(693, 534), ...p(622, 647), ...p(586, 776));
        shape.lineTo(...p(417, 776));
        shape.lineTo(...p(479, 479));
        shape.bezierCurveTo(...p(353, 534), ...p(284, 646), ...p(245, 776));
        shape.closePath();
        const geometry = new THREE.ExtrudeGeometry(shape, {
          depth: 0.42,
          bevelEnabled: true,
          bevelSegments: 5,
          steps: 1,
          bevelSize: 0.045,
          bevelThickness: 0.045,
          curveSegments: 32,
        });
        geometry.center();
        const face = new THREE.MeshPhysicalMaterial({
          color: 0xfff4fb,
          metalness: 0.48,
          roughness: 0.2,
          clearcoat: 1,
          clearcoatRoughness: 0.12,
        });
        const edge = new THREE.MeshStandardMaterial({
          color: 0xd3134b,
          metalness: 0.82,
          roughness: 0.23,
          emissive: 0x5b0828,
          emissiveIntensity: 0.3,
        });
        const logo = new THREE.Mesh(geometry, [face, edge]);
        logo.castShadow = true;
        logo.rotation.set(0.08, -0.28, -0.04);
        model.add(logo);
        const outline = new THREE.LineSegments(
          new THREE.EdgesGeometry(geometry, 38),
          new THREE.LineBasicMaterial({color: 0xffa4cd, transparent: true, opacity: 0.22}),
        );
        logo.add(outline);
        const ringGroup = new THREE.Group();
        scene.add(ringGroup);
        ringGroup.position.z = -0.65;
        const rings: Mesh[] = [];
        for (let i = 0; i < 3; i++) {
          const radius = 3.65 + i * 0.23;
          const material = new THREE.MeshBasicMaterial({
            color: i === 1 ? 0xff79be : 0xff1a52,
            transparent: true,
            opacity: i === 1 ? 0.4 : 0.7,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          });
          const ring = new THREE.Mesh(
            new THREE.TorusGeometry(radius, i === 1 ? 0.009 : 0.015, 8, 180),
            material,
          );
          ring.rotation.set(0.5 + i * 0.32, 0.4 + i * 0.44, -0.45 + i * 0.35);
          rings.push(ring);
          ringGroup.add(ring);
        }
        const stage = new THREE.Mesh(
          new THREE.CylinderGeometry(3.35, 3.55, 0.09, 100),
          new THREE.MeshStandardMaterial({color: 0x170b16, metalness: 0.85, roughness: 0.29}),
        );
        stage.position.y = -2.25;
        stage.receiveShadow = true;
        scene.add(stage);
        const stageRing = new THREE.Mesh(
          new THREE.TorusGeometry(3.35, 0.014, 8, 160),
          new THREE.MeshBasicMaterial({color: 0xff245e, transparent: true, opacity: 0.65}),
        );
        stageRing.rotation.x = Math.PI / 2;
        stageRing.position.y = -2.2;
        scene.add(stageRing);
        const positions = new Float32Array(180 * 3);
        for (let i = 0; i < positions.length; i += 3) {
          positions[i] = (Math.random() - 0.5) * 15;
          positions[i + 1] = (Math.random() - 0.5) * 8;
          positions[i + 2] = (Math.random() - 0.5) * 9 - 2;
        }
        const dustGeo = new THREE.BufferGeometry();
        dustGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const dust = new THREE.Points(
          dustGeo,
          new THREE.PointsMaterial({
            color: 0xff97c1,
            size: 0.019,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
        );
        scene.add(dust);
        let composer: import("three/addons/postprocessing/EffectComposer.js").EffectComposer | undefined;
        let bloom: import("three/addons/postprocessing/UnrealBloomPass.js").UnrealBloomPass | undefined;
        if (!compact) {
          try {
            const [{EffectComposer}, {RenderPass}, {UnrealBloomPass}, {OutputPass}] = await Promise.all([
              import("three/addons/postprocessing/EffectComposer.js"),
              import("three/addons/postprocessing/RenderPass.js"),
              import("three/addons/postprocessing/UnrealBloomPass.js"),
              import("three/addons/postprocessing/OutputPass.js"),
            ]);
            if (!stopped) {
              composer = new EffectComposer(renderer);
              composer.addPass(new RenderPass(scene, camera));
              bloom = new UnrealBloomPass(
                new THREE.Vector2(host.clientWidth, host.clientHeight),
                0.32,
                0.42,
                0.9,
              );
              composer.addPass(bloom);
              composer.addPass(new OutputPass());
            }
          } catch {
            /* Standard renderer remains available. */
          }
        }
        const pointer = {x: 0, y: 0},
          smooth = {x: 0, y: 0};
        let visible = true;
        const render = () => {
          if (composer) composer.render();
          else renderer.render(scene, camera);
        };
        const resize = () => {
          const w = host.clientWidth,
            h = host.clientHeight;
          if (!w || !h) return;
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          composer?.setSize(w, h);
          render();
        };
        const move = (e: PointerEvent) => {
          if (reduced) return;
          const rect = host.getBoundingClientRect();
          pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
          pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        };
        const leave = () => {
          pointer.x = 0;
          pointer.y = 0;
        };
        const observer = new ResizeObserver(resize);
        observer.observe(host);
        const intersection = new IntersectionObserver(
          (items) => {
            visible = items[0]?.isIntersecting ?? true;
          },
          {threshold: 0.05},
        );
        intersection.observe(host);
        host.addEventListener("pointermove", move);
        host.addEventListener("pointerleave", leave);
        const lost = (event: Event) => {
          event.preventDefault();
          host.closest(".brand-hero")?.classList.remove("scene-ready");
          renderer.setAnimationLoop(null);
        };
        renderer.domElement.addEventListener("webglcontextlost", lost);
        resize();
        const started = performance.now();
        const animate = (now: number) => {
          if (!visible || document.hidden) return;
          const t = (now - started) * 0.001;
          smooth.x += (pointer.x - smooth.x) * 0.04;
          smooth.y += (pointer.y - smooth.y) * 0.04;
          model.rotation.y = -0.12 + Math.sin(t * 0.3) * 0.08 + smooth.x * 0.22;
          model.rotation.x = smooth.y * 0.1;
          model.position.y = 0.2 + Math.sin(t * 0.9) * 0.1;
          ringGroup.rotation.z = t * 0.035;
          rings[1].rotation.y = 0.8 + Math.sin(t * 0.2) * 0.12;
          dust.rotation.y = t * 0.018;
          camera.position.x = smooth.x * 0.2;
          camera.lookAt(0, 0, 0);
          render();
        };
        if (!reduced) renderer.setAnimationLoop(animate);
        else render();
        if (!stopped) host.closest(".brand-hero")?.classList.add("scene-ready");
        cleanup = () => {
          renderer.setAnimationLoop(null);
          observer.disconnect();
          intersection.disconnect();
          host.removeEventListener("pointermove", move);
          host.removeEventListener("pointerleave", leave);
          renderer.domElement.removeEventListener("webglcontextlost", lost);
          host.closest(".brand-hero")?.classList.remove("scene-ready");
          const geometries = new Set<BufferGeometry>(),
            materials = new Set<Material>();
          scene.traverse((object) => {
            const mesh = object as Mesh;
            if (mesh.geometry) geometries.add(mesh.geometry);
            if (mesh.material) {
              for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
                materials.add(m);
            }
          });
          geometries.forEach((g) => g.dispose());
          materials.forEach((m) => m.dispose());
          bloom?.dispose();
          composer?.dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
        if (stopped) cleanup();
      } catch {
        host.closest(".brand-hero")?.classList.remove("scene-ready");
      }
    })();
    return () => {
      stopped = true;
      cleanup();
    };
  }, []);
  return <div ref={hostRef} className="hero-three" aria-hidden="true" />;
}
