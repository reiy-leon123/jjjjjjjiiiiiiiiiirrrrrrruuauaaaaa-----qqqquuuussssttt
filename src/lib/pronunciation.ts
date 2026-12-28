import type { LessonCategory } from "@/db/schema";
import { katakanaToHiragana, romajiToHiragana } from "./dojo-audio";

export type PronunciationVerdict = "perfect" | "close" | "retry";

export interface PronunciationResult {
  verdict: PronunciationVerdict;
  matchedText: string | null;
  heardText: string;
  message: string;
}

const KANA_HOMOPHONES: Record<string, string[]> = {
  あ: ["亜", "阿"],
  い: ["胃", "井", "意", "位", "異"],
  う: ["鵜", "卯", "有"],
  え: ["絵", "柄", "江", "餌"],
  お: ["尾", "緒", "男", "小"],
  か: ["蚊", "可", "歌", "花", "日"],
  き: ["木", "気", "黄", "期", "機"],
  く: ["九", "区", "句", "苦"],
  け: ["毛", "家", "気"],
  こ: ["子", "個", "戸", "湖", "古"],
  さ: ["差", "左", "佐"],
  し: ["四", "市", "死", "詩", "師", "歯", "氏"],
  す: ["酢", "巣", "素", "数"],
  せ: ["背", "瀬", "世"],
  そ: ["素", "祖"],
  た: ["田", "多", "他"],
  ち: ["血", "地", "千", "知", "乳"],
  つ: ["津", "都", "通"],
  て: ["手", "てい"],
  と: ["戸", "都", "図", "途"],
  な: ["名", "菜", "無"],
  に: ["二", "荷", "似"],
  ぬ: ["沼"],
  ね: ["根", "音", "寝", "値"],
  の: ["野", "乃", "脳"],
  は: ["歯", "葉", "刃", "派", "波", "羽"],
  ひ: ["日", "火", "灯", "非", "比", "費"],
  ふ: ["麩", "不", "負", "譜", "歩"],
  へ: ["辺", "屁", "部"],
  ほ: ["帆", "穂", "歩"],
  ま: ["間", "真", "魔", "麻"],
  み: ["実", "身", "味", "未", "三"],
  む: ["無", "六", "夢"],
  め: ["目", "芽", "女", "眼"],
  も: ["藻", "もぐ"],
  や: ["矢", "屋", "八", "野"],
  ゆ: ["湯", "油", "由"],
  よ: ["世", "夜", "四", "代"],
  ら: ["良", "羅"],
  り: ["利", "理", "李", "里"],
  る: ["留", "流"],
  れ: ["例", "礼", "零"],
  ろ: ["炉", "路", "露"],
  わ: ["輪", "和", "話"],
  を: ["お", "尾", "小", "男"],
  ん: ["うん", "うーん", "む"],
};

const PUNCTUATION_RE = /[\s。、,.!?！？「」『』（）()・\-'"’]+/g;

function normalizeSpeechText(raw: string): string {
  return katakanaToHiragana(raw.trim())
    .toLowerCase()
    .replace(PUNCTUATION_RE, "");
}

function stripElongation(text: string): string {
  return text.replace(/[ーっ]/g, "");
}

function buildTargetSet(lesson: {
  symbol: string;
  reading: string;
  category: LessonCategory;
}): { exactTargets: Set<string>; looseTargets: Set<string> } {
  const exactTargets = new Set<string>();
  const looseTargets = new Set<string>();

  const add = (value: string) => {
    const norm = normalizeSpeechText(value);
    if (!norm) return;
    exactTargets.add(norm);
    const stripped = stripElongation(norm);
    if (stripped) looseTargets.add(stripped);
  };

  add(lesson.symbol);

  if (lesson.category === "hiragana" || lesson.category === "katakana") {
    const kanaBase =
      lesson.category === "katakana"
        ? katakanaToHiragana(lesson.symbol)
        : lesson.symbol;
    add(kanaBase);
    const homophones = KANA_HOMOPHONES[kanaBase] ?? [];
    for (const h of homophones) {
      add(h);
    }
  }

  const readingParts = lesson.reading
    .split("/")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  for (const part of readingParts) {
    // Versi penuh tanpa tanda kurung: oo(kii) -> ookii
    const fullRomaji = part.replace(/[()]/g, "").trim();
    add(fullRomaji);
    add(romajiToHiragana(fullRomaji));

    // Versi akar sebelum tanda kurung: oo(kii) -> oo, a(geru) -> a
    const rootRomaji = part.replace(/\([^)]*\)/g, "").trim();
    if (rootRomaji && rootRomaji !== fullRomaji) {
      add(rootRomaji);
      add(romajiToHiragana(rootRomaji));
    }
  }

  return { exactTargets, looseTargets };
}

export function evaluatePronunciation(
  transcripts: string[],
  lesson: {
    symbol: string;
    reading: string;
    category: LessonCategory;
  },
): PronunciationResult {
  const cleanedTranscripts = transcripts
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  if (cleanedTranscripts.length === 0) {
    return {
      verdict: "retry",
      matchedText: null,
      heardText: "",
      message:
        "Suara belum tertangkap jelas. Coba ucapkan lebih dekat ke mikrofon.",
    };
  }

  const { exactTargets, looseTargets } = buildTargetSet(lesson);
  const heardText = cleanedTranscripts[0] ?? "";

  for (const candidate of cleanedTranscripts) {
    const norm = normalizeSpeechText(candidate);
    if (!norm) continue;
    if (exactTargets.has(norm)) {
      return {
        verdict: "perfect",
        matchedText: candidate,
        heardText: candidate,
        message: `Bagus! Pengucapan "${candidate}" cocok dengan ${lesson.symbol} (${lesson.reading}).`,
      };
    }
  }

  for (const candidate of cleanedTranscripts) {
    const norm = normalizeSpeechText(candidate);
    const stripped = stripElongation(norm);
    if (!stripped) continue;

    if (looseTargets.has(stripped)) {
      return {
        verdict: "close",
        matchedText: candidate,
        heardText: candidate,
        message: `Hampir tepat! Terdengar "${candidate}" — coba ucapkan lebih ringkas sesuai "${lesson.reading}".`,
      };
    }

    for (const target of exactTargets) {
      if (
        target.length >= 1 &&
        norm.length >= target.length &&
        norm.length <= target.length + 2 &&
        norm.includes(target)
      ) {
        return {
          verdict: "close",
          matchedText: candidate,
          heardText: candidate,
          message: `Hampir tepat! Terdengar "${candidate}" yang mengandung bunyi "${target}".`,
        };
      }
    }
  }

  return {
    verdict: "retry",
    matchedText: null,
    heardText,
    message: `Terdengar "${heardText}", belum cocok dengan ${lesson.symbol} (${lesson.reading}). Dengarkan contoh lalu coba lagi.`,
  };
}
