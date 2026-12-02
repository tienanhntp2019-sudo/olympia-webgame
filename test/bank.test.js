import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {loadWorkbook} from '../server/bank.js';

test('Excel sample imports and invalid files are rejected',async()=>{
  const bytes=await readFile(new URL('../server/media/bank-template.xlsx',import.meta.url));
  const files=new Set(await readdir(new URL('../server/media/',import.meta.url)));
  const bank=await loadWorkbook(bytes,files);
  assert.ok(bank.warmup.length>=36);
  assert.equal(bank.puzzles[0].tiles.length,5);
  assert.ok(bank.speed.some(row=>row[3]?.endsWith('.mp4')&&row[4]===30000));
  await assert.rejects(loadWorkbook(Buffer.from('oops'),files),/xlsx/);
});
