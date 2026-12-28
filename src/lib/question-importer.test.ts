import { describe, expect, test } from "bun:test";
import {
  generateDeterministicQuestionId,
  parseCsvRecords,
  parseQuestionsPayload,
} from "./question-importer";

describe("question-importer", () => {
  test("mem-parse JSON array dan format objek { questions }", () => {
    const sample = {
      questions: [
        {
          jlptLevel: "N5",
          category: "vocab",
          difficulty: "normal",
          prompt: "Apa arti kata 'ねこ'?",
          subPrompt: "ねこ (猫)",
          options: ["Kucing", "Anjing", "Burung", "Ikan"],
          correctIndex: 0,
          explanation: "ねこ (neko) berarti kucing.",
        },
      ],
    };

    const result = parseQuestionsPayload(JSON.stringify(sample), "json");
    expect(result.errors.length).toBe(0);
    expect(result.valid.length).toBe(1);
    expect(result.valid[0]?.id.startsWith("imp-n5-")).toBe(true);
  });

  test("mem-parse CSV dengan tanda kutip, koma internal, dan teks Jepang", () => {
    const csv = [
      "jlptLevel,category,difficulty,prompt,subPrompt,option1,option2,option3,option4,correctIndex,explanation",
      'N3,vocab,normal,"Apa arti 努力?",努力,"Usaha keras, tekun",Malas,Tidur,Cepat,0,"努力 berarti usaha keras, dilakukan tekun."',
    ].join("\r\n");

    const records = parseCsvRecords(csv);
    expect(records.length).toBe(1);
    expect(records[0]?.option1).toBe("Usaha keras, tekun");

    const parsed = parseQuestionsPayload(csv, "csv");
    expect(parsed.errors.length).toBe(0);
    expect(parsed.valid.length).toBe(1);
    expect(parsed.valid[0]?.options[0]).toBe("Usaha keras, tekun");
  });

  test("menolak baris tidak valid termasuk URL CDN eksternal pada audioUrl", () => {
    const invalidJson = JSON.stringify([
      {
        jlptLevel: "N5",
        category: "vocab",
        difficulty: "normal",
        prompt: "Opsi kurang",
        options: ["A", "B", "C"],
        correctIndex: 0,
        explanation: "Kurang dari 4 opsi.",
      },
      {
        jlptLevel: "N5",
        category: "vocab",
        difficulty: "normal",
        prompt: "Audio eksternal",
        options: ["A", "B", "C", "D"],
        correctIndex: 1,
        explanation: "Dilarang memakai CDN eksternal.",
        audioUrl: "https://cdn.example.com/audio.mp3",
      },
    ]);

    const parsed = parseQuestionsPayload(invalidJson, "json");
    expect(parsed.valid.length).toBe(0);
    expect(parsed.errors.length).toBe(2);
  });

  test("menghasilkan ID deterministik untuk soal yang sama", () => {
    const a = generateDeterministicQuestionId({
      jlptLevel: "N4",
      category: "kanji",
      difficulty: "normal",
      prompt: "Apa bacaan 勉強?",
      subPrompt: "勉強",
    });
    const b = generateDeterministicQuestionId({
      jlptLevel: "N4",
      category: "kanji",
      difficulty: "normal",
      prompt: "Apa bacaan 勉強?",
      subPrompt: "勉強",
    });
    expect(a).toBe(b);
  });
});
