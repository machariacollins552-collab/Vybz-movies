import assert from 'node:assert/strict';
import { parseVtt, activeCue } from '../lib/vtt';

// util.ts imports react-native for a hook; stub it so pure helpers can be tested in Node.
const Module = require('module');
const orig = Module._load;
Module._load = function (req: string, ...rest: any[]) {
  if (req === 'react-native') return { useWindowDimensions: () => ({ width: 400, height: 800 }) };
  return orig.call(this, req, ...rest);
};
const u = require('../lib/util');

const vtt = `WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.500 align:start\nHello <i>world</i>\n\n00:01:05,000 --> 00:01:07.000\nSecond &amp; last\nline two\n\nNOTE junk\n`;
const cues = parseVtt(vtt);
assert.equal(cues.length, 2);
assert.equal(cues[0].text, 'Hello world');
assert.equal(cues[1].start, 65);
assert.equal(cues[1].text, 'Second & last\nline two');
assert.equal(activeCue(cues, 2)?.text, 'Hello world');
assert.equal(activeCue(cues, 4), null);
assert.equal(activeCue(cues, 66)?.start, 65);
assert.equal(activeCue([], 1), null);

assert.equal(u.parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3'), 'dQw4w9WgXcQ');
assert.equal(u.parseYouTubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(u.parseYouTubeId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
assert.equal(u.parseYouTubeId('nonsense'), null);
assert.equal(u.parseYouTubeId(''), null);

assert.equal(u.fmtTime(65), '1:05');
assert.equal(u.fmtTime(3725), '1:02:05');
assert.equal(u.fmtRuntime(135), '2h 15m');
assert.equal(u.fmtRuntime(45), '45m');
assert.equal(u.isHttps('https://a.com/x.mp4'), true);
assert.equal(u.isHttps('http://a.com/x.mp4'), false);
assert.equal(u.isHls('https://a.com/x.m3u8?t=1'), true);

const pick = (qs: string[]) => u.pickDefaultQuality(qs.map((quality) => ({ quality })))?.quality;
assert.equal(pick(['360p', '1080p', '720p']), '720p');
assert.equal(pick(['1080p', '2160p']), '1080p');
assert.equal(pick(['480p', 'Auto']), 'Auto');
assert.equal(pick([]), undefined);
console.log('all logic tests passed');
