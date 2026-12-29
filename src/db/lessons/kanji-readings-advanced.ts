import type { KanjiReadingGuide } from "./kanji-readings-types";

export const KANJI_READING_GUIDES_ADVANCED: Record<string, KanjiReadingGuide> =
  {
    "lesson-kanji-n2-ha": {
      kunyomi: [],
      onyomi: [
        {
          kana: "ハ",
          romaji: "ha",
          examples: [
            {
              word: "把握",
              reading: "はあく",
              meaning: "Memahami / menguasai situasi secara utuh",
            },
            {
              word: "把持",
              reading: "はじ",
              meaning: "Memegang erat",
            },
          ],
          sentence: {
            jp: "まず全体の状況を正確に把握することが大切です。",
            reading:
              "まずぜんたいのじょうきょうをせいかくにはあくすることがたいせつです。",
            meaning:
              "Pertama-tama, penting untuk memahami situasi keseluruhan secara akurat.",
          },
        },
      ],
    },
    "lesson-kanji-n2-i": {
      kunyomi: [],
      onyomi: [
        {
          kana: "イ",
          romaji: "i",
          examples: [
            {
              word: "維持",
              reading: "いじ",
              meaning: "Mempertahankan / memelihara",
            },
            {
              word: "繊維",
              reading: "せんい",
              meaning: "Serat",
            },
          ],
          sentence: {
            jp: "健康を維持するために毎朝ジョギングをしています。",
            reading: "けんこうをいじするためにまいあさじょぎんぐをしています。",
            meaning: "Saya jogging setiap pagi untuk menjaga kesehatan tubuh.",
          },
        },
      ],
    },
    "lesson-kanji-n1-mou": {
      kunyomi: [
        {
          kana: "あみ",
          romaji: "ami",
          examples: [
            { word: "網", reading: "あみ", meaning: "Jaring" },
            { word: "金網", reading: "かなあみ", meaning: "Kawat jaring" },
          ],
          sentence: {
            jp: "窓に網を取り付けたので、虫が入りにくくなりました。",
            reading:
              "まどにあみをとりつけたので、むしがはいりにくくなりました。",
            meaning:
              "Karena jaring sudah dipasang di jendela, serangga jadi sulit masuk.",
          },
        },
      ],
      onyomi: [
        {
          kana: "モウ",
          romaji: "mou",
          examples: [
            {
              word: "網羅",
              reading: "もうら",
              meaning: "Mencakup seluruhnya",
            },
            {
              word: "交通網",
              reading: "こうつうもう",
              meaning: "Jaringan transportasi",
            },
          ],
          sentence: {
            jp: "この参考書は試験範囲を網羅しています。",
            reading: "このさんこうしょはしけんはんいをもうらしています。",
            meaning:
              "Buku referensi ini mencakup seluruh cakupan materi ujian.",
          },
        },
      ],
    },
    "lesson-kanji-n1-sui": {
      kunyomi: [
        {
          kana: "と.げる",
          romaji: "to(geru)",
          examples: [
            {
              word: "成し遂げる",
              reading: "なしとげる",
              meaning: "Menuntaskan / meraih keberhasilan",
            },
          ],
          sentence: {
            jp: "彼女は長年の夢をついに成し遂げました。",
            reading: "かのじょはながねんのゆめをついになしとげました。",
            meaning: "Dia akhirnya berhasil mewujudkan impian lamanya.",
          },
        },
      ],
      onyomi: [
        {
          kana: "スイ",
          romaji: "sui",
          examples: [
            {
              word: "遂行",
              reading: "すいこう",
              meaning: "Melaksanakan hingga tuntas",
            },
            {
              word: "未遂",
              reading: "みすい",
              meaning: "Percobaan yang gagal",
            },
          ],
          sentence: {
            jp: "チーム全員で与えられた任務を遂行しました。",
            reading: "ちーむぜんいんであたえられたにんむをすいこうした。",
            meaning:
              "Seluruh tim melaksanakan tugas yang diberikan hingga tuntas.",
          },
        },
      ],
    },
  };
