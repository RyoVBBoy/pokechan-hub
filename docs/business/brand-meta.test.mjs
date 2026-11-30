import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../../src/index.html',import.meta.url),'utf8');
const meta=name=>{const matches=[...html.matchAll(new RegExp('<meta (?:name|property)="'+name+'" content="([^"]*)">','g'))];assert.equal(matches.length,1,name);return matches[0][1];};
const desc=meta('description'),og=meta('og:description'),title=html.match(/<title>([^<]+)<\/title>/)?.[1];
assert.ok(title?.includes('Game Kid/s')&&title.includes('ポケモンチャンピオンズ'));
for(const v of [desc,og]){assert.ok(v.includes('非公式'));assert.ok(v.includes('ダメージ計算'));assert.ok(!/\d+匹/.test(v));}
// Subtitle remains undecided; do not require a specific slogan.
assert.ok(meta('og:title').includes('Game Kid/s'));
console.log('Brand source metadata checks passed');
