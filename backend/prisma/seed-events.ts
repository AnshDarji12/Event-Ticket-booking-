export interface SeedEvent {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startAt: Date;
  priceCents: number;
  seatsTotal: number;
  seatsAvailable: number;
}

const categories = [
  {
    code: 'CONC',
    category: 'CONCERT',
    name: 'Live at the Harbor',
    venues: ['Harborfront Grounds', 'The Lantern Room', 'Skyline Terrace', 'City Arena']
  },
  {
    code: 'CONF',
    category: 'CONFERENCE',
    name: 'Ideas in Motion',
    venues: ['Tech Convention Center', 'Northstar Studio', 'Grand Exchange Center', 'Civic Innovation Hall']
  },
  {
    code: 'SPRT',
    category: 'SPORTS',
    name: 'City Championship',
    venues: ['Riverside Stadium', 'Eastside Arena', 'Central Promenade', 'Metro Field']
  },
  {
    code: 'THTR',
    category: 'THEATRE',
    name: 'Stories on Stage',
    venues: ['Old Town Amphitheatre', 'The Foundry Stage', 'The Brickhouse Theatre', 'Mariner Hall']
  }
] as const;

export function buildAdditionalSeedEvents(now: Date = new Date()): SeedEvent[] {
  return Array.from({ length: 82 }, (_, offset) => {
    const sequence = offset + 19;
    const template = categories[offset % categories.length];
    const startAt = new Date(now);
    startAt.setDate(startAt.getDate() + 2 + ((offset * 7) % 180));
    startAt.setHours(10 + ((offset * 3) % 12), 0, 0, 0);
    const seatsTotal = 100 + ((offset * 97) % 5000);

    return {
      eventCode: `EVT-${template.code}-${String(sequence).padStart(3, '0')}`,
      name: `${template.name} ${String(sequence).padStart(3, '0')}`,
      venue: template.venues[offset % template.venues.length],
      category: template.category,
      startAt,
      priceCents: 1500 + ((offset * 317) % 25000),
      seatsTotal,
      seatsAvailable: seatsTotal
    };
  });
}
