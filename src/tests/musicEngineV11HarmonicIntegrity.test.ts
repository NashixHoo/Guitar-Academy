import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildRomanNumeralChordInKey,
  buildStyleProgressionInKey,
  calculateChord,
  generateBassChordVoicings,
  generateHarmonicField,
  generateKeyboardChordVoicings,
  generateScale,
  getKeyboardScaleKeys,
  getSemitoneIndex,
  getStyleProgressionTonality,
  identifyChordsFromNotes,
  KEYBOARD_RANGE_PRESETS,
  KeyboardRangePreset,
  MUSICAL_STYLES_CATALOG,
  MUSIC_CHORD_FORMULAS,
  noteToMidi,
  parseChordComponents,
  parseChordSymbolStrict,
  parseChordSymbolToCalculated,
  parseRomanNumeralSpec,
  tryParseChordSymbol,
  UnsupportedChordError,
  validateFretboardChordPhysicalAndHarmonic,
  validateKeyboardVoicingRange,
  BASS_TUNINGS,
} from '../academia/music-engine';
import { verifyCurriculumIntegrity } from '../academia/curriculum/masterCurriculumRegistry';

const CHROMATIC_12 = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

test('Patch V1.1 — Parser de Acordes: 6/9, 7sus4, português (Dóm7), alterados, slash sem duplicar terça e rejeição de desconhecidos', () => {
  // 1. C6/9 NOT misinterpreted as slash chord; C6/9/G IS a slash chord
  const c69 = parseChordSymbolToCalculated('C6/9', 3);
  assert.equal(c69.isSupported, true);
  assert.equal(c69.isSlashChord, false);
  assert.equal(c69.qualityId, '6/9');
  assert.equal(c69.bassNote, 'C');
  assert.deepEqual(c69.notes, ['C', 'E', 'G', 'A', 'D']);

  const c69OverG = parseChordSymbolToCalculated('C6/9/G', 3);
  assert.equal(c69OverG.isSupported, true);
  assert.equal(c69OverG.isSlashChord, true);
  assert.equal(c69OverG.qualityId, '6/9');
  assert.equal(c69OverG.bassNote, 'G');

  // 2. C7sus4 exact pitch classes and degrees
  const c7sus4 = parseChordSymbolToCalculated('C7sus4', 3);
  assert.equal(c7sus4.isSupported, true);
  assert.equal(c7sus4.qualityId, '7sus4');
  assert.deepEqual(c7sus4.notes, ['C', 'F', 'G', 'Bb']);
  assert.deepEqual(c7sus4.degrees, ['R', '4', '5', 'b7']);

  // 3. Portuguese nomenclature (Dóm7, Fá#m7(b5), Sib7M, Sol6/9)
  const dom7 = parseChordSymbolToCalculated('Dóm7', 3);
  assert.equal(dom7.isSupported, true);
  assert.equal(dom7.root, 'C');
  assert.equal(dom7.qualityId, 'm7');
  assert.deepEqual(dom7.notes, ['C', 'Eb', 'G', 'Bb']);

  const fSharpHalfDim = parseChordSymbolToCalculated('Fá#m7(b5)', 3);
  assert.equal(fSharpHalfDim.isSupported, true);
  assert.equal(fSharpHalfDim.root, 'F#');
  assert.equal(fSharpHalfDim.qualityId, 'm7b5');

  const sib7M = parseChordSymbolToCalculated('Sib7M', 3);
  assert.equal(sib7M.isSupported, true);
  assert.equal(sib7M.root, 'Bb');
  assert.equal(sib7M.qualityId, 'maj7');

  // 4. Altered chords + parsed components decomposition
  const g7b9s9 = parseChordComponents('G7(b9,#9)/B');
  assert.ok(g7b9s9);
  assert.equal(g7b9s9.root, 'G');
  assert.equal(g7b9s9.quality, '7alt');
  assert.equal(g7b9s9.bass, 'B');
  assert.ok(g7b9s9.alterations.includes('b9'));
  assert.ok(g7b9s9.alterations.includes('#9'));

  for (const sym of ['C7alt', 'G7(b9)', 'A7(#9)', 'D7(#11)', 'E7(b13)', 'C7(#5)', 'C7(b5)']) {
    const parsed = parseChordSymbolToCalculated(sym, 3);
    assert.equal(parsed.isSupported, true, `${sym} deveria ser suportado`);
    assert.ok(parsed.notes.length >= 4);
  }

  // 5. Slash chord Cmaj7/E without artificial 3rd duplication in voiced MIDI notes
  const cmaj7SlashE = parseChordSymbolToCalculated('Cmaj7/E', 3);
  assert.equal(cmaj7SlashE.isSlashChord, true);
  assert.equal(cmaj7SlashE.bassNote, 'E');
  assert.deepEqual(cmaj7SlashE.notes, ['C', 'E', 'G', 'B']);
  assert.deepEqual(cmaj7SlashE.notesWithOctave, ['E2', 'C3', 'G3', 'B3']);
  const eCount = cmaj7SlashE.notesWithOctave.filter((n) => n.startsWith('E')).length;
  assert.equal(eCount, 1, 'A terça no baixo (E) não deve ser duplicada artificialmente na voz superior');

  // 6. Reverse identification: zero false positives for 7alt on incomplete 7 / 7b5 / 7#5
  const plainIncomplete7 = identifyChordsFromNotes(['C', 'E', 'Bb']);
  assert.ok(plainIncomplete7.some((c) => c.symbol === 'C7'));
  assert.equal(plainIncomplete7.some((c) => c.qualityId === '7alt'), false, 'C7 incompleto não pode casar 7alt');

  const c7b5Id = identifyChordsFromNotes(['C', 'E', 'Gb', 'Bb']);
  assert.ok(c7b5Id.some((c) => c.qualityId === '7b5'));
  assert.equal(c7b5Id.some((c) => c.qualityId === '7alt'), false, 'C7(b5) isolado não deve gerar falso positivo de 7alt');

  const c7s5Id = identifyChordsFromNotes(['C', 'E', 'G#', 'Bb']);
  assert.ok(c7s5Id.some((c) => c.qualityId === '7#5'));
  assert.equal(c7s5Id.some((c) => c.qualityId === '7alt'), false, 'C7(#5) isolado não deve gerar falso positivo de 7alt');

  const trueC7alt = identifyChordsFromNotes(['C', 'E', 'Bb', 'Db', 'G#']);
  assert.ok(trueC7alt.some((c) => c.root === 'C' && c.qualityId === '7alt'));

  // 7. Unknown/unsupported chords MUST NOT silently become major triads
  for (const invalidSym of ['Cxyz', 'H7', 'Cmaj99', 'C/9', 'Ffoo', '???', '']) {
    const calc = parseChordSymbolToCalculated(invalidSym, 3);
    assert.equal(calc.isSupported, false, `"${invalidSym}" deve retornar isSupported=false`);
    assert.equal(calc.notes.length, 0, `"${invalidSym}" não deve gerar notas de tríade maior`);
    assert.equal(calc.frequenciesHz.length, 0);

    const safe = tryParseChordSymbol(invalidSym, 3);
    assert.equal(safe.ok, false);
    assert.throws(() => parseChordSymbolStrict(invalidSym, 3), UnsupportedChordError);
  }
});

test('Patch V1.1 — Campos Harmônicos: C menor harmônica, C menor melódica (viiø7), E/F#/B menor natural sem acidentes indevidos', () => {
  const cases: {
    key: string;
    mode: 'menor_harmonica' | 'menor_melodica' | 'menor_natural';
    scaleId: string;
    expectNoFlats?: boolean;
  }[] = [
    { key: 'C', mode: 'menor_harmonica', scaleId: 'harmonic_minor' },
    { key: 'C', mode: 'menor_melodica', scaleId: 'melodic_minor' },
    { key: 'E', mode: 'menor_natural', scaleId: 'natural_minor', expectNoFlats: true },
    { key: 'F#', mode: 'menor_natural', scaleId: 'natural_minor', expectNoFlats: true },
    { key: 'B', mode: 'menor_natural', scaleId: 'natural_minor', expectNoFlats: true },
  ];

  for (const c of cases) {
    const scale = generateScale(c.key, c.scaleId);
    const scaleSemis = new Set(scale.notes.map((n) => getSemitoneIndex(n)));

    for (const depth of ['triades', 'tetrades'] as const) {
      const field = generateHarmonicField(c.key, c.mode, depth);
      assert.equal(field.degrees.length, 7);

      field.degrees.forEach((deg) => {
        // Every note of every degree MUST belong strictly to the mode's 7-note scale
        for (const note of deg.notes) {
          assert.ok(
            scaleSemis.has(getSemitoneIndex(note)),
            `${c.key} ${c.mode} (${depth}) grau ${deg.roman} (${deg.chordSymbol}) contém nota fora da escala: ${note}`
          );
          if (c.expectNoFlats) {
            assert.equal(
              note.includes('b'),
              false,
              `${c.key} ${c.mode} deve preferir sustenidos em vez de bemóis (${deg.chordSymbol} -> ${note})`
            );
          }
        }
      });
    }
  }

  // Degree VII in C menor melódica must be Bm7b5 (viiø7), NOT B7alt
  const cMelodicTetrads = generateHarmonicField('C', 'menor_melodica', 'tetrades');
  const deg7 = cMelodicTetrads.degrees[6];
  assert.equal(deg7.roman, 'viiø7');
  assert.equal(deg7.qualityId, 'm7b5');
  assert.equal(deg7.chordSymbol, 'Bm7b5');
  assert.deepEqual(deg7.notes, ['B', 'D', 'F', 'A']);
});

test('Patch V1.1 — Estilos Musicais & Parser Romano Geral: 20 estilos, metadado explícito de tonalidade e graus estendidos', () => {
  assert.equal(MUSICAL_STYLES_CATALOG.length, 20);

  // Explicit tonality metadata on every style
  for (const style of MUSICAL_STYLES_CATALOG) {
    assert.ok(
      style.tonality === 'maior' || style.tonality === 'menor' || style.tonality === 'modal',
      `Estilo ${style.id} sem metadado explícito de tonalidade`
    );
  }
  assert.equal(getStyleProgressionTonality('jazz', 0), 'maior');
  assert.equal(getStyleProgressionTonality('jazz', 1), 'menor');
  assert.equal(getStyleProgressionTonality('metal', 0), 'menor');
  assert.equal(getStyleProgressionTonality('baiao', 0), 'modal');

  // Metal power chords in C & E
  assert.deepEqual(buildStyleProgressionInKey('metal', 'C'), ['C5', 'Db5', 'C5', 'Ab5']);
  assert.deepEqual(buildStyleProgressionInKey('metal', 'E'), ['E5', 'F5', 'E5', 'C5']);

  // Verify general Roman parser handles extended/chromatic numerals outside any static 37-item map
  assert.equal(buildRomanNumeralChordInKey('#IV°', 'C', 'maior'), 'F#dim');
  assert.equal(buildRomanNumeralChordInKey('III+', 'C', 'maior'), 'Eaug');
  assert.equal(buildRomanNumeralChordInKey('Iadd9', 'G', 'maior'), 'Gadd9');
  assert.equal(buildRomanNumeralChordInKey('V7alt', 'C', 'maior'), 'G7alt');
  assert.equal(buildRomanNumeralChordInKey('IV6/9', 'C', 'maior'), 'F6/9');
  assert.equal(buildRomanNumeralChordInKey('bVImaj9', 'C', 'menor'), 'Abmaj9');
  assert.equal(buildRomanNumeralChordInKey('V/3', 'C', 'maior'), 'G/B');
  assert.equal(parseRomanNumeralSpec('iii7').semitoneOffset, 4);
  assert.equal(parseRomanNumeralSpec('iv6').qualityId, 'm6');

  // Verify all 20 styles across multiple keys resolve 100% of generated chords cleanly
  for (const style of MUSICAL_STYLES_CATALOG) {
    for (const key of ['C', 'G', 'F#', 'Bb', 'E']) {
      style.recommendedProgressions.forEach((_, idx) => {
        const prog = buildStyleProgressionInKey(style.id, key, idx);
        assert.ok(prog.length >= 2);
        for (const sym of prog) {
          const parsed = parseChordSymbolToCalculated(sym, 3);
          assert.equal(
            parsed.isSupported,
            true,
            `Estilo ${style.id} prog ${idx} em ${key} gerou cifra inválida "${sym}"`
          );
        }
      });
    }
  }
});

test('Patch V1.1 — Teclado/Piano: Fmaj7, G7 e F13 em 37/49/61/76/88 sem truncar extensões e polegar fora de pretas em escalas', () => {
  const presets: KeyboardRangePreset[] = ['37', '49', '61', '76', '88'];
  const targets: { root: string; quality: 'maj7' | '7' | '13' }[] = [
    { root: 'F', quality: 'maj7' },
    { root: 'G', quality: '7' },
    { root: 'F', quality: '13' },
  ];

  for (const preset of presets) {
    const cfg = KEYBOARD_RANGE_PRESETS[preset];
    for (const t of targets) {
      const voicings = generateKeyboardChordVoicings(t.root, t.quality, preset);
      assert.ok(
        voicings.length >= 2,
        `${t.root}${t.quality} no layout ${preset} teclas deveria gerar ao menos 2 voicings válidos (obteve ${voicings.length})`
      );

      const rootSemi = getSemitoneIndex(t.root);
      const formula = MUSIC_CHORD_FORMULAS[t.quality];
      const allowedSemis = new Set(formula.intervals.map((iv) => (rootSemi + iv) % 12));

      for (const v of voicings) {
        const rangeRes = validateKeyboardVoicingRange(v, cfg.minMidi, cfg.maxMidi);
        assert.equal(rangeRes.valid, true, `${v.id}: ${rangeRes.errors.join('; ')}`);

        const allNotes = [...v.leftHandNotes, ...v.rightHandNotes];
        const playedSemis = new Set(allNotes.map((n) => n.midi % 12));

        // Zero wrong notes
        for (const s of playedSemis) {
          assert.ok(allowedSemis.has(s), `${v.id} tocou semitom fora da fórmula: ${s}`);
        }

        // Zero silent truncation of essential tones (e.g., 13th = D in F13 even on 37 keys!)
        for (const req of formula.essentialSemitones) {
          if (req === 7 && formula.intervals.length >= 4) continue;
          assert.ok(
            playedSemis.has((rootSemi + req) % 12),
            `${v.id} no layout ${preset} truncou intervalo essencial +${req}`
          );
        }
      }
    }
  }

  // Ergonomic scale fingerings: thumb (1) NEVER lands on a black key when white keys exist
  const scaleTests: { root: string; scaleId: string; expectedLen: number }[] = [
    { root: 'C', scaleId: 'major', expectedLen: 8 },
    { root: 'F', scaleId: 'major', expectedLen: 8 },
    { root: 'Bb', scaleId: 'major', expectedLen: 8 },
    { root: 'Eb', scaleId: 'major', expectedLen: 8 },
    { root: 'Ab', scaleId: 'major', expectedLen: 8 },
    { root: 'Db', scaleId: 'major', expectedLen: 8 },
    { root: 'B', scaleId: 'major', expectedLen: 8 },
    { root: 'F#', scaleId: 'major', expectedLen: 8 },
    { root: 'C#', scaleId: 'pentatonic_major', expectedLen: 6 },
    { root: 'C', scaleId: 'pentatonic_major', expectedLen: 6 },
    { root: 'A', scaleId: 'blues', expectedLen: 7 },
  ];

  for (const st of scaleTests) {
    const entries = getKeyboardScaleKeys(st.root, st.scaleId, 4, '61');
    assert.equal(entries.length, st.expectedLen, `Tamanho incorreto em ${st.root} ${st.scaleId}`);

    const hasWhite = entries.some((e) => !e.key.isBlack);
    assert.equal(hasWhite, true);

    entries.forEach((entry, idx) => {
      assert.ok(entry.fingerRh >= 1 && entry.fingerRh <= 5);
      assert.ok(entry.fingerLh >= 1 && entry.fingerLh <= 5);
      assert.equal(
        entry.key.isBlack && entry.fingerRh === 1,
        false,
        `RH usou polegar (1) em tecla preta ${entry.key.note} (índice ${idx}) na escala ${st.root} ${st.scaleId}`
      );
      assert.equal(
        entry.key.isBlack && entry.fingerLh === 1,
        false,
        `LH usou polegar (1) em tecla preta ${entry.key.note} (índice ${idx}) na escala ${st.root} ${st.scaleId}`
      );
    });
  }
});

test('Patch V1.1 — Contrabaixo 4 e 5 Cordas: cobertura integral dos 12 tons para tríades maiores, inversões e múltiplas regiões', () => {
  for (const tuningId of ['standard-4', 'standard-5', 'drop-d-4'] as const) {
    const tuning = BASS_TUNINGS[tuningId];
    for (const root of CHROMATIC_12) {
      const voicings = generateBassChordVoicings(root, 'major', tuningId);
      assert.ok(
        voicings.length >= 2,
        `${tuningId} em ${root} maior deveria gerar >=2 voicings válidos (obteve ${voicings.length})`
      );

      for (const v of voicings) {
        const check = validateFretboardChordPhysicalAndHarmonic({
          instrument: 'baixo',
          root,
          qualityId: 'major',
          frets: v.frets,
          fingers: v.fingers,
          tuningNotesWithOctave: tuning.strings,
          maxFretSpan: 4,
        });
        assert.equal(check.isValid, true, `${v.id}: ${check.errors.join('; ')}`);

        // Verify MIDI frequency consistency for each string note
        for (const sn of v.stringNotes) {
          const expectedMidi = noteToMidi(tuning.strings[sn.stringIndex]) + sn.fret;
          assert.equal(sn.midi, expectedMidi);
        }
      }

      if (tuningId === 'standard-4' || tuningId === 'standard-5') {
        assert.ok(
          voicings.some((v) => v.voicingTag === 'inversao'),
          `${tuningId} em ${root} maior deve incluir ao menos 1 inversão`
        );
        const regions = new Set(voicings.map((v) => v.region));
        assert.ok(
          regions.size >= 2,
          `${tuningId} em ${root} maior deve cobrir ao menos 2 regiões do braço`
        );
      }
    }
  }

  // Non-regression: 300 official curriculum lessons preserved 100%
  const integrity = verifyCurriculumIntegrity();
  assert.equal(integrity.isValid, true);
  assert.equal(integrity.totalLessons, 300);
});
