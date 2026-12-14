// SPDX-License-Identifier: GPL-2.0-only
/** GR IIIx 1.60 fixed-nine ADJ/menu patch set. No general-purpose UI builder.
 * Every address below was located in the exact IIIx image, not shifted from GR IV.
 * The format checks cover IIIx's 8-byte icon descriptors and 21 native text rows.
 * Camera startup, persistent storage and the physical ISP remain hardware-unverified. */
import { assembleWords, branchWord, movWord, wordsToBytes } from '../aspect/arm';
import { drawRatioIcon } from '../aspect/icon';
import { drawSoftFocusIcon, SOFT_FOCUS_NAMES } from '../aspect/softfocus';
import { filmAdvanceIcon, filmTabIcons, fnTile, sleepModeIcon } from './film-mode-icons';
import { installGr3xAdjSoftFocus } from './adj-softfocus';
import { DATESTAMP_LONG_TEXT, DATESTAMP_NAMES, DATESTAMP_ON_OFF_NAMES, DATESTAMP_ORIENT_NAMES, DATESTAMP_SHORT_TEXT, DATESTAMP_STYLE_NAMES, datestampNameTexts, drawStyleIcon } from '../aspect/datestamp-menu';
import type { Gr3xDateForm } from './datestamp';
import { GR3X_DATE_MENU_ID, GR3X_FACTORY_LOOK_NAMES, GR3X_FACTORY_LOOK_TEXTS, gr3xRawDevelopmentWords, installGr3xDateImprintStage, installGr3xMenuAdditions } from './datestamp';
import { GR3X_MAX_PICTURES, checkGr3xPictures, gr3xPictureIcon, GR3X_PICTURE_LINE_NAMES, GR3X_PICTURE_ORIGINAL, installGr3xPictureStage, GR3X_JPEG_TABLE_COUNT } from './shutdown';
import { GR3X_FACTORY_PICTURES, GR3X_PICTURE_NAMES, GR3X_PREVIEW_H, GR3X_PREVIEW_W, GR3X_TYPE_NAMES, gr3xPreview, installGr3xEndScreen } from './endscreen';
import { readRes, resFile } from '../aspect/res';
import type { Gr3xPictureSpec } from './shutdown';
import { sectionsOf, sha256Hex } from '../container';
import { FirmwareError } from '../types';
import { buildGr3xExperiment } from './experimental';
import { GR3X_T4_MENU, gr3xCustoms, gr3xMaxId } from './geometry';
import { installGr3xGuard } from './guard';
import { GR3X_DEVELOP_LOOK_READ, GR3X_HALATION_STASH } from './jpeg-stage';
import { GR3X_PHOTO_WORD } from './image-control';
import { GR3X_STASH_FILM } from './datestamp';
import { installGr3xLookLayout, isGr3xFactoryLayout, validateGr3xLookLayout } from './look-layout';
import type { Gr3xLookLayout } from './look-layout';
import { GR3X_GAP, GR3X_HEAP_BASE, GR3X_ZERO_FILL_END } from './look-addresses';
import { GR3X_FILL_OFFICIAL, GR3X_FILL_R10, GR3X_ZERO_FILL_LITERAL, installGr3xSettingsScaffold } from './round10';
import { installGr3xFilmProbe } from './film-probe';
import { installGr3xGuardR10 } from './guard';
import { gr3xRawDevelopmentWordsR10 } from './datestamp';
import type { Gr3xMenuRatio } from './geometry';
import { GR3X_PROFILE, openGr3xOfficial } from './profile';
import { installGr3xImageIdentity, installGr3xDevelopAndPlayback, installGr3xAutofocus } from './image-pipeline';
import { installGr3xMetering } from './metering';
import { installGr3xLiveView } from './liveview';
import { installGr3xRawDevelopment } from './raw-development';
import { installGr3xShading } from './shading';
import { installGr3xFullFrameRaw } from './raw-full-frame';
import { GR3X_DOF_FUNCTION, GR3X_DOF_ICON, installGr3xSnapDofPress } from './wb-button';
import { GR3X_SLEEP_FUNCTION, GR3X_SLEEP_ICON, GR3X_SLEEP_TEXT, installGr3xSleepButton } from './sleep-button';
import { GR3X_MACRO_FUNCTION, GR3X_MACRO_ICON, GR3X_MACRO_LINE_NAMES, GR3X_MACRO_TEXT, GR3X_WB_FUNCTION, GR3X_WB_ICON, GR3X_WB_TEXT, gr3xWbLineName, installGr3xMacroPress, installGr3xWbButton, installGr3xWbOpen } from './wb-button';
import { GR3X_FN_CUSTOM, installGr3xRewindButton } from './film-roll';
import { installGr3xNativeGrainTest } from './grain-native';
import { installGr3xDialProbe, installGr3xRearDialOff } from './dial-probe';
import { installGr3xAfDim } from './af-dim';
import { installGr3xAfTime } from './af-time';
import { GR3X_HOLD_KEYS, GR3X_HOLD_STATE, gr3xHoldLineName, installGr3xHoldButtons } from './hold';
import { installGr3xPlayProbe } from './play-probe';
import { installGr3xPlayLast } from './play-last';
import { GR3X_SR_SPEEDS, gr3xSrSpeedText, installGr3xSrSpeed } from './sr-speed';
import { installGr3xFormatRewind } from './film-format';
import { GR3X_SETTINGS_ID, GR3X_SETTINGS_LOAD_ID, GR3X_SETTINGS_LOAD_TEXTS, GR3X_SETTINGS_TEXTS, installGr3xSettingsLoad, installGr3xSettingsSave } from './settings-file';
import { GR3X_HSET_AFTER, GR3X_HSET_ID, GR3X_HSET_NAMES, GR3X_MEMORY_ID, gr3xHideMenuRead, installGr3xHideMenu } from './hide-menu';
import { gr3xHideMenuPlan, installGr3xHideAdjLists, gr3xHiddenPlan, installGr3xHiddenAdjLists, installGr3xHiddenValues, type Gr3xHiddenSettings } from './hidden-settings';
import { GR3X_FILM_ADVANCE_NAMES, GR3X_FILM_ROLL_MODE_NAMES, installGr3xFilmAdvanceFn, installGr3xFilmRoll, installGr3xRetakeProbe, installGr3xFilmMessage, GR3X_FILM_NEW_ROLL_NAMES, GR3X_MESSAGE_CLEAR, GR3X_CANCEL_CLEAR, GR3X_REVIEW_ARM_CLEAR, GR3X_ADVANCE_ONCE_CLEAR, GR3X_FILM_REWIND_NAMES, GR3X_FILM_REWIND_QUESTIONS, installGr3xFilmRewind, GR3X_FILM_REWIND_ID, GR3X_FOLDER_DIALOG_ID, GR3X_REWIND_MODE, GR3X_MENU_IDS, installGr3xMenuRebuild, installGr3xHideMovieTab, installGr3xBlockMovie, installGr3xHideLines, installGr3xFilmFileNames, installGr3xAfReset, installGr3xAfPointMemory, GR3X_AF_POINT_NAMES, GR3X_MEMORY_U_NAMES, GR3X_HIDDEN_LINES, GR3X_FILM_TAB_NAMES, GR3X_MOVIE_ENTRY_IMAGE, GR3X_MOVIE_TAB, GR3X_FILM_ADVANCE_ICON, GR3X_FN_STILL_MOVIE, GR3X_FN_FRAMERATE, GR3X_SIDE_BUTTON_TEXTS, GR3X_SIDE_BUTTON_NAMES, GR3X_ROLL_LOCKED_LINES, installGr3xRollLockAdj } from './film-roll';
import { gr3xDimLightAfOffered, installGr3xDimLightAf } from './dimaf';
import { adr, byRelease } from './target';

export const GR3X_ADJ = {
  order: adr(0x53b5a520),
  orderSites: [adr(0x531a0df0), adr(0x531a1234), adr(0x531a3438), adr(0x531b4e08),
    adr(0x531b6bd0), adr(0x531b82f8), adr(0x53227144)],
  countSites: [adr(0x5319fea0), adr(0x531b3aac)],
  select: adr(0x531a0dd8), selected: adr(0x531a1218), renderIcon: adr(0x531a3408),
  menuSelect: adr(0x531b6bb8), menuSelected: adr(0x531b82f0), renderText: adr(0x531b4dec),
  ratioText: adr(0x53292544), ratioIcon: adr(0x53293800),
  textRoots: adr(0x55002bac), textCount: byRelease({ '1.60': 786, '1.70': 786, '1.71': 793 }), languages: 21,
  /** 1.71 / 2.21: the two text readers compare the number with an immediate, `cmpls r7,#0x318` and
   * `cmp r7,#0x318` (before: `movw r3,#0x311`); see GR3X_TEXT_BOUND_IS_COMPARE. */
  textBounds: [adr(0x533966d4), adr(0x533970ec)],
  textRootSites: [[adr(0x533966e8), adr(0x533966f0)], [adr(0x533970fc), adr(0x53397100)]],
  iconRoot: adr(0x550020fc), iconCount: 671,
  iconBounds: [[adr(0x53209fb8), 3], [adr(0x53209fec), 3], [adr(0x5320a7cc), 1]],
  iconRootSites: [[adr(0x53209fcc), 3], [adr(0x5320a000), 3], [adr(0x5320a804), 2]],
  fnCycle: adr(0x53227114), fnHook: adr(0x5322714c), fnJoin: adr(0x5322716c),
} as const;

/**
 * 1.71 / 2.21: the text readers' bound is the immediate of a compare (`cmp(ls) r7,#0x318`, the last of
 * 793 texts), not a movw as in the earlier releases. A bound must then be an ARM immediate (8 bits
 * rotated by an even amount), so an extended catalog's rows run to the first such value at least as
 * large as its last text, the places after the last text holding null records, which both readers
 * skip (`cmp r7,#0; beq`).
 */
export const GR3X_TEXT_BOUND_IS_COMPARE = byRelease({ '1.60': false, '1.70': false, '1.71': true });
/** The last text number the readers accept for a catalog whose last text is `lastText`. */
export function gr3xTextBound(lastText: number): number {
  if (!GR3X_TEXT_BOUND_IS_COMPARE) return lastText;
  for (let v = lastText; v < 0x10000; v++) if (armImmediate(v) !== null) return v;
  throw new FirmwareError('unexpected-layout', 'IIIx text bound');
}
function armImmediate(v: number): number | null {
  for (let r = 0; r < 16; r++) { const x = ((v << (2 * r)) | (v >>> (32 - 2 * r))) >>> 0; if (x < 256) return (r << 8) | x; }
  return null;
}
/** The compare at a text-bound site with its immediate replaced. */
export function gr3xTextBoundWord(word: number, bound: number): number {
  const imm = armImmediate(bound);
  if (imm === null || (word & 0x0ff0f000) !== 0x03500000) throw new FirmwareError('unexpected-layout', 'IIIx text bound site');
  return ((word & 0xfffff000) | imm) >>> 0;
}
/** 1.71 / 2.21: the official words at the text-bound sites (`cmpls r7,#0x318`, `cmp r7,#0x318`). */
export const GR3X_TEXT_BOUND_WORDS = [0x93570fc6, 0xe3570fc6] as const;

const BASE = GR3X_PROFILE.rtosBase;
const hex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const unhex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], b => parseInt(b, 16));
const words = (n: readonly number[]) => wordsToBytes(n);
function utf16z(s: string): Uint8Array {
  const out = new Uint8Array((s.length + 1) * 2);
  const view = new DataView(out.buffer);
  for (let i = 0; i < s.length; i++) view.setUint16(i * 2, s.charCodeAt(i), true);
  return out;
}
function fail(message: string): never { throw new FirmwareError('unexpected-layout', message); }
/** GR III text rows (ja en fr de es pt it nl da sv fi pl cs hu tr el ru ko zh-TW zh-CN th) as indices of `LANGS`. */
const GR3X_SOFT_FOCUS_ROWS = [9, 2, 4, 5, 16, 13, 8, 11, 1, 17, 3, 12, 0, 7, 20, 6, 14, 10, 19, 15, 18];

export interface Gr3xAdjFeatures {
  /** Soft focus on the ADJ lever (function 0x13, see adj-softfocus.ts). */
  adjSoftFocus?: boolean;
  /** Date imprint: a still-menu line and the JPEG module (datestamp.ts). */
  dateImprint?: boolean;
  /** Its menu: 'submenu' (as GR IV) or 'list' (round 4; the default, so older recipes rebuild). */
  dateMenu?: Gr3xDateForm;
  /** Power-off pictures: a Setup line after End Screen, the files in RES (shutdown.ts). */
  pictures?: readonly Gr3xPictureSpec[];
  /** Their menu: 'submenu' (round 6, as GR IV: End Screen opens Type / Picture, endscreen.ts; the
   * pictures need their `id`) or 'list' (round 5; the default, so older recipes rebuild). */
  pictureMenu?: 'list' | 'submenu';
  /** Round 7 (as GR Mod 0.8.2): the settings guard (guard.ts), the date imprint light only for
   * black-and-white looks (from the look the development step leaves), the date imprint's On /
   * Off as the camera's boxed OFF / ON, and with films their Halation strength and colour
   * (halation-rows.ts, native/slots3.c) and 0.8.2's halation. Absent: the files of rounds 4..6,
   * byte for byte as before. */
  round7?: boolean;
  /** Round 8 (as GR Mod 0.8.4; needs round 7): the date imprint follows the camera's orientation
   * (third submenu line, default on), two more styles with the look's name (and their labels as
   * wide as the row allows), and with films the Image Control order and hidden looks
   * (image-control.ts). Absent: the files of round 7, byte for byte as before. */
  round8?: boolean;
  /** Round 9 (needs round 8): with films, the live view's change detection sees each film as a look
   * of its own (image-control.ts); without films only the recorded round differs from round 8. */
  round9?: boolean;
  /** Round 10 (needs round 9): GR IV's ways throughout (round10.ts): films as looks of their own,
   * soft focus on the flash's exposure compensation (0x09), the settings scaffold, the RAM words,
   * the End Screen choice as a record of the settings store. Absent: the files of round 9. */
  round10?: boolean;
  /** Film mode test builds (film-probe.ts; needs round 10 and the date imprint): counters in the
   * roll's bytes 0x9b1..0x9b3, shown by the date imprint; 'exposures': pictures counted at each
   * still exposure instead of each JPEG; 'sequence': the multi-exposure sequence (ends, retakes,
   * exposures, state); 'emitters': which poster of the end ran; 'folders': the screen counter and
   * the folder actions. Not recorded in the recipe: never a release. */
  filmProbe?: boolean | 'exposures' | 'sequence' | 'emitters' | 'folders' | 'return' | 'return2' | 'return3';
  /** Film mode phase 3.1 (film-roll.ts): the roll's state and frame counter in U1..U3. Round 10
   * with the date imprint, without the film probe. */
  /** The film mode as GR Mod builds it (T23): the 'name2' form without the movie part, which comes with
   * `noMovie`; `codes`: a 4-character code per GR Mod film (look 64..), its folder code the first 3. */
  filmMode?: { codes?: Readonly<Record<number, string>> };
  /** The movie taken out (T20-VID1 to 4): tab hidden (or the Film Mode tab with `filmMode`), movie mode
   * blocked, Still/Movie and Movie Edit lines and the Still/Movie and Framerate Fn functions hidden, the
   * side button named without the movie. */
  noMovie?: boolean;
  /** T24-AF1: with Mode Memory's Focus unticked, the AF point back to the centre at power-on. */
  afReset?: boolean;
  /** Experimental: a faster autofocus in dim light (af-dim.ts, after nflaschel's research). */
  afDim?: boolean;
  /** Test builds (T-AFT1, af-time.ts): the autofocus's action codes and their durations in the key ring (with `grainTag: 'keys'`, without the other probes). */
  afTime?: boolean;
  /** T24-AF2: an « AF Point » box in Mode Memory (after Focus): unticked, the AF point back to the centre at power-on. */
  afPoint?: boolean;
  /** V1-RC2 (with `afPoint`): an « Apply to U modes » box last in Mode Memory: ticked, Mode Memory also applies at power-on in U1 to U3. */
  memoryU?: boolean;
  /** With `filmMode`: the date imprint stage is built for the film mode only, its menu line hidden. */
  dateHidden?: boolean;
  /** With `filmMode` (wb-button.ts): a WB Button line in Fn Button Setting, and White Balance among every button's functions. */
  wbButton?: boolean;
  /** With `wbButton`: the same for the Macro button (a Macro Button line under WB Button, Macro Mode among the functions). */
  macroButton?: boolean;
  /** With `macroButton`: Snap DOF (46) among the functions of Fn Button Settings, DOF1 → DOF2 → DOF3 → DOF1 (settings +0xa3e, T-DOF5). */
  snapDof?: boolean;
  /** With `macroButton`: Hold lines for Fn and the 4-way pad's keys in Fn Button Settings, their long press runs that function (hold.ts). */
  holdButtons?: boolean;
  /** With the Macro button and the film mode: « Rewind Film » as a button function, confirmed by OK (T-RWB1, Snap DOF's place). */
  rewindButton?: boolean;
  /** With Snap DOF or Rewind Film (46): « Sleep Mode » as a button function (47), the camera's sleep at once (sleep-button.ts, T-SLP1). */
  sleepButton?: boolean;
  /** Test builds (T-SLP3): the sleep button's journal in the key ring (with `grainTag: 'keys'`, without the other probes). */
  sleepDiag?: boolean;
  /** With the Hold buttons and the rear dial off: Fn held + the front dial for the rear dial (hold.ts). */
  fnDial?: boolean | 'diag';
  /** With the film mode: Still Image Settings' film lines hidden while a roll is loaded (T-LOCK1), and the
   * same settings' Fn and ADJ lever functions Off then (T-LOCK2; film-roll.ts). */
  rollLock?: boolean;
  /** With the film mode: camera settings hidden, each held at the value chosen (hidden-settings.ts, T-HIDE1). */
  hiddenSettings?: Gr3xHiddenSettings;
  /** T-HSET1 (hide-menu.ts): a Hide Settings line in Setup opening a list of boxes (with `afPoint` and the film mode). */
  hideMenu?: boolean;
  /** T-SET1 (settings-file.ts): « Save Settings to Card » in Setup (with the film mode's Rewind Film); `version`: the program's, written in the file. */
  settingsFile?: { version?: string };
  /** Test builds (T-PLAY0): playback's opening noted in the key ring (with `grainTag: 'keys'`, no dial probe). */
  playProbe?: boolean | 'ref';
  /** With the film mode: playback opens on the last picture taken (T-PLAY2, play-last.ts). */
  playLast?: boolean | 'diag' | 'files';
  /** With the film mode: formatting the card rewinds every roll (T-FMT1, film-format.ts). */
  formatRewind?: boolean | 'diag';
  /** SR by shutter speed (sr-speed.ts): T-SR1 a fixed threshold (`seconds`), else (T-SR2) Shake Reduction's list Off, 1/4000 .. 30"; `diag` notes its changes in the key ring. */
  srSpeed?: { seconds?: number; diag?: boolean; icon?: boolean | 'diag'; hysteresis?: boolean };
  /** T-GRAIN1 (test, film mode): the camera's own grain on the films, a fixed value per film (grain-native.ts). */
  grainTest?: readonly number[];
  /** Test builds: the films' Grain through the JPEG module (jpeg_grain.c, with a Size row) instead of the camera's own granulation. */
  grainSoftware?: boolean;
  /** Film mode, round 10: Grain and Size rows on a film's Image Control parameter screen (halation-rows.ts, films.c -DGRAIN). */
  grain?: boolean;
  /** 1.3.5: no Shake Reduction by shutter speed in this build: the settings guard puts a speed left by an earlier build back to On. */
  srGuard?: boolean;
  /** GR Mod Film test builds: the grain's setting printed on the photo by the date imprint ("G3 S"). */
  grainTag?: boolean | 'diag' | 'find' | 'keys' | 'settings' | 'diff';
  /** T-DIAL1 (test): count the keys and the rear dial router's calls (dial-probe.ts), shown by the date imprint (grainTag 'keys'). */
  dialProbe?: boolean | 'hold';
  /** The rear dial's rotation ignored everywhere, its buttons kept (dial-probe.ts). */
  rearDialOff?: boolean;
  filmRoll?: boolean | 'film' | 'folders' | 'folders-diag' | 'menu' | 'keys' | 'fn' | 'fn2' | 'fn3' | 'fn4' | 'fn5' | 'rt1' | 'fn6' | 'fn7' | 'dir1' | 'dir2' | 'dir3' | 'dg1' | 'dg2' | 'dg3' | 'dir4' | 'dir5' | 'dir6' | 'dir7' | 'dir8' | 'dir9' | 'dir10' | 'dir11' | 'dir12' | 'dir13' | 'dir14' | 'end1' | 'end2' | 'end3' | 'clo1' | 'clo2' | 'clo3' | 'clo4' | 'msg1' | 'rwd1' | 'hide1' | 'card1' | 'card2' | 'card3' | 'vid1' | 'vid2' | 'vid3' | 'vid4' | 'tab1' | 'name1' | 'name2';
  /** Round 8: the Image Control order and hidden looks (look-layout.ts; the camera's order with
   * nothing hidden is the same as none). */
  lookLayout?: Gr3xLookLayout;
  /** Dim-light AF: nineteen words of the contrast AF (dimaf.ts). GR III / IIIx. */
  dimLightAf?: boolean;
}
/** How the image-control layer builds on this one (not recorded: it follows from the films). */
export interface Gr3xAdjLayer {
  /** The image-control layer follows: it installs the guard and the look word itself. */
  looksFollow?: boolean;
  /** Round 7: which films are black and white (the date imprint's table of looks). */
  monoFilms?: readonly boolean[];
  /** Round 8: the films' names for the date imprint (English, as the camera's English menu shows them). */
  filmNames?: readonly string[];
}

export async function buildGr3xAdjResearch(raw: Uint8Array, ratioMenu: readonly Gr3xMenuRatio[] = GR3X_T4_MENU, features: Gr3xAdjFeatures = {}, layer: Gr3xAdjLayer = {}) {
  const softFocus = features.adjSoftFocus === true, dateImprint = features.dateImprint === true, round7 = features.round7 === true;
  const round8 = features.round8 === true;
  if (round8 && !round7) fail('IIIx round 8 builds on round 7');
  const round9 = features.round9 === true;
  if (round9 && !round8) fail('IIIx round 9 builds on round 8');
  const round10 = features.round10 === true;
  if (round10 && !round9) fail('IIIx round 10 builds on round 9');
  // T23: filmMode / noMovie choose the form ('name2' when both, 'film' without the movie part).
  const noMovie = features.noMovie === true;
  // T23b: the date imprint stage is there for the film mode only: its menu line hidden.
  const dateHidden = features.dateHidden === true;
  if (dateHidden && !(features.filmMode && dateImprint)) fail('IIIx hidden date imprint: only with the film mode');
  if (features.filmMode && features.filmRoll) fail('IIIx film mode: filmMode or filmRoll, not both');
  if (features.filmMode && !(round10 && dateImprint)) fail('IIIx film mode: round 10 with the date imprint');
  features = features.filmMode ? { ...features, filmRoll: noMovie ? 'name2' : 'film' } : features;
  const filmCodes = features.filmMode?.codes ?? {};
  for (const [look, c] of Object.entries(filmCodes)) if (!/^[A-Z0-9]{4}$/.test(c) || +look < 64 || +look > 127) fail(`IIIx film code ${look}: ${c}`);
  const filmProbe = features.filmProbe === true || features.filmProbe === 'exposures' || features.filmProbe === 'sequence' || features.filmProbe === 'emitters' || features.filmProbe === 'folders' || features.filmProbe === 'return' || features.filmProbe === 'return2' || features.filmProbe === 'return3';
  if (filmProbe && !(round10 && dateImprint)) fail('IIIx film probe: round 10 with the date imprint');
  const filmRoll = features.filmRoll === true || features.filmRoll === 'folders' || features.filmRoll === 'folders-diag' || features.filmRoll === 'menu' || features.filmRoll === 'keys' || features.filmRoll === 'fn' || features.filmRoll === 'fn2' || features.filmRoll === 'fn3' || features.filmRoll === 'fn4' || features.filmRoll === 'fn5' || features.filmRoll === 'rt1' || features.filmRoll === 'fn6' || features.filmRoll === 'fn7' || features.filmRoll === 'dir1' || features.filmRoll === 'dir2' || features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10' || features.filmRoll === 'dir11' || features.filmRoll === 'dir12' || features.filmRoll === 'dir13' || features.filmRoll === 'dir14' || features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film');
  // Phase 4: the Film Roll Mode line (Customize Settings) and its text ('keys': and the key probe;
  // 'fn', phase 6: and Film Advance in Fn Button Settings, with its text).
  const filmMenu = features.filmRoll === 'menu' || features.filmRoll === 'keys' || features.filmRoll === 'fn' || features.filmRoll === 'fn2' || features.filmRoll === 'fn3' || features.filmRoll === 'fn4' || features.filmRoll === 'fn5' || features.filmRoll === 'rt1' || features.filmRoll === 'fn6' || features.filmRoll === 'fn7' || features.filmRoll === 'dir1' || features.filmRoll === 'dir2' || features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10' || features.filmRoll === 'dir11' || features.filmRoll === 'dir12' || features.filmRoll === 'dir13' || features.filmRoll === 'dir14' || features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film');
  // 'fn2' (T13-FN2): and no Next / Retake / Complete screen, with a key probe (two most pressed keys).
  // 'fn3' (T13-FN3): the live view instead of that screen, the key probe cleared at each exposure.
  // 'fn4' (T13-FN4): that screen closes by itself (Next shot), and Retake (function 43), no key probe.
  // 'fn5' (T13-FN5): Retake calls the event's action instead of posting the event.
  // 'rt1' (T13-RT1): 'fn5' with the Retake probe in the pictures' date.
  // 'fn6' (T13-FN6): Retake cancels the whole frame (the camera keeps no exposure of it).
  // 'fn7' (T13-FN7): no Retake; the screen closes by itself only when opened after a shot (menu bug).
  // 'dir1' (T14-DIR1): 'fn7' and the roll folder's name (112NEG36).
  // 'dir2' (T14-DIR2): 'dir1', Next shot pressed at the screen's first event (display bug).
  // 'dir3' (T14-DIR3): 'dir2', one Complete per frame from Film Advance (display bug).
  // 'dg1' (T14-DG1, diagnostic): 'dir3' and the screen's events in the pictures' date.
  // 'dg2' (T14-DG2): UI event 0xe7 posted to the screen instead of Next shot (the delete dialog!).
  // 'dg3' (T14-DG3): UI event 0xb6 (the screen's way back to the live view) posted instead.
  // 'dir4' (T14-DIR4): the screen's own review timer (0.5 s) closes it in film mode; no log.
  // 'dir5' (T14-DIR5): and that timer's expiry presses Next shot (the screen ignores it otherwise).
  // 'dir6' (T14-DIR6): the screen takes a single picture's review layout (no buttons) in film mode.
  // 'dir7' (T14-DIR7): the screen gets no buttons (set 0) in film mode.
  // 'dir8' (T14-DIR8): the screen takes a single picture's review id in film mode.
  // 'dir9' (T14-DIR9): and Instant Review Off or Hold read as 500 ms in film mode.
  // 'dir10' (T14-DIR10): only Instant Review Off, read as 100 ms.
  // 'dir11' (T14-DIR11): only Instant Review Off, read as 25 ms.
  // 'dir12' (T14-DIR12): only Instant Review Off, read as 10 ms.
  // 'dir13' (T14-DIR13): only Instant Review Off, read as 1 ms.
  // 'dir14' (T14-DIR14): and a frame ended by the mode dial counts in its own roll.
  // 'end1' (T15-END1): and the end of a roll: last picture in its folder, message « New roll loaded. ».
  // 'end2' (T15-END2): and the review gives way to the waiting message.
  // 'end3' (T15-END3): and only the message's own timer closes it, with a switch probe in the date.
  // 'clo1' (T16-CLO1): 'end3' without the probe, and the roll ends when its film or format changes.
  // 'clo2' (T16-CLO2): and that check at a U mode's recall; the plain review in film mode whatever the state.
  // 'clo3' (T16-CLO3): the live view check only on the BOX's own roll; the counter from 0 (frames recorded).
  // 'clo4' (T16-CLO4): and that check only when a menu screen goes back to the live view.
  // 'name2' (T22-NAME2): 'name1' with 4-letter file codes (NEGF6857.JPG) and one folder for the free modes.
  // 'name1' (T22-NAME1): 'tab1' with the film mode's files named after the film (NEG_6857.JPG).
  // 'tab1' (T21-TAB1): 'vid4' with the Film Mode tab (film strip icons) in place of Movie Settings, Film
  // Roll Mode and Rewind Film moved there, Film Advance's own icon (a 135 cartridge).
  // 'vid4' (T20-VID4): 'vid3' with Framerate out of the Fn lists and the side button named without the movie.
  // 'vid3' (T20-VID3): 'vid2' with the Still/Movie and Movie Edit lines and the Still/Movie Fn function hidden.
  // 'vid2' (T20-VID2): 'vid1' with the movie mode blocked (always still).
  // 'vid1' (T20-VID1): 'card3' with the Movie Settings tab hidden.
  // 'card3' (T19-CARD3): 'card1' with the lost roll found at the advance (the counter right at once).
  // 'card2' (T19-CARD2): 'card1' with a log of the roll folder's path in the picture's date.
  // 'card1' (T19-CARD1): and a roll whose folder left the card is lost (new roll, new folder).
  // 'hide1' (T18-HIDE1): and the menu's lines built again at each opening (hidden outside U).
  // 'rwd1' (T17-RWD1): and the Rewind Film line after Film Roll Mode (Create New Folder's dialog).
  // 'msg1' (T17-MSG1): and our message lasts 2 s, OK (or ADJ pushed, the same event 0xd8) closing it after 0.5 s.
  // 'end1': the message's text after Film Advance's.
  const filmMessage = features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film');
  const filmTab = features.filmRoll === 'tab1' || features.filmRoll === 'name1' || features.filmRoll === 'name2';
  // T23: the film mode's icons (the tab's three and Film Advance's) also without the tab ('film').
  const filmIcons = filmTab || features.filmRoll === 'film';
  /** Sleep Mode's own icon (a crescent moon), after the film icons; without them, the camera's 0x16e. */
  const sleepIcon = filmIcons && features.sleepButton === true;
  // T23: the movie parts, from the test forms or noMovie (without the Film Mode tab, the movie tab hidden).
  const vids = (...forms: string[]) => forms.some(f => features.filmRoll === f);
  const movieTabHidden = vids('vid1', 'vid2', 'vid3', 'vid4') || (noMovie && !filmTab);
  const movieBlocked = vids('vid2', 'vid3', 'vid4', 'tab1', 'name1', 'name2') || noMovie;
  const movieLines = vids('vid3', 'vid4', 'tab1', 'name1', 'name2') || noMovie;
  const movieRenamed = vids('vid4', 'tab1', 'name1', 'name2') || noMovie;
  const filmRewind = features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film');
  const filmFn = features.filmRoll === 'fn' || features.filmRoll === 'fn2' || features.filmRoll === 'fn3' || features.filmRoll === 'fn4' || features.filmRoll === 'fn5' || features.filmRoll === 'rt1' || features.filmRoll === 'fn6' || features.filmRoll === 'fn7' || features.filmRoll === 'dir1' || features.filmRoll === 'dir2' || features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10' || features.filmRoll === 'dir11' || features.filmRoll === 'dir12' || features.filmRoll === 'dir13' || features.filmRoll === 'dir14' || features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film');
  // WB button: with the film mode's release form only (its Fn functions, and no key probe in the RAM word it keeps).
  const wbButton = features.wbButton === true;
  if (wbButton && !(features.filmRoll === 'film' || features.filmRoll === 'name2')) fail('IIIx WB button: only with the film mode');
  const macroButton = features.macroButton === true;
  if (features.grain && !features.filmMode) fail('IIIx grain rows: only with the film mode');
  if (features.grainTag && !(features.grain && dateImprint)) fail('IIIx grain tag: only with the grain and the date imprint stage');
  if (macroButton && !wbButton) fail('IIIx Macro button: with the WB button');
  const snapButton = features.snapDof === true;
  const rewindButton = features.rewindButton === true;
  // Snap DOF or Rewind Film: function 46, the lists' last.
  const fn46 = snapButton || rewindButton;
  const sleepButton = features.sleepButton === true;
  if (sleepButton && !fn46) fail('IIIx sleep button: after Snap DOF or Rewind Film (function 46)');
  // Its flag is the last byte of the word 0x55804388, which the AF timing and the film probe (test builds) use.
  if (sleepButton && (features.afTime || features.filmProbe)) fail('IIIx sleep button: without the AF timing and the film probe');
  const topFunction = sleepButton ? GR3X_SLEEP_FUNCTION : fn46 ? GR3X_DOF_FUNCTION : GR3X_MACRO_FUNCTION;
  const holdButtons = features.holdButtons === true;
  const rollLock = features.rollLock === true;
  const hiddenPlan = features.hiddenSettings && Object.keys(features.hiddenSettings).length ? gr3xHiddenPlan(features.hiddenSettings, !!(softFocus && round10)) : undefined;
  if (hiddenPlan && !(features.filmRoll === 'film' || features.filmRoll === 'name2')) fail('IIIx hidden settings: only with the film mode');
  // T-HIDE3: a hidden setting's Mode Memory box leaves the list built with the AF Point box (every full build has it).
  if (hiddenPlan?.memoryItems.length && !features.afPoint) fail('IIIx hidden settings: Mode Memory boxes need afPoint');
  if (features.hideMenu && !(features.afPoint && (features.filmRoll === 'film' || features.filmRoll === 'name2'))) fail('IIIx Hide Settings: with afPoint and the film mode');
  const hsCount = features.hideMenu ? 1 : 0;
  const setCount = features.settingsFile ? 8 : 0;
  // T-HSET2: with Hide Settings the camera chooses what is hidden; the program's list is not taken with it.
  if (hsCount && hiddenPlan) fail('IIIx Hide Settings: without the program\'s hidden settings');
  const hsPlan = hsCount ? gr3xHideMenuPlan(!!(softFocus && round10)) : undefined;
  if (rollLock && !(features.filmRoll === 'film' || features.filmRoll === 'name2')) fail('IIIx roll lock: only with the film mode');
  if (holdButtons && !macroButton) fail('IIIx hold buttons: with the Macro button');
  if (snapButton && !macroButton) fail('IIIx Snap DOF: with the Macro button');
  if (rewindButton && (!macroButton || snapButton)) fail('IIIx Rewind Film button: with the Macro button, without Snap DOF');
  if (filmRoll && (!(round10 && dateImprint) || filmProbe)) fail('IIIx film roll: round 10 with the date imprint, without the film probe');
  if (features.lookLayout && !round8) fail('IIIx look layout: round 8');
  if (round7 && dateImprint && features.dateMenu !== 'submenu') fail('IIIx round 7: the date imprint submenu');
  const dateForm: Gr3xDateForm = features.dateMenu === 'submenu' ? 'submenu' : 'list';
  // Texts of the date imprint: name, short, long (both forms), then On/Off and Style (submenu),
  // then (round 8) Follow Orientation and the two styles with the look's name.
  const date8 = round8 && dateImprint;
  const dateTexts = dateImprint ? (dateForm === 'submenu' ? (date8 ? 8 : 5) : 3) : 0;
  const dateIconCount = dateImprint ? (date8 ? 4 : 2) : 0;
  const pictures = features.pictures ?? [];
  if (pictures.length) checkGr3xPictures(pictures);
  const pictureCount = pictures.length;
  const pictureSub = pictureCount > 0 && features.pictureMenu === 'submenu';
  if (pictureSub && (new Set(pictures.map(x => x.id)).size !== pictureCount || pictures.some(x => !(Number.isInteger(x.id) && x.id! >= 1 && x.id! <= 0xffffffff) ||
    // Round 5 kept a picture number k (1..8) in the top byte the identity shares: never an identity.
    ((x.id! & 0xffffff) === 0 && x.id! >>> 24 <= GR3X_MAX_PICTURES))))
    fail('IIIx power-off picture identities');
  const geometry = await buildGr3xExperiment(raw, ratioMenu);
  const menu = geometry.menu, count = menu.length, spelled = count === 9 ? 'nine' : String(count);
  const { decoded, profile } = await openGr3xOfficial(raw);
  const dimLightAf = features.dimLightAf === true;
  // GR Mod Film's experimental afDim (af-dim.ts) writes the same nineteen words (convergence step 3, docs/fusion-0.9.md).
  if (dimLightAf && features.afDim) fail('IIIx dim-light AF: afDim and dimLightAf are the same setting, one or the other');
  if (dimLightAf && !gr3xDimLightAfOffered(profile)) fail('IIIx dim-light AF: GR III / IIIx only');
  const p = GR3X_PROFILE, m = GR3X_ADJ;
  const rtos = decoded.subarray(p.rtosOffset, p.rtosOffset + p.rtosLength);
  const iconSection = sectionsOf(decoded).find(s => s.name === 'ICONBIN');
  if (!iconSection) fail('Missing IIIx ICONBIN');
  const originalIcons = decoded.subarray(iconSection.offset, iconSection.offset + iconSection.size);
  const read = (address: number, size: number): Uint8Array => {
    let at = address;
    if (at >= p.ramBase && at + size <= p.ramBase + p.ramLength) at = p.ramSource + at - p.ramBase;
    if (at < BASE || at + size > BASE + rtos.length) fail(`Read outside IIIx image: ${address.toString(16)}`);
    return rtos.slice(at - BASE, at - BASE + size);
  };
  const word = (at: number) => new DataView(read(at, 4).buffer).getUint32(0, true);
  const expect = (at: number, expected: Uint8Array) => {
    if (hex(read(at, expected.length)) !== hex(expected)) fail(`IIIx ADJ guard at ${at.toString(16)}`);
  };
  expect(m.order, Uint8Array.of(0, 3));
  expect(m.ratioText, words([0xe3510000]));
  expect(m.ratioIcon, words([0xe3510000]));
  expect(m.fnHook, words([0xe5d31000, 0xe1500001]));
  // Confirm the two native 60x40 records have IIIx's {u16 width,height;u32 offset/4} layout.
  for (const id of [256, 257]) {
    const descriptor = read(word(m.iconRoot + id * 4), 8);
    const v = new DataView(descriptor.buffer);
    if (v.getUint16(0, true) !== 60 || v.getUint16(2, true) !== 40 ||
      v.getUint32(4, true) * 4 + 9600 > originalIcons.length) fail('Unexpected IIIx native ratio icon layout');
  }
  const sites = [...geometry.sites.map(s => ({ ...s, reason: 'geometry research hook' }))];
  const parts: Uint8Array[] = [unhex(geometry.append.bytes)];
  let length = parts[0].length;
  const append = (bytes: Uint8Array): number => {
    const pad = (4 - length % 4) % 4;
    if (pad) { parts.push(new Uint8Array(pad)); length += pad; }
    const address = geometry.append.address + length;
    parts.push(bytes); length += bytes.length;
    if (address + bytes.length >= p.ramBase) fail('IIIx append reaches initialized RAM');
    return address;
  };
  const code = (source: string): number => {
    const at = geometry.append.address + ((length + 3) & ~3);
    if (append(wordsToBytes(assembleWords(source, at))) !== at) fail('Assembler address changed');
    return at;
  };
  const patch = (address: number, expected: number, replacement: number, reason: string) => {
    expect(address, words([expected]));
    if (sites.some(s => s.address === address)) fail('Overlapping IIIx ADJ patch');
    sites.push({ address, expected: hex(words([expected])), replacement: hex(words([replacement])), reason });
  };
  const pair = (low: number, high: number, register: number, old: number, next: number, reason: string) => {
    patch(low, movWord(register, old & 65535), movWord(register, next & 65535), reason);
    patch(high, movWord(register, old >>> 16, true), movWord(register, next >>> 16, true), reason);
  };

  // Round 10 (round10.ts): the settings scaffold, and the zero fill over the 76 bytes before the heap.
  const scaffold = round10 ? installGr3xSettingsScaffold({ code, sites, u32: word }) : {};
  // Film mode test builds: hooked first, so every later hook (films, End Screen, guard) runs around it.
  const probe = filmProbe ? installGr3xFilmProbe({ code, sites, patch }, features.filmProbe === true ? 'encodes' : features.filmProbe as 'exposures' | 'sequence' | 'emitters' | 'folders' | 'return' | 'return2' | 'return3') : undefined;
  const roll = filmRoll ? installGr3xFilmRoll({ code, sites, patch }, menu, features.filmRoll !== true, features.filmRoll === 'folders-diag', filmMenu, features.filmRoll === 'keys' ? 'sequence' : features.filmRoll === 'fn2' ? 'boot' : features.filmRoll === 'fn3' ? 'shot' : false, features.filmRoll === 'fn2' ? 'skip' : features.filmRoll === 'fn3' ? 'live' : features.filmRoll === 'fn4' || features.filmRoll === 'fn5' || features.filmRoll === 'rt1' || features.filmRoll === 'fn6' ? 'next' : features.filmRoll === 'fn7' || features.filmRoll === 'dir1' ? 'armed' : features.filmRoll === 'dir2' || features.filmRoll === 'dir3' ? 'deferred' : features.filmRoll === 'dg1' ? 'logged' : features.filmRoll === 'dg2' ? 'posted' : features.filmRoll === 'dg3' ? 'closed' : features.filmRoll === 'dir4' ? 'timed' : features.filmRoll === 'dir5' ? 'timedNext' : features.filmRoll === 'dir6' ? 'plain' : features.filmRoll === 'dir7' ? 'noButtons' : features.filmRoll === 'dir8' ? 'plainId' : features.filmRoll === 'dir9' ? 'plainReview' : features.filmRoll === 'dir10' ? 'plainOff' : features.filmRoll === 'dir11' ? 'plainOff25' : features.filmRoll === 'dir12' ? 'plainOff10' : features.filmRoll === 'dir13' || features.filmRoll === 'dir14' || features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') ? 'plainOff1' : false, features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') || features.filmRoll === 'clo3' || features.filmRoll === 'clo2' || features.filmRoll === 'clo1' || features.filmRoll === 'end3' || features.filmRoll === 'end2' || features.filmRoll === 'end1' || features.filmRoll === 'dir14' || features.filmRoll === 'dir13' || features.filmRoll === 'dir12' || features.filmRoll === 'dir11' || features.filmRoll === 'dir1' || features.filmRoll === 'dir2' || features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10', features.filmRoll === 'dir14' || features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') ? 'recall' : features.filmRoll === 'clo1', features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), filmRewind, features.filmRoll === 'card2' ? 'probe' : features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') ? 'early' : features.filmRoll === 'card1', (features.filmRoll === 'name2' || features.filmRoll === 'film'), filmCodes) : undefined;
  if (roll && features.filmRoll === 'rt1') Object.assign(roll.entries, installGr3xRetakeProbe({ code, sites, patch }));
  const probeEntries = probe?.entries ?? roll?.entries;
  if (round10) patch(GR3X_ZERO_FILL_LITERAL, GR3X_FILL_OFFICIAL, GR3X_FILL_R10, 'start-up zero fill over the 76 bytes before the heap (round 10\'s RAM words)');
  const order = append(Uint8Array.from(geometry.ratios.map(r => r.id)));
  for (const at of m.orderSites) pair(at, at + 4, 3, m.order, order, `${spelled}-entry native menu order`);
  for (const at of m.countSites) patch(at, 0xe3a00002, 0xe3a00000 | count, `${spelled}-entry native menu count`);

  const additions = gr3xCustoms(menu);
  const textIds = new Map([[0, 241], [3, 243]]);
  const iconIds = new Map([[0, 257], [3, 256]]);
  // Pictures: round 5 line name, Original, names; round 6 Type, Picture, Original, names.
  const pictureTexts = pictureCount ? (pictureSub ? 3 : 2) + pictureCount : 0;
  const srCount = features.srSpeed && features.srSpeed.seconds === undefined ? GR3X_SR_SPEEDS.length : 0;
  const columns = m.textCount + additions.length + (softFocus ? 1 : 0) + dateTexts + pictureTexts + (filmMenu ? 1 : 0) + (filmFn ? 1 : 0) + (filmMessage ? 1 : 0) + (filmRewind ? 2 : 0) + (filmTab ? 1 : 0) + (features.afPoint ? 1 : 0) + (features.afPoint && features.memoryU ? 1 : 0) + (wbButton ? 1 : 0) + (macroButton ? 1 : 0) + (snapButton ? 1 : 0) + (holdButtons ? GR3X_HOLD_KEYS.length : 0) + srCount + hsCount + setCount;
  // The SR speeds' texts, the very last (sr-speed.ts); before them the Hold lines' names (Fn, Macro, WB, ISO, Drive).
  // T-HSET1: Hide Settings' name, the very last text (after the SR speeds').
  // T-SET1: the settings file's four texts after it.
  const end = columns - srCount - hsCount - setCount, srText = end, hsText = columns - setCount - 1, setText = columns - setCount;
  const holdCount = holdButtons ? GR3X_HOLD_KEYS.length : 0, holdText = end - holdCount;
  // T24-AF2: the AF Point box's name, the last added text (then Apply to U's, then WB Button's).
  const memoryU = !!(features.afPoint && features.memoryU);
  const extra = (wbButton ? 1 : 0) + (macroButton ? 1 : 0) + (snapButton ? 1 : 0) + holdCount;
  // Snap DOF's name, the very last text.
  const dofText = end - 1 - holdCount;
  const wbText = end - extra, macroText = wbText + 1, afText = end - 1 - (memoryU ? 1 : 0) - extra, uText = end - 1 - extra;
  const softText = m.textCount + additions.length, softIcon = m.iconCount + additions.length;
  // Date imprint: name, the two style names; two style icons (after the soft-focus ones).
  const dateText = softText + (softFocus ? 1 : 0), dateIcon = softIcon + (softFocus ? 1 : 0);
  const dateIds = { name: dateText, short: dateText + 1, long: dateText + 2, iconShort: dateIcon, iconLong: dateIcon + 1,
    ...(dateForm === 'submenu' ? { onOff: dateText + 3, style: dateText + 4 } : {}),
    ...(date8 ? { orient: dateText + 5, shortName: dateText + 6, longName: dateText + 7, iconShortName: dateIcon + 2, iconLongName: dateIcon + 3 } : {}) };
  // Power-off pictures: the line name, the original's name, the pictures' names; a thumbnail each.
  const pictureText = dateText + dateTexts, pictureIcon = dateIcon + dateIconCount;
  // T21-TAB1: the Film Mode tab's icons (white, yellow, grey) and Film Advance's, after every other added icon.
  const filmIcon = pictureIcon + pictureCount + (pictureSub ? GR3X_FACTORY_PICTURES.length : 0);
  const pictureIds = { title: pictureText, original: pictureText + 1, names: pictures.map((_, k) => pictureText + 2 + k), icons: pictures.map((_, k) => pictureIcon + k) };
  // Round 6: thumbnails 520 x 200, the five factory pictures (by camera variant) first.
  const endIds = { typeText: pictureText, pictureText: pictureText + 1, factoryText: pictureText + 2,
    factoryIcons: GR3X_FACTORY_PICTURES.map((_, k) => pictureIcon + k), icons: pictures.map((_, k) => pictureIcon + GR3X_FACTORY_PICTURES.length + k) };
  const bound = gr3xTextBound(columns - 1);
  const rows = Array.from({ length: m.languages }, (_, l) => {
    const row = new Uint8Array((bound + 1) * 4);
    row.set(read(word(m.textRoots + l * 4), m.textCount * 4));
    return row;
  });
  additions.forEach((r, i) => {
    const text = append(utf16z(r.name));
    const record = append(Uint8Array.from([r.name.length + 1, 1, 0, 0, ...words([text])]));
    const id = m.textCount + i;
    textIds.set(r.id, id);
    rows.forEach(row => new DataView(row.buffer).setUint32(id * 4, record, true));
  });
  if (softFocus) GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    const name = SOFT_FOCUS_NAMES[lang];
    const text = append(utf16z(name));
    const record = append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])]));
    new DataView(rows[row].buffer).setUint32(softText * 4, record, true);
  });
  if (dateImprint) GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    [DATESTAMP_NAMES[lang], DATESTAMP_SHORT_TEXT, DATESTAMP_LONG_TEXT,
      ...(dateForm === 'submenu' ? [DATESTAMP_ON_OFF_NAMES[lang], DATESTAMP_STYLE_NAMES[lang]] : []),
      ...(date8 ? [DATESTAMP_ORIENT_NAMES[lang], datestampNameTexts(DATESTAMP_SHORT_TEXT)[lang], datestampNameTexts(DATESTAMP_LONG_TEXT)[lang]] : [])].forEach((name, k) => {
      const text = append(utf16z(name));
      const record = append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])]));
      new DataView(rows[row].buffer).setUint32((dateText + k) * 4, record, true);
    });
  });
  if (pictureCount) {
    const names = pictures.map(pic => { const text = append(utf16z(pic.name)); return append(Uint8Array.from([pic.name.length + 1, 1, 0, 0, ...words([text])])); });
    const head = pictureSub ? 3 : 2;
    rows.forEach((row, r) => {
      (pictureSub ? [GR3X_TYPE_NAMES[r], GR3X_PICTURE_NAMES[r], GR3X_PICTURE_ORIGINAL[r]] : [GR3X_PICTURE_LINE_NAMES[r], GR3X_PICTURE_ORIGINAL[r]]).forEach((name, k) => {
        const text = append(utf16z(name));
        const record = append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])]));
        new DataView(row.buffer).setUint32((pictureText + k) * 4, record, true);
      });
      names.forEach((record, k) => new DataView(row.buffer).setUint32((pictureText + head + k) * 4, record, true));
    });
  }
  // Film Roll Mode's name, after the pictures' texts.
  const filmText = pictureText + pictureTexts;
  if (filmMenu) GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    const name = GR3X_FILM_ROLL_MODE_NAMES[lang];
    const text = append(utf16z(name));
    const record = append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])]));
    new DataView(rows[row].buffer).setUint32(filmText * 4, record, true);
    if (filmFn) {
      const advance = GR3X_FILM_ADVANCE_NAMES[lang];
      const advanceText = append(utf16z(advance));
      new DataView(rows[row].buffer).setUint32((filmText + 1) * 4, append(Uint8Array.from([advance.length + 1, 1, 0, 0, ...words([advanceText])])), true);
    }
    if (filmMessage) {
      const message = GR3X_FILM_NEW_ROLL_NAMES[lang];
      const messageText = append(utf16z(message));
      new DataView(rows[row].buffer).setUint32((filmText + 2) * 4, append(Uint8Array.from([message.length + 1, 1, 0, 0, ...words([messageText])])), true);
    }
    if (filmTab) {
      const name = GR3X_FILM_TAB_NAMES[lang], text = append(utf16z(name));
      new DataView(rows[row].buffer).setUint32((filmText + 5) * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
    }
    if (filmRewind) [GR3X_FILM_REWIND_NAMES[lang], GR3X_FILM_REWIND_QUESTIONS[lang]].forEach((name, k) => {
      const text = append(utf16z(name));
      new DataView(rows[row].buffer).setUint32((filmText + 3 + k) * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
    });
  });
  // T20-VID4: the side button's names without the movie (the camera's own text ids).
  if (movieRenamed) rows.forEach((row, r) => GR3X_SIDE_BUTTON_TEXTS.forEach((id, k) => {
    const name = GR3X_SIDE_BUTTON_NAMES[r][k];
    new DataView(row.buffer).setUint32(id * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([append(utf16z(name))])])), true);
  }));
  if (features.afPoint) GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    const name = GR3X_AF_POINT_NAMES[lang], text = append(utf16z(name));
    new DataView(rows[row].buffer).setUint32(afText * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  });
  if (setCount) (['line', 'question', 'done', 'failed', 'line', 'question', 'done', 'failed'] as const).forEach((g, k) => GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    const name = (k < 4 ? GR3X_SETTINGS_TEXTS : GR3X_SETTINGS_LOAD_TEXTS)[g][lang], text = append(utf16z(name));
    new DataView(rows[row].buffer).setUint32((setText + k) * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  }));
  if (hsCount) GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    const name = GR3X_HSET_NAMES[lang], text = append(utf16z(name));
    new DataView(rows[row].buffer).setUint32(hsText * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  });
  if (memoryU) GR3X_SOFT_FOCUS_ROWS.forEach((lang, row) => {
    const name = GR3X_MEMORY_U_NAMES[lang], text = append(utf16z(name));
    new DataView(rows[row].buffer).setUint32(uText * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  });
  // WB button: the line's name from each row's own "ISO Button" (0x1bd), ISO → WB.
  if (wbButton) rows.forEach(row => {
    const v = new DataView(row.buffer), record = v.getUint32(0x1bd * 4, true), length = read(record, 1)[0] - 1;
    const iso = String.fromCharCode(...new Uint16Array(read(word(record + 4), length * 2).slice().buffer));
    const name = gr3xWbLineName(iso), text = append(utf16z(name));
    v.setUint32(wbText * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  });
  if (snapButton) rows.forEach(row => {
    const name = 'Snap DOF', text = append(utf16z(name));
    new DataView(row.buffer).setUint32(dofText * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  });
  if (macroButton) rows.forEach((row, r) => {
    const name = GR3X_MACRO_LINE_NAMES[r], text = append(utf16z(name));
    new DataView(row.buffer).setUint32(macroText * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
  });
  // Hold lines: each row's own name of the button (Fn Button 0x1b7, ISO Button 0x1bd, Drive Button
  // 0x1bf, ours for Macro and WB), with that row's word for hold (hold.ts).
  if (holdButtons) rows.forEach((row, r) => {
    const v = new DataView(row.buffer);
    const own = (id: number) => { const record = v.getUint32(id * 4, true), length = read(record, 1)[0] - 1; return String.fromCharCode(...new Uint16Array(read(word(record + 4), length * 2).slice().buffer)); };
    const iso = own(0x1bd);
    const buttons = [own(0x1b7), GR3X_MACRO_LINE_NAMES[r], gr3xWbLineName(iso), iso, own(0x1bf)];
    buttons.forEach((b, k) => {
      const name = gr3xHoldLineName(r, b), text = append(utf16z(name));
      v.setUint32((holdText + k) * 4, append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])])), true);
    });
  });
  if (srCount) GR3X_SR_SPEEDS.forEach((sec, k) => {
    const name = gr3xSrSpeedText(sec), text = append(utf16z(name)), record = append(Uint8Array.from([name.length + 1, 1, 0, 0, ...words([text])]));
    rows.forEach(row => new DataView(row.buffer).setUint32((srText + k) * 4, record, true));
  });
  const messageEntries = filmMessage ? installGr3xFilmMessage({ code, sites, patch }, filmText + 2, features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), features.filmRoll === 'end3', features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') ? (roll!.entries as Record<string, number>).filmRollCheck : 0, features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), rewindButton ? { text: filmText + 4, rewind: roll!.entries.filmRollRewind } : undefined) : {};
  if (setCount && !filmRewind) fail('IIIx settings file: with the film mode\'s Rewind Film');
  const setModel = profile.id.startsWith('gr3x') ? 'gr3x' : 'gr3';
  const settingsEntries = setCount ? { ...installGr3xSettingsSave({ code, append, u32: word }, GR3X_REWIND_MODE, setModel, features.settingsFile?.version ?? ''),
    ...installGr3xSettingsLoad({ code, append, u32: word }, GR3X_REWIND_MODE, setModel) } : {};
  const rewindEntries = filmRewind ? { ...installGr3xFilmRewind({ code, sites, patch }, filmText + 4, filmText + 2, roll!.entries.filmRollRewind,
      setCount ? { question: setText + 1, done: setText + 2, failed: setText + 3, action: (settingsEntries as Record<string, number>).settingsSave,
        load: { question: setText + 5, done: setText + 6, failed: setText + 7, action: (settingsEntries as Record<string, number>).settingsLoad } } : undefined),
    ...(features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') ? installGr3xMenuRebuild({ code, sites, patch }) : {}),
    ...(features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') ? installGr3xFilmFileNames({ code, sites, patch }, (features.filmRoll === 'name2' || features.filmRoll === 'film'), filmCodes) : {}) } : {};
  // T24-AF1: the AF point reset with Mode Memory's Focus.
  if (features.afDim) installGr3xAfDim({ patch, u32: word });
  if (features.afTime) {
    if (features.grainTag !== 'keys' || features.dialProbe || features.playProbe || features.filmProbe || features.srSpeed?.diag || features.formatRewind === 'diag' || features.playLast === 'diag') fail('IIIx AF timing: with the keys tag, without the other probes');
    installGr3xAfTime({ code, patch, u32: word, sites });
  }
  const afResetEntries = { ...(features.afReset ? installGr3xAfReset({ code, sites, patch }) : {}),
    ...(features.afPoint ? installGr3xAfPointMemory({ code, sites, patch, read, append }, afText, memoryU ? uText : undefined,
      { film: !!roll && filmMenu, ...(roll ? { filmRecall: roll.entries.filmRollRecall } : {}), hideStillMovie: movieLines, hideItems: hiddenPlan?.memoryItems ?? [],
        ...(hsPlan ? { hideSettings: { read: gr3xHideMenuRead(), memory: hsPlan.memory } } : {}) }) : {}) };
  const hideMenu = hsCount ? installGr3xHideMenu({ code, append, u32: word }, hsText, (afResetEntries as Record<string, number>).memoryListSetup) : undefined;
  // T23: the movie taken out (test forms vid1.. or noMovie), with or without the film mode.
  const movieEntries = {
    ...(movieTabHidden ? installGr3xHideMovieTab({ code, sites, patch }) : {}),
    ...(movieBlocked ? installGr3xBlockMovie({ code, sites, patch }) : {}),
    // T23b: the Date Imprint line hidden when the film mode brings the date imprint stage only (dateHidden).
    ...(movieLines || dateHidden || rollLock || hiddenPlan || hsPlan ? installGr3xHideLines({ code, sites, patch }, [...(movieLines ? GR3X_HIDDEN_LINES : []), ...(dateHidden ? [GR3X_DATE_MENU_ID] : []), ...(hiddenPlan?.lines ?? [])],
      [...(movieLines ? (movieRenamed ? [GR3X_FN_STILL_MOVIE, GR3X_FN_FRAMERATE] : [GR3X_FN_STILL_MOVIE]) : []), ...(hiddenPlan?.fns ?? [])], rollLock ? GR3X_ROLL_LOCKED_LINES : [], hsPlan ? { lines: hsPlan.lines, fns: hsPlan.fns } : undefined) : {}) };
  const wbOpen = wbButton ? installGr3xWbOpen({ code, append, patch, read, u32: word, sites }) : 0;
  if (features.dialProbe && features.grainTag !== 'keys') fail('IIIx dial probe: with the keys tag');
  // Hold buttons: their filter at the key entry, after the rear dial's when that is off.
  if (features.fnDial && !(holdButtons && features.rearDialOff)) fail('IIIx Fn + front dial: with the Hold buttons and the rear dial off');
  const holdEntries = holdButtons ? installGr3xHoldButtons({ code, patch, u32: word, sites }, topFunction, !!features.rearDialOff, features.fnDial ?? false) : undefined;
  const dialEntries = features.rearDialOff ? installGr3xRearDialOff({ code, patch, u32: word, sites }, features.dialProbe === 'hold' ? 'hold' : features.dialProbe === true, holdEntries?.holdFilter, features.fnDial ? GR3X_HOLD_STATE : undefined)
    : features.dialProbe ? installGr3xDialProbe({ code, patch, u32: word, sites }) : {};
  const grainEntries = features.grainTest ? (features.filmMode ? installGr3xNativeGrainTest({ code, append, patch, u32: word, sites }, features.grainTest) : fail('IIIx native grain: with the film mode')) : {};
  const macroPress = macroButton ? installGr3xMacroPress({ code, append, patch, read, u32: word, sites }) : 0;
  const snapStep = snapButton ? installGr3xSnapDofPress({ code, append, patch, read, u32: word, sites }) : 0;
  if (rewindButton && !(filmRewind && filmMessage && roll)) fail('IIIx Rewind Film button: with the film mode\'s Rewind Film');
  const rewindPress = rewindButton ? installGr3xRewindButton({ code, sites, patch }) : 0;
  if (features.sleepDiag && (!sleepButton || features.grainTag !== 'keys' || features.srSpeed?.diag || features.playProbe || features.dialProbe || features.playLast === 'diag' || features.formatRewind === 'diag' || features.afTime)) fail('IIIx sleep journal: with the sleep button and the keys tag, without the other probes');
  const sleepEntries = sleepButton ? installGr3xSleepButton({ code, sites, patch, u32: word }, !!features.sleepDiag) : undefined;
  const fnEntries = filmFn ? installGr3xFilmAdvanceFn({ code, sites, patch, append, read, u32: word }, filmText + 1, features.filmRoll === 'fn4' ? 'event' : features.filmRoll === 'fn5' ? 'action' : features.filmRoll === 'rt1' ? 'probe' : features.filmRoll === 'fn6' ? 'cancel' : false, features.filmRoll === 'fn7' || features.filmRoll === 'dir1' || features.filmRoll === 'dir2' || features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10' || features.filmRoll === 'dir11' || features.filmRoll === 'dir12' || features.filmRoll === 'dir13' || features.filmRoll === 'dir14' || features.filmRoll === 'end1' || features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film'), features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film') || features.filmRoll === 'clo3' || features.filmRoll === 'clo2' || features.filmRoll === 'clo1' || features.filmRoll === 'end3' || features.filmRoll === 'end2' || features.filmRoll === 'end1' || features.filmRoll === 'dir14' || features.filmRoll === 'dir13' || features.filmRoll === 'dir12' || features.filmRoll === 'dir11' || features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10', filmIcons ? filmIcon + 3 : GR3X_FILM_ADVANCE_ICON, wbOpen ? { open: wbOpen, function: GR3X_WB_FUNCTION, text: GR3X_WB_TEXT, icon: GR3X_WB_ICON,
    ...(macroPress ? { macro: { function: GR3X_MACRO_FUNCTION, text: GR3X_MACRO_TEXT, icon: GR3X_MACRO_ICON, press: macroPress } } : {}),
    ...(snapStep ? { snap: { function: GR3X_DOF_FUNCTION, text: dofText, icon: GR3X_DOF_ICON, press: snapStep } } : rewindPress ? { snap: { function: GR3X_DOF_FUNCTION, text: filmText + 3, icon: filmIcons ? filmIcon + 3 : GR3X_FILM_ADVANCE_ICON, press: rewindPress, first: true } } : {}), ...(sleepEntries ? { sleep: { function: GR3X_SLEEP_FUNCTION, text: GR3X_SLEEP_TEXT, icon: sleepIcon ? filmIcon + 4 : GR3X_SLEEP_ICON, enter: sleepEntries.sleepEnter, arm: sleepEntries.sleepArm } } : {}) } : undefined, rollLock, hiddenPlan?.fns ?? [], hsPlan?.fns ?? []) : {};
  // T-LOCK2: the ADJ lever's locked functions as Off while a roll is loaded; T-HIDE1: hidden ones always.
  if (features.playProbe && (features.grainTag !== 'keys' || features.dialProbe)) fail('IIIx play probe: with the keys tag, without the dial probe');
  if (features.playLast && (((features.playLast === 'diag' || features.playLast === 'files') && (features.playProbe || features.dialProbe || features.grainTag !== 'keys')) || !(features.filmRoll === 'film' || features.filmRoll === 'name2'))) fail('IIIx play last: with the film mode; its diagnostic with the keys tag, without the other key probes');
  const playLastEntries = features.playLast ? installGr3xPlayLast({ code, patch, u32: word, sites }, features.playLast === 'files' ? 'files' : features.playLast === 'diag') : {};
  if (features.srSpeed?.diag && (features.playProbe || features.dialProbe || features.playLast === 'diag' || features.grainTag !== 'keys')) fail('IIIx SR speed: its diagnostic with the keys tag, without the other key probes');
  if (features.formatRewind && (!(features.filmRoll === 'film' || features.filmRoll === 'name2') || !roll?.entries.filmRollCounter || features.srSpeed?.diag || (features.formatRewind === 'diag' && features.grainTag !== 'keys'))) fail('IIIx format rewind: with the film mode, without the SR speed\'s diagnostic');
  const formatEntries = features.formatRewind ? installGr3xFormatRewind({ code, patch, u32: word, sites }, roll!.entries.filmRollCounter, features.formatRewind === 'diag') : {};
  const srSpeedEntries = features.srSpeed ? installGr3xSrSpeed({ code, append, patch, u32: word, sites }, features.srSpeed.seconds, !!features.srSpeed.diag, srText, features.srSpeed.icon ?? false, !!features.srSpeed.hysteresis) : {};
  const playEntries = features.playProbe ? installGr3xPlayProbe({ code, patch, u32: word, sites }, features.playProbe === 'ref') : {};
  const rollLockAdj = rollLock || hiddenPlan?.adj.length || hsPlan?.adj.length ? installGr3xRollLockAdj({ code, sites, patch }, rollLock, hiddenPlan?.adj ?? [], hsPlan?.adj ?? []) : {};
  // T-HIDE1: the hidden ADJ functions out of ADJ Mode Setting's lists (after the soft focus's edit), their values at each load.
  const hiddenValues = hiddenPlan ? installGr3xHiddenValues({ code, patch, u32: word, sites }, hiddenPlan.bytes) : {};
  const wb = wbButton ? installGr3xWbButton({ code, append, patch, read, u32: word, sites }, wbText, GR3X_FN_CUSTOM, macroButton ? macroText : undefined, fn46,
    holdButtons ? GR3X_HOLD_KEYS.map((k, i) => ({ text: holdText + i, setting: k.hold })) : undefined, topFunction) : undefined;
  const textRoots = append(words(rows.map(row => append(row))));
  for (const [low, high] of m.textRootSites) pair(low, high, 3, m.textRoots, textRoots, 'extended IIIx language directory');
  if (GR3X_TEXT_BOUND_IS_COMPARE) m.textBounds.forEach((at, k) => patch(at, GR3X_TEXT_BOUND_WORDS[k], gr3xTextBoundWord(GR3X_TEXT_BOUND_WORDS[k], bound), 'extended IIIx text bound'));
  else for (const at of m.textBounds) patch(at, movWord(3, m.textCount - 1), movWord(3, columns - 1), 'extended IIIx text bound');

  const iconCount = m.iconCount + additions.length + (softFocus ? 1 : 0) + dateIconCount + pictureCount + (pictureSub ? GR3X_FACTORY_PICTURES.length : 0) + (filmIcons ? 4 : 0) + (sleepIcon ? 1 : 0);
  const iconCatalog = new Uint8Array(iconCount * 4);
  iconCatalog.set(read(m.iconRoot, m.iconCount * 4));
  const pixels = additions.map(r => drawRatioIcon(r.ratio));
  let iconOffset = originalIcons.length;
  additions.forEach((r, i) => {
    if (iconOffset % 4) fail('IIIx ICONBIN alignment');
    const descriptor = append(Uint8Array.from([60, 0, 40, 0, ...words([iconOffset / 4])]));
    const id = m.iconCount + i;
    new DataView(iconCatalog.buffer).setUint32(id * 4, descriptor, true);
    iconIds.set(r.id, id); iconOffset += pixels[i].length;
  });
  if (softFocus) {
    const icon = drawSoftFocusIcon();
    if (iconOffset % 4) fail('IIIx ICONBIN alignment');
    const descriptor = append(Uint8Array.from([40, 0, 40, 0, ...words([iconOffset / 4])]));
    new DataView(iconCatalog.buffer).setUint32(softIcon * 4, descriptor, true);
    pixels.push(icon); iconOffset += icon.length;
  }
  if (dateImprint) [[false, false], [true, false], ...(date8 ? [[false, true], [true, true]] : [])].forEach(([long, name], k) => {
    const icon = drawStyleIcon(long, name);
    if (iconOffset % 4) fail('IIIx ICONBIN alignment');
    const descriptor = append(Uint8Array.from([40, 0, 40, 0, ...words([iconOffset / 4])]));
    new DataView(iconCatalog.buffer).setUint32((dateIcon + k) * 4, descriptor, true);
    pixels.push(icon); iconOffset += icon.length;
  });
  if (pictureSub) {
    const dir = readRes(decoded);
    const factory = GR3X_FACTORY_PICTURES.map(path => { const jpeg = resFile(decoded, path, dir); if (!jpeg) fail(`IIIx RES has no ${path}`); return jpeg!; });
    [...factory, ...pictures.map(pic => pic.jpeg)].forEach((jpeg, k) => {
      const icon = gr3xPreview(jpeg);
      if (iconOffset % 4) fail('IIIx ICONBIN alignment');
      const descriptor = append(Uint8Array.from([GR3X_PREVIEW_W & 255, GR3X_PREVIEW_W >> 8, GR3X_PREVIEW_H, 0, ...words([iconOffset / 4])]));
      new DataView(iconCatalog.buffer).setUint32((pictureIcon + k) * 4, descriptor, true);
      pixels.push(icon); iconOffset += icon.length;
    });
  } else pictures.forEach((pic, k) => {
    const icon = gr3xPictureIcon(pic.jpeg);
    if (iconOffset % 4) fail('IIIx ICONBIN alignment');
    const descriptor = append(Uint8Array.from([40, 0, 40, 0, ...words([iconOffset / 4])]));
    new DataView(iconCatalog.buffer).setUint32((pictureIcon + k) * 4, descriptor, true);
    pixels.push(icon); iconOffset += icon.length;
  });
  if (filmIcons) {
    if (filmIcon + 4 + (sleepIcon ? 1 : 0) !== iconCount) fail('IIIx film icons');
    const fnIcon = originalIcons.slice(...((): [number, number] => { const d = new DataView(read(word(m.iconRoot + GR3X_FILM_ADVANCE_ICON * 4), 8).buffer); const o = d.getUint32(4, true) * 4; return [o, o + 6400]; })());
    [...filmTabIcons(), filmAdvanceIcon(fnTile(fnIcon)), ...(sleepIcon ? [sleepModeIcon(fnTile(fnIcon))] : [])].forEach((icon, k) => {
      if (iconOffset % 4) fail('IIIx ICONBIN alignment');
      const descriptor = append(Uint8Array.from([40, 0, 40, 0, ...words([iconOffset / 4])]));
      new DataView(iconCatalog.buffer).setUint32((filmIcon + k) * 4, descriptor, true);
      pixels.push(icon); iconOffset += icon.length;
    });
  }
  const iconRoot = append(iconCatalog);
  for (const [low, r] of m.iconRootSites) pair(low, low + 4, r, m.iconRoot, iconRoot, 'extended IIIx icon directory');
  for (const [at, r] of m.iconBounds) patch(at, movWord(r, m.iconCount - 1), movWord(r, iconCount - 1), 'extended IIIx icon bound');
  const lookup = (ids: Map<number, number>): number => code([...ids].map(([id, value]) =>
    `cmp r1,#${id}; movweq r0,#${value}; bxeq lr;`).join('\n') + 'mov r0,#0;bx lr;');
  const ratioText = lookup(textIds), ratioIcon = lookup(iconIds);
  patch(m.ratioText, 0xe3510000, branchWord(m.ratioText, ratioText), 'ratio identity to IIIx text ID');
  patch(m.ratioIcon, 0xe3510000, branchWord(m.ratioIcon, ratioIcon), 'ratio identity to IIIx icon ID');
  // Fn cycling uses the same menu entries. It does not intercept a physical dial.
  const fnCycle = code(geometry.ratios.map((r, i) =>
    `cmp r0,#${r.id}; moveq r1,#${geometry.ratios[(i + 1) % count].id}; beq selected;`).join('\n') +
    `mov r1,#${geometry.ratios[0].id}; selected:b #${m.fnJoin};`);
  patch(m.fnHook, 0xe5d31000, branchWord(m.fnHook, fnCycle), `Fn cycle through the ${spelled} menu entries`);
  const program = { code, patch, append, next: () => geometry.append.address + ((length + 3) & ~3), menu };
  const imageEntries = installGr3xImageIdentity(program);
  const developEntries = installGr3xDevelopAndPlayback(program);
  const afEntries = installGr3xAutofocus(program);
  const mapEntries = installGr3xMetering(program);
  const liveEntries = installGr3xLiveView(program);
  const rawEntries = installGr3xRawDevelopment(program);
  const shadingEntries = installGr3xShading(program);
  const softEntries = softFocus ? installGr3xAdjSoftFocus({ code, append, patch, word }, softText, softIcon, round10) : {};
  // T-HIDE1: the hidden ADJ functions out of ADJ Mode Setting's lists, after the soft focus's own edit of them.
  if (hiddenPlan) installGr3xHiddenAdjLists({ code, patch, u32: word, sites }, hiddenPlan.adj);
  // T-HSET3: ADJ Mode Setting's lists follow Hide Settings' boxes.
  const hsAdjEntries = hsPlan ? installGr3xHideAdjLists({ code, patch, u32: word, sites }, hsPlan.adj) : {};
  const fullRawEntries = installGr3xFullFrameRaw(program);
  if (dimLightAf) installGr3xDimLightAf(program);
  const endScreen = pictureSub ? installGr3xEndScreen({ code, append, patch, word }, { ...endIds,
    choices: pictures.map(x => x.id!), resources: pictures.map((_, k) => GR3X_JPEG_TABLE_COUNT + k), ...(date8 ? { modeByte: true } : {}),
    ...(round10 ? { r10: { sites, u32: word } } : {}) }) : undefined;
  // Round 8: the names for the date imprint, per look of the stash word: the camera's own (checked
  // against its English texts), films (32 + k) by the names the image-control layer gives.
  const lookNames = date8 ? (() => {
    const en = word(m.textRoots + 1 * 4);
    const cameraText = (index: number) => {
      const desc = word(en + index * 4), n = read(desc, 1)[0], t = read(word(desc + 4), Math.max(0, n - 1) * 2);
      let out = ''; for (let i = 0; i + 1 < n; i++) out += String.fromCharCode(t[2 * i] | (t[2 * i + 1] << 8));
      return out;
    };
    for (const [look, text] of Object.entries(GR3X_FACTORY_LOOK_TEXTS)) if (cameraText(text) !== GR3X_FACTORY_LOOK_NAMES[Number(look)]) fail(`IIIx English name of look ${look}`);
    const films = layer.filmNames ?? [];
    if (films.length > 20) fail('IIIx film names');
    return { ...GR3X_FACTORY_LOOK_NAMES, ...Object.fromEntries(films.map((n, k) => [GR3X_STASH_FILM + k, n])) } as Record<number, string>;
  })() : undefined;
  const dateEntries = dateImprint || pictureCount ? {
    ...(endScreen ?? {}),
    ...installGr3xMenuAdditions({ code, append, patch, word, read }, { ...(dateImprint ? { date: dateIds, dateForm } : {}),
      ...(pictureCount && !pictureSub ? { picture: pictureIds } : {}),
      ...(endScreen ? { endScreen: { typeText: endIds.typeText, pictureText: endIds.pictureText, lineType: endScreen.endScreenLineType, linePicture: endScreen.endScreenLinePicture } } : {}),
      ...(round7 ? { onOffText: true } : {}), ...(date8 ? { round8: true } : {}), ...(round10 ? { zeroFillDone: true } : {}),
      ...(roll && filmMenu ? { film: { text: filmText, set: roll.entries.filmMenuSet, isCurrent: roll.entries.filmMenuIsCurrent, visible: roll.entries.filmMenuVisible,
        ...(filmRewind ? { rewind: { id: GR3X_FILM_REWIND_ID, text: filmText + 3, visible: roll.entries.filmRewindVisible, dialog: GR3X_FOLDER_DIALOG_ID, mode: GR3X_REWIND_MODE, menu: GR3X_MENU_IDS,
          ...(setCount ? { save: { id: GR3X_SETTINGS_ID, text: setText, after: hsCount ? GR3X_HSET_ID : GR3X_HSET_AFTER, load: { id: GR3X_SETTINGS_LOAD_ID, text: setText + 4 } } } : {}) } } : {}),
        ...(filmTab ? { tab: { entry: GR3X_MOVIE_ENTRY_IMAGE, movie: GR3X_MOVIE_TAB, visible: roll.entries.filmMenuVisible, title: filmText + 5, icons: [filmIcon, filmIcon + 1, filmIcon + 2] as const } } : {}) } } : {}), ...(wb ? { fnLines: wb.lines } : {}),
      ...(hideMenu ? { hideMenu: { id: GR3X_HSET_ID, after: GR3X_HSET_AFTER, text: hsText, opens: GR3X_MEMORY_ID, factoryPrefix: hideMenu.factoryPrefix } } : {}) }),
    ...(dateImprint ? installGr3xDateImprintStage({ code, append, patch, word, read },
      round7 ? { stash: GR3X_HALATION_STASH, monoFilms: layer.monoFilms ?? [], ...(lookNames ? { names: lookNames } : {}), ...(round10 ? { r10: true } : {}), ...(features.grainTag ? { grainTags: features.grainTag } : {}), ...(features.grain && round10 ? { photo: GR3X_PHOTO_WORD } : {}) } : undefined,
      probeEntries?.filmProbeTime ?? (messageEntries as Record<string, number>).filmProbeTime, probe?.exposure ?? (roll && (features.filmRoll === 'end2' || features.filmRoll === 'end3' || features.filmRoll === 'clo1' || features.filmRoll === 'clo2' || features.filmRoll === 'clo3' || features.filmRoll === 'clo4' || features.filmRoll === 'msg1' || features.filmRoll === 'rwd1' || features.filmRoll === 'hide1' || features.filmRoll === 'card1' || features.filmRoll === 'card2' || features.filmRoll === 'card3' || features.filmRoll === 'vid1' || features.filmRoll === 'vid2' || features.filmRoll === 'vid3' || features.filmRoll === 'vid4' || features.filmRoll === 'tab1' || features.filmRoll === 'name1' || (features.filmRoll === 'name2' || features.filmRoll === 'film')) ? GR3X_MESSAGE_CLEAR + GR3X_REVIEW_ARM_CLEAR + GR3X_ADVANCE_ONCE_CLEAR + roll.exposure : roll && features.filmRoll === 'fn6' ? GR3X_CANCEL_CLEAR + roll.exposure : roll && (features.filmRoll === 'dir3' || features.filmRoll === 'dg1' || features.filmRoll === 'dg2' || features.filmRoll === 'dg3' || features.filmRoll === 'dir4' || features.filmRoll === 'dir5' || features.filmRoll === 'dir6' || features.filmRoll === 'dir7' || features.filmRoll === 'dir8' || features.filmRoll === 'dir9' || features.filmRoll === 'dir10' || features.filmRoll === 'dir11' || features.filmRoll === 'dir12' || features.filmRoll === 'dir13' || features.filmRoll === 'dir14' || features.filmRoll === 'end1') ? GR3X_REVIEW_ARM_CLEAR + GR3X_ADVANCE_ONCE_CLEAR + roll.exposure : roll && (features.filmRoll === 'fn7' || features.filmRoll === 'dir1' || features.filmRoll === 'dir2') ? GR3X_REVIEW_ARM_CLEAR + roll.exposure : roll?.exposure), dateHidden) : {}),
    ...(pictureCount ? installGr3xPictureStage({ code, append, patch, word, read }, pictureCount, { pick: !pictureSub }) : {}) } : {};
  // Round 7 without films: the look word for the date imprint (the image-control layer's
  // development adapter writes it when there are films), and the settings guard.
  const lookEntries = round7 && !layer.looksFollow ? (() => {
    const out: Record<string, number> = {};
    if (dateImprint) {
      // ldrb r2,[r3,#0x77c] (the frame's look): also store look | 0x10000 (level 0: no halation).
      // Round 8: in RAW development also the orientation and the look of the picture (datestamp.ts).
      const stash = date8 ? code(`push {r0,r1,r4,r5,ip,lr};mrs r0,cpsr;ldrb r2,[r3,#0x77c];orr r4,r2,#0x10000;
        movw r5,#${GR3X_HALATION_STASH & 0xffff};movt r5,#${GR3X_HALATION_STASH >>> 16};str r4,[r5];${(round10 ? gr3xRawDevelopmentWordsR10 : gr3xRawDevelopmentWords)('r1', 'r4', 'r5', 'ip')}
        msr cpsr_f,r0;pop {r0,r1,r4,r5,ip,lr};b #${GR3X_DEVELOP_LOOK_READ + 4};`)
        : code(`push {r0,r1};mrs r0,cpsr;ldrb r2,[r3,#0x77c];orr r1,r2,#0x10000;push {r2};
        movw r2,#${GR3X_HALATION_STASH & 0xffff};movt r2,#${GR3X_HALATION_STASH >>> 16};str r1,[r2];pop {r2};msr cpsr_f,r0;pop {r0,r1};b #${GR3X_DEVELOP_LOOK_READ + 4};`);
      patch(GR3X_DEVELOP_LOOK_READ, 0xe5d3277c, branchWord(GR3X_DEVELOP_LOOK_READ, stash), 'date imprint: the look of the picture, for the steps after development');
      if (!sites.some(s => s.address === GR3X_ZERO_FILL_END))
        patch(GR3X_ZERO_FILL_END, GR3X_GAP, GR3X_HEAP_BASE, 'start-up zero fill reaches the heap base (clears the added RAM words)');
      out.lookStash = stash;
    }
    // Round 8: the Image Control order and hidden looks of the camera's own looks (with films the
    // image-control layer installs them).
    const layout = features.lookLayout && !isGr3xFactoryLayout(features.lookLayout, 0) ? features.lookLayout : undefined;
    if (features.lookLayout) validateGr3xLookLayout(features.lookLayout, 0);
    const layoutEntries = layout ? installGr3xLookLayout({ code, append, patch, u32: word, read }, layout, 0) : {};
    const guardOptions = { films: 0, maxRatio: gr3xMaxId(menu), ...(layout ? { hidden: layout.hidden, order: layout.order } : {}), ...(round10 && softFocus ? { softFocusR10: true } : {}), ...(round10 && features.srGuard && !features.srSpeed ? { srClamp: true } : {}), ...((afResetEntries as Record<string, number>).memoryURecall ? { recallAfter: (afResetEntries as Record<string, number>).memoryURecall } : roll ? { recallAfter: roll.entries.filmRollRecall } : {}) };
    return { ...out, ...layoutEntries, ...(round10 ? installGr3xGuardR10({ code, patch, u32: word, sites }, guardOptions) : installGr3xGuard({ code, patch, u32: word }, guardOptions)) };
  })() : {};
  // The film roll's Save Interim Images rides on the guard's recall hook: no guard, no build.
  // With films (T23) the image-control layer installs the guard and passes it filmRollRecall.
  if (roll && !layer.looksFollow && !('guardRecall' in lookEntries)) fail('IIIx film roll: the settings guard (round 7 without films)');
  const payload = new Uint8Array((length + 3) & ~3);
  let at = 0; for (const part of parts) { payload.set(part, at); at += part.length; }
  const iconAddition = new Uint8Array(iconOffset - originalIcons.length);
  at = 0; for (const px of pixels) { iconAddition.set(px, at); at += px.length; }
  return {
    schema: 1, kind: 'gr3x-adj-patchset' as const, profile: profile.id,
    originalRtosSha256: profile.rtosSha256, originalLength: p.rtosLength, base: BASE,
    sites, append: { address: geometry.append.address, bytes: hex(payload) }, geometry,
    entries: { ...geometry.entries, ...(holdEntries ?? {}), ...playEntries, ...playLastEntries, ...srSpeedEntries, ...formatEntries, ...rollLockAdj, ...hiddenValues, ...scaffold, ratioText, ratioIcon, fnCycle, ...imageEntries, ...developEntries, ...afEntries, ...mapEntries, ...liveEntries, ...messageEntries, ...rawEntries, ...shadingEntries, ...fullRawEntries, ...softEntries, ...dateEntries, ...lookEntries, ...(probeEntries ?? {}), ...fnEntries, ...rewindEntries, ...movieEntries, ...afResetEntries, ...(hideMenu?.entries ?? {}), ...hsAdjEntries, ...settingsEntries, ...(filmIcons ? { filmIconBase: filmIcon } : {}), ...(wb ? { ...wb.entries, wbOpen, ...(macroPress ? { macroPress } : {}), ...(snapStep ? { snapStep } : {}), ...(rewindPress ? { rewindPress } : {}) } : {}), ...grainEntries, ...dialEntries },
    catalogs: { order, textRoots, textColumns: columns, iconRoot, iconCount },
    adjSoftFocus: softFocus,
    dateImprint: dateImprint ? { ...dateIds, form: dateForm, ...(round7 ? { iconOff: 296, iconOn: 297 } : {}), ...(lookNames ? { names: lookNames } : {}) } : undefined,
    round7,
    ...(round8 ? { round8 } : {}), ...(round9 ? { round9 } : {}), ...(round10 ? { round10 } : {}), ...(dimLightAf ? { dimLightAf } : {}), ...(round10 && features.srGuard && !features.srSpeed ? { srGuard: true } : {}), ...(filmProbe ? { filmProbe: features.filmProbe } : {}), ...(filmRoll ? { filmRoll: features.filmRoll } : {}), ...(features.filmMode ? { filmCodes } : {}), ...(dateHidden ? { dateHidden } : {}), ...(features.afReset ? { afReset: true } : {}), ...(features.afDim ? { afDim: true } : {}), ...(features.afPoint ? { afPoint: true } : {}), ...(memoryU ? { memoryU: true } : {}), ...(wbButton ? { wbButton: true } : {}), ...(macroButton ? { macroButton: true } : {}), ...(snapButton ? { snapDof: true } : {}), ...(holdButtons ? { holdButtons: true } : {}), ...(rewindButton ? { rewindButton: true } : {}), ...(sleepButton ? { sleepButton: true } : {}), ...(features.sleepDiag ? { sleepDiag: true } : {}), ...(features.fnDial ? { fnDial: features.fnDial } : {}), ...(rollLock ? { rollLock: true } : {}), ...(features.playProbe ? { playProbe: features.playProbe } : {}), ...(features.playLast ? { playLast: features.playLast } : {}), ...(features.srSpeed ? { srSpeed: { ...features.srSpeed } } : {}), ...(features.formatRewind ? { formatRewind: features.formatRewind } : {}), ...(hiddenPlan ? { hiddenSettings: { ...features.hiddenSettings } } : {}), ...(features.grainTest ? { grainTest: [...features.grainTest] } : {}), ...(features.grain ? { grain: true } : {}), ...(features.grainSoftware ? { grainSoftware: true } : features.grain ? { grainNative: true } : {}), ...(features.grainTag ? { grainTag: features.grainTag } : {}), ...(features.dialProbe ? { dialProbe: features.dialProbe } : {}), ...(features.rearDialOff ? { rearDialOff: true } : {}),
    ...(round8 && !layer.looksFollow && features.lookLayout && !isGr3xFactoryLayout(features.lookLayout, 0) ? { lookLayout: { order: [...features.lookLayout.order], hidden: [...features.lookLayout.hidden] } } : {}),
    pictures: pictureCount ? (pictureSub ? { form: 'submenu' as const, count: pictureCount, ...endIds, names: pictures.map((_, k) => endIds.factoryText + 1 + k),
      factoryIcons: [...endIds.factoryIcons], icons: [...endIds.icons], choices: pictures.map(x => x.id!) }
      : { ...pictureIds, count: pictureCount, names: [...pictureIds.names], icons: [...pictureIds.icons] }) : undefined,
    iconAddition: { originalLength: originalIcons.length, originalSha256: await sha256Hex(originalIcons), bytes: hex(iconAddition) },
    ratios: geometry.ratios.map(r => ({ ...r, textId: textIds.get(r.id)!, iconId: iconIds.get(r.id)! })),
    menu: menu.map(r => ({ ...r })),
    firmwareGenerated: false, hardwareTested: false, rearDialPatched: false,
    blockers: ['physical update and camera startup', 'power-cycle and U-mode storage',
      'real ADJ rendering, AF/AE/ISP, JPEG/RAW capture and playback'],
  };
}
