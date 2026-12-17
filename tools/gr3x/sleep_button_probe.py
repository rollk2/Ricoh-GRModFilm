#!/usr/bin/env python3
"""GR III 2.10 / IIIx 1.60, `sleepButton` (core/src/fw/gr3x/sleep-button.ts, T-SLP5), in the emulator.

  python3 -I sleep_button_probe.py --built BUILT.rtos

  - GetEventCustomize's patched entry (0x5329bcc8; Fn, ISO, Drive, WB, Macro) with the function 47: at the press (r3 not 0)
    no sleep, the state 4 (armed), or nothing when the press woke the camera (state 1); r3 = 0 (the release, and the
    camera's own resets: T-SLP4 on the camera) nothing at all; the function runs as Off (r2 = 0), every other register
    kept; GetEventSwitchWlan's switch (0x5329a0a0; the side key): the short press (phase r4 = 2) sleeps at once (state 3),
    another phase not;
  - the sleep (`enter`, from the release or the side key): the model's sleep entry 0x5322a89c with the model, once; each of
    the model's conditions alone refuses it; the format rewind's flag 0x558043b6 untouched;
  - the activity test (0x5322aed4, r0 the kind, r4 the model, r7 the event) for every state, asleep or not, the same key or
    another: the answer and the new state as sleep-button.ts says; r4 .. r11 and sp kept;
  - whole sequences as on the camera (each press and release twice; the power model's test first, then the function):
    Fn sleeps at its release and stays asleep; the camera's resets (r3 = 0) at start-up or after a picture never sleep;
    Fn wakes it and it stays awake; Menu wakes it; another key between Fn's press and release disarms; a refused sleep
    leaves it awake.
"""
import argparse, struct
from unicorn import Uc, UC_ARCH_ARM, UC_MODE_ARM, UC_HOOK_CODE
from unicorn.arm_const import *

B = 0x53000000
APP, MODEL, ENTER = 0x5320ad88, 0x5320afbc, 0x5322a89c
STUBS = {0x5320aefc: 'queue', 0x53228a90: 'queueReady', 0x5320b19c: 'capture', 0x5320b13c: 'lockModel', 0x53233874: 'locked',
         0x53525d5c: 'live', 0x53548638: 'liveState', 0x5320b1fc: 'busyModel', 0x5323c1f0: 'busy', 0x532372f0: 's1', 0x53236f30: 's2',
         0x532374e0: 's3', 0x53548f50: 'liveBusy', 0x5322a38c: 'possible'}
OK = {'queue': 0x61000000, 'queueReady': 1, 'capture': 0x61001000, 'lockModel': 0x61002000, 'locked': 0, 'live': 0x61003000,
      'liveState': 0, 'busyModel': 0x61004000, 'busy': 0, 's1': 0, 's2': 0, 's3': 0, 'liveBusy': 0, 'possible': 0}
CUSTOM, CUSTOM_NATIVE = 0x5329bcc8, 0x5329bccc
WLAN, WLAN_NEXT = 0x5329a0a0, 0x5329a0a4
ACTIVITY_CALL, ACTIVITY_RET = 0x5322aed4, 0x5322aed8
FLAG = 0x5580438b
FORMAT_FLAG = 0x558043b6   # the format rewind's flag (film-format.ts): never touched
PM, APPOBJ, EV, PAY, STACK, SENT = 0x62000000, 0x62001000, 0x62002000, 0x62003000, 0x70080000, 0x70000100


class Cam:
    def __init__(self, path):
        d = open(path, 'rb').read()
        src, base, ln = struct.unpack_from('<III', d, 0x450)
        self.u = u = Uc(UC_ARCH_ARM, UC_MODE_ARM)
        u.mem_map(B, (len(d) + 0xfff) & ~0xfff); u.mem_write(B, d)
        u.mem_map(0x55000000, 0x1000000); u.mem_write(base, d[src - B:src - B + ln])
        u.mem_map(0x61000000, 0x2000000); u.mem_map(0x70000000, 0x100000)
        self.values = dict(OK); self.calls = []

        def code(uc, a, s, _):
            ret = None
            if a == APP: ret = APPOBJ
            elif a == MODEL: ret = PM
            elif a == ENTER:
                self.calls.append(uc.reg_read(UC_ARM_REG_R0)); uc.mem_write(PM + 0x40, b'\x01'); ret = 0
            elif a in STUBS:
                name = STUBS[a]; self.calls.append(name); ret = self.values[name]
                if name == 'live': uc.mem_write(ret, struct.pack('<I', 0x61005000));
            if ret is not None:
                uc.reg_write(UC_ARM_REG_R0, ret); uc.reg_write(UC_ARM_REG_PC, uc.reg_read(UC_ARM_REG_LR))
        u.hook_add(UC_HOOK_CODE, code)

    def r(self, n): return self.u.reg_read(UC_ARM_REG_R0 + n) if n < 13 else None

    def run(self, start, stop, regs):
        u = self.u
        for k in range(13): u.reg_write(UC_ARM_REG_R0 + k, 0x1000 + k)
        for k, v in regs.items(): u.reg_write(UC_ARM_REG_R0 + k, v)
        u.reg_write(UC_ARM_REG_SP, STACK); u.reg_write(UC_ARM_REG_LR, SENT)
        u.emu_start(start, stop, count=20000)
        return {k: u.reg_read(UC_ARM_REG_R0 + k) for k in range(13)}

    def model(self, asleep=0, allowed=1):
        self.u.mem_write(PM, bytes(0x100)); self.u.mem_write(PM + 0x40, bytes([asleep])); self.u.mem_write(PM + 9, bytes([allowed]))

    def flag(self, v=None):
        if v is not None: self.u.mem_write(FLAG, bytes([v]))
        return self.u.mem_read(FLAG, 1)[0]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--built', required=True); a = ap.parse_args()
    c = Cam(a.built); n = {}
    def ok(cond, what, tag):
        assert cond, what; n[tag] = n.get(tag, 0) + 1

    def call(path, f, phase):
        c.calls.clear()
        if path == 'custom':
            regs = c.run(CUSTOM, CUSTOM_NATIVE, {0: 0x2220, 1: 0x2221, 2: f, 3: phase})
            return [x for x in c.calls if not isinstance(x, str)], regs, 2
        regs = c.run(WLAN, WLAN_NEXT, {4: phase, 6: f, 8: 0x2228, 10: 0x222a})
        return [x for x in c.calls if not isinstance(x, str)], regs, 6
    asleep = lambda: c.u.mem_read(PM + 0x40, 1)[0]
    KEY = FLAG - 1
    key = lambda v=None: (c.u.mem_write(KEY, bytes([v])) if v is not None else None) or c.u.mem_read(KEY, 1)[0]

    # The custom path: the press arms (or not, after a waking press), r3 = 0 nothing; registers kept.
    for before, after in ((0, 4), (2, 2), (3, 4), (4, 4), (1, 1), (5, 3)):
        c.model(); c.flag(before); c.u.mem_write(FORMAT_FLAG, b'\x00')
        got, regs, fr = call('custom', 47, 1)
        ok(got == ([PM] if before == 5 else []) and asleep() == (1 if before == 5 else 0) and c.flag() == after and regs[2] == 0, ('press', before, got, c.flag()), 'press arms')
        ok(all(regs[k] == v for k, v in {0: 0x2220, 1: 0x2221, 3: 1}.items()) and all(regs[k] == 0x1000 + k for k in range(4, 12)) and c.u.reg_read(UC_ARM_REG_SP) == STACK, ('registers', regs), 'registers')
        c.model(); c.flag(before); got, regs, fr = call('custom', 47, 0)
        ok(got == [] and asleep() == 0 and c.flag() == before and regs[2] == 0, ('r3 = 0', before, got), 'reset call')
    # The side key: phase 2 sleeps at once, another phase not; each condition alone refuses.
    c.model(); c.flag(0); got, regs, fr = call('wlan', 47, 2)
    ok(got == [PM] and asleep() == 1 and c.flag() == 3 and regs[6] == 0 and c.u.mem_read(FORMAT_FLAG, 1)[0] == 0, ('side key', got), 'sleep')
    c.model(); c.flag(0); got, regs, fr = call('wlan', 47, 3)
    ok(got == [] and asleep() == 0, 'side key, long', 'other phase')
    c.model(allowed=0); c.flag(0); got, regs, fr = call('wlan', 47, 2); ok(got == [], 'not allowed', 'not allowed')
    for name, bad in (('queueReady', 0), ('locked', 1), ('liveState', 2), ('liveState', 3), ('busy', 1), ('s1', 1), ('s2', 1), ('s3', 1), ('liveBusy', 1)):
        c.model(); c.flag(0); c.values = dict(OK); c.values[name] = bad
        got, regs, fr = call('wlan', 47, 2); ok(got == [], (name, bad, got), 'condition')
    c.values = dict(OK)
    for f in (0, 42, 45, 46):
        for path, ph in (('custom', 1), ('custom', 0), ('wlan', 2)):
            c.model(); c.flag(0); c.calls.clear()
            try: call(path, f, ph)
            except Exception: pass
            ok(PM not in c.calls and c.flag() == 0, (path, 'function', f), 'other function')

    # The activity test: (answer, state) for every state, asleep or not, the same key (0x1b) or another (0x1c).
    FN, MENU = 0x1b, 0x1c
    def activity(kind, state=None, sub=0, payload=PAY):
        c.u.mem_write(EV, struct.pack('<HHI', kind, 0, payload))
        if state is not None: c.u.mem_write(PAY, struct.pack('<BBHI', state, 0, 0, sub))
        regs = c.run(ACTIVITY_CALL, ACTIVITY_RET, {0: kind, 4: PM, 7: EV})
        ok(all(regs[k] == (PM if k == 4 else EV if k == 7 else 0x1000 + k) for k in range(4, 12)) and c.u.reg_read(UC_ARM_REG_SP) == STACK, ('activity registers', kind), 'activity registers')
        return regs[0], c.flag()
    for slept in (0, 1):
        for before in (0, 1, 2, 3, 4, 5):
            for k in (FN, MENU):
                same = k == FN
                c.model(asleep=slept); c.flag(before); key(FN); c.calls.clear()
                want = (1, 1) if slept else (1, before if before in (1, 4) and same else 0)
                ok(activity(k, 2, 0) == want and key() == k, ('press', slept, before, k), 'press')
                c.model(asleep=slept); c.flag(before); key(FN); c.calls.clear()
                if slept: want = (0, 3) if before == 3 else (1, before)
                elif not same: want = (1, 0)
                else: want = {4: (0, 3), 1: (1, 2), 2: (1, 2)}.get(before, (1, 5))
                ok(activity(k, 1) == want and (PM in c.calls) == (not slept and same and before == 4), ('release', slept, before, k, c.calls), 'release')
                c.model(asleep=slept); c.flag(before); key(FN)
                ok(activity(k, 2, 3) == ((0, 3) if slept and before == 3 else (1, before)), ('held', slept, before, k), 'held')
            c.model(asleep=slept); c.flag(before)
            ok(activity(0x50, 1) == (0, before) and activity(FN, 1, payload=0) == (1, before), ('not a key', before), 'not a key')
    # A refused sleep at the release: awake, the state 0.
    c.model(); c.flag(4); key(FN); c.values = dict(OK); c.values['busy'] = 1
    ok(activity(FN, 1) == (1, 0) and asleep() == 0, 'refused at the release', 'refused')
    c.values = dict(OK)

    # The timer's « sleep possible » (T-SLP6): asleep by the key (3) it answers 1, else the camera's answer; registers kept.
    TIMER_CALL = 0x5322ab80
    for slept in (0, 1):
        for before in (0, 1, 2, 3, 4):
            for native in (0, 1):
                c.model(asleep=slept); c.flag(before); c.values = dict(OK); c.values['possible'] = native
                regs = c.run(TIMER_CALL, TIMER_CALL + 4, {0: PM, 4: PM})
                want = 1 if native or (slept and before == 3) else 0
                ok(regs[0] == want and all(regs[k] == (PM if k == 4 else 0x1000 + k) for k in range(5, 12)) and c.u.reg_read(UC_ARM_REG_SP) == STACK,
                   ('timer', slept, before, native, regs[0]), 'timer')
    c.values = dict(OK)

    # Whole sequences (the camera's wake after an activity while asleep is + 0x40 = 0).
    def event(k, state, sub=0):
        act, f = activity(k, state, sub)
        if act and asleep(): c.u.mem_write(PM + 0x40, b'\x00')
    def press(k, fn=True):
        for _ in range(2):
            event(k, 2)
            if fn: call('custom', 47, 1)
    def release(k, fn=True):
        for _ in range(2):
            event(k, 1)
            if fn: call('custom', 47, 0)
    def click(k, fn=True): press(k, fn); release(k, fn)
    c.model(); c.flag(0); key(0)
    for _ in range(3): call('custom', 47, 0)
    ok(asleep() == 0, 'start-up: the camera resets the functions (r3 = 0): awake', 'sequence')
    press(FN); ok(asleep() == 0, 'Fn held: awake', 'sequence')
    release(FN); ok(asleep() == 1, 'Fn released: asleep', 'sequence')
    event(FN, 2, 3); ok(asleep() == 1, 'a held repeat: still asleep', 'sequence')
    click(FN); ok(asleep() == 0, 'Fn again: awake and it stays awake', 'sequence')
    click(0x10, False); [call('custom', 47, 0) for _ in range(6)]; ok(asleep() == 0, 'a picture, then the camera resets: awake', 'sequence')
    click(FN); ok(asleep() == 1, 'Fn: asleep', 'sequence')
    click(MENU, False); ok(asleep() == 0, 'Menu wakes it and it stays awake', 'sequence')
    press(FN); click(MENU, False); release(FN); ok(asleep() == 0, 'another key between Fn\'s press and release: no sleep', 'sequence')
    click(FN); ok(asleep() == 1, 'then Fn alone: asleep', 'sequence')
    click(0x10, False); ok(asleep() == 0, 'the shutter wakes it', 'sequence')
    # Fn kept back by the Hold filter (`fnDial`, with the rear dial off): its press and release events pass the power model's
    # test first, then the filter runs the function at the first release (press then release, straight to OnEvent).
    def kept_back_click(between, k=FN):
        event(k, 2); event(k, 2); event(k, 1)
        if between: call('custom', 47, 1); call('custom', 47, 0); event(k, 1)
        else: event(k, 1); call('custom', 47, 1); call('custom', 47, 0)
    for between in (True, False):   # the function between the two release events, or after both (T-SLP6 on the camera)
        c.model(); c.flag(0); key(0)
        kept_back_click(between); ok(asleep() == 1, ('Fn kept back: asleep at its first release', between), 'sequence')
        kept_back_click(between); ok(asleep() == 0, ('Fn kept back again: awake, it stays awake', between), 'sequence')
        kept_back_click(between); ok(asleep() == 1, ('Fn kept back: asleep again', between), 'sequence')
        click(MENU, False); kept_back_click(between); ok(asleep() == 1, ('Menu woke it, then Fn kept back: asleep', between), 'sequence')
    print('ok', sum(n.values()), n)


if __name__ == '__main__':
    main()
