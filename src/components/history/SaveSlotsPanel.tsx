"use client";

import { FolderOpen, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { SaveSlotDTO } from "@/components/game/SaveLoadModal";
import type { JlptLevel } from "@/db/schema";
import { audioEngine } from "@/lib/audio";

interface SaveSlotsPanelProps {
  initialSlots: SaveSlotDTO[];
}

export function SaveSlotsPanel({ initialSlots }: SaveSlotsPanelProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [slots, setSlots] = useState<SaveSlotDTO[]>(initialSlots);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleLoad(slot: SaveSlotDTO) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusyId(slot.id);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/saves", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId: slot.id }),
      });
      const json = (await res.json()) as {
        jlptLevel?: JlptLevel;
        error?: { message?: string };
      };
      if (!res.ok || !json.jlptLevel) {
        setError(json.error?.message ?? "Gagal memuat slot simpan.");
        return;
      }
      audioEngine.playAnnouncer("load_done");
      router.push(`/adventure/${json.jlptLevel}`);
    } catch {
      setError("Koneksi terputus saat memuat slot simpan.");
    } finally {
      isSubmittingRef.current = false;
      setBusyId(null);
    }
  }

  async function handleDelete(slot: SaveSlotDTO) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusyId(slot.id);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/saves", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId: slot.id }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? "Gagal menghapus slot simpan.");
        return;
      }
      audioEngine.playSfx("cancel");
      setSlots((prev) => prev.filter((item) => item.id !== slot.id));
      setNotice(`Slot "${slot.slotName}" berhasil dihapus.`);
    } catch {
      setError("Koneksi terputus saat menghapus slot.");
    } finally {
      isSubmittingRef.current = false;
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
        <Save className="h-4 w-4 text-gold-400" />
        <span>Slot Simpan ({slots.length})</span>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <output className="block rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          {notice}
        </output>
      ) : null}

      {slots.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-800 px-4 py-6 text-center text-xs text-slate-400">
          Belum ada slot simpan. Auto-Save akan tercipta otomatis saat Anda
          mencapai Checkpoint pertama di Mode Petualangan.
        </p>
      ) : (
        <div className="space-y-2.5">
          {slots.map((slot) => {
            const isBusy = busyId === slot.id;
            return (
              <div
                key={slot.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 ${
                  slot.isAutoSave
                    ? "border-emerald-500/35 bg-emerald-500/10"
                    : "border-slate-800 bg-night-900/90"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        slot.isAutoSave
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-gold-500/20 text-gold-400"
                      }`}
                    >
                      {slot.isAutoSave ? "Auto-Save" : "Manual"}
                    </span>
                    <p className="truncate text-sm font-bold text-slate-100">
                      {slot.slotName}
                    </p>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {slot.jlptLevel} · Stage {slot.stageNumber} · CP{" "}
                    {slot.checkpointNumber} · HP {slot.savedHp} ·{" "}
                    {formatDate(slot.savedAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleLoad(slot)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-gold-400/45 bg-gold-500/10 px-3 py-1.5 text-xs font-semibold text-gold-400 transition hover:bg-gold-500/20 disabled:opacity-50"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{isBusy ? "Memuat..." : "Muat & Lanjutkan"}</span>
                  </button>

                  {!slot.isAutoSave ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Hapus slot ${slot.slotName}`}
                      onClick={() => void handleDelete(slot)}
                      className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-2 text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
