/**
 * Few-shot examples for translation and suggestion prompts.
 * Each example demonstrates correct ALUPEC usage.
 */

export interface TranslationExample {
  source: string;
  target: string;
}

export interface SuggestionExample {
  flagged: string;
  issue: string;
  suggestion: string;
  confidence: number;
}

export const TRANSLATION_EXAMPLES: TranslationExample[] = [
  {
    source: "Thank you very much for your help.",
    target: "Mtu obrigadu pa bu djuda.",
  },
  {
    source: "The children are playing in the street.",
    target: "Es mininu sa ta djuga na rua.",
  },
  {
    source: "I do not want to go because it is raining.",
    target: "N ka kre ba pamodi sa ta txobe.",
  },
  {
    source: "There are 25 students in the class.",
    target: "Ten 25 studanti na aula.",
  },
  {
    source: "Apples and oranges fell from the tree.",
    target: "Mason ku laranja kai di arvi.",
  },
  {
    source: "He reads and writes every day.",
    target: "El ta lé i ta skrebi tudu dia.",
  },
  {
    source: "This book is bigger than that one.",
    target: "Es livru é mas grandi ki kel.",
  },
];

export const SUGGESTION_EXAMPLES: SuggestionExample[] = [
  {
    flagged: "tchuba",
    issue: 'ALUPEC digraph: use "tx" instead of "tch"',
    suggestion: "txuba",
    confidence: 0.95,
  },
];
