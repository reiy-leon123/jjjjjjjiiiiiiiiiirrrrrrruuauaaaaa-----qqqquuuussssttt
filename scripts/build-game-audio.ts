import fs from "node:fs";
import path from "node:path";

const FORCE = process.argv.includes("--force");
const RENAME_ONLY = process.argv.includes("--rename-only");
const CONCURRENCY = 4;
const MIN_VALID_BYTES = 1000;

const ROOT_DIR = path.resolve(import.meta.dir, "..");
const RAW_DIR = path.join(ROOT_DIR, "public", "audio", "raw");
const OUT_DIR = path.join(ROOT_DIR, "public", "assets", "audio");

/** Tahap 1: Rename idempotent 49 file Jepang di public/audio/raw/chara/ ke Inggris */
const RENAME_MAP: ReadonlyArray<readonly [string, string]> = [
  // chara/male/ (13 files)
  ["chara/male/よろしく頼む.mp3", "chara/male/male_greeting.mp3"],
  ["chara/male/「さあ、いくぞ！」.mp3", "chara/male/male_start.mp3"],
  ["chara/male/「とう！」.mp3", "chara/male/male_attack1.mp3"],
  ["chara/male/「くらえ！」.mp3", "chara/male/male_attack2.mp3"],
  ["chara/male/「甘い！」.mp3", "chara/male/male_attack3.mp3"],
  ["chara/male/「受けてみろ！奥義！」.mp3", "chara/male/male_crit1.mp3"],
  ["chara/male/「集え精霊の力よ！」.mp3", "chara/male/male_crit2.mp3"],
  ["chara/male/「ぐっ！」.mp3", "chara/male/male_hurt1.mp3"],
  ["chara/male/「ぐああっ！」.mp3", "chara/male/male_hurt2_defeat.mp3"],
  ["chara/male/「効かないぞ！」.mp3", "chara/male/male_block.mp3"],
  ["chara/male/「これは強敵だな…！」.mp3", "chara/male/male_boss.mp3"],
  ["chara/male/「やった！」.mp3", "chara/male/male_victory1.mp3"],
  ["chara/male/「やるじゃないか！」.mp3", "chara/male/male_victory2.mp3"],

  // chara/female/ (36 files)
  ["chara/female/「よろしくお願いね」.mp3", "chara/female/female_greeting.mp3"],
  ["chara/female/「先を急ぎましょう」.mp3", "chara/female/female_start.mp3"],
  ["chara/female/「はあーっ！」.mp3", "chara/female/female_attack1.mp3"],
  ["chara/female/「スキあり！」.mp3", "chara/female/female_attack2.mp3"],
  ["chara/female/「覚悟しなさい！」.mp3", "chara/female/female_attack3.mp3"],
  [
    "chara/female/「かわせるかしら！？」.mp3",
    "chara/female/female_attack4.mp3",
  ],
  ["chara/female/「紫電一閃！」.mp3", "chara/female/female_crit1.mp3"],
  [
    "chara/female/「受けてみなさい！奥義！」.mp3",
    "chara/female/female_crit2.mp3",
  ],
  ["chara/female/「きゃっ！」.mp3", "chara/female/female_hurt1.mp3"],
  ["chara/female/「いやっ！」.mp3", "chara/female/female_hurt2.mp3"],
  ["chara/female/「きゃああーー！」.mp3", "chara/female/female_defeat.mp3"],
  ["chara/female/「効かないわ！」.mp3", "chara/female/female_block.mp3"],
  ["chara/female/「危ない！」.mp3", "chara/female/female_danger.mp3"],
  ["chara/female/「負けられないわ！」.mp3", "chara/female/female_boss.mp3"],
  [
    "chara/female/「おめでとうございます」.mp3",
    "chara/female/announcer_congratulations.mp3",
  ],
  ["chara/female/「満点」.mp3", "chara/female/announcer_perfect.mp3"],
  [
    "chara/female/「レベルアップ」.mp3",
    "chara/female/announcer_levelup_short.mp3",
  ],
  [
    "chara/female/「レベルアップしました」.mp3",
    "chara/female/announcer_levelup.mp3",
  ],
  [
    "chara/female/「レベルが上がりました」.mp3",
    "chara/female/announcer_levelup_alt.mp3",
  ],
  [
    "chara/female/「セーブしますか？」.mp3",
    "chara/female/announcer_save_prompt.mp3",
  ],
  ["chara/female/「セーブします」.mp3", "chara/female/announcer_saving.mp3"],
  [
    "chara/female/「データを保存しました」.mp3",
    "chara/female/announcer_save_done.mp3",
  ],
  [
    "chara/female/「データを記録します」.mp3",
    "chara/female/announcer_recording.mp3",
  ],
  [
    "chara/female/「このデータをロードしますか？」.mp3",
    "chara/female/announcer_load_prompt.mp3",
  ],
  ["chara/female/「ロードします」.mp3", "chara/female/announcer_loading.mp3"],
  [
    "chara/female/「読み込みが完了しました」.mp3",
    "chara/female/announcer_load_done.mp3",
  ],
  ["chara/female/「問題です」.mp3", "chara/female/announcer_quiz_start.mp3"],
  ["chara/female/「次の問題です」.mp3", "chara/female/announcer_quiz_next.mp3"],
  [
    "chara/female/「最後の問題です」.mp3",
    "chara/female/announcer_quiz_last.mp3",
  ],
  ["chara/female/「正解」.mp3", "chara/female/announcer_correct.mp3"],
  ["chara/female/「不合格です」.mp3", "chara/female/announcer_failed.mp3"],
  [
    "chara/female/「不合格です」 (1).mp3",
    "chara/female/announcer_failed_dup.mp3",
  ],
  [
    "chara/female/「回答を選択してください」.mp3",
    "chara/female/announcer_select_answer.mp3",
  ],
  [
    "chara/female/「正しいものを選んでください」.mp3",
    "chara/female/announcer_choose_correct.mp3",
  ],
  ["chara/female/「3、2、1、0」.mp3", "chara/female/announcer_countdown.mp3"],
  ["chara/female/「ステージ」.mp3", "chara/female/announcer_stage.mp3"],
];

type AudioPreset = "bgm" | "ambience" | "sfx" | "sfx-trim" | "jingle" | "voice";

interface AudioBuildJob {
  outName: string;
  srcRel: string;
  preset: AudioPreset;
}

const BUILD_JOBS: readonly AudioBuildJob[] = [
  // 5 BGM (PeriTune seamless loops — NO silence trimming)
  {
    outName: "bgm-hub.mp3",
    srcRel: "bgm/konohana/Loop_ogg_m4a/PerituneMaterial_Sakuya_loop.mp3",
    preset: "bgm",
  },
  {
    outName: "bgm-dojo.mp3",
    srcRel: "bgm/konohana/Loop_ogg_m4a/PerituneMaterial_Shizima_loop.mp3",
    preset: "bgm",
  },
  {
    outName: "bgm-explore.mp3",
    srcRel: "bgm/konohana/Loop_ogg_m4a/PerituneMaterial_Michikusa2_loop.mp3",
    preset: "bgm",
  },
  {
    outName: "bgm-combat.mp3",
    srcRel: "bgm/battle_tracks/Loop/PerituneMaterial_Raid_Ethnic_loop.mp3",
    preset: "bgm",
  },
  {
    outName: "bgm-boss.mp3",
    srcRel: "bgm/battle_tracks/Loop/PerituneMaterial_EpicBattle_loop.mp3",
    preset: "bgm",
  },

  // 5 Zone Ambience (seamless 22s loop with 2s crossfade)
  {
    outName: "amb-n5.mp3",
    srcRel: "environmental/sound_water_riverbank.mp3",
    preset: "ambience",
  },
  {
    outName: "amb-n4.mp3",
    srcRel: "environmental/summer_mountain.mp3",
    preset: "ambience",
  },
  {
    outName: "amb-n3.mp3",
    srcRel: "environmental/light_rain.mp3",
    preset: "ambience",
  },
  {
    outName: "amb-n2.mp3",
    srcRel: "environmental/crows_cawing.mp3",
    preset: "ambience",
  },
  {
    outName: "amb-n1.mp3",
    srcRel: "environmental/thunderstorm.mp3",
    preset: "ambience",
  },

  // 22 Short SFX
  { outName: "sfx-attack1.mp3", srcRel: "sword/sword1.mp3", preset: "sfx" },
  { outName: "sfx-attack2.mp3", srcRel: "sword/sword2.mp3", preset: "sfx" },
  { outName: "sfx-attack3.mp3", srcRel: "sword/sword3.mp3", preset: "sfx" },
  { outName: "sfx-crit.mp3", srcRel: "sword/sword_power.mp3", preset: "sfx" },
  {
    outName: "sfx-encounter.mp3",
    srcRel: "sword/sword_drawn.mp3",
    preset: "sfx",
  },
  {
    outName: "sfx-sheath.mp3",
    srcRel: "sword/sword_sheath.mp3",
    preset: "sfx",
  },
  { outName: "sfx-hurt1.mp3", srcRel: "hit/hit.mp3", preset: "sfx" },
  {
    outName: "sfx-hurt2.mp3",
    srcRel: "punch/heavy_punch.mp3",
    preset: "sfx",
  },
  { outName: "sfx-block.mp3", srcRel: "shield/shield1.mp3", preset: "sfx" },
  {
    outName: "sfx-boss-intro.mp3",
    srcRel: "monster/dragon.mp3",
    preset: "sfx",
  },
  {
    outName: "sfx-monster-atk.mp3",
    srcRel: "monster/slime_att.mp3",
    preset: "sfx",
  },
  {
    outName: "sfx-boss-atk.mp3",
    srcRel: "monster/dragon_hit.mp3",
    preset: "sfx",
  },
  { outName: "sfx-heal.mp3", srcRel: "effect/recovery1.mp3", preset: "sfx" },
  {
    outName: "sfx-buff.mp3",
    srcRel: "effect/status_increase.mp3",
    preset: "sfx",
  },
  { outName: "sfx-warp.mp3", srcRel: "effect/warp.mp3", preset: "sfx" },
  { outName: "sfx-jump.mp3", srcRel: "effect/jump_landing.mp3", preset: "sfx" },
  { outName: "sfx-click.mp3", srcRel: "ui/click_cute.mp3", preset: "sfx" },
  { outName: "sfx-cancel.mp3", srcRel: "ui/cancel_cute.mp3", preset: "sfx" },
  { outName: "sfx-coin.mp3", srcRel: "ui/coin.mp3", preset: "sfx" },
  {
    outName: "sfx-correct.mp3",
    srcRel: "ui/correct.mp3",
    preset: "sfx-trim",
  },
  { outName: "sfx-wrong.mp3", srcRel: "ui/wrong.mp3", preset: "sfx" },
  {
    outName: "sfx-time-warning.mp3",
    srcRel: "ui/time_limit.mp3",
    preset: "sfx",
  },

  // 4 Jingles
  {
    outName: "sfx-victory.mp3",
    srcRel: "jingle/victory.mp3",
    preset: "jingle",
  },
  {
    outName: "sfx-stage-clear.mp3",
    srcRel: "jingle/defeat_boss.mp3",
    preset: "jingle",
  },
  { outName: "sfx-defeat.mp3", srcRel: "jingle/defeat.mp3", preset: "jingle" },
  {
    outName: "sfx-levelup.mp3",
    srcRel: "jingle/levelup.mp3",
    preset: "jingle",
  },

  // 14 Male (Kenji) Voices
  {
    outName: "voice-male-greeting.mp3",
    srcRel: "chara/male/male_greeting.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-start.mp3",
    srcRel: "chara/male/male_start.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-attack1.mp3",
    srcRel: "chara/male/male_attack1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-attack2.mp3",
    srcRel: "chara/male/male_attack2.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-attack3.mp3",
    srcRel: "chara/male/male_attack3.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-crit1.mp3",
    srcRel: "chara/male/male_crit1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-crit2.mp3",
    srcRel: "chara/male/male_crit2.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-hurt1.mp3",
    srcRel: "chara/male/male_hurt1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-hurt2.mp3",
    srcRel: "chara/male/male_hurt2_defeat.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-defeat.mp3",
    srcRel: "chara/male/male_hurt2_defeat.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-block.mp3",
    srcRel: "chara/male/male_block.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-boss.mp3",
    srcRel: "chara/male/male_boss.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-victory1.mp3",
    srcRel: "chara/male/male_victory1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-male-victory2.mp3",
    srcRel: "chara/male/male_victory2.mp3",
    preset: "voice",
  },

  // 16 Female (Yuki) Voices
  {
    outName: "voice-female-greeting.mp3",
    srcRel: "chara/female/female_greeting.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-start.mp3",
    srcRel: "chara/female/female_start.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-attack1.mp3",
    srcRel: "chara/female/female_attack1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-attack2.mp3",
    srcRel: "chara/female/female_attack2.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-attack3.mp3",
    srcRel: "chara/female/female_attack3.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-attack4.mp3",
    srcRel: "chara/female/female_attack4.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-crit1.mp3",
    srcRel: "chara/female/female_crit1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-crit2.mp3",
    srcRel: "chara/female/female_crit2.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-hurt1.mp3",
    srcRel: "chara/female/female_hurt1.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-hurt2.mp3",
    srcRel: "chara/female/female_hurt2.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-block.mp3",
    srcRel: "chara/female/female_block.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-boss.mp3",
    srcRel: "chara/female/female_boss.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-danger.mp3",
    srcRel: "chara/female/female_danger.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-victory1.mp3",
    srcRel: "chara/female/announcer_congratulations.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-victory2.mp3",
    srcRel: "chara/female/announcer_perfect.mp3",
    preset: "voice",
  },
  {
    outName: "voice-female-defeat.mp3",
    srcRel: "chara/female/female_defeat.mp3",
    preset: "voice",
  },

  // 8 System/Save/Quiz Announcer Voices
  {
    outName: "announcer-save-prompt.mp3",
    srcRel: "chara/female/announcer_save_prompt.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-save-done.mp3",
    srcRel: "chara/female/announcer_save_done.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-load-done.mp3",
    srcRel: "chara/female/announcer_load_done.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-levelup.mp3",
    srcRel: "chara/female/announcer_levelup.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-quiz-start.mp3",
    srcRel: "chara/female/announcer_quiz_start.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-quiz-next.mp3",
    srcRel: "chara/female/announcer_quiz_next.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-quiz-last.mp3",
    srcRel: "chara/female/announcer_quiz_last.mp3",
    preset: "voice",
  },
  {
    outName: "announcer-quiz-perfect.mp3",
    srcRel: "chara/female/announcer_perfect.mp3",
    preset: "voice",
  },
];

function renameRawCharacterFiles(): { renamed: number; skipped: number } {
  let renamed = 0;
  let skipped = 0;

  for (const [oldRel, newRel] of RENAME_MAP) {
    const oldAbs = path.join(RAW_DIR, oldRel);
    const newAbs = path.join(RAW_DIR, newRel);

    if (fs.existsSync(oldAbs) && !fs.existsSync(newAbs)) {
      fs.renameSync(oldAbs, newAbs);
      renamed += 1;
    } else if (fs.existsSync(newAbs)) {
      skipped += 1;
    } else {
      throw new Error(`File mentah tidak ditemukan untuk rename: ${oldRel}`);
    }
  }

  return { renamed, skipped };
}

function buildFfmpegArgs(
  srcAbs: string,
  outAbs: string,
  preset: AudioPreset,
): string[] {
  const base = ["ffmpeg", "-y", "-loglevel", "error", "-i", srcAbs];
  switch (preset) {
    case "bgm":
      return [
        ...base,
        "-af",
        "loudnorm=I=-18:TP=-1.5:LRA=11",
        "-ac",
        "2",
        "-ar",
        "44100",
        "-b:a",
        "96k",
        outAbs,
      ];
    case "ambience":
      return [
        ...base,
        "-filter_complex",
        "[0:a]asplit=2[a][b];[a]atrim=start=2:end=24,asetpts=PTS-STARTPTS[main];[b]atrim=start=0:end=2,asetpts=PTS-STARTPTS[head];[main][head]acrossfade=d=2:c1=tri:c2=tri,loudnorm=I=-24:TP=-2:LRA=11[out]",
        "-map",
        "[out]",
        "-ac",
        "2",
        "-ar",
        "44100",
        "-b:a",
        "64k",
        outAbs,
      ];
    case "sfx":
      return [
        ...base,
        "-af",
        "silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB,loudnorm=I=-15:TP=-1.5:LRA=11",
        "-ac",
        "1",
        "-ar",
        "44100",
        "-b:a",
        "64k",
        outAbs,
      ];
    case "sfx-trim":
      return [
        ...base,
        "-af",
        "silenceremove=start_periods=1:start_duration=0:start_threshold=-48dB,atrim=end=1.6,afade=t=out:st=1.35:d=0.25,loudnorm=I=-15:TP=-1.5:LRA=11",
        "-ac",
        "1",
        "-ar",
        "44100",
        "-b:a",
        "64k",
        outAbs,
      ];
    case "jingle":
      return [
        ...base,
        "-af",
        "loudnorm=I=-15:TP=-1.5:LRA=11",
        "-ac",
        "2",
        "-ar",
        "44100",
        "-b:a",
        "80k",
        outAbs,
      ];
    case "voice":
      return [
        ...base,
        "-af",
        "loudnorm=I=-14:TP=-1.5:LRA=9",
        "-ac",
        "1",
        "-ar",
        "44100",
        "-b:a",
        "64k",
        outAbs,
      ];
  }
}

async function processJob(
  job: AudioBuildJob,
): Promise<{ status: "built" | "skipped"; bytes: number }> {
  const srcAbs = path.join(RAW_DIR, job.srcRel);
  const outAbs = path.join(OUT_DIR, job.outName);

  if (!fs.existsSync(srcAbs)) {
    throw new Error(`Sumber audio tidak ditemukan: ${job.srcRel}`);
  }

  if (!FORCE && fs.existsSync(outAbs)) {
    const stat = fs.statSync(outAbs);
    if (stat.size > MIN_VALID_BYTES) {
      return { status: "skipped", bytes: stat.size };
    }
  }

  const args = buildFfmpegArgs(srcAbs, outAbs, job.preset);
  const proc = Bun.spawn(args, {
    stdout: "ignore",
    stderr: "pipe",
  });
  const stderr = await new Response(proc.stderr).text();
  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    throw new Error(
      `ffmpeg gagal untuk ${job.outName} (${job.srcRel}): ${stderr.trim()}`,
    );
  }

  const stat = fs.statSync(outAbs);
  if (stat.size <= MIN_VALID_BYTES) {
    throw new Error(
      `Output audio terlalu kecil (${stat.size}B): ${job.outName}`,
    );
  }

  return { status: "built", bytes: stat.size };
}

async function main() {
  if (!fs.existsSync(RAW_DIR)) {
    throw new Error(`Folder audio mentah tidak ditemukan: ${RAW_DIR}`);
  }

  const renameStats = renameRawCharacterFiles();
  console.log(
    `[Stage 1] Rename chara/*.mp3 selesai — diubah: ${renameStats.renamed}, sudah rapi: ${renameStats.skipped}`,
  );

  if (RENAME_ONLY) return;

  fs.mkdirSync(OUT_DIR, { recursive: true });

  let built = 0;
  let skipped = 0;
  let totalBytes = 0;

  for (let i = 0; i < BUILD_JOBS.length; i += CONCURRENCY) {
    const chunk = BUILD_JOBS.slice(i, i + CONCURRENCY);
    const results = await Promise.all(chunk.map(processJob));
    for (const res of results) {
      totalBytes += res.bytes;
      if (res.status === "built") built += 1;
      else skipped += 1;
    }
  }

  const totalMb = (totalBytes / (1024 * 1024)).toFixed(2);
  console.log(
    `[Stage 2] Build ${BUILD_JOBS.length} MP3 selesai — dibuat: ${built}, dilewati: ${skipped}, total: ${totalMb} MB`,
  );
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
