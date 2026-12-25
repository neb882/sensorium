// What the page does before its modules are there (PF-05). It is a plain script, loaded before them, and holds only what a visitor can
// meet in the first second; `app.js` takes everything over once it can act.
//
// - It asks for every module the page will need at once. The browser finds a module's own imports only once it has read it, so a deep
//   chain of them came one round trip after another. The links are put in from here and not from the markup: there they shared the
//   line with the style sheet, and the first paint waited for them. They go in once the first picture is there, for the same reason,
//   and so do the pictures on the substances' buttons.
// - A visitor whose answer to the flash notice is not kept meets the notice at once, with the focus and the Escape key `app.js` gives it. An
//   answer given before the page can act is kept in `data-answer`, and the page plays as soon as it can, with no second press.
// - A later visit that opens with "None", or with Tune open, has that layout from the first paint.
//
// The list is written by `node tools/first_visit.mjs --modules`: run it after a module is added or taken away.
(() => {
  const MODULES = [
    'effects/adrift.js',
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
    'lib/blocks-glsl.js',
    'lib/camera.js',
    'lib/cells-glsl.js',
    'lib/cloud-glsl.js',
    'lib/colour-glsl.js',
    'lib/demux.js',
    'lib/flash.js',
    'lib/follow.js',
    'lib/fractal-space.js',
    'lib/gpu.js',
    'lib/guard.js',
    'lib/hash-glsl.js',
    'lib/hash.js',
    'lib/image.js',
    'lib/keepup.js',
    'lib/lattice-glsl.js',
    'lib/people.js',
    'lib/place-glsl.js',
    'lib/prepare.js',
    'lib/profile.js',
    'lib/prototypes.js',
    'lib/render.js',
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
    'lib/warp-glsl.js',
    'lib/webm.js',
  ];
  const $ = (id) => document.getElementById(id);
  const ask = () => {
    for (const look of document.querySelectorAll('#substances [data-src]')) look.src = look.dataset.src;
    for (const file of MODULES) {
      const link = document.createElement('link');
      link.rel = 'modulepreload';
      link.href = file;
      document.head.append(link);
    }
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
