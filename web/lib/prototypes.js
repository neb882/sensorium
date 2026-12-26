// Prototypes: effects the page draws and the Python renderer does not build yet (HK-02, docs/EFFECTS.md, "How to add an
// effect"). web/effects.json is written from the Python effects, so it has no entry for a prototype. A prototype's
// module says so and carries its own entry:
//
//   export const prototype = true;                        // web/prototypes.json lists the module's name
//   export default { name, prototype, title, summary, flicker, built_to, index, params: [{ name, low, high, default, does, strength, steady }], create };
//
// A parameter may also say `atNow: true` (`settledValues` of lib/profile.js). It gets no default here.
//
// `createApi` calls `prototypeEntries` on the page's modules and adds what it returns to the catalogue, so that a
// profile that names the prototype is checked and drawn like any other, and the page marks nothing as missing. When the
// Python effect is built the module drops its flag, web/prototypes.json drops its name and effects.json gains its entry.
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** The catalogue entries (the shape of web/effects.json, plus `prototype: true`) of the modules that are prototypes.
 *  Refuses a prototype whose entry is not whole, and one that has an entry in `effects` already. */
export function prototypeEntries(modules, effects = []) {
  const taken = new Set(effects.map((entry) => entry.name));
  const entries = [];
  for (const module of modules) {
    if (module.prototype !== true) continue;
    const where = `the prototype ${module.name}`;
    if (!(typeof module.name === 'string' && SLUG.test(module.name))) throw new Error('a prototype\'s name must be lower-case words joined by hyphens');
    if (taken.has(module.name)) throw new Error(`${where} is in the list of built effects (effects.json): it is ported, so take its flag off`);
    if (!Array.isArray(module.params) || module.params.some((p) => !p || typeof p.name !== 'string' || ![p.low, p.high, p.default].every(Number.isFinite))) {
      throw new Error(`${where} must list its params: {name, low, high, default, does, strength}`);
    }
    if (typeof module.create !== 'function') throw new Error(`${where} must have a create(gpu) function`);
    taken.add(module.name);
    entries.push({
      name: module.name,
      title: module.title ?? module.name,
      summary: module.summary ?? '',
      flicker: module.flicker === true,
      built_to: module.built_to ?? '',
      index: module.index ?? null,
      params: module.params.map((p) => ({ does: '', strength: false, steady: false, ...p })),
      prototype: true,
    });
  }
  return entries;
}
