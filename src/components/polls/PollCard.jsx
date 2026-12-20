import {useEffect,useState} from "react";
import {Link,useLocation} from "react-router-dom";
import {useAuth} from "@/lib/AuthContext";
import {pollApi} from "./pollApi";
import PollShare from "./PollShare";
import {CheckCircle2, Loader2, LockKeyhole, BarChart3} from "lucide-react";

export function PollResults({poll,results,myVote}){
 return <div className="space-y-3" aria-label="Poll results">
  {poll.options.map(o=>{
   const count=results.counts[o.id]||0, pct=results.total?Math.round(count/results.total*100):0;
   return <div key={o.id} className="space-y-1">
    <div className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2 min-w-0 break-words">{o.label}{myVote===o.id&&<CheckCircle2 className="shrink-0 h-4 w-4 text-primary" aria-label="Your vote"/>}</span><span className="shrink-0 font-semibold tabular-nums">{pct}% <span className="font-normal text-muted-foreground">({count})</span></span></div>
    <div className="h-2.5 rounded bg-secondary overflow-hidden" role="progressbar" aria-label={o.label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded bg-primary transition-all" style={{width:pct+"%"}}/></div>
   </div>;
  })}
  <p className="text-xs text-muted-foreground">{results.total.toLocaleString()} {results.total===1?"vote":"votes"}</p>
 </div>;
}
export default function PollCard({initial,autoLoad=false}){
 const {user,isLoadingAuth}=useAuth();
 const location=useLocation();
 const [details,setDetails]=useState(null), [expanded,setExpanded]=useState(autoLoad), [selection,setSelection]=useState(""), [busy,setBusy]=useState(false), [error,setError]=useState("");
 const poll=details?.poll||initial;
 useEffect(()=>{
  if(!expanded||isLoadingAuth)return;
  let active=true;setBusy(true);setError("");setDetails(null);setSelection("");
  pollApi("detail",{poll_id:initial.id}).then(d=>{if(active)setDetails(d);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setBusy(false);});
  return()=>{active=false;};
 },[expanded,initial.id,user?.id,isLoadingAuth]);
 const reload=async()=>{setBusy(true);setError("");try{setDetails(await pollApi("detail",{poll_id:initial.id}));}catch(e){setError(e.message);}finally{setBusy(false);}};
 const vote=async e=>{
  e.preventDefault();if(!selection||busy||!details?.can_vote)return;
  setBusy(true);setError("");
  try{setDetails(await pollApi("vote",{poll_id:initial.id,option_id:selection}));}catch(e){setError(e.message);try{setDetails(await pollApi("detail",{poll_id:initial.id}));}catch{}}
  finally{setBusy(false);}
 };
 return <article className="rounded-lg border border-border bg-card overflow-hidden">
  <div className="border-t-2 border-primary p-5 space-y-4">
   <div className="flex justify-between items-center gap-2"><span className="inline-flex items-center gap-1.5 text-primary font-oswald uppercase tracking-wider text-xs"><BarChart3 className="w-4 h-4"/> Fan poll</span><span className={"rounded px-2 py-1 text-xs font-medium "+(poll.status==="open"?"bg-emerald-500/10 text-emerald-400":"bg-secondary text-muted-foreground")}>{poll.status==="open"?"Voting open":"Closed"}</span></div>
   <h2 className="font-oswald text-2xl font-bold leading-tight break-words">{poll.question}</h2>
   {poll.description&&<p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">{poll.description}</p>}
   {poll.status==="open"&&poll.closes_at&&<p className="text-xs text-muted-foreground">Closes {new Date(poll.closes_at).toLocaleString()}</p>}
   <div className="flex flex-wrap items-center gap-2"><Link className="text-sm text-muted-foreground hover:text-primary underline" to={"/polls/"+encodeURIComponent(poll.id)}>Poll page</Link><PollShare pollId={poll.id}/></div>
   {!expanded?<button onClick={()=>setExpanded(true)} className="w-full bg-primary hover:bg-red-700 text-white rounded py-3 font-oswald font-medium uppercase tracking-wide">{poll.status==="open"?"View poll":"View results"}</button>:<>
    {busy&&!details&&<div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="animate-spin w-4 h-4"/> Loading poll…</div>}
    {error&&<p role="alert" className="text-sm text-red-400">{error} <button type="button" onClick={reload} className="underline" disabled={busy}>Retry</button></p>}
    {details?.results?<><PollResults poll={poll} results={details.results} myVote={details.my_vote}/>{details.my_vote&&<p className="text-sm text-emerald-400 flex gap-2 items-center"><CheckCircle2 className="w-4 h-4"/> Your vote is recorded.</p>}<button onClick={reload} disabled={busy} className="text-sm text-muted-foreground hover:text-primary underline">Refresh results</button></>:details&&<form onSubmit={vote} className="space-y-3">
      <fieldset disabled={busy||!details.can_vote} className="space-y-2"><legend className="sr-only">Choose one answer</legend>
       {poll.options.map(o=><label key={o.id} className={"flex items-center gap-3 p-3 border rounded cursor-pointer transition-colors "+(selection===o.id?"border-primary bg-primary/10":"border-border hover:border-primary/60")}><input type="radio" name={"poll-"+poll.id} value={o.id} checked={selection===o.id} onChange={()=>setSelection(o.id)} className="accent-red-600 shrink-0"/><span className="text-sm break-words min-w-0">{o.label}</span></label>)}
      </fieldset>
      {details.can_vote?<button type="submit" disabled={!selection||busy} className="w-full bg-primary hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded py-3 font-oswald font-medium uppercase tracking-wide">{busy?"Submitting…":"Cast vote"}</button>:<Link to={"/login?returnTo="+encodeURIComponent(location.pathname+location.search)} className="flex justify-center items-center gap-2 w-full bg-primary hover:bg-red-700 text-white rounded py-3 font-oswald font-medium uppercase tracking-wide"><LockKeyhole className="w-4 h-4"/> Sign in to vote</Link>}
      <p className="text-xs text-muted-foreground text-center">One vote per account. Results unlocked after voting or when voting closes.</p>
    </form>}
   </>}
  </div>
 </article>;
}
