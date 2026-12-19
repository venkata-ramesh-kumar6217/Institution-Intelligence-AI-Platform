"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import { useRef, type ReactNode } from "react";
import type { Group } from "three";

type Variant = "kpi" | "module" | "console";

type ThreeDPanelProps = {
  children: ReactNode;
  variant?: Variant;
  className?: string;
};

function ExtrudedPanel({ variant }: { variant: Variant }) {
  const group = useRef<Group>(null);
  const dimensions =
    variant === "console"
      ? ([4.45, 6.25, 0.28] as [number, number, number])
      : variant === "kpi"
        ? ([3.55, 1.85, 0.24] as [number, number, number])
        : ([3.35, 1.55, 0.22] as [number, number, number]);

  useFrame((state) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    group.current.rotation.y = -0.12 + Math.sin(t * 0.55) * 0.025;
    group.current.rotation.x = 0.055 + Math.cos(t * 0.45) * 0.012;
  });

  return (
    <group ref={group}>
      {/* Rear slab creates the visible extruded side wall. */}
      <RoundedBox args={[dimensions[0] + 0.08, dimensions[1] + 0.08, dimensions[2] + 0.16]} radius={0.16} smoothness={5} position={[0, 0, -0.12]}>
        <meshStandardMaterial color="#071326" metalness={0.82} roughness={0.24} />
      </RoundedBox>
      {/* Front face is a genuine 3D mesh, not a CSS shadow. */}
      <RoundedBox args={dimensions} radius={0.14} smoothness={5}>
        <meshPhysicalMaterial
          color="#102746"
          metalness={0.62}
          roughness={0.22}
          clearcoat={0.9}
          clearcoatRoughness={0.18}
          transparent
          opacity={0.82}
        />
      </RoundedBox>
      <RoundedBox args={[dimensions[0] - 0.12, 0.025, 0.025]} radius={0.01} smoothness={2} position={[0, dimensions[1] / 2 - 0.035, dimensions[2] / 2 + 0.012]}>
        <meshBasicMaterial color="#38d9f5" />
      </RoundedBox>
    </group>
  );
}

export default function ThreeDPanel({
  children,
  variant = "kpi",
  className = "",
}: ThreeDPanelProps) {
  const cameraZ = variant === "console" ? 8.8 : variant === "kpi" ? 5.1 : 4.8;

  return (
    <div className={`relative isolate h-full min-w-0 rounded-2xl p-[5px] ${className}`}>
      <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-2xl" aria-hidden="true">
        <Canvas
          dpr={[1, 1.35]}
          camera={{ position: [0, 0, cameraZ], fov: 40 }}
          gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
          style={{ pointerEvents: "none" }}
        >
          <ambientLight intensity={1.25} />
          <directionalLight position={[3, 4, 5]} intensity={2.1} color="#b9f5ff" />
          <pointLight position={[-3, -1, 3]} intensity={1.1} color="#6d70ff" />
          <ExtrudedPanel variant={variant} />
        </Canvas>
      </div>
      <div className="relative z-10 h-full min-w-0">{children}</div>
    </div>
  );
}
