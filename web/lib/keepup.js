// Auto, the first choice of "Drawn at" (WB-51): whether the preview of a playing video keeps up with it, and the next
// smaller size to draw it at when it does not. A pure module: it is told what happened, each with its time in
// milliseconds, and has no clock and no page of its own, so that node tests it with no browser.
//
// The judgment (every figure guessed, WB-51):
// - It is fed once a new frame has been drawn, with the count of frames the video has shown by then.
// - Judged play starts SETTLE after play starts, after a seek, after the tab is shown again and after a change of size,
//   and stops at a pause, a seek and the tab hidden. Only frames drawn in judged play count.
// - The frames shown and drawn are counted from an anchor, a feed: the later of the first feed after the play started
//   (so that the slow first frame of a new size is never counted) and the last feed at or before the end of SETTLE (so
//   that a page drawing fewer than one frame a second is judged at the end of the draw in progress SPAN after it).
// - A judgment is made at a feed SPAN or more after the anchor, over the feeds of at most the last WINDOW.
// - It steps down when the page drew under STEP_SHARE of the frames shown and under STEP_RATE new frames a second.
//   Five in six or more never steps; under half and under 10 a second always does.

export const RUNGS = [1280, 960, 640, 480]; // the caps Auto draws at on the longer side, from its first
export const SETTLE = 1000; // milliseconds after a start in which nothing is judged
export const SPAN = 2000; // the shortest stretch of judged play a judgment is made over
export const WINDOW = 3000; // the longest
export const STEP_SHARE = 2 / 3; // steps down when the page draws under this share of the frames shown
export const STEP_RATE = 20; // and under this many new frames a second
export const ASSUMED_FPS = 30; // a browser that cannot count the frames shown: the video's time moved, at this rate

/** The longer side a video of `width` by `height` is drawn at under a cap of `cap` pixels. */
export function drawnSide(width, height, cap) {
  const side = Math.max(width, height);
  return cap > 0 ? Math.min(side, cap) : side;
}

/**
 * The next rung below `cap` that draws the video smaller, or null: a rung the video is within is no step, and there is
 * none below 480.
 */
export function nextCap(width, height, cap) {
  const now = drawnSide(width, height, cap);
  for (const rung of RUNGS) if (rung < now) return rung;
  return null;
}

/**
 * The judgment of one playing video. Its methods take the time `t` in milliseconds. `frame` is fed once a new frame
 * has been drawn, with `presented` the count of frames the video has shown (`presentedFrames`) or, where the browser
 * cannot say, null and `mediaTime` the video's time in seconds; it answers true when the page has fallen behind.
 * A true answer starts the judgment again, as a change of size does.
 */
export function createKeepUp() {
  let playing = false;
  let hidden = false;
  let startedAt = null; // the time of the start of the run judged now, or null when nothing is judged
  let feeds = []; // the feeds of the run since its anchor: { t, shown }
  let firstSeen = false; // whether the run has had its first feed

  const start = (t) => {
    feeds = [];
    firstSeen = false;
    startedAt = playing && !hidden ? t : null;
  };

  const shownCount = (presented, mediaTime) => (typeof presented === 'number' && Number.isFinite(presented)
    ? presented
    : (Number.isFinite(mediaTime) ? mediaTime * ASSUMED_FPS : null));

  return {
    play(t) { playing = true; start(t); },
    pause(t) { playing = false; start(t); },
    seek(t) { start(t); },
    hide(t) { hidden = true; start(t); },
    show(t) { hidden = false; start(t); },
    resized(t) { start(t); },
    get judging() { return startedAt !== null; },

    frame(t, { presented = null, mediaTime = NaN } = {}) {
      if (startedAt === null) return false;
      const shown = shownCount(presented, mediaTime);
      if (shown === null) return false;
      const point = { t, shown };
      const first = !firstSeen;
      firstSeen = true;
      if (first) { feeds = [point]; return false; } // the first frame after a start may be slow: it is the anchor at the earliest
      if (t <= startedAt + SETTLE) {
        feeds = [point]; // still in the settle: the anchor moves on to the newest feed at or before its end
        return false;
      }
      feeds.push(point);
      // The window: the oldest feed kept is the newest one that leaves at least WINDOW behind `t`, or the anchor.
      while (feeds.length > 2 && t - feeds[1].t >= WINDOW) feeds.shift();
      const from = feeds[0];
      const span = t - from.t;
      if (span < SPAN) return false;
      const drawn = feeds.length - 1;
      const seen = Math.max(drawn, point.shown - from.shown);
      const share = seen > 0 ? drawn / seen : 1;
      const rate = drawn / (span / 1000);
      if (share < STEP_SHARE && rate < STEP_RATE) {
        start(t);
        return true;
      }
      return false;
    },
  };
}
