import type { StructuredTable } from '../types';

export interface G7T2Group {
  id: string;
  title: string;
  unitIds: string[];
}

export interface G7T2Grade {
  id: string;
  name: string;
  shortName: string;
  termLabel: string;
  sourceMode: string;
  groups: G7T2Group[];
  counts: {
    units: number;
    lessons: number;
    skills: number;
    questions: number;
    essays: number;
    mediaAssets: number;
  };
}

export interface G7T2Law {
  id: string;
  name: string;
  formula: string;
  note?: string;
  example?: string;
  src?: string;
}

export interface G7T2Example {
  id: string;
  prompt: string;
  answer: string;
  src?: string;
}

export type G7T2LessonBlock =
  | { t: 'h'; x: string }
  | { t: 'p'; x: string }
  | { t: 'law'; i: number }
  | { t: 'ex'; title?: string; q: string; steps?: { x: string }[] }
  | { t: 'note'; x: string }
  | { t: 'try'; q: string; opts: string[]; ans: number; sol: string }
  | { t: 'fig'; k: string; title?: string }
  | { t: 'end'; x: string };

export interface G7T2Lesson {
  id: string;
  unitId: string;
  title: string;
  blocks: G7T2LessonBlock[];
  order: number;
}

export interface G7T2Unit {
  id: string;
  gradeId: string;
  groupId: string;
  groupTitle: string;
  bookLabel?: string;
  pages?: string;
  title: string;
  goals?: string[];
  laws: G7T2Law[];
  examples: G7T2Example[];
  lessons: G7T2Lesson[];
  skills: string[];
  skillIds?: string[];
  imgKeys?: string[];
  order: number;
}

export interface G7T2Question {
  id: string;
  unitId: string;
  gradeId: string;
  sourceGradeId?: string;
  sourceGroupId?: string;
  skill: string;
  skillId?: string;
  type: 'mcq' | 'fill';
  text: string;
  options?: string[];
  correctIndex?: number;
  solution: string;
  difficulty: string;
  status: 'approved' | 'pending';
  src?: string;
  reviewNotes?: string[];
  imgKeys?: string[];
  tbl?: StructuredTable | null;
  order?: number;
}

export interface G7T2Essay {
  id: string;
  unitId: string;
  gradeId?: string;
  sourceGroupId?: string;
  unitTitle: string;
  gradeName: string;
  skill?: string;
  skillId?: string;
  kind?: string;
  src?: string;
  prompt: string;
  suggestedAnswer?: string;
  status: 'approved' | 'pending';
  reviewNotes?: string[];
  imgKeys?: string[];
  tbl?: StructuredTable | null;
  order?: number;
}

export interface G7T2MediaEntry {
  key: string;
  assetPath: string;
  mimeType: string;
  bytes: number;
  sha256: string;
  usedByQuestions: string[];
  usedByEssays: string[];
  usedByUnits: string[];
}

export interface G7T2Dataset {
  grade: G7T2Grade;
  units: G7T2Unit[];
  questions: G7T2Question[];
  essays: G7T2Essay[];
  mediaMap: Record<string, G7T2MediaEntry>;
}
