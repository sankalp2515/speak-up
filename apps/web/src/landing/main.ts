import { mountDemo } from './demo';
import { OfflineDemoEngine } from './demoEngine';
import { mountRace } from './race';

const demo = document.getElementById('demo');
if (demo) mountDemo(demo, new OfflineDemoEngine());

const race = document.getElementById('race');
if (race) mountRace(race);
