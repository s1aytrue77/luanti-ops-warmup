import test from 'node:test';
import assert from 'node:assert/strict';
import { stages, modules, projectAt } from '../src/improvement-data.ts';

test('curated stages retain chronological order and valid evidence references',()=>{
  assert.equal(stages.length,18);
  assert.equal(modules.length,14);
  assert.equal(new Set(stages.map(s=>s.id)).size,stages.length);
  const ids=new Set(modules.map(m=>m.id));
  stages.forEach((stage,index)=>{
    assert.ok(Number.isFinite(Date.parse(stage.at)));
    if(index)assert.ok(Date.parse(stages[index-1].at)<=Date.parse(stage.at));
    assert.ok(stage.issues.length>0&&stage.evidence.length>0);
    for(const c of stage.changes)assert.ok(ids.has(c.node));
  });
});

test('unmerged proposals and rollback never overwrite confirmed resource state',()=>{
  for(const stage of stages.filter(s=>s.status==='rollback'||s.status==='pending')) {
    const index=stages.indexOf(stage);
    assert.deepEqual(projectAt(index),projectAt(index-1));
  }
  assert.equal(projectAt(stages.length-1).size,13);
  assert.equal(projectAt(stages.length-1).get('config').stage.id,'scope');
  assert.equal(projectAt(stages.length-1).get('sns').stage.id,'split');
  assert.equal(projectAt(stages.length-1).get('replay').stage.id,'replay');
  assert.equal(projectAt(stages.length-1).has('live'),false);
});
