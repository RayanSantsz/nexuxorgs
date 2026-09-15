import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface SplineSceneProps {
  scene: string;
  className?: string;
}

export function SplineScene({ scene, className }: SplineSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let disposed = false;
    let app:
      | {
          load: (url: string) => Promise<unknown>;
          setBackgroundColor?: (color: string) => void;
          dispose?: () => void;
        }
      | undefined;
    setStatus("loading");

    void import("@splinetool/runtime")
      .then(({ Application }) => {
        if (disposed || !canvasRef.current) return null;
        app = new Application(canvasRef.current);
        return app.load(scene).then(() => {
          // Match the host panel so the scene blends into the full visual area.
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
      <canvas
        ref={canvasRef}
        className="block h-full min-h-full w-full min-w-full"
        aria-hidden="true"
      />
      {status === "loading" ? (
        <div
          className="absolute inset-0 flex items-center justify-center"
          role="status"
          aria-label="Carregando visual"
        >
          <span className="size-7 animate-pulse rounded-full border border-white/30 border-t-white/90" />
        </div>
      ) : null}
      {status === "error" ? (
        <div
          className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle,rgba(56,189,248,0.2),transparent_60%)]"
          aria-hidden="true"
        >
          <span className="size-28 rounded-full border border-white/20 bg-white/10 shadow-[0_0_70px_rgba(56,189,248,0.2)]" />
        </div>
      ) : null}
    </div>
  );
}
