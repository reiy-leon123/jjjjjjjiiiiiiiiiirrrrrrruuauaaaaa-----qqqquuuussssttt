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

  // Jeda BGM/Ambience & suspend AudioContext otomatis saat keluar tab atau mengunci layar HP
  useEffect(() => {
    const syncVisibility = () => {
      if (document.hidden) {
        audioEngine.suspendForBackground();
      } else {
        audioEngine.resumeFromBackground();
      }
    };
    const handlePageHide = () => {
      audioEngine.suspendForBackground();
    };
    document.addEventListener("visibilitychange", syncVisibility);
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      document.removeEventListener("visibilitychange", syncVisibility);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, []);

  return null;
}
