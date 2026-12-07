export type AdminStatsLocale = 'hu' | 'en' | 'ro';

export function parseAdminStatsLocale(raw: string | null | undefined): AdminStatsLocale {
  if (raw === 'en' || raw === 'ro' || raw === 'hu') return raw;
  return 'hu';
}

export function pickLocalizedText(
  value: unknown,
  locale: AdminStatsLocale,
  fallback: string,
): string {
  if (typeof value === 'string' && value.trim()) {
    return value;
  }
  if (value && typeof value === 'object') {
    const rec = value as Record<string, unknown>;
    const order: AdminStatsLocale[] =
      locale === 'en'
        ? ['en', 'hu', 'ro']
        : locale === 'ro'
          ? ['ro', 'hu', 'en']
          : ['hu', 'en', 'ro'];
    for (const loc of order) {
      const candidate = rec[loc];
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate;
      }
    }
  }
  return fallback;
}

export interface AdminStatsServerCopy {
  allInstructors: string;
  teacherFallback: string;
  systemAdmin: string;
  stepLabel: (step: string | number) => string;
  blankLabel: (blankId: string | number) => string;
  misconceptionTitle: (stepOrBlank: string) => string;
  misconceptionDesc: (stepOrBlank: string, count: number, tab: string) => string;
  misconceptionRec: (tab: string) => string;
  strategyLinearLabel: string;
  strategyCodeLabel: string;
  strategyVisualLabel: string;
  strategyLinearDesc: string;
  strategyCodeDesc: string;
  strategyVisualDesc: string;
  recommendedStrategy: (label: string, rate: number) => string;
  insufficientData: string;
  phaseFallback: (num: number) => string;
  phaseRecBottleneck: string;
  phaseRecHighMistakes: string;
  phaseRecNormal: string;
  studentFallback: (num: number) => string;
  startingStep: string;
  taskTypeLabels: Record<string, string>;
  courseEvtTitle: (phaseTitle: string) => string;
  courseEvtDesc: (phaseTitle: string) => string;
  courseEvtRec: (sourceView: string) => string;
  courseInferredTitle: (phaseTitle: string) => string;
  courseInferredDesc: (sourceView: string, phaseTitle: string) => string;
  courseInferredRec: (sourceView: string) => string;
  zeroMinutesLabel: string;
  formatMinutes: (minutes: number) => string;
  formatHours: (hours: number) => string;
  dayNames: string[];
  competencyRadar: Array<{ subject: string; description: string }>;
  heatmapDays: string[];
  heatmapTimeSlots: Array<{ id: 'morning' | 'afternoon' | 'evening' | 'night'; label: string }>;
}

const HU_COPY: AdminStatsServerCopy = {
  allInstructors: 'Teljes platform (Minden oktató & diák)',
  teacherFallback: 'Tanár',
  systemAdmin: 'Rendszer / Admin',
  stepLabel: (step) => `Lépés #${step}`,
  blankLabel: (blankId) => `Kód kiegészítés (${blankId})`,
  misconceptionTitle: (stepOrBlank) => `${stepOrBlank} elakadás`,
  misconceptionDesc: (stepOrBlank, count, tab) =>
    `Rögzített tanulói hibák (${count} db) a(z) "${stepOrBlank}" lépésnél (${tab} fázis).`,
  misconceptionRec: (tab) =>
    tab === 'create'
      ? 'Érdemes közösen áttekinteni a ciklus- és feltétel-kiegészítés szintaxisát.'
      : 'Javasolt a vizuális animáció és a lépésenkénti irányítás közös elemzése.',
  strategyLinearLabel: 'Lineáris / Módszeres',
  strategyCodeLabel: 'Kód-központú',
  strategyVisualLabel: 'Vizuális felfedező',
  strategyLinearDesc:
    'Módszeres haladás: Videó → Animáció → Irányítás → Kódkiegészítés → Önálló kód',
  strategyCodeDesc: 'Kód-központú: Azonnali ugrás a kódra, csak elakadás esetén néznek vissza',
  strategyVisualDesc: 'Vizuális felfedező: Többszöri animáció és szimuláció lejátszás',
  recommendedStrategy: (label, rate) => `${label} (${rate}%-os teljesítési arány)`,
  insufficientData: 'Nincs még elegendő adat',
  phaseFallback: (num) => `Fázis #${num}`,
  phaseRecBottleneck:
    'Javasolt a fázis felosztása vagy kabala-segítség aktiválása a lemorzsolódás csökkentése érdekében.',
  phaseRecHighMistakes:
    'Érdemes megerősítő példát vagy részletesebb útmutatót adni ehhez a lépéshez.',
  phaseRecNormal: 'A diákok stabilan és magabiztosan veszik ezt az akadályt.',
  studentFallback: (num) => `Tanuló #${num}`,
  startingStep: 'Kezdő lépés',
  taskTypeLabels: {
    quiz: 'Kvíz & Teszt',
    create: 'Kódkiegészítés',
    'gap-fill': 'Kódkiegészítés',
    debug: 'Kód Hibakeresés',
    control: 'Interaktív Irányítás',
    video: 'Videó Alapozás',
    'video-custom': 'Egyéni Videó',
    match: 'Párosító Feladat',
    order: 'Sorrendbe Rendező',
    'final-challenge': 'Záró Szimuláció',
    simulation: 'Záró Szimuláció',
    animation: 'Interaktív Animáció',
    alive: 'Élő Kódolás',
    info: 'Elmélet & Leírás',
  },
  courseEvtTitle: (phaseTitle) => `Tanulói elakadás a(z) "${phaseTitle}" feladatnál`,
  courseEvtDesc: (phaseTitle) =>
    `A diákok több alkalommal választottak helytelen megoldást a(z) "${phaseTitle}" feladat végrehajtásakor.`,
  courseEvtRec: (sourceView) =>
    sourceView === 'quiz'
      ? 'Érdemes átismételni az elméleti alapokat a csoporttal, vagy kiegészítő magyarázatot fűzni a teszthez.'
      : sourceView === 'match'
        ? 'Gyakoroltassuk a fogalmak pontos jelentését és definícióit konkrét példákon keresztül.'
        : sourceView === 'order'
          ? 'Vezessük végig a tanulókat a lépéssorrend logikai ok-okozati összefüggésein.'
          : 'Gyakoroltassuk ezt a fázist közösen a következő órán.',
  courseInferredTitle: (phaseTitle) => `Bizonytalanság a(z) "${phaseTitle}" feladatnál`,
  courseInferredDesc: (sourceView, phaseTitle) =>
    sourceView === 'quiz'
      ? `A tanulók helytelen választ adtak meg a(z) "${phaseTitle}" tesztkérdéseire válaszolva.`
      : sourceView === 'match'
        ? `A fogalmak vagy funkciók összekötésekor bizonytalanodtak el a diákok a(z) "${phaseTitle}" fázisban.`
        : sourceView === 'order'
          ? 'A munkafolyamat helyes lépéssorrendjének meghatározásakor vétettek hibát a tanulók.'
          : sourceView === 'gap-fill'
            ? 'A hiányzó szavak vagy kifejezések pontos beillesztése okozott nehézséget a diákoknak.'
            : `A feladat végrehajtása közben rögzített tanulói elakadás a(z) "${phaseTitle}" lépésnél.`,
  courseInferredRec: (sourceView) =>
    sourceView === 'quiz'
      ? 'Érdemes a következő óra elején röviden átismételni a témakör kulcsfogalmait és kérdéseit.'
      : sourceView === 'match'
        ? 'Hangsúlyozzuk a fogalompárok közötti logikai kapcsolatokat és különbségeket.'
        : sourceView === 'order'
          ? 'Vezessük végig a csoportot a folyamat logikai láncolatán lépésről lépésre.'
          : 'Beszéljük át a feladat elvárásait és nyújtsunk kiegészítő magyarázatot.',
  zeroMinutesLabel: '0 perc',
  formatMinutes: (minutes) => `${minutes} perc`,
  formatHours: (hours) => `${hours} óra`,
  dayNames: ['Vas', 'Hét', 'Kedd', 'Sze', 'Csüt', 'Pén', 'Szo'],
  competencyRadar: [
    {
      subject: 'Vizuális Felismerés',
      description: 'Táncos mozdulatok, tömbelemek és struktúrák vizuális megértése',
    },
    {
      subject: 'Invariáns-követés',
      description: 'Rendezett résztömbök és ciklus-invariánsok tudatos követése',
    },
    {
      subject: 'Hiba-rekonstrukció',
      description: 'Hibás kód- és logikai lépések önálló felismerése és korrekciója',
    },
    {
      subject: 'Kódkiegészítés (Create)',
      description: 'Szintaxis, ciklusfejek és hiányzó feltételek pontos kitöltése',
    },
    {
      subject: 'Magabiztosság (CBL)',
      description: 'Reális önértékelés (Mester zóna, tévképzetek kiküszöbölése)',
    },
    {
      subject: 'Kognitív Reflexió',
      description: 'Hiba utáni tudatos lelassulás és megfontolt döntéshozatal',
    },
  ],
  heatmapDays: ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'],
  heatmapTimeSlots: [
    { id: 'morning', label: 'Délelőtt (08:00 - 12:00)' },
    { id: 'afternoon', label: 'Délután (12:00 - 16:00)' },
    { id: 'evening', label: 'Kora Este (16:00 - 20:00)' },
    { id: 'night', label: 'Késő Este (20:00 - 24:00)' },
  ],
};

const EN_COPY: AdminStatsServerCopy = {
  allInstructors: 'Entire platform (All instructors & students)',
  teacherFallback: 'Instructor',
  systemAdmin: 'System / Admin',
  stepLabel: (step) => `Step #${step}`,
  blankLabel: (blankId) => `Code completion (${blankId})`,
  misconceptionTitle: (stepOrBlank) => `Bottleneck at ${stepOrBlank}`,
  misconceptionDesc: (stepOrBlank, count, tab) =>
    `Recorded student errors (${count}) at "${stepOrBlank}" (${tab} phase).`,
  misconceptionRec: (tab) =>
    tab === 'create'
      ? 'Consider reviewing loop and conditional completion syntax together in class.'
      : 'Recommend reviewing the visual animation and step-by-step control together.',
  strategyLinearLabel: 'Linear / Methodical',
  strategyCodeLabel: 'Code-Centric',
  strategyVisualLabel: 'Visual Explorer',
  strategyLinearDesc:
    'Methodical progression: Video → Animation → Control → Code completion → Autonomous coding',
  strategyCodeDesc: 'Code-centric: Jumps directly to coding, only looks back when stuck',
  strategyVisualDesc: 'Visual explorer: Replays animation and simulation multiple times',
  recommendedStrategy: (label, rate) => `${label} (${rate}% completion rate)`,
  insufficientData: 'Not enough data yet',
  phaseFallback: (num) => `Phase #${num}`,
  phaseRecBottleneck:
    'Consider splitting this phase or enabling mascot hints to reduce student drop-off.',
  phaseRecHighMistakes:
    'Adding a reinforcement example or clearer instructions is recommended for this step.',
  phaseRecNormal: 'Students navigate this step steadily and with confidence.',
  studentFallback: (num) => `Student #${num}`,
  startingStep: 'Starting step',
  taskTypeLabels: {
    quiz: 'Quiz & Test',
    create: 'Code Completion',
    'gap-fill': 'Gap Fill',
    debug: 'Code Debugging',
    control: 'Interactive Control',
    video: 'Video Foundation',
    'video-custom': 'Custom Video',
    match: 'Matching Task',
    order: 'Ordering Task',
    'final-challenge': 'Final Simulation',
    simulation: 'Final Simulation',
    animation: 'Interactive Animation',
    alive: 'Live Coding',
    info: 'Theory & Description',
  },
  courseEvtTitle: (phaseTitle) => `Student bottleneck at "${phaseTitle}"`,
  courseEvtDesc: (phaseTitle) =>
    `Students repeatedly submitted incorrect answers while working through "${phaseTitle}".`,
  courseEvtRec: (sourceView) =>
    sourceView === 'quiz'
      ? 'Review the theoretical fundamentals with the group or add extra explanation to the quiz.'
      : sourceView === 'match'
        ? 'Practice the exact meanings and definitions of key concepts with concrete examples.'
        : sourceView === 'order'
          ? 'Walk students through the cause-and-effect sequence of steps.'
          : 'Practice this phase together during the next lesson.',
  courseInferredTitle: (phaseTitle) => `Uncertainty at "${phaseTitle}"`,
  courseInferredDesc: (sourceView, phaseTitle) =>
    sourceView === 'quiz'
      ? `Students submitted incorrect answers on the "${phaseTitle}" quiz questions.`
      : sourceView === 'match'
        ? `Students hesitated when pairing concepts or functions in "${phaseTitle}".`
        : sourceView === 'order'
          ? 'Students made mistakes determining the correct order of steps in the workflow.'
          : sourceView === 'gap-fill'
            ? 'Placing the missing words or expressions accurately caused difficulty for students.'
            : `Recorded student struggle during the "${phaseTitle}" step.`,
  courseInferredRec: (sourceView) =>
    sourceView === 'quiz'
      ? 'Briefly review the key concepts and questions at the start of the next class.'
      : sourceView === 'match'
        ? 'Emphasize the logical connections and differences between concept pairs.'
        : sourceView === 'order'
          ? 'Guide the group step by step through the logical chain of the process.'
          : 'Discuss the task expectations and provide additional explanation.',
  zeroMinutesLabel: '0 min',
  formatMinutes: (minutes) => `${minutes} min`,
  formatHours: (hours) => `${hours} hrs`,
  dayNames: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  competencyRadar: [
    {
      subject: 'Visual Recognition',
      description: 'Visual understanding of dance moves, array elements, and structures',
    },
    {
      subject: 'Invariant Tracking',
      description: 'Conscious tracking of sorted subarrays and loop invariants',
    },
    {
      subject: 'Error Reconstruction',
      description: 'Independent recognition and correction of buggy code and logic steps',
    },
    {
      subject: 'Code Completion (Create)',
      description: 'Accurate completion of syntax, loop headers, and missing conditions',
    },
    {
      subject: 'Confidence (CBL)',
      description: 'Realistic self-assessment (Mastery zone, eliminating misconceptions)',
    },
    {
      subject: 'Cognitive Reflection',
      description: 'Deliberate slowing after errors and thoughtful decision-making',
    },
  ],
  heatmapDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  heatmapTimeSlots: [
    { id: 'morning', label: 'Morning (08:00 - 12:00)' },
    { id: 'afternoon', label: 'Afternoon (12:00 - 16:00)' },
    { id: 'evening', label: 'Early Evening (16:00 - 20:00)' },
    { id: 'night', label: 'Late Night (20:00 - 24:00)' },
  ],
};

const RO_COPY: AdminStatsServerCopy = {
  allInstructors: 'Întreaga platformă (Toți instructorii și studenții)',
  teacherFallback: 'Instructor',
  systemAdmin: 'Sistem / Admin',
  stepLabel: (step) => `Pasul #${step}`,
  blankLabel: (blankId) => `Completare cod (${blankId})`,
  misconceptionTitle: (stepOrBlank) => `Blocaj la ${stepOrBlank}`,
  misconceptionDesc: (stepOrBlank, count, tab) =>
    `Erori înregistrate ale studenților (${count}) la pasul "${stepOrBlank}" (faza ${tab}).`,
  misconceptionRec: (tab) =>
    tab === 'create'
      ? 'Merită revizuită împreună sintaxa completării buclelor și condițiilor.'
      : 'Se recomandă analizarea împreună a animației vizuale și a controlului pas cu pas.',
  strategyLinearLabel: 'Liniar / Metodic',
  strategyCodeLabel: 'Centrat pe Cod',
  strategyVisualLabel: 'Explorator Vizual',
  strategyLinearDesc:
    'Progres metodic: Video → Animație → Control → Completare cod → Codare autonomă',
  strategyCodeDesc: 'Centrat pe cod: Trec direct la cod, revin doar când se blochează',
  strategyVisualDesc: 'Explorator vizual: Redă animația și simularea de mai multe ori',
  recommendedStrategy: (label, rate) => `${label} (rată de finalizare ${rate}%)`,
  insufficientData: 'Date insuficiente încă',
  phaseFallback: (num) => `Faza #${num}`,
  phaseRecBottleneck:
    'Se recomandă împărțirea acestei faze sau activarea indiciilor mascotei pentru a reduce abandonul.',
  phaseRecHighMistakes:
    'Este util să adăugați un exemplu de consolidare sau instrucțiuni mai detaliate pentru acest pas.',
  phaseRecNormal: 'Studenții parcurg acest pas constant și cu încredere.',
  studentFallback: (num) => `Student #${num}`,
  startingStep: 'Pas inițial',
  taskTypeLabels: {
    quiz: 'Quiz & Test',
    create: 'Completare Cod',
    'gap-fill': 'Completare Spații',
    debug: 'Depanare Cod',
    control: 'Control Interactiv',
    video: 'Bază Video',
    'video-custom': 'Video Personalizat',
    match: 'Exercițiu de Asociere',
    order: 'Ordonare Pași',
    'final-challenge': 'Simulare Finală',
    simulation: 'Simulare Finală',
    animation: 'Animație Interactivă',
    alive: 'Codare Live',
    info: 'Teorie & Descriere',
  },
  courseEvtTitle: (phaseTitle) => `Blocaj al studenților la exercițiul "${phaseTitle}"`,
  courseEvtDesc: (phaseTitle) =>
    `Studenții au trimis de mai multe ori răspunsuri incorecte la exercițiul "${phaseTitle}".`,
  courseEvtRec: (sourceView) =>
    sourceView === 'quiz'
      ? 'Recapitulați conceptele teoretice de bază cu grupa sau adăugați explicații suplimentare testului.'
      : sourceView === 'match'
        ? 'Exersați sensul exact și definițiile conceptelor prin exemple concrete.'
        : sourceView === 'order'
          ? 'Parcurgeți împreună cu studenții relațiile logice cauză-efect ale ordinii pașilor.'
          : 'Exersați această fază împreună la următoarea oră.',
  courseInferredTitle: (phaseTitle) => `Nesiguranță la exercițiul "${phaseTitle}"`,
  courseInferredDesc: (sourceView, phaseTitle) =>
    sourceView === 'quiz'
      ? `Studenții au dat răspunsuri greșite la întrebările quiz-ului "${phaseTitle}".`
      : sourceView === 'match'
        ? `Studenții au ezitat la asocierea conceptelor sau funcțiilor în faza "${phaseTitle}".`
        : sourceView === 'order'
          ? 'Studenții au făcut erori la stabilirea ordinii corecte a pașilor.'
          : sourceView === 'gap-fill'
            ? 'Inserarea precisă a cuvintelor sau expresiilor lipsă a creat dificultăți studenților.'
            : `Dificultate înregistrată în timpul rezolvării pasului "${phaseTitle}".`,
  courseInferredRec: (sourceView) =>
    sourceView === 'quiz'
      ? 'Recapitulați pe scurt conceptele cheie la începutul următoarei lecții.'
      : sourceView === 'match'
        ? 'Subliniați legăturile logice și diferențele dintre perechile de concepte.'
        : sourceView === 'order'
          ? 'Ghidați grupa pas cu pas prin lanțul logic al procesului.'
          : 'Discutați cerințele exercițiului și oferiți explicații suplimentare.',
  zeroMinutesLabel: '0 min',
  formatMinutes: (minutes) => `${minutes} min`,
  formatHours: (hours) => `${hours} ore`,
  dayNames: ['Dum', 'Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm'],
  competencyRadar: [
    {
      subject: 'Recunoaștere Vizuală',
      description: 'Înțelegerea vizuală a mișcărilor de dans, elementelor și structurilor',
    },
    {
      subject: 'Urmărirea Invarianților',
      description: 'Urmărirea conștientă a subtablou-urilor sortate și invarianților de buclă',
    },
    {
      subject: 'Reconstrucția Erorilor',
      description: 'Recunoașterea și corectarea autonomă a pașilor greșiți de cod și logică',
    },
    {
      subject: 'Completare Cod (Create)',
      description: 'Completarea precisă a sintaxei, antetelor de buclă și condițiilor lipsă',
    },
    {
      subject: 'Încredere (CBL)',
      description: 'Autoevaluare realistă (zona de măiestrie, eliminarea concepțiilor greșite)',
    },
    {
      subject: 'Reflecție Cognitivă',
      description: 'Încetinire conștientă după erori și luare chibzuită a deciziilor',
    },
  ],
  heatmapDays: ['Luni', 'Marți', 'Miercuri', 'Joi', 'Vineri', 'Sâmbătă', 'Duminică'],
  heatmapTimeSlots: [
    { id: 'morning', label: 'Dimineața (08:00 - 12:00)' },
    { id: 'afternoon', label: 'După-amiaza (12:00 - 16:00)' },
    { id: 'evening', label: 'Seara devreme (16:00 - 20:00)' },
    { id: 'night', label: 'Noaptea (20:00 - 24:00)' },
  ],
};

export const ADMIN_STATS_API_COPY: Record<AdminStatsLocale, AdminStatsServerCopy> = {
  hu: HU_COPY,
  en: EN_COPY,
  ro: RO_COPY,
};
