// The effects this page can draw, one module each, named as the effect is (web/effects.json lists every
// effect the Python code has). An effect in that list with no module here is "not in the page yet".
//
// A module is { name, create(gpu, { width, height, seed }) }. `create` returns { apply({ input, output, values,
// info, width, height }), dispose() }, and may return `observe({ input, values, info, width, height })` as well: the
// session calls it in place of `apply` for each frame while the effect is off (tracers, frame-rate-suppression and scenery-slicing have one). `info.seconds` is the frame's time, and `seed` is the effect's seed. See web/README.md, "Adding an effect", for what `gpu` gives and how an effect keeps pictures from one frame
// to the next.
import brightnessAlteration from './brightness-alteration.js';
import chromaticAberration from './chromatic-aberration.js';
import colourEnhancement from './colour-enhancement.js';
import colourShifting from './colour-shifting.js';
import colourSuppression from './colour-suppression.js';
import contrast from './contrast.js';
import darkEdge from './dark-edge.js';
import doubleVision from './double-vision.js';
import tracers from './tracers.js';
import drifting from './drifting.js';
import externalHallucination from './external-hallucination.js';
import frameRateSuppression from './frame-rate-suppression.js';
import environmentalPatterning from './environmental-patterning.js';
import magnification from './magnification.js';
import nystagmus from './nystagmus.js';
import perspectiveDistortion from './perspective-distortion.js';
import recursion from './recursion.js';
import sceneMirroring from './scene-mirroring.js';
import scenerySlicing from './scenery-slicing.js';
import steppedCopies from './stepped-copies.js';
import symmetricalTextureRepetition from './symmetrical-texture-repetition.js';
import textureLiquidation from './texture-liquidation.js';
import visualAcuityEnhancement from './visual-acuity-enhancement.js';
import visualAcuitySuppression from './visual-acuity-suppression.js';
import visualHaze from './visual-haze.js';
import visualNoise from './visual-noise.js';
import blinks from './blinks.js';
import jolts from './jolts.js';
import visualDisconnection from './visual-disconnection.js';
import geometry from './geometry.js';
import adrift from './adrift.js';
import afterImages from './after-images.js';
import apparitions from './apparitions.js';
import climbingFigures from './climbing-figures.js';
import closedForms from './closed-forms.js';
import colourCells from './colour-cells.js';
import corridor from './corridor.js';
import insects from './insects.js';
import internalHallucination from './internal-hallucination.js';
import hangingLights from './hanging-lights.js';
import longShadows from './long-shadows.js';
import melting from './melting.js';
import objectAlteration from './object-alteration.js';
import peripheralInformationMisinterpretation from './peripheral-information-misinterpretation.js';
import projections from './projections.js';
import transformations from './transformations.js';
import receding from './receding.js';
import shards from './shards.js';
import swarm from './swarm.js';
import surfaceGeometry from './surface-geometry.js';
import surfaceRelief from './surface-relief.js';
import tunnel from './tunnel.js';
import twitches from './twitches.js';

export default [
  colourEnhancement,
  visualAcuitySuppression,
  colourSuppression,
  visualHaze,
  darkEdge,
  brightnessAlteration,
  doubleVision,
  chromaticAberration,
  visualNoise,
  tracers,
  magnification,
  nystagmus,
  drifting,
  steppedCopies,
  symmetricalTextureRepetition,
  contrast,
  visualAcuityEnhancement,
  colourShifting,
  environmentalPatterning,
  sceneMirroring,
  externalHallucination,
  textureLiquidation,
  perspectiveDistortion,
  frameRateSuppression,
  recursion,
  blinks,
  jolts,
  scenerySlicing,
  visualDisconnection,
  adrift,
  afterImages,
  apparitions,
  climbingFigures,
  closedForms,
  colourCells,
  corridor,
  geometry,
  hangingLights,
  insects,
  internalHallucination,
  longShadows,
  melting,
  objectAlteration,
  peripheralInformationMisinterpretation,
  projections,
  receding, shards, surfaceGeometry, surfaceRelief, swarm,
  transformations,
  tunnel,
  twitches,
];
