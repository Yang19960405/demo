// Local verification only: serve the already-built production H5 with a loopback API proxy.
import {createServer,request} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
export function createH5Server(directory,apiOrigin){
 const root=resolve(directory),api=new URL(apiOrigin);
 if(api.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(api.hostname))throw Error('测试代理只允许本机HTTP');
 return createServer(async(req,res)=>{
  if(req.url.startsWith('/api/')){
   const upstream=request({hostname:api.hostname,port:api.port,method:req.method,path:req.url,headers:{...req.headers,host:api.host}},response=>{res.writeHead(response.statusCode,response.headers);response.pipe(res);});
   upstream.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});req.pipe(upstream);return;
  }
  try{
   const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   const file=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(!file.startsWith(root+sep))throw Error('path');
   const data=await readFile(file);const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.png':'image/png','.woff2':'font/woff2'}[extname(file)]??'application/octet-stream';
   res.writeHead(200,{'content-type':mime,'cache-control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end();}
 });
}
if(process.argv[1]&&import.meta.url===new URL(process.argv[1],'file:').href){
 const server=createH5Server(process.argv[2]??'apps/miniapp/dist-h5','http://127.0.0.1:3000');
 server.listen(5173,'127.0.0.1');process.on('SIGTERM',()=>server.close(()=>process.exit(0)));
}
