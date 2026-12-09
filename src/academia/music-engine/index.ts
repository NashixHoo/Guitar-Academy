// =========================================================================
// GUITAR ACADEMY — MUSIC ENGINE V1.0
// Exportação unificada modular (Core, Instrumentos, Composição, Estilos, Áudio, Validação, Prática)
// =========================================================================

export * from './types';
export * from './core/music-theory';
export * from './validation/musicalValidator';
export * from './instruments/violao/violaoEngine';
export * from './instruments/guitarra/guitarraEngine';
export * from './instruments/baixo/baixoEngine';
export * from './instruments/teclado/tecladoEngine';
export * from './instruments/bateria/bateriaEngine';
export * from './styles/stylesCatalog';
export * from './composition/phrase-builder/phraseBuilder';
export * from './composition/solo-generator/soloGenerator';
export * from './composition/improvisation/improvisationEngine';
export * from './audio/musicEngineAudio';
export * from './integration/practiceIntegration';
