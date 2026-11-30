import {egoTimes, motHit, motTimes} from '../src/episodes/sg008-heartbroken/plan';
import {K} from '../src/episodes/sg008-heartbroken/grid';
console.log(JSON.stringify({mot: motTimes(), motHit: motHit(), ego: egoTimes(), K}, null, 0));
