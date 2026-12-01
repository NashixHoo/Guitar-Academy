import React from 'react';
import { BookOpen, Clock, Target, ArrowLeft, Award, Sparkles, CheckCircle2 } from 'lucide-react';

interface AcademicSummaryViewerProps {
  lesson: {
    id: string;
    numero: number;
    titulo: string;
    subtitulo?: string;
    objetivo?: string;
    duracaoMinutos?: number;
    moduleTitle: string;
    moduleNumber: number;
    instrumentId: string;
  };
  onBack: () => void;
}

export const AcademicSummaryViewer: React.FC<AcademicSummaryViewerProps> = ({ lesson, onBack }) => {
  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <button
        type="button"
        onClick={onBack}
        className="px-4 py-2 rounded-xl bg-white dark:bg-[#25252A] hover:bg-[#F5E8EA] dark:hover:bg-[#3A1E24] text-[#7B1E2B] dark:text-[#FF6B81] text-xs font-bold transition border border-[#D9D9D9] dark:border-[#33333E] flex items-center gap-1.5 shadow-xs cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Voltar ao Currículo</span>
      </button>

      <div className="bg-white dark:bg-[#25252A] border border-[#D9D9D9] dark:border-[#33333E] rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
        <div className="space-y-2 border-b border-[#D9D9D9] dark:border-[#33333E] pb-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#7B1E2B] dark:text-[#FF6B81] bg-[#F5E8EA] dark:bg-[#3A1E24] px-3 py-1 rounded-full border border-[#E8D3D6] dark:border-[#4D2830]">
              {lesson.instrumentId.toUpperCase()} • Módulo {lesson.moduleNumber}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-[#666672] dark:text-[#B8B3C0] font-mono-code">
              <Clock className="w-3.5 h-3.5" />
              <span>{lesson.duracaoMinutos || 25} min</span>
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-[#25252A] dark:text-[#F8F7F4] mt-2">
            Aula {lesson.numero}: {lesson.titulo}
          </h1>
          <p className="text-sm font-medium text-[#666672] dark:text-[#B8B3C0]">
            {lesson.subtitulo}
          </p>
        </div>

        <div className="space-y-4">
          <div className="bg-[#F8F7F4] dark:bg-[#1A1A20] p-4 sm:p-5 rounded-2xl border border-[#D9D9D9] dark:border-[#33333E] space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#7B1E2B] dark:text-[#FF6B81] uppercase tracking-wider">
              <Target className="w-4 h-4" />
              <span>Objetivo Acadêmico da Aula</span>
            </div>
            <p className="text-xs sm:text-sm text-[#25252A] dark:text-[#E0DDE5] leading-relaxed font-medium">
              {lesson.objetivo || 'Desenvolvimento das competências técnicas e teóricas previstas para esta etapa do conservatório.'}
            </p>
          </div>

          <div className="bg-emerald-50/50 dark:bg-emerald-950/20 p-4 sm:p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
              <Award className="w-4 h-4" />
              <span>Módulo: {lesson.moduleTitle}</span>
            </div>
            <p className="text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
              Registro acadêmico oficial do Conservatório Guitar Academy. Acompanhe a rotina de prática para consolidar o domínio desta lição.
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-[#D9D9D9] dark:border-[#33333E] flex justify-end">
          <button
            type="button"
            onClick={onBack}
            className="px-6 py-3 rounded-xl bg-[#7B1E2B] hover:bg-[#B52A3A] text-white font-bold text-xs shadow-xs transition cursor-pointer"
          >
            Concluir / Voltar
          </button>
        </div>
      </div>
    </div>
  );
};
