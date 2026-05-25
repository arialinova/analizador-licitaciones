import { useState, useCallback, useRef, useEffect, Component } from "react";

class ErrorBoundary extends Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(e) { return { error: e }; }
  render() {
    if (this.state.error) return (
      <div style={{padding:32,fontFamily:"monospace",background:"#fff3cd",minHeight:"100vh"}}>
        <div style={{fontWeight:700,fontSize:16,color:"#856404",marginBottom:12}}>Error capturado — copia este texto para diagnosticar</div>
        <pre style={{background:"white",padding:16,borderRadius:8,fontSize:11,whiteSpace:"pre-wrap",wordBreak:"break-all",border:"1px solid #ffc107",maxHeight:400,overflow:"auto"}}>{String(this.state.error)}{"\n\n"}{this.state.error?.stack}</pre>
        <button onClick={()=>this.setState({error:null})} style={{marginTop:12,padding:"8px 16px",background:"#0d2340",color:"white",border:"none",borderRadius:6,cursor:"pointer"}}>Reintentar</button>
      </div>
    );
    return this.props.children;
  }
}

// ── Supabase ──
const SUPA_URL = 'https://hwxvgtixzaxbygosjsoc.supabase.co';
const SUPA_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh3eHZndGl4emF4Ynlnb3Nqc29jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkzNjU3NDQsImV4cCI6MjA5NDk0MTc0NH0.EsJ8IHYTRTKWzXkXKA2bWfl0mE2dfE1nuMlbSbNb26U';
const sbH = () => ({'apikey':SUPA_KEY,'Authorization':`Bearer ${SUPA_KEY}`,'Content-Type':'application/json'});

const sbUrl = path => `${SUPA_URL}/rest/v1/${path}${path.includes('?')?'&':'?'}apikey=${SUPA_KEY}`;
const testConn = async () => {
  try {
    const r=await fetch(sbUrl('evaluadas?limit=1'),{headers:sbH()});
    if(r.ok) return {ok:true, status:r.status, msg:''};
    let body=''; try{body=await r.text();}catch(_){}
    return {ok:false, status:r.status, msg:body.slice(0,200)};
  } catch(e) {
    return {ok:false, status:0, msg:'Error de red: '+e.message};
  }
};
const loadEvaluadas = async () => {
  try {
    const r=await fetch(sbUrl('evaluadas?order=analyzed_at.desc&limit=300'),{headers:sbH()});
    if(!r.ok)return[];
    return (await r.json()).map(e=>({key:e.key,title:e.title,source:e.source,pubDate:e.pub_date,link:e.link,ev:e.ev,analyzedAt:e.analyzed_at,analyzedBy:e.analyzed_by}));
  } catch(_){return[];}
};
const upsertEvaluada = async e => {
  try { await fetch(sbUrl('evaluadas'),{method:'POST',headers:{...sbH(),'Prefer':'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({key:e.key,title:e.title,source:e.source,pub_date:e.pubDate,link:e.link,ev:e.ev,analyzed_at:e.analyzedAt,analyzed_by:e.analyzedBy})}); }
  catch(_){}
};
const deleteEvaluada = async key => {
  try { await fetch(sbUrl(`evaluadas?key=eq.${encodeURIComponent(key)}`),{method:'DELETE',headers:sbH()}); }
  catch(_){}
};
const clearAllEvaluadas = async () => {
  try {
    const r=await fetch(sbUrl('evaluadas?select=key'),{headers:sbH()});
    if(!r.ok)return;
    const rows=await r.json();
    await Promise.all(rows.map(row=>deleteEvaluada(row.key)));
  } catch(_){}
};
const loadExcluidas = async () => {
  try {
    const r=await fetch(sbUrl('excluidas?order=excluded_at.desc'),{headers:sbH()});
    if(!r.ok)return[];
    return (await r.json()).map(e=>({key:e.key,title:e.title,excludedAt:e.excluded_at}));
  } catch(_){return[];}
};
const upsertExcluida = async e => {
  try { await fetch(sbUrl('excluidas'),{method:'POST',headers:{...sbH(),'Prefer':'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({key:e.key,title:e.title,excluded_at:e.excludedAt})}); }
  catch(_){}
};
const deleteExcluida = async key => {
  try { await fetch(sbUrl(`excluidas?key=eq.${encodeURIComponent(key)}`),{method:'DELETE',headers:sbH()}); }
  catch(_){}
};

// ── localStorage (configuración personal) ──
const lsGet = k => { try{return localStorage.getItem(k);}catch(_){return null;} };
const lsSet = (k,v) => { try{localStorage.setItem(k,v);}catch(_){} };

// ── Utilidades ──
const normTxt    = s => (s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g," ");
const tKey       = e => e.entryId||normTxt(e.title).replace(/[^a-z0-9]/g,"-").slice(0,80);
const scoreColor = s => s>=70?"#1a7a4a":s>=50?"#0e7c7b":s>=30?"#c9a84c":"#c0392b";
const classBadge = c => ({ALTA:{bg:"#d4edda",col:"#155724",bdr:"#28a745",lbl:"ALTA"},MEDIA:{bg:"#cce5ff",col:"#004085",bdr:"#007bff",lbl:"MEDIA"},BAJA:{bg:"#fff3cd",col:"#856404",bdr:"#ffc107",lbl:"BAJA"},POSIBLE_UTE:{bg:"#fff3cd",col:"#856404",bdr:"#ffc107",lbl:"UTE"},DESCARTAR:{bg:"#e2e3e5",col:"#383d41",bdr:"#adb5bd",lbl:"DESCARTAR"}})[c]||{bg:"#e2e3e5",col:"#383d41",bdr:"#adb5bd",lbl:"?"};
const fmtD  = s => { try{return new Date(s).toLocaleDateString("es-ES");}catch(_){return s||"";} };
const fmtDT = s => { try{return new Date(s).toLocaleString("es-ES",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"});}catch(_){return s||"";} };
const STATUS_L = {PUB:"EN PLAZO",EV:"Evaluacion",EVA:"Evaluacion",ADJ:"Adjudicada",RES:"Resuelta",CEL:"Celebrada"};
const TYPE_L   = {obras:"Obra",suministros:"Suministro",servicios:"Servicio",privado:"Privado"};

function cleanXml(raw) {
  let s=raw.replace(/^\uFEFF/,"").replace(/^\uFFFE/,"");
  const fi=s.indexOf("<"); if(fi>0)s=s.slice(fi); s=s.trim();
  if(!s)throw new Error("No se encontro XML.");
  if(/^<!DOCTYPE\s+html/i.test(s)||/^<html/i.test(s))throw new Error("El contenido es HTML, no XML.");
  return s;
}
function getFirst(el,tags){
  for(const tag of tags){
    const local=tag.includes(":")?tag.split(":").pop():tag;
    let n; try{n=el.getElementsByTagNameNS("*",local);}catch(_){}
    if(!n?.length)try{n=el.getElementsByTagName(local);}catch(_){}
    if(!n?.length)continue;
    const x=n[0]; const h=x.getAttribute?.("href"); if(h)return h;
    const t=x.textContent?.trim(); if(t)return t;
  }
  return "";
}
function detectType(s,tc){
  if(tc){if(tc==="1"||tc==="5")return"obras";if(tc==="3")return"suministros";return"servicios";}
  const m=s.match(/Tipo de contrato[^<]*<\/b>\s*([^<\n\r]+)/i);
  if(m){const t=m[1].trim().toLowerCase();if(t.includes("obra"))return"obras";if(t.includes("suministr")||t.includes("subministr"))return"suministros";if(t.includes("privado"))return"privado";}
  return"servicios";
}
function tryExtract(doc,source){
  const entries=[];
  let ae=[]; try{ae=Array.from(doc.getElementsByTagNameNS("*","entry"));}catch(_){}
  if(!ae.length)try{ae=Array.from(doc.getElementsByTagName("entry"));}catch(_){}
  if(ae.length){
    ae.forEach(e=>{
      if((e.tagName||e.nodeName||"").includes("deleted-entry"))return;
      const title=getFirst(e,["title"])||"(sin titulo)";
      const summary=getFirst(e,["summary","content","description"]);
      const link=getFirst(e,["link","id","guid"]);
      const entryId=getFirst(e,["id"]);
      const updated=getFirst(e,["updated"]);
      const status=getFirst(e,["ContractFolderStatusCode"])||"";
      const tc=getFirst(e,["TypeCode"]);
      const issued=getFirst(e,["IssueDate"]);
      const pubDate=issued||getFirst(e,["published","updated","dc:date","date"]);
      entries.push({title,summary,link,entryId,updated,pubDate,source,status,isNew:!status||status==="PUB",contractType:detectType(summary,tc)});
    });
    return entries;
  }
  let items=[]; try{items=Array.from(doc.getElementsByTagNameNS("*","item"));}catch(_){}
  if(!items.length)try{items=Array.from(doc.getElementsByTagName("item"));}catch(_){}
  items.forEach(e=>{
    const title=getFirst(e,["title"])||"(sin titulo)";
    const pubDate=getFirst(e,["pubDate","dc:date","date","published"]);
    const summary=getFirst(e,["description","summary","content"]);
    const link=getFirst(e,["link","guid"]);
    entries.push({title,summary,link,entryId:"",updated:"",pubDate,source,status:"PUB",isNew:true,contractType:detectType(summary,"")});
  });
  return entries;
}
function parseFeed(xmlText,source){
  let c; try{c=cleanXml(xmlText);}catch(e){return{entries:[],error:e.message};}
  const p=new DOMParser();
  const doc=p.parseFromString(c,"text/xml");
  const err=doc.querySelector("parsererror");
  if(err){const d2=p.parseFromString(c,"text/html");const e2=tryExtract(d2,source);if(e2.length)return{entries:e2,error:null};return{entries:[],error:"XML invalido: "+err.textContent.replace(/\n/g," ").slice(0,160)};}
  const entries=tryExtract(doc,source);
  if(!entries.length)return{entries:[],error:"Feed valido pero sin entradas."};
  return{entries,error:null};
}

const ESM={ene:1,feb:2,mar:3,abr:4,may:5,jun:6,jul:7,ago:8,sep:9,oct:10,nov:11,dic:12};
function toDate(str){
  if(!str)return null;
  const m=str.match(/(\d{1,2})\s+([a-z\u00e1-\u00fc]+)\.?\s+(\d{4})(?:\s+(\d{2}:\d{2}:\d{2}))?\s*([+-]\d{4})?/i);
  if(m){const mo=ESM[(m[2]||"").toLowerCase().slice(0,3)];if(mo){const d=new Date(`${m[3]}-${String(mo).padStart(2,"0")}-${m[1].padStart(2,"0")}T${m[4]||"00:00:00"}${m[5]?m[5].replace(/(\d{2})(\d{2})$/,"$1:$2"):"+00:00"}`);if(!isNaN(d.getTime()))return d;}}
  const dmy=str.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})(?:\s+(\d{2}:\d{2}))?/);
  if(dmy){const d=new Date(`${dmy[3]}-${dmy[2].padStart(2,"0")}-${dmy[1].padStart(2,"0")}T${dmy[4]?dmy[4]+":00":"00:00:00"}`);if(!isNaN(d.getTime()))return d;}
  const d=new Date(str);return isNaN(d.getTime())?null:d;
}
function filterByWindow(entries,ref,days){
  const end=new Date(ref+"T23:59:59"),start=new Date(ref+"T00:00:00");
  start.setDate(start.getDate()-(days-1));
  return entries.filter(e=>{const d=toDate(e.pubDate);return d&&d>=start&&d<=end;});
}
function deduplicate(entries){
  const byId=new Map(),byKey=new Map();
  entries.forEach(e=>{
    const id=e.entryId||"",key=e.title.toLowerCase().replace(/\s+/g," ").trim();
    if(id){const prev=byId.get(id);const dc=toDate(e.updated||e.pubDate);const dp=prev?toDate(prev.updated||prev.pubDate):null;if(!prev||(dc&&dp&&dc>dp))byId.set(id,e);}
    else{if(!byKey.has(key))byKey.set(key,e);}
  });
  return [...byId.values(),...byKey.values()];
}

async function preFilterTitle(title){
  const prompt="Inovalabs Digital es consultora tecnologica especializada en transformacion digital, IA, business intelligence, plataformas de gestion y consultoria de procesos. Agente Kit Digital y Kit Consulting.\n\nDada la siguiente licitacion publica, responde unicamente SI si podria ser de interes para Inovalabs, o NO si claramente no lo es (obras civiles, suministros materiales, servicios sociales, hosteleria, transporte de personas, etc).\n\nTitulo: "+title+"\n\nResponde solo: SI o NO";
  const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-haiku-4-5-20251001",max_tokens:5,messages:[{role:"user",content:prompt}]})});
  const data=await res.json();
  return (data.content?.[0]?.text||"").trim().toUpperCase().startsWith("SI");
}

async function evaluateTender(t){
  const prompt="Eres experto en licitaciones publicas espanolas. Evalua esta licitacion para Inovalabs Digital, consultora tecnologica en Vigo (Galicia) especializada en: transformacion digital, IA, business intelligence, plataformas de gestion y consultoria de procesos. Capacidad de desarrollo de software limitada. Agente Kit Digital/Kit Consulting.\n\nSCORING (100 pts): encaje estrategico 0-35 factibilidad 0-20 valor 0-15 alineacion digital 0-20 prob exito 0-10.\nCLASIFICACIONES: ALTA(>=65 factible solo) MEDIA(40-64) BAJA(<40) POSIBLE_UTE(>=50 pero escala exige consorcio) DESCARTAR(<25).\n\nLICITACION:\nTitulo: "+t.title+"\nFuente: "+t.source+"\nFecha: "+t.pubDate+"\nTipo: "+t.contractType+"\nDescripcion: "+(t.summary||"").replace(/<[^>]+>/g," ").slice(0,900)+"\nEnlace: "+t.link+"\n\nJSON SOLO:\n{\"score_100\":<0-100>,\"score_10\":<1-10>,\"clasificacion\":\"ALTA|MEDIA|BAJA|POSIBLE_UTE|DESCARTAR\",\"encaje_estrategico\":<0-35>,\"factibilidad\":<0-20>,\"valor_atractivo\":<0-15>,\"alineacion_digital\":<0-20>,\"probabilidad_exito\":<0-10>,\"importe_estimado\":\"<o null>\",\"plazo_oferta\":\"<o null>\",\"resumen_evaluacion\":\"<max 120 palabras>\",\"motivo_ute\":\"<o null>\",\"accion_recomendada\":\"<1 frase>\"}";
  const res=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model:"claude-sonnet-4-20250514",max_tokens:1000,messages:[{role:"user",content:prompt}]})});
  const data=await res.json();
  return JSON.parse((data.content?.[0]?.text||"").replace(/```json|```/g,"").trim());
}

function buildReport(results,refDate,winDays){
  const sorted=[...results].filter(r=>r.ok).sort((a,b)=>b.ev.score_100-a.ev.score_100);
  const high=sorted.filter(r=>["ALTA","MEDIA"].includes(r.ev.clasificacion));
  const ute=sorted.filter(r=>r.ev.clasificacion==="POSIBLE_UTE");
  const low=sorted.filter(r=>r.ev.clasificacion==="BAJA");
  const disc=sorted.filter(r=>r.ev.clasificacion==="DESCARTAR");
  const today=new Date(refDate+"T00:00:00").toLocaleDateString("es-ES",{day:"numeric",month:"long",year:"numeric"});
  const fromD=(()=>{const d=new Date(refDate+"T00:00:00");d.setDate(d.getDate()-(winDays-1));return d.toLocaleDateString("es-ES");})();
  const sc=ev=>`<table border="1" cellpadding="5" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:10pt;margin:6pt 0"><tr style="background:#0d2340;color:white"><th>Criterio</th><th>Max</th><th>Obt.</th></tr><tr><td>Encaje</td><td>35</td><td>${ev.encaje_estrategico}</td></tr><tr><td>Factibilidad</td><td>20</td><td>${ev.factibilidad}</td></tr><tr><td>Valor</td><td>15</td><td>${ev.valor_atractivo}</td></tr><tr><td>Alineacion digital</td><td>20</td><td>${ev.alineacion_digital}</td></tr><tr><td>Prob. exito</td><td>10</td><td>${ev.probabilidad_exito}</td></tr><tr style="font-weight:bold;background:#eee"><td>TOTAL</td><td>100</td><td>${ev.score_100}</td></tr></table>`;
  const blk=(r,i,pre)=>`<div style="border:1px solid #ccc;padding:10pt;margin:8pt 0">${r.ev.clasificacion==="POSIBLE_UTE"?`<p style="background:#fff3cd;color:#856404;padding:4pt;font-weight:bold;margin:-10pt -10pt 8pt">POSIBLE UTE</p>`:""}<p style="font-size:13pt;font-weight:bold;color:#0d2340">${pre}${i+1}. ${r.title}</p><table border="0" cellpadding="3" style="width:100%;font-size:10pt;margin:6pt 0"><tr><td style="color:#888">Organismo</td><td><b>${r.source}</b></td><td style="color:#888">Score</td><td style="color:${scoreColor(r.ev.score_100)};font-weight:bold">${r.ev.score_100}/100</td></tr><tr><td style="color:#888">Importe</td><td>${r.ev.importe_estimado||"Ver pliego"}</td><td style="color:#888">Plazo</td><td><b>${r.ev.plazo_oferta||"Ver pliego"}</b></td></tr>${r.link?`<tr><td style="color:#888">Enlace</td><td colspan="3"><a href="${r.link}">${r.link}</a></td></tr>`:""}</table><p style="font-size:10pt">${r.ev.resumen_evaluacion}</p>${r.ev.motivo_ute?`<p style="background:#fffbec;border-left:3pt solid #ffc107;padding:6pt;font-size:10pt;color:#7d5a00">UTE: ${r.ev.motivo_ute}</p>`:""}<p style="background:#e6f5f5;border-left:3pt solid #0e7c7b;padding:6pt;font-size:10pt;font-weight:bold">${r.ev.accion_recomendada||""}</p>${sc(r.ev)}</div>`;
  const rows=[...high,...ute,...low].map(r=>`<tr><td>${r.ev.clasificacion}</td><td>${r.title.slice(0,60)}</td><td>${r.source==="Contratos de Galicia"?"GAL":"NAC"}</td><td style="color:${scoreColor(r.ev.score_100)};font-weight:bold">${r.ev.score_100}/100</td><td>${r.ev.plazo_oferta||""}</td></tr>`).join("");
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><meta name="ProgId" content="Word.Document"><style>@page{margin:2cm 2.5cm}body{font-family:Calibri,sans-serif;font-size:11pt;color:#222}table{border-collapse:collapse}p{margin:0 0 6pt}</style></head><body><h1 style="font-size:18pt;color:#0d2340;border-bottom:2pt solid #0e7c7b;padding-bottom:6pt">INFORME DE LICITACIONES - INOVALABS DIGITAL</h1><p style="color:#777;font-size:10pt">Fecha: <b>${today}</b> - Ventana: <b>${fromD} a ${today}</b></p><h2 style="font-size:14pt;color:#0d2340;border-left:4pt solid #c9a84c;padding-left:8pt;margin-top:16pt">1. Resumen</h2><table border="1" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:10pt;margin:8pt 0"><tr style="background:#0d2340;color:white"><th>Cat.</th><th>Licitacion</th><th>Fuente</th><th>Score</th><th>Plazo</th></tr>${rows}${disc.length?`<tr><td>DESCARTAR (${disc.length})</td><td colspan="4">Varios</td></tr>`:""}</table>${high.length?`<h2 style="font-size:14pt;color:#0d2340;border-left:4pt solid #c9a84c;padding-left:8pt;margin-top:16pt">2. Prioritarias</h2>${high.map((r,i)=>blk(r,i,"2.")).join("")}`:""}${ute.length?`<h2 style="font-size:14pt;color:#0d2340;border-left:4pt solid #c9a84c;padding-left:8pt;margin-top:16pt">3. POSIBLE UTE</h2>${ute.map((r,i)=>blk(r,i,"3.")).join("")}`:""}${low.length?`<h2 style="font-size:14pt;color:#0d2340;border-left:4pt solid #c9a84c;padding-left:8pt;margin-top:16pt">4. Baja prioridad</h2>${low.map((r,i)=>blk(r,i,"4.")).join("")}`:""}${disc.length?`<h2 style="font-size:14pt;color:#0d2340;border-left:4pt solid #c9a84c;padding-left:8pt;margin-top:16pt">5. Descartadas</h2><table border="1" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:10pt"><tr style="background:#6c757d;color:white"><th>Titulo</th><th>Org.</th><th>Score</th><th>Motivo</th></tr>${disc.map(r=>`<tr><td>${r.title}</td><td>${r.source}</td><td style="color:#c0392b;font-weight:bold">${r.ev.score_10}/10</td><td>${r.ev.resumen_evaluacion}</td></tr>`).join("")}</table>`:""}<h2 style="font-size:14pt;color:#0d2340;border-left:4pt solid #c9a84c;padding-left:8pt;margin-top:16pt">Plan de Accion</h2><ol style="font-size:10pt;line-height:1.8">${[...high,...ute].filter(r=>r.ev.plazo_oferta).map(r=>`<li><b>${r.ev.plazo_oferta}:</b> ${r.ev.accion_recomendada}</li>`).join("")}<li>Alertas CPV 72000000, 72500000, 79411000.</li></ol><p style="margin-top:20pt;font-size:9pt;color:#aaa;border-top:1pt solid #eee;padding-top:6pt">Generado - ${today}</p></body></html>`;
}

function Card({children,style={}}){return <div style={{background:"white",borderRadius:8,padding:20,marginBottom:16,boxShadow:"0 1px 4px rgba(0,0,0,.08)",...style}}>{children}</div>;}
function Btn({onClick,disabled,color="#0d2340",children,small}){return <button onClick={onClick} disabled={disabled} style={{padding:small?"7px 14px":"10px 24px",background:disabled?"#ccc":color,color:"white",border:"none",borderRadius:7,fontSize:small?12:14,fontWeight:700,cursor:disabled?"not-allowed":"pointer",whiteSpace:"nowrap"}}>{children}</button>;}
function Toggle({checked,onChange,label,sub,color="#0e7c7b"}){return <label style={{display:"flex",alignItems:"center",gap:8,cursor:"pointer",userSelect:"none",background:checked?color+"18":"#f8f9fa",border:"1px solid "+(checked?color:"#dde2ea"),borderRadius:6,padding:"8px 12px",fontSize:12,fontWeight:600,color:checked?color:"#555"}}><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)} style={{width:15,height:15,cursor:"pointer"}}/>{label}{sub&&<span style={{fontWeight:400,color:"#888"}}>{sub}</span>}</label>;}
function SecTitle({n,label,right}){return <div style={{fontWeight:700,color:"#0d2340",marginBottom:14,fontSize:14,display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{display:"flex",alignItems:"center",gap:8}}><span style={{background:"#0d2340",color:"white",borderRadius:"50%",width:22,height:22,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:12,flexShrink:0}}>{n}</span>{label}</div>{right}</div>;}

function AppInner(){
  const today=new Date().toISOString().split("T")[0];

  const [galicia,setGalicia]=useState("");
  const [nacional,setNacional]=useState("");
  const [refDate,setRefDate]=useState(today);
  const [winDays,setWinDays]=useState(2);
  const [onlyNew,setOnlyNew]=useState(true);
  const [exclType,setExclType]=useState(true);
  const [exclKw,setExclKw]=useState("reparacion,reparaciones,rehabilitacion,rehabilitaciones,transporte,limpieza,cafeteria,cafeterias,piscina,piscinas,comedor,catering,alimentacion,jardineria,desbroce,vigilancia,seguridad,mantenimiento");

  const [dbReady,setDbReady]=useState(false);
  const [dbOk,setDbOk]=useState(false);
  const [dbErr,setDbErr]=useState('');
  const [userName,setUserName]=useState("");
  const [userInput,setUserInput]=useState("");
  const [globalExcl,setGlobalExcl]=useState(new Map());
  const [evaluatedMap,setEvaluatedMap]=useState(new Map());

  const [parsed,setParsed]=useState(null);
  const [sessionExcl,setSessionExcl]=useState(new Set());
  const [results,setResults]=useState([]);
  const [evaluating,setEvaluating]=useState(false);
  const [parseErrs,setParseErrs]=useState([]);

  const [preFiltering,setPreFiltering]=useState(false);
  const [preFilterDone,setPreFilterDone]=useState(false);
  const [haikuResults,setHaikuResults]=useState(new Map());
  const [haikuReverted,setHaikuReverted]=useState(new Set());

  const [tab,setTab]=useState("analizar");
  const [showFiltered,setShowFiltered]=useState(false);
  const [report,setReport]=useState("");
  const [showRep,setShowRep]=useState(false);
  const [showHtml,setShowHtml]=useState(false);
  const [confirmClear,setConfirmClear]=useState(false);

  const repRef=useRef();
  const saveTimer=useRef(null);

  // ── Cargar desde Supabase al inicio ──
  useEffect(()=>{
    (async()=>{
      const result=await testConn();
      const ok=result.ok;
      setDbOk(ok);
      if(!ok) setDbErr(`HTTP ${result.status} — ${result.msg}`);
      if(ok){
        // Configuración personal desde localStorage
        const cfg=lsGet('cfg');
        if(cfg){try{const c=JSON.parse(cfg);if(c.exclKw!==undefined)setExclKw(c.exclKw);if(c.onlyNew!==undefined)setOnlyNew(c.onlyNew);if(c.exclType!==undefined)setExclType(c.exclType);if(c.winDays!==undefined)setWinDays(c.winDays);}catch(_){}}
        const uname=lsGet('username');
        if(uname)setUserName(uname);
        // Datos compartidos desde Supabase
        const [evalArr,exclArr]=await Promise.all([loadEvaluadas(),loadExcluidas()]);
        setEvaluatedMap(new Map(evalArr.map(e=>[e.key,e])));
        setGlobalExcl(new Map(exclArr.map(e=>[e.key,e])));
      }
      setDbReady(true);
    })();
  },[]);

  // Guardar configuración personal en localStorage
  useEffect(()=>{
    clearTimeout(saveTimer.current);
    saveTimer.current=setTimeout(()=>lsSet('cfg',JSON.stringify({exclKw,onlyNew,exclType,winDays})),800);
    return()=>clearTimeout(saveTimer.current);
  },[exclKw,onlyNew,exclType,winDays]);

  // ── Parse ──
  const handleParse=useCallback(()=>{
    setParsed(null);setResults([]);setParseErrs([]);setReport("");setShowRep(false);
    setShowFiltered(false);setSessionExcl(new Set());
    setHaikuResults(new Map());setHaikuReverted(new Set());setPreFilterDone(false);
    let all=[],errs=[];
    if(galicia.trim()){const r=parseFeed(galicia,"Contratos de Galicia");all.push(...r.entries);if(r.error)errs.push("Galicia: "+r.error);}
    if(nacional.trim()){const r=parseFeed(nacional,"Contratacion del Estado");all.push(...r.entries);if(r.error)errs.push("Nacional: "+r.error);}
    if(errs.length)setParseErrs(errs);
    if(!all.length&&errs.length)return;
    const kws=exclKw.split(",").map(k=>normTxt(k.trim())).filter(Boolean);
    const byDate=deduplicate(filterByWindow(all,refDate,winDays));
    const a1=onlyNew?byDate.filter(e=>e.isNew):byDate;
    const a2=exclType?a1.filter(e=>e.contractType==="servicios"):a1;
    const a3=kws.length?a2.filter(e=>{const t=normTxt(e.title+" "+(e.summary||"").replace(/<[^>]+>/g," "));return!kws.some(k=>t.includes(k));}):a2;
    const filteredOut=[];
    if(onlyNew)byDate.filter(e=>!e.isNew).forEach(e=>filteredOut.push({...e,motivo:"modificacion",motivoLabel:"Modif. ("+(STATUS_L[e.status]||e.status)+")"}));
    if(exclType)a1.filter(e=>e.contractType!=="servicios").forEach(e=>filteredOut.push({...e,motivo:"tipo",motivoLabel:TYPE_L[e.contractType]||e.contractType}));
    if(kws.length)a2.filter(e=>{const t=normTxt(e.title+" "+(e.summary||"").replace(/<[^>]+>/g," "));return kws.some(k=>t.includes(k));}).forEach(e=>{
      const kw=kws.find(k=>normTxt(e.title).includes(k))||"";
      filteredOut.push({...e,motivo:"keyword",motivoLabel:"Palabra: "+kw});
    });
    const withMeta=a3.map(e=>({...e,_key:tKey(e),_globalExcl:globalExcl.has(tKey(e)),_prevEval:evaluatedMap.get(tKey(e))||null}));
    const visible=withMeta.filter(e=>!e._globalExcl);
    setParsed({total:all.length,filtered:visible,filteredOut,nMod:onlyNew?byDate.filter(e=>!e.isNew).length:0,nType:exclType?a1.filter(e=>e.contractType!=="servicios").length:0,nKw:a2.length-a3.length,nGlobalExcl:withMeta.filter(e=>e._globalExcl).length});
    if(visible.length>0){
      setPreFiltering(true);
      const map=new Map();
      (async()=>{
        for(const e of visible){
          if(e._prevEval){map.set(e._key,true);}
          else{try{const ok=await preFilterTitle(e.title);map.set(e._key,ok);}catch(_){map.set(e._key,true);}}
          setHaikuResults(new Map(map));
        }
        setPreFiltering(false);setPreFilterDone(true);
      })();
    }
  },[galicia,nacional,refDate,winDays,onlyNew,exclType,exclKw,globalExcl,evaluatedMap]);

  // ── Evaluar ──
  const handleEval=useCallback(async()=>{
    if(!parsed?.filtered?.length)return;
    const now=new Date().toISOString();
    const toEval=parsed.filtered.filter((_,i)=>!sessionExcl.has(i)).filter(e=>!e._prevEval).filter(e=>haikuResults.get(e._key)===true||haikuReverted.has(e._key));
    if(!toEval.length)return;
    setEvaluating(true);setResults([]);setShowRep(false);
    const res=[];
    for(const t of toEval){
      try{
        const ev=await evaluateTender(t);
        const record={key:t._key,title:t.title,source:t.source,pubDate:t.pubDate,link:t.link,ev,analyzedAt:now,analyzedBy:userName||"Anonimo"};
        res.push({...t,ev,ok:true});
        setEvaluatedMap(prev=>{const next=new Map(prev);next.set(t._key,record);return next;});
        upsertEvaluada(record); // fire & forget → Supabase
      }catch(e){res.push({...t,ev:null,ok:false,err:e.message});}
      setResults([...res]);
    }
    setEvaluating(false);
  },[parsed,sessionExcl,haikuResults,haikuReverted,userName]);

  // ── Exclusiones ──
  const permanentExclude=useCallback(tender=>{
    const record={key:tender._key,title:tender.title,excludedAt:new Date().toISOString()};
    setGlobalExcl(prev=>{const next=new Map(prev);next.set(tender._key,record);return next;});
    setParsed(prev=>prev?{...prev,filtered:prev.filtered.filter(e=>e._key!==tender._key)}:prev);
    upsertExcluida(record); // → Supabase
  },[]);

  const restoreGlobalExcl=useCallback(key=>{
    setGlobalExcl(prev=>{const next=new Map(prev);next.delete(key);return next;});
    deleteExcluida(key); // → Supabase
  },[]);

  const clearHistory=useCallback(async()=>{
    if(!confirmClear){setConfirmClear(true);return;}
    setConfirmClear(false);
    setEvaluatedMap(new Map());
    await clearAllEvaluadas(); // → Supabase
  },[confirmClear]);

  const removeFromHistory=useCallback(key=>{
    setEvaluatedMap(prev=>{const next=new Map(prev);next.delete(key);return next;});
    deleteEvaluada(key); // → Supabase
  },[]);

  const handleReport=useCallback(()=>{setReport(buildReport(results,refDate,winDays));setShowRep(true);setTimeout(()=>repRef.current?.scrollIntoView({behavior:"smooth"}),100);},[results,refDate,winDays]);
  const selectAll=()=>{const ta=document.getElementById("rhtml");if(ta){ta.focus();ta.select();}};

  // ── Derivados ──
  const fromDate=(()=>{const d=new Date(refDate+"T00:00:00");d.setDate(d.getDate()-(winDays-1));return d.toLocaleDateString("es-ES");})();
  const toDateLbl=new Date(refDate+"T00:00:00").toLocaleDateString("es-ES");
  const nPrev=parsed?parsed.filtered.filter(e=>!!e._prevEval).length:0;
  const nHaikuSI=parsed?parsed.filtered.filter(e=>!e._prevEval&&(haikuResults.get(e._key)===true||haikuReverted.has(e._key))).length:0;
  const nHaikuNO=parsed?parsed.filtered.filter(e=>!e._prevEval&&haikuResults.get(e._key)===false&&!haikuReverted.has(e._key)).length:0;
  const nToEval=parsed?parsed.filtered.filter((_,i)=>!sessionExcl.has(i)).filter(e=>!e._prevEval).filter(e=>haikuResults.get(e._key)===true||haikuReverted.has(e._key)).length:0;
  const sortedRes=[...results].sort((a,b)=>(b.ev?.score_100||0)-(a.ev?.score_100||0));
  const doneEval=results.length>0&&!evaluating;
  const histGroups=(()=>{const arr=[...evaluatedMap.values()].sort((a,b)=>b.analyzedAt.localeCompare(a.analyzedAt));const g=new Map();arr.forEach(e=>{const d=e.analyzedAt.slice(0,10);if(!g.has(d))g.set(d,[]);g.get(d).push(e);});return [...g.entries()];})();

  return (
    <div style={{fontFamily:"'Segoe UI',sans-serif",background:"#f4f6f9",minHeight:"100vh",fontSize:14}}>

      {dbReady&&!dbOk&&(
        <div style={{background:"#fff3cd",borderBottom:"2px solid #ffc107",padding:"10px 20px",fontSize:12,color:"#856404"}}>
          <strong>Error de conexión</strong> — {dbErr || 'No se puede conectar a la base de datos'}
          <button onClick={async()=>{setDbReady(false);const r=await testConn();setDbOk(r.ok);if(!r.ok)setDbErr(`HTTP ${r.status} — ${r.msg}`);setDbReady(true);}} style={{marginTop:6,marginLeft:12,padding:"4px 12px",background:"#856404",color:"white",border:"none",borderRadius:4,cursor:"pointer",fontSize:11}}>Reintentar</button>
        </div>
      )}

      {dbReady&&dbOk&&!userName&&(
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.5)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:1000}}>
          <div style={{background:"white",borderRadius:12,padding:32,maxWidth:380,width:"90%",boxShadow:"0 8px 32px rgba(0,0,0,.2)"}}>
            <div style={{fontSize:18,fontWeight:700,color:"#0d2340",marginBottom:8}}>Bienvenido al Analizador</div>
            <div style={{fontSize:13,color:"#555",marginBottom:20,lineHeight:1.6}}>Introduce tu nombre para registrar quien analiza cada licitacion.</div>
            <input value={userInput} onChange={e=>setUserInput(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"&&userInput.trim()){setUserName(userInput.trim());lsSet('username',userInput.trim());}}}
              placeholder="Tu nombre (ej: Adrian)"
              style={{width:"100%",padding:"10px 12px",border:"2px solid #0e7c7b",borderRadius:7,fontSize:14,color:"#333",marginBottom:14,boxSizing:"border-box"}} autoFocus/>
            <Btn onClick={()=>{if(userInput.trim()){setUserName(userInput.trim());lsSet('username',userInput.trim());}}} disabled={!userInput.trim()} color="#0e7c7b">Empezar</Btn>
          </div>
        </div>
      )}

      <div style={{background:"#0d2340",color:"white",padding:"12px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
        <div>
          <div style={{fontWeight:700,fontSize:15}}>Analizador de Licitaciones - Inovalabs Digital</div>
          <div style={{fontSize:11,opacity:.7,display:"flex",gap:10,flexWrap:"wrap"}}>
            {!dbReady
              ?<span>Conectando a Supabase...</span>
              :!dbOk
              ?<span style={{color:"#ffcc00",fontWeight:700}}>Supabase NO disponible — {dbErr}</span>
              :<>
                <span style={{color:"#7ecfcf"}}>☁ Supabase activo</span>
                <span>Historial: {evaluatedMap.size}</span>
                <span>Excluidas: {globalExcl.size}</span>
                {userName&&<span style={{color:"#7ecfcf"}}>{userName}
                  <button onClick={()=>{setUserName("");setUserInput("");lsSet('username','');}} style={{background:"none",border:"none",color:"rgba(255,255,255,.4)",cursor:"pointer",fontSize:10,marginLeft:4}}>cambiar</button>
                </span>}
              </>
            }
          </div>
        </div>
        <div style={{display:"flex",gap:4,flexShrink:0}}>
          {[["analizar","Analizar"],["historial","Historial ("+evaluatedMap.size+")"],["excluidas","Excluidas ("+globalExcl.size+")"]].map(([id,lbl])=>(
            <button key={id} onClick={()=>setTab(id)} style={{padding:"6px 12px",borderRadius:6,border:"none",fontSize:12,fontWeight:600,cursor:"pointer",background:tab===id?"white":"rgba(255,255,255,.15)",color:tab===id?"#0d2340":"rgba(255,255,255,.85)"}}>{lbl}</button>
          ))}
        </div>
      </div>

      <div style={{maxWidth:960,margin:"0 auto",padding:"16px 14px"}}>

        {tab==="analizar"&&<>
          <Card>
            <SecTitle n="1" label="Pega el contenido de los feeds XML / ATOM / RSS"/>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
              {[{label:"Contratos de Galicia",sub:"contratosdegalicia.gal",val:galicia,set:setGalicia,url:"https://www.contratosdegalicia.gal/rss/ultimas-publicacions.rss",fl:"Feed RSS"},{label:"Plataforma Nacional",sub:"contrataciondelestado.es",val:nacional,set:setNacional,url:"https://contrataciondelestado.es/sindicacion/sindicacion_643/licitacionesPerfilesContratanteCompleto3.atom",fl:"Feed ATOM"}].map(({label,sub,val,set,url,fl})=>(
                <div key={label}>
                  <div style={{fontSize:12,fontWeight:600,color:"#333",marginBottom:4,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                    <span>{label} <span style={{fontWeight:400,color:"#888",fontSize:11}}>{sub}</span></span>
                    <a href={url} target="_blank" rel="noreferrer" style={{fontSize:11,color:"#0e7c7b",textDecoration:"none",fontWeight:600,background:"#e6f5f5",border:"1px solid #0e7c7b",borderRadius:4,padding:"2px 8px"}}>{fl}</a>
                  </div>
                  <textarea value={val} onChange={e=>set(e.target.value)} placeholder="Pega el XML del feed aqui..." style={{width:"100%",height:110,padding:8,border:"1px solid #dde2ea",borderRadius:6,fontSize:11,fontFamily:"monospace",resize:"vertical",color:"#333",background:val?"#fafffe":"white"}}/>
                  {val&&<div style={{fontSize:11,color:"#0e7c7b",marginTop:2,display:"flex",justifyContent:"space-between"}}><span>{val.trim().length.toLocaleString()} car.</span><button onClick={()=>set("")} style={{background:"none",border:"none",color:"#c0392b",cursor:"pointer",fontSize:11}}>Limpiar</button></div>}
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <SecTitle n="2" label="Ventana temporal y filtros"/>
            <div style={{display:"flex",gap:14,alignItems:"flex-end",flexWrap:"wrap",marginBottom:12}}>
              <div><div style={{fontSize:12,color:"#555",fontWeight:600,marginBottom:5}}>Fecha de referencia</div><input type="date" value={refDate} onChange={e=>setRefDate(e.target.value)} style={{padding:"8px 12px",border:"1px solid #dde2ea",borderRadius:6,fontSize:13,color:"#0d2340"}}/></div>
              <div><div style={{fontSize:12,color:"#555",fontWeight:600,marginBottom:5}}>Ultimas publicaciones</div><div style={{display:"flex",gap:6}}>{[{v:1,l:"Hoy"},{v:2,l:"2 dias"},{v:7,l:"1 semana"}].map(({v,l})=><button key={v} onClick={()=>setWinDays(v)} style={{padding:"8px 14px",borderRadius:6,fontSize:12,fontWeight:600,cursor:"pointer",border:winDays===v?"2px solid #0e7c7b":"2px solid #dde2ea",background:winDays===v?"#e6f5f5":"white",color:winDays===v?"#0e7c7b":"#555"}}>{l}</button>)}</div></div>
              <div style={{fontSize:12,color:"#555",background:"#f0f8ff",padding:"8px 12px",borderRadius:6,border:"1px solid #cce5ff"}}>{fromDate} - {toDateLbl}</div>
            </div>
            <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:12}}>
              <Toggle checked={onlyNew} onChange={setOnlyNew} label="Solo EN PLAZO" sub=" - descarta modificaciones y adjudicadas"/>
              <Toggle checked={exclType} onChange={setExclType} label="Excluir obras y suministros" sub=" - solo servicios" color="#6c3483"/>
            </div>
            <div>
              <div style={{fontSize:12,fontWeight:600,color:"#333",marginBottom:5}}>Excluir si el titulo contiene <span style={{fontWeight:400,color:"#888"}}>(comas)</span></div>
              <div style={{display:"flex",gap:8}}>
                <input value={exclKw} onChange={e=>setExclKw(e.target.value)} style={{flex:1,padding:"7px 10px",border:"1px solid #dde2ea",borderRadius:6,fontSize:12,color:"#333"}} placeholder="transporte, limpieza..."/>
                <button onClick={()=>setExclKw("")} style={{padding:"7px 12px",border:"1px solid #dde2ea",borderRadius:6,fontSize:11,background:"white",color:"#c0392b",cursor:"pointer"}}>X</button>
              </div>
              {exclKw.trim()&&<div style={{marginTop:6,display:"flex",flexWrap:"wrap",gap:4}}>{exclKw.split(",").map(k=>k.trim()).filter(Boolean).map(k=><span key={k} style={{fontSize:11,background:"#fdecea",color:"#c0392b",border:"1px solid #f5c6cb",borderRadius:12,padding:"1px 8px"}}>{k}</span>)}</div>}
            </div>
          </Card>

          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12,flexWrap:"wrap"}}>
            <Btn onClick={handleParse} disabled={!galicia.trim()&&!nacional.trim()}>Parsear y filtrar</Btn>
            {parsed&&<div style={{fontSize:13,color:"#444",display:"flex",gap:8,flexWrap:"wrap",alignItems:"center"}}>
              <strong style={{color:"#0d2340",fontSize:16}}>{parsed.filtered.length}</strong>
              {nHaikuSI>0&&<span style={{color:"#1a7a4a",fontWeight:600}}>- {nHaikuSI} Haiku SI</span>}
              {nHaikuNO>0&&<span style={{color:"#c0392b",fontWeight:600}}>- {nHaikuNO} Haiku NO</span>}
              {nPrev>0&&<span style={{color:"#888",fontWeight:600}}>- {nPrev} ya eval.</span>}
              {parsed.nGlobalExcl>0&&<span style={{color:"#c0392b",fontWeight:600}}>- {parsed.nGlobalExcl} excl.</span>}
              <span style={{color:"#888"}}>(de {parsed.total})</span>
              {parsed.filteredOut?.length>0&&<button onClick={()=>setShowFiltered(v=>!v)} style={{fontSize:11,padding:"3px 10px",borderRadius:10,border:"1px solid #c9a84c",background:showFiltered?"#fff8e6":"white",color:"#856404",cursor:"pointer",fontWeight:600}}>{showFiltered?"Ocultar":"Ver"} {parsed.filteredOut.length} filtradas</button>}
            </div>}
          </div>

          {parseErrs.map((e,i)=><div key={i} style={{background:"#f8d7da",color:"#721c24",padding:"10px 14px",borderRadius:6,marginBottom:10,fontSize:12}}>{e}</div>)}

          {showFiltered&&parsed?.filteredOut?.length>0&&(
            <div style={{background:"white",border:"1px solid #ffe58f",borderRadius:8,marginBottom:14,overflow:"hidden"}}>
              <div style={{background:"#fff8e6",padding:"10px 14px",fontSize:12,fontWeight:700,color:"#856404",borderBottom:"1px solid #ffe58f"}}>Excluidas por filtros ({parsed.filteredOut.length})</div>
              <div style={{maxHeight:220,overflowY:"auto"}}>
                {["modificacion","tipo","keyword"].map(motivo=>{
                  const group=parsed.filteredOut.filter(e=>e.motivo===motivo);if(!group.length)return null;
                  const gColor=motivo==="modificacion"?"#6c757d":motivo==="tipo"?"#6c3483":"#c0392b";
                  const gLabel=motivo==="modificacion"?"Modificaciones":motivo==="tipo"?"Obras y suministros":"Por palabra clave";
                  return <div key={motivo}><div style={{padding:"5px 14px",fontSize:10,fontWeight:700,textTransform:"uppercase",color:gColor,background:"#fafafa",borderBottom:"1px solid #f0f0f0"}}>{gLabel}</div>
                    {group.map((e,i)=><div key={i} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 14px",borderBottom:"1px solid #f8f8f8"}}>
                      <span style={{fontSize:10,padding:"1px 5px",borderRadius:4,fontWeight:700,flexShrink:0,background:e.source==="Contratos de Galicia"?"#e6f5f5":"#eef2ff",color:e.source==="Contratos de Galicia"?"#0e7c7b":"#3730a3"}}>{e.source==="Contratos de Galicia"?"GAL":"NAC"}</span>
                      <span style={{fontSize:11,padding:"1px 8px",borderRadius:10,flexShrink:0,background:"#f0f0f0",color:gColor,fontWeight:600}}>{e.motivoLabel}</span>
                      <span style={{flex:1,fontSize:12,color:"#555",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}} title={e.title}>{e.title}</span>
                      <span style={{fontSize:11,color:"#aaa",flexShrink:0}}>{fmtD(e.pubDate)}</span>
                    </div>)}
                  </div>;
                })}
              </div>
            </div>
          )}

          {parsed&&parsed.filtered.length===0&&<div style={{background:"#fff3cd",border:"1px solid #ffc107",borderRadius:6,padding:14,marginBottom:16,fontSize:13,color:"#856404"}}>Sin resultados nuevos.</div>}

          {parsed?.filtered?.length>0&&<Card>
            <SecTitle n="3"
              label={preFiltering?"Pre-filtro Haiku "+haikuResults.size+"/"+parsed.filtered.length+"...":preFilterDone?"Vista previa — "+nHaikuSI+" para Sonnet · "+nHaikuNO+" descartadas por Haiku"+(nPrev>0?" · "+nPrev+" ya eval.":""):"Vista previa — "+parsed.filtered.length+" licitaciones"}
              right={<div style={{display:"flex",gap:8,alignItems:"center"}}>
                {sessionExcl.size>0&&<button onClick={()=>setSessionExcl(new Set())} style={{fontSize:11,padding:"5px 10px",borderRadius:5,border:"1px solid #dde2ea",background:"white",color:"#555",cursor:"pointer"}}>Restaurar</button>}
                <Btn onClick={handleEval} disabled={evaluating||nToEval===0||preFiltering} color="#0e7c7b" small>{evaluating?"Evaluando...":preFiltering?"Pre-filtrando...":"Evaluar con Sonnet ("+nToEval+")"}</Btn>
              </div>}
            />

            {preFiltering&&<div style={{marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"#888",marginBottom:4}}><span>Pre-filtro Haiku...</span><span>{haikuResults.size}/{parsed.filtered.length}</span></div>
              <div style={{background:"#e8ecf0",borderRadius:4,height:6,overflow:"hidden"}}><div style={{height:6,borderRadius:4,background:"#c9a84c",width:(parsed.filtered.length>0?(haikuResults.size/parsed.filtered.length)*100:0)+"%",transition:"width .2s"}}/></div>
            </div>}

            {evaluating&&<div style={{marginBottom:10}}><div style={{background:"#e8ecf0",borderRadius:4,height:6,overflow:"hidden"}}><div style={{height:6,borderRadius:4,background:"#0e7c7b",width:(nToEval>0?(results.length/nToEval)*100:0)+"%",transition:"width .3s"}}/></div></div>}

            {preFilterDone&&(nHaikuSI>0||nHaikuNO>0)&&<div style={{display:"flex",gap:10,marginBottom:10,fontSize:12,alignItems:"center"}}>
              <span style={{background:"#d4edda",color:"#155724",padding:"3px 10px",borderRadius:12,fontWeight:600}}>Haiku SI: {nHaikuSI}</span>
              <span style={{background:"#f8d7da",color:"#721c24",padding:"3px 10px",borderRadius:12,fontWeight:600}}>Haiku NO: {nHaikuNO}</span>
              {nHaikuNO>0&&<span style={{fontSize:11,color:"#888"}}>Pulsa el badge NO para revertir</span>}
            </div>}

            <div style={{display:"grid",gridTemplateColumns:"28px 28px 28px 48px 1fr 72px 68px",background:"#f0f3f7",borderRadius:"6px 6px 0 0",border:"1px solid #e0e4ea",padding:"6px 10px",gap:4,fontSize:10,color:"#777",fontWeight:700,textTransform:"uppercase"}}>
              <div style={{textAlign:"center"}} title="Haiku pre-filtro">H</div>
              <div style={{textAlign:"center"}} title="Excluir sesion">S</div>
              <div style={{textAlign:"center"}} title="Excluir siempre">P</div>
              <div>Src</div><div>Titulo</div><div>Fecha</div><div style={{textAlign:"right"}}>Score</div>
            </div>
            <div style={{maxHeight:320,overflowY:"auto",border:"1px solid #e0e4ea",borderTop:"none",borderRadius:"0 0 6px 6px"}}>
              {parsed.filtered.map((e,i)=>{
                const done=results.find(r=>r._key===e._key);
                const isSes=sessionExcl.has(i);
                const isPrev=!!e._prevEval;
                const hv=haikuResults.get(e._key);
                const isNO=hv===false&&!haikuReverted.has(e._key);
                const pending=hv===undefined;
                const togSes=()=>setSessionExcl(prev=>{const s=new Set(prev);isSes?s.delete(i):s.add(i);return s;});
                const togHaiku=()=>setHaikuReverted(prev=>{const s=new Set(prev);s.has(e._key)?s.delete(e._key):s.add(e._key);return s;});
                return (
                  <div key={i} style={{display:"grid",gridTemplateColumns:"28px 28px 28px 48px 1fr 72px 68px",alignItems:"center",gap:4,padding:"6px 10px",borderBottom:i<parsed.filtered.length-1?"1px solid #f0f2f5":"none",background:isNO?"#fff5f5":isSes?"#fff8f8":isPrev?"#f8f9fa":done?.ok?"#fafffe":"white",opacity:isNO?0.65:1}}>
                    <div style={{display:"flex",justifyContent:"center"}}>
                      {pending?<div style={{width:22,height:22,borderRadius:4,background:"#f0f0f0",display:"flex",alignItems:"center",justifyContent:"center",fontSize:9,color:"#aaa"}}>...</div>
                      :isPrev?<div style={{width:22,height:22,borderRadius:4,background:"#e2e3e5",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:"#888"}}>-</div>
                      :<button onClick={togHaiku} title={isNO?"Revertir: incluir":"Haiku SI — pulsa para excluir"} style={{width:22,height:22,borderRadius:4,cursor:"pointer",border:"none",background:isNO?"#f8d7da":haikuReverted.has(e._key)?"#fff3cd":"#d4edda",color:isNO?"#721c24":haikuReverted.has(e._key)?"#856404":"#155724",fontSize:10,fontWeight:700,display:"flex",alignItems:"center",justifyContent:"center",padding:0}}>{isNO?"NO":haikuReverted.has(e._key)?"SI*":"SI"}</button>}
                    </div>
                    <div style={{display:"flex",justifyContent:"center"}}><button onClick={togSes} style={{width:22,height:22,borderRadius:4,cursor:"pointer",border:"2px solid "+(isSes?"#27ae60":"#e74c3c"),background:isSes?"#eafaf1":"#fdecea",color:isSes?"#27ae60":"#e74c3c",fontSize:12,fontWeight:900,display:"flex",alignItems:"center",justifyContent:"center",padding:0}}>{isSes?"R":"X"}</button></div>
                    <div style={{display:"flex",justifyContent:"center"}}><button onClick={()=>permanentExclude(e)} style={{width:22,height:22,borderRadius:4,cursor:"pointer",border:"2px solid #aaa",background:"#f5f5f5",color:"#666",fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",padding:0}}>∞</button></div>
                    <div><span style={{fontSize:10,padding:"2px 4px",borderRadius:4,fontWeight:700,background:e.source==="Contratos de Galicia"?"#e6f5f5":"#eef2ff",color:e.source==="Contratos de Galicia"?"#0e7c7b":"#3730a3"}}>{e.source==="Contratos de Galicia"?"GAL":"NAC"}</span></div>
                    <div style={{minWidth:0,fontSize:12,fontWeight:500,color:isNO||isSes?"#bbb":isPrev?"#888":"#0d2340",textDecoration:isNO||isSes?"line-through":"none"}}>
                      {isPrev&&<span style={{fontSize:10,background:"#e2e3e5",color:"#555",borderRadius:3,padding:"1px 4px",marginRight:4}}>ya eval.</span>}
                      <span style={{display:"block",overflow:"hidden",whiteSpace:"nowrap",textOverflow:"ellipsis"}} title={e.title}>{e.title}</span>
                    </div>
                    <div style={{fontSize:11,color:"#aaa",textAlign:"center"}}>{fmtD(e.pubDate)}</div>
                    <div style={{textAlign:"right"}}>
                      {isPrev&&!done&&<span style={{fontSize:11,fontWeight:700,color:scoreColor(e._prevEval.ev.score_100)}}>{e._prevEval.ev.score_100}/100</span>}
                      {done?.ok&&<span style={{fontSize:11,fontWeight:700,color:scoreColor(done.ev.score_100)}}>{done.ev.score_100}/100</span>}
                      {isSes&&!isPrev&&<span style={{fontSize:10,color:"#e74c3c",fontWeight:600}}>excl.</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{marginTop:6,fontSize:11,color:"#888"}}>H = Haiku (pulsa para revertir) | S = excluir sesion | ∞ = excluir siempre</div>
          </Card>}

          {sortedRes.length>0&&<div>
            <div style={{fontWeight:700,color:"#0d2340",fontSize:14,marginBottom:14,display:"flex",alignItems:"center",gap:8}}><span style={{background:"#0d2340",color:"white",borderRadius:"50%",width:22,height:22,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:12}}>4</span>{"Resultados - "+sortedRes.length+" evaluadas"}</div>
            {sortedRes.map((r,i)=>{
              if(!r.ok)return <div key={i} style={{background:"white",border:"1px solid #f8d7da",borderRadius:8,padding:12,marginBottom:10,fontSize:12,color:"#721c24"}}>Error: {r.title}</div>;
              const ev=r.ev,b=classBadge(ev.clasificacion),sc=scoreColor(ev.score_100);
              return(
                <div key={i} style={{background:"white",borderRadius:8,marginBottom:12,overflow:"hidden",border:ev.clasificacion==="POSIBLE_UTE"?"2px solid #ffc107":"1px solid #e8ecf0",boxShadow:"0 1px 4px rgba(0,0,0,.07)"}}>
                  {ev.clasificacion==="POSIBLE_UTE"&&<div style={{background:"#fff3cd",color:"#856404",padding:"6px 14px",fontSize:11,fontWeight:700,borderBottom:"1px solid #ffc107"}}>POSIBLE UTE - Requiere consorcio</div>}
                  <div style={{padding:"14px 16px",display:"flex",gap:14,alignItems:"flex-start"}}>
                    <div style={{textAlign:"center",minWidth:52,flexShrink:0}}><div style={{fontSize:26,fontWeight:800,color:sc,lineHeight:1}}>{ev.score_100}</div><div style={{fontSize:14,fontWeight:700,color:sc}}>{ev.score_10}/10</div></div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",marginBottom:6}}>
                        <span style={{fontSize:13,fontWeight:700,color:"#0d2340"}}>{r.title}</span>
                        <span style={{padding:"2px 9px",borderRadius:12,fontSize:11,fontWeight:700,background:b.bg,color:b.col,border:"1px solid "+b.bdr}}>{b.lbl}</span>
                        <span style={{fontSize:10,padding:"1px 6px",borderRadius:4,fontWeight:700,background:r.source==="Contratos de Galicia"?"#e6f5f5":"#eef2ff",color:r.source==="Contratos de Galicia"?"#0e7c7b":"#3730a3"}}>{r.source==="Contratos de Galicia"?"GAL":"NAC"}</span>
                      </div>
                      <p style={{fontSize:12,color:"#444",lineHeight:1.55,margin:"0 0 8px"}}>{ev.resumen_evaluacion}</p>
                      {ev.motivo_ute&&<div style={{background:"#fffbec",border:"1px solid #ffe58f",borderRadius:5,padding:"5px 10px",fontSize:11,color:"#7d5a00",marginBottom:8}}>UTE: {ev.motivo_ute}</div>}
                      <div style={{fontSize:11,fontWeight:600,background:"#e6f5f5",padding:"4px 10px",borderRadius:4,display:"inline-block",color:"#0d2340"}}>{ev.accion_recomendada}</div>
                      {r.link&&<div style={{marginTop:6}}><a href={r.link} target="_blank" rel="noreferrer" style={{fontSize:11,color:"#0e7c7b",textDecoration:"none",fontWeight:600}}>Ver licitacion</a></div>}
                    </div>
                    <div style={{display:"flex",flexDirection:"column",gap:4,minWidth:140,flexShrink:0}}>
                      {[["Encaje",ev.encaje_estrategico,35],["Factibilidad",ev.factibilidad,20],["Valor",ev.valor_atractivo,15],["Alineacion",ev.alineacion_digital,20],["Prob. exito",ev.probabilidad_exito,10]].map(([l,v,m])=>(
                        <div key={l}><div style={{display:"flex",justifyContent:"space-between",fontSize:10,color:"#777",marginBottom:2}}><span>{l}</span><strong style={{color:"#0d2340"}}>{v}/{m}</strong></div><div style={{background:"#e8ecf0",borderRadius:3,height:5}}><div style={{width:((v/m)*100)+"%",height:5,borderRadius:3,background:sc}}/></div></div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>}

          {doneEval&&!showRep&&<div style={{background:"white",border:"2px solid #0e7c7b",borderRadius:10,padding:20,marginTop:8,display:"flex",alignItems:"center",gap:16}}>
            <div style={{flex:1}}><div style={{fontWeight:700,color:"#0d2340",fontSize:15,marginBottom:4}}>Generar informe completo</div><div style={{fontSize:12,color:"#555"}}>Resumen ejecutivo, fichas detalladas, plan de accion - formato Word.</div></div>
            <Btn onClick={handleReport} color="#0e7c7b">Generar Word</Btn>
          </div>}

          {showRep&&report&&<div ref={repRef} style={{marginTop:16}}>
            <div style={{background:"white",borderRadius:8,padding:"14px 18px",marginBottom:10,display:"flex",alignItems:"center",justifyContent:"space-between",boxShadow:"0 1px 4px rgba(0,0,0,.08)"}}>
              <div style={{fontWeight:700,color:"#0d2340",fontSize:14}}>Informe listo</div>
              <div style={{display:"flex",gap:8}}><Btn onClick={()=>setShowHtml(h=>!h)} color="#6c3483" small>{showHtml?"Ocultar HTML":"Exportar HTML"}</Btn><Btn onClick={()=>setShowRep(false)} color="#6c757d" small>Cerrar</Btn></div>
            </div>
            {showHtml&&<div style={{background:"white",border:"2px solid #6c3483",borderRadius:8,padding:16,marginBottom:12}}>
              <div style={{fontSize:12,color:"#333",marginBottom:10}}>Selecciona todo con el boton, copia con Ctrl+C, pega en un .txt y guardalo como .doc para Word.</div>
              <div style={{display:"flex",gap:8,marginBottom:8}}><button onClick={selectAll} style={{padding:"8px 18px",background:"#6c3483",color:"white",border:"none",borderRadius:6,fontSize:13,fontWeight:700,cursor:"pointer"}}>Seleccionar todo</button><span style={{fontSize:11,color:"#888",alignSelf:"center"}}>luego Ctrl+C</span></div>
              <textarea id="rhtml" readOnly value={report} style={{width:"100%",height:150,padding:8,border:"1px solid #dde2ea",borderRadius:6,fontSize:11,fontFamily:"monospace",resize:"vertical",color:"#555",background:"#f8f9fa"}}/>
            </div>}
            <div style={{background:"white",borderRadius:8,overflow:"hidden",boxShadow:"0 1px 6px rgba(0,0,0,.1)"}}><iframe srcDoc={report} style={{width:"100%",height:560,border:"none",display:"block"}} title="Informe"/></div>
          </div>}
        </>}

        {tab==="historial"&&<div>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
            <div style={{fontWeight:700,color:"#0d2340",fontSize:16}}>{evaluatedMap.size} licitaciones en el historial</div>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              {confirmClear?<><span style={{fontSize:12,color:"#c0392b",fontWeight:600}}>Borrar todo?</span><Btn onClick={clearHistory} color="#c0392b" small>Si, borrar</Btn><Btn onClick={()=>setConfirmClear(false)} color="#6c757d" small>Cancelar</Btn></>
              :evaluatedMap.size>0&&<button onClick={()=>setConfirmClear(true)} style={{padding:"6px 14px",background:"white",border:"1px solid #e74c3c",color:"#e74c3c",borderRadius:6,fontSize:12,fontWeight:600,cursor:"pointer"}}>Borrar historial</button>}
            </div>
          </div>
          {histGroups.length===0&&<div style={{background:"white",borderRadius:8,padding:40,textAlign:"center",color:"#888",fontSize:13}}>No hay licitaciones evaluadas todavia.</div>}
          {histGroups.map(([day,items])=>(
            <div key={day} style={{marginBottom:20}}>
              <div style={{fontSize:12,fontWeight:700,color:"#555",marginBottom:8,paddingBottom:4,borderBottom:"1px solid #e0e4ea"}}>{new Date(day+"T12:00:00").toLocaleDateString("es-ES",{weekday:"long",day:"numeric",month:"long",year:"numeric"})} — {items.length} licitaciones</div>
              {[...items].sort((a,b)=>b.ev.score_100-a.ev.score_100).map(e=>{
                const b=classBadge(e.ev.clasificacion),sc=scoreColor(e.ev.score_100);
                return(
                  <div key={e.key} style={{background:"white",borderRadius:6,marginBottom:8,padding:"12px 14px",boxShadow:"0 1px 3px rgba(0,0,0,.06)",display:"flex",gap:12,alignItems:"flex-start"}}>
                    <div style={{textAlign:"center",minWidth:44,flexShrink:0}}><div style={{fontSize:22,fontWeight:800,color:sc,lineHeight:1}}>{e.ev.score_100}</div><div style={{fontSize:12,fontWeight:700,color:sc}}>{e.ev.score_10}/10</div></div>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",marginBottom:4}}>
                        <span style={{fontSize:12,fontWeight:700,color:"#0d2340"}}>{e.title}</span>
                        <span style={{padding:"1px 7px",borderRadius:10,fontSize:10,fontWeight:700,background:b.bg,color:b.col,border:"1px solid "+b.bdr}}>{b.lbl}</span>
                        <span style={{fontSize:10,padding:"1px 5px",borderRadius:4,fontWeight:700,background:e.source==="Contratos de Galicia"?"#e6f5f5":"#eef2ff",color:e.source==="Contratos de Galicia"?"#0e7c7b":"#3730a3"}}>{e.source==="Contratos de Galicia"?"GAL":"NAC"}</span>
                      </div>
                      <p style={{fontSize:11,color:"#555",lineHeight:1.5,margin:"0 0 4px"}}>{e.ev.resumen_evaluacion}</p>
                      <div style={{display:"flex",gap:12,fontSize:11,color:"#888",flexWrap:"wrap"}}>
                        {e.ev.plazo_oferta&&<span>Plazo: <strong style={{color:"#0d2340"}}>{e.ev.plazo_oferta}</strong></span>}
                        {e.ev.importe_estimado&&<span>Importe: <strong style={{color:"#0d2340"}}>{e.ev.importe_estimado}</strong></span>}
                        {e.link&&<a href={e.link} target="_blank" rel="noreferrer" style={{color:"#0e7c7b",textDecoration:"none",fontWeight:600}}>Ver</a>}
                        <span>Analizada: {fmtDT(e.analyzedAt)}{e.analyzedBy?" por "+e.analyzedBy:""}</span>
                      </div>
                    </div>
                    <button onClick={()=>removeFromHistory(e.key)} style={{flexShrink:0,padding:"4px 8px",border:"1px solid #dde2ea",borderRadius:4,background:"white",color:"#aaa",cursor:"pointer",fontSize:11}}>X</button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>}

        {tab==="excluidas"&&<div>
          <div style={{fontWeight:700,color:"#0d2340",fontSize:16,marginBottom:16}}>{globalExcl.size} licitaciones excluidas permanentemente</div>
          {globalExcl.size===0&&<div style={{background:"white",borderRadius:8,padding:40,textAlign:"center",color:"#888",fontSize:13}}>Ninguna exclusion permanente. Usa el boton ∞ en la vista previa.</div>}
          {[...globalExcl.values()].sort((a,b)=>b.excludedAt.localeCompare(a.excludedAt)).map(e=>(
            <div key={e.key} style={{background:"white",borderRadius:6,marginBottom:8,padding:"12px 14px",boxShadow:"0 1px 3px rgba(0,0,0,.06)",display:"flex",alignItems:"center",gap:12}}>
              <div style={{flex:1}}><div style={{fontSize:12,fontWeight:600,color:"#555"}}>{e.title}</div><div style={{fontSize:11,color:"#aaa",marginTop:2}}>Excluida el {fmtDT(e.excludedAt)}</div></div>
              <button onClick={()=>restoreGlobalExcl(e.key)} style={{padding:"5px 12px",border:"1px solid #27ae60",borderRadius:5,background:"#eafaf1",color:"#27ae60",cursor:"pointer",fontSize:11,fontWeight:600}}>Restaurar</button>
            </div>
          ))}
        </div>}

      </div>
    </div>
  );
}

export default function App(){
  return <ErrorBoundary><AppInner/></ErrorBoundary>;
}
