"use client";

import { Building2, Eye, LayoutDashboard } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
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
    scene.background = new THREE.Color("#dfe9ec");
    scene.fog = new THREE.Fog("#dfe9ec", 35, 70);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 150);
    camera.position.set(mode === "campus" ? 24 : 20, mode === "campus" ? 20 : 16, mode === "campus" ? 28 : 25);
    camera.lookAt(0, 3.2, 0);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor("#dfe9ec", 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%";
    renderer.domElement.setAttribute("data-testid", "campus-3d-canvas");
    renderer.domElement.setAttribute("aria-label", "학교 캠퍼스 3D 지도");
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.target.set(0, 3.2, 0);
    controls.minDistance = 13;
    controls.maxDistance = 55;
    controls.maxPolarAngle = Math.PI * 0.48;

    scene.add(new THREE.HemisphereLight("#ffffff", "#70847d", 2.2));
    const sun = new THREE.DirectionalLight("#fff5df", 3.1);
    sun.position.set(12, 24, 16);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    scene.add(sun);

    const ground = meshBox(31, 0.3, 23, "#aec6ac");
    ground.position.set(0, -0.25, 1.5);
    ground.receiveShadow = true;
    scene.add(ground);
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
    <section className="grid h-full min-h-[620px] overflow-hidden border border-slate-200 bg-white xl:grid-cols-[minmax(0,1fr)_250px]">
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
          <h2 className="flex items-center gap-2 text-[15px] font-bold"><Building2 size={16} /> 학교 캠퍼스 3D 현황</h2>
          <div className="flex rounded-md border border-slate-200 p-0.5">
            <button onClick={() => setMode("campus")} className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-bold ${mode === "campus" ? "bg-ink text-white" : "text-slate-600"}`}><Eye size={13} /> 외관</button>
            <button onClick={() => setMode("inside")} className={`inline-flex items-center gap-1 rounded px-2 py-1.5 text-[11px] font-bold ${mode === "inside" ? "bg-ink text-white" : "text-slate-600"}`}><LayoutDashboard size={13} /> 내부 배치</button>
          </div>
        </div>
        <div ref={hostRef} className="min-h-[560px] flex-1" />
      </div>
      <aside className="thin-scrollbar min-h-0 overflow-auto border-l border-slate-200 bg-slate-50 p-3">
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

function meshBox(width: number, height: number, depth: number, color: string, opacity = 1) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.78, transparent: opacity < 1, opacity });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addCampusGround(scene: THREE.Scene) {
  const field = meshBox(11, 0.08, 7.2, "#70aa69");
  field.position.set(5.8, -0.04, 6.5);
  scene.add(field);
  const track = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.55, 64), new THREE.MeshStandardMaterial({ color: "#b96852", side: THREE.DoubleSide }));
  track.rotation.x = -Math.PI / 2;
  track.scale.set(1.55, 1, 0.92);
  track.position.set(5.8, 0.02, 6.5);
  scene.add(track);
  for (let index = 0; index < 5; index += 1) {
    const line = meshBox(0.05, 0.03, 6.5, "#f5f2df");
    line.position.set(2.6 + index * 1.6, 0.07, 6.5);
    scene.add(line);
  }
  const parking = meshBox(7, 0.05, 4.1, "#7f8b8d");
  parking.position.set(10.7, 0, 0.3);
  scene.add(parking);
  for (let index = 0; index < 6; index += 1) {
    const stripe = meshBox(0.05, 0.02, 3.5, "#f3f5f4");
    stripe.position.set(7.9 + index * 1.1, 0.04, 0.3);
    scene.add(stripe);
  }
  const road = meshBox(29, 0.06, 1.4, "#8d9696");
  road.position.set(0, -0.02, -8.2);
  scene.add(road);
  for (let index = 0; index < 9; index += 1) {
    const treeTop = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), new THREE.MeshStandardMaterial({ color: "#3f8457" }));
    treeTop.position.set(-13 + index * 3.2, 0.9, 11.5);
    scene.add(treeTop);
  }
}

function addSchoolExterior(scene: THREE.Scene) {
  const body = meshBox(13, 9.1, 6.3, "#f0eee5");
  body.position.set(-5.4, 4.55, -1.1);
  scene.add(body);
  const wing = meshBox(5, 6.2, 5.5, "#e5e2d6");
  wing.position.set(-10.4, 3.1, 3.1);
  scene.add(wing);
  const stairCore = meshBox(2.2, 9.5, 6.7, "#d7d4c8");
  stairCore.position.set(-0.9, 4.75, -1.1);
  scene.add(stairCore);
  const roof = meshBox(13.6, 0.35, 6.8, "#59686a");
  roof.position.set(-5.4, 9.3, -1.1);
  scene.add(roof);
  for (let floor = 0; floor < 3; floor += 1) {
    for (let column = 0; column < 7; column += 1) {
      const window = meshBox(1.05, 1.15, 0.08, "#6e9fb0");
      window.position.set(-10.2 + column * 1.45, 1.65 + floor * 2.85, 2.08);
      scene.add(window);
      const sill = meshBox(1.18, 0.08, 0.18, "#d0cbc0");
      sill.position.set(window.position.x, window.position.y - 0.64, 2.1);
      scene.add(sill);
    }
  }
  const entrance = meshBox(1.8, 2.2, 0.15, "#315f66");
  entrance.position.set(-5.4, 1.1, 2.1);
  scene.add(entrance);
  const canopy = meshBox(3.1, 0.18, 1.5, "#526c70");
  canopy.position.set(-5.4, 2.35, 2.7);
  scene.add(canopy);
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
    const body = meshBox(8.4, 2.8, 6.4, "#d8e2de");
    body.position.set(5.2, 1.4, -3.2);
    scene.add(body);
    const roofGeometry = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      -4.4, 2.8, -3.4, 4.4, 2.8, -3.4, -4.4, 2.8, 3.4, 4.4, 2.8, 3.4,
      -4.4, 4.25, 0, 4.4, 4.25, 0
    ]);
    roofGeometry.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    roofGeometry.setIndex([0, 2, 4, 1, 5, 3, 0, 1, 5, 0, 5, 4, 2, 4, 5, 2, 5, 3]);
    roofGeometry.computeVertexNormals();
    const roof = new THREE.Mesh(roofGeometry, new THREE.MeshStandardMaterial({ color: "#56777b", roughness: 0.7 }));
    roof.position.set(5.2, 0, -3.2);
    scene.add(roof);
    for (let column = 0; column < 5; column += 1) {
      const window = meshBox(0.9, 0.9, 0.08, "#6da1ad");
      window.position.set(2.2 + column * 1.5, 1.7, 0.02);
      scene.add(window);
    }
  } else {
    const floor = meshBox(8.4, 0.16, 6.4, "#d5a56d");
    floor.position.set(5.2, 0.02, -3.2);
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
  if (!schoolOnly) {
    placements.forEach((placement, index) => {
      const space = mapSpaces.find((item) => item.id === placement.spaceId);
      if (!space) return;
      const card = placement.targetType === "person" ? evacuees.find((item) => String(item.deckNo) === placement.targetId) : undefined;
      const household = placement.targetType === "household" ? households.find((item) => String(item.householdNo) === placement.targetId) : households.find((item) => item.householdNo === card?.householdNo);
      const status = evacuees.find((item) => item.householdNo === household?.householdNo)?.residenceStatus;
      const color = status === "destroyed" ? "#d9486f" : status === "half_damaged" ? "#e7ad2f" : status === "partial_damaged" ? "#4ba8d8" : "#eef1f2";
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.52, 10), new THREE.MeshStandardMaterial({ color }));
      marker.position.copy(spacePosition(space, index));
      marker.castShadow = true;
      scene.add(marker);
    });
  }
  resources.forEach((resource, index) => {
    const space = mapSpaces.find((item) => item.id === resource.spaceId);
    if (!space || (schoolOnly && !["1F", "2F", "3F"].includes(space.floor))) return;
    const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshStandardMaterial({ color: "#e86f2d" }));
    marker.position.copy(spacePosition(space, index + 3));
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
