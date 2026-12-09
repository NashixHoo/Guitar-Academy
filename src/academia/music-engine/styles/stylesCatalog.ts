import { MusicalStyleDefinition, MusicChordQualityId, MusicInstrumentId, SkillLevelId } from '../types';
import { buildProgressionInKey } from '../core/progressions/progressionEngine';
import { getSemitoneIndex, normalizeNoteName, semitoneToNoteName, shouldPreferFlats } from '../core/notes/noteTheory';
import { calculateChord } from '../core/chords/chordTheory';

export const MUSICAL_STYLES_CATALOG: MusicalStyleDefinition[] = [
  {
    id: 'groove_funk',
    namePt: 'Groove / Funk',
    category: 'jazz_blues_soul',
    typicalBpmRange: [92, 114],
    typicalTimeSignatures: ['4/4'],
    harmonicTraits: ['Vamps em m7 e 9', 'Acordes de 7#9 e 13', 'Ênfase rítmica em semicolcheias'],
    recommendedProgressions: [['i7', 'IV7'], ['i7', 'bVII7', 'IV7', 'i7']],
    recommendedScaleIds: ['dorian', 'pentatonic_minor', 'mixolydian'],
    rhythmicFeel: 'Semicolcheias sincopadas (16th-note pocket) com acento nos contratempos',
    instrumentApplications: {
      violao: { focus: 'Levadas percussivas com abafamento de mão esquerda', techniques: ['abafamento', 'batedeira'], voicingOrGrooveHint: 'Use tríades agudas nas cordas 1-3 para não embolar.' },
      guitarra: { focus: 'Double-stops, acordes 9 e 7#9 secos ("chicken scratch")', techniques: ['alternate_picking', 'slide'], voicingOrGrooveHint: 'Voicings cortados nas cordas 1-4 com palhetada constante.' },
      baixo: { focus: 'Slap & Pop, ghost notes e linhas sincopadas na fundamental/oitava', techniques: ['slap_pop', 'ghost_notes'], voicingOrGrooveHint: 'Trave o ataque do bumbo com o polegar e acentue o pop na oitava.' },
      teclado: { focus: 'Clavinet / Rhodes em acordes staccato m9 e 13', techniques: ['voicing_staccato', 'comping'], voicingOrGrooveHint: 'Ataques curtos no contratempo deixando espaço para baixo e bateria.' },
      bateria: { focus: 'Chimbal em semicolcheias com ghost notes leves na caixa', techniques: ['ghost_notes', 'hihat_barks'], voicingOrGrooveHint: 'Mantenha dinâmica baixa nas notas fantasmas e backbeat firme em 2 e 4.' },
    },
  },
  {
    id: 'soul_rnb',
    namePt: 'Soul / R&B',
    category: 'jazz_blues_soul',
    typicalBpmRange: [68, 96],
    typicalTimeSignatures: ['4/4', '6/8'],
    harmonicTraits: ['Tétrades m9, maj9 e 11', 'Inversões slash (IV/V)', 'Acordes de passagem diminutos'],
    recommendedProgressions: [['Imaj7', 'iii7', 'vi7', 'ii7'], ['ii7', 'V7', 'Imaj7', 'VI7']],
    recommendedScaleIds: ['pentatonic_major', 'dorian', 'major'],
    rhythmicFeel: 'Swing leve de semicolcheia ("laid-back pocket")',
    instrumentApplications: {
      violao: { focus: 'Condução suave com extensões maj9 e m9', techniques: ['dedilhado', 'hammer_on'], voicingOrGrooveHint: 'Ornamente terças e quintas com ligados expressivos.' },
      guitarra: { focus: 'Double-stops melódicos estilo Neo-Soul', techniques: ['hammer_on', 'slide', 'vibrato'], voicingOrGrooveHint: 'Misture tríades nas cordas centrais com ligados pentatônicos.' },
      baixo: { focus: 'Linhas cantadas com slides ascendentes e dinâmica controlada', techniques: ['pizzicato', 'slides'], voicingOrGrooveHint: 'Use notas de passagem pentatônicas ligando os graus.' },
      teclado: { focus: 'Shell voicings e aberturas em terças/nonas no piano elétrico', techniques: ['shell_voicings', 'voice_leading'], voicingOrGrooveHint: 'Conduza 3ª e 7ª com saltos mínimos.' },
      bateria: { focus: 'Groove relaxado atrás do pulso (laid back) com aro/caixa cheia', techniques: ['laid_back', 'ghost_notes'], voicingOrGrooveHint: 'Evite antecipar o tempo 2 e 4.' },
    },
  },
  {
    id: 'jazz',
    namePt: 'Jazz',
    category: 'jazz_blues_soul',
    typicalBpmRange: [105, 190],
    typicalTimeSignatures: ['4/4', '3/4'],
    harmonicTraits: ['Ciclos ii-V-I', 'Dominantes alterados e SubV7', 'Voicings Drop 2/3 e Shell'],
    recommendedProgressions: [['ii7', 'V7', 'Imaj7', 'VI7'], ['iiø7', 'V7(b9)', 'i7', 'IV7']],
    recommendedScaleIds: ['dorian', 'mixolydian', 'altered', 'melodic_minor'],
    rhythmicFeel: 'Colcheias com swing (tercinado) e condução no prato ride',
    instrumentApplications: {
      violao: { focus: 'Chord-melody e Drop 2 em fingerstyle', techniques: ['drop2', 'walking_chord'], voicingOrGrooveHint: 'Realce a ponta aguda como melodia.' },
      guitarra: { focus: 'Shell voicings, Drop 2, frases bebop conectando 3ª e 7ª', techniques: ['legato', 'alternate_picking'], voicingOrGrooveHint: 'Resolva notas-guia na mudança de cada compasso.' },
      baixo: { focus: 'Walking bass contínuo em semínimas (1-3-5-aprox.)', techniques: ['walking_bass'], voicingOrGrooveHint: 'Toque com som encorpado e articulação ligada.' },
      teclado: { focus: 'Comping sincopado com voicings rootless e Drop 2', techniques: ['rootless', 'drop2'], voicingOrGrooveHint: 'Mão esquerda sustenta 3ª e 7ª enquanto a direita improvisa.' },
      bateria: { focus: 'Ride swing ("ding-ding-a-ding"), chimbal em 2 e 4 e comping', techniques: ['ride_swing', 'independencia'], voicingOrGrooveHint: 'Mantenha o prato de condução leve e fluido.' },
    },
  },
  {
    id: 'blues',
    namePt: 'Blues',
    category: 'jazz_blues_soul',
    typicalBpmRange: [65, 125],
    typicalTimeSignatures: ['4/4', '12/8'],
    harmonicTraits: ['Acordes dominantes I7–IV7–V7', 'Turnarounds cromáticos', 'Choque entre 3ª maior e b3'],
    recommendedProgressions: [['I7', 'IV7', 'I7', 'V7']],
    recommendedScaleIds: ['blues', 'pentatonic_minor', 'mixolydian'],
    rhythmicFeel: 'Shuffle tercinado ou slow blues 12/8',
    instrumentApplications: {
      violao: { focus: 'Blues acústico com baixo alternado e turnarounds nas cordas primas', techniques: ['fingerstyle', 'slide'], voicingOrGrooveHint: 'Combine bordão no tempo forte com acordes 7/9.' },
      guitarra: { focus: 'Bends de 1 tom e 1/4 de tom, vibrato largo e pergunta/resposta', techniques: ['bend', 'vibrato', 'slide'], voicingOrGrooveHint: 'Mire na terça maior quando o acorde entrar e use a blue note como tensão.' },
      baixo: { focus: 'Shuffle walking e padrão 1-3-5-6-b7', techniques: ['walking_bass', 'pizzicato'], voicingOrGrooveHint: 'Sustente o balanço tercinado junto ao prato ride.' },
      teclado: { focus: 'Acordes 7/13 com glissandos e ornamentos em b3→3', techniques: ['comping', 'grace_notes'], voicingOrGrooveHint: 'Ataque tercinado respondendo ao vocal.' },
      bateria: { focus: 'Shuffle no chimbal/ride e acentuação constante de caixa no 2 e 4', techniques: ['shuffle', 'dinamica'], voicingOrGrooveHint: 'Controle a dinâmica para crescer no último compasso do turnaround.' },
    },
  },
  {
    id: 'samba',
    namePt: 'Samba',
    category: 'brasileiro',
    typicalBpmRange: [88, 124],
    typicalTimeSignatures: ['2/4'],
    harmonicTraits: ['Baixaria melódica invertida', 'ii-V-I com extensões 6/9 e 7(b13)', 'Dominantes secundárias'],
    recommendedProgressions: [['Imaj7', 'VI7', 'ii7', 'V7']],
    recommendedScaleIds: ['major', 'mixolydian', 'harmonic_minor'],
    rhythmicFeel: 'Binário 2/4 com acento surdo de segunda e síncope de semicolcheias',
    instrumentApplications: {
      violao: { focus: 'Polegar conduzindo baixaria e dedos I-M-A no telecoteco', techniques: ['baixaria', 'pima'], voicingOrGrooveHint: 'Use inversões com 3ª no baixo para linhas escalares.' },
      guitarra: { focus: 'Levadas curtas de 4 cordas e condução melódica limpa', techniques: ['alternate_picking', 'legato'], voicingOrGrooveHint: 'Timbre limpo com médio-agudo definido.' },
      baixo: { focus: 'Acento de surdo (5ª grave no 1, tônica no 2) com antecipação', techniques: ['groove', 'pizzicato'], voicingOrGrooveHint: 'Sinta a marcação do tempo 2 mais pesada que o 1.' },
      teclado: { focus: 'Comping sincopado imitando levada de tamborim e baixaria na esquerda', techniques: ['comping', 'inversoes'], voicingOrGrooveHint: 'Deixe a mão esquerda simular o surdo.' },
      bateria: { focus: 'Bumbo no padrão de surdo, aro/caixa no partido-alto e chimbal constante', techniques: ['partido_alto', 'independencia'], voicingOrGrooveHint: 'Equilibre o volume do aro com o bumbo de marcação.' },
    },
  },
  {
    id: 'pagode',
    namePt: 'Pagode',
    category: 'brasileiro',
    typicalBpmRange: [84, 108],
    typicalTimeSignatures: ['2/4'],
    harmonicTraits: ['Acordes 6/9, maj7, m7(11)', 'Progressões em ciclo VI7 → ii7 → V7', 'Caminhos de baixo cromáticos'],
    recommendedProgressions: [['Imaj7', 'VI7', 'ii7', 'V7']],
    recommendedScaleIds: ['major', 'pentatonic_major', 'dorian'],
    rhythmicFeel: 'Swing brasileiro em 2/4 com resposta entre surdo, tantan e repique',
    instrumentApplications: {
      violao: { focus: 'Condução rítmica percussiva com acordes com 6ª e 9ª', techniques: ['dedilhado', 'batida_sincopada'], voicingOrGrooveHint: 'Evite abafar ressonância nas trocas rápidas.' },
      guitarra: { focus: 'Phrases limpas em resposta ao cavaquinho e voicings agudos', techniques: ['slide', 'vibrato'], voicingOrGrooveHint: 'Use frases curtas pentatônicas nos fins de estrofe.' },
      baixo: { focus: 'Groove arredondado dialogando com o tantan e surdo', techniques: ['groove', 'slides'], voicingOrGrooveHint: 'Explore ligados na antecipação da 4ª semicolcheia.' },
      teclado: { focus: 'Base leve em piano/pad com condução de vozes próximas', techniques: ['inversoes', 'voice_leading'], voicingOrGrooveHint: 'Prefira inversões centrais para não competir com o cavaquinho.' },
      bateria: { focus: 'Adaptação do pandeiro, surdo e repique de mão para o kit', techniques: ['groove', 'dinamica'], voicingOrGrooveHint: 'Subdivisões leves no chimbal e bumbo cadenciado.' },
    },
  },
  {
    id: 'bossa_nova',
    namePt: 'Bossa Nova',
    category: 'brasileiro',
    typicalBpmRange: [112, 140],
    typicalTimeSignatures: ['2/4'],
    harmonicTraits: ['maj7, m7, 6/9, 7(b13), m7b5', 'Substituição SubV7', 'Baixo descendente por grau conjunto'],
    recommendedProgressions: [['Imaj7', 'ii7', 'iii7', 'bIII°'], ['ii7', 'V7(b13)', 'Imaj7']],
    recommendedScaleIds: ['major', 'lydian', 'dorian', 'altered'],
    rhythmicFeel: 'Clave da Bossa Nova em colcheias e semicolcheias suaves',
    instrumentApplications: {
      violao: { focus: 'Batida João Gilberto: polegar no pulso e blocos I-M-A na clave', techniques: ['bossa_pima', 'drop2'], voicingOrGrooveHint: 'Toque sem unhas excessivas ou com ataque aveludado.' },
      guitarra: { focus: 'Voicings jazzísticos sem palheta (fingerstyle) ou palheta macia', techniques: ['legato', 'shell_voicings'], voicingOrGrooveHint: 'Priorize 3ª, 7ª e 9ª/13ª na ponta.' },
      baixo: { focus: 'Padrão 1 – 1.5 – 2 com notas longas e sustentação calorosa', techniques: ['pizzicato'], voicingOrGrooveHint: 'Menos notas, máximo peso harmônico.' },
      teclado: { focus: 'Voicings abertos e delicados respeitando a clave na mão direita', techniques: ['shell_voicings', 'drop2'], voicingOrGrooveHint: 'Nunca exagere na dinâmica forte.' },
      bateria: { focus: 'Vassourinhas ou baqueta no aro (sidestick) + chimbal leve', techniques: ['clave_bossa', 'sidestick'], voicingOrGrooveHint: 'Dinâmica pianíssimo a mezzo-piano constante.' },
    },
  },
  {
    id: 'mpb',
    namePt: 'MPB',
    category: 'brasileiro',
    typicalBpmRange: [76, 122],
    typicalTimeSignatures: ['4/4', '2/4', '3/4'],
    harmonicTraits: ['Mistura modal, acordes sus4(9) e slash chords', 'Empréstimo modal', 'Modulações diretas'],
    recommendedProgressions: [['Imaj7', 'IVmaj7', 'iv6', 'Imaj7']],
    recommendedScaleIds: ['major', 'dorian', 'lydian', 'natural_minor'],
    rhythmicFeel: 'Síncope brasileira flexível entre balada, baião e samba-canção',
    instrumentApplications: {
      violao: { focus: 'Arranjo completo (baixo + harmonia + contracanto)', techniques: ['pima', 'pestana'], voicingOrGrooveHint: 'Explore inversões slash para melodizar o baixo.' },
      guitarra: { focus: 'Texturas limpas, arpejos abertos e solos líricos', techniques: ['vibrato', 'bend', 'slide'], voicingOrGrooveHint: 'Busque timbre orgânico e frases cantáveis.' },
      baixo: { focus: 'Contracantos melódicos dialogando com a linha vocal', techniques: ['pizzicato', 'slides'], voicingOrGrooveHint: 'Valorize notas longas com vibrato sutil.' },
      teclado: { focus: 'Piano acústico com condução de vozes e pedais harmônicos', techniques: ['open_spread', 'voice_leading'], voicingOrGrooveHint: 'Use o pedal de sustain de forma limpa nas trocas.' },
      bateria: { focus: 'Acompanhamento dinâmico misturando prato, aro e conduções brasileiras', techniques: ['dinamica', 'groove'], voicingOrGrooveHint: 'Acompanhe a curva emocional da letra.' },
    },
  },
  {
    id: 'sertanejo',
    namePt: 'Sertanejo',
    category: 'pop_worship_country',
    typicalBpmRange: [72, 128],
    typicalTimeSignatures: ['4/4', '3/4', '2/4'],
    harmonicTraits: ['Tríades maiores/menores com add9 e sus4', 'Duetos em terças/sextas', 'Progressões I-V-vi-IV e I-IV-V'],
    recommendedProgressions: [['I', 'V', 'vi', 'IV'], ['I', 'IV', 'V', 'I']],
    recommendedScaleIds: ['major', 'pentatonic_major', 'mixolydian'],
    rhythmicFeel: 'Guarânia (3/4), Vanerão (2/4) ou Pop Sertanejo (4/4)',
    instrumentApplications: {
      violao: { focus: 'Levadas de guarânia, vanera e batida pop sertaneja', techniques: ['batida_pop', 'duetos'], voicingOrGrooveHint: 'Mantenha pulso percussivo firme no pulso.' },
      guitarra: { focus: 'Duetos em terças e sextas (viola caipira / country bend)', techniques: ['bend', 'slide', 'double_stop'], voicingOrGrooveHint: 'Timbre crunch leve com compressão.' },
      baixo: { focus: 'Condução firme Tônica–Quinta no vanerão e notas de apoio na balada', techniques: ['pizzicato', 'groove'], voicingOrGrooveHint: 'Apoie a troca dos acordes no tempo 1.' },
      teclado: { focus: 'Piano + acordeon/pad preenchendo o médio harmônico', techniques: ['close', 'arpejos'], voicingOrGrooveHint: 'Arpeje na entrada das estrofes.' },
      bateria: { focus: 'Viradas de caixa/toms marcando refrão e condução limpa no chimbal', techniques: ['groove', 'virada'], voicingOrGrooveHint: 'Segure a dinâmica na estrofe e abra o chimbal no refrão.' },
    },
  },
  {
    id: 'country',
    namePt: 'Country',
    category: 'pop_worship_country',
    typicalBpmRange: [95, 145],
    typicalTimeSignatures: ['4/4', '2/4'],
    harmonicTraits: ['I-IV-V com 6ª e add9', 'Alternância major/minor pentatonic', 'Double-stops e pedal steel bends'],
    recommendedProgressions: [['I', 'IV', 'V', 'I'], ['I', 'V', 'vi', 'IV']],
    recommendedScaleIds: ['pentatonic_major', 'mixolydian', 'blues'],
    rhythmicFeel: 'Train beat / Boom-chick em 2/4 e 4/4',
    instrumentApplications: {
      violao: { focus: 'Boom-chick alternando baixo na fundamental e quinta', techniques: ['travis_picking', 'palhetada'], voicingOrGrooveHint: 'Use palhetada firme nos graves no tempo 1 e 3.' },
      guitarra: { focus: 'Hybrid picking (chicken pickin), double-stops e bends oblíquos', techniques: ['bend', 'hybrid_picking', 'slide'], voicingOrGrooveHint: 'Timbre Telecaster brilhante com slapback curto.' },
      baixo: { focus: 'Root–Fifth alternado bem definido', techniques: ['pizzicato'], voicingOrGrooveHint: 'Toque notas curtas e articuladas.' },
      teclado: { focus: 'Piano honky-tonk com apogiaturas em terças', techniques: ['grace_notes', 'close'], voicingOrGrooveHint: 'Ornamentos rápidos de b3→3.' },
      bateria: { focus: 'Train beat na caixa com acentos alternados e bumbo em 1 e 3', techniques: ['train_beat', 'single_stroke'], voicingOrGrooveHint: 'Controle os toques fantasmas na caixa.' },
    },
  },
  {
    id: 'rock',
    namePt: 'Rock',
    category: 'rock_metal',
    typicalBpmRange: [100, 138],
    typicalTimeSignatures: ['4/4'],
    harmonicTraits: ['Power chords (5ª) e tríades abertas', 'Acordes de empréstimo bVII e bVI', 'Riffs pentatônicos'],
    recommendedProgressions: [['I', 'bVII', 'IV', 'I'], ['I', 'V', 'vi', 'IV']],
    recommendedScaleIds: ['pentatonic_minor', 'natural_minor', 'mixolydian', 'blues'],
    rhythmicFeel: 'Colcheias diretas (straight 8ths) com backbeat forte em 2 e 4',
    instrumentApplications: {
      violao: { focus: 'Acordes abertos com pegada forte em palhetada', techniques: ['batida_rock'], voicingOrGrooveHint: 'Acentue o 2 e 4 simulando a caixa.' },
      guitarra: { focus: 'Power chords, riffs pentatônicos, bends e vibrato', techniques: ['bend', 'vibrato', 'alternate_picking', 'slide'], voicingOrGrooveHint: 'Equilibre palm mute nos versos com acordes abertos no refrão.' },
      baixo: { focus: 'Condução em colcheias com palheta ou dedos cravados no bumbo', techniques: ['groove', 'pizzicato'], voicingOrGrooveHint: 'Ataque consistente mantendo o peso das oitavas graves.' },
      teclado: { focus: 'Órgão Hammond / Piano marcando acordes no tempo forte', techniques: ['close', 'comping'], voicingOrGrooveHint: 'Reforce as fundamentais e quintas.' },
      bateria: { focus: 'Bumbo em 1 e 3, caixa cheia em 2 e 4, chimbal em colcheias', techniques: ['groove', 'virada'], voicingOrGrooveHint: 'Consistência de pegada (rimshot no 2 e 4).' },
    },
  },
  {
    id: 'pop_rock',
    namePt: 'Pop Rock',
    category: 'pop_worship_country',
    typicalBpmRange: [95, 130],
    typicalTimeSignatures: ['4/4'],
    harmonicTraits: ['I-V-vi-IV', 'Suspensões sus2/add9', 'Sextas e inversões I/3'],
    recommendedProgressions: [['I', 'V', 'vi', 'IV']],
    recommendedScaleIds: ['major', 'pentatonic_major', 'natural_minor'],
    rhythmicFeel: 'Pulso 4/4 limpo com antecipação no tempo 4-e',
    instrumentApplications: {
      violao: { focus: 'Base rítmica constante com abertos add9 e sus2', techniques: ['batida_pop'], voicingOrGrooveHint: 'Deixe as cordas primas soarem como pedal.' },
      guitarra: { focus: 'Arpejos com delay, tríades agudas no refrão e solos melódicos', techniques: ['slide', 'vibrato', 'legato'], voicingOrGrooveHint: 'Evite saturar demais as tríades.' },
      baixo: { focus: 'Fundamentais claras com passagens de oitava no pré-refrão', techniques: ['groove'], voicingOrGrooveHint: 'Sustente o pulso sem excesso de ornamentos.' },
      teclado: { focus: 'Piano pop em semínimas/colcheias alternadas com mão esquerda em oitavas', techniques: ['close', 'inversoes'], voicingOrGrooveHint: 'Inversões próximas mantendo nota comum no topo.' },
      bateria: { focus: 'Four-on-the-floor ou bumbo pop padrão com abertura gradual', techniques: ['groove', 'dinamica'], voicingOrGrooveHint: 'Construa dinâmica clara entre estrofe, pré e refrão.' },
    },
  },
  {
    id: 'hard_rock',
    namePt: 'Hard Rock',
    category: 'rock_metal',
    typicalBpmRange: [110, 152],
    typicalTimeSignatures: ['4/4'],
    harmonicTraits: ['Power chords pesados com palm mute', 'Modos Eólio, Dórico e Frígio', 'Pedal tones em corda solta'],
    recommendedProgressions: [['i', 'bVII', 'bVI', 'V'], ['I5', 'bIII5', 'IV5']],
    recommendedScaleIds: ['pentatonic_minor', 'blues', 'natural_minor', 'dorian'],
    rhythmicFeel: 'Agressivo com acentos sincopados e riffs em pedal',
    instrumentApplications: {
      violao: { focus: 'Acordes suspensos e power chords em baladas rock', techniques: ['dedilhado', 'batida_rock'], voicingOrGrooveHint: 'Use arpejos abertos em em/Am para contrastar.' },
      guitarra: { focus: 'Riffs com palm mute, bends altos, tapping e legato veloz', techniques: ['alternate_picking', 'bend', 'tapping', 'legato'], voicingOrGrooveHint: 'Limpe sobras de cordas adjacentes com a palma da mão.' },
      baixo: { focus: 'Ataque firme acompanhando todos os acentos do riff de guitarra', techniques: ['groove', 'slides'], voicingOrGrooveHint: 'Busque definição médio-grave para cortar junto à distorção.' },
      teclado: { focus: 'Sintetizador ou órgão distorcido dobrando riffs principais', techniques: ['power_voicing'], voicingOrGrooveHint: 'Omita a terça quando houver alto ganho nas guitarras.' },
      bateria: { focus: 'Pegada pesada, chimbal semiaberto e viradas explosivas pelos tons', techniques: ['virada', 'flam'], voicingOrGrooveHint: 'Flams na caixa antes dos refrãos dão impacto clássico.' },
    },
  },
  {
    id: 'metal',
    namePt: 'Metal',
    category: 'rock_metal',
    typicalBpmRange: [128, 210],
    typicalTimeSignatures: ['4/4', '7/8', '6/8'],
    harmonicTraits: ['Afinação Drop D e intervalos de b2/trítono', 'Menor Harmônica e Frígio', 'Arpejos em sweep picking'],
    recommendedProgressions: [['i5', 'bII5', 'i5', 'bVI5']],
    recommendedScaleIds: ['phrygian', 'harmonic_minor', 'phrygian_dominant', 'natural_minor'],
    rhythmicFeel: 'Semicolcheias rápidas (gallop/pedal) e precisão de metrônomo extrema',
    instrumentApplications: {
      violao: { focus: 'Interlúdios acústicos sombrios em Menor Harmônica', techniques: ['pima'], voicingOrGrooveHint: 'Explore arpejos com cordas soltas e tensão de b2.' },
      guitarra: { focus: 'Downpicking/alternate picking em pedal, sweep picking e tapping', techniques: ['alternate_picking', 'sweep_picking', 'tapping', 'legato'], voicingOrGrooveHint: 'Sincronize palheta e mão esquerda em andamento lento antes de acelerar.' },
      baixo: { focus: 'Ataque articulado na 5ª/4ª corda (inclusive 5 cordas B0)', techniques: ['groove', 'pizzicato'], voicingOrGrooveHint: 'Trave exatamente na subdivisão do pedal duplo.' },
      teclado: { focus: 'Camadas sinfônicas, cravo/piano neoclássico em arpejos diminutos', techniques: ['arpejos'], voicingOrGrooveHint: 'Execute arpejos rápidos respeitando a condução harmônica.' },
      bateria: { focus: 'Precisão de pedal duplo, acentos sincopados e resistência', techniques: ['single_stroke', 'coordenacao'], voicingOrGrooveHint: 'Mantenha equilíbrio entre volume dos dois pés no bumbo.' },
    },
  },
  {
    id: 'reggae',
    namePt: 'Reggae',
    category: 'pop_worship_country',
    typicalBpmRange: [68, 92],
    typicalTimeSignatures: ['4/4'],
    harmonicTraits: ['Vamps de 2 ou 3 acordes', 'Tríades agudas em staccato ("skank")', 'Peso no baixo em região grave'],
    recommendedProgressions: [['i', 'iv', 'i', 'v'], ['I', 'V', 'vi', 'IV']],
    recommendedScaleIds: ['natural_minor', 'major', 'pentatonic_minor'],
    rhythmicFeel: 'Contratempos (2 e 4 no skank) + "One Drop" no tempo 3',
    instrumentApplications: {
      violao: { focus: 'Skank curto nos contratempos (e do tempo 1,2,3,4)', techniques: ['abafamento'], voicingOrGrooveHint: 'Solte a pressão dos dedos imediatamente após o ataque.' },
      guitarra: { focus: 'Tríades agudas curtas nos contratempos ("skank" e "bubble")', techniques: ['alternate_picking'], voicingOrGrooveHint: 'Abafe imediatamente com a mão esquerda após tocar.' },
      baixo: { focus: 'Linhas melódicas pesadas e espaçosas deixando silêncio no tempo 1', techniques: ['groove', 'pizzicato'], voicingOrGrooveHint: 'Corte os agudos no equalizador para som profundo.' },
      teclado: { focus: 'Órgão fazendo "bubble" (double-chop) + piano dobrando o skank', techniques: ['comping'], voicingOrGrooveHint: 'Tríades secas sem pedal de sustain.' },
      bateria: { focus: 'One Drop: bumbo e aro juntos no tempo 3 com chimbal constante', techniques: ['one_drop', 'dinamica'], voicingOrGrooveHint: 'Deixe o tempo 1 respirar para o peso do baixo.' },
    },
  },
  {
    id: 'gospel',
    namePt: 'Gospel',
    category: 'jazz_blues_soul',
    typicalBpmRange: [72, 118],
    typicalTimeSignatures: ['4/4', '6/8'],
    harmonicTraits: ['Movimentos I – I/3 – IV – #IV° – I/5', 'Passagens sub-V e ii-V em cadeia', 'Acordes 9, 13 e m11'],
    recommendedProgressions: [['I', 'I/3', 'IV', 'V7sus4'], ['vi7', 'ii7', 'V7', 'I']],
    recommendedScaleIds: ['pentatonic_major', 'major', 'dorian', 'blues'],
    rhythmicFeel: 'Subdivisões ricas com antecipações e convenções de banda (chops)',
    instrumentApplications: {
      violao: { focus: 'Base cheia com slash chords conectando o baixo', techniques: ['inversoes', 'dedilhado'], voicingOrGrooveHint: 'Valorize I/3 e V/7 para condução melódica.' },
      guitarra: { focus: 'Double-stops gospel, frases rápidas pentatônicas e bends expressivos', techniques: ['hammer_on', 'bend', 'slide'], voicingOrGrooveHint: 'Use terças e sextas ligadas sobre tríades.' },
      baixo: { focus: 'Preenchimentos sincopados, oitavas e aproximaçõs cromáticas', techniques: ['groove', 'slap_pop', 'slides'], voicingOrGrooveHint: 'Prepare cada mudança com aproximação de semitom.' },
      teclado: { focus: 'Movimentos cromáticos em bloco, slash chords e acordes 11/13', techniques: ['shell_voicings', 'drop2'], voicingOrGrooveHint: 'Conecte cadências com acordes diminutos de passagem.' },
      bateria: { focus: 'Groove sólido com viradas lineares (gospel chops) nos pontos de transição', techniques: ['virada', 'ghost_notes'], voicingOrGrooveHint: 'Use viradas sempre a serviço da convenção da música.' },
    },
  },
  {
    id: 'worship',
    namePt: 'Worship',
    category: 'pop_worship_country',
    typicalBpmRange: [68, 86],
    typicalTimeSignatures: ['4/4', '6/8'],
    harmonicTraits: ['Progressões IV – I – V – vi', 'Pedais contínuos de tônica e quinta', 'Acordes sus2 e add9 abertos'],
    recommendedProgressions: [['IV', 'I', 'V', 'vi'], ['I', 'V', 'vi', 'IV']],
    recommendedScaleIds: ['major', 'pentatonic_major'],
    rhythmicFeel: 'Crescente dinâmico em blocos (pad + swells + chimbal aberto)',
    instrumentApplications: {
      violao: { focus: 'Acordes abertos com notas soltas em pedal e dinâmica crescente', techniques: ['batida_pop', 'dedilhado'], voicingOrGrooveHint: 'Use capotraste ou formas CAGED mantendo 1ª/2ª cordas livres.' },
      guitarra: { focus: 'Swells, oitavas com delay/reverb e linhas melódicas cantáveis', techniques: ['slide', 'vibrato', 'legato'], voicingOrGrooveHint: 'Toque poucas notas nas cordas agudas com muito espaço.' },
      baixo: { focus: 'Sustentação profunda em semibreves no início e pulso crescente no clímax', techniques: ['pizzicato'], voicingOrGrooveHint: 'Segure as notas cheias no registro grave.' },
      teclado: { focus: 'Pads atmosféricos e piano com aberturas em quintas + nonas (R-5-9)', techniques: ['open_spread'], voicingOrGrooveHint: 'Evite excesso de notas graves na esquerda quando o pad estiver ativo.' },
      bateria: { focus: 'Mallet/toms no verso construindo até prato aberto e bumbo forte no refrão', techniques: ['dinamica', 'groove'], voicingOrGrooveHint: 'Controle a progressão de dinâmica entre seções.' },
    },
  },
  {
    id: 'forro',
    namePt: 'Forró',
    category: 'brasileiro',
    typicalBpmRange: [110, 150],
    typicalTimeSignatures: ['2/4'],
    harmonicTraits: ['Xote, pé-de-serra e universitário', 'Acordes maiores, menores e dominantes 7', 'Bordões alternados'],
    recommendedProgressions: [['I', 'IV', 'V7', 'I'], ['i', 'bVII', 'bVI', 'V7']],
    recommendedScaleIds: ['mixolydian', 'major', 'natural_minor'],
    rhythmicFeel: 'Pulso de zabumba (grave no 1 e contratempo, bacalhau agudo)',
    instrumentApplications: {
      violao: { focus: 'Levada xote/forró acompanhando a marcação da zabumba', techniques: ['dedilhado', 'batida_sincopada'], voicingOrGrooveHint: 'Acentue o contratempo simulando o triângulo.' },
      guitarra: { focus: 'Frases regionais brilhantes em sextas/terças e riffs dançantes', techniques: ['alternate_picking', 'slide'], voicingOrGrooveHint: 'Timbre estalado com leve compressão.' },
      baixo: { focus: 'Baixo dialogando com o grave da zabumba (1 e contratempo 2)', techniques: ['groove', 'pizzicato'], voicingOrGrooveHint: 'Mantenha o balanço saltitante característico.' },
      teclado: { focus: 'Acompanhamento de sanfona (baixo alternado na esquerda + acordes na direita)', techniques: ['close'], voicingOrGrooveHint: 'Ataque rítmico nos contratempos.' },
      bateria: { focus: 'Adaptação da zabumba, triângulo (chimbal aberto/fechado) e agogô', techniques: ['groove', 'coordenacao'], voicingOrGrooveHint: 'Bumbo no tempo 1 e no "e" do tempo 2.' },
    },
  },
  {
    id: 'baiao',
    namePt: 'Baião',
    category: 'brasileiro',
    typicalBpmRange: [95, 132],
    typicalTimeSignatures: ['2/4'],
    harmonicTraits: ['Modo Mixolídio e Lídio b7 (Lídio Dominante)', 'Pedal na tônica com V7 e bVII', 'Forte caráter modal nordestino'],
    recommendedProgressions: [['I7', 'bVII', 'I7', 'IV']],
    recommendedScaleIds: ['mixolydian', 'lydian_dominant', 'pentatonic_major'],
    rhythmicFeel: 'Célula de zabumba (colcheia pontuada + semicolcheia + colcheia)',
    instrumentApplications: {
      violao: { focus: 'Padrão rítmico nordestino com acentuação na síncope de 16 avos', techniques: ['batida_sincopada'], voicingOrGrooveHint: 'Explore o contraste entre 3ª maior e b7/7#11.' },
      guitarra: { focus: 'Frases em Lídio Dominante (4ª aumentada + 7ª menor) e motivos de viola', techniques: ['alternate_picking', 'hammer_on', 'slide'], voicingOrGrooveHint: 'Destaque a #4 resolvendo na 5ª justa.' },
      baixo: { focus: 'Célula clássica de baião cravada na síncope 1 — 1.75 — 2.5', techniques: ['groove'], voicingOrGrooveHint: 'Precisão absoluta na antecipação da 4ª semicolcheia.' },
      teclado: { focus: 'Padrão sincopado imitando zabumba na mão esquerda e solo modal na direita', techniques: ['comping'], voicingOrGrooveHint: 'Realce a sonoridade Lídia (#11).' },
      bateria: { focus: 'Bumbo no padrão de zabumba + caixa no aro/esteira + chimbal de triângulo', techniques: ['baiao', 'coordenacao'], voicingOrGrooveHint: 'Alternância aberta/fechada no chimbal marca o triângulo.' },
    },
  },
  {
    id: 'fusion',
    namePt: 'Fusion',
    category: 'jazz_blues_soul',
    typicalBpmRange: [100, 160],
    typicalTimeSignatures: ['4/4', '7/8', '5/4'],
    harmonicTraits: ['Vamps modais Dórico/Lídio', 'Estruturas quartais e slash chords complexos', 'Modulações métricas'],
    recommendedProgressions: [['i11', 'bVIImaj7/R', 'i11', 'IV7']],
    recommendedScaleIds: ['dorian', 'lydian_dominant', 'altered', 'melodic_minor'],
    rhythmicFeel: 'Subdivisões precisas em compassos compostos/ímpares e síncope de funk/jazz',
    instrumentApplications: {
      violao: { focus: 'Estruturas quartais e arpejos modais estendidos', techniques: ['quartal', 'pima'], voicingOrGrooveHint: 'Use cordas soltas como pedal modal.' },
      guitarra: { focus: 'Legato fluido, intervalos largos (saltos de corda) e escala alterada', techniques: ['legato', 'tapping', 'sweep_picking', 'bend'], voicingOrGrooveHint: 'Explore intervalos de 4ª e 9ª nas frases.' },
      baixo: { focus: 'Linhas virtuosas em 5 cordas combinando groove funk e escalas modais', techniques: ['slap_pop', 'groove', 'solo'], voicingOrGrooveHint: 'Articule bem as notas em tempos ímpares (5/4 e 7/8).' },
      teclado: { focus: 'Voicings quartais em ambas as mãos e sintetizadores lead', techniques: ['quartal', 'rootless'], voicingOrGrooveHint: 'Empilhe 4ªs justas para sonoridade moderna aberta.' },
      bateria: { focus: 'Polirritmia (3:2 / 4:3), compassos ímpares e independência avançada', techniques: ['polirritmia', 'independencia'], voicingOrGrooveHint: 'Subdivida grupos de 2+2+3 (7/8) sem perder o pulso.' },
    },
  },
];

export function getStyleDefinition(styleId: string): MusicalStyleDefinition | undefined {
  return MUSICAL_STYLES_CATALOG.find((s) => s.id === styleId);
}

interface RomanChordSpec {
  semitoneOffset: number;
  qualityId: MusicChordQualityId;
  bassIntervalOffset?: number;
}

const ROMAN_SPEC_MAP: Record<string, RomanChordSpec> = {
  I: { semitoneOffset: 0, qualityId: 'major' },
  'I/3': { semitoneOffset: 0, qualityId: 'major', bassIntervalOffset: 4 },
  i: { semitoneOffset: 0, qualityId: 'minor' },
  Imaj7: { semitoneOffset: 0, qualityId: 'maj7' },
  i7: { semitoneOffset: 0, qualityId: 'm7' },
  I7: { semitoneOffset: 0, qualityId: '7' },
  I5: { semitoneOffset: 0, qualityId: 'power' },
  i5: { semitoneOffset: 0, qualityId: 'power' },
  i11: { semitoneOffset: 0, qualityId: 'm11' },
  bII5: { semitoneOffset: 1, qualityId: 'power' },
  ii: { semitoneOffset: 2, qualityId: 'minor' },
  ii7: { semitoneOffset: 2, qualityId: 'm7' },
  'iiø7': { semitoneOffset: 2, qualityId: 'm7b5' },
  iii: { semitoneOffset: 4, qualityId: 'minor' },
  iii7: { semitoneOffset: 4, qualityId: 'm7' },
  'bIII°': { semitoneOffset: 3, qualityId: 'dim' },
  bIII5: { semitoneOffset: 3, qualityId: 'power' },
  IV: { semitoneOffset: 5, qualityId: 'major' },
  iv: { semitoneOffset: 5, qualityId: 'minor' },
  iv6: { semitoneOffset: 5, qualityId: 'm6' },
  IVmaj7: { semitoneOffset: 5, qualityId: 'maj7' },
  IV7: { semitoneOffset: 5, qualityId: '7' },
  IV5: { semitoneOffset: 5, qualityId: 'power' },
  V: { semitoneOffset: 7, qualityId: 'major' },
  v: { semitoneOffset: 7, qualityId: 'minor' },
  V7: { semitoneOffset: 7, qualityId: '7' },
  'V7(b9)': { semitoneOffset: 7, qualityId: '7b9' },
  'V7(b13)': { semitoneOffset: 7, qualityId: '7b13' },
  V7sus4: { semitoneOffset: 7, qualityId: '7sus4' },
  vi: { semitoneOffset: 9, qualityId: 'minor' },
  vi7: { semitoneOffset: 9, qualityId: 'm7' },
  VI7: { semitoneOffset: 9, qualityId: '7' },
  bVI: { semitoneOffset: 8, qualityId: 'major' },
  bVImaj7: { semitoneOffset: 8, qualityId: 'maj7' },
  bVI5: { semitoneOffset: 8, qualityId: 'power' },
  bVII: { semitoneOffset: 10, qualityId: 'major' },
  bVII7: { semitoneOffset: 10, qualityId: '7' },
  'bVIImaj7/R': { semitoneOffset: 10, qualityId: 'maj7', bassIntervalOffset: 0 },
};

export function buildStyleProgressionInKey(
  styleId: string,
  keyInput: string,
  progressionIdx = 0
): string[] {
  const style = getStyleDefinition(styleId) || MUSICAL_STYLES_CATALOG[0];
  const key = normalizeNoteName(keyInput);
  const keySemi = getSemitoneIndex(key);
  const preferFlats = shouldPreferFlats(key, 'auto');
  const template =
    style.recommendedProgressions[progressionIdx] ||
    style.recommendedProgressions[0] ||
    ['I', 'V', 'vi', 'IV'];

  return template.map((roman) => {
    const spec = ROMAN_SPEC_MAP[roman];
    if (!spec) {
      return buildProgressionInKey(keyInput, [0], 'maior', 'tetrades')[0] || key;
    }
    const useFlatForChord = preferFlats || roman.startsWith('b');
    const chordRoot = semitoneToNoteName(keySemi + spec.semitoneOffset, useFlatForChord);
    const bassNote =
      spec.bassIntervalOffset !== undefined
        ? semitoneToNoteName(keySemi + spec.bassIntervalOffset, useFlatForChord)
        : undefined;
    return calculateChord(chordRoot, spec.qualityId, {
      bassNote,
      accidentalPref: useFlatForChord ? 'flat' : 'sharp',
    }).symbol;
  });
}

export function getStyleDifficultyLevel(style: MusicalStyleDefinition): SkillLevelId {
  if (
    style.id === 'jazz' ||
    style.id === 'fusion' ||
    style.id === 'metal' ||
    style.id === 'bossa_nova'
  ) {
    return 'avancado';
  }
  if (
    style.id === 'pop_rock' ||
    style.id === 'sertanejo' ||
    style.id === 'worship' ||
    style.id === 'reggae' ||
    style.id === 'country' ||
    style.id === 'rock'
  ) {
    return 'iniciante';
  }
  return 'intermediario';
}

export function getStyleHarmonicFamilyLabel(style: MusicalStyleDefinition): string {
  switch (style.category) {
    case 'brasileiro':
      return 'Harmonia Brasileira (Samba/Bossa/MPB/Baião)';
    case 'jazz_blues_soul':
      return 'Tétrades, Extensões & Modos (Jazz/Soul/Fusion)';
    case 'rock_metal':
      return 'Power Chords, Modos Menores & Empréstimo bVII/bII';
    default:
      return 'Tríades, add9/sus & Pop Progressivo';
  }
}

export function filterMusicalStylesCatalog(filters: {
  styleId?: string | 'todos';
  category?: MusicalStyleDefinition['category'] | 'todas';
  level?: SkillLevelId | 'todos';
  instrument?: MusicInstrumentId;
  searchTerm?: string;
}): MusicalStyleDefinition[] {
  return MUSICAL_STYLES_CATALOG.filter((style) => {
    if (filters.styleId && filters.styleId !== 'todos' && style.id !== filters.styleId) return false;
    if (filters.category && filters.category !== 'todas' && style.category !== filters.category) return false;
    if (filters.level && filters.level !== 'todos' && getStyleDifficultyLevel(style) !== filters.level) return false;
    if (filters.searchTerm && filters.searchTerm.trim() !== '') {
      const q = filters.searchTerm.toLowerCase();
      const instHint = filters.instrument ? style.instrumentApplications[filters.instrument].focus.toLowerCase() : '';
      const hay = `${style.namePt} ${style.rhythmicFeel} ${style.harmonicTraits.join(' ')} ${instHint}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
