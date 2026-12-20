import {base44} from "@/api/base44Client";
export async function pollApi(action,fields={}){
 try{
  const {data}=await base44.functions.invoke("polls",{action,...fields});
  if(!data||data.error)throw new Error(data?.error||"Poll service unavailable.");
  return data;
 }catch(e){throw new Error(e?.response?.data?.error||e?.message||"Poll service unavailable.");}
}
