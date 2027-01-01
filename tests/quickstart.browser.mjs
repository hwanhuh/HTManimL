import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {cp,mkdir,mkdtemp,readFile,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join,resolve} from 'node:path';
import {promisify} from 'node:util';
import {chromium} from 'playwright';
import {existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

test('an installed skill builds the single-file starter offline and diagnoses review prerequisites',async t=>{
  const cwd=await mkdtemp(join(tmpdir(),'htmaniml-first-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  const skill=join(cwd,'.agents/skills/htmaniml');
  await cp('skills/htmaniml',skill,{recursive:true});
  await cp(join(skill,'references/recipes/first.mjs'),join(cwd,'first.mjs'));
  const env={...process.env,NODE_PATH:''};
  delete env.HTMANIML_CHROMIUM;
  const run=(...args)=>promisify(execFile)(process.execPath,[join(skill,'scripts/deck.mjs'),...args],{cwd,env});
  await run('build','first.mjs','first.html','--strict');
  await assert.rejects(run('doctor'),e=>e.stderr.includes('npm install -D playwright'));
  env.NODE_PATH=resolve('node_modules');
  const unavailable=join(cwd,'empty-browser-directory');
  const saved=env.PLAYWRIGHT_BROWSERS_PATH;
  env.PLAYWRIGHT_BROWSERS_PATH=unavailable;
  await assert.rejects(run('doctor'),e=>e.stderr.includes('playwright install chromium'));
  env.HTMANIML_CHROMIUM=join(cwd,'bad-path');
  await assert.rejects(run('doctor'),e=>e.stderr.includes('HTMANIML_CHROMIUM does not exist'));
  delete env.HTMANIML_CHROMIUM;
  // Simulate a Playwright --no-shell install without downloading another browser.
  if(existsSync(chromium.executablePath())){
    const {stdout}=await promisify(execFile)(process.execPath,['-p',"require('playwright').chromium.executablePath()"],{cwd,env});
    await mkdir(dirname(stdout.trim()),{recursive:true});
    await symlink(chromium.executablePath(),stdout.trim(),'file');
    await run('doctor');
    await rm(stdout.trim());
    env.HTMANIML_CHROMIUM=chromium.executablePath();
    await run('doctor');
    await run('review','first.html','override','--strict');
    delete env.HTMANIML_CHROMIUM;
  }
  if(saved===undefined)delete env.PLAYWRIGHT_BROWSERS_PATH;
  else env.PLAYWRIGHT_BROWSERS_PATH=saved;
  await run('doctor');
  await run('review','first.html','results','--theme','dark','--midpoints','--strict');
  const {checks}=JSON.parse(await readFile(join(cwd,'results/report.json'),'utf8'));
  assert.deepEqual(checks.map(c=>[c.ms,c.measurement.actual]),[[800,[635,490]],[800,2.25],[2000,4]]);
});

test('build inlines one trusted local player extension, independent of its source file',async t=>{
  const cwd=await mkdtemp(join(tmpdir(),'htmaniml-extension-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  const cli=resolve('skills/htmaniml/scripts/deck.mjs');
  const run=(...args)=>promisify(execFile)(process.execPath,[cli,...args],{cwd});
  const src=resolve('skills/htmaniml/references/recipes/first.mjs');
  const ext=join(cwd,'effects.js');
  const build=()=>run('build',src,'offline.html','--extension',ext,'--strict');
  await assert.rejects(run('check',src,'--extension',ext),/on build/);
  await writeFile(ext,'// </sCRipt>');
  await assert.rejects(build(),/delimiters/);
  await writeFile(ext,`await window.motionDeckReady;
    window.samples=[];
    window.motionDeck.on('seek',e=>window.samples.push(e.silent));`);
  await build();
  await rm(ext);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage({offline:true});
  await page.goto(pathToFileURL(join(cwd,'offline.html')).href);
  await page.waitForFunction(()=>window.samples);
  assert.deepEqual(await page.evaluate(()=>{
    motionDeck.go(0,1);
    motionDeck.seek(.5);
    return window.samples;
  }),[true,true]);
});
