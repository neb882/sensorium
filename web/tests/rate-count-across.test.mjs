// The count of the rating page's clips of the scene `across` (WB-17), against the set on record and the Python's render.
// What it holds is in ratetools.mjs, `sceneTests`. Nothing here is shown to a person: the clips are drawn on a canvas that
// is not in the document, and only counted and compared.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, openPage, readPng, tempFolder } from './support.mjs';
import { ready, compare } from './pagetools.mjs';
import { MAX_LEVELS, MEAN_LEVELS } from './effecttools.mjs';
import { sceneTests } from './ratetools.mjs';

sceneTests('across', { test, before, after, assert, serve, launch, openPage, ready, readPng, tempFolder, compare, MAX_LEVELS, MEAN_LEVELS });
