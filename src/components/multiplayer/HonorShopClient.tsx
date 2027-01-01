"use client";

import {
  ArrowLeft,
  Check,
  Eye,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AudioToggle } from "@/components/ui/AudioToggle";
import { CharacterAvatar } from "@/components/ui/CharacterAvatar";
import { Modal } from "@/components/ui/Modal";
import type { CharacterGender, HeroId, HonorItemType } from "@/db/schema";
import { audioEngine } from "@/lib/audio";
import type {
  EquippedCosmeticsSnapshot,
  HonorFrameMeta,
} from "@/lib/mp-cosmetics";
import type {
  HonorShopCatalogItemDTO,
  HonorShopCatalogResult,
} from "@/lib/mp-service";

interface HonorShopClientProps {
  character: {
    id: string;
    name: string;
    heroId?: HeroId;
    gender: CharacterGender;
    level: number;
  };
  initialCatalog: HonorShopCatalogResult;
  initialCosmetics: EquippedCosmeticsSnapshot;
}

const TYPE_FILTERS: ReadonlyArray<{
  key: "all" | HonorItemType;
  label: string;
}> = [
  { key: "all", label: "Semua" },
  { key: "title", label: "Gelar" },
  { key: "frame", label: "Bingkai" },
  { key: "aura", label: "Aura Tebasan" },
  { key: "emote_pack", label: "Paket Stiker" },
];

const TYPE_LABEL_MAP: Record<HonorItemType, string> = {
  title: "Gelar",
  frame: "Bingkai Avatar",
  aura: "Aura Tebasan",
  emote_pack: "Paket Stiker",
};

export function HonorShopClient({
  character,
  initialCatalog,
  initialCosmetics,
}: HonorShopClientProps) {
  const router = useRouter();
  const isSubmittingRef = useRef(false);

  const [catalog, setCatalog] =
    useState<HonorShopCatalogResult>(initialCatalog);
  const [cosmetics, setCosmetics] =
    useState<EquippedCosmeticsSnapshot>(initialCosmetics);
  const [activeFilter, setActiveFilter] = useState<"all" | HonorItemType>(
    "all",
  );
  const [previewItem, setPreviewItem] =
    useState<HonorShopCatalogItemDTO | null>(null);
  const [confirmBuyItem, setConfirmBuyItem] =
    useState<HonorShopCatalogItemDTO | null>(null);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredItems =
    activeFilter === "all"
      ? catalog.items
      : catalog.items.filter((item) => item.type === activeFilter);

  const previewFrameMeta: HonorFrameMeta | null =
    previewItem?.type === "frame"
      ? {
          borderClass:
            previewItem.assetMeta.borderClass ?? "border-gold-400/70",
          ringClass:
            previewItem.assetMeta.ringClass ?? "ring-2 ring-gold-400/40",
          glowHex: previewItem.assetMeta.glowHex ?? "#fbbf24",
        }
      : cosmetics.frameMeta;

  const previewTitleLabel =
    previewItem?.type === "title"
      ? (previewItem.assetMeta.label ?? previewItem.name)
      : cosmetics.titleLabel;
  const previewTitleClass =
    previewItem?.type === "title"
      ? (previewItem.assetMeta.badgeClass ??
        "border-slate-600/70 bg-slate-800/80 text-slate-100")
      : cosmetics.titleBadgeClass;

  const previewAuraHex =
    previewItem?.type === "aura"
      ? (previewItem.assetMeta.colorHex ?? "#fbbf24")
      : (cosmetics.auraColorHex ?? "#f8fafc");

  async function handleConfirmBuy() {
    if (!confirmBuyItem || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusyItemId(confirmBuyItem.id);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/multiplayer/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: confirmBuyItem.id }),
      });
      const json = (await res.json().catch(() => null)) as {
        honorTokens?: number;
        itemId?: string;
        error?: { message?: string };
      } | null;

      if (!res.ok || typeof json?.honorTokens !== "number") {
        setErrorMsg(json?.error?.message ?? "Pembelian kosmetik gagal.");
        return;
      }

      const bought = confirmBuyItem;
      setCatalog((prev) => ({
        ...prev,
        honorTokens: json.honorTokens as number,
        items: prev.items.map((item) =>
          item.id === bought.id ? { ...item, owned: true } : item,
        ),
      }));
      if (bought.type === "emote_pack") {
        setCosmetics((prev) => ({
          ...prev,
          unlockedEmotePacks: [
            ...new Set([...prev.unlockedEmotePacks, bought.id]),
          ],
        }));
      }
      setConfirmBuyItem(null);
      setStatusMsg(`Berhasil membuka "${bought.name}"!`);
      audioEngine.playSfx("coin");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat membeli kosmetik.");
    } finally {
      isSubmittingRef.current = false;
      setBusyItemId(null);
    }
  }

  async function handleToggleEquip(
    type: "title" | "frame" | "aura",
    itemId: string | null,
  ) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusyItemId(itemId ?? `unequip-${type}`);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch("/api/multiplayer/shop", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, itemId }),
      });
      const json = (await res.json().catch(() => null)) as {
        cosmetics?: EquippedCosmeticsSnapshot;
        error?: { message?: string };
      } | null;

      if (!res.ok || !json?.cosmetics) {
        setErrorMsg(json?.error?.message ?? "Gagal memperbarui kosmetik.");
        return;
      }

      setCosmetics(json.cosmetics);
      setCatalog((prev) => ({
        ...prev,
        equipped: {
          titleId: json.cosmetics?.titleId ?? null,
          frameId: json.cosmetics?.frameId ?? null,
          auraId: json.cosmetics?.auraId ?? null,
        },
        items: prev.items.map((item) =>
          item.type !== type ? item : { ...item, equipped: item.id === itemId },
        ),
      }));
      setStatusMsg(
        itemId
          ? `Kosmetik ${TYPE_LABEL_MAP[type]} berhasil dipasang!`
          : `Kosmetik ${TYPE_LABEL_MAP[type]} dilepas.`,
      );
      audioEngine.playSfx("buff");
      router.refresh();
    } catch {
      setErrorMsg("Koneksi terputus saat memasang kosmetik.");
    } finally {
      isSubmittingRef.current = false;
      setBusyItemId(null);
    }
  }

  return (
    <div className="mx-auto min-h-screen max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <Link
            href="/multiplayer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-night-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60 hover:text-gold-400"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Arena</span>
          </Link>
          <div>
            <h1 className="text-xl font-extrabold text-slate-50">Honor Shop</h1>
            <p className="text-xs text-slate-400">
              100% Kosmetik · Non-Pay-to-Win · Tidak memberi bonus ATK/DEF/HP
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400/50 bg-amber-500/15 px-3 py-2 text-xs font-extrabold text-gold-400">
            <Sparkles className="h-3.5 w-3.5" />
            {catalog.honorTokens} Honor Token
          </span>
          <Link
            href="/multiplayer/leaderboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-night-900 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
          >
            <Trophy className="h-3.5 w-3.5 text-gold-400" />
            <span>Leaderboard</span>
          </Link>
          <AudioToggle />
        </div>
      </header>

      <main className="mt-6 space-y-6">
        {/* Panel Pratinjau Langsung */}
        <section className="rounded-3xl border border-gold-400/35 bg-gradient-to-br from-amber-950/25 via-night-900 to-indigo-950/35 p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <CharacterAvatar
                heroId={character.heroId}
                gender={character.gender}
                size="md"
                frameMeta={previewFrameMeta}
                className="shrink-0"
              />
              <div>
                <p className="text-[11px] font-bold tracking-wider text-gold-400 uppercase">
                  {previewItem
                    ? `Pratinjau: ${previewItem.name}`
                    : "Tampilan Aktif Saat Ini"}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="text-lg font-extrabold text-slate-50">
                    {character.name}
                  </span>
                  {previewTitleLabel ? (
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        previewTitleClass ??
                        "border-slate-600/70 bg-slate-800/80 text-slate-100"
                      }`}
                    >
                      {previewTitleLabel}
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-night-950 px-2.5 py-0.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: previewAuraHex,
                        boxShadow: `0 0 8px ${previewAuraHex}`,
                      }}
                    />
                    Aura Tebasan
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Sinkron ke Hub, Leaderboard &amp; PixiJS
                  </span>
                </div>
              </div>
            </div>

            {previewItem ? (
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-gold-400/60"
              >
                Reset Pratinjau
              </button>
            ) : null}
          </div>
        </section>

        {statusMsg ? (
          <div className="rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            {statusMsg}
          </div>
        ) : null}
        {errorMsg ? (
          <div className="rounded-xl border border-rose-500/50 bg-rose-950/45 px-4 py-2.5 text-xs font-semibold text-rose-200">
            {errorMsg}
          </div>
        ) : null}

        {/* Filter Kategori */}
        <div className="flex flex-wrap gap-2">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveFilter(f.key)}
              className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                activeFilter === f.key
                  ? "border-gold-400/70 bg-gold-500/15 text-gold-300"
                  : "border-slate-700 bg-night-900 text-slate-400 hover:text-slate-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Grid Katalog Kosmetik */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => {
            const canAfford = catalog.honorTokens >= item.priceTokens;
            const isBusy = busyItemId === item.id;
            const isEquippable = item.type !== "emote_pack";

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  item.equipped
                    ? "border-emerald-400/60 bg-emerald-950/15"
                    : "border-slate-800 bg-night-900/95"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md border border-slate-700 bg-night-950 px-2 py-0.5 text-[10px] font-bold text-slate-300 uppercase">
                        {TYPE_LABEL_MAP[item.type]}
                      </span>
                      <h2 className="mt-2 text-base font-bold text-slate-50">
                        {item.name}
                      </h2>
                    </div>
                    {item.owned ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        <Check className="h-3 w-3" />
                        {item.equipped ? "Dipasang" : "Dimiliki"}
                      </span>
                    ) : (
                      <span className="rounded-full border border-gold-400/40 bg-amber-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-gold-400">
                        {item.priceTokens} Token
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {item.assetMeta.description}
                  </p>

                  {/* Visual swatch spesifik tipe */}
                  {item.type === "title" ? (
                    <div className="mt-3">
                      <span
                        className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${
                          item.assetMeta.badgeClass ??
                          "border-slate-600/70 bg-slate-800/80 text-slate-100"
                        }`}
                      >
                        {item.assetMeta.label ?? item.name}
                      </span>
                    </div>
                  ) : item.type === "aura" ? (
                    <div className="mt-3 flex items-center gap-2 text-xs text-slate-300">
                      <span
                        className="h-5 w-16 rounded-full border border-white/20"
                        style={{
                          background: `linear-gradient(90deg, transparent, ${item.assetMeta.colorHex ?? "#fbbf24"}, #ffffff)`,
                          boxShadow: `0 0 12px ${item.assetMeta.colorHex ?? "#fbbf24"}88`,
                        }}
                      />
                      <span className="font-mono text-[11px] text-slate-400">
                        {item.assetMeta.colorHex ?? "#fbbf24"}
                      </span>
                    </div>
                  ) : item.type === "emote_pack" && item.assetMeta.emotes ? (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {item.assetMeta.emotes.map((e) => (
                        <span
                          key={e.id}
                          className="rounded-lg border border-slate-700 bg-night-950 px-2 py-1 text-[10px] font-bold"
                          style={{ color: e.accentHex }}
                        >
                          {e.jp} ({e.text})
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-night-950 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-gold-400/60"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Pratinjau</span>
                  </button>

                  {item.owned ? (
                    isEquippable ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleToggleEquip(
                            item.type as "title" | "frame" | "aura",
                            item.equipped ? null : item.id,
                          )
                        }
                        className={`flex-1 rounded-xl px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${
                          item.equipped
                            ? "border border-slate-600 bg-night-950 text-slate-200 hover:border-rose-400/60"
                            : "bg-emerald-600 text-white hover:bg-emerald-500"
                        }`}
                      >
                        {item.equipped ? "Lepas" : "Pasang"}
                      </button>
                    ) : (
                      <span className="flex-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-center text-xs font-semibold text-emerald-300">
                        Aktif di EmoteBar
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford || isBusy}
                      onClick={() => setConfirmBuyItem(item)}
                      className="flex-1 rounded-xl bg-gradient-to-r from-amber-600 to-gold-500 px-3 py-2 text-xs font-extrabold text-night-950 transition hover:from-amber-500 hover:to-gold-400 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {canAfford ? "Beli Sekarang" : "Token Kurang"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      <Modal
        open={Boolean(confirmBuyItem)}
        onClose={() => setConfirmBuyItem(null)}
        title="Konfirmasi Pembelian Kosmetik"
        description={
          confirmBuyItem
            ? `Buka "${confirmBuyItem.name}" dengan ${confirmBuyItem.priceTokens} Honor Token? Item bersifat kosmetik permanen.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setConfirmBuyItem(null)}
            className="rounded-xl border border-slate-700 bg-night-950 px-4 py-2 text-xs font-semibold text-slate-200"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={busyItemId !== null}
            onClick={() => void handleConfirmBuy()}
            className="rounded-xl bg-gold-500 px-4 py-2 text-xs font-extrabold text-night-950 hover:bg-gold-400 disabled:opacity-50"
          >
            {busyItemId ? "Memproses..." : "Ya, Beli"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
