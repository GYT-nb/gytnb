const LOCAL = new Set(["8N","3Q","4m","4s","8C","8O","8T","91","95","9b","9x","9z","fx","gd","h5","i6","iU","iW","jZ","lU","lm","mt","nV","nw","o0"]);
const NATIONS={1:'德国',2:'英国',3:'日本',4:'苏联',5:'美国',6:'法国',7:'意大利',8:'波兰',9:'芬兰',10:'澳新',11:'中立'};
const FLAGS={1:'🇩🇪',2:'🇬🇧',3:'🇯🇵',4:'🇷🇺',5:'🇺🇸',6:'🇫🇷',7:'🇮🇹',8:'🇵🇱',9:'🇫🇮',10:'🇦🇺',11:'⚪'};
const HQNAME={1:'第三帝国',2:'不列颠',3:'帝国皇军',4:'苏维埃',5:'合众国',6:'法兰西',7:'罗马军团',8:'波兰',9:'芬兰',10:'澳新军团',11:'中立'};
const RARITY=['#b9b9b9','#5b9bd5','#b06ad4','#e8c24c'];
const RTYPE=['','标准','限定','特殊','精英'];
const UT={inf:'步兵',tank:'坦克',art:'炮兵',fighter:'战斗机',bomber:'轰炸机',order:'指令',counter:'反制'};
const UICON={inf:'🪖',tank:'🛡️',art:'💣',fighter:'✈️',bomber:'💣',order:'📜',counter:'🚫'};
const KABIL={blitz:'闪击',guard:'守护',smokescreen:'烟幕',fury:'奋战',ambush:'伏击',shock:'冲击',heavyArmor1:'重甲1',heavyArmor2:'重甲2',heavyArmor3:'重甲3',bond:'羁绊',alpine:'山地',covert:'隐蔽',mobilize:'动员',salvage:'收缴',intel1:'情报',intel2:'情报',intel3:'情报',pincer:'钳击'};
const NEUTRAL_IMPS=['Fv','Fw','Fx']; // 官方动员三选一：中立卫兵(1/4守护)、中立部队(2/3闪击)、中立营(4/4)
const GROUND=new Set(['inf','tank','art']);
const AIR=new Set(['fighter','bomber']);
const isGround=u=>GROUND.has(u.t);
const isAir=u=>AIR.has(u.t);
const isArt=u=>u.t==='art';
// 远程单位：炮兵/空军可从支援线攻击敌方支援线单位（炮兵不能直击总部，须上前线；空军可直击总部）
function imgSrc(c){return LOCAL.has(c.i)?('cards/'+c.i+'.avif'):('https://images.weserv.nl/?url=www.kards.com/images/card/v54/zh-Hans/'+c.g+'.avif&w=220')}
function imgErr(img,c){if(!img._try){img._try=1;img.src='https://kards.info/card-images/v48/en-EN/'+c.g+'.avif';return}if(img._try===1){img._try=2;img.src='data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg"/>';img.style.opacity=0}}
function esc(s){return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
const $=s=>document.querySelector(s);
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const sideKey=u=>u.owner; // 'player'/'enemy'
const sideOf=w=>w==='player'?G.P:G.E;
const other=w=>w==='player'?'enemy':'player';
function log(msg){const el=$('#log');if(!el)return;const cur=el.innerHTML.split('<br>').filter(Boolean);cur.unshift('› '+msg);el.innerHTML=cur.slice(0,7).join('<br>')}
function toast(msg,ms=2400){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),ms)}

/* ============ 音效 ============ */
let actx=null;
function sfx(type){try{actx=actx||new (window.AudioContext||window.webkitAudioContext)();if(actx.state==='suspended')actx.resume();const o=actx.createOscillator(),g=actx.createGain();o.connect(g);g.connect(actx.destination);const now=actx.currentTime;const map={click:[520,.05,'triangle',.06],play:[330,.13,'sine',.10],attack:[140,.18,'sawtooth',.11],hit:[70,.28,'square',.10],draw:[760,.06,'sine',.05],win:[720,.6,'sine',.12],lose:[180,.7,'sine',.12],turn:[420,.18,'triangle',.07],error:[110,.22,'square',.07],repair:[880,.3,'sine',.09],suppress:[90,.35,'square',.10],move:[300,.1,'triangle',.07]};const [f,d,w,v]=map[type]||map.click;o.type=w;o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(Math.max(40,f*.45),now+d);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.0001,now+d+.01);o.start(now);o.stop(now+d+.02)}catch(e){}}

/* ============ 卡牌实例 ============ */
let UID=1;
function makeCard(imp){
  const d=BYIMP[imp]||{i:imp,n:'未知 '+imp,c:1,a:1,d:2,t:'inf',o:1,f:1,r:1,e:'',b:[],g:imp};
  const op=(d.o==null?1:d.o);
  const fresh={a:d.a||0,d:d.d||0,c:d.c||0,b:[...(d.b||[])],o:op};
  return {...d,o:op,uid:UID++,
    curA:fresh.a,curD:fresh.d,buffA:0,buffD:0,tired:true,
    fresh,suppressed:false,pinned:0,mobActive:fresh.b.includes('mobilize'),
    shockPending:fresh.b.includes('shock'),ambushUsed:false,furyAttacks:0,
    immune:false,veteran:false,opCost:op,owner:null,zone:null,costMod:0,opMod:0,
    moved:false,attacks:0,deployTired:true,
    covert:false,revealed:false,countdown:null,activated:false,pincerMate:null,pincerBuff:0,noRetreat:false,immune:false
  };
}
// 有效部署费/行动费（含减费修正，下限0）
function effCost(c){return Math.max(0,(c.c||0)+(c.costMod||0))}
function effOp(c){return Math.max(0,(c.o==null?1:c.o)+(c.opMod||0))}
function autoDeck(main,ally){
  let pool=DB.filter(c=>c.x==='Base'&&(c.f===main||c.f===ally)&&c.t!=='counter'&&c.t!=='order');
  if(pool.length<20)pool=DB.filter(c=>(c.f===main||c.f===ally)&&c.t!=='counter'&&c.t!=='order'&&c.c<=8);
  const counts={};let left=39,guard=0;
  while(left>0&&guard++<30){let added=false;for(const c of pool){if(left<=0)break;const cap=c.r>=3?2:4,cur=counts[c.i]||0;if(cur<cap){counts[c.i]=cur+1;left--;added=true}}if(!added)break}
  return counts;
}

/* ============ 卡组码 编解码 ============ */
function encodeDeck(main,ally,counts){const g=[[],[],[],[]];for(const[id,cnt]of Object.entries(counts))if(cnt>=1&&cnt<=4)g[cnt-1].push(id);return '%%'+main+ally+'|'+g.map(x=>x.join('')).join(';')}
function decodeDeck(code){
  if(typeof code!=='string')return null;const s=code.trim().replace(/\s+/g,'');const m=s.match(/^%%(\d)(\d)\|(.*)$/);if(!m)return null;
  const main=+m[1],ally=+m[2];if(!NATIONS[main]||!NATIONS[ally])return null;
  const segs=m[3].split(';');const counts={};let ok=true;
  segs.forEach((seg,i)=>{const cnt=i+1;for(let p=0;p<seg.length;p+=2){const id=seg.slice(p,p+2);if(id.length!==2){ok=false;return}counts[id]=(counts[id]||0)+cnt}});
  if(!ok)return null;const total=Object.values(counts).reduce((a,b)=>a+b,0);return {main,ally,counts,total};
}

/* ============ 全局战斗状态 ============ */
let G=null;

/* ============ 关键词查询 ============ */
function hasAb(c,k){if(!c||c.suppressed)return false;return (c.b||[]).includes(k)}
function rawAb(c,k){return !!c&&(c.b||[]).includes(k)}
function armor(c){return hasAb(c,'heavyArmor3')?3:hasAb(c,'heavyArmor2')?2:hasAb(c,'heavyArmor1')?1:0}

/* ============ 每回合行动次数（KARDS 官方规则） ============
   步兵/炮兵/战斗机/轰炸机：每回合仅 1 次行动（移动或攻击二选一）
   坦克：每回合可移动 1 次 + 攻击 1 次（各付一次行动费）
   奋战：每回合可攻击 2 次；闪击：部署当回合即可行动 */
function maxAttacks(u){return hasAb(u,'fury')?2:1}
function canMove(u){
  if(!u||u.pinned||u.suppressed||u.deployTired)return false;
  if(u.moved)return false;
  if(u.t!=='tank'&&u.attacks>0)return false;
  return true;
}
function canAttack(u){
  if(!u||u.pinned||u.suppressed||u.deployTired)return false;
  if(u.attacks>=maxAttacks(u))return false;
  if(u.t!=='tank'&&u.moved)return false;
  return true;
}
function syncTired(u){u.tired=!(canMove(u)||canAttack(u));return u.tired}
function dropSmoke(u){if(u.b&&u.b.includes('smokescreen'))u.b=u.b.filter(x=>x!=='smokescreen')}

/* ============ 效果触发时机：部署效果只在部署时结算一次 ============ */
function effectPhase(t){
  t=t||'';
  if(/敌方单位部署时|友方单位召集时|友方单位攻击时|本单位攻击时|友方总部受到伤害时|本单位受到伤害时/.test(t))return 'trigger';
  if(/亡计[：:]|被消灭时|被摧毁时/.test(t))return 'death';
  if(/部署[：:]|部署时|召集时|进场时|加入战场时/.test(t))return 'deploy';
  if(/回合结束时|每回合结束|回合结束/.test(t))return 'turnEnd';
  if(/回合开始时|每回合开始|控制者回合开始时/.test(t))return 'turnStart';
  if(/进军时|移至前线时/.test(t))return 'advance';
  if(/攻击时|造成伤害时|受到伤害时|获得防御力时/.test(t))return 'trigger';
  return 'deploy';
}
/* KARDS 卡面常含多段触发（如"部署：… 亡计：…"），按触发前缀切段后各按其时机结算 */
const TRIG_SPLIT=/(?=敌方单位部署时|友方单位召集时|友方单位攻击时|本单位攻击时|友方回合结束时|控制者回合开始时|友方回合开始时|加入战场时|亡计[：:]|部署[：:]|部署时|召集时|进场时|被消灭时|被摧毁时|回合结束时|每回合结束|回合开始时|每回合开始|进军时|移至前线时)/;
function effectSegments(t){
  t=String(t||'').replace(/\r/g,'');
  const parts=t.split(TRIG_SPLIT).filter(x=>x&&x.trim());
  if(!parts.length)return [{phase:'deploy',text:t}];
  return parts.map(x=>({phase:effectPhase(x),text:x}));
}
function pickEffectText(t,ph){
  const segs=effectSegments(t);
  const hit=segs.filter(s=>s.phase===ph);
  if(hit.length)return hit.map(s=>s.text).join(' ');
  // 无显式触发前缀的整段文本 = 部署/指令的一次性效果
  if(!TRIG_SPLIT.test(t))return (ph==='deploy'||ph==='order')?t:'';
  return '';
}
function firePhase(w,phase){
  if(!G||G.over)return;
  const s=sideOf(w);
  for(const u of allUnits(w))if(u.e)resolveEffect(u.e,s,u,phase);
  cleanupDead();
}
function recomputeFrontOwner(){
  if(!G.front.length){G.frontOwner=null;return}
  const o=[...new Set(G.front.map(u=>u.owner))];
  G.frontOwner=o.length===1?o[0]:null;
}

/* ============ 词条状态机：修复 / 抑制 / 压制 ============ */
function repairUnit(u){
  u.b=[...u.fresh.b];u.curA=u.fresh.a;u.curD=u.fresh.d;
  u.suppressed=false;u.pinned=0;
  u.mobActive=rawAb(u,'mobilize');u.shockPending=rawAb(u,'shock');
  u.buffA=u.buffA||0;u.buffD=u.buffD||0;
  return u;
}
function suppressUnit(u){u.b=[];u.suppressed=true;u.buffA=0;u.buffD=0;u.curA=u.fresh.a;u.curD=u.fresh.d;u.opMod=0;u.opCost=u.fresh.o;u.mobActive=false;u.shockPending=false;u.pinned=0;return u}
function pinUnit(u){u.pinned=2;return u}

/* ============ 站位工具 ============ */
function findUnit(uid){return G.front.find(u=>u.uid===uid)||G.P.support.find(u=>u.uid===uid)||G.E.support.find(u=>u.uid===uid)||null}
function zoneOf(u){if(G.front.includes(u))return 'front';if(G.P.support.includes(u))return 'playerSupport';if(G.E.support.includes(u))return 'enemySupport';return null}
function allUnits(w){const s=sideOf(w);const arr=[...s.support,...G.front.filter(u=>u.owner===w)];return arr}
function foeUnits(w){const o=other(w);return allUnits(o)}

/* ============ 效果文本解析 ============ */
function numOf(text,def){const m=text.match(/(\d+)/);return m?+m[1]:def}
function resolveEffect(text,side,source,phase){
  // 只取当前时机的效果片段结算；部署效果绝不在每回合重放
  const ph=phase||'deploy';
  text=pickEffectText(text,ph);
  if(!text)return false;
  return resolveRaw(text,side,source);
}
function resolveRaw(text,side,source,ctx){
  const w=side===G.P?'player':'enemy';
  const focus=ctx&&ctx.unit?findUnit(ctx.unit.uid):null;
  const ctxPick=(pool)=>focus?[focus]:chosenUnits(pool);
  const me=side,opp=w==='player'?G.E:G.P;
  let acted=false;const has=(...k)=>k.some(x=>text.includes(x));
  const myUnits=()=>[...me.support,...G.front.filter(u=>u.owner===w)];
  const enemyUnits=()=>[...opp.support,...G.front.filter(u=>u.owner!==w&&u.owner!==null)];
  // 抑制
  if(has('抑制')){const all=has('抑制所有敌方','抑制敌方所有');const t=all?enemyUnits():ctxPick(enemyUnits());t.forEach(u=>suppressUnit(u));if(t.length){acted=true;log('抑制 '+t.length+' 个敌方单位');sfx('suppress')}}
  // 压制
  if(has('压制')){const all=has('压制所有敌方','压制敌方所有','压制所有');const t=all?enemyUnits():ctxPick(enemyUnits());t.forEach(u=>pinUnit(u));if(t.length){acted=true;log('压制 '+t.length+' 个单位')}}
  // 修复
  if(has('完全修复','修复')){const all=has('完全修复所有','修复所有','所有友方','友方支援阵线所有');const t=all?myUnits():ctxPick(myUnits());t.forEach(u=>repairUnit(u));if(t.length){acted=true;log('完全修复 '+t.length+' 个友方单位');sfx('repair')}}
  // 总部防御
  const hqM=text.match(/(?:使)?友方总部(?:获得|\+)\s*(\d+)|总部(?:获得|恢复)\s*(\d+)\s*点?防/);
  if(hqM){const v=+(hqM[1]||hqM[2]);me.hq+=v;acted=true;log('总部 +'+v+' 防御')}
  // 消灭
  if(has('消灭')){const all=has('消灭所有','消灭所有其他');const t=all?enemyUnits():ctxPick(enemyUnits());t.forEach(u=>{u.curD=0;triggerLastWords(u,w);if(u.owner!==w)salvageCopy(u,w)});if(t.length){acted=true;log('消灭 '+t.length+' 个敌方单位')}}
  // 伤害
  const dmgM=text.match(/(?:总部|目标|敌方单位|单位)?造成\s*(\d+)\s*点?伤害/)||text.match(/(\d+)\s*点?伤害/);
  if(dmgM){const dmg=Math.min(20,+dmgM[1]||1);const eu=enemyUnits();if(focus&&eu.includes(focus)){const ts=ctxPick(eu);ts.forEach(t=>{applyDamage(t,dmg);log('对 '+t.n+' 造成 '+dmg+' 伤害')});acted=true}
  else if(has('总部')||!has('单位')){if(!opp.hqImmune){opp.hq-=dmg;acted=true;log('总部 -'+dmg);hitFX(w==='player'?'#enemyHQ':'#playerHQ')}}else if(enemyUnits().length){const ts=ctxPick(enemyUnits());ts.forEach(t=>{applyDamage(t,dmg);acted=true;log('对 '+t.n+' 造成 '+dmg+' 伤害');if(t.curD<=0&&t.owner!==w)salvageCopy(t,w)});acted=true}}
  // 抽牌
  const drawM=text.match(/抽\s*(\d+)\s*张/);if(drawM){const n=Math.min(3,+drawM[1]||1);for(let i=0;i<n;i++)drawOne(me);acted=true;log('抽 '+n+' 张')}
  // 加攻防
  const buffA=text.match(/\+(\d+)\s*攻/),buffD=text.match(/\+(\d+)\s*防/);
  if(buffA||buffD){const t=(has('所有友方','友方所有')?myUnits():(source&&zoneOf(source)?[source]:ctxPick(has('敌方')?enemyUnits():myUnits())));t.forEach(u=>{if(buffA)u.buffA+=+buffA[1];if(buffD)u.buffD+=+buffD[1]});acted=true;log('单位获得加成')}
  // ===== 指挥点槽（跳费，上限24） =====
  const slotGain=text.match(/(?:双方|友方)?(?:额外)?获得\s*(\d+)\s*个指挥点槽/);
  if(slotGain){
    const nv=Math.min(12,+slotGain[1]);const both=/双方(?:额外)?获得/.test(text);
    const tg=both?[G.P,G.E]:[me];
    tg.forEach(x=>{const b=x.kmax;x.kmax=Math.min(24,x.kmax+nv);x.kredit=Math.min(24,x.kredit+(x.kmax-b))});
    acted=true;log((both?'双方':(w==='player'?'我方':'敌方'))+'额外获得 '+nv+' 个指挥点槽（'+me.kmax+'/24）');
  }
  const slotLose=text.match(/(?:双方|友方|敌方)?失去\s*(\d+)\s*个指挥点槽/);
  if(slotLose){
    const nv=+slotLose[1];const both=/双方失去/.test(text);
    const tg=both?[G.P,G.E]:(/敌方失去/.test(text)?[opp]:[me]);
    tg.forEach(x=>{x.kmax=Math.max(0,x.kmax-nv);x.kredit=Math.min(x.kredit,x.kmax)});
    acted=true;log('失去 '+nv+' 个指挥点槽');
  }
  if(/使友方指挥点槽数与敌方相等/.test(text)){
    me.kmax=Math.min(24,Math.max(me.kmax,opp.kmax));me.kredit=Math.min(me.kmax,Math.max(me.kredit,opp.kredit));
    acted=true;log('指挥点槽与敌方持平 ('+me.kmax+')');
  }
  // 获得 N 个指挥点（当前点数，不是槽）
  const kGain=text.match(/获得\s*(\d+)\s*个指挥点(?!槽)/);
  if(kGain){me.kredit=Math.min(24,me.kredit+(+kGain[1]));acted=true;log('获得 '+kGain[1]+' 个指挥点')}
  // ===== 减费 =====
  const opRed=text.match(/-\s*(\d+)\s*行动花费/);
  const costRed=text.match(/-\s*(\d+)\s*花费/);
  // 花费为 0
  const zeroCost=/花费(?:变)?为\s*0/.test(text);
  // 作用范围判定
  const inHandAndDeck=/手中和卡组|手牌和卡组|卡组和手中/.test(text);
  const inHand=/手牌|手中/.test(text);
  const auraUnit=/所有友方[^，。]*单位(?:具有|获得)/.test(text);
  let costTargets=[],opTargets=[];
  if(inHandAndDeck){costTargets=[...me.hand,...me.deck];opTargets=[...me.hand,...me.deck]}
  else if(inHand){costTargets=[...me.hand];opTargets=[...me.hand]}
  else if(auraUnit){opTargets=myUnits();me.opAura=(me.opAura||0)-(opRed?+opRed[1]:0)}
  else if(source&&zoneOf(source)){costTargets=[source];opTargets=[source]}
  else if(/本单位|自身/.test(text)&&source){costTargets=[source];opTargets=[source]}
  else {costTargets=[source&&me.hand.includes(source)?source:me.hand[0]].filter(Boolean);opTargets=myUnits().slice(0,1)}
  // 限定兵种/条件
  const onlyOrder=/手牌中的指令|手中的指令|指令获得/.test(text);
  const onlyUnit=/单位/.test(text)&&!/指令/.test(text);
  const applyTo=(arr,fv,field)=>arr.forEach(c=>{
    if(onlyOrder&&c.t!=='order')return;
    if(fv>0)c[field]-=fv;
    if(zeroCost&&field==='costMod')c.costMod=-effCost(c);
  });
  if(costRed){applyTo(costTargets,+costRed[1],'costMod');acted=true;log('部署费 -'+costRed[1]+'（'+costTargets.length+' 张）')}
  if(opRed){applyTo(opTargets,+opRed[1],'opMod');acted=true;log('行动费 -'+opRed[1]+'（'+opTargets.length+' 张）')}
  if(zeroCost&&!costRed){applyTo(costTargets,0,'costMod');acted=true;log('花费变为 0')}
  // ===== 从卡组顶 N 张选 1 张抽取 =====
  const pickTop=text.match(/从卡组顶(?:的)?\s*(\d+)\s*张(?:牌|单位)?中选/);
  if(pickTop){
    const n=Math.min(5,+pickTop[1]);const toBottom=/置于卡组底/.test(text);
    pickFromDeckTop(w,n,null,toBottom,null);
    acted=true;
  }
  // ===== 抽取卡组顶符合条件的牌 =====
  const drawTopCond=/抽取卡组顶|抽\s*1\s*张卡组顶/.test(text);
  if(drawTopCond&&!pickTop){pickFromDeckTop(w,1,null,false,null);acted=true}
  // ===== 将指定名称卡牌加入手牌 =====
  const addNamed=text.match(/将\s*1\s*张[“\"']([^”\"']+)[”\"']加入(?:手牌|手中)/);
  if(addNamed){
    const f=DB.find(c=>c.n===addNamed[1]);
    if(f){if(me.hand.length<9){me.hand.push(makeCard(f.i));log('将 '+f.n+' 加入手牌')}else me.discard.push(makeCard(f.i));acted=true}
  }

  // ===== 召集 / 加入战场（衍生单位） =====
  const summonM=text.match(/召集\s*(\d+)\s*[个张]?[“\"']?([^”\"'，,。；;\s]*)[”\"']?/);
  if(summonM){
    const n=Math.min(3,+summonM[1]||1);const name=summonM[2];
    const other=/敌方召集/.test(text)?other(w):w;
    for(let i=0;i<n;i++)summonUnit(name,other,'support');
    acted=true;
  }
  const placeM=text.match(/将\s*(\d+)\s*[个张][“\"']([^”\"']+)[”\"'](?:加入|置入|召集至)\s*(支援阵线|前线|战场|手中|手牌)?/);
  if(placeM&&!/加入手(?:中|牌)/.test(placeM[0])){
    const n=Math.min(3,+placeM[1]||1);const z=placeM[3]==='前线'?'front':'support';
    const tw=/敌方/.test(text)?other(w):w;
    for(let i=0;i<n;i++)summonUnit(placeM[2],tw,z);
    acted=true;
  }
  // ===== 开发（从特定卡池3选1） =====
  if(/开发\s*1\s*张|开发：/.test(text)){developCard(w,text);acted=true}
  // ===== 撤退 =====
  if(/撤退/.test(text)&&!/无法撤退/.test(text)){
    const all=/所有|前线所有/.test(text);
    let pool=/敌方/.test(text)?enemyUnits():myUnits();
    if(/前线/.test(text))pool=pool.filter(u=>zoneOf(u)==='front');
    const t=all?pool:ctxPick(pool);
    t.slice().forEach(u=>retreatUnit(u));acted=true;
  }
  // ===== 改变控制权 =====
  if(/改变.{0,6}控制权|获得.{0,8}控制权|控制\s*1\s*个敌方单位|夺取/.test(text)){
    const t=ctxPick(enemyUnits());t.forEach(u=>controlUnit(u,w));acted=true;
  }
  // ===== 使两单位战斗 =====
  if(/使其?与\s*1?\s*个?(?:敌方)?单位战斗|与.{0,10}战斗|使其成为攻击目标/.test(text)){
    const a=source&&zoneOf(source)?source:null;
    const b=ctxPick(enemyUnits())[0]||myUnits()[0];
    if(a&&b&&a!==b)forceBattle(a,b);
    acted=true;
  }
  // ===== 隐蔽：揭示 / 获得隐蔽 =====
  if(/揭示/.test(text)&&/隐蔽/.test(text)){
    [...G.P.support,...G.E.support,...G.front].forEach(u=>{if(isHidden(u))revealCovert(u)});acted=true;
  }
  if(/获得隐蔽|成为隐蔽|具有隐蔽/.test(text)){
    ctxPick(myUnits()).forEach(u=>{if(!u.suppressed){u.covert=true;u.revealed=false;log(u.n+' 获得隐蔽')}});acted=true;
  }
  // ===== 情报 =====
  const intelM=text.match(/(?:情报|触发)\s*(\d+)|情报\s*(\d+)/);
  if(/情报/.test(text)&&(/具有情报|获得情报|触发/.test(text)||intelM)){
    grantIntel(w,intelM?(+(intelM[1]||intelM[2])||1):1);acted=true;
  }
  // ===== 倒计时 =====
  const cdM=text.match(/倒计时\s*(\d+)/);
  if(cdM){ctxPick(myUnits()).forEach(u=>{u.countdown=+cdM[1];log(u.n+'：倒计时 '+cdM[1])});acted=true}
  // ===== 延迟指令（下回合生效） =====
  if(!(ctx&&ctx.delayedFired)&&/下回合|下个回合|延迟/.test(text)&&/获得|造成|指挥点|抽/.test(text)){
    queueDelayed(w,text,source);acted=true;
  }
  // ===== 免疫 =====
  if(/获得免疫|具有免疫|使其免疫|免疫/.test(text)){
    if(/总部/.test(text)){if(/敌方/.test(text))opp.hqImmune=true;else me.hqImmune=true}
    else ctxPick(myUnits()).forEach(u=>{u.immune=true;log(u.n+' 获得免疫')});
    acted=true;
  }
  // ===== 失去剩余指挥点 / 敌方随机弃牌 / 返回手牌 / 返回卡组顶 =====
  if(/失去剩余指挥点|失去所有指挥点/.test(text)){if(/敌方/.test(text))opp.kredit=0;else me.kredit=0;acted=true;log('失去剩余指挥点')}
  if(/随机弃\s*(\d+)/.test(text)){const n=Math.min(3,+text.match(/随机弃\s*(\d+)/)[1]||1);const tg=/敌方/.test(text)?opp:me;for(let i=0;i<n&&tg.hand.length;i++)tg.discard.push(tg.hand.splice(Math.floor(Math.random()*tg.hand.length),1)[0]);acted=true;log('随机弃 '+n+' 张牌')}
  if(/返回手牌|回到手(?:中|牌)/.test(text)){const t=ctxPick(enemyUnits());t.slice().forEach(u=>retreatUnit(u));acted=true}
  if(/返回卡组顶|置(?:于|回)卡组顶/.test(text)){const t=ctxPick(enemyUnits());t.forEach(u=>{const s2=sideOf(u.owner);const z=zoneOf(u);if(z==='front')G.front=G.front.filter(x=>x!==u);else s2.support=s2.support.filter(x=>x!==u);u.owner=null;u.zone=null;s2.deck.push(u);log(u.n+' 返回卡组顶')});recomputeFrontOwner();clearPincer();acted=true}
  // ===== 使单位获得附加能力 / 属性 =====
  if(/获得[：:“\"']/.test(text)){
    const body=(text.match(/获得[：:“\"']([^”\"'。]+)[”\"']?/)||[])[1]||'';
    const t=ctxPick(/敌方/.test(text)?enemyUnits():myUnits());
    t.forEach(u=>{
      if(/闪击/.test(body))u.b.push('blitz');
      if(/守护/.test(body))u.b.push('guard');
      if(/冲击/.test(body)){u.b.push('shock');u.shockPending=true}
      if(/烟幕/.test(body))u.b.push('smokescreen');
      if(/奋战/.test(body))u.b.push('fury');
      if(/动员/.test(body)){u.b.push('mobilize');u.mobActive=true}
      if(/收缴/.test(body))u.b.push('salvage');
      if(/隐蔽/.test(body)){u.covert=true;u.revealed=false}
      if(/无法攻击或移动|无法撤退或被抑制/.test(body)){u.deployTired=true;u.noRetreat=true}
      const plus=body.match(/\+(\d+)\+(\d+)|\+(\d+)\s*攻击力和?\s*(\d+)?\s*防御力/);
      if(plus){u.buffA+=(+(plus[1]||plus[3])||0);u.buffD+=(+(plus[2]||plus[4])||0)}
      const atkOnly=body.match(/\+(\d+)\s*攻击力|-(\d+)\s*攻击力/);
      if(atkOnly)u.buffA+=(atkOnly[1]?+atkOnly[1]:-(+atkOnly[2]));
      const defOnly=body.match(/\+(\d+)\s*防御力|-(\d+)\s*防御力/);
      if(defOnly)u.buffD+=(defOnly[1]?+defOnly[1]:-(+defOnly[2]));
      if(/压制/.test(body))pinUnit(u);
      if(/抑制/.test(body))suppressUnit(u);
    });
    acted=true;
  }
  return acted;
}
function triggerLastWords(u,w){const t=u.e||'';if(!/亡计[：:]|被消灭时|被摧毁时/.test(t))return;log(u.n+'：亡计触发');resolveEffect(t,w==='player'?G.P:G.E,u,'death')}
/* ===== 选牌浮层：从卡组顶 N 张选 1（KARDS「战利品/扩大优势/三号坦克H」） ===== */
let pickCb=null;
function openPick(title,cards,cb,hint){
  pickCb=cb;
  $('#pickTitle').textContent=title;$('#pickHint').textContent=hint||'点击卡牌选择';
  const row=$('#pickRow');row.innerHTML=cards.map(c=>cardHTML(c,true)).join('');
  $('#pickChoice').innerHTML='';
  $('#pickOverlay').classList.remove('hidden');
  row.querySelectorAll('.card').forEach((node,i)=>{node.onclick=()=>{closePick();sfx('click');if(cb)cb(cards[i])}});
}
function openChoice(title,options,cb){
  pickCb=cb;$('#pickTitle').textContent=title;$('#pickHint').textContent='选择一项';
  $('#pickRow').innerHTML='';
  const box=$('#pickChoice');box.innerHTML=options.map((o,i)=>`<button data-i="${i}">${esc(o)}</button>`).join('');
  $('#pickOverlay').classList.remove('hidden');
  box.querySelectorAll('button').forEach(b=>{b.onclick=()=>{closePick();sfx('click');if(cb)cb(+b.dataset.i)}});
}
function closePick(){$('#pickOverlay').classList.add('hidden');pickCb=null}
function pickFromDeckTop(w,n,filterFn,toBottom,onDone){
  const s=sideOf(w);const drawn=[];
  for(let i=0;i<n&&s.deck.length;i++)drawn.push(s.deck.pop());
  const cands=filterFn?drawn.filter(filterFn):drawn;
  const rest=drawn.filter(c=>!cands.includes(c));
  rest.forEach(c=>toBottom?s.deck.unshift(c):s.deck.push(c));
  if(!cands.length){log('卡组顶无符合条件的牌');cands.length===0&&rest.length===0&&render();if(onDone)onDone(null);return}
  const settle=(chosen)=>{
    cands.filter(c=>c!==chosen).forEach(c=>toBottom?s.deck.unshift(c):s.deck.push(c));
    if(s.hand.length<9)s.hand.push(chosen);else s.discard.push(chosen);
    log('选择 '+chosen.n+' 加入手牌');sfx('draw');render();if(onDone)onDone(chosen);
  };
  if(w!=='player'){settle(cands[0]);return} // AI 自动选第一张
  openPick('从卡组顶 '+n+' 张中选择 1 张抽取',cands,settle,'点击卡牌加入手牌，其余'+(toBottom?'置于卡组底':'洗回卡组'));
  render();
}
function hasAny(t,...keys){return keys.some(k=>t.includes(k))}

/* 老兵复活：仅当卡面明确写着被消灭/亡计后升为老兵 */
function becomesVeteran(u){return /(?:亡计|被消灭时|被摧毁时)[^。]{0,30}升为老兵|升为老兵[^。]{0,14}(?:回到|加入|置入)/.test(u.e||'')}
/* ============ 伤害/抽牌/清理 ============ */
function drawOne(s){
  if(s.deck.length===0){s.fatigue=(s.fatigue||0)+1;s.hq-=s.fatigue;log('牌库耗尽，总部受 '+s.fatigue+' 点士气伤害');return}
  if(s.hand.length>=9){s.discard.push(s.deck.pop());return}
  s.hand.push(s.deck.pop());
}
function moveToGrave(u,w){
  triggerLastWords(u,w);
  // 收缴：己方消灭敌方单位时获得弱化复制
  const killer=w==='player'?G.P:G.E;
  const foe=w==='player'?G.E:G.P;
  if(foe.line&&foe.line.some){} // noop
  // 收缴在attack处处理（需要击杀者信息）
}
function cleanupDead(){
  for(const w of ['player','enemy']){
    const s=sideOf(w);
    const alive=[];
    for(const u of s.support){
      if(u.curD<=0){sfx('hit');if(becomesVeteran(u)&&!u.veteran){repairUnit(u);u.curA+=1;u.curD+=1;u.veteran=true;alive.push(u);log(u.n+' 升级为老兵');continue}triggerLastWords(u,w);fireEvent(w,'unitDeath',{unit:u})}
      else alive.push(u);
    }
    s.support=alive;
  }
  const fa=[];
  for(const u of G.front){
    const w=u.owner;
    if(u.curD<=0){sfx('hit');if(becomesVeteran(u)&&!u.veteran){repairUnit(u);u.curA+=1;u.curD+=1;u.veteran=true;fa.push(u);log(u.n+' 升级为老兵');continue}triggerLastWords(u,w);fireEvent(w,'unitDeath',{unit:u})}
    else fa.push(u);
  }
  G.front=fa;
  recomputeFrontOwner();clearPincer();
}
function dmgHQ(side,dmg,sel){const victim=side===G.P?'player':'enemy';const hc=fireEvent(other(victim),'hqDamage',{dmg});if(hc&&hc.cancelled)return;if(side.hqImmune){toast('🛡 总部处于免疫状态');sfx('error');return}side.hq-=dmg;const el=$(sel);if(el){hitFX(el);boom(el,'💥');const p=centerOf(el);floatNum(p.x,p.y,'-'+dmg,'#ff5b4a')}sfx('hit')}
function hitUnit(el,dmg,color){if(el){boom(el,'💥');const p=centerOf(el);floatNum(p.x,p.y,'-'+dmg,color)}}
function applyDamage(u,dmg){if(immuneUnit(u)){log(u.n+'：免疫，不受伤害');toast('🛡 免疫');return}u.curD-=dmg;/* 新版动员：受伤不失去动员 */}

/* ============ 攻击合法性 ============ */
// 目标是否在敌方支援线（含总部）
function targetInEnemySupport(t,w){return sideOf(other(w)).support.includes(t)}
// 单位w能否攻击目标类型
function canAttackKind(a,kind){
  if(!canAttack(a)||a.owner!=='player'||G.turn!=='player'||G.busy||G.over)return false;
  const inFront=zoneOf(a)==='front';
  if(kind==='hq'){
    if(isAir(a))return true;              // 空军直击总部
    if(isArt(a))return inFront;           // 炮兵须在前线才能打总部
    return inFront&&G.frontOwner==='player'; // 步兵/坦克：须在我方控制的前线
  }
  return true;
}
// 能否攻击某个敌方单位
function canAttackUnit(a,t){
  if(!canAttack(a))return false;
  if(t.owner===a.owner)return false;
  if(hasAb(t,'smokescreen'))return false; // 烟幕无法被单位攻击
  if(isHidden(t,a.owner))return false;       // 隐蔽单位无法被单位/指令指向
  const az=zoneOf(a),tz=zoneOf(t);
  // 守护：目标相邻有守护单位，且攻击方非炮兵/轰炸机
  if(!isArt(a)&&a.t!=='bomber'){
    const line=tz==='front'?G.front:sideOf(t.owner).support;
    const idx=line.indexOf(t);
    const guarded=(idx>0&&hasAb(line[idx-1],'guard'))||(idx<line.length-1&&hasAb(line[idx+1],'guard'));
    const hqGuard=tz==='enemySupport'&&sideOf(t.owner).support.some(u=>hasAb(u,'guard'));
    if((guarded||hqGuard)&&!hasAb(t,'guard'))return false;
  }
  if(az==='front'&&(tz==='front'||tz==='enemySupport'))return true;
  // 官方：炮兵/空军在支援阵线即可直击敌方支援阵线，不受前线限制
  if(az==='playerSupport'&&(isArt(a)||isAir(a))&&(tz==='front'||tz==='enemySupport'))return true;
  return false;
}

/* ============ 攻击执行 ============ */
function attack(auid,kind,tuid){
  if(G.turn!=='player'||G.busy||G.over)return;
  const a=findUnit(auid);if(!canAttack(a))return;
  if(effOp(a)>G.P.kredit){toast('⚠ 指挥点不足，无法支付行动费 ('+effOp(a)+')');sfx('error');return}
  const _fee=effOp(a);G.P.kredit-=_fee;
  const E=G.E;
  const atkCtx=fireEvent('player','attack',{attacker:a,cost:_fee});
  if(atkCtx&&atkCtx.cancelled){log('◈ 攻击被反制阻止');finishAttack(a);return}
  if(!findUnit(a.uid)){log('◈ 攻击单位已被反制移除');finishAttack(a);return}
  revealCovert(a);
  if(kind==='hq'){
    if(!canAttackKind(a,'hq')){G.P.kredit+=_fee;toast('⚠ 该单位当前无法攻击总部');sfx('error');return}
    const raw=a.curA+a.buffA;dmgHQ(E,raw,'#enemyHQ');log(a.n+' 直击总部 -'+raw);
    // 冲击打总部不移除
    boom($('#enemyHQ'),'💥');
  }else{
    const t=findUnit(tuid);if(!t){G.P.kredit+=_fee;return}
    revealCovert(t);fireEvent('enemy','attacked',{target:t,attacker:a});
    if(!findUnit(a.uid)||!findUnit(t.uid)){cleanupDead();finishAttack(a);return}
    if(!canAttackUnit(a,t)){G.P.kredit+=_fee;toast('⚠ 无法攻击该目标（前线/守护/烟幕限制）');sfx('error');return}
    const raw=a.curA+a.buffA;
    const da=Math.max(0,raw-armor(t));
    // 官方：炮兵/轰炸机进攻不承受反击；冲击免除首次反击
    let counter=!(isArt(a)||a.t==='bomber');
    if(a.shockPending){a.shockPending=false;counter=false;log(a.n+'：冲击，敌方不反击')}
    // 伏击：目标每回合首次被攻击先反击
    if(rawAb(t,'ambush')&&!t.ambushUsed){const ra=t.curA+t.buffA;const rd=Math.max(0,ra-armor(a));applyDamage(a,rd);t.ambushUsed=true;log(t.n+'：伏击先攻 -'+rd);if(a.curD<=0){cleanupDead();finishAttack(a);return}}
    const te=document.querySelector(`[data-uid="${t.uid}"]`);
    const ae=document.querySelector(`[data-uid="${a.uid}"]`);
    if(ae)ae.classList.add('attack-anim');
    hitUnit(te,da,'#ffd45e');applyDamage(t,da);
    // 反击
    if(counter&&t.curD>0){const dt=Math.max(0,(t.curA+t.buffA)-armor(a));if(dt>0){hitUnit(ae,dt,'#ff8a6b');applyDamage(a,dt)}}
    // 收缴：若击杀敌方单位，获得弱化复制
    if(t.curD<=0&&t.owner!=='player')salvageCopy(t,'player')
    sfx('attack');log(a.n+' 攻击 '+t.n+' -'+da);
  }
  cleanupDead();finishAttack(a);
}
function finishAttack(a){
  a.attacks=(a.attacks||0)+1;a.furyAttacks=a.attacks;dropSmoke(a);syncTired(a);
  if(hasAb(a,'fury')&&a.attacks<2&&effOp(a)<=G.P.kredit)log(a.n+'：奋战，可再次攻击');
  G.busy=true;render();
  setTimeout(()=>{G.busy=false;checkEnd();render()},430);
}

/* ============ 进军：支援线 → 前线 ============ */
function advanceToFront(uid){
  if(G.turn!=='player'||G.busy||G.over)return;
  const u=G.P.support.find(x=>x.uid===uid);if(!u)return;
  if(!canMove(u)){toast(u.pinned?'⛓ 被压制，无法进军':(u.suppressed?'🚫 被抑制，无法行动':'该单位本回合不能再移动'));sfx('error');return}
  if(!isGround(u)){toast('⚠ 空军无需进军，可直接攻击');sfx('error');return}
  // 官方：同一时间只有一方占领前线；敌方占领时不能进军，己方占领时可继续增兵
  if(G.front.length>0&&G.frontOwner!=='player'){toast('⚠ 前线已被敌方控制，需先消灭前线敌军');sfx('error');return}
  if(G.front.length>=5){toast('⚠ 前线已满（最多5个单位）');sfx('error');return}
  if(effOp(u)>G.P.kredit){toast('⚠ 指挥点不足，无法支付行动费 ('+effOp(u)+')');sfx('error');return}
  G.P.kredit-=effOp(u);
  G.P.support=G.P.support.filter(x=>x!==u);
  u.zone='front';u.owner='player';G.front.push(u);
  recomputeFrontOwner();
  u.moved=true;dropSmoke(u);syncTired(u);
  firePhase('player','advance');fireEvent('player','advance',{unit:u});
  // 羁绊：部署/进军时若有其他友方单位获得+1+1
  if(hasAb(u,'bond')){const n=[...G.P.support,...G.front.filter(x=>x.owner==='player'&&x!==u)].length;if(n>0){u.buffA++;u.buffD++;log(u.n+'：羁绊 +1+1')}}
  sfx('move');log(u.n+' 进军至前线');render();
}

/* ============ 回合流程 ============ */
function clearBuffs(w){allUnits(w).forEach(u=>{u.buffA=0;u.buffD=0})}
function startTurn(w){
  if(G.over)return;
  G.turn=w;G.busy=false;
  const s=sideOf(w);if(s.kmax<12)s.kmax=Math.min(12,s.kmax+1);s.kredit=s.kmax;
  s.orderCount=0;s.intel=0;tickCountdown(w);fireDelayed(w);
  allUnits(w).forEach(u=>{
    if(u.mobActive&&!u.suppressed&&!u.pinned){mobilizeNew(u,w)}
    u.ambushUsed=false;u.furyAttacks=0;u.attacks=0;u.moved=false;u.deployTired=false;syncTired(u);
  });
  firePhase(w,'turnStart');
  drawOne(s);
  if(w==='player')G.round++;
  log(`${w==='player'?'▶ 我方':'◀ 敌军'}回合 · 第 ${G.round} 回合`);
  sfx('turn');render();
  if(w==='enemy'){G.busy=true;render();setTimeout(runAI,750)}
}
function endTurn(){
  if(G.turn!=='player'||G.busy||G.over)return;sfx('click');
  firePhase('player','turnEnd');fireEvent('player','turnEnd',{});
  allUnits('player').forEach(u=>{if(u.pinned>0)u.pinned--});
  G.P.opAura=0;clearBuffs('player');startTurn('enemy');
}
function startBattle(){
  hideOverlay();hideTip();UID=1;
  const em=Math.random()<.5?1:4;const pool=[1,2,3,5,6,7].filter(n=>n!==em);const ea=pool[Math.floor(Math.random()*pool.length)];
  G={turn:'player',round:0,busy:false,over:false,front:[],frontOwner:null,mulliganUsed:false,
    P:{main:MY_DECK.main,ally:MY_DECK.ally,hq:20,kredit:0,kmax:0,deck:buildPile(MY_DECK.counts),hand:[],support:[],discard:[],fatigue:0,hqImmune:false,counters:[],delayed:[],intel:0,orderCount:0},
    E:{main:em,ally:ea,hq:20,kredit:0,kmax:0,deck:buildPile(autoDeck(em,ea)),hand:[],support:[],discard:[],fatigue:0,hqImmune:false,counters:[],delayed:[],intel:0,orderCount:0}};
  $('#log').innerHTML='';log('⚔ 战斗开始：'+NATIONS[G.P.main]+' vs '+NATIONS[G.E.main]);
  for(let i=0;i<4;i++){drawOne(G.P);drawOne(G.E)}
  selHand=null;selUnit=null;startTurn('player');
  openMulligan();
}
function buildPile(counts){const a=[];for(const[id,n]of Object.entries(counts))for(let i=0;i<n;i++)a.push(makeCard(id));return shuffle(a)}

/* ============ 出牌：只能部署到己方支援线 ============ */
function tryPlay(uid,zone){
  if(G.turn!=='player'||G.busy||G.over)return false;
  const idx=G.P.hand.findIndex(c=>c.uid===uid);if(idx<0)return false;
  const c=G.P.hand[idx];
  if(effCost(c)>G.P.kredit){toast('⚠ 指挥点不足');sfx('error');return false}
  if(c.t==='counter'){activateCounter(c,idx,'player');render();return true}
  if(c.t==='order'){useOrder(c,idx);return true}
  // 单位只能部署到己方支援阵线（最多4单位+总部）
  if(G.P.support.length>=4){toast('⚠ 支援阵线已满（最多4个单位）');sfx('error');return false}
  G.P.kredit-=effCost(c);G.P.hand.splice(idx,1);
  c.deployTired=!hasAb(c,'blitz');syncTired(c);c.owner='player';c.zone='playerSupport';
  if(G.P.opAura)c.opMod+=G.P.opAura;
  G.P.support.push(c);
  const depTxt=c.e||'';
  const depBody=pickEffectText(depTxt,'deploy')||depTxt;
  if(needTarget(depBody))openTargetChoice(depBody,'player',c,targetCount(depTxt),null);
  else resolveEffect(depTxt,G.P,c,'deploy');
  fireEvent('player','deploy',{unit:c});
  // 部署词条
  if(hasAb(c,'pincer'))applyPincer(c,'player')
  if(hasAb(c,'alpine')){const n=[...G.P.support,...G.front.filter(x=>x.owner==='player')].filter(x=>x!==c&&hasAb(x,'alpine')).length;c.buffA+=n;c.buffD+=n;if(n)log(c.n+'：山地 +'+n+'+'+n)}
  if(hasAb(c,'bond')){const n=[...G.P.support,...G.front.filter(x=>x.owner==='player')].filter(x=>x!==c).length;if(n){c.buffA++;c.buffD++;log(c.n+'：羁绊 +1+1')}}
  // 隐蔽：部署时获得烟幕效果（简化为临时不可被攻击）
  if(hasAb(c,'covert')){c.covert=true;c.revealed=false;log(c.n+'：隐蔽')}
  log('部署 '+c.n+' 至支援阵线'+(hasAb(c,'blitz')?'（闪击）':''));
  sfx('play');render();return true;
}
function useOrder(c,idx){
  const P=G.P;G.P.kredit-=effCost(c);G.P.hand.splice(idx,1);
  log(c.n+'：'+(c.e||'使用指令').slice(0,20));
  P.orderCount=(P.orderCount||0)+1;
  const ctx=fireEvent('player','order',{cost:effCost(c),orderCount:P.orderCount,cancelable:true});
  if(ctx&&ctx.cancelled){log('◈ 指令被敌方反制，效果抵消（指挥点已消耗）');toast('◈ 指令被反制')}
  else{const ot=c.e||'';const ob=pickEffectText(ot,'order')||ot;
    if(needTarget(ob))openTargetChoice(ob,'player',c,targetCount(ot),null);
    else resolveEffect(ot,P,c,'order')}
  cleanupDead();sfx('play');G.busy=true;render();
  setTimeout(()=>{G.busy=false;checkEnd();render()},450);
}

/* ============ AI ============ */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function aiPlay(c){
  const E=G.E,idx=E.hand.findIndex(x=>x.uid===c.uid);if(idx<0)return;
  E.kredit-=effCost(c);E.hand.splice(idx,1);
  if(c.t==='counter'){activateCounter(c,idx,'enemy');log('敌军激活 1 张反制');return}
  if(c.t==='order'){
    E.orderCount=(E.orderCount||0)+1;
    const ctx=fireEvent('enemy','order',{cost:effCost(c),orderCount:E.orderCount,cancelable:true});
    if(ctx&&ctx.cancelled)log('◈ 敌军指令被我方反制抵消');
    else{const ot=c.e||'';const ob=pickEffectText(ot,'order')||ot;
      if(needTarget(ob))openTargetChoice(ob,'enemy',c,targetCount(ot),null);
      else resolveEffect(ot,E,c,'order')}
    log('敌军使用 '+c.n);return
  }
  else if(E.support.length<4){c.deployTired=!hasAb(c,'blitz');syncTired(c);c.owner='enemy';c.zone='enemySupport';if(G.E.opAura)c.opMod+=G.E.opAura;E.support.push(c);
    const dt=c.e||'';const db=pickEffectText(dt,'deploy')||dt;
    if(needTarget(db))openTargetChoice(db,'enemy',c,targetCount(dt),null);else resolveEffect(dt,E,c,'deploy');
    fireEvent('enemy','deploy',{unit:c});
    if(hasAb(c,'pincer'))applyPincer(c,'enemy');
    if(hasAb(c,'covert')){c.covert=true;c.revealed=false}
    log('敌军部署 '+c.n+' 至支援阵线')}
  sfx('play');
}
function aiAdvance(u){
  if(!canMove(u))return false;
  if(G.front.length>0&&G.frontOwner==='player')return false;
  if(G.front.length>=5)return false;
  if(effOp(u)>G.E.kredit)return false;
  G.E.kredit-=effOp(u);
  G.E.support=G.E.support.filter(x=>x!==u);u.owner='enemy';u.zone='front';G.front.push(u);
  recomputeFrontOwner();
  u.moved=true;dropSmoke(u);syncTired(u);
  firePhase('enemy','advance');fireEvent('enemy','advance',{unit:u});
  log('敌军 '+u.n+' 进军前线');return true;
}
function aiAttack(u){
  const P=G.P;
  if(!canAttack(u))return;
  // 先判断能否打总部
  const canHQ=(isAir(u)||(isArt(u)&&zoneOf(u)==='front')||(!isAir(u)&&!isArt(u)&&zoneOf(u)==='front'&&G.frontOwner==='enemy'&&P.support.filter(x=>x.t!=='hq').length>=0));
  if(canHQ&&effOp(u)<=G.E.kredit&&P.hq>0&&Math.random()<0.5){G.E.kredit-=effOp(u);dmgHQ(P,u.curA+u.buffA,'#playerHQ');u.attacks++;dropSmoke(u);syncTired(u);checkEnd();return}
  if(effOp(u)>G.E.kredit)return;
  G.E.kredit-=effOp(u);
  // 找可攻击的玩家单位
  const cand=[...P.support,...G.front.filter(x=>x.owner==='player')].filter(t=>!hasAb(t,'smokescreen'));
  if(!cand.length){u.attacks++;syncTired(u);return}
  const atk=u.curA+u.buffA;
  let t=cand.find(x=>x.curD<=(atk-armor(x)))||cand[0];
  const da=Math.max(0,atk-armor(t));let dt=0;
  const noCounter=isArt(u)||u.t==='bomber';
  if(u.shockPending){u.shockPending=false;log(u.n+'：冲击，不反击')}
  else if(!noCounter)dt=Math.max(0,(t.curA+t.buffA)-armor(u));
  const te=document.querySelector(`[data-uid="${t.uid}"]`);
  const fe=document.querySelector(`[data-uid="${u.uid}"]`);
  if(fe)fe.classList.add('attack-anim');
  hitUnit(te,da,'#ffd45e');if(dt)hitUnit(fe,dt,'#ff8a6b');
  applyDamage(t,da);if(dt)applyDamage(u,dt);
  u.attacks=(u.attacks||0)+1;u.furyAttacks=u.attacks;dropSmoke(u);syncTired(u);
  if(hasAb(u,'fury')&&u.attacks<2&&G.E.kredit>=effOp(u))G.E.kredit-=effOp(u);
  cleanupDead();sfx('attack');checkEnd();
}
async function runAI(){
  if(G.over||G.turn!=='enemy')return;
  G.busy=true;render();
  let guard=0;
  while(guard++<14&&!G.over){const aff=G.E.hand.filter(c=>effCost(c)<=G.E.kredit);if(!aff.length)break;const rank=c=>c.t==='inf'||c.t==='tank'||c.t==='air'||c.t==='fighter'||c.t==='bomber'||c.t==='art'?0:2;aff.sort((a,b)=>rank(a)-rank(b)||b.c-a.c);aiPlay(aff[0]);render();await wait(380)}
  // 地面单位尽量进军
  for(const u of [...G.E.support]){if(G.over)break;if(isGround(u)&&canMove(u)&&G.frontOwner!=='player'){if(aiAdvance(u)){render();await wait(320)}}}
  for(let round=0;round<3;round++){for(const u of allUnits('enemy')){if(G.over)break;if(!canAttack(u)||effOp(u)>G.E.kredit)continue;await wait(300);aiAttack(u);render()}}
  await wait(360);
  if(!G.over){firePhase('enemy','turnEnd');fireEvent('enemy','turnEnd',{});allUnits('enemy').forEach(u=>{if(u.pinned>0)u.pinned--});G.E.opAura=0;clearBuffs('enemy');startTurn('player')}
}
function checkEnd(){
  if(G.over)return;
  if(G.E.hq<=0){G.over=true;sfx('win');setTimeout(()=>showOverlay(`<h2 style="color:#efc94c">🏆 胜 利</h2><div class="hint">敌方总部已被摧毁！第 ${G.round} 回合取胜。</div><div class="panel-actions"><button class="pri" onclick="startBattle()">⚔ 再战一局</button><button onclick="mainMenu()">返回主菜单</button></div>`),650);return}
  if(G.P.hq<=0){G.over=true;sfx('lose');setTimeout(()=>showOverlay(`<h2>💀 战 败</h2><div class="hint">我方总部失守，重整旗鼓再战。</div><div class="panel-actions"><button class="pri" onclick="startBattle()">⚔ 再战一局</button><button onclick="mainMenu()">返回主菜单</button></div>`),650)}
}

/* ============ 渲染 ============ */
function kickerText(c){
  const ks=(c.b||[]).map(b=>KABIL[b]).filter(Boolean);const extra=[];
  if(c.suppressed)extra.push('抑制');if(c.pinned)extra.push('压制');if(c.veteran)extra.push('老兵');
  return (UT[c.t]||'')+(ks.length?' · '+ks.slice(0,3).join(' '):'')+(extra.length?' · '+extra.join(' '):'');
}
function badgesHTML(u){
  const b=[];
  if(u.suppressed)b.push('<span class="badge suppress" title="抑制：失去所有词条与加成，数值复位">抑</span>');
  if(u.pinned)b.push('<span class="badge pin" title="压制：不能移动或攻击">压</span>');
  if(u.mobActive&&!u.suppressed)b.push('<span class="badge mobilize" title="动员：你的回合开始时从3张中立单位选1张加入手牌，然后移除动员">动</span>');
  if(u.shockPending&&!u.suppressed)b.push('<span class="badge shock" title="冲击：首次攻击不反击">冲</span>');
  if(hasAb(u,'guard'))b.push('<span class="badge guard" title="守护：保护相邻单位">守</span>');
  if(u.veteran)b.push('<span class="badge veteran" title="老兵：已升级">★</span>');
  return b.length?`<div class="badges">${b.join('')}</div>`:'';
}
function cardHTML(c,playable){
  const isU=c.t!=='order'&&c.t!=='counter';
  const ec=effCost(c),eo=effOp(c);
  const discounted=ec<c.c||eo<(c.o==null?1:c.o);
  const stats=isU?`<div class="stat atk">${c.curA+c.buffA}</div><div class="stat def">${c.curD+c.buffD}</div>`:'';
  const desc=isU?'':`<div class="desc">${esc(c.e).slice(0,26)}</div>`;
  const op=isU?`<div class="op ${eo<(c.o==null?1:c.o)?'disc':''}" title="行动费">${eo}</div>`:'';
  return `<div class="card ${playable?'playable':'unplayable'}" data-uid="${c.uid}" data-imp="${c.i}">
    <img class="img" src="${imgSrc(c)}" onerror="imgErr(this,${JSON.stringify(c).replace(/"/g,'&quot;')})" loading="lazy">
    <div class="shade"></div><div class="cost ${discounted?'disc':''} ${playable?'usable':'not'}">${ec}</div>${op}
    <div class="ticon" title="${UT[c.t]||''}">${c.t==='order'?'❗':c.t==='counter'?'❓':(UICON[c.t]||'')}</div>
    <div class="cname">${esc(c.n)}</div>${desc}${stats}
    <div class="rar" style="background:${RARITY[c.r-1]||RARITY[0]}" title="${RTYPE[c.r]||''}"></div>
  </div>`;
}
function unitHTML(u){
  if(isHidden(u,'player'))return `<div class="unit covert" data-uid="${u.uid}" data-owner="${u.owner}" title="隐蔽单位"><div class="covert-back">✦<span>隐 蔽</span></div></div>`;
  const my=u.owner==='player';
  const ready=my&&!u.tired&&!u.pinned&&!u.suppressed&&G.turn==='player'&&!G.busy;
  return `<div class="unit ${ready?'ready':''} ${u.tired?'fatigue':''} ${u.suppressed?'suppressed':''} ${u.pinned?'pinned':''}" data-uid="${u.uid}" data-owner="${u.owner}">
    <img class="img" src="${imgSrc(u)}" onerror="imgErr(this,${JSON.stringify(u).replace(/"/g,'&quot;')})" loading="lazy">
    <div class="shade"></div><div class="sup-mask">🚫</div><div class="kicker">${esc(kickerText(u))}</div>
    <div class="opbadge" title="行动费">⚡${effOp(u)}</div>
    <div class="cname">${esc(u.n)}</div>
    <div class="stat atk">${u.curA+u.buffA}</div><div class="stat def">${u.curD+u.buffD}</div>
    ${badgesHTML(u)}
  </div>`;
}
function fanHand(cards,el,enemy){
  el.innerHTML='';
  if(enemy){const rev=G&&G.P?Math.min(G.P.intel||0,cards.length):0;cards.forEach((c,i)=>{
    if(i<rev)el.insertAdjacentHTML('beforeend',cardHTML(c,false));
    else el.insertAdjacentHTML('beforeend','<div class="card" style="background:repeating-linear-gradient(45deg,#3a4630 0 7px,#2b3524 7px 14px);border-color:#5d6848"><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:22px;color:#9aa482;opacity:.6">✦</div></div>')});return}
  cards.forEach(c=>el.insertAdjacentHTML('beforeend',cardHTML(c,effCost(c)<=G.P.kredit&&G.turn==='player')));
  const nodes=[...el.children],n=nodes.length,mid=(n-1)/2;
  nodes.forEach((node,i)=>{const rot=(i-mid)*Math.min(4.5,26/Math.max(n,1));const ty=Math.pow(Math.abs(i-mid),2)*1.6;node.style.transform=`rotate(${rot}deg) translateY(${ty}px)`;node.style.zIndex=i+1});
}
function render(){
  if(!G)return;
  const setHQ=(fs,fn,fh,s)=>{const hqEl=$(fs).closest('.hq');$(fs).textContent=FLAGS[s.main]||'⚪';$(fn).textContent=HQNAME[s.main]||'?';$(fh).textContent=Math.max(0,s.hq);hqEl.classList.toggle('immune',!!s.hqImmune)};
  setHQ('#playerFlag','#playerName','#playerHP',G.P);setHQ('#enemyFlag','#enemyName','#enemyHP',G.E);
  const renderK=(box,s)=>{box.innerHTML='';const big=s.kmax>12;box.classList.toggle('many',big);for(let i=0;i<s.kmax;i++)box.insertAdjacentHTML('beforeend',`<div class="k-badge ${i>=s.kredit?'empty':''}" title="指挥点 ${i+1}">${i+1}</div>`)};
  renderK($('#playerKredit'),G.P);renderK($('#enemyKredit'),G.E);
  $('#playerDeckN').textContent=G.P.deck.length;$('#enemyDeckN').textContent=G.E.deck.length;
  const renderCZ=(id,w)=>{const el=$(id),n=counterCount(w);el.innerHTML=(n?'<span class="cz-label">反制 '+n+'</span>':'')+Array.from({length:n},()=>'<div class="counter-card" title="已激活的反制（对手不可见内容）">?</div>').join('');el.classList.toggle('empty',!n)};
  renderCZ('#playerCounters','player');renderCZ('#enemyCounters','enemy');
  fanHand(G.P.hand,$('#playerHand'),false);fanHand(G.E.hand,$('#enemyHand'),true);
  // 支援阵线渲染
  $('#enemySupport').querySelectorAll('.unit').forEach(n=>n.remove());
  $('#playerSupport').querySelectorAll('.unit').forEach(n=>n.remove());
  G.E.support.forEach(u=>$('#enemySupport').insertAdjacentHTML('beforeend',unitHTML(u)));
  G.P.support.forEach(u=>$('#playerSupport').insertAdjacentHTML('beforeend',unitHTML(u)));
  $('#enemyCap').textContent=`敌方支援阵线 ${G.E.support.length}/4`;
  $('#playerCap').textContent=`我方支援阵线 ${G.P.support.length}/4`;
  // 前线渲染
  const fu=$('#frontUnits');fu.innerHTML=G.front.map(u=>unitHTML(u)).join('');
  const fo=G.frontOwner;
  $('#frontBadge').textContent=fo==='player'?'▲ 我方控制前线':(fo==='enemy'?'▼ 敌方控制前线':(G.front.length?'⚔ 前线争夺中':'— 前线空置 —'));
  const btn=$('#endTurn');btn.disabled=G.turn!=='player'||G.busy||G.over;btn.textContent=G.turn==='player'?'结束回合':'敌军行动中…';
  applySel();
}
function floatNum(x,y,txt,color){const d=document.createElement('div');d.className='float-num';d.textContent=txt;d.style.left=x+'px';d.style.top=y+'px';d.style.color=color||'#fff';document.body.appendChild(d);setTimeout(()=>d.remove(),950)}
function centerOf(el){if(typeof el==='string')el=$(el);if(!el||!el.getBoundingClientRect)return{x:0,y:0};const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}}
function hitFX(el){if(typeof el==='string')el=$(el);if(!el||!el.classList)return;el.classList.add('hit');setTimeout(()=>el.classList.remove('hit'),420)}
function boom(el,emoji){if(typeof el==='string')el=$(el);if(!el||!el.getBoundingClientRect)return;const{x,y}=centerOf(el);const d=document.createElement('div');d.className='fx';d.textContent=emoji||'💥';d.style.left=(x-24)+'px';d.style.top=(y-24)+'px';document.body.appendChild(d);setTimeout(()=>d.remove(),650)}
function showTip(c,e){
  const t=$('#cardTip');const ks=(c.b||[]).map(b=>KABIL[b]).filter(Boolean).join(' · ');
  let state='';if(c.suppressed)state+=' · <span style="color:#c9a8e8">抑制</span>';if(c.pinned)state+=' · <span style="color:#ffe98a">压制</span>';if(c.veteran)state+=' · <span style="color:#e8c24c">老兵</span>';
  const abil=(c.t==='order'||c.t==='counter')?'':(ks?' · '+ks:'');
  const stats=c.t!=='order'&&c.t!=='counter'?(' · '+c.a+'/'+c.d+' · ⚡'+c.o):'';
  t.innerHTML=`<b>${esc(c.n)}</b><div class="meta">${NATIONS[c.f]||'?'} · ${UT[c.t]||''} · ${c.c}K ${stats} · ${RTYPE[c.r]||''}${abil}${state}</div><div class="eff">${esc(c.e)||'无额外描述'}</div>`;
  t.style.display='block';const x=Math.min(e.clientX+16,window.innerWidth-250),y=Math.min(e.clientY+12,window.innerHeight-120);t.style.left=x+'px';t.style.top=y+'px';
}
function hideTip(){$('#cardTip').style.display='none'}

/* ============ 菜单 / 卡组 ============ */
function showOverlay(html){$('#panel').innerHTML=html;$('#overlay').classList.remove('hidden')}
function hideOverlay(){$('#overlay').classList.add('hidden')}
let MY_DECK={main:4,ally:1,counts:null};
const DEFAULT_CODE='%%41|95iWo08Olm9b8Tfx91mt8C8N;jZnV9x4mi6lUnwiUgd4s3Q;h59z;';
(function initDefault(){const d=decodeDeck(DEFAULT_CODE);if(d)MY_DECK={main:d.main,ally:d.ally,counts:d.counts};else MY_DECK.counts=autoDeck(4,1)})();
function mainMenu(){
  const cnt=Object.values(MY_DECK.counts||{}).reduce((a,b)=>a+b,0);
  showOverlay(`<div class="menu-title">KARDS</div><div class="menu-sub">WWII CARD GAME · 二战卡牌战场</div>
    <div class="menu-btns"><button onclick="startBattle()">⚔ 开始对战</button><button class="sec" onclick="deckBuilder()">🃏 卡组构筑 / 导入</button><button class="sec" onclick="helpPanel()">📖 玩法说明</button></div>
    <div class="menu-tip">当前卡组：${NATIONS[MY_DECK.main]} + ${NATIONS[MY_DECK.ally]} · ${cnt} 张<br>内置 ${DB.length} 张真实卡牌 · 支持 KARDS 官方卡组码导入</div>`);
}
function helpPanel(){
  showOverlay(`<h2>玩法说明 · 三线战场</h2><div class="hint" style="text-align:left;line-height:1.9;font-size:12px;max-height:66vh;overflow:auto;padding-right:8px">
    <b style="color:#efc94c">【三线战场】</b>从下到上：我方支援阵线 → 前线 → 敌方支援阵线。每条战线最多5张牌（含总部），故支援阵线最多4个单位。总部位于己方支援阵线。<br><br>
    <b style="color:#efc94c">【部署与进军】</b>单位从手牌部署到<b>己方支援阵线</b>。步兵/坦克/炮兵需点击后再点<b>前线</b>进军，才能攻击敌方支援线的单位和总部（敌方控制前线时须先清空敌军）。空军（战斗机/轰炸机）可从支援线直接攻击。<br><br>
    <b style="color:#efc94c">【总部】</b>初始20防御，降到0即败。总部不是单位，只吃明确写"对总部/任意目标"的伤害。<br><br>
    <b style="color:#efc94c">【指挥点/行动费】</b>每回合+1（上限12，跳费最多24），回合开始填满。卡左上大数字=部署费，⚡小数字=行动费（进军/攻击各付一次）。<br><br>
    <b style="color:#efc94c">【行动次数】</b>步兵/炮兵/战斗机/轰炸机每回合仅 1 次行动（移动或攻击二选一）；<b>坦克每回合可移动 1 次并攻击 1 次</b>（各付一次行动费）；奋战每回合可攻击 2 次；无闪击的单位部署当回合不能行动。<br>    部署效果只在<b>部署当次</b>触发；回合开始 / 回合结束 / 亡计 / 进军时 效果各按其时机结算，不会每回合重放。炮兵与轰炸机进攻不承受反击，且可从支援阵线直击敌方支援阵线。<br><br>
    <b style="color:#efc94c">【对战关键词】</b><br>
    • <b>闪击</b>：部署当回合即可行动　• <b>奋战</b>：每回合攻击两次<br>
    • <b>守护</b>：相邻单位不受炮兵/轰炸机以外单位攻击，可守护总部　• <b>重甲X</b>：被单位攻击减伤X<br>
    • <b>冲击</b>：首次攻击不反击　• <b>烟幕</b>：自身移动/攻击前无法被单位攻击<br>
    • <b>伏击</b>：每回合首次被攻击时先反击　• <b>钳击/羁绊/山地</b>：与其他单位联动获得加成<br>
    • <b>动员</b>：你的回合开始时从3张中立单位选1张加入手牌，然后移除动员（新版）　• <b>收缴</b>：击杀敌方单位获得弱化复制<br>
    • <b>修复/完全修复</b>：单位数据重置为全新（词条恢复、数值回牌面、清抑制/压制），保留加成<br>
    • <b>抑制</b>：失去所有词条/加成、数值复位（回手解除）　• <b>压制</b>：不能移动/攻击，下回合解除　• <b>免疫</b>：不受伤害<br>
    • <b>亡计/部署</b>：被消灭/部署时触发　• <b>隐蔽/情报/流亡/协力</b>等按卡面文本触发<br><br>
    <b style="color:#efc94c">【反制】</b>反制卡（❓）每回合从手牌支付费用<b>激活</b>后隐藏在反制区，对手只能看到数量。在对手回合满足条件时自动触发并结算，之后进入弃牌堆；若敌方回合结束时仍未触发，则返回手牌并取消激活状态（下回合可再次激活）。被反制的指令仍消耗指挥点，只是效果被抵消。<br>
    <b style="color:#efc94c">【重新调度】</b>开局一次机会更换起始手牌：点击要替换的牌标记，再确认换牌或跳过。<br>
    <b style="color:#efc94c">【指向与召集】</b>带指向性的效果会进入选目标模式，点击高亮（蓝色）目标指定；部分卡可同时选 2 个目标。召集/加入战线的衍生单位会直接进场；撤退、改变控制权、使单位战斗按卡面结算。<br>
    <b style="color:#efc94c">【隐蔽与情报】</b>隐蔽单位以卡背显示、无法被指向，攻击或被攻击后揭示；情报可显示对手若干张手牌。<br>
    <b style="color:#efc94c">【操作】</b>拖拽手牌到我方支援线部署，或点击手牌再点支援线。点击我方单位→点前线进军；点击我方单位→点高亮敌人攻击；也可直接把单位拖到目标。卡组构筑页可从收藏拖拽卡牌进卡组。<br>
    <b style="color:#efc94c">【卡组码】</b>%%主国盟国|1张ID;2张ID;3张ID;4张ID —— 可导入任意真实 KARDS 卡组码。
    </div><div class="panel-actions"><button class="pri" onclick="mainMenu()">返回</button></div>`);
}
function deckBuilder(){
  const code=encodeDeck(MY_DECK.main,MY_DECK.ally,MY_DECK.counts);
  const rows=Object.entries(MY_DECK.counts).sort((a,b)=>(BYIMP[a[0]]?.c||0)-(BYIMP[b[0]]?.c||0))
    .map(([id,n])=>{const c=BYIMP[id]||makeCard(id);return `<div class="deck-row" data-imp="${id}"><span class="n">${n}x</span><span class="tag">${c.c}K</span><span class="cn">${esc(c.n)}</span><span class="tag">${NATIONS[c.f]||'?'}</span></div>`}).join('');
  const picks=Object.entries(NATIONS).filter(([k])=>+k<=9).map(([k,v])=>`<button class="${+k===MY_DECK.main?'on':''}" onclick="pickNation('main',${k})">主:${v}</button>`).join('')+'<br>'+Object.entries(NATIONS).filter(([k])=>+k<=9).map(([k,v])=>`<button class="${+k===MY_DECK.ally?'on':''}" onclick="pickNation('ally',${k})">盟:${v}</button>`).join('');
  const collRows=DB.filter(c=>(c.f===MY_DECK.main||c.f===MY_DECK.ally)&&c.x!=='OnlySpawnable').slice(0,80)
    .map(c=>`<div class="coll-row" data-imp="${c.i}"><span class="tag">${c.c}K</span><span class="cn">${esc(c.n)}</span><span class="tag">${UT[c.t]||''}</span></div>`).join('');
  showOverlay(`<h2>卡组构筑 / 卡组码导入</h2><div class="hint">粘贴任意真实 KARDS 卡组码后点「导入」，将自动解析主国、盟国与全部真实卡牌</div>
    <div class="faction-pick" style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:14px">${picks}</div>
    <div class="deck-area">
      <div class="deck-col"><div style="font-size:12px;color:#c3b183;margin-bottom:6px">卡组码导入</div>
        <textarea id="codeIn" placeholder="%%53|5ucCbn;5W6LctbjdicAbO;…">${code}</textarea>
        <div class="panel-actions" style="justify-content:flex-start;margin-top:8px"><button onclick="importCode()">导入卡组码</button><button onclick="pasteCode()">📋 从剪贴板导入</button><button onclick="copyCode()">复制当前码</button></div>
        <div class="deck-stats" id="deckStats"></div>
      </div>
      <div class="deck-col"><div style="font-size:12px;color:#c3b183;margin-bottom:6px">当前卡组 · ${NATIONS[MY_DECK.main]} + ${NATIONS[MY_DECK.ally]}（点击减少 / 拖入添加）</div>
        <div class="deck-preview" id="deckPreview">${rows}</div>
        <div style="font-size:11px;color:#c3b183;margin:10px 0 4px">收藏 · 拖拽卡牌到上方卡组，或点击添加</div>
        <div class="coll-list" id="collList">${collRows}</div></div>
    </div>
    <div class="panel-actions"><button class="pri" onclick="startBattle()">⚔ 使用此卡组对战</button><button onclick="mainMenu()">返回</button></div>`);
  updDeckStats();bindDeckUI();
}
function deckValidity(){
  const c=MY_DECK.counts||{};const n=Object.values(c).reduce((a,b)=>a+b,0);
  let ally=0;const over=[];
  for(const[id,k]of Object.entries(c)){const d=BYIMP[id];if(!d)continue;
    if(d.f===MY_DECK.ally)ally+=k;
    const cap=d.r==='Elite'?1:((d.r==='Special'||d.r==='Limited')?2:4);
    if(k>cap)over.push(d.n)}
  return {n,ally,over};
}
function updDeckStats(){const el=$('#deckStats');if(!el)return;
  const v=deckValidity(),known=Object.keys(MY_DECK.counts).filter(k=>BYIMP[k]).length;
  el.innerHTML=`共 ${v.n} 张 ${v.n===40?'✓':'⚠ 应为40张'} · 识别 ${known} 种 · 盟国 ${v.ally}/12 ${v.ally>12?'⚠ 超限':'✓'}`+(v.over.length?'<br><span style="color:#ff8a6b">⚠ 同名超限：'+v.over.slice(0,3).join('、')+'</span>':'');}
function addDeckCard(imp){
  const d=BYIMP[imp];if(!d)return;
  const cnt=MY_DECK.counts||(MY_DECK.counts={});
  const cap=d.r==='Elite'?1:((d.r==='Special'||d.r==='Limited')?2:4);
  const cur=cnt[imp]||0,n=Object.values(cnt).reduce((a,b)=>a+b,0);
  if(cur>=cap){toast('⚠ 同名卡已达上限 '+cap);sfx('error');return}
  if(n>=40){toast('⚠ 卡组已满 40 张');sfx('error');return}
  cnt[imp]=cur+1;deckBuilder();sfx('click');
}
function removeDeckCard(imp){const cnt=MY_DECK.counts||{};if(!cnt[imp])return;cnt[imp]--;if(!cnt[imp])delete cnt[imp];deckBuilder();sfx('click')}
function bindDeckUI(){
  const cl=$('#collList'),dp=$('#deckPreview');if(!cl)return;
  cl.querySelectorAll('.coll-row').forEach(n=>{
    n.draggable=true;
    n.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',n.dataset.imp);e.dataTransfer.effectAllowed='copy'});
    n.onclick=()=>addDeckCard(n.dataset.imp);
  });
  if(!dp)return;
  dp.querySelectorAll('.deck-row').forEach(n=>{n.onclick=()=>removeDeckCard(n.dataset.imp)});
  dp.addEventListener('dragover',e=>{e.preventDefault();dp.classList.add('drop-target')});
  dp.addEventListener('dragleave',()=>dp.classList.remove('drop-target'));
  dp.addEventListener('drop',e=>{e.preventDefault();dp.classList.remove('drop-target');const id=e.dataTransfer.getData('text/plain');if(id)addDeckCard(id)});
}
function pickNation(role,k){if(role==='main')MY_DECK.main=k;else MY_DECK.ally=k;MY_DECK.counts=autoDeck(MY_DECK.main,MY_DECK.ally);deckBuilder()}
function importCode(){const d=decodeDeck($('#codeIn').value);if(!d){toast('❌ 卡组码格式无效（需以 %% 开头）');sfx('error');return}MY_DECK={main:d.main,ally:d.ally,counts:d.counts};deckBuilder();const known=Object.keys(d.counts).filter(k=>BYIMP[k]).length;toast(`✅ 已导入 ${NATIONS[d.main]} + ${NATIONS[d.ally]} · ${d.total} 张 · 识别 ${known} 种卡牌`);sfx('click')}
function copyCode(){const code=encodeDeck(MY_DECK.main,MY_DECK.ally,MY_DECK.counts);const ta=$('#codeIn');if(ta)ta.value=code;try{navigator.clipboard.writeText(code);toast('✅ 已复制卡组码')}catch(e){toast('卡组码：'+code)}sfx('click')}
function pasteCode(){if(!navigator.clipboard||!navigator.clipboard.readText){toast('浏览器不支持读取剪贴板，请手动粘贴');return}navigator.clipboard.readText().then(t=>{if(!t||!t.trim()){toast('剪贴板为空');return}$('#codeIn').value=t.trim();importCode()}).catch(()=>toast('无法读取剪贴板，请手动粘贴'))}

/* ============ 交互 ============ */
let selUnit=null,selHand=null,drag=null,ghost=null;
function arrowStart(x,y){const a=$('#dragArrow'),l=$('#dragLine');if(!a||!l)return;a.classList.add('show');l.setAttribute('x1',x);l.setAttribute('y1',y);l.setAttribute('x2',x);l.setAttribute('y2',y)}
function arrowMove(x,y){const l=$('#dragLine');if(l){l.setAttribute('x2',x);l.setAttribute('y2',y)}}
function arrowEnd(){const a=$('#dragArrow');if(a)a.classList.remove('show')}
// 悬停攻击预览（KARDS 风格：显示预计伤害/反击）
function attackPreview(a,t){
  if(!a||!t)return '';
  const da=Math.max(0,(a.curA+a.buffA)-armor(t));
  const counter=!a.shockPending;
  const dt=counter&&(t.curD-da>0)?Math.max(0,(t.curA+t.buffA)-armor(a)):0;
  return `<span style="color:#ffd45e">➤ ${da}</span> 伤害　<span style="color:#ff8a6b">↩ ${dt}</span> 反击${t.curD-da<=0?'　<b style="color:#7fe0a0">击杀</b>':''}${a.curD-dt<=0?'　<b style="color:#ff6b5b">自身阵亡</b>':''}`;
}
function applySel(){
  if(G&&G.choosing){
    document.querySelectorAll('#playerHand .card').forEach(n=>n.classList.remove('selected'));
    document.querySelectorAll('.unit[data-uid]').forEach(n=>n.classList.remove('selected','targetable','picked'));
    let cand=targetCandidates(G.choosing.text,G.choosing.w).map(u=>u.uid);
    if(G.choosing.pinc&&G.choosing.source)cand=cand.filter(x=>x!==G.choosing.source.uid);
    document.querySelectorAll('.unit[data-uid]').forEach(n=>{const uid=+n.dataset.uid;n.classList.toggle('choosable',cand.includes(uid));n.classList.toggle('picked',(G.choosing.picks||[]).includes(uid))});
    const ehq=document.getElementById('enemyHQ');if(ehq)ehq.classList.remove('targetable');
    document.getElementById('frontline').classList.remove('dropzone');
    const hint=document.getElementById('attackHint');
    if(hint){hint.classList.add('show');hint.textContent='◎ '+(G.choosing.pinc?'钳击：':'')+'请选择 '+(G.choosing.count-(G.choosing.picks||[]).length)+' 个高亮目标'}
    return;
  }
  document.querySelectorAll('#playerHand .card').forEach(n=>n.classList.toggle('selected',+n.dataset.uid===selHand));
  document.querySelectorAll('.unit[data-owner="player"]').forEach(n=>n.classList.toggle('selected',+n.dataset.uid===selUnit));
  const a=selUnit!=null?findUnit(selUnit):null;
  const active=a&&(canMove(a)||canAttack(a))&&G&&G.turn==='player'&&!G.busy&&!G.over;
  // 敌方单位高亮
  document.querySelectorAll('.unit[data-owner="enemy"]').forEach(n=>{const t=findUnit(+n.dataset.uid);n.classList.toggle('targetable',!!active&&t&&canAttackUnit(a,t))});
  const ehq=document.getElementById('enemyHQ');if(ehq)ehq.classList.toggle('targetable',!!active&&canAttackKind(a,'hq'));
  // 前线高亮（进军提示）
  document.getElementById('frontline').classList.toggle('dropzone',!!active&&canMove(a)&&isGround(a)&&zoneOf(a)==='playerSupport'&&(G.front.length===0||G.frontOwner==='player')&&G.front.length<5);
  const hint=document.getElementById('attackHint');
  if(hint){hint.classList.toggle('show',!!active);if(active&&a){
    if(isGround(a)&&zoneOf(a)==='playerSupport')hint.textContent='点击前线让该单位进军 · 再次点击己方单位取消';
    else hint.textContent='点击高亮的敌方目标攻击 · 再次点击己方单位取消';
  }}
}
document.addEventListener('pointerover',e=>{
  const card=e.target.closest('.card[data-uid]');const u=e.target.closest('.unit[data-uid]');const el=card||u;if(!el||!G)return;
  const uid=+el.dataset.uid;const c=[...G.P.hand,...G.P.support,...G.E.support,...G.front].find(x=>x.uid===uid);if(c)showTip(c,e);
  // KARDS：选中攻击单位后悬停敌方目标，在提示条显示预计伤害/反击
  if(u&&u.dataset.owner==='enemy'&&selUnit!=null){
    const a=findUnit(selUnit),t=findUnit(uid);
    const hint=$('#attackHint');
    if(a&&t&&canAttackUnit(a,t)&&hint){hint.classList.add('show');hint.innerHTML=attackPreview(a,t)}
  }
});
document.addEventListener('pointerout',e=>{if(e.target.closest('.card,.unit'))hideTip()});
document.addEventListener('pointerdown',e=>{
  if(!G||G.turn!=='player'||G.busy||G.over)return;
  if(!$('#pickOverlay').classList.contains('hidden'))return; // 选牌中屏蔽战场
  hideTip();
  if(G.choosing){
    const node=e.target.closest('.unit[data-uid]');
    if(node){const uid=+node.dataset.uid;
      if(G.choosing.pinc){const m=findUnit(uid),fn=G._pincerFinish;const src=G.choosing.source;G.choosing=null;if(fn&&m&&m.uid!==(src&&src.uid))fn(m);render()}
      else settleTargetChoice(uid);
      return}
    // 点击战场空白：放弃本次指向（费用已消耗），解除选择模式避免死锁
    if(e.target.closest('#game')){const ch=G.choosing;G.choosing=null;G.selTargets=[];if(ch.after)ch.after();render()}
    return;
  }
  // 已选中支援线地面单位时，点击前线区域（含前线上的友方单位）一律视为进军
  const fl=e.target.closest('#frontline');
  if(fl&&selUnit!=null){const a=findUnit(selUnit);if(a&&canMove(a)&&isGround(a)&&zoneOf(a)==='playerSupport'){advanceToFront(selUnit);selUnit=null;render()}else{selUnit=null;render()}return}
  const pu=e.target.closest('.unit[data-owner="player"]');
  if(pu){const u=findUnit(+pu.dataset.uid);if(!u)return;
    if(!(canMove(u)||canAttack(u))){toast(u.suppressed?'🚫 单位被抑制，无法行动':(u.pinned?'⛓ 单位被压制，无法行动':'该单位本回合已无可用行动'));sfx('error');return}
    if(selUnit===u.uid){selUnit=null;selHand=null;applySel();sfx('click');return}
    selUnit=u.uid;selHand=null;applySel();sfx('click');
    drag={kind:'unit',uid:u.uid,x0:e.clientX,y0:e.clientY};return;
  }
  const hc=e.target.closest('#playerHand .card');if(hc){drag={kind:'card',uid:+hc.dataset.uid,x0:e.clientX,y0:e.clientY};return}
  const eu=e.target.closest('.unit[data-owner="enemy"]');if(eu){if(selUnit!=null){attack(selUnit,'unit',+eu.dataset.uid);selUnit=null;applySel()}else toast('先点选一个己方单位（或直接把它拖到敌人身上）再攻击');return}
  const ehq=e.target.closest('#enemyHQ');if(ehq){if(selUnit!=null){attack(selUnit,'hq');selUnit=null;applySel()}else toast('先点选一个己方单位再攻击总部');return}
  const ps=e.target.closest('#playerSupport');if(ps&&selHand!=null){tryPlay(selHand,'support');selHand=null;render();return}
  const game=e.target.closest('#game');
  if(game&&selHand!=null){const c=G.P.hand.find(x=>x.uid===selHand);if(c&&(c.t==='order'||c.t==='counter')){tryPlay(selHand,'support');selHand=null;render();return}}
  if(selHand!=null||selUnit!=null){selHand=null;selUnit=null;render()}
});
document.addEventListener('pointermove',e=>{
  if(!drag)return;
  if(!drag.active&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)>9){hideTip();const sel=drag.kind==='unit'?`.unit[data-uid="${drag.uid}"]`:`#playerHand .card[data-uid="${drag.uid}"]`;const node=document.querySelector(sel);if(!node){drag=null;return}
    drag.active=true;arrowStart(drag.x0,drag.y0);ghost=node.cloneNode(true);ghost.style.cssText='position:fixed;pointer-events:none;z-index:200;opacity:.95;transform:scale(1.1);box-shadow:0 18px 40px rgba(0,0,0,.75);margin:0';document.body.appendChild(ghost);
    if(drag.kind==='card'){$('#playerSupport').classList.add('dropzone')}
    if(drag.kind==='unit'){const a=findUnit(drag.uid);if(a&&canMove(a)&&isGround(a)&&zoneOf(a)==='playerSupport')$('#frontline').classList.add('dropzone')}
  }
  if(ghost){ghost.style.left=(e.clientX-56)+'px';ghost.style.top=(e.clientY-78)+'px'}
  arrowMove(e.clientX,e.clientY);
});
document.addEventListener('pointerup',e=>{
  if(!drag)return;const d=drag;
  if(d.active){
    if(ghost){ghost.remove();ghost=null}
    arrowEnd();
    $('#playerSupport').classList.remove('dropzone');$('#frontline').classList.remove('dropzone');
    const el=document.elementFromPoint(e.clientX,e.clientY);
    if(d.kind==='unit'){
      const eu=el&&el.closest('.unit[data-owner="enemy"]');const ehq=el&&el.closest('#enemyHQ');const fl=el&&el.closest('#frontline');
      if(eu){attack(d.uid,'unit',+eu.dataset.uid);selUnit=null;applySel()}
      else if(ehq){attack(d.uid,'hq');selUnit=null;applySel()}
      else if(fl){const a=findUnit(d.uid);if(a&&canMove(a)&&isGround(a)&&zoneOf(a)==='playerSupport'){advanceToFront(d.uid);selUnit=null;render()}else render()}
      else render();
    }else{
      const ps=el&&el.closest('#playerSupport');const game=el&&el.closest('#game');
      const c=G.P.hand.find(x=>x.uid===d.uid);
      const isSpell=c&&(c.t==='order'||c.t==='counter');
      // KARDS：单位拖到己方支援线部署；指令拖到战场任意位置打出
      if(ps&&!isSpell)tryPlay(d.uid,'support');
      else if(isSpell&&game)tryPlay(d.uid,'support');
      else if(isSpell&&ps)tryPlay(d.uid,'support');
      else render();
    }
  }else if(d.kind==='card'){selHand=selHand===d.uid?null:d.uid;selUnit=null;render();applySel();sfx('click')}
  drag=null;
});
document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('.coll-row'))return;e.preventDefault()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&G&&G.choosing){const ch=G.choosing;G.choosing=null;G.selTargets=[];if(ch.after)ch.after();render()}});
// 浏览器在快速拖拽时会派发 pointercancel 而非 pointerup，需同样清理拖拽状态
document.addEventListener('pointercancel',()=>{if(ghost){ghost.remove();ghost=null}arrowEnd();$('#playerSupport').classList.remove('dropzone');$('#frontline').classList.remove('dropzone');drag=null;render()});
$('#endTurn').addEventListener('click',endTurn);

/* ============================================================
   KARDS 官方机制补齐模块：事件触发 / 反制 / 目标选择 / 战场效果
   ============================================================ */

/* ---------- 1. 事件触发系统 ----------
   反制卡从手牌支付费用激活后隐藏于「反制区」，对手只能看到数量；
   在对手回合满足条件时自动触发并结算效果，之后进入弃牌堆。
   场上的单位也可能带「…时」的条件触发能力，同样按事件结算。 */
const TRIGGER_RULES=[
  {ev:'deploy',    re:/敌方(?:部署)?单位部署时|敌方部署单位/},
  {ev:'order',     re:/敌方(?:使用|打出)?指令(?:使用)?时|敌方使用指令/},
  {ev:'orderTarget',re:/敌方指令指向友方|指令或部署指向友方/},
  {ev:'attack',    re:/敌方单位攻击|单位攻击时|单位攻击友方总部时/},
  {ev:'attacked',  re:/友方单位被攻击时/},
  {ev:'advance',   re:/单位移至前线时|敌方单位移至前线|敌方单位进军后|敌方占领前线时/},
  {ev:'hqDamage',  re:/友方总部(?:受到伤害时|受到伤害后|即将受到致命伤害时)|友方总部受到伤害/},
  {ev:'unitDeath', re:/友方单位被消灭时/},
  {ev:'turnEnd',   re:/敌方回合结束时|回合结束时/},
  {ev:'draw',      re:/敌方额外抽\s*\d+\s*张牌时/},
  {ev:'summon',    re:/友方单位召集时|友方(?:坦克|步兵|空军)召集时/}
];
function triggerEvents(text){return TRIGGER_RULES.filter(r=>r.re.test(text||'')).map(r=>r.ev)}
function triggerMatches(text,ev,ctx){
  const c=ctx||{};
  if(!triggerEvents(text).includes(ev))return false;
  let m=text.match(/敌方使用花费不小于\s*(\d+)/);if(m&&!(c.cost>=+m[1]))return false;
  m=text.match(/敌方使用花费不大于\s*(\d+)/);if(m&&!(+m[1]>=c.cost))return false;
  if(/本回合的第二张指令/.test(text)&&!(c.orderCount>=2))return false;
  if(/友方单位被消灭时/.test(text)&&ev!=='unitDeath')return false;
  return true;
}
/* 剥掉触发条件前缀，留下真正结算的效果文本 */
function effectBody(text){
  let t=String(text||'').replace(/\r/g,'');
  t=t.replace(/^[^，。,]{2,26}?(?:时|后)[，,]\s*/,'');
  return t.trim();
}
let TRIG_DEPTH=0;
function fireCounters(w,ev,ctx){
  if(!G||G.over)return;
  const s=sideOf(w);const cs=s.counters||[];
  for(let i=cs.length-1;i>=0;i--){
    const c=cs[i];if(!triggerMatches(c.e||'',ev,ctx))continue;
    cs.splice(i,1);s.discard.push(c);
    const body=effectBody(c.e||'');
    if(ctx&&ctx.cancelable&&/将其反制|抵消|使.{0,8}无效|反制其/.test(body))ctx.cancelled=true;
    log((w==='player'?'◈ 我方':'◈ 敌方')+'反制「'+c.n+'」触发');sfx('repair');toast('◈ 反制：'+c.n);
    resolveRaw(body,s,c,ctx);cleanupDead();
  }
}
function fireUnitTriggers(w,ev,ctx){
  if(!G||G.over)return;
  const s=sideOf(w);
  for(const u of allUnits(w).slice()){
    for(const seg of effectSegments(u.e||'')){
      if(seg.phase!=='trigger'||!triggerMatches(seg.text,ev,ctx))continue;
      const body=effectBody(seg.text);
      if(body){log(u.n+'：'+ev+' 触发');resolveRaw(body,s,u,ctx);cleanupDead()}
    }
  }
}
/* evOwner = 做出该动作的一方；其对手的已激活反制才会响应 */
function fireEvent(evOwner,ev,ctx){
  if(!G||G.over||TRIG_DEPTH>3)return;
  TRIG_DEPTH++;try{
    const c=ctx||{};
    fireCounters(other(evOwner),ev,c);
    fireUnitTriggers(evOwner,ev,c);
    fireUnitTriggers(other(evOwner),ev,c);
  }finally{TRIG_DEPTH--}
  return ctx||{};
}
/* ---------- 反制激活 ---------- */
function activateCounter(c,idx,w){
  const s=sideOf(w);
  s.kredit-=effCost(c);s.hand.splice(idx,1);
  c.activated=true;c.owner=w;
  s.counters=s.counters||[];
  if(s.counters.length>=5){s.discard.push(c);log('反制区已满（最多5）');return}
  s.counters.push(c);
  log((w==='player'?'我方':'敌方')+'激活 1 张反制');sfx('play');render();
}
function counterCount(w){return (sideOf(w).counters||[]).length}

/* ---------- 2. 目标选择 / 双重指向 ---------- */
function needTarget(text){
  return /指向\s*[1-2]\s*个|对\s*1\s*个|选择\s*1\s*个|(?:使|将|消灭|压制|抑制|撤退|修复|获得)\s*1\s*个(?:敌方|友方)?(?:单位|空军|步兵|坦克|炮兵)/.test(text||'');
}
function targetCount(text){const m=(text||'').match(/指向\s*(\d+)\s*个|选择\s*(\d+)\s*个目标/);return m?Math.min(2,+(m[1]||m[2])):1}
function targetCandidates(text,w){
  const s=sideOf(w),o=sideOf(other(w));
  let pool;
  if(/友方(?:单位|目标)|1\s*个友方/.test(text))pool=[...s.support,...G.front.filter(u=>u.owner===w)];
  else if(/敌方(?:单位|目标)|1\s*个敌方/.test(text))pool=[...o.support,...G.front.filter(u=>u.owner!==w)];
  else pool=[...s.support,...o.support,...G.front];
  if(/1\s*个空军|空军撤退/.test(text))pool=pool.filter(u=>isAir(u));
  if(/敌方总部|友方总部/.test(text))pool=pool.filter(u=>true);
  return pool.filter(u=>!isHidden(u,w));
}
function openTargetChoice(text,w,source,count,after){
  if(w!=='player'){ // AI 自动选
    const cand=targetCandidates(text,w);const picks=cand.slice(0,count||1);
    G.selTargets=picks.map(u=>u.uid);resolveRaw(text,sideOf(w),source);G.selTargets=[];if(after)after();return;
  }
  const cand0=targetCandidates(text,'player');
  if(!cand0.length){ // 无合法目标：不进入选择模式，避免卡死
    G.choosing=null;G.selTargets=[];resolveRaw(text,sideOf('player'),source);cleanupDead();if(after)after();render();return;
  }
  G.choosing={text,w,source,count:Math.min(count||1,cand0.length),picks:[],after};
  toast('◎ 请选择 '+G.choosing.count+' 个目标');
  render();
}
function cancelTargetChoice(){if(G)G.choosing=null;if(G)G.selTargets=[];render()}
function settleTargetChoice(uid){
  if(!G||!G.choosing)return false;
  const ch=G.choosing;
  if(!targetCandidates(ch.text,ch.w).some(u=>u.uid===uid)){toast('⚠ 不是合法目标');sfx('error');return true}
  ch.picks.push(uid);
  if(ch.picks.length<ch.count){toast('◎ 再选 '+(ch.count-ch.picks.length)+' 个目标');render();return true}
  G.selTargets=[...ch.picks];G.choosing=null;
  resolveRaw(ch.text,sideOf(ch.w),ch.source);
  G.selTargets=[];cleanupDead();checkEnd();if(ch.after)ch.after();render();
  return true;
}
function chosenUnits(pool){
  if(G&&G.selTargets&&G.selTargets.length){const a=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);if(a.length)return a}
  return pool.slice(0,1);
}

/* ---------- 3. 重新调度（开局一次换牌） ---------- */
function openMulligan(){
  if(G.mulliganUsed)return;
  const cards=G.P.hand.slice();
  const box=$('#pickRow'),ch=$('#pickChoice');
  $('#pickTitle').textContent='重新调度 · 选择要替换的起手牌';
  $('#pickHint').textContent='点击卡牌标记要换掉的牌，可多选；随后确认或跳过';
  box.innerHTML=cards.map(c=>cardHTML(c,true)).join('');
  ch.innerHTML='<button data-a="ok">✔ 确认换牌</button><button data-a="skip">跳过，保持手牌</button>';
  const marked=new Set();
  box.querySelectorAll('.card').forEach((node,i)=>{node.onclick=()=>{const uid=cards[i].uid;
    if(marked.has(uid)){marked.delete(uid);node.classList.add('mull-off');node.classList.remove('mull-on')}
    else{marked.add(uid);node.classList.remove('mull-off');node.classList.add('mull-on')}sfx('click')}});
  box.querySelectorAll('.card').forEach(n=>n.classList.add('mull-off'));
  ch.querySelectorAll('button').forEach(b=>b.onclick=()=>{
    closePick();sfx('click');doMulligan(b.dataset.a==='ok'?[...marked]:[]);
  });
  $('#pickOverlay').classList.remove('hidden');
}
function doMulligan(uids){
  closePick();G.mulliganUsed=true;
  if(!uids||!uids.length){log('重新调度：保持起手牌');render();return}
  const back=[];
  G.P.hand=G.P.hand.filter(c=>{if(uids.includes(c.uid)){back.push(c);return false}return true});
  back.forEach(c=>G.P.deck.push(c));shuffle(G.P.deck);
  for(let i=0;i<back.length;i++)drawOne(G.P);
  log('重新调度：替换 '+back.length+' 张起手牌');sfx('draw');render();
}

/* ---------- 4. 召集 / 开发 / 加入战线 ---------- */
function findCardByName(name){
  if(!name)return null;
  return DB.find(c=>c.n===name)||DB.find(c=>c.n&&c.n.replace(/\s/g,'')===String(name).replace(/\s/g,''))||null;
}
function summonUnit(name,w,zone,opts){
  const d=findCardByName(name);if(!d)return null;
  const s=sideOf(w);
  const u=makeCard(d.i);u.owner=w;u.deployTired=!hasAb(u,'blitz');syncTired(u);
  if(opts&&opts.attack)u.curA=opts.attack;
  if(opts&&opts.defense)u.curD=opts.defense;
  let z=zone||'support';
  if(z==='front'&&(G.front.length>=5||(G.front.length&&G.frontOwner!==w)))z='support';
  if(z==='front'&&!isGround(u))z='support';
  if(z==='support'&&s.support.length>=4){if(s.hand.length<9){s.hand.push(u);log('召集 '+u.n+' 加入手牌（支援阵线已满）')}return u}
  u.zone=z==='front'?'front':(w==='player'?'playerSupport':'enemySupport');
  if(z==='front'){G.front.push(u);recomputeFrontOwner()}else s.support.push(u);
  log((w==='player'?'我方':'敌方')+'召集 '+u.n+(z==='front'?' 至前线':' 至支援阵线'));
  sfx('play');
  fireEvent(w,'summon',{unit:u});
  if(u.e)resolveEffect(u.e,s,u,'deploy');
  cleanupDead();
  return u;
}
function developCard(w,text){
  const s=sideOf(w);
  let pool=DB.filter(c=>c.t!=='counter'&&c.x!=='OnlySpawnable');
  const m=(text||'').match(/开发\s*1\s*张([^。；，]+)/);
  const q=m?m[1].trim():'';
  if(/英国|美国|德国|苏联|日本|法国|意大利|波兰|芬兰/.test(q)){
    const nat=Object.entries(NATIONS).find(([k,v])=>q.includes(v));
    if(nat)pool=pool.filter(c=>c.f===+nat[0]);
  }
  if(/指令/.test(q))pool=pool.filter(c=>c.t==='order');
  if(/特种|单位/.test(q))pool=pool.filter(c=>c.t!=='order');
  const cm=q.match(/花费不大于\s*(\d+)/);if(cm)pool=pool.filter(c=>c.c<=+cm[1]);
  if(!pool.length)pool=DB.filter(c=>c.t!=='counter');
  const picks=shuffle(pool.slice()).slice(0,3).map(x=>makeCard(x.i));
  const settle=(c)=>{if(s.hand.length<9)s.hand.push(c);else s.discard.push(c);log((w==='player'?'我方':'敌方')+'开发：'+c.n+' 加入手牌');sfx('draw');render()};
  if(w!=='player'){settle(picks[0]);return}
  openPick('开发 · 从 3 张中选择 1 张加入手牌',picks,settle,'点击卡牌加入手牌');
}
/* 动员（战火号召重制版）：控制者回合开始从 3 张中立单位选 1 加入手中，然后移除动员 */
function mobilizeNew(u,w){
  const s=sideOf(w);
  const pool=NEUTRAL_IMPS.map(i=>BYIMP[i]).filter(c=>c&&c.t!=='order'&&c.t!=='counter');
  const picks=shuffle(pool.slice()).slice(0,3).map(x=>makeCard(x.i));
  if(!picks.length){u.mobActive=false;return}
  const done=()=>{u.mobActive=false;u.b=(u.b||[]).filter(x=>x!=='mobilize');u.fresh.b=(u.fresh.b||[]).filter(x=>x!=='mobilize');log(u.n+'：动员完成，失去动员');render()};
  const settle=(c)=>{if(s.hand.length<9)s.hand.push(c);else s.discard.push(c);log(u.n+'：动员获得 '+c.n);sfx('draw');done()};
  if(w!=='player'){settle(picks[0]);return}
  openPick('动员 · 从 3 张中立单位中选择 1 张',picks,settle,'点击卡牌加入手牌');
}

/* ---------- 5. 撤退 / 控制 / 战斗 ---------- */
function retreatUnit(u){
  if(!u)return;
  const w=u.owner,s=sideOf(w),z=zoneOf(u);
  if(u.noRetreat){log(u.n+' 无法撤退');return}
  if(z==='front'){
    G.front=G.front.filter(x=>x!==u);
    if(s.support.length<4){u.zone=w==='player'?'playerSupport':'enemySupport';s.support.push(u);log(u.n+' 撤退至支援阵线')}
    else if(s.hand.length<9){u.zone=null;u.owner=null;u.suppressed=false;s.hand.push(u);log(u.n+' 撤退回手牌')}
    else {s.discard.push(u);log(u.n+' 撤退（无处可去，移除）')}
  }else{
    const arr=s.support;const i=arr.indexOf(u);if(i>=0)arr.splice(i,1);
    if(s.hand.length<9){u.zone=null;u.owner=null;u.suppressed=false;s.hand.push(u);log(u.n+' 撤退回手牌')}
    else{s.discard.push(u);log(u.n+' 撤退（手牌已满，移除）')}
  }
  recomputeFrontOwner();clearPincer();cleanupDead();
}
function controlUnit(u,newW){
  if(!u)return;
  const oldW=u.owner,s=sideOf(newW);
  const z=zoneOf(u);
  if(z==='front'){
    const enemyLeft=G.front.filter(x=>x!==u&&x.owner!==newW);
    if(!enemyLeft.length){u.owner=newW;recomputeFrontOwner();log(u.n+' 改变控制权，留驻前线并占领')}
    else{G.front=G.front.filter(x=>x!==u);u.owner=newW;u.zone=newW==='player'?'playerSupport':'enemySupport';if(s.support.length<4)s.support.push(u);recomputeFrontOwner();log(u.n+' 改变控制权，前往新控制者支援阵线')}
  }else{
    const arr=sideOf(oldW).support;const i=arr.indexOf(u);if(i>=0)arr.splice(i,1);
    u.owner=newW;u.zone=newW==='player'?'playerSupport':'enemySupport';
    if(s.support.length<4)s.support.push(u);else s.discard.push(u);
    log(u.n+' 改变控制权');
  }
  clearPincer();cleanupDead();
}
/* 战斗（词条）：两单位互相造成等同攻击力伤害，不算攻击，无视烟幕/重甲/不反击 */
function forceBattle(a,b){
  if(!a||!b||a===b)return;
  const da=a.curA+a.buffA,db=b.curA+b.buffA;
  log('⚔ 战斗：'+a.n+' ('+da+') vs '+b.n+' ('+db+')');
  applyDamage(b,da);applyDamage(a,db);
  revealCovert(a);revealCovert(b);
  sfx('attack');cleanupDead();
}

/* ---------- 6. 隐蔽 / 情报 / 倒计时 ---------- */
function isHidden(u,viewer){
  if(!u||!u.covert||u.revealed)return false;
  if(viewer)return u.owner!==viewer;
  return true;
}
function revealCovert(u){
  if(u&&u.covert&&!u.revealed){u.revealed=true;u.covert=false;log(u.n+'：隐蔽被揭示');sfx('repair')}
}
function grantIntel(w,n){
  const s=sideOf(w);s.intel=(s.intel||0)+n;
  if(s.intel>G.P.hand.length+G.E.hand.length)s.intel=Math.min(9,G.P.hand.length+G.E.hand.length);
  log((w==='player'?'我方':'敌方')+'情报 '+s.intel);
}
function tickCountdown(w){
  const s=sideOf(w);
  for(const u of allUnits(w)){
    if(u.countdown==null)continue;
    u.countdown--;
    if(u.countdown<=0){u.countdown=null;log(u.n+'：倒计时结束');resolveRaw(effectBody(u.e||''),s,u);cleanupDead()}
  }
}

/* ---------- 7. 钳击 / 收缴 / 抑制 / 免疫 ---------- */
/* 钳击：部署时选另一个友方单位，两者都在场时各自获得钳击加成；一方离场另一方失去 */
function applyPincer(u,w){
  const mates=[...sideOf(w).support,...G.front.filter(x=>x.owner===w)].filter(x=>x!==u);
  if(!mates.length)return;
  const finish=(m)=>{
    if(!findUnit(u.uid)||!findUnit(m.uid))return;
    u.pincerMate=m.uid;m.pincerMate=u.uid;
    u.pincerBuff=1;m.pincerBuff=1;
    u.buffA++;u.buffD++;m.buffA++;m.buffD++;
    log(u.n+' 与 '+m.n+' 形成钳击 +1+1');
    render();
  };
  if(w!=='player'){finish(mates[0]);return}
  G.choosing={text:'钳击：选择 1 个友方单位',w,source:u,count:1,pinc:true,picks:[],after:null};
  G._pincerFinish=finish;
  toast('◎ 钳击：选择 1 个友方单位');render();
}
function clearPincer(){
  for(const u of [...G.P.support,...G.E.support,...G.front]){
    if(!u.pincerMate)continue;
    const m=findUnit(u.pincerMate);
    if(!m){
      u.buffA-=u.pincerBuff||0;u.buffD-=u.pincerBuff||0;
      u.pincerMate=null;u.pincerBuff=0;
      log(u.n+'：钳击搭档离场，失去加成');
    }
  }
}
/* 收缴：己方带收缴的单位或手牌消灭敌方单位时，将被消灭单位的 1/1 复制加入手牌（费用≤3） */
function salvageCopy(dead,w){
  const s=sideOf(w);
  const hasSalvage=[...s.support,...G.front.filter(u=>u.owner===w),...s.hand].some(u=>hasAb(u,'salvage'));
  if(!hasSalvage)return;
  const d=BYIMP[dead.i];if(!d||d.t==='order'||d.t==='counter')return;
  const c=makeCard(dead.i);c.curA=1;c.curD=1;c.fresh.a=1;c.fresh.d=1;
  c.costMod=Math.min(0,3-c.c); // 上限3指挥点
  if(s.hand.length<9){s.hand.push(c);log('收缴：1/1 复制 '+c.n+' 加入手牌');sfx('draw')}
}
function unsuppress(u){ // 回手后解除抑制
  if(!u||!u.suppressed)return;
  u.b=[...u.fresh.b];u.suppressed=false;u.curA=u.fresh.a;u.curD=u.fresh.d;
  u.opMod=0;u.opCost=u.fresh.o;
  log(u.n+'：回到手牌，抑制解除');
}
function immuneUnit(u){return !!(u&&u.immune)}

/* ---------- 8. 延迟指令（下回合生效） ---------- */
function queueDelayed(w,text,source){
  const s=sideOf(w);s.delayed=s.delayed||[];
  s.delayed.push({text,source});
  log((w==='player'?'我方':'敌方')+'指令将延迟至下回合生效');
}
function fireDelayed(w){
  const s=sideOf(w),list=s.delayed||[];s.delayed=[];
  list.forEach(d=>{log('延迟指令生效');resolveRaw(effectBody(d.text||''),s,d.source,{delayedFired:true});cleanupDead()});
}

/* ============ 启动由 ui.js 接管 ============ */
