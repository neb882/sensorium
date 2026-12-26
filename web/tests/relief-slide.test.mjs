// The straight ridges of `surface-relief` on photographs that slide under them, at the LSD draft's own values (DR-15, DR-23): nothing changes at
// once. By the seeds and the fields of patches that the page gives the effect in versions 0 to 5, and by seed 7. Each block of 20 pixels is
// compared with the same place of the scene a frame ago (slidetools.mjs). Nothing here is shown to a person.
//
// Broken to prove it (docs/reports/DR-23.md): nests that take their direction from the grain under them again. A list of values had gone stale once
// and one seed had hidden a nest that came and went, so the values are the draft's, `lead` with them, and the seeds are the page's.
//
// 16 frames on 360 rows, as when the bars were set; relief-slide-large.test.mjs has those on 720. The slides are in reliefslides.mjs.
import { slides } from './reliefslides.mjs';

slides(360, 16, 0.5);
