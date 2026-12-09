import test from 'node:test';
import assert from 'node:assert/strict';

import {
  TWELVE_VIOLAO_ROOTS,
  VIOLAO_CHORD_QUALITIES,
  VIOLAO_CHORDS_LIBRARY,
} from '../academia/biblioteca/instruments/violao/violaoLibrary';
import {
  BASS_CHORDS_LIBRARY,
  BASS_LINES_LIBRARY,
  TWELVE_BASS_ROOTS,
} from '../academia/biblioteca/instruments/baixo/bassLibrary';
import {
  buildKeyboardDynamicCatalog,
  KEYBOARD_CHORD_QUALITIES,
  KEYBOARD_CHORDS_LIBRARY,
  KEYBOARD_STUDIES_LIBRARY,
  TWELVE_KEYBOARD_ROOTS,
} from '../academia/biblioteca/instruments/teclado/keyboardLibrary';
import {
  DRUM_CATALOG_UNITS,
  DRUMS_RHYTHMS_LIBRARY,
} from '../academia/biblioteca/instruments/bateria/drumsLibrary';
import {
  BASS_TUNINGS,
  buildStyleProgressionInKey,
  generateHarmonicField,
  getSemitoneIndex,
  KEYBOARD_RANGE_PRESETS,
  MUSICAL_STYLES_CATALOG,
  MUSIC_CHORD_FORMULAS,
  parseChordSymbolToCalculated,
  sendItemToPracticeQueue,
  toggleFavoriteItem,
  validateDrumExerciseUnit,
  validateFretboardChordPhysicalAndHarmonic,
  validateKeyboardVoicingRange,
  VIOLAO_TUNINGS,
} from '../academia/music-engine';
import { verifyCurriculumIntegrity } from '../academia/curriculum/masterCurriculumRegistry';
import { buildPracticeItemFromDrumUnit } from '../academia/music-engine/integration/practiceIntegration';
import { storageService } from '../services/storageService';
import { MusicChordQualityId } from '../academia/music-engine/types';

// Minimal deterministic localStorage mock for Node test environment
const memStore = new Map<string, string>();
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => memStore.get(k) ?? null,
    setItem: (k: string, v: string) => memStore.set(k, v),
    removeItem: (k: string) => memStore.delete(k),
    clear: () => memStore.clear(),
  };
}

test('Patch V1.2 — Violão: expansão completa em 12 tonalidades, CAGED, tríades, inversões, Drop 2 e validação integral', () => {
  assert.ok(VIOLAO_CHORDS_LIBRARY.length >= 450, `Esperado acervo amplo de violão (>=450), obtido ${VIOLAO_CHORDS_LIBRARY.length}`);

  // Preserva IDs legados canônicos
  const ids = new Set(VIOLAO_CHORDS_LIBRARY.map((c) => c.id));
  for (const legacyId of [
    'c-maior-aberto',
    'a-menor-aberto',
    'g-maior-aberto',
    'e-menor-aberto',
    'd-maior-aberto',
    'f-maior-pestana',
    'b-menor-pestana',
  ]) {
    assert.ok(ids.has(legacyId), `ID legado ausente no violão: ${legacyId}`);
  }

  // Cobertura das 12 tonalidades e todas as famílias configuradas
  const coveredRoots = new Set(VIOLAO_CHORDS_LIBRARY.map((c) => getSemitoneIndex(c.root)));
  assert.equal(coveredRoots.size, 12, 'Violão deve cobrir todas as 12 tonalidades cromáticas');

  const coveredFamilies = new Set(VIOLAO_CHORDS_LIBRARY.map((c) => c.harmonicFamily));
  for (const q of VIOLAO_CHORD_QUALITIES) {
    assert.ok(coveredFamilies.has(q), `Família harmônica ausente no violão: ${q}`);
  }

  // Cobertura de CAGED, Drop 2, tríades por grupos de cordas e inversões
  const cagedForms = new Set(VIOLAO_CHORDS_LIBRARY.map((c) => c.cagedForm).filter(Boolean));
  for (const f of ['C', 'A', 'G', 'E', 'D'] as const) {
    assert.ok(cagedForms.has(f), `Forma CAGED ${f} deve existir no acervo de violão`);
  }
  assert.ok(VIOLAO_CHORDS_LIBRARY.some((c) => c.voicingTag === 'drop2'), 'Violão deve incluir voicings Drop 2');
  assert.ok(VIOLAO_CHORDS_LIBRARY.some((c) => c.voicingTag === 'inversao'), 'Violão deve incluir inversões');

  const stringGroups = new Set(VIOLAO_CHORDS_LIBRARY.map((c) => c.stringGroup));
  for (const g of ['1-2-3', '2-3-4', '3-4-5', '4-5-6']) {
    assert.ok(stringGroups.has(g), `Tríades do grupo de cordas ${g} devem estar no acervo de violão`);
  }

  // Deduplicação e validação físico-harmônica de cada item do violão
  const dedupe = new Set<string>();
  for (const chord of VIOLAO_CHORDS_LIBRARY) {
    const k = `${chord.root}:${chord.harmonicFamily}:${chord.frets.join(',')}`;
    assert.ok(!dedupe.has(k), `Posição duplicada no violão: ${k}`);
    dedupe.add(k);

    const check = validateFretboardChordPhysicalAndHarmonic({
      instrument: 'violao',
      root: chord.root,
      qualityId: (chord.harmonicFamily || 'major') as MusicChordQualityId,
      frets: chord.frets,
      fingers: chord.fingers,
      tuningNotesWithOctave: VIOLAO_TUNINGS.standard.strings,
      maxFretSpan: 4,
    });
    assert.equal(check.isValid, true, `Acorde inválido no violão ${chord.id}: ${check.errors.join('; ')}`);
  }

  // Todos os 12 tons têm acordes abertos/pestanas fundamentais maiores e menores
  for (const r of TWELVE_VIOLAO_ROOTS) {
    const semi = getSemitoneIndex(r);
    assert.ok(VIOLAO_CHORDS_LIBRARY.some((c) => getSemitoneIndex(c.root) === semi && c.harmonicFamily === 'major'));
    assert.ok(VIOLAO_CHORDS_LIBRARY.some((c) => getSemitoneIndex(c.root) === semi && c.harmonicFamily === 'minor'));
  }
});

test('Patch V1.2 — Contrabaixo: 4 e 5 cordas, 12 tonalidades sem lacunas e 24+ linhas estilísticas', () => {
  assert.ok(BASS_CHORDS_LIBRARY.length >= 250, `Esperado acervo amplo de acordes/arpejos no baixo (>=250), obtido ${BASS_CHORDS_LIBRARY.length}`);

  const ids = new Set(BASS_CHORDS_LIBRARY.map((c) => c.id));
  for (const legacyId of ['c-bass-triad', 'g7-bass-arpeggio', 'a-slap-octave', 'f-bass-triad']) {
    assert.ok(ids.has(legacyId), `ID legado ausente no baixo: ${legacyId}`);
  }

  // Cobertura completa das 12 tonalidades em 4 cordas (major + minor obrigatórios sem lacuna) e 5 cordas
  for (const r of TWELVE_BASS_ROOTS) {
    const semi = getSemitoneIndex(r);
    assert.ok(
      BASS_CHORDS_LIBRARY.some((c) => c.tuningId === 'standard-4' && getSemitoneIndex(c.root) === semi && c.harmonicFamily === 'major'),
      `Baixo 4 cordas sem tríade maior em ${r}`
    );
    assert.ok(
      BASS_CHORDS_LIBRARY.some((c) => c.tuningId === 'standard-4' && getSemitoneIndex(c.root) === semi && c.harmonicFamily === 'minor'),
      `Baixo 4 cordas sem tríade menor em ${r}`
    );
    assert.ok(
      BASS_CHORDS_LIBRARY.some((c) => c.tuningId === 'standard-5' && getSemitoneIndex(c.root) === semi),
      `Baixo 5 cordas sem cobertura em ${r}`
    );
  }

  // Validação físico-harmônica de cada acorde do contrabaixo (inclusive legado c-bass-triad)
  for (const chord of BASS_CHORDS_LIBRARY) {
    const tuningId = (chord.tuningId as keyof typeof BASS_TUNINGS) || 'standard-4';
    const check = validateFretboardChordPhysicalAndHarmonic({
      instrument: 'baixo',
      root: chord.root,
      qualityId: (chord.harmonicFamily || 'major') as MusicChordQualityId,
      frets: chord.frets,
      fingers: chord.fingers,
      tuningNotesWithOctave: BASS_TUNINGS[tuningId].strings,
      maxFretSpan: 4,
    });
    assert.equal(check.isValid, true, `Acorde inválido no baixo ${chord.id}: ${check.errors.join('; ')}`);
  }

  // Linhas de baixo cobrindo todos os 20 estilos musicais + walking, slap, arpejo, passagem e ghost notes
  assert.ok(BASS_LINES_LIBRARY.length >= 24);
  const coveredStyles = new Set(BASS_LINES_LIBRARY.map((l) => l.styleId));
  for (const style of MUSICAL_STYLES_CATALOG) {
    assert.ok(coveredStyles.has(style.id), `Linha de baixo ausente para o estilo ${style.id}`);
  }
  const lineCats = new Set(BASS_LINES_LIBRARY.map((l) => l.category));
  for (const cat of ['walking', 'slap', 'groove', 'arpejo', 'passagem', 'ghost_notes'] as const) {
    assert.ok(lineCats.has(cat), `Categoria de linha ausente no baixo: ${cat}`);
  }
});

test('Patch V1.2 — Teclado / Piano: 12 tons × 22 qualidades, voicings exatos sem desvio de oitava, extensões 37/61/88 e estudos', () => {
  assert.equal(KEYBOARD_CHORDS_LIBRARY.length, TWELVE_KEYBOARD_ROOTS.length * KEYBOARD_CHORD_QUALITIES.length);

  const ids = new Set(KEYBOARD_CHORDS_LIBRARY.map((c) => c.id));
  for (const legacyId of ['c-major-keyboard', 'am-minor-keyboard', 'g-major-keyboard', 'f-major-keyboard']) {
    assert.ok(ids.has(legacyId), `ID legado ausente no teclado: ${legacyId}`);
  }

  // Valida todas as notas, intervalos e extensão MIDI nos presets 37, 61 e 88
  for (const preset of ['37', '61', '88'] as const) {
    const catalog = preset === '61' ? KEYBOARD_CHORDS_LIBRARY : buildKeyboardDynamicCatalog(preset);
    const { minMidi, maxMidi } = KEYBOARD_RANGE_PRESETS[preset];

    for (const item of catalog) {
      const rootSemi = getSemitoneIndex(item.root);
      const formula = MUSIC_CHORD_FORMULAS[item.harmonicFamily!];
      const allowedSemis = new Set(formula.intervals.map((iv) => (rootSemi + iv) % 12));

      assert.ok(item.voicingsV1 && item.voicingsV1.length >= 3, `Voicings insuficientes para ${item.id}`);
      for (const v of item.voicingsV1) {
        const rangeCheck = validateKeyboardVoicingRange(v, minMidi, maxMidi);
        assert.equal(rangeCheck.valid, true, `Erro de extensão ${preset} em ${v.id}: ${rangeCheck.errors.join('; ')}`);

        // Verifica que TODAS as notas tocadas no voicing pertencem estritamente à fórmula do acorde
        for (const n of [...v.leftHandNotes, ...v.rightHandNotes]) {
          const s = n.midi % 12;
          assert.ok(allowedSemis.has(s), `Nota fora da fórmula em ${v.id}: ${n.note}${n.octave}`);
        }
      }
    }
  }

  // Estudos completos: escalas, arpejos, campos harmônicos e acompanhamentos dos 20 estilos
  assert.ok(KEYBOARD_STUDIES_LIBRARY.length >= 100);
  const studyKinds = new Set(KEYBOARD_STUDIES_LIBRARY.map((s) => s.kind));
  for (const k of ['escala', 'arpejo', 'campo_harmonico', 'acompanhamento'] as const) {
    assert.ok(studyKinds.has(k), `Tipo de estudo ausente no teclado: ${k}`);
  }
});

test('Patch V1.2 — Bateria: acervo puramente rítmico sem campos harmônicos, polirritmia e compassos ímpares', () => {
  assert.ok(DRUMS_RHYTHMS_LIBRARY.length >= 20, `Esperado >= 20 ritmos/rudimentos, obtido ${DRUMS_RHYTHMS_LIBRARY.length}`);

  const ids = new Set(DRUMS_RHYTHMS_LIBRARY.map((d) => d.id));
  for (const legacyId of [
    'paradiddle-rudiment',
    'single-stroke-roll',
    'double-stroke-roll',
    'rock-groove-basic',
    'bossa-nova-groove',
    'funk-groove-syncopated',
  ]) {
    assert.ok(ids.has(legacyId), `ID legado ausente na bateria: ${legacyId}`);
  }

  const cats = new Set(DRUM_CATALOG_UNITS.map((u) => u.category));
  for (const c of ['rudimento', 'groove', 'virada', 'coordenacao', 'polirritmia', 'solo'] as const) {
    assert.ok(cats.has(c), `Categoria rítmica ausente na bateria: ${c}`);
  }

  const meters = new Set(DRUM_CATALOG_UNITS.map((u) => u.timeSignature));
  for (const m of ['4/4', '2/4', '3/4', '6/8', '5/4', '7/8'] as const) {
    assert.ok(meters.has(m), `Compasso ausente na bateria: ${m}`);
  }

  // Garante separação estrita: ZERO campos de acorde em bateria
  for (const r of DRUMS_RHYTHMS_LIBRARY) {
    const raw = r as unknown as Record<string, unknown>;
    assert.equal(raw.notes, undefined);
    assert.equal(raw.frets, undefined);
    assert.equal(raw.formula, undefined);
    assert.equal(raw.inversions, undefined);
    assert.equal(raw.root, undefined);
    if (r.unit) {
      assert.equal(validateDrumExerciseUnit(r.unit).valid, true);
    }
  }
});

test('Patch V1.2 — Teoria Musical, 20 Estilos, Preservação das 300 Aulas e Integração com Fila de Prática', () => {
  assert.equal(MUSICAL_STYLES_CATALOG.length, 20);
  for (const style of MUSICAL_STYLES_CATALOG) {
    const progC = buildStyleProgressionInKey(style.id, 'C');
    assert.ok(progC.length >= 2, `Estilo ${style.id} sem progressão gerada`);
    for (const sym of progC) {
      const parsed = parseChordSymbolToCalculated(sym);
      assert.ok(parsed.notes.length >= 2, `Cifra ${sym} no estilo ${style.id} não pôde ser resolvida`);
    }
  }

  // Regressões teóricas corrigidas (Jazz ii7, Blues I7-IV7-V7, Menor Harmônica III+maj7, sustenidos em Em)
  assert.deepEqual(buildStyleProgressionInKey('jazz', 'C'), ['Dm7', 'G7', 'Cmaj7', 'A7']);
  assert.deepEqual(buildStyleProgressionInKey('blues', 'A'), ['A7', 'D7', 'A7', 'E7']);
  const eHarm = generateHarmonicField('E', 'menor_harmonica', 'tetrades');
  assert.equal(eHarm.degrees[2].chordSymbol, 'Gmaj7(#5)');
  assert.equal(eHarm.degrees[1].chordSymbol, 'F#m7b5');

  // Preservação integral do currículo de 300 aulas
  const integrity = verifyCurriculumIntegrity();
  assert.equal(integrity.totalLessons, 300);

  // Fila de prática & favoritos integrados
  storageService.saveProgress(storageService.loadProgress());
  const drumUnit = DRUM_CATALOG_UNITS[0];
  const p1 = sendItemToPracticeQueue(buildPracticeItemFromDrumUnit(drumUnit));
  assert.ok((p1.musicEnginePractice?.sequenceQueue || []).some((i) => i.id === `me-drum-${drumUnit.id}`));

  const p2 = toggleFavoriteItem({
    id: 'test-fav-v12',
    instrument: 'violao',
    kind: 'chord',
    title: 'C (Violão)',
    key: 'C',
    summary: 'C maior aberto no violão',
    createdAt: new Date().toISOString(),
  });
  assert.ok((p2.musicEnginePractice?.favorites || []).some((f) => f.id === 'test-fav-v12'));
});
