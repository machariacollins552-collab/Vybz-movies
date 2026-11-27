import assert from 'node:assert/strict';
const Module = require('module');
const orig = Module._load;
Module._load = function (req: string, ...rest: any[]) {
  if (req === 'react-native') return { useWindowDimensions: () => ({ width: 400, height: 800 }) };
  return orig.call(this, req, ...rest);
};
const a = require('../lib/admin');

let r = a.parseSources('720p | https://x.com/a.mp4\n1080p|https://x.com/b.mp4\n\nhttps://x.com/c.m3u8');
assert.equal(r.errors.length, 0);
assert.deepEqual(r.items.map((i: any) => i.quality), ['720p', '1080p', 'Auto']);

r = a.parseSources('720p | http://insecure.com/a.mp4');
assert.equal(r.errors.length, 1);
r = a.parseSources('720p | https://x.com/a.mp4\n720P | https://x.com/b.mp4');
assert.equal(r.errors.length, 1, 'duplicate quality rejected');
r = a.parseSources('not a link');
assert.equal(r.errors.length, 1);

let s = a.parseSubtitles('en | English | https://x.com/en.vtt\nsw | Kiswahili | https://x.com/sw.vtt');
assert.equal(s.items.length, 2);
s = a.parseSubtitles('en | English');
assert.equal(s.errors.length, 1);
s = a.parseSubtitles('en | English | http://x.com/en.vtt');
assert.equal(s.errors.length, 1);

assert.deepEqual(a.parseCast("Lupita Nyong'o | Nakia\nChadwick Boseman"), [{ name: "Lupita Nyong'o", role: 'Nakia' }, { name: 'Chadwick Boseman' }]);
assert.equal(a.validDate('2024-02-29'), true);
assert.equal(a.validDate('2023-02-29'), false);
assert.equal(a.validDate('24-1-1'), false);
assert.equal(a.formatSources(a.parseSources('720p | https://x.com/a.mp4').items), '720p | https://x.com/a.mp4');
console.log('admin parsing tests passed');
