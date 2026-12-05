import React from 'react';
import { ChordShapeData } from '../types/chordTypes';
import { ChordDiagram as BaseChordDiagram } from '../../../components/chords/ChordDiagram';

interface LibraryChordDiagramProps {
  chord: ChordShapeData;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const ChordDiagram: React.FC<LibraryChordDiagramProps> = ({ chord, size = 'md' }) => {
  const adaptedChord = {
    ...chord,
    formula: Array.isArray(chord.formula) ? chord.formula.join(' - ') : chord.formula,
  };

  return (
    <BaseChordDiagram
      chord={adaptedChord}
      size={size}
      showDetails={true}
      showAudio={true}
      showTitle={true}
      showFingerLegend={false}
    />
  );
};
