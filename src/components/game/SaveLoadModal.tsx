"use client";

import { FolderOpen, Save, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import type { JlptLevel } from "@/db/schema";
import { audioEngine } from "@/lib/audio";

export interface SaveSlotDTO {
  id: string;
  slotName: string;
  isAutoSave: boolean;
  jlptLevel: JlptLevel;
  stageNumber: number;
  checkpointNumber: number;
  savedHp: number;
  snapshotMetaJson: string;
  savedAt: number;
}

interface SaveLoadModalProps {
  open: boolean;
  onClose: () => void;
  jlptLevel: JlptLevel;
  stageNumber: number;
  checkpointNumber: number;
  sessionMeta?: {
    startedFromCheckpoint: number;
    monstersDefeated: number;
    questionsCorrect: number;
    questionsWrong: number;
  };
}

export function SaveLoadModal({
  open,
  onClose,
  jlptLevel,
  stageNumber,
  checkpointNumber,
  sessionMeta,
}: SaveLoadModalProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [slotName, setSlotName] = useState(
    `Petualangan ${jlptLevel} CP ${checkpointNumber}`,
  );
  const [autoSave, setAutoSave] = useState<SaveSlotDTO | null>(null);
  const [manualSlots, setManualSlots] = useState<SaveSlotDTO[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    audioEngine.playAnnouncer("save_prompt");
    setSlotName(`Petualangan ${jlptLevel} CP ${checkpointNumber}`);
    setError(null);
    setNotice(null);
    setLoadingList(true);

    void fetch("/api/saves")
      .then(async (res) => {
        if (!res.ok) throw new Error("Gagal memuat daftar slot simpan.");
        const data = (await res.json()) as {
          autoSave: SaveSlotDTO | null;
          manualSlots: SaveSlotDTO[];
        };
        setAutoSave(data.autoSave);
        setManualSlots(data.manualSlots ?? []);
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat daftar slot simpan.",
        );
      })
      .finally(() => {
        setLoadingList(false);
      });
  }, [open, jlptLevel, checkpointNumber]);

  async function saveToSlot(overwriteSlotId?: string) {
    if (isSubmittingRef.current) return;
    const trimmed = slotName.trim();
    if (trimmed.length < 2) {
      setError("Nama slot minimal 2 karakter.");
      return;
    }

    isSubmittingRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/saves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotName: trimmed,
          jlptLevel,
          ...(overwriteSlotId ? { overwriteSlotId } : {}),
          ...(sessionMeta ? { logSession: sessionMeta } : {}),
        }),
      });
      const json = (await res.json()) as {
        slot?: SaveSlotDTO;
        error?: { message?: string };
      };
      if (!res.ok || !json.slot) {
        setError(json.error?.message ?? "Gagal menyimpan game.");
        return;
      }

      const saved = json.slot;
      audioEngine.playAnnouncer("save_done");
      setManualSlots((prev) => {
        const filtered = prev.filter((s) => s.id !== saved.id);
        return [saved, ...filtered].slice(0, 3);
      });
      setNotice(`Berhasil disimpan ke slot "${saved.slotName}".`);
    } catch {
      setError("Koneksi terputus saat menyimpan game.");
    } finally {
      isSubmittingRef.current = false;
      setBusy(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveToSlot();
  }

  async function handleLoadSlot(slotId: string) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/saves", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId }),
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
      onClose();
      if (json.jlptLevel === jlptLevel) {
        router.refresh();
      } else {
        router.push(`/adventure/${json.jlptLevel}`);
      }
    } catch {
      setError("Koneksi terputus saat memuat slot simpan.");
    } finally {
      isSubmittingRef.current = false;
      setBusy(false);
    }
  }

  async function handleDeleteSlot(slotId: string) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/saves", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: { message?: string } };
        setError(json.error?.message ?? "Gagal menghapus slot simpan.");
        return;
      }

      audioEngine.playSfx("cancel");
      setManualSlots((prev) => prev.filter((s) => s.id !== slotId));
      setNotice("Slot simpan manual telah dihapus.");
    } catch {
      setError("Koneksi terputus saat menghapus slot.");
    } finally {
      isSubmittingRef.current = false;
      setBusy(false);
    }
  }

  const slotsFull = manualSlots.length >= 3;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Simpan & Muat Petualangan"
      description={`Posisi saat ini: JLPT ${jlptLevel} · Stage ${stageNumber} · CP ${checkpointNumber}`}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200"
          >
            {error}
          </div>
        ) : null}
        {notice ? (
          <output className="block rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-200">
            {notice}
          </output>
        ) : null}

        {/* Form Simpan Manual */}
        <form
          onSubmit={handleFormSubmit}
          className="rounded-2xl border border-slate-800 bg-night-950/80 p-4"
        >
          <label
            htmlFor="save-slot-name"
            className="block text-xs font-semibold text-slate-300"
          >
            Nama Slot Simpan Manual ({manualSlots.length}/3 terpakai)
          </label>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              id="save-slot-name"
              type="text"
              maxLength={40}
              value={slotName}
              onChange={(e) => setSlotName(e.target.value)}
              disabled={busy}
              className="flex-1 rounded-xl border border-slate-700 bg-night-900 px-3.5 py-2.5 text-sm text-slate-100 outline-none focus:border-gold-400"
              placeholder="Contoh: Sebelum Bos N5"
            />
            <button
              type="submit"
              disabled={busy || slotsFull}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-gold-400 px-4 py-2 text-sm font-bold text-night-950 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{slotsFull ? "Slot Penuh" : "Simpan Baru"}</span>
            </button>
          </div>
          {slotsFull ? (
            <p className="mt-2 text-[11px] text-amber-300">
              Slot manual sudah penuh (3/3). Klik &ldquo;Timpa&rdquo; atau hapus
              salah satu slot di bawah.
            </p>
          ) : null}
        </form>

        {/* Daftar Slot */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
            Daftar Slot Tersimpan
          </h3>

          {loadingList ? (
            <p className="text-xs text-slate-400">Memuat daftar slot...</p>
          ) : (
            <>
              {autoSave ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase">
                        Auto-Save
                      </span>
                      <p className="truncate text-sm font-bold text-slate-100">
                        {autoSave.jlptLevel} · Stage {autoSave.stageNumber} · CP{" "}
                        {autoSave.checkpointNumber}
                      </p>
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      HP {autoSave.savedHp} · {formatSavedAt(autoSave.savedAt)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleLoadSlot(autoSave.id)}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:opacity-50"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Muat</span>
                  </button>
                </div>
              ) : null}

              {manualSlots.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-800 px-3 py-4 text-center text-xs text-slate-500">
                  Belum ada slot simpan manual.
                </p>
              ) : (
                manualSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-night-950/80 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-100">
                        {slot.slotName}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {slot.jlptLevel} · Stage {slot.stageNumber} · CP{" "}
                        {slot.checkpointNumber} · HP {slot.savedHp} ·{" "}
                        {formatSavedAt(slot.savedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void saveToSlot(slot.id)}
                        className="rounded-lg border border-gold-400/40 bg-gold-500/10 px-2.5 py-1.5 text-xs font-semibold text-gold-400 transition hover:bg-gold-500/20 disabled:opacity-50"
                      >
                        Timpa
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleLoadSlot(slot.id)}
                        className="rounded-lg border border-slate-700 bg-night-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 disabled:opacity-50"
                      >
                        Muat
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Hapus slot ${slot.slotName}`}
                        onClick={() => void handleDeleteSlot(slot.id)}
                        className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

function formatSavedAt(ts: number): string {
  return new Date(ts).toLocaleString("id-ID", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
