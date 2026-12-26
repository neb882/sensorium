// The sound of a saved video, before its encoder (WB-28, WB-73): the decoded sound cut to the picture's length, levelled and changed as
// the page plays it. `lib/save-video.js` exports both names again. It is a file of its own so that the save's worker
// (`save-worker.js`) loads this and not the whole of the save: it imports nothing from the save.
import { renderSound, MOST_CHANNELS } from './render.js';
import { level } from './guard.js';

// Changed sound is written this much under the guard's caps in a lossy file: 0.25 dB, the command line's `LOSSY_MARGIN`
// (sensorium/io.py), measured once there to bring every Opus and AAC file it tried back under the caps.
export const LOSSY_MARGIN = 10 ** (-0.25 / 20);

/** Whether the profile of `change` has anything to change the sound by, and the visitor has it on. */
const changes = (change) => Boolean(change?.on && (change.profile?.sound?.length || change.profile?.closed?.sound?.length));

/**
 * Whether `soundToWrite` has to read the sound's samples. Where it has not, the sound is handed back as it is: more than two channels, no
 * length, or levelling unticked and nothing to change.
 */
export const readsSamples = (buffer, length, change) => buffer.numberOfChannels <= MOST_CHANNELS && length > 0 && ((change?.level ?? true) || changes(change));

/**
 * The samples to put in the file: the decoded sound's first `length` samples of at most two channels, as 32-bit planes,
 * levelled where `change.level` is true (AU-16; on unless it says false), and changed as `change` says ({ profile,
 * intensity, fixed, rise, fall, on, level }, the sound as the page plays it, over one pass: WB-38) where the profile changes the sound and `on` is true.
 * `buffer` has what is used of an AudioBuffer: `numberOfChannels`, `sampleRate` and `getChannelData`.
 * Returns { planes, changed, gain }: `changed` is 'changed' (by the profile), 'levelled' (levelling alone raised it) or
 * false, and `gain` the levelling's gain, 1 for none.
 */
export function soundToWrite(buffer, length, change, recordings = null) {
  const channels = Math.min(MOST_CHANNELS, buffer.numberOfChannels);
  const cut = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c).subarray(0, length));
  if (!readsSamples(buffer, length, change)) return { planes: cut, changed: false, gain: 1 };
  const levelled = (change?.level ?? true) ? level(cut.map((x) => Float64Array.from(x)), buffer.sampleRate) : { samples: null, gain: 1 };
  const down = (samples) => samples.map((x) => Float32Array.from(x, (v) => v * LOSSY_MARGIN));
  const plain = levelled.gain > 1 ? { planes: down(levelled.samples), changed: 'levelled', gain: levelled.gain } : { planes: cut, changed: false, gain: 1 };
  if (!changes(change)) return plain;
  const start = levelled.samples ?? cut.map((x) => Float64Array.from(x));
  const result = renderSound(start, buffer.sampleRate, change.profile, change.intensity, { fixed: change.fixed ?? [], rise: change.rise ?? 0, fall: change.fall ?? 0, pictureFixed: change.pictureFixed ?? [], version: change.version ?? 0, recordings, settle: change.profile.settle ?? null });
  if (!result.changed) return plain;
  return { planes: down(result.samples), changed: 'changed', gain: levelled.gain };
}
