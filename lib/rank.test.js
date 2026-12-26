import test from 'node:test';
import assert from 'node:assert/strict';
import { compositeScore,estimateRank,scoreForRank,calculateRank,calculateMarks,MAX_RANK } from './rank.js';
test('composite score endpoints and illustrative curve',()=>{assert.equal(compositeScore(180,600),200);assert.equal(compositeScore(0,0),0);assert.equal(estimateRank(150),8000);assert.equal(estimateRank(200),1);assert.equal(estimateRank(0),MAX_RANK);assert.equal(scoreForRank(8000),150);});
test('rank range and target score calculations',()=>{const result=calculateRank(135,530);assert(result.low>=1&&result.high<=MAX_RANK&&result.low<=result.rank&&result.rank<=result.high);const target=calculateMarks(8000,450);assert.equal(target.needed,135);assert(target.safe>=target.needed);});
