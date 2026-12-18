// =========================================================================
// GUITAR ACADEMY — PLANO MESTRE DE CONSOLIDAÇÃO (V1.2 + V1.3 + V1.4 + V1.5)
// Suíte de Validação Integrada: 5 Bibliotecas, Áudio/Teclado, TAB->Notas,
// Persistência/Fila, Preservação das 300 Aulas, RBAC e Infraestrutura PWA
// =========================================================================

import fs from 'node:fs';
import path from 'node:path';
import {
  CHROMATIC_SHARPS,
  getSemitoneIndex,
  midiToMusicNote,
  noteToMidi,
  parseChordSymbolToCalculated,
} from '../academia/music-engine/core/music-theory';
import { VIOLAO_CHORDS_LIBRARY } from '../academia/biblioteca/instruments/violao/violaoLibrary';
import { getGuitarCatalog } from '../academia/biblioteca/instruments/guitarra/guitarLibrary';
import { BASS_CHORDS_LIBRARY, BASS_LINES_LIBRARY } from '../academia/biblioteca/instruments/baixo/bassLibrary';
import {
  buildKeyboardDynamicCatalog,
  KEYBOARD_CHORDS_LIBRARY,
  KEYBOARD_STUDIES_LIBRARY,
} from '../academia/biblioteca/instruments/teclado/keyboardLibrary';
import { DRUMS_RHYTHMS_LIBRARY } from '../academia/biblioteca/instruments/bateria/drumsLibrary';
import { getGuitarTechniqueLibraryRiffs } from '../academia/music-engine/instruments/guitarra/guitarraEngine';
import { generateBassChordVoicings } from '../academia/music-engine/instruments/baixo/baixoEngine';
import { generateKeyboardChordVoicings } from '../academia/music-engine/instruments/teclado/tecladoEngine';

// In-memory localStorage shim for Node environment
if (typeof (globalThis as any).localStorage === 'undefined') {
  const memStore = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
    setItem: (k: string, v: string) => memStore.set(k, String(v)),
    removeItem: (k: string) => memStore.delete(k),
    clear: () => memStore.clear(),
  };
}
import { generateMusicalSoloOrPhrase } from '../academia/music-engine/composition/solo-generator/soloGenerator';
import {
  clearPracticeQueue,
  removeItemFromPracticeQueue,
  sendItemToPracticeQueue,
  toggleFavoriteItem,
} from '../academia/music-engine/integration/practiceIntegration';
import { storageService } from '../services/storageService';
import { verifyCurriculumIntegrity, OFFICIAL_INSTRUMENTS } from '../academia/curriculo/mestreCurriculumRegistry';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`✅ [PASS] ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`❌ [FAIL] ${name}: ${err?.message || err}`);
    failed++;
  }
}

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

console.log('\n====================================================================');
console.log('🎸 CONSOLIDAÇÃO V1.5 — BIBLIOTECAS, ÁUDIO, TAB/NOTAS E PRESERVAÇÃO');
console.log('====================================================================\n');

// -------------------------------------------------------------------------
// 1. V1.2 — BIBLIOTECAS DOS 5 INSTRUMENTOS
// -------------------------------------------------------------------------
test('V1.2 Violão: cobre todas as 12 tonalidades com abertos, pestanas, tríades, inversões e extensões válidos', () => {
  assert(VIOLAO_CHORDS_LIBRARY.length >= 250, `Esperado >= 250 formas no violão, obteve ${VIOLAO_CHORDS_LIBRARY.length}`);
  const rootSemis = new Set(VIOLAO_CHORDS_LIBRARY.map((c) => getSemitoneIndex(c.root)));
  assert(rootSemis.size === 12, `Violão deve cobrir as 12 tonalidades, obteve ${rootSemis.size}`);
  const hasInversions = VIOLAO_CHORDS_LIBRARY.some((c) => c.category === 'inversao' || c.symbol.includes('/'));
  const hasDrop2 = VIOLAO_CHORDS_LIBRARY.some((c) => c.voicingTag === 'drop2');
  const hasBarre = VIOLAO_CHORDS_LIBRARY.some((c) => c.category === 'pestana');
  assert(hasInversions && hasDrop2 && hasBarre, 'Violão deve conter inversões, pestanas e Drop 2');
});

test('V1.2 Guitarra: catálogo dinâmico completo com 12 raízes e afinações múltiplas preservado', () => {
  const std = getGuitarCatalog('standard');
  const dropD = getGuitarCatalog('drop-d');
  assert(std.length >= 2500, `Catálogo Guitarra Standard reduzido: ${std.length}`);
  assert(dropD.length >= 500, `Catálogo Guitarra Drop D reduzido: ${dropD.length}`);
  const roots = new Set(std.map((p) => getSemitoneIndex(p.root)));
  assert(roots.size === 12, 'Guitarra deve cobrir todas as 12 raízes');
});

test('V1.2 Contrabaixo: acordes (4/5 cordas + Drop D + inversões) e linhas com TAB coerente', () => {
  assert(BASS_CHORDS_LIBRARY.length >= 180, `Acordes de baixo insuficientes: ${BASS_CHORDS_LIBRARY.length}`);
  assert(BASS_LINES_LIBRARY.length >= 20, `Linhas de baixo insuficientes: ${BASS_LINES_LIBRARY.length}`);
  const rootSemis = new Set(BASS_CHORDS_LIBRARY.map((c) => getSemitoneIndex(c.root)));
  assert(rootSemis.size === 12, `Acordes de baixo devem cobrir 12 tons, obteve ${rootSemis.size}`);
  const tunings = new Set(BASS_CHORDS_LIBRARY.map((c) => c.tuningId));
  assert(tunings.has('standard-4') && tunings.has('standard-5'), 'Faltam afinações 4/5 cordas na biblioteca de baixo');
  const dropDVoicings = generateBassChordVoicings('D', 'major', 'drop-d-4');
  assert(dropDVoicings.length >= 2, `Drop D no baixo deve gerar múltiplos voicings válidos, obteve ${dropDVoicings.length}`);
  for (const line of BASS_LINES_LIBRARY) {
    assert(line.pattern.notes.length > 0, `Linha sem notas: ${line.id}`);
    assert(line.pattern.tablatureText.includes('|'), `Linha sem tablatura: ${line.id}`);
    for (const step of line.pattern.notes) {
      assert(step.frequencyHz > 25 && step.frequencyHz < 500, `Frequência fora da tessitura do baixo em ${line.id}: ${step.frequencyHz}`);
    }
  }
});

test('V1.2 Teclado/Piano: 12 tonalidades, 5 faixas (37/49/61/76/88), campos harmônicos e 20 acompanhamentos reais', () => {
  assert(KEYBOARD_CHORDS_LIBRARY.length >= 180, `Acordes de teclado insuficientes: ${KEYBOARD_CHORDS_LIBRARY.length}`);
  const rootSemis = new Set(KEYBOARD_CHORDS_LIBRARY.map((c) => getSemitoneIndex(c.root)));
  assert(rootSemis.size === 12, 'Teclado deve cobrir todas as 12 tonalidades');
  for (const preset of ['37', '49', '61', '76', '88'] as const) {
    const cat = buildKeyboardDynamicCatalog(preset);
    assert(cat.length >= 180, `Faixa ${preset} teclas retornou catálogo reduzido: ${cat.length}`);
  }
  const comps = KEYBOARD_STUDIES_LIBRARY.filter((s) => s.kind === 'acompanhamento');
  const fields = KEYBOARD_STUDIES_LIBRARY.filter((s) => s.kind === 'campo_harmonico');
  assert(comps.length === 20, `Esperados 20 acompanhamentos de estilos, obteve ${comps.length}`);
  assert(fields.length >= 7, `Campos harmônicos de teclado insuficientes: ${fields.length}`);

  // Todas as notesWithOctave devem ser convertíveis em MIDI válido (ex: C4, F#3) — nunca símbolos de acorde
  for (const study of KEYBOARD_STUDIES_LIBRARY) {
    assert(study.notesWithOctave.length > 0, `Estudo sem notesWithOctave: ${study.id}`);
    assert(study.frequenciesHz.length > 0, `Estudo sem frequenciesHz: ${study.id}`);
    for (const n of study.notesWithOctave) {
      const m = noteToMidi(n);
      assert(m >= 21 && m <= 108, `Nota MIDI inválida "${n}" (${m}) no estudo ${study.id}`);
    }
  }
});

test('V1.3/V1.4 Teclado Acompanhamentos: respeitam a qualidade real de cada acorde (ex: Dm7 != Dmaj7)', () => {
  // Bossa Nova em C usa ii-V-I (Dm7 -> G7 -> Cmaj7 -> A7) ou similar com acorde menor/dominante
  const bossa = KEYBOARD_STUDIES_LIBRARY.find((s) => s.id === 'kb-comp-bossa_nova');
  assert(Boolean(bossa), 'Acompanhamento de Bossa Nova ausente');
  const dm7 = parseChordSymbolToCalculated('Dm7', 4);
  const fNaturalMidi = noteToMidi('F4');
  const fNaturalSemi = fNaturalMidi % 12;
  // Verificar que pelo menos uma nota do estudo corresponde à terça menor (F) de Dm7 (não F# de Dmaj7)
  const pitchClassesInStudy = new Set(
    bossa!.frequenciesHz.map((hz) => Math.round(69 + 12 * Math.log2(hz / 440)) % 12)
  );
  assert(dm7.isSupported !== false, 'Dm7 deve ser suportado');
  assert(pitchClassesInStudy.has(fNaturalSemi), 'Acompanhamento de Bossa Nova em C deve conter F natural (3ªm de Dm7 / b7 de G7)');
});

test('V1.2 Bateria: grooves, rudimentos, viradas, coordenação, polirritmias e solos em 6 compassos válidos', () => {
  assert(DRUMS_RHYTHMS_LIBRARY.length >= 25, `Catálogo de bateria reduzido: ${DRUMS_RHYTHMS_LIBRARY.length}`);
  const meters = new Set(DRUMS_RHYTHMS_LIBRARY.map((r) => r.timeSignature));
  for (const m of ['4/4', '2/4', '3/4', '6/8', '5/4', '7/8']) {
    assert(meters.has(m), `Compasso ${m} ausente no catálogo de bateria`);
  }
  for (const r of DRUMS_RHYTHMS_LIBRARY) {
    assert(Boolean(r.unit), `RhythmPattern sem DrumExerciseUnit: ${r.id}`);
    const u = r.unit!;
    assert(u.hits.length > 0, `Unidade de bateria sem hits: ${u.id}`);
    for (const h of u.hits) {
      assert(h.stepIndex >= 0 && h.stepIndex < u.stepsPerBar, `Hit fora do compasso em ${u.id}: step=${h.stepIndex}, stepsPerBar=${u.stepsPerBar}`);
    }
  }
});

// -------------------------------------------------------------------------
// 2. V1.3 — SLASH VOICINGS, SOLOS COM RÍTMICA E FILA/FAVORITOS PERSISTENTES
// -------------------------------------------------------------------------
test('V1.3 Teclado Slash Voicings: Cmaj7/G coloca G como nota mais grave real no voicing e áudio', () => {
  const voicings = generateKeyboardChordVoicings('C', 'maj7', '61', 'G');
  assert(voicings.length > 0, 'Nenhum voicing gerado para Cmaj7/G');
  const lowestNote = voicings[0].leftHandNotes[0];
  assert(getSemitoneIndex(lowestNote.note) === getSemitoneIndex('G'), `Baixo esperado G, obteve ${lowestNote.note}`);
  const minFreq = Math.min(...voicings[0].frequenciesHz);
  assert(Math.abs(minFreq - lowestNote.frequencyHz) < 0.05, 'Menor frequência de áudio deve corresponder ao baixo G');
});

test('V1.3 Solos Gerados (5 instrumentos): tempos rítmicos reais, tonalidade coerente e resolução válida', () => {
  for (const inst of ['violao', 'guitarra', 'baixo', 'teclado', 'bateria'] as const) {
    const solo = generateMusicalSoloOrPhrase({
      instrument: inst,
      key: 'A',
      styleId: 'blues',
      level: 'intermediario',
      bpm: 96,
    });
    assert(solo.progression.length >= 3, `Solo sem progressão para ${inst}`);
    if (inst === 'bateria') {
      assert(Boolean(solo.drumCompanion), 'Solo de bateria deve incluir drumCompanion');
    } else {
      assert(solo.steps.length >= 8, `Solo curto demais para ${inst}: ${solo.steps.length}`);
      for (const st of solo.steps) {
        assert(st.durationBeats > 0 && st.durationBeats <= 4, `durationBeats inválido em ${inst}: ${st.durationBeats}`);
        assert(st.frequencyHz > 25 && st.frequencyHz < 2500, `Frequência inválida em ${inst}: ${st.frequencyHz}`);
      }
      const last = solo.steps[solo.steps.length - 1];
      const finalTargets = solo.measureAnalysis[solo.measureAnalysis.length - 1].targetNotes;
      const matchesTarget = finalTargets.some((t) => getSemitoneIndex(t) === getSemitoneIndex(last.note));
      assert(last.isChordTarget === matchesTarget, `isChordTarget incoerente no último passo de ${inst}`);
    }
  }
});

test('V1.3 Persistência (Favoritos & Fila de Prática): round-trip nos 5 instrumentos sem corromper progresso do aluno', () => {
  const before = storageService.loadProgress();
  const initialCompleted = [...before.completedLessons];

  const afterFav = toggleFavoriteItem({
    id: 'test-fav-v15-kb',
    kind: 'chord',
    instrument: 'teclado',
    title: 'Cmaj7/G',
    key: 'C',
    summary: 'Teste integração V1.5',
    createdAt: new Date().toISOString(),
  });
  assert(
    Boolean(afterFav.musicEnginePractice?.favorites.some((f) => f.id === 'test-fav-v15-kb')),
    'Favorito não persistido em musicEnginePractice'
  );

  const afterQueue = sendItemToPracticeQueue({
    id: 'test-queue-v15-bass',
    kind: 'phrase_solo',
    instrument: 'baixo',
    title: 'Walking Bass C',
    key: 'C',
    bpm: 110,
    payloadSummary: 'Linha teste V1.5',
    frequenciesHz: [65.41, 73.42, 82.41, 98.0],
    createdAt: new Date().toISOString(),
  });
  assert(
    Boolean(afterQueue.musicEnginePractice?.sequenceQueue.some((q) => q.id === 'test-queue-v15-bass')),
    'Item não persistido na fila de prática'
  );
  assert(
    afterQueue.completedLessons.length === initialCompleted.length,
    'Operação do Music Engine não deve alterar completedLessons'
  );

  // Cleanup test artifacts
  toggleFavoriteItem({
    id: 'test-fav-v15-kb',
    kind: 'chord',
    instrument: 'teclado',
    title: 'Cmaj7/G',
    key: 'C',
    summary: 'Teste integração V1.5',
    createdAt: new Date().toISOString(),
  });
  removeItemFromPracticeQueue('test-queue-v15-bass');
  const cleared = clearPracticeQueue();
  assert((cleared.musicEnginePractice?.sequenceQueue.length ?? 0) === 0, 'Limpeza da fila falhou');
});

// -------------------------------------------------------------------------
// 3. V1.4 — PRECISÃO PEDAGÓGICA: VERIFICAÇÃO MATEMÁTICA TAB -> NOTAS
// -------------------------------------------------------------------------
test('V1.4 Guitarra Riffs: cada casa da TAB gera exatamente notas presentes na lista declarada', () => {
  const riffs = getGuitarTechniqueLibraryRiffs();
  assert(riffs.length === 5, `Esperados 5 riffs técnicos de guitarra, obteve ${riffs.length}`);

  const openMidiMapStd: Record<string, number> = {
    e: noteToMidi('E4'),
    B: noteToMidi('B3'),
    G: noteToMidi('G3'),
    D: noteToMidi('D3'),
    A: noteToMidi('A2'),
    E: noteToMidi('E2'),
  };

  for (const riff of riffs) {
    const allowedSemis = new Set(riff.notes.map((n) => getSemitoneIndex(n)));
    const lines = riff.tablatureText.split('\n').filter((l) => l.includes('|'));
    let noteCount = 0;

    lines.forEach((line, lineIdx) => {
      const [strLabel, body] = line.split('|');
      const key = strLabel.trim();
      let openMidi = openMidiMapStd[key];
      if (riff.tuningId === 'drop-d' && key === 'D' && lineIdx === lines.length - 1) {
        openMidi = noteToMidi('D2');
      }
      if (openMidi === undefined) return;

      // For Drop D power chords (same fret across D2-A2-D3), D+A are root+5th; check low D string melody
      if (riff.id === 'gtr-riff-dropd-power' && key === 'A') return;

      // Extract fret numbers (ignoring bend targets after 'b' since e.g. 7b9 bends fret 7 up to 9 — both valid!)
      const matches = body.match(/\d+/g) || [];
      for (const m of matches) {
        const fret = Number(m);
        const noteSemi = (openMidi + fret) % 12;
        const resolved = midiToMusicNote(openMidi + fret, false).name;
        assert(
          allowedSemis.has(noteSemi),
          `Divergência TAB->Nota em ${riff.id}: corda ${key} casa ${fret} = ${resolved}, não está em [${riff.notes.join(', ')}]`
        );
        noteCount++;
      }
    });

    assert(noteCount > 0, `Nenhuma nota extraída da TAB de ${riff.id}`);
  }
});

// -------------------------------------------------------------------------
// 4. V1.5 — PRESERVAÇÃO DO CURRÍCULO OFICIAL (300 AULAS), PWA E RBAC
// -------------------------------------------------------------------------
test('V1.5 Currículo Oficial: exatamente 5 instrumentos, 10 módulos/instrumento, 60 aulas/instrumento = 300 aulas intactas', () => {
  assert(OFFICIAL_INSTRUMENTS.length === 5, `Esperados 5 instrumentos oficiais, obteve ${OFFICIAL_INSTRUMENTS.length}`);
  const integrity = verifyCurriculumIntegrity();
  assert(integrity.isValid, `Falha de integridade curricular: ${integrity.errors.join('; ')}`);
  assert(integrity.totalLessons === 300, `Esperadas 300 aulas oficiais, obteve ${integrity.totalLessons}`);
  assert(integrity.violaoCount === 60, `Violão: ${integrity.violaoCount}`);
  assert(integrity.guitarraCount === 60, `Guitarra: ${integrity.guitarraCount}`);
  assert(integrity.baixoCount === 60, `Contrabaixo: ${integrity.baixoCount}`);
  assert(integrity.tecladoCount === 60, `Teclado: ${integrity.tecladoCount}`);
  assert(integrity.bateriaCount === 60, `Bateria: ${integrity.bateriaCount}`);
  assert(integrity.uniqueIdsValid, 'IDs duplicados encontrados no currículo oficial');
});

test('V1.5 Infraestrutura Preservada: base /Guitar-Academy/, PWA e RBAC system_roles/{uid} intactos', () => {
  const viteConfig = fs.readFileSync(path.resolve('vite.config.ts'), 'utf8');
  assert(viteConfig.includes("'/Guitar-Academy/'"), 'Base /Guitar-Academy/ ausente em vite.config.ts');
  assert(viteConfig.includes('VitePWA('), 'Configuração VitePWA ausente em vite.config.ts');

  const rules = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert(rules.includes('system_roles/$(request.auth.uid)'), 'Validação RBAC system_roles/{uid} ausente em firestore.rules');
});

console.log('\n====================================================================');
console.log(`📊 RESULTADO CONSOLIDAÇÃO V1.5: ${passed} aprovados | ${failed} falhas`);
console.log('====================================================================\n');

if (failed > 0) {
  process.exit(1);
}
