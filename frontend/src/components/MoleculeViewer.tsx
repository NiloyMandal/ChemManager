"use client";

import {
  useState,
  useMemo,
  useRef,
  useEffect,
  createContext,
  useContext,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  OrbitControls,
  Float,
  ContactShadows,
  Html,
  Center,
  Stars,
  Line,
} from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";
import {
  RotateCw,
  RefreshCcw,
  Maximize,
  Ruler,
  Eye,
  Compass,
  Sparkles,
  Upload,
  Tag,
  Camera,
  Activity,
  Cloud,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { MOLECULES, ELEMENTS } from "./molecularData";
import {
  type APIMolecule,
  type AtomData,
  type BondData,
  type BondOrder,
  type MoleculeData,
  type MoleculeTorsionConfig,
  normalizeBond,
  distance3D,
  angleDeg3D,
  computeBondDipoles,
  computeLonePairPositions,
  applyDihedralRotation,
  parseXYZ,
  parseMolV2000,
} from "@/lib/chemistry/molecule3dEngine";

export type { APIMolecule };

type RenderMode = "ball-stick" | "space-fill" | "stick";
type SceneEnvPreset = "space" | "studio" | "blueprint";
type CameraPreset = "front" | "top" | "side" | "iso";

interface ExtendedMoleculeData extends MoleculeData {
  description?: string;
  torsion?: MoleculeTorsionConfig;
}

// --- Shared WebGL Resources (managed via React to avoid memory leaks) ---

interface SharedResources {
  atomGeometry: THREE.SphereGeometry;
  bondGeometry: THREE.CylinderGeometry;
  coneGeometry: THREE.ConeGeometry;
  lobeGeometry: THREE.SphereGeometry;
  dotGeometry: THREE.SphereGeometry;
  piTorusGeometry: THREE.TorusGeometry;
  baseAtomMaterial: THREE.MeshPhysicalMaterial;
  bondMaterial: THREE.MeshStandardMaterial;
  aromaticBondMaterial: THREE.MeshStandardMaterial;
  lobeMaterial: THREE.MeshPhysicalMaterial;
  piCloudMaterial: THREE.MeshPhysicalMaterial;
}

const SharedResourcesContext = createContext<SharedResources | null>(null);

function useSharedResources(): SharedResources {
  const ctx = useContext(SharedResourcesContext);
  if (!ctx)
    throw new Error(
      "useSharedResources must be used inside SharedResourcesProvider",
    );
  return ctx;
}

/** Creates shared Three.js geometry/material instances and disposes them on unmount. */
function SharedResourcesProvider({ children }: { children: React.ReactNode }) {
  const resources = useMemo<SharedResources>(
    () => ({
      atomGeometry: new THREE.SphereGeometry(1, 32, 32),
      bondGeometry: new THREE.CylinderGeometry(0.1, 0.1, 1, 12),
      coneGeometry: new THREE.ConeGeometry(0.14, 0.36, 12),
      lobeGeometry: new THREE.SphereGeometry(0.32, 20, 20),
      dotGeometry: new THREE.SphereGeometry(0.075, 12, 12),
      piTorusGeometry: new THREE.TorusGeometry(1.15, 0.18, 16, 48),
      baseAtomMaterial: new THREE.MeshPhysicalMaterial({
        roughness: 0.2,
        metalness: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.1,
      }),
      bondMaterial: new THREE.MeshStandardMaterial({
        color: "#64748b",
        roughness: 0.4,
        metalness: 0.5,
      }),
      aromaticBondMaterial: new THREE.MeshStandardMaterial({
        color: "#818cf8",
        roughness: 0.35,
        metalness: 0.45,
      }),
      lobeMaterial: new THREE.MeshPhysicalMaterial({
        color: "#a855f7",
        transparent: true,
        opacity: 0.38,
        roughness: 0.25,
        depthWrite: false,
      }),
      piCloudMaterial: new THREE.MeshPhysicalMaterial({
        color: "#22d3ee",
        emissive: "#6366f1",
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.34,
        roughness: 0.2,
        depthWrite: false,
      }),
    }),
    [],
  );

  useEffect(() => {
    return () => {
      resources.atomGeometry.dispose();
      resources.bondGeometry.dispose();
      resources.coneGeometry.dispose();
      resources.lobeGeometry.dispose();
      resources.dotGeometry.dispose();
      resources.piTorusGeometry.dispose();
      resources.baseAtomMaterial.dispose();
      resources.bondMaterial.dispose();
      resources.aromaticBondMaterial.dispose();
      resources.lobeMaterial.dispose();
      resources.piCloudMaterial.dispose();
    };
  }, [resources]);

  return (
    <SharedResourcesContext.Provider value={resources}>
      {children}
    </SharedResourcesContext.Provider>
  );
}

/** Exposes camera preset snapping & HD PNG snapshot capture safely via useThree(). */
function SceneBridge({
  cameraRequest,
  onRegisterCapture,
}: {
  cameraRequest: { preset: CameraPreset; seq: number } | null;
  onRegisterCapture: (fn: () => string | null) => void;
}) {
  const { gl, scene, camera } = useThree();

  useEffect(() => {
    onRegisterCapture(() => {
      try {
        gl.render(scene, camera);
        return gl.domElement.toDataURL("image/png");
      } catch {
        return null;
      }
    });
  }, [gl, scene, camera, onRegisterCapture]);

  useEffect(() => {
    if (!cameraRequest) return;
    if (cameraRequest.preset === "front") camera.position.set(0, 0, 10);
    else if (cameraRequest.preset === "top") camera.position.set(0, 10, 0.01);
    else if (cameraRequest.preset === "side") camera.position.set(10, 0, 0);
    else camera.position.set(6.5, 5.5, 7.5);
    camera.lookAt(0, 0, 0);
  }, [cameraRequest, camera]);

  return null;
}

function Atom({
  index,
  pos,
  elem,
  explosion,
  renderMode,
  isHovered,
  isSelected,
  showLabel,
  partialCharge,
  showESP,
  vibrate,
  measureMode,
  onHover,
  onSelect,
}: {
  index: number;
  pos: [number, number, number];
  elem: string;
  explosion: number;
  renderMode: RenderMode;
  isHovered: boolean;
  isSelected: boolean;
  showLabel: boolean;
  partialCharge: "delta+" | "delta-" | null;
  showESP: boolean;
  vibrate: boolean;
  measureMode: boolean;
  onHover: (state: boolean) => void;
  onSelect: () => void;
}) {
  const config = ELEMENTS[elem] || ELEMENTS.C;
  const { atomGeometry, baseAtomMaterial } = useSharedResources();
  const meshRef = useRef<THREE.Mesh>(null);
  const espRef = useRef<THREE.Mesh>(null);
  const tempVec = useRef(new THREE.Vector3());

  const targetRadius =
    renderMode === "space-fill"
      ? config.vdwRadius * 0.72
      : renderMode === "stick"
        ? 0.16
        : config.radius;

  useFrame((state, delta) => {
    let vibScale = 1;
    if (vibrate) {
      const freq = elem === "H" ? 13 : 8;
      vibScale = 1 + Math.sin(state.clock.elapsedTime * freq + index * 1.4) * 0.045;
    }
    const targetX = pos[0] * explosion * vibScale;
    const targetY = pos[1] * explosion * vibScale;
    const targetZ = pos[2] * explosion * vibScale;
    tempVec.current.set(targetX, targetY, targetZ);

    if (meshRef.current) {
      meshRef.current.position.lerp(tempVec.current, delta * 10);
    }
    if (espRef.current) {
      espRef.current.position.lerp(tempVec.current, delta * 10);
    }
  });

  const material = useMemo(() => {
    const mat = baseAtomMaterial.clone();
    mat.color.set(config.color);
    return mat;
  }, [config.color, baseAtomMaterial]);

  const espColor =
    partialCharge === "delta-"
      ? "#ef4444"
      : partialCharge === "delta+"
        ? "#3b82f6"
        : "#cbd5e1";

  const espMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: espColor,
      transparent: true,
      opacity: 0.24,
      roughness: 0.3,
      depthWrite: false,
    });
  }, [espColor]);

  useEffect(() => {
    return () => {
      material.dispose();
      espMaterial.dispose();
    };
  }, [material, espMaterial]);

  useEffect(() => {
    if (material) {
      if (isSelected) {
        material.emissive.set("#22d3ee");
        material.emissiveIntensity = 0.95;
      } else if (isHovered) {
        material.emissive.set(config.color);
        material.emissiveIntensity = 0.8;
      } else {
        material.emissive.set("#000000");
        material.emissiveIntensity = 0;
      }
    }
  }, [isHovered, isSelected, config.color, material]);

  const badgePos: [number, number, number] = [
    pos[0] * explosion,
    pos[1] * explosion + targetRadius + 0.28,
    pos[2] * explosion,
  ];

  return (
    <group>
      <mesh
        ref={meshRef}
        castShadow
        receiveShadow
        geometry={atomGeometry}
        material={material}
        scale={targetRadius}
        onClick={(e) => {
          if (measureMode) {
            e.stopPropagation();
            onSelect();
          }
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(true);
        }}
        onPointerOut={() => onHover(false)}
      />
      {showESP && (
        <mesh
          ref={espRef}
          geometry={atomGeometry}
          material={espMaterial}
          scale={config.vdwRadius * 0.88}
        />
      )}
      {(isHovered || isSelected || showLabel || partialCharge) && (
        <Html position={badgePos} center distanceFactor={10} zIndexRange={[100, 0]}>
          <div className="flex items-center gap-1 bg-slate-900/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded border border-white/20 whitespace-nowrap shadow-xl pointer-events-none">
            {isHovered && !showLabel && !isSelected && !partialCharge ? (
              <span>{config.label}</span>
            ) : (
              <>
                <span>
                  {elem}
                  {index + 1}
                </span>
                {partialCharge === "delta+" && (
                  <span className="text-sky-300">δ+</span>
                )}
                {partialCharge === "delta-" && (
                  <span className="text-rose-300">δ−</span>
                )}
              </>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

function BondCylinder({
  start,
  end,
  explosion,
  lateralOffset,
  radiusScale,
  aromatic,
  visible,
}: {
  start: [number, number, number];
  end: [number, number, number];
  explosion: number;
  lateralOffset: number;
  radiusScale: number;
  aromatic?: boolean;
  visible: boolean;
}) {
  const { bondGeometry, bondMaterial, aromaticBondMaterial } = useSharedResources();
  const meshRef = useRef<THREE.Mesh>(null);
  const tempS = useRef(new THREE.Vector3());
  const tempE = useRef(new THREE.Vector3());
  const tempDir = useRef(new THREE.Vector3());
  const tempPos = useRef(new THREE.Vector3());
  const tempPerp = useRef(new THREE.Vector3());
  const tempRef = useRef(new THREE.Vector3(0, 0, 1));
  const tempQuat = useRef(new THREE.Quaternion());
  const upVec = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((_state, delta) => {
    if (!meshRef.current) return;
    if (!visible) {
      meshRef.current.visible = false;
      return;
    }

    const s = tempS.current.set(...start).multiplyScalar(explosion);
    const e = tempE.current.set(...end).multiplyScalar(explosion);
    const direction = tempDir.current.subVectors(e, s);
    const lengthSq = direction.lengthSq();

    if (lengthSq > 0.000001) {
      const length = Math.sqrt(lengthSq);
      const unitDir = direction.normalize();

      tempRef.current.set(
        Math.abs(unitDir.z) < 0.85 ? 0 : 1,
        0,
        Math.abs(unitDir.z) < 0.85 ? 1 : 0,
      );
      tempPerp.current.crossVectors(unitDir, tempRef.current);
      if (tempPerp.current.lengthSq() < 0.0001) {
        tempPerp.current.set(1, 0, 0);
      } else {
        tempPerp.current.normalize();
      }

      const pos = tempPos.current
        .addVectors(s, e)
        .multiplyScalar(0.5)
        .addScaledVector(tempPerp.current, lateralOffset);

      tempQuat.current.setFromUnitVectors(upVec.current.set(0, 1, 0), unitDir);

      meshRef.current.position.lerp(pos, delta * 10);
      meshRef.current.quaternion.slerp(tempQuat.current, delta * 10);
      meshRef.current.scale.set(
        radiusScale,
        aromatic ? length * 0.84 : length,
        radiusScale,
      );
      meshRef.current.visible = true;
    } else {
      meshRef.current.visible = false;
    }
  });

  return (
    <mesh
      ref={meshRef}
      castShadow
      geometry={bondGeometry}
      material={aromatic ? aromaticBondMaterial : bondMaterial}
    />
  );
}

function Bond({
  start,
  end,
  order,
  explosion,
  renderMode,
}: {
  start: [number, number, number];
  end: [number, number, number];
  order: BondOrder;
  explosion: number;
  renderMode: RenderMode;
}) {
  const visible = renderMode !== "space-fill";
  if (order === 2) {
    return (
      <>
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={0.11}
          radiusScale={0.62}
          visible={visible}
        />
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={-0.11}
          radiusScale={0.62}
          visible={visible}
        />
      </>
    );
  }
  if (order === 3) {
    return (
      <>
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={0}
          radiusScale={0.52}
          visible={visible}
        />
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={0.17}
          radiusScale={0.52}
          visible={visible}
        />
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={-0.17}
          radiusScale={0.52}
          visible={visible}
        />
      </>
    );
  }
  if (order === 1.5) {
    return (
      <>
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={0.08}
          radiusScale={0.68}
          visible={visible}
        />
        <BondCylinder
          start={start}
          end={end}
          explosion={explosion}
          lateralOffset={-0.09}
          radiusScale={0.45}
          aromatic
          visible={visible}
        />
      </>
    );
  }
  return (
    <BondCylinder
      start={start}
      end={end}
      explosion={explosion}
      lateralOffset={0}
      radiusScale={renderMode === "stick" ? 1.15 : 1}
      visible={visible}
    />
  );
}

function PiCloudOverlay({
  atoms,
  bonds,
  explosion,
}: {
  atoms: AtomData[];
  bonds: BondData[];
  explosion: number;
}) {
  const { piTorusGeometry, lobeGeometry, piCloudMaterial } = useSharedResources();

  const aromaticAtomPositions = useMemo(() => {
    const idxs = new Set<number>();
    for (const raw of bonds) {
      const { a, b, order } = normalizeBond(raw);
      if (order === 1.5) {
        idxs.add(a);
        idxs.add(b);
      }
    }
    return Array.from(idxs)
      .map((i) => atoms[i]?.pos)
      .filter((p): p is [number, number, number] => Boolean(p));
  }, [atoms, bonds]);

  if (aromaticAtomPositions.length >= 5) {
    const cx =
      aromaticAtomPositions.reduce((s, p) => s + p[0], 0) /
      aromaticAtomPositions.length;
    const cy =
      aromaticAtomPositions.reduce((s, p) => s + p[1], 0) /
      aromaticAtomPositions.length;
    const cz =
      aromaticAtomPositions.reduce((s, p) => s + p[2], 0) /
      aromaticAtomPositions.length;
    return (
      <group>
        <mesh
          geometry={piTorusGeometry}
          material={piCloudMaterial}
          position={[cx * explosion, cy * explosion, cz * explosion + 0.55]}
          scale={explosion}
        />
        <mesh
          geometry={piTorusGeometry}
          material={piCloudMaterial}
          position={[cx * explosion, cy * explosion, cz * explosion - 0.55]}
          scale={explosion}
        />
      </group>
    );
  }

  const multipleBonds = bonds
    .map(normalizeBond)
    .filter((b) => b.order >= 2 && atoms[b.a] && atoms[b.b]);

  return (
    <group>
      {multipleBonds.map((b, i) => {
        const pA = atoms[b.a].pos;
        const pB = atoms[b.b].pos;
        const mx = ((pA[0] + pB[0]) / 2) * explosion;
        const my = ((pA[1] + pB[1]) / 2) * explosion;
        const mz = ((pA[2] + pB[2]) / 2) * explosion;
        return (
          <group key={`pi-${i}`}>
            <mesh
              geometry={lobeGeometry}
              material={piCloudMaterial}
              position={[mx, my + 0.45, mz]}
              scale={[1.8, 0.7, 0.7]}
            />
            <mesh
              geometry={lobeGeometry}
              material={piCloudMaterial}
              position={[mx, my - 0.45, mz]}
              scale={[1.8, 0.7, 0.7]}
            />
          </group>
        );
      })}
    </group>
  );
}

function LonePairLobeMesh({
  atomPos,
  direction,
  explosion,
}: {
  atomPos: [number, number, number];
  direction: [number, number, number];
  explosion: number;
}) {
  const { lobeGeometry, dotGeometry, lobeMaterial } = useSharedResources();
  const base: [number, number, number] = [
    atomPos[0] * explosion + direction[0] * 0.95,
    atomPos[1] * explosion + direction[1] * 0.95,
    atomPos[2] * explosion + direction[2] * 0.95,
  ];

  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(...direction).normalize(),
    );
    return q;
  }, [direction]);

  return (
    <group position={base} quaternion={quat}>
      <mesh geometry={lobeGeometry} material={lobeMaterial} scale={[1, 1.65, 1]} />
      <mesh geometry={dotGeometry} position={[-0.1, 0.28, 0]}>
        <meshStandardMaterial color="#e879f9" emissive="#a855f7" emissiveIntensity={1} />
      </mesh>
      <mesh geometry={dotGeometry} position={[0.1, 0.28, 0]}>
        <meshStandardMaterial color="#e879f9" emissive="#a855f7" emissiveIntensity={1} />
      </mesh>
    </group>
  );
}

function NetDipoleArrow({
  netVector,
  netMagnitude,
}: {
  netVector: [number, number, number];
  netMagnitude: number;
}) {
  const { coneGeometry } = useSharedResources();
  const len = Math.min(2.6, Math.max(1.0, netMagnitude * 0.85));
  const dir = useMemo(
    () => new THREE.Vector3(...netVector).normalize(),
    [netVector],
  );
  const start: [number, number, number] = [
    -dir.x * len * 0.5,
    -dir.y * len * 0.5,
    -dir.z * len * 0.5,
  ];
  const end: [number, number, number] = [
    dir.x * len * 0.5,
    dir.y * len * 0.5,
    dir.z * len * 0.5,
  ];
  const quat = useMemo(() => {
    const q = new THREE.Quaternion();
    q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    return q;
  }, [dir]);

  return (
    <group>
      <Line points={[start, end]} color="#f59e0b" lineWidth={4} />
      <mesh position={end} quaternion={quat} geometry={coneGeometry} scale={1.35}>
        <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={0.6} />
      </mesh>
      <Html position={[end[0], end[1] + 0.35, end[2]]} center distanceFactor={10}>
        <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold whitespace-nowrap shadow">
          Net Dipole
        </span>
      </Html>
    </group>
  );
}

// --- Renderer ---

function MoleculeRenderer({
  data,
  explosion,
  renderMode,
  showLabels,
  showLonePairs,
  showDipoles,
  showESP,
  showPiCloud,
  vibrate,
  measureMode,
  selectedAtoms,
  onToggleMeasureAtom,
}: {
  data: ExtendedMoleculeData;
  explosion: number;
  renderMode: RenderMode;
  showLabels: boolean;
  showLonePairs: boolean;
  showDipoles: boolean;
  showESP: boolean;
  showPiCloud: boolean;
  vibrate: boolean;
  measureMode: boolean;
  selectedAtoms: number[];
  onToggleMeasureAtom: (idx: number) => void;
}) {
  const [hoveredAtom, setHoveredAtom] = useState<number | null>(null);

  const dipoleInfo = useMemo(
    () =>
      showDipoles || showESP
        ? computeBondDipoles(data.atoms, data.bonds)
        : null,
    [showDipoles, showESP, data.atoms, data.bonds],
  );

  const lonePairs = useMemo(
    () => (showLonePairs ? computeLonePairPositions(data.atoms, data.bonds) : []),
    [showLonePairs, data.atoms, data.bonds],
  );

  const measurePos = (idx: number): [number, number, number] => {
    const p = data.atoms[idx].pos;
    return [p[0] * explosion, p[1] * explosion, p[2] * explosion];
  };

  return (
    <group>
      <Center>
        {data.atoms.map((atom, idx) => (
          <Atom
            key={`atom-${idx}`}
            index={idx}
            pos={atom.pos}
            elem={atom.elem}
            explosion={explosion}
            renderMode={renderMode}
            isHovered={hoveredAtom === idx}
            isSelected={selectedAtoms.includes(idx)}
            showLabel={showLabels}
            partialCharge={
              showDipoles ? (dipoleInfo?.partialCharges[idx] ?? null) : null
            }
            showESP={showESP}
            vibrate={vibrate}
            measureMode={measureMode}
            onHover={(hovering) => setHoveredAtom(hovering ? idx : null)}
            onSelect={() => onToggleMeasureAtom(idx)}
          />
        ))}

        {data.bonds.map((rawBond, idx) => {
          const { a, b, order } = normalizeBond(rawBond);
          const atomA = data.atoms[a];
          const atomB = data.atoms[b];
          if (!atomA || !atomB) return null;
          return (
            <Bond
              key={`bond-${idx}`}
              start={atomA.pos}
              end={atomB.pos}
              order={order}
              explosion={explosion}
              renderMode={renderMode}
            />
          );
        })}

        {showPiCloud && (
          <PiCloudOverlay
            atoms={data.atoms}
            bonds={data.bonds}
            explosion={explosion}
          />
        )}

        {showLonePairs &&
          lonePairs.map((lp, idx) => (
            <LonePairLobeMesh
              key={`lp-${idx}`}
              atomPos={lp.atomPos}
              direction={lp.direction}
              explosion={explosion}
            />
          ))}

        {showDipoles &&
          dipoleInfo?.bondDipoles.map((bd, idx) => (
            <Line
              key={`bd-${idx}`}
              points={[
                [bd.from[0] * explosion, bd.from[1] * explosion, bd.from[2] * explosion],
                [bd.to[0] * explosion, bd.to[1] * explosion, bd.to[2] * explosion],
              ]}
              color="#38bdf8"
              lineWidth={2}
              dashed
              dashSize={0.18}
              gapSize={0.12}
            />
          ))}

        {showDipoles && dipoleInfo?.isPolar && (
          <NetDipoleArrow
            netVector={dipoleInfo.netVector}
            netMagnitude={dipoleInfo.netMagnitude}
          />
        )}

        {measureMode &&
          selectedAtoms.length >= 2 &&
          data.atoms[selectedAtoms[0]] &&
          data.atoms[selectedAtoms[1]] && (
            <>
              <Line
                points={[measurePos(selectedAtoms[0]), measurePos(selectedAtoms[1])]}
                color="#22d3ee"
                lineWidth={3}
                dashed
                dashSize={0.18}
                gapSize={0.1}
              />
              <Html
                position={[
                  (measurePos(selectedAtoms[0])[0] + measurePos(selectedAtoms[1])[0]) / 2,
                  (measurePos(selectedAtoms[0])[1] + measurePos(selectedAtoms[1])[1]) / 2 + 0.2,
                  (measurePos(selectedAtoms[0])[2] + measurePos(selectedAtoms[1])[2]) / 2,
                ]}
                center
                distanceFactor={10}>
                <span className="px-2 py-0.5 rounded bg-cyan-500 text-slate-950 text-[10px] font-bold shadow whitespace-nowrap">
                  {distance3D(
                    data.atoms[selectedAtoms[0]].pos,
                    data.atoms[selectedAtoms[1]].pos,
                  ).toFixed(2)}{" "}
                  Å
                </span>
              </Html>
            </>
          )}

        {measureMode &&
          selectedAtoms.length === 3 &&
          data.atoms[selectedAtoms[1]] &&
          data.atoms[selectedAtoms[2]] && (
            <>
              <Line
                points={[measurePos(selectedAtoms[1]), measurePos(selectedAtoms[2])]}
                color="#22d3ee"
                lineWidth={3}
                dashed
                dashSize={0.18}
                gapSize={0.1}
              />
              <Html
                position={[
                  measurePos(selectedAtoms[1])[0],
                  measurePos(selectedAtoms[1])[1] - 0.35,
                  measurePos(selectedAtoms[1])[2],
                ]}
                center
                distanceFactor={10}>
                <span className="px-2 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px] font-bold shadow whitespace-nowrap">
                  ∠{" "}
                  {angleDeg3D(
                    data.atoms[selectedAtoms[0]].pos,
                    data.atoms[selectedAtoms[1]].pos,
                    data.atoms[selectedAtoms[2]].pos,
                  ).toFixed(1)}
                  °
                </span>
              </Html>
            </>
          )}
      </Center>
    </group>
  );
}

// --- UI Components ---

const Legend = ({
  atoms,
  lightMode,
}: {
  atoms: AtomData[];
  lightMode: boolean;
}) => {
  const uniqueElements = useMemo(() => {
    const elems = new Set(atoms.map((a) => a.elem));
    return Array.from(elems).map((e) => ELEMENTS[e] || ELEMENTS.C);
  }, [atoms]);

  return (
    <div
      className={`hidden sm:block absolute bottom-4 left-4 z-10 backdrop-blur-md p-3 rounded-xl border shadow-lg max-h-44 overflow-y-auto ${
        lightMode
          ? "bg-white/85 border-slate-300 text-slate-800"
          : "bg-slate-900/70 border-slate-700/50 text-slate-200"
      }`}>
      <h3 className="text-[10px] font-bold text-slate-400 uppercase mb-1.5 tracking-wider">
        CPK Legend
      </h3>
      <div className="flex flex-col gap-1.5">
        {uniqueElements.map((el) => (
          <div key={el.label} className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded-full shadow border border-slate-400/40"
              style={{ backgroundColor: el.color }}
            />
            <span className="text-xs">{el.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// --- Main Viewer Component ---

export default function MoleculeViewer({
  molecules: apiMolecules,
  selectedMoleculeName,
  compact = false,
  initialCustomMolecule = null,
}: {
  molecules?: APIMolecule[];
  selectedMoleculeName?: string;
  compact?: boolean;
  initialCustomMolecule?: APIMolecule | null;
} = {}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const captureFnRef = useRef<(() => string | null) | null>(null);

  const [importedMolecules, setImportedMolecules] = useState<
    Record<string, ExtendedMoleculeData>
  >({});
  const [importError, setImportError] = useState<string | null>(null);

  const moleculeMap = useMemo(() => {
    const base: Record<string, ExtendedMoleculeData> = {};

    if (apiMolecules && apiMolecules.length > 0) {
      for (const mol of apiMolecules) {
        if (mol.atoms_data && mol.atoms_data.length > 0) {
          const key = mol.name.toLowerCase().replace(/\s+/g, "_");
          base[key] = {
            name: mol.name,
            formula: mol.formula || mol.name,
            description: mol.description,
            atoms: mol.atoms_data.map((a) => ({ elem: a.elem, pos: a.pos })),
            bonds: (mol.bonds_data || []) as BondData[],
            torsion: mol.torsion,
          };
        }
      }
    }

    if (Object.keys(base).length === 0) {
      for (const [key, mol] of Object.entries(MOLECULES)) {
        base[key] = mol;
      }
    }

    if (initialCustomMolecule?.atoms_data?.length) {
      const customKey =
        initialCustomMolecule.name.toLowerCase().replace(/\s+/g, "_") ||
        "custom_sketch";
      base[customKey] = {
        name: initialCustomMolecule.name,
        formula: initialCustomMolecule.formula || initialCustomMolecule.name,
        description: initialCustomMolecule.description,
        atoms: initialCustomMolecule.atoms_data.map((a) => ({
          elem: a.elem,
          pos: a.pos,
        })),
        bonds: (initialCustomMolecule.bonds_data || []) as BondData[],
        torsion: initialCustomMolecule.torsion,
      };
    }

    return { ...base, ...importedMolecules };
  }, [apiMolecules, initialCustomMolecule, importedMolecules]);

  const moleculeKeys = useMemo(() => Object.keys(moleculeMap), [moleculeMap]);
  const [activeMolecule, setActiveMolecule] = useState<string>(
    moleculeKeys[0] || "benzene",
  );

  useEffect(() => {
    if (initialCustomMolecule?.atoms_data?.length) {
      const key =
        initialCustomMolecule.name.toLowerCase().replace(/\s+/g, "_") ||
        "custom_sketch";
      if (moleculeMap[key]) {
        setActiveMolecule(key);
        setExplosion(1);
        setSelectedAtoms([]);
        setTorsionAngle(0);
      }
    }
  }, [initialCustomMolecule, moleculeMap]);

  useEffect(() => {
    if (!selectedMoleculeName) return;
    const normalized = selectedMoleculeName.toLowerCase().replace(/\s+/g, "_");
    const matchedKey =
      moleculeMap[normalized]
        ? normalized
        : moleculeKeys.find(
            (k) =>
              k.toLowerCase() === selectedMoleculeName.toLowerCase() ||
              moleculeMap[k].name.toLowerCase() ===
                selectedMoleculeName.toLowerCase(),
          );
    if (matchedKey) {
      setActiveMolecule(matchedKey);
      setExplosion(1);
      setSelectedAtoms([]);
      setTorsionAngle(0);
    }
  }, [selectedMoleculeName, moleculeMap, moleculeKeys]);

  useEffect(() => {
    if (moleculeKeys.length > 0 && !moleculeMap[activeMolecule]) {
      setActiveMolecule(moleculeKeys[0]);
    }
  }, [moleculeKeys, moleculeMap, activeMolecule]);

  const [autoRotate, setAutoRotate] = useState(true);
  const [explosion, setExplosion] = useState(1);
  const [renderMode, setRenderMode] = useState<RenderMode>("ball-stick");
  const [envPreset, setEnvPreset] = useState<SceneEnvPreset>("space");
  const [cinemaMode, setCinemaMode] = useState(false);

  const [showLabels, setShowLabels] = useState(false);
  const [showLonePairs, setShowLonePairs] = useState(false);
  const [showDipoles, setShowDipoles] = useState(false);
  const [showESP, setShowESP] = useState(false);
  const [showPiCloud, setShowPiCloud] = useState(false);
  const [vibrate, setVibrate] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [selectedAtoms, setSelectedAtoms] = useState<number[]>([]);
  const [torsionAngle, setTorsionAngle] = useState(0);
  const [cameraRequest, setCameraRequest] = useState<{
    preset: CameraPreset;
    seq: number;
  } | null>(null);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const controlsRef = useRef<any>(null);

  const baseMoleculeData =
    moleculeMap[activeMolecule] || Object.values(moleculeMap)[0];

  const displayMoleculeData = useMemo<ExtendedMoleculeData>(() => {
    if (!baseMoleculeData?.torsion) return baseMoleculeData;
    return {
      ...baseMoleculeData,
      atoms: applyDihedralRotation(
        baseMoleculeData.atoms,
        baseMoleculeData.torsion,
        torsionAngle,
      ),
    };
  }, [baseMoleculeData, torsionAngle]);

  const dipoleSummary = useMemo(
    () =>
      computeBondDipoles(displayMoleculeData.atoms, displayMoleculeData.bonds),
    [displayMoleculeData.atoms, displayMoleculeData.bonds],
  );

  const handleToggleMeasureAtom = (idx: number) => {
    setSelectedAtoms((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 3) return [idx];
      return [...prev, idx];
    });
  };

  const handleResetCamera = () => {
    if (
      controlsRef.current &&
      typeof controlsRef.current.reset === "function"
    ) {
      controlsRef.current.reset();
    }
  };

  const handleSnapshot = () => {
    const dataUrl = captureFnRef.current?.();
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${displayMoleculeData.name.toLowerCase().replace(/\s+/g, "-")}-3d.png`;
    a.click();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImportError(null);
    try {
      const content = await file.text();
      const baseName = file.name.replace(/\.(xyz|mol|sdf)$/i, "");
      const parsed =
        file.name.toLowerCase().endsWith(".xyz")
          ? parseXYZ(content, baseName)
          : parseMolV2000(content, baseName);
      const key = `import_${Date.now()}`;
      setImportedMolecules((prev) => ({ ...prev, [key]: parsed }));
      setActiveMolecule(key);
      setSelectedAtoms([]);
      setTorsionAngle(0);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : "Failed to parse structure file.",
      );
    }
  };

  const measuredDistance =
    selectedAtoms.length >= 2 &&
    displayMoleculeData.atoms[selectedAtoms[0]] &&
    displayMoleculeData.atoms[selectedAtoms[1]]
      ? distance3D(
          displayMoleculeData.atoms[selectedAtoms[0]].pos,
          displayMoleculeData.atoms[selectedAtoms[1]].pos,
        )
      : null;

  const measuredAngle =
    selectedAtoms.length === 3 &&
    displayMoleculeData.atoms[selectedAtoms[0]] &&
    displayMoleculeData.atoms[selectedAtoms[1]] &&
    displayMoleculeData.atoms[selectedAtoms[2]]
      ? angleDeg3D(
          displayMoleculeData.atoms[selectedAtoms[0]].pos,
          displayMoleculeData.atoms[selectedAtoms[1]].pos,
          displayMoleculeData.atoms[selectedAtoms[2]].pos,
        )
      : null;

  const stericBarrierKj = displayMoleculeData.torsion
    ? (
        (displayMoleculeData.torsion.barrierKj / 2) *
        (1 - Math.cos((3 * torsionAngle * Math.PI) / 180))
      ).toFixed(1)
    : null;

  const isStudioEnv = envPreset === "studio";
  const bgStyle =
    envPreset === "studio"
      ? "bg-gradient-to-br from-slate-100 via-white to-slate-200 text-slate-900"
      : envPreset === "blueprint"
        ? "bg-[#071426] text-slate-100"
        : "bg-slate-950 text-slate-100";

  return (
    <div
      className={`flex flex-col ${
        compact ? "h-[520px] rounded-xl" : "h-screen"
      } w-full ${bgStyle} relative overflow-hidden`}>
      {envPreset === "space" && (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black -z-10" />
      )}

      {cinemaMode && (
        <button
          type="button"
          onClick={() => setCinemaMode(false)}
          className="absolute top-3 right-3 z-30 px-3 py-1.5 rounded-xl bg-slate-900/85 border border-slate-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg">
          <Minimize2 className="w-3.5 h-3.5" /> Exit Cinema
        </button>
      )}

      {/* --- TOP LEFT: Header, Environment & Molecule Selector --- */}
      {!cinemaMode && (
        <div className="absolute top-3 left-3 z-20 flex flex-col gap-2 max-w-[250px] sm:max-w-md">
          <div
            className={`backdrop-blur-xl px-3.5 py-2.5 rounded-2xl border shadow-2xl flex items-center justify-between gap-2 ${
              isStudioEnv
                ? "bg-white/85 border-slate-200"
                : "bg-slate-900/70 border-slate-700/50"
            }`}>
            <h1 className="text-base sm:text-lg font-bold bg-gradient-to-r from-blue-500 to-indigo-500 bg-clip-text text-transparent">
              3D Molecule Studio
            </h1>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xyz,.mol,.sdf"
              className="hidden"
              onChange={handleFileUpload}
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-[11px] font-medium flex items-center gap-1"
                title="Import .xyz or .mol/.sdf file">
                <Upload className="w-3 h-3" /> Import
              </button>
              <button
                type="button"
                onClick={handleSnapshot}
                className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white"
                title="Download HD PNG Snapshot">
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Environment Switcher */}
          <div className="flex flex-wrap items-center gap-1 backdrop-blur-md bg-slate-900/75 p-1 rounded-xl border border-slate-700/60 w-fit">
            {(
              [
                { id: "space", label: "Space" },
                { id: "studio", label: "Studio" },
                { id: "blueprint", label: "Blueprint" },
              ] as const
            ).map((env) => (
              <button
                key={env.id}
                type="button"
                onClick={() => setEnvPreset(env.id)}
                className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                  envPreset === env.id
                    ? "bg-blue-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}>
                {env.label}
              </button>
            ))}
            <span className="h-3 w-px bg-slate-700 mx-0.5" />
            {(["front", "top", "side", "iso"] as CameraPreset[]).map((cam) => (
              <button
                key={cam}
                type="button"
                onClick={() =>
                  setCameraRequest((prev) => ({
                    preset: cam,
                    seq: (prev?.seq ?? 0) + 1,
                  }))
                }
                className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase text-slate-300 hover:bg-slate-800">
                {cam}
              </button>
            ))}
          </div>

          {importError && (
            <div className="px-3 py-1.5 rounded-lg bg-red-950/90 border border-red-500/50 text-red-200 text-xs">
              {importError}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
            {moleculeKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setActiveMolecule(key);
                  setExplosion(1);
                  setSelectedAtoms([]);
                  setTorsionAngle(0);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                  activeMolecule === key
                    ? "bg-blue-600 border-blue-500 text-white shadow"
                    : isStudioEnv
                      ? "bg-white/85 border-slate-300 text-slate-700 hover:bg-white"
                      : "bg-slate-800/65 border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}>
                {moleculeMap[key].name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* --- TOP RIGHT: Info + Mode Toggles --- */}
      {!cinemaMode && (
        <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2 max-w-[270px]">
          <div
            className={`backdrop-blur-xl p-3 rounded-xl border shadow-xl w-full ${
              isStudioEnv
                ? "bg-white/85 border-slate-200 text-slate-900"
                : "bg-slate-900/75 border-slate-700/50 text-slate-100"
            }`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xl font-mono font-bold">
                {displayMoleculeData.formula}
              </span>
              <div className="flex items-center gap-1.5">
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    dipoleSummary.isPolar
                      ? "bg-amber-500/20 text-amber-500 border border-amber-500/40"
                      : "bg-slate-500/20 text-slate-400 border border-slate-500/30"
                  }`}>
                  {dipoleSummary.isPolar ? "Polar" : "Nonpolar"}
                </span>
                <button
                  type="button"
                  onClick={() => setCinemaMode(true)}
                  title="Cinema Mode (Hide HUD)"
                  className="p-1 rounded hover:bg-slate-500/20 text-slate-400">
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            {displayMoleculeData.description && (
              <p className="text-[11px] opacity-80 mb-1.5 leading-snug">
                {displayMoleculeData.description}
              </p>
            )}
            <div className="flex justify-between text-[11px] opacity-70 pt-1 border-t border-slate-500/20">
              <span>Atoms: {displayMoleculeData.atoms.length}</span>
              <span>Bonds: {displayMoleculeData.bonds.length}</span>
            </div>
          </div>

          <div className="backdrop-blur-md bg-slate-900/80 p-1 rounded-xl border border-slate-700/60 flex gap-1">
            {[
              { id: "ball-stick" as RenderMode, label: "Ball & Stick" },
              { id: "space-fill" as RenderMode, label: "VdW" },
              { id: "stick" as RenderMode, label: "Stick" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setRenderMode(m.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  renderMode === m.id
                    ? "bg-indigo-600 text-white"
                    : "text-slate-300 hover:text-white"
                }`}>
                {m.label}
              </button>
            ))}
          </div>

          <div className="backdrop-blur-md bg-slate-900/80 p-1.5 rounded-xl border border-slate-700/60 flex flex-wrap justify-end gap-1">
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                showLabels
                  ? "bg-blue-500/25 border-blue-400 text-blue-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              <Tag className="w-3 h-3" /> Labels
            </button>
            <button
              type="button"
              onClick={() => setShowLonePairs((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                showLonePairs
                  ? "bg-purple-500/25 border-purple-400 text-purple-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              <Sparkles className="w-3 h-3" /> Lone Pairs
            </button>
            <button
              type="button"
              onClick={() => setShowDipoles((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                showDipoles
                  ? "bg-amber-500/25 border-amber-400 text-amber-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              <Compass className="w-3 h-3" /> Dipoles
            </button>
            <button
              type="button"
              onClick={() => setShowESP((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                showESP
                  ? "bg-rose-500/25 border-rose-400 text-rose-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              <Cloud className="w-3 h-3" /> ESP
            </button>
            <button
              type="button"
              onClick={() => setShowPiCloud((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                showPiCloud
                  ? "bg-cyan-500/25 border-cyan-400 text-cyan-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              π-Cloud
            </button>
            <button
              type="button"
              onClick={() => setVibrate((v) => !v)}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                vibrate
                  ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              <Activity className="w-3 h-3" /> Vibrate
            </button>
            <button
              type="button"
              onClick={() => {
                setMeasureMode((v) => !v);
                setSelectedAtoms([]);
              }}
              className={`px-2 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 border ${
                measureMode
                  ? "bg-cyan-500/25 border-cyan-400 text-cyan-200"
                  : "bg-slate-800/70 border-slate-700 text-slate-300"
              }`}>
              <Ruler className="w-3 h-3" /> Measure
            </button>
          </div>

          {measureMode && (
            <div className="backdrop-blur-md bg-cyan-950/90 border border-cyan-500/50 rounded-xl px-3 py-2 text-[11px] text-cyan-100 w-full space-y-1">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> Click 2–3 atoms
                </span>
                {selectedAtoms.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedAtoms([])}
                    className="text-cyan-300 hover:underline text-[10px]">
                    Clear
                  </button>
                )}
              </div>
              {measuredDistance !== null && (
                <p>Bond/Atom Distance: {measuredDistance.toFixed(2)} Å</p>
              )}
              {measuredAngle !== null && (
                <p>Bond Angle: {measuredAngle.toFixed(1)}°</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* --- BOTTOM CONTROLS --- */}
      {!cinemaMode && (
        <div className="absolute bottom-3 right-3 z-20 flex flex-col gap-2.5 items-end">
          {displayMoleculeData.torsion && (
            <div className="backdrop-blur-md bg-slate-900/80 p-2.5 rounded-xl border border-indigo-500/40 shadow-lg flex flex-col gap-1 min-w-[210px] text-slate-100">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-indigo-300">
                <span>{displayMoleculeData.torsion.label}</span>
                <span>{torsionAngle}°</span>
              </div>
              <input
                type="range"
                min="0"
                max="360"
                step="5"
                value={torsionAngle}
                onChange={(e) => setTorsionAngle(Number(e.target.value))}
                className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-400"
              />
              <div className="flex justify-between text-[10px] text-slate-300">
                <span>
                  {torsionAngle % 120 >= 35 && torsionAngle % 120 <= 85
                    ? "Eclipsed (High Energy)"
                    : "Staggered (Low Energy)"}
                </span>
                <span className="font-mono text-amber-300">
                  +{stericBarrierKj} kJ/mol
                </span>
              </div>
            </div>
          )}

          <div className="backdrop-blur-md bg-slate-900/75 p-2.5 rounded-xl border border-slate-700/50 shadow-lg flex items-center gap-3 text-slate-100">
            <Maximize className="w-4 h-4 text-slate-400" />
            <div className="flex flex-col gap-1">
              <label className="text-[10px] uppercase font-bold text-slate-400">
                Exploded View
              </label>
              <input
                type="range"
                min="1"
                max="3"
                step="0.1"
                value={explosion}
                onChange={(e) => setExplosion(parseFloat(e.target.value))}
                className="w-28 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleResetCamera}
              className="p-2.5 rounded-full bg-slate-800/75 border border-slate-700 text-slate-200 hover:bg-slate-700 transition-all"
              title="Reset Camera">
              <RefreshCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate(!autoRotate)}
              className={`p-2.5 rounded-full border transition-all ${
                autoRotate
                  ? "bg-blue-600/30 border-blue-500 text-blue-300"
                  : "bg-slate-800/75 border-slate-700 text-slate-300"
              }`}
              title="Toggle Auto-Rotate">
              <RotateCw
                className={`w-4 h-4 ${autoRotate ? "animate-spin" : ""}`}
                style={{ animationDuration: "4s" }}
              />
            </button>
          </div>
        </div>
      )}

      {!cinemaMode && (
        <Legend atoms={displayMoleculeData.atoms} lightMode={isStudioEnv} />
      )}

      {/* --- 3D SCENE --- */}
      <Canvas
        shadows
        camera={{ position: [0, 0, 10], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ preserveDrawingBuffer: true }}>
        <ambientLight intensity={isStudioEnv ? 0.75 : 0.4} />
        <spotLight
          position={[10, 10, 10]}
          angle={0.5}
          penumbra={1}
          intensity={isStudioEnv ? 2.4 : 2}
          castShadow
          color="#ffffff"
        />
        <pointLight position={[-10, -10, -5]} intensity={1} color="#3b82f6" />

        {envPreset === "space" && (
          <Stars
            radius={100}
            depth={50}
            count={2000}
            factor={4}
            saturation={0}
            fade
            speed={0.5}
          />
        )}

        {envPreset === "blueprint" && (
          <gridHelper
            args={[24, 24, "#1d4ed8", "#1e3a8a"]}
            position={[0, -3.5, 0]}
          />
        )}

        <SceneBridge
          cameraRequest={cameraRequest}
          onRegisterCapture={(fn) => {
            captureFnRef.current = fn;
          }}
        />

        <SharedResourcesProvider>
          <Float speed={2} rotationIntensity={0.18} floatIntensity={0.18}>
            <MoleculeRenderer
              data={displayMoleculeData}
              explosion={explosion}
              renderMode={renderMode}
              showLabels={showLabels}
              showLonePairs={showLonePairs}
              showDipoles={showDipoles}
              showESP={showESP}
              showPiCloud={showPiCloud}
              vibrate={vibrate}
              measureMode={measureMode}
              selectedAtoms={selectedAtoms}
              onToggleMeasureAtom={handleToggleMeasureAtom}
            />
          </Float>

          {envPreset !== "studio" && (
            <EffectComposer enableNormalPass={false}>
              <Bloom
                luminanceThreshold={0.4}
                mipmapBlur
                intensity={0.3}
                radius={0.3}
              />
            </EffectComposer>
          )}

          <ContactShadows
            position={[0, -5, 0]}
            opacity={isStudioEnv ? 0.25 : 0.4}
            scale={20}
            blur={1.5}
            far={5}
            color="#000000"
          />
          <directionalLight position={[10, 10, 5]} intensity={0.8} />
          <directionalLight position={[-10, -10, -5]} intensity={0.3} />

          <OrbitControls
            ref={controlsRef}
            autoRotate={autoRotate && !measureMode}
            autoRotateSpeed={0.5}
            minDistance={4}
            maxDistance={30}
            enablePan={false}
          />
        </SharedResourcesProvider>
      </Canvas>
    </div>
  );
}
