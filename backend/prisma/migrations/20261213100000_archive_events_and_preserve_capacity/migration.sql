-- Keep event rows referenced by bookings so ticket history remains queryable.
ALTER TABLE "Event" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "Event_archivedAt_startAt_idx" ON "Event"("archivedAt", "startAt");

ALTER TABLE "Booking" DROP CONSTRAINT "Booking_eventId_fkey";
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_eventId_fkey"
FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
