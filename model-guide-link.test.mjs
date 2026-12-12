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

test('The nozzle guide defines fan angular spacing and links the shortened NASA reference',async()=>{
 const {nozzleMocExamples}=await import('./nozzle-moc.js');
 const {labs}=await import('./labs.js');
 const guide=readFileSync(new URL('./guide.html',import.meta.url),'utf8');
 const section=guide.match(/<section id="nozzle-moc-fan">[\s\S]*?<\/section>/)?.[0];
 assert.ok(section);
 assert.match(section,/θ<sub>max<\/sub> = \[ν\(M<sub>e<\/sub>\) − ν\(M<sub>i<\/sub>\)\]\/2/);
 assert.match(section,/Δθ = θ<sub>max<\/sub>\/N/);
 assert.match(section,/Number of fan rays \(N\)/);
 assert.match(section,/NASA TM X-1502 \(1968\)/);
 assert.match(nozzleMocExamples[2].note,/Based on NASA TM X-1502 \(1968\)\./);
 assert.doesNotMatch(nozzleMocExamples[2].note,/Table I/);
 assert.match(labs['nozzle-design'].limitations,/Δθ = θmax\/N/);
});
