import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFullGuitarCatalog,
  generateGuitarPositionsForChord,
  getGuitarChordFormula,
  GUITAR_CHORD_FORMULAS,
  GUITAR_FAMILY_LIST,
  resolveGuitarNoteAtFret,
  spellChordNotes,
  TWELVE_GUITAR_ROOTS,
  validateGuitarChordPosition,
} from '../academia/biblioteca/instruments/guitarra/guitarChordEngine';
import {
  getGuitarCatalog,
  GUITAR_CHORD_CATALOG,
  GUITAR_CHORDS_LIBRARY,
  searchGuitarChords,
} from '../academia/biblioteca/instruments/guitarra/guitarLibrary';
import { GuitarChordFamilyId } from '../academia/biblioteca/instruments/guitarra/guitarTypes';

describe('Guitar Academy V3.0 — Biblioteca de Acordes de Guitarra (Braço Inteiro 0–17)', () => {
  it('1. Possui todas as 35 famílias oficiais e 12 fundamentais com cobertura total no catálogo padrão', () => {
    assert.equal(GUITAR_FAMILY_LIST.length, 35);
    assert.equal(TWELVE_GUITAR_ROOTS.length, 12);
    assert.ok(GUITAR_CHORD_CATALOG.length >= 2500, `Catálogo esperado >= 2500 posições, obtido ${GUITAR_CHORD_CATALOG.length}`);

    for (const family of GUITAR_FAMILY_LIST) {
      for (const root of TWELVE_GUITAR_ROOTS) {
        const items = GUITAR_CHORD_CATALOG.filter(
          (p) => p.familyId === family.id && (p.root === root.cipher || p.root === root.enharmonic)
        );
        assert.ok(
          items.length >= 2,
          `Acorde ${root.cipher} (${family.id}) deve possuir ao menos 2 posições válidas; encontradas ${items.length}`
        );
      }
    }
  });

  it('2. Rejeita fórmulas desconhecidas sem fallback silencioso para acorde maior', () => {
    assert.equal(getGuitarChordFormula('unknown_chord_xyz'), null);
    assert.equal(getGuitarChordFormula('maj99'), null);
    assert.equal(getGuitarChordFormula(''), null);

    const invalidPos = generateGuitarPositionsForChord('C', 'nonexistent' as GuitarChordFamilyId, 'standard');
    assert.deepEqual(invalidPos, []);
  });

  it('3. Calcula notas exatas e oitavas na afinação Padrão (E2-A2-D3-G3-B3-E4) e Drop D (D2-A2-D3-G3-B3-E4)', () => {
    // Standard open strings
    assert.equal(resolveGuitarNoteAtFret(0, 0, 'standard').note, 'E');
    assert.equal(resolveGuitarNoteAtFret(0, 0, 'standard').octave, 2);
    assert.equal(resolveGuitarNoteAtFret(5, 0, 'standard').note, 'E');
    assert.equal(resolveGuitarNoteAtFret(5, 0, 'standard').octave, 4);
    assert.equal(resolveGuitarNoteAtFret(0, 12, 'standard').octave, 3);
    assert.equal(resolveGuitarNoteAtFret(5, 17, 'standard').note, 'A');
    assert.equal(resolveGuitarNoteAtFret(5, 17, 'standard').octave, 5);

    // Drop D 6th string
    const dropDOpen6 = resolveGuitarNoteAtFret(0, 0, 'drop-d');
    assert.equal(dropDOpen6.note, 'D');
    assert.equal(dropDOpen6.octave, 2);

    const dropD7thFret6 = resolveGuitarNoteAtFret(0, 7, 'drop-d');
    assert.equal(dropD7thFret6.note, 'A');
    assert.equal(dropD7thFret6.octave, 2);

    // Drop D catalog builds cleanly with D5 open power chord [0,0,0,-1,-1,-1]
    const dropDCat = getGuitarCatalog('drop-d');
    const d5DropD = dropDCat.find(
      (p) => p.familyId === 'power' && p.root === 'D' && p.frets[0] === 0 && p.frets[1] === 0 && p.frets[2] === 0
    );
    assert.ok(d5DropD, 'Drop D deve gerar o power chord D5 com um dedo nas casas 0-0-0');
  });

  it('4. Toda posição do catálogo passa pela validação musical e ergonômica estrita', () => {
    for (const pos of GUITAR_CHORD_CATALOG) {
      const res = validateGuitarChordPosition(pos);
      assert.equal(
        res.valid,
        true,
        `Posição inválida detectada (${pos.id}): ${res.errors.join(' | ')}`
      );
      assert.equal(pos.frets.length, 6);
      assert.ok(pos.frets.every((f) => f >= -1 && f <= 17));
    }
  });

  it('5. CAGED completo (C, A, G, E, D) e Tríades nos 4 grupos de cordas (1-2-3, 2-3-4, 3-4-5, 4-5-6) com inversões reais', () => {
    const cMajorPositions = generateGuitarPositionsForChord('C', 'major', 'standard');
    const cagedForms = new Set(cMajorPositions.map((p) => p.cagedForm).filter(Boolean));
    for (const form of ['C', 'A', 'G', 'E', 'D'] as const) {
      assert.ok(cagedForms.has(form), `CAGED para C maior deve conter a forma ${form}`);
    }

    const aMinorPositions = generateGuitarPositionsForChord('A', 'minor', 'standard');
    const minorCagedForms = new Set(aMinorPositions.map((p) => p.cagedForm).filter(Boolean));
    for (const form of ['C', 'A', 'G', 'E', 'D'] as const) {
      assert.ok(minorCagedForms.has(form), `CAGED para A menor deve conter a forma ${form}`);
    }

    const triads = cMajorPositions.filter((p) => p.voicingType === 'triad');
    const stringGroups = new Set(triads.map((t) => t.stringGroup));
    for (const grp of ['1-2-3', '2-3-4', '3-4-5', '4-5-6'] as const) {
      assert.ok(stringGroups.has(grp), `Tríades de C maior devem cobrir o grupo de cordas ${grp}`);
    }

    const inversions = new Set(triads.map((t) => t.inversion));
    assert.ok(inversions.has('Fundamental'), 'Deve incluir tríade em posição Fundamental');
    assert.ok(inversions.has('1ª Inversão'), 'Deve incluir tríade em 1ª Inversão (baixo na 3ª)');
    assert.ok(inversions.has('2ª Inversão'), 'Deve incluir tríade em 2ª Inversão (baixo na 5ª)');

    // Verifica que na 1ª inversão de C maior o baixo é E e na 2ª inversão o baixo é G
    const firstInv = triads.find((t) => t.inversion === '1ª Inversão');
    const secondInv = triads.find((t) => t.inversion === '2ª Inversão');
    assert.equal(firstInv?.bassNote, 'E');
    assert.equal(secondInv?.bassNote, 'G');
  });

  it('6. Soletração enarmônica correta e sem posições duplicadas por acorde', () => {
    const fSharp = TWELVE_GUITAR_ROOTS.find((r) => r.cipher === 'F#')!;
    const bb = TWELVE_GUITAR_ROOTS.find((r) => r.enharmonic === 'Bb')!;
    const c = TWELVE_GUITAR_ROOTS.find((r) => r.cipher === 'C')!;

    assert.deepEqual(spellChordNotes(fSharp, GUITAR_CHORD_FORMULAS.major).notes, ['F#', 'A#', 'C#']);
    assert.deepEqual(spellChordNotes(bb, GUITAR_CHORD_FORMULAS.m7).notes, ['Bb', 'Db', 'F', 'Ab']);
    assert.deepEqual(spellChordNotes(c, GUITAR_CHORD_FORMULAS.dim7).notes, ['C', 'Eb', 'Gb', 'Bbb']);

    // Zero duplicatas de array `frets` dentro do mesmo acorde (root + family + tuning)
    for (const family of GUITAR_FAMILY_LIST) {
      for (const root of TWELVE_GUITAR_ROOTS) {
        const items = generateGuitarPositionsForChord(root.cipher, family.id, 'standard');
        const seen = new Set<string>();
        for (const item of items) {
          const key = item.frets.join(',');
          assert.equal(seen.has(key), false, `Shape duplicado em ${item.symbol}: ${key}`);
          seen.add(key);
        }
      }
    }
  });

  it('7. Frequências de áudio correspondem exatamente às notas MIDI calculadas (A4 = 440 Hz)', () => {
    const a4 = resolveGuitarNoteAtFret(5, 5, 'standard'); // 1ª corda (E4) + 5 casas = A4
    assert.equal(a4.note, 'A');
    assert.equal(a4.octave, 4);
    assert.equal(a4.midi, 69);
    assert.equal(a4.frequencyHz, 440);

    const e2 = resolveGuitarNoteAtFret(0, 0, 'standard');
    assert.equal(e2.midi, 40);
    assert.ok(Math.abs(e2.frequencyHz - 82.41) < 0.05);
  });

  it('8. Filtros de busca e compatibilidade retroativa com GUITAR_CHORDS_LIBRARY funcionam corretamente', () => {
    const hendrixChords = searchGuitarChords({ query: 'hendrix', root: 'E', familyId: '7#9' });
    assert.ok(hendrixChords.length >= 2);
    assert.ok(hendrixChords.every((c) => c.familyId === '7#9' && c.root === 'E'));

    const agudaMaj7 = searchGuitarChords({ root: 'G', familyId: 'maj7', region: 'aguda' });
    assert.ok(agudaMaj7.length >= 1);
    assert.ok(agudaMaj7.every((c) => c.region === 'aguda'));

    const drop2G7 = searchGuitarChords({ root: 'G', familyId: '7', voicingType: 'drop2' });
    assert.ok(drop2G7.length >= 1);

    assert.ok(GUITAR_CHORDS_LIBRARY.length >= 24, 'GUITAR_CHORDS_LIBRARY retrocompatível deve estar populada');
    const dropDCat = buildFullGuitarCatalog('drop-d');
    assert.ok(dropDCat.length >= 1500);
  });
});
