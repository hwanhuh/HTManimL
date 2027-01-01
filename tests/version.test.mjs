import test from 'node:test';
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';

test('the standalone CLI and the gallery package ship the same version',async()=>{
  const {version}=JSON.parse(await readFile('package.json','utf8'));
  const lock=JSON.parse(await readFile('package-lock.json','utf8'));
  assert.equal(lock.version,version);
  assert.equal(lock.packages[''].version,version);
  const actual=execFileSync(process.execPath,['skills/htmaniml/scripts/deck.mjs','--version'],{encoding:'utf8'});
  assert.equal(actual.trim(),version);
});
