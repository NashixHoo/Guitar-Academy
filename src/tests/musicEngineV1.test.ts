import test from 'node:test';
import assert from 'node:assert/strict';

import {
  analyzeProgression,
  areNotesEnharmonic,
  buildBassLineForProgression,
  buildChordArpeggio,
  buildImprovisationRoadmap,
  buildKeyboardLayout,
  buildPracticeItemFromDrumUnit,
  buildPracticeItemFromFretboardChord,
  buildPracticeItemFromPhraseOrSolo,
  buildStyleProgressionInKey,
  calculateChord,
  clearPracticeQueue,
  computePolyrhythmGrid,
  generateBassChordVoicings,
  generateHarmonicField,
  generateKeyboardChordVoicings,
  generateMusicalSoloOrPhrase,
  generateScale,
  generateViolaoChordsFor,
  getDrumExercisesByCategory,
  getGuitarCatalog,
  getGuitarScalePositions,
  getGuitarTechniqueLibraryRiffs,
  getIntervalBySemitones,
  getKeyboardScaleKeys,
  getValidatedDrumCatalog,
  getViolaoFretboardNotes,
  identifyChordsFromNotes,
  invertInterval,
  KEYBOARD_RANGE_PRESETS,
  midiToFrequencyHz,
  midiToMusicNote,
  MUSICAL_STYLES_CATALOG,
  MUSIC_CHORD_FORMULAS,
  MUSIC_INTERVALS,
  MUSIC_SCALES_CATALOG,
  noteOctaveToFrequencyHz,
  noteToMidi,
  parseChordSymbolToCalculated,
  queryGuitarDynamicChords,
  recordPracticeModuleSession,
  resolveGuideTonesBetweenChords,
  sendItemToPracticeQueue,
  toggleFavoriteItem,
  transposeNoteName,
  transposeProgressionSymbols,
  validateDrumExerciseUnit,
  validateFretboardChordPhysicalAndHarmonic,
  validateKeyboardVoicingRange,
  VIOLAO_FINGERPICKING_PATTERNS,
} from '../academia/music-engine';
import {
  createDefaultProgress,
  mergeProgressStates,
  storageService,
  validateBackupData,
} from '../services/storageService';
import { verifyCurriculumIntegrity } from '../academia/curriculum/masterCurriculumRegistry';

function ensureMockStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as Record<string, unknown>).localStorage = mockStorage;
  return mockStorage;
}

test('Core Notes & Tuning: Intl + PT names, enharmonics, A4=440Hz, MIDI round-trip', () => {
  assert.equal(noteOctaveToFrequencyHz('A', 4), 440);
  assert.ok(Math.abs(noteOctaveToFrequencyHz('C', 4) - 261.63) < 0.05);
  assert.equal(noteToMidi('A4'), 69);
  assert.equal(midiToFrequencyHz(69), 440);

  const eb = midiToMusicNote(63, true);
  assert.equal(eb.name, 'Eb');
  assert.equal(eb.namePt, 'Mib');
  assert.equal(areNotesEnharmonic('C#', 'Db'), true);
  assert.equal(areNotesEnharmonic('E', 'Fb'), true);
  assert.equal(transposeNoteName('G', 5), 'C');
});

test('Core Intervals, Scales (18+), Chords (28), Slash Chords & Reverse Identification', () => {
  assert.ok(MUSIC_INTERVALS.length >= 19);
  assert.equal(getIntervalBySemitones(4).shortLabel, '3M');
  assert.equal(getIntervalBySemitones(14).shortLabel, '9M');
  assert.equal(invertInterval(4).semitones, 8); // 3M -> 6m

  assert.ok(MUSIC_SCALES_CATALOG.length >= 18);
  const cMajor = generateScale('C', 'major');
  assert.deepEqual(cMajor.notes, ['C', 'D', 'E', 'F', 'G', 'A', 'B']);
  const dDorian = generateScale('D', 'dorian');
  assert.deepEqual(dDorian.notes, ['D', 'E', 'F', 'G', 'A', 'B', 'C']);
  const gAltered = generateScale('G', 'altered');
  assert.equal(gAltered.notes.length, 7);

  assert.ok(Object.keys(MUSIC_CHORD_FORMULAS).length >= 28);
  const cmaj7SlashE = parseChordSymbolToCalculated('Cmaj7/E', 3);
  assert.equal(cmaj7SlashE.isSlashChord, true);
  assert.equal(cmaj7SlashE.bassNote, 'E');
  assert.deepEqual(cmaj7SlashE.notes, ['C', 'E', 'G', 'B']);

  const identified = identifyChordsFromNotes(['C', 'E', 'G', 'B']);
  assert.ok(identified.some((c) => c.symbol === 'Cmaj7'));
});

test('Harmony, Arpeggios, Progressions, Transposition & Guide-Tone Voice Leading', () => {
  const cField = generateHarmonicField('C', 'maior', 'tetrades');
  assert.equal(cField.degrees.length, 7);
  assert.equal(cField.degrees[0].chordSymbol, 'Cmaj7');
  assert.equal(cField.degrees[4].chordSymbol, 'G7');
  assert.equal(cField.degrees[4].tonalFunction, 'dominante');
  assert.ok(cField.secondaryDominants.length >= 5);
  assert.ok(cField.modalBorrowing.length >= 3);
  assert.ok(cField.cadences.length >= 3);
  assert.ok(cField.substitutions.length >= 2);

  const arp = buildChordArpeggio('G', '7', { direction: 'asc_desc', octavesSpan: 1 });
  assert.ok(arp.sequence.length >= 7);

  const transposed = transposeProgressionSymbols(['Dm7', 'G7', 'Cmaj7'], 2);
  assert.deepEqual(transposed, ['Em7', 'A7', 'Dmaj7']);

  const progAnalysis = analyzeProgression(['Dm7', 'G7', 'Cmaj7'], 'C');
  assert.equal(progAnalysis.measures.length, 3);
  assert.equal(progAnalysis.measures[0].romanNumeral, 'ii7');

  const g7 = calculateChord('G', '7');
  const cmaj7 = calculateChord('C', 'maj7');
  const vl = resolveGuideTonesBetweenChords(g7, cmaj7);
  assert.ok(vl.connections.length > 0);
  assert.ok(vl.connections.every((c) => Math.abs(c.semitoneStep) <= 4));
});

test('Violão Engine: Tunings (Standard/DADGAD/DropD), CAGED, Physical & Harmonic Validator', () => {
  const neck = getViolaoFretboardNotes('dadgad', 17);
  assert.equal(neck.length, 6 * 18);

  const cOpen = generateViolaoChordsFor('C', 'major', 'standard');
  assert.ok(cOpen.length >= 2);
  assert.ok(cOpen.every((c) => c.isValid));
  assert.ok(cOpen.some((c) => c.voicingTag === 'aberto' && c.cagedForm === 'C'));

  const dadgadD = generateViolaoChordsFor('D', 'sus4', 'dadgad');
  assert.ok(dadgadD.some((d) => d.frets.every((f) => f === 0)));
  assert.ok(VIOLAO_FINGERPICKING_PATTERNS.length >= 3);

  // Validator rejects impossible 8-fret stretch & wrong chord note (C# inside C major)
  const invalidStretch = validateFretboardChordPhysicalAndHarmonic({
    instrument: 'violao',
    root: 'C',
    qualityId: 'major',
    frets: [-1, 3, 2, 0, 9, 0],
    fingers: [0, 2, 1, 0, 4, 0],
    tuningNotesWithOctave: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'],
  });
  assert.equal(invalidStretch.isValid, false);
  assert.ok(invalidStretch.errors.length >= 2);
});

test('Guitarra Engine: Preserves guitarChordEngine & adds Scales (0-17) + Technique Riffs', () => {
  const fullCatalog = getGuitarCatalog();
  assert.ok(fullCatalog.length > 100);
  const gPositions = queryGuitarDynamicChords('G', '7', 'standard');
  assert.ok(gPositions.length >= 3);

  const scalePos = getGuitarScalePositions('A', 'pentatonic_minor', 'standard', [0, 17]);
  assert.ok(scalePos.length > 20);
  assert.ok(scalePos.some((p) => p.fret === 17));

  const riffs = getGuitarTechniqueLibraryRiffs();
  assert.ok(riffs.some((r) => r.technique === 'bend'));
  assert.ok(riffs.some((r) => r.technique === 'sweep_picking'));
  assert.ok(riffs.some((r) => r.technique === 'tapping'));
});

test('Contrabaixo Engine: 4 & 5 strings, Chords, Walking Bass / Slap & Pop + TAB', () => {
  const voicings4 = generateBassChordVoicings('C', 'maj7', 'standard-4');
  assert.ok(voicings4.length >= 1);
  assert.ok(voicings4.every((v) => v.frets.length === 4 && v.isValid));

  const walking = buildBassLineForProgression(['Dm7', 'G7', 'Cmaj7'], 'walking_bass', 'standard-4', 112);
  assert.equal(walking.stringsCount, 4);
  assert.equal(walking.notes.length, 12);
  assert.equal(walking.tablatureText.split('\n').length, 4);

  const slap5 = buildBassLineForProgression(['Em7', 'A7'], 'slap_pop', 'standard-5', 102);
  assert.equal(slap5.stringsCount, 5);
  assert.ok(slap5.notes.some((n) => n.articulation === 'slap'));
  assert.ok(slap5.notes.some((n) => n.articulation === 'pop'));
  assert.equal(slap5.tablatureText.split('\n').length, 5);
});

test('Teclado/Piano Engine: 37/49/61/76/88 Ranges, Inversions, Shell/Drop2 & No Hand Crossing', () => {
  assert.equal(buildKeyboardLayout('37').length, 37);
  assert.equal(buildKeyboardLayout('61').length, 61);
  assert.equal(buildKeyboardLayout('88').length, 88);

  const voicings37 = generateKeyboardChordVoicings('F', 'maj7', '37');
  assert.ok(voicings37.length >= 3);
  const cfg37 = KEYBOARD_RANGE_PRESETS['37'];
  voicings37.forEach((v) => {
    const check = validateKeyboardVoicingRange(v, cfg37.minMidi, cfg37.maxMidi);
    assert.equal(check.valid, true, `Voicing ${v.id} invalid: ${check.errors.join('; ')}`);
  });

  const kbScale = getKeyboardScaleKeys('C', 'major', 4, '61');
  assert.equal(kbScale.length, 8);
});

test('Bateria Engine: Pure Rhythmic System (No Chords), Rudiments, 4-Limb Coord, 3:2 Polyrhythm & Solos', () => {
  const poly32 = computePolyrhythmGrid(3, 2);
  assert.equal(poly32.lcmSteps, 6);
  assert.deepEqual(poly32.primaryHits, [0, 2, 4]);
  assert.deepEqual(poly32.secondaryHits, [0, 3]);

  const allDrums = getValidatedDrumCatalog();
  assert.ok(allDrums.length >= 8);
  assert.ok(getDrumExercisesByCategory('rudimento').length >= 4);
  assert.ok(getDrumExercisesByCategory('polirritmia').length >= 1);
  assert.ok(getDrumExercisesByCategory('solo').length >= 1);
  allDrums.forEach((d) => {
    assert.equal(validateDrumExerciseUnit(d).valid, true);
    assert.equal('notes' in (d as unknown as Record<string, unknown>), false);
  });
});

test('Solo Generator, Improvisation Roadmap & All 20 Musical Styles', () => {
  assert.equal(MUSICAL_STYLES_CATALOG.length, 20);
  MUSICAL_STYLES_CATALOG.forEach((st) => {
    const prog = buildStyleProgressionInKey(st.id, 'G');
    assert.ok(prog.length >= 2);
    assert.ok(st.instrumentApplications.violao);
    assert.ok(st.instrumentApplications.guitarra);
    assert.ok(st.instrumentApplications.baixo);
    assert.ok(st.instrumentApplications.teclado);
    assert.ok(st.instrumentApplications.bateria);
  });

  const gtrSolo = generateMusicalSoloOrPhrase({
    instrument: 'guitarra',
    key: 'A',
    styleId: 'blues',
    level: 'intermediario',
    region: 'media',
    technique: 'bend',
    bpm: 92,
    transposeSemitones: 2,
  });
  assert.ok(gtrSolo.steps.length >= 6);
  assert.ok(gtrSolo.sections.antecedent.length > 0);
  assert.ok(gtrSolo.sections.development.length > 0);
  assert.ok(gtrSolo.sections.resolution.length > 0);
  assert.ok(Boolean(gtrSolo.tablatureText));

  const drumSolo = generateMusicalSoloOrPhrase({
    instrument: 'bateria',
    key: 'C',
    styleId: 'jazz',
    level: 'avancado',
    bpm: 130,
  });
  assert.ok(drumSolo.drumCompanion);
  assert.equal(drumSolo.steps.length, 0);

  const roadmap = buildImprovisationRoadmap(['Dm7', 'G7', 'Cmaj7'], 'C', 'teclado', 'bossa_nova', 'intermediario');
  assert.equal(roadmap.measurePlan.length, 3);
});

test('Practice Integration, Persistence, Backup/Merge & 300-Lesson Curriculum Preservation', () => {
  ensureMockStorage();
  storageService.resetAll();

  const violaoChord = generateViolaoChordsFor('C', 'maj7', 'standard')[0];
  const chordItem = buildPracticeItemFromFretboardChord(violaoChord, 88);
  let p = sendItemToPracticeQueue(chordItem);
  assert.equal(p.musicEnginePractice?.sequenceQueue.length, 1);

  const soloItem = buildPracticeItemFromPhraseOrSolo(
    generateMusicalSoloOrPhrase({ instrument: 'guitarra', key: 'E', styleId: 'rock', level: 'iniciante' })
  );
  p = sendItemToPracticeQueue(soloItem);
  const drumItem = buildPracticeItemFromDrumUnit(getValidatedDrumCatalog()[0], 100);
  p = sendItemToPracticeQueue(drumItem);
  assert.equal(p.musicEnginePractice?.sequenceQueue.length, 3);

  p = toggleFavoriteItem({
    id: 'fav-test-1',
    kind: 'style',
    instrument: 'violao',
    title: 'Bossa Nova',
    key: 'C',
    summary: 'Levada Bossa Nova',
    createdAt: new Date().toISOString(),
  });
  assert.equal(p.musicEnginePractice?.favorites.length, 1);

  p = recordPracticeModuleSession({
    instrument: 'baixo',
    moduleKind: 'solos_improv',
    title: 'Walking Bass em F',
    key: 'F',
    bpm: 110,
    durationSeconds: 45,
  });
  assert.equal(p.musicEnginePractice?.totalSessionsCompleted, 1);
  assert.ok(p.todayStudyTimeSeconds >= 45);

  const cloudCopy = createDefaultProgress();
  const merged = mergeProgressStates(p, cloudCopy);
  assert.equal(merged.musicEnginePractice?.sequenceQueue.length, 3);
  assert.equal(merged.musicEnginePractice?.favorites.length, 1);
  assert.equal(merged.musicEnginePractice?.totalSessionsCompleted, 1);

  const backupCheck = validateBackupData(p);
  assert.equal(backupCheck.isValid, true);
  assert.equal(backupCheck.progress?.musicEnginePractice?.sequenceQueue.length, 3);

  p = clearPracticeQueue();
  assert.equal(p.musicEnginePractice?.sequenceQueue.length, 0);

  // Strict non-regression: 300 official lessons remain 100% intact
  const integrity = verifyCurriculumIntegrity();
  assert.equal(integrity.isValid, true);
  assert.equal(integrity.totalLessons, 300);
});
