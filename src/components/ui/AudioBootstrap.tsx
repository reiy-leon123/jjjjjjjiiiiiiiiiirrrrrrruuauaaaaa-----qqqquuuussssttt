"use client";

import { useEffect } from "react";
import { audioEngine } from "@/lib/audio";

interface AudioBootstrapProps {
  availableTracks: string[];
}

export function AudioBootstrap({ availableTracks }: AudioBootstrapProps) {
  useEffect(() => {
    audioEngine.registerAvailableTracks(availableTracks);
  }, [availableTracks]);

  return null;
}
