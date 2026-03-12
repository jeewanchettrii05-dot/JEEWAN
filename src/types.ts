export interface WorldState {
  name: string;
  concept: string;
  lore: string;
  civilization: string;
  biology: string;
  visualDescription: string;
  imageUrl?: string;
  age: number; // in millennia or eras
  status: 'thriving' | 'declining' | 'stable' | 'chaotic';
}

export interface HistoryEntry {
  era: number;
  intervention: string;
  consequence: string;
  timestamp: number;
}
