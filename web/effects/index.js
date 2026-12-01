// The effects this page can draw, one module each, named as the effect is (web/effects.json lists every
// effect the Python code has). An effect in that list with no module here is "not in the page yet".
//
// A module is { name, create(gpu) }. `create` returns { apply({ input, output, values, info, width, height }),
// dispose() }. See web/README.md for what `gpu` gives and how an effect keeps pictures from one frame to the next.
import colourEnhancement from './colour-enhancement.js';
import visualAcuitySuppression from './visual-acuity-suppression.js';

export default [colourEnhancement, visualAcuitySuppression];
