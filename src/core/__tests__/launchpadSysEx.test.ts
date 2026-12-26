import { describe, expect, it } from 'vitest';
import {
  buildLaunchpadFaderSetupSysEx,
  buildLaunchpadLayoutSysEx,
  buildLaunchpadNoteOnLed,
  buildLaunchpadProgrammerModeSysEx,
  buildLaunchpadRgbSysEx,
  buildLaunchpadTextScrollSysEx,
  LAUNCHPAD_MINI_MK3_SYSEX_HEADER,
  padGridToLaunchpadNote,
} from '../midi/profiles/launchpadMiniMk3';

describe('Launchpad Mini [MK3] SysEx protocol', () => {
  it('uses exact Novation header F0 00 20 29 02 0D and terminates with F7', () => {
    expect([...LAUNCHPAD_MINI_MK3_SYSEX_HEADER]).toEqual([0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d]);
    const progOn = buildLaunchpadProgrammerModeSysEx(true);
    expect(progOn).toEqual([0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d, 0x0e, 0x01, 0xf7]);

    const liveRestore = buildLaunchpadProgrammerModeSysEx(false);
    expect(liveRestore).toEqual([0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d, 0x0e, 0x00, 0xf7]);
  });

  it('builds SysEx 0x03 RGB pad lighting and clamps channels to 0..127', () => {
    const msg = buildLaunchpadRgbSysEx([
      { note: padGridToLaunchpadNote(0, 0), color: { r: 200, g: 64, b: -5 } },
    ]);
    expect(msg).toEqual([0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d, 0x03, 0x03, 11, 127, 64, 0, 0xf7]);
  });

  it('builds Note On LED messages for Ch1 static, Ch2 flashing, and Ch3 pulsing', () => {
    expect(buildLaunchpadNoteOnLed(11, 45, 'static')).toEqual([0x90, 11, 45]);
    expect(buildLaunchpadNoteOnLed(11, 5, 'flashing')).toEqual([0x91, 11, 5]);
    expect(buildLaunchpadNoteOnLed(11, 21, 'pulsing')).toEqual([0x92, 11, 21]);
  });

  it('builds SysEx 0x07 scrolling ASCII text banner', () => {
    const msg = buildLaunchpadTextScrollSysEx('BBS', {
      loop: false,
      speed: 12,
      color: { r: 0, g: 120, b: 127 },
    });
    expect(msg.slice(0, 13)).toEqual([
      0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d, 0x07, 0x00, 12, 0x01, 0, 120, 127,
    ]);
    expect(msg.slice(13)).toEqual([66, 66, 83, 0xf7]); // "BBS" + F7
  });

  it('builds SysEx 0x01 DAW vertical fader setup and 0x00 layout switch', () => {
    const faders = buildLaunchpadFaderSetupSysEx(
      [{ index: 0, ccNumber: 21, colorIndex: 37, bipolar: false }],
      'vertical'
    );
    expect(faders).toEqual([0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d, 0x01, 0x00, 0x00, 0, 0, 21, 37, 0xf7]);
    expect(buildLaunchpadLayoutSysEx('faders')).toEqual([
      0xf0, 0x00, 0x20, 0x29, 0x02, 0x0d, 0x00, 0x0d, 0xf7,
    ]);
  });
});
