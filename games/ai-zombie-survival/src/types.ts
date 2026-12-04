export type DayPhase = 'dawn' | 'day' | 'sunset' | 'night';
export type SurvivorRole = 'scout' | 'medic' | 'defender' | 'scavenger' | 'engineer' | 'leader';
export type SurvivorAction = 'idle' | 'move' | 'scavenge' | 'aim' | 'attack' | 'reload' | 'repair' | 'retreat' | 'heal' | 'rescue' | 'injured' | 'dead' | 'rest' | 'eat' | 'drink' | 'assist';
export type ZombieAction = 'wander' | 'detect' | 'pursue' | 'attack' | 'stagger' | 'dead';
export type ZombieArchetype = 'shambler' | 'runner' | 'brute';
export type DistrictKind = 'residential' | 'commercial' | 'industrial' | 'medical' | 'civic' | 'outskirts';
export type CivilianState = 'trapped' | 'following' | 'escorting' | 'safe' | 'dead';
export type Milestone = 'holdout' | 'secured' | 'scarcity' | 'siege' | 'veteran';
export type DramaticPattern = 'fortify' | 'scavenge-risk' | 'collapse-recovery' | 'last-stand';
export interface Vec2 { x: number; y: number }
export interface Resources { food: number; water: number; medicine: number; ammo: number; materials: number; fuel: number }
export interface NavigationRoute { targetX: number; targetY: number; excludedId: string | null; points: Vec2[]; blocked: boolean }
export interface BuildingMemory extends Vec2 { id: string; kind: Building['kind']; lastSeenTick: number; searched: boolean }
export interface LootMemory extends Vec2 { id: string; kind: keyof Resources; amount: number; buildingId: string; lastSeenTick: number }
export interface CivilianMemory extends Vec2 { id: string; name: string; buildingId: string | null; lastSeenTick: number }
export interface ThreatMemory extends Vec2 { id: string; lastSeenTick: number }
export interface SurvivorMemory {
  buildings: BuildingMemory[]; loot: LootMemory[]; civilians: CivilianMemory[]; threats: ThreatMemory[];
  lastSharedTick: number; homeResources: Resources | null; homeStagedResources: Resources | null; homeStorageCapacity: number; homeObservedTick: number; frontier: number;
}
export type PlanKind = 'patrol' | 'explore' | 'loot' | 'return' | 'combat' | 'rescue' | 'repair' | 'needs' | 'assist' | 'rest' | 'reload' | 'heal' | 'retreat';
export interface SurvivorPlan { kind: PlanKind; targetId: string | null; buildingId: string | null; startedTick: number }
export interface Survivor extends Vec2 {
  id: string; name: string; role: SurvivorRole; action: SurvivorAction;
  health: number; stamina: number; infection: number; morale: number; ammo: number;
  hunger: number; thirst: number; fatigue: number;
  personality: { bravery: number; empathy: number; discipline: number };
  relationships: { survivorId: string; bond: number }[]; memory: SurvivorMemory; plan: SurvivorPlan;
  rations: { food: number; water: number; medicine: number };
  actionTicks: number; decisionTick: number; lastProgressTick: number; lastAidTick: number;
  carrying: number; carryingKind: keyof Resources | null; threat: number;
  targetX: number; targetY: number; facing: number; cooldown: number; kills: number; rescued: number; alive: boolean;
  goal: string; intent: string; confidence: number; fallback: boolean; planAgeTicks: number; stuckTicks: number;
  lastPlanX: number; lastPlanY: number; insideBuildingId: string | null; escortCivilianId: string | null;
  route?: NavigationRoute; diedTick: number | null; chapter: number;
}
export interface Civilian extends Vec2 { id: string; name: string; state: CivilianState; health: number; facing: number; escortId: string | null; buildingId: string | null; panic: number; route?: NavigationRoute }
export interface Zombie extends Vec2 {
  id: string; action: ZombieAction; health: number; maxHealth: number; speed: number; facing: number; variant: number;
  archetype: ZombieArchetype; targetId: string | null; distanceToSafeHouse: number; stagger: number;
  memory: (Vec2 & { lastSeenTick: number; expiresTick: number; source: 'sight' | 'sound'; buildingId: string | null }) | null;
  wanderHeading: number; nextWanderTick: number; diedTick: number | null; route?: NavigationRoute;
}
export interface Barricade extends Vec2 { id: string; angle: number; hp: number; maxHp: number; material: 'wood' | 'metal' | 'vehicle' }
export interface LootNode extends Vec2 { id: string; kind: keyof Resources; amount: number; searched: number; buildingId: string }
export interface StagedSupply extends Vec2 { id: string; kind: keyof Resources; amount: number }
export interface Building extends Vec2 {
  id: string; district: DistrictKind; kind: 'apartment' | 'shop' | 'supermarket' | 'hospital' | 'police' | 'warehouse' | 'fuel' | 'safehouse';
  w: number; h: number; floors: number; damage: number; roofVisible: boolean; interiorLit: boolean;
}
export interface District { id: string; kind: DistrictKind; x: number; y: number; w: number; h: number }
export type GameEventType = 'shot' | 'hit' | 'kill' | 'loot' | 'heal' | 'barricade-hit' | 'barricade-repair' | 'near-death' | 'rescue' | 'horde' | 'phase' | 'milestone' | 'resource-low' | 'recovery' | 'interaction' | 'safehouse-upgrade' | 'civilian-found' | 'reload' | 'deposit' | 'supply-staged' | 'eat' | 'drink' | 'rest' | 'assist' | 'survivor-lost' | 'chapter-ended' | 'successor-arrival' | 'harvest';
export interface GameEvent { id: number; time: number; type: GameEventType; x: number; y: number; actorId?: string; targetId?: string; value?: number }
export interface AuditEntry { externalId: string; type: string; acceptedMagnitude: number; tick: number; status: 'applied' | 'cooldown' | 'rejected'; reason?: string }
export interface TimeState { elapsed: number; day: number; phase: DayPhase; phaseProgress: number }
export interface WeatherState { kind: 'clear' | 'rain' | 'fog' | 'storm'; intensity: number }
export interface ProgressionState { milestone: Milestone; nextMilestoneDay: number; lastMeaningfulTick: number; quietUntilTick: number; pattern: DramaticPattern }
export interface ObjectiveState { kind: 'rescue' | 'fortify' | 'scavenge' | 'survive'; targetId: string | null; label: string; progress: number }
export interface ChapterResult {
  run: number; startedTick: number; endedTick: number; cause: 'all-survivors-lost' | 'shelter-overrun';
  members: { id: string; name: string; role: SurvivorRole; kills: number; rescued: number }[];
  kills: number; rescued: number; days: number;
}
export interface SessionState {
  run: number; totalTicks: number; totalKills: number; totalRescued: number; bestDays: number;
  intermissionTicks: number; chapterStartedTick: number; history: ChapterResult[]; retiredBodies: number;
  startingKit: { food: number; water: number; medicine: number; ammo: number };
}
export interface GameState {
  version: 4; seed: number; rng: number; rngStreams: { world: number; weather: number; horde: number; agents: number };
  tick: number; status: 'running' | 'overrun' | 'evacuated'; session: SessionState;
  runConfig: { survivorCount: number; zombieCount: number };
  survivors: Survivor[]; civilians: Civilian[]; zombies: Zombie[]; barricades: Barricade[]; loot: LootNode[]; buildings: Building[]; districts: District[];
  stagedSupplies: StagedSupply[];
  resources: Resources; time: TimeState; weather: WeatherState;
  waves: { spawnTick: number; spawned: number; remaining: number }[];
  migration: { remaining: number; nextEligibleTick: number; lastNoiseEventId: number; arrivals: number };
  safeHouse: { x: number; y: number; radius: number; integrity: number; level: number; storageCapacity: number; features: string[] };
  events: GameEvent[]; audit: AuditEntry[]; eventSeq: number; hordePressure: number; progression: ProgressionState; objective: ObjectiveState;
  score: { kills: number; rescued: number; longestSurvival: number; hordesSurvived: number };
}
export interface GameConfig { seed?: number; zombieCount?: number; survivorCount?: number }
export interface ViewerInfluence { id: string; type: 'supply-drop' | 'district-pressure' | 'camera-focus'; magnitude: number }
export interface CameraEvent { mode: 'squad' | 'survivor-follow' | 'horde-overview' | 'defense' | 'scavenge' | 'rescue' | 'interior' | 'near-death' | 'failure'; targetId: string | null; score: number }
