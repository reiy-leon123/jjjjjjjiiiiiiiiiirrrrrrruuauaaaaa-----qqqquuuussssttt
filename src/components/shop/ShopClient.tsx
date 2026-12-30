"use client";

import {
  CheckCircle2,
  Package,
  Shield,
  ShoppingBag,
  Sword,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ShopItemType } from "@/db/schema";
import { COIN_ICON_ASSET, getShopItemIcon } from "@/lib/assets";
import { audioEngine } from "@/lib/audio";
import type { ShopCatalogDTO, ShopCatalogItemDTO } from "@/lib/shop-service";

interface ShopClientProps {
  characterName: string;
  baseAtk: number;
  baseDef: number;
  initialCatalog: ShopCatalogDTO;
}

const SHOP_TABS: Array<{ key: ShopItemType; label: string }> = [
  { key: "weapon", label: "Senjata" },
  { key: "armor", label: "Zirah" },
  { key: "consumable", label: "Item Pakai" },
];

export function ShopClient({
  characterName,
  baseAtk,
  baseDef,
  initialCatalog,
}: ShopClientProps) {
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    audioEngine.stopAmbience();
    audioEngine.playBgm("hub");
  }, []);

  const [catalog, setCatalog] = useState<ShopCatalogDTO>(initialCatalog);
  const [activeTab, setActiveTab] = useState<ShopItemType>("weapon");
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const visibleItems = useMemo(
    () => catalog.items.filter((item) => item.type === activeTab),
    [catalog.items, activeTab],
  );

  async function handleBuy(item: ShopCatalogItemDTO) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusyItemId(item.id);
    setFeedback(null);

    try {
      const res = await fetch("/api/shop/buy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id, quantity: 1 }),
      });
      const json = (await res.json()) as Partial<ShopCatalogDTO> & {
        error?: { message?: string };
      };
      if (!res.ok || json.items === undefined || json.coins === undefined) {
        audioEngine.playSfx("wrong");
        setFeedback({
          type: "error",
          message: json.error?.message ?? "Pembelian gagal.",
        });
        return;
      }
      audioEngine.playSfx("coin");
      setCatalog({
        coins: json.coins,
        bonuses: json.bonuses ?? catalog.bonuses,
        items: json.items,
      });
      setFeedback({
        type: "success",
        message: `${item.name} berhasil dibeli!`,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Koneksi terputus saat membeli item.",
      });
    } finally {
      isSubmittingRef.current = false;
      setBusyItemId(null);
    }
  }

  async function handleEquip(item: ShopCatalogItemDTO, equip: boolean) {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setBusyItemId(item.id);
    setFeedback(null);

    try {
      const res = await fetch("/api/shop/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId: item.id, equip }),
      });
      const json = (await res.json()) as Partial<ShopCatalogDTO> & {
        error?: { message?: string };
      };
      if (!res.ok || json.items === undefined || json.bonuses === undefined) {
        setFeedback({
          type: "error",
          message: json.error?.message ?? "Gagal mengubah perlengkapan.",
        });
        return;
      }
      if (!equip) {
        audioEngine.playSfx("cancel");
      } else if (item.type === "weapon") {
        audioEngine.playSfx("encounter");
      } else {
        audioEngine.playSfx("block");
      }
      setCatalog({
        coins: json.coins ?? catalog.coins,
        bonuses: json.bonuses,
        items: json.items,
      });
      setFeedback({
        type: "success",
        message: equip
          ? `${item.name} sekarang terpasang.`
          : `${item.name} dilepas.`,
      });
    } catch {
      setFeedback({
        type: "error",
        message: "Koneksi terputus saat mengubah perlengkapan.",
      });
    } finally {
      isSubmittingRef.current = false;
      setBusyItemId(null);
    }
  }

  return (
    <section className="mt-6 space-y-6">
      <div className="rounded-3xl border border-slate-800 bg-night-900/95 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/15">
              <ShoppingBag className="h-6 w-6 text-gold-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-50">
                Toko &amp; Perlengkapan
              </h1>
              <p className="text-sm text-slate-400">
                Belanja senjata, zirah, dan item pakai untuk {characterName}.
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5">
            <Image
              src={COIN_ICON_ASSET}
              alt=""
              aria-hidden="true"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
            <div>
              <p className="text-[10px] font-semibold tracking-wider text-amber-200 uppercase">
                Saldo Koin
              </p>
              <p className="text-lg font-extrabold text-gold-400">
                {catalog.coins}
              </p>
            </div>
          </div>
        </div>

        {/* Ringkasan Perlengkapan Aktif */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-crimson-500/30 bg-night-950/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <Sword className="h-4 w-4" />
                Senjata Terpasang
              </span>
              <span className="font-mono text-xs font-bold text-gold-400">
                ATK {baseAtk}
                {catalog.bonuses.weaponBonus > 0
                  ? ` (+${catalog.bonuses.weaponBonus})`
                  : ""}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2.5">
              {catalog.bonuses.equippedWeaponId &&
              getShopItemIcon(catalog.bonuses.equippedWeaponId) ? (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-crimson-500/30 bg-night-900/95 p-1">
                  <Image
                    src={
                      getShopItemIcon(catalog.bonuses.equippedWeaponId) ?? ""
                    }
                    alt={catalog.bonuses.equippedWeaponName ?? "Senjata"}
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
                  />
                </div>
              ) : null}
              <p className="text-sm font-bold text-slate-100">
                {catalog.bonuses.equippedWeaponName ?? "Belum ada senjata"}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-sky-500/30 bg-night-950/80 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                <Shield className="h-4 w-4" />
                Zirah Terpasang
              </span>
              <span className="font-mono text-xs font-bold text-gold-400">
                DEF {baseDef}
                {catalog.bonuses.armorBonus > 0
                  ? ` (+${catalog.bonuses.armorBonus})`
                  : ""}
              </span>
            </div>
            <div className="mt-2 flex items-center gap-2.5">
              {catalog.bonuses.equippedArmorId &&
              getShopItemIcon(catalog.bonuses.equippedArmorId) ? (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-500/30 bg-night-900/95 p-1">
                  <Image
                    src={getShopItemIcon(catalog.bonuses.equippedArmorId) ?? ""}
                    alt={catalog.bonuses.equippedArmorName ?? "Zirah"}
                    width={36}
                    height={36}
                    className="h-9 w-9 object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,0.65)]"
                  />
                </div>
              ) : null}
              <p className="text-sm font-bold text-slate-100">
                {catalog.bonuses.equippedArmorName ?? "Belum ada zirah"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tab & Daftar Item */}
      <div className="rounded-3xl border border-slate-800 bg-night-900/95 p-6">
        <div
          role="tablist"
          aria-label="Kategori barang toko"
          className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
        >
          {SHOP_TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  audioEngine.playSfx("click");
                  setActiveTab(tab.key);
                }}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-sm font-bold transition ${
                  active
                    ? "bg-crimson-600 text-white shadow-sm shadow-crimson-600/30"
                    : "border border-slate-800 bg-night-950 text-slate-300 hover:border-gold-400/50 hover:text-gold-400"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={`mt-4 rounded-xl border px-4 py-2.5 text-sm font-medium ${
              feedback.type === "error"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
            }`}
          >
            {feedback.message}
          </div>
        ) : null}

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {visibleItems.map((item) => {
            const isEquipment = item.type === "weapon" || item.type === "armor";
            const owned = item.quantity > 0;
            const canAfford = catalog.coins >= item.price;
            const busy = busyItemId === item.id;
            const Icon =
              item.type === "weapon"
                ? Sword
                : item.type === "armor"
                  ? Shield
                  : Package;
            const iconSrc = getShopItemIcon(item.id);

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                  item.isEquipped
                    ? "border-gold-400/60 bg-gold-500/10"
                    : "border-slate-800 bg-night-950/80"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-700/90 bg-night-900/95 p-1.5 text-gold-400">
                        {iconSrc ? (
                          <Image
                            src={iconSrc}
                            alt={item.name}
                            width={48}
                            height={48}
                            className="h-11 w-11 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
                          />
                        ) : (
                          <Icon className="h-6 w-6" />
                        )}
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-slate-50">
                          {item.name}
                        </h2>
                        <p className="text-xs text-slate-400">
                          {item.type === "weapon"
                            ? `+${item.effect.atkBonus ?? 0} ATK`
                            : item.type === "armor"
                              ? `+${item.effect.defBonus ?? 0} DEF`
                              : `Stok Anda: ×${item.quantity}`}
                        </p>
                      </div>
                    </div>

                    {item.isEquipped ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-gold-400/50 bg-gold-500/20 px-2.5 py-0.5 text-[11px] font-bold text-gold-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Terpasang
                      </span>
                    ) : owned && isEquipment ? (
                      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        Dimiliki
                      </span>
                    ) : null}
                  </div>

                  <p className="mt-3 text-sm text-slate-300">
                    {item.effect.description}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-3">
                  <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold text-amber-300">
                    <Image
                      src={COIN_ICON_ASSET}
                      alt=""
                      aria-hidden="true"
                      width={18}
                      height={18}
                      className="h-[18px] w-[18px] object-contain"
                    />
                    {item.price}
                  </span>

                  {isEquipment && owned ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleEquip(item, !item.isEquipped)}
                      className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-bold transition disabled:opacity-50 ${
                        item.isEquipped
                          ? "border border-slate-700 bg-night-900 text-slate-200 hover:border-rose-500/50 hover:text-rose-200"
                          : "bg-emerald-600 text-white hover:bg-emerald-500"
                      }`}
                    >
                      {busy
                        ? "Memproses..."
                        : item.isEquipped
                          ? "Lepas"
                          : "Pasang"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy || !canAfford}
                      onClick={() => void handleBuy(item)}
                      className="min-h-[40px] rounded-xl bg-gradient-to-r from-crimson-600 to-crimson-500 px-4 py-2 text-xs font-bold text-white transition hover:from-crimson-500 hover:to-rose-500 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {busy
                        ? "Membeli..."
                        : !canAfford
                          ? "Koin Kurang"
                          : "Beli"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
