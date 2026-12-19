import {readFileSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {createInterface} from 'node:readline';
import {pathToFileURL} from 'node:url';

const {BOLNA_API_KEY:key}=parseEnv(readFileSync(new URL('../.env',import.meta.url),'utf8'));
if (!key?.trim()) throw new Error('Missing Bolna key in local environment file');
const endpoint='https://mcp.bolna.ai/api/mcp';
let session,version;
async function send(message){
  const headers={authorization:'Bearer '+key,'content-type':'application/json',accept:'application/json, text/event-stream'};
  if(session)headers['mcp-session-id']=session;
  if(version)headers['mcp-protocol-version']=version;
  const res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(message),redirect:'error',signal:AbortSignal.timeout(45000)});
  if(!res.ok)throw new Error('Bolna MCP HTTP '+res.status);
  session=res.headers.get('mcp-session-id')||session;
  if(!('id' in message)){await res.body?.cancel();return}
  let response;
  if(res.headers.get('content-type')?.includes('text/event-stream')){
    let buf='';
    for await (const chunk of res.body.pipeThrough(new TextDecoderStream())){
      buf+=chunk;
      const parts=buf.split(/\r?\n\r?\n/);
      buf=parts.pop();
      for(const part of parts){
        const data=part.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trimStart()).join('\n');
        if(!data)continue;
        const item=JSON.parse(data);
        if(item.id===message.id){response=item;break;}
      }
      if(response)break;
    }
  }else response=await res.json();
  if(response?.id!==message.id)throw new Error('Missing MCP response');
  if(message.method==='initialize')version=response.result?.protocolVersion;
  return response;
}
export async function connect(){
  let id=1;
  async function rpc(method,params={}){
    const r=await send({jsonrpc:'2.0',id:id++,method,params});
    if(r.error)throw new Error('MCP error '+r.error.code);
    return r.result;
  }
  await rpc('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'sahaay-setup',version:'1.0.0'}});
  await send({jsonrpc:'2.0',method:'notifications/initialized'});
  return rpc;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  for await(const line of createInterface({input:process.stdin})){
    let msg;
    try{
      msg=JSON.parse(line);
      const reply=await send(msg);
      if(reply)console.log(JSON.stringify(reply).replaceAll(key,'[redacted]'));
    }catch{
      if(msg?.id!=null) console.log(JSON.stringify({jsonrpc:'2.0',id:msg.id,error:{code:-32603,message:'Bolna MCP request failed'}}));
    }
  }
}
