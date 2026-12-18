import {
  GeneratedMusicalPhrase,
  MusicInstrumentId,
  PhraseStep,
  SkillLevelId,
} from '../../types';
import { analyzeProgression, transposeProgressionSymbols } from '../../core/progressions/progressionEngine';
import { getSemitoneIndex } from '../../core/notes/noteTheory';
import { DRUM_ENGINE_CATALOG } from '../../instruments/bateria/bateriaEngine';
import { BASS_TUNINGS, BassTuningId } from '../../instruments/baixo/baixoEngine';
import { VIOLAO_TUNINGS, ViolaoTuningId } from '../../instruments/violao/violaoEngine';
import { buildStyleProgressionInKey, getStyleDefinition, getStyleProgressionTonality } from '../../styles/stylesCatalog';
import { buildCoherentMusicalPhrase, formatPhraseAsTablature } from '../phrase-builder/phraseBuilder';

export interface SoloGeneratorRequest {
  instrument: MusicInstrumentId;
  key: string;
  progression?: string[];
  styleId: string;
  level: SkillLevelId;
  preferredScaleId?: string;
  region?: 'aberta' | 'media' | 'aguda';
  technique?: PhraseStep['technique'];
  bpm?: number;
  timeSignature?: string;
  transposeSemitones?: number;
  tuningId?: string;
}

export function generateMusicalSoloOrPhrase(req: SoloGeneratorRequest): GeneratedMusicalPhrase {
  const style = getStyleDefinition(req.styleId);
  const rawProgression =
    req.progression && req.progression.length > 0
      ? req.progression
      : buildStyleProgressionInKey(req.styleId, req.key);

  const progression =
    req.transposeSemitones && req.transposeSemitones !== 0
      ? transposeProgressionSymbols(rawProgression, req.transposeSemitones)
      : rawProgression;

  const styleTonality = getStyleProgressionTonality(req.styleId, 0);
  const analysis = analyzeProgression(
    progression,
    req.key,
    styleTonality === 'menor' ? 'menor_natural' : 'maior'
  );
  const bpm = req.bpm ?? Math.round(((style?.typicalBpmRange[0] ?? 90) + (style?.typicalBpmRange[1] ?? 120)) / 2);
  const timeSignature = req.timeSignature || style?.typicalTimeSignatures[0] || '4/4';

  // Drums generates structured rhythmic solo / groove matching style & level
  if (req.instrument === 'bateria') {
    const drumMatch =
      DRUM_ENGINE_CATALOG.find((d) => d.styleId === req.styleId) ||
      DRUM_ENGINE_CATALOG.find((d) => d.category === 'solo') ||
      DRUM_ENGINE_CATALOG[0];

    return {
      id: `solo-drums-${req.styleId}-${Date.now()}`,
      title: `Solo / Fraseado de Bateria — ${drumMatch.title}`,
      instrument: 'bateria',
      key: analysis.key,
      styleId: req.styleId,
      level: req.level,
      timeSignature: drumMatch.timeSignature,
      bpm,
      progression,
      measureAnalysis: analysis.measures.map((m) => ({
        measureNumber: m.measureNumber,
        chordSymbol: m.chord.symbol,
        romanNumeral: m.romanNumeral,
        recommendedScaleId: m.compatibleScales[0]?.id || 'major',
        recommendedScaleName: 'Pulso e Orquestração Rítmica',
        targetNotes: m.targetNotes,
      })),
      sections: {
        antecedent: [],
        development: [],
        resolution: [],
      },
      steps: [],
      notationSummary: `${drumMatch.description} (Subdivisão: ${drumMatch.subdivision}, Compasso: ${drumMatch.timeSignature}).`,
      drumCompanion: drumMatch,
    };
  }

  const tuningStrings =
    req.instrument === 'baixo'
      ? (BASS_TUNINGS[(req.tuningId as BassTuningId) || 'standard-4'] || BASS_TUNINGS['standard-4']).strings
      : req.instrument === 'violao'
      ? (VIOLAO_TUNINGS[(req.tuningId as ViolaoTuningId) || 'standard'] || VIOLAO_TUNINGS.standard).strings
      : req.tuningId === 'drop-d'
      ? ['D2', 'A2', 'D3', 'G3', 'B3', 'E4']
      : ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];

  const measureAnalysis = analysis.measures.map((m) => {
    const chosenScale =
      (req.preferredScaleId &&
        m.compatibleScales.find((s) => s.id === req.preferredScaleId)) ||
      m.compatibleScales[0];
    return {
      measureNumber: m.measureNumber,
      chordSymbol: m.chord.symbol,
      romanNumeral: m.romanNumeral,
      recommendedScaleId: chosenScale?.id || 'major',
      recommendedScaleName: chosenScale?.namePt || 'Escala Maior',
      targetNotes: m.targetNotes,
    };
  });

  const antecedent: PhraseStep[] = [];
  const development: PhraseStep[] = [];
  const resolution: PhraseStep[] = [];

  // Build chord-aware phrases measure by measure
  measureAnalysis.forEach((mInfo, idx) => {
    const role: 'antecedent' | 'development' | 'resolution' =
      idx === 0
        ? 'antecedent'
        : idx === measureAnalysis.length - 1
        ? 'resolution'
        : 'development';

    const measureSteps = buildCoherentMusicalPhrase({
      instrument: req.instrument as Exclude<MusicInstrumentId, 'bateria'>,
      chordRoot: analysis.measures[idx].chord.root,
      scaleId: mInfo.recommendedScaleId,
      targetNotes: mInfo.targetNotes,
      level: req.level,
      region: req.region || 'media',
      technique: req.technique || (req.instrument === 'guitarra' ? 'vibrato' : 'normal'),
      tuningStringsWithOctave: tuningStrings,
      beatOffset: idx * 4,
      role,
    });

    if (role === 'antecedent') antecedent.push(...measureSteps);
    else if (role === 'resolution') resolution.push(...measureSteps);
    else development.push(...measureSteps);
  });

  const allSteps = [...antecedent, ...development, ...resolution];
  const tablatureText =
    req.instrument === 'teclado' ? undefined : formatPhraseAsTablature(allSteps, tuningStrings);

  const notationSummary = allSteps
    .map((s) => `${s.note}${s.octave}(${s.degreeFromChord})`)
    .join(' → ');

  // Verify last note lands cleanly on target chord tone of final measure
  const finalMeasureTargets = measureAnalysis[measureAnalysis.length - 1]?.targetNotes || [];
  const lastStep = allSteps[allSteps.length - 1];
  if (lastStep && finalMeasureTargets.length > 0) {
    const landsOnTarget = finalMeasureTargets.some((t) => getSemitoneIndex(t) === getSemitoneIndex(lastStep.note));
    lastStep.isChordTarget = landsOnTarget;
  }

  return {
    id: `solo-${req.instrument}-${analysis.key}-${req.styleId}-${Date.now()}`,
    title: `Fraseado & Solo (${style?.namePt || req.styleId}) em ${analysis.key}`,
    instrument: req.instrument,
    key: analysis.key,
    styleId: req.styleId,
    level: req.level,
    timeSignature,
    bpm,
    progression,
    measureAnalysis,
    sections: {
      antecedent,
      development,
      resolution,
    },
    steps: allSteps,
    tablatureText,
    notationSummary,
  };
}
