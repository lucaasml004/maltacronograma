"use client";
import {useEffect, useRef, type RefObject} from "react";
import type {BufferGeometry, Material, Mesh, WebGLRenderTarget} from "three";
import {getMaltaPose, maltaWorlds, type MaltaArea, type MaltaMotion} from "../lib/malta-motion";

export default function MaltaWorld({area, motion}: {area: MaltaArea; motion: RefObject<MaltaMotion>}) {
  const hostRef = useRef<HTMLDivElement>(null),
    areaRef = useRef(area);
  useEffect(() => {
    areaRef.current = area;
  }, [area]);
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const root = host.closest<HTMLElement>(".immersive-intro")!;
    let disposed = false,
      cleaned = false;
    let teardown = () => {};
    void (async () => {
      try {
        const THREE = await import("three");
        if (disposed) return;
        const renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, powerPreference: "default"});
        renderer.setClearColor(0x000000, 0);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;
        renderer.shadowMap.enabled = window.innerWidth > 760;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.setAttribute("aria-hidden", "true");
        host.appendChild(renderer.domElement);
        teardown = () => {
          if (cleaned) return;
          cleaned = true;
          renderer.dispose();
          renderer.domElement.remove();
          root.classList.remove("scene-ready");
        };
        const scene = new THREE.Scene(),
          camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
        let environment: WebGLRenderTarget | undefined;
        let reflection: import("three/addons/objects/Reflector.js").Reflector | undefined;
        let compact = window.innerWidth <= 760,
          inView = true,
          lastFrame = 0,
          lastStaticKey = "",
          recovering = false;
        const model = new THREE.Group();
        scene.add(model);
        const shape = new THREE.Shape();
        const p = (x: number, y: number): [number, number] => [(x - 540) / 150, (540 - y) / 150];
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
          depth: 1.08,
          bevelEnabled: true,
          bevelSegments: 8,
          steps: 1,
          bevelSize: 0.11,
          bevelThickness: 0.11,
          curveSegments: 40,
        });
        geometry.center();
        const face = new THREE.MeshPhysicalMaterial({
          color: 0xf3eef5,
          metalness: 0.93,
          roughness: 0.21,
          clearcoat: 1,
          clearcoatRoughness: 0.12,
          envMapIntensity: 1.8,
        });
        const edge = new THREE.MeshPhysicalMaterial({
          color: 0xff315b,
          metalness: 0.88,
          roughness: 0.24,
          clearcoat: 1,
          emissive: 0x7d082a,
          emissiveIntensity: 0.18,
          envMapIntensity: 1.4,
        });
        const logo = new THREE.Mesh(geometry, [face, edge]);
        logo.castShadow = true;
        model.add(logo);
        const outlineMaterial = new THREE.LineBasicMaterial({
          color: 0xffb3ce,
          transparent: true,
          opacity: 0.22,
        });
        logo.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 38), outlineMaterial));
        const backplate = new THREE.Mesh(
          geometry,
          new THREE.MeshStandardMaterial({color: 0x390e22, metalness: 0.9, roughness: 0.25}),
        );
        backplate.position.z = -0.18;
        backplate.scale.setScalar(1.025);
        model.add(backplate);
        scene.add(new THREE.HemisphereLight(0xfff1ff, 0x180415, 2.4));
        const key = new THREE.SpotLight(0xfff5ef, 160, 40, Math.PI / 3, 0.8, 1.4);
        key.position.set(-4, 7, 9);
        key.castShadow = window.innerWidth > 760;
        key.shadow.mapSize.set(512, 512);
        key.shadow.normalBias = 0.04;
        scene.add(key);
        const rim = new THREE.PointLight(0xff315b, 95, 25, 1.2);
        rim.position.set(6, 2, 3);
        scene.add(rim);
        const fill = new THREE.PointLight(0xffb4d7, 65, 20, 1.3);
        fill.position.set(-5, -1, 5);
        scene.add(fill);
        const backlight = new THREE.PointLight(0x9a8bff, 70, 25, 1.4);
        backlight.position.set(2, 4, -4);
        scene.add(backlight);
        const halo = new THREE.Group();
        model.add(halo);
        halo.position.z = -0.8;
        const haloMaterial = new THREE.MeshStandardMaterial({
          color: 0xff5d8a,
          metalness: 0.9,
          roughness: 0.18,
          emissive: 0x7d082a,
          emissiveIntensity: 0.35,
        });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(4.05, 0.025, 12, 180), haloMaterial);
        ring.rotation.set(0.55, 0.4, -0.2);
        halo.add(ring);
        const ring2 = new THREE.Mesh(
          new THREE.TorusGeometry(4.3, 0.005, 6, 160),
          new THREE.MeshBasicMaterial({color: 0xffd5e7, transparent: true, opacity: 0.25, depthWrite: false}),
        );
        ring2.rotation.set(1.2, -0.4, 0.3);
        halo.add(ring2);
        const satellites = new THREE.Group();
        model.add(satellites);
        const crystalGeometry = new THREE.OctahedronGeometry(0.18);
        const crystalMaterial = new THREE.MeshPhysicalMaterial({
          color: 0xffcee0,
          metalness: 0.95,
          roughness: 0.12,
          clearcoat: 1,
          envMapIntensity: 2,
        });
        for (let i = 0; i < 3; i++) {
          const crystal = new THREE.Mesh(crystalGeometry, crystalMaterial);
          const angle = (i * Math.PI * 2) / 3;
          crystal.position.set(Math.cos(angle) * 3.8, Math.sin(angle) * 2.4, i % 2 ? 1.1 : -1.5);
          crystal.rotation.set(angle, angle * 0.4, 0.3);
          satellites.add(crystal);
        }
        const shadowFloor = new THREE.Mesh(
          new THREE.PlaneGeometry(36, 36),
          new THREE.ShadowMaterial({opacity: 0.24}),
        );
        shadowFloor.rotation.x = -Math.PI / 2;
        shadowFloor.position.y = -2.72;
        shadowFloor.receiveShadow = true;
        scene.add(shadowFloor);
        const dustGeometry = new THREE.BufferGeometry(),
          positions = new Float32Array(90 * 3);
        for (let i = 0; i < 90; i++) {
          positions[i * 3] = Math.sin(i * 127.1) * 11;
          positions[i * 3 + 1] = Math.cos(i * 311.7) * 6;
          positions[i * 3 + 2] = Math.sin(i * 74.7) * 6 - 4;
        }
        dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
        const dust = new THREE.Points(
          dustGeometry,
          new THREE.PointsMaterial({
            color: 0xffa4c6,
            size: 0.014,
            transparent: true,
            opacity: 0.5,
            depthWrite: false,
          }),
        );
        scene.add(dust);
        const shadeCanvas = document.createElement("canvas");
        shadeCanvas.width = 128;
        shadeCanvas.height = 128;
        const shade = shadeCanvas.getContext("2d")!;
        const gradient = shade.createRadialGradient(64, 64, 0, 64, 64, 64);
        gradient.addColorStop(0, "rgba(255,255,255,.28)");
        gradient.addColorStop(1, "rgba(255,255,255,0)");
        shade.fillStyle = gradient;
        shade.fillRect(0, 0, 128, 128);
        const shadowTexture = new THREE.CanvasTexture(shadeCanvas);
        const groundGlow = new THREE.Mesh(
          new THREE.PlaneGeometry(10, 4),
          new THREE.MeshBasicMaterial({
            color: 0xff315b,
            map: shadowTexture,
            transparent: true,
            opacity: 0.2,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          }),
        );
        groundGlow.position.set(3.2, -2.65, -1);
        groundGlow.rotation.x = -1.05;
        scene.add(groundGlow);
        const geometries = new Set<BufferGeometry>(),
          materials = new Set<Material>();
        const collectResources = () =>
          scene.traverse((object) => {
            const mesh = object as Mesh;
            if (mesh.geometry) geometries.add(mesh.geometry);
            if (mesh.material)
              for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material])
                materials.add(material);
          });
        const resize = () => {
          const width = host.clientWidth,
            height = host.clientHeight;
          if (!width || !height || disposed) return;
          compact = window.innerWidth <= 760;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.15 : 1.5));
          renderer.setSize(width, height);
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          lastStaticKey = "";
        };
        const observer = new ResizeObserver(resize);
        observer.observe(host);
        const visibility = new IntersectionObserver(
          ([entry]) => {
            inView = entry.isIntersecting;
            lastStaticKey = "";
          },
          {rootMargin: "100px"},
        );
        visibility.observe(root);
        const brand = new THREE.Color(maltaWorlds[areaRef.current].accent),
          light = new THREE.Color(maltaWorlds[areaRef.current].glow);
        const smooth = {progress: motion.current.progress, x: 0, y: 0};
        let elapsed = 0;
        const animate = (now: number) => {
          if (disposed || document.hidden || !inView || recovering) {
            lastFrame = now;
            return;
          }
          const input = motion.current,
            staticMode = input.reduced || input.paused;
          const staticKey = areaRef.current + ":" + compact + ":" + staticMode;
          const delta = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
          if (delta < (compact ? 1 / 32 : 1 / 65)) return;
          lastFrame = now;
          if (staticMode && staticKey === lastStaticKey) return;
          if (!staticMode) elapsed += delta;
          const damping = 1 - Math.exp(-delta * 7);
          smooth.progress +=
            ((staticMode ? 0 : input.progress) - smooth.progress) * (staticMode ? 1 : damping);
          smooth.x += ((staticMode ? 0 : input.pointerX) - smooth.x) * damping;
          smooth.y += ((staticMode ? 0 : input.pointerY) - smooth.y) * damping;
          const pose = getMaltaPose(smooth.progress, areaRef.current, compact);
          model.position.set(pose.x, pose.y + (staticMode ? 0 : Math.sin(elapsed * 0.8) * 0.075), pose.z);
          model.rotation.set(pose.rotateX + smooth.y * 0.14, pose.rotateY + smooth.x * 0.27, pose.rotateZ);
          model.scale.setScalar(pose.scale);
          const framing = Math.max(1, (compact ? 0.48 : 1.5) / camera.aspect);
          camera.position.set(
            pose.cameraX + smooth.x * 0.2,
            pose.cameraY - smooth.y * 0.12,
            pose.cameraZ * framing,
          );
          camera.lookAt(0, compact ? 0.05 : 0, 0);
          halo.rotation.set(pose.haloX, pose.haloY, elapsed * 0.055);
          dust.rotation.y = elapsed * 0.009;
          satellites.rotation.z = elapsed * 0.075;
          brand.set(maltaWorlds[areaRef.current].accent);
          light.set(maltaWorlds[areaRef.current].glow);
          const blend = staticMode ? 1 : Math.min(1, delta * 4);
          edge.color.lerp(brand, blend);
          rim.color.lerp(brand, blend);
          fill.color.lerp(light, blend);
          haloMaterial.color.lerp(light, blend);
          groundGlow.material.color.lerp(brand, blend);
          groundGlow.position.x = pose.x;
          renderer.render(scene, camera);
          lastStaticKey = staticKey;
        };
        const loseContext = (event: Event) => {
          event.preventDefault();
          recovering = true;
          root.classList.remove("scene-ready");
        };
        const restoreContext = () => {
          recovering = false;
          lastStaticKey = "";
          root.classList.add("scene-ready");
          resize();
        };
        renderer.domElement.addEventListener("webglcontextlost", loseContext);
        renderer.domElement.addEventListener("webglcontextrestored", restoreContext);
        teardown = () => {
          if (cleaned) return;
          cleaned = true;
          renderer.setAnimationLoop(null);
          observer.disconnect();
          visibility.disconnect();
          renderer.domElement.removeEventListener("webglcontextlost", loseContext);
          renderer.domElement.removeEventListener("webglcontextrestored", restoreContext);
          root.classList.remove("scene-ready");
          collectResources();
          geometries.forEach((g) => g.dispose());
          materials.forEach((m) => m.dispose());
          shadowTexture.dispose();
          environment?.dispose();
          reflection?.getRenderTarget().dispose();
          renderer.dispose();
          renderer.domElement.remove();
        };
        resize();
        renderer.setAnimationLoop(animate);
        root.classList.add("scene-ready");
        try {
          const {RoomEnvironment} = await import("three/addons/environments/RoomEnvironment.js");
          if (!disposed) {
            const room = new RoomEnvironment(),
              pmrem = new THREE.PMREMGenerator(renderer);
            environment = pmrem.fromScene(room, 0.035);
            scene.environment = environment.texture;
            room.dispose();
            pmrem.dispose();
            lastStaticKey = "";
          }
        } catch {
          /* Iluminação direta mantém o símbolo disponível. */
        }
        if (!disposed && !compact) {
          try {
            const {Reflector} = await import("three/addons/objects/Reflector.js");
            if (!disposed) {
              reflection = new Reflector(new THREE.PlaneGeometry(36, 36), {
                color: 0x21131f,
                textureWidth: 512,
                textureHeight: 512,
                clipBias: 0.003,
                multisample: 0,
              });
              reflection.rotation.x = -Math.PI / 2;
              reflection.position.y = -2.75;
              scene.add(reflection);
              lastStaticKey = "";
            }
          } catch {
            /* A sombra física continua disponível sem o reflexo planar. */
          }
        }
        if (disposed) teardown();
      } catch {
        teardown();
        root.classList.remove("scene-ready");
      }
    })();
    return () => {
      disposed = true;
      teardown();
    };
  }, [motion]);
  return <div ref={hostRef} className="malta-canvas-world" aria-hidden="true" />;
}
