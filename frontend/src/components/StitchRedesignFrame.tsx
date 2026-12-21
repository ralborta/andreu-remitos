"use client";

import { StitchFrame } from "./StitchFrame";
import { stitchRedesignFor } from "@/lib/stitch-redesign";

export function StitchRedesignFrame({ path }: { path: string }) {
  const screen = stitchRedesignFor(path);
  if (!screen) return null;
  const iframeTitle = path.startsWith("/marketing") ? screen.title : `${screen.title} — Stitch`;
  return <StitchFrame src={screen.src} title={iframeTitle} key={path} />;
}
