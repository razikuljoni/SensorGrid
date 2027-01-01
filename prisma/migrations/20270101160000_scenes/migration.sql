-- Scenes (Operations > Scenes, expansion step 7).
-- Additive only: two new tables, no changes to existing rows. A Scene is a
-- named target state; each SceneAction writes one twin desired key on one
-- device. Confirmation is derived from twin reported state, never stored.
-- "enabled" arms the optional daily schedule ("scheduleTime" HH:MM in
-- Organization.timezone, null = manual); scheduled runs go through
-- /api/scenes/cron (CRON_SECRET). Rollback = drop both tables.

CREATE TABLE "Scene" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "icon" TEXT NOT NULL DEFAULT 'sparkles',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "scheduleTime" TEXT,
    "lastAppliedAt" TIMESTAMP(3),
    "lastAppliedBy" TEXT,
    "lastScheduledAt" TIMESTAMP(3),
    "applyCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Scene_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SceneAction" (
    "id" TEXT NOT NULL,
    "sceneId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SceneAction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Scene_organizationId_name_key" ON "Scene"("organizationId", "name");
CREATE INDEX "Scene_organizationId_enabled_idx" ON "Scene"("organizationId", "enabled");
CREATE UNIQUE INDEX "SceneAction_sceneId_deviceId_key_key" ON "SceneAction"("sceneId", "deviceId", "key");
CREATE INDEX "SceneAction_sceneId_sortOrder_idx" ON "SceneAction"("sceneId", "sortOrder");
CREATE INDEX "SceneAction_deviceId_idx" ON "SceneAction"("deviceId");

ALTER TABLE "Scene" ADD CONSTRAINT "Scene_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Scene" ADD CONSTRAINT "Scene_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SceneAction" ADD CONSTRAINT "SceneAction_sceneId_fkey"
    FOREIGN KEY ("sceneId") REFERENCES "Scene"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SceneAction" ADD CONSTRAINT "SceneAction_deviceId_fkey"
    FOREIGN KEY ("deviceId") REFERENCES "Device"("id") ON DELETE CASCADE ON UPDATE CASCADE;
