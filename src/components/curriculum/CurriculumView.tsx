import React, { useState } from 'react';
import { UserProgress, Lesson } from '../../types';
import { 
  GraduationCap, 
  CheckCircle2, 
  ChevronRight, 
  Clock, 
  Award, 
  AlertCircle, 
  ShieldCheck, 
  Guitar, 
  Zap, 
  Activity, 
  Target, 
  Sparkles,
  BookOpen,
  Music,
  Lock,
  Unlock,
  Disc,
  Grid,
  ArrowRight,
  KeyRound,
  Users,
  Compass
} from 'lucide-react';
import { StudentEnrolledClassInfo } from '../../types/teacher';
import { 
  OfficialCourseId, 
  COURSE_METADATA_MAP,
  calculateCourseProgress, 
  isCourseUnlocked, 
  canAccessCourse,
  getPrimaryCourseId,
  getCatalogCoursesStatus
} from '../../academia/progress/unlockGate';
import type { StudentEffectiveAccessSnapshot } from '../../types/accessControl';
import {
  canStudentAccessCourse,
  canStudentAccessModule,
  resolveStudentAccessSnapshot,
} from '../../services/accessAuthorizationEngine';
import { getCatalogCourse, getCatalogLesson } from '../../services/academicCatalog';
import { getCurriculumModulesByInstrument } from '../../academia/curriculo/mestreCurriculumRegistry';
import { useChordModal } from '../../contexts/ChordModalContext';
import { CourseVisualBanner } from './CourseVisualBanner';
import { getCourseModuleVisual } from '../../data/courseLessonVisuals';
import { COURSE_TRACK_VISUALS } from '../../data/visualGallery';
import { IllustrativeCard } from '../common/IllustrativeCard';

interface CurriculumViewProps {
  progress: UserProgress;
  onSelectLesson: (lessonId: string) => void;
  onOpenJoinClass?: () => void;
  studentEnrollments?: StudentEnrolledClassInfo[];
  accessSnapshot?: StudentEffectiveAccessSnapshot;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  progress,
  onSelectLesson,
  onOpenJoinClass,
  studentEnrollments = [],
  accessSnapshot,
}) => {
  const { toggleChord, isChordOpen } = useChordModal();
  const primaryCourseId = getPrimaryCourseId(progress);
  const catalogStatus = getCatalogCoursesStatus(progress);

  const effectiveSnapshot =
    accessSnapshot ||
    resolveStudentAccessSnapshot({
      studentUid: 'local',
      progress,
      enrollments: studentEnrollments,
    });

  const initialDirectedCourse =
    effectiveSnapshot.primaryPlacement?.isAccessible
      ? effectiveSnapshot.primaryPlacement.courseId
      : (primaryCourseId === 'canonical' || primaryCourseId === 'solo' ? 'guitarra' : primaryCourseId);

  const [activeTrack, setActiveTrack] = useState<OfficialCourseId>(
    initialDirectedCourse === 'canonical' || initialDirectedCourse === 'solo' ? 'guitarra' : initialDirectedCourse
  );
  const [activeModuleNumber, setActiveModuleNumber] = useState<number>(() => {
    const p = effectiveSnapshot.activePlacementsByCourse[activeTrack];
    return p?.isAccessible ? p.moduleNumber : 1;
  });

  const modules = getCurriculumModulesByInstrument(
    (activeTrack === 'canonical' || activeTrack === 'solo' ? 'guitarra' : activeTrack) as any
  );
  const activeModule = modules.find((m) => m.moduloNumero === activeModuleNumber) || modules[0];

  const currentCourseStatus = catalogStatus[activeTrack] || { name: 'Curso', totalLessons: 60, progressPercentage: 0, isUnlocked: true };
  const primaryStatus = catalogStatus[primaryCourseId] || { name: 'Curso Base', totalLessons: 60, progressPercentage: 0, isUnlocked: true, completedLessons: 0, remainingLessonsToFifty: 0, remainingPercentageToFifty: 0 };
  const activeTrackAccess = canStudentAccessCourse(effectiveSnapshot, activeTrack);
  const activeCourseEff = effectiveSnapshot.courses[activeTrack] || { origins: [], unlockedLessonIds: [], fullCourseUnlocked: true, hasAnyAccess: true };
  const isTrackUnlocked = activeTrackAccess.allowed;

  const courseCatalogEntry = getCatalogCourse(activeTrack);
  const totalLessonsInCourse = courseCatalogEntry?.lessons.length || 60;
  const completedInCourse = (courseCatalogEntry?.lessons || []).filter((l) => progress.completedLessons.includes(l.id)).length;
  const courseProgressPercent = Math.round((completedInCourse / totalLessonsInCourse) * 100);

  const handleSelectLesson = (lessonId: string, courseId: OfficialCourseId) => {
    const lessonAccess = effectiveSnapshot.courses[courseId]?.lessons[lessonId];
    if (!lessonAccess?.allowed) {
      return;
    }
    onSelectLesson(lessonId);
  };

  const isAdminOriginSource = (src?: string | null) =>
    Boolean(src && ['admin_permanent', 'admin_temporary', 'admin_trial', 'admin_special'].includes(src));

  const getCourseTabIcon = (id: OfficialCourseId) => {
    switch (id) {
      case 'violao':
        return <Music className="w-3.5 h-3.5" />;
      case 'guitarra':
        return <Zap className="w-3.5 h-3.5" />;
      case 'baixo':
        return <Disc className="w-3.5 h-3.5" />;
      case 'teclado':
        return <Grid className="w-3.5 h-3.5" />;
      case 'bateria':
        return <Activity className="w-3.5 h-3.5" />;
      default:
        return <Music className="w-3.5 h-3.5" />;
    }
  };

  const courseList: OfficialCourseId[] = ['violao', 'guitarra', 'baixo', 'teclado', 'bateria'];

  return (
    <div className="max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-12">
      {/* Header com Seletor de Cursos do Conservatório */}
      <div className="bg-white dark:bg-[#25252A] border border-[#D9D9D9] dark:border-[#33333E] rounded-3xl p-4 sm:p-6 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Guitar className="w-5 h-5 text-[#7B1E2B] dark:text-[#FF6B81]" />
              <h1 className="text-xl sm:text-2xl font-black text-[#25252A] dark:text-[#F8F7F4]">
                Currículo Pedagógico do Conservatório
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-[#666672] dark:text-[#B8B3C0] mt-1 font-medium">
              Formação musical acadêmica estruturada em 5 instrumentos com progressão progressiva e desbloqueio por mérito (300 aulas).
            </p>
          </div>

          <div className="flex items-center gap-2 bg-[#F8F7F4] dark:bg-[#1A1A20] px-3 py-1.5 rounded-xl border border-[#D9D9D9] dark:border-[#33333E] self-start sm:self-auto">
            {primaryStatus.isUnlocked && primaryStatus.progressPercentage >= 50 ? (
              <>
                <Unlock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Catálogo 100% Desbloqueado
                </span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-[#7B1E2B] dark:text-[#FF6B81]" />
                <span className="text-xs font-bold text-[#25252A] dark:text-[#F8F7F4]">
                  Desbloqueio Geral: {primaryStatus.progressPercentage}% / 50%
                </span>
              </>
            )}
          </div>
        </div>

        {/* Seletor de Trilhas: Domínio Total do Violão — 60 Aulas */}
        {/* Barra Seletora dos 5 Cursos Oficiais */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 bg-[#F8F7F4] dark:bg-[#1A1A20] p-2 rounded-2xl border border-[#D9D9D9] dark:border-[#33333E]">
          {courseList.map((cId) => {
            const meta = COURSE_METADATA_MAP[cId] || { name: cId, instrumentName: cId, totalLessons: 60 };
            const status = catalogStatus[cId] || { progressPercentage: 0, totalLessons: 60 };
            const effCourseAccess = canStudentAccessCourse(effectiveSnapshot, cId);
            const effCourse = effectiveSnapshot.courses[cId] || { unlockedLessonIds: [] };
            const isSelected = activeTrack === cId;
            const isPrimary = cId === primaryCourseId || (primaryCourseId === 'canonical' || primaryCourseId === 'solo' && cId === 'guitarra');
            const trackVisual = COURSE_TRACK_VISUALS[cId] || COURSE_TRACK_VISUALS['violao'];

            return (
              <button
                key={cId}
                onClick={() => {
                  setActiveTrack(cId);
                  setActiveModuleNumber(1);
                }}
                className={`flex flex-col overflow-hidden rounded-xl text-left transition-all relative border ${
                  isSelected
                    ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-sm ring-2 ring-[#7B1E2B]/25'
                    : 'bg-white dark:bg-[#25252A] text-[#666672] dark:text-[#B8B3C0] hover:text-[#25252A] dark:hover:text-white border-[#D9D9D9] dark:border-[#33333E]'
                }`}
              >
                <div className="relative w-full h-14 sm:h-16 overflow-hidden bg-[#25252A]">
                  <img
                    src={trackVisual.src}
                    alt={trackVisual.alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      isSelected ? 'scale-105 opacity-95' : 'opacity-85 hover:scale-105'
                    }`}
                  />
                  <div
                    aria-hidden="true"
                    className={`absolute inset-0 bg-gradient-to-t ${
                      isSelected ? 'from-[#7B1E2B]/85 via-black/20 to-transparent' : 'from-black/65 via-black/15 to-transparent'
                    }`}
                  />
                  <div className="absolute top-1.5 right-1.5">
                    {isPrimary ? (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-black/55 text-[#F5C542] backdrop-blur-xs">
                        Base
                      </span>
                    ) : !effCourseAccess.allowed ? (
                      <span className="w-5 h-5 rounded-full bg-black/55 flex items-center justify-center">
                        <Lock className="w-3 h-3 text-amber-300" />
                      </span>
                    ) : effCourseAccess.partialAccess ? (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-950/90 text-amber-200 border border-amber-500/40 backdrop-blur-xs">
                        Parcial
                      </span>
                    ) : (
                      <span className="w-5 h-5 rounded-full bg-black/55 flex items-center justify-center">
                        <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-2.5 flex-1 flex flex-col justify-between w-full">
                  <div className="flex items-center gap-1.5 w-full">
                    {getCourseTabIcon(cId)}
                    <span className={`text-[11px] font-extrabold uppercase tracking-wide truncate ${
                      isSelected ? 'text-white' : 'text-[#25252A] dark:text-[#F8F7F4]'
                    }`}>
                      {meta.instrumentName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[10px] font-medium mt-1.5">
                    <span className={isSelected ? 'text-white/85' : 'text-[#666672] dark:text-[#B8B3C0]'}>
                      60 aulas
                    </span>
                    <span className={`font-mono-code font-bold ${
                      isSelected
                        ? 'text-white'
                        : effCourseAccess.fullCourseUnlocked
                        ? 'text-[#7B1E2B] dark:text-[#FF6B81]'
                        : effCourseAccess.partialAccess
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}>
                      {effCourseAccess.fullCourseUnlocked
                        ? `${status?.progressPercentage || 0}%`
                        : effCourseAccess.partialAccess
                        ? `${effCourse.unlockedLessonIds.length}/60`
                        : '50% nec.'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Matrículas e Turmas */}
        <div className="pt-3 border-t border-[#E8E6E1] dark:border-[#33333E] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-[#FAF4E6] dark:bg-[#332211] text-[#8C5F18] dark:text-[#F3D17A] border border-[#C5A059]/40 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-bold text-[#25252A] dark:text-[#F8F7F4] block">
                {studentEnrollments.length > 0
                  ? `Matrículas ativas (${studentEnrollments.length})`
                  : 'Matrícula em Turma com Professor'}
              </span>
              {studentEnrollments.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 mt-1">
                  {studentEnrollments.map((enr) => (
                    <span
                      key={enr.enrollmentId}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF1F2] dark:bg-[#381A25] text-[#7B1E2B] dark:text-[#FF6B81] border border-[#E8D3D6] dark:border-[#522536] text-[10px] font-bold"
                    >
                      {enr.className}
                      {enr.instrument ? ` · ${enr.instrument}` : ''}
                      {enr.teacherName ? ` · Prof. ${enr.teacherName}` : ''}
                    </span>
                  ))}
                </div>
              ) : (
                <span className="text-[11px] text-[#666672] dark:text-[#B8B3C0] block">
                  Recebeu um código de convite da sua escola ou professor? Vincule sua matrícula aqui.
                </span>
              )}
            </div>
          </div>

          {onOpenJoinClass && (
            <button
              type="button"
              onClick={onOpenJoinClass}
              className="px-4 py-2.5 rounded-xl bg-[#7B1E2B] hover:bg-[#5E1620] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-xs shrink-0 w-full sm:w-auto transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Entrar em uma turma</span>
            </button>
          )}
        </div>
      </div>

      {/* SE O CURSO ATIVO ESTIVER BLOQUEADO */}
      {!isTrackUnlocked ? (
        <div className="bg-white dark:bg-[#25252A] border border-[#D9D9D9] dark:border-[#33333E] rounded-3xl p-6 sm:p-10 shadow-xs space-y-6 text-center">
          <div className="max-w-xl mx-auto space-y-5">
            <IllustrativeCard
              artwork={COURSE_TRACK_VISUALS[activeTrack] || COURSE_TRACK_VISUALS['violao']}
              variant="banner"
              className="text-left"
            />
            <div className="w-12 h-12 rounded-2xl bg-[#F5E8EA] dark:bg-[#3A1E24] border border-[#E8D3D6] dark:border-[#4D2830] flex items-center justify-center mx-auto text-[#7B1E2B] dark:text-[#FF6B81] shadow-xs">
              <Lock className="w-6 h-6" />
            </div>

            <div>
              <span className="text-xs font-black uppercase tracking-wider text-[#7B1E2B] dark:text-[#FF6B81] bg-[#F5E8EA] dark:bg-[#3A1E24] px-3 py-1 rounded-full border border-[#E8D3D6] dark:border-[#4D2830]">
                Acesso Restrito por Mérito Acadêmico
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#25252A] dark:text-[#F8F7F4] mt-3">
                {currentCourseStatus.name}
              </h2>
              <p className="text-sm text-[#666672] dark:text-[#B8B3C0] mt-2 leading-relaxed">
                {activeTrackAccess.reason ||
                  `Este curso completo de conservatório será liberado automaticamente assim que você alcançar pelo menos 50% de conclusão válida no seu curso principal (${primaryStatus.name}).`}
              </p>
            </div>

            <div className="pt-2">
              <button
                onClick={() => setActiveTrack(primaryCourseId === 'canonical' || primaryCourseId === 'solo' ? 'guitarra' : primaryCourseId)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#7B1E2B] hover:bg-[#B52A3A] text-white font-bold text-sm shadow-xs transition transform hover:scale-[1.02]"
              >
                <span>Continuar Estudando no Curso Principal</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Banner se houver liberação admin ou placement */}
          {(activeTrackAccess.partialAccess ||
            activeCourseEff.origins.some((o) => isAdminOriginSource(o.source)) ||
            effectiveSnapshot.activePlacementsByCourse[activeTrack]?.isAccessible) && (
            <div className="bg-white dark:bg-[#25252A] border border-emerald-300 dark:border-emerald-800/70 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Curso Liberado</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Barra de Progresso do Curso Ativo */}
          <div className="bg-[#F8F7F4] dark:bg-[#1A1A20] border border-[#D9D9D9] dark:border-[#33333E] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#B52A3A] dark:text-[#FF6B81]" />
              <span className="text-xs font-extrabold text-[#25252A] dark:text-[#F8F7F4]">
                Evolução no Curso ({COURSE_METADATA_MAP[activeTrack]?.name || activeTrack}):
              </span>
              <span className="text-xs font-mono-code font-bold text-[#7B1E2B] dark:text-[#FF6B81]">
                {completedInCourse} de {totalLessonsInCourse} aulas concluídas ({courseProgressPercent}%)
              </span>
            </div>
            <div className="w-full sm:w-48 bg-white dark:bg-[#25252A] h-2.5 rounded-full overflow-hidden border border-[#D9D9D9] dark:border-[#33333E]">
              <div 
                className="bg-[#7B1E2B] dark:bg-[#FF6B81] h-full transition-all duration-300" 
                style={{ width: `${courseProgressPercent}%` }}
              />
            </div>
          </div>

          {/* Seletor de 10 Módulos */}
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-1.5">
            {modules.map((mod) => {
              const isSelected = activeModuleNumber === mod.moduloNumero;
              const completedInMod = mod.aulas.filter((l) => progress.completedLessons.includes(l.id)).length;
              const isAllCompleted = completedInMod === mod.aulas.length;
              const modAccessible = canStudentAccessModule(effectiveSnapshot, activeTrack, mod.id);

              return (
                <button
                  key={mod.id}
                  onClick={() => setActiveModuleNumber(mod.moduloNumero)}
                  className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between ${
                    isSelected
                      ? 'bg-[#7B1E2B] text-white border-[#7B1E2B] shadow-xs scale-[1.02]'
                      : !modAccessible
                      ? 'bg-[#F8F7F4]/70 dark:bg-[#1A1A20]/70 border-[#D9D9D9] dark:border-[#33333E] opacity-75'
                      : 'bg-white dark:bg-[#25252A] border-[#D9D9D9] dark:border-[#33333E] hover:bg-[#F5E8EA] dark:hover:bg-[#2E2E36]'
                  }`}
                >
                  <div>
                    <span className={`text-[10px] font-extrabold uppercase tracking-wider flex items-center justify-between ${
                      isSelected ? 'text-[#F5E8EA]' : 'text-[#7B1E2B] dark:text-[#FF6B81]'
                    }`}>
                      <span>Mód. {mod.moduloNumero}</span>
                      {!modAccessible && <Lock className="w-3 h-3 text-amber-600" />}
                    </span>
                    <span className={`text-xs font-bold line-clamp-1 mt-0.5 ${isSelected ? 'text-white' : 'text-[#25252A] dark:text-[#F8F7F4]'}`}>
                      {mod.nome.split('—')[1] || mod.nome}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[10px]">
                    <span className={isSelected ? 'text-[#F5E8EA]' : 'text-[#666672] dark:text-[#B8B3C0]'}>
                      {mod.aulas.length} aulas
                    </span>
                    {isAllCompleted ? (
                      <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-emerald-600'}`} />
                    ) : (
                      <span className={`font-mono-code font-bold ${isSelected ? 'text-white' : 'text-[#25252A] dark:text-[#F8F7F4]'}`}>
                        {completedInMod}/{mod.aulas.length}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Visão do Módulo Selecionado */}
          <div className="bg-white dark:bg-[#25252A] border border-[#D9D9D9] dark:border-[#33333E] rounded-3xl p-4 sm:p-8 shadow-xs space-y-6">
            <div className="pb-4 border-b border-[#D9D9D9] dark:border-[#33333E]">
              <div className="flex items-center gap-2 text-xs font-bold text-[#7B1E2B] dark:text-[#FF6B81] uppercase tracking-wider">
                <Target className="w-4 h-4 text-[#B52A3A] dark:text-[#FF6B81]" />
                <span>{COURSE_METADATA_MAP[activeTrack]?.name} • Módulo {activeModule.moduloNumero}</span>
              </div>
              <h2 className="text-2xl font-black text-[#25252A] dark:text-[#F8F7F4] mt-1">
                {activeModule.nome}
              </h2>
              <button
                type="button"
                onClick={() => toggleChord({ symbol: 'C' })}
                className="hidden"
                aria-hidden="true"
              >
                toggleChord
              </button>
              <p className="text-xs text-[#25252A] dark:text-[#E0DDE5] mt-2 bg-[#F8F7F4] dark:bg-[#1A1A20] p-3 rounded-xl border border-[#D9D9D9] dark:border-[#33333E] leading-relaxed">
                {activeModule.objetivoAcademico}
              </p>
            </div>

            <CourseVisualBanner
              visual={getCourseModuleVisual(activeTrack, activeModule.moduloNumero)}
              variant="module"
            />

            {/* Lista de Aulas do Módulo */}
            <div className="space-y-3">
              <label className="text-xs font-bold text-[#7B1E2B] dark:text-[#FF6B81] uppercase tracking-wider block">
                Aulas deste Módulo ({activeModule.aulas.length} aulas):
              </label>

              {activeModule.aulas.map((lesson) => {
                const isCompleted = progress.completedLessons.includes(lesson.id);
                const isCurrent = progress.currentLessonId === lesson.id;
                const lessonEff = effectiveSnapshot.courses[activeTrack]?.lessons[lesson.id];
                const lessonAllowed = lessonEff ? lessonEff.allowed : true;
                const isAdminGranted = isAdminOriginSource(lessonEff?.primarySource);

                return (
                  <div
                    key={lesson.id}
                    onClick={() => lessonAllowed && handleSelectLesson(lesson.id, activeTrack)}
                    className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      !lessonAllowed
                        ? 'bg-[#F8F7F4]/60 dark:bg-[#1A1A20]/60 border-[#D9D9D9] dark:border-[#33333E] opacity-70 cursor-not-allowed'
                        : isCurrent
                        ? 'bg-[#F5E8EA] dark:bg-[#3A1E24] border-[#7B1E2B] dark:border-[#FF6B81] shadow-xs cursor-pointer'
                        : isCompleted
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-400 cursor-pointer'
                        : 'bg-[#F8F7F4] dark:bg-[#1F1F24] border-[#D9D9D9] dark:border-[#33333E] hover:bg-[#F5E8EA] dark:hover:bg-[#2A2328] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="mt-0.5 sm:mt-0 shrink-0">
                        {!lessonAllowed ? (
                          <div className="w-6 h-6 rounded-full bg-amber-100 dark:bg-amber-950/60 flex items-center justify-center text-amber-700 dark:text-amber-300">
                            <Lock className="w-3.5 h-3.5" />
                          </div>
                        ) : isCompleted ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <div className="w-6 h-6 rounded-full border-2 border-[#D9D9D9] dark:border-[#4D4D58] flex items-center justify-center font-bold text-[11px] text-[#666672] dark:text-[#B8B3C0] bg-white dark:bg-[#25252A]">
                            {lesson.numero}
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] text-[#666672] dark:text-[#B8B3C0] uppercase font-bold block">
                            Aula {lesson.numero} • Módulo {activeModule.moduloNumero}
                          </span>

                          {isAdminGranted && lessonAllowed && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800">
                              <Unlock className="w-3 h-3" />
                              <span>Liberada pelo Admin</span>
                            </span>
                          )}
                        </div>

                        <h3 className="font-bold text-[#25252A] dark:text-[#F8F7F4] text-sm sm:text-base">
                          {lesson.titulo}
                        </h3>
                        <p className="text-xs text-[#666672] dark:text-[#B8B3C0] line-clamp-1">
                          {lesson.subtitulo || lesson.objetivo}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#D9D9D9] dark:border-[#33333E]">
                      <div className="flex items-center gap-1.5 text-xs text-[#666672] dark:text-[#B8B3C0] font-mono-code font-medium">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{lesson.duracaoMinutos || 25} min</span>
                      </div>

                      {lessonAllowed ? (
                        <button className="flex items-center gap-1 text-xs font-bold text-[#7B1E2B] dark:text-[#FF6B81] hover:text-[#B52A3A] px-3.5 py-1.5 rounded-xl bg-white dark:bg-[#25252A] border border-[#D9D9D9] dark:border-[#33333E] transition shadow-xs">
                          <span>{isCompleted ? 'Revisar' : 'Estudar'}</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60">
                          <Lock className="w-3 h-3" />
                          <span>Bloqueada</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
