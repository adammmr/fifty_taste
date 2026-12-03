const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'..');const out=path.join(root,'dist');
fs.rmSync(out,{recursive:true,force:true});fs.cpSync(path.join(root,'src'),out,{recursive:true});
console.log('JavaScript source copied to dist/.');
