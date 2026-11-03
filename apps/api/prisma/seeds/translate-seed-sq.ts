// One-off, idempotent: translates the English content that prisma/seeds/seed.ts
// used to create into Albanian (the seed itself is now in Albanian).
//
// Run: npx ts-node prisma/seeds/translate-seed-sq.ts
//
// A value is only changed while it still equals the original English seed
// text exactly, so anything edited or created in the app is left alone.
// Checklists are translated item by item (added or edited items are kept).
// Nothing is deleted. Running it again changes nothing.

import { DealPhase, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

type Pairs = Record<string, string>;

const SEED_PEOPLE = ['Edon', 'Blerta', 'Dren', 'Vesa'];

const DATA: {
  jobTitles: Pairs;
  roles: Pairs;
  partyNames: Pairs;
  partyDescriptions: Pairs;
  phaseDescriptions: Record<DealPhase, { en: string; sq: string }>;
  checklist: Pairs;
  duties: Pairs;
  templates: {
    en: { name: string; subject: string; body: string };
    sq: { name: string; subject: string; body: string };
  }[];
} = {
  jobTitles: {
    Owner: 'Pronar',
    Sales: 'Shitje',
    Engineer: 'Inxhinier',
    Finance: 'Financa',
  },
  roles: {
    'General Manager': 'Menaxheri i përgjithshëm',
    'Procurement and Import': 'Prokurimi dhe importi',
    'Sales and Partnerships': 'Shitja dhe partneritetet',
    Marketing: 'Marketingu',
    'Technical Engineer': 'Inxhinieri teknik',
    'Project Coordinator': 'Koordinatori i projekteve',
    'Finance and Admin': 'Financa dhe administrata',
    'After-sales': 'Shërbimi pas shitjes',
  },
  partyNames: {
    'Supplier in China': 'Furnitori në Kinë',
    'Freight forwarder and customs broker': 'Spedicioni dhe agjenti doganor',
    'Sales partners': 'Partnerët e shitjes',
    'Installation contractor': 'Kontraktori i instalimit',
    'Grid operator': 'Operatori i rrjetit',
  },
  partyDescriptions: {
    'Manufacturer / exporter': 'Prodhues / eksportues',
    'Shipping and customs clearance': 'Transporti dhe zhdoganimi',
    'Resellers and referrers': 'Rishitës dhe ndërmjetës që sjellin klientë',
    'Installs the systems on site': 'Instalon sistemet në terren',
    'Distribution operator': 'Operatori i shpërndarjes',
  },
  phaseDescriptions: {
    PRODUCT_SELECTION: {
      en: 'Choose the panels, inverters and batteries to buy, based on what clients ask for and the margins.',
      sq: 'Zgjedhja e paneleve, inverterëve dhe baterive që do të blihen, sipas kërkesave të klientëve dhe marzheve.',
    },
    SUPPLIER_SOURCING: {
      en: 'Find manufacturers, mostly in China, and agree price, payment and delivery.',
      sq: 'Gjetja e prodhuesve, kryesisht në Kinë, dhe marrëveshja për çmimin, pagesën dhe dorëzimin.',
    },
    ORDER_CUSTOMS: {
      en: 'Pay, ship and clear the goods into Kosovo.',
      sq: 'Pagesa, transporti dhe zhdoganimi i mallit në Kosovë.',
    },
    STOCK: {
      en: 'Receive the goods, check them, and keep the stock counts right.',
      sq: 'Pranimi i mallit, kontrolli i tij dhe mbajtja e saktë e stokut.',
    },
    LEAD: {
      en: 'First contact with an interested client: understand the need and agree a next step.',
      sq: 'Kontakti i parë me një klient të interesuar: kuptimi i nevojës dhe marrëveshja për hapin e radhës.',
    },
    SURVEY_DESIGN: {
      en: 'Visit the site and design the system.',
      sq: 'Vizita në terren dhe projektimi i sistemit.',
    },
    QUOTE_CONTRACT: {
      en: 'Price the design, agree terms and sign the contract.',
      sq: 'Llogaritja e çmimit sipas projektimit, marrëveshja për kushtet dhe nënshkrimi i kontratës.',
    },
    PERMITS_GRID: {
      en: 'Approval to build and connect. Then installation can be scheduled with the contractor.',
      sq: 'Miratimi për ndërtim dhe kyçje në rrjet. Pastaj instalimi mund të planifikohet me kontraktorin.',
    },
    INSTALLATION: {
      en: 'The contractor installs the system on site.',
      sq: 'Kontraktori instalon sistemin në terren.',
    },
    COMMISSIONING: {
      en: 'Test, connect and hand the system over to the client.',
      sq: 'Testimi, kyçja dhe dorëzimi i sistemit te klienti.',
    },
    AFTER_SALES: {
      en: 'Support after handover: warranty, maintenance and referrals.',
      sq: 'Mbështetja pas dorëzimit: garancia, mirëmbajtja dhe rekomandimet.',
    },
  },
  checklist: {
    'Demand reviewed from open deals and leads':
      'Shqyrtimi i kërkesës nga projektet e hapura dhe klientët e rinj',
    'Technical specs compared': 'Krahasimi i specifikave teknike',
    'Certificates checked (CE, IEC)': 'Kontrolli i certifikatave (CE, IEC)',
    'Target cost and sale price set':
      'Përcaktimi i kostos së synuar dhe i çmimit të shitjes',
    'Selection approved by the general manager':
      'Miratimi i përzgjedhjes nga menaxheri i përgjithshëm',
    'Quotes from at least three suppliers':
      'Oferta nga të paktën tre furnitorë',
    'Datasheets or samples verified':
      'Verifikimi i fletëve teknike ose i mostrave',
    'Payment and delivery terms agreed':
      'Marrëveshja për kushtet e pagesës dhe të dorëzimit',
    'Proforma invoice received': 'Pranimi i faturës proforma',
    'Deposit paid': 'Pagesa e paradhënies',
    'Shipping booked': 'Rezervimi i transportit',
    'Invoice, packing list, bill of lading and certificate of origin received':
      'Pranimi i faturës, listës së paketimit, fletëngarkesës dhe certifikatës së origjinës',
    'Customs declaration filed': 'Dorëzimi i deklaratës doganore',
    'Duties and VAT paid': 'Pagesa e doganës dhe e TVSH-së',
    'Delivery counted against the packing list':
      'Numërimi i dërgesës sipas listës së paketimit',
    'Damage checked and photographed': 'Kontrolli dhe fotografimi i dëmeve',
    'Stock updated in the system': 'Përditësimi i stokut në sistem',
    'Goods reserved for signed projects':
      'Rezervimi i mallit për projektet e nënshkruara',
    'Contact details recorded': 'Regjistrimi i të dhënave të kontaktit',
    'Location and roof type noted':
      'Shënimi i vendndodhjes dhe i llojit të kulmit',
    'Electricity bills or monthly consumption collected':
      'Mbledhja e faturave të rrymës ose e konsumit mujor',
    'Rough system size estimated':
      'Vlerësimi i përafërt i madhësisë së sistemit',
    'Next step agreed (survey date)':
      'Marrëveshja për hapin e radhës (data e inspektimit)',
    'Site visit done': 'Vizita në terren',
    'Roof measured and photographed': 'Matja dhe fotografimi i kulmit',
    'Shading and structure checked': 'Kontrolli i hijezimit dhe i strukturës',
    'System designed (panels, inverter, layout)':
      'Projektimi i sistemit (panelet, inverteri, vendosja)',
    'Production estimate prepared': 'Përgatitja e vlerësimit të prodhimit',
    'Quote prepared from the design': 'Përgatitja e ofertës sipas projektimit',
    'Margin checked': 'Kontrolli i marzhit',
    'Quote sent and explained to the client':
      'Dërgimi dhe shpjegimi i ofertës për klientin',
    'Payment schedule agreed': 'Marrëveshja për planin e pagesave',
    'Contract signed': 'Nënshkrimi i kontratës',
    'Deposit received': 'Pranimi i paradhënies',
    'Single-line diagram and equipment certificates ready':
      'Përgatitja e skemës njëpolare dhe e certifikatave të pajisjeve',
    'Connection application sent to the distribution operator':
      'Dërgimi i aplikimit për kyçje te operatori i shpërndarjes',
    "Operator's technical questions answered":
      'Përgjigjet në pyetjet teknike të operatorit',
    'Municipal consent, if the project size requires it':
      'Pëlqimi komunal, nëse madhësia e projektit e kërkon',
    'Client told the realistic timeline': 'Njoftimi i klientit për afatin real',
    'Materials delivered to the site': 'Dërgimi i materialeve në terren',
    'Work order issued to the contractor':
      'Lëshimi i urdhrit të punës për kontraktorin',
    'Safety measures in place': 'Vendosja e masave të sigurisë',
    'Installed according to the design': 'Instalimi sipas projektimit',
    'Quality check done and photographed':
      'Kontrolli i cilësisë, i dokumentuar me foto',
    'System tested (strings, inverter, earthing)':
      'Testimi i sistemit (vargjet, inverteri, tokëzimi)',
    'Grid connection activated by the operator':
      'Aktivizimi i kyçjes në rrjet nga operatori',
    'Monitoring app set up': 'Konfigurimi i aplikacionit të monitorimit',
    'Client trained': 'Trajnimi i klientit',
    'Handover documents signed': 'Nënshkrimi i dokumenteve të dorëzimit',
    'Final invoice sent': 'Dërgimi i faturës përfundimtare',
    'Check-in call after 30 days': 'Telefonata kontrolluese pas 30 ditësh',
    'Warranty documents filed': 'Arkivimi i dokumenteve të garancisë',
    'Maintenance schedule agreed': 'Marrëveshja për planin e mirëmbajtjes',
    'Review or referral asked for': 'Kërkimi i një vlerësimi ose rekomandimi',
  },
  duties: {
    'Approves the product range': 'Miraton gamën e produkteve',
    'Checks specs and compatibility':
      'Kontrollon specifikat dhe përputhshmërinë',
    'Shares what clients ask for': 'Tregon çfarë kërkojnë klientët',
    'Requests quotes, negotiates terms': 'Kërkon oferta, negocion kushtet',
    'Checks payment terms': 'Kontrollon kushtet e pagesës',
    'Quotes, samples and proforma invoice':
      'Oferta, mostra dhe faturë proforma',
    'Places the order, tracks the shipment': 'Bën porosinë, ndjek dërgesën',
    'Payments and customs costs': 'Pagesat dhe kostot doganore',
    'Shipping and customs clearance': 'Transporti dhe zhdoganimi',
    'Receiving, stock counts, reservations':
      'Pranimi i mallit, numërimi i stokut, rezervimet',
    'Claims for damaged or missing goods':
      'Ankesat për mall të dëmtuar ose që mungon',
    'First contact and qualification':
      'Kontakti i parë dhe vlerësimi i klientit',
    'Brings in leads': 'Sjell klientë të rinj',
    'Refer clients': 'Rekomandojnë klientë',
    'Site surveys and system design':
      'Inspektimet në terren dhe projektimi i sistemit',
    'Keeps the client informed': 'Mban klientin të informuar',
    'Quote and negotiation': 'Oferta dhe negocimi',
    'Pricing, contract and invoicing': 'Çmimet, kontrata dhe faturimi',
    'Approves discounts': 'Miraton zbritjet',
    'Applications, tracking, client updates':
      'Aplikimet, ndjekja, njoftimet për klientin',
    'Technical documents': 'Dokumentet teknike',
    'Reviews and approves the connection': 'Shqyrton dhe miraton kyçjen',
    'Work orders and scheduling': 'Urdhrat e punës dhe planifikimi',
    'Quality checks on the contractor':
      'Kontrolli i cilësisë së punës së kontraktorit',
    'Installs the system': 'Instalon sistemin',
    'Testing and commissioning': 'Testimi dhe vënia në punë',
    'Final invoice': 'Fatura përfundimtare',
    'Meter and connection': 'Njehsori dhe kyçja',
    'Warranty and maintenance': 'Garancia dhe mirëmbajtja',
    'Referrals and extensions': 'Rekomandimet dhe zgjerimet',
  },
  templates: [
    {
      en: {
        name: 'Supplier quote request',
        subject: 'Quote request from {{companyName}}',
        body: 'Hello,\n\n{{companyName}} is preparing an order for Kosovo and would like your best price for the items below, with delivery terms (FOB / CIF), lead time and payment terms.\n\n[items and quantities]\n\nPlease include datasheets and certificates.\n\nKind regards,\n{{senderName}}\n{{companyName}}',
      },
      sq: {
        name: 'Kërkesë për ofertë te furnitori',
        subject: 'Kërkesë për ofertë nga {{companyName}}',
        body: 'Përshëndetje,\n\n{{companyName}} po përgatit një porosi për Kosovën dhe do të dëshironte çmimin tuaj më të mirë për artikujt më poshtë, me kushtet e dorëzimit (FOB / CIF), afatin e dorëzimit dhe kushtet e pagesës.\n\n[artikujt dhe sasitë]\n\nJu lutemi bashkëngjitni fletët teknike dhe certifikatat.\n\nMe respekt,\n{{senderName}}\n{{companyName}}',
      },
    },
    {
      en: {
        name: 'Site survey confirmation',
        subject: 'Site survey for {{dealTitle}}',
        body: 'Dear {{partnerName}},\n\nThank you for your interest in solar. Our engineer will visit {{location}} to measure the roof and check the installation.\n\nPlease have your recent electricity bills ready.\n\nKind regards,\n{{senderName}}\n{{companyName}}',
      },
      sq: {
        name: 'Konfirmim i inspektimit në terren',
        subject: 'Inspektimi në terren për {{dealTitle}}',
        body: 'Të nderuar {{partnerName}},\n\nJu faleminderit për interesimin për energjinë solare. Inxhinieri ynë do të vijë në vendndodhjen tuaj ({{location}}) për të matur kulmin dhe për të kontrolluar vendin e instalimit.\n\nJu lutemi mbani gati faturat e fundit të rrymës.\n\nMe respekt,\n{{senderName}}\n{{companyName}}',
      },
    },
    {
      en: {
        name: 'Quote cover letter',
        subject: 'Your solar offer – {{dealTitle}}',
        body: 'Dear {{partnerName}},\n\nPlease find attached our offer for a {{capacityKw}} solar system at {{location}}, total {{valueEur}}.\n\nThe offer includes the equipment, installation, grid connection paperwork and commissioning. We are happy to go through it with you.\n\nKind regards,\n{{senderName}}\n{{companyName}}',
      },
      sq: {
        name: 'Letër përcjellëse e ofertës',
        subject: 'Oferta juaj solare – {{dealTitle}}',
        body: 'Të nderuar {{partnerName}},\n\nNë bashkëngjitje gjeni ofertën tonë për një sistem solar prej {{capacityKw}} (vendndodhja: {{location}}), me vlerë totale {{valueEur}}.\n\nOferta përfshin pajisjet, instalimin, dokumentacionin për kyçje në rrjet dhe vënien në punë. Jemi të gatshëm ta shqyrtojmë së bashku me ju.\n\nMe respekt,\n{{senderName}}\n{{companyName}}',
      },
    },
    {
      en: {
        name: 'Connection application',
        subject: 'Connection application – {{dealTitle}}',
        body: "To the distribution operator,\n\nOn behalf of our client {{partnerName}}, {{companyName}} applies for the connection of a {{capacityKw}} photovoltaic system at {{location}}.\n\nAttached: single-line diagram, equipment certificates and the client's authorisation.\n\nWe remain available for any technical questions.\n\nKind regards,\n{{senderName}}\n{{companyName}}",
      },
      sq: {
        name: 'Aplikim për kyçje',
        subject: 'Aplikim për kyçje – {{dealTitle}}',
        body: 'Për operatorin e shpërndarjes,\n\nNë emër të klientit tonë {{partnerName}}, {{companyName}} aplikon për kyçjen e një sistemi fotovoltaik prej {{capacityKw}} (vendndodhja: {{location}}).\n\nBashkëngjitur: skema njëpolare, certifikatat e pajisjeve dhe autorizimi i klientit.\n\nMbetemi në dispozicion për çdo pyetje teknike.\n\nMe respekt,\n{{senderName}}\n{{companyName}}',
      },
    },
    {
      en: {
        name: 'Follow-up letter',
        subject: 'Following up: {{detail}} for {{dealTitle}}',
        body: "Hello {{waitingFor}},\n\nI'm following up on {{detail}} for {{dealTitle}}. We have been waiting since {{since}} ({{daysWaiting}} days), and it is now holding up the next step.\n\nCould you let us know where it stands, or what you still need from us?\n\nThank you,\n{{senderName}}\n{{companyName}}",
      },
      sq: {
        name: 'Letër rikujtimi',
        subject: 'Rikujtim: {{detail}} për {{dealTitle}}',
        body: 'Përshëndetje {{waitingFor}},\n\nPo ju shkruaj sërish lidhur me {{detail}} për {{dealTitle}}. Jemi në pritje që nga {{since}} ({{daysWaiting}} ditë) dhe kjo tani po e mban në vend hapin e radhës.\n\nA mund të na tregoni si qëndron puna, ose çfarë ju duhet ende nga ne?\n\nFaleminderit,\n{{senderName}}\n{{companyName}}',
      },
    },
    {
      en: {
        name: 'Handover letter',
        subject: 'Your solar system is live – {{dealTitle}}',
        body: 'Dear {{partnerName}},\n\nYour {{capacityKw}} system at {{location}} is tested, connected and handed over. Attached are the handover documents, warranty certificates and the monitoring app login.\n\nKind regards,\n{{senderName}}\n{{companyName}}',
      },
      sq: {
        name: 'Letër dorëzimi',
        subject: 'Sistemi juaj solar është aktiv – {{dealTitle}}',
        body: 'Të nderuar {{partnerName}},\n\nSistemi juaj prej {{capacityKw}} (vendndodhja: {{location}}) është testuar, kyçur në rrjet dhe dorëzuar. Bashkëngjitur gjeni dokumentet e dorëzimit, certifikatat e garancisë dhe të dhënat e qasjes në aplikacionin e monitorimit.\n\nMe respekt,\n{{senderName}}\n{{companyName}}',
      },
    },
    {
      en: {
        name: 'Thank you and referral',
        subject: 'How is your solar system doing?',
        body: 'Dear {{partnerName}},\n\nIt has been a month since your system went live. How is it performing? If anything needs attention, just reply to this email.\n\nIf you know someone who could benefit from solar, we would be grateful for the introduction.\n\nKind regards,\n{{senderName}}\n{{companyName}}',
      },
      sq: {
        name: 'Falënderim dhe rekomandim',
        subject: 'Si po funksionon sistemi juaj solar?',
        body: 'Të nderuar {{partnerName}},\n\nKa kaluar një muaj që kur sistemi juaj është vënë në punë. Si po funksionon? Nëse diçka ka nevojë për vëmendje, thjesht përgjigjuni këtij email-i.\n\nNëse njihni dikë që mund të përfitojë nga energjia solare, do t’ju ishim mirënjohës për rekomandimin.\n\nMe respekt,\n{{senderName}}\n{{companyName}}',
      },
    },
  ],
};

async function main() {
  const changed: Record<string, number> = {};
  const add = (key: string, n: number) =>
    (changed[key] = (changed[key] ?? 0) + n);

  // Job titles of the four seeded people (only those people).
  for (const [en, sq] of Object.entries(DATA.jobTitles)) {
    const r = await prisma.employee.updateMany({
      where: { fullName: { in: SEED_PEOPLE }, role: en },
      data: { role: sq },
    });
    add('employee.role', r.count);
  }

  // Roles (name is unique: skip if the Albanian name already exists).
  for (const [en, sq] of Object.entries(DATA.roles)) {
    const taken = await prisma.companyRole.findUnique({ where: { name: sq } });
    if (taken) continue;
    const r = await prisma.companyRole.updateMany({
      where: { name: en },
      data: { name: sq },
    });
    add('companyRole.name', r.count);
  }

  // Outside parties
  for (const [en, sq] of Object.entries(DATA.partyNames)) {
    const r = await prisma.externalParty.updateMany({
      where: { name: en },
      data: { name: sq },
    });
    add('externalParty.name', r.count);
  }
  const seededParties = Object.values(DATA.partyNames);
  for (const [en, sq] of Object.entries(DATA.partyDescriptions)) {
    const r = await prisma.externalParty.updateMany({
      where: { name: { in: seededParties }, description: en },
      data: { description: sq },
    });
    add('externalParty.description', r.count);
  }

  // Phase descriptions and checklists
  for (const [phase, { en, sq }] of Object.entries(DATA.phaseDescriptions) as [
    DealPhase,
    { en: string; sq: string },
  ][]) {
    const info = await prisma.phaseInfo.findUnique({ where: { phase } });
    if (!info) continue;
    const description = info.description === en ? sq : info.description;
    const checklist = info.checklist.map(
      (item) => DATA.checklist[item] ?? item,
    );
    const items = checklist.filter((c, i) => c !== info.checklist[i]).length;
    if (description !== info.description || items) {
      await prisma.phaseInfo.update({
        where: { phase },
        data: { description, checklist },
      });
    }
    add('phaseInfo.description', description !== info.description ? 1 : 0);
    add('phaseInfo.checklist (items)', items);
  }

  // "Who does what"
  for (const [en, sq] of Object.entries(DATA.duties)) {
    const r = await prisma.phaseDuty.updateMany({
      where: { duty: en },
      data: { duty: sq },
    });
    add('phaseDuty.duty', r.count);
  }

  // Templates: each field only while it is still the English seed text.
  for (const { en, sq } of DATA.templates) {
    const nameTaken = await prisma.documentTemplate.findFirst({
      where: { name: sq.name },
    });
    const rows = await prisma.documentTemplate.findMany({
      where: { name: { in: [en.name, sq.name] } },
    });
    for (const row of rows) {
      const data: { name?: string; subject?: string; body?: string } = {};
      if (row.name === en.name && !nameTaken) data.name = sq.name;
      if (row.subject === en.subject) data.subject = sq.subject;
      if (row.body === en.body) data.body = sq.body;
      if (Object.keys(data).length) {
        await prisma.documentTemplate.update({ where: { id: row.id }, data });
      }
      for (const key of Object.keys(data)) add(`documentTemplate.${key}`, 1);
    }
  }

  const total = Object.values(changed).reduce((a, b) => a + b, 0);
  console.log('Translated to Albanian:', changed, 'total:', total);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
