// WB-22: the profiles at even places in web/profiles/index.json (counting from 0), held to the Python. The tests are
// in listedtools.mjs; listed-profiles-b.test.mjs holds the others, so that `node --test` runs the two halves side
// by side, each with a Python helper of its own.
import { listedProfileTests } from './listedtools.mjs';

listedProfileTests({ pick: (place) => place % 2 === 0 });
