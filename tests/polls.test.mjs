import test from 'node:test';
import assert from 'node:assert/strict';
import polls from '../base44/functions/polls/entry.ts';

function mock(){
 const data={Poll:[],PollVote:[]};let n=0,actor=null;
 const match=(row,q)=>Object.entries(q).every(([k,v])=>v?.$in?v.$in.includes(row[k]):row[k]===v);
 const entities=Object.fromEntries(Object.entries(data).map(([k,arr])=>[k,{
  filter:async(q,sort='id',limit=500,offset=0)=>arr.filter(r=>match(r,q)).sort((a,b)=>{const key=sort.replace(/^-/,'');return String(a[key]||'').localeCompare(String(b[key]||''))*(sort.startsWith('-')?-1:1);}).slice(offset,offset+limit),
  create:async d=>{const r={...d,id:'record'+(++n),created_date:new Date().toISOString()};arr.push(r);return r;},
  update:async(id,d)=>Object.assign(arr.find(r=>r.id===id),d)
 }]));
 globalThis.__testClient={auth:{me:async()=>{if(!actor)throw Error('Anonymous');return actor;}},asServiceRole:{entities}};
 const call=async(action,fields={})=>{const r=await polls(new Request('https://example.test',{method:'POST',body:JSON.stringify({action,...fields})}));return {status:r.status,...await r.json()};};
 const login=(id,role='user')=>{actor=id?{id,role}:null;};
 return {data,call,login};
}
const draft={question:'Who should win?',options:['Wrestler A','Wrestler B']};
test('drafts private, creation and publication restricted to editorial staff',async()=>{
 const {data,call,login}=mock();
 assert.equal((await call('adminCreate',draft)).status,403);
 login('member');assert.equal((await call('adminCreate',draft)).status,403);
 login('editor','editor');assert.equal((await call('adminCreate',{...draft,options:['same','SAME']})).status,400);
 const p=(await call('adminCreate',draft)).poll;assert.equal(p.status,'draft');
 login(null);assert.equal((await call('list')).polls.length,0);assert.equal((await call('detail',{poll_id:p.id})).status,404);
 login('editor','editor');assert.equal((await call('adminPublish',{poll_id:p.id})).status,200);
 assert.equal((await call('adminEdit',{...draft,poll_id:p.id})).status,409);
 login(null);assert.equal((await call('featured')).poll.id,p.id);assert.equal((await call('list')).polls.length,1);
 assert.equal(data.Poll.length,1);
});
test('vote identity is authenticated, results after voting, duplicate requests count only once',async()=>{
 const {data,call,login}=mock();
 login('admin','admin');const p=(await call('adminCreate',draft)).poll;await call('adminPublish',{poll_id:p.id});
 login(null);assert.equal((await call('vote',{poll_id:p.id,option_id:'option-1'})).status,401);assert.equal((await call('detail',{poll_id:p.id})).results,null);
 login('fan');assert.equal((await call('detail',{poll_id:p.id})).can_vote,true);
 assert.equal((await call('vote',{poll_id:p.id,option_id:'fake'})).status,400);
 const first=await call('vote',{poll_id:p.id,option_id:'option-1',user_id:'forged'});
 assert.equal(first.my_vote,'option-1');assert.equal(first.results.total,1);assert.equal(data.PollVote[0].user_id,'fan');
 const duplicate=await call('vote',{poll_id:p.id,option_id:'option-2'});assert.equal(duplicate.my_vote,'option-1');assert.equal(duplicate.results.total,1);
 // Simulate overlapping submissions from the same account.
 data.PollVote.push({...data.PollVote[0],id:'zz-duplicate',option_id:'option-2'});
 assert.equal((await call('detail',{poll_id:p.id})).results.total,1);
 login('another');assert.equal((await call('detail',{poll_id:p.id})).results,null);
 const second=await call('vote',{poll_id:p.id,option_id:'option-2'});assert.equal(second.results.total,2);assert.equal(second.results.counts['option-2'],1);
 assert.equal(JSON.stringify(second).includes('forged'),false);
});
test('scheduled and manual closing, archive and aggregate-only public results',async()=>{
 const {data,call,login}=mock();login('admin','admin');
 const p=(await call('adminCreate',draft)).poll;await call('adminPublish',{poll_id:p.id});
 login('fan');await call('vote',{poll_id:p.id,option_id:'option-1'});
 login('admin','admin');assert.equal((await call('adminArchive',{poll_id:p.id})).status,409);
 await new Promise(resolve=>setTimeout(resolve,5));assert.equal((await call('adminClose',{poll_id:p.id})).status,200);
 login(null);const d=await call('detail',{poll_id:p.id});assert.equal(d.results.total,1);assert.equal(d.my_vote,null);assert.equal('votes' in d,false);
 login('fan2');assert.equal((await call('vote',{poll_id:p.id,option_id:'option-2'})).status,409);
 login('admin','admin');await call('adminArchive',{poll_id:p.id});
 login(null);assert.equal((await call('detail',{poll_id:p.id})).status,404);
 login('editor','editor');const other=(await call('adminCreate',{...draft,closes_at:'2099-01-01'})).poll;await call('adminPublish',{poll_id:other.id});
 data.Poll.find(x=>x.id===other.id).closes_at='2020-01-01T00:00:00Z';login('fan');assert.equal((await call('detail',{poll_id:other.id})).poll.status,'closed');assert.equal((await call('vote',{poll_id:other.id,option_id:'option-1'})).status,409);
});
test('only admins may delete polls; deleted polls stop voting and cannot be viewed or listed',async()=>{
 const {data,call,login}=mock();login('editor','editor');
 const p=(await call('adminCreate',draft)).poll;await call('adminPublish',{poll_id:p.id});
 assert.equal((await call('adminDelete',{poll_id:p.id})).status,403);
 login('fan');await call('vote',{poll_id:p.id,option_id:'option-2'});
 assert.equal((await call('adminDelete',{poll_id:p.id})).status,403);
 login('admin','admin');assert.equal((await call('adminDelete',{poll_id:p.id})).status,200);
 assert.equal(data.Poll[0].status,'deleted');assert.equal(data.PollVote.length,1);
 assert.equal((await call('adminList')).polls.length,0);assert.equal((await call('adminDetail',{poll_id:p.id})).status,404);
 login(null);assert.equal((await call('list')).polls.length,0);assert.equal((await call('detail',{poll_id:p.id})).status,404);
 login('fan2');assert.equal((await call('vote',{poll_id:p.id,option_id:'option-1'})).status,404);
});
