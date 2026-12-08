import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSpacedReviewQueue,
  evaluateGuitarChordMastery,
  generateChordFormationDrills,
  generateChordTransitionSequences,
  generateMemorizationDrills,
  generateNeckMasteryDrills,
  generateRhythmPrograms,
  getCanonicalPositionById,
  getDefaultPracticePosition,
} from '../academia/biblioteca/instruments/guitarra/guitarPracticeEngine';
import {
  getGuitarCatalog,
  getPositionsForGuitarChord,
  GUITAR_CHORDS_LIBRARY,
  searchGuitarChords,
  TWELVE_GUITAR_ROOTS,
} from '../academia/biblioteca/instruments/guitarra/guitarLibrary';
import { validateGuitarChordPosition } from '../academia/biblioteca/instruments/guitarra/guitarChordEngine';
import { VIOLAO_CHORDS_LIBRARY } from '../academia/biblioteca/instruments/violao/violaoLibrary';
import { BASS_CHORDS_LIBRARY } from '../academia/biblioteca/instruments/baixo/bassLibrary';
import { KEYBOARD_CHORDS_LIBRARY } from '../academia/biblioteca/instruments/teclado/keyboardLibrary';
import { DRUMS_RHYTHMS_LIBRARY } from '../academia/biblioteca/instruments/bateria/drumsLibrary';
import { ChordEngine } from '../chords/chord-engine';
import {
  INITIAL_PROGRESS,
  mergeProgressStates,
  storageService,
  validateBackupData,
} from '../services/storageService';
import { calculateCourseProgress } from '../academia/progress/unlockGate';

// Mock minimal localStorage for deterministic persistence tests in Node
const memStorage = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => memStorage.get(k) ?? null,
    setItem: (k: string, v: string) => memStorage.set(k, v),
    removeItem: (k: string) => memStorage.delete(k),
    clear: () => memStorage.clear(),
  };
}

describe('Guitar Academy V3.1 — Integração Biblioteca Musical ↔ Biblioteca de Prática de Guitarra', () => {
  it('1–4. Integração direta Biblioteca -> Prática para todas as 12 tonalidades, formação, trocas e CAGED', () => {
    for (const root of TWELVE_GUITAR_ROOTS) {
      const positions = getPositionsForGuitarChord(root.cipher, 'major', 'standard');
      assert.ok(positions.length >= 4, `Root ${root.cipher} precisa de múltiplas posições`);

      const target = positions[0];
      const formation = generateChordFormationDrills(target);
      assert.ok(formation.length >= 2, 'Formação deve gerar múltiplos drills');
      assert.deepEqual(formation[0].expectedNotes, target.notes);
      assert.equal(formation[0].position.id, target.id);

      const transitions = generateChordTransitionSequences(target);
      const types = new Set(transitions.map((t) => t.transitionType));
      assert.ok(types.has('two_chords'), 'Deve gerar troca entre 2 acordes');
      assert.ok(types.has('progression'), 'Deve gerar progressão de 3+ acordes');
      assert.ok(types.has('same_chord_positions'), 'Deve gerar troca de regiões do mesmo acorde');
      assert.ok(types.has('caged_sequence'), 'Deve gerar transição CAGED completa');

      const cagedSeq = transitions.find((t) => t.transitionType === 'caged_sequence')!;
      const cagedForms = new Set(cagedSeq.positions.map((p) => p.cagedForm));
      for (const form of ['C', 'A', 'G', 'E', 'D'] as const) {
        assert.ok(cagedForms.has(form), `Ciclo CAGED para ${root.cipher} deve incluir forma ${form}`);
      }
    }
  });

  it('5–9. Domínio do braço: localização exata de tônicas, inversões, regiões e grupos de cordas (1-2-3..4-5-6)', () => {
    const gMaj7 = searchGuitarChords({ root: 'G', familyId: 'maj7' })[0];
    assert.ok(gMaj7);

    const neckDrills = generateNeckMasteryDrills(gMaj7);
    const rootLocator = neckDrills.find((d) => d.kind === 'locate_root_frets');
    assert.ok(rootLocator);
    assert.ok((rootLocator.expectedFrets || []).length >= 1);
    // Para G na 6ª corda (casas 0..17): casa 3 e casa 15
    assert.deepEqual(rootLocator.expectedFrets, [3, 15]);

    const invDrill = neckDrills.find((d) => d.kind === 'identify_inversion');
    assert.ok(invDrill);
    assert.equal(invDrill.correctOptionId, invDrill.position.inversion);

    // Verifica todas as posições usadas nos exercícios passam validação física
    for (const seq of generateChordTransitionSequences(gMaj7)) {
      for (const pos of seq.positions) {
        assert.equal(validateGuitarChordPosition(pos).valid, true);
      }
    }
  });

  it('10–12. Memorização (visual/auditiva), Prática Rítmica e retorno bidirecional Prática ↔ Biblioteca', () => {
    const catalog = getGuitarCatalog('standard');
    const cMinor7 = catalog.find((p) => p.root === 'C' && p.familyId === 'm7' && p.region === 'media') || catalog[0];

    const memoDrills = generateMemorizationDrills(cMinor7);
    const visual = memoDrills.find((d) => d.kind === 'visual_quiz');
    const ear = memoDrills.find((d) => d.kind === 'ear_quiz');
    assert.ok(visual && visual.hideSymbolInDiagram === true && visual.correctOptionId === cMinor7.id);
    assert.ok(ear && ear.options.length >= 2 && ear.correctOptionId === cMinor7.id);

    const rhythm = generateRhythmPrograms(cMinor7);
    assert.ok(rhythm.length >= 2);
    assert.ok(rhythm[0].initialBpm >= 60 && rhythm[0].targetBpm > rhythm[0].initialBpm);

    // Simula Prática -> Biblioteca: resolução exata pelo ID canônico e parâmetros
    const resolved = getCanonicalPositionById(cMinor7.id, cMinor7.tuningId);
    assert.ok(resolved);
    assert.equal(resolved.id, cMinor7.id);
    assert.equal(resolved.root, cMinor7.root);
    assert.equal(resolved.familyId, cMinor7.familyId);
  });

  it('13. Persistência não-destrutiva: preserva histórico existente e exige critério real para domínio', () => {
    memStorage.clear();
    const seedProgress: import('../types').UserProgress = {
      ...INITIAL_PROGRESS,
      completedLessons: ['violao-lesson-1', 'lesson-1'],
      favoriteChords: ['c-major-open'],
      totalStudyTimeSeconds: 420,
      practiceSessions: [
        {
          id: 'sess-existing-1',
          date: '2026-01-10',
          durationPlannedMinutes: 15 as const,
          effectiveStudyTimeSeconds: 900,
          stepsCount: 3,
          stepsCompleted: 3,
          highestBpm: 95,
          overallRating: 'good' as const,
          skillsPracticed: ['skill-open-chords-e-a'],
          steps: [],
        },
      ],
    };
    storageService.saveProgress(seedProgress);

    const target = getDefaultPracticePosition('standard');

    // Tentativa 1: acerto isolado NÃO pode conceder domínio imediato
    let updated = storageService.recordGuitarChordPracticeAttempt({
      positionId: target.id,
      chordKey: `${target.root}:${target.familyId}`,
      symbol: target.symbol,
      mode: 'chord_formation',
      isCorrect: true,
      bpm: 84,
      durationSeconds: 30,
    });

    assert.deepEqual(updated.completedLessons, ['violao-lesson-1', 'lesson-1']);
    assert.equal(updated.practiceSessions?.length, 1);
    assert.equal(updated.guitarChordPractice?.positions[target.id].mastered, false);

    // Tentativa 2 (erro): mantém não dominado e agenda revisão espaçada
    updated = storageService.recordGuitarChordPracticeAttempt({
      positionId: target.id,
      chordKey: `${target.root}:${target.familyId}`,
      symbol: target.symbol,
      mode: 'memorization',
      isCorrect: false,
      durationSeconds: 20,
    });
    assert.equal(updated.guitarChordPractice?.positions[target.id].mastered, false);
    const queue = buildSpacedReviewQueue(updated, 'standard');
    assert.ok(queue.some((q) => q.position.id === target.id));

    // Mais 6 acertos consistentes -> atinge >= 3 tentativas e >= 80% de acerto -> domínio real
    for (let i = 0; i < 6; i++) {
      updated = storageService.recordGuitarChordPracticeAttempt({
        positionId: target.id,
        chordKey: `${target.root}:${target.familyId}`,
        symbol: target.symbol,
        mode: 'rhythm_practice',
        isCorrect: true,
        bpm: 96,
        durationSeconds: 25,
      });
    }

    const finalStats = updated.guitarChordPractice?.positions[target.id];
    assert.ok(finalStats);
    assert.equal(evaluateGuitarChordMastery(finalStats).mastered, true);
    assert.equal(finalStats.bestBpm, 96);
    assert.ok(updated.totalStudyTimeSeconds > 420);

    // Validação de Backup e Merge não-destrutivo
    const backupCheck = validateBackupData({ progress: updated });
    assert.equal(backupCheck.isValid, true);
    assert.equal(backupCheck.progress?.guitarChordPractice?.positions[target.id]?.mastered, true);

    const merged = mergeProgressStates(seedProgress, updated);
    assert.equal(merged.guitarChordPractice?.positions[target.id]?.mastered, true);
    assert.deepEqual(merged.completedLessons, ['violao-lesson-1', 'lesson-1']);
  });

  it('14. Não-regressão: bibliotecas de Violão, Baixo, Teclado, Bateria, ChordEngine e currículo intactos', () => {
    assert.ok(VIOLAO_CHORDS_LIBRARY.length > 0);
    assert.ok(BASS_CHORDS_LIBRARY.length > 0);
    assert.ok(KEYBOARD_CHORDS_LIBRARY.length > 0);
    assert.ok(DRUMS_RHYTHMS_LIBRARY.length > 0);
    assert.ok(GUITAR_CHORDS_LIBRARY.length >= 24);
    assert.ok(ChordEngine.getChord('Cmaj7') !== null);

    const courseDetail = calculateCourseProgress('guitarra', INITIAL_PROGRESS);
    assert.equal(courseDetail.totalMandatoryActivities, 60);
  });
});
