export type NoteCipher = 'C' | 'C#' | 'D' | 'D#' | 'E' | 'F' | 'F#' | 'G' | 'G#' | 'A' | 'A#' | 'B';
export type NotePortuguese = 'Dó' | 'Dó#' | 'Ré' | 'Ré#' | 'Mi' | 'Fá' | 'Fá#' | 'Sol' | 'Sol#' | 'Lá' | 'Lá#' | 'Si';

export type ChordType = 
  | 'major' 
  | 'minor' 
  | '7' 
  | 'maj7' 
  | 'm7' 
  | 'sus2' 
  | 'sus4' 
  | 'dim' 
  | 'aug' 
  | '6' 
  | 'm6' 
  | '9' 
  | 'add9' 
  | '5' 
  | 'm7b5';

export interface ChordShape {
  id: string;
  root: NoteCipher;
  rootPt: NotePortuguese;
  type: ChordType;
  symbol: string;
  namePt: string;
  formula: string;
  intervals: string[];
  notes: NoteCipher[];
  notesPt: NotePortuguese[];
  frets: (number | -1)[]; // 6 values from 6th (low E) to 1st (high E). -1 means muted (X), 0 means open (O)
  fingers: (number | 0)[]; // 0 means open/none, 1 index, 2 middle, 3 ring, 4 pinky
  baseFret?: number; // Starting fret if higher than 1
  barre?: { fret: number; fromString: number; toString: number };
  description: string;
  category: 'Iniciante' | 'Intermediário' | 'Avançado';
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonPart {
  id: string;
  title: string;
  contentMarkdown: string;
  audioExampleId?: string;
  fretboardHighlight?: {
    frets: { stringIndex: number; fret: number; label?: string }[];
  };
}

export interface PracticalExercise {
  id?: string;
  title: string;
  subtitle: string;
  targetBpm: number;
  targetRepetitions: number;
  timeSignature: { beats: number; noteValue: number };
  pickingPattern: string; // e.g. '↓ ↑ ↓ ↑ ↓ ↑ (Down-Up estrito)'
  notesSequence: {
    stringNumber: number; // 6, 5, 4, 3, 2, 1 (ou índice de peça/corda)
    noteCipher: NoteCipher | string;
    notePt: NotePortuguese | string;
    pickDirection: 'down' | 'up';
    fret?: number;
  }[];
  tablatureText: string;
  instructions?: string[];
  biomechanicTips?: string[];
  validationCriteria?: string;
  precisionCriteria?: string[];
  commonErrors?: string[];
  targetExecutionSeconds?: number;
}

export interface Lesson {
  id: string;
  level: number; // 0 to 5
  moduleTitle: string;
  lessonNumber: number;
  title: string;
  subtitle: string;
  objective: string;
  estimatedMinutes: number;
  parts: LessonPart[];
  quiz?: {
    questions: QuizQuestion[];
    passingScore: number;
  };
  practicalExercise?: PracticalExercise;
}

export interface LevelInfo {
  level: number;
  name: string;
  subtitle: string;
  badge: string;
  description: string;
  lessons: Lesson[];
}

export interface SoloLesson extends Lesson {
  stage: number; // 1 to 5
  prerequisites: string[];
  demonstrationAudioNotes?: { freq: number; duration: number }[];
  commonErrors: { issue: string; solution: string }[];
  musicalApplication: {
    title: string;
    tab: string;
    description: string;
  };
  challenge: {
    title: string;
    description: string;
    instruction: string;
  };
  masteryCriteria: {
    learning: string;
    consolidating: string;
    mastered: string;
  };
  speedGoals: {
    startingBpm: number;
    intermediateBpm: number;
    targetBpm: number;
  };
  reviewNotes: string;
}

export interface SoloCourseStage {
  id: string;
  stageNumber: number; // 1 to 5
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  lessons: SoloLesson[];
}

export interface ViolaoChordDiagram {
  name?: string;
  symbol: string;
  namePt: string;
  formula: string;
  notes: string[];
  notesPt: string[];
  frets: (number | -1)[]; // 6 strings from 6th (low E) to 1st (high E). -1 = abafada (X), 0 = solta (O)
  fingers: (number | 0)[]; // 0 = solta, 1 = indicador, 2 = médio, 3 = anelar, 4 = mínimo
  openStrings?: (string | number)[];
  avoidStrings?: (string | number)[];
  tips: string;
  category: string;
  baseFret?: number;
  barre?: { fret: number; fromString: number; toString: number };
}

export interface ViolaoLesson extends Lesson {
  moduleNumber: number; // 1 to 6
  prerequisites: string[];
  chordDiagrams?: ViolaoChordDiagram[];
  chordsTaught?: string[];
  demonstrationAudioNotes?: { freq: number; duration: number }[];
  commonErrors: { issue: string; solution: string }[];
  musicalApplication: {
    title: string;
    tab: string;
    description: string;
    progression?: string;
  };
  challenge: {
    title: string;
    description: string;
    instruction: string;
  };
  masteryCriteria: {
    learning: string;
    consolidating: string;
    mastered: string;
  };
  speedGoals: {
    startingBpm: number;
    intermediateBpm: number;
    targetBpm: number;
  };
  reviewNotes: string;
}

export interface ViolaoCourseModule {
  id: string;
  moduleNumber: number; // 1 to 6
  title: string;
  subtitle: string;
  badge: string;
  description: string;
  lessons: ViolaoLesson[];
}

export interface BassLesson extends Lesson {
  instrument?: 'baixo';
  prerequisites?: string[];
  tuning?: string;
  stringsCount?: number;
}

export interface BassCourseLevel extends LevelInfo {
  lessons: BassLesson[];
}

export interface KeyboardLesson extends Lesson {
  instrument?: 'teclado';
  prerequisites?: string[];
  keyRange?: string;
}

export interface KeyboardCourseLevel extends LevelInfo {
  lessons: KeyboardLesson[];
}

export interface DrumsLesson extends Lesson {
  instrument?: 'bateria';
  prerequisites?: string[];
  rudimentsFocused?: string[];
}

export interface DrumsCourseLevel extends LevelInfo {
  lessons: DrumsLesson[];
}

export interface LessonPracticeLog {
  lessonId: string;
  status: 'viewed' | 'practicing' | 'mastered';
  practicedBpm: number;
  confidence: 'needs_review' | 'playable_slow' | 'mastered_with_metronome';
  notes?: string;
  lastPracticedDate: string;
  timesPracticed: number;
  needsReview: boolean;
  exerciseRepetitions?: number;
  targetRepetitionsMet?: boolean;
}

export interface StudyPlanProfile {
  selectedLevel: number; // 0 to 5
  primaryGoal: 'fundamentals' | 'worship_open_chords' | 'pentatonics_solos' | 'technique_speed' | 'harmony_improvisation';
  dailyRoutineMinutes: 5 | 10 | 15 | 20 | 30;
  startDate: string;
}

export interface TabNote {
  stringNumber: number; // 1 (high E) to 6 (low E)
  fret: number;
  finger?: number;
  technique?: 'h' | 'p' | 'b' | 'r' | 's' | '~' | 'pm' | 'none';
  duration?: string;
}

export interface TabMeasure {
  id: string;
  timeSignature?: string;
  beats: TabNote[][]; // array of vertical beats/chords
  chordSymbol?: string;
  lyricsOrCount?: string;
}

export interface TabSnippet {
  id: string;
  title: string;
  bpm: number;
  measures: TabMeasure[];
  audioExampleNotes?: { freq: number; duration: number }[];
  instruction?: string;
}

export type InstrumentType = 'violao_aco' | 'guitarra' | 'violao_nylon' | 'outro';
export type PracticeActivityType =
  | 'aquecimento'
  | 'troca_acordes'
  | 'aulas_curso'
  | 'solos_escalas'
  | 'repertorio_livre'
  | 'acordes'
  | 'tecnica'
  | 'repertorio'
  | 'escalas'
  | 'teoria'
  | 'livre';
export type PracticeCourseRelation = 'violao' | 'guitarra' | 'canonical' | 'solo' | 'baixo' | 'teclado' | 'bateria' | 'pratica_livre' | 'livre';
export type PerceivedDifficulty = 'facil' | 'adequado' | 'confortavel' | 'desafiador' | 'dificil';

export interface ManualPracticeLogEntry {
  id: string;
  date?: string; // YYYY-MM-DD local
  dateStr?: string; // alias
  durationMinutes: number;
  instrument: InstrumentType;
  activityType: PracticeActivityType;
  relatedCourseId?: PracticeCourseRelation;
  courseRelation?: PracticeCourseRelation; // alias
  notes?: string;
  perceivedDifficulty: PerceivedDifficulty;
  isManual: true;
  timestamp: string | number; // ISO ou ms
}

export type GuitarChordPracticeModeId =
  | 'chord_formation'
  | 'chord_transitions'
  | 'neck_mastery'
  | 'memorization'
  | 'rhythm_practice';

export type GuitarCompetencyId =
  | 'visual_recognition'
  | 'harmonic_construction'
  | 'neck_location'
  | 'practical_execution'
  | 'ear_perception'
  | 'musical_application';

export interface GuitarCompetencyStats {
  competencyId: GuitarCompetencyId;
  attempts: number;
  correct: number;
  accuracyPercent: number;
  mastered: boolean;
  masteredDate?: string;
  lastPracticedDate?: string;
}

export interface GuitarChordPositionStats {
  positionId: string;
  chordKey: string; // ex: `${root}:${familyId}`
  symbol: string;
  attempts: number;
  correct: number;
  accuracyPercent: number;
  bestBpm: number;
  lastPracticedDate: string; // YYYY-MM-DD
  nextReviewDate: string; // YYYY-MM-DD
  modesCompleted: GuitarChordPracticeModeId[];
  mastered: boolean;
  masteredDate?: string;
  competencies?: Partial<Record<GuitarCompetencyId, GuitarCompetencyStats>>;
}

export interface GuitarChordPracticeSessionSummary {
  id: string;
  date: string;
  timestamp: string;
  mode: GuitarChordPracticeModeId;
  competency?: GuitarCompetencyId;
  level?: number;
  positionId: string;
  symbol: string;
  attempts: number;
  correct: number;
  accuracyPercent: number;
  bpm: number;
  durationSeconds: number;
}

export interface GuitarChordPracticeProgress {
  positions: Record<string, GuitarChordPositionStats>;
  recentSessions: GuitarChordPracticeSessionSummary[];
  totalDrillsCompleted: number;
  lastPracticedPositionId?: string;
  globalCompetencies?: Partial<Record<GuitarCompetencyId, GuitarCompetencyStats>>;
  completedLevels?: number[];
}

export type GuitarTechniqueModuleId =
  | 'picking'
  | 'legato'
  | 'bends_vibrato'
  | 'slides_articulation'
  | 'speed_endurance'
  | 'expressiveness';

export type GuitarTechniqueLevel = 'iniciante' | 'intermediario' | 'avancado';

export type GuitarTechniqueMetricId =
  | 'rhythmic_precision'
  | 'note_accuracy'
  | 'synchronization'
  | 'intonation'
  | 'stability'
  | 'fluidity'
  | 'endurance';

export type EvaluationMeasurementSource = 'audio_measured' | 'guided_evaluation';

export interface GuitarTechniqueMetricResult {
  metricId: GuitarTechniqueMetricId;
  score: number; // 0..100
  measurementSource: EvaluationMeasurementSource;
  details: string;
}

export interface GuitarTechniqueMetricBucket {
  averageScore: number;
  lastScore: number;
  samplesCount: number;
  measurementSource: EvaluationMeasurementSource;
}

export interface GuitarTechniqueExerciseStats {
  exerciseId: string;
  moduleId: GuitarTechniqueModuleId;
  level: GuitarTechniqueLevel;
  attempts: number;
  hits: number;
  misses: number;
  accuracyPercent: number;
  bestBpm: number;
  lastBpm: number;
  mastered: boolean;
  masteredDate?: string;
  lastPracticedDate: string; // YYYY-MM-DD
  metricsHistory: Partial<Record<GuitarTechniqueMetricId, GuitarTechniqueMetricBucket>>;
}

export interface GuitarTechniqueModuleProgress {
  moduleId: GuitarTechniqueModuleId;
  unlockedLevel: GuitarTechniqueLevel;
  completedLevels: GuitarTechniqueLevel[];
  attempts: number;
  hits: number;
  misses: number;
  bestBpm: number;
}

export interface GuitarTechniqueSessionSummary {
  id: string;
  date: string;
  timestamp: string;
  moduleId: GuitarTechniqueModuleId;
  exerciseId: string;
  level: GuitarTechniqueLevel;
  bpm: number;
  durationSeconds: number;
  overallScore: number;
  isPassed: boolean;
  metrics: GuitarTechniqueMetricResult[];
  audioLatencyMs?: number;
  detectedNotesCount?: number;
}

export interface GuitarTechniqueProgress {
  modules: Partial<Record<GuitarTechniqueModuleId, GuitarTechniqueModuleProgress>>;
  exercises: Record<string, GuitarTechniqueExerciseStats>;
  globalMetrics: Partial<Record<GuitarTechniqueMetricId, GuitarTechniqueMetricBucket>>;
  recentSessions: GuitarTechniqueSessionSummary[];
  totalDrillsCompleted: number;
  lastPracticedExerciseId?: string;
}

// =============================================================
// MOTOR DE INTELIGÊNCIA AUDITIVA & PERCEPÇÃO MUSICAL (PATCH V3.4)
// =============================================================
export type EarTrainingModuleId =
  | 'note_recognition'
  | 'intervals'
  | 'chord_recognition'
  | 'progressions'
  | 'transcription'
  | 'rhythm';

export type EarTrainingLevel = 'iniciante' | 'intermediario' | 'avancado';

export type EarEvaluationSource =
  | 'audio_measured'      // Medição acústica real por microfone (DSP) ou timestamps reais de tap rítmico
  | 'ear_quiz_verified'   // Identificação objetiva verificada contra exemplo sonoro determinístico
  | 'guided_evaluation';  // Autoavaliação guiada na guitarra física ou vocal sem captura acústica

export type EarTrainingIndicatorId =
  | 'note_recognition'
  | 'intervals'
  | 'chords'
  | 'progressions'
  | 'transcription'
  | 'rhythm';

export interface EarTrainingIndicatorBucket {
  averageScore: number;
  lastScore: number;
  samplesCount: number;
  realMeasuredSamples: number;
  guidedSamples: number;
  lastSource: EarEvaluationSource;
}

export interface EarTrainingSpacedItem {
  itemKey: string;
  moduleId: EarTrainingModuleId;
  level: EarTrainingLevel;
  label: string;
  attempts: number;
  correct: number;
  streak: number;
  intervalDays: number;
  easeFactor: number;
  lastReviewedDate: string;
  nextReviewDate: string;
  lastWasCorrect: boolean;
}

export interface EarTrainingExerciseStats {
  exerciseId: string;
  moduleId: EarTrainingModuleId;
  level: EarTrainingLevel;
  attempts: number;
  hits: number;
  misses: number;
  accuracyPercent: number;
  mastered: boolean;
  masteredDate?: string;
  lastPracticedDate: string;
}

export interface EarTrainingModuleProgress {
  moduleId: EarTrainingModuleId;
  unlockedLevel: EarTrainingLevel;
  completedLevels: EarTrainingLevel[];
  attempts: number;
  hits: number;
  misses: number;
}

export interface EarTrainingSessionSummary {
  id: string;
  date: string;
  timestamp: string;
  moduleId: EarTrainingModuleId;
  exerciseId: string;
  level: EarTrainingLevel;
  promptLabel: string;
  selectedAnswer: string;
  expectedAnswer: string;
  isCorrect: boolean;
  score: number; // 0..100
  measurementSource: EarEvaluationSource;
  indicatorId: EarTrainingIndicatorId;
  durationSeconds: number;
}

export interface EarTrainingProgress {
  modules: Partial<Record<EarTrainingModuleId, EarTrainingModuleProgress>>;
  exercises: Record<string, EarTrainingExerciseStats>;
  indicators: Partial<Record<EarTrainingIndicatorId, EarTrainingIndicatorBucket>>;
  spacedQueue: Record<string, EarTrainingSpacedItem>;
  recentSessions: EarTrainingSessionSummary[];
  totalChallengesCompleted: number;
  lastPracticedModuleId?: EarTrainingModuleId;
}

export type MusicEngineInstrumentKey = 'violao' | 'guitarra' | 'baixo' | 'teclado' | 'bateria';

export interface MusicEngineFavoriteItem {
  id: string;
  kind: 'chord' | 'scale' | 'arpeggio' | 'notes_drill' | 'phrase_solo' | 'groove_rudiment' | 'style';
  instrument: MusicEngineInstrumentKey;
  title: string;
  key: string;
  summary: string;
  createdAt: string;
}

export interface MusicEngineSequenceItem {
  id: string;
  kind: 'chord' | 'scale' | 'arpeggio' | 'notes_drill' | 'phrase_solo' | 'groove_rudiment';
  instrument: MusicEngineInstrumentKey;
  title: string;
  key: string;
  bpm: number;
  styleId?: string;
  payloadSummary: string;
  tablatureOrNotation?: string;
  frequenciesHz?: number[];
  createdAt: string;
}

export interface MusicEngineSessionSummary {
  id: string;
  date: string;
  timestamp: string;
  instrument: MusicEngineInstrumentKey;
  moduleKind: 'notes_intervals' | 'scales_harmony' | 'chords_voicings' | 'solos_improv' | 'styles' | 'practice_sequence';
  title: string;
  key: string;
  bpm: number;
  durationSeconds: number;
}

export interface MusicEnginePracticeProgress {
  favorites: MusicEngineFavoriteItem[];
  sequenceQueue: MusicEngineSequenceItem[];
  recentSessions: MusicEngineSessionSummary[];
  totalSessionsCompleted: number;
  lastInstrument?: MusicEngineInstrumentKey;
}

export interface UserProgress {
  currentLessonId: string;
  completedLessons: string[];
  practiceLogs: Record<string, LessonPracticeLog>;
  exerciseRepetitions: Record<string, number>; // exerciseId -> count
  studyPlan: StudyPlanProfile;
  quizScores: Record<string, { score: number; total: number; date: string }>;
  frequentErrors: Record<string, number>;
  totalStudyTimeSeconds: number;
  todayStudyTimeSeconds: number;
  lastStudyDate: string;
  practicedBpm: number;
  favoriteChords: string[];
  notationPreference: 'cipher' | 'portuguese' | 'both';
  preferredTuning: 'standard' | 'dropD' | 'halfStepDown';
  dailyGoalMinutes: number;
  themePreference?: 'light' | 'dark' | 'system';
  achievements: string[];
  pedagogicalProfile?: PedagogicalProfile;
  practiceSessions?: PracticeSessionRecord[];
  manualPracticeLogs?: ManualPracticeLogEntry[];
  guitarChordPractice?: GuitarChordPracticeProgress;
  guitarTechniquePractice?: GuitarTechniqueProgress;
  earTrainingProgress?: EarTrainingProgress;
  musicEnginePractice?: MusicEnginePracticeProgress;
  lastAccessedCourseId?: 'violao' | 'guitarra' | 'canonical' | 'solo' | 'baixo' | 'teclado' | 'bateria';
  courseLastLesson?: Record<string, string>;
  primaryCourseId?: 'violao' | 'guitarra' | 'canonical' | 'solo' | 'baixo' | 'teclado' | 'bateria';
  unlockedElectives?: boolean;
}

export interface MetronomeConfig {
  bpm: number;
  timeSignature: { beats: number; noteValue: number };
  subdivision: 'quarter' | 'eighth' | 'triplet' | 'sixteenth';
  accentFirstBeat: boolean;
  volume: number;
  timerMinutes: number;
  speedTrainer: {
    enabled: boolean;
    bpmIncrement: number;
    everyMeasures: number;
    targetBpm: number;
  };
}

export type NavigationTab = 
  | 'home'
  | 'curriculum'
  | 'practice-routine'
  | 'guitar-coach'
  | 'professor-ai'
  | 'tuner'
  | 'fretboard'
  | 'chords'
  | 'metronome'
  | 'theory'
  | 'reading'
  | 'ear-training'
  | 'technique'
  | 'library'
  | 'progress'
  | 'settings'
  | 'diagnostics'
  | 'courses'
  | 'teacher-dashboard';

export interface ProfessorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  suggestedAction?: {
    label: string;
    tab: NavigationTab;
  };
}

export interface ProfessorExercise {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  skillEvaluated: string;
}

export interface ProfessorEvaluation {
  isCorrect: boolean;
  feedback: string;
  masteredSkill?: string | null;
  pointToReview?: string | null;
  nextDrill: string;
}

export interface ProfessorRecommendation {
  title: string;
  recommendedAction: 'lesson' | 'guitar-coach' | 'practice-routine' | 'tuner' | 'theory' | 'technique' | 'ear-training';
  rationale: string;
  suggestedDurationMinutes: number;
  focusAreas: string[];
  motivationalNote: string;
}

// ==========================================
// MEMÓRIA PEDAGÓGICA & ENSINO ADAPTATIVO (Fase 3)
// ==========================================

export type SkillCategory = 
  | 'notes'          // Reconhecimento de notas e cifras
  | 'intervals'      // Intervalos musicais e distâncias
  | 'rhythm'         // Tempo, pulsação e metrônomo
  | 'reading'        // Leitura de cifras e tablaturas
  | 'chord_shapes'   // Formação e digitação de acordes (tríades, pestanas)
  | 'scales'         // Pentatônica, maiores e CAGED
  | 'harmony'        // Campo harmônico e cadências
  | 'ear_training'   // Reconhecimento auditivo de intervalos e acordes
  | 'technique'      // Postura, afinação, palhetada alternada e ligados
  | 'improvisation';  // Aplicação criativa e frases melódicas

export type MasteryLevel = 'not_started' | 'introductory' | 'practicing' | 'proficient' | 'mastered';

export interface SkillEvidence {
  id: string;
  source: 'lesson_quiz' | 'exercise_repetitions' | 'guitar_coach_audio' | 'professor_exercise' | 'practice_session' | 'self_evaluation';
  date: string;
  score?: number; // 0 a 100
  accuracyPercent?: number;
  details: string;
}

export interface PracticeSessionStepRecord {
  stepId: string;
  stepTitle: string;
  skillId?: string;
  category: string;
  initialBpm?: number;
  finalBpm?: number;
  targetBpm?: number;
  repetitionsCompleted: number;
  effectiveSeconds: number;
  completed: boolean;
  selfRating?: 'needs_work' | 'consistent' | 'mastered';
  notes?: string;
}

export interface PracticeSessionRecord {
  id: string;
  date: string; // ISO string
  durationPlannedMinutes: 5 | 10 | 15 | 20 | 30;
  effectiveStudyTimeSeconds: number; // tempo real cronometrado com guitarra em execução
  stepsCount: number;
  stepsCompleted: number;
  skillsPracticed: string[];
  averageBpm?: number;
  highestBpm?: number;
  overallRating?: 'needs_work' | 'good' | 'flawless';
  studentNotes?: string;
  abandoned?: boolean;
  recommendationGiven?: string;
  steps: PracticeSessionStepRecord[];
}

export interface SkillProfile {
  id: string;
  name: string;
  category: SkillCategory;
  level: number; // 0 a 5
  masteryScore: number; // 0 a 100
  masteryLevel: MasteryLevel;
  attemptsCount: number;
  correctCount: number;
  incorrectCount: number;
  recurringErrors: Record<string, number>; // ex: { 'confundiu_terca_quarta': 2 }
  lastPracticedDate: string | null;
  lastReviewedDate: string | null;
  nextReviewDate: string | null; // ISO YYYY-MM-DD para repetição espaçada
  reviewIntervalDays: number; // 1, 3, 7, 14, 30...
  prerequisites: string[]; // IDs de skills pré-requisito
  evidences: SkillEvidence[];
}

export interface PedagogicalProfile {
  skills: Record<string, SkillProfile>;
  overallMasteryPercent: number;
  lastAdaptationDate: string;
}

export interface AdaptiveRecommendation {
  actionType: 
    | 'teach_prerequisite'
    | 'reexplain_concept'
    | 'instrumental_practice'
    | 'spaced_review'
    | 'simplify_activity'
    | 'advance_next_level';
  targetSkillId: string;
  targetSkillName: string;
  targetLessonId?: string;
  targetTab: NavigationTab;
  title: string;
  rationale: string;
  difficultyAdjustment: 'easier' | 'same' | 'challenging';
  suggestedMinutes: number;
  pendingReviewsCount: number;
}

export * from './teacher';
export * from './accessControl';
export * from './commerce';
export * from '../academia/core/types';
export * from '../academia/curriculum/masterCurriculumRegistry';

// =============================================================
// IDENTIDADE DE ALUNOS & AUTENTICAÇÃO (FASE DE AUTENTICAÇÃO OBRIGATÓRIA)
// =============================================================
export type AuthProviderType = 'google.com' | 'facebook.com' | 'apple.com' | 'password';
export type UserRole = 'student' | 'admin' | 'teacher';
export type AccountStatus = 'active' | 'inactive' | 'suspended';

export interface StudentProfile {
  uid: string;
  displayName: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  photoURL?: string | null;
  provider: AuthProviderType | string;
  createdAt: string;
  lastLoginAt: string;
  lastSeenAt: string;
  accountStatus: AccountStatus;
  role: UserRole;
  enrolledCourses: string[];
  preferences?: {
    theme?: 'light' | 'dark' | 'system';
    metronomeSound?: string;
    preferredInstrument?: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  };
}

export function isValidBrazilianPhone(phone: string): boolean {
  if (!phone || typeof phone !== 'string') return false;
  const clean = phone.replace(/\D/g, '');
  return clean.length >= 10 && clean.length <= 13;
}

export function isValidEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isProfileComplete(profile: StudentProfile | null): boolean {
  if (!profile) return false;
  const prefs = profile.preferences || {};
  const fn = (profile.firstName || prefs.firstName || '').trim();
  const ln = (profile.lastName || prefs.lastName || '').trim();
  const em = (profile.email || '').trim();
  const ph = (profile.phone || prefs.phone || '').trim();
  return Boolean(fn && ln && em && isValidEmail(em) && isValidBrazilianPhone(ph));
}



