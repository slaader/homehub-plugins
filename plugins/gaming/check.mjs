import {access} from 'node:fs/promises';
import {join} from 'node:path';
import {catalog,readAsset} from './catalog.mjs';
const dir=process.argv[2];
if(!dir)throw Error('Usage: node plugins/gaming/check.mjs <plan directory>');
await access(join(dir,'plans.json'));
const {data,files}=await catalog(dir);
for(const digest of files.keys())await readAsset(dir,files,digest);
console.log('Verified '+data.plans.length+' plans and '+files.size+' files.');
