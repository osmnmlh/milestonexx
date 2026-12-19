"use client";
import { useEffect, useState } from "react";
import { encodeFunctionData, formatEther, isAddress, parseEther, zeroAddress, type Address, type Hex } from "viem";
import { useAccount, usePublicClient, useWalletClient } from "wagmi";
import { ProjectFactoryAbi as abi } from "@/abi/v1/ProjectFactory";
import { monadTestnet, txUrl } from "@/lib/chain";
import { Button } from "@/components/ui";

type RecordTx = {hash: Hex; factory?: Address};
export function DeployPanel({bytecode, runtime}: {bytecode: Hex; runtime: Hex}) {
  const { address, chainId } = useAccount();
  const rpc = usePublicClient({chainId: 10143});
  const { data: wallet } = useWalletClient();
  const [history, setHistory] = useState<RecordTx[]>([]);
  const [names, setNames] = useState<Address[]>([]);
  const [status,setStatus] = useState("");
  const [reporter,setReporter] = useState("");
  const [busy,setBusy] = useState(false);
  const key = "mx-10143-" + address + "-" + runtime.slice(-80);
  const ready = address && chainId === 10143 && wallet && rpc;
  const factory = history[0]?.factory;
  const pending = history.find(t=>!t.factory);
  useEffect(()=>{
    setHistory(JSON.parse(localStorage.getItem(key) || "[]"));
    setNames([]);
    setStatus("");
  },[key]);
  useEffect(()=>{
    if (!rpc || !factory) return;
    let live = true;
    rpc.readContract({address: factory,abi,functionName:"getProjects"}).then(x=>{
      if(live) setNames([...x]);
    }).catch(()=>setStatus("Projeler okunamadı. Ağı kontrol et."));
    return ()=>{live=false;};
  },[factory, rpc, history]);

  async function submit() {
    if (!ready || busy) return;
    setBusy(true);
    const save = (list: RecordTx[]) => {
      setHistory(list);
      localStorage.setItem(key,JSON.stringify(list));
    };
    try {
      if (await rpc.getChainId() !== 10143 || await wallet.getChainId() !== 10143) throw Error("Monad Testnet seç.");
      let hash = pending?.hash;
      if (!hash) {
        let data = bytecode;
        if (factory) {
          if (await rpc.getCode({address:factory}) !== runtime) throw Error("Factory kodu yerel derlemeyle uyuşmuyor.");
          const projects = await rpc.readContract({address:factory,abi,functionName:"getProjects"});
          if (projects.length !== names.length || projects.length >= 2) throw Error("Proje listesi değişti. Sayfayı yenile.");
          const end = (await rpc.getBlock()).timestamp + 7200n;
          const operator = reporter.trim() || zeroAddress;
          if (!isAddress(operator) || operator.toLowerCase()===address.toLowerCase()) throw Error("Rapor için ayrı bir adres gir veya boş bırak.");
          data = encodeFunctionData({abi,functionName:"createProject",args:[{
            founder:address,reporter:operator,name:projects.length ? "MileStoneX B" : "MileStoneX A",
            fundingDeadline:end,reviewWindow:120n,
            phases:[1n,3n,5n].map((h,i)=>({target:parseEther(i?"0.04":"0.02"),
              minimum:parseEther(i?"0.024":"0.012"),submitDeadline:end+h*3600n}))
          }]});
        }
        const call = {account:address,to:factory,data,value:0n};
        const gas = (await rpc.estimateGas(call))*115n/100n;
        const price = await rpc.getGasPrice();
        const cost = gas*price;
        if (await rpc.getBalance({address})<cost) throw Error("Gas için test MON bakiyesi yetersiz.");
        setStatus("Tahmini ağ ücreti "+formatEther(cost)+" MON. Son tutarı MetaMask’te kontrol et.");
        hash = await wallet.sendTransaction({...call,chain:monadTestnet,gas});
        save([...history,{hash}]);
      }
      const receipt = await rpc.waitForTransactionReceipt({hash});
      const previous = history.filter(t=>t.hash!==hash);
      if (receipt.status !== "success") { save(previous); throw Error("İşlem zincirde geri alındı."); }
      const deployed = factory ?? receipt.contractAddress;
      if (!deployed || await rpc.getCode({address:deployed}) !== runtime) throw Error("Factory doğrulanamadı.");
      save([...previous,{hash,factory:deployed}]);
      setStatus("İşlem onaylandı. Factory kodu doğrulandı.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message.slice(0,350) : "İşlem tamamlanamadı.");
    } finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-2xl space-y-6 py-16">
    <p className="text-sm font-bold text-accent">MONAD TESTNET · 10143</p>
    <h1 className="text-4xl font-bold">MileStoneX kurulumu</h1>
    <p>Kurucu cüzdanıyla bağlan. Önce ortak factory, sonra A ve B projeleri oluşturulur. Her işlem ayrı imzalanır. Yatırım yapılmaz, yalnızca ağ ücreti ödenir.</p>
    <div className="bento space-y-4 p-6">
      <p className="break-all">{address ?? "MetaMask ile bağlan"}</p>
      <p>Proje başına 0,1 MON hedef · %60 eşik · 120 sn inceleme</p>
      {factory && <p className="break-all">Factory · {factory}</p>}
      {factory && names.length < 2 && <label className="block">Rapor yayımlayan ayrı cüzdan (isteğe bağlı)
        <input className="mt-2 w-full rounded-xl border p-3" value={reporter} onChange={e=>setReporter(e.target.value)} placeholder="Boşsa zincire rapor özeti yazılmaz" /></label>}
      {(pending || names.length<2) && <Button disabled={!ready||busy} onClick={submit}>
        {busy?"İşlem bekleniyor…":pending?"Makbuzu kontrol et":!factory?"1 · Factory oluştur":names.length?"3 · MileStoneX B oluştur":"2 · MileStoneX A oluştur"}
      </Button>}
      <p role="status" className="break-words">{ready ? status : "Monad Testnet ağına geç ve cüzdanını bağla."}</p>
      {history.map(t=><a key={t.hash} className="block break-all text-sm underline" href={txUrl(t.hash)} target="_blank" rel="noreferrer">{t.hash}</a>)}
    </div>
    {names.map((a,i)=><a key={a} className="block break-all underline" href={"/demo/"+a}>MileStoneX {i?"B":"A"} · {a}</a>)}
  </section>;
}
