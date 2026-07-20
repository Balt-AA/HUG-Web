"use client";

import { Building2, Eye, LayoutDashboard } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { countPersonsInSpace } from "@/domain/ruleEngine";
import type { CustomGymZone, EvacueePersonCard, Household, MapSpace, Placement, ResourcePlacement } from "@/domain/types";

type ViewMode = "campus" | "inside";

const floorLevel: Record<string, number> = { "1F": 1.55, "2F": 4.55, "3F": 7.55 };
const roomColors: Record<string, string> = {
  classroom: "#d9ece6", medical: "#f4d7dd", office: "#f2e3b8", toilet: "#dce3e6", stairs: "#c9d0d3", restricted: "#ecd1d1"
};

export function Overall3DMap({
  mapSpaces,
  placements,
  households,
  evacuees,
  resources,
  gymZones
}: {
  mapSpaces: MapSpace[];
  placements: Placement[];
  households: Household[];
  evacuees: EvacueePersonCard[];
  resources: ResourcePlacement[];
  gymZones: CustomGymZone[];
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<ViewMode>("campus");
  const occupiedSpaces = useMemo(() => mapSpaces.map((space) => ({
    space,
    persons: countPersonsInSpace(space.id, placements, households, evacuees),
    households: placements.filter((placement) => placement.spaceId === space.id && placement.targetType === "household").length,
    resources: resources.filter((resource) => resource.spaceId === space.id)
  })).filter((item) => item.persons || item.resources.length), [evacuees, households, mapSpaces, placements, resources]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = makeSkyTexture();
    scene.fog = new THREE.Fog("#d7e3e8", 42, 90);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 160);
    camera.position.set(mode === "campus" ? 24 : 20, mode === "campus" ? 18 : 16, mode === "campus" ? 28 : 25);
    camera.lookAt(0, 3.2, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    renderer.domElement.setAttribute("data-testid", "campus-3d-canvas");
    renderer.domElement.setAttribute("aria-label", "학교 캠퍼스 3D 지도");
    host.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.target.set(0, 2.4, 0);
    controls.minDistance = 13;
    controls.maxDistance = 60;
    controls.maxPolarAngle = Math.PI * 0.48;

    scene.add(new THREE.HemisphereLight("#eaf3f7", "#8a9b8f", 0.85));
    const sun = new THREE.DirectionalLight("#fff1da", 2.6);
    sun.position.set(16, 26, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -24;
    sun.shadow.camera.right = 24;
    sun.shadow.camera.top = 24;
    sun.shadow.camera.bottom = -24;
    sun.shadow.camera.far = 70;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);
    const fill = new THREE.DirectionalLight("#dce8f2", 0.5);
    fill.position.set(-18, 12, -10);
    scene.add(fill);

    addCampusGround(scene);
    if (mode === "campus") addSchoolExterior(scene);
    else addSchoolInterior(scene, mapSpaces, occupiedSpaces);
    addGym(scene, mode, gymZones);
    addPlacementMarkers(scene, mode, mapSpaces, placements, households, evacuees, resources);

    const render = () => renderer.render(scene, camera);
    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(height, 1);
      camera.updateProjectionMatrix();
      controls.update();
      render();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener("change", render);
    resize();

    return () => {
      observer.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      envTexture.dispose();
      pmrem.dispose();
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments || object instanceof THREE.Sprite) {
          if ("geometry" in object && object.geometry) object.geometry.dispose();
          const material = object.material;
          const materials = Array.isArray(material) ? material : [material];
          materials.forEach((item) => {
            if ("map" in item && item.map) item.map.dispose();
            item.dispose();
          });
        }
      });
    };
  }, [evacuees, gymZones, households, mapSpaces, mode, occupiedSpaces, placements, resources]);

  return (
    <section className="grid overflow-hidden border border-slate-200 bg-white xl:h-full xl:min-h-[620px] xl:grid-cols-[minmax(0,1fr)_250px]">
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="flex items-center gap-2 text-[15px] font-bold"><Building2 size={16} /> 학교 캠퍼스 3D 현황</h2>
          <div className="flex rounded-md border border-slate-200 p-0.5">
            <button onClick={() => setMode("campus")} className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-bold ${mode === "campus" ? "bg-ink text-white" : "text-slate-600"}`}><Eye size={13} /> 외관</button>
            <button onClick={() => setMode("inside")} className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-bold ${mode === "inside" ? "bg-ink text-white" : "text-slate-600"}`}><LayoutDashboard size={13} /> 내부 배치</button>
          </div>
        </div>
        <div ref={hostRef} className="h-[560px] min-h-[420px] xl:h-auto xl:min-h-[560px] xl:flex-1" />
      </div>
      <aside className="thin-scrollbar max-h-[360px] min-h-0 overflow-auto border-t border-slate-200 bg-slate-50 p-3 xl:max-h-none xl:border-l xl:border-t-0">
        <h3 className="text-[12px] font-bold">실시간 내부 현황</h3>
        <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
          <Legend color="#d9486f" label="완파 세대" /><Legend color="#e7ad2f" label="반파 세대" /><Legend color="#4ba8d8" label="부분파손" /><Legend color="#eef1f2" label="일시대피" /><Legend color="#e86f2d" label="운영 자원" />
        </div>
        <div className="mt-3 space-y-2">
          {occupiedSpaces.map(({ space, persons, households: householdCount, resources: spaceResources }) => (
            <div key={space.id} className="border-b border-slate-200 pb-2 text-[11px] leading-5">
              <div className="flex justify-between gap-2"><strong>{space.label}</strong><span className="text-slate-500">{space.floor}</span></div>
              <p>{persons}명 · {householdCount}세대 · 자원 {spaceResources.length}개</p>
              {spaceResources.length ? <p className="text-orange-700">{spaceResources.map((resource) => resource.resourceType).join(", ")}</p> : null}
            </div>
          ))}
          {!occupiedSpaces.length ? <p className="border border-dashed border-slate-300 p-3 text-[11px] leading-5 text-slate-500">세대와 자원을 배치하면 학교 실내·체육관·운동장 위치가 3D 모델에 즉시 표시됩니다.</p> : null}
        </div>
      </aside>
    </section>
  );
}

function standardMaterial(color: string, options: { roughness?: number; metalness?: number; map?: THREE.Texture; envMapIntensity?: number; opacity?: number } = {}) {
  const parameters: THREE.MeshStandardMaterialParameters = {
    color,
    roughness: options.roughness ?? 0.82,
    metalness: options.metalness ?? 0,
    envMapIntensity: options.envMapIntensity ?? 0.7,
    transparent: (options.opacity ?? 1) < 1,
    opacity: options.opacity ?? 1
  };
  if (options.map) parameters.map = options.map;
  return new THREE.MeshStandardMaterial(parameters);
}

function meshBox(width: number, height: number, depth: number, color: string, opacity = 1) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), standardMaterial(color, { opacity }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function meshRounded(width: number, height: number, depth: number, color: string, options: { roughness?: number; metalness?: number; radius?: number } = {}) {
  const radius = Math.min(options.radius ?? 0.05, width / 2, height / 2, depth / 2);
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(width, height, depth, 2, radius), standardMaterial(color, options));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function glassMaterial() {
  return new THREE.MeshStandardMaterial({ color: "#9dbfd2", roughness: 0.08, metalness: 0.85, envMapIntensity: 1.5 });
}

function makeCanvas(width: number, height: number, draw: (context: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d")!, width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeSkyTexture() {
  return makeCanvas(16, 256, (context, w, h) => {
    const gradient = context.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, "#a8c8dd");
    gradient.addColorStop(0.55, "#cfe0e8");
    gradient.addColorStop(1, "#e6edef");
    context.fillStyle = gradient;
    context.fillRect(0, 0, w, h);
  });
}

function speckle(context: CanvasRenderingContext2D, w: number, h: number, colors: string[], count: number, size: number) {
  for (let index = 0; index < count; index += 1) {
    context.fillStyle = colors[index % colors.length];
    context.globalAlpha = 0.12 + Math.random() * 0.18;
    const radius = size * (0.5 + Math.random());
    context.beginPath();
    context.arc(Math.random() * w, Math.random() * h, radius, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
}

function grassTexture() {
  const texture = makeCanvas(256, 256, (context, w, h) => {
    context.fillStyle = "#93b581";
    context.fillRect(0, 0, w, h);
    speckle(context, w, h, ["#7fa66d", "#a4c491", "#88ad74"], 420, 2.2);
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(7, 5);
  return texture;
}

function fieldTexture() {
  // 트랙(육상)과 축구장 라인을 한 장의 텍스처로 그린다. 평면 크기 13.2 x 9.2에 대응.
  return makeCanvas(1320, 920, (context, w, h) => {
    context.fillStyle = "#8fb47c";
    context.fillRect(0, 0, w, h);
    speckle(context, w, h, ["#7ea36c", "#9dbf8a"], 500, 3);

    const trackOuterRadius = 330;
    const trackWidth = 92;
    const cx = w / 2;
    const cy = h / 2;
    const straight = 240;

    const roundedTrack = (radius: number) => {
      context.beginPath();
      context.moveTo(cx - straight, cy - radius);
      context.lineTo(cx + straight, cy - radius);
      context.arc(cx + straight, cy, radius, -Math.PI / 2, Math.PI / 2);
      context.lineTo(cx - straight, cy + radius);
      context.arc(cx - straight, cy, radius, Math.PI / 2, -Math.PI / 2);
      context.closePath();
    };

    // 트랙 본체
    roundedTrack(trackOuterRadius - trackWidth / 2);
    context.strokeStyle = "#c07a5b";
    context.lineWidth = trackWidth;
    context.stroke();
    // 레인 라인
    context.strokeStyle = "rgba(255,255,255,0.85)";
    context.lineWidth = 2.4;
    for (let lane = 0; lane <= 4; lane += 1) {
      roundedTrack(trackOuterRadius - trackWidth + (trackWidth / 4) * lane - 0);
      context.stroke();
    }

    // 잔디 마운드(트랙 안쪽) 줄무늬
    const inner = trackOuterRadius - trackWidth - 10;
    context.save();
    roundedTrack(inner);
    context.clip();
    for (let band = 0; band < 12; band += 1) {
      context.fillStyle = band % 2 ? "rgba(255,255,255,0.05)" : "rgba(0,60,0,0.05)";
      context.fillRect(cx - straight - inner + band * ((straight + inner) / 6), cy - inner, (straight + inner) / 6, inner * 2);
    }
    // 축구장 라인
    context.strokeStyle = "rgba(255,255,255,0.9)";
    context.lineWidth = 3.4;
    const fieldW = straight * 2 + inner * 0.9;
    const fieldH = inner * 1.62;
    context.strokeRect(cx - fieldW / 2, cy - fieldH / 2, fieldW, fieldH);
    context.beginPath();
    context.moveTo(cx, cy - fieldH / 2);
    context.lineTo(cx, cy + fieldH / 2);
    context.stroke();
    context.beginPath();
    context.arc(cx, cy, 70, 0, Math.PI * 2);
    context.stroke();
    const boxW = 120;
    const boxH = 240;
    context.strokeRect(cx - fieldW / 2, cy - boxH / 2, boxW, boxH);
    context.strokeRect(cx + fieldW / 2 - boxW, cy - boxH / 2, boxW, boxH);
    context.restore();
  });
}

function parkingTexture() {
  return makeCanvas(700, 420, (context, w, h) => {
    context.fillStyle = "#5d6266";
    context.fillRect(0, 0, w, h);
    speckle(context, w, h, ["#54585c", "#6a6f73"], 380, 2.6);
    context.strokeStyle = "rgba(240,244,242,0.85)";
    context.lineWidth = 4;
    const stallW = 64;
    for (let x = 30; x <= w - 30; x += stallW) {
      context.beginPath();
      context.moveTo(x, 20);
      context.lineTo(x, 150);
      context.moveTo(x, h - 150);
      context.lineTo(x, h - 20);
      context.stroke();
    }
    context.strokeRect(30, 20, w - 60, 130);
    context.strokeRect(30, h - 150, w - 60, 130);
  });
}

function roadTexture() {
  return makeCanvas(1200, 90, (context, w, h) => {
    context.fillStyle = "#4f5457";
    context.fillRect(0, 0, w, h);
    speckle(context, w, h, ["#464a4d", "#5c6164"], 260, 2);
    context.fillStyle = "rgba(244,214,120,0.9)";
    for (let x = 10; x < w; x += 70) context.fillRect(x, h / 2 - 2.4, 38, 4.8);
    context.fillStyle = "rgba(240,244,242,0.9)";
    context.fillRect(0, 4, w, 4);
    context.fillRect(0, h - 8, w, 4);
  });
}

function texturedPlane(width: number, depth: number, texture: THREE.Texture, y: number, x: number, z: number, roughness = 0.94) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), standardMaterial("#ffffff", { map: texture, roughness }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

function makeTree(x: number, z: number, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09 * scale, 0.13 * scale, 0.9 * scale, 8), standardMaterial("#7c5c42", { roughness: 0.9 }));
  trunk.position.y = 0.45 * scale;
  trunk.castShadow = true;
  tree.add(trunk);
  const greens = ["#4d8a5c", "#5c9a68", "#427a50"];
  for (let index = 0; index < 3; index += 1) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry((0.5 - index * 0.08) * scale, 1), standardMaterial(greens[index], { roughness: 0.85 }));
    blob.position.set((index - 1) * 0.16 * scale, (0.95 + index * 0.3) * scale, (index % 2 ? 0.12 : -0.1) * scale);
    blob.castShadow = true;
    tree.add(blob);
  }
  tree.position.set(x, 0, z);
  return tree;
}

function addCampusGround(scene: THREE.Scene) {
  const ground = new THREE.Mesh(new THREE.BoxGeometry(31, 0.3, 23), standardMaterial("#a3bd9c", { map: grassTexture(), roughness: 0.95 }));
  ground.position.set(0, -0.15, 1.5);
  ground.receiveShadow = true;
  scene.add(ground);

  scene.add(texturedPlane(13.2, 9.2, fieldTexture(), 0.012, 5.8, 6.5));
  scene.add(texturedPlane(7, 4.1, parkingTexture(), 0.02, 10.7, 0.3));
  scene.add(texturedPlane(29, 1.9, roadTexture(), 0.016, 0, -8.2));

  // 학교 앞 보행 데크
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(23, 0.06, 2.4), standardMaterial("#cdd2cb", { roughness: 0.88 }));
  plaza.position.set(-1.5, 0.03, 3.4);
  plaza.receiveShadow = true;
  scene.add(plaza);

  // 수목
  for (let index = 0; index < 9; index += 1) scene.add(makeTree(-13 + index * 3.2, 11.6, 0.95 + (index % 3) * 0.18));
  for (let index = 0; index < 5; index += 1) scene.add(makeTree(-14.4 + index * 1.9, -9.7, 0.8 + (index % 2) * 0.2));
  scene.add(makeTree(-12.6, 6.4, 1.25));
  scene.add(makeTree(13.4, 5.2, 1.1));
  scene.add(makeTree(13.8, -3.4, 0.9));

  // 국기게양대
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 4.4, 8), standardMaterial("#d7dcdc", { metalness: 0.7, roughness: 0.3 }));
  pole.position.set(-11.6, 2.2, 4.6);
  pole.castShadow = true;
  scene.add(pole);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.02), standardMaterial("#eef1f0", { roughness: 0.6 }));
  flag.position.set(-11.24, 4.05, 4.6);
  scene.add(flag);
}

function addWindowUnit(scene: THREE.Scene, x: number, y: number, z: number, width: number, height: number) {
  const frame = meshRounded(width + 0.12, height + 0.12, 0.07, "#5f6a6c", { roughness: 0.5, metalness: 0.4, radius: 0.02 });
  frame.position.set(x, y, z);
  scene.add(frame);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.05), glassMaterial());
  glass.position.set(x, y, z + 0.02);
  scene.add(glass);
  const mullion = meshBox(0.035, height, 0.05, "#4c5658");
  mullion.position.set(x, y, z + 0.04);
  scene.add(mullion);
  const sill = meshBox(width + 0.22, 0.06, 0.16, "#d3cec2");
  sill.position.set(x, y - height / 2 - 0.07, z + 0.03);
  scene.add(sill);
}

function addSchoolExterior(scene: THREE.Scene) {
  // 기단
  const podium = meshRounded(13.6, 0.5, 6.9, "#c9c4b7", { roughness: 0.85, radius: 0.05 });
  podium.position.set(-5.4, 0.25, -1.1);
  scene.add(podium);

  // 본관 매스
  const body = meshRounded(13, 9.1, 6.3, "#efece1", { roughness: 0.78, radius: 0.07 });
  body.position.set(-5.4, 4.55, -1.1);
  scene.add(body);

  // 층간 스팬드럴 밴드
  for (let floor = 0; floor < 3; floor += 1) {
    const band = meshBox(13.04, 0.5, 6.34, "#e2ddcf");
    band.position.set(-5.4, 2.85 + floor * 2.85, -1.1);
    scene.add(band);
  }

  // 별관(윙)
  const wing = meshRounded(5, 6.2, 5.5, "#e7e3d5", { roughness: 0.8, radius: 0.06 });
  wing.position.set(-10.4, 3.1, 3.1);
  scene.add(wing);
  const wingRoof = meshBox(5.3, 0.24, 5.8, "#66757a");
  wingRoof.position.set(-10.4, 6.3, 3.1);
  scene.add(wingRoof);
  for (let floor = 0; floor < 2; floor += 1) {
    for (let column = 0; column < 3; column += 1) {
      addWindowUnit(scene, -11.6 + column * 1.3, 1.7 + floor * 2.6, 5.83, 0.92, 1.05);
    }
  }

  // 계단 코어 + 수직 유리
  const stairCore = meshRounded(2.2, 9.5, 6.7, "#d5d1c4", { roughness: 0.7, radius: 0.06 });
  stairCore.position.set(-0.9, 4.75, -1.1);
  scene.add(stairCore);
  const coreGlass = new THREE.Mesh(new THREE.BoxGeometry(1, 8.4, 0.08), glassMaterial());
  coreGlass.position.set(-0.9, 4.7, 2.22);
  scene.add(coreGlass);

  // 지붕 슬라브 + 파라펫 + 옥탑 설비
  const roof = meshBox(13.3, 0.3, 6.6, "#5c6b6e");
  roof.position.set(-5.4, 9.28, -1.1);
  scene.add(roof);
  const parapetFront = meshBox(13.3, 0.42, 0.14, "#e6e2d5");
  parapetFront.position.set(-5.4, 9.55, 2.13);
  scene.add(parapetFront);
  const parapetBack = parapetFront.clone();
  parapetBack.position.z = -4.33;
  scene.add(parapetBack);
  const hvac = meshRounded(1.5, 0.7, 1, "#aeb6b8", { metalness: 0.55, roughness: 0.4, radius: 0.05 });
  hvac.position.set(-8.6, 9.85, -1.9);
  scene.add(hvac);
  const hvac2 = meshRounded(1, 0.55, 0.8, "#b8bfc1", { metalness: 0.55, roughness: 0.4, radius: 0.05 });
  hvac2.position.set(-3.2, 9.75, -2.4);
  scene.add(hvac2);

  // 창호 그리드 (3개 층 x 7칸)
  for (let floor = 0; floor < 3; floor += 1) {
    for (let column = 0; column < 7; column += 1) {
      addWindowUnit(scene, -10.2 + column * 1.45, 1.7 + floor * 2.85, 2.07, 1.05, 1.2);
    }
  }

  // 주출입구: 계단, 유리문, 캐노피
  const steps = meshBox(3, 0.18, 1.6, "#c2bdb0");
  steps.position.set(-5.4, 0.59, 2.7);
  scene.add(steps);
  const steps2 = meshBox(2.6, 0.16, 1.1, "#cbc6b9");
  steps2.position.set(-5.4, 0.75, 2.5);
  scene.add(steps2);
  const doorFrame = meshRounded(2.2, 2.5, 0.12, "#4c5658", { metalness: 0.5, roughness: 0.4, radius: 0.02 });
  doorFrame.position.set(-5.4, 2.05, 2.1);
  scene.add(doorFrame);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.3, 0.06), glassMaterial());
  door.position.set(-5.4, 1.98, 2.16);
  scene.add(door);
  const canopy = meshRounded(3.4, 0.14, 1.7, "#5a6d71", { metalness: 0.35, roughness: 0.45, radius: 0.04 });
  canopy.position.set(-5.4, 3.4, 2.85);
  scene.add(canopy);
  for (const offset of [-1.35, 1.35]) {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 10), standardMaterial("#8b9598", { metalness: 0.6, roughness: 0.35 }));
    column.position.set(-5.4 + offset, 2, 3.5);
    column.castShadow = true;
    scene.add(column);
  }
  const sign = meshRounded(2.6, 0.5, 0.08, "#3f4c4f", { roughness: 0.5, radius: 0.03 });
  sign.position.set(-5.4, 3.95, 2.2);
  scene.add(sign);
}

function addSchoolInterior(
  scene: THREE.Scene,
  mapSpaces: MapSpace[],
  occupiedSpaces: Array<{ space: MapSpace; persons: number; households: number; resources: ResourcePlacement[] }>
) {
  (["1F", "2F", "3F"] as const).forEach((floor) => {
    const y = floorLevel[floor];
    const slab = meshBox(13, 0.18, 6.3, "#d4d0c5");
    slab.position.set(-5.4, y - 1.42, -1.1);
    scene.add(slab);
    const rearWall = meshBox(13, 2.8, 0.14, "#e7e4da", 0.88);
    rearWall.position.set(-5.4, y, -4.2);
    scene.add(rearWall);
    const floorSpaces = mapSpaces.filter((space) => space.floor === floor);
    floorSpaces.forEach((space) => {
      const roomWidth = Math.max(0.65, (space.w / 100) * 12.2);
      const roomDepth = Math.max(0.55, (space.h / 100) * 5.6);
      const x = -11.5 + ((space.x + space.w / 2) / 100) * 12.2;
      const z = -4 + ((space.y + space.h / 2) / 100) * 5.6;
      const room = meshBox(roomWidth, 0.1, roomDepth, roomColors[space.kind] ?? "#dce7e4", 0.94);
      room.position.set(x, y - 1.25, z);
      scene.add(room);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(roomWidth, 0.12, roomDepth)), new THREE.LineBasicMaterial({ color: "#61706e" }));
      edges.position.copy(room.position);
      scene.add(edges);
      const occupied = occupiedSpaces.find((item) => item.space.id === space.id);
      if (occupied) {
        const label = makeLabel(`${space.label}  ${occupied.persons}명 / 자원 ${occupied.resources.length}`, "#163c3a");
        label.position.set(x, y + 0.1, z);
        scene.add(label);
      }
    });
  });
}

function addGym(scene: THREE.Scene, mode: ViewMode, zones: CustomGymZone[]) {
  if (mode === "campus") {
    // 기단과 본체
    const base = meshRounded(8.8, 0.4, 6.8, "#c9c4b7", { roughness: 0.85, radius: 0.05 });
    base.position.set(5.2, 0.2, -3.2);
    scene.add(base);
    const body = meshRounded(8.4, 2.8, 6.4, "#e9e5d8", { roughness: 0.78, radius: 0.06 });
    body.position.set(5.2, 1.6, -3.2);
    scene.add(body);

    // 수직 필라스터(기둥 리브)
    for (let column = 0; column < 6; column += 1) {
      const rib = meshBox(0.16, 2.7, 0.1, "#d8d3c4");
      rib.position.set(1.7 + column * 1.4, 1.6, 0.02);
      scene.add(rib);
      const ribBack = rib.clone();
      ribBack.position.z = -6.42;
      scene.add(ribBack);
    }

    // 클리어스토리(고측창)
    const clerestory = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.55, 0.07), glassMaterial());
    clerestory.position.set(5.2, 2.5, 0.05);
    scene.add(clerestory);
    const clerestoryFrame = meshBox(7.6, 0.66, 0.05, "#5f6a6c");
    clerestoryFrame.position.set(5.2, 2.5, 0.01);
    scene.add(clerestoryFrame);

    // 출입구
    const doorFrame = meshRounded(1.9, 2.1, 0.12, "#4c5658", { metalness: 0.5, roughness: 0.4, radius: 0.02 });
    doorFrame.position.set(5.2, 1.15, 0.04);
    scene.add(doorFrame);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.9, 0.06), glassMaterial());
    door.position.set(5.2, 1.1, 0.1);
    scene.add(door);
    const gymCanopy = meshRounded(2.6, 0.12, 1.2, "#5a6d71", { metalness: 0.35, roughness: 0.45, radius: 0.04 });
    gymCanopy.position.set(5.2, 2.3, 0.62);
    scene.add(gymCanopy);

    // 아치형 금속 지붕
    const shape = new THREE.Shape();
    shape.absellipse(0, 0, 3.5, 1.55, 0, Math.PI, false, 0);
    const roofGeometry = new THREE.ExtrudeGeometry(shape, { depth: 8.8, bevelEnabled: false, curveSegments: 28 });
    const roofMesh = new THREE.Mesh(roofGeometry, standardMaterial("#54747c", { metalness: 0.5, roughness: 0.38, envMapIntensity: 1 }));
    roofMesh.rotation.y = Math.PI / 2;
    roofMesh.position.set(0.8, 2.95, -3.2);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    scene.add(roofMesh);
    // 지붕 처마 라인
    const eave = meshBox(8.9, 0.14, 6.9, "#48626a");
    eave.position.set(5.2, 3, -3.2);
    scene.add(eave);
  } else {
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.16, 6.4),
      standardMaterial("#d5a56d", { map: gymFloorTexture(), roughness: 0.6, envMapIntensity: 0.9 })
    );
    floor.position.set(5.2, 0.02, -3.2);
    floor.receiveShadow = true;
    scene.add(floor);
    zones.forEach((zone) => {
      const zoneMesh = meshBox(Math.max(0.2, zone.w / 100 * 8.4), 0.06, Math.max(0.2, zone.h / 100 * 6.4), zone.kind === "passage" ? "#75b9d5" : "#77b98a", 0.82);
      zoneMesh.position.set(1 + (zone.x + zone.w / 2) / 100 * 8.4, 0.13, -6.4 + (zone.y + zone.h / 2) / 100 * 6.4);
      scene.add(zoneMesh);
    });
    const label = makeLabel("체육관 내부", "#234e49");
    label.position.set(5.2, 1.1, -3.2);
    scene.add(label);
  }
}

function gymFloorTexture() {
  return makeCanvas(512, 384, (context, w, h) => {
    context.fillStyle = "#d9a86e";
    context.fillRect(0, 0, w, h);
    // 마루 플랭크
    context.strokeStyle = "rgba(120,80,40,0.25)";
    context.lineWidth = 1.4;
    for (let y = 0; y < h; y += 18) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(w, y);
      context.stroke();
    }
    // 코트 라인
    context.strokeStyle = "rgba(200,60,50,0.8)";
    context.lineWidth = 4;
    context.strokeRect(60, 46, w - 120, h - 92);
    context.beginPath();
    context.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.moveTo(w / 2, 46);
    context.lineTo(w / 2, h - 46);
    context.stroke();
  });
}

function addPlacementMarkers(
  scene: THREE.Scene,
  mode: ViewMode,
  mapSpaces: MapSpace[],
  placements: Placement[],
  households: Household[],
  evacuees: EvacueePersonCard[],
  resources: ResourcePlacement[],
  schoolOnly = false
) {
  if (mode !== "inside") return;
  const spacePosition = (space: MapSpace, index: number) => {
    if (["1F", "2F", "3F"].includes(space.floor)) {
      return new THREE.Vector3(-11.5 + ((space.x + space.w / 2) / 100) * 12.2 + (index % 3) * 0.2, floorLevel[space.floor] - 0.75, -4 + ((space.y + space.h / 2) / 100) * 5.6 + Math.floor(index / 3) * 0.18);
    }
    if (space.floor === "GYM") return new THREE.Vector3(3 + (index % 5) * 0.8, 0.55, -4.7 + Math.floor(index / 5) * 0.7);
    return new THREE.Vector3(-11 + ((space.x + space.w / 2) / 100) * 25, 0.5, -7 + ((space.y + space.h / 2) / 100) * 18);
  };
  const gymFinePosition = (space: MapSpace, item: { x?: number; y?: number }) =>
    space.floor === "GYM" && item.x != null && item.y != null
      ? new THREE.Vector3(1 + (item.x / 100) * 8.4, 0.55, -6.4 + (item.y / 100) * 6.4)
      : undefined;
  if (!schoolOnly) {
    placements.forEach((placement, index) => {
      const space = mapSpaces.find((item) => item.id === placement.spaceId);
      if (!space) return;
      const card = placement.targetType === "person" ? evacuees.find((item) => String(item.deckNo) === placement.targetId) : undefined;
      const household = placement.targetType === "household" ? households.find((item) => String(item.householdNo) === placement.targetId) : households.find((item) => item.householdNo === card?.householdNo);
      const status = evacuees.find((item) => item.householdNo === household?.householdNo)?.residenceStatus;
      const color = status === "destroyed" ? "#d9486f" : status === "half_damaged" ? "#e7ad2f" : status === "partial_damaged" ? "#4ba8d8" : "#eef1f2";
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.52, 10), standardMaterial(color, { roughness: 0.5 }));
      marker.position.copy(gymFinePosition(space, placement) ?? spacePosition(space, index));
      marker.castShadow = true;
      scene.add(marker);
    });
  }
  resources.forEach((resource, index) => {
    const space = mapSpaces.find((item) => item.id === resource.spaceId);
    if (!space || (schoolOnly && !["1F", "2F", "3F"].includes(space.floor))) return;
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), standardMaterial("#e86f2d", { roughness: 0.45 }));
    marker.position.copy(gymFinePosition(space, resource) ?? spacePosition(space, index + 3));
    marker.castShadow = true;
    scene.add(marker);
  });
}

function makeLabel(text: string, color: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 96;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "rgba(255,255,255,0.9)";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = color;
  context.lineWidth = 5;
  context.strokeRect(2, 2, canvas.width - 4, canvas.height - 4);
  context.fillStyle = color;
  context.font = "bold 30px Arial, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true }));
  sprite.scale.set(3.7, 0.7, 1);
  return sprite;
}

function Legend({ color, label }: { color: string; label: string }) {
  return <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 border border-black/10" style={{ backgroundColor: color }} />{label}</span>;
}
