import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {BACKGROUND_VOICES_AUDIO_SOURCES as SOURCES,BACKGROUND_VOICE_PLACES as PLACES,backgroundVoicesFor,backgroundVoicesFile} from '../src/data/background-voices-audio.js';
import {CREDITS} from '../src/data/credits.js';

const at=path=>new URL('../'+path,import.meta.url);
const provenance=JSON.parse(readFileSync(at('public/audio/background-voices/provenance.json'),'utf8'));
const ALLOWED=new Map([['CC0 1.0','https://creativecommons.org/publicdomain/zero/1.0/'],['CC BY 3.0','https://creativecommons.org/licenses/by/3.0/'],['CC BY 4.0','https://creativecommons.org/licenses/by/4.0/']]);

test('every recording is free for a sold game: no NonCommercial, no ShareAlike',()=>{
  assert.equal(new Set(SOURCES.map(s=>s.id)).size,SOURCES.length);
  for(const s of SOURCES){
    assert.ok(ALLOWED.has(s.licence),`${s.id} is ${s.licence}`);
    assert.equal(s.licenceUrl,ALLOWED.get(s.licence));
    assert.match(s.url,/^https:\/\/freesound\.org\/people\/[^/]+\/sounds\/\d+\/$/);
  }
});

test('every place has voices, and every source belongs to a place',()=>{
  for(const place of Object.keys(PLACES))assert.ok(backgroundVoicesFor(place).length>0,`${place} has no recordings`);
  for(const s of SOURCES)assert.ok(PLACES[s.place],`${s.id} names no known place`);
});

test('what ships is what was built from the sources the data names',()=>{
  for(const s of SOURCES){
    const file=at('public/'+backgroundVoicesFile(s.id));
    assert.ok(existsSync(file),`${s.id} was never built`);
    const built=provenance.outputs.find(o=>o.id===s.id),from=provenance.sources.find(o=>o.id===s.id);
    assert.ok(built&&from,`${s.id} has no provenance`);
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),built.sha256,`${s.id} changed since it was built`);
    assert.equal(from.licence,s.licence);assert.equal(from.url,s.url);
    assert.equal(built.sampleRate,32000);assert.equal(built.channels,1);
    assert.ok(Math.abs(built.measured.integratedLufs-(-25))<2,`${s.id} is ${built.measured.integratedLufs} LUFS`);
  }
  assert.equal(provenance.outputs.length,SOURCES.length,'the build has files the data no longer names');
});

test('every recording is credited and has a row in the licence table',()=>{
  const lines=CREDITS.find(section=>section.heading==='Background Voices Recordings')?.lines||[];
  const table=readFileSync(at('third_party/licenses/BACKGROUND-VOICES-AUDIO.md'),'utf8');
  for(const s of SOURCES){
    assert.ok(lines.includes(`${s.title} — ${s.author} (${s.licence})`),`${s.id} has no credit line`);
    assert.ok(lines.includes(s.url)&&lines.includes(s.licenceUrl),`${s.id}'s credit has no link`);
    assert.ok(table.includes(s.url),`${s.id} is missing from the licence table`);
  }
});
