// ─────────────────────────────────────────────────────────────────────────────
// SensorGrid — Shared Domain Types
// Single source of truth used by frontend, API routes, and the realtime service.
// (In the spec's monorepo architecture, these live in packages/types.)
// ─────────────────────────────────────────────────────────────────────────────

export type DeviceStatus =
  'ONLINE' | 'OFFLINE' | 'SLEEPING' | 'WARNING' | 'CRITICAL' | 'MAINTENANCE' | 'UNKNOWN';

export type DeviceHealth = 'HEALTHY' | 'DEGRADED' | 'WARNING' | 'CRITICAL' | 'OFFLINE' | 'UNKNOWN';

export type DeviceType = 'ESP32' | 'RPI' | 'ARDUINO' | 'GENERIC' | 'GATEWAY';

export type TelemetryQuality = 'GOOD' | 'ESTIMATED' | 'INVALID' | 'MISSING';

export type CommandStatus =
  'PENDING' | 'SENT' | 'ACKNOWLEDGED' | 'COMPLETED' | 'FAILED' | 'TIMEOUT';

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type AlertStatus = 'NORMAL' | 'TRIGGERED' | 'ACKNOWLEDGED' | 'RESOLVED';
export type AlertCondition =
  'GT' | 'LT' | 'GTE' | 'LTE' | 'EQ' | 'NEQ' | 'OFFLINE_FOR' | 'BATTERY_BELOW';

export type AutomationTriggerType =
  'TELEMETRY' | 'DEVICE_ONLINE' | 'DEVICE_OFFLINE' | 'SCHEDULE' | 'MANUAL';

export type AutomationExecutionStatus = 'RUNNING' | 'COMPLETED' | 'FAILED' | 'TIMEOUT';

export type OrgRole = 'OWNER' | 'ADMIN' | 'ENGINEER' | 'OPERATOR' | 'VIEWER';

export type NotificationCategory = 'DEVICE' | 'ALERT' | 'AUTOMATION' | 'SYSTEM' | 'SECURITY';

export type AuditTargetType =
  'DEVICE' | 'AUTOMATION' | 'ALERT' | 'ORGANIZATION' | 'USER' | 'COMMAND' | 'DEVELOPER' | 'SCENE';

// ─── Wire types (returned by API) ────────────────────────────────────────────

export interface OrganizationDTO {
  id: string;
  name: string;
  slug: string;
  plan: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceDTO {
  id: string;
  organizationId: string;
  locationId: string | null;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  health: DeviceHealth;
  firmwareVersion: string | null;
  ipAddress: string | null;
  macAddress: string | null;
  battery: number | null;
  signal: number | null;
  lastSeen: string | null;
  lastHeartbeat: string | null;
  tags: string[];
  notes: string | null;
  /** Floorplan pin position, % of the floor canvas; null = unplaced. */
  floorplanX: number | null;
  floorplanY: number | null;
  metadata: Record<string, unknown>;
  location: LocationDTO | null;
  sensors: SensorDTO[];
  twin: DeviceTwinDTO | null;
  createdAt: string;
  updatedAt: string;
}

export interface LocationDTO {
  id: string;
  name: string;
  type: string;
  parentId: string | null;
  metadata: Record<string, unknown>;
}

export interface SensorDTO {
  id: string;
  deviceId: string;
  key: string;
  label: string;
  unit: string;
  dataType: 'number' | 'boolean' | 'string' | 'json';
  min: number | null;
  max: number | null;
}

export interface DeviceTwinDTO {
  id: string;
  deviceId: string;
  desired: Record<string, unknown>;
  reported: Record<string, unknown>;
  version: number;
  updatedAt: string;
}

export interface TwinDeltaEntryDTO {
  key: string;
  desired: unknown;
  reported: unknown;
  kind: 'changed' | 'not-reported';
}

export type TwinSyncStatus = 'APPLIED' | 'PENDING' | 'SUPERSEDED' | 'FAILED' | 'SAVED';

export interface TwinHistoryEntryDTO {
  id: string;
  at: string;
  actorName: string;
  changes: Array<{ key: string; from: unknown; to: unknown }>;
  status: TwinSyncStatus;
  commandId: string | null;
}

/** GET /api/devices/[deviceId]/twin — twin plus delta, history, and access. */
export interface DeviceTwinDetailDTO extends DeviceTwinDTO {
  delta: TwinDeltaEntryDTO[];
  pendingCount: number;
  inSync: boolean;
  history: TwinHistoryEntryDTO[];
  role: OrgRole;
  canEdit: boolean;
}

export interface TelemetryPointDTO {
  id: string;
  deviceId: string;
  sensorKey: string;
  value: number;
  unit: string;
  quality: TelemetryQuality;
  timestamp: string;
}

export interface TelemetrySeriesDTO {
  sensorKey: string;
  unit: string;
  points: { timestamp: string; value: number; quality: TelemetryQuality }[];
}

export interface CommandDTO {
  id: string;
  deviceId: string;
  senderName: string;
  payload: Record<string, unknown>;
  topic: string;
  status: CommandStatus;
  result: Record<string, unknown> | null;
  error: string | null;
  attempts: number;
  createdAt: string;
  sentAt: string | null;
  acknowledgedAt: string | null;
  completedAt: string | null;
}

export interface AutomationDTO {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  enabled: boolean;
  version: number;
  triggerType: AutomationTriggerType;
  triggerConfig: Record<string, unknown>;
  nodes: AutomationNode[];
  edges: AutomationEdge[];
  lastExecutedAt: string | null;
  executionCount: number;
  failureCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AutomationNode {
  id: string;
  type: 'trigger' | 'condition' | 'logic' | 'delay' | 'action' | 'notification';
  position: { x: number; y: number };
  data: {
    label: string;
    kind: string; // sub-type e.g. telemetry_received, and, gt, delay_seconds, send_command, notify
    config: Record<string, unknown>;
  };
}

export interface AutomationEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
}

export interface AutomationExecutionDTO {
  id: string;
  automationId: string;
  automationName?: string;
  status: AutomationExecutionStatus;
  trigger: Record<string, unknown>;
  logs: Array<{ ts: string; level: string; message: string }>;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

export interface AlertRuleDTO {
  id: string;
  organizationId: string;
  deviceId: string | null;
  sensorKey: string | null;
  name: string;
  description: string | null;
  condition: AlertCondition;
  threshold: number | null;
  severity: AlertSeverity;
  enabled: boolean;
  cooldownSeconds: number;
}

export interface AlertEventDTO {
  id: string;
  organizationId: string;
  ruleId: string | null;
  deviceId: string | null;
  ruleName: string;
  severity: AlertSeverity;
  status: AlertStatus;
  message: string;
  context: Record<string, unknown>;
  triggeredAt: string;
  acknowledgedAt: string | null;
  acknowledgedBy: string | null;
  resolvedAt: string | null;
  device?: { id: string; name: string } | null;
}

export interface NotificationDTO {
  id: string;
  userId: string | null;
  organizationId: string;
  category: NotificationCategory;
  title: string;
  message: string;
  read: boolean;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AuditLogDTO {
  id: string;
  organizationId: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: AuditTargetType;
  targetId: string | null;
  targetName: string | null;
  metadata: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface OrgMemberDTO {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: OrgRole;
  joinedAt: string;
  /** Latest audit-log activity for this user, or null if none recorded. */
  lastActiveAt: string | null;
  isYou: boolean;
}

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED';

export interface InvitationDTO {
  id: string;
  email: string;
  role: OrgRole;
  status: InvitationStatus;
  expired: boolean;
  createdAt: string;
  expiresAt: string;
  /**
   * Path of the shareable invite link. Only present for OWNER/ADMIN actors —
   * the token in it is a credential, so read-only members never receive it.
   */
  invitePath: string | null;
}

/** GET /api/org/members — roster, pending invitations, and actor access. */
export interface MembersResponseDTO {
  organization: { id: string; name: string; slug: string };
  actor: { userId: string; role: OrgRole; canManage: boolean };
  members: OrgMemberDTO[];
  invitations: InvitationDTO[];
}

export interface DashboardStatsDTO {
  totalDevices: number;
  onlineDevices: number;
  offlineDevices: number;
  warningDevices: number;
  criticalDevices: number;
  activeAlerts: number;
  automationsToday: number;
  telemetryPointsToday: number;
  commandsToday: number;
}

export interface EnvironmentSnapshotDTO {
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  light: number | null;
  co2: number | null;
  sourceDeviceId: string | null;
  sourceDeviceName: string | null;
  updatedAt: string | null;
}

// ─── Realtime socket events (server → client) ───────────────────────────────

export type ServerSocketEvent =
  | {
      type: 'device.telemetry';
      deviceId: string;
      sensorKey: string;
      value: number;
      unit: string;
      quality: TelemetryQuality;
      timestamp: string;
    }
  | { type: 'device.online'; deviceId: string; deviceName: string; timestamp: string }
  | { type: 'device.offline'; deviceId: string; deviceName: string; timestamp: string }
  | {
      type: 'device.state';
      deviceId: string;
      status: DeviceStatus;
      health: DeviceHealth;
      battery: number | null;
      signal: number | null;
      lastSeen: string;
    }
  | { type: 'command.created'; command: CommandDTO }
  | { type: 'command.updated'; command: CommandDTO }
  | { type: 'automation.started'; execution: AutomationExecutionDTO }
  | { type: 'automation.completed'; execution: AutomationExecutionDTO }
  | { type: 'alert.triggered'; alert: AlertEventDTO }
  | { type: 'alert.acknowledged'; alert: AlertEventDTO }
  | { type: 'alert.resolved'; alert: AlertEventDTO }
  | { type: 'notification.created'; notification: NotificationDTO }
  | { type: 'activity'; log: AuditLogDTO };

export type ClientSocketEvent =
  | { type: 'subscribe'; organizationId: string }
  | { type: 'command.send'; deviceId: string; payload: Record<string, unknown> };

// ─── Developer: API keys & webhooks ─────────────────────────────────────────
// DTOs never carry a usable secret: keys are masked (prefix + last four),
// webhook secrets appear only in the one-time creation response.

export interface ApiKeyDTO {
  id: string;
  name: string;
  environment: 'live' | 'test';
  /** Masked display form, e.g. sg_live_••••••••4f2a */
  maskedKey: string;
  scopes: string[];
  createdAt: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdByName: string | null;
}

export type WebhookDeliveryStatus = 'PENDING' | 'DELIVERED' | 'RETRYING' | 'FAILED';

export interface WebhookDTO {
  id: string;
  url: string;
  description: string | null;
  events: string[];
  enabled: boolean;
  /** e.g. whsec_••••••••9c1e — the secret itself is shown once at creation. */
  maskedSecret: string;
  failureCount: number;
  lastDeliveryAt: string | null;
  /** Most recent delivery, for the status column. */
  lastDelivery: {
    status: WebhookDeliveryStatus;
    responseStatus: number | null;
    durationMs: number | null;
    attempt: number;
    maxAttempts: number;
    createdAt: string;
  } | null;
  createdAt: string;
}

export interface WebhookDeliveryDTO {
  id: string;
  webhookId: string;
  webhookUrl: string;
  event: string;
  status: WebhookDeliveryStatus;
  attempt: number;
  maxAttempts: number;
  responseStatus: number | null;
  error: string | null;
  durationMs: number | null;
  nextRetryAt: string | null;
  deliveredAt: string | null;
  createdAt: string;
}

/** GET /api/developer — everything the Developer screen renders. */
export interface DeveloperResponseDTO {
  organization: { id: string; name: string; slug: string };
  actor: { userId: string; role: OrgRole; canManage: boolean };
  apiKeys: ApiKeyDTO[];
  webhooks: WebhookDTO[];
  deliveries: WebhookDeliveryDTO[];
}

// ─── Reports & exports ─────────────────────────────────────────────────────

export type ReportKindDTO = 'telemetry' | 'alerts' | 'energy' | 'fleet';
export type ReportScheduleDTO = 'none' | 'daily' | 'weekly' | 'monthly';

export interface ReportConfigDTO {
  id: string;
  name: string;
  description: string | null;
  kind: ReportKindDTO;
  format: 'csv' | 'json';
  rangeDays: number;
  deviceId: string | null;
  deviceName: string | null;
  energyRate: number | null;
  schedule: ReportScheduleDTO;
  scheduleTime: string;
  scheduleDay: number | null;
  scheduleLabel: string;
  recipients: string[];
  enabled: boolean;
  lastRunAt: string | null;
  nextRunAt: string | null;
  lastRunNote: string | null;
  createdAt: string;
}

export interface ReportExportDTO {
  id: string;
  configId: string | null;
  configName: string | null;
  kind: ReportKindDTO;
  format: 'csv' | 'json';
  filename: string;
  rangeLabel: string;
  rangeStart: string;
  rangeEnd: string;
  deviceName: string | null;
  rowCount: number;
  byteSize: number;
  source: 'manual' | 'scheduled' | 'run-now';
  status: 'COMPLETED' | 'FAILED';
  error: string | null;
  createdAt: string;
}

/** GET /api/reports — everything the Reports screen renders. */
export interface ReportsResponseDTO {
  organization: { id: string; name: string; slug: string };
  actor: { userId: string; role: OrgRole; canManage: boolean };
  devices: Array<{ id: string; name: string; hasPowerSensor: boolean }>;
  configs: ReportConfigDTO[];
  exports: ReportExportDTO[];
  /** Delivery honesty: scheduled runs log an export + in-app notification. */
  delivery: { emailConfigured: boolean; cronConfigured: boolean };
  aggregates: { hourBuckets: number; latestBucketStart: string | null };
  defaultEnergyRate: number;
}

// ─── Floorplan ─────────────────────────────────────────────────────────────

export interface FloorplanReadingDTO {
  sensorKey: string;
  label: string;
  unit: string;
  value: number;
  timestamp: string;
}

export interface FloorplanAlertDTO {
  id: string;
  ruleName: string;
  severity: AlertSeverity;
  status: AlertStatus;
  message: string;
  triggeredAt: string;
}

export interface FloorplanDeviceDTO {
  id: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  health: DeviceHealth;
  locationId: string | null;
  locationName: string | null;
  battery: number | null;
  signal: number | null;
  lastSeen: string | null;
  /** Persisted pin position (% of floor canvas); null = unplaced. */
  floorplanX: number | null;
  floorplanY: number | null;
  /** Latest reading per sensor, newest data the fleet has reported. */
  readings: FloorplanReadingDTO[];
  /** Newest TRIGGERED/ACKNOWLEDGED alert for this device, if any. */
  activeAlert: FloorplanAlertDTO | null;
}

export interface FloorplanRoomDTO {
  id: string;
  name: string;
  type: string;
  /** Room rectangle in canvas % (stored layout or deterministic fallback). */
  rect: { x: number; y: number; w: number; h: number };
  /** True when the rect came from Location.metadata, not the fallback grid. */
  hasStoredRect: boolean;
}

export interface FloorplanScopeDTO {
  /** The FLOOR location id. */
  id: string;
  name: string;
  /** Optional background image (URL stored in Location.metadata). */
  imageUrl: string | null;
  rooms: FloorplanRoomDTO[];
}

export interface LocationTreeNodeDTO {
  id: string;
  name: string;
  type: string;
  deviceCount: number;
  totalDeviceCount: number;
  offlineCount: number;
  children: LocationTreeNodeDTO[];
}

/** GET /api/floorplan — everything the Floorplan screen renders. */
export interface FloorplanResponseDTO {
  organization: { id: string; name: string; slug: string };
  actor: { userId: string; role: OrgRole; canEdit: boolean };
  scopes: FloorplanScopeDTO[];
  devices: FloorplanDeviceDTO[];
  tree: LocationTreeNodeDTO[];
}

// ─── Energy ──────────────────────────────────────────────────────────────────

export type EnergyRangeDTO = 'today' | '7d' | '30d';
export type EnergyCurrencyDTO = 'BDT' | 'USD' | 'EUR' | 'GBP' | 'INR';

export interface EnergyTariffDTO {
  tariffPerKwh: number;
  currency: EnergyCurrencyDTO;
  /** Where the tariff came from: saved org setting, env var, or built-in. */
  source: 'organization' | 'environment' | 'default';
  /** IANA timezone defining Today / daily-bar day boundaries. */
  timezone: string;
}

export interface EnergyDeviceDTO {
  id: string;
  name: string;
  status: DeviceStatus;
  locationName: string | null;
  kwh: number;
  /** Estimated cost at the org tariff. */
  cost: number;
  /** Share of the fleet total in this window, %. */
  sharePercent: number;
  avgWatts: number;
  peakWatts: number;
  samples: number;
  coveredHours: number;
  coveragePercent: number | null;
  /** Latest power reading, however old; null = never reported. */
  liveWatts: number | null;
  liveAt: string | null;
  /** True when liveWatts is fresh enough to count as live draw. */
  liveFresh: boolean;
}

export interface EnergyDayDTO {
  /** Local date key in the org timezone, e.g. '2027-01-01'. */
  date: string;
  label: string;
  kwh: number;
  cost: number;
  isToday: boolean;
  coveragePercent: number | null;
}

/** GET /api/energy?range=today|7d|30d — everything the Energy screen renders. */
export interface EnergyResponseDTO {
  organization: { id: string; name: string; slug: string };
  actor: { userId: string; role: OrgRole; canEditTariff: boolean };
  range: EnergyRangeDTO;
  windowStart: string;
  windowEnd: string;
  tariff: EnergyTariffDTO;
  totals: {
    kwh: number;
    /** Estimated cost at the org tariff. */
    cost: number;
    previousKwh: number;
    /** % vs the equal-duration previous window; null = nothing to compare. */
    changePercent: number | null;
    coveredHours: number;
    windowHours: number;
    coveragePercent: number | null;
    samples: number;
  };
  live: {
    /** Sum of fresh (≤15 min) latest readings; null = none fresh. */
    watts: number | null;
    reportingDevices: number;
    powerDevices: number;
    /** Newest power reading across the fleet, fresh or not. */
    latestAt: string | null;
  };
  /** Power-reporting devices, biggest consumer first. */
  devices: EnergyDeviceDTO[];
  /** Devices without a power sensor — excluded, never estimated. */
  excludedDevices: number;
  totalDevices: number;
  days: EnergyDayDTO[];
}

// ─── Scenes ──────────────────────────────────────────────────────────────────

export type SceneIconDTO = 'sunrise' | 'clapperboard' | 'moon' | 'shield' | 'sparkles';
export type SceneConfirmationDTO = 'reported' | 'pending' | 'offline';
export type SceneTargetValueDTO = string | number | boolean | null;

export interface SceneActionDTO {
  id: string;
  deviceId: string;
  deviceName: string;
  deviceStatus: DeviceStatus;
  /** Twin desired-state key this action writes. */
  key: string;
  value: SceneTargetValueDTO;
  /** Target column label, e.g. "20%", "off", "60s". */
  targetLabel: string;
  /** Live from twin reported state — never stored. */
  confirmation: SceneConfirmationDTO;
  /** What the device last reported for this key (null = never reported). */
  reportedValue: unknown;
}

export interface SceneDTO {
  id: string;
  name: string;
  description: string | null;
  icon: SceneIconDTO;
  /** Arms the daily schedule; manual apply is always allowed. */
  enabled: boolean;
  /** "HH:MM" daily in the org timezone; null = manual. */
  scheduleTime: string | null;
  scheduleLabel: string;
  /** Next scheduled run (armed scenes only); null = manual or disarmed. */
  nextRunAt: string | null;
  deviceCount: number;
  confirmedCount: number;
  pendingCount: number;
  lastAppliedAt: string | null;
  lastAppliedBy: string | null;
  applyCount: number;
  actions: SceneActionDTO[];
  createdAt: string;
  updatedAt: string;
}

/** Device option for the scene builder, with its current twin keys. */
export interface SceneDeviceDTO {
  id: string;
  name: string;
  status: DeviceStatus;
  locationName: string | null;
  desired: Record<string, unknown>;
  reported: Record<string, unknown>;
}

/** GET /api/scenes — everything the Scenes screen renders. */
export interface ScenesResponseDTO {
  organization: { id: string; name: string; slug: string };
  actor: { userId: string; role: OrgRole; canApply: boolean; canEdit: boolean };
  /** Org timezone scene schedules are interpreted in. */
  timezone: string;
  /** False = CRON_SECRET unset, scheduled scenes will not fire on their own. */
  cronConfigured: boolean;
  scenes: SceneDTO[];
  devices: SceneDeviceDTO[];
  lastRun: { sceneName: string; at: string } | null;
}

export interface SceneApplyDeviceResultDTO {
  deviceId: string;
  deviceName: string;
  outcome: 'command-sent' | 'pending-offline' | 'in-sync';
  commandId: string | null;
  keys: string[];
}

/** POST /api/scenes/[id]/apply — per-device outcome + refreshed scene. */
export interface SceneApplyResponseDTO {
  scene: SceneDTO;
  source: 'manual' | 'scheduled' | 'automation';
  results: SceneApplyDeviceResultDTO[];
  confirmedCount: number;
  pendingCount: number;
}
