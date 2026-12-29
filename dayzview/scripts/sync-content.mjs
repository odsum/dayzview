// Node 22.6+. Usage: node --experimental-strip-types scripts/sync-content.mjs ../engine/src/content.ts
import {writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const input=process.argv[2];
if(!input)throw new Error('Pass engine/src/content.ts');
const c=await import(pathToFileURL(resolve(input)));
const required=['CITY','DISTRICTS','ITEMS','BUSINESSES','JOBS','MISSIONS','NPCS','PROPERTIES'];
for(const k of required)if(!(k in c))throw new Error('Missing '+k);
const object=Object.fromEntries(required.map(k=>[k,c[k]]));
writeFileSync(fileURLToPath(new URL('../data.js',import.meta.url)),'// Shipped artwork registry and offline preview only. Connected player panel uses server catalogue.\nwindow.DZV = '+JSON.stringify(object,null,2)+';\n');
console.log('Updated data.js. Run node --test tests/art.test.cjs to identify missing artwork.');
