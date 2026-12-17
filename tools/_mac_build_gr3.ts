// Test build script (GR III 2.10 test firmwares, also used on the user's Mac):
//   npx vite-node tools/_mac_build_gr3.ts OFFICIAL.bin OUT.bin [diag|aft|use]
import { readFileSync, writeFileSync } from 'node:fs';
import { Engine, gr3BuildManifests } from '../core/src/app/engine';
import { LANGS } from '../core/src/fw/names';
import { GR3X_FILM_IDS } from '../core/src/fw/gr3x/look-resources';
const [fw, out, diag] = process.argv.slice(2);
const raw = new Uint8Array(readFileSync(fw));
const eng: any = await Engine.open(raw);
const pack = JSON.parse(readFileSync('community/recipes/bw-films-ilford-kodak-gr3.grfrecipes', 'utf8'));
const reqs = pack.recipes.map((r: any, i: number) => {
  const p = eng.convertPreset('cube', r.preset.text);
  return { slot: GR3X_FILM_IDS[i], preset: { matrixQ13: p.matrixQ13, curves: p.curves, ...(p.postQ9 ? { postQ9: p.postQ9 } : {}) }, names: Object.fromEntries(LANGS.map((l) => [l, r.names.en])) };
});
const codes = Object.fromEntries(pack.recipes.map((r: any, i: number) => [GR3X_FILM_IDS[i], r.code]));
const opts = { filmCount: reqs.length, filmMode: { codes }, wbButton: true, macroButton: true, holdButtons: true, dateStamp: true, afReset: true, afPoint: true, memoryU: true, rollLock: true, playLast: true, grain: true, noMovie: true, dimLightAf: true, ...(diag === 'diag' ? { sleepDiag: true } : {}), ...(diag === 'aft' ? { afTime: true } : {}), ...(diag === 'use' ? { rearDialOff: true } : {}) };
const b = await eng.buildFirmware(reqs, [{ ratio: '65:24', name: 'XPan' }], [], opts);
writeFileSync(out, b.file);
writeFileSync(out + '.manifest.json', JSON.stringify(gr3BuildManifests.get(b.sha256) ?? b.manifest ?? {}));
console.log('checks', Object.values(b.checks).every((v) => v === true), 'sha256', b.sha256);
