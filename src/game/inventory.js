// Grid inventory + item box.
import { G } from '../globals.js';
import { ITEMS, findRecipe } from '../models/items.js';

export class Inventory {
  get d() { return G.save.inv; }
  get slots() { return this.d.slots; }
  get size() { return this.d.size; }
  stackOf(id) { return ITEMS[id].stack || 1; }
  count(id) { return this.slots.reduce((n, s) => n + (s && s.id === id ? s.qty : 0), 0); }
  has(id) { return this.count(id) > 0; }
  free() { let n = 0; for (let i = 0; i < this.size; i++) if (!this.slots[i]) n++; return n; }
  add(id, qty = 1) {
    const max = this.stackOf(id);
    for (let i = 0; i < this.size && qty > 0; i++) { const s = this.slots[i]; if (s && s.id === id && s.qty < max) { const k = Math.min(qty, max - s.qty); s.qty += k; qty -= k; } }
    for (let i = 0; i < this.size && qty > 0; i++) if (!this.slots[i]) { const k = Math.min(qty, max); this.slots[i] = { id, qty: k }; qty -= k; }
    G.ui && G.ui.updateHUD(); return qty;
  }
  remove(id, qty = 1) {
    for (let i = this.size - 1; i >= 0 && qty > 0; i--) { const s = this.slots[i]; if (s && s.id === id) { const k = Math.min(qty, s.qty); s.qty -= k; qty -= k; if (s.qty <= 0) this.slots[i] = null; } }
    G.ui && G.ui.updateHUD(); G.weapons && G.weapons.validate();
  }
  removeAt(i, qty) { const s = this.slots[i]; if (!s) return; s.qty -= qty ?? s.qty; if (s.qty <= 0) this.slots[i] = null; G.weapons.validate(); G.ui.updateHUD(); }
  swap(a, b) { const t = this.slots[a]; this.slots[a] = this.slots[b]; this.slots[b] = t; }
  expand(n = 2) { const d = this.d; const ns = Math.min(20, d.size + n); while (d.slots.length < ns) d.slots.push(null); d.size = ns; }
  // returns message
  use(i) {
    const s = this.slots[i]; if (!s) return; const def = ITEMS[s.id];
    if (def.type === 'heal') {
      if (G.player.hp >= G.player.maxHp) return 'Health is already full.';
      const mul = G.save.diffMul.heal ?? 1;
      G.player.heal(def.heal * Math.max(1, mul)); this.removeAt(i, 1); G.audio.ui('pickup');
      G.player.anim.healT = 1.1; G.viewmodel && G.viewmodel.heal(s.id); G.save.stats.heals = (G.save.stats.heals || 0) + 1;
      return `Used ${def.name}.`;
    }
    if (def.type === 'pouch') { this.removeAt(i, 1); this.expand(2); G.audio.ui('key'); return 'Inventory expanded by 2 slots.'; }
    if (def.type === 'weapon' || def.type === 'throw') { G.weapons.equip(def.weapon); return `Equipped ${def.name}.`; }
    if (def.type === 'ammo') { G.weapons.startReload(); return null; }
    return 'This can\'t be used here.';
  }
  combine(a, b) {
    const A = this.slots[a], B = this.slots[b]; if (!A || !B) return 'Choose two items.';
    const r = findRecipe(A.id, B.id); if (!r) return 'These items can\'t be combined.';
    if (a === b) { // a stack combined with itself (e.g. two tins of gunpowder in one slot)
      if (r.a !== r.b) return 'Choose two different items.';
      const need = r.cost[0] + r.cost[1]; if (A.qty < need) return 'Not enough to combine.';
      A.qty -= need; if (A.qty <= 0) this.slots[a] = null;
      const left0 = this.add(r.out, r.qty); if (left0 > 0) G.world.dropItem(r.out, left0);
      G.audio.ui('select'); G.weapons.validate(); G.save.stats.crafted = (G.save.stats.crafted || 0) + 1; G.game.achieve('crafter');
      return `Created ${ITEMS[r.out].name}${r.qty > 1 ? ' x' + r.qty : ''}.`;
    }
    const costA = r.a === A.id ? r.cost[0] : r.cost[1], costB = r.a === A.id ? r.cost[1] : r.cost[0];
    if (A.qty < costA || B.qty < costB) return 'Not enough to combine.';
    A.qty -= costA; B.qty -= costB; if (A.qty <= 0) this.slots[a] = null; if (B.qty <= 0) this.slots[b] = null;
    const left = this.add(r.out, r.qty);
    if (left > 0) { G.world.dropItem(r.out, left); }
    G.audio.ui('select'); G.weapons.validate(); G.save.stats.crafted = (G.save.stats.crafted || 0) + 1;
    G.game.achieve('crafter');
    return `Created ${ITEMS[r.out].name}${r.qty > 1 ? ' x' + r.qty : ''}.`;
  }
  // item box
  toBox(i) { const s = this.slots[i]; if (!s) return; if (ITEMS[s.id].type === 'key' && false) return; const box = G.save.box; const ex = box.find(b => b.id === s.id && b.qty < 999); if (ex && ITEMS[s.id].stack) ex.qty += s.qty; else box.push({ ...s }); this.slots[i] = null; G.weapons.validate(); }
  fromBox(j) { const b = G.save.box[j]; if (!b) return false; const left = this.add(b.id, b.qty); if (left === b.qty) return false; if (left > 0) b.qty = left; else G.save.box.splice(j, 1); return true; }
}
