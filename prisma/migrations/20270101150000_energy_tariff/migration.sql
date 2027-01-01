-- Energy tariff settings (SensorGrid expansion step 6).
-- Additive only: nullable tariff + defaulted currency/timezone on
-- "Organization". Existing rows keep a NULL tariff, which the Energy
-- screen resolves via ENERGY_RATE_PER_KWH (then the built-in default)
-- until an ENGINEER+ saves a tariff. Safe on a live database;
-- rollback = drop the three columns.

ALTER TABLE "Organization" ADD COLUMN "energyTariffPerKwh" DOUBLE PRECISION;
ALTER TABLE "Organization" ADD COLUMN "energyCurrency" TEXT NOT NULL DEFAULT 'BDT';
ALTER TABLE "Organization" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Asia/Dhaka';
