/**
 * Container — wires concrete adapters into services and controllers (composition root).
 * Swapping the persistence engine means editing only this file's repository imports.
 */
import { AuthService } from './services/auth.service';
import { EventService } from './services/event.service';
import { BookingService } from './services/booking.service';
import { PrismaUserRepository } from './repositories/prisma-user.repository';
import { PrismaEventRepository } from './repositories/prisma-event.repository';
import { PrismaBookingRepository } from './repositories/prisma-booking.repository';
import { BcryptPasswordHasher } from './lib/password';
import { JwtTokenIssuer } from './lib/jwt';
import { AuthController } from './api/controllers/auth.controller';
import { EventController } from './api/controllers/event.controller';
import { BookingController } from './api/controllers/booking.controller';
import { AssistantController } from './api/controllers/assistant.controller';
import { AssistantService } from './services/assistant.service';
import { GeminiAssistantPlanner } from './services/gemini-assistant.planner';
import { env } from './config/env';

export interface Controllers {
  auth: AuthController;
  event: EventController;
  booking: BookingController;
  assistant: AssistantController;
}

export function buildControllers(): Controllers {
  const users = new PrismaUserRepository();
  const events = new PrismaEventRepository();
  const bookings = new PrismaBookingRepository();
  const hasher = new BcryptPasswordHasher();
  const tokens = new JwtTokenIssuer();
  const authService = new AuthService(users, hasher, tokens);
  const eventService = new EventService(events);
  const bookingService = new BookingService(events, bookings);

  return {
    auth: new AuthController(authService),
    event: new EventController(eventService),
    booking: new BookingController(bookingService),
    assistant: new AssistantController(
      new AssistantService(
        eventService,
        new GeminiAssistantPlanner(env.GEMINI_API_KEY, env.GEMINI_MODEL)
      )
    )
  };
}
