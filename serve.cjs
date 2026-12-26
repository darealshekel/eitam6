const {InitLogging,SignallingServer}=require('./Infra/Signalling');
const fs=require('node:fs'), http=require('node:http'), os=require('node:os');
const {randomBytes}=require('node:crypto');
const key=randomBytes(18).toString('hex');
const port=8786;
const lan=Object.values(os.networkInterfaces()).flat().find(x=>x.family==='IPv4'&&!x.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address));
const local=req=>['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const authorized=req=>local(req)||req.url==='/?join='+key;
const server=http.createServer((req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('X-Content-Type-Options','nosniff');
    if(req.url==='/client.js'){
        res.setHeader('Content-Type','text/javascript');
        return res.end(fs.readFileSync('Saved/client.js'));
    }
    if(!authorized(req)||!['/','/?join='+key].includes(req.url)){
        res.writeHead(403);return res.end('Use the private link from the game PC.');
    }
    res.setHeader('Content-Type','text/html;charset=UTF-8');
    res.end(fs.readFileSync('play.html','utf8'));
});
InitLogging({logDir:'Saved/Logs',logLevelConsole:'warn',logMessagesToConsole:false,logLevelFile:'warn'});
new SignallingServer({
    // One local viewer plus the private Unreal-to-friend bridge.
    httpServer:server, streamerPort:8898, peerOptions:{iceServers:[]},maxSubscribers:2,
    streamerWsOptions:{host:'127.0.0.1'},
    playerWsOptions:{verifyClient:info=>authorized(info.req)&&info.origin==='http://'+info.req.headers.host&&
        ['127.0.0.1','localhost',lan?.address].some(host=>info.req.headers.host===host+':'+port)}
});
server.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    fs.writeFileSync('Saved/Phone.txt',lan?'http://'+lan.address+':'+port+'/?join='+key:'No private network interface found.');
    console.log('Eilat Run listening on '+port);
});
