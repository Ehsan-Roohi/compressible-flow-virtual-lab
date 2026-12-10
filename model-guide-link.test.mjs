import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('The header retains module assumptions and the full guide without a duplicate sidebar link',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const sidebar=html.match(/<aside class="sidebar">[\s\S]*?<\/aside>/)?.[0];
 const header=html.match(/<header class="lab-header">[\s\S]*?<\/header>/)?.[0];
 assert.ok(sidebar&&header);
 assert.doesNotMatch(sidebar,/href="\.\/guide\.html"/);
 assert.match(header,/id="guideButton"[^>]*aria-controls="modelDetails"/);
 assert.match(header,/id="modelDetails"[^>]*>[\s\S]*href="\.\/guide\.html"/);
 assert.equal([...html.matchAll(/href="\.\/guide\.html"/g)].length,1);
});
