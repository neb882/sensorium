// Auto, the first choice of "Drawn at" (WB-51): whether the preview of a playing video keeps up with it, and the next
// smaller size to draw it at when it does not. A pure module: it is told what happened, each with its time in
// milliseconds, and has no clock and no page of its own, so that node tests it with no browser.
//
// The judgment (every figure guessed, WB-51):
// - It is fed as a new frame of the playing video is about to be drawn, with the count of frames the video has shown by
//   then (`presentedFrames`, read at that moment). Each feed after the first marks a draw finished.
// - Judged play starts SETTLE after play starts, after a seek, after the tab is shown again and after a change of size,
//   and stops at a pause, a seek and the tab hidden.
// - The frames shown and drawn are counted from an anchor, a feed. After play starts or the tab is shown it is the first
//   feed after it. After a change of size or a seek it is the second, since a new size and a seek back make a new
//   session, whose first frame is slow. A feed at or before the end of SETTLE moves the anchor on to it.
// - A judgment is made at a feed SPAN or more after the anchor, over the feeds of at most the last WINDOW. So a page that
//   draws fewer than one frame a second is judged as the draw in progress 3 seconds into judged play ends.
// - It steps down when the page drew under STEP_SHARE of the frames shown and under STEP_RATE new frames a second, and the
//   frame about to be drawn is drawn smaller. Five in six or more never steps; under half and under 10 a second always does.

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
 * The judgment of one playing video. Its methods take the time `t` in milliseconds. `frame` is fed as a new frame is
 * about to be drawn, with `presented` the count of frames the video has shown (`presentedFrames`) or, where the browser
 * cannot say, null and `mediaTime` the video's time in seconds; it answers true when the page has fallen behind, and the
 * frame is then drawn smaller. A true answer starts the judgment again, as a change of size does.
 */
export function createKeepUp() {
  let playing = false;
  let hidden = false;
  let startedAt = null; // the time of the start of the run judged now, or null when nothing is judged
  let feeds = []; // the feeds of the run since its anchor: { t, shown }
  let skip = 0; // feeds still to pass over before the anchor: 1 for the slow first draw of a new session

  // `fresh`: a new session, whose first draw is passed over.
  const start = (t, fresh = true) => {
    startedAt = playing && !hidden ? t : null;
    skip = fresh ? 1 : 0;
    feeds = [];
  };

  const shownCount = (presented, mediaTime) => (typeof presented === 'number' && Number.isFinite(presented)
    ? presented
    : (Number.isFinite(mediaTime) ? mediaTime * ASSUMED_FPS : null));

  return {
    play(t) { playing = true; start(t, false); },
    pause(t) { playing = false; start(t); },
    seek(t) { start(t); },
    hide(t) { hidden = true; start(t); },
    show(t) { hidden = false; start(t, false); },
    resized(t) { start(t); },
    get judging() { return startedAt !== null; },

    frame(t, { presented = null, mediaTime = NaN } = {}) {
      if (startedAt === null) return false;
      const shown = shownCount(presented, mediaTime);
      if (shown === null) return false;
      const point = { t, shown };
      if (skip > 0) { skip -= 1; return false; } // the start of the slow first draw of a new session
      if (!feeds.length || t <= startedAt + SETTLE) {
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
        start(t); // the caller draws this frame smaller, in a new session: this feed is its slow first draw's start,
        skip = 0; // so the next is the anchor
        return true;
      }
      return false;
    },
  };
}
