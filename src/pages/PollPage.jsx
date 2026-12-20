import {useEffect,useState} from "react";
import {Link,useParams} from "react-router-dom";
import {ArrowLeft,Loader2} from "lucide-react";
import PublicNav from "@/components/layout/PublicNav";
import PollCard from "@/components/polls/PollCard";
import {pollApi} from "@/components/polls/pollApi";
export default function PollPage(){
 const {id}=useParams();
 const [poll,setPoll]=useState(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let active=true;setPoll(null);setError("");setLoading(true);document.title="Fan Poll | DKO Wrestling";
  pollApi("detail",{poll_id:id}).then(r=>{if(active){setPoll(r.poll);document.title=r.poll.question+" | DKO Wrestling";}}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[id,attempt]);
 return <div className="min-h-screen bg-background"><PublicNav/><main className="max-w-2xl mx-auto px-4 py-10"><Link to="/polls" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary mb-6"><ArrowLeft className="w-4 h-4"/> All fan polls</Link>
  {loading?<div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary"/></div>:poll?<PollCard key={poll.id} initial={poll} autoLoad/>:<section className="border border-border bg-card rounded-lg p-8 text-center"><h1 className="font-oswald text-2xl font-bold">{error==="Poll not found"?"Poll not available":"Unable to load poll"}</h1><p role="alert" className="text-sm text-muted-foreground mt-3">{error==="Poll not found"?"This poll may have been removed or not published yet.":error}</p>{error!=="Poll not found"&&<button className="mt-4 text-primary underline" onClick={()=>setAttempt(a=>a+1)}>Try again</button>}</section>}
 </main></div>;
}
