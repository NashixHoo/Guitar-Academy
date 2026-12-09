import {
  UserProgress,
  MetronomeConfig,
  PracticeSessionRecord,
  ManualPracticeLogEntry,
  GuitarChordPracticeModeId,
  GuitarChordPracticeProgress,
  GuitarChordPositionStats,
  GuitarChordPracticeSessionSummary,
  GuitarCompetencyId,
  GuitarCompetencyStats,
  GuitarTechniqueModuleId,
  GuitarTechniqueLevel,
  GuitarTechniqueMetricId,
  GuitarTechniqueMetricResult,
  GuitarTechniqueMetricBucket,
  GuitarTechniqueExerciseStats,
  GuitarTechniqueModuleProgress,
  GuitarTechniqueSessionSummary,
  GuitarTechniqueProgress,
  EarTrainingModuleId,
  EarTrainingLevel,
  EarEvaluationSource,
  EarTrainingIndicatorId,
  EarTrainingIndicatorBucket,
  EarTrainingSpacedItem,
  EarTrainingExerciseStats,
  EarTrainingModuleProgress,
  EarTrainingSessionSummary,
  EarTrainingProgress,
  MusicEngineInstrumentKey,
  MusicEngineFavoriteItem,
  MusicEngineSequenceItem,
  MusicEngineSessionSummary,
  MusicEnginePracticeProgress,
} from '../types';
import {
  createInitialPedagogicalProfile,
  migrateLegacyProgressToPedagogical,
  recordSkillEvidence,
  LESSON_TO_SKILL_MAP,
  addDays,
} from '../pedagogy/adaptiveEngine';
import { computeNextSpacedItemState } from '../academia/ouvido/earSpacedRepetition';
import {
  OfficialCourseId,
  COURSE_METADATA_MAP,
  getMandatoryLessonIdsForCourse,
  calculateCourseProgress,
  getPrimaryCourseId,
  enrollPrimaryCourse,
  isCourseUnlocked,
  canAccessCourse,
  getCatalogCoursesStatus,
  CourseProgressDetail,
  CatalogCourseStatus,
} from '../academia/progress/unlockGate';
import { fetchCloudProgress, syncProgressToCloud } from './firebase';
import { TeacherService } from './teacherService';

export const LEGACY_PROGRESS_KEY = 'guitar_academy_user_progress_v1';
export const LEGACY_METRONOME_KEY = 'guitar_academy_metronome_v1';
export const LEGACY_SEARCH_HISTORY_KEY = 'guitar_academy_search_history_v1';
export const LEGACY_BACKUP_KEY = 'guitar_academy:legacy_backup_v1';
export const ACTIVE_USER_KEY = 'guitar_academy:active_user_uid';

let activeUserId: string | null = null;

if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
  try {
    activeUserId = localStorage.getItem(ACTIVE_USER_KEY) || null;
  } catch {
    activeUserId = null;
  }
}

export function getProgressKey(uid?: string | null): string {
  const target = uid !== undefined ? uid : activeUserId;
  return target ? `guitar_academy:${target}:progress` : LEGACY_PROGRESS_KEY;
}

export function getMetronomeKey(uid?: string | null): string {
  const target = uid !== undefined ? uid : activeUserId;
  return target ? `guitar_academy:${target}:metronome` : LEGACY_METRONOME_KEY;
}

export function getSearchKey(uid?: string | null): string {
  const target = uid !== undefined ? uid : activeUserId;
  return target ? `guitar_academy:${target}:search_history` : LEGACY_SEARCH_HISTORY_KEY;
}

/**
 * Realiza a mesclagem não-destrutiva e bidirecional de dados entre o armazenamento local e a nuvem
 */
export function mergeProgressStates(local: UserProgress, cloud: UserProgress): UserProgress {
  // 1. União sem duplicatas de todas as aulas concluídas
  const completedSet = new Set<string>([...(local.completedLessons || []), ...(cloud.completedLessons || [])]);
  const completedLessons = Array.from(completedSet);

  // 2. Tempo de estudo acumulado (maior tempo registrado)
  const totalStudyTimeSeconds = Math.max(local.totalStudyTimeSeconds || 0, cloud.totalStudyTimeSeconds || 0);

  // 3. Andamento máximo praticado
  const practicedBpm = Math.max(local.practicedBpm || 80, cloud.practicedBpm || 80);

  // 4. União de registros de prática por aula
  const practiceLogs = { ...(cloud.practiceLogs || {}), ...(local.practiceLogs || {}) };
  if (cloud.practiceLogs && local.practiceLogs) {
    for (const lessonId of Object.keys(cloud.practiceLogs)) {
      const cLog = cloud.practiceLogs[lessonId];
      const lLog = local.practiceLogs[lessonId];
      if (cLog && lLog) {
        practiceLogs[lessonId] = {
          ...cLog,
          ...lLog,
          timesPracticed: Math.max(cLog.timesPracticed || 0, lLog.timesPracticed || 0),
          status: lLog.status === 'mastered' || cLog.status === 'mastered' ? 'mastered' : (lLog.status || cLog.status),
        };
      }
    }
  }

  // 5. União de contadores de repetições de exercícios
  const exerciseRepetitions = { ...(cloud.exerciseRepetitions || {}) };
  if (local.exerciseRepetitions) {
    for (const [k, v] of Object.entries(local.exerciseRepetitions)) {
      exerciseRepetitions[k] = Math.max(exerciseRepetitions[k] || 0, v);
    }
  }

  // 6. Conquistas
  const achievements = Array.from(new Set([...(local.achievements || []), ...(cloud.achievements || [])]));

  // 7. Sessões de prática guiada (máximo 50)
  const sessionMap = new Map<string, PracticeSessionRecord>();
  (cloud.practiceSessions || []).forEach((s) => sessionMap.set(s.id, s));
  (local.practiceSessions || []).forEach((s) => sessionMap.set(s.id, s));
  const practiceSessions = Array.from(sessionMap.values()).slice(0, 50);

  // 8. Registros manuais offline (máximo 100)
  const manualMap = new Map<string, ManualPracticeLogEntry>();
  (cloud.manualPracticeLogs || []).forEach((m) => manualMap.set(m.id, m));
  (local.manualPracticeLogs || []).forEach((m) => manualMap.set(m.id, m));
  const manualPracticeLogs = Array.from(manualMap.values()).slice(0, 100);

  // 8b. Estatísticas de prática de acordes e braço da guitarra (não-destrutivo)
  const localGp = local.guitarChordPractice;
  const cloudGp = cloud.guitarChordPractice;
  let guitarChordPractice: GuitarChordPracticeProgress | undefined = undefined;
  if (localGp || cloudGp) {
    const mergedPositions: Record<string, GuitarChordPositionStats> = {
      ...(cloudGp?.positions || {}),
    };
    for (const [posId, lStats] of Object.entries(localGp?.positions || {})) {
      const cStats = mergedPositions[posId];
      if (!cStats) {
        mergedPositions[posId] = lStats;
      } else {
        const attempts = Math.max(cStats.attempts || 0, lStats.attempts || 0);
        const correct = Math.max(cStats.correct || 0, lStats.correct || 0);
        const accuracyPercent = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
        const modesCompleted = Array.from(
          new Set<GuitarChordPracticeModeId>([...(cStats.modesCompleted || []), ...(lStats.modesCompleted || [])])
        );
        const mastered = Boolean(cStats.mastered || lStats.mastered);
        const mergedCompetencies: Partial<Record<GuitarCompetencyId, GuitarCompetencyStats>> = {
          ...(cStats.competencies || {}),
        };
        for (const [compKey, lComp] of Object.entries(lStats.competencies || {})) {
          const cid = compKey as GuitarCompetencyId;
          const cComp = mergedCompetencies[cid];
          if (!cComp) {
            mergedCompetencies[cid] = lComp;
          } else if (lComp) {
            const compAtt = Math.max(cComp.attempts || 0, lComp.attempts || 0);
            const compCor = Math.max(cComp.correct || 0, lComp.correct || 0);
            const compAcc = compAtt > 0 ? Math.round((compCor / compAtt) * 100) : 0;
            mergedCompetencies[cid] = {
              competencyId: cid,
              attempts: compAtt,
              correct: compCor,
              accuracyPercent: compAcc,
              mastered: Boolean(cComp.mastered || lComp.mastered || (compAtt >= 3 && compAcc >= 80)),
              masteredDate: lComp.masteredDate || cComp.masteredDate,
              lastPracticedDate: lComp.lastPracticedDate || cComp.lastPracticedDate,
            };
          }
        }
        mergedPositions[posId] = {
          ...cStats,
          ...lStats,
          attempts,
          correct,
          accuracyPercent,
          bestBpm: Math.max(cStats.bestBpm || 0, lStats.bestBpm || 0),
          modesCompleted,
          mastered,
          masteredDate: lStats.masteredDate || cStats.masteredDate,
          competencies: mergedCompetencies,
        };
      }
    }
    const mergedGlobalCompetencies: Partial<Record<GuitarCompetencyId, GuitarCompetencyStats>> = {
      ...(cloudGp?.globalCompetencies || {}),
    };
    for (const [compKey, lComp] of Object.entries(localGp?.globalCompetencies || {})) {
      const cid = compKey as GuitarCompetencyId;
      const cComp = mergedGlobalCompetencies[cid];
      if (!cComp) {
        mergedGlobalCompetencies[cid] = lComp;
      } else if (lComp) {
        const compAtt = Math.max(cComp.attempts || 0, lComp.attempts || 0);
        const compCor = Math.max(cComp.correct || 0, lComp.correct || 0);
        const compAcc = compAtt > 0 ? Math.round((compCor / compAtt) * 100) : 0;
        mergedGlobalCompetencies[cid] = {
          competencyId: cid,
          attempts: compAtt,
          correct: compCor,
          accuracyPercent: compAcc,
          mastered: Boolean(cComp.mastered || lComp.mastered || (compAtt >= 3 && compAcc >= 80)),
          masteredDate: lComp.masteredDate || cComp.masteredDate,
          lastPracticedDate: lComp.lastPracticedDate || cComp.lastPracticedDate,
        };
      }
    }
    const gpSessionMap = new Map<string, GuitarChordPracticeSessionSummary>();
    (cloudGp?.recentSessions || []).forEach((s) => gpSessionMap.set(s.id, s));
    (localGp?.recentSessions || []).forEach((s) => gpSessionMap.set(s.id, s));
    guitarChordPractice = {
      positions: mergedPositions,
      recentSessions: Array.from(gpSessionMap.values()).slice(0, 60),
      totalDrillsCompleted: Math.max(localGp?.totalDrillsCompleted || 0, cloudGp?.totalDrillsCompleted || 0),
      lastPracticedPositionId: localGp?.lastPracticedPositionId || cloudGp?.lastPracticedPositionId,
      globalCompetencies: mergedGlobalCompetencies,
      completedLevels: Array.from(
        new Set([...(cloudGp?.completedLevels || []), ...(localGp?.completedLevels || [])])
      ).sort((a, b) => a - b),
    };
  }

  // 8c. Estatísticas do Motor de Técnica & Performance da Guitarra (V3.3, isolado de guitarChordPractice)
  const localTp = local.guitarTechniquePractice;
  const cloudTp = cloud.guitarTechniquePractice;
  let guitarTechniquePractice: GuitarTechniqueProgress | undefined = undefined;
  if (localTp || cloudTp) {
    const levelRank: Record<GuitarTechniqueLevel, number> = {
      iniciante: 1,
      intermediario: 2,
      avancado: 3,
    };
    const mergedModules: Partial<Record<GuitarTechniqueModuleId, GuitarTechniqueModuleProgress>> = {
      ...(cloudTp?.modules || {}),
    };
    for (const [modKey, lMod] of Object.entries(localTp?.modules || {})) {
      const mid = modKey as GuitarTechniqueModuleId;
      const cMod = mergedModules[mid];
      if (!cMod && lMod) {
        mergedModules[mid] = lMod;
      } else if (cMod && lMod) {
        const unlockedLevel =
          levelRank[lMod.unlockedLevel] >= levelRank[cMod.unlockedLevel]
            ? lMod.unlockedLevel
            : cMod.unlockedLevel;
        mergedModules[mid] = {
          moduleId: mid,
          unlockedLevel,
          completedLevels: Array.from(
            new Set<GuitarTechniqueLevel>([...(cMod.completedLevels || []), ...(lMod.completedLevels || [])])
          ),
          attempts: Math.max(cMod.attempts || 0, lMod.attempts || 0),
          hits: Math.max(cMod.hits || 0, lMod.hits || 0),
          misses: Math.max(cMod.misses || 0, lMod.misses || 0),
          bestBpm: Math.max(cMod.bestBpm || 0, lMod.bestBpm || 0),
        };
      }
    }

    const mergedExercises: Record<string, GuitarTechniqueExerciseStats> = {
      ...(cloudTp?.exercises || {}),
    };
    for (const [exId, lEx] of Object.entries(localTp?.exercises || {})) {
      const cEx = mergedExercises[exId];
      if (!cEx) {
        mergedExercises[exId] = lEx;
      } else {
        const attempts = Math.max(cEx.attempts || 0, lEx.attempts || 0);
        const hits = Math.max(cEx.hits || 0, lEx.hits || 0);
        const misses = Math.max(cEx.misses || 0, lEx.misses || 0);
        mergedExercises[exId] = {
          ...cEx,
          ...lEx,
          attempts,
          hits,
          misses,
          accuracyPercent: attempts > 0 ? Math.round((hits / attempts) * 100) : 0,
          bestBpm: Math.max(cEx.bestBpm || 0, lEx.bestBpm || 0),
          mastered: Boolean(cEx.mastered || lEx.mastered),
          masteredDate: lEx.masteredDate || cEx.masteredDate,
          metricsHistory: {
            ...(cEx.metricsHistory || {}),
            ...(lEx.metricsHistory || {}),
          },
        };
      }
    }

    const tpSessionMap = new Map<string, GuitarTechniqueSessionSummary>();
    (cloudTp?.recentSessions || []).forEach((s) => tpSessionMap.set(s.id, s));
    (localTp?.recentSessions || []).forEach((s) => tpSessionMap.set(s.id, s));

    guitarTechniquePractice = {
      modules: mergedModules,
      exercises: mergedExercises,
      globalMetrics: {
        ...(cloudTp?.globalMetrics || {}),
        ...(localTp?.globalMetrics || {}),
      },
      recentSessions: Array.from(tpSessionMap.values()).slice(0, 60),
      totalDrillsCompleted: Math.max(localTp?.totalDrillsCompleted || 0, cloudTp?.totalDrillsCompleted || 0),
      lastPracticedExerciseId: localTp?.lastPracticedExerciseId || cloudTp?.lastPracticedExerciseId,
    };
  }

  // 8d. Estatísticas do Motor de Inteligência Auditiva & Percepção Musical (V3.4, isolado)
  const localEp = local.earTrainingProgress;
  const cloudEp = cloud.earTrainingProgress;
  let earTrainingProgress: EarTrainingProgress | undefined = undefined;
  if (localEp || cloudEp) {
    const earLevelRank: Record<EarTrainingLevel, number> = {
      iniciante: 1,
      intermediario: 2,
      avancado: 3,
    };
    const mergedEarModules: Partial<Record<EarTrainingModuleId, EarTrainingModuleProgress>> = {
      ...(cloudEp?.modules || {}),
    };
    for (const [modKey, lMod] of Object.entries(localEp?.modules || {})) {
      const mid = modKey as EarTrainingModuleId;
      const cMod = mergedEarModules[mid];
      if (!cMod && lMod) {
        mergedEarModules[mid] = lMod;
      } else if (cMod && lMod) {
        const unlockedLevel =
          earLevelRank[lMod.unlockedLevel] >= earLevelRank[cMod.unlockedLevel]
            ? lMod.unlockedLevel
            : cMod.unlockedLevel;
        mergedEarModules[mid] = {
          moduleId: mid,
          unlockedLevel,
          completedLevels: Array.from(
            new Set<EarTrainingLevel>([...(cMod.completedLevels || []), ...(lMod.completedLevels || [])])
          ),
          attempts: Math.max(cMod.attempts || 0, lMod.attempts || 0),
          hits: Math.max(cMod.hits || 0, lMod.hits || 0),
          misses: Math.max(cMod.misses || 0, lMod.misses || 0),
        };
      }
    }

    const mergedEarExercises: Record<string, EarTrainingExerciseStats> = {
      ...(cloudEp?.exercises || {}),
    };
    for (const [exId, lEx] of Object.entries(localEp?.exercises || {})) {
      const cEx = mergedEarExercises[exId];
      if (!cEx) {
        mergedEarExercises[exId] = lEx;
      } else {
        const attempts = Math.max(cEx.attempts || 0, lEx.attempts || 0);
        const hits = Math.max(cEx.hits || 0, lEx.hits || 0);
        const misses = Math.max(cEx.misses || 0, lEx.misses || 0);
        const resolvedMastered = lEx.masteredDate || cEx.masteredDate;
        mergedEarExercises[exId] = {
          ...cEx,
          ...lEx,
          attempts,
          hits,
          misses,
          accuracyPercent: attempts > 0 ? Math.round((hits / attempts) * 100) : 0,
          mastered: Boolean(cEx.mastered || lEx.mastered),
          ...(resolvedMastered ? { masteredDate: resolvedMastered } : {}),
        };
      }
    }

    const mergedSpacedQueue: Record<string, EarTrainingSpacedItem> = {
      ...(cloudEp?.spacedQueue || {}),
    };
    for (const [key, lItem] of Object.entries(localEp?.spacedQueue || {})) {
      const cItem = mergedSpacedQueue[key];
      if (!cItem || (lItem.attempts || 0) >= (cItem.attempts || 0)) {
        mergedSpacedQueue[key] = lItem;
      }
    }

    const epSessionMap = new Map<string, EarTrainingSessionSummary>();
    (cloudEp?.recentSessions || []).forEach((s) => epSessionMap.set(s.id, s));
    (localEp?.recentSessions || []).forEach((s) => epSessionMap.set(s.id, s));

    const lastMod = localEp?.lastPracticedModuleId || cloudEp?.lastPracticedModuleId;
    earTrainingProgress = {
      modules: mergedEarModules,
      exercises: mergedEarExercises,
      indicators: {
        ...(cloudEp?.indicators || {}),
        ...(localEp?.indicators || {}),
      },
      spacedQueue: mergedSpacedQueue,
      recentSessions: Array.from(epSessionMap.values()).slice(0, 80),
      totalChallengesCompleted: Math.max(
        localEp?.totalChallengesCompleted || 0,
        cloudEp?.totalChallengesCompleted || 0
      ),
      ...(lastMod ? { lastPracticedModuleId: lastMod } : {}),
    };
  }

  // 8e. Motor Musical Multinstrumentista V1.0 (favoritos, sequência de prática, sessões)
  const localMe = local.musicEnginePractice;
  const cloudMe = cloud.musicEnginePractice;
  let musicEnginePractice: MusicEnginePracticeProgress | undefined = undefined;
  if (localMe || cloudMe) {
    const favMap = new Map<string, MusicEngineFavoriteItem>();
    (cloudMe?.favorites || []).forEach((f) => favMap.set(f.id, f));
    (localMe?.favorites || []).forEach((f) => favMap.set(f.id, f));

    const seqMap = new Map<string, MusicEngineSequenceItem>();
    (cloudMe?.sequenceQueue || []).forEach((s) => seqMap.set(s.id, s));
    (localMe?.sequenceQueue || []).forEach((s) => seqMap.set(s.id, s));

    const meSessionMap = new Map<string, MusicEngineSessionSummary>();
    (cloudMe?.recentSessions || []).forEach((s) => meSessionMap.set(s.id, s));
    (localMe?.recentSessions || []).forEach((s) => meSessionMap.set(s.id, s));

    const lastMeInst = localMe?.lastInstrument || cloudMe?.lastInstrument;
    musicEnginePractice = {
      favorites: Array.from(favMap.values()).slice(0, 120),
      sequenceQueue: Array.from(seqMap.values()).slice(0, 60),
      recentSessions: Array.from(meSessionMap.values()).slice(0, 80),
      totalSessionsCompleted: Math.max(
        localMe?.totalSessionsCompleted || 0,
        cloudMe?.totalSessionsCompleted || 0
      ),
      ...(lastMeInst ? { lastInstrument: lastMeInst } : {}),
    };
  }

  // 9. Perfil pedagógico adaptativo e matrícula de curso principal
  const primaryCourseId = local.primaryCourseId || cloud.primaryCourseId || getPrimaryCourseId(local);
  const unlockedElectives = Boolean(
    local.unlockedElectives ||
    cloud.unlockedElectives ||
    isCourseUnlocked('canonical', local) ||
    isCourseUnlocked('canonical', cloud)
  );

  const baseMerged: UserProgress = {
    ...local,
    ...cloud,
    primaryCourseId,
    unlockedElectives,
    completedLessons,
    totalStudyTimeSeconds,
    practicedBpm,
    practiceLogs,
    exerciseRepetitions,
    achievements,
    practiceSessions,
    manualPracticeLogs,
    guitarChordPractice,
    guitarTechniquePractice,
    ...(earTrainingProgress ? { earTrainingProgress } : {}),
    ...(musicEnginePractice ? { musicEnginePractice } : {}),
    lastStudyDate: getLocalDateString(),
  };

  baseMerged.pedagogicalProfile = migrateLegacyProgressToPedagogical(baseMerged);
  return baseMerged;
}


/**
 * Retorna o identificador do curso a partir do ID da aula
 */
export function getCourseIdFromLessonId(lessonId: string): OfficialCourseId {
  if (lessonId.startsWith('violao-')) return 'violao';
  if (lessonId.startsWith('baixo-')) return 'baixo';
  if (lessonId.startsWith('teclado-')) return 'teclado';
  if (lessonId.startsWith('bateria-')) return 'bateria';
  if (lessonId.startsWith('solo-') || lessonId.startsWith('lesson-') || lessonId.startsWith('guitar-')) return 'guitarra';
  return 'guitarra';
}

/**
 * Retorna a data local (calendário do dispositivo do usuário) no formato YYYY-MM-DD.
 * 
 * MOTIVAÇÃO & PROBLEMA RESOLVIDO:
 * O uso de `new Date().toISOString().split('T')[0]` obtém a data no fuso UTC (00:00Z).
 * Em fusos com horário atrasado em relação a Greenwich (ex: Brasil UTC-3), a partir das
 * 21:00 o UTC já virou o dia seguinte. Isso provocava reset prematuro de todayStudyTimeSeconds
 * e gravava registros em datas futuras incorretas.
 * 
 * Esta função extrai ano, mês e dia no fuso horário local do estudante,
 * garantindo alinhamento perfeito com o relógio físico e a vivência do aluno.
 * 
 * @param date Data opcional para conversão (padrão: new Date())
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export interface StorageSaveResult {
  success: boolean;
  error?: string;
  isQuotaExceeded?: boolean;
}

export interface BackupValidationResult {
  isValid: boolean;
  error?: string;
  progress?: UserProgress;
  metronome?: MetronomeConfig;
  exportDate?: string;
  app?: string;
}

export interface ImportBackupResult {
  success: boolean;
  error?: string;
  message?: string;
}

export const INITIAL_PROGRESS: UserProgress = {
  currentLessonId: 'violao-lesson-1',
  completedLessons: [],
  practiceLogs: {},
  exerciseRepetitions: {},
  studyPlan: {
    selectedLevel: 0,
    primaryGoal: 'fundamentals',
    dailyRoutineMinutes: 20,
    startDate: getLocalDateString(),
  },
  quizScores: {},
  frequentErrors: {},
  totalStudyTimeSeconds: 0,
  todayStudyTimeSeconds: 0,
  lastStudyDate: getLocalDateString(),
  practicedBpm: 80,
  favoriteChords: ['c-major-open', 'g-major-open', 'e-minor-open', 'a-minor-open', 'd-major-open'],
  notationPreference: 'cipher',
  preferredTuning: 'standard',
  dailyGoalMinutes: 20,
  themePreference: 'light',
  achievements: ['welcome-pioneer'],
  pedagogicalProfile: createInitialPedagogicalProfile(),
  manualPracticeLogs: [],
  guitarChordPractice: {
    positions: {},
    recentSessions: [],
    totalDrillsCompleted: 0,
    globalCompetencies: {},
    completedLevels: [],
  },
  guitarTechniquePractice: {
    modules: {},
    exercises: {},
    globalMetrics: {},
    recentSessions: [],
    totalDrillsCompleted: 0,
  },
  earTrainingProgress: {
    modules: {},
    exercises: {},
    indicators: {},
    spacedQueue: {},
    recentSessions: [],
    totalChallengesCompleted: 0,
  },
  musicEnginePractice: {
    favorites: [],
    sequenceQueue: [],
    recentSessions: [],
    totalSessionsCompleted: 0,
  },
  primaryCourseId: 'violao',
  unlockedElectives: false,
  lastAccessedCourseId: 'violao',
  courseLastLesson: {
    canonical: 'lesson-1',
    violao: 'violao-lesson-1',
    solo: 'solo-lesson-1',
    baixo: 'baixo-l-0-1',
    teclado: 'teclado-l-0-1',
    bateria: 'bateria-l-0-1',
  },
};

export const INITIAL_METRONOME: MetronomeConfig = {
  bpm: 100,
  timeSignature: { beats: 4, noteValue: 4 },
  subdivision: 'quarter',
  accentFirstBeat: true,
  volume: 0.8,
  timerMinutes: 10,
  speedTrainer: {
    enabled: false,
    bpmIncrement: 5,
    everyMeasures: 4,
    targetBpm: 160,
  },
};

export function migrateProgressToMaster300(progress: UserProgress): UserProgress {
  const p = { ...progress };
  if (p.primaryCourseId === 'canonical' || p.primaryCourseId === 'solo') {
    p.primaryCourseId = 'guitarra';
  }
  if (p.lastAccessedCourseId === 'canonical' || p.lastAccessedCourseId === 'solo') {
    p.lastAccessedCourseId = 'guitarra';
  }
  const cLast = { ...(p.courseLastLesson || {}) };
  const canonicalLesson = cLast.canonical;
  const soloLesson = cLast.solo;
  delete cLast.canonical;
  delete cLast.solo;

  let chosenGuitarLesson = cLast.guitarra;
  if (!chosenGuitarLesson) {
    if (soloLesson) {
      chosenGuitarLesson = soloLesson;
    } else if (canonicalLesson) {
      chosenGuitarLesson = canonicalLesson;
    } else {
      chosenGuitarLesson = 'lesson-1';
    }
  }
  cLast.guitarra = chosenGuitarLesson;
  p.courseLastLesson = cLast;
  return p;
}

export function validateBackupData(data: unknown): BackupValidationResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return {
      isValid: false,
      error: 'O arquivo fornecido não é um objeto JSON válido.',
    };
  }

  const rawObj = data as Record<string, any>;

  // Detecta se é o envelope completo { app, exportDate, progress, metronome } ou exportação direta de progress
  let progressCandidate: any;
  let metronomeCandidate: any;
  let exportDate: string | undefined;
  let app: string | undefined;

  if ('progress' in rawObj && typeof rawObj.progress === 'object' && rawObj.progress !== null) {
    // Envelope completo
    progressCandidate = rawObj.progress;
    metronomeCandidate = rawObj.metronome;
    exportDate = typeof rawObj.exportDate === 'string' ? rawObj.exportDate : undefined;
    app = typeof rawObj.app === 'string' ? rawObj.app : undefined;
  } else if ('completedLessons' in rawObj || 'currentLessonId' in rawObj) {
    // Objeto UserProgress direto
    progressCandidate = rawObj;
  } else {
    return {
      isValid: false,
      error: 'Estrutura de dados não reconhecida. Nem envelope de backup nem dados de progresso encontrados.',
    };
  }

  // Validação estrita de campos do progresso
  if (typeof progressCandidate !== 'object' || progressCandidate === null || Array.isArray(progressCandidate)) {
    return {
      isValid: false,
      error: 'Objeto de progresso corrompido ou ausente.',
    };
  }

  if (progressCandidate.completedLessons !== undefined && !Array.isArray(progressCandidate.completedLessons)) {
    return {
      isValid: false,
      error: 'O campo "completedLessons" deve ser uma lista de identificadores de aulas.',
    };
  }

  if (progressCandidate.practiceLogs !== undefined && (typeof progressCandidate.practiceLogs !== 'object' || progressCandidate.practiceLogs === null || Array.isArray(progressCandidate.practiceLogs))) {
    return {
      isValid: false,
      error: 'O campo "practiceLogs" deve ser um mapa de registros por aula.',
    };
  }

  if (progressCandidate.exerciseRepetitions !== undefined && (typeof progressCandidate.exerciseRepetitions !== 'object' || progressCandidate.exerciseRepetitions === null || Array.isArray(progressCandidate.exerciseRepetitions))) {
    return {
      isValid: false,
      error: 'O campo "exerciseRepetitions" deve ser um mapa de contagens por exercício.',
    };
  }

  // Sanitização e migração segura preservando a integridade pedagógica
  let sanitizedProgress: UserProgress = {
    ...INITIAL_PROGRESS,
    ...progressCandidate,
    currentLessonId: typeof progressCandidate.currentLessonId === 'string' && progressCandidate.currentLessonId
      ? progressCandidate.currentLessonId
      : INITIAL_PROGRESS.currentLessonId,
    completedLessons: Array.isArray(progressCandidate.completedLessons)
      ? progressCandidate.completedLessons.filter((id: any): id is string => typeof id === 'string')
      : [],
    practiceLogs: typeof progressCandidate.practiceLogs === 'object' && progressCandidate.practiceLogs !== null && !Array.isArray(progressCandidate.practiceLogs)
      ? progressCandidate.practiceLogs
      : {},
    exerciseRepetitions: typeof progressCandidate.exerciseRepetitions === 'object' && progressCandidate.exerciseRepetitions !== null && !Array.isArray(progressCandidate.exerciseRepetitions)
      ? progressCandidate.exerciseRepetitions
      : {},
    studyPlan: {
      ...INITIAL_PROGRESS.studyPlan,
      ...(typeof progressCandidate.studyPlan === 'object' && progressCandidate.studyPlan !== null ? progressCandidate.studyPlan : {}),
      startDate: progressCandidate.studyPlan?.startDate || getLocalDateString(),
    },
    quizScores: typeof progressCandidate.quizScores === 'object' && progressCandidate.quizScores !== null && !Array.isArray(progressCandidate.quizScores)
      ? progressCandidate.quizScores
      : {},
    frequentErrors: typeof progressCandidate.frequentErrors === 'object' && progressCandidate.frequentErrors !== null && !Array.isArray(progressCandidate.frequentErrors)
      ? progressCandidate.frequentErrors
      : {},
    totalStudyTimeSeconds: typeof progressCandidate.totalStudyTimeSeconds === 'number' && !isNaN(progressCandidate.totalStudyTimeSeconds)
      ? Math.max(0, progressCandidate.totalStudyTimeSeconds)
      : 0,
    todayStudyTimeSeconds: typeof progressCandidate.todayStudyTimeSeconds === 'number' && !isNaN(progressCandidate.todayStudyTimeSeconds)
      ? Math.max(0, progressCandidate.todayStudyTimeSeconds)
      : 0,
    lastStudyDate: typeof progressCandidate.lastStudyDate === 'string' && progressCandidate.lastStudyDate
      ? progressCandidate.lastStudyDate
      : getLocalDateString(),
    practicedBpm: typeof progressCandidate.practicedBpm === 'number' && !isNaN(progressCandidate.practicedBpm)
      ? Math.max(30, Math.min(260, progressCandidate.practicedBpm))
      : 80,
    favoriteChords: Array.isArray(progressCandidate.favoriteChords)
      ? progressCandidate.favoriteChords.filter((c: any): c is string => typeof c === 'string')
      : INITIAL_PROGRESS.favoriteChords,
    notationPreference: progressCandidate.notationPreference === 'solfege' ? 'solfege' : 'cipher',
    preferredTuning: progressCandidate.preferredTuning || 'standard',
    dailyGoalMinutes: typeof progressCandidate.dailyGoalMinutes === 'number' && !isNaN(progressCandidate.dailyGoalMinutes)
      ? Math.max(5, Math.min(240, progressCandidate.dailyGoalMinutes))
      : 20,
    themePreference: progressCandidate.themePreference === 'dark' ? 'dark' : progressCandidate.themePreference === 'system' ? 'system' : 'light',
    achievements: Array.isArray(progressCandidate.achievements)
      ? progressCandidate.achievements.filter((a: any): a is string => typeof a === 'string')
      : INITIAL_PROGRESS.achievements,
    practiceSessions: Array.isArray(progressCandidate.practiceSessions)
      ? progressCandidate.practiceSessions
      : [],
    manualPracticeLogs: Array.isArray(progressCandidate.manualPracticeLogs)
      ? progressCandidate.manualPracticeLogs
      : [],
    guitarChordPractice:
      typeof progressCandidate.guitarChordPractice === 'object' &&
      progressCandidate.guitarChordPractice !== null &&
      !Array.isArray(progressCandidate.guitarChordPractice)
        ? {
            positions:
              typeof progressCandidate.guitarChordPractice.positions === 'object' &&
              progressCandidate.guitarChordPractice.positions !== null
                ? progressCandidate.guitarChordPractice.positions
                : {},
            recentSessions: Array.isArray(progressCandidate.guitarChordPractice.recentSessions)
              ? progressCandidate.guitarChordPractice.recentSessions
              : [],
            totalDrillsCompleted:
              typeof progressCandidate.guitarChordPractice.totalDrillsCompleted === 'number'
                ? Math.max(0, progressCandidate.guitarChordPractice.totalDrillsCompleted)
                : 0,
            lastPracticedPositionId:
              typeof progressCandidate.guitarChordPractice.lastPracticedPositionId === 'string'
                ? progressCandidate.guitarChordPractice.lastPracticedPositionId
                : undefined,
            globalCompetencies:
              typeof progressCandidate.guitarChordPractice.globalCompetencies === 'object' &&
              progressCandidate.guitarChordPractice.globalCompetencies !== null
                ? progressCandidate.guitarChordPractice.globalCompetencies
                : {},
            completedLevels: Array.isArray(progressCandidate.guitarChordPractice.completedLevels)
              ? progressCandidate.guitarChordPractice.completedLevels.filter(
                  (lvl: any): lvl is number => typeof lvl === 'number'
                )
              : [],
          }
        : INITIAL_PROGRESS.guitarChordPractice,
    guitarTechniquePractice:
      typeof progressCandidate.guitarTechniquePractice === 'object' &&
      progressCandidate.guitarTechniquePractice !== null &&
      !Array.isArray(progressCandidate.guitarTechniquePractice)
        ? {
            modules:
              typeof progressCandidate.guitarTechniquePractice.modules === 'object' &&
              progressCandidate.guitarTechniquePractice.modules !== null
                ? progressCandidate.guitarTechniquePractice.modules
                : {},
            exercises:
              typeof progressCandidate.guitarTechniquePractice.exercises === 'object' &&
              progressCandidate.guitarTechniquePractice.exercises !== null
                ? progressCandidate.guitarTechniquePractice.exercises
                : {},
            globalMetrics:
              typeof progressCandidate.guitarTechniquePractice.globalMetrics === 'object' &&
              progressCandidate.guitarTechniquePractice.globalMetrics !== null
                ? progressCandidate.guitarTechniquePractice.globalMetrics
                : {},
            recentSessions: Array.isArray(progressCandidate.guitarTechniquePractice.recentSessions)
              ? progressCandidate.guitarTechniquePractice.recentSessions
              : [],
            totalDrillsCompleted:
              typeof progressCandidate.guitarTechniquePractice.totalDrillsCompleted === 'number'
                ? Math.max(0, progressCandidate.guitarTechniquePractice.totalDrillsCompleted)
                : 0,
            ...(typeof progressCandidate.guitarTechniquePractice.lastPracticedExerciseId === 'string'
              ? { lastPracticedExerciseId: progressCandidate.guitarTechniquePractice.lastPracticedExerciseId }
              : {}),
          }
        : INITIAL_PROGRESS.guitarTechniquePractice,
    earTrainingProgress:
      typeof progressCandidate.earTrainingProgress === 'object' &&
      progressCandidate.earTrainingProgress !== null &&
      !Array.isArray(progressCandidate.earTrainingProgress)
        ? {
            modules:
              typeof progressCandidate.earTrainingProgress.modules === 'object' &&
              progressCandidate.earTrainingProgress.modules !== null
                ? progressCandidate.earTrainingProgress.modules
                : {},
            exercises:
              typeof progressCandidate.earTrainingProgress.exercises === 'object' &&
              progressCandidate.earTrainingProgress.exercises !== null
                ? progressCandidate.earTrainingProgress.exercises
                : {},
            indicators:
              typeof progressCandidate.earTrainingProgress.indicators === 'object' &&
              progressCandidate.earTrainingProgress.indicators !== null
                ? progressCandidate.earTrainingProgress.indicators
                : {},
            spacedQueue:
              typeof progressCandidate.earTrainingProgress.spacedQueue === 'object' &&
              progressCandidate.earTrainingProgress.spacedQueue !== null
                ? progressCandidate.earTrainingProgress.spacedQueue
                : {},
            recentSessions: Array.isArray(progressCandidate.earTrainingProgress.recentSessions)
              ? progressCandidate.earTrainingProgress.recentSessions
              : [],
            totalChallengesCompleted:
              typeof progressCandidate.earTrainingProgress.totalChallengesCompleted === 'number'
                ? Math.max(0, progressCandidate.earTrainingProgress.totalChallengesCompleted)
                : 0,
            ...(typeof progressCandidate.earTrainingProgress.lastPracticedModuleId === 'string'
              ? { lastPracticedModuleId: progressCandidate.earTrainingProgress.lastPracticedModuleId }
              : {}),
          }
        : INITIAL_PROGRESS.earTrainingProgress,
    musicEnginePractice:
      typeof progressCandidate.musicEnginePractice === 'object' &&
      progressCandidate.musicEnginePractice !== null &&
      !Array.isArray(progressCandidate.musicEnginePractice)
        ? {
            favorites: Array.isArray(progressCandidate.musicEnginePractice.favorites)
              ? progressCandidate.musicEnginePractice.favorites
              : [],
            sequenceQueue: Array.isArray(progressCandidate.musicEnginePractice.sequenceQueue)
              ? progressCandidate.musicEnginePractice.sequenceQueue
              : [],
            recentSessions: Array.isArray(progressCandidate.musicEnginePractice.recentSessions)
              ? progressCandidate.musicEnginePractice.recentSessions
              : [],
            totalSessionsCompleted:
              typeof progressCandidate.musicEnginePractice.totalSessionsCompleted === 'number'
                ? Math.max(0, progressCandidate.musicEnginePractice.totalSessionsCompleted)
                : 0,
            ...(typeof progressCandidate.musicEnginePractice.lastInstrument === 'string'
              ? { lastInstrument: progressCandidate.musicEnginePractice.lastInstrument }
              : {}),
          }
        : INITIAL_PROGRESS.musicEnginePractice,
    lastAccessedCourseId: progressCandidate.lastAccessedCourseId || 'guitarra',
    courseLastLesson: progressCandidate.courseLastLesson || INITIAL_PROGRESS.courseLastLesson,
  };

  sanitizedProgress = migrateProgressToMaster300(sanitizedProgress);

  // Garante integridade do Perfil Pedagógico Adaptativo
  sanitizedProgress.pedagogicalProfile = migrateLegacyProgressToPedagogical(sanitizedProgress);

  // Sanitização do Metrônomo se fornecido
  let sanitizedMetronome: MetronomeConfig | undefined;
  if (metronomeCandidate && typeof metronomeCandidate === 'object' && !Array.isArray(metronomeCandidate)) {
    sanitizedMetronome = {
      ...INITIAL_METRONOME,
      ...metronomeCandidate,
      bpm: typeof metronomeCandidate.bpm === 'number' && !isNaN(metronomeCandidate.bpm)
        ? Math.max(30, Math.min(300, metronomeCandidate.bpm))
        : INITIAL_METRONOME.bpm,
      volume: typeof metronomeCandidate.volume === 'number' && !isNaN(metronomeCandidate.volume)
        ? Math.max(0, Math.min(1, metronomeCandidate.volume))
        : INITIAL_METRONOME.volume,
      timerMinutes: typeof metronomeCandidate.timerMinutes === 'number' && !isNaN(metronomeCandidate.timerMinutes)
        ? Math.max(1, Math.min(120, metronomeCandidate.timerMinutes))
        : INITIAL_METRONOME.timerMinutes,
    };
  }

  return {
    isValid: true,
    progress: sanitizedProgress,
    metronome: sanitizedMetronome,
    exportDate,
    app,
  };
}

export function createDefaultProgress(): UserProgress {
  return JSON.parse(JSON.stringify(INITIAL_PROGRESS));
}

export const storageService = {
  getLocalDateString,
  getCourseIdFromLessonId,
  validateBackupData,
  createDefaultProgress,

  setCurrentUser(uid: string | null): void {
    activeUserId = uid;
    if (typeof localStorage !== 'undefined') {
      try {
        if (uid) {
          localStorage.setItem(ACTIVE_USER_KEY, uid);
        } else {
          localStorage.removeItem(ACTIVE_USER_KEY);
        }
      } catch {
        // ignore
      }
    }
  },

  getCurrentUser(): string | null {
    return activeUserId;
  },

  hasUserLocalData(uid: string): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const data = localStorage.getItem(getProgressKey(uid));
      return !!data;
    } catch {
      return false;
    }
  },

  hasLegacyData(): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const data = localStorage.getItem(LEGACY_PROGRESS_KEY);
      if (!data) return false;
      const parsed = JSON.parse(data);
      return Array.isArray(parsed?.completedLessons) && parsed.completedLessons.length > 0;
    } catch {
      return false;
    }
  },

  archiveLegacyData(): boolean {
    if (typeof localStorage === 'undefined') return false;
    try {
      const raw = localStorage.getItem(LEGACY_PROGRESS_KEY);
      if (raw && !localStorage.getItem(LEGACY_BACKUP_KEY)) {
        localStorage.setItem(LEGACY_BACKUP_KEY, raw);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  },

  getLegacyData(): UserProgress | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(LEGACY_BACKUP_KEY) || localStorage.getItem(LEGACY_PROGRESS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      const validated = validateBackupData(parsed);
      return validated.isValid && validated.progress ? validated.progress : null;
    } catch {
      return null;
    }
  },

  importLegacyDataForUser(uid: string): UserProgress {
    const legacy = this.getLegacyData() || createDefaultProgress();
    this.saveProgress(legacy, uid);
    return legacy;
  },

  createFreshSlateForUser(uid: string): UserProgress {
    const fresh = createDefaultProgress();
    this.saveProgress(fresh, uid);
    return fresh;
  },

  async syncUserWithCloud(uid: string): Promise<{ success: boolean; progress: UserProgress; synced: boolean }> {
    try {
      const local = this.loadProgress(uid);
      const cloud = await fetchCloudProgress(uid);
      if (!cloud) {
        await syncProgressToCloud(uid, local);
        return { success: true, progress: local, synced: true };
      }
      const merged = mergeProgressStates(local, cloud);
      this.saveProgress(merged, uid);
      await syncProgressToCloud(uid, merged);
      return { success: true, progress: merged, synced: true };
    } catch (err) {
      console.warn('Falha na sincronização em nuvem:', err);
      return { success: false, progress: this.loadProgress(uid), synced: false };
    }
  },

  loadProgress(uid?: string): UserProgress {
    try {
      const targetKey = getProgressKey(uid);
      const data = localStorage.getItem(targetKey);
      if (!data) return createDefaultProgress();
      const parsed: UserProgress = JSON.parse(data);

      // Reset diário sincronizado estritamente com o calendário LOCAL do usuário (YYYY-MM-DD)
      const todayLocal = getLocalDateString();
      if (parsed.lastStudyDate !== todayLocal) {
        parsed.todayStudyTimeSeconds = 0;
        parsed.lastStudyDate = todayLocal;
      }

      // Safe migration: ensure practiceLogs, exerciseRepetitions and studyPlan exist
      const resolvedPrimary = getPrimaryCourseId(parsed);
      const isElectivesUnlocked = Boolean(
        parsed.unlockedElectives || isCourseUnlocked('canonical', { ...parsed, primaryCourseId: resolvedPrimary })
      );
      let migrated: UserProgress = {
        ...createDefaultProgress(),
        ...parsed,
        primaryCourseId: resolvedPrimary,
        unlockedElectives: isElectivesUnlocked,
        practiceLogs: parsed.practiceLogs || {},
        exerciseRepetitions: parsed.exerciseRepetitions || {},
        manualPracticeLogs: parsed.manualPracticeLogs || [],
        guitarChordPractice: {
          positions: {},
          recentSessions: [],
          totalDrillsCompleted: 0,
          globalCompetencies: {},
          completedLevels: [],
          ...(parsed.guitarChordPractice || {}),
        },
        guitarTechniquePractice: {
          modules: {},
          exercises: {},
          globalMetrics: {},
          recentSessions: [],
          totalDrillsCompleted: 0,
          ...(parsed.guitarTechniquePractice || {}),
        },
        earTrainingProgress: {
          modules: {},
          exercises: {},
          indicators: {},
          spacedQueue: {},
          recentSessions: [],
          totalChallengesCompleted: 0,
          ...(parsed.earTrainingProgress || {}),
        },
        musicEnginePractice: {
          favorites: [],
          sequenceQueue: [],
          recentSessions: [],
          totalSessionsCompleted: 0,
          ...(parsed.musicEnginePractice || {}),
        },
        lastAccessedCourseId: parsed.lastAccessedCourseId || resolvedPrimary,
        courseLastLesson: {
          ...INITIAL_PROGRESS.courseLastLesson,
          ...(parsed.courseLastLesson || {}),
        },
        studyPlan: {
          ...INITIAL_PROGRESS.studyPlan,
          ...(parsed.studyPlan || {}),
          startDate: parsed.studyPlan?.startDate || INITIAL_PROGRESS.studyPlan.startDate,
        },
      };

      migrated = migrateProgressToMaster300(migrated);

      // Migração automática e compatível do Perfil Pedagógico Adaptativo
      migrated.pedagogicalProfile = migrateLegacyProgressToPedagogical(migrated);

      return migrated;
    } catch {
      return createDefaultProgress();
    }
  },

  saveLessonPractice(
    lessonId: string,
    practiceData: {
      status?: 'viewed' | 'practicing' | 'mastered';
      practicedBpm?: number;
      confidence?: 'needs_review' | 'playable_slow' | 'mastered_with_metronome';
      notes?: string;
      needsReview?: boolean;
      exerciseRepetitions?: number;
      targetRepetitionsMet?: boolean;
    }
  ): UserProgress {
    const current = this.loadProgress();
    const todayLocal = getLocalDateString();
    const existingLog = current.practiceLogs[lessonId] || {
      lessonId,
      status: 'viewed',
      practicedBpm: 60,
      confidence: 'playable_slow',
      lastPracticedDate: todayLocal,
      timesPracticed: 0,
      needsReview: false,
    };

    const updatedLog = {
      ...existingLog,
      ...practiceData,
      lastPracticedDate: todayLocal,
      timesPracticed: existingLog.timesPracticed + 1,
    };

    let updatedProfile = current.pedagogicalProfile || createInitialPedagogicalProfile();

    // Somente se houver domínio comprovado (ex.: status 'mastered' com metronomo ou repetições)
    if (practiceData.status === 'mastered') {
      const skillId = LESSON_TO_SKILL_MAP[lessonId];
      if (skillId) {
        updatedProfile = recordSkillEvidence(updatedProfile, skillId, {
          source: 'lesson_quiz',
          score: 85,
          details: `Prática da aula ${lessonId} concluída no andamento ${practiceData.practicedBpm || 60} BPM.`,
        });
      }
    }

    const updated: UserProgress = {
      ...current,
      practiceLogs: {
        ...current.practiceLogs,
        [lessonId]: updatedLog,
      },
      currentLessonId: lessonId,
      practicedBpm: practiceData.practicedBpm || current.practicedBpm,
      pedagogicalProfile: updatedProfile,
    };

    if (practiceData.status === 'mastered' && !updated.completedLessons.includes(lessonId)) {
      updated.completedLessons = [...updated.completedLessons, lessonId];
    }

    if (activeUserId) {
      try {
        TeacherService.logEducationalEvent({
          studentUid: activeUserId,
          studentName: 'Aluno',
          studentEmail: '',
          classId: 'all',
          courseId: getCourseIdFromLessonId(lessonId),
          lessonId,
          eventType: practiceData.status === 'mastered' ? 'lesson_completed' : 'lesson_opened',
          category: 'guided_lessons',
          durationSeconds: 300,
          measurementType: 'verified_interactive',
          metadata: { bpm: practiceData.practicedBpm, status: practiceData.status },
        });
      } catch {}
    }

    this.saveProgress(updated);
    return updated;
  },

  recordExerciseRepetition(
    lessonId: string,
    exerciseId: string,
    totalCount: number,
    targetRepetitions: number,
    bpm: number
  ): UserProgress {
    const current = this.loadProgress();
    const todayLocal = getLocalDateString();
    const existingLog = current.practiceLogs[lessonId] || {
      lessonId,
      status: 'practicing',
      practicedBpm: bpm,
      confidence: 'playable_slow',
      lastPracticedDate: todayLocal,
      timesPracticed: 0,
      needsReview: false,
    };

    const targetMet = totalCount >= targetRepetitions;

    const updatedLog = {
      ...existingLog,
      exerciseRepetitions: totalCount,
      targetRepetitionsMet: targetMet || existingLog.targetRepetitionsMet,
      practicedBpm: bpm,
      lastPracticedDate: todayLocal,
      confidence: targetMet ? ('mastered_with_metronome' as const) : existingLog.confidence,
    };

    const updatedAchievements = [...current.achievements];
    if (targetMet && !updatedAchievements.includes('master-open-strings-60bpm')) {
      updatedAchievements.push('master-open-strings-60bpm');
    }

    let updatedProfile = current.pedagogicalProfile || createInitialPedagogicalProfile();
    if (targetMet) {
      const skillId = LESSON_TO_SKILL_MAP[lessonId] || 'skill-alternate-picking';
      updatedProfile = recordSkillEvidence(updatedProfile, skillId, {
        source: 'exercise_repetitions',
        score: 90,
        details: `Exercício prático ${exerciseId}: meta de ${targetRepetitions} repetições atingida a ${bpm} BPM.`,
      });
    }

    const updated: UserProgress = {
      ...current,
      exerciseRepetitions: {
        ...(current.exerciseRepetitions || {}),
        [exerciseId]: totalCount,
      },
      practiceLogs: {
        ...current.practiceLogs,
        [lessonId]: updatedLog,
      },
      achievements: updatedAchievements,
      practicedBpm: bpm,
      pedagogicalProfile: updatedProfile,
    };

    this.saveProgress(updated);
    return updated;
  },

  recordQuizScore(
    lessonId: string,
    scorePct: number,
    totalQuestions: number,
    errors: Record<string, number> = {}
  ): UserProgress {
    const current = this.loadProgress();
    const updatedCompleted = current.completedLessons.includes(lessonId)
      ? current.completedLessons
      : [...current.completedLessons, lessonId];

    const updatedScores = {
      ...current.quizScores,
      [lessonId]: {
        score: scorePct,
        total: totalQuestions,
        date: new Date().toISOString(),
      },
    };

    const skillId = LESSON_TO_SKILL_MAP[lessonId];
    let updatedProfile = current.pedagogicalProfile || createInitialPedagogicalProfile();
    if (skillId) {
      updatedProfile = recordSkillEvidence(updatedProfile, skillId, {
        source: 'lesson_quiz',
        score: scorePct,
        details: `Quiz da aula ${lessonId}: ${scorePct}% de acertos em ${totalQuestions} questões.`,
      });
    }

    const updated: UserProgress = {
      ...current,
      completedLessons: updatedCompleted,
      quizScores: updatedScores,
      frequentErrors: {
        ...current.frequentErrors,
        ...errors,
      },
      pedagogicalProfile: updatedProfile,
    };

    this.saveProgress(updated);
    return updated;
  },

  recordSkillEvidence(
    skillId: string,
    evidence: {
      source: 'lesson_quiz' | 'exercise_repetitions' | 'guitar_coach_audio' | 'professor_exercise' | 'practice_session' | 'self_evaluation';
      score?: number;
      accuracyPercent?: number;
      details: string;
      errorTag?: string;
    }
  ): UserProgress {
    const current = this.loadProgress();
    const updatedProfile = recordSkillEvidence(
      current.pedagogicalProfile || createInitialPedagogicalProfile(),
      skillId,
      evidence
    );
    const updated: UserProgress = {
      ...current,
      pedagogicalProfile: updatedProfile,
    };
    this.saveProgress(updated);
    return updated;
  },

  recordPracticeSession(session: PracticeSessionRecord): UserProgress {
    const current = this.loadProgress();

    // 1. Prevenção de duplicação por ID
    const existingSessions = current.practiceSessions || [];
    if (existingSessions.some((s) => s.id === session.id)) {
      return current;
    }

    // 2. Atualiza tempo de estudo efetivo (contar apenas tempo ativo em execução)
    const effectiveSeconds = Math.max(0, session.effectiveStudyTimeSeconds || 0);
    const todaySeconds = (current.todayStudyTimeSeconds || 0) + effectiveSeconds;
    const totalSeconds = (current.totalStudyTimeSeconds || 0) + effectiveSeconds;

    // 3. Atualiza BPM praticado se for superior
    let updatedBpm = current.practicedBpm;
    if (session.highestBpm && session.highestBpm > updatedBpm) {
      updatedBpm = session.highestBpm;
    }

    // 4. Alimenta perfil pedagógico deterministicamente para cada habilidade praticada
    let updatedProfile = current.pedagogicalProfile || createInitialPedagogicalProfile();

    session.steps.forEach((step) => {
      if (step.skillId && step.completed) {
        const score = step.selfRating === 'mastered' ? 95 : step.selfRating === 'consistent' ? 85 : 60;
        
        updatedProfile = recordSkillEvidence(updatedProfile, step.skillId, {
          source: 'practice_session',
          score,
          details: `Central de Prática (${session.durationPlannedMinutes} min): ${step.stepTitle} a ${step.finalBpm || step.initialBpm || 60} BPM. Autoavaliação: ${step.selfRating || 'praticado'}.`,
        });
      }
    });

    // 5. Histórico recente de sessões (limite de 50)
    const updatedSessions = [session, ...existingSessions].slice(0, 50);

    // 6. Conquistas
    const updatedAchievements = [...current.achievements];
    if (!updatedAchievements.includes('first-practice-session')) {
      updatedAchievements.push('first-practice-session');
    }
    if (updatedSessions.length >= 5 && !updatedAchievements.includes('consistent-practitioner')) {
      updatedAchievements.push('consistent-practitioner');
    }

    const updated: UserProgress = {
      ...current,
      todayStudyTimeSeconds: todaySeconds,
      totalStudyTimeSeconds: totalSeconds,
      practicedBpm: updatedBpm,
      lastStudyDate: getLocalDateString(),
      practiceSessions: updatedSessions,
      achievements: updatedAchievements,
      pedagogicalProfile: updatedProfile,
    };

    if (activeUserId) {
      try {
        TeacherService.logEducationalEvent({
          studentUid: activeUserId,
          studentName: 'Aluno',
          studentEmail: '',
          classId: 'all',
          courseId: 'violao',
          eventType: 'practice_session_recorded',
          category: 'instrumental_practice',
          durationSeconds: effectiveSeconds || 600,
          measurementType: 'verified_interactive',
          metadata: { bpm: session.highestBpm, rating: session.overallRating },
        });
      } catch {}
    }

    this.saveProgress(updated);
    return updated;
  },

  recordGuitarChordPracticeAttempt(params: {
    positionId: string;
    chordKey: string;
    symbol: string;
    mode: GuitarChordPracticeModeId;
    competency?: GuitarCompetencyId;
    level?: number;
    isCorrect: boolean;
    bpm?: number;
    durationSeconds?: number;
    skillId?: string;
    errorTag?: string;
  }): UserProgress {
    const current = this.loadProgress();
    const todayLocal = getLocalDateString();
    const existingGp: GuitarChordPracticeProgress = current.guitarChordPractice || {
      positions: {},
      recentSessions: [],
      totalDrillsCompleted: 0,
      globalCompetencies: {},
      completedLevels: [],
    };

    const modeDefaultCompetency: Record<GuitarChordPracticeModeId, GuitarCompetencyId> = {
      chord_formation: 'harmonic_construction',
      chord_transitions: 'practical_execution',
      neck_mastery: 'neck_location',
      memorization: 'visual_recognition',
      rhythm_practice: 'musical_application',
    };
    const activeCompetency: GuitarCompetencyId =
      params.competency || modeDefaultCompetency[params.mode] || 'harmonic_construction';

    const updateCompBucket = (
      prev?: GuitarCompetencyStats
    ): GuitarCompetencyStats => {
      const att = (prev?.attempts || 0) + 1;
      const cor = (prev?.correct || 0) + (params.isCorrect ? 1 : 0);
      const acc = Math.round((cor / att) * 100);
      const isCompMastered =
        Boolean(prev?.mastered) || (params.isCorrect && att >= 3 && acc >= 80);
      return {
        competencyId: activeCompetency,
        attempts: att,
        correct: cor,
        accuracyPercent: acc,
        mastered: isCompMastered,
        masteredDate: isCompMastered ? (prev?.masteredDate || todayLocal) : undefined,
        lastPracticedDate: todayLocal,
      };
    };

    const prevStats: GuitarChordPositionStats = existingGp.positions[params.positionId] || {
      positionId: params.positionId,
      chordKey: params.chordKey,
      symbol: params.symbol,
      attempts: 0,
      correct: 0,
      accuracyPercent: 0,
      bestBpm: 0,
      lastPracticedDate: todayLocal,
      nextReviewDate: todayLocal,
      modesCompleted: [],
      mastered: false,
      competencies: {},
    };

    const nextAttempts = prevStats.attempts + 1;
    const nextCorrect = prevStats.correct + (params.isCorrect ? 1 : 0);
    const nextAccuracy = Math.round((nextCorrect / nextAttempts) * 100);
    const bpmValue = Math.max(0, Math.round(params.bpm || 0));
    const nextBestBpm = params.isCorrect ? Math.max(prevStats.bestBpm, bpmValue) : prevStats.bestBpm;
    const nextModes = params.isCorrect
      ? Array.from(new Set<GuitarChordPracticeModeId>([...prevStats.modesCompleted, params.mode]))
      : prevStats.modesCompleted;

    // Critério real de domínio: nunca marcar ao apenas abrir; exige >= 3 tentativas e >= 80% de acerto com acerto atual
    const isNowMastered =
      prevStats.mastered ||
      (params.isCorrect && nextAttempts >= 3 && nextAccuracy >= 80);

    const reviewOffsetDays = !params.isCorrect ? 1 : isNowMastered ? 7 : 3;
    const nextReviewDate = addDays(todayLocal, reviewOffsetDays);

    const updatedStats: GuitarChordPositionStats = {
      ...prevStats,
      positionId: params.positionId,
      chordKey: params.chordKey,
      symbol: params.symbol,
      attempts: nextAttempts,
      correct: nextCorrect,
      accuracyPercent: nextAccuracy,
      bestBpm: nextBestBpm,
      lastPracticedDate: todayLocal,
      nextReviewDate,
      modesCompleted: nextModes,
      mastered: isNowMastered,
      masteredDate: isNowMastered ? (prevStats.masteredDate || todayLocal) : undefined,
      competencies: {
        ...(prevStats.competencies || {}),
        [activeCompetency]: updateCompBucket(prevStats.competencies?.[activeCompetency]),
      },
    };

    const updatedGlobalCompetencies: Partial<Record<GuitarCompetencyId, GuitarCompetencyStats>> = {
      ...(existingGp.globalCompetencies || {}),
      [activeCompetency]: updateCompBucket(existingGp.globalCompetencies?.[activeCompetency]),
    };

    const updatedLevels =
      params.isCorrect && params.level && !(existingGp.completedLevels || []).includes(params.level)
        ? [...(existingGp.completedLevels || []), params.level].sort((a, b) => a - b)
        : (existingGp.completedLevels || []);

    const summaryEntry: GuitarChordPracticeSessionSummary = {
      id: `gp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: todayLocal,
      timestamp: new Date().toISOString(),
      mode: params.mode,
      competency: activeCompetency,
      level: params.level,
      positionId: params.positionId,
      symbol: params.symbol,
      attempts: 1,
      correct: params.isCorrect ? 1 : 0,
      accuracyPercent: params.isCorrect ? 100 : 0,
      bpm: bpmValue || 70,
      durationSeconds: Math.max(5, Math.round(params.durationSeconds || 15)),
    };

    const modeDefaultSkill: Record<GuitarChordPracticeModeId, string> = {
      chord_formation: 'skill-triads-tetrads',
      chord_transitions: 'skill-chord-transitions',
      neck_mastery: 'skill-voice-leading',
      memorization: 'skill-ear-intervals',
      rhythm_practice: 'skill-strumming-grooves',
    };

    const targetSkillId = params.skillId || modeDefaultSkill[params.mode] || 'skill-triads-tetrads';
    const updatedProfile = recordSkillEvidence(
      current.pedagogicalProfile || createInitialPedagogicalProfile(),
      targetSkillId,
      {
        source: 'practice_session',
        score: params.isCorrect ? 92 : 45,
        accuracyPercent: nextAccuracy,
        details: `Prática de Guitarra (${params.mode}/${activeCompetency}) em ${params.symbol} (${params.positionId}) — acerto ${nextAccuracy}%${bpmValue ? ` a ${bpmValue} BPM` : ''}.`,
        errorTag: !params.isCorrect ? (params.errorTag || `guitar-${params.mode}-${params.symbol}`) : undefined,
      }
    );

    const effectiveSeconds = Math.max(0, Math.round(params.durationSeconds || 0));
    const updated: UserProgress = {
      ...current,
      todayStudyTimeSeconds: (current.todayStudyTimeSeconds || 0) + effectiveSeconds,
      totalStudyTimeSeconds: (current.totalStudyTimeSeconds || 0) + effectiveSeconds,
      practicedBpm: bpmValue > current.practicedBpm && params.isCorrect ? bpmValue : current.practicedBpm,
      lastStudyDate: todayLocal,
      pedagogicalProfile: updatedProfile,
      guitarChordPractice: {
        positions: {
          ...existingGp.positions,
          [params.positionId]: updatedStats,
        },
        recentSessions: [summaryEntry, ...(existingGp.recentSessions || [])].slice(0, 60),
        totalDrillsCompleted: (existingGp.totalDrillsCompleted || 0) + (params.isCorrect ? 1 : 0),
        lastPracticedPositionId: params.positionId,
        globalCompetencies: updatedGlobalCompetencies,
        completedLevels: updatedLevels,
      },
    };

    this.saveProgress(updated);
    return updated;
  },

  recordGuitarTechniqueAttempt(params: {
    exerciseId: string;
    moduleId: GuitarTechniqueModuleId;
    level: GuitarTechniqueLevel;
    bpm: number;
    durationSeconds?: number;
    overallScore: number;
    isPassed: boolean;
    metrics: GuitarTechniqueMetricResult[];
    skillId?: string;
    audioLatencyMs?: number;
    detectedNotesCount?: number;
    errorTag?: string;
  }): UserProgress {
    const current = this.loadProgress();
    const todayLocal = getLocalDateString();
    const existingTp: GuitarTechniqueProgress = current.guitarTechniquePractice || {
      modules: {},
      exercises: {},
      globalMetrics: {},
      recentSessions: [],
      totalDrillsCompleted: 0,
    };

    const prevEx: GuitarTechniqueExerciseStats = existingTp.exercises[params.exerciseId] || {
      exerciseId: params.exerciseId,
      moduleId: params.moduleId,
      level: params.level,
      attempts: 0,
      hits: 0,
      misses: 0,
      accuracyPercent: 0,
      bestBpm: 0,
      lastBpm: params.bpm,
      mastered: false,
      lastPracticedDate: todayLocal,
      metricsHistory: {},
    };

    const nextAttempts = prevEx.attempts + 1;
    const nextHits = prevEx.hits + (params.isPassed ? 1 : 0);
    const nextMisses = prevEx.misses + (params.isPassed ? 0 : 1);
    const nextAccuracy = Math.round((nextHits / nextAttempts) * 100);
    const bpmValue = Math.max(30, Math.round(params.bpm || 60));
    const nextBestBpm = params.isPassed ? Math.max(prevEx.bestBpm, bpmValue) : prevEx.bestBpm;

    // Critério estrito de domínio técnico: exige >= 2 acertos e >= 80% de taxa de sucesso (ou >= 3 tentativas com >= 75%)
    const isNowMastered =
      prevEx.mastered ||
      (params.isPassed &&
        ((nextAttempts >= 2 && nextAccuracy >= 80 && nextHits >= 2) ||
          (nextAttempts >= 3 && nextAccuracy >= 75)));

    const updatedExMetrics: Partial<Record<GuitarTechniqueMetricId, GuitarTechniqueMetricBucket>> = {
      ...(prevEx.metricsHistory || {}),
    };
    const updatedGlobalMetrics: Partial<Record<GuitarTechniqueMetricId, GuitarTechniqueMetricBucket>> = {
      ...(existingTp.globalMetrics || {}),
    };

    for (const metric of params.metrics) {
      const prevExBucket = updatedExMetrics[metric.metricId];
      const exCount = (prevExBucket?.samplesCount || 0) + 1;
      const exAvg = Math.round(
        (((prevExBucket?.averageScore || 0) * (exCount - 1)) + metric.score) / exCount
      );
      updatedExMetrics[metric.metricId] = {
        averageScore: exAvg,
        lastScore: Math.round(metric.score),
        samplesCount: exCount,
        measurementSource: metric.measurementSource,
      };

      const prevGlobalBucket = updatedGlobalMetrics[metric.metricId];
      const glCount = (prevGlobalBucket?.samplesCount || 0) + 1;
      const glAvg = Math.round(
        (((prevGlobalBucket?.averageScore || 0) * (glCount - 1)) + metric.score) / glCount
      );
      updatedGlobalMetrics[metric.metricId] = {
        averageScore: glAvg,
        lastScore: Math.round(metric.score),
        samplesCount: glCount,
        measurementSource: metric.measurementSource,
      };
    }

    const resolvedMasteredDate = isNowMastered ? (prevEx.masteredDate || todayLocal) : undefined;
    const updatedExerciseStats: GuitarTechniqueExerciseStats = {
      ...prevEx,
      exerciseId: params.exerciseId,
      moduleId: params.moduleId,
      level: params.level,
      attempts: nextAttempts,
      hits: nextHits,
      misses: nextMisses,
      accuracyPercent: nextAccuracy,
      bestBpm: nextBestBpm,
      lastBpm: bpmValue,
      mastered: isNowMastered,
      ...(resolvedMasteredDate ? { masteredDate: resolvedMasteredDate } : {}),
      lastPracticedDate: todayLocal,
      metricsHistory: updatedExMetrics,
    };

    const nextExercisesMap: Record<string, GuitarTechniqueExerciseStats> = {
      ...existingTp.exercises,
      [params.exerciseId]: updatedExerciseStats,
    };

    // Avalia critério estrito de desbloqueio de nível no módulo:
    // Só desbloqueia 'intermediario' após comprovar >= 2 tentativas com >= 75% de acerto (e >= 2 hits) no nível 'iniciante' do módulo.
    // Só desbloqueia 'avancado' após o mesmo no nível 'intermediario'.
    const prevModule: GuitarTechniqueModuleProgress = existingTp.modules[params.moduleId] || {
      moduleId: params.moduleId,
      unlockedLevel: 'iniciante',
      completedLevels: [],
      attempts: 0,
      hits: 0,
      misses: 0,
      bestBpm: 0,
    };

    const moduleExercises = Object.values(nextExercisesMap).filter((e) => e.moduleId === params.moduleId);
    const hasClearedLevel = (lvl: GuitarTechniqueLevel): boolean => {
      const lvlEx = moduleExercises.filter((e) => e.level === lvl);
      const lvlHits = lvlEx.reduce((acc, e) => acc + e.hits, 0);
      const lvlAtt = lvlEx.reduce((acc, e) => acc + e.attempts, 0);
      return lvlHits >= 2 && lvlAtt >= 2 && lvlHits / lvlAtt >= 0.75;
    };

    const completedLevelsSet = new Set<GuitarTechniqueLevel>(prevModule.completedLevels || []);
    let unlockedLevel: GuitarTechniqueLevel = prevModule.unlockedLevel || 'iniciante';
    if (hasClearedLevel('iniciante')) {
      completedLevelsSet.add('iniciante');
      if (unlockedLevel === 'iniciante') unlockedLevel = 'intermediario';
    }
    if (hasClearedLevel('intermediario')) {
      completedLevelsSet.add('intermediario');
      if (unlockedLevel === 'intermediario') unlockedLevel = 'avancado';
    }
    if (hasClearedLevel('avancado')) {
      completedLevelsSet.add('avancado');
    }

    const updatedModule: GuitarTechniqueModuleProgress = {
      moduleId: params.moduleId,
      unlockedLevel,
      completedLevels: Array.from(completedLevelsSet),
      attempts: prevModule.attempts + 1,
      hits: prevModule.hits + (params.isPassed ? 1 : 0),
      misses: prevModule.misses + (params.isPassed ? 0 : 1),
      bestBpm: params.isPassed ? Math.max(prevModule.bestBpm, bpmValue) : prevModule.bestBpm,
    };

    const summaryEntry: GuitarTechniqueSessionSummary = {
      id: `gt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: todayLocal,
      timestamp: new Date().toISOString(),
      moduleId: params.moduleId,
      exerciseId: params.exerciseId,
      level: params.level,
      bpm: bpmValue,
      durationSeconds: Math.max(5, Math.round(params.durationSeconds || 20)),
      overallScore: Math.round(params.overallScore),
      isPassed: params.isPassed,
      metrics: params.metrics,
      ...(params.audioLatencyMs !== undefined ? { audioLatencyMs: params.audioLatencyMs } : {}),
      ...(params.detectedNotesCount !== undefined ? { detectedNotesCount: params.detectedNotesCount } : {}),
    };

    const moduleDefaultSkill: Record<GuitarTechniqueModuleId, string> = {
      picking: 'skill-alternate-picking',
      legato: 'skill-expressive-solo',
      bends_vibrato: 'skill-expressive-solo',
      slides_articulation: 'skill-pentatonic-pos1',
      speed_endurance: 'skill-metronome-44',
      expressiveness: 'skill-solo-improvisation',
    };

    const hasRealAudioMetric = params.metrics.some((m) => m.measurementSource === 'audio_measured');
    const targetSkillId = params.skillId || moduleDefaultSkill[params.moduleId] || 'skill-alternate-picking';
    const resolvedErrorTag = !params.isPassed ? (params.errorTag || `technique-${params.moduleId}-${params.level}`) : undefined;
    const updatedProfile = recordSkillEvidence(
      current.pedagogicalProfile || createInitialPedagogicalProfile(),
      targetSkillId,
      {
        source: hasRealAudioMetric ? 'guitar_coach_audio' : 'practice_session',
        score: Math.round(params.overallScore),
        accuracyPercent: nextAccuracy,
        details: `Técnica (${params.moduleId}/${params.level}) em ${params.exerciseId} a ${bpmValue} BPM — score ${Math.round(params.overallScore)}% (${hasRealAudioMetric ? 'com áudio real' : 'avaliação orientada'}).`,
        ...(resolvedErrorTag ? { errorTag: resolvedErrorTag } : {}),
      }
    );

    const effectiveSeconds = Math.max(0, Math.round(params.durationSeconds || 0));
    const updated: UserProgress = {
      ...current,
      todayStudyTimeSeconds: (current.todayStudyTimeSeconds || 0) + effectiveSeconds,
      totalStudyTimeSeconds: (current.totalStudyTimeSeconds || 0) + effectiveSeconds,
      practicedBpm: params.isPassed && bpmValue > current.practicedBpm ? bpmValue : current.practicedBpm,
      lastStudyDate: todayLocal,
      pedagogicalProfile: updatedProfile,
      guitarTechniquePractice: {
        modules: {
          ...existingTp.modules,
          [params.moduleId]: updatedModule,
        },
        exercises: nextExercisesMap,
        globalMetrics: updatedGlobalMetrics,
        recentSessions: [summaryEntry, ...(existingTp.recentSessions || [])].slice(0, 60),
        totalDrillsCompleted: (existingTp.totalDrillsCompleted || 0) + (params.isPassed ? 1 : 0),
        lastPracticedExerciseId: params.exerciseId,
      },
    };

    this.saveProgress(updated);
    return updated;
  },

  recordEarTrainingAttempt(params: {
    moduleId: EarTrainingModuleId;
    exerciseId: string;
    level: EarTrainingLevel;
    indicatorId: EarTrainingIndicatorId;
    spacedKey: string;
    promptLabel: string;
    selectedAnswer: string;
    expectedAnswer: string;
    isCorrect: boolean;
    score: number;
    measurementSource: EarEvaluationSource;
    durationSeconds?: number;
    skillId?: string;
    errorTag?: string;
  }): UserProgress {
    const current = this.loadProgress();
    const todayLocal = getLocalDateString();
    const existingEp: EarTrainingProgress = current.earTrainingProgress || {
      modules: {},
      exercises: {},
      indicators: {},
      spacedQueue: {},
      recentSessions: [],
      totalChallengesCompleted: 0,
    };

    const prevEx: EarTrainingExerciseStats = existingEp.exercises[params.exerciseId] || {
      exerciseId: params.exerciseId,
      moduleId: params.moduleId,
      level: params.level,
      attempts: 0,
      hits: 0,
      misses: 0,
      accuracyPercent: 0,
      mastered: false,
      lastPracticedDate: todayLocal,
    };

    const nextAttempts = prevEx.attempts + 1;
    const nextHits = prevEx.hits + (params.isCorrect ? 1 : 0);
    const nextMisses = prevEx.misses + (params.isCorrect ? 0 : 1);
    const nextAccuracy = Math.round((nextHits / nextAttempts) * 100);
    const isNowMastered =
      prevEx.mastered || (params.isCorrect && nextHits >= 3 && nextAccuracy >= 75);
    const resolvedMasteredDate = isNowMastered ? (prevEx.masteredDate || todayLocal) : undefined;

    const updatedEx: EarTrainingExerciseStats = {
      exerciseId: params.exerciseId,
      moduleId: params.moduleId,
      level: params.level,
      attempts: nextAttempts,
      hits: nextHits,
      misses: nextMisses,
      accuracyPercent: nextAccuracy,
      mastered: isNowMastered,
      ...(resolvedMasteredDate ? { masteredDate: resolvedMasteredDate } : {}),
      lastPracticedDate: todayLocal,
    };

    const nextExercisesMap: Record<string, EarTrainingExerciseStats> = {
      ...existingEp.exercises,
      [params.exerciseId]: updatedEx,
    };

    // Gating estrito de nível por módulo: >= 3 acertos e >= 75% no nível atual
    const prevMod: EarTrainingModuleProgress = existingEp.modules[params.moduleId] || {
      moduleId: params.moduleId,
      unlockedLevel: 'iniciante',
      completedLevels: [],
      attempts: 0,
      hits: 0,
      misses: 0,
    };
    const modExercises = Object.values(nextExercisesMap).filter((e) => e.moduleId === params.moduleId);
    const hasClearedEarLevel = (lvl: EarTrainingLevel): boolean => {
      const lvlEx = modExercises.filter((e) => e.level === lvl);
      const lvlHits = lvlEx.reduce((acc, e) => acc + e.hits, 0);
      const lvlAtt = lvlEx.reduce((acc, e) => acc + e.attempts, 0);
      return lvlHits >= 3 && lvlAtt >= 3 && lvlHits / lvlAtt >= 0.75;
    };

    const completedSet = new Set<EarTrainingLevel>(prevMod.completedLevels || []);
    let unlockedLevel: EarTrainingLevel = prevMod.unlockedLevel || 'iniciante';
    if (hasClearedEarLevel('iniciante')) {
      completedSet.add('iniciante');
      if (unlockedLevel === 'iniciante') unlockedLevel = 'intermediario';
    }
    if (hasClearedEarLevel('intermediario')) {
      completedSet.add('intermediario');
      if (unlockedLevel === 'intermediario') unlockedLevel = 'avancado';
    }
    if (hasClearedEarLevel('avancado')) {
      completedSet.add('avancado');
    }

    const updatedMod: EarTrainingModuleProgress = {
      moduleId: params.moduleId,
      unlockedLevel,
      completedLevels: Array.from(completedSet),
      attempts: prevMod.attempts + 1,
      hits: prevMod.hits + (params.isCorrect ? 1 : 0),
      misses: prevMod.misses + (params.isCorrect ? 0 : 1),
    };

    // Indicadores independentes separando resultados reais (audio_measured / ear_quiz_verified) de avaliações guiadas
    const prevInd: EarTrainingIndicatorBucket = existingEp.indicators[params.indicatorId] || {
      averageScore: 0,
      lastScore: 0,
      samplesCount: 0,
      realMeasuredSamples: 0,
      guidedSamples: 0,
      lastSource: params.measurementSource,
    };
    const nextIndCount = prevInd.samplesCount + 1;
    const clampedScore = Math.max(0, Math.min(100, Math.round(params.score)));
    const nextIndAvg = Math.round(
      (prevInd.averageScore * (nextIndCount - 1) + clampedScore) / nextIndCount
    );
    const isGuided = params.measurementSource === 'guided_evaluation';

    const updatedIndicator: EarTrainingIndicatorBucket = {
      averageScore: nextIndAvg,
      lastScore: clampedScore,
      samplesCount: nextIndCount,
      realMeasuredSamples: prevInd.realMeasuredSamples + (isGuided ? 0 : 1),
      guidedSamples: prevInd.guidedSamples + (isGuided ? 1 : 0),
      lastSource: params.measurementSource,
    };

    // Fila de revisão espaçada (Leitner / SM-2 simplificada)
    const updatedSpacedItem = computeNextSpacedItemState(
      existingEp.spacedQueue[params.spacedKey],
      {
        itemKey: params.spacedKey,
        moduleId: params.moduleId,
        level: params.level,
        label: params.promptLabel,
        isCorrect: params.isCorrect,
        todayIso: todayLocal,
      }
    );

    const summaryEntry: EarTrainingSessionSummary = {
      id: `ear-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: todayLocal,
      timestamp: new Date().toISOString(),
      moduleId: params.moduleId,
      exerciseId: params.exerciseId,
      level: params.level,
      promptLabel: params.promptLabel,
      selectedAnswer: params.selectedAnswer,
      expectedAnswer: params.expectedAnswer,
      isCorrect: params.isCorrect,
      score: clampedScore,
      measurementSource: params.measurementSource,
      indicatorId: params.indicatorId,
      durationSeconds: Math.max(3, Math.round(params.durationSeconds || 12)),
    };

    const moduleDefaultSkill: Record<EarTrainingModuleId, string> = {
      note_recognition: 'skill-cipher-notes',
      intervals: 'skill-ear-intervals',
      chord_recognition: 'skill-triads-tetrads',
      progressions: 'skill-harmonic-field',
      transcription: 'skill-solo-improvisation',
      rhythm: 'skill-metronome-44',
    };
    const targetSkillId = params.skillId || moduleDefaultSkill[params.moduleId] || 'skill-ear-intervals';
    const resolvedErr = !params.isCorrect
      ? (params.errorTag || `ear-${params.moduleId}-${params.level}`)
      : undefined;

    const updatedProfile = recordSkillEvidence(
      current.pedagogicalProfile || createInitialPedagogicalProfile(),
      targetSkillId,
      {
        source: params.measurementSource === 'audio_measured' ? 'guitar_coach_audio' : 'practice_session',
        score: clampedScore,
        accuracyPercent: nextAccuracy,
        details: `Ouvido Musical (${params.moduleId}/${params.level}): ${params.expectedAnswer} — ${clampedScore}% (${params.measurementSource}).`,
        ...(resolvedErr ? { errorTag: resolvedErr } : {}),
      }
    );

    const effectiveSeconds = Math.max(0, Math.round(params.durationSeconds || 0));
    const updated: UserProgress = {
      ...current,
      todayStudyTimeSeconds: (current.todayStudyTimeSeconds || 0) + effectiveSeconds,
      totalStudyTimeSeconds: (current.totalStudyTimeSeconds || 0) + effectiveSeconds,
      lastStudyDate: todayLocal,
      pedagogicalProfile: updatedProfile,
      earTrainingProgress: {
        modules: {
          ...existingEp.modules,
          [params.moduleId]: updatedMod,
        },
        exercises: nextExercisesMap,
        indicators: {
          ...existingEp.indicators,
          [params.indicatorId]: updatedIndicator,
        },
        spacedQueue: {
          ...existingEp.spacedQueue,
          [params.spacedKey]: updatedSpacedItem,
        },
        recentSessions: [summaryEntry, ...(existingEp.recentSessions || [])].slice(0, 80),
        totalChallengesCompleted:
          (existingEp.totalChallengesCompleted || 0) + (params.isCorrect ? 1 : 0),
        lastPracticedModuleId: params.moduleId,
      },
    };

    this.saveProgress(updated);
    return updated;
  },

  toggleMusicEngineFavorite(item: MusicEngineFavoriteItem): UserProgress {
    const current = this.loadProgress();
    const existingMe: MusicEnginePracticeProgress = current.musicEnginePractice || {
      favorites: [],
      sequenceQueue: [],
      recentSessions: [],
      totalSessionsCompleted: 0,
    };

    const exists = existingMe.favorites.some((f) => f.id === item.id);
    const nextFavorites = exists
      ? existingMe.favorites.filter((f) => f.id !== item.id)
      : [item, ...existingMe.favorites].slice(0, 120);

    const updated: UserProgress = {
      ...current,
      musicEnginePractice: {
        ...existingMe,
        favorites: nextFavorites,
        lastInstrument: item.instrument,
      },
    };
    this.saveProgress(updated);
    return updated;
  },

  addMusicEngineSequenceItem(item: MusicEngineSequenceItem): UserProgress {
    const current = this.loadProgress();
    const existingMe: MusicEnginePracticeProgress = current.musicEnginePractice || {
      favorites: [],
      sequenceQueue: [],
      recentSessions: [],
      totalSessionsCompleted: 0,
    };

    const sanitizedItem: MusicEngineSequenceItem = {
      id: item.id,
      kind: item.kind,
      instrument: item.instrument,
      title: item.title,
      key: item.key,
      bpm: item.bpm,
      payloadSummary: item.payloadSummary,
      createdAt: item.createdAt,
      ...(item.styleId ? { styleId: item.styleId } : {}),
      ...(item.tablatureOrNotation ? { tablatureOrNotation: item.tablatureOrNotation } : {}),
      ...(item.frequenciesHz && item.frequenciesHz.length > 0 ? { frequenciesHz: item.frequenciesHz } : {}),
    };

    const nextQueue = [
      sanitizedItem,
      ...existingMe.sequenceQueue.filter((q) => q.id !== sanitizedItem.id),
    ].slice(0, 60);

    const updated: UserProgress = {
      ...current,
      musicEnginePractice: {
        ...existingMe,
        sequenceQueue: nextQueue,
        lastInstrument: sanitizedItem.instrument,
      },
    };
    this.saveProgress(updated);
    return updated;
  },

  removeMusicEngineSequenceItem(itemId: string): UserProgress {
    const current = this.loadProgress();
    const existingMe: MusicEnginePracticeProgress = current.musicEnginePractice || {
      favorites: [],
      sequenceQueue: [],
      recentSessions: [],
      totalSessionsCompleted: 0,
    };
    const updated: UserProgress = {
      ...current,
      musicEnginePractice: {
        ...existingMe,
        sequenceQueue: existingMe.sequenceQueue.filter((q) => q.id !== itemId),
      },
    };
    this.saveProgress(updated);
    return updated;
  },

  clearMusicEngineSequence(): UserProgress {
    const current = this.loadProgress();
    const existingMe: MusicEnginePracticeProgress = current.musicEnginePractice || {
      favorites: [],
      sequenceQueue: [],
      recentSessions: [],
      totalSessionsCompleted: 0,
    };
    const updated: UserProgress = {
      ...current,
      musicEnginePractice: {
        ...existingMe,
        sequenceQueue: [],
      },
    };
    this.saveProgress(updated);
    return updated;
  },

  recordMusicEngineSession(params: {
    instrument: MusicEngineInstrumentKey;
    moduleKind: 'notes_intervals' | 'scales_harmony' | 'chords_voicings' | 'solos_improv' | 'styles' | 'practice_sequence';
    title: string;
    key: string;
    bpm: number;
    durationSeconds?: number;
  }): UserProgress {
    const current = this.loadProgress();
    const todayLocal = getLocalDateString();
    const existingMe: MusicEnginePracticeProgress = current.musicEnginePractice || {
      favorites: [],
      sequenceQueue: [],
      recentSessions: [],
      totalSessionsCompleted: 0,
    };

    const durationSec = Math.max(5, Math.round(params.durationSeconds || 20));
    const entry: MusicEngineSessionSummary = {
      id: `me-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: todayLocal,
      timestamp: new Date().toISOString(),
      instrument: params.instrument,
      moduleKind: params.moduleKind,
      title: params.title,
      key: params.key,
      bpm: Math.max(40, Math.min(240, Math.round(params.bpm))),
      durationSeconds: durationSec,
    };

    const skillMap: Record<MusicEngineSessionSummary['moduleKind'], string> = {
      notes_intervals: 'skill-cipher-notes',
      scales_harmony: 'skill-harmonic-field',
      chords_voicings: 'skill-triads-tetrads',
      solos_improv: 'skill-solo-improvisation',
      styles: 'skill-metronome-44',
      practice_sequence: 'skill-solo-improvisation',
    };
    const targetSkillId = skillMap[params.moduleKind] || 'skill-harmonic-field';
    const updatedProfile = recordSkillEvidence(
      current.pedagogicalProfile || createInitialPedagogicalProfile(),
      targetSkillId,
      {
        source: 'practice_session',
        score: 85,
        details: `Motor Musical (${params.instrument}): ${params.title} em ${params.key} (${params.bpm} BPM).`,
      }
    );

    const updated: UserProgress = {
      ...current,
      todayStudyTimeSeconds: (current.todayStudyTimeSeconds || 0) + durationSec,
      totalStudyTimeSeconds: (current.totalStudyTimeSeconds || 0) + durationSec,
      lastStudyDate: todayLocal,
      pedagogicalProfile: updatedProfile,
      musicEnginePractice: {
        ...existingMe,
        recentSessions: [entry, ...(existingMe.recentSessions || [])].slice(0, 80),
        totalSessionsCompleted: (existingMe.totalSessionsCompleted || 0) + 1,
        lastInstrument: params.instrument,
      },
    };
    this.saveProgress(updated);
    return updated;
  },

  recordManualPractice(entry: ManualPracticeLogEntry): UserProgress {
    const current = this.loadProgress();
    const existingLogs = current.manualPracticeLogs || [];

    // Prevenção de duplicidade por ID
    if (existingLogs.some((l) => l.id === entry.id)) {
      return current;
    }

    const durationSeconds = Math.max(60, (entry.durationMinutes || 0) * 60);
    const todaySeconds = (current.todayStudyTimeSeconds || 0) + durationSeconds;
    const totalSeconds = (current.totalStudyTimeSeconds || 0) + durationSeconds;

    const updatedManualLogs = [entry, ...existingLogs].slice(0, 100);

    const updatedAchievements = [...current.achievements];
    if (!updatedAchievements.includes('first-offline-practice')) {
      updatedAchievements.push('first-offline-practice');
    }

    const updated: UserProgress = {
      ...current,
      todayStudyTimeSeconds: todaySeconds,
      totalStudyTimeSeconds: totalSeconds,
      lastStudyDate: getLocalDateString(),
      manualPracticeLogs: updatedManualLogs,
      achievements: updatedAchievements,
      lastAccessedCourseId:
        entry.relatedCourseId === 'violao' || entry.relatedCourseId === 'solo' || entry.relatedCourseId === 'canonical'
          ? entry.relatedCourseId
          : entry.courseRelation === 'violao' || entry.courseRelation === 'solo' || entry.courseRelation === 'canonical'
          ? entry.courseRelation
          : current.lastAccessedCourseId,
    };

    if (activeUserId) {
      try {
        TeacherService.logEducationalEvent({
          studentUid: activeUserId,
          studentName: 'Aluno',
          studentEmail: '',
          classId: 'all',
          courseId:
            entry.relatedCourseId === 'violao' || entry.relatedCourseId === 'solo' || entry.relatedCourseId === 'canonical'
              ? entry.relatedCourseId
              : 'violao',
          eventType: 'manual_practice_logged',
          category: 'instrumental_practice',
          durationSeconds,
          measurementType: 'manual_logged',
          metadata: { notes: entry.notes },
        });
      } catch {}
    }

    this.saveProgress(updated);
    return updated;
  },

  setActiveLessonAndCourse(lessonId: string): UserProgress {
    const current = this.loadProgress();
    const courseId = getCourseIdFromLessonId(lessonId);

    const updatedCourseLast = {
      ...(current.courseLastLesson || INITIAL_PROGRESS.courseLastLesson || {}),
      [courseId]: lessonId,
    };

    const updated: UserProgress = {
      ...current,
      currentLessonId: lessonId,
      lastAccessedCourseId: courseId,
      courseLastLesson: updatedCourseLast,
    };

    this.saveProgress(updated);
    return updated;
  },

  getPrimaryCourse(progress?: UserProgress): OfficialCourseId {
    const p = progress || this.loadProgress();
    return getPrimaryCourseId(p);
  },

  setPrimaryCourse(targetCourseId: OfficialCourseId, uid?: string): { success: boolean; progress: UserProgress; message: string } {
    const current = this.loadProgress(uid);
    const result = enrollPrimaryCourse(current, targetCourseId);
    if (result.success) {
      this.saveProgress(result.progress, uid);
    }
    return result;
  },

  isCourseUnlocked(courseId: OfficialCourseId, progress?: UserProgress): boolean {
    const p = progress || this.loadProgress();
    return isCourseUnlocked(courseId, p);
  },

  canAccessCourse(courseId: OfficialCourseId, progress?: UserProgress): { allowed: boolean; reason?: string; progressDetail: CourseProgressDetail } {
    const p = progress || this.loadProgress();
    return canAccessCourse(courseId, p);
  },

  getCourseProgress(courseId: OfficialCourseId, progress?: UserProgress): CourseProgressDetail {
    const p = progress || this.loadProgress();
    return calculateCourseProgress(courseId, p);
  },

  getCatalogCoursesStatus(progress?: UserProgress): Record<OfficialCourseId, CatalogCourseStatus> {
    const p = progress || this.loadProgress();
    return getCatalogCoursesStatus(p);
  },

  saveProgress(progress: UserProgress, uid?: string): StorageSaveResult {
    const targetKey = getProgressKey(uid);
    try {
      localStorage.setItem(targetKey, JSON.stringify(progress));

      // Sincronização assíncrona com Cloud Firestore em background para usuários autenticados
      const targetUid = uid !== undefined ? uid : activeUserId;
      if (targetUid) {
        syncProgressToCloud(targetUid, progress).catch((err) => {
          console.warn('Sync em segundo plano falhou (offline):', err);
        });
      }

      return { success: true };
    } catch (err: any) {
      console.warn('Failed to save progress to localStorage', err);
      const isQuota =
        err?.name === 'QuotaExceededError' ||
        err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err?.code === 22 ||
        err?.code === 1014;
      return {
        success: false,
        isQuotaExceeded: isQuota,
        error: isQuota
          ? 'O limite de armazenamento local (quota) do navegador foi atingido. Libere espaço ou faça um backup.'
          : (err?.message || 'Erro ao gravar dados no armazenamento local.'),
      };
    }
  },

  loadMetronome(uid?: string): MetronomeConfig {
    try {
      const data = localStorage.getItem(getMetronomeKey(uid));
      if (!data) return INITIAL_METRONOME;
      return { ...INITIAL_METRONOME, ...JSON.parse(data) };
    } catch {
      return INITIAL_METRONOME;
    }
  },

  saveMetronome(config: MetronomeConfig, uid?: string): StorageSaveResult {
    try {
      localStorage.setItem(getMetronomeKey(uid), JSON.stringify(config));
      return { success: true };
    } catch (err: any) {
      console.warn('Failed to save metronome config to localStorage', err);
      const isQuota =
        err?.name === 'QuotaExceededError' ||
        err?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err?.code === 22;
      return {
        success: false,
        isQuotaExceeded: isQuota,
        error: isQuota
          ? 'Limite de armazenamento atingido ao salvar configurações do metrônomo.'
          : (err?.message || 'Erro ao gravar configurações do metrônomo.'),
      };
    }
  },

  exportBackup(): { success: boolean; filename: string; payload: unknown; error?: string } {
    try {
      const progress = this.loadProgress();
      const metronome = this.loadMetronome();
      const localDate = getLocalDateString();
      const filename = `guitar-academy-backup-${localDate}.json`;
      const payload = {
        exportDate: new Date().toISOString(), // Timestamp real exato em UTC
        localDate, // Data de calendário local
        app: 'Guitar Academy V1.0',
        progress,
        metronome,
      };

      if (typeof window !== 'undefined' && typeof document !== 'undefined' && typeof Blob !== 'undefined') {
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }

      return {
        success: true,
        filename,
        payload,
      };
    } catch (err: any) {
      console.error('Falha ao exportar backup', err);
      return {
        success: false,
        filename: '',
        payload: null,
        error: err?.message || 'Falha ao gerar arquivo de backup.',
      };
    }
  },

  importBackup(jsonString: string): ImportBackupResult {
    try {
      if (!jsonString || typeof jsonString !== 'string' || !jsonString.trim()) {
        return {
          success: false,
          error: 'O arquivo de backup está vazio ou é inválido.',
        };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonString);
      } catch (jsonErr: any) {
        return {
          success: false,
          error: `Formato JSON inválido: ${jsonErr?.message || 'erro de sintaxe no arquivo'}.`,
        };
      }

      const validation = validateBackupData(parsed);
      if (!validation.isValid || !validation.progress) {
        return {
          success: false,
          error: validation.error || 'A estrutura do arquivo não é compatível com o Guitar Academy.',
        };
      }

      // Salva apenas após validação 100% aprovada
      const saveResult = this.saveProgress(validation.progress);
      if (!saveResult.success) {
        return {
          success: false,
          error: saveResult.error || 'Falha ao gravar o progresso importado no armazenamento local.',
        };
      }

      if (validation.metronome) {
        const metronomeResult = this.saveMetronome(validation.metronome);
        if (!metronomeResult.success) {
          console.warn('Configuração de metrônomo não pôde ser salva:', metronomeResult.error);
        }
      }

      const lessonCount = validation.progress.completedLessons?.length || 0;
      return {
        success: true,
        message: `Backup restaurado com sucesso! (${lessonCount} aulas concluídas recuperadas).`,
      };
    } catch (err: any) {
      console.error('Failed to import backup', err);
      return {
        success: false,
        error: `Falha crítica na importação: ${err?.message || 'erro desconhecido'}.`,
      };
    }
  },

  getRecentSearches(uid?: string): string[] {
    try {
      const data = localStorage.getItem(getSearchKey(uid));
      if (!data) return [];
      const parsed = JSON.parse(data);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  addRecentSearch(term: string, uid?: string): string[] {
    const cleanTerm = term.trim();
    if (!cleanTerm) return this.getRecentSearches(uid);
    try {
      const current = this.getRecentSearches(uid);
      const updated = [cleanTerm, ...current.filter((t) => t.toLowerCase() !== cleanTerm.toLowerCase())].slice(0, 8);
      localStorage.setItem(getSearchKey(uid), JSON.stringify(updated));
      return updated;
    } catch {
      return [cleanTerm];
    }
  },

  removeRecentSearch(term: string, uid?: string): string[] {
    try {
      const current = this.getRecentSearches(uid);
      const updated = current.filter((t) => t.toLowerCase() !== term.toLowerCase());
      localStorage.setItem(getSearchKey(uid), JSON.stringify(updated));
      return updated;
    } catch {
      return [];
    }
  },

  clearRecentSearches(uid?: string): void {
    try {
      localStorage.removeItem(getSearchKey(uid));
    } catch {
      // ignore
    }
  },

  resetAll(uid?: string): void {
    localStorage.removeItem(getProgressKey(uid));
    localStorage.removeItem(getMetronomeKey(uid));
    localStorage.removeItem(getSearchKey(uid));
  }
};
