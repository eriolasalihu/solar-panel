import { FieldPhaseKey } from '@prisma/client';

// The field process ("Procesi i plotë i një projekti solar në terren", the
// client's PDF, Tetor 2026): Faza 0 + 9 phases, 53 sub-phases, Rroni's
// checks, the daily report fields and the risks. Texts are copied verbatim
// from the PDF; only the report field keys/types are ours. The frontend
// renders its forms from GET /field/process, so this file is the source.
// "Vlerat teknike janë tipike dhe konfirmohen me Rronin për çdo projekt."

export type ReportFieldType =
  | 'NUMBER'
  | 'NUMBER_OF_TOTAL' // done today, "nga {total}"; the phase's progress field
  | 'YES_NO_NOTE'
  | 'VALUE' // number + unit (Këndi i matur °, Thellësia m)
  | 'PHOTO' // photos for this field (photoMeta[].fieldKey)
  | 'FILE' // pdf / dwg (fileMeta[].fieldKey)
  | 'DATE'
  | 'KWH'
  | 'TEXT'
  | 'ZONE' // block + rows
  | 'NUMBER_PHOTO' // number + photos
  | 'NUMBER_NOTE'
  | 'NUMBER_BY_TYPE' // metres per type (options)
  | 'VALUES_LIST'; // e.g. Voc per string

export interface ReportField {
  key: string;
  label: string;
  type: ReportFieldType;
  unit?: string;
  options?: string[];
  required?: boolean;
  help?: string;
}

export type ProgressUnit =
  | 'shtylla'
  | 'rreshta'
  | 'metra kanal'
  | 'panele'
  | 'inverterë'
  | 'stringje'
  | 'pika'
  | 'metra rrugë';

export interface FieldSubphaseTemplate {
  code: string;
  title: string;
  description: string;
}

export interface FieldPhaseTemplate {
  key: FieldPhaseKey;
  number: number;
  title: string;
  short: string;
  goal: string;
  who: string;
  equipment: string;
  subphases: FieldSubphaseTemplate[];
  checks: string[];
  reportFields: ReportField[];
  risks: string;
  critical: boolean;
  progress: { unit: ProgressUnit | null; fieldKey: string | null };
}

export const FIELD_PROCESS: FieldPhaseTemplate[] = [
  {
    key: FieldPhaseKey.OFFICE,
    number: 0,
    title: 'Puna në zyrë',
    short: 'Zyra',
    goal: 'Para se ekipet të hyjnë në terren, Rroni dhe Edoni përgatisin bazën.',
    who: 'Rroni dhe Edoni',
    equipment: 'PV*SOL ose PVsyst, AutoCAD',
    subphases: [
      {
        code: '0.1',
        title: 'Lejet',
        description:
          'Për kyçjen si prosumer, kërkohet fillimisht autorizimi nga ERO dhe pastaj aplikimi te KEDS dhe te furnizuesi; për centrale më të mëdha procedura është më e gjatë, bashkë me lejet e komunës.',
      },
      {
        code: '0.2',
        title: 'Projekti',
        description:
          'Projektimi në PV*SOL ose PVsyst, skema elektrike dhe plani në AutoCAD, mbi planin topografik të fazës 1.',
      },
      {
        code: '0.3',
        title: 'Materiali',
        description:
          'Porosia nga Kina, afatet e transportit, kontrolli me Besin se çka arrin dhe kur.',
      },
      {
        code: '0.4',
        title: 'Kontraktori',
        description: 'Marrëveshja, çmimi për fazë dhe plani javor i punës.',
      },
    ],
    checks: [
      'Autorizimi ERO dhe aplikimi në KEDS të dorëzuara',
      'Projekti dhe skema të miratuara',
      'Materiali i porositur me data arritjeje',
      'Kontrata me kontraktorin e nënshkruar',
    ],
    reportFields: [],
    risks: '',
    critical: false,
    progress: { unit: null, fieldKey: null },
  },
  {
    key: FieldPhaseKey.SURVEY,
    number: 1,
    title: 'Matja e tokës – gjeodeti',
    short: 'Matja',
    goal: 'Të dihet saktë si është toka: kufijtë, lartësitë, pjerrësia dhe çfarë dheu ka nën sipërfaqe. Pa këtë, projekti në PV*SOL/AutoCAD vizatohet mbi supozime.',
    who: 'Gjeodeti i licencuar (kontraktor) · Rroni koordinon dhe pranon matjet · inxhinier gjeoteknik për testet e dheut',
    equipment:
      'Stacion total ose GNSS/GPS RTK, dron (për sipërfaqe të mëdha), kunja dhe bojë shenjimi, makinë për ngulje prove',
    subphases: [
      {
        code: '1.1',
        title: 'Kufijtë dhe kadastra',
        description:
          'Gjeodeti krahason kufijtë në terren me fletën poseduese dhe planin kadastral. Shenjohen pikat kufitare. Çdo mospërputhje raportohet para se të fillojë çdo punë tjetër.',
      },
      {
        code: '1.2',
        title: 'Incizimi topografik',
        description:
          'Matet e gjithë sipërfaqja: lartësitë, pjerrësia, kanalet ekzistuese, pemët, shtyllat elektrike dhe rrugët. Rezultati është plani topografik në AutoCAD, mbi të cilin Rroni e vendos projektin.',
      },
      {
        code: '1.3',
        title: 'Pikat referuese (repere)',
        description:
          'Vendosen 2–4 pika fikse që nuk lëvizin gjatë punës. Prej tyre maten më vonë të gjitha shtyllat, kanalet dhe lartësitë.',
      },
      {
        code: '1.4',
        title: 'Studimi gjeoteknik dhe ngulja provë',
        description:
          'Ngulen disa shtylla provë në pika përfaqësuese dhe bëhet testi i tërheqjes (pull-out). Testi tregon sa thellë duhet ngulur shtylla dhe a duhet shpim apo beton.',
      },
      {
        code: '1.5',
        title: 'Piketimi (shenjimi në terren)',
        description:
          'Pasi projekti miratohet, gjeodeti i bart në terren pozitat e rreshtave, të shtyllave, të kanaleve dhe të stacionit të inverterëve, me kunja dhe bojë.',
      },
    ],
    checks: [
      'Plani topografik është në AutoCAD dhe përputhet me kufijtë',
      'Raporti i testit të tërheqjes është pranuar nga furnitori i konstruksionit',
      'Pikat referuese janë të shenjuara dhe të fotografuara',
      'Piketimi është kontrolluar në disa pika të rastit para se të vijë makina e shtyllave',
    ],
    reportFields: [
      {
        key: 'pointsToday',
        label: 'Pika të matura / piketuara sot',
        type: 'NUMBER_OF_TOTAL',
        unit: 'pika',
        required: true,
        help: 'numër',
      },
      {
        key: 'boundaryMismatch',
        label: 'Mospërputhje me kufijtë',
        type: 'YES_NO_NOTE',
        help: 'po / jo + shënim',
      },
      {
        key: 'pullOutTest',
        label: 'Rezultati i testit të tërheqjes',
        type: 'NUMBER_PHOTO',
        unit: 'kN',
        help: 'vlerë + foto',
      },
      {
        key: 'topoPlan',
        label: 'Plani topografik i ngarkuar',
        type: 'FILE',
        help: 'PDF / DWG',
      },
    ],
    risks:
      'Kufij që nuk përputhen me kadastrën; dhe i butë ose shkëmb që nuk zbulohet pa ngulje provë.',
    critical: false,
    progress: { unit: 'pika', fieldKey: 'pointsToday' },
  },
  {
    key: FieldPhaseKey.SITE,
    number: 2,
    title: 'Organizimi i terrenit',
    short: 'Terreni',
    goal: 'Toka përgatitet që makineritë, materiali dhe ekipet të punojnë pa pengesa dhe pa rrezik: rrugë me zhavorr, sipërfaqe e rrafshuar, drenazh dhe kantier i rregulluar.',
    who: 'Kontraktori i punëve të tokës · Besi për pranimin dhe ruajtjen e materialit · Rroni për kontrollin e niveleve',
    equipment:
      'Ekskavator, buldozer ose grejder, rrul ngjeshës, kamionë për zhavorr (zall) dhe dhé, kontejner zyre/magazine, gardh i përkohshëm',
    subphases: [
      {
        code: '2.1',
        title: 'Kantieri',
        description:
          'Vendoset kontejneri, zona e magazinimit për panelet dhe konstruksionin, tualeti, rryma dhe uji i përkohshëm. Shënohet zona ku parkojnë kamionët.',
      },
      {
        code: '2.2',
        title: 'Gardhi dhe siguria',
        description:
          'Gardh i përkohshëm, tabela e kantierit dhe e sigurisë, kontrolli i hyrjes. Materiali nga Kina ka vlerë të lartë dhe duhet ruajtur.',
      },
      {
        code: '2.3',
        title: 'Pastrimi',
        description:
          'Hiqen bimësia, shkurret, gurët e mëdhenj dhe mbetjet. Shtresa e sipërme e dheut ruhet mënjanë nëse duhet më vonë.',
      },
      {
        code: '2.4',
        title: 'Rrafshimi dhe nivelimi',
        description:
          'Aty ku pjerrësia është më e madhe se sa e lejon konstruksioni, bëhet gërmim ose mbushje me dhé dhe ngjeshje. Llogaritet sasia e dheut që hiqet dhe që sillet.',
      },
      {
        code: '2.5',
        title: 'Rrugët e brendshme me zhavorr',
        description:
          'Hapet shtrati i rrugës, vendoset zhavorri (zalli) në shtresa dhe ngjeshet. Rrugët duhet të mbajnë kamionët me panele dhe makinën e shtyllave edhe kur bie shi.',
      },
      {
        code: '2.6',
        title: 'Drenazhimi',
        description:
          'Kanale anësore ose tuba për ujin e shiut, që uji të mos rrjedhë mbi kanalet e kabllove dhe të mos lajë themelet.',
      },
      {
        code: '2.7',
        title: 'Pranimi i materialit',
        description:
          'Çdo dërgesë kontrollohet kundër listës së porosisë: sasia, dëmtimet, numrat serikë. Besi e shënon në Stok, Rroni e konfirmon për projektin.',
      },
    ],
    checks: [
      'Rrugët janë të ngjeshura dhe mbajnë peshë para se të vijnë kamionët',
      'Nivelet e terrenit kontrollohen me gjeodetin kundër projektit',
      'Uji i shiut nuk mbetet në zonën e rreshtave',
      'Materiali i pranuar përputhet me listën e porosisë',
    ],
    reportFields: [
      {
        key: 'roadMeters',
        label: 'Metra rrugë të përfunduara',
        type: 'NUMBER_OF_TOTAL',
        unit: 'm',
        required: true,
        help: 'numër',
      },
      {
        key: 'trucks',
        label: 'Kamionë zhavorr / dhé të sjellë',
        type: 'NUMBER',
        help: 'numër',
      },
      {
        key: 'deliveriesDamaged',
        label: 'Dërgesa të pranuara (me dëmtime?)',
        type: 'YES_NO_NOTE',
        help: 'po / jo + foto',
      },
      {
        key: 'sitePhoto',
        label: 'Foto e kantierit në fund të ditës',
        type: 'PHOTO',
        help: 'foto',
      },
    ],
    risks:
      'Shiu i vjeshtës dhe pranverës e kthen terrenin në baltë; material i dëmtuar në transport që zbulohet vonë.',
    critical: false,
    progress: { unit: 'metra rrugë', fieldKey: 'roadMeters' },
  },
  {
    key: FieldPhaseKey.PILES,
    number: 3,
    title: 'Vendosja e shtyllave',
    short: 'Shtyllat',
    goal: 'Shtyllat e çelikut ngulen në tokë në pozitat e sakta, në thellësinë e duhur dhe vertikalisht. Gjithë konstruksioni dhe panelet mbështeten mbi to për 25–30 vjet.',
    who: 'Ekipi i makinës së shtyllave (kontraktori) · gjeodeti për pozitat · Rroni për kontrollin dhe pranimin',
    equipment:
      'Makinë hidraulike për ngulje (rammer), stacion total ose GPS, nivelë, metër, makinë shpimi për rastet me gurë',
    subphases: [
      {
        code: '3.1',
        title: 'Kontrolli i piketimit',
        description:
          'Para çdo rreshti, gjeodeti ose kryetari i ekipit kontrollon kunjat kundër planit. Gabimi në këtë fazë përsëritet në të gjithë rreshtin.',
      },
      {
        code: '3.2',
        title: 'Ngulja',
        description:
          'Shtyllat ngulen zakonisht 1.5–2 m thellë, sipas raportit gjeoteknik dhe udhëzimit të furnitorit. Çdo shtyllë merr numrin e vet sipas planit.',
      },
      {
        code: '3.3',
        title: 'Kontrolli i lartësisë dhe vertikalitetit',
        description:
          'Matet lartësia e kokës së shtyllës, pjerrësia dhe rreshtimi. Toleranca jepet nga furnitori i konstruksionit; shtyllat jashtë tolerancës shënohen menjëherë.',
      },
      {
        code: '3.4',
        title: 'Rastet me pengesë (refuzim)',
        description:
          'Kur shtylla ndalet para thellësisë së duhur (gur, shkëmb), bëhet shpim paraprak, betonim ose testim i shtyllës siç është. Vendimi merret nga Rroni.',
      },
      {
        code: '3.5',
        title: 'Testet e tërheqjes në shtyllat e punës',
        description:
          'Në disa shtylla të zgjedhura rastësisht përsëritet testi i tërheqjes për të konfirmuar se themelet mbajnë sipas llogaritjes.',
      },
      {
        code: '3.6',
        title: 'Regjistri i shtyllave',
        description:
          'Për çdo rresht shënohen: numri i shtyllave, thellësia, rastet me refuzim dhe korrigjimet. Ky regjistër hyn në dokumentacionin final.',
      },
    ],
    checks: [
      'Thellësia dhe lartësia brenda tolerancës',
      'Rreshtimi i drejtë (kontrolli me litar ose me gjeodet)',
      'Çdo refuzim ka zgjidhje të dokumentuar',
      'Shtyllat e dëmtuara nga ngulja (zinku i shkatërruar) janë riparuar ose zëvendësuar',
    ],
    reportFields: [
      {
        key: 'pilesToday',
        label: 'Shtylla të ngulura sot',
        type: 'NUMBER_OF_TOTAL',
        unit: 'shtylla',
        required: true,
        help: 'numër, nga gjithsej',
      },
      {
        key: 'rowZone',
        label: 'Rreshti / zona',
        type: 'ZONE',
        help: 'zgjedhje',
      },
      {
        key: 'refusals',
        label: 'Shtylla me refuzim',
        type: 'NUMBER_PHOTO',
        unit: 'shtylla',
        help: 'numër + foto',
      },
      {
        key: 'outOfTolerance',
        label: 'Shtylla jashtë tolerancës',
        type: 'NUMBER_NOTE',
        unit: 'shtylla',
        help: 'numër + shënim',
      },
    ],
    risks:
      'Gurë dhe shkëmb i paparashikuar; makina punon shpejt, por gabimi i piketimit shumëzohet në qindra shtylla.',
    critical: true,
    progress: { unit: 'shtylla', fieldKey: 'pilesToday' },
  },
  {
    key: FieldPhaseKey.STRUCTURE,
    number: 4,
    title: 'Konstruksioni dhe profilet',
    short: 'Konstruksioni',
    goal: 'Mbi shtylla montohet konstruksioni: mbajtëset e pjerrëta, profilet horizontale dhe lidhjet. Këndi i pjerrësisë dhe distanca mes rreshtave përcaktojnë sa rrymë prodhon centrali.',
    who: 'Ekipi i montimit (kontraktori) · Rroni për këndin, distancat dhe shtrëngimin',
    equipment:
      'Çelës dinamometrik (për forcën e shtrëngimit), nivelë, inklinometër, metër, laser',
    subphases: [
      {
        code: '4.1',
        title: 'Mbajtëset e pjerrëta',
        description:
          'Montohen mbajtëset mbi shtylla në këndin e projektit (në Kosovë zakonisht rreth 25–35°, sipas PV*SOL/PVsyst).',
      },
      {
        code: '4.2',
        title: 'Profilet horizontale',
        description:
          'Montohen profilet ku do të vendosen panelet. Distanca mes profileve duhet të përputhet me pikat e fiksimit që lejon prodhuesi i panelit.',
      },
      {
        code: '4.3',
        title: 'Distanca mes rreshtave',
        description:
          'Kontrollohet distanca nga një rresht te tjetri (pitch). Nëse rreshtat janë shumë afër, rreshti i parë hedh hije mbi të dytin në dimër.',
      },
      {
        code: '4.4',
        title: 'Shtrëngimi i bulonave',
        description:
          'Çdo bulon shtrëngohet me forcën e caktuar nga furnitori dhe shenjohet me bojë pasi kontrollohet. Bulonat e lirë lëshojnë konstruksionin nga era.',
      },
      {
        code: '4.5',
        title: 'Tokëzimi i konstruksionit',
        description:
          'Rreshtat lidhen me përçuesin e tokëzimit, që e gjithë struktura të jetë e mbrojtur nga rrufeja dhe defektet elektrike.',
      },
      {
        code: '4.6',
        title: 'Pranimi i konstruksionit',
        description:
          'Rroni kontrollon rresht pas rreshti para se të fillojnë panelet: këndi, rreshtimi, bulonat, tokëzimi.',
      },
    ],
    checks: [
      'Këndi i pjerrësisë sipas projektit',
      'Distanca mes rreshtave sipas planit',
      'Bulonat të shtrënguara dhe të shenjuara',
      'Rreshtat e lidhur në tokëzim',
    ],
    reportFields: [
      {
        key: 'rowsToday',
        label: 'Rreshta të montuar sot',
        type: 'NUMBER_OF_TOTAL',
        unit: 'rreshta',
        required: true,
        help: 'numër, nga gjithsej',
      },
      {
        key: 'measuredAngle',
        label: 'Këndi i matur',
        type: 'VALUE',
        unit: '°',
        help: 'vlerë',
      },
      {
        key: 'boltsChecked',
        label: 'Bulona të kontrolluar',
        type: 'YES_NO_NOTE',
        help: 'po / jo',
      },
      {
        key: 'rowPhoto',
        label: 'Foto e rreshtit të përfunduar',
        type: 'PHOTO',
        help: 'foto',
      },
    ],
    risks:
      'Kënd i gabuar ose distancë më e vogël se në projekt; bulona të pashtrënguara që zbulohen vetëm pas erës së parë të fortë.',
    critical: false,
    progress: { unit: 'rreshta', fieldKey: 'rowsToday' },
  },
  {
    key: FieldPhaseKey.TRENCHES,
    number: 5,
    title: 'Kanalet dhe kabllot',
    short: 'Kanalet',
    goal: 'Hapen kanalet, shtrohen kabllot DC, AC, të komunikimit dhe të tokëzimit, dhe mbyllen sipas standardit. Pasi mbulohen, kabllot nuk shihen më, prandaj kjo fazë kërkon foto dhe kontroll para mbylljes.',
    who: 'Ekipi i tokës dhe ekipi i elektrikëve (kontraktori) · Rroni për shtrimin dhe kontrollin para mbylljes',
    equipment:
      'Ekskavator me kovë të ngushtë, rërë, tuba HDPE, shirit paralajmërues, rrul ngjeshës, etiketa për kabllo',
    subphases: [
      {
        code: '5.1',
        title: 'Trasimi',
        description:
          'Gjeodeti ose ekipi shenjon rrugën e kanaleve sipas skemës në AutoCAD: nga rreshtat te kutitë dhe inverterët, dhe nga inverterët te stacioni.',
      },
      {
        code: '5.2',
        title: 'Hapja e kanalit',
        description:
          'Gërmohet në thellësinë e projektit, zakonisht 0.6–0.9 m për kabllot DC dhe AC të tensionit të ulët, më thellë për kabllot e tensionit të mesëm. Dheu vendoset në njërën anë.',
      },
      {
        code: '5.3',
        title: 'Shtrati me rërë',
        description:
          'Në fund të kanalit hidhet një shtresë rëre (rreth 10 cm) që kabllot të mos dëmtohen nga gurët.',
      },
      {
        code: '5.4',
        title: 'Shtrimi i kabllove',
        description:
          'Shtrohen kabllot në tuba ose direkt në rërë, me distancë mes tyre sipas projektit, si dhe përçuesi i tokëzimit dhe kablli i komunikimit. Në kalimet e rrugëve, kabllot hyjnë në tuba me mbrojtje shtesë.',
      },
      {
        code: '5.5',
        title: 'Etiketimi',
        description:
          'Çdo kabllo shënohet në të dy skajet: cili string, cili inverter. Pa etiketë, gabimi më vonë kërkohet me orë të tëra.',
      },
      {
        code: '5.6',
        title: 'Mbulimi',
        description:
          'Rërë mbi kabllot, shiriti paralajmërues, pastaj dheu në shtresa dhe ngjeshja.',
      },
      {
        code: '5.7',
        title: 'Foto para mbylljes',
        description:
          'Rroni ose ekipi fotografon çdo segment para se të mbulohet, me shënimin e pozitës. Këto foto janë e vetmja dëshmi e asaj që është nën tokë.',
      },
    ],
    checks: [
      'Thellësia e kanalit sipas projektit',
      'Shtrati me rërë dhe pa gurë',
      'Kabllot e etiketuara në të dy skajet',
      'Foto e çdo segmenti para mbulimit',
      'Shiriti paralajmërues i vendosur',
    ],
    reportFields: [
      {
        key: 'trenchMeters',
        label: 'Metra kanal të hapur sot',
        type: 'NUMBER_OF_TOTAL',
        unit: 'm',
        required: true,
        help: 'numër',
      },
      {
        key: 'cableMeters',
        label: 'Metra kabllo të shtruar',
        type: 'NUMBER_BY_TYPE',
        unit: 'm',
        options: ['DC', 'AC', 'komunikim', 'tokëzim'],
        help: 'numër, sipas llojit',
      },
      {
        key: 'coveredSegments',
        label: 'Segmente të mbuluara',
        type: 'NUMBER_PHOTO',
        help: 'numër + foto para mbulimit',
      },
      {
        key: 'measuredDepth',
        label: 'Thellësia e matur',
        type: 'VALUE',
        unit: 'm',
        help: 'vlerë',
      },
    ],
    risks:
      'Kabllo e dëmtuar gjatë mbulimit; kanal i mbuluar pa foto dhe pa kontroll; uji në kanal pas shiut.',
    critical: true,
    progress: { unit: 'metra kanal', fieldKey: 'trenchMeters' },
  },
  {
    key: FieldPhaseKey.PANELS,
    number: 6,
    title: 'Montimi i paneleve',
    short: 'Panelet',
    goal: 'Panelet vendosen mbi profilet, fiksohen dhe lidhen në stringje. Kjo është faza që klienti e sheh, por cilësia varet nga fazat para saj.',
    who: 'Ekipi i montimit dhe elektrikët (kontraktori) · Besi për shpërndarjen nga magazina · Rroni për lidhjet dhe matjet',
    equipment:
      'Çelës dinamometrik, kllapa (clamps), konektorë MC4 dhe vegla për to, multimetër për Voc, lidhëse kabllosh rezistente ndaj UV',
    subphases: [
      {
        code: '6.1',
        title: 'Kontrolli para montimit',
        description:
          'Panelet kontrollohen për xhama të plasaritur, korniza të përkulura dhe kabllo të dëmtuara. Ruhen numrat serikë për garancinë.',
      },
      {
        code: '6.2',
        title: 'Shpërndarja në rreshta',
        description:
          'Paletat çohen te rreshtat sipas planit të ditës, që panelet të mos qëndrojnë gjatë në tokë.',
      },
      {
        code: '6.3',
        title: 'Fiksimi',
        description:
          'Panelet fiksohen me kllapa vetëm në zonat që lejon prodhuesi dhe me forcën e caktuar të shtrëngimit.',
      },
      {
        code: '6.4',
        title: 'Lidhja e stringjeve',
        description:
          'Panelet lidhen në seri sipas skemës. Konektorët duhet të jenë të të njëjtit lloj dhe markë, të shtrënguar deri në fund.',
      },
      {
        code: '6.5',
        title: 'Matja e çdo stringu',
        description:
          'Matet tensioni (Voc) dhe kontrollohet polariteti i çdo stringu para se të lidhet me inverterin. Vlera krahasohet me llogaritjen.',
      },
      {
        code: '6.6',
        title: 'Rregullimi i kabllove',
        description:
          'Kabllot fiksohen nën panele me lidhëse UV, larg skajeve të mprehta dhe pa u varur në tokë.',
      },
    ],
    checks: [
      'Asnjë panel i dëmtuar nuk është montuar',
      'Kllapat në zonat e lejuara dhe të shtrënguara',
      'Voc i çdo stringu brenda vlerës së pritur',
      'Polariteti i saktë',
      'Kabllot të fiksuara, jo të varura',
    ],
    reportFields: [
      {
        key: 'panelsToday',
        label: 'Panele të montuara sot',
        type: 'NUMBER_OF_TOTAL',
        unit: 'panele',
        required: true,
        help: 'numër, nga gjithsej',
      },
      {
        key: 'damagedPanels',
        label: 'Panele të dëmtuar të gjetur',
        type: 'NUMBER_PHOTO',
        unit: 'panele',
        help: 'numër + foto + numri serik',
      },
      {
        key: 'damagedSerials',
        label: 'Numri serik i paneleve të dëmtuar',
        type: 'TEXT',
      },
      {
        key: 'stringsMeasured',
        label: 'Stringje të matura',
        type: 'VALUES_LIST',
        unit: 'V',
        help: 'numër + vlerat Voc',
      },
      {
        key: 'stringsDeviation',
        label: 'Stringje me devijim',
        type: 'NUMBER_NOTE',
        help: 'numër + shënim',
      },
    ],
    risks:
      'Konektorë të përzier ose të pashtrënguar (shkak i shpeshtë zjarri); panele të plasaritur nga ecja ose rënia.',
    critical: false,
    progress: { unit: 'panele', fieldKey: 'panelsToday' },
  },
  {
    key: FieldPhaseKey.INVERTERS,
    number: 7,
    title: 'Inverterët dhe lidhja elektrike',
    short: 'Inverterët',
    goal: 'Montohen inverterët, kutitë dhe pulti AC; për projekte të mëdha edhe trafostacioni. Lidhet sistemi i monitorimit, që centrali të shihet nga zyra.',
    who: 'Elektrikët (kontraktori) · Rroni për skemën dhe kontrollin · KEDS për pikën e kyçjes',
    equipment:
      'Vegla elektrike me izolim, aparat për matje, laptop për konfigurimin e inverterëve, router/modem për monitorim',
    subphases: [
      {
        code: '7.1',
        title: 'Montimi i inverterëve dhe kutive',
        description:
          'Inverterët montohen në mbajtëse ose në stacion, me hapësirë për ajrosje dhe mbrojtje nga dielli direkt.',
      },
      {
        code: '7.2',
        title: 'Lidhja DC',
        description:
          'Stringjet lidhen me inverterët sipas skemës, me çelësat DC të hapur gjatë punës.',
      },
      {
        code: '7.3',
        title: 'Pulti AC dhe mbrojtjet',
        description:
          'Montohen ndërprerësit, mbrojtja nga mbitensioni (SPD) dhe matja. Kabllot AC lidhen deri te pika e kyçjes.',
      },
      {
        code: '7.4',
        title: 'Trafostacioni (projekte të mëdha)',
        description:
          'Për centrale që kyçen në tension të mesëm, montohet trafostacioni sipas kushteve të KEDS.',
      },
      {
        code: '7.5',
        title: 'Monitorimi',
        description:
          'Inverterët lidhen me internet dhe me aplikacionin e prodhuesit (p.sh. FusionSolar, Sunny Portal), që prodhimi dhe gabimet të shihen nga distanca.',
      },
      {
        code: '7.6',
        title: 'Siguria e përhershme',
        description:
          'Gardhi i përhershëm, kamerat dhe ndriçimi, nëse janë në projekt.',
      },
    ],
    checks: [
      'Lidhjet sipas skemës në AutoCAD',
      'Mbrojtjet AC dhe DC të montuara',
      'Inverterët të etiketuar dhe të regjistruar me numër serik',
      'Monitorimi dërgon të dhëna',
    ],
    reportFields: [
      {
        key: 'invertersToday',
        label: 'Inverterë të montuar',
        type: 'NUMBER_OF_TOTAL',
        unit: 'inverterë',
        required: true,
        help: 'numër, nga gjithsej',
      },
      {
        key: 'stringsConnected',
        label: 'Stringje të lidhura',
        type: 'NUMBER',
        help: 'numër',
      },
      {
        key: 'monitoringActive',
        label: 'Monitorimi aktiv',
        type: 'YES_NO_NOTE',
        help: 'po / jo',
      },
      {
        key: 'panelPhoto',
        label: 'Foto e pultit dhe e etiketave',
        type: 'PHOTO',
        help: 'foto',
      },
    ],
    risks:
      'Lidhje të ndërruara mes stringjeve dhe inverterëve; monitorim që nuk lidhet sepse mungon interneti në terren.',
    critical: false,
    progress: { unit: 'inverterë', fieldKey: 'invertersToday' },
  },
  {
    key: FieldPhaseKey.TESTING,
    number: 8,
    title: 'Testimi dhe vënia në punë',
    short: 'Testimi',
    goal: 'Para se centrali të kyçet në rrjet, testohet çdo pjesë. Testet dokumentohen sipas standardit IEC 62446-1 dhe janë pjesë e dorëzimit dhe e garancisë.',
    who: 'Rroni dhe elektrikët · KEDS për pranimin teknik',
    equipment:
      'Aparat testimi PV (izolim, Voc, Isc), matës i kurbës I-V, kamerë termike (projekte të mëdha)',
    subphases: [
      {
        code: '8.1',
        title: 'Kontrolli vizual',
        description:
          'Kalim i plotë nëpër central: panele, konektorë, kabllo, etiketa, gardh, shenja paralajmëruese.',
      },
      {
        code: '8.2',
        title: 'Testet elektrike bazë',
        description:
          'Vazhdimësia e tokëzimit, polariteti, tensioni Voc, rryma Isc dhe rezistenca e izolimit për çdo string.',
      },
      {
        code: '8.3',
        title: 'Kurba I-V dhe termografia',
        description:
          'Për projekte të mëdha: kurba I-V e stringjeve dhe fotografimi termik i paneleve në diell, që gjen panele ose lidhje me defekt.',
      },
      {
        code: '8.4',
        title: 'Pranimi teknik nga KEDS',
        description:
          'Pas ndërtimit, investitori i kërkon KEDS-it pranimin teknik të objektit energjetik; ERO e konsideron projektin të përfunduar nga data e këtij pranimi.',
      },
      {
        code: '8.5',
        title: 'Ndezja',
        description:
          'Inverterët ndizen me radhë, kontrollohet prodhimi i parë dhe sinjalet në monitorim.',
      },
    ],
    checks: [
      'Të gjitha stringjet të testuara dhe vlerat të ruajtura',
      'Rezistenca e izolimit mbi vlerën minimale',
      'Asnjë pikë e nxehtë në termografi (nëse bëhet)',
      'Procesverbali i pranimit teknik nga KEDS',
    ],
    reportFields: [
      {
        key: 'stringsTested',
        label: 'Stringje të testuara',
        type: 'NUMBER_OF_TOTAL',
        unit: 'stringje',
        required: true,
        help: 'numër + skedari i testit',
      },
      {
        key: 'testFile',
        label: 'Skedari i testit',
        type: 'FILE',
        help: 'PDF',
      },
      {
        key: 'failedTests',
        label: 'Teste të dështuara',
        type: 'NUMBER_NOTE',
        help: 'numër + shënim',
      },
      {
        key: 'kedsAcceptanceDate',
        label: 'Data e pranimit teknik',
        type: 'DATE',
        help: 'datë',
      },
      {
        key: 'firstDayKwh',
        label: 'Prodhimi i ditës së parë',
        type: 'KWH',
        unit: 'kWh',
        help: 'kWh',
      },
    ],
    risks:
      'Testet bëhen me nxitim dhe pa u ruajtur; pritja për pranimin teknik vonon ndezjen.',
    critical: true,
    progress: { unit: 'stringje', fieldKey: 'stringsTested' },
  },
  {
    key: FieldPhaseKey.HANDOVER,
    number: 9,
    title: 'Dorëzimi te klienti',
    short: 'Dorëzimi',
    goal: 'Klienti merr centralin bashkë me gjithë dokumentacionin dhe di si ta përdorë. ACE ruan të gjitha të dhënat për garancinë dhe mirëmbajtjen.',
    who: 'Rroni përgatit · Edoni ose Vigani e dorëzojnë · klienti nënshkruan',
    equipment:
      'Aplikacioni ACE (dosja e projektit), Google Drive, shablloni i procesverbalit',
    subphases: [
      {
        code: '9.1',
        title: 'Vizatimet siç u ndërtua (as-built)',
        description:
          'Skema dhe plani përditësohen me çdo ndryshim që u bë në terren.',
      },
      {
        code: '9.2',
        title: 'Dosja e projektit',
        description:
          'Raportet e testeve, regjistri i shtyllave, fotot e kanaleve, numrat serikë të paneleve dhe inverterëve, garancitë.',
      },
      {
        code: '9.3',
        title: 'Trajnimi i klientit',
        description:
          'Si ta lexojë monitorimin, çka të bëjë kur sheh gabim, kë ta thërrasë.',
      },
      {
        code: '9.4',
        title: 'Procesverbali i dorëzimit',
        description:
          'Dokumenti që klienti e nënshkruan. Projekti mbyllet në aplikacion vetëm me këtë dokument.',
      },
      {
        code: '9.5',
        title: 'Plani i mirëmbajtjes',
        description:
          'Datat e kontrolleve periodike, pastrimit të paneleve dhe kontrollit të bulonave.',
      },
    ],
    checks: [
      'Dosja e projektit e plotë në aplikacion',
      'Procesverbali i nënshkruar',
      'Klienti ka qasje në monitorim',
    ],
    reportFields: [
      {
        key: 'documents',
        label: 'Dokumente të ngarkuara',
        type: 'FILE',
        help: 'listë',
      },
      {
        key: 'signedProtocol',
        label: 'Procesverbali i nënshkruar',
        type: 'FILE',
        help: 'PDF',
      },
      {
        key: 'firstMaintenanceDate',
        label: 'Data e kontrollit të parë të mirëmbajtjes',
        type: 'DATE',
        help: 'datë',
      },
    ],
    risks:
      'Dokumentet mbeten nëpër telefonat e ekipit dhe nuk gjenden kur klienti kërkon garancinë.',
    critical: false,
    progress: { unit: null, fieldKey: null },
  },
];

export const FIELD_PHASE_BY_KEY = Object.fromEntries(
  FIELD_PROCESS.map((p) => [p.key, p]),
) as Record<FieldPhaseKey, FieldPhaseTemplate>;

/** "Faza 3 · Vendosja e shtyllave" */
export const phaseLabel = (key: FieldPhaseKey) =>
  `Faza ${FIELD_PHASE_BY_KEY[key].number} · ${FIELD_PHASE_BY_KEY[key].title}`;

/** Code -> phase, for PATCH /field/projects/:id/subphases/:code. */
export const SUBPHASE_BY_CODE = new Map(
  FIELD_PROCESS.flatMap((p) =>
    p.subphases.map((s) => [s.code, { phase: p.key, ...s }] as const),
  ),
);

/** Reports are due every working day before this hour (Kosovo time). */
export const REPORT_DEADLINE_HOUR = 17;

/** What GET /field/process returns. */
export const processView = () => ({
  phases: FIELD_PROCESS,
  reportDeadline: `${REPORT_DEADLINE_HOUR}:00`,
  workingDays: 'Hënë–Shtunë (e diela pushim)',
  flow: [
    'Ekipi në terren (foto · numra · zë; çdo ditë, para orës 17:00)',
    'Rroni (kontrollon, zbërthen, miraton; brenda ditës)',
    'Aplikacioni (faza · progresi · dosja; automatikisht)',
    'Edoni & Vigani (shohin pa telefonuar; në kohë reale)',
  ],
  note: 'Vlerat teknike janë tipike dhe konfirmohen me Rronin për çdo projekt.',
});
