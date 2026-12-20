import {useEffect,useState} from "react";
import {useSearchParams} from "react-router-dom";
import PublicNav from "@/components/layout/PublicNav";
import PollCard from "@/components/polls/PollCard";
import {pollApi} from "@/components/polls/pollApi";
import {BarChart3,Loader2} from "lucide-react";

export default function Polls(){
 const [params]=useSearchParams(),target=params.get("poll");
 const [rows,setRows]=useState([]),[more,setMore]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState(""),[focus,setFocus]=useState(null);
 const load=async(offset=0)=>{
  setBusy(true);setError("");
  try{const r=await pollApi("list",{offset});setRows(old=>offset?[...old,...r.polls.filter(p=>!old.some(x=>x.id===p.id))]:r.polls);setMore(r.has_more);}
  catch(e){setError(e.message);}finally{setBusy(false);}
 };
 useEffect(()=>{document.title="Fan Polls | DKO Wrestling";load();},[]);
 useEffect(()=>{let active=true;setFocus(null);if(target)pollApi("detail",{poll_id:target}).then(r=>{if(active)setFocus(r.poll);}).catch(()=>{});return()=>{active=false;};},[target]);
 const items=focus?[focus,...rows.filter(p=>p.id!==focus.id)]:rows;
 return <div className="min-h-screen bg-background"><PublicNav/><main className="max-w-6xl mx-auto px-4 py-10 md:py-14">
  <div className="mb-9 border-b border-border pb-6"><div className="flex items-center gap-2 text-primary font-oswald uppercase tracking-widest text-sm"><BarChart3 className="w-5 h-5"/> DKO community</div><h1 className="font-oswald text-4xl sm:text-5xl uppercase font-bold mt-2">Fan polls</h1><p className="text-muted-foreground text-sm mt-3">Vote on wrestling debates, predictions and fan favourites.</p></div>
  {error&&<div role="alert" className="text-red-400 text-sm mb-5">{error} <button onClick={()=>load()} className="underline">Retry</button></div>}
  {busy&&!items.length?<div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary"/></div>:!items.length&&!error?<div className="border border-border bg-card rounded-lg text-center p-12"><BarChart3 className="mx-auto w-9 h-9 text-muted-foreground mb-3"/><h2 className="font-oswald text-xl">No polls published yet</h2><p className="text-sm text-muted-foreground mt-2">Check back for the next fan poll.</p></div>:<div className="grid gap-5 md:grid-cols-2 items-start">{items.map((p,i)=><PollCard key={p.id} initial={p} autoLoad={p.id===target||i===0}/>)}</div>}
  {more&&<button disabled={busy} onClick={()=>load(rows.length)} className="mt-7 block mx-auto border border-border bg-card px-6 py-2 rounded font-oswald uppercase hover:border-primary disabled:opacity-50">{busy?"Loading…":"Load more polls"}</button>}
 </main></div>;
}
