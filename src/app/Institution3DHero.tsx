"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls, Stars } from "@react-three/drei";
import { Suspense, useRef } from "react";
import type { Group, Mesh } from "three";

type OperationStatus = "idle" | "sending" | "success" | "error";

type Props = {
  status: OperationStatus;
  route: string;
  detail: string;
};

function Core({ status }: { status: OperationStatus }) {
  const core = useRef<Mesh>(null);
  const ringA = useRef<Mesh>(null);
  const ringB = useRef<Mesh>(null);
  const orbit = useRef<Group>(null);
  const active = status === "sending";
  const failed = status === "error";
  const color = failed ? "#fb7185" : status === "success" ? "#34d399" : "#27c9ff";
  const glow = failed ? "#be123c" : status === "success" ? "#047857" : "#075985";

  useFrame((state, delta) => {
    const speed = active ? 1.15 : status === "success" ? 0.42 : 0.22;
    if (core.current) {
      core.current.rotation.y += delta * speed;
      core.current.rotation.x = Math.sin(state.clock.elapsedTime * (active ? 1.2 : 0.35)) * 0.12;
    }
    if (ringA.current) ringA.current.rotation.z += delta * (active ? 0.9 : 0.18);
    if (ringB.current) ringB.current.rotation.x -= delta * (active ? 0.7 : 0.13);
    if (orbit.current) orbit.current.rotation.y += delta * (active ? 1.1 : 0.24);
  });

  return (
    <group>
      <Float speed={active ? 2.2 : 1.25} rotationIntensity={0.18} floatIntensity={0.32}>
        <mesh ref={core}>
          <icosahedronGeometry args={[1.12, 5]} />
          <meshPhysicalMaterial color={color} roughness={0.16} metalness={0.72} transmission={0.12} thickness={0.7} emissive={glow} emissiveIntensity={active ? 1.7 : 0.7} />
        </mesh>
        <mesh scale={1.035}>
          <icosahedronGeometry args={[1.12, 2]} />
          <meshBasicMaterial color={failed ? "#fecdd3" : status === "success" ? "#a7f3d0" : "#a5f3fc"} wireframe transparent opacity={0.18} />
        </mesh>
      </Float>
      <mesh ref={ringA} rotation={[1.05, 0.25, 0.2]}>
        <torusGeometry args={[1.62, 0.018, 12, 180]} />
        <meshStandardMaterial color={color} emissive={glow} emissiveIntensity={active ? 3.2 : 2.2} metalness={0.8} />
      </mesh>
      <mesh ref={ringB} rotation={[0.25, 1.05, 0.75]}>
        <torusGeometry args={[1.88, 0.012, 10, 180]} />
        <meshStandardMaterial color="#a78bfa" emissive="#7c3aed" emissiveIntensity={active ? 3 : 2.1} metalness={0.75} />
      </mesh>
      <group ref={orbit}>
        {[0, 1, 2, 3].map((i) => {
          const angle = (i / 4) * Math.PI * 2;
          return (
            <mesh key={i} position={[Math.cos(angle) * 2.05, Math.sin(angle * 1.4) * 0.48, Math.sin(angle) * 1.1]}>
              <sphereGeometry args={[active ? 0.095 : 0.075, 24, 24]} />
              <meshStandardMaterial color={i % 2 ? "#c4b5fd" : color} emissive={i % 2 ? "#8b5cf6" : glow} emissiveIntensity={active ? 4 : 2.8} />
            </mesh>
          );
        })}
      </group>
      <pointLight position={[2, 2, 3]} intensity={active ? 26 : 18} color={color} distance={8} />
      <pointLight position={[-2, -1, -2]} intensity={12} color="#8b5cf6" distance={7} />
    </group>
  );
}

export default function Institution3DHero({ status, route, detail }: Props) {
  const active = status === "sending";
  const failed = status === "error";
  const successful = status === "success";
  const stateLabel = active ? "REQUEST IN PROGRESS" : failed ? "REQUEST FAILED" : successful ? "RESPONSE RECEIVED" : "LIVE INTELLIGENCE CORE";
  const stateColor = failed ? "text-rose-300 border-rose-300/20 bg-rose-300/[0.07]" : successful ? "text-emerald-200 border-emerald-300/20 bg-emerald-300/[0.07]" : "text-cyan-200 border-cyan-300/20 bg-cyan-300/[0.07]";

  return (
    <section className="iip-3d-hero relative mb-6 grid min-h-[330px] overflow-hidden rounded-[28px] border border-cyan-300/20 bg-[#071329]/80 shadow-[0_25px_90px_rgba(8,145,178,.12)] lg:grid-cols-[1.05fr_.95fr]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_72%_48%,rgba(34,211,238,.15),transparent_34%),radial-gradient(circle_at_90%_15%,rgba(139,92,246,.16),transparent_30%)]" />
      <div className="relative z-10 flex flex-col justify-center p-6 md:p-9">
        <div className={`mb-4 inline-flex w-fit items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-semibold tracking-[0.2em] ${stateColor}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${active ? "animate-ping bg-cyan-300" : failed ? "bg-rose-300" : successful ? "bg-emerald-300" : "animate-pulse bg-emerald-300"}`} />
          {stateLabel}
        </div>
        <h2 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-white md:text-4xl">One intelligent layer for your entire institution.</h2>
        <p className="mt-3 max-w-lg text-sm leading-6 text-slate-300">Watch the dashboard request lifecycle as it is sent to the chat API and the workflow response returns.</p>
        <div className="mt-6 grid gap-2 text-[10px] font-medium tracking-wide text-slate-300 sm:grid-cols-3">
          {["DASHBOARD", "N8N WORKFLOW", "RESPONSE"].map((label, index) => {
            const reached = status === "sending" ? index < 2 : status === "success" ? true : false;
            return <div key={label} className={`rounded-xl border px-3 py-2 ${reached ? "border-cyan-300/30 bg-cyan-300/10 text-cyan-100" : "border-white/10 bg-white/[0.045]"}`}><span className="mr-2 text-cyan-300">0{index + 1}</span>{label}</div>;
          })}
        </div>
        <div className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3">
          <p className="text-[9px] uppercase tracking-[0.18em] text-slate-500">Observed request status</p>
          <p className="mt-1 break-words text-xs font-medium text-cyan-100">{route}</p>
          <p className="mt-1 text-[11px] leading-5 text-slate-400">{detail}</p>
        </div>
      </div>
      <div className="relative min-h-[270px] lg:min-h-[330px]">
        <div className="pointer-events-none absolute inset-x-8 bottom-7 h-10 rounded-full bg-cyan-400/20 blur-2xl" />
        <Canvas camera={{ position: [0, 0, 5.6], fov: 42 }} dpr={[1, 1.6]}>
          <Suspense fallback={null}>
            <ambientLight intensity={0.65} />
            <Stars radius={35} depth={22} count={900} factor={2.1} saturation={0} fade speed={active ? 1.5 : 0.45} />
            <Core status={status} />
            <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={Math.PI / 2.5} maxPolarAngle={Math.PI / 1.7} autoRotate autoRotateSpeed={active ? 1.8 : 0.45} />
          </Suspense>
        </Canvas>
        <div className="pointer-events-none absolute bottom-4 right-5 rounded-lg border border-cyan-300/15 bg-[#061226]/70 px-3 py-2 text-[9px] tracking-[0.18em] text-cyan-200 backdrop-blur">{active ? "WORKFLOW SIGNAL ACTIVE" : failed ? "CHECK REQUEST ERROR" : successful ? "WORKFLOW RESPONSE OK" : "READY FOR AI REQUEST"}</div>
      </div>
    </section>
  );
}
