import { resolveGuideTonesBetweenChords } from '../../core/melodies/melodyEngine';
import { analyzeProgression } from '../../core/progressions/progressionEngine';
import { MusicInstrumentId, SkillLevelId } from '../../types';
import { getStyleDefinition } from '../../styles/stylesCatalog';

export interface ImprovisationRoadmap {
  key: string;
  instrument: MusicInstrumentId;
  styleName: string;
  level: SkillLevelId;
  measurePlan: {
    measureNumber: number;
    chordSymbol: string;
    romanNumeral: string;
    primaryScale: string;
    secondaryScale: string;
    targetNotes: string[];
    voiceLeadingHint?: string;
    rhythmicIdea: string;
  }[];
}

export function buildImprovisationRoadmap(
  progression: string[],
  key: string,
  instrument: MusicInstrumentId,
  styleId: string,
  level: SkillLevelId
): ImprovisationRoadmap {
  const analysis = analyzeProgression(progression, key);
  const style = getStyleDefinition(styleId);

  const measurePlan = analysis.measures.map((m, idx) => {
    const nextMeasure = analysis.measures[idx + 1];
    const resolution = nextMeasure ? resolveGuideTonesBetweenChords(m.chord, nextMeasure.chord) : null;
    const rhythmicIdea =
      idx === 0
        ? 'Ataque no tempo 1 ou 1-e estabelecendo o motivo rítmico.'
        : idx === analysis.measures.length - 1
        ? 'Desacelere a densidade rítmica para concluir na nota-alvo (3ª ou fundamental).'
        : 'Repita o motivo inicial deslocando para os graus do acorde atual.';

    return {
      measureNumber: m.measureNumber,
      chordSymbol: m.chord.symbol,
      romanNumeral: m.romanNumeral,
      primaryScale: m.compatibleScales[0]?.namePt || 'Escala Maior',
      secondaryScale: m.compatibleScales[1]?.namePt || m.compatibleScales[0]?.namePt || 'Pentatônica',
      targetNotes: m.targetNotes,
      voiceLeadingHint: resolution?.connections[0]?.description,
      rhythmicIdea,
    };
  });

  return {
    key: analysis.key,
    instrument,
    styleName: style?.namePt || styleId,
    level,
    measurePlan,
  };
}
