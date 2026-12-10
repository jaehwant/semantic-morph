import { boot } from '../shared/harness.js';
import { catalog, typePairs, skeleton } from './catalog.js';
import { respond } from './agent.js';

boot({ stage: document.getElementById('stage'), lab: document.getElementById('lab'), catalog, typePairs, skeleton, respond });
