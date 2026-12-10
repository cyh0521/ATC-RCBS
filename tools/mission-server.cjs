const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const format=require('../js/mission-format.js');
const root=path.resolve(__dirname,'..'),dir=path.join(root,'missions');
const port=Number(process.env.ATC_PORT||8080);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const server=http.createServer(async(req,res)=>{
 const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
  if(req.headers.host!==`127.0.0.1:${port}`&&req.headers.host!==`localhost:${port}`)return send(403,{error:'Invalid host'});
  if(req.headers.origin&&!['http://127.0.0.1:'+port,'http://localhost:'+port].includes(req.headers.origin))return send(403,{error:'Invalid origin'});
  const url=new URL(req.url,'http://localhost'),match=url.pathname.match(/^\/api\/missions\/([a-z0-9-]{1,64})$/);
  if(url.pathname==='/api/missions'&&req.method==='GET'){
   const items=[];for(const file of (await fs.readdir(dir)).filter(f=>f.endsWith('.js'))){const m=format.parse(await fs.readFile(path.join(dir,file),'utf8'));items.push({id:m.id,title:m.title});}return send(200,items);
  }
  if(match){
   const file=path.join(dir,match[1]+'.js');
   if(req.method==='GET'){const source=await fs.readFile(file,'utf8');return send(200,{mission:format.parse(source),revision:source});}
   if(req.method==='PUT'){
    if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON required'});
    let body='';for await(const part of req){body+=part;if(body.length>1000000)return send(413,{error:'任務過大'});}
    const {mission,revision}=JSON.parse(body),errors=format.validate(mission);if(mission.id!==match[1])errors.push('ID 不一致');if(errors.length)return send(400,{error:errors.join('\n')});
    let old=null;try{old=await fs.readFile(file,'utf8');}catch(e){if(e.code!=='ENOENT')throw e;}
    if(old!==revision)return send(409,{error:'檔案已變更，請重新開啟後再儲存'});
    if(old!==null){await fs.mkdir(path.join(dir,'backups'),{recursive:true});await fs.writeFile(path.join(dir,'backups',match[1]+'-'+Date.now()+'.js'),old);}
    const source=format.serialize(mission);await fs.writeFile(file+'.tmp',source);await fs.rename(file+'.tmp',file);return send(200,{revision:source});
   }
  }
  if(req.method!=='GET')return send(405,{error:'Method not allowed'});
  let target=path.resolve(root,'.'+decodeURIComponent(url.pathname));if(target!==root&&!target.startsWith(root+path.sep))return send(403,{error:'Forbidden'});
  const rel=path.relative(root,target);if(rel.split(path.sep).some(p=>p.startsWith('.'))||rel.startsWith('missions'+path.sep+'backups'))return send(403,{error:'Forbidden'});
  if((await fs.stat(target)).isDirectory())target=path.join(target,'index.html');
  const bytes=await fs.readFile(target);res.writeHead(200,{'Content-Type':mime[path.extname(target)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);
 }catch(e){send(e.code==='ENOENT'?404:400,{error:e.message});}
});server.listen(port,'127.0.0.1',()=>console.log(`任務工作台：http://127.0.0.1:${port}/mission-editor/`));
