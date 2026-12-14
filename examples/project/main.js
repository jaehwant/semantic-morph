import { bootApp } from '../shared/app.js';
import { catalog, typePairs } from './catalog.js';
import { respond } from './agent.js';

bootApp({ catalog, typePairs, respond });
