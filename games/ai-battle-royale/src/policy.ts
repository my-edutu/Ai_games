import type { Point } from './world';

/** The policy has no import of runtime state, opponent resources, RNG or renderer. */
export const PERSONALITY_KINDS = ['aggressive', 'cautious', 'opportunistic', 'exploratory', 'defensive', 'adaptive'] as const;
export type PersonalityKind = typeof PERSONALITY_KINDS[number];
export const STRATEGIES = ['deploy', 'rotate', 'reload', 'heal', 'evade', 'engage', 'reposition', 'scavenge', 'track', 'explore', 'hold', 'eliminated'] as const;
export type Strategy = typeof STRATEGIES[number];
export interface Personality {
  readonly kind: PersonalityKind;
  readonly standoff: number;
  readonly zoneMargin: number;
  readonly healAt: number;
  readonly reserve: number;
  readonly flank: -1 | 1;
  readonly preferredWeapon: string;
  readonly siteOffset: number;
}

// Authored strategic preferences, not accuracy, damage, health or information bonuses.
const PROFILES: Readonly<Record<string, Personality>> = Object.freeze({
  sol: Object.freeze({ kind: 'aggressive', standoff: .72, zoneMargin: 4, healAt: 34, reserve: 1, flank: 1, preferredWeapon: 'Scatter Cannon', siteOffset: 0 }),
  nyx: Object.freeze({ kind: 'cautious', standoff: 1.1, zoneMargin: 12, healAt: 69, reserve: 3, flank: -1, preferredWeapon: 'Longshot', siteOffset: 2 }),
  cove: Object.freeze({ kind: 'opportunistic', standoff: .9, zoneMargin: 7, healAt: 53, reserve: 2, flank: 1, preferredWeapon: 'Longshot', siteOffset: 4 }),
  rivet: Object.freeze({ kind: 'defensive', standoff: 1, zoneMargin: 9, healAt: 61, reserve: 2, flank: -1, preferredWeapon: 'Pulse Rifle', siteOffset: 6 }),
  lux: Object.freeze({ kind: 'exploratory', standoff: 1.06, zoneMargin: 11, healAt: 57, reserve: 3, flank: 1, preferredWeapon: 'Longshot', siteOffset: 8 }),
  kestrel: Object.freeze({ kind: 'aggressive', standoff: .64, zoneMargin: 5, healAt: 39, reserve: 1, flank: -1, preferredWeapon: 'Scatter Cannon', siteOffset: 10 }),
  mako: Object.freeze({ kind: 'defensive', standoff: 1.14, zoneMargin: 10, healAt: 64, reserve: 2, flank: 1, preferredWeapon: 'Longshot', siteOffset: 1 }),
  ember: Object.freeze({ kind: 'cautious', standoff: .98, zoneMargin: 10, healAt: 74, reserve: 3, flank: 1, preferredWeapon: 'Pulse Rifle', siteOffset: 3 }),
  ion: Object.freeze({ kind: 'exploratory', standoff: .95, zoneMargin: 9, healAt: 51, reserve: 2, flank: -1, preferredWeapon: 'Arc SMG', siteOffset: 5 }),
  sable: Object.freeze({ kind: 'opportunistic', standoff: .78, zoneMargin: 6, healAt: 46, reserve: 2, flank: -1, preferredWeapon: 'Arc SMG', siteOffset: 7 }),
  tala: Object.freeze({ kind: 'adaptive', standoff: 1.02, zoneMargin: 8, healAt: 62, reserve: 2, flank: 1, preferredWeapon: 'Longshot', siteOffset: 9 }),
  flint: Object.freeze({ kind: 'aggressive', standoff: .8, zoneMargin: 4, healAt: 37, reserve: 1, flank: 1, preferredWeapon: 'Arc SMG', siteOffset: 11 }),
});
export function personalityFor(id: string): Personality {
  if (!Object.hasOwn(PROFILES, id)) throw new Error('Unknown competitor personality');
  return PROFILES[id];
}

/** Published map destinations contain no live loot or enemy information. */
export const EXPLORATION_SITES = Object.freeze([
  { x: 0, z: -44, name: 'north service approach' }, { x: -40, z: -24, name: 'relay flank' },
  { x: -40, z: 18, name: 'pump crossing' }, { x: -15, z: 39, name: 'research approach' },
  { x: 17, z: 40, name: 'hangar apron' }, { x: 41, z: 18, name: 'dock crossing' },
  { x: 42, z: -22, name: 'habitat flank' }, { x: 13, z: -40, name: 'north supply route' },
  { x: -10, z: 10, name: 'west uplink lane' }, { x: 10, z: -10, name: 'east uplink lane' },
  { x: -12, z: -10, name: 'relay junction' }, { x: 18, z: 12, name: 'hangar junction' },
].map(site => Object.freeze(site)));

export interface VisibleEnemy extends Point {
  id: string; name: string; yaw: number; action: string; distance: number;
}
export interface VisibleLoot extends Point { id: string; kind: string; distance: number }
export interface PolicySelf extends Point {
  id: string; hp: number; shield: number; ammo: number; medkits: number; weapon: string;
  busy: boolean; action: string; hitAge: number; pathActive: boolean; goal: Point;
  stuck: boolean; strategy: Strategy;
}
export interface AgentObservation {
  schemaVersion: 1; tick: number; matchId: number;
  self: PolicySelf;
  weapon: { optimal: number; range: number };
  zone: Point & { radius: number; nextRadius: number; stage: number; secondsToShrink: number };
  enemies: VisibleEnemy[];
  loot: VisibleLoot[];
  cover: Array<Point & { distance: number; protected: boolean }>;
  sites: Array<Point & { index: number; name: string; visits: number }>;
  lastContact: (Point & { age: number }) | null;
}
export interface PolicyDecision {
  action: 'keep' | 'move' | 'hold' | 'reload' | 'heal';
  strategy: Strategy; intent: string; targetId: string | null; goal?: Point;
}
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const orderId = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

export function lootUtility(kind: string, self: Pick<PolicySelf, 'shield' | 'hp' | 'medkits' | 'weapon' | 'ammo'>, profile: Personality): number {
  if (kind === 'shield') return self.shield <= 65 ? Math.min(40, 75 - self.shield) * 1.2 : 0;
  if (kind === 'medkit') return self.medkits < profile.reserve ? 28 + Math.max(0, 80 - self.hp) * .4 : 0;
  if (kind === self.weapon) return self.ammo === 0 ? 20 : 0;
  return kind === profile.preferredWeapon ? 30 : 0;
}

/** Pure bounded policy. Every branch is a response to self knowledge or projected evidence. */
export function chooseDecision(o: AgentObservation, profile: Personality): PolicyDecision {
  const self = o.self;
  const kind = profile.kind === 'adaptive'
    ? self.hp < 60 || self.shield < 20 ? 'cautious' : o.enemies.length > 1 ? 'opportunistic' : 'aggressive'
    : profile.kind;
  const enemies = [...o.enemies].sort((a, b) => {
    const opportunity = (enemy: VisibleEnemy) => {
      const facing = (Math.sin(enemy.yaw) * (self.x - enemy.x) + Math.cos(enemy.yaw) * (self.z - enemy.z)) / Math.max(1, enemy.distance);
      return enemy.distance - (kind === 'opportunistic' && enemy.action === 'firing' && facing < .35 ? 30 : 0);
    };
    return opportunity(a) - opportunity(b) || orderId(a, b);
  });
  const enemy = enemies[0], targetId = enemy?.id ?? null;
  const decision = (action: PolicyDecision['action'], strategy: Strategy, intent: string, goal?: Point): PolicyDecision => ({ action, strategy, intent, targetId, ...(goal ? { goal: { x: goal.x, z: goal.z } } : {}) });
  if (self.busy) return decision('keep', self.action === 'healing' ? 'heal' : 'reload', self.action === 'healing' ? 'Applying field medkit' : 'Completing magazine change');

  const margin = Math.min(profile.zoneMargin, Math.max(1, o.zone.radius * .25));
  if (dist(self, o.zone) > o.zone.radius - margin) {
    const factor = Math.min(.4, Math.max(0, o.zone.radius - margin * 1.5) / Math.max(1, dist(self, o.zone)));
    return decision('move', 'rotate', 'Rotating before the storm closes', { x: o.zone.x + (self.x - o.zone.x) * factor, z: o.zone.z + (self.z - o.zone.z) * factor });
  }
  const shelter = [...o.cover].filter(point => point.protected).sort((a, b) => a.distance - b.distance || a.x - b.x || a.z - b.z)[0];
  if (self.ammo === 0) {
    if (enemy && shelter && shelter.distance > 2) return decision('move', 'evade', 'Reaching cover to reload', shelter);
    return decision('reload', 'reload', 'Changing magazine');
  }
  if (self.hp < profile.healAt && self.medkits > 0 && (!enemy || enemy.distance > (kind === 'aggressive' ? 25 : 34))) {
    return decision('heal', 'heal', 'Applying field medkit');
  }
  const closeThreats = o.enemies.filter(visible => visible.distance < 30).length;
  const retreat = !!enemy && (
    self.hp < (kind === 'aggressive' ? 26 : 43) ||
    kind === 'cautious' && (self.shield < 35 || closeThreats > 1) ||
    kind === 'defensive' && self.shield < 25 && self.hitAge < 80 ||
    kind === 'exploratory' && closeThreats > 1 ||
    kind === 'opportunistic' && closeThreats > 1 && self.hp < 75
  );
  if (retreat && enemy) {
    if (shelter) return decision('move', 'evade', 'Breaking contact behind cover', shelter);
    const d = Math.max(1, enemy.distance), retreatDistance = 8;
    return decision('move', 'evade', 'Creating distance from observed threats', {
      x: self.x + (self.x - enemy.x) / d * retreatDistance + (enemy.z - self.z) / d * profile.flank * 3,
      z: self.z + (self.z - enemy.z) / d * retreatDistance - (enemy.x - self.x) / d * profile.flank * 3,
    });
  }
  const supplies = o.loot.map(item => ({ item, value: lootUtility(item.kind, self, profile) - item.distance * .55 }))
    .filter(entry => entry.value > 0).sort((a, b) => b.value - a.value || orderId(a.item, b.item))[0];
  if (supplies && (!enemy || enemy.distance > (kind === 'aggressive' ? 42 : 27))) {
    return decision('move', 'scavenge', `Securing ${supplies.item.kind === 'medkit' ? 'medical supplies' : supplies.item.kind === 'shield' ? 'shield reserves' : 'preferred equipment'}`, supplies.item);
  }

  if (enemy && !(kind === 'exploratory' && enemy.distance > 38 && self.hitAge > 80)) {
    const desired = Math.max(7, Math.min(o.weapon.range * .82, o.weapon.optimal * profile.standoff));
    if (self.pathActive && self.strategy === 'reposition' && dist(self, self.goal) > 1.8 && !self.stuck) return decision('keep', 'reposition', 'Completing a change of firing angle');
    if (enemy.distance > desired + 3) {
      // A visible firing lane is a tactical cost. Close through known shelter
      // before crossing an opponent's open range; no enemy weapon stats are read.
      if (enemy.distance > o.weapon.range || enemy.action === 'firing' || self.hitAge < 50) {
        const advancingCover = o.cover.filter(point => point.protected && point.distance > 2 && dist(point, enemy) < enemy.distance - 2)
          .sort((a, b) => (dist(a, enemy) + a.distance * .35) - (dist(b, enemy) + b.distance * .35) || a.x - b.x || a.z - b.z)[0];
        if (advancingCover) return decision('move', 'engage', 'Advancing between protected positions', advancingCover);
      }
      const fraction = (enemy.distance - desired) / Math.max(1, enemy.distance);
      return decision('move', 'engage', `${kind === 'opportunistic' ? 'Approaching distracted' : 'Closing on'} ${enemy.name}`, {
        x: self.x + (enemy.x - self.x) * fraction, z: self.z + (enemy.z - self.z) * fraction,
      });
    }
    if (enemy.distance < desired * .62) {
      const length = Math.max(1, enemy.distance);
      return decision('move', 'reposition', 'Restoring effective weapon distance', {
        x: enemy.x + (self.x - enemy.x) / length * desired, z: enemy.z + (self.z - enemy.z) / length * desired,
      });
    }
    if (kind === 'opportunistic' || kind === 'aggressive' && self.hitAge < 45) {
      const length = Math.max(1, enemy.distance);
      return decision('move', 'reposition', kind === 'opportunistic' ? 'Flanking the observed firing lane' : 'Moving off the incoming firing line', {
        x: self.x + (enemy.z - self.z) / length * profile.flank * 4,
        z: self.z - (enemy.x - self.x) / length * profile.flank * 4,
      });
    }
    return decision('hold', kind === 'defensive' ? 'hold' : 'engage', kind === 'defensive' ? `Holding a lane against ${enemy.name}` : `Engaging ${enemy.name}`);
  }
  if (o.lastContact && o.lastContact.age < 120 && !['cautious', 'defensive', 'exploratory'].includes(kind)) {
    return decision('move', 'track', 'Investigating the last observed contact', o.lastContact);
  }
  if (self.pathActive && ['explore', 'scavenge'].includes(self.strategy) && !self.stuck && dist(self.goal, o.zone) < o.zone.radius - 2) {
    return { ...decision('keep', self.strategy, 'Checking the planned route'), targetId: null };
  }
  const destinations = o.sites.filter(site => dist(site, o.zone) < Math.max(3, o.zone.radius - 4));
  const score = (site: AgentObservation['sites'][number]) => {
    const danger = o.enemies.reduce((sum, threat) => sum + Math.max(0, 26 - dist(site, threat)) * (kind === 'exploratory' ? 4 : 2), 0);
    const affinity = (site.index + profile.siteOffset) % o.sites.length;
    return site.visits * 65 + dist(self, site) * (kind === 'exploratory' ? .45 : 1) + affinity * 1.7 + danger;
  };
  destinations.sort((a, b) => score(a) - score(b) || a.index - b.index);
  const destination = destinations[0];
  return { ...decision('move', 'explore', destination ? `Checking ${destination.name}` : 'Checking the remaining safe ground', destination ?? o.zone), targetId: null };
}
