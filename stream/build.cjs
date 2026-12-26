const fs=require('node:fs'),esbuild=require('esbuild');
fs.mkdirSync('player',{recursive:true});
fs.copyFileSync('play.html','player/index.html');
esbuild.buildSync({entryPoints:['stream/guest.js'],outfile:'player/client.js',bundle:true,minify:true,loader:{'.mp3':'dataurl'}});
