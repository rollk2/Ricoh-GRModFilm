// SPDX-License-Identifier: GPL-2.0-only
/**
 * GR III 2.10 / IIIx 1.60, T-AFT2 (test builds only, `afTime`): the autofocus's real duration, printed by the date imprint.
 *
 * T-AFT1 (2026-11-21, hook on CafProcess's dispatcher exit 0x5340a354) showed the dispatcher runs all the time: it cannot time a
 * focus. The research of 2026-12-17 (docs/film-mode-notes.md, « Recherche AF ») found two pairs of moments instead:
 *  - the camera state's bytes, written by their setters only when they change (r0 = the setter's object, [r0 + 4] the state,
 *    r2 the new value): + 0x4f8 (0x5355571c; « AF running » in all likelihood) and + 0x4f9 (0x53555874; « in focus »: its rise is
 *    what CaptureReadyModel answers with the InFocus.wav beep, message 0x16d);
 *  - Ricoh's own debug timer's two points in CafProcess: CAF_SEARCH_START (0x533f730c) and RESULT_FOCUS (0x5340a5a0, r1 = 0 or 2).
 * Four hooks at those functions' entries:
 *  - + 0x4f8 rises: its time is kept (halfword 0x55804388, milliseconds mod 65536, never 0);
 *  - + 0x4f9 rises: note tag 1, the time since + 0x4f8 rose (half-press to « in focus »: the beep);
 *  - + 0x4f8 falls: note tag 4, the time since it rose (how long it stayed up);
 *  - CAF_SEARCH_START: its time is kept (halfword 0x5580438a);
 *  - RESULT_FOCUS: note tag 2 (r1 = 0) or 3 (otherwise), the time since the search started.
 * A note is two bytes of the key ring (dial-probe.ts, printed by the date imprint, oldest first, two digits a byte): tag × 10 +
 * seconds, then 100 + hundredths (so that 00 prints); durations in hundredths of a second, capped at 9.99 s. « 12 34 » = tag 1,
 * 2.34 s. Nothing is noted while the start was never seen.
 * The two halfwords are the film probe's and the sleep button's word, both excluded from this build (adj.ts).
 * Every register and the flags the functions see are kept; each hook then runs the function's first instruction and goes on.
 */
import { branchWord } from '../aspect/arm';
import { FirmwareError } from '../types';
import type { Gr3xSite } from './round10';
import { GR3X_GET_OTM } from './hold';
import { gr3xRingNote } from './play-probe';

const lo = (v: number) => v & 0xffff, hi = (v: number) => v >>> 16;
export const GR3X_AFT_BUSY_SET = 0x5355571c, GR3X_AFT_FOCUS_SET = 0x53555874, GR3X_AFT_SEARCH = 0x533f730c, GR3X_AFT_RESULT = 0x5340a5a0;
export const GR3X_AFT_BUSY_STAMP = 0x55804388, GR3X_AFT_SEARCH_STAMP = 0x5580438a;
const MOV_IP_SP = 0xe1a0c00d, ADD_R3_R0_16000 = 0xe2803a16;

export interface Gr3xAfTimeProgram {
  code(source: string): number;
  patch(address: number, expected: number, replacement: number, reason: string): void;
  u32(address: number): number;
  sites: readonly Gr3xSite[];
}

export function installGr3xAfTime(p: Gr3xAfTimeProgram) {
  const fail = (m: string): never => { throw new FirmwareError('unexpected-layout', `IIIx AF timing: ${m}`); };
  const entries: [number, number][] = [[GR3X_AFT_BUSY_SET, MOV_IP_SP], [GR3X_AFT_FOCUS_SET, MOV_IP_SP], [GR3X_AFT_SEARCH, ADD_R3_R0_16000], [GR3X_AFT_RESULT, MOV_IP_SP]];
  for (const [at, w] of entries) {
    if (p.u32(at) !== w) fail(`${at.toString(16)} does not start as expected`);
    if (p.sites.some(s => s.address === at)) fail(`${at.toString(16)} is already patched`);
  }
  // The setters read the state's old value from [[r0 + 4] + offset] before comparing it with r2.
  if (p.u32(GR3X_AFT_BUSY_SET + 0x18) !== 0xe5d304f8 || p.u32(GR3X_AFT_FOCUS_SET + 0x18) !== 0xe5d304f9) fail('the state setters are not as expected');
  const now = `sub sp,sp,#8;mov r0,sp;bl #${GR3X_GET_OTM};ldr r0,[sp,#4];add sp,sp,#8;`;
  // stamp(r0 = halfword): the time in milliseconds, mod 65536, never 0. Every register kept.
  const stamp = p.code(`push {r0,r1,r2,r3,r4,lr}
    mov r4,r0
    ${now}
    movs r0,r0,lsl #16
    moveq r0,#0x10000
    mov r0,r0,lsr #16
    strh r0,[r4]
    pop {r0,r1,r2,r3,r4,pc}`);
  // note(r0 = halfword, r1 = tag): two ring bytes, tag × 10 + seconds and 100 + hundredths, of the time since the halfword's stamp.
  const note = p.code(`push {r0,r1,r2,r3,r4,r5,r6,lr}
    mov r4,r0
    mov r5,r1
    ${now}
    ldrh r1,[r4]
    cmp r1,#0
    beq out
    sub r0,r0,r1
    mov r0,r0,lsl #16
    mov r0,r0,lsr #16
    movw r1,#0xcccd
    mul r0,r0,r1
    mov r0,r0,lsr #19
    movw r1,#999
    cmp r0,r1
    movhi r0,r1
    mov r1,#41
    mul r1,r0,r1
    mov r1,r1,lsr #12
    mov r2,#100
    mul r2,r1,r2
    sub r0,r0,r2
    add r5,r5,r5,lsl #2
    add r1,r1,r5,lsl #1
    ${gr3xRingNote}
    add r1,r0,#100
    ${gr3xRingNote}
    out:
    pop {r0,r1,r2,r3,r4,r5,r6,pc}`);
  const A = `movw r0,#${lo(GR3X_AFT_BUSY_STAMP)};movt r0,#${hi(GR3X_AFT_BUSY_STAMP)};`;
  const S = `movw r0,#${lo(GR3X_AFT_SEARCH_STAMP)};movt r0,#${hi(GR3X_AFT_SEARCH_STAMP)};`;
  const busy = p.code(`push {r0,r1,r3,lr}
    ldr r3,[r0,#4]
    ldrb r3,[r3,#0x4f8]
    ${A}
    cmp r3,#0
    bne was
    cmp r2,#0
    blne #${stamp}
    b done
    was:
    cmp r2,#0
    moveq r1,#4
    bleq #${note}
    done:
    pop {r0,r1,r3,lr}
    mov ip,sp
    b #${GR3X_AFT_BUSY_SET + 4}`);
  const focus = p.code(`push {r0,r1,r3,lr}
    ldr r3,[r0,#4]
    ldrb r3,[r3,#0x4f9]
    ${A}
    cmp r3,#0
    bne done
    cmp r2,#0
    movne r1,#1
    blne #${note}
    done:
    pop {r0,r1,r3,lr}
    mov ip,sp
    b #${GR3X_AFT_FOCUS_SET + 4}`);
  const search = p.code(`push {r0,lr}
    ${S}
    bl #${stamp}
    pop {r0,lr}
    add r3,r0,#0x16000
    b #${GR3X_AFT_SEARCH + 4}`);
  const result = p.code(`push {r0,r1,r2,lr}
    cmp r1,#0
    moveq r1,#2
    movne r1,#3
    ${S}
    bl #${note}
    pop {r0,r1,r2,lr}
    mov ip,sp
    b #${GR3X_AFT_RESULT + 4}`);
  p.patch(GR3X_AFT_BUSY_SET, MOV_IP_SP, branchWord(GR3X_AFT_BUSY_SET, busy), 'AF timing: « AF running » rises (kept) and falls (noted)');
  p.patch(GR3X_AFT_FOCUS_SET, MOV_IP_SP, branchWord(GR3X_AFT_FOCUS_SET, focus), 'AF timing: « in focus » rises (noted)');
  p.patch(GR3X_AFT_SEARCH, ADD_R3_R0_16000, branchWord(GR3X_AFT_SEARCH, search), 'AF timing: CAF_SEARCH_START (kept)');
  p.patch(GR3X_AFT_RESULT, MOV_IP_SP, branchWord(GR3X_AFT_RESULT, result), 'AF timing: RESULT_FOCUS (noted)');
  return { aftStamp: stamp, aftNote: note, aftBusy: busy, aftFocus: focus, aftSearch: search, aftResult: result };
}
