import type { LucideIcon } from 'lucide-react';

export interface DsaChildItem {
  name: string;
  gfgLink?: string;
  leetcodeLink?: string;
  practiceId?: string;
  description?: string;
}

export interface DsaPatternExample {
  problem: string;
  clue: string;
  why: string;
  trap: string;
}

export interface DsaPatternGuide {
  complexity: {
    time: string;
    space: string;
  };
  clues: string[];
  antiClues?: string[];
  examples?: DsaPatternExample[];
  brainSays?: string;
}

export interface DsaSubtopic {
  id: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard' | string;
  patternGuide?: DsaPatternGuide;
  children?: DsaChildItem[];
}

export interface DsaTopic {
  id: string;
  number?: number;
  title: string;
  icon: LucideIcon;
  color: string;
  description?: string;
  subtopics: DsaSubtopic[];
}

export interface PracticeExample {
  input: string;
  output: string;
  explanation?: string;
}

export interface PracticeTestCase {
  input: string;
  expected: string;
  label: string;
}

export interface PracticeProblemDef {
  id: string;
  title: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  difficultyColor: string;
  tags: string[];
  description: string;
  examples: PracticeExample[];
  constraints: string[];
  staticTestCases: PracticeTestCase[];
  generateRandomInput: () => string;
  solve: (input: string) => string;
  starters: Record<string, string>;
}

export interface Quote {
  text: string;
  author: string;
}
