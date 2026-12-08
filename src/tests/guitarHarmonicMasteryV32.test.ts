import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  GUITAR_FAMILY_LIST,
  TWELVE_GUITAR_ROOTS,
  validateGuitarChordPosition,
} from '../academia/biblioteca/instruments/guitarra/guitarChordEngine';
import {
  getGuitarCatalog,
  getPositionsForGuitarChord,
  searchGuitarChords,
} from '../academia/biblioteca/instruments/guitarra/guitarLibrary';
import {
  analyzeNoteHarmonicApplications,
  buildAdvancedCagedMap,
  evaluateGuitarCompetencies,
  generateEarProgressionDrills,
  generateHarmonicSubstitutions,
  GUITAR_COMPETENCY_META,
  PRACTICE_CURRICULUM_LEVELS,
} from '../academia/biblioteca/instruments/guitarra/guitarPracticeEngine';
import {
  INITIAL_PROGRESS,
  mergeProgressStates,
  storageService,
  validateBackupData,
} from '../services/storageService';
import { GuitarCompetencyId } from '../types';
import { calculateCourseProgress } from '../academia/progress/unlockGate';

const memStorage = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => memStorage.get(k) ?? null,
    setItem: (k: string, v: string) => memStorage.set(k, v),
    removeItem: (k: string) => memStorage.delete(k),
    clear: () => memStorage.clear(),
  };
}

describe('Guitar Academy V3.2 — Motor de Domínio Harmônico e Expansão Pedagógica', () => {
  it('1. Cobre 35 famílias harmônicas (incluindo 7sus4, 6/9 e Dadd9) com validação integral', () => {
    assert.equal(GUITAR_FAMILY_LIST.length, 35);
    const catalog = getGuitarCatalog('standard');

    const c7sus4 = searchGuitarChords({ root: 'C', familyId: '7sus4' });
    const c69 = searchGuitarChords({ root: 'C', familyId: '6/9' });
    const dAdd9Open = searchGuitarChords({ root: 'D', familyId: 'add9', voicingType: 'open' });

    assert.ok(c7sus4.length >= 2, 'C7sus4 deve possuir posições válidas');
    assert.ok(c69.length >= 2, 'C6/9 deve possuir posições válidas');
    assert.ok(dAdd9Open.length >= 1, 'Dadd9 deve possuir abertura autêntica na região aberta');

    for (const root of TWELVE_GUITAR_ROOTS) {
      assert.ok(
        getPositionsForGuitarChord(root.cipher, '7sus4').length >= 2,
        `${root.cipher}7sus4 deve ter >= 2 posições`
      );
      assert.ok(
        getPositionsForGuitarChord(root.cipher, '6/9').length >= 2,
        `${root.cipher}6/9 deve ter >= 2 posições`
      );
    }

    for (const pos of [...c7sus4, ...c69, ...dAdd9Open]) {
      assert.equal(validateGuitarChordPosition(pos).valid, true);
    }
    assert.ok(catalog.length >= 2600);
  });

  it('2. Explorador de Nota no Braço (0–17) calcula ocorrências exatas e aplicações harmônicas', () => {
    const eAnalysis = analyzeNoteHarmonicApplications('E', 'standard');
    assert.equal(eAnalysis.note, 'E');
    // Cordas E-A-D-G-B-E têm 6ª(0,12), 5ª(7), 4ª(2,14), 3ª(9), 2ª(5,17), 1ª(0,12) = 10 ocorrências
    assert.equal(eAnalysis.occurrences.length, 10);
    assert.ok(eAnalysis.applications.some((a) => a.roleCategory === 'Fundamental' && a.chordSymbol === 'E'));
    assert.ok(eAnalysis.applications.some((a) => a.roleCategory === 'Terça' && a.chordSymbol === 'Cmaj7'));
    assert.ok(eAnalysis.applications.some((a) => a.roleCategory === 'Quinta' && a.chordSymbol === 'A'));
    assert.ok(eAnalysis.applications.some((a) => a.roleCategory === 'Extensão' && a.chordSymbol === 'Dadd9'));

    for (const app of eAnalysis.applications) {
      assert.ok(app.samplePosition, `Aplicação ${app.roleLabel} precisa apontar posição real`);
      assert.equal(validateGuitarChordPosition(app.samplePosition!).valid, true);
    }
  });

  it('3. CAGED Avançado conecta as 5 formas (C-A-G-E-D) com regiões, tônicas e cadências locais', () => {
    for (const familyId of ['major', 'minor'] as const) {
      for (const root of ['C', 'G', 'A', 'E', 'D']) {
        const cards = buildAdvancedCagedMap(root, familyId, 'standard');
        assert.equal(cards.length, 5, `${root} (${familyId}) deve retornar todas as 5 formas CAGED`);
        const forms = new Set(cards.map((c) => c.form));
        assert.equal(forms.size, 5);
        for (const card of cards) {
          assert.equal(card.isNativeFamily, true);
          assert.ok(card.rootStrings.length >= 1);
          assert.ok(card.progressionChords.length >= 2);
          assert.equal(validateGuitarChordPosition(card.position).valid, true);
        }
      }
    }
  });

  it('4. Nível 4 (Progressões Auditivas) e Nível 5 (Substituições Harmônicas) operam com posições reais', () => {
    const g7 = searchGuitarChords({ root: 'G', familyId: '7' })[0];
    const cMaj7 = searchGuitarChords({ root: 'C', familyId: 'maj7' })[0];
    assert.ok(g7 && cMaj7);

    const earProgs = generateEarProgressionDrills(cMaj7);
    assert.ok(earProgs.length >= 1);
    assert.ok(earProgs[0].targetPositions.length >= 3);
    assert.ok(earProgs[0].options.length >= 3);

    const g7Subs = generateHarmonicSubstitutions(g7);
    assert.ok(g7Subs.some((s) => s.categoryLabel === 'SubV7 (Trítono)'));
    const cMaj7Subs = generateHarmonicSubstitutions(cMaj7);
    assert.ok(cMaj7Subs.some((s) => s.categoryLabel === 'Relativa Direta'));

    for (const sub of [...g7Subs, ...cMaj7Subs]) {
      assert.equal(validateGuitarChordPosition(sub.targetPosition).valid, true);
    }
  });

  it('5. Sistema de 5 Níveis Progressivos e 6 Indicadores Independentes com critério estrito de domínio', () => {
    assert.equal(PRACTICE_CURRICULUM_LEVELS.length, 5);
    assert.equal(GUITAR_COMPETENCY_META.length, 6);

    memStorage.clear();
    const pos = getPositionsForGuitarChord('C', 'major', 'standard')[0];

    // Estado inicial: 0/6 dominados
    const initialEval = evaluateGuitarCompetencies(INITIAL_PROGRESS);
    assert.equal(initialEval.masteredCount, 0);

    // 1 tentativa isolada NÃO domina o pilar
    let updated = storageService.recordGuitarChordPracticeAttempt({
      positionId: pos.id,
      chordKey: `${pos.root}:${pos.familyId}`,
      symbol: pos.symbol,
      mode: 'memorization',
      competency: 'ear_perception',
      level: 4,
      isCorrect: true,
    });
    assert.equal(
      evaluateGuitarCompetencies(updated).pillars.find((p) => p.competencyId === 'ear_perception')
        ?.mastered,
      false
    );

    // 3 acertos em cada um dos 6 pilares -> domínio independente validado
    const allPillars: GuitarCompetencyId[] = [
      'visual_recognition',
      'harmonic_construction',
      'neck_location',
      'practical_execution',
      'ear_perception',
      'musical_application',
    ];

    for (const pillar of allPillars) {
      for (let i = 0; i < 3; i++) {
        updated = storageService.recordGuitarChordPracticeAttempt({
          positionId: pos.id,
          chordKey: `${pos.root}:${pos.familyId}`,
          symbol: pos.symbol,
          mode: 'chord_formation',
          competency: pillar,
          level: 5,
          isCorrect: true,
          bpm: 92,
        });
      }
    }

    const finalEval = evaluateGuitarCompetencies(updated);
    assert.equal(finalEval.masteredCount, 6);
    assert.equal(finalEval.overallAccuracy, 100);

    // Backup e merge não-destrutivo
    const backup = validateBackupData({ progress: updated });
    assert.equal(backup.isValid, true);
    assert.equal(
      backup.progress?.guitarChordPractice?.globalCompetencies?.ear_perception?.mastered,
      true
    );

    const merged = mergeProgressStates(INITIAL_PROGRESS, updated);
    assert.equal(evaluateGuitarCompetencies(merged).masteredCount, 6);

    // Currículo de 300 aulas preservado (Guitarra = 60 obrigatórias)
    assert.equal(calculateCourseProgress('guitarra', INITIAL_PROGRESS).totalMandatoryActivities, 60);
  });
});
