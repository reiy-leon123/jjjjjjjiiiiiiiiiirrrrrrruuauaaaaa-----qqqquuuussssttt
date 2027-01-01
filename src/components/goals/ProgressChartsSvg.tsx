"use client";

import { useState } from "react";
import type { StudyChartSeries } from "@/lib/study-goal";

interface ProgressChartsSvgProps {
  charts: StudyChartSeries;
  dailyTargetCount: number;
  totalInScope: number;
}

export function ProgressChartsSvg({
  charts,
  dailyTargetCount,
  totalInScope,
}: ProgressChartsSvgProps) {
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const points = range === "7d" ? charts.daily7 : charts.daily30;

  const maxBarValue = Math.max(
    dailyTargetCount,
    ...points.map((p) => p.newMasteredCount),
    1,
  );

  const barWidth = 600;
  const barHeight = 200;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const innerW = barWidth - padLeft - padRight;
  const innerH = barHeight - padTop - padBottom;
  const step = innerW / Math.max(points.length, 1);
  const rectW = Math.max(4, step * (range === "7d" ? 0.62 : 0.72));
  const targetY = padTop + innerH - (dailyTargetCount / maxBarValue) * innerH;

  // Kurva kumulatif 30 hari
  const cumPoints = charts.cumulative30;
  const maxCumValue = Math.max(
    totalInScope,
    ...cumPoints.map((p) => Math.max(p.actualMastered, p.projectedMastered)),
    1,
  );
  const cumW = 600;
  const cumH = 185;
  const cumInnerW = cumW - padLeft - padRight;
  const cumInnerH = cumH - padTop - padBottom;
  const toCumX = (idx: number) =>
    padLeft +
    (cumPoints.length > 1 ? (idx / (cumPoints.length - 1)) * cumInnerW : 0);
  const toCumY = (val: number) =>
    padTop + cumInnerH - (val / maxCumValue) * cumInnerH;

  const actualPath = cumPoints
    .map(
      (p, idx) =>
        `${idx === 0 ? "M" : "L"} ${toCumX(idx).toFixed(1)} ${toCumY(p.actualMastered).toFixed(1)}`,
    )
    .join(" ");
  const projectedPath = cumPoints
    .map(
      (p, idx) =>
        `${idx === 0 ? "M" : "L"} ${toCumX(idx).toFixed(1)} ${toCumY(p.projectedMastered).toFixed(1)}`,
    )
    .join(" ");

  return (
    <div className="space-y-5">
      {/* Grafik Batang Harian 7/30 Hari */}
      <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Huruf Baru Dikuasai per Hari
            </h3>
            <p className="text-xs text-slate-400">
              Garis putus-putus menandakan target harian ({dailyTargetCount}{" "}
              huruf/hari). Rata-rata 7 hari: {charts.avgDaily7d} huruf/hari.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-700/80 bg-night-900 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setRange("7d")}
              aria-pressed={range === "7d"}
              className={`rounded-lg px-3 py-1 font-semibold transition ${
                range === "7d"
                  ? "bg-gold-500 text-night-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              7 Hari
            </button>
            <button
              type="button"
              onClick={() => setRange("30d")}
              aria-pressed={range === "30d"}
              className={`rounded-lg px-3 py-1 font-semibold transition ${
                range === "30d"
                  ? "bg-gold-500 text-night-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              30 Hari
            </button>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${barWidth} ${barHeight}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`Grafik batang huruf baru dikuasai dalam ${range === "7d" ? "7" : "30"} hari terakhir`}
        >
          {/* Sumbu Y label */}
          <text
            x={padLeft - 6}
            y={padTop + 4}
            textAnchor="end"
            className="fill-slate-400 text-[10px]"
          >
            {maxBarValue}
          </text>
          <text
            x={padLeft - 6}
            y={padTop + innerH}
            textAnchor="end"
            className="fill-slate-400 text-[10px]"
          >
            0
          </text>
          <line
            x1={padLeft}
            y1={padTop + innerH}
            x2={barWidth - padRight}
            y2={padTop + innerH}
            className="stroke-slate-700"
            strokeWidth={1}
          />

          {/* Batang harian */}
          {points.map((point, idx) => {
            const h = (point.newMasteredCount / maxBarValue) * innerH;
            const x = padLeft + idx * step + (step - rectW) / 2;
            const y = padTop + innerH - h;
            const showLabel =
              range === "7d" ||
              idx === 0 ||
              idx === points.length - 1 ||
              idx % 7 === 0;
            return (
              <g key={point.dateWib}>
                <title>
                  {point.shortLabel}: {point.newMasteredCount} /{" "}
                  {point.targetCount} huruf
                </title>
                <rect
                  x={x}
                  y={Math.min(y, padTop + innerH - 2)}
                  width={rectW}
                  height={Math.max(h, point.newMasteredCount > 0 ? 3 : 1)}
                  rx={range === "7d" ? 4 : 2}
                  className={
                    point.targetMet
                      ? "fill-emerald-400"
                      : point.newMasteredCount > 0
                        ? "fill-amber-400"
                        : "fill-slate-800"
                  }
                />
                {range === "7d" && point.newMasteredCount > 0 ? (
                  <text
                    x={x + rectW / 2}
                    y={Math.max(12, y - 5)}
                    textAnchor="middle"
                    className="fill-slate-200 text-[10px] font-bold"
                  >
                    {point.newMasteredCount}
                  </text>
                ) : null}
                {showLabel ? (
                  <text
                    x={x + rectW / 2}
                    y={barHeight - 8}
                    textAnchor="middle"
                    className="fill-slate-400 text-[9px]"
                  >
                    {point.shortLabel}
                  </text>
                ) : null}
              </g>
            );
          })}

          {/* Garis Target Harian */}
          <line
            x1={padLeft}
            y1={targetY}
            x2={barWidth - padRight}
            y2={targetY}
            className="stroke-gold-400"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
          <text
            x={barWidth - padRight}
            y={Math.max(11, targetY - 4)}
            textAnchor="end"
            className="fill-gold-300 text-[9px] font-semibold"
          >
            Target {dailyTargetCount}
          </text>
        </svg>
      </div>

      {/* Grafik Kurva Kumulatif 30 Hari */}
      <div className="rounded-2xl border border-slate-800 bg-night-950/80 p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              Kurva Kumulatif vs Proyeksi Target
            </h3>
            <p className="text-xs text-slate-400">
              Total huruf dikuasai dalam 30 hari dibanding laju target harian.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-emerald-300">
              <span className="inline-block h-2 w-3 rounded-sm bg-emerald-400" />
              Aktual
            </span>
            <span className="inline-flex items-center gap-1.5 text-sky-300">
              <span className="inline-block h-0.5 w-3 border-t-2 border-dashed border-sky-400" />
              Proyeksi
            </span>
          </div>
        </div>

        <svg
          viewBox={`0 0 ${cumW} ${cumH}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label="Grafik kurva kumulatif total huruf dikuasai dibanding proyeksi"
        >
          <text
            x={padLeft - 6}
            y={padTop + 4}
            textAnchor="end"
            className="fill-slate-400 text-[10px]"
          >
            {maxCumValue}
          </text>
          <text
            x={padLeft - 6}
            y={padTop + cumInnerH}
            textAnchor="end"
            className="fill-slate-400 text-[10px]"
          >
            0
          </text>
          <line
            x1={padLeft}
            y1={padTop + cumInnerH}
            x2={cumW - padRight}
            y2={padTop + cumInnerH}
            className="stroke-slate-700"
            strokeWidth={1}
          />

          <path
            d={projectedPath}
            fill="none"
            className="stroke-sky-400/80"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <path
            d={actualPath}
            fill="none"
            className="stroke-emerald-400"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {cumPoints.length > 0 ? (
            <>
              <text
                x={toCumX(0)}
                y={cumH - 8}
                textAnchor="start"
                className="fill-slate-400 text-[9px]"
              >
                {cumPoints[0]?.shortLabel}
              </text>
              <text
                x={toCumX(cumPoints.length - 1)}
                y={cumH - 8}
                textAnchor="end"
                className="fill-slate-400 text-[9px]"
              >
                {cumPoints[cumPoints.length - 1]?.shortLabel}
              </text>
              <circle
                cx={toCumX(cumPoints.length - 1)}
                cy={toCumY(
                  cumPoints[cumPoints.length - 1]?.actualMastered ?? 0,
                )}
                r={4}
                className="fill-emerald-300"
              />
            </>
          ) : null}
        </svg>
      </div>
    </div>
  );
}
