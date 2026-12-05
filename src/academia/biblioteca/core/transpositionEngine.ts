import { transposeNote } from './musicTheory';
import { ChordShapeData } from '../types/chordTypes';

export function transposeChordShape(shape: ChordShapeData, semitones: number): ChordShapeData {
  const newRoot = transposeNote(shape.root, semitones);
  const newSymbol = shape.symbol.replace(/^[A-G](#|b)?/, newRoot);
  const newNotes = shape.notes.map((n) => transposeNote(n, semitones));
  const newNotesPt = newNotes.map((n) => n); // note name mapping handled by ui if needed

  return {
    ...shape,
    id: `${newSymbol.toLowerCase()}-${shape.category}-${Math.abs(semitones)}`,
    symbol: newSymbol,
    root: newRoot,
    notes: newNotes,
    notesPt: newNotesPt,
  };
}
