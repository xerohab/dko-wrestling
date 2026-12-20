import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {BarChart3,ArrowRight} from "lucide-react";
import {pollApi} from "./pollApi";
export default function FeaturedPoll(){
 const [poll,setPoll]=useState(null);
 useEffect(()=>{let live=true;pollApi("featured").then(r=>{if(live)setPoll(r.poll);}).catch(()=>{});return()=>{live=false;};},[]);
 if(!poll)return null;
 return <section className="mb-8 rounded-lg border border-border border-l-4 border-l-primary bg-card p-5 flex flex-col sm:flex-row sm:items-center gap-4 justify-between"><div className="min-w-0"><span className="inline-flex gap-2 items-center text-primary font-oswald uppercase tracking-wider text-xs"><BarChart3 className="w-4 h-4"/> Fan poll · Voting open</span><h2 className="font-oswald text-xl font-bold mt-2 break-words">{poll.question}</h2></div><Link to={"/polls?poll="+encodeURIComponent(poll.id)} className="shrink-0 flex justify-center items-center gap-2 bg-primary rounded text-white px-5 py-3 font-oswald uppercase tracking-wider text-sm hover:bg-red-700">Vote now <ArrowRight className="w-4 h-4"/></Link></section>;
}
