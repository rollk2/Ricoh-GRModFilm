// SPDX-License-Identifier: GPL-2.0-only
/**
 * GR III 2.10 / IIIx 1.60, `sleepButton` (T-SLP1, 2026-11-26): « Sleep Mode » as a button function (47), the camera's own
 * sleep at once (docs/film-mode-notes.md, « GR III : mode veille »).
 *
 * The camera has a sleep (Setup, Sleep Mode: Off, 1 .. 30 min) run by AppShutDownModel (0x5320afbc(0x5320ad88())): when the
 * delay is over, its timer handler (0x5322aaf4) calls 0x5322a89c(model): + 0x40 = 1 (asleep), the screen off (0x5322a850),
 * event 0x19a posted. Its event handler (0x5322ae44, called by the events' dispatcher 0x5316d5dc before the models that run
 * the buttons' functions) counts the events 1 .. 0x2d as activity (0x5323becc): asleep, any of them wakes the camera
 * (0x5322a970: the screen on, + 0x40 = 0). That is any key, as the camera does it.
 *
 *  - The function (`enter`, every register kept): the model's own conditions for falling asleep (0x5322a3f0: the event
 *    queue, sleep allowed + 9, the shooting and recording states), without the delay's setting (the key works with Sleep
 *    Mode Off too), then 0x5322a89c(model); already asleep, nothing. It runs at the key's release (see T-SLP3 below).
 *  - T-SLP1 to T-FUS-GR3 slept at the press and swallowed the release: on the camera (2026-12-13) a key then lit the
 *    screen only while held. Replaced by T-SLP3 (below).
 */
import { FirmwareError } from '../types';
import type { Gr3xSite } from './round10';
import { gr3xRingNote } from './play-probe';

const lo = (v: number) => v & 0xffff, hi = (v: number) => v >>> 16;
const blWord = (at: number, to: number) => (0xeb000000 | (((to - at - 8) >> 2) & 0xffffff)) >>> 0;
const fail = (what: string): never => { throw new FirmwareError('unexpected-layout', `IIIx sleep button: ${what}`); };

/** The function's number (Snap DOF / Rewind Film are 46). */
export const GR3X_SLEEP_FUNCTION = 47;
/** Its text: the Setup line « Sleep Mode »'s title (its draw 0x53198a88, 21 languages). */
export const GR3X_SLEEP_TEXT = 0x24d;
/** Its icon without the film mode's icons: the camera's « External Display Settings » function's (31). With them, a crescent
 * moon drawn after them (film-mode-icons.ts, `sleepModeIcon`: the film icons' base + 4). */
export const GR3X_SLEEP_ICON = 0x16e;
/** RAM: the last byte of round 10's zero-filled word 0x55804388 (the End Screen's reserved word), used by two test builds
 * only (`afTime`, `filmProbe`: never with this). Up to 2026-11-26 (T-SLP1) it was 0x558043b6, the format rewind's flag
 * (film-format.ts) too: a sleep could have been taken for a format and rewound the rolls. */
export const GR3X_SLEEP_FLAG = 0x5580438b;

const APP = 0x5320ad88, SHUTDOWN_MODEL = 0x5320afbc, ENTER = 0x5322a89c;
/** In the event handler: `bl 0x5323becc` (r0 the event's kind, r7 the event, r4 the model). */
export const GR3X_SLEEP_ACTIVITY_CALL = 0x5322aed4, GR3X_ACTIVITY = 0x5323becc;
/** The conditions of 0x5322a3f0 / 0x5322a38c (the model r4, the app r5, 0x5320b19c(app) r6). */
const QUEUE = 0x5320aefc, QUEUE_READY = 0x53228a90, CAPTURE_MODEL = 0x5320b19c, LOCK_MODEL = 0x5320b13c, LOCKED = 0x53233874;
const LIVE = 0x53525d5c, LIVE_STATE = 0x53548638, LIVE_BUSY = 0x53548f50, BUSY_MODEL = 0x5320b1fc, BUSY = 0x5323c1f0;
const STATES = [0x532372f0, 0x53236f30, 0x532374e0] as const;

export interface Gr3xSleepProgram {
  code(source: string): number;
  patch(address: number, expected: number, replacement: number, reason: string): void;
  u32(address: number): number;
  sites: readonly Gr3xSite[];
}

/**
 * T-SLP3 (2026-12-13) slept at the key's release as read in the code (r3 not 0) and swallowed no event. Its journal on the
 * camera (2026-12-14, « 80 83 82 84 » after one press of Fn) showed: the function ran at the **press** (r3 not 0 is the
 * press, r3 = 0 the release), and one press of a key brings **two** press events: the camera fell asleep at the first, the
 * second woke it at once (a screen off and on again).
 * T-SLP4: the function runs at the key's release (r3 = 0, film-roll.ts). The state GR3X_SLEEP_FLAG, kept by the activity
 * test (the power model's event handler, before every other model):
 *   3  asleep by this key: while the camera is asleep, a release or a held repeat is no activity (the same key's other
 *      events: it stays asleep); a press wakes it as the camera does, and the state is 1;
 *   1  a press woke the camera: a further press (the same key's second event) keeps 1, a release makes 2;
 *   2  the waking key went up: `enter` does nothing (that key's function does not put the camera back to sleep), a release
 *      keeps 2, a press (a new key) makes 0;
 *   0  otherwise.
 * `enter` sleeps with the state 3. `diag`: the key ring notes 80 asleep, 81 not (the waking key), 82 not (the camera's
 * conditions), 83 a press that wakes the camera, 84 the waking key's release, 85 an event of the key kept from waking it.
 */
export function installGr3xSleepButton(p: Gr3xSleepProgram, diag = false) {
  if (p.sites.some(s => s.address === GR3X_SLEEP_ACTIVITY_CALL)) fail('the activity test is already patched');
  if (p.u32(GR3X_SLEEP_ACTIVITY_CALL) !== blWord(GR3X_SLEEP_ACTIVITY_CALL, GR3X_ACTIVITY)) fail('the activity test is not as expected');
  // The model's code as the camera has it: the entry, its flag, the conditions' first calls.
  if (p.u32(ENTER) !== 0xe1a0c00d || p.u32(ENTER + 0x18) !== 0xe5c02040) fail('the sleep entry is not as expected');
  if (p.u32(0x5322a3f0 + 0x28) !== blWord(0x5322a418, QUEUE_READY) || p.u32(0x5322a38c + 0x30) !== blWord(0x5322a3bc, LOCKED)) fail('the sleep conditions are not as expected');
  const ram = (r: string, label: string) => `cmp ${r},#0x40000000;blo ${label};cmp ${r},#0xc0000000;bhs ${label};tst ${r},#3;bne ${label};`;
  const note = (n: number) => diag ? `push {r1,ip};mov r1,#${n};${gr3xRingNote}pop {r1,ip};` : '';
  const F = `movw ip,#${lo(GR3X_SLEEP_FLAG)};movt ip,#${hi(GR3X_SLEEP_FLAG)};`;
  const enter = p.code(`push {r0,r1,r2,r3,r4,r5,r6,ip,lr};
    ${F}ldrb r0,[ip];cmp r0,#2;bne fresh;${note(81)}b done;
    fresh:bl #${APP};mov r5,r0;bl #${SHUTDOWN_MODEL};${ram('r0', 'refused')}mov r4,r0;
    ldrb r0,[r4,#0x40];cmp r0,#0;bne done;ldrb r0,[r4,#9];cmp r0,#0;beq refused;
    mov r0,r5;bl #${CAPTURE_MODEL};mov r6,r0;
    mov r0,r5;bl #${QUEUE};bl #${QUEUE_READY};cmp r0,#0;beq refused;
    mov r0,r5;bl #${LOCK_MODEL};mov r1,#2;bl #${LOCKED};cmp r0,#0;bne refused;
    bl #${LIVE};ldr r0,[r0];bl #${LIVE_STATE};sub r0,r0,#2;cmp r0,#1;bls refused;
    mov r0,r5;bl #${BUSY_MODEL};bl #${BUSY};cmp r0,#0;bne refused;
    ${STATES.map(s => `mov r0,r6;bl #${s};cmp r0,#0;bne refused;`).join('')}
    bl #${LIVE};ldr r0,[r0];bl #${LIVE_BUSY};cmp r0,#0;bne refused;
    ${F}mov r0,#3;strb r0,[ip];${note(80)}
    mov r0,r4;bl #${ENTER};b done;
    refused:${note(82)}
    done:pop {r0,r1,r2,r3,r4,r5,r6,ip,pc};`);
  // The activity test (r0 the kind, r4 the model, r7 the event): r2, r3 and ip are free here (caller-saved, the handler
  // reloads them); the kind (r0) goes on to the camera's test, or the answer is 0 (no activity).
  const activity = p.code(`sub r2,r0,#1;cmp r2,#0x2c;bhi native;
    ldr r2,[r7,#4];${ram('r2', 'native')}ldrb r3,[r2];cmp r3,#1;beq up;cmp r3,#2;bne native;
    ldr r3,[r2,#4];cmp r3,#0;bne held;
    ldrb r3,[r4,#0x40];cmp r3,#0;beq awake;${F}mov r3,#1;strb r3,[ip];${note(83)}b native;
    awake:${F}ldrb r3,[ip];cmp r3,#1;movne r3,#0;strb r3,[ip];b native;
    held:ldrb r3,[r4,#0x40];cmp r3,#0;beq native;${F}ldrb r3,[ip];cmp r3,#3;bne native;b kept;
    up:ldrb r3,[r4,#0x40];cmp r3,#0;beq upawake;${F}ldrb r3,[ip];cmp r3,#3;beq kept;
    upawake:${F}ldrb r3,[ip];cmp r3,#1;beq waker;cmp r3,#2;movne r3,#0;strb r3,[ip];b native;
    waker:mov r3,#2;strb r3,[ip];${note(84)}b native;
    kept:${note(85)}mov r0,#0;bx lr;
    native:b #${GR3X_ACTIVITY};`);
  p.patch(GR3X_SLEEP_ACTIVITY_CALL, blWord(GR3X_SLEEP_ACTIVITY_CALL, GR3X_ACTIVITY), blWord(GR3X_SLEEP_ACTIVITY_CALL, activity),
    'sleep button: the key that put the camera to sleep or woke it does not undo it');
  return { sleepEnter: enter, sleepActivity: activity };
}
