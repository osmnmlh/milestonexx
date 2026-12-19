"use client";
import Link from "next/link";
import { useState } from "react";
import { formatEther, parseEther, isAddress, keccak256, stringToHex, zeroAddress, zeroHash, type Address } from "viem";
import { useAccount, useReadContracts } from "wagmi";
import { MilestoneEscrowAbi as abi } from "@/abi/v1/MilestoneEscrow";
import { ProjectRightsAbi } from "@/abi/v1/ProjectRights";
import { Button } from "@/components/ui";
import { ReviewNotice } from "@/components/project/ReviewNotice";
import { useTx } from "@/lib/tx";
import { useNow } from "@/lib/useNow";
import { addrUrl, txUrl } from "@/lib/chain";

const field="block mt-2 rounded-xl bg-white border border-line-strong p-3 w-full";
const mon=(n?:bigint)=>n===undefined?"…":formatEther(n)+" MON";
const labels=["Fonlama","Çalışma","İnceleme","Tamamlandı","İptal edildi"];
const query={refetchInterval:4000,retry:false} as const;
const date=(n:bigint)=>new Date(Number(n)*1000).toLocaleString("tr-TR");
export function NativeProject({escrow}:{escrow:Address}) {
  const {address,chainId}=useAccount();
  const tx=useTx();
  const now=BigInt(useNow());
  const [lookup,setLookup]=useState("");
  const [values,setValues]=useState(["0.002","0.004","0.004"]);
  const [units,setUnits]=useState("100");
  const [uri,setUri]=useState("");
  const [digest,setDigest]=useState("");
  const [reason,setReason]=useState("Eksik teslim");
  const [error,setError]=useState("");
  const e={address:escrow,abi,chainId:10143} as const;
  const core=useReadContracts({contracts:[
    {...e,functionName:"name"},{...e,functionName:"founder"},{...e,functionName:"state"},
    {...e,functionName:"currentMilestone"},{...e,functionName:"fundingDeadline"},
    {...e,functionName:"totalFunded"},{...e,functionName:"totalReleased"},{...e,functionName:"rights"},
    {...e,functionName:"reporter"},{...e,functionName:"totalPenalties"},{...e,functionName:"feesClaimed"},
    {...e,functionName:"totalRefunded"},{...e,functionName:"milestoneCount"}
  ],query});
  const d=core.data;
  const founder=d?.[1].result, state=d?.[2].result, i=d?.[3].result??0n;
  const owner=!!address && address===founder;
  const who=owner ? (isAddress(lookup)?lookup:zeroAddress) : address??zeroAddress;
  const details=useReadContracts({contracts:[
    {...e,functionName:"agreements",args:[who]},{...e,functionName:"getTranches",args:[who]},
    {...e,functionName:"refundableOf",args:[who]},{...e,functionName:"withdrawalQuote",args:[who]},
    {chainId:10143,abi:ProjectRightsAbi,address:d?.[7].result??zeroAddress,functionName:"balanceOf",args:[who]},
    {...e,functionName:"getMilestone",args:[i]}
  ],query:{...query,enabled:!!d?.[7].result}});
  const phases=useReadContracts({contracts:[0n,1n,2n].flatMap(n=>[
    {...e,functionName:"getMilestone",args:[n]} as const,
    {...e,functionName:"approved",args:[who,n]} as const,
    {...e,functionName:"settled",args:[who,n]} as const
  ]),query});
  const a=details.data?.[0].result, parts=details.data?.[1].result, refund=details.data?.[2].result;
  const quote=details.data?.[3].result, current=details.data?.[5].result;
  if(!d || !founder || state===undefined || !current || !a || d[12].result!==3n)
    return <p className="py-16">Üç aşamalı demo projesi okunuyor. Veri gelmezse adresi ve Monad Testnet bağlantısını kontrol et.</p>;
  const end=d[4].result??0n;
  const ok=address && chainId===10143 && !tx.pending;
  const open=state===0 && now<end;
  const reviewing=state===2 && now<current.reviewEnd;
  const active=a[8]&&!a[9];
  const offered=a[0]!==zeroHash;
  const run=async(label:string,functionName:string,args:readonly unknown[]=[],value?:bigint)=>{
    if(!ok)return;
    setError("");
    try{
      await tx.send({address:escrow,abi,account:address,label,functionName,args,value});
      await Promise.all([core.refetch(),details.refetch(),phases.refetch()]);
    }catch{setError("İşlem tamamlanamadı. Cüzdanı ve güncel proje durumunu kontrol et.");}
  };
  const action=(label:string,fn:string,args:readonly unknown[]=[],value?:bigint)=>
    <Button disabled={!ok} onClick={()=>run(label,fn,args,value)}>{label}</Button>;
  function propose(){
    if(!values.every(v=>/^\d+(\.\d{1,18})?$/.test(v)) || !/^\d+$/.test(units) || Number(units)>10000)
      return setError("MON tutarlarını noktayla ve hak birimini 0–10000 arasında tam sayı olarak gir.");
    const amounts=values.map(v=>parseEther(v));
    if(!amounts.some(x=>x>0n))return setError("En az bir faza tutar gir.");
    return run("Teklif gönder","offer",[amounts,Number(units),end]);
  }
  return <div className="space-y-6 py-12">
    <Link href="/demo" className="text-accent">← Kurulum</Link>
    <h1 className="text-4xl font-bold">{d[0].result} · {labels[state]}</h1>
    <a href={addrUrl(escrow)} target="_blank" rel="noreferrer" className="block break-all underline">Escrow · {escrow}</a>
    <p className="break-all">Kurucu · {founder}</p>
    <div className="grid gap-4 md:grid-cols-3">
      {["Yatırılan","Ödenen","İade edilen"].map((l,k)=><div key={l} className="bento p-5">{l}<p className="text-2xl font-semibold">{mon([d[5],d[6],d[11]][k].result)}</p></div>)}
    </div>
    <div className="grid gap-4 md:grid-cols-3">
      {[0,1,2].map(k=>{
        const m=phases.data?.[3*k].result;
        if(!m || typeof m!=="object")return null;
        const payable=m.approved>=m.minimum && phases.data?.[3*k+1].result===true && phases.data?.[3*k+2].result===false;
        return <section className="bento space-y-2 p-5" key={k}>
          <h2 className="text-xl font-bold">Faz {k+1} {BigInt(k)===i?"· Güncel":""}</h2>
          <p>Hedef {mon(m.target)}</p><p>Eşik {mon(m.minimum)}</p><p>Onay {mon(m.approved)}</p>
          <p className="text-sm text-muted">Teslim {date(m.submitDeadline)}</p>
          {parts?.length===3&&<p>Teklif payı {mon(parts[k])}</p>}
          {payable&&action("Kurucuya aktar","settle",[who,BigInt(k)])}
        </section>;
      })}
    </div>
    {!address || chainId!==10143 ? <p>MetaMask ile Monad Testnet ağına bağlan.</p> : null}
    {owner&&<label className="block">İncelenecek yatırımcı adresi<input className={field} placeholder="0x…" value={lookup} onChange={ev=>setLookup(ev.target.value.trim())}/></label>}
    {offered && <section className="bento space-y-3 p-6">
      <p className="break-all">Yatırımcı · {who}</p>
      <p>{mon(a[1])} · {a[6]} / 10.000 hak · Kazanılan {String(details.data?.[4].result??0n)}</p>
      <p>{a[9]?"Ayrıldı":a[8]?"Fonlandı":a[7]?"Kabul edildi":"Teklif bekliyor"} · Son fonlama {date(a[5])}</p>
      {owner && open && !a[7] && now<a[5] && parts?.length===3 && action("Koşulları kabul et","accept",[who,a[0]])}
      {!owner && open && a[7] && !a[8] && now<a[5] && action(mon(a[1])+" yatır","fund",[],a[1])}
      {!a[8]&&(!open||now>=a[5])&&action("Rezervasyonu kaldır","expireOffer",[who])}
    </section>}
    <section className="bento space-y-4 p-6">
      <p>Gönüllü çıkışta kesinleşmemiş bakiyeden faz sırasıyla %5, %3, %1 kesilir. İncelemede ret ve korumalı iadeler kesintisizdir. Haklar test birimidir.</p>
      {open && !owner && !a[7] && <>
        <p>Faz tutarlarını ve toplam hak teklifini belirle. Teklif {date(end)} tarihinde sona erer.</p>
        <div className="grid gap-3 md:grid-cols-4">{values.map((v,k)=><label key={k}>Faz {k+1} · MON<input className={field} value={v} onChange={ev=>setValues(values.map((x,j)=>j===k?ev.target.value:x))}/></label>)}
          <label>Hak birimi<input className={field} value={units} onChange={ev=>setUnits(ev.target.value)}/></label>
        </div>
        <Button disabled={!ok} onClick={propose}>Teklif gönder</Button>
      </>}
      {state===0 && (owner||!open) && (d[5].result??0n)>0n && now<=current.submitDeadline && action("Fonlamayı kapat ve başlat","start")}
      {state===1 && owner && now<=current.submitDeadline && <>
        <label className="block">GitHub commit veya demo bağlantısı<input className={field} type="url" value={uri} onChange={ev=>setUri(ev.target.value.trim())}/></label>
        {/^https:\/\/[^\s]+$/.test(uri)&&action("İncelemeyi başlat","submitMilestone",[keccak256(stringToHex(uri)),uri])}
      </>}
      {state===2&&<p className="break-all">Kanıt · {current.evidenceURI} · İnceleme sonu {date(current.reviewEnd)}</p>}
      {reviewing&&address===d[8].result&&current.reportHash===zeroHash&&<>
        <input className={field} placeholder="Rapor SHA-256 · 0x…" value={digest} onChange={ev=>setDigest(ev.target.value.trim())}/>
        {/^0x[0-9a-f]{64}$/i.test(digest)&&action("Rapor özetini kaydet","publishReport",[i,current.evidenceHash,digest])}
      </>}
      {reviewing&&active&&!owner&&a[4]===i&&<>
        <ReviewNotice escrow={escrow} phase={i}/>
        {action(mon(parts?.[Number(i)])+" onayla","approve",[i])}
        <select className={field} value={reason} onChange={ev=>setReason(ev.target.value)}><option>Eksik teslim</option><option>Hedef değişti</option><option>Kanıt yetersiz</option></select>
        <Button disabled={!ok} variant="bad" onClick={()=>run("Reddet ve ayrıl","reject",[i,keccak256(stringToHex(reason))])}>Reddet ve ayrıl</Button>
      </>}
      {state===2&&!reviewing&&action("Fazı sonuçlandır","finalizeMilestone")}
      {state<2&&now>current.submitDeadline&&action("Süre aşımını kaydet","cancelExpired")}
      {!owner&&refund!==undefined&&refund>0n&&action(mon(refund)+" iade al","claimRefund")}
      {!owner&&quote&&quote[0]>0n&&<details><summary>Gönüllü ayrıl · Kesinti {mon(quote[1])}</summary>{action(mon(quote[0])+" al ve ayrıl","withdraw",[i])}</details>}
      {owner&&d[9].result!==d[10].result&&action("Kesintileri al","claimFees")}
      {owner&&state<3&&<details><summary>Projeyi sonlandırma</summary>{action("Projeyi kalıcı olarak durdur","stop")}</details>}
      {error&&<p role="alert">{error}</p>}
      {tx.hash&&<a href={txUrl(tx.hash)} className="block break-all underline" target="_blank" rel="noreferrer">Son işlem · {tx.hash}</a>}
    </section>
  </div>;
}
