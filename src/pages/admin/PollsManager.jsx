import {useEffect,useState} from "react";
import {useOutletContext,Link} from "react-router-dom";
import {Plus,BarChart3,Trash2,Loader2,ExternalLink} from "lucide-react";
import {pollApi} from "@/components/polls/pollApi";
import {PollResults} from "@/components/polls/PollCard";
import PollShare from "@/components/polls/PollShare";
const blank=()=>({question:"",description:"",options:["",""],closes_at:""});
const field="w-full bg-secondary border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-primary";
const secondary="px-3 py-2 rounded border border-border hover:border-primary text-sm disabled:opacity-50";
const primary="px-4 py-2 rounded bg-primary text-white hover:bg-red-700 text-sm font-medium disabled:opacity-50";
const localTime=iso=>{if(!iso)return "";const d=new Date(iso);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
export default function PollsManager(){
 const {user}=useOutletContext();
 const [rows,setRows]=useState([]),[more,setMore]=useState(false),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[form,setForm]=useState(null),[editing,setEditing]=useState(null),[result,setResult]=useState(null);
 const load=async(offset=0)=>{setLoading(true);try{const r=await pollApi("adminList",{offset});setRows(old=>offset?[...old,...r.polls.filter(p=>!old.some(x=>x.id===p.id))]:r.polls);setMore(r.has_more);}catch(e){setError(e.message);}finally{setLoading(false);}};
 useEffect(()=>{if(["admin","editor"].includes(user?.role))load();},[user?.role]);
 const openForm=p=>{setEditing(p?.id||null);setForm(p?{question:p.question,description:p.description,options:p.options.map(o=>o.label),closes_at:localTime(p.closes_at)}:blank());setError("");setNotice("");};
 const save=async e=>{e.preventDefault();if(busy)return;setBusy(true);setError("");try{
  await pollApi(editing?"adminEdit":"adminCreate",{...form,poll_id:editing,closes_at:form.closes_at?new Date(form.closes_at).toISOString():""});
  setForm(null);setEditing(null);setNotice("Draft saved.");await load();
 }catch(e){setError(e.message);}finally{setBusy(false);}};
 const act=async(action,p)=>{
  const words={adminPublish:"Publish this poll? The question and answers will become locked.",adminClose:"Close voting permanently and publish the final results?",adminArchive:"Archive this poll and remove it from the public page?",adminDelete:"Delete this poll? It will disappear from the site and admin list, and voting will stop. The underlying data is retained for recovery."};
  if(busy||!window.confirm(words[action]))return;
  setBusy(true);setError("");setNotice("");
  try{await pollApi(action,{poll_id:p.id});setNotice({adminPublish:"Poll published.",adminClose:"Poll closed.",adminArchive:"Poll archived.",adminDelete:"Poll deleted."}[action]);setResult(null);await load();}
  catch(e){setError(e.message);}finally{setBusy(false);}
 };
 const view=async p=>{setBusy(true);setError("");try{setResult(await pollApi("adminDetail",{poll_id:p.id}));}catch(e){setError(e.message);}finally{setBusy(false);}};
 if(!["admin","editor"].includes(user?.role))return <p>Access denied.</p>;
 return <div className="max-w-5xl mx-auto space-y-5">
  <header className="flex flex-wrap gap-3 items-center justify-between"><div><h1 className="font-oswald text-3xl font-bold uppercase">Polls</h1><p className="text-sm text-muted-foreground mt-1">Create fan polls, publish them and view results.</p></div><div className="flex gap-2"><Link to="/polls" className={secondary+" flex gap-2 items-center"}>Public page <ExternalLink className="w-4 h-4"/></Link><button className={primary+" flex gap-2 items-center"} onClick={()=>openForm(null)}><Plus className="w-4 h-4"/> New poll</button></div></header>
  {error&&<p role="alert" className="rounded border border-red-500/50 bg-red-500/10 text-red-400 text-sm p-3">{error}</p>}
  {notice&&<p role="status" className="rounded border border-emerald-500/50 bg-emerald-500/10 text-emerald-400 text-sm p-3">{notice}</p>}
  {form&&<form onSubmit={save} className="rounded-lg border border-border bg-card p-5 space-y-4">
   <h2 className="font-oswald text-xl font-semibold">{editing?"Edit draft":"New poll"}</h2>
   <label className="block text-sm space-y-1"><span>Question</span><input required maxLength={200} value={form.question} onChange={e=>setForm(f=>({...f,question:e.target.value}))} className={field} placeholder="Who was your wrestler of the year?"/></label>
   <label className="block text-sm space-y-1"><span>Description (optional)</span><textarea rows={2} maxLength={1000} value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))} className={field}/></label>
   <fieldset className="space-y-2"><legend className="text-sm mb-2">Answer options (2–10)</legend>{form.options.map((o,i)=><div key={i} className="flex gap-2 items-center"><input aria-label={"Answer "+(i+1)} required maxLength={120} className={field} placeholder={"Answer "+(i+1)} value={o} onChange={e=>setForm(f=>({...f,options:f.options.map((v,j)=>j===i?e.target.value:v)}))}/><button type="button" aria-label={"Remove answer "+(i+1)} disabled={form.options.length<=2} className={secondary} onClick={()=>setForm(f=>({...f,options:f.options.filter((_,j)=>j!==i)}))}><Trash2 className="w-4 h-4"/></button></div>)}<button type="button" className={secondary} disabled={form.options.length>=10} onClick={()=>setForm(f=>({...f,options:[...f.options,""]}))}>+ Add answer</button></fieldset>
   <label className="block text-sm space-y-1"><span>Close automatically (optional, local time)</span><input type="datetime-local" value={form.closes_at} onChange={e=>setForm(f=>({...f,closes_at:e.target.value}))} className={field}/></label>
   <div className="flex gap-2"><button type="submit" disabled={busy} className={primary}>{busy?"Saving…":"Save draft"}</button><button type="button" className={secondary} disabled={busy} onClick={()=>setForm(null)}>Cancel</button></div>
  </form>}
  {result&&<div className="rounded-lg bg-card border border-border p-5 space-y-4"><div className="flex items-center justify-between gap-3"><h2 className="font-oswald text-xl break-words">{result.poll.question}</h2><button className={secondary} onClick={()=>setResult(null)}>Close results</button></div><PollResults poll={result.poll} results={result.results}/></div>}
  {loading&&!rows.length?<div className="py-12 flex justify-center"><Loader2 className="w-7 h-7 animate-spin text-primary"/></div>:!rows.length?<div className="p-10 text-center bg-card border border-border rounded-lg"><BarChart3 className="w-9 h-9 text-muted-foreground mx-auto mb-2"/><p className="text-muted-foreground">No polls yet. Create your first draft.</p></div>:<div className="space-y-3">{rows.map(p=><article key={p.id} className="p-4 bg-card rounded-lg border border-border flex flex-col md:flex-row md:items-center justify-between gap-3"><div className="min-w-0"><span className={"text-xs uppercase font-oswald tracking-wide "+(p.status==="open"?"text-emerald-400":"text-muted-foreground")}>{p.status}</span><h3 className="font-oswald font-semibold text-lg break-words">{p.question}</h3><p className="text-xs text-muted-foreground">{p.options.length} answers{p.closes_at?" · closes "+new Date(p.closes_at).toLocaleString():""}</p></div><div className="flex flex-wrap gap-2 shrink-0">
   {p.status==="draft"&&<><button className={secondary} disabled={busy} onClick={()=>openForm(p)}>Edit</button><button className={primary} disabled={busy} onClick={()=>act("adminPublish",p)}>Publish</button></>}
   {p.stored_status==="open"&&<button className={secondary} disabled={busy} onClick={()=>act("adminClose",p)}>Close voting</button>}
   {["open","closed"].includes(p.status)&&<><Link className={secondary} to={"/polls/"+encodeURIComponent(p.id)}>Open poll</Link><PollShare pollId={p.id}/></>}
   {p.status!=="draft"&&<button className={secondary} disabled={busy} onClick={()=>view(p)}>Results</button>}
   {p.status!=="open"&&p.status!=="archived"&&<button className={secondary} disabled={busy} onClick={()=>act("adminArchive",p)}>Archive</button>}
   {user?.role==="admin"&&<button className={secondary+" text-red-400 hover:border-red-500"} disabled={busy} onClick={()=>act("adminDelete",p)}><span className="flex items-center gap-1"><Trash2 className="w-4 h-4"/> Delete</span></button>}
  </div></article>)}</div>}
  {more&&<button className={secondary} disabled={loading} onClick={()=>load(rows.length)}>Load more</button>}
 </div>;
}
