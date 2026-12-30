"use client";

import {
  Ban,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { isEditableShortcutTarget } from "@/lib/quiz-shortcuts";
import {
  VOICE_PEER_VOLUME_DEFAULT,
  VOICE_PEER_VOLUME_MAX,
  VOICE_PEER_VOLUME_MIN,
  type VoiceClient,
  type VoiceClientSnapshot,
  type VoiceSignalQuality,
} from "@/lib/voice-client";

export interface VoiceRoomMember {
  characterId: string;
  name: string;
  connected: boolean;
  dropped: boolean;
  chatMuted?: boolean;
}

export interface VoiceBarProps {
  voiceClient: VoiceClient | null;
  snapshot: VoiceClientSnapshot | null;
  myCharacterId: string;
  isHost: boolean;
  maxPlayers: number;
  members: VoiceRoomMember[];
  onHostMutePlayer?: (targetCharacterId: string, muted: boolean) => void;
  disabled?: boolean;
}

const SIGNAL_META: Record<
  VoiceSignalQuality,
  { label: string; badgeClass: string }
> = {
  good: {
    label: "Sinyal Baik",
    badgeClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  },
  fair: {
    label: "Sinyal Sedang",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  },
  poor: {
    label: "Sinyal Lemah",
    badgeClass: "border-rose-500/45 bg-rose-500/15 text-rose-300",
  },
  unknown: {
    label: "Voice Aktif",
    badgeClass: "border-slate-700 bg-slate-800/80 text-slate-200",
  },
};

export function VoiceBar({
  voiceClient,
  snapshot,
  myCharacterId,
  isHost,
  maxPlayers,
  members,
  onHostMutePlayer,
  disabled = false,
}: VoiceBarProps) {
  const isSubmittingRef = useRef(false);
  const pttKeyHeldRef = useRef(false);
  const pttPointerHeldRef = useRef(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [blockingId, setBlockingId] = useState<string | null>(null);
  const [blockNotice, setBlockNotice] = useState<string | null>(null);

  const voiceEnabled = Boolean(snapshot?.voiceEnabled);
  const voiceStatus = snapshot?.status ?? "idle";
  const isJoined =
    voiceStatus === "connected" || voiceStatus === "reconnecting";

  useEffect(() => {
    if (
      !voiceClient ||
      !voiceEnabled ||
      voiceStatus !== "connected" ||
      disabled ||
      membersOpen
    ) {
      if (pttKeyHeldRef.current) {
        pttKeyHeldRef.current = false;
        voiceClient?.stopPushToTalk();
      }
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.repeat ||
        isEditableShortcutTarget(event.target)
      ) {
        return;
      }

      const lowerKey = event.key.toLowerCase();
      if (event.code === "KeyM" || lowerKey === "m") {
        event.preventDefault();
        voiceClient?.toggleMute();
        return;
      }

      if (event.code === "KeyV" || lowerKey === "v") {
        event.preventDefault();
        if (!pttKeyHeldRef.current) {
          pttKeyHeldRef.current = true;
          voiceClient?.startPushToTalk();
        }
      }
    }

    function handleKeyUp(event: KeyboardEvent) {
      const lowerKey = event.key.toLowerCase();
      if (
        (event.code === "KeyV" || lowerKey === "v") &&
        pttKeyHeldRef.current
      ) {
        pttKeyHeldRef.current = false;
        voiceClient?.stopPushToTalk();
      }
    }

    function handleWindowBlur() {
      if (pttKeyHeldRef.current) {
        pttKeyHeldRef.current = false;
        voiceClient?.stopPushToTalk();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleWindowBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
      if (pttKeyHeldRef.current) {
        pttKeyHeldRef.current = false;
        voiceClient.stopPushToTalk();
      }
    };
  }, [voiceClient, voiceEnabled, voiceStatus, disabled, membersOpen]);

  async function handleBlockPeer(member: VoiceRoomMember) {
    if (isSubmittingRef.current || !voiceClient) return;
    isSubmittingRef.current = true;
    setBlockingId(member.characterId);
    setBlockNotice(null);

    try {
      const res = await fetch("/api/chat/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetCharacterId: member.characterId }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;

      if (!res.ok) {
        setBlockNotice(json?.error?.message ?? "Gagal memblokir pemain.");
        return;
      }

      setBlockedIds((prev) =>
        prev.includes(member.characterId)
          ? prev
          : [...prev, member.characterId],
      );
      voiceClient.notifyBlockChanged();
      setBlockNotice(`${member.name} diblokir. Suara & chat dibisukan 2 arah.`);
    } catch {
      setBlockNotice("Gagal menghubungi server saat memblokir pemain.");
    } finally {
      setBlockingId(null);
      isSubmittingRef.current = false;
    }
  }

  function releasePointerPtt() {
    if (!pttPointerHeldRef.current) return;
    pttPointerHeldRef.current = false;
    voiceClient?.stopPushToTalk();
  }

  if (!voiceClient || !snapshot || !snapshot.voiceEnabled) {
    return null;
  }

  const joinedCount = snapshot.participants.filter((p) => p.joined).length;
  const activeMembers = members.filter((m) => !m.dropped);
  const micDisabled =
    !snapshot.canSpeak || snapshot.deafened || snapshot.status !== "connected";
  const isMicLive = !snapshot.muted && !snapshot.deafened;
  const micTooltip = !snapshot.canSpeak
    ? (snapshot.speakBlockedMessage ?? "Mikrofon dinonaktifkan oleh server.")
    : snapshot.deafened
      ? "Matikan Deafen untuk bicara"
      : "Toggle Mikrofon (M)";
  const signalMeta = SIGNAL_META[snapshot.signalQuality];

  const inlineNotice =
    snapshot.error ??
    blockNotice ??
    snapshot.notice ??
    (isJoined && !snapshot.canSpeak && snapshot.speakBlockedMessage
      ? snapshot.speakBlockedMessage
      : null);

  return (
    <div className="space-y-1.5 rounded-2xl border border-slate-800 bg-night-900/90 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 inline-flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <Radio className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              Voice ({joinedCount}/{maxPlayers})
            </span>
          </span>

          {!isJoined ? (
            snapshot.voiceCapReached ? (
              <span className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-950/40 px-2.5 py-1 text-xs font-semibold text-amber-200">
                Voice Penuh
              </span>
            ) : (
              <button
                type="button"
                disabled={snapshot.status === "joining" || disabled}
                onClick={() => voiceClient.join()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-600/20 px-3 py-1.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-600/35 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {snapshot.status === "joining" ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Menghubungkan...</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5" />
                    <span>Gabung Voice</span>
                  </>
                )}
              </button>
            )
          ) : (
            <>
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                  snapshot.status === "reconnecting"
                    ? "border-amber-500/45 bg-amber-500/15 text-amber-300"
                    : signalMeta.badgeClass
                }`}
              >
                {snapshot.status === "reconnecting" ? (
                  <>
                    <WifiOff className="h-3 w-3" />
                    <span>Menyambung ({snapshot.reconnectAttempt}/3)...</span>
                  </>
                ) : (
                  <>
                    <Wifi className="h-3 w-3" />
                    <span>{signalMeta.label}</span>
                  </>
                )}
              </span>

              <button
                type="button"
                aria-pressed={isMicLive}
                disabled={micDisabled}
                title={micTooltip}
                onClick={() => voiceClient.toggleMute()}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  isMicLive
                    ? "border-emerald-500/60 bg-emerald-600/25 text-emerald-200 hover:bg-emerald-600/35"
                    : "border-rose-500/50 bg-rose-950/50 text-rose-200 hover:bg-rose-900/50"
                }`}
              >
                {isMicLive ? (
                  <Mic className="h-3.5 w-3.5" />
                ) : (
                  <MicOff className="h-3.5 w-3.5" />
                )}
                <span>{isMicLive ? "Mic Nyala" : "Mic Mati"}</span>
                <kbd className="hidden rounded bg-slate-900/80 px-1 text-[9px] text-slate-300 sm:inline">
                  M
                </kbd>
              </button>

              <button
                type="button"
                aria-pressed={snapshot.pttActive}
                disabled={micDisabled}
                title={
                  micDisabled
                    ? micTooltip
                    : "Tahan tombol atau tekan V untuk bicara"
                }
                onPointerDown={(event) => {
                  if (micDisabled) return;
                  event.preventDefault();
                  try {
                    event.currentTarget.setPointerCapture(event.pointerId);
                  } catch {
                    // Beberapa browser lama menolak pointer capture untuk mouse sintetis
                  }
                  pttPointerHeldRef.current = true;
                  voiceClient.startPushToTalk();
                }}
                onPointerUp={releasePointerPtt}
                onPointerCancel={releasePointerPtt}
                onLostPointerCapture={releasePointerPtt}
                onContextMenu={(event) => event.preventDefault()}
                className={`inline-flex touch-none select-none items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                  snapshot.pttActive
                    ? "border-emerald-400 bg-emerald-600/35 text-emerald-100 ring-1 ring-emerald-400/60"
                    : "border-slate-700 bg-night-950 text-slate-200 hover:border-gold-400/60"
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Tahan Bicara</span>
                <kbd className="hidden rounded bg-slate-800 px-1 text-[9px] text-slate-300 sm:inline">
                  V
                </kbd>
              </button>

              <button
                type="button"
                aria-pressed={snapshot.deafened}
                onClick={() => voiceClient.toggleDeafen()}
                title={
                  snapshot.deafened
                    ? "Aktifkan kembali suara teman"
                    : "Senyapkan semua suara masuk dan mic sendiri"
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                  snapshot.deafened
                    ? "border-amber-500/60 bg-amber-950/60 text-amber-200"
                    : "border-slate-700 bg-night-950 text-slate-200 hover:border-amber-400/50"
                }`}
              >
                {snapshot.deafened ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>{snapshot.deafened ? "Deafen Aktif" : "Deafen"}</span>
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isJoined ? (
            <>
              <button
                type="button"
                onClick={() => setMembersOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-950 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
              >
                <Users className="h-3.5 w-3.5 text-gold-400" />
                <span>
                  Anggota ({joinedCount}/{maxPlayers})
                </span>
              </button>
              <button
                type="button"
                onClick={() => voiceClient.leave()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/50 px-2.5 py-1.5 text-xs font-bold text-rose-200 transition hover:bg-rose-900/60"
              >
                <PhoneOff className="h-3.5 w-3.5" />
                <span>Keluar</span>
              </button>
            </>
          ) : snapshot.voiceCapReached ? (
            <span className="text-[11px] text-amber-200/90">
              Kuota Live Voice bulan ini sedang penuh. Gunakan Chat Room
              sementara sampai bulan depan.
            </span>
          ) : null}
        </div>
      </div>

      {inlineNotice ? (
        <p
          role="status"
          className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-medium ${
            snapshot.error
              ? "border-rose-500/40 bg-rose-950/40 text-rose-200"
              : "border-amber-500/35 bg-amber-950/35 text-amber-200"
          }`}
        >
          {inlineNotice}
        </p>
      ) : null}

      <Modal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        title="Anggota Live Voice"
        description="Atur volume, mute lokal, atau blokir peserta di ruangan ini."
      >
        <div className="space-y-3">
          {blockNotice ? (
            <p
              role="status"
              className="rounded-xl border border-amber-500/35 bg-amber-950/35 px-3 py-2 text-xs text-amber-200"
            >
              {blockNotice}
            </p>
          ) : null}

          {activeMembers.length === 0 ? (
            <p className="text-sm text-slate-400">Belum ada anggota aktif.</p>
          ) : (
            activeMembers.map((member) => {
              const vp = snapshot.participants.find(
                (p) => p.characterId === member.characterId,
              );
              const isSelf = member.characterId === myCharacterId;
              const isSpeaking = snapshot.speakingCharacterIds.includes(
                member.characterId,
              );
              const isMemberJoined = Boolean(vp?.joined);
              const isHostMuted = Boolean(vp?.mutedByHost);
              const isLocalMuted = Boolean(
                snapshot.peerLocalMutes[member.characterId],
              );
              const peerVolume =
                snapshot.peerVolumes[member.characterId] ??
                VOICE_PEER_VOLUME_DEFAULT;
              const isBlocked = blockedIds.includes(member.characterId);

              const statusLabel = isHostMuted
                ? "Di-mute Host"
                : isSpeaking
                  ? "Bicara"
                  : isMemberJoined
                    ? "Di Voice"
                    : "Belum Gabung";

              return (
                <div
                  key={member.characterId}
                  className={`space-y-2.5 rounded-2xl border p-3 ${
                    isSpeaking
                      ? "border-emerald-400/70 bg-emerald-950/20"
                      : "border-slate-800 bg-night-950"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {isSpeaking ? (
                        <span
                          role="img"
                          aria-label="Sedang berbicara"
                          className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-emerald-400"
                        />
                      ) : null}
                      <span className="truncate text-sm font-bold text-slate-100">
                        {member.name}
                        {isSelf ? " (Kamu)" : ""}
                      </span>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        isHostMuted
                          ? "border-rose-500/45 bg-rose-500/15 text-rose-300"
                          : isSpeaking
                            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                            : isMemberJoined
                              ? "border-sky-500/40 bg-sky-500/15 text-sky-300"
                              : "border-slate-700 bg-slate-900 text-slate-400"
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  {!isSelf ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5">
                        <input
                          type="range"
                          min={VOICE_PEER_VOLUME_MIN}
                          max={VOICE_PEER_VOLUME_MAX}
                          step={5}
                          value={peerVolume}
                          aria-label={`Volume suara ${member.name}`}
                          onChange={(event) =>
                            voiceClient.setPeerVolume(
                              member.characterId,
                              Number(event.target.value),
                            )
                          }
                          className="h-1.5 flex-1 cursor-pointer accent-emerald-400"
                        />
                        <span className="w-10 text-right font-mono text-[11px] font-semibold text-slate-300">
                          {peerVolume}%
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={isLocalMuted}
                          onClick={() =>
                            voiceClient.setPeerLocalMute(
                              member.characterId,
                              !isLocalMuted,
                            )
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                            isLocalMuted
                              ? "border-amber-500/55 bg-amber-950/50 text-amber-200"
                              : "border-slate-700 bg-night-900 text-slate-200 hover:border-slate-500"
                          }`}
                        >
                          {isLocalMuted ? (
                            <VolumeX className="h-3 w-3" />
                          ) : (
                            <Volume2 className="h-3 w-3" />
                          )}
                          <span>
                            {isLocalMuted ? "Suara Dibisukan" : "Mute Lokal"}
                          </span>
                        </button>

                        {isHost && onHostMutePlayer ? (
                          <button
                            type="button"
                            onClick={() =>
                              onHostMutePlayer(member.characterId, !isHostMuted)
                            }
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                              isHostMuted
                                ? "border-emerald-500/50 bg-emerald-950/40 text-emerald-200 hover:bg-emerald-900/50"
                                : "border-rose-500/45 bg-rose-950/40 text-rose-200 hover:bg-rose-900/50"
                            }`}
                          >
                            {isHostMuted ? (
                              <Mic className="h-3 w-3" />
                            ) : (
                              <MicOff className="h-3 w-3" />
                            )}
                            <span>
                              {isHostMuted ? "Buka Mute Host" : "Mute Host"}
                            </span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          disabled={
                            isBlocked || blockingId === member.characterId
                          }
                          onClick={() => void handleBlockPeer(member)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-night-900 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-950/50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {blockingId === member.characterId ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Ban className="h-3 w-3" />
                          )}
                          <span>{isBlocked ? "Diblokir" : "Blokir"}</span>
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </Modal>
    </div>
  );
}
