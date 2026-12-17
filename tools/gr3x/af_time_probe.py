#!/usr/bin/env python3
"""GR III 2.10 / IIIx 1.60, T-AFT2 `afTime` (core/src/fw/gr3x/af-time.ts), in the emulator.

  python3 af_time_probe.py --official OFFICIAL.rtos --built BUILT.rtos

Runs the built file's four hooks from the hooked functions' entries to their second instruction, with a fake state object and a fake
clock (tk_get_otm answers the time given):
  - the official entries are as expected and the built file branches away from each of them;
  - « AF running » (+0x4f8, setter 0x5355571c) rising keeps the time (halfword 0x55804388, never 0); « in focus » (+0x4f9, setter
    0x53555874) rising notes tag 1, « AF running » falling notes tag 4; CAF_SEARCH_START (0x533f730c) keeps the time (halfword
    0x5580438a), RESULT_FOCUS (0x5340a5a0) notes tag 2 (r1 = 0) or 3;
  - a note is two ring bytes (0x558043a8, index at +7): tag * 10 + seconds, 100 + hundredths, capped at 9.99 s; nothing without a start;
  - registers r0 to r11, sp and lr kept, ip = sp (the replaced `mov ip, sp`) or r3 = r0 + 0x16000 (the replaced `add`).
"""
import argparse, struct
from unicorn import *
from unicorn.arm_const import *

B = 0x53000000
BUSY, FOCUS, SEARCH, RESULT, OTM = 0x5355571c, 0x53555874, 0x533f730c, 0x5340a5a0, 0x53050b7c
RING, A, S = 0x558043a8, 0x55804388, 0x5580438a
OBJ, STATE, STACK = 0x70100000, 0x70200000, 0x70080000
REGS = [UC_ARM_REG_R0 + i for i in range(13)]


class Cam:
    def __init__(self, rtos):
        d = open(rtos, 'rb').read(); self.d = d
        u = self.u = Uc(UC_ARCH_ARM, UC_MODE_ARM)
        u.mem_map(B, (len(d) + 0xfff) & ~0xfff); u.mem_write(B, d)
        u.mem_map(0x55000000, 0x1000000); u.mem_map(0x70000000, 0x400000)
        u.mem_write(OBJ + 4, struct.pack('<I', STATE))
        self.now = 0; self.stop = 0

        def code(uc, a, s, _):
            if a == OTM:
                r0 = uc.reg_read(UC_ARM_REG_R0); uc.mem_write(r0, struct.pack('<II', 0, self.now & 0xffffffff))
                uc.reg_write(UC_ARM_REG_R0, 0); uc.reg_write(UC_ARM_REG_PC, uc.reg_read(UC_ARM_REG_LR))
            elif a == self.stop:
                uc.emu_stop()
        u.hook_add(UC_HOOK_CODE, code)

    def run(self, entry, now, old=0, new=0, r1=0x1111, offset=0x4f8):
        u = self.u; self.now = now; self.stop = entry + 4
        u.mem_write(STATE + 0x4f8, bytes([old if offset == 0x4f8 else 0x77]))
        u.mem_write(STATE + 0x4f9, bytes([old if offset == 0x4f9 else 0x77]))
        vals = [OBJ, r1, new, 0x3333, 0x4444, 0x5555, 0x6666, 0x7777, 0x8888, 0x9999, 0xaaaa, 0xbbbb, 0xcccc]
        for r, v in zip(REGS, vals): u.reg_write(r, v)
        u.reg_write(UC_ARM_REG_SP, STACK); u.reg_write(UC_ARM_REG_LR, 0xdddd)
        u.emu_start(entry, self.stop, count=5000)
        for i, (r, v) in enumerate(zip(REGS, vals)):
            got = u.reg_read(r)
            if i == 12: assert got == (STACK if entry != SEARCH else 0xcccc), ('ip', hex(got))
            elif i == 3 and entry == SEARCH: assert got == OBJ + 0x16000, ('r3', hex(got))
            else: assert got == v, ('register', i, hex(got), hex(v))
        assert u.reg_read(UC_ARM_REG_SP) == STACK and u.reg_read(UC_ARM_REG_LR) == 0xdddd
        return self.ring()

    def ring(self): return list(self.u.mem_read(RING, 8))
    def half(self, at): return struct.unpack('<H', bytes(self.u.mem_read(at, 2)))[0]
    def clear(self): self.u.mem_write(RING, bytes(8))


def expect(tag, ms):
    cs = min((ms & 0xffff) // 10, 999)
    return [tag * 10 + cs // 100, 100 + cs % 100]


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--official', required=True); ap.add_argument('--built', required=True); a = ap.parse_args()
    o = open(a.official, 'rb').read(); n = 0
    want = {BUSY: 0xe1a0c00d, FOCUS: 0xe1a0c00d, SEARCH: 0xe2803a16, RESULT: 0xe1a0c00d}
    c = Cam(a.built)
    for at, w in want.items():
        assert struct.unpack_from('<I', o, at - B)[0] == w
        assert struct.unpack_from('<I', c.d, at - B)[0] >> 24 == 0xea; n += 1
    # nothing seen yet: a rise of « in focus » and a result note nothing
    assert c.run(FOCUS, 5000, 0, 1, offset=0x4f9) == [0] * 8; n += 1
    assert c.run(RESULT, 5000, r1=0) == [0] * 8; n += 1
    # « AF running » rises at 1000: kept, nothing noted; unchanged values note nothing
    assert c.run(BUSY, 1000, 0, 1) == [0] * 8 and c.half(A) == 1000; n += 1
    assert c.run(BUSY, 1100, 1, 1) == [0] * 8 and c.half(A) == 1000; n += 1
    assert c.run(BUSY, 1100, 0, 0) == [0] * 8 and c.half(A) == 1000; n += 1
    # « in focus » rises 1234 ms later: tag 1, 1.23 s -> 11, 123
    assert c.run(FOCUS, 2234, 0, 1, offset=0x4f9)[:3] == expect(1, 1234) + [0] and c.ring()[7] == 2; n += 1
    assert expect(1, 1234) == [11, 123]
    # « in focus » unchanged or falling: nothing
    assert c.run(FOCUS, 2300, 1, 1, offset=0x4f9)[7] == 2 and c.run(FOCUS, 2300, 1, 0, offset=0x4f9)[7] == 2; n += 1
    # « AF running » falls 2 s after rising: tag 4 -> 42, 100
    assert c.run(BUSY, 3000, 1, 0)[2:4] == [42, 100] and c.ring()[7] == 4; n += 1
    # search at 5000, results 567 ms later: r1 = 0 -> tag 2, r1 = 2 -> tag 3
    c.clear(); assert c.run(SEARCH, 5000) == [0] * 8 and c.half(S) == 5000; n += 1
    assert c.run(RESULT, 5567, r1=0)[:2] == [20, 156]; n += 1
    assert c.run(RESULT, 5567, r1=2)[2:4] == [30, 156]; n += 1
    # the cap: 12 s -> 9.99 s
    c.clear(); assert c.run(RESULT, 17000, r1=0)[:2] == [29, 199]; n += 1
    # the millisecond clock wraps at 65536 between start and end
    c.clear(); c.run(SEARCH, 65530); assert c.half(S) == 65530
    assert c.run(RESULT, 65536 + 100, r1=0)[:2] == expect(2, 106) == [20, 110]; n += 1
    # a start at a multiple of 65536 is kept as 1, never 0
    c.run(SEARCH, 0x30000); assert c.half(S) == 1; n += 1
    # the ring wraps at seven bytes
    c.clear()
    for i in range(5): c.run(RESULT, 0x30000 + 50 + i, r1=0)
    assert c.ring()[7] == 3 and c.ring()[:3] == [105, 20, 105], c.ring(); n += 1
    # the division over the whole range (sampled densely near the steps)
    c.run(SEARCH, 0x40000 + 7)
    samples = sorted(set(list(range(0, 1200, 7)) + [k * 1000 + d for k in range(11) for d in (-1, 0, 9, 10)] + list(range(9980, 10020)) + [65535, 40000, 32767]))
    for ms in samples:
        if ms < 0: continue
        c.clear(); r = c.run(RESULT, 0x40000 + 7 + ms, r1=0)
        assert r[:2] == expect(2, ms), (ms, r[:2], expect(2, ms))
    n += 1
    print('ok', n, 'checks,', len(samples), 'durations')


main()
