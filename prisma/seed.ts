import { PrismaClient } from "@prisma/client";
import { hash } from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "crypto";

const prisma = new PrismaClient();

function id() {
  return randomUUID();
}

function hashApiKey(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

async function main() {
  await prisma.webhookDelivery.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.payout.deleteMany();
  await prisma.ledgerEntry.deleteMany();
  await prisma.endorsement.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.grantResearcher.deleteMany();
  await prisma.grant.deleteMany();
  await prisma.apiKey.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const pw = {
    admin: await hash("Admin123!", 10),
    funder: await hash("Funder123!", 10),
    research: await hash("Research123!", 10),
    office: await hash("Office123!", 10),
  };

  const alpha = await prisma.organization.create({
    data: { id: id(), name: "Alpha Foundation", type: "FUNDER", country: "NG" },
  });
  const beta = await prisma.organization.create({
    data: { id: id(), name: "Beta Science Trust", type: "FUNDER", country: "GB" },
  });
  const unilag = await prisma.organization.create({
    data: {
      id: id(),
      name: "University of Lagos Research Office",
      type: "INSTITUTION",
      country: "NG",
    },
  });

  const admin = await prisma.user.create({
    data: {
      id: id(),
      email: "admin@grantrail.demo",
      passwordHash: pw.admin,
      name: "Ngozi Okeke",
      role: "ADMIN",
      kycStatus: "VERIFIED",
    },
  });
  const funderAlpha = await prisma.user.create({
    data: {
      id: id(),
      email: "funder.alpha@grantrail.demo",
      passwordHash: pw.funder,
      name: "Tunde Balogun",
      role: "FUNDER",
      kycStatus: "VERIFIED",
      organizationId: alpha.id,
    },
  });
  const funderBeta = await prisma.user.create({
    data: {
      id: id(),
      email: "funder.beta@grantrail.demo",
      passwordHash: pw.funder,
      name: "Helen Okoro",
      role: "FUNDER",
      kycStatus: "VERIFIED",
      organizationId: beta.id,
    },
  });
  const ada = await prisma.user.create({
    data: {
      id: id(),
      email: "researcher.ada@grantrail.demo",
      passwordHash: pw.research,
      name: "Ada Eze",
      role: "RESEARCHER",
      kycStatus: "VERIFIED",
      payoutAccountName: "Ada Eze",
      payoutAccountLast4: "4412",
      payoutBank: "GTBank",
    },
  });
  const chidi = await prisma.user.create({
    data: {
      id: id(),
      email: "researcher.chidi@grantrail.demo",
      passwordHash: pw.research,
      name: "Chidi Nwosu",
      role: "RESEARCHER",
      kycStatus: "VERIFIED",
      payoutAccountName: "Chidi Nwosu",
      payoutAccountLast4: "8821",
      payoutBank: "Access Bank",
    },
  });
  const fatima = await prisma.user.create({
    data: {
      id: id(),
      email: "researcher.fatima@grantrail.demo",
      passwordHash: pw.research,
      name: "Fatima Bello",
      role: "RESEARCHER",
      kycStatus: "PENDING",
      payoutAccountName: "Fatima Bello",
      payoutAccountLast4: "0199",
      payoutBank: "Zenith Bank",
    },
  });
  const kwame = await prisma.user.create({
    data: {
      id: id(),
      email: "researcher.kwame@grantrail.demo",
      passwordHash: pw.research,
      name: "Kwame Mensah",
      role: "RESEARCHER",
      kycStatus: "VERIFIED",
      payoutAccountName: "Kwame Mensah",
      payoutAccountLast4: "6730",
      payoutBank: "Ecobank",
    },
  });
  const amina = await prisma.user.create({
    data: {
      id: id(),
      email: "researcher.amina@grantrail.demo",
      passwordHash: pw.research,
      name: "Amina Yusuf",
      role: "RESEARCHER",
      kycStatus: "VERIFIED",
      payoutAccountName: "Amina Yusuf",
      payoutAccountLast4: "5504",
      payoutBank: "UBA",
    },
  });
  await prisma.user.create({
    data: {
      id: id(),
      email: "office.unilag@grantrail.demo",
      passwordHash: pw.office,
      name: "Ifeoma Adebayo",
      role: "INSTITUTION_OFFICE",
      kycStatus: "VERIFIED",
      organizationId: unilag.id,
    },
  });

  const rawKey = "grk_demo_researchflow_partner_seed_key_do_not_use_live";
  await prisma.apiKey.create({
    data: {
      id: id(),
      name: "ResearchFlow demo",
      partnerName: "ResearchFlow",
      keyPrefix: rawKey.slice(0, 16),
      keyHash: hashApiKey(rawKey),
      webhookUrl: null,
      webhookSecret: "whsec_demo_researchflow_seed_secret",
      createdById: funderAlpha.id,
    },
  });

  const { createGrant } = await import("../src/lib/grants");
  const { submitEvidence } = await import("../src/lib/grants");
  const { approveMilestone } = await import("../src/lib/payouts");

  const actorAlpha = {
    id: funderAlpha.id,
    email: funderAlpha.email,
    name: funderAlpha.name,
    role: "FUNDER" as const,
    kycStatus: "VERIFIED",
    organizationId: alpha.id,
  };
  const actorBeta = {
    id: funderBeta.id,
    email: funderBeta.email,
    name: funderBeta.name,
    role: "FUNDER" as const,
    kycStatus: "VERIFIED",
    organizationId: beta.id,
  };

  const g1 = await createGrant(actorAlpha, {
    title: "Malaria Genomic Surveillance Network",
    summary:
      "Sequence malaria samples across three sentinel sites and release open variant calls after each milestone.",
    currency: "USD",
    totalAmount: 1_500_000n,
    researcherIds: [ada.id, chidi.id],
    activate: true,
    milestones: [
      {
        title: "Site activation & SOP",
        description: "Ethics, SOPs, and first 50 samples accessioned.",
        amount: 400_000n,
        dueDate: daysFrom(-90),
      },
      {
        title: "Interim variant callset",
        description: "Draft VCF and QC report for 200 samples.",
        amount: 550_000n,
        dueDate: daysFrom(-40),
      },
      {
        title: "Public data deposit",
        description: "Final callset deposited and community webinar.",
        amount: 550_000n,
        dueDate: daysFrom(-5),
      },
    ],
  });

  for (const m of g1.milestones.sort((a, b) => a.sortOrder - b.sortOrder)) {
    await submitEvidence(
      {
        id: ada.id,
        email: ada.email,
        name: ada.name,
        role: "RESEARCHER",
        kycStatus: "VERIFIED",
        organizationId: null,
      },
      m.id,
      {
        notes: `Delivered ${m.title}. Lab notebooks and accession logs attached in the shared drive.`,
        url: "https://evidence.grantrail.demo/malaria/" + m.sortOrder,
      },
    );
    await approveMilestone(actorAlpha, m.id);
  }

  const g2 = await createGrant(actorBeta, {
    title: "Climate-Resilient Cassava Breeding",
    summary:
      "Phenotype drought-tolerant cassava lines in two agroecologies with milestone-gated field seasons.",
    currency: "NGN",
    totalAmount: 4_500_000_000n,
    researcherIds: [kwame.id, amina.id],
    activate: true,
    milestones: [
      {
        title: "Nursery establishment",
        description: "Plots laid, genotypes planted, baseline soil data.",
        amount: 1_200_000_000n,
        dueDate: daysFrom(-20),
      },
      {
        title: "Mid-season phenotyping",
        description: "Drought scores, yield components, and QC photos.",
        amount: 1_800_000_000n,
        dueDate: daysFrom(25),
      },
      {
        title: "Harvest & breeding recommendation",
        description: "Final trial report and ranked candidate list.",
        amount: 1_500_000_000n,
        dueDate: daysFrom(80),
      },
    ],
  });

  const g2m = g2.milestones.sort((a, b) => a.sortOrder - b.sortOrder);
  await submitEvidence(
    {
      id: kwame.id,
      email: kwame.email,
      name: kwame.name,
      role: "RESEARCHER",
      kycStatus: "VERIFIED",
      organizationId: null,
    },
    g2m[0].id,
    {
      notes: "Nursery established at Ibadan and Uyo. GPS and planting logs uploaded.",
      url: "https://evidence.grantrail.demo/cassava/1",
    },
  );
  await approveMilestone(actorBeta, g2m[0].id);
  await submitEvidence(
    {
      id: amina.id,
      email: amina.email,
      name: amina.name,
      role: "RESEARCHER",
      kycStatus: "VERIFIED",
      organizationId: null,
    },
    g2m[1].id,
    {
      notes: "Mid-season scores complete for site A; site B pending a rain delay note.",
      url: "https://evidence.grantrail.demo/cassava/2",
    },
  );

  const g3 = await createGrant(actorAlpha, {
    title: "Urban Air Quality Sensor Grid",
    summary:
      "Deploy low-cost PM2.5 sensors in Lagos and publish a calibration notebook. First payout blocked until KYC clears.",
    currency: "USD",
    totalAmount: 800_000n,
    researcherIds: [fatima.id],
    activate: true,
    milestones: [
      {
        title: "Hardware deployment",
        description: "12 sensors live with calibration against reference grade.",
        amount: 350_000n,
        dueDate: daysFrom(-10),
      },
      {
        title: "Open dataset",
        description: "30-day public feed and methods note.",
        amount: 450_000n,
        dueDate: daysFrom(40),
      },
    ],
  });

  const g3m = g3.milestones.sort((a, b) => a.sortOrder - b.sortOrder);
  await submitEvidence(
    {
      id: fatima.id,
      email: fatima.email,
      name: fatima.name,
      role: "RESEARCHER",
      kycStatus: "PENDING",
      organizationId: null,
    },
    g3m[0].id,
    {
      notes: "Twelve nodes online. Calibration sheet in the evidence folder.",
      url: "https://evidence.grantrail.demo/air/1",
    },
  );
  await approveMilestone(actorAlpha, g3m[0].id);

  await prisma.endorsement.create({
    data: {
      id: id(),
      grantId: g1.id,
      organizationId: unilag.id,
      endorsedById: (await prisma.user.findUniqueOrThrow({
        where: { email: "office.unilag@grantrail.demo" },
      })).id,
      status: "ENDORSED",
      notes: "UNILAG research office endorses the malaria surveillance award.",
    },
  });

  await prisma.auditLog.create({
    data: {
      id: id(),
      actorId: admin.id,
      action: "seed.completed",
      entityType: "Platform",
      metadata: JSON.stringify({ grants: 3 }),
    },
  });

  console.log("GrantRail seed complete.");
  console.log("Demo API key:", rawKey);
  console.log("Grants:", g1.title, "|", g2.title, "|", g3.title);
}

function daysFrom(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
