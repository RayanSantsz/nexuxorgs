import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface SplineSceneProps {
  scene: string;
  className?: string;
}

function decodeSceneData(scene: string): ArrayBuffer | null {
  if (!scene.startsWith("data:")) return null;
  const separator = scene.indexOf(",");
  if (separator === -1) return null;

  const payload = scene.slice(separator + 1);
  if (!scene.slice(0, separator).endsWith(";base64")) return null;

  const binary = window.atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes.buffer;
}

function LocalCharacter() {
  return (
    <div
      className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute bottom-[12%] left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-cyan-400/20 blur-3xl" />
      <div
        className="relative min-h-[340px] min-w-[220px] max-w-[86%] [perspective:1200px]"
        style={{
          height: "min(620px, 68vh)",
          width: "min(330px, 86%)",
        }}
      >
        <div className="absolute left-1/2 top-[4%] h-[27%] w-[58%] -translate-x-1/2 rotate-y-[-14deg] rounded-[48%_48%_44%_44%] border border-cyan-100/35 bg-[linear-gradient(140deg,#d9f5ff_0%,#50748b_18%,#172937_50%,#05080c_100%)] shadow-[inset_-18px_-22px_30px_rgba(0,0,0,0.65),inset_14px_12px_24px_rgba(255,255,255,0.18),0_24px_70px_rgba(34,211,238,0.16)] [transform:rotateY(-14deg)_rotateX(3deg)]">
          <div className="absolute left-[13%] right-[10%] top-[31%] h-[34%] rounded-[45%] border border-cyan-200/35 bg-[linear-gradient(125deg,#07131c,#164156_48%,#020509)] shadow-[inset_8px_5px_12px_rgba(125,211,252,0.22),inset_-12px_-8px_18px_rgba(0,0,0,0.8)]">
            <div className="absolute left-[22%] top-[34%] h-2 w-2 rounded-full bg-cyan-200 shadow-[0_0_14px_5px_rgba(103,232,249,0.8)]" />
            <div className="absolute right-[22%] top-[34%] h-2 w-2 rounded-full bg-cyan-200 shadow-[0_0_14px_5px_rgba(103,232,249,0.8)]" />
            <div className="absolute bottom-[22%] left-1/2 h-px w-[30%] -translate-x-1/2 bg-cyan-200/60 shadow-[0_0_9px_rgba(103,232,249,0.8)]" />
          </div>
          <div className="absolute -left-[4%] top-[37%] h-[18%] w-[10%] rounded-l-full border border-cyan-100/25 bg-slate-700/80 shadow-[inset_4px_0_7px_rgba(255,255,255,0.18)]" />
          <div className="absolute -right-[4%] top-[37%] h-[18%] w-[10%] rounded-r-full border border-cyan-100/25 bg-slate-700/80 shadow-[inset_-4px_0_7px_rgba(255,255,255,0.18)]" />
        </div>

        <div className="absolute left-1/2 top-[28%] h-[40%] w-[70%] -translate-x-1/2 rounded-[38%_38%_24%_24%] border border-cyan-100/25 bg-[linear-gradient(115deg,#b5d9e5_0%,#345466_18%,#122431_52%,#05090e_100%)] shadow-[inset_18px_10px_24px_rgba(255,255,255,0.16),inset_-22px_-18px_32px_rgba(0,0,0,0.8),0_28px_50px_rgba(8,145,178,0.18)] [transform:rotateY(-8deg)]">
          <div className="absolute left-1/2 top-[14%] h-[29%] w-[48%] -translate-x-1/2 rounded-2xl border border-cyan-200/30 bg-[linear-gradient(135deg,#153749,#071016)] shadow-[inset_4px_4px_12px_rgba(125,211,252,0.2)]">
            <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-200 shadow-[0_0_20px_7px_rgba(34,211,238,0.7)]" />
          </div>
          <div className="absolute bottom-[14%] left-1/2 h-px w-[34%] -translate-x-1/2 bg-cyan-100/45 shadow-[0_0_10px_rgba(103,232,249,0.8)]" />
          <div className="absolute left-[18%] top-[47%] h-[2px] w-[12%] bg-cyan-100/45" />
          <div className="absolute right-[18%] top-[47%] h-[2px] w-[12%] bg-cyan-100/45" />
        </div>

        <div className="absolute left-[5%] top-[33%] h-[34%] w-[16%] rounded-[55%_35%_45%_40%] border border-cyan-100/25 bg-[linear-gradient(110deg,#7395a2,#172c38_65%,#05090d)] shadow-[inset_8px_2px_12px_rgba(255,255,255,0.16),0_12px_25px_rgba(0,0,0,0.45)] [transform:rotate(10deg)_rotateY(-20deg)]" />
        <div className="absolute right-[5%] top-[33%] h-[34%] w-[16%] rounded-[35%_55%_40%_45%] border border-cyan-100/25 bg-[linear-gradient(250deg,#7395a2,#172c38_65%,#05090d)] shadow-[inset_-8px_2px_12px_rgba(255,255,255,0.16),0_12px_25px_rgba(0,0,0,0.45)] [transform:rotate(-10deg)_rotateY(20deg)]" />

        <div className="absolute bottom-[1%] left-[20%] h-[37%] w-[25%] rounded-[30%_30%_18%_18%] border border-cyan-100/20 bg-[linear-gradient(105deg,#6d8b99,#1c3542_46%,#05090e)] shadow-[inset_10px_0_14px_rgba(255,255,255,0.15),inset_-12px_-5px_18px_rgba(0,0,0,0.75)] [transform:rotateY(-12deg)]" />
        <div className="absolute bottom-[1%] right-[20%] h-[37%] w-[25%] rounded-[30%_30%_18%_18%] border border-cyan-100/20 bg-[linear-gradient(255deg,#6d8b99,#1c3542_46%,#05090e)] shadow-[inset_-10px_0_14px_rgba(255,255,255,0.15),inset_12px_-5px_18px_rgba(0,0,0,0.75)] [transform:rotateY(12deg)]" />
        <div className="absolute bottom-0 left-[16%] h-[8%] w-[31%] rounded-full border border-cyan-100/20 bg-[#071018] shadow-[0_8px_18px_rgba(0,0,0,0.8)] [transform:rotate(-5deg)]" />
        <div className="absolute bottom-0 right-[16%] h-[8%] w-[31%] rounded-full border border-cyan-100/20 bg-[#071018] shadow-[0_8px_18px_rgba(0,0,0,0.8)] [transform:rotate(5deg)]" />
      </div>
    </div>
  );
}

export function SplineScene({ scene, className }: SplineSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let disposed = false;
    let app:
      | {
          load: (url: string) => Promise<unknown>;
          start: (array: ArrayBuffer) => void;
          setBackgroundColor?: (color: string) => void;
          dispose?: () => void;
        }
      | undefined;

    void import("@splinetool/runtime")
      .then(({ Application }) => {
        if (disposed || !canvasRef.current) return null;
        app = new Application(canvasRef.current, {
          wasmPath: "/spline-wasm",
          renderer: "webgl",
        });
        const sceneData = decodeSceneData(scene);
        if (sceneData) {
          app.start(sceneData);
          app.setBackgroundColor?.("#050608");
          return;
        }

        return app
          .load(scene, undefined, { mode: "same-origin", credentials: "same-origin" })
          .then(() => {
            app?.setBackgroundColor?.("#050608");
          });
      })
      .then(() => {
        if (!disposed) setStatus("ready");
      })
      .catch(() => {
        if (!disposed) setStatus("error");
      });

    return () => {
      disposed = true;
      app?.dispose?.();
    };
  }, [scene]);

  return (
    <div className={cn("relative h-full w-full", className)}>
      {status !== "ready" ? <LocalCharacter /> : null}
      <canvas
        ref={canvasRef}
        className={cn(
          "relative z-10 block h-full min-h-full w-full min-w-full transition-opacity duration-500",
          status === "ready" ? "opacity-100" : "opacity-0",
        )}
        aria-hidden="true"
      />
    </div>
  );
}
