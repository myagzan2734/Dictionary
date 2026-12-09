// Grammar: 12 zaman, düzensiz fiiller, zaman testi, Ayna dersleri ve cümle makinesi.
// İçerik Next Stop English'ten taşındı (aynı yazar). Açıklamalar Türkçe konuşanlar için Türkçedir.
import { escapeHTML as esc } from './api.js';
import { say } from './speech.js';
import { icon } from './icons.js';
import { store } from './prefs.js';
import { record, celebrate } from './progress.js';

let G = null;
export const loadGrammar = () => data();
export async function data() {
  if (!G) G = await fetch('data/grammar.json').then(r => r.json()).catch(() => null);
  return G;
}
const gs = () => store.get('grammar', { done: {}, mzok: 0, tq: null, fav: [] });
const gsSet = (f) => { const s = gs(); f(s); store.set('grammar', s); };
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const norm = (s) => s.toLowerCase().replace(/[’‘`]/g, "'").replace(/[^a-z0-9' ]/g, ' ').replace(/\s+/g, ' ').trim();
const sayBtn = (t) => `<button type="button" class="say-btn" data-say="${esc(t)}" aria-label="Listen">${icon('play', 14)}</button>`;
const BACK = (href, label) => `<a class="back" href="${href}">‹ ${label}</a>`;

/* ===================== sentence machine engine ===================== */
const MS=[{en:"I",tr:"Ben",p:"1s",ans:"you"},{en:"You",tr:"Sen",p:"2s",ans:"I"},{en:"He",tr:"O",p:"3s",ans:"he"},{en:"She",tr:"O",p:"3s",ans:"she"},{en:"We",tr:"Biz",p:"1p",ans:"we"},{en:"They",tr:"Onlar",p:"3p",ans:"they"},{en:"My friend",tr:"Arkadaşım",p:"3s",ans:"he / she",noun:true}];
const MV=[
{en:["speak","speaks","speaking","spoke","spoken"],irr:1,tr:{stem:"konuş",aor:"konuşur"},o:[["English","İngilizce"],["Turkish","Türkçe"],["Spanish","İspanyolca"]]},
{en:["learn","learns","learning","learned","learned"],tr:{stem:"öğren",aor:"öğrenir"},o:[["English","İngilizce"],["new words","yeni kelimeler"],["the guitar","gitar"]]},
{en:["study","studies","studying","studied","studied"],tr:{stem:"çalış",aor:"çalışır"},o:[["maths","matematik"],["history","tarih"],["grammar","dilbilgisi"]]},
{en:["read","reads","reading","read","read"],irr:1,tr:{stem:"oku",aor:"okur"},o:[["a book","kitap"],["the news","haberleri"],["a magazine","dergi"]]},
{en:["write","writes","writing","wrote","written"],irr:1,tr:{stem:"yaz",aor:"yazar"},o:[["an email","e-posta"],["a letter","mektup"],["a story","hikâye"]]},
{en:["watch","watches","watching","watched","watched"],tr:{stem:"izle",aor:"izler"},o:[["a film","film"],["TV","televizyon"],["the match","maçı"]]},
{en:["drink","drinks","drinking","drank","drunk"],irr:1,tr:{stem:"iç",aor:"içer"},o:[["coffee","kahve"],["tea","çay"],["water","su"]]},
{en:["eat","eats","eating","ate","eaten"],irr:1,tr:{stem:"ye",soft:"yi",aor:"yer"},o:[["fruit","meyve"],["fish","balık"],["pizza","pizza"]]},
{en:["play","plays","playing","played","played"],tr:{stem:"oyna",aor:"oynar"},o:[["football","futbol"],["tennis","tenis"],["chess","satranç"]]},
{en:["cook","cooks","cooking","cooked","cooked"],tr:{stem:"pişir",aor:"pişirir"},o:[["dinner","akşam yemeği"],["pasta","makarna"],["rice","pilav"]]},
{en:["visit","visits","visiting","visited","visited"],tr:{pre:"ziyaret ",stem:"et",soft:"ed",aor:"eder"},o:[["my family","ailemi"],["my friends","arkadaşlarımı"],["London","Londra’yı"]]},
{en:["listen to","listens to","listening to","listened to","listened to"],tr:{stem:"dinle",aor:"dinler"},o:[["music","müzik"],["podcasts","podcast"],["the radio","radyo"]]}];
const MM=[{k:"can",neg:"can’t",full:"cannot",tr:"yetenek, olasılık"},{k:"should",neg:"shouldn’t",full:"should not",tr:"tavsiye"},{k:"must",neg:"mustn’t",full:"must not",tr:"zorunluluk"},{k:"will",neg:"won’t",full:"will not",tr:"gelecek, söz"},{k:"might",neg:"might not",full:"might not",tr:"belki"}];
const MF=[{id:"modal",n:"Modal verbs",lv:"A1–B1",d:"can, should, must, will, might + V1"},{id:"ps",n:"Present Simple",lv:"A1",d:"Routines and general facts"},{id:"pc",n:"Present Continuous",lv:"A1",d:"Actions happening now"},{id:"pas",n:"Past Simple",lv:"A1–A2",d:"Finished past"},{id:"pac",n:"Past Continuous",lv:"A2",d:"An action in progress in the past"},{id:"pp",n:"Present Perfect",lv:"A2–B1",d:"Experience and recent past"},{id:"will",n:"Future: will",lv:"A2",d:"Predictions and instant decisions"},{id:"going",n:"Future: going to",lv:"A1–A2",d:"Plans and intentions"}];
const NO={none:1,en:"",tr:""};
const MT={
modal:[NO,{en:"today",tr:"bugün"},{en:"tomorrow",tr:"yarın"},{en:"every day",tr:"her gün"},{en:"this weekend",tr:"bu hafta sonu"},{en:"next week",tr:"gelecek hafta"}],
ps:[NO,{en:"every day",tr:"her gün"},{en:"on Mondays",tr:"pazartesileri"},{en:"at the weekend",tr:"hafta sonları"},{en:"twice a week",tr:"haftada iki kez"},{en:"in the evening",tr:"akşamları"}],
pc:[NO,{en:"now",tr:"şimdi"},{en:"at the moment",tr:"şu anda"},{en:"today",tr:"bugün"},{en:"this week",tr:"bu hafta"}],
pas:[NO,{en:"yesterday",tr:"dün"},{en:"last week",tr:"geçen hafta"},{en:"two days ago",tr:"iki gün önce"},{en:"last summer",tr:"geçen yaz"},{en:"in 2020",tr:"2020’de"}],
pac:[NO,{en:"at 8 p.m. yesterday",tr:"dün akşam saat sekizde"},{en:"when you called",tr:"sen aradığında"},{en:"all evening",tr:"bütün akşam"},{en:"at that time",tr:"o sırada"}],
pp:[NO,{en:"before",tr:"daha önce"},{en:"this week",tr:"bu hafta"},{en:"recently",tr:"son zamanlarda"},{en:"just",tr:"az önce",mid:1,ty:["+"]},{en:"already",tr:"zaten",mid:1,ty:["+"]},{en:"ever",tr:"hiç",mid:1,ty:["?"]},{en:"yet",tr:"henüz",trq:"",ty:["-","?"]}],
will:[NO,{en:"tomorrow",tr:"yarın"},{en:"next week",tr:"gelecek hafta"},{en:"one day",tr:"bir gün"},{en:"in the future",tr:"gelecekte"}],
going:[NO,{en:"tomorrow",tr:"yarın"},{en:"this weekend",tr:"bu hafta sonu"},{en:"next month",tr:"gelecek ay"},{en:"after work",tr:"işten sonra"}]};
const MP=[NO,{en:"at home",tr:"evde"},{en:"at work",tr:"işte"},{en:"at school",tr:"okulda"},{en:"in the park",tr:"parkta"},{en:"in London",tr:"Londra’da"}];
const MWH=[{k:"where",en:"Where",tr:"nerede",drop:"p"},{k:"when",en:"When",tr:"ne zaman",drop:"t"},{k:"why",en:"Why",tr:"neden"}];

/* Turkish morphology */
const TV="aeıioöuü";
const lastV=w=>{for(let i=w.length-1;i>=0;i--)if(TV.includes(w[i]))return w[i];return "e";};
const H2=w=>"aıou".includes(lastV(w))?"a":"e";
const H4=w=>({a:"ı",ı:"ı",e:"i",i:"i",o:"u",u:"u",ö:"ü",ü:"ü"})[lastV(w)];
const endV=w=>TV.includes(w[w.length-1]);
function TF(t){const st=t.stem,so=t.soft||st,vs=endV(so)?so+"y":so,a=H2(st),I=a==="a"?"ı":"i";
  return{prog:endV(st)?st.slice(0,-1)+H4(st.slice(0,-1))+"yor":so+H4(so)+"yor",negProg:st+"m"+H4(st)+"yor",
  past:st+("çfhkpsşt".includes(st[st.length-1])?"t":"d")+H4(st),negPast:st+"m"+a+"d"+(a==="a"?"ı":"i"),
  fut:vs+a+"c"+a+"k",negFut:st+"m"+a+"y"+a+"c"+a+"k",abil:vs+a+"bilir",cant:vs+a+"m"+a+"z",mightNeg:st+"m"+a+"y"+a+"bilir",
  mali:st+"m"+a+"l"+I,negMali:st+"m"+a+"m"+a+"l"+I,inf:st+"m"+a+"k",aor:t.aor,negAor:st+"m"+a+"z"};}
const soft=w=>w.endsWith("k")?w.slice(0,-1)+"ğ":w;
function pA(W,p,z){const I=H4(W);
  if(p==="1s")return z?W.slice(0,-1)+"m":(endV(W)?W+"y":soft(W))+I+"m";
  if(p==="2s")return W+"s"+I+"n";
  if(p==="1p")return z?W.slice(0,-1)+"y"+H4(W.slice(0,-1))+"z":(endV(W)?W+"y":soft(W))+I+"z";
  if(p==="3p")return W+"l"+H2(W)+"r";return W;}
function pB(W,p){return p==="1s"?W+"m":p==="2s"?W+"n":p==="1p"?W+"k":p==="3p"?W+"l"+H2(W)+"r":W;}
function qA(W,p){if(p==="3p"){const w=pA(W,p);return w+" m"+H4(w);}const I=H4(W);return W+" m"+I+({"1s":"y"+I+"m","2s":"s"+I+"n","3s":"","1p":"y"+I+"z"})[p];}
function qB(W,p){const w=pB(W,p);return w+" m"+H4(w);}
function qPac(W,p){if(p==="3p")return pA(W,p)+" mıydı";const I=H4(W);return W+" m"+I+"yd"+I+({"1s":"m","2s":"n","3s":"","1p":"k"})[p];}

/* builders */
const mzWh=st=>st.ty==="?"&&st.wh?MWH.find(w=>w.k===st.wh):null;
function enB(st){const S=MS[st.s],V=MV[st.v],O=V.o[st.o],T=MT[st.f][st.t],P=MP[st.p],p3=S.p==="3s",neg=st.ty==="-",q=st.ty==="?",con=st.con&&!S.noun;
  const W=mzWh(st),dT=W&&W.drop==="t",dP=W&&W.drop==="p";
  const be=S.p==="1s"?"am":p3?"is":"are",was=(S.p==="1s"||p3)?"was":"were",hv=p3?"has":"have";
  const X=(t,j)=>({t,c:"aux",j});let lead=[],after=[],main;
  const beNeg=()=>con?(S.p==="1s"?[X("’m",1),X("not")]:[X(be==="is"?"isn’t":"aren’t")]):(S.noun?[X("isn’t")]:[X(be),X("not")]);
  const bePos=()=>con?[X(be==="am"?"’m":be==="is"?"’s":"’re",1)]:[X(be)];
  switch(st.f){
    case "modal":{const m=MM[st.a];main=V.en[0];if(q)lead=[X(m.k)];else if(neg)after=[X(con||S.noun?m.neg:m.full)];else after=m.k==="will"&&con?[X("’ll",1)]:[X(m.k)];break;}
    case "ps":main=!neg&&!q&&p3?V.en[1]:V.en[0];if(q)lead=[X(p3?"does":"do")];if(neg)after=[X(st.con||S.noun?(p3?"doesn’t":"don’t"):(p3?"does not":"do not"))];break;
    case "pc":main=V.en[2];if(q)lead=[X(be)];else after=neg?beNeg():bePos();break;
    case "going":main=V.en[0];if(q){lead=[X(be)];after=[X("going to")];}else after=(neg?beNeg():bePos()).concat([X("going to")]);break;
    case "pas":main=!neg&&!q?V.en[3]:V.en[0];if(q)lead=[X("did")];if(neg)after=[X(st.con||S.noun?"didn’t":"did not")];break;
    case "pac":main=V.en[2];if(q)lead=[X(was)];else if(neg)after=[X(st.con||S.noun?was+"n’t":was+" not")];else after=[X(was)];break;
    case "pp":main=V.en[4];if(q)lead=[X(hv)];else if(neg)after=[X(st.con||S.noun?hv+"n’t":hv+" not")];else after=con?[X(p3?"’s":"’ve",1)]:[X(hv)];break;
    case "will":main=V.en[0];if(q)lead=[X("will")];else if(neg)after=[X(st.con||S.noun?"won’t":"will not")];else after=con?[X("’ll",1)]:[X("will")];break;}
  const a=[];if(W)a.push({t:W.en,c:"wh"});a.push(...lead);a.push({t:a.length?(S.en==="I"?"I":S.en.toLowerCase()):S.en,c:"subj"});a.push(...after);
  if(T.mid&&!dT)a.push({t:T.en,c:"time"});a.push({t:main,c:"verb"});a.push({t:O[0],c:"obj"});
  if(!P.none&&!dP)a.push({t:P.en,c:"place"});if(!T.none&&!T.mid&&!dT)a.push({t:T.en,c:"time"});
  a[0]=Object.assign({},a[0],{t:a[0].t.charAt(0).toUpperCase()+a[0].t.slice(1)});return a;}
const enS=st=>enB(st).map((x,i)=>(i&&!x.j?" ":"")+x.t).join("")+(st.ty==="?"?"?":".");
function trB(st){const S=MS[st.s],V=MV[st.v],O=V.o[st.o],T=MT[st.f][st.t],P=MP[st.p],p=S.p,F=TF(V.tr),neg=st.ty==="-";
  const W=mzWh(st),q=st.ty==="?"&&!W,dT=W&&W.drop==="t",dP=W&&W.drop==="p";
  const A=w=>q?qA(w,p):pA(w,p);const B=w=>q?qB(w,p):pB(w,p);let vp,belki=false;
  switch(st.f){
    case "modal":{const k=MM[st.a].k;
      if(k==="can")vp=neg?pA(F.cant,p,true):A(F.abil);else if(k==="should")vp=A(neg?F.negMali:F.mali);
      else if(k==="must")vp=neg?pA(F.negMali,p):A(F.inf+" zorunda");else if(k==="will")vp=A(neg?F.negFut:F.fut);
      else{belki=true;vp=pA(neg?F.mightNeg:F.abil,p);}break;}
    case "ps":vp=neg?pA(F.negAor,p,true):A(F.aor);break;
    case "pc":vp=A(neg?F.negProg:F.prog);break;
    case "pas":case "pp":vp=B(neg?F.negPast:F.past);break;
    case "pac":vp=q?qPac(F.prog,p):pB((neg?F.negProg:F.prog)+"d"+H4(F.prog),p);break;
    default:vp=A(neg?F.negFut:F.fut);}
  const tm=T.none||dT?"":(st.ty==="?"&&T.trq!==undefined?T.trq:T.tr);
  const parts=[S.tr];if(belki)parts.push("belki");if(tm)parts.push(tm);if(W)parts.push(W.tr);if(!P.none&&!dP)parts.push(P.tr);parts.push(O[1]);parts.push((V.tr.pre||"")+vp);
  return parts.join(" ")+(st.ty==="?"?"?":".");}
function shortAns(st){if(st.ty!=="?"||st.wh)return null;const S=MS[st.s],pr=S.ans,ap=pr==="I"?"1s":pr==="you"?"2s":pr==="we"?"1p":pr==="they"?"3p":"3s",p3=ap==="3s";
  const be=ap==="1s"?"am":p3?"is":"are";let y,n;
  switch(st.f){case "modal":y=MM[st.a].k;n=y==="must"?(p3?"doesn’t have to":"don’t have to"):MM[st.a].neg;break;case "ps":y=p3?"does":"do";n=y+"n’t";break;case "pc":case "going":y=be;n=be==="am"?"":be+"n’t";break;
    case "pas":y="did";n="didn’t";break;case "pac":y=ap==="1s"||p3?"was":"were";n=y+"n’t";break;case "pp":y=p3?"has":"have";n=y+"n’t";break;default:y="will";n="won’t";}
  return["Yes, "+pr+" "+y+".",n?"No, "+pr+" "+n+".":"No, I’m not."];}
function mzNotes(st){const S=MS[st.s],V=MV[st.v],p3=S.p==="3s",ty=st.ty,T=MT[st.f][st.t],n=[];
  switch(st.f){
    case "modal":{const k=MM[st.a].k;n.push("Modal fiilden sonra fiil yalın (V1) gelir; -s ve to almaz: ✗ "+(p3?"He can speaks":"I can to speak")+".");
      n.push({can:"can: yetenek ve olasılık. Olumsuzu can’t / cannot. Türkçede ‘-ebilmek’.",should:"should: tavsiye. Olumsuzu shouldn’t. Türkçede ‘-meli’.",must:"must: güçlü zorunluluk (‘-mek zorunda’). Dikkat: mustn’t YASAK anlamına gelir; ‘zorunda değilsin’ için don’t have to kullanılır.",will:"will: gelecek, tahmin ve söz. Kısaltması ’ll, olumsuzu won’t.",might:"might: ‘belki’ anlamında olasılık. Soru cümlesinde neredeyse hiç kullanılmadığı için soru seçeneği kapalı."}[k]);break;}
    case "ps":n.push(ty==="+"?(p3?"He / she / it ile fiile -s eklenir: "+V.en[1]+".":"I / you / we / they ile fiil yalın kalır."):(p3?"He / she / it ile does / doesn’t kullanılır; -s yardımcı fiile geçtiği için fiil yalın kalır: ✗ doesn’t "+V.en[1]+".":"I / you / we / they ile do / don’t kullanılır."));n.push("Rutinler, alışkanlıklar ve genel gerçekler için. Türkçede geniş zaman (-ır / -ar) ile çevrilir.");break;
    case "pc":n.push("be özneye göre değişir: I → am, he / she / it → is, you / we / they → are. Fiil -ing alır: "+V.en[2]+".");n.push("Şu anda olan ya da geçici eylemler için. Türkçede ‘-iyor’.");break;
    case "pas":n.push(ty==="+"?(V.irr?V.en[0]+" düzensiz bir fiil; 2. hâli "+V.en[3]+".":"Düzenli fiile -ed eklendi: "+V.en[3]+"."):"did geçmişi gösterdiği için fiil yalın hâle döner: ✗ didn’t "+V.en[3]+".");n.push("Belirli bir zamanda bitmiş eylemler için. Türkçede ‘-dı’.");break;
    case "pac":n.push("was / were + V-ing: I / he / she / it → was, you / we / they → were.");n.push("Geçmişte belli bir anda devam eden eylem; çoğu zaman past simple ile bölünür. Türkçede ‘-iyordu’.");break;
    case "pp":n.push("have / has + V3 ("+V.en[4]+"). He / she / it ile has kullanılır.");if(T.mid)n.push(T.en+", have / has ile fiil arasına girer.");if(T.en==="yet")n.push("yet olumsuz ve soru cümlelerinde, cümle sonunda kullanılır. Türkçe soruda genelde çevrilmez.");n.push("Zamanı belirtilmeyen deneyimler ve sonucu şimdi önemli olan eylemler için. Türkçede çoğunlukla ‘-dı’ ile çevrilir.");break;
    case "will":n.push("will tüm öznelerle aynıdır, fiil yalın gelir. Olumsuzu won’t.");n.push("Tahminler, anlık kararlar ve sözler için. Türkçede ‘-ecek’.");break;
    case "going":n.push("be (am / is / are) + going to + V1. be özneye göre değişir.");n.push("Önceden verilmiş kararlar ve planlar için. Türkçede ‘-ecek’.");break;}
  if(mzWh(st))n.push("Soru kelimesi en başa gelir, ardından yardımcı fiil gelir. Türkçede soru kelimesi varken ‘mı’ eki kullanılmaz.");
  if(S.en==="You")n.push("you hem ‘sen’ hem ‘siz’ anlamına gelir.");if(S.en==="He"||S.en==="She")n.push("Türkçede he ve she ikisi de ‘o’ olur.");return n;}

/* state & UI */
const tOk=(st,i)=>{const T=MT[st.f][i];return !T.ty||T.ty.includes(st.ty);};
function mzFix(st){if(st.f==="modal"&&MM[st.a].k==="might"&&st.ty==="?")st.ty="+";if(st.ty!=="?")st.wh="";if(st.f==="pp"&&st.wh==="when")st.wh="";
  if(st.t>=MT[st.f].length||!tOk(st,st.t))st.t=0;if(st.o>=MV[st.v].o.length)st.o=0;if(st.f!=="modal")st.a=0;return st;}
const rnd=n=>Math.floor(Math.random()*n);
function mzRandom(st,keepType){st.s=rnd(MS.length);st.v=rnd(MV.length);st.o=rnd(3);st.p=rnd(MP.length);if(st.f==="modal")st.a=rnd(MM.length);
  if(!keepType)st.ty=["+","-","?"][rnd(3)];st.wh="";mzFix(st);const ok=MT[st.f].map((x,i)=>i).filter(i=>tOk(st,i));st.t=ok[rnd(ok.length)];return st;}
function mzNew(){MZ.tg=mzRandom(Object.assign({},MZ),false);MZ.ty=MZ.tg.ty;MZ.wh="";mzFix(MZ);MZ.checked=false;MZ.hint=false;MZ.ans=false;}
function mzCount(f){let per=0;["+","-","?"].forEach(ty=>{const st={f,ty};const tc=MT[f].filter((x,i)=>tOk(st,i)).length;const ac=f==="modal"?(ty==="?"?4:5):1;per+=ac*tc;});return per*MS.length*MV.length*3*MP.length;}

/* ===================== shared bits ===================== */
export function glText(s) {
  const terms = G?.glossary || {};
  return esc(s).replace(/(yardımcı fiil|özne|nesne|sıfat|zarf|edat|yalın|çoğul|tekil)(\p{L}*)|\b(V[123])\b/giu, (m, a, b, c) => {
    const k = (a || c).toLocaleLowerCase('tr');
    return terms[k] ? `<button type="button" class="gl-term" data-gl="${esc(k)}">${m}</button>` : m;
  });
}
export function wireCommon(view) {
  view.querySelectorAll('[data-say]').forEach(b => b.onclick = () => say(b.dataset.say, 'en-GB', { rate: 0.9 }));
  view.querySelectorAll('.gl-term').forEach(b => b.onclick = () => {
    view.querySelectorAll('.gl-pop').forEach(p => p.remove());
    const p = document.createElement('div');
    p.className = 'gl-pop';
    p.innerHTML = `<b>${esc(b.dataset.gl)}</b> — ${esc(G.glossary[b.dataset.gl])}`;
    p.onclick = () => p.remove();
    b.closest('p, li, div').after(p);
  });
}
const sub = (active) => `<div class="seg">
  <a href="#/kurs">Course</a><a href="#/ders">Book</a>
  <a href="#/gramer" class="${active === 'grammar' ? 'on' : ''}">Grammar</a></div>`;
export const lessonsSeg = sub;

function mcHTML(q, i, key) {
  // q: [question, options, answerIndex, why?]
  const opts = shuffle(q[1].map((o, k) => ({ o, ok: k === q[2] })));
  return `<div class="g-check" data-key="${key}-${i}">
    <div class="g-q">${esc(q[0]).replace(/___/g, '<span class="fill-gap">_____</span>')}</div>
    <div class="g-opts">${opts.map(x => `<button type="button" class="choice" data-ok="${x.ok ? 1 : 0}">${esc(x.o)}</button>`).join('')}</div>
    ${q[3] ? `<div class="g-why" hidden>${glText(q[3])}</div>` : ''}</div>`;
}
function wireChecks(root, onAnswer) {
  root.querySelectorAll('.g-check').forEach(box => {
    box.querySelectorAll('.choice').forEach(b => b.onclick = () => {
      if (box.dataset.done) return;
      box.dataset.done = 1;
      const ok = b.dataset.ok === '1';
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) box.querySelector('[data-ok="1"]').classList.add('right');
      box.querySelectorAll('.choice').forEach(x => x.disabled = true);
      const w = box.querySelector('.g-why'); if (w) { w.hidden = false; w.classList.add(ok ? 'ok' : 'bad'); }
      onAnswer?.(ok);
    });
  });
}
const award = (ok, pts = 2) => celebrate(record(null, ok, ok ? pts : 0, { mode: 'grammar' }));

/* ===================== hub ===================== */
export async function renderGrammar(view, path = '') {
  const d = await data();
  if (!d) { view.innerHTML = '<section class="card empty">Could not load grammar data.</section>'; return; }
  const [page, arg] = path.split('/');
  if (page === 'tenses') return tensesPage(view, arg || 'tenses');
  if (page === 'verbs') return verbsPage(view);
  if (page === 'quiz') return quizPage(view);
  if (page === 'lessons') return lessonsPage(view);
  if (page === 'lesson') return lessonPage(view, arg);
  if (page === 'machine') return machinePage(view, arg);
  document.title = 'Grammar — Lügat';
  const s = gs(); const done = Object.keys(s.done).length;
  const tiles = [
    ['#/gramer/lessons', 'story', 'Grammar lessons', `Step by step with the Mirror method · ${done}/${d.lessons.length + 1} done`],
    ['#/gramer/machine', 'puzzle', 'Sentence machine', 'Pick the parts, see the right sentence and its Turkish'],
    ['#/gramer/tenses', 'timer', '12 tenses', 'Formulas, timelines, signal words, common mistakes'],
    ['#/gramer/verbs', 'cards', 'Irregular verbs', `${d.irregular.length} verbs · list and self-test`],
    ['#/gramer/quiz', 'target', 'Tense quiz', `${d.tenseQuiz.length} mixed questions${s.tq != null ? ` · last ${s.tq}/${d.tenseQuiz.length}` : ''}`],
  ];
  view.innerHTML = `${sub('grammar')}
    <p class="small muted" style="margin:0 4px 12px">Grammar for Turkish speakers. Explanations are in Turkish and compare both languages side by side.</p>
    <div class="mode-grid g-hub">${tiles.map(([h, ic, n, ds], i) => `<a class="mode-tile t${[1, 0, 2, 4, 3][i]}" href="${h}"><span class="tile-ico">${icon(ic)}</span><b>${n}</b><span class="muted small">${ds}</span></a>`).join('')}</div>`;
}

/* ===================== tenses ===================== */
function tlSvg(t) {
  const y = 34;
  let s = `<svg class="tl" viewBox="0 0 300 62" role="img" aria-label="Timeline"><line class="ax" x1="10" y1="${y}" x2="288" y2="${y}"/><polygon class="ax2" points="288,${y - 4} 296,${y} 288,${y + 4}"/><line class="now" x1="150" y1="14" x2="150" y2="${y + 10}"/><text x="150" y="10" text-anchor="middle">now</text><text x="12" y="58">past</text><text x="290" y="58" text-anchor="end">future</text>`;
  (t.bars || []).forEach(([a, b]) => s += `<rect class="bar" x="${a}" y="${y - 6}" width="${b - a}" height="12" rx="6"/>`);
  (t.stripes || []).forEach(([a, b]) => s += `<rect class="stripe" x="${a}" y="${y - 6}" width="${b - a}" height="12" rx="3"/>`);
  if (t.arrow) { const [a, b] = t.arrow; s += `<path class="arr" d="M${a} ${y - 9} Q ${(a + b) / 2} ${y - 26} ${b} ${y - 9}"/><polygon class="arrh" points="${b - 5},${y - 13} ${b},${y - 7} ${b + 2},${y - 14}"/>`; }
  (t.ref || []).forEach(x => s += `<line class="ref" x1="${x}" y1="${y - 14}" x2="${x}" y2="${y + 14}"/>`);
  (t.dots || []).forEach(x => s += `<circle class="dot" cx="${x}" cy="${y}" r="6"/>`);
  return s + '</svg>';
}
const tenseCard = (t) => `<article class="card tcard" id="t-${t.id}">
  <div class="row-between"><div><h2 class="g-h">${esc(t.en)}</h2><div class="muted">${esc(t.tr)}</div></div><span class="lv-pill">${t.lv}</span></div>
  ${tlSvg(t.tl)}
  <div class="ftable">${t.f.map(r => `<div class="fr"><b>${esc(r[0] === 'Kısa' ? 'Short' : r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>
  <h3 class="learn-h">When to use it</h3>
  <ul class="g-exs">${t.use.map(u => `<li>${sayBtn(u[1])}<span><span class="small muted">${esc(u[0])}</span><br>${esc(u[1])}</span></li>`).join('')}</ul>
  <h3 class="learn-h">Signal words</h3><div class="chips">${t.sig.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>
  <h3 class="learn-h">Common mistakes</h3>${t.err.map(e => `<div class="g-err"><span class="x">✗ ${esc(e[0])}</span><span class="v">✓ ${esc(e[1])}</span></div>`).join('')}
  <div class="g-tip">${glText(t.tip)}</div></article>`;

function tensesPage(view, tab) {
  document.title = '12 tenses — Lügat';
  const tabs = [['tenses', '12 tenses'], ['more', 'More'], ['compare', 'Compare'], ['tips', 'Study tips']];
  let body = '';
  if (tab === 'tenses') {
    const A = ['Simple', 'Continuous', 'Perfect', 'Perfect Continuous'];
    body = `<section class="card"><div class="tgrid"><div></div>${A.map(a => `<div class="th">${a.replace(' ', '<br>')}</div>`).join('')}
      ${['Past', 'Present', 'Future'].map(g => `<div class="th">${g}</div>` + A.map(a => { const t = G.tenses.find(x => x.grp === g && x.asp === a); return `<a class="tcell" href="#t-${t.id}" data-jump="${t.id}"><i>${t.lv}</i><b>${esc(t.en)}</b></a>`; }).join('')).join('')}</div>
      <p class="small muted" style="margin:10px 0 0">Timelines: dot = finished action, bar = action in progress, striped bar = continuing action, red line = reference point, dashed line = now.</p></section>
      ${G.tenses.map(tenseCard).join('')}`;
  } else if (tab === 'more') {
    body = G.extra.map(x => `<section class="card"><div class="row-between"><h2 class="g-h">${esc(x.t)}</h2><span class="lv-pill">${x.lv}</span></div><p>${glText(x.e)}</p>
      ${x.rows.map(r => `<div class="xr"><b>${esc(r[0])}</b><span class="muted small">${esc(r[1])}</span><span>${sayBtn(r[2])} ${esc(r[2])}</span></div>`).join('')}
      <div class="g-tip">${glText(x.tip)}</div></section>`).join('');
  } else if (tab === 'compare') {
    body = G.compare.map(c => `<section class="card"><h2 class="g-h">${esc(c.t)}</h2><div class="cmp"><div><b>${esc(c.a[0])}</b>${esc(c.a[1])} ${sayBtn(c.a[1])}</div><div><b>${esc(c.b[0])}</b>${esc(c.b[1])} ${sayBtn(c.b[1])}</div></div><p class="small muted" style="margin:8px 0 0">${glText(c.e)}</p></section>`).join('');
  } else {
    body = `<div class="badge-grid g-tips">${G.tips.map(t => `<section class="card"><div class="bi">${t[0]}</div><b>${esc(t[1])}</b><p class="small" style="margin:6px 0 0">${esc(t[2])}</p></section>`).join('')}</div>`;
  }
  view.innerHTML = `${BACK('#/gramer', 'Grammar')}
    <div class="seg scroll-seg">${tabs.map(([k, l]) => `<a href="#/gramer/tenses/${k}" class="${tab === k ? 'on' : ''}">${l}</a>`).join('')}</div>${body}`;
  view.querySelectorAll('[data-jump]').forEach(a => a.onclick = (e) => { e.preventDefault(); view.querySelector('#t-' + a.dataset.jump).scrollIntoView({ behavior: 'smooth' }); });
  wireCommon(view);
}

/* ===================== irregular verbs ===================== */
function verbsPage(view, mode = 'list') {
  document.title = 'Irregular verbs — Lügat';
  const test = mode === 'test';
  view.innerHTML = `${BACK('#/gramer', 'Grammar')}
    <section class="card">
      <div class="seg small-seg" style="margin-bottom:10px"><button type="button" data-m="list" class="${test ? '' : 'on'}">List</button><button type="button" data-m="test" class="${test ? 'on' : ''}">Test yourself</button></div>
      <p class="small muted">${test ? 'V2 and V3 are hidden. Say them in your head, then tap to check.' : 'V1: base form · V2: past simple · V3: past participle (perfect tenses and passive).'}</p>
      <input class="g-input" id="irrq" type="search" placeholder="Find a verb (go, yazmak…)" autocapitalize="none">
      <div class="irr-wrap"><table class="irr"><thead><tr><th></th><th>V1</th><th>V2</th><th>V3</th><th>TR</th></tr></thead><tbody>
      ${G.irregular.map(v => `<tr data-s="${esc(v.join(' ').toLowerCase())}"><td>${sayBtn(v[0] + ', ' + v[1] + ', ' + v[2])}</td><td><b>${esc(v[0])}</b></td>${[v[1], v[2]].map(x => `<td class="${test ? 'hid' : ''}">${esc(x)}</td>`).join('')}<td class="muted small">${esc(v[3])}</td></tr>`).join('')}
      </tbody></table></div></section>`;
  view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => verbsPage(view, b.dataset.m));
  view.querySelectorAll('td.hid').forEach(td => td.onclick = () => td.classList.remove('hid'));
  view.querySelector('#irrq').oninput = (e) => {
    const q = e.target.value.trim().toLocaleLowerCase('tr');
    view.querySelectorAll('tbody tr').forEach(r => r.hidden = q && !r.dataset.s.includes(q));
  };
  wireCommon(view);
}

/* ===================== tense quiz ===================== */
function quizPage(view) {
  document.title = 'Tense quiz — Lügat';
  const qs = shuffle(G.tenseQuiz); let i = 0, right = 0;
  const show = () => {
    if (i >= qs.length) {
      gsSet(s => s.tq = right);
      view.innerHTML = `${BACK('#/gramer', 'Grammar')}<section class="card game-end center">
        <div class="game-badge">${icon('target', 40)}</div><h2>${right}/${qs.length}</h2>
        <p class="muted">${right / qs.length >= .85 ? 'Excellent — your tenses are solid.' : right / qs.length >= .7 ? 'Good work. Review the ones you missed.' : 'Keep going — the 12 tenses page will help.'}</p>
        <div class="learn-btns center-row"><button type="button" class="btn primary" id="again">Play again</button><a class="btn" href="#/gramer/tenses">12 tenses</a></div></section>`;
      view.querySelector('#again').onclick = () => quizPage(view);
      return;
    }
    view.innerHTML = `<div class="slide-bar">${BACK('#/gramer', 'Grammar')}<span class="game-stats"><span><b>${i + 1}</b>/${qs.length}</span><span>Correct <b>${right}</b></span></span></div>
      <div class="progress"><span style="width:${(i / qs.length) * 100}%"></span></div>
      <section class="card game-card"><div class="q-label">Choose the right form</div>${mcHTML(qs[i], i, 'tq')}
        <button type="button" class="btn primary wide" id="next" hidden>Next ›</button></section>`;
    wireChecks(view, (ok) => { if (ok) right++; award(ok); const n = view.querySelector('#next'); n.hidden = false; n.focus(); });
    view.querySelector('#next').onclick = () => { i++; show(); };
  };
  show();
}

/* ===================== Mirror lessons ===================== */
export function mirHTML(m) {
  const P = (s, en) => {
    const o = [];
    s.split(' ').forEach(t => {
      if (t === '/') { o.push({ gap: 1 }); return; }
      const x = t.slice(0, -1).replace(/_/g, ' ');
      if (en && o.length && !/^[-’]/.test(x)) o.push({ gap: 1 });
      o.push({ t: x, n: +t.slice(-1) });
    });
    return o;
  };
  const row = a => `<div class="mirrow">${a.map(x => x.gap ? '<span class="mgap"></span>' : `<span class="mseg c${x.n}">${esc(x.t)}</span>`).join('')}</div>`;
  return `<div class="mir"><div class="mirlab">Türkçe</div>${row(P(m[0]))}<div class="mirarrow">⇅ same colour, same meaning — the order flips</div><div class="mirlab">English</div>${row(P(m[1], true))}</div>`;
}
const AYNA = {
  id: 'ayna', t: 'The Mirror method', tr: 'Ayna tekniği: Türkçeden İngilizceye geçişin 3 kuralı',
  html: () => `
  <section class="card"><span class="learn-label">1 · Why does English feel backwards?</span>
    <p>Türkçe, bilgiyi fiilin <b>sonuna ek olarak</b> dizer: <b>gel-e-me-di-m</b>. İngilizce aynı bilgiyi fiilin <b>önüne ayrı kelimeler olarak</b> koyar: <b>I could not come</b>.</p>
    <p>Yani iki dil büyük ölçüde birbirinin aynadaki görüntüsü gibidir. Bunu bir kez görünce dilbilgisinin önemli bir kısmı ezber olmaktan çıkar.</p></section>
  <section class="card"><span class="learn-label">2 · Rule 1: read the verb from the end</span>
    <p>Türkçe fiili eklerine ayır, sonra <b>en sondaki ekten başlayarak</b> İngilizceye çevir.</p>
    ${mirHTML(['gid3 iyor2 um1', 'I1 am2 go3 -ing2'])}${mirHTML(['konuş3 abilir2 im1', 'I1 can2 speak3'])}${mirHTML(['git4 me3 di2 m1', 'I1 did2 not3 go4'])}
    ${mcHTML(['‘Yaz-acak-sın’ fiilini sondan başa çevir:', ['You will write.', 'Write will you.', 'You write will.'], 0, '-sın → you, -acak → will, yaz → write.'], 0, 'ayna')}</section>
  <section class="card"><span class="learn-label">3 · Rule 2: mirror the sentence</span>
    <p>Özneyi başa koy. Fiili hemen arkasına getir. Geri kalan parçaları Türkçedeki sıranın <b>tersine</b> diz.</p>
    ${mirHTML(['Ben1 / yarın5 / okulda4 / İngilizce3 / konuşacağım2', 'I1 will_speak2 English3 at_school4 tomorrow5'])}
    ${mcHTML(['‘Biz dün parkta futbol oynadık.’ cümlesinin doğru sırası hangisi?', ['We played football in the park yesterday.', 'We yesterday in the park football played.', 'Yesterday we football played in the park.'], 0, 'Özne başta, fiil hemen ardından, kalanlar ters sırayla: futbol, parkta, dün.'], 1, 'ayna')}</section>
  <section class="card"><span class="learn-label">4 · Rule 3: noun endings move to the front</span>
    <p>Türkçede ismin sonuna gelen ekler (-de, -e, -den, -im) İngilizcede ismin <b>önüne ayrı kelime</b> olarak gelir.</p>
    ${mirHTML(['ev3 im2 de1', 'in1 my2 house3'])}${mirHTML(['okul2 a1', 'to1 school2'])}${mirHTML(['Ali3 ’den2 / daha_uzun1', 'taller1 than2 Ali3'])}
    ${mcHTML(['‘Çanta-m-da’ nasıl denir?', ['in my bag', 'my bag in', 'bag my in'], 0, '-da → in, -m → my, çanta → bag.'], 2, 'ayna')}</section>
  <section class="card"><span class="learn-label">5 · Where the mirror stops</span>
    <p>Ayna tekniği bir <b>pusula</b>dır, cetvel değil:</p><ul>
    <li>Geniş zamanın olumlu hâlinde yardımcı fiil görünmez: <b>I work</b>. Olumsuz ve soruda ortaya çıkar: I <b>do</b> not work.</li>
    <li>İngilizcede özne asla düşmez. Türkçede ‘Geliyorum’ yeter; İngilizcede <b>I</b> şarttır.</li>
    <li>a, an ve the gibi kelimelerin Türkçede tam karşılığı yoktur.</li>
    <li>Deyimler ve kalıplar kelime kelime çevrilmez.</li></ul></section>`,
};

function lessonsPage(view) {
  document.title = 'Grammar lessons — Lügat';
  const done = gs().done; const lv = [...new Set(G.lessons.map(x => x.lv))];
  const item = (x, n) => `<a class="lesson" href="#/gramer/lesson/${x.id}">
    <span class="lesson-id${done[x.id] ? ' done' : ''}">${done[x.id] ? '✓' : n}</span>
    <span class="lesson-t"><b>${esc(x.t)}</b><span class="muted small">${esc(x.tr)}</span></span><span class="lesson-n">›</span></a>`;
  view.innerHTML = `${BACK('#/gramer', 'Grammar')}
    <p class="small muted" style="margin:0 4px 12px">Every lesson follows the same path: what it's for, its Turkish match, the mirror, the formula, examples, common mistakes and practice. About 6–8 minutes each.</p>
    <section class="card unit"><div class="lesson-list">${item(AYNA, 0)}</div></section>
    ${lv.map(l => `<div class="section-title">${l} lessons</div><section class="card unit"><div class="lesson-list">${G.lessons.filter(x => x.lv === l).map((x, i) => item(x, i + 1)).join('')}</div></section>`).join('')}
    <p class="small muted center">B1–C1 lessons will be added step by step.</p>`;
}

function lessonPage(view, id) {
  const all = G.lessons; const idx = all.findIndex(x => x.id === id);
  const L = id === 'ayna' ? AYNA : all[idx];
  if (!L) { view.innerHTML = '<section class="card empty">Lesson not found.</section>'; return; }
  document.title = `${L.t} — Lügat`;
  const next = id === 'ayna' ? all[0] : all[idx + 1];
  let body;
  if (id === 'ayna') body = AYNA.html();
  else {
    const fill = L.f.map((x, i) => `<div class="g-fill" data-i="${i}"><div class="g-q">${esc(x[0]).replace('___', '<span class="fill-gap">_____</span>')}</div>
      <div class="small muted">${esc(x[2])}</div>
      <form class="game-form"><input autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Type the missing word"><button class="btn">Check</button></form><div class="g-res"></div></div>`).join('');
    const orderSrc = shuffle(L.ex.filter(x => !/[→—/()✗✓:…“”‘]/.test(x[0]) && x[0].split(/\s+/).length >= 3 && x[0].split(/\s+/).length <= 9)).slice(0, 2);
    const order = orderSrc.map((x, i) => `<div class="g-order" data-s="${esc(x[0])}"><div class="small muted">${esc(x[1])}</div>
      <div class="build-line"></div><div class="build-pool">${shuffle(x[0].split(/\s+/)).map(w => `<button type="button" class="tok">${esc(w)}</button>`).join('')}</div>
      <div class="learn-btns"><button type="button" class="btn g-ocheck">Check</button><button type="button" class="btn g-oreset">Reset</button></div><div class="g-res"></div></div>`).join('');
    body = `
    <section class="card"><span class="learn-label">1 · What is it for?</span>
      <p>${glText(L.sc)}</p><div class="g-tip"><b>Türkçesi:</b> ${glText(L.tk)}</div>
      <h3 class="learn-h">In plain words</h3><p>${glText(L.sm)}</p></section>
    ${L.m ? `<section class="card"><span class="learn-label">2 · The mirror</span>${L.m.map(mirHTML).join('')}
      <p class="small muted">The ending at the end of the Turkish word comes first in English, as a separate word. Same colours mean the same thing.</p></section>` : ''}
    <section class="card"><span class="learn-label">3 · How to build it</span>
      ${L.b.map(r => `<div class="brow"><span class="bsign">${esc(r[0])}</span><div><div class="bform">${glText(r[1])}</div><div>${sayBtn(r[2])} <b>${esc(r[2])}</b></div><div class="small muted">${esc(r[3])}</div></div></div>`).join('')}
      ${mcHTML(L.c[0], 0, L.id)}</section>
    <section class="card"><span class="learn-label">4 · Examples — listen and repeat</span>
      <ul class="g-exs">${L.ex.map(x => `<li>${sayBtn(x[0])}<span><b>${esc(x[0])}</b><br><span class="muted small">${esc(x[1])}</span></span></li>`).join('')}</ul>
      ${mcHTML(L.c[1], 1, L.id)}</section>
    <section class="card"><span class="learn-label">5 · Common mistakes</span>
      ${L.err.map(e => `<div class="g-err"><span class="x">✗ ${esc(e[0])}</span><span class="v">✓ ${esc(e[1])}</span><span class="small muted">${glText(e[2])}</span></div>`).join('')}</section>
    ${L.vs ? `<section class="card"><span class="learn-label">6 · Don't mix them up: ${esc(L.vs[0])}</span>
      <div class="cmp"><div><b>${esc(L.vs[1])}</b>${esc(L.vs[2])} ${sayBtn(L.vs[2])}</div><div><b>${esc(L.vs[3])}</b>${esc(L.vs[4])} ${sayBtn(L.vs[4])}</div></div><div class="g-tip">${glText(L.vs[5])}</div></section>` : ''}
    <section class="card"><span class="learn-label">Practice</span>${fill}${order}</section>`;
  }
  view.innerHTML = `${BACK('#/gramer/lessons', 'Lessons')}
    <section class="card lesson-hero"><div class="muted small">${L.lv || 'Start here'}</div><h1 class="headword" style="font-size:28px">${esc(L.t)}</h1><div class="muted">${esc(L.tr)}</div></section>
    ${body}
    <section class="card center"><button type="button" class="btn primary" id="gDone">${gs().done[L.id] ? 'Completed ✓' : 'Mark as done ✓'}</button>
      <div class="learn-btns center-row" style="margin-top:10px">${L.mz ? `<a class="btn" href="#/gramer/machine/${L.mz}">${icon('puzzle', 18)} Build sentences</a>` : ''}${next ? `<a class="btn" href="#/gramer/lesson/${next.id}">Next: ${esc(next.t)} ›</a>` : ''}</div></section>`;
  wireCommon(view);
  wireChecks(view, (ok) => award(ok));
  view.querySelectorAll('.g-fill').forEach(box => {
    const x = L.f[+box.dataset.i]; const ans = x[1].split('|');
    box.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const inp = box.querySelector('input'); if (!inp.value.trim()) { inp.focus(); return; }
      const ok = ans.some(a => norm(a) === norm(inp.value));
      const full = x[0].replace('___', ans[0]).replace(/\s*\([^)]*\)/g, '');
      box.querySelector('.g-res').innerHTML = `<div class="game-msg ${ok ? 'yes' : 'no'}">${ok ? '✓ Correct!' : '✗ Answer:'} <b>${esc(full)}</b> ${sayBtn(full)}</div>`;
      inp.disabled = true; box.querySelector('button').disabled = true; wireCommon(box); award(ok);
    };
  });
  view.querySelectorAll('.g-order').forEach(box => {
    const line = box.querySelector('.build-line'), pool = box.querySelector('.build-pool');
    pool.querySelectorAll('.tok').forEach(t => t.onclick = () => { (t.parentElement === pool ? line : pool).appendChild(t); });
    box.querySelector('.g-oreset').onclick = () => line.querySelectorAll('.tok').forEach(t => pool.appendChild(t));
    box.querySelector('.g-ocheck').onclick = (e) => {
      const got = [...line.querySelectorAll('.tok')].map(t => t.textContent).join(' ');
      if (!got) return;
      const ok = norm(got) === norm(box.dataset.s);
      box.querySelector('.g-res').innerHTML = `<div class="game-msg ${ok ? 'yes' : 'no'}">${ok ? '✓ Correct!' : '✗ Answer:'} <b>${esc(box.dataset.s)}</b> ${sayBtn(box.dataset.s)}</div>`;
      e.currentTarget.disabled = true; wireCommon(box); award(ok);
    };
  });
  view.querySelector('#gDone').onclick = (e) => { gsSet(s => s.done[L.id] = 1); award(true, 5); e.currentTarget.textContent = 'Completed ✓'; };
}

/* ===================== sentence machine UI ===================== */
let MZ = { f: 'modal', ty: '+', wh: '', con: true, s: 0, a: 0, v: 0, o: 0, t: 0, p: 0, mode: 'free', tg: null, ok: 0, tot: 0, checked: false, hint: false, ans: false };
const LAB = { subj: 'Subject', obj: 'Object', place: 'Place', time: 'Time', wh: 'Question word' };
const tkHTML = a => a.map((x, i) => (i && !x.j ? ' ' : '') + `<span class="tk k-${x.c}">${esc(x.t)}</span>`).join('');
function mzFormula(st) {
  const neg = st.ty === '-', q = st.ty === '?', p3 = MS[st.s].p === '3s';
  const vl = st.f === 'pc' || st.f === 'pac' ? 'V-ing' : st.f === 'pp' ? 'V3' : st.f === 'pas' && !neg && !q ? 'V2' : st.f === 'ps' && !neg && !q && p3 ? 'V1 + s' : 'V1';
  return enB(st).map(x => `<span class="fchip k-${x.c}">${esc(x.c === 'aux' ? x.t.replace(/^’/, '') : x.c === 'verb' ? vl : x.c === 'time' && MT[st.f][st.t].mid ? x.t : LAB[x.c])}</span>`).join('<span class="fplus">+</span>');
}
const mzChip = (k, i, label, sb, on, dis) => `<button type="button" class="mchip${on ? ' on' : ''}" data-k="${k}" data-v="${i}" aria-pressed="${on}" ${dis ? 'disabled' : ''}><b>${esc(label)}</b>${sb ? `<small>${esc(sb)}</small>` : ''}</button>`;
const mzAuto = st => enB(Object.assign({}, st, { wh: '' })).filter(x => x.c === 'aux').map(x => x.t).join(' ') || '— no helper';

function mzBody() {
  const st = MZ, W = mzWh(st), test = st.mode === 'test', V = MV[st.v];
  const fav = gs().fav || [];
  const end = st.ty === '?' ? '?' : '.';
  const ctrl = `<section class="card">
    <div class="seg small-seg"><button type="button" data-mz="mode" data-v="free" class="${test ? '' : 'on'}">Free</button><button type="button" data-mz="mode" data-v="test" class="${test ? 'on' : ''}">Test yourself</button></div>
    <div class="mz-lab">Formula</div><div class="chips">${MF.map(f => `<button type="button" class="chip${st.f === f.id ? ' on' : ''}" data-k="f" data-v="${f.id}">${esc(f.n)}</button>`).join('')}</div>
    <p class="small muted" style="margin:6px 0 10px">${esc(MF.find(f => f.id === st.f).d)} · ${MF.find(f => f.id === st.f).lv}</p>
    <div class="seg small-seg">${[['+', 'Positive +'], ['-', 'Negative −'], ['?', 'Question ?']].map(x => `<button type="button" data-k="ty" data-v="${x[0]}" class="${st.ty === x[0] ? 'on' : ''}" ${x[0] === '?' && st.f === 'modal' && MM[st.a].k === 'might' ? 'disabled' : ''}>${x[1]}</button>`).join('')}</div>
    ${st.ty === '?' && !test ? `<div class="mz-lab">Question word</div><div class="chips">${[{ k: '', en: 'None', tr: 'evet / hayır' }].concat(MWH).map(w => `<button type="button" class="chip${st.wh === w.k ? ' on' : ''}" data-k="wh" data-v="${w.k}" ${w.k === 'when' && st.f === 'pp' ? 'disabled' : ''}>${esc(w.en)}</button>`).join('')}</div>` : ''}
    <label class="mz-con"><input type="checkbox" data-mz="con" ${st.con ? 'checked' : ''}> Use short forms (I’m, don’t…)</label></section>`;
  let out;
  if (!test) {
    const sa = shortAns(st);
    out = `<section class="card mout"><div class="msent">${tkHTML(enB(st))}<span class="tk">${end}</span></div>
      <div class="mtr"><span class="lang-tag">TR</span> ${esc(trB(st))}</div>
      <div class="mform">${mzFormula(st)}</div>
      ${sa ? `<div class="small"><b>Short answers:</b> ${sa.map(x => esc(x)).join(' · ')}</div>` : ''}
      <div class="learn-btns"><button type="button" class="btn primary" data-mz="say">${icon('play', 16)} Listen</button><button type="button" class="btn" data-mz="rand">Random</button><button type="button" class="btn" data-mz="save">☆ Save</button></div>
      <ul class="mnotes">${mzNotes(st).map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
  } else {
    const tg = st.tg, ok = st.checked && trB(st) === trB(tg);
    out = `<section class="card mout"><div class="small muted">Build this sentence in English (${esc(MF.find(f => f.id === st.f).n)}):</div>
      <div class="mtarget">${esc(trB(tg))}</div>
      <div class="small muted" style="margin-top:8px">Your sentence:</div><div class="msent">${tkHTML(enB(st))}<span class="tk">${end}</span></div>
      ${st.hint ? `<div class="mform">${mzFormula(tg)}</div>` : ''}
      ${st.checked ? `<div class="game-msg ${ok ? 'yes' : 'no'}">${ok ? '✓ Correct! <b>' + esc(enS(st)) + '</b>' : '✗ Not yet.'}${!ok && st.ans ? ' Answer: <b>' + esc(enS(tg)) + '</b>' : ''}</div>` : ''}
      <div class="learn-btns"><button type="button" class="btn primary" data-mz="check">Check</button><button type="button" class="btn" data-mz="hint">Hint</button><button type="button" class="btn" data-mz="ans">Show answer</button><button type="button" class="btn" data-mz="new">New ›</button></div>
      <div class="small muted">Score ${st.ok}/${st.tot}</div></section>`;
  }
  const dT = W && W.drop === 't', dP = W && W.drop === 'p';
  const col = (n, cls, title, inner) => `<div class="mcol"><div class="mhd k-${cls}"><span>${n}</span>${title}</div><div class="mlist">${inner}</div></div>`;
  const mach = `<div class="mgrid">
    ${col(1, 'subj', 'Who?', MS.map((x, i) => mzChip('s', i, x.en, x.tr, st.s === i)).join(''))}
    ${col(2, 'aux', 'Helper', st.f === 'modal' ? MM.map((x, i) => mzChip('a', i, x.k, x.tr, st.a === i, st.ty === '?' && x.k === 'might')).join('') : `<div class="mauto"><b>${esc(mzAuto(st))}</b><small>Changes with tense and subject</small></div>`)}
    ${col(3, 'verb', 'Verb', MV.map((x, i) => mzChip('v', i, x.en[0], (x.tr.pre || '') + TF(x.tr).inf, st.v === i)).join(''))}
    ${col(4, 'obj', 'What?', V.o.map((x, i) => mzChip('o', i, x[0], x[1], st.o === i)).join(''))}
    ${col(5, 'time', 'When?', MT[st.f].map((x, i) => mzChip('t', i, x.none ? '—' : x.en, x.none ? '' : x.tr, st.t === i, dT || !tOk(st, i))).join(''))}
    ${col(6, 'place', 'Where?', MP.map((x, i) => mzChip('p', i, x.none ? '—' : x.en, x.none ? '' : x.tr, st.p === i, dP)).join(''))}</div>`;
  const rows = MF.map(f => { const s2 = mzFix(Object.assign({}, st, { f: f.id, t: 0, wh: '', a: f.id === 'modal' ? st.a : 0 })); return `<tr class="${f.id === st.f ? 'cur' : ''}"><td><b>${esc(f.n)}</b></td><td>${sayBtn(enS(s2))} ${esc(enS(s2))}</td><td class="muted">${esc(trB(s2))}</td></tr>`; }).join('');
  const tbl = `<section class="card"><h3 class="learn-h" style="margin-top:0">The same sentence in 8 formulas</h3><div class="irr-wrap"><table class="mtbl"><tbody>${rows}</tbody></table></div></section>`;
  const favP = `<section class="card"><h3 class="learn-h" style="margin-top:0">Saved sentences (${fav.length})</h3>${fav.length ? fav.map((x, i) => `<div class="mfav">${sayBtn(x.en)}<span><b>${esc(x.en)}</b><br><span class="muted small">${esc(x.tr)}</span></span><button type="button" class="x" data-mz="del" data-v="${i}" aria-label="Remove">×</button></div>`).join('') : '<p class="small muted">Tap ☆ Save to keep sentences you like.</p>'}</section>`;
  return ctrl + out + mach + tbl + favP;
}

function machinePage(view, f) {
  document.title = 'Sentence machine — Lügat';
  if (f && MF.some(x => x.id === f)) { MZ.f = f; MZ.ty = '+'; MZ.mode = 'free'; mzFix(MZ); }
  view.innerHTML = `${BACK('#/gramer', 'Grammar')}<p class="small muted" style="margin:0 4px 12px">Pick one part from each column. The helper verb and verb form change by themselves, and you see the Turkish, the formula and the rule.</p><div id="mz"></div>`;
  const box = view.querySelector('#mz');
  const draw = () => { const y = window.scrollY; box.innerHTML = mzBody(); wireCommon(box); window.scrollTo(0, y); };
  box.onclick = (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const k = b.dataset.k, a = b.dataset.mz, v = b.dataset.v;
    if (k) {
      MZ[k] = ['s', 'a', 'v', 'o', 't', 'p'].includes(k) ? +v : v; if (k === 'v') MZ.o = 0;
      mzFix(MZ); if (MZ.mode === 'test' && k === 'f') mzNew(); else if (MZ.mode === 'test') MZ.checked = false;
      return draw();
    }
    if (a === 'mode') { MZ.mode = v; if (v === 'test') mzNew(); }
    else if (a === 'say') { say(enS(MZ), 'en-GB', { rate: 0.9 }); return; }
    else if (a === 'rand') mzRandom(MZ, true);
    else if (a === 'save') { const en = enS(MZ); gsSet(s => { s.fav = s.fav || []; if (!s.fav.some(x => x.en === en)) s.fav.unshift({ en, tr: trB(MZ) }); s.fav = s.fav.slice(0, 200); }); }
    else if (a === 'del') gsSet(s => s.fav.splice(+v, 1));
    else if (a === 'check') { MZ.checked = true; MZ.tot++; const ok = trB(MZ) === trB(MZ.tg); if (ok) { MZ.ok++; gsSet(s => s.mzok = (s.mzok || 0) + 1); } award(ok, 4); }
    else if (a === 'hint') MZ.hint = true;
    else if (a === 'ans') { MZ.checked = true; MZ.ans = true; }
    else if (a === 'new') mzNew();
    else return;
    draw();
  };
  box.onchange = (e) => { if (e.target.dataset.mz === 'con') { MZ.con = e.target.checked; draw(); } };
  draw();
}
