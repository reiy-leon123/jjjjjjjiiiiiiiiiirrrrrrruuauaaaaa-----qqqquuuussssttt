export interface KanjiWordExample {
  word: string;
  reading: string;
  meaning: string;
  audioUrl?: string | null;
}

export interface KanjiSentenceExample {
  jp: string;
  reading: string;
  meaning: string;
  audioUrl?: string | null;
}

export interface KanjiReadingItem {
  kana: string;
  romaji: string;
  examples: readonly KanjiWordExample[];
  sentence: KanjiSentenceExample;
}

export interface KanjiReadingGuide {
  kunyomi: readonly KanjiReadingItem[];
  onyomi: readonly KanjiReadingItem[];
}
