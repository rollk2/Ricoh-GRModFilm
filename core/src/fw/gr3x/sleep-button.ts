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

/** The power model's timer handler (0x5322aaf4): its call of « sleep possible » (0x5322a38c: Sleep Mode not Off and the
 * camera's state). Asleep and that answer 0, the handler wakes the camera (0x5322ad04: 0x5322a970(model, 0x19c)). */
export const GR3X_SLEEP_TIMER_CALL = 0x5322ab80, GR3X_SLEEP_POSSIBLE = 0x5322a38c;
/** RAM: the kind of the last key pressed (the event's kind: each key has its own), the byte before the state. */
export const GR3X_SLEEP_KEY = GR3X_SLEEP_FLAG - 1;
/**
 * T-SLP3 (2026-12-13) slept at the key's release as read in the code; its journal on the camera (« 80 83 82 84 ») showed r3
 * not 0 at the press and two press events for one press. T-SLP4 (2026-12-14) slept at the function's r3 = 0: on the camera
 * the screen was black at power-on, after each picture and back in the viewfinder (journal « 82 82 82 82 82 82 80 »): the
 * camera calls the buttons' functions with r3 = 0 by itself (a reset of what acts while a key is held: at start-up, after a
 * picture, on entering the viewfinder), not only at a release.
 * T-SLP5: the function never sleeps. At the press (r3 not 0) it **arms** the sleep; the sleep comes at the **release event of
 * the same key** (the event's kind: each key has its own), seen by the activity test of the power model's event handler,
 * which runs before every other model. The calls with r3 = 0 do nothing. The state GR3X_SLEEP_FLAG (and the kind of the last
 * key pressed, GR3X_SLEEP_KEY):
 *   4  armed (the key's press ran the function): that key's release puts the camera to sleep (no activity, the state 3), or,
 *      refused by the camera's conditions, the state 0; that key's second press event keeps 4; another key's press or
 *      release makes 0;
 *   3  asleep by the key: while the camera is asleep, a release or a held repeat is no activity (the same key's other events);
 *      a press wakes it as the camera does;
 *   1  a press woke the camera (its kind kept): that key's second press keeps 1 and its function does not arm; its release
 *      makes 2;
 *   2  the waking key went up: its second release keeps 2;
 *   5  that key's release went by, not armed (T-SLP7, Fn kept back by the Hold filter with `fnDial`: the camera ran its
 *      function only after both release events, so it took two presses): the function then sleeps at once;
 *   0  otherwise.
 * The side key's short press (GetEventSwitchWlan, phase 2) sleeps at once (`enter`, the state 3).
 * T-SLP6 (2026-12-14, T-SLP5 on the camera: asleep, then lit again a moment later with no key, journal « 86 86 80 85 »):
 * with Sleep Mode Off the power model's timer finds the sleep not possible and wakes the camera. Asleep by the key (state
 * 3), its « sleep possible » answers 1: the camera stays asleep until a key, and the timer goes on (the auto power off). `diag`: the key ring notes
 * 80 asleep, 82 not (the camera's conditions), 83 a press that wakes the camera, 84 the waking key's release, 85 an event of
 * the key kept from waking it, 86 armed.
 */
export function installGr3xSleepButton(p: Gr3xSleepProgram, diag = false) {
  if (p.sites.some(s => s.address === GR3X_SLEEP_ACTIVITY_CALL)) fail('the activity test is already patched');
  if (p.u32(GR3X_SLEEP_ACTIVITY_CALL) !== blWord(GR3X_SLEEP_ACTIVITY_CALL, GR3X_ACTIVITY)) fail('the activity test is not as expected');
  // The model's code as the camera has it: the entry, its flag, the conditions' first calls.
  if (p.u32(ENTER) !== 0xe1a0c00d || p.u32(ENTER + 0x18) !== 0xe5c02040) fail('the sleep entry is not as expected');
  if (p.u32(0x5322a3f0 + 0x28) !== blWord(0x5322a418, QUEUE_READY) || p.u32(0x5322a38c + 0x30) !== blWord(0x5322a3bc, LOCKED)) fail('the sleep conditions are not as expected');
  if (p.sites.some(s => s.address === GR3X_SLEEP_TIMER_CALL) || p.u32(GR3X_SLEEP_TIMER_CALL) !== blWord(GR3X_SLEEP_TIMER_CALL, GR3X_SLEEP_POSSIBLE)) fail('the timer\'s call is not as expected');
  const ram = (r: string, label: string) => `cmp ${r},#0x40000000;blo ${label};cmp ${r},#0xc0000000;bhs ${label};tst ${r},#3;bne ${label};`;
  const note = (n: number) => diag ? `push {r1,ip};mov r1,#${n};${gr3xRingNote}pop {r1,ip};` : '';
  const F = `movw ip,#${lo(GR3X_SLEEP_FLAG)};movt ip,#${hi(GR3X_SLEEP_FLAG)};`;
  // The sleep now (every register kept): the camera's conditions, then the state 3 and 0x5322a89c(model).
  const enter = p.code(`push {r0,r1,r2,r3,r4,r5,r6,ip,lr};
    bl #${APP};mov r5,r0;bl #${SHUTDOWN_MODEL};${ram('r0', 'refused')}mov r4,r0;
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
  // The function at the press (every register kept): armed, unless this press woke the camera (state 1; state 2 when Fn is
  // kept back by the Hold filter, `fnDial`: its function runs after its release events). State 5 (the key's release events
  // already went by, Fn kept back): the sleep at once.
  const arm = p.code(`push {r0,ip,lr};${F}ldrb r0,[ip];cmp r0,#1;beq skip;cmp r0,#2;beq skip;cmp r0,#5;beq now;
    mov r0,#4;strb r0,[ip];${note(86)}b skip;
    now:bl #${enter};
    skip:pop {r0,ip,pc};`);
  // The activity test (r0 the kind, r4 the model, r7 the event): r2, r3 and ip are free here (caller-saved, the handler
  // reloads them); the kind (r0) goes on to the camera's test, or the answer is 0 (no activity).
  const activity = p.code(`sub r2,r0,#1;cmp r2,#0x2c;bhi native;
    ldr r2,[r7,#4];${ram('r2', 'native')}ldrb r3,[r2];cmp r3,#1;beq up;cmp r3,#2;bne native;
    ldr r3,[r2,#4];cmp r3,#0;bne held;
    ${F}ldrb r3,[r4,#0x40];cmp r3,#0;beq pawake;
    mov r3,#1;strb r3,[ip];strb r0,[ip,#-1];${note(83)}b native;
    pawake:ldrb r3,[ip];cmp r3,#1;beq pkeep;cmp r3,#4;bne preset;
    pkeep:ldrb r2,[ip,#-1];cmp r2,r0;beq native;
    preset:mov r3,#0;strb r3,[ip];strb r0,[ip,#-1];b native;
    held:ldrb r3,[r4,#0x40];cmp r3,#0;beq native;${F}ldrb r3,[ip];cmp r3,#3;beq kept;b native;
    up:${F}ldrb r3,[r4,#0x40];cmp r3,#0;beq uawake;ldrb r3,[ip];cmp r3,#3;beq kept;b native;
    uawake:ldrb r3,[ip];ldrb r2,[ip,#-1];cmp r2,r0;bne uzero;
    cmp r3,#4;beq tosleep;cmp r3,#1;beq waker;cmp r3,#2;beq native;
    mov r3,#5;strb r3,[ip];b native;
    uzero:mov r3,#0;strb r3,[ip];b native;
    waker:mov r3,#2;strb r3,[ip];${note(84)}b native;
    tosleep:push {r0,lr};bl #${enter};pop {r0,lr};ldrb r3,[r4,#0x40];cmp r3,#0;bne kept;${F}mov r3,#0;strb r3,[ip];b native;
    kept:${note(85)}mov r0,#0;bx lr;
    native:b #${GR3X_ACTIVITY};`);
  // The timer's « sleep possible » (r4 the model): asleep by the key, 1. r2 and ip are free (caller-saved).
  const possible = p.code(`push {lr};bl #${GR3X_SLEEP_POSSIBLE};pop {lr};cmp r0,#0;bxne lr;
    ldrb r2,[r4,#0x40];cmp r2,#0;bxeq lr;${F}ldrb r2,[ip];cmp r2,#3;moveq r0,#1;bx lr;`);
  p.patch(GR3X_SLEEP_TIMER_CALL, blWord(GR3X_SLEEP_TIMER_CALL, GR3X_SLEEP_POSSIBLE), blWord(GR3X_SLEEP_TIMER_CALL, possible),
    'sleep button: asleep by the key, the timer keeps it asleep (Sleep Mode Off too)');
  p.patch(GR3X_SLEEP_ACTIVITY_CALL, blWord(GR3X_SLEEP_ACTIVITY_CALL, GR3X_ACTIVITY), blWord(GR3X_SLEEP_ACTIVITY_CALL, activity),
    'sleep button: the sleep at the release of the key that armed it');
  return { sleepEnter: enter, sleepArm: arm, sleepActivity: activity, sleepPossible: possible };
}
