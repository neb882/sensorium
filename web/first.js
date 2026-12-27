// What the page does before its modules are there (PF-05). It is a plain script, loaded before them, and holds only what a visitor can
// meet in the first second; `app.js` takes everything over once it can act.
//
// - It asks for every module the page will need at once. The browser finds a module's own imports only once it has read it, so a deep
//   chain of them came one round trip after another. The links are put in from here and not from the markup: there they shared the
//   line with the style sheet, and the first paint waited for them. They go in once the first picture is there, for the same reason,
//   and with them the lists and the drafts `app.js` reads as it starts. The pictures on the substances' buttons are asked for by `app.js`, once
//   the page can act: asked for here they had the line before the modules, and the page could act half a second later.
// - A visitor whose answer to the flash notice is not kept meets the notice at once, with the focus and the Escape key `app.js` gives it. An
//   answer given before the page can act is kept in `data-answer`, and the page plays as soon as it can, with no second press.
// - Where `app.js` or a module of it does not come, or stops before it answers the presses, the page would stand there and answer nothing. It says
//   so instead, as `stop()` of `app.js` does. (A browser that knows no modules is told by `no-modules.js`.)
// - A later visit that opens with "None", or with Tune open, has that layout from the first paint.
//
// The list is written by `node tools/first_visit.mjs --modules`: run it after a module is added or taken away.
(() => {
  const MODULES = [
    'effects/adrift.js',
    'effects/after-images.js',
    'effects/apparitions.js',
    'effects/blinks.js',
    'effects/brightness-alteration.js',
    'effects/chromatic-aberration.js',
    'effects/climbing-figures.js',
    'effects/closed-forms.js',
    'effects/colour-cells.js',
    'effects/colour-enhancement.js',
    'effects/colour-shifting.js',
    'effects/colour-suppression.js',
    'effects/contrast.js',
    'effects/corridor.js',
    'effects/dark-edge.js',
    'effects/double-vision.js',
    'effects/drifting.js',
    'effects/environmental-patterning.js',
    'effects/external-hallucination.js',
    'effects/frame-rate-suppression.js',
    'effects/geometry.js',
    'effects/hanging-lights.js',
    'effects/index.js',
    'effects/insects.js',
    'effects/internal-hallucination.js',
    'effects/jolts.js',
    'effects/long-shadows.js',
    'effects/magnification.js',
    'effects/melting.js',
    'effects/nystagmus.js',
    'effects/object-alteration.js',
    'effects/peripheral-information-misinterpretation.js',
    'effects/perspective-distortion.js',
    'effects/projections.js',
    'effects/receding.js',
    'effects/recursion.js',
    'effects/scene-mirroring.js',
    'effects/scenery-slicing.js',
    'effects/shards.js',
    'effects/stepped-copies.js',
    'effects/surface-geometry.js',
    'effects/surface-relief.js',
    'effects/swarm.js',
    'effects/symmetrical-texture-repetition.js',
    'effects/texture-liquidation.js',
    'effects/tracers.js',
    'effects/transformations.js',
    'effects/tunnel.js',
    'effects/twitches.js',
    'effects/visual-acuity-enhancement.js',
    'effects/visual-acuity-suppression.js',
    'effects/visual-disconnection.js',
    'effects/visual-haze.js',
    'effects/visual-noise.js',
    'lib/adapt.js',
    'lib/api.js',
    'lib/being.js',
    'lib/blocks-glsl.js',
    'lib/camera.js',
    'lib/cells-glsl.js',
    'lib/cloud-glsl.js',
    'lib/colour-glsl.js',
    'lib/demux.js',
    'lib/flash.js',
    'lib/follow.js',
    'lib/fractal-space.js',
    'lib/frame.js',
    'lib/gpu.js',
    'lib/guard.js',
    'lib/hash-glsl.js',
    'lib/hash.js',
    'lib/image.js',
    'lib/keepup.js',
    'lib/lattice-glsl.js',
    'lib/lead.js',
    'lib/mp4.js',
    'lib/paper-glsl.js',
    'lib/people.js',
    'lib/place-glsl.js',
    'lib/prepare.js',
    'lib/profile.js',
    'lib/prototypes.js',
    'lib/render.js',
    'lib/room.js',
    'lib/save-video.js',
    'lib/seed.js',
    'lib/settings.js',
    'lib/settle.js',
    'lib/sound/audio-session.js',
    'lib/sound/auditory-distortion.js',
    'lib/sound/auditory-enhancement.js',
    'lib/sound/auditory-hallucination.js',
    'lib/sound/auditory-misinterpretation.js',
    'lib/sound/auditory-suppression.js',
    'lib/sound/compose.js',
    'lib/sound/features.js',
    'lib/sound/fft.js',
    'lib/sound/guard.js',
    'lib/sound/heartbeat.js',
    'lib/sound/knocks.js',
    'lib/sound/live.js',
    'lib/sound/modal.js',
    'lib/sound/orbit.js',
    'lib/sound/player.js',
    'lib/sound/pulse.js',
    'lib/sound/render.js',
    'lib/sound/room.js',
    'lib/sound/save-sound.js',
    'lib/sound/scenes.js',
    'lib/sound/static.js',
    'lib/sound/stream.js',
    'lib/sound/tinnitus.js',
    'lib/sound/voices.js',
    'lib/still-clip.js',
    'lib/test-clip.js',
    'lib/textured.js',
    'lib/things.js',
    'lib/video.js',
    'lib/walls.js',
    'lib/warp-glsl.js',
    'lib/webm.js',
  ];
  const READ = ['effects.json', 'sound-effects.json', 'profiles/index.json', ...['psilocybin', 'lsd', 'dmt', 'deliriants', 'ketamine'].map((name) => `profiles/${name}-draft.json`)];
  const $ = (id) => document.getElementById(id);
  // The page cannot start: all but its top goes, and the line under that says why. `error` does not bubble, so it is caught on its way in:
  // the script's own, for a file of it that did not come, and the window's, for one that could not be run.
  const here = new URL('.', location.href).href;
  const failed = (event) => {
    if ($('flash-notice').dataset.live) { window.removeEventListener('error', failed, true); return; } // app.js answers now, and says what fails itself
    const script = event.target instanceof HTMLScriptElement && event.target.type === 'module';
    if (!script && !(event.target === window && event.filename?.startsWith(here))) return; // a picture, a file asked for ahead, or a script that is not the page's
    window.removeEventListener('error', failed, true);
    $('app').hidden = true;
    document.querySelector('.top').after($('status'));
    $('status').textContent = 'This page could not start: a part of it could not be read. Load the page again, or try later.';
    $('status').dataset.state = 'failed';
  };
  window.addEventListener('error', failed, true);

  const link = (given) => document.head.append(Object.assign(document.createElement('link'), given));
  const ask = () => {
    for (const href of MODULES) link({ rel: 'modulepreload', href });
    for (const href of READ) link({ rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href }); // as `fetch` asks for them, so that they are asked for once
  };
  const first = $('first');
  if (first.complete) ask(); else for (const end of ['load', 'error']) first.addEventListener(end, ask, { once: true });

  const read = (storage, key) => { try { return window[storage].getItem(key); } catch { return null; } };

  if (read('sessionStorage', 'sensorium.tune') === 'open') {
    $('app').dataset.tune = 'open';
    $('tune').hidden = false;
    $('tune').inert = true;
  }

  const kept = ['made', 'reduce'].includes(read('localStorage', 'sensorium.flashing'));
  if (kept) {
    // The memory of a visitor who chose "None", which has no intensity to set (`start` in app.js reads it so).
    let memory = null;
    try { memory = JSON.parse(read('localStorage', 'sensorium.settings')); } catch { /* none that can be read */ }
    const none = memory && typeof memory === 'object' && !memory.profile && Object.keys(memory).some((key) => key !== 'level');
    if (none && !location.hash) $('intensity-group').hidden = true;
    return;
  }

  const notice = $('flash-notice');
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  notice.hidden = false;
  $('stage').dataset.notice = 'open';
  (reduced ? $('flash-reduce') : $('flash-notice-title')).focus({ preventScroll: true });

  /** Keeps an answer until the page can act on it: the notice goes, and the plain picture stands. */
  function keep(answer) {
    if (notice.dataset.live || notice.dataset.answer) return; // app.js answers the presses now, or one is kept
    notice.dataset.answer = answer;
    notice.hidden = true;
    delete $('stage').dataset.notice;
    $('status').textContent = 'Getting the effects ready.';
  }
  $('flash-made').addEventListener('click', () => keep('made'));
  $('flash-reduce').addEventListener('click', () => keep('reduce'));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !reduced || event.ctrlKey || event.metaKey || event.altKey || notice.dataset.live) return;
    event.preventDefault();
    keep('reduce');
  });
})();
