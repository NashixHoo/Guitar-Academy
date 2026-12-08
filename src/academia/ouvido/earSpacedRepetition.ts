import {
  EarTrainingLevel,
  EarTrainingModuleId,
  EarTrainingSpacedItem,
} from '../../types';

function addDaysIso(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, (d || 1) + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Calcula a próxima etapa Leitner / SM-2 simplificada de revisão espaçada para um item auditivo.
 * Mantido isolado sem dependências pesadas para não inflar o bundle principal.
 */
export function computeNextSpacedItemState(
  prev: EarTrainingSpacedItem | undefined,
  params: {
    itemKey: string;
    moduleId: EarTrainingModuleId;
    level: EarTrainingLevel;
    label: string;
    isCorrect: boolean;
    todayIso: string;
  }
): EarTrainingSpacedItem {
  const prevAttempts = prev?.attempts || 0;
  const prevCorrect = prev?.correct || 0;
  const prevStreak = prev?.streak || 0;
  const prevEase = prev?.easeFactor || 2.3;
  const prevInterval = prev?.intervalDays || 0;

  let nextStreak: number;
  let nextInterval: number;
  let nextEase: number;

  if (params.isCorrect) {
    nextStreak = prevStreak + 1;
    nextEase = Math.min(2.8, Number((prevEase + 0.1).toFixed(2)));
    if (prevInterval <= 0 || nextStreak === 1) {
      nextInterval = 1;
    } else if (nextStreak === 2) {
      nextInterval = 3;
    } else {
      nextInterval = Math.min(30, Math.round(prevInterval * nextEase));
    }
  } else {
    nextStreak = 0;
    nextEase = Math.max(1.4, Number((prevEase - 0.2).toFixed(2)));
    nextInterval = 1;
  }

  return {
    itemKey: params.itemKey,
    moduleId: params.moduleId,
    level: params.level,
    label: params.label,
    attempts: prevAttempts + 1,
    correct: prevCorrect + (params.isCorrect ? 1 : 0),
    streak: nextStreak,
    intervalDays: nextInterval,
    easeFactor: nextEase,
    lastReviewedDate: params.todayIso,
    nextReviewDate: addDaysIso(params.todayIso, nextInterval),
    lastWasCorrect: params.isCorrect,
  };
}
