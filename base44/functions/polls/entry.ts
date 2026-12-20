import {createClientFromRequest} from 'npm:@base44/sdk@0.8.52';

const json=(data:any,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const idOk=(id:any)=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const items=(r:any)=>{const a=Array.isArray(r)?r:r?.items;if(!Array.isArray(a))throw Error('Invalid data response');return a;};
const effective=(p:any,now=Date.now())=>p.status==='open'&&p.closes_at&&Date.parse(p.closes_at)<=now?'closed':p.status;
const staff=(user:any)=>Boolean(user?.id&&!user.is_banned&&['admin','editor'].includes(user.role));
const publicPoll=(p:any)=>({id:p.id,question:p.question,description:p.description||'',options:p.options,status:effective(p),closes_at:p.closes_at||'',published_at:p.published_at||'',closed_at:p.closed_at||''});
function draftFields(b:any){
 const question=typeof b.question==='string'?b.question.trim():'', description=typeof b.description==='string'?b.description.trim():'';
 if(!question||question.length>200||description.length>1000||!Array.isArray(b.options)||b.options.length<2||b.options.length>10)return null;
 const labels=b.options.map((x:any)=>typeof x==='string'?x.trim():'');
 if(labels.some((x:string)=>!x||x.length>120)||new Set(labels.map((x:string)=>x.toLowerCase())).size!==labels.length)return null;
 let closes_at='';
 if(b.closes_at){if(typeof b.closes_at!=='string'||!Number.isFinite(Date.parse(b.closes_at)))return null;closes_at=new Date(b.closes_at).toISOString();}
 return {question,description,options:labels.map((label:string,i:number)=>({id:'option-'+(i+1),label})),closes_at};
}
async function findPoll(db:any,id:any){
 if(!idOk(id))return null;
 const rows=items(await db.Poll.filter({id},'id',2));
 return rows.length===1?rows[0]:null;
}
// Count at most one ballot per account, even if concurrent requests created
// duplicate physical rows. The earliest valid ballot wins, deterministically.
function canonical(p:any,votes:any[]){
 const ids=new Set(p.options.map((x:any)=>x.id));
 const cutoff=Math.min(p.closes_at?Date.parse(p.closes_at):Infinity,p.closed_at?Date.parse(p.closed_at):Infinity);
 const start=p.published_at?Date.parse(p.published_at):0;
 const valid=votes.filter(v=>v.poll_id===p.id&&typeof v.user_id==='string'&&ids.has(v.option_id)&&Number.isFinite(Date.parse(v.cast_at))&&Date.parse(v.cast_at)>=start&&Date.parse(v.cast_at)<cutoff);
 valid.sort((a,b)=>a.cast_at.localeCompare(b.cast_at)||String(a.id).localeCompare(String(b.id)));
 const unique=new Map<string,any>();
 for(const v of valid)if(!unique.has(v.user_id))unique.set(v.user_id,v);
 return unique;
}
async function allVotes(db:any,pollId:string){
 const rows:any[]=[],seen=new Set<string>();
 for(let offset=0;offset<50000;offset+=500){
  const page=items(await db.PollVote.filter({poll_id:pollId},'id',500,offset));
  if(page.some(v=>!v.id||seen.has(v.id)))throw Error('Incomplete votes');
  for(const v of page){seen.add(v.id);rows.push(v);}
  if(page.length<500)return rows;
 }
 throw Error('Poll result capacity reached');
}
async function detail(db:any,p:any,user:any,admin=false){
 const mine=user?.id?canonical(p,items(await db.PollVote.filter({poll_id:p.id,user_id:user.id},'cast_at',100))).get(user.id):null;
 const view=publicPoll(p);
 if(!admin&&!mine&&view.status==='open')return {poll:view,my_vote:null,results:null,can_vote:Boolean(user?.id&&!user.is_banned)};
 const all=canonical(p,await allVotes(db,p.id)),counts=Object.fromEntries(p.options.map((x:any)=>[x.id,0]));
 for(const v of all.values())counts[v.option_id]++;
 return {poll:view,my_vote:user?.id?all.get(user.id)?.option_id||null:null,results:{total:all.size,counts},can_vote:false};
}
export default async function(req:Request){
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try{
 const b=await req.json().catch(()=>null);
 if(!b||typeof b.action!=='string')return json({error:'Invalid request'},400);
 const base=createClientFromRequest(req),user=await base.auth.me().catch(()=>null),db=base.asServiceRole.entities;
 const admin=b.action.startsWith('admin');
 if(admin&&!staff(user))return json({error:'Editor or admin access required'},403);
 if(b.action==='adminDelete'&&user?.role!=='admin')return json({error:'Only admins can delete polls'},403);
 if(b.action==='list'||b.action==='adminList'){
  const offset=b.offset??0;if(!Number.isSafeInteger(offset)||offset<0||offset>50000)return json({error:'Invalid page'},400);
  const q=admin?{status:{$in:['draft','open','closed','archived']}}:{status:{$in:['open','closed']}};
  const page=items(await db.Poll.filter(q,admin?'-created_date':'-published_at',21,offset));
  return json({polls:page.slice(0,20).map(p=>({...publicPoll(p),...(admin?{stored_status:p.status}:{})})),has_more:page.length>20});
 }
 if(b.action==='featured'){
  const page=items(await db.Poll.filter({status:'open'},'-published_at',50));
  const p=page.find(p=>effective(p)==='open');
  return json({poll:p?publicPoll(p):null});
 }
 if(b.action==='adminCreate'){
  const fields=draftFields(b);if(!fields)return json({error:'Enter a question and 2–10 unique answers (max 120 characters each).'},400);
  const p=await db.Poll.create({...fields,status:'draft'});return json({poll:publicPoll(p)},201);
 }
 const p=await findPoll(db,b.poll_id);
 if(!p||p.status==='deleted'||(!admin&&!['open','closed'].includes(p.status)))return json({error:'Poll not found'},404);
 if(b.action==='detail'||b.action==='adminDetail')return json(await detail(db,p,user,admin));
 if(b.action==='vote'){
  if(!user?.id||user.is_banned)return json({error:'Sign in to vote'},401);
  if(effective(p)!=='open')return json({error:'Voting has closed'},409);
  if(!p.options.some((o:any)=>o.id===b.option_id))return json({error:'Invalid answer'},400);
  const prior=canonical(p,items(await db.PollVote.filter({poll_id:p.id,user_id:user.id},'cast_at',100)));
  if(!prior.has(user.id)){
   const current=await findPoll(db,p.id);
   if(!current||effective(current)!=='open')return json({error:'Voting has closed'},409);
   await db.PollVote.create({poll_id:p.id,user_id:user.id,option_id:b.option_id,cast_at:new Date().toISOString()});
  }
  const latest=await findPoll(db,p.id);
  if(!latest||!['open','closed'].includes(latest.status))return json({error:'Poll not found'},404);
  return json(await detail(db,latest,user));
 }
 if(b.action==='adminEdit'){
  if(p.status!=='draft')return json({error:'Only drafts can be edited. Create a new poll to change published answers.'},409);
  const fields=draftFields(b);if(!fields)return json({error:'Enter a question and 2–10 unique answers.'},400);
  await db.Poll.update(p.id,fields);return json({ok:true});
 }
 if(b.action==='adminPublish'){
  if(p.status!=='draft'||!Array.isArray(p.options)||p.options.length<2||p.closes_at&&Date.parse(p.closes_at)<=Date.now())return json({error:'Publish a valid draft with a future closing time, or leave the closing time blank.'},409);
  await db.Poll.update(p.id,{status:'open',published_at:new Date().toISOString()});return json({ok:true});
 }
 if(b.action==='adminClose'){
  if(p.status!=='open')return json({error:'Only published polls can be closed.'},409);
  await db.Poll.update(p.id,{status:'closed',closed_at:new Date().toISOString()});return json({ok:true});
 }
 if(b.action==='adminDelete'){
  // Reversible removal: preserve ballots and audit information privately, but
  // stop voting and remove the poll from both public and editorial lists.
  const stamp=new Date().toISOString();
  await db.Poll.update(p.id,{status:'deleted',deleted_at:stamp,deleted_by:user.id,...(p.status==='open'?{closed_at:stamp}:{})});
  return json({ok:true});
 }
 if(b.action==='adminArchive'){
  if(effective(p)==='open')return json({error:'Close the poll before archiving.'},409);
  await db.Poll.update(p.id,{status:'archived'});return json({ok:true});
 }
 return json({error:'Invalid action'},400);
 }catch{return json({error:'Poll service temporarily unavailable. Please try again.'},503);}
}
