// The count of the rating page's clips of the scene `rise` (WB-17), against the set on record and the Python's render.
// What it holds is in ratetools.mjs, `sceneTests`. Nothing here is shown to a person: the clips are drawn on a canvas that
// is not in the document, and only counted and compared.
//
// The page's frames of a side are held to the Python's render of the same frames with the set's own copies of the
// profiles, since 2026-12-04, when a warm tint on the live psilocybin draft put the two sides 22% apart.
//
// From the table of tests this comment took the place of (`docs/history/TESTS-2026-12-22.md`): Without the variable
// each file holds one skipped test. Since FX-55 a side that names an effect that sticks or dims in the page is held
// to the page's figure, as a prototype's side is (`docs/RATING.md`); on 2026-12-07 all ten jobs passed on the five
// sets made again.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage, readPng, tempFolder } from './support.mjs';
import { ready, compare } from './pagetools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';
import { sceneTests } from './ratetools.mjs';

sceneTests('rise', { test, before, after, assert, serve, launch, openPage, ready, readPng, tempFolder, compare, MAX_LEVELS, MEAN_LEVELS });
