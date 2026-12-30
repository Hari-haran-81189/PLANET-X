// Step 8: gathering, inventory and the ship's forge. G = gather, B = forge
const Forge = {
  herb: 3, ore: 4, used: [], open: false,
  recipes: [
    { name: '30 rifle bullets', cost: { ore: 2 }, gun: 0, n: 30 },
    { name: '12 pistol bullets', cost: { ore: 1 }, gun: 1, n: 12 },
    { name: '60 SMG bullets', cost: { ore: 3 }, gun: 2, n: 60 },
    { name: 'Medikit', cost: { herb: 3 }, kit: true },
    { name: 'Special bullets', locked: true },
    { name: 'Bombs', locked: true }
  ],

  load(save) {
    this.herb = save ? save.herb : 3;
    this.ore = save ? save.ore : 4;
    this.used = save ? save.used.slice() : [];
    this.open = false;
  },
  data() { return { herb: this.herb, ore: this.ore, used: this.used }; },

  atShip() { return Math.hypot(Player.pos.x, Player.pos.z - 160) < 22; },

  // The closest unused fern or rock within reach
  near() {
    let best = null, bestD = 2.8;
    for (const t of Scan.items) {
      if (t.flying || t.id.startsWith('bull') || Math.abs(t.x - Player.pos.x) > 4 ||
          Math.abs(t.z - Player.pos.z) > 4 || this.used.includes(t.id)) continue;
      const d = Math.hypot(t.x - Player.pos.x, t.z - Player.pos.z) - t.r;
      if (d < bestD) { best = t; bestD = d; }
    }
    return best;
  },

  gather() {
    const t = this.near();
    if (!t) return;
    this.used.push(t.id);
    const herb = t.id.startsWith('b');     // ferns give herbs, rocks give ore
    if (herb) this.herb++; else this.ore++;
    Sound.ctx && Sound.tone(herb ? 500 : 250, herb ? 900 : 400, 0.15, 0.2);
    saveGame();
  },

  craft(i) {
    const r = this.recipes[i];
    if (!r || r.locked) return;
    if (this.herb < (r.cost.herb || 0) || this.ore < (r.cost.ore || 0)) return;
    if (r.kit) {
      if (Weapons.medikits >= 5) return;
      Weapons.medikits++;
    } else {
      const g = Weapons.guns[r.gun];
      if (g.spare >= g.max * 2) return;
      g.spare = Math.min(g.max * 2, g.spare + r.n);
    }
    this.herb -= r.cost.herb || 0;
    this.ore -= r.cost.ore || 0;
    Sound.ctx && Sound.tone(700, 1400, 0.25, 0.2);
    saveGame();
  },

  key(code) {
    if (code === 'KeyG') this.gather();
    if (code === 'KeyB') this.open = !this.open && this.atShip();
    if (this.open && code.startsWith('Digit')) this.craft(Number(code.slice(5)) - 1);
  },

  update(state) {
    if (!this.atShip()) this.open = false;
    const panel = document.getElementById('forge');
    panel.hidden = state !== 'playing' || !this.open;
    const near = state === 'playing' && this.near();
    document.getElementById('bag').textContent = 'Herbs ' + this.herb + '  Ore ' + this.ore +
      (near ? '  (G: gather)' : this.atShip() ? '  (B: forge)' : '');
    if (panel.hidden) return;
    panel.textContent = 'SHIP FORGE\nHerbs ' + this.herb + ', ore ' + this.ore + '\n\n' +
      this.recipes.map((r, i) => (i + 1) + '  ' + r.name + '  ' + (r.locked ? '(locked: needs research)'
        : r.cost.ore ? r.cost.ore + ' ore' : r.cost.herb + ' herbs')).join('\n') +
      '\n\nPress a number to craft. B closes.';
  }
};