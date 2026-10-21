// Fills the database with how ACE Solar Energy works: the people and their
// roles, outside parties, and for each of the 11 phases its description,
// checklist, "who does what" and templates.
//
// Run: npx prisma db seed
// Safe to run again: existing rows are updated or left alone, never duplicated,
// and a phase's duties are only created if that phase has none yet (so edits
// made in the app are kept).

import { DealPhase, Department, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const PEOPLE = [
  {
    fullName: 'Edon',
    role: 'Pronar',
    department: Department.MANAGEMENT,
    roles: ['Menaxheri i përgjithshëm', 'Prokurimi dhe importi'],
  },
  {
    fullName: 'Blerta',
    role: 'Shitje',
    department: Department.SALES,
    roles: ['Shitja dhe partneritetet', 'Marketingu'],
  },
];

// Roles nobody holds yet; the company assigns them in "Struktura".
const VACANT_ROLES = [
  'Inxhinieri teknik',
  'Koordinatori i projekteve',
  'Financa dhe administrata',
  'Shërbimi pas shitjes',
];

const PARTIES = [
  {
    name: 'Furnitori në Kinë',
    description: 'Prodhues / eksportues',
    managedBy: 'Edon',
  },
  {
    name: 'Spedicioni dhe agjenti doganor',
    description: 'Transporti dhe zhdoganimi',
    managedBy: 'Edon',
  },
  {
    name: 'Partnerët e shitjes',
    description: 'Rishitës dhe ndërmjetës që sjellin klientë',
    managedBy: 'Blerta',
  },
  {
    name: 'Kontraktori i instalimit',
    description: 'Instalon sistemet në terren',
    managedBy: null,
  },
  {
    name: 'Operatori i rrjetit',
    description: 'Operatori i shpërndarjes',
    managedBy: null,
  },
];

type Duty = { role?: string; party?: string; duty: string; isLead?: boolean };

const PHASES: Record<
  DealPhase,
  { description: string; checklist: string[]; duties: Duty[] }
> = {
  PRODUCT_SELECTION: {
    description:
      'Zgjedhja e paneleve, inverterëve dhe baterive që do të blihen, sipas kërkesave të klientëve dhe marzheve.',
    checklist: [
      'Shqyrtimi i kërkesës nga projektet e hapura dhe klientët e rinj',
      'Krahasimi i specifikave teknike',
      'Kontrolli i certifikatave (CE, IEC)',
      'Përcaktimi i kostos së synuar dhe i çmimit të shitjes',
      'Miratimi i përzgjedhjes nga menaxheri i përgjithshëm',
    ],
    duties: [
      {
        role: 'Menaxheri i përgjithshëm',
        duty: 'Miraton gamën e produkteve',
        isLead: true,
      },
      {
        role: 'Inxhinieri teknik',
        duty: 'Kontrollon specifikat dhe përputhshmërinë',
      },
      {
        role: 'Shitja dhe partneritetet',
        duty: 'Tregon çfarë kërkojnë klientët',
      },
    ],
  },
  SUPPLIER_SOURCING: {
    description:
      'Gjetja e prodhuesve, kryesisht në Kinë, dhe marrëveshja për çmimin, pagesën dhe dorëzimin.',
    checklist: [
      'Oferta nga të paktën tre furnitorë',
      'Verifikimi i fletëve teknike ose i mostrave',
      'Marrëveshja për kushtet e pagesës dhe të dorëzimit',
      'Pranimi i faturës proforma',
    ],
    duties: [
      {
        role: 'Prokurimi dhe importi',
        duty: 'Kërkon oferta, negocion kushtet',
        isLead: true,
      },
      {
        role: 'Financa dhe administrata',
        duty: 'Kontrollon kushtet e pagesës',
      },
      {
        party: 'Furnitori në Kinë',
        duty: 'Oferta, mostra dhe faturë proforma',
      },
    ],
  },
  ORDER_CUSTOMS: {
    description: 'Pagesa, transporti dhe zhdoganimi i mallit në Kosovë.',
    checklist: [
      'Pagesa e paradhënies',
      'Rezervimi i transportit',
      'Pranimi i faturës, listës së paketimit, fletëngarkesës dhe certifikatës së origjinës',
      'Dorëzimi i deklaratës doganore',
      'Pagesa e doganës dhe e TVSH-së',
    ],
    duties: [
      {
        role: 'Prokurimi dhe importi',
        duty: 'Bën porosinë, ndjek dërgesën',
        isLead: true,
      },
      { role: 'Financa dhe administrata', duty: 'Pagesat dhe kostot doganore' },
      {
        party: 'Spedicioni dhe agjenti doganor',
        duty: 'Transporti dhe zhdoganimi',
      },
    ],
  },
  STOCK: {
    description:
      'Pranimi i mallit, kontrolli i tij dhe mbajtja e saktë e stokut.',
    checklist: [
      'Numërimi i dërgesës sipas listës së paketimit',
      'Kontrolli dhe fotografimi i dëmeve',
      'Përditësimi i stokut në sistem',
      'Rezervimi i mallit për projektet e nënshkruara',
    ],
    duties: [
      {
        role: 'Koordinatori i projekteve',
        duty: 'Pranimi i mallit, numërimi i stokut, rezervimet',
        isLead: true,
      },
      {
        role: 'Prokurimi dhe importi',
        duty: 'Ankesat për mall të dëmtuar ose që mungon',
      },
    ],
  },
  LEAD: {
    description:
      'Kontakti i parë me një klient të interesuar: kuptimi i nevojës dhe marrëveshja për hapin e radhës.',
    checklist: [
      'Regjistrimi i të dhënave të kontaktit',
      'Shënimi i vendndodhjes dhe i llojit të kulmit',
      'Mbledhja e faturave të rrymës ose e konsumit mujor',
      'Vlerësimi i përafërt i madhësisë së sistemit',
      'Marrëveshja për hapin e radhës (data e inspektimit)',
    ],
    duties: [
      {
        role: 'Shitja dhe partneritetet',
        duty: 'Kontakti i parë dhe vlerësimi i klientit',
        isLead: true,
      },
      { role: 'Marketingu', duty: 'Sjell klientë të rinj' },
      { party: 'Partnerët e shitjes', duty: 'Rekomandojnë klientë' },
    ],
  },
  SURVEY_DESIGN: {
    description: 'Vizita në terren dhe projektimi i sistemit.',
    checklist: [
      'Vizita në terren',
      'Matja dhe fotografimi i kulmit',
      'Kontrolli i hijezimit dhe i strukturës',
      'Projektimi i sistemit (panelet, inverteri, vendosja)',
      'Përgatitja e vlerësimit të prodhimit',
    ],
    duties: [
      {
        role: 'Inxhinieri teknik',
        duty: 'Inspektimet në terren dhe projektimi i sistemit',
        isLead: true,
      },
      { role: 'Shitja dhe partneritetet', duty: 'Mban klientin të informuar' },
    ],
  },
  QUOTE_CONTRACT: {
    description:
      'Llogaritja e çmimit sipas projektimit, marrëveshja për kushtet dhe nënshkrimi i kontratës.',
    checklist: [
      'Përgatitja e ofertës sipas projektimit',
      'Kontrolli i marzhit',
      'Dërgimi dhe shpjegimi i ofertës për klientin',
      'Marrëveshja për planin e pagesave',
      'Nënshkrimi i kontratës',
      'Pranimi i paradhënies',
    ],
    duties: [
      {
        role: 'Shitja dhe partneritetet',
        duty: 'Oferta dhe negocimi',
        isLead: true,
      },
      {
        role: 'Financa dhe administrata',
        duty: 'Çmimet, kontrata dhe faturimi',
      },
      { role: 'Menaxheri i përgjithshëm', duty: 'Miraton zbritjet' },
    ],
  },
  PERMITS_GRID: {
    description:
      'Miratimi për ndërtim dhe kyçje në rrjet. Pastaj instalimi mund të planifikohet me kontraktorin.',
    checklist: [
      'Përgatitja e skemës njëpolare dhe e certifikatave të pajisjeve',
      'Dërgimi i aplikimit për kyçje te operatori i shpërndarjes',
      'Përgjigjet në pyetjet teknike të operatorit',
      'Pëlqimi komunal, nëse madhësia e projektit e kërkon',
      'Njoftimi i klientit për afatin real',
    ],
    duties: [
      {
        role: 'Koordinatori i projekteve',
        duty: 'Aplikimet, ndjekja, njoftimet për klientin',
        isLead: true,
      },
      { role: 'Inxhinieri teknik', duty: 'Dokumentet teknike' },
      { party: 'Operatori i rrjetit', duty: 'Shqyrton dhe miraton kyçjen' },
    ],
  },
  INSTALLATION: {
    description: 'Kontraktori instalon sistemin në terren.',
    checklist: [
      'Dërgimi i materialeve në terren',
      'Lëshimi i urdhrit të punës për kontraktorin',
      'Vendosja e masave të sigurisë',
      'Instalimi sipas projektimit',
      'Kontrolli i cilësisë, i dokumentuar me foto',
    ],
    duties: [
      {
        role: 'Koordinatori i projekteve',
        duty: 'Urdhrat e punës dhe planifikimi',
        isLead: true,
      },
      {
        role: 'Inxhinieri teknik',
        duty: 'Kontrolli i cilësisë së punës së kontraktorit',
      },
      { party: 'Kontraktori i instalimit', duty: 'Instalon sistemin' },
    ],
  },
  COMMISSIONING: {
    description: 'Testimi, kyçja dhe dorëzimi i sistemit te klienti.',
    checklist: [
      'Testimi i sistemit (vargjet, inverteri, tokëzimi)',
      'Aktivizimi i kyçjes në rrjet nga operatori',
      'Konfigurimi i aplikacionit të monitorimit',
      'Trajnimi i klientit',
      'Nënshkrimi i dokumenteve të dorëzimit',
      'Dërgimi i faturës përfundimtare',
    ],
    duties: [
      {
        role: 'Inxhinieri teknik',
        duty: 'Testimi dhe vënia në punë',
        isLead: true,
      },
      { role: 'Financa dhe administrata', duty: 'Fatura përfundimtare' },
      { party: 'Operatori i rrjetit', duty: 'Njehsori dhe kyçja' },
    ],
  },
  AFTER_SALES: {
    description:
      'Mbështetja pas dorëzimit: garancia, mirëmbajtja dhe rekomandimet.',
    checklist: [
      'Telefonata kontrolluese pas 30 ditësh',
      'Arkivimi i dokumenteve të garancisë',
      'Marrëveshja për planin e mirëmbajtjes',
      'Kërkimi i një vlerësimi ose rekomandimi',
    ],
    duties: [
      {
        role: 'Shërbimi pas shitjes',
        duty: 'Garancia dhe mirëmbajtja',
        isLead: true,
      },
      { role: 'Shitja dhe partneritetet', duty: 'Rekomandimet dhe zgjerimet' },
    ],
  },
};

const TEMPLATES: {
  name: string;
  phase: DealPhase | null;
  subject: string;
  body: string;
}[] = [
  {
    name: 'Kërkesë për ofertë te furnitori',
    phase: DealPhase.SUPPLIER_SOURCING,
    subject: 'Kërkesë për ofertë nga {{companyName}}',
    body: `Përshëndetje,

{{companyName}} po përgatit një porosi për Kosovën dhe do të dëshironte çmimin tuaj më të mirë për artikujt më poshtë, me kushtet e dorëzimit (FOB / CIF), afatin e dorëzimit dhe kushtet e pagesës.

[artikujt dhe sasitë]

Ju lutemi bashkëngjitni fletët teknike dhe certifikatat.

Me respekt,
{{senderName}}
{{companyName}}`,
  },
  {
    name: 'Konfirmim i inspektimit në terren',
    phase: DealPhase.SURVEY_DESIGN,
    subject: 'Inspektimi në terren për {{dealTitle}}',
    body: `Të nderuar {{partnerName}},

Ju faleminderit për interesimin për energjinë solare. Inxhinieri ynë do të vijë në vendndodhjen tuaj ({{location}}) për të matur kulmin dhe për të kontrolluar vendin e instalimit.

Ju lutemi mbani gati faturat e fundit të rrymës.

Me respekt,
{{senderName}}
{{companyName}}`,
  },
  {
    name: 'Letër përcjellëse e ofertës',
    phase: DealPhase.QUOTE_CONTRACT,
    subject: 'Oferta juaj solare – {{dealTitle}}',
    body: `Të nderuar {{partnerName}},

Në bashkëngjitje gjeni ofertën tonë për një sistem solar prej {{capacityKw}} (vendndodhja: {{location}}), me vlerë totale {{valueEur}}.

Oferta përfshin pajisjet, instalimin, dokumentacionin për kyçje në rrjet dhe vënien në punë. Jemi të gatshëm ta shqyrtojmë së bashku me ju.

Me respekt,
{{senderName}}
{{companyName}}`,
  },
  {
    name: 'Aplikim për kyçje',
    phase: DealPhase.PERMITS_GRID,
    subject: 'Aplikim për kyçje – {{dealTitle}}',
    body: `Për operatorin e shpërndarjes,

Në emër të klientit tonë {{partnerName}}, {{companyName}} aplikon për kyçjen e një sistemi fotovoltaik prej {{capacityKw}} (vendndodhja: {{location}}).

Bashkëngjitur: skema njëpolare, certifikatat e pajisjeve dhe autorizimi i klientit.

Mbetemi në dispozicion për çdo pyetje teknike.

Me respekt,
{{senderName}}
{{companyName}}`,
  },
  {
    name: 'Letër rikujtimi',
    phase: DealPhase.PERMITS_GRID,
    subject: 'Rikujtim: {{detail}} për {{dealTitle}}',
    body: `Përshëndetje {{waitingFor}},

Po ju shkruaj sërish lidhur me {{detail}} për {{dealTitle}}. Jemi në pritje që nga {{since}} ({{daysWaiting}} ditë) dhe kjo tani po e mban në vend hapin e radhës.

A mund të na tregoni si qëndron puna, ose çfarë ju duhet ende nga ne?

Faleminderit,
{{senderName}}
{{companyName}}`,
  },
  {
    name: 'Letër dorëzimi',
    phase: DealPhase.COMMISSIONING,
    subject: 'Sistemi juaj solar është aktiv – {{dealTitle}}',
    body: `Të nderuar {{partnerName}},

Sistemi juaj prej {{capacityKw}} (vendndodhja: {{location}}) është testuar, kyçur në rrjet dhe dorëzuar. Bashkëngjitur gjeni dokumentet e dorëzimit, certifikatat e garancisë dhe të dhënat e qasjes në aplikacionin e monitorimit.

Me respekt,
{{senderName}}
{{companyName}}`,
  },
  {
    name: 'Falënderim dhe rekomandim',
    phase: DealPhase.AFTER_SALES,
    subject: 'Si po funksionon sistemi juaj solar?',
    body: `Të nderuar {{partnerName}},

Ka kaluar një muaj që kur sistemi juaj është vënë në punë. Si po funksionon? Nëse diçka ka nevojë për vëmendje, thjesht përgjigjuni këtij email-i.

Nëse njihni dikë që mund të përfitojë nga energjia solare, do t’ju ishim mirënjohës për rekomandimin.

Me respekt,
{{senderName}}
{{companyName}}`,
  },
];

async function main() {
  // People and their roles
  const employeeIds = new Map<string, number>();
  for (const person of PEOPLE) {
    const existing = await prisma.employee.findFirst({
      where: { fullName: person.fullName },
    });
    const employee =
      existing ??
      (await prisma.employee.create({
        data: {
          fullName: person.fullName,
          role: person.role,
          department: person.department,
        },
      }));
    employeeIds.set(person.fullName, employee.id);
    for (const roleName of person.roles) {
      await prisma.companyRole.upsert({
        where: { name: roleName },
        create: { name: roleName, employeeId: employee.id },
        update: {},
      });
    }
  }
  for (const roleName of VACANT_ROLES) {
    await prisma.companyRole.upsert({
      where: { name: roleName },
      create: { name: roleName },
      update: {},
    });
  }

  // Outside parties
  const partyIds = new Map<string, number>();
  for (const party of PARTIES) {
    const existing = await prisma.externalParty.findFirst({
      where: { name: party.name },
    });
    const row =
      existing ??
      (await prisma.externalParty.create({
        data: {
          name: party.name,
          description: party.description,
          managedById: party.managedBy
            ? (employeeIds.get(party.managedBy) ?? null)
            : null,
        },
      }));
    partyIds.set(party.name, row.id);
  }

  // Phases: info, duties, templates
  const roles = await prisma.companyRole.findMany();
  const roleId = (name: string) => {
    const role = roles.find((r) => r.name === name);
    if (!role) throw new Error(`Seed references unknown role "${name}"`);
    return role.id;
  };

  for (const [phase, content] of Object.entries(PHASES) as [
    DealPhase,
    (typeof PHASES)[DealPhase],
  ][]) {
    await prisma.phaseInfo.upsert({
      where: { phase },
      create: {
        phase,
        description: content.description,
        checklist: content.checklist,
      },
      update: {},
    });
    const hasDuties = await prisma.phaseDuty.count({ where: { phase } });
    if (!hasDuties) {
      await prisma.phaseDuty.createMany({
        data: content.duties.map((d, i) => ({
          phase,
          duty: d.duty,
          isLead: d.isLead ?? false,
          sortOrder: i,
          roleId: d.role ? roleId(d.role) : null,
          externalPartyId: d.party ? (partyIds.get(d.party) ?? null) : null,
        })),
      });
    }
  }

  for (const template of TEMPLATES) {
    const exists = await prisma.documentTemplate.findFirst({
      where: { name: template.name },
    });
    if (!exists) await prisma.documentTemplate.create({ data: template });
  }

  const counts = {
    people: await prisma.employee.count(),
    roles: await prisma.companyRole.count(),
    outsideParties: await prisma.externalParty.count(),
    phasesWithInfo: await prisma.phaseInfo.count(),
    duties: await prisma.phaseDuty.count(),
    templates: await prisma.documentTemplate.count(),
  };
  console.log('Seeded:', counts);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
