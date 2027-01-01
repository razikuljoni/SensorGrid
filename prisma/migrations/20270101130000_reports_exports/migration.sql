-- Reports & exports (SensorGrid expansion step 4).
-- Additive only: two new tables, no changes to existing tables.
-- Safe to apply on a live database; rollback = drop the two tables.

CREATE TABLE "ReportConfig" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT,
    "deviceId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "kind" TEXT NOT NULL DEFAULT 'telemetry',
    "format" TEXT NOT NULL DEFAULT 'csv',
    "rangeDays" INTEGER NOT NULL DEFAULT 7,
    "energyRate" DOUBLE PRECISION,
    "schedule" TEXT NOT NULL DEFAULT 'none',
    "scheduleTime" TEXT NOT NULL DEFAULT '08:00',
    "scheduleDay" INTEGER,
    "recipients" TEXT NOT NULL DEFAULT '[]',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "nextRunAt" TIMESTAMP(3),
    "lastRunNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ReportConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReportExport" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "configId" TEXT,
    "createdById" TEXT,
    "kind" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'csv',
    "filename" TEXT NOT NULL,
    "rangeLabel" TEXT NOT NULL,
    "rangeStart" TIMESTAMP(3) NOT NULL,
    "rangeEnd" TIMESTAMP(3) NOT NULL,
    "deviceId" TEXT,
    "deviceName" TEXT,
    "energyRate" DOUBLE PRECISION,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "byteSize" INTEGER NOT NULL DEFAULT 0,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "status" TEXT NOT NULL DEFAULT 'COMPLETED',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReportExport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReportConfig_organizationId_enabled_nextRunAt_idx" ON "ReportConfig"("organizationId", "enabled", "nextRunAt");
CREATE INDEX "ReportExport_organizationId_createdAt_idx" ON "ReportExport"("organizationId", "createdAt");
CREATE INDEX "ReportExport_configId_createdAt_idx" ON "ReportExport"("configId", "createdAt");

ALTER TABLE "ReportConfig" ADD CONSTRAINT "ReportConfig_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReportConfig" ADD CONSTRAINT "ReportConfig_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReportConfig" ADD CONSTRAINT "ReportConfig_deviceId_fkey" FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReportExport" ADD CONSTRAINT "ReportExport_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ReportExport" ADD CONSTRAINT "ReportExport_configId_fkey" FOREIGN KEY ("configId") REFERENCES "ReportConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ReportExport" ADD CONSTRAINT "ReportExport_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
