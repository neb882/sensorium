// What the page tells an iPhone its sound is for (AU-24), by `navigator.audioSession.type`, where the browser has one. Web Audio
// follows an iPhone's ring switch unless the page says that it plays media: on silent the picture would change and nothing be
// heard, with no word of why. It helps from iOS 17 on (WebKit bug 237322). Not tried on a phone.
//
//   - `playback` from a press that lets the sound start (`sayPlaying`), and only from inside a press: saying it stops the sound
//     of other apps, and the player asks for its sound with no press too, on a later visit and from timers.
//   - `play-and-record` for as long as a microphone is heard (`sayHearing`), during which `playback` is not said; then `playback`,
//     and only where this module had said `play-and-record` (`doneHearing`).
//
// A browser without `audioSession`, or one that throws, goes on as before.

let listener = null; // the Microphone that is heard, or null

function say(type) {
  try {
    if (navigator.audioSession) navigator.audioSession.type = type;
  } catch { /* the page goes on as it was */ }
}

/** The visitor's press lets the sound start. Outside a press, or while a microphone is heard, nothing is said. */
export function sayPlaying() {
  if (listener === null && navigator.userActivation?.isActive) say('playback');
}

/** `who` is about to be made and heard. */
export function sayHearing(who) {
  listener = who;
  say('play-and-record');
}

/** `who` is no longer heard. Nothing is said for one that is not the one heard: one stopped twice, or stopped late, after the next was made. */
export function doneHearing(who) {
  if (listener !== who) return;
  listener = null;
  say('playback');
}
