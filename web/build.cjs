const {execFileSync}=require('node:child_process');
const fs=require('node:fs');
fs.mkdirSync('dist',{recursive:true});
execFileSync(process.platform==='win32'?'python':'python3',['web/export.py'],{stdio:'inherit'});
fs.copyFileSync('web/index.html','dist/index.html');
fs.cpSync('web/dialogue','dist/dialogue',{recursive:true});
require('esbuild').buildSync({
  entryPoints:['web/main.js'],bundle:true,minify:true,legalComments:'eof',
  loader:{'.mp3':'dataurl'},outfile:'dist/game.js',target:'es2020'
});
