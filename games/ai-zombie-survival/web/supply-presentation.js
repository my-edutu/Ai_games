// Presentation of finite, authoritative stock. These low ground piles are not
// solid obstacles; their exact positions and amounts come from the simulation.
export function availableShelterStock(game, kind) {
  return (game.resources[kind] || 0) + (game.stagedSupplies || [])
    .filter(cache => cache.kind === kind).reduce((sum, cache) => sum + cache.amount, 0);
}

export function drawSupplyPile(mesh, cache, { ground = .09 } = {}) {
  if (!(cache.amount > 0)) return;
  const count = Math.min(4, Math.max(1, Math.ceil(cache.amount / 4)));
  const colors = { food: '#827759', water: '#5c7772', medicine: '#a9a58b',
    ammo: '#5d6250', materials: '#726655', fuel: '#8f7449' };
  const color = colors[cache.kind] || colors.materials;
  // Leave the pickup point itself clear for feet and crouched interactions.
  for (let i = 0; i < count; i++) {
    const x = cache.x + .27 + (i % 2) * .18, z = cache.y - .12 + Math.floor(i / 2) * .21;
    if (cache.kind === 'water' || cache.kind === 'fuel') {
      mesh.box(x, ground + .055, z, .14, .10, .18, color, .12);
      mesh.box(x + .015, ground + .112, z - .045, .045, .025, .045, '#343e36');
    } else if (cache.kind === 'materials') {
      mesh.box(x, ground + .025, z, .16, .05, .30, color, -.10);
      mesh.box(x, ground + .053, z, .035, .008, .29, '#3e493d', -.10);
    } else {
      mesh.box(x, ground + .04, z, .16, .07, .18, color, .09);
      mesh.box(x, ground + .079, z, .035, .008, .18, '#c0b79a', .09);
      if (cache.kind === 'medicine') mesh.box(x, ground + .084, z, .10, .005, .025, '#8c6657');
    }
  }
}
