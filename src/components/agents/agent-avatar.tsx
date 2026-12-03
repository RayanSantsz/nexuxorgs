import type { AgentAvatarPose, AgentAvatarView, AgentDefinition } from "@/lib/agents/model";
import { defaultAppearanceFor } from "@/lib/agents/appearance";
import { cn } from "@/lib/utils";

function Hair({ style, color, view }: { style: string; color: string; view: AgentAvatarView }) {
  if (style === "bun") {
    return (
      <g>
        <circle cx="50" cy="18" r="9" fill={color} />
        <path d="M26 45c0-18 10-29 24-29s24 11 24 29c-5-8-13-12-24-12s-19 4-24 12Z" fill={color} />
        {view !== "back" ? (
          <path d="M28 40c4-11 12-17 22-17" stroke="#ffffff18" strokeWidth="2" />
        ) : null}
      </g>
    );
  }
  if (style === "curly") {
    return (
      <g fill={color}>
        <circle cx="32" cy="27" r="10" />
        <circle cx="43" cy="19" r="11" />
        <circle cx="57" cy="19" r="11" />
        <circle cx="68" cy="27" r="10" />
        <circle cx="30" cy="40" r="8" />
        <circle cx="70" cy="40" r="8" />
      </g>
    );
  }
  if (style === "long") {
    return (
      <g fill={color}>
        <path d="M25 47c0-20 10-31 25-31s25 11 25 31v30H64V48c0-8-5-13-14-13s-14 5-14 13v29H25Z" />
        <path d="M24 40c6-15 15-22 26-22s20 7 26 22c-6-7-14-10-26-10s-20 3-26 10Z" opacity=".7" />
      </g>
    );
  }
  if (style === "buzz") {
    return (
      <path d="M27 42c0-16 10-25 23-25s23 9 23 25c-6-7-13-10-23-10s-17 3-23 10Z" fill={color} />
    );
  }
  return (
    <g fill={color}>
      <path d="M26 45c0-18 10-29 24-29s24 11 24 29c-5-9-13-14-24-14s-19 5-24 14Z" />
      {view === "back" ? <path d="M30 40c5-8 11-12 20-12s15 4 20 12v10H30Z" opacity=".85" /> : null}
    </g>
  );
}

function Outfit({ style, color, view }: { style: string; color: string; view: AgentAvatarView }) {
  const shirt = "#e4e8ee";
  return (
    <g>
      <path d="M31 70c2-7 8-12 19-12s17 5 19 12l5 31H26Z" fill={color} />
      {style === "blazer" ? (
        <g>
          <path d="M38 64l12 14 12-14 7 6-8 34H39l-8-34Z" fill="#ffffff12" />
          <path d="M50 78v22" stroke="#00000030" strokeWidth="1.5" />
          <path d="M41 64l9 13-7 8-9-17Z" fill="#ffffff18" />
          <path d="M59 64l-9 13 7 8 9-17Z" fill="#ffffff18" />
          {view !== "back" ? <path d="M50 79l5 5-5 7-5-7Z" fill="#8bb8ff" opacity=".8" /> : null}
        </g>
      ) : style === "shirt" ? (
        <g fill={shirt}>
          <path d="M41 64l9 10 9-10 5 4-8 10H44l-8-10Z" />
          <path d="M50 74v26" stroke="#00000020" strokeWidth="1.5" />
        </g>
      ) : style === "hoodie" ? (
        <g>
          <path d="M37 64c4-6 9-8 13-8s9 2 13 8l-6 8H43Z" fill="#00000018" />
          <path d="M42 73v8M58 73v8" stroke="#e4e8ee" strokeWidth="2" />
          <path d="M34 98h32" stroke="#00000018" strokeWidth="3" />
        </g>
      ) : (
        <g>
          <path d="M50 64v34" stroke="#00000030" strokeWidth="2" />
          <path d="M37 69l13 8 13-8" stroke="#ffffff18" strokeWidth="2" fill="none" />
        </g>
      )}
      <path d="M26 101h48" stroke="#00000012" strokeWidth="2" />
      {view === "back" ? <path d="M34 78h32" stroke="#ffffff10" strokeWidth="2" /> : null}
    </g>
  );
}

function Accessory({ style }: { style: string }) {
  if (style === "glasses") {
    return (
      <g stroke="#111827" strokeWidth="2" fill="none">
        <circle cx="42" cy="47" r="6" fill="#ffffff10" />
        <circle cx="58" cy="47" r="6" fill="#ffffff10" />
        <path d="M48 47h4M36 46l-4-1M64 46l4-1" />
      </g>
    );
  }
  if (style === "headphones") {
    return (
      <g>
        <path d="M32 48c0-12 8-20 18-20s18 8 18 20" stroke="#1f2937" strokeWidth="4" fill="none" />
        <rect x="27" y="46" width="7" height="13" rx="3" fill="#1f2937" />
        <rect x="66" y="46" width="7" height="13" rx="3" fill="#1f2937" />
      </g>
    );
  }
  if (style === "cap") {
    return (
      <g>
        <path d="M28 39c2-13 10-20 22-20s20 7 22 20Z" fill="#263241" />
        <path d="M50 39h24c4 0 5 5 0 6H49Z" fill="#334155" />
      </g>
    );
  }
  if (style === "badge") {
    return (
      <g>
        <circle cx="66" cy="82" r="5" fill="#8bb8ff" />
        <path d="M66 78v8M63 82h6" stroke="#07101d" strokeWidth="1.2" />
      </g>
    );
  }
  return null;
}

export function AgentAvatar({
  agent,
  size = 40,
  view = "front",
  pose = "idle",
  decorative = false,
  className,
}: {
  agent: Pick<AgentDefinition, "id" | "appearance">;
  size?: number;
  view?: AgentAvatarView;
  pose?: AgentAvatarPose;
  decorative?: boolean;
  className?: string;
}) {
  const appearance = agent.appearance || defaultAppearanceFor(agent.id);
  const isBack = view === "back";
  const isSide = view === "side";
  const headShift = isSide ? 4 : 0;
  return (
    <span
      className={cn("agent-avatar-sprite", `pose-${pose}`, `view-${view}`, className)}
      style={{ width: size, height: Math.round(size * 1.18) }}
      aria-hidden={decorative || undefined}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : `Avatar de ${appearance.name || "agente"}`}
    >
      <svg viewBox="0 0 100 118" width="100%" height="100%" focusable="false">
        <ellipse cx="50" cy="110" rx="28" ry="5" fill="#00000030" />
        <g transform={`translate(${headShift} 0)`}>
          <g className="agent-sprite-legs">
            <path d="M38 96h9l2 13H36Z" fill="#202833" />
            <path d="M53 96h9l3 13H55Z" fill="#2a3442" />
            <path d="M34 108h15v4H33Z" fill="#111722" />
            <path d="M53 108h15v4H52Z" fill="#111722" />
          </g>
          <Outfit style={appearance.outfit} color={appearance.outfitColor} view={view} />
          <path d="M45 59h10v9H45Z" fill={appearance.skinTone} />
          <ellipse
            cx="50"
            cy="45"
            rx={appearance.face === "round" ? 17 : appearance.face === "square" ? 15 : 16}
            ry="18"
            fill={appearance.skinTone}
          />
          {!isBack ? (
            <g>
              <circle cx={isSide ? 49 : 44} cy="44" r="1.8" fill="#1b2430" />
              {!isSide ? <circle cx="56" cy="44" r="1.8" fill="#1b2430" /> : null}
              <path
                d="M46 52c2 2 6 2 8 0"
                stroke="#6b3e31"
                strokeWidth="1.4"
                strokeLinecap="round"
                fill="none"
              />
              {isSide ? (
                <path d="M60 46l3 2-3 2" stroke="#b97959" strokeWidth="1.2" fill="none" />
              ) : null}
            </g>
          ) : null}
          <Hair style={appearance.hairStyle} color={appearance.hairColor} view={view} />
          {!isBack ? <Accessory style={appearance.accessory} /> : null}
          <g className="agent-sprite-arms">
            <path d="M31 72c-5 7-6 14-5 20l7 2c1-7 3-13 6-17Z" fill={appearance.outfitColor} />
            <path d="M69 72c5 7 6 14 5 20l-7 2c-1-7-3-13-6-17Z" fill={appearance.outfitColor} />
            <circle cx="31" cy="95" r="4" fill={appearance.skinTone} />
            <circle cx="69" cy="95" r="4" fill={appearance.skinTone} />
          </g>
        </g>
      </svg>
    </span>
  );
}
