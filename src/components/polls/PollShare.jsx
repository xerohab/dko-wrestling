import {useState} from "react";
import {Link2} from "lucide-react";
export default function PollShare({pollId}){
 const [status,setStatus]=useState(""),[fallback,setFallback]=useState(false);
 const url=new URL("/polls/"+encodeURIComponent(pollId),window.location.origin).href;
 const copy=async()=>{
  try{await navigator.clipboard.writeText(url);setStatus("Link copied");setFallback(false);}
  catch{setFallback(true);setStatus("Select and copy the link below.");}
 };
 return <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={copy} className="inline-flex items-center gap-1 text-sm rounded border border-border px-3 py-2 hover:border-primary"><Link2 className="w-4 h-4"/> Copy link</button>{status&&<span role="status" className="text-xs text-muted-foreground">{status}</span>}{fallback&&<input aria-label="Poll share link" className="text-xs w-full bg-secondary border border-border rounded p-2" value={url} readOnly onFocus={e=>e.target.select()}/>}</div>;
}
