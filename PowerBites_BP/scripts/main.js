import { world, system } from '@minecraft/server';

const POWER_TICKS = 20 * 30;
const COOLDOWN_TICKS = 20;
const cooldowns = new Map();

// Each entry maps a mob family to safe, temporary vanilla status effects.
const POWERS = [
  { match: /zombie|husk|drowned|zombie_villager/, name: 'Zombie Strength', effects: [['strength', 1], ['resistance', 0]] },
  { match: /spider|silverfish/, name: 'Spider Leap', effects: [['jump_boost', 2], ['speed', 0]] },
  { match: /creeper/, name: 'Creeper Rush', effects: [['speed', 1], ['resistance', 0]] },
  { match: /skeleton|stray|bogged/, name: 'Archer Strength', effects: [['strength', 0], ['speed', 0]] },
  { match: /blaze/, name: 'Blaze Power', effects: [['fire_resistance', 0], ['strength', 0]] },
  { match: /enderman/, name: 'Ender Step', effects: [['speed', 1], ['jump_boost', 1]] },
  { match: /slime|magma_cube/, name: 'Bouncy Body', effects: [['jump_boost', 3], ['resistance', 0]] },
  { match: /iron_golem|ravager/, name: 'Titan Strength', effects: [['strength', 1], ['resistance', 1], ['slowness', 0]] },
  { match: /warden/, name: 'Warden Might', effects: [['strength', 2], ['resistance', 1]] },
  { match: /cow|mooshroom|pig|sheep|chicken|rabbit|fox|cat|wolf|goat|camel|horse|donkey|llama|turtle|axolotl|frog| bee|bee$|panda|polar_bear|dolphin|squid|glow_squid|parrot|ocelot|sniffer|armadillo/, name: 'Animal Vitality', effects: [['speed', 1], ['regeneration', 0]] }
];

function findPower(typeId) {
  const id = typeId.replace(/^minecraft:/, '');
  return POWERS.find(power => power.match.test(id)) ?? {
    name: 'Wild Power',
    effects: [['speed', 0], ['health_boost', 0]]
  };
}

function tell(player, text) {
  try { player.sendMessage(text); } catch { /* Player may have left during the event. */ }
}

world.afterEvents.playerInteractWithEntity.subscribe(({ player, target }) => {
  if (!player.isSneaking || !target || target.typeId === 'minecraft:player') return;

  const now = system.currentTick;
  const last = cooldowns.get(player.id) ?? -COOLDOWN_TICKS;
  if (now - last < COOLDOWN_TICKS) return;
  cooldowns.set(player.id, now);

  const power = findPower(target.typeId);
  const mobName = target.typeId.replace(/^minecraft:/, '').replaceAll('_', ' ');

  try {
    for (const [effect, amplifier] of power.effects) {
      player.addEffect(effect, POWER_TICKS, { amplifier, showParticles: true });
    }
    try { player.playSound('random.eat'); } catch { /* Sound is optional across versions. */ }
    try { player.playSound('random.levelup', { volume: 0.6, pitch: 1.2 }); } catch { /* Optional. */ }
    try {
      const location = player.location;
      player.dimension.spawnParticle('minecraft:totem_particle', {
        x: location.x, y: location.y + 1, z: location.z
      });
    } catch { /* Particle is decorative; effects still work if unavailable. */ }

    tell(player, `§6You ate a ${mobName}! §ePower gained: ${power.name} (30 seconds)`);
    target.kill();
  } catch (error) {
    tell(player, '§cPower Bites could not apply that power. Check that Scripts are enabled for this world.');
  }
});

system.runInterval(() => {
  const now = system.currentTick;
  for (const [playerId, last] of cooldowns) {
    if (now - last > 20 * 60) cooldowns.delete(playerId);
  }
}, 20 * 30);
