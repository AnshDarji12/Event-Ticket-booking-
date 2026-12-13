/**
 * Seed script — creates demo accounts and a varied set of upcoming events.
 * Run with: npm run seed  (idempotent: uses upsert on unique keys)
 */
import { PrismaClient } from '@prisma/client';
import { hash } from 'bcryptjs';
import { buildAdditionalSeedEvents } from './seed-events';

const prisma = new PrismaClient();

function daysFromNow(days: number, hour = 19): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, 0, 0, 0);
  return d;
}

async function main(): Promise<void> {
  const isProduction = process.env.NODE_ENV === 'production';
  const seedDemoEvents = process.env.SEED_DEMO_EVENTS === 'true';
  if (
    isProduction &&
    seedDemoEvents &&
    process.env.RAILWAY_ENVIRONMENT_NAME !== 'staging'
  ) {
    throw new Error('Demo events may only be seeded in the Railway staging environment');
  }

  if (
    isProduction &&
    (!process.env.SEED_ADMIN_EMAIL ||
      !process.env.SEED_ADMIN_PASSWORD ||
      process.env.SEED_ADMIN_PASSWORD.length < 16)
  ) {
    throw new Error(
      'Production seeding requires SEED_ADMIN_EMAIL and a unique SEED_ADMIN_PASSWORD of at least 16 characters'
    );
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? 'admin@eventbooking.test';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      name: 'Event Admin',
      email: adminEmail,
      passwordHash: await hash(adminPassword, 10),
      role: 'ADMIN'
    }
  });

  if (isProduction && !seedDemoEvents) {
    console.log(`Production admin created or retained: ${admin.email}`);
    return;
  }

  if (!isProduction) {
    await prisma.user.upsert({
      where: { email: 'user@eventbooking.test' },
      update: {},
      create: {
        name: 'Demo User',
        email: 'user@eventbooking.test',
        passwordHash: await hash('User@12345', 10),
        role: 'USER'
      }
    });
  }

  const events = [
    {
      eventCode: 'EVT-CONC-001',
      name: 'Summer Rock Concert',
      venue: 'City Arena',
      category: 'CONCERT',
      startAt: daysFromNow(7),
      priceCents: 4999,
      seatsTotal: 500,
      seatsAvailable: 500
    },
    {
      eventCode: 'EVT-CONF-002',
      name: 'AI & Engineering Conference',
      venue: 'Tech Convention Center',
      category: 'CONFERENCE',
      startAt: daysFromNow(14, 9),
      priceCents: 14900,
      seatsTotal: 200,
      seatsAvailable: 200
    },
    {
      eventCode: 'EVT-SPRT-003',
      name: 'City Marathon Finale',
      venue: 'Riverside Stadium',
      category: 'SPORTS',
      startAt: daysFromNow(21, 17),
      priceCents: 2500,
      seatsTotal: 1000,
      seatsAvailable: 1000
    },
    {
      eventCode: 'EVT-THTR-004',
      name: 'Hamlet — Open Air Theatre',
      venue: 'Old Town Amphitheatre',
      category: 'THEATRE',
      startAt: daysFromNow(30, 20),
      priceCents: 3500,
      seatsTotal: 150,
      seatsAvailable: 150
    },
    {
      eventCode: 'EVT-CONC-005',
      name: 'Neon Nights Music Festival',
      venue: 'Harborfront Grounds',
      category: 'CONCERT',
      startAt: daysFromNow(10, 18),
      priceCents: 7499,
      seatsTotal: 3500,
      seatsAvailable: 3500
    },
    {
      eventCode: 'EVT-CONC-006',
      name: 'Acoustic Sessions',
      venue: 'The Lantern Room',
      category: 'CONCERT',
      startAt: daysFromNow(18, 19),
      priceCents: 3200,
      seatsTotal: 120,
      seatsAvailable: 120
    },
    {
      eventCode: 'EVT-CONC-007',
      name: 'Indie Sounds Rooftop',
      venue: 'Skyline Terrace',
      category: 'CONCERT',
      startAt: daysFromNow(35, 20),
      priceCents: 4500,
      seatsTotal: 180,
      seatsAvailable: 180
    },
    {
      eventCode: 'EVT-CONC-008',
      name: 'Jazz by the Bay',
      venue: 'Mariner Hall',
      category: 'CONCERT',
      startAt: daysFromNow(50, 19),
      priceCents: 5900,
      seatsTotal: 90,
      seatsAvailable: 90
    },
    {
      eventCode: 'EVT-CONF-009',
      name: 'Product Builders Summit',
      venue: 'Grand Exchange Center',
      category: 'CONFERENCE',
      startAt: daysFromNow(12, 9),
      priceCents: 8900,
      seatsTotal: 300,
      seatsAvailable: 300
    },
    {
      eventCode: 'EVT-CONF-010',
      name: 'Design Systems Workshop',
      venue: 'Northstar Studio',
      category: 'CONFERENCE',
      startAt: daysFromNow(25, 10),
      priceCents: 12500,
      seatsTotal: 80,
      seatsAvailable: 80
    },
    {
      eventCode: 'EVT-CONF-011',
      name: 'Climate Tech Forum',
      venue: 'Civic Innovation Hall',
      category: 'CONFERENCE',
      startAt: daysFromNow(42, 9),
      priceCents: 6800,
      seatsTotal: 240,
      seatsAvailable: 240
    },
    {
      eventCode: 'EVT-CONF-012',
      name: 'AI in Healthcare',
      venue: 'Westbridge Convention Center',
      category: 'CONFERENCE',
      startAt: daysFromNow(70, 10),
      priceCents: 16500,
      seatsTotal: 160,
      seatsAvailable: 160
    },
    {
      eventCode: 'EVT-SPRT-013',
      name: 'City United Championship',
      venue: 'Riverside Stadium',
      category: 'SPORTS',
      startAt: daysFromNow(9, 18),
      priceCents: 6500,
      seatsTotal: 18000,
      seatsAvailable: 18000
    },
    {
      eventCode: 'EVT-SPRT-014',
      name: 'Downtown Night Run',
      venue: 'Central Promenade',
      category: 'SPORTS',
      startAt: daysFromNow(28, 20),
      priceCents: 1800,
      seatsTotal: 5000,
      seatsAvailable: 5000
    },
    {
      eventCode: 'EVT-SPRT-015',
      name: 'Metro Basketball Finals',
      venue: 'Eastside Arena',
      category: 'SPORTS',
      startAt: daysFromNow(56, 19),
      priceCents: 4500,
      seatsTotal: 9000,
      seatsAvailable: 9000
    },
    {
      eventCode: 'EVT-THTR-016',
      name: 'Midnight Comedy Live',
      venue: 'The Brickhouse Theatre',
      category: 'THEATRE',
      startAt: daysFromNow(16, 20),
      priceCents: 3000,
      seatsTotal: 220,
      seatsAvailable: 220
    },
    {
      eventCode: 'EVT-THTR-017',
      name: 'Classical Under the Stars',
      venue: 'Old Town Amphitheatre',
      category: 'THEATRE',
      startAt: daysFromNow(38, 19),
      priceCents: 5500,
      seatsTotal: 400,
      seatsAvailable: 400
    },
    {
      eventCode: 'EVT-THTR-018',
      name: 'Contemporary Dance: Motion',
      venue: 'The Foundry Stage',
      category: 'THEATRE',
      startAt: daysFromNow(64, 20),
      priceCents: 4200,
      seatsTotal: 160,
      seatsAvailable: 160
    }
  ];
  events.push(...buildAdditionalSeedEvents());

  for (const event of events) {
    await prisma.event.upsert({
      where: { eventCode: event.eventCode },
      update: {},
      create: {
        ...event,
        nameLower: event.name.toLowerCase(),
        venueLower: event.venue.toLowerCase()
      }
    });
  }

  console.log(`Seed complete. Admin: ${admin.email}; upcoming events processed: ${events.length}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
