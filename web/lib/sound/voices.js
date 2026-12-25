// The four LibriVox readings that recorded phrases are cut from (AU-12; AU-08 in the Python): which profiles need them,
// and how the page reads them. They are read from `sounds/voices/` by relative URL, only when a profile can play a voice
// (an entry of the voices or of the misheard phrases whose amount is above 0 at some intensity, or a slider set above 0),
// decoded at 24000 a second without resampling, once a page, and handed to the sound worker. What a visitor loads into the page stays on their device; these four files are the
// site's own (credited in `sounds/voices/SOURCES.md`). Nothing here makes sound.

import { RECORDINGS, FILE_RATE } from './auditory-hallucination.js';

/** Where the readings are, relative to this file. */
export const FOLDER = new URL('../../sounds/voices/', import.meta.url);

// The sound effects whose phrases can be cut from the readings: the voices, and the misheard phrases (AU-14).
const READERS = new Set(['auditory-hallucination', 'auditory-misinterpretation']);

/**
 * True when the sound entries of `profile` can play a phrase cut from the readings: an `auditory-hallucination` or
 * `auditory-misinterpretation` entry whose `amount` is above 0 at some point of its curve or of a wave's depth, or that a
 * slider has set above 0 (`fixed` is one object of hand-set values for each entry). Every phrase of both is cut from the
 * readings (AU-18; until then a parameter, `recorded`, chose between them and phrases made in code, and this read it). The
 * profile's `closed.sound` (AU-28) is looked at too: no slider moves it.
 */
export function usesRecorded(profile, fixed = []) {
  const plays = (use, held) => {
    if (!READERS.has(use.effect.name)) return false;
    if (held !== undefined) return held > 0;
    return Boolean(use.curves.amount?.some(([, y]) => y > 0) || use.waves?.amount?.some((wave) => wave.depth.some(([, y]) => y > 0)));
  };
  return (profile?.sound ?? []).some((use, place) => plays(use, fixed[place]?.amount)) || (profile?.closed?.sound ?? []).some((use) => plays(use));
}

/**
 * A decoded reading as the Python reads it. The readings are 16-bit FLAC, so each sample is a whole number over 32768 (the
 * Python, through ffmpeg, divides by 32768). Chrome's decoder divides a positive sample by 32767 and a negative one by 32768
 * (measured, AU-12), which makes a positive sample 1.00003 times too large. Which division a decoder made is found once for
 * the whole reading, from the positive samples: the one whose whole numbers the samples lie nearer to (over a whole reading
 * the two differ by hundreds of times the float's rounding). Each sample is then put back on the whole number over 32768 that
 * it came from. A decoder that divides by 32768 gives itself back. A new Float32Array.
 */
export function wholeSteps(samples) {
  let by32768 = 0, by32767 = 0;
  for (const x of samples) {
    if (!(x > 0)) continue;
    by32768 += Math.abs(x * 32768 - Math.round(x * 32768));
    by32767 += Math.abs(x * 32767 - Math.round(x * 32767));
  }
  const divisor = by32767 < by32768 ? 32767 : 32768;
  return Float32Array.from(samples, (x) => Math.round(x * (x > 0 ? divisor : 32768)) / 32768);
}

/**
 * Reads and decodes the four readings: a list of Float32Array, in the order of `RECORDINGS`, one channel each at
 * `FILE_RATE`, each sample the whole number of 16 bits over 32768 that the Python reads (`wholeSteps`). Throws, with the reason in words, when one cannot be read or is not one channel of 24000 a second.
 */
export async function readVoices(fetcher = fetch) {
  const out = [];
  for (const [file] of RECORDINGS) {
    let bytes;
    try {
      const response = await fetcher(new URL(file, FOLDER));
      if (!response.ok) throw new Error(`the answer was ${response.status}`);
      bytes = await response.arrayBuffer();
    } catch (error) {
      throw new Error(`${file} could not be read (${error.message})`);
    }
    let decoded;
    try {
      decoded = await new OfflineAudioContext(1, 1, FILE_RATE).decodeAudioData(bytes);
    } catch {
      throw new Error(`${file} could not be decoded by this browser`);
    }
    if (decoded.sampleRate !== FILE_RATE || decoded.numberOfChannels !== 1 || decoded.length < 2 * FILE_RATE) {
      throw new Error(`${file} did not decode to one channel of ${FILE_RATE} samples a second`);
    }
    out.push(wholeSteps(decoded.getChannelData(0)));
  }
  return out;
}
