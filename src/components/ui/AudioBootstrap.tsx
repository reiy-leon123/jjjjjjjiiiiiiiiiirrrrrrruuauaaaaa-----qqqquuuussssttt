"use client";

import { useEffect, useRef } from "react";
import { audioEngine } from "@/lib/audio";

interface AudioBootstrapProps {
  availableTracks: string[];
}

export function AudioBootstrap({ availableTracks }: AudioBootstrapProps) {
  const registeredKeyRef = useRef<string | null>(null);
  const trackKey = availableTracks.join("|");

  // Registrasi sinkron di client agar tersedia sebelum useEffect komponen anak memanggil playBgm
  if (typeof window !== "undefined" && registeredKeyRef.current !== trackKey) {
    registeredKeyRef.current = trackKey;
    audioEngine.registerAvailableTracks(availableTracks);
  }

  useEffect(() => {
    audioEngine.registerAvailableTracks(availableTracks);
  }, [availableTracks]);

  return null;
}
