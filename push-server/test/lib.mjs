// Shared fakes: metered KV, fake push service, throwaway keys, RFC 8291 decrypt.
import { pathToFileURL } from 'url'; import path from 'path'; import crypto from 'crypto';
export const srcDir = path.resolve(process.argv[2] || 'src');
export const load = async () => (await import(pathToFileURL(path.join(srcDir,'index.js')))).default;
export function vapid(){const e=crypto.createECDH('prime256v1');e.generateKeys();return {VAPID_PUBLIC_KEY:e.getPublicKey('base64url'),VAPID_PRIVATE_KEY:e.getPrivateKey().toString('base64url').padStart(43,'A'),VAPID_SUBJECT:'mailto:test@example.com'};}
export function client(id,host='fcm.googleapis.com'){const e=crypto.createECDH('prime256v1');e.generateKeys();const auth=crypto.randomBytes(16);
 return {ecdh:e,auth,sub:{endpoint:`https://${host}/fcm/send/${id}`,keys:{p256dh:e.getPublicKey('base64url'),auth:auth.toString('base64url')}}};}
const h=(k,d)=>crypto.createHmac('sha256',k).update(d).digest();
export function decrypt(body,c){const b=Buffer.from(body),salt=b.subarray(0,16),rs=b.readUInt32BE(16),il=b[20],pub=b.subarray(21,21+il),ct=b.subarray(21+il);
 if(il!==65||ct.length>rs)throw Error('bad header');
 const ikm=h(h(c.auth,c.ecdh.computeSecret(pub)),Buffer.concat([Buffer.from('WebPush: info\0'),c.ecdh.getPublicKey(),pub,Buffer.from([1])]));
 const prk=h(salt,ikm),cek=h(prk,Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0,16),nonce=h(prk,Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0,12);
 const d=crypto.createDecipheriv('aes-128-gcm',cek,nonce);d.setAuthTag(ct.subarray(-16));const p=Buffer.concat([d.update(ct.subarray(0,-16)),d.final()]);
 let i=p.length-1;while(p[i]===0)i--;if(p[i]!==2)throw Error('bad delimiter');return JSON.parse(p.subarray(0,i));}
export function verifyJwt(authz,origin,env){const m=/^vapid t=([^,]+), k=(.+)$/.exec(authz);const [hd,pl,sg]=m[1].split('.');const pk=Buffer.from(m[2],'base64url');
 const key=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:pk.subarray(1,33).toString('base64url'),y:pk.subarray(33).toString('base64url')}});
 const ok=crypto.verify('sha256',Buffer.from(hd+'.'+pl),{key,dsaEncoding:'ieee-p1363'},Buffer.from(sg,'base64url'));const c=JSON.parse(Buffer.from(pl,'base64url'));
 return ok&&m[2]===env.VAPID_PUBLIC_KEY&&c.aud===origin&&c.exp>Date.now()/1000&&c.exp<=Date.now()/1000+86400&&c.sub===env.VAPID_SUBJECT;}
// ── clock ──
const realNow=Date.now.bind(Date);let off=0;Date.now=()=>realNow()+off;export const advance=ms=>{off+=ms};export const setNow=t=>{off=t-realNow()};
// ── KV with free-plan quotas ──
export class KV{constructor(q={}){this.m=new Map();this.day={get:0,put:0,delete:0,list:0};this.q={get:Infinity,put:Infinity,delete:Infinity,list:Infinity,...q};this.inv=0;this.perInv=Infinity;this.hook={};}
 async op(t){await null;if(++this.inv>this.perInv)throw Error('Too many API requests by single worker invocation.');if(this.day[t]>=this.q[t])throw Error(`KV ${t}() limit exceeded for the day.`);this.day[t]++;await this.hook[t]?.();}
 resetDay(){this.day={get:0,put:0,delete:0,list:0};}
 live(k){const e=this.m.get(k);if(e&&e.exp<=Date.now()){this.m.delete(k);return}return e;}
 async get(k){await this.op('get');return this.live(k)?.v??null;}
 async getWithMetadata(k){await this.op('get');const e=this.live(k);return{value:e?.v??null,metadata:e?.md??null};}
 async put(k,v,o={}){await this.op('put');this.m.set(k,{v,md:o.metadata?JSON.parse(JSON.stringify(o.metadata)):null,exp:Date.now()+(o.expirationTtl||1e12)*1000,ttl:o.expirationTtl});}
 async delete(k){await this.op('delete');this.m.delete(k);}
 async list({prefix='',cursor}={}){await this.op('list');const ks=[...this.m.keys()].filter(k=>k.startsWith(prefix)&&this.live(k)).sort();const s=+cursor||0;const keys=ks.slice(s,s+1000).map(k=>({name:k,...(this.m.get(k).md?{metadata:this.m.get(k).md}:{})}));const done=s+1000>=ks.length;return{keys,list_complete:done,...(done?{}:{cursor:String(s+1000)})};}}
// ── push service stub (replaces global fetch) ──
export const push={log:[],status:()=>201,maxPerInv:Infinity,inv:0};
globalThis.fetch=async(u,o)=>{if(++push.inv>push.maxPerInv)throw Error('Too many subrequests.');push.log.push({url:u,...o});
 const r=await push.status(u,o);if(r==='hang')return new Promise((_,j)=>o.signal?.addEventListener('abort',()=>j(o.signal.reason)));if(r instanceof Error)throw r;return new Response(r===201?null:'err',{status:r});};
export const quiet=()=>{console.log2=console.log;console.log=console.warn=console.error=()=>{}};
export const say=(...a)=>process.stdout.write(a.join(' ')+'\n');
export async function cron(w,env){env.SUBS.inv=0;push.inv=0;let p=[];try{await w.scheduled({scheduledTime:Date.now(),cron:''},env,{waitUntil:x=>p.push(x)});await Promise.all(p);return null}catch(e){return e.message}}
export const post=(w,env,p,b)=>{env.SUBS.inv=0;return w.fetch(new Request('https://w.test'+p,{method:'POST',body:typeof b==='string'?b:JSON.stringify(b)}),env)};
