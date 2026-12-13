-- Release any outstanding seat holds before removing payment state.
WITH pending_by_event AS (
    SELECT "eventId", SUM("tickets") AS "tickets"
    FROM "Booking"
    WHERE "status" = 'PENDING_PAYMENT'
    GROUP BY "eventId"
)
UPDATE "Event" AS event
SET "seatsAvailable" = LEAST(event."seatsTotal", event."seatsAvailable" + pending."tickets")
FROM pending_by_event AS pending
WHERE event."id" = pending."eventId";

UPDATE "Booking"
SET "status" = 'CANCELLED',
    "cancelledAt" = COALESCE("cancelledAt", CURRENT_TIMESTAMP)
WHERE "status" IN ('PENDING_PAYMENT', 'PAYMENT_FAILED');

DROP TABLE "EmailOutbox";

DROP INDEX "Booking_stripeCheckoutSessionId_key";
DROP INDEX "Booking_stripePaymentIntentId_key";

ALTER TABLE "Booking"
DROP COLUMN "stripeCheckoutSessionId",
DROP COLUMN "stripeCheckoutUrl",
DROP COLUMN "stripePaymentIntentId";
