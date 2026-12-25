/* ============================================================
   KARDS 规则与机制引擎（mechanics.js）
   在 game.js / ui.js 之后加载，覆盖并补全官方规则实现：
   关键词 / 触发事件 / 老兵 / 抉择 / 召集 / 伤害 / 修复 /
   情报明牌 / 隐蔽揭示 / 协力 / 钳击 / 山地 / 收缴 / 进军 / AI
   ============================================================ */

/* ---------- 0. 关键词中文名（与卡面文本一致） ---------- */
Object.assign(KABIL,{bond:'协力',intel1:'情报 1',intel2:'情报 2',intel3:'情报 3'});

/* ---------- 1. 卡牌实例字段 ---------- */
function makeCard(imp){
  const d=BYIMP[imp]||{i:imp,n:'未知 '+imp,c:1,a:1,d:2,t:'inf',o:1,f:1,r:1,e:'',b:[],g:imp};
  const op=(d.o==null?1:d.o);
  const fresh={a:d.a||0,d:d.d||0,c:d.c||0,b:[...(d.b||[])],o:op};
  return {...d,o:op,uid:UID++,
    curA:fresh.a,curD:fresh.d,buffA:0,buffD:0,tempBuffA:0,tempBuffD:0,tired:true,
    fresh,suppressed:false,pinned:0,mobActive:fresh.b.includes('mobilize'),
    shockPending:fresh.b.includes('shock'),ambushUsed:false,furyAttacks:0,
    immune:false,veteran:false,opCost:op,owner:null,zone:null,costMod:0,opMod:0,
    moved:false,attacks:0,deployTired:true,
    covert:false,revealed:false,countdown:null,activated:false,pincerMate:null,pincerBuff:0,noRetreat:false,
    turnsInPlay:0,covertTurns:0,frontTurns:0,knownTo:[],_vetTurns:0,_once:{},
    doubleVs:null,grantedOnPlay:null,extraCost:0,noAttack:false,noHQAttack:false,ignoreNoHQAttack:false,_removed:false
  };
}

/* ---------- 2. 文本规范化与触发分段 ---------- */
function normText(t){return String(t==null?'':t).replace(/\\r\\n|\\r|\\n/g,'\n').replace(/\r/g,'\n').trim();}
function splitTop(text,seps){
  const out=[];let cur='',depth=0,q=null;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){cur+=ch;if(ch===q)q=null;continue;}
    if(ch==='“'||ch==='「'||ch==='‘'||ch==='"'||ch==="'"){q=ch==='“'?'”':(ch==='「'?'」':(ch==='‘'?'’':ch));cur+=ch;continue;}
    if(ch==='【'||ch==='(')depth++;
    if(ch==='】'||ch===')')depth=Math.max(0,depth-1);
    if(!depth&&seps.includes(ch)){out.push(cur);cur='';continue;}
    cur+=ch;
  }
  if(cur)out.push(cur);
  return out;
}
function firstSentence(text){
  let q=null;
  for(let i=0;i<text.length;i++){
    const ch=text[i];
    if(q){if(ch===q)q=null;continue;}
    if(ch==='“'){q='”';continue;}
    if(ch==='「'){q='」';continue;}
    if(ch==='。'||ch==='\n')return text.slice(0,i+1);
  }
  return text;
}
function _isStaticSentence(s){
  return /^(?:若|如果|具有|每有|对抗|攻击力|防御力|花费|行动花费|无法|不能|所有友方[^，。]*(?:具有|无法|算作)|友方[^，。]*(?:具有|无法)|敌方[^，。]*(?:具有|无法)|本单位(?:在前线|在支援|具有|无法)|此单位(?:在前线|具有|无法)|每回合[^，。]*时)/.test(s);
}
function _choosePhase(s){
  s=s.replace(/^钳击[：:]\s*/,'');
  if(/^揭示[：:]/.test(s))return 'reveal';
  if(/^亡计[：:]|^被消灭时|^被摧毁时/.test(s))return 'death';
  if(/^部署[：:]|^部署时[，,]?|^进场时[，,]?|^召集时[，,]?|^加入战场时[，,]?/.test(s))return 'deploy';
  if(/^敌方回合结束时/.test(s))return 'enemyTurnEnd';
  if(/^(?:友方|控制者)?回合结束时|^每回合结束/.test(s))return 'turnEnd';
  if(/^敌方回合开始时/.test(s))return 'enemyTurnStart';
  if(/^(?:友方|控制者)?回合开始时|^在场上的第[^，,]{1,6}回合开始时/.test(s))return 'turnStart';
  if(/^(?:本单位)?进军时|^(?:本单位)?移至前线时/.test(s))return 'advance';
  if(/^被完全修复时/.test(s))return 'repaired';
  if(/^升为老兵时/.test(s))return 'veteranPromote';
  if(/^抉择[：:]/.test(s))return 'deploy';
  if(_isStaticSentence(s))return 'static';
  // 触发式能力：首个子句以“时/后”结束，或“一回合一次”
  if(/^一回合一次/.test(s))return 'trigger';
  const head=s.split(/[，,]/)[0];
  if(/(?:时|后)$/.test(head)||/^(?:行动后|行动时)/.test(s))return 'trigger';
  return null;
}
function effectPhase(t){const segs=effectSegments(t);return segs.length?segs[0].phase:'deploy';}
function effectSegments(t){
  const raw=normText(t);if(!raw)return [];
  const parts=splitTop(raw,'。\n').map(x=>x.trim()).filter(Boolean);
  const segs=[];let last=null;
  for(const p of parts){
    let ph=_choosePhase(p);
    if(ph===null){
      if(last&&last!=='static')ph=last;else if(typeof G!=='undefined'&&G&&G._orderResolving)ph='order';else ph='deploy';
    }
    if(ph==='trigger'||ph==='static'||ph==='reveal'||ph==='death'||ph==='veteranPromote'){
      segs.push({phase:ph,text:p});
    }else if(segs.length&&segs[segs.length-1].phase===ph){
      segs[segs.length-1].text+='。'+p;
    }else{
      segs.push({phase:ph,text:p});
    }
    if(ph!=='static')last=ph;
  }
  return segs;
}
function pickEffectText(t,ph){
  const raw=normText(t);if(!raw)return '';
  if(ph==='order')return raw;
  const segs=effectSegments(raw);
  let hit=segs.filter(s=>s.phase===ph);
  if(!hit.length&&ph==='turnStart')hit=segs.filter(s=>s.phase==='turnStart');
  if(hit.length)return hit.map(s=>s.text).join('\n');
  return '';
}
function effectBody(text){
  let t=normText(text);
  for(let i=0;i<3;i++){
    const before=t;
    t=t.replace(/^一回合一次[，,]\s*/,'').replace(/^[^，。,：:]{2,50}?(?:时|后)[，,]\s*/,'');
    if(t===before)break;
  }
  return t.trim();
}
function resolveEffect(text,side,source,phase){
  const ph=phase||'deploy';
  if(ph==='order'){G._orderResolving=true;try{return resolveRaw(normText(text),side,source);}finally{G._orderResolving=false;}}
  const t=pickEffectText(text,ph);
  if(!t)return false;
  return resolveRaw(t,side,source);
}

/* ---------- 3. 事件触发系统 ---------- */
function _clauseQual(s){return s.split(/[，,]/)[0]||s;}
function _ownerMatches(q,side,evOwner,subject){
  if(/其他友方/.test(q))return subject&&subject.owner===side&&subject!==undefined;
  if(/本单位|此单位/.test(q))return true;
  if(/友方/.test(q))return (subject&&subject.owner===side)||evOwner===side||(subject==null);
  if(/敌方|对手/.test(q))return (subject&&subject.owner!==side)||evOwner!==side;
  return true;
}
function _cardMatchesUse(q,card){
  if(!card)return false;
  if(/指令/.test(q)&&card.t!=='order')return false;
  if(/海军/.test(q)){
    const navy=(card.x==='NavalWarfare')||card.isNavy||!!card.navyTag;
    if(!navy)return false;
  }
  if(/协力/.test(q)&&!/协力牌/.test(q)&&!(card.b||[]).includes('bond'))return false;
  if(/协力牌/.test(q)&&!(card.b||[]).includes('bond'))return false;
  if(/情报/.test(q)&&!(card.b||[]).some(x=>/^intel/.test(x)))return false;
  if(/暴雨|降雨/.test(q)&&!/降雨|风暴/.test(card.n||''))return false;
  if(/天气/.test(q)&&!/降雨|风暴|晴天|阴云/.test(card.n||''))return false;
  if(/英国/.test(q)&&card.f!==2)return false;
  if(/德国/.test(q)&&card.f!==1)return false;
  if(/美国/.test(q)&&card.f!==5)return false;
  if(/苏联/.test(q)&&card.f!==4)return false;
  if(/日本/.test(q)&&card.f!==3)return false;
  if(/单位/.test(q)&&(card.t==='order'||card.t==='counter'))return false;
  if(/反制/.test(q)&&card.t!=='counter')return false;
  return true;
}
function _unitMatchesQ(q,u){
  if(!u)return false;
  if(/其他友方/.test(q)&&u===G._trigSelf)return false;
  if(/坦克/.test(q)&&u.t!=='tank')return false;
  if(/步兵/.test(q)&&u.t!=='inf')return false;
  if(/炮兵/.test(q)&&u.t!=='art')return false;
  if(/空军/.test(q)&&!isAir(u))return false;
  if(/陆军/.test(q)&&isAir(u))return false;
  if(/喷火/.test(q)&&!/喷火/.test(u.n||''))return false;
  if(/山地/.test(q)&&!rawAb(u,'alpine'))return false;
  if(/守护/.test(q)&&!hasAb(u,'guard'))return false;
  if(/突击队/.test(q)&&!/突击队/.test(u.n||'')&&!/突击队/.test(u.e||''))return false;
  if(/老兵/.test(q)&&!u.veteran)return false;
  if(/德国/.test(q)&&u.f!==1)return false;
  if(/英国/.test(q)&&u.f!==2)return false;
  if(/美国/.test(q)&&u.f!==5)return false;
  if(/苏联/.test(q)&&u.f!==4)return false;
  if(/日本/.test(q)&&u.f!==3)return false;
  if(/中立/.test(q)&&u.f!==11)return false;
  if(/钳击/.test(q)&&!u.pincerMate)return false;
  if(/流亡/.test(q)&&!/流亡/.test(u.e||''))return false;
  if(/重伤|受伤/.test(q)&&!(u.curD<(u.fresh.d+(u.buffD||0))))return false;
  if(/重甲/.test(q)&&!armor(u))return false;
  return true;
}
function eventApplies(text,ev,ctx,ownerSide,unit){
  const raw=normText(text||'');
  if(!raw)return false;
  if(/钳击[：:]/.test(raw)&&unit&&!unit.pincerMate)return false;
  const c=ctx||{};
  // 从触发段里判断事件是否匹配
  const isDeploy=/(?:部署时|部署后|部署单位(?:时|后)?|部署坦克时|部署[^，,]{0,10}时|召集时|加入或部署时|加入时)[，,]?/.test(raw)&&!/^部署[：:]/.test(raw);
  const isSummon=/召集时|加入或部署时|加入支援阵线时|加入战场时/.test(raw);
  const isOrder=/使用(?:[^，。]{0,12})?指令(?:使用)?(?:时|后)/.test(raw)&&!ev.includes('known');
  const isPlay=/使用(?:[^，。]{0,14})?(?:牌|卡牌|单位|指令|反制|支援|空军|轰炸机|战斗机|坦克|步兵|海军牌|协力牌|情报牌|天气牌|降雨牌|风暴牌)(?:时|后)/.test(raw);
  const isKnown=/敌方使用明牌时/.test(raw);
  const isAttack=/(?:单位)?攻击(?:时|后)|本单位攻击|攻击(?:敌方|友方|我方)?总部|攻击并消灭|攻击并存活|本单位冲击后/.test(raw)&&!/被攻击/.test(raw)&&!/攻击(?:敌方|对手)总部|对(?:敌方|对手)总部造成伤害/.test(raw);
  const isDealHq=/(?:本单位|此单位)?(?:对|攻击)?(?:敌方|对手)总部(?:造成伤害|攻击)(?:时|后)|攻击敌方总部后/.test(raw);
  const isAttackKill=/攻击并消灭|本单位消灭\s*\d*\s*个单位时|本单位攻击并消灭/.test(raw);
  const isAttackSurvive=/攻击并存活|对战并存活|交战并存活/.test(raw);
  const isShockUsed=/本单位冲击后/.test(raw);
  const isHandEmpty=/没有手牌时/.test(raw)&&!/若/.test(_clauseQual(raw));
  const isShuffle=/洗切(?:友方|我方)?卡组时/.test(raw);
  const isPinned=/被压制时|压制移除时/.test(raw);
  const isAttacked=/被攻击(?:时|后)|指向或攻击本单位|被敌方指向或攻击|被敌方指令指向|被指令或部署指向|被敌方指向/.test(raw);
  const isAction=/行动(?:时|后)/.test(raw);
  const isAdvance=/进军(?:时|后)|移至前线(?:时|后)/.test(raw)&&!/使用/.test(raw);
  const isDamaged=/受到伤害(?:时|后)/.test(raw)&&!/造成/.test(raw);
  const isDealDamage=/造成(?:伤害|\s*\d+\s*点(?:对战)?伤害)(?:时|后)|造成双倍伤害/.test(raw)||/本单位造成伤害/.test(raw);
  const isHqDmg=/友方总部(?:受到伤害|即将受到致命伤害)|总部受到伤害/.test(raw);
  const isHqGain=/总部获得防御力/.test(raw);
  const isDeath=/单位被消灭时|本单位被消灭时|其他友方单位被消灭时|友方单位被消灭时|被消灭时|被摧毁时/.test(raw)&&!/亡计/.test(raw);
  const isRepaired=/被完全修复时/.test(raw)&&!/升为老兵/.test(raw);
  const isVeteran=/升为老兵时|单位升为老兵时/.test(raw);
  const isTurnEnd=/回合结束(?:时|后)?/.test(raw);
  const isTurnStart=/回合开始(?:时|后)?/.test(raw);
  const isDraw=/抽(?:取)?\s*\d+\s*张牌时|额外抽\s*\d+\s*张牌时/.test(raw);
  const isSlotGain=/获得[^，。]{0,8}指挥点槽时/.test(raw);
  const isSlotLose=/失去[^，。]{0,8}指挥点槽时/.test(raw);
  const isDiscard=/被弃掉时/.test(raw);
  const isPreordain=/预报时/.test(raw);
  const isConvert=/转换卡牌时/.test(raw);
  const isCounterEv=/反制触发时|触发敌方反制时/.test(raw);
  const isFrontier=/占领前线时/.test(raw);
  const isKill=/消灭\s*\d+\s*个单位时|消灭\s*1\s*个单位时|消灭敌方单位时/.test(raw);
  const isExp=/经验|多抽/.test(raw);
  const isFrontText=/本单位在前线时|本单位在支援阵线时/.test(raw);
  let typeOk=false;
  switch(ev){
    case 'deploy':typeOk=isDeploy;break;
    case 'summon':typeOk=isSummon;break;
    case 'order':typeOk=isOrder&&!/使用[^，。]{0,6}(?:牌|单位)/.test(raw.replace(/指令/g,''));if(!typeOk)typeOk=isOrder;break;
    case 'playCard':typeOk=isPlay;break;
    case 'knownPlay':typeOk=isKnown;break;
    case 'attack':typeOk=isAttack&&!/被攻击/.test(raw)&&!isAttackKill&&!isAttackSurvive&&!isDealHq&&!isShockUsed;break;
    case 'dealHqDamage':typeOk=isDealHq;break;
    case 'attackKill':typeOk=isAttackKill;break;
    case 'attackSurvive':typeOk=isAttackSurvive||isAction;break;
    case 'shockUsed':typeOk=isShockUsed;break;
    case 'handChanged':typeOk=isHandEmpty;break;
    case 'shuffle':typeOk=isShuffle;break;
    case 'pinned':typeOk=isPinned;break;
    case 'attacked':typeOk=isAttacked;break;
    case 'action':typeOk=isAction;break;
    case 'advance':typeOk=isAdvance;break;
    case 'damaged':typeOk=isDamaged;break;
    case 'dealDamage':typeOk=isDealDamage;break;
    case 'hqDamage':typeOk=isHqDmg;break;
    case 'hqGainDef':typeOk=isHqGain;break;
    case 'unitDeath':typeOk=isDeath;break;
    case 'repaired':typeOk=isRepaired;break;
    case 'veteran':typeOk=isVeteran;break;
    case 'turnEnd':typeOk=isTurnEnd;break;
    case 'turnStart':typeOk=isTurnStart;break;
    case 'draw':typeOk=isDraw;break;
    case 'slotGain':typeOk=isSlotGain;break;
    case 'slotLose':typeOk=isSlotLose;break;
    case 'discard':typeOk=isDiscard;break;
    case 'preordain':typeOk=isPreordain;break;
    case 'convert':typeOk=isConvert;break;
    case 'counterEv':typeOk=isCounterEv;break;
    case 'frontier':typeOk=isFrontier;break;
    case 'kill':typeOk=isKill;break;
    default:typeOk=false;
  }
  if(!typeOk)return false;
  const q=_clauseQual(raw);
  if(/一回合一次/.test(raw)){
    if(unit){const key=raw.slice(0,80);if(unit._once&&unit._once[key])return false;}
  }
  if(/本回合的第二张指令/.test(raw)&&!(c.orderCount>=2))return false;
  let m=raw.match(/敌方使用花费不小于\s*(\d+)/);if(m&&!(c.cost>=+m[1]))return false;
  m=raw.match(/敌方使用花费不大于\s*(\d+)/);if(m&&!(c.cost<=+m[1]))return false;
  m=raw.match(/抽(?:取)?\s*(\d+)\s*张牌时/);if(m&&ev==='draw'&&!(c.count>=+m[1]))return false;
  if(/友方回合开始时|控制者回合开始时/.test(q)&&ev==='turnStart'&&c.evOwner!==ownerSide)return false;
  if(/敌方回合开始时/.test(q)&&ev==='turnStart'&&c.evOwner===ownerSide)return false;
  if(/敌方回合结束时/.test(q)&&ev==='turnEnd'&&c.evOwner===ownerSide)return false;
  if(/友方回合结束时|控制者回合结束时/.test(q)&&ev==='turnEnd'&&c.evOwner!==ownerSide)return false;
  if(/抽(?:取)?\s*\d+\s*张牌时|额外抽/.test(q)){if(ev!=='draw')return false;if(/敌方/.test(q)?(c.evOwner===ownerSide):(c.evOwner!==ownerSide))return false;}
  if(/使用/.test(q)||isOrder||isKnown){
    if(/敌方使用/.test(q)){if(c.evOwner===ownerSide)return false;}
    else if(/友方使用|友方额外|友方使用/.test(q)){if(c.evOwner!==ownerSide)return false;}
    if(/明牌/.test(q)){const card=c.card;if(!card||!(card.knownTo||[]).includes(ownerSide))return false;}
    else if(isOrder||isPlay){
      if((/指令|海军|协力|情报|天气|降雨|卡牌/.test(q))&&c.card&&!_cardMatchesUse(q,c.card))return false;
    }
  }
  if(ev==='deploy'||ev==='summon'){
    const sub=c.unit;
    if(!sub)return false;
    if(/敌方/.test(q)&&sub.owner===ownerSide)return false;
    if(/友方/.test(q)&&sub.owner!==ownerSide)return false;
    if(/其他友方/.test(q)&&unit&&sub===unit)return false;
    if(unit&&/其他友方/.test(q)&&sub===unit)return false;
    if(!_unitMatchesQ(q,sub))return false;
    if(/攻击力不小于\s*(\d+)/.test(q)){const am=q.match(/攻击力不小于\s*(\d+)/);if((sub.curA+(sub.buffA||0))<+am[1])return false;}
    if(/费用|花费不小于|花费不大于/.test(q)){const am=q.match(/花费(?:不小于|不大于)\s*(\d+)/);if(am){if(/不小于/.test(q)&&sub.c<+am[1])return false;if(/不大于/.test(q)&&sub.c>+am[1])return false;}}
    if(/从手中最左侧部署/.test(q)&&!c.fromLeft)return false;
    if(/从手中最右侧部署/.test(q)&&!c.fromRight)return false;
  }
  if(ev==='attack'||ev==='attacked'||ev==='dealHqDamage'||ev==='attackKill'||ev==='attackSurvive'||ev==='shockUsed'){
    const sub=c.attacker||c.target||c.unit;
    if(/本单位|此单位/.test(q)){
      if((c.attacker||c.target||c.unit)&&sub!==unit)return false;
    }
    if(/其他友方/.test(q)&&sub===unit)return false;
    if(/敌方/.test(q)&&sub&&sub.owner===ownerSide)return false;
    if(/友方/.test(q)&&sub&&sub.owner!==ownerSide)return false;
    if(/德国|英国|美国|苏联|日本|坦克|步兵|空军|陆军/.test(q)&&sub&&!_unitMatchesQ(q,sub))return false;
    if(/攻击(?:敌方|友方|我方)?总部|攻击友方总部/.test(q)&&ev==='attack'){
      if(!c.targetHq)return false;
      if(/敌方总部/.test(q)&&c.hqSide!==other(ownerSide))return false;
      if(/友方总部|我方总部/.test(q)&&c.hqSide!==ownerSide)return false;
    }
    if(/本单位被攻击|敌方指向或攻击本单位|被敌方指向或攻击|被指令或部署指向/.test(q)&&c.target&&unit&&c.target!==unit)return false;
  }
  if(ev==='damaged'||ev==='dealDamage'||ev==='repaired'||ev==='veteran'||ev==='advance'||ev==='action'||ev==='unitDeath'||ev==='kill'||ev==='pinned'){
    const sub=c.unit||c.attacker||c.source||c.target;
    if(/本单位|此单位/.test(q)){if(unit&&sub!==unit)return false;}
    else if(/其他友方|友方/.test(q)){if(sub&&sub.owner!==ownerSide)return false;}
    else if(/敌方/.test(q)){if(sub&&sub.owner===ownerSide)return false;}
    if(/被修复/.test(q)&&ev!=='repaired')return false;
    if(/升为老兵/.test(q)&&ev!=='veteran')return false;
    if(/被压制/.test(q)&&ev!=='pinned')return false;
    if(/德国|英国|美国|苏联|日本|坦克|步兵|空军|陆军|喷火|山地|守护/.test(q)&&sub&&!_unitMatchesQ(q,sub))return false;
  }
  if(ev==='handChanged'){if(sideOf(ownerSide).hand.length!==0)return false;}
  if(ev==='shuffle'){if(/友方|我方/.test(q)&&c.evOwner!==ownerSide)return false;}
  if(ev==='kill'){const km=q.match(/消灭至少\s*(\d+)\s*个敌方单位/);if(km&&(sideOf(ownerSide).kills||0)<+km[1])return false;}
  if(ev==='hqDamage'||ev==='hqGainDef'){
    if(/友方总部|我方总部/.test(q)&&c.side!==ownerSide)return false;
    if(/敌方总部/.test(q)&&c.side===ownerSide)return false;
  }
  if(ev==='turnEnd'||ev==='turnStart'){
    if(/敌方回合/.test(q)&&c.evOwner===ownerSide)return false;
    if(/友方回合|控制者回合/.test(q)&&c.evOwner!==ownerSide)return false;
  }
  if(ev==='slotGain'){if(/友方/.test(q)&&c.evOwner!==ownerSide)return false;if(/敌方/.test(q)&&c.evOwner===ownerSide)return false;}
  if(ev==='slotLose'){if(/友方/.test(q)&&c.evOwner!==ownerSide)return false;if(/敌方/.test(q)&&c.evOwner===ownerSide)return false;}
  if(ev==='frontier'&&c.evOwner===ownerSide)return false;
  if(ev==='repaired'&&/友方/.test(q)&&c.unit&&c.unit.owner!==ownerSide)return false;
  if(ev==='veteran'&&/友方/.test(q)&&c.unit&&c.unit.owner!==ownerSide)return false;
  return true;
}
function triggerEvents(text){
  const raw=normText(text||'');
  const list=[];
  const tryEv=(ev,re)=>{if(re.test(raw)&&!list.includes(ev))list.push(ev)};
  tryEv('deploy',/(?:部署时|部署后|部署单位(?:时|后)?|部署坦克时|召唤时|召集时|加入时)[，,]?/);
  tryEv('summon',/召集时|加入或部署时|加入战场时/);
  tryEv('order',/使用[^，。]{0,12}指令|指令使用(?:时|后)|敌方使用指令/);
  tryEv('playCard',/使用[^，。]{0,14}(?:牌|卡牌|单位|支援|海军|协力|情报|天气|降雨|风暴|空军|轰炸机|战斗机|坦克|步兵|指令|反制)(?:时|后)/);
  tryEv('knownPlay',/敌方使用明牌时/);
  tryEv('attack',/(?:单位)?攻击(?:时|后)|本单位攻击|攻击(?:敌方|友方|我方)?总部|攻击并消灭|攻击并存活|本单位冲击后/);
  tryEv('dealHqDamage',/(?:本单位|此单位)?(?:对|攻击)?(?:敌方|对手)总部(?:造成伤害|攻击)(?:时|后)|攻击敌方总部后/);
  tryEv('attackKill',/攻击并消灭|本单位消灭\s*\d*\s*个单位时|本单位攻击并消灭/);
  tryEv('attackSurvive',/攻击并存活|对战并存活|交战并存活/);
  tryEv('shockUsed',/本单位冲击后/);
  tryEv('handChanged',/没有手牌时/);
  tryEv('shuffle',/洗切(?:友方|我方)?卡组时/);
  tryEv('pinned',/被压制时|压制移除时/);
  tryEv('attacked',/被攻击(?:时|后)|指向或攻击本单位|被敌方指向或攻击/);
  tryEv('action',/行动(?:时|后)/);
  tryEv('advance',/进军(?:时|后)|移至前线(?:时|后)/);
  tryEv('damaged',/受到伤害(?:时|后)/);
  tryEv('dealDamage',/造成(?:伤害|\s*\d+\s*点(?:对战)?伤害)(?:时|后)|本单位造成伤害/);
  tryEv('hqDamage',/友方总部(?:受到伤害|即将受到致命伤害)|总部受到伤害/);
  tryEv('hqGainDef',/总部获得防御力/);
  tryEv('unitDeath',/单位被消灭时|本单位被消灭时|其他友方单位被消灭时|友方单位被消灭时|被消灭时|被摧毁时/);
  tryEv('repaired',/被完全修复时/);
  tryEv('veteran',/升为老兵时|单位升为老兵时/);
  tryEv('turnEnd',/回合结束(?:时|后)?/);
  tryEv('turnStart',/回合开始(?:时|后)?/);
  tryEv('draw',/抽(?:取)?\s*\d+\s*张牌时|额外抽\s*\d+\s*张牌时/);
  tryEv('slotGain',/获得[^，。]{0,8}指挥点槽时/);
  tryEv('slotLose',/失去[^，。]{0,8}指挥点槽时/);
  tryEv('discard',/被弃掉时/);
  tryEv('preordain',/预报时/);
  tryEv('convert',/转换卡牌时/);
  tryEv('counterEv',/反制触发时|触发敌方反制时/);
  tryEv('frontier',/占领前线时/);
  tryEv('kill',/消灭\s*\d+\s*个单位时/);
  return list;
}
function triggerMatches(text,ev,ctx){return eventApplies(text,ev,ctx,ctx&&ctx._ownerSide,null);}
/* TRIG_DEPTH 由 game.js 顶层声明，这里直接复用 */
function fireCounters(w,ev,ctx){
  if(!G||G.over)return;
  const s=sideOf(w);const cs=s.counters||[];
  const own={...ctx,_ownerSide:w};
  for(let i=cs.length-1;i>=0;i--){
    const c=cs[i];if(!eventApplies(c.e||'',ev,own,w,null))continue;
    cs.splice(i,1);s.discard.push(c);
    const body=effectBody(c.e||'');
    if(ctx&&ctx.cancelable&&/将其反制|抵消|使.{0,8}无效|反制其/.test(body))ctx.cancelled=true;
    log((w==='player'?'◈ 我方':'◈ 敌方')+'反制「'+c.n+'」触发');sfx('repair');toast('◈ 反制：'+c.n);
    const useCtx=ctx||{};
    useCtx._counter=true;useCtx._triggerUnit=c;
    try{resolveRaw(body,s,c,useCtx);}catch(e){console.error(e);}
    delete useCtx._counter;
    cleanupDead();
  }
}
function fireUnitTriggers(evOwner,ev,ctx){
  if(!G||G.over)return;
  const c={...ctx,evOwner};
  for(const S of ['player','enemy']){
    for(const u of allUnits(S).slice()){
      if(!findUnit(u.uid))continue;
      if(u.suppressed)continue;
      for(const seg of effectSegments(u.e||'')){
        if(seg.phase!=='trigger'&&seg.phase!=='enemyTurnEnd'&&seg.phase!=='turnEnd'&&seg.phase!=='turnStart')continue;
        // 回合类触发由 firePhase 结算，避免重复
        if(ev==='turnEnd'||ev==='turnStart')continue;
        if(!eventApplies(seg.text,ev,c,S,u))continue;
        if(/一回合一次/.test(seg.text)){const key=seg.text.slice(0,80);u._once=u._once||{};if(u._once[key])continue;u._once[key]=true;}
        const body=effectBody(seg.text);
        if(!body)continue;
        G._trigSelf=u;
        try{
          log(u.n+'：'+(ev==='deploy'?'部署':ev==='order'?'指令':ev==='attack'?'攻击':ev==='attacked'?'被攻击':ev==='advance'?'进军':ev==='damaged'?'受伤':ev==='unitDeath'?'队友阵亡':ev==='hqDamage'?'总部受击':'触发'));
          resolveRaw(body,sideOf(S),u,{...c,unit:u._lastTriggerUnit||c.unit,_triggerUnit:u});
        }catch(e){console.error(e);}
        G._trigSelf=null;
        cleanupDead();
        if(G.over)return;
      }
    }
  }
}
function fireEvent(evOwner,ev,ctx){
  if(!G||G.over||TRIG_DEPTH>4)return ctx||{};
  TRIG_DEPTH++;
  try{
    const c=ctx||{};
    fireCounters(other(evOwner),ev,c);
    fireUnitTriggers(evOwner,ev,c);
    _handTriggers(evOwner,ev,c);
  }finally{TRIG_DEPTH--;}
  return ctx||{};
}
function firePhase(w,phase){
  if(!G||G.over)return;
  const s=sideOf(w);
  for(const u of allUnits(w).slice()){
    if(!u.e||!findUnit(u.uid))continue;
    if(phase==='turnStart'){
      // “在场上的第 N 回合开始时”条件
      const txt=normText(u.e);
      const m=txt.match(/在场上的第([一二三四五六七八九十\d]+)回合开始时/);
      if(m){
        const cn={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10};
        const need=cn[m[1]]||+m[1];
        const t=pickEffectText(u.e,'turnStart');
        if(t&&(u.turnsInPlay||0)===need)resolveRaw(t,s,u);
        continue;
      }
    }
    try{resolveEffect(u.e,s,u,phase);}catch(e){console.error(e);}
  }
  if(phase==='turnEnd'||phase==='turnStart'){
    const ps=phase==='turnEnd'?'enemyTurnEnd':'enemyTurnStart';
    const ow=other(w);
    for(const u of allUnits(ow).slice()){
      if(!u.e||!findUnit(u.uid))continue;
      const t=pickEffectText(u.e,ps);
      if(t){try{resolveRaw(t,sideOf(ow),u);}catch(e){console.error(e);}}
    }
  }
  cleanupDead();
}

/* ---------- 4. 目标选择 ---------- */
function needTarget(text){
  const t=normText(text||'');
  if(!t||/抉择[：:]/.test(t))return false;
  if(/随机|每个|所有|全部|相邻|数个|直到已满|其余/.test(t)&&!/对\s*1\s*个|使\s*1\s*个|将\s*1\s*个|选择\s*1\s*个/.test(t))return false;
  if(/随机|每个|所有|全部|相邻|数个|直到已满|其余/.test(t)&&!/对\s*1\s*个|使\s*1\s*个|将\s*1\s*个|选择\s*1\s*个/.test(t))return false;
  if(/(?:^|[。；，]|并将|并)造成\s*\d+\s*点(?:对战)?伤害/.test(t)&&!/随机分配|对所有|对\s*1\s*个|对\s*\d+\s*个|对敌方总部|对友方总部|对总部/.test(t))return true;
  return /指向\s*[1-2]\s*个|(?:对|使|将|消灭|压制|抑制|撤退|修复|完全修复|选择|赋予|给予)\s*(?:前线|支援阵线)?\s*[1-2]?\s*个(?:受伤的|花费[^，。]{0,12}的|攻击力[^，。]{0,12}的|行动花费为\s*0\s*的)?(?:友方|敌方|其他)?(?:目标|单位|陆军|空军|坦克|步兵|炮兵|战斗机|轰炸机|喷火|突击队|老兵|隐蔽单位|苏联空军|美国单位|德国单位|日本单位|英国单位|山地单位|中立单位|钳击单位|流亡单位)|与\s*1\s*个[^，。]{0,12}战斗|选择\s*1\s*个(?:目标|单位|友方|敌方)/.test(t);
}
function targetCount(text){
  const t=normText(text||'');
  const m=t.match(/指向\s*(\d+)\s*个|选择\s*(\d+)\s*个(?:目标|单位)|对\s*(\d+)\s*个(?:友方|敌方)?(?:目标|单位)|使\s*(\d+)\s*个(?:友方|敌方)?(?:目标|单位)/);
  return m?Math.max(1,Math.min(3,+(m[1]||m[2]||m[3]||m[4])||1)):1;
}
function targetCandidates(text,w,source){
  const t=normText(text||'');
  const s=sideOf(w),o=sideOf(other(w));
  let pool=[...s.support,...o.support,...G.front];
  const friendlyWanted=/友方(?:单位|目标|陆军|空军|坦克|步兵|炮兵|战斗机|轰炸机|喷火|突击队|老兵|隐蔽单位|山地单位|钳击单位|流亡单位)|1\s*个友方|使\s*1\s*个友方|完全修复\s*1\s*个/.test(t);
  const enemyWanted=/敌方(?:单位|目标|陆军|空军|坦克|步兵|炮兵|战斗机|轰炸机|潜艇|喷火|突击队|老兵|隐蔽单位|山地单位|钳击单位|流亡单位)|1\s*个敌方|对\s*1\s*个敌方/.test(t);
  if(enemyWanted&&!friendlyWanted)pool=pool.filter(u=>u.owner!==w&&u.owner!==null);
  else if(friendlyWanted&&!enemyWanted)pool=pool.filter(u=>u.owner===w);
  if(/个空军/.test(t)&&!/对空军\s*或/.test(t))pool=pool.filter(u=>isAir(u));
  if(/苏联空军/.test(t))pool=pool.filter(u=>isAir(u)&&u.f===4);
  if(/个陆军/.test(t)&&!/对陆军\s*或/.test(t))pool=pool.filter(u=>!isAir(u));
  if(/个坦克/.test(t)&&!/对坦克/.test(t))pool=pool.filter(u=>u.t==='tank');
  if(/个步兵/.test(t))pool=pool.filter(u=>u.t==='inf');
  if(/个炮兵/.test(t))pool=pool.filter(u=>u.t==='art');
  if(/个喷火/.test(t))pool=pool.filter(u=>/喷火/.test(u.n||''));
  if(/个突击队/.test(t))pool=pool.filter(u=>/突击队/.test(u.n||'')||/突击队/.test(u.e||''));
  if(/受伤的|已受伤/.test(t))pool=pool.filter(u=>_isDamaged(u));
  if(/个老兵|老兵单位/.test(t))pool=pool.filter(u=>u.veteran);
  if(/个隐蔽单位|隐蔽单位/.test(t))pool=pool.filter(u=>u.covert&&!u.revealed);
  if(/个钳击/.test(t))pool=pool.filter(u=>u.pincerMate!=null);
  if(/个流亡/.test(t))pool=pool.filter(u=>/流亡/.test(u.e||''));
  if(/个山地/.test(t))pool=pool.filter(u=>rawAb(u,'alpine'));
  if(/支援阵线\s*1\s*个|支援阵线\s*\d+\s*个/.test(t))pool=pool.filter(u=>zoneOf(u)&&zoneOf(u)!=='front');
  if(/前线\s*1\s*个|前线\s*\d+\s*个/.test(t))pool=pool.filter(u=>zoneOf(u)==='front');
  if(/行动花费为\s*0/.test(t))pool=pool.filter(u=>effOp(u)===0);
  if(/花费不大于\s*(\d+)/.test(t)){const n=+t.match(/花费不大于\s*(\d+)/)[1];pool=pool.filter(u=>(u.c||0)<=n);}
  if(/攻击力不小于\s*(\d+)/.test(t)){const n=+t.match(/攻击力不小于\s*(\d+)/)[1];pool=pool.filter(u=>(u.curA+(u.buffA||0))>=n);}
  if(/攻击力不大于\s*(\d+)/.test(t)){const n=+t.match(/攻击力不大于\s*(\d+)/)[1];pool=pool.filter(u=>(u.curA+(u.buffA||0))<=n);}
  if(!/隐蔽单位/.test(t))pool=pool.filter(u=>!isHidden(u,w));
  const src=source||(G&&G.choosing&&G.choosing.source);
  const isOrder=src&&src.t==='order';
  if(isOrder!==false&&(!src||isOrder)){
    pool=pool.filter(u=>!(u.owner!==w&&/无法被敌方指令指向/.test(u.e||'')));
  }
  return pool;
}
function _autoPickTargets(text,w,source,count){
  let cand=targetCandidates(text,w,source);
  if(!cand.length)return [];
  const t=normText(text||'');
  const harmful=/造成\s*\d+\s*点?伤害|消灭|压制|抑制|撤退|返回手牌|改变.{0,4}控制权|移除|转换|弃/.test(t)&&!/使其获得|使.*获得|修复|恢复|\+\d+/.test(t);
  if(harmful)cand=cand.slice().sort((a,b)=>(a.curD+(a.buffD||0))-(b.curD+(b.buffD||0)));
  else cand=cand.slice().sort((a,b)=>((b.curA+(b.buffA||0))+(b.curD+(b.buffD||0)))-((a.curA+(a.buffA||0))+(a.curD+(a.buffD||0))));
  return cand.slice(0,count||1);
}
function requestTargets(text,w,source,count,onDone){
  const cand=targetCandidates(text,w,source);
  const n=Math.min(count||1,cand.length);
  if(!n){onDone([]);return;}
  if(w!=='player'){onDone(_autoPickTargets(text,w,source,n));return;}
  if(G.choosing){onDone([]);return;}
  G.choosing={text,w,source,count:n,picks:[],after:null,onPicked:onDone};
  toast('◎ 请选择 '+n+' 个目标');render();
}
function openTargetChoice(text,w,source,count,after){
  const n=count||targetCount(text)||1;
  requestTargets(text,w,source,n,(picks)=>{
    if(picks&&picks.length)G.selTargets=picks.map(u=>u.uid);
    try{resolveRaw(text,sideOf(w),source);}finally{G.selTargets=[];}
    if(after)after();
  });
}
function settleTargetChoice(uid){
  if(!G||!G.choosing)return false;
  const ch=G.choosing;
  if(!targetCandidates(ch.text,ch.w,ch.source).some(u=>u.uid===uid)){toast('⚠ 不是合法目标');sfx('error');return true;}
  ch.picks.push(uid);
  if(ch.picks.length<ch.count){toast('◎ 再选 '+(ch.count-ch.picks.length)+' 个目标');render();return true;}
  const picks=ch.picks.slice(),cb=ch.onPicked;
  G.choosing=null;
  if(cb){
    const us=picks.map(x=>findUnit(x)).filter(Boolean);
    try{cb(us);}finally{G.selTargets=[];}
  }else{
    G.selTargets=picks;
    try{resolveRaw(ch.text,sideOf(ch.w),ch.source);}finally{G.selTargets=[];}
  }
  cleanupDead();checkEnd();if(ch.after)ch.after();render();
  return true;
}
function chosenUnits(pool){
  const sel=G&&G.selTargets;
  if(sel&&sel.length){
    const a=sel.map(uid=>findUnit(uid)).filter(Boolean);
    if(a.length)return a;
  }
  return pool.slice(0,1);
}
function _myUnits(w){const s=sideOf(w);return [...s.support,...G.front.filter(u=>u.owner===w)];}
function _enemyUnits(w){const o=sideOf(other(w));return [...o.support,...G.front.filter(u=>u.owner!==w&&u.owner!==null)];}
function _allBF(){return [...G.P.support,...G.E.support,...G.front];}
function _knownCards(w){const o=sideOf(other(w));return o.hand.filter(c=>(c.knownTo||[]).includes(w));}
function _isNavyCard(c){return !!c&&(c.x==='NavalWarfare'||c.isNavy||!!c.navyTag);}
function _turnFlag(w,k){const s=sideOf(w);return s[k]||0;}
function _evalCondition(cond,w,side,source,target,st){
  // 保留“若/如果”前缀，便于匹配完整条件短语
  let c=normText(cond||'').trim();
  const me=side,opp=w==='player'?G.E:G.P;
  const tg=target||(st&&st.lastTarget)||(G.selTargets&&G.selTargets.length?findUnit(G.selTargets[0]):null)||source;
  const my=_myUnits(w),en=_enemyUnits(w);
  const atkOf=u=>u?((u.curA||0)+(u.buffA||0)):0;
  const dc=(st&&st.deployCtx)||{};
  const srcCard=source&&source.t?source:(dc.unit||null);
  if(/^(?:若)?可能$/.test(c)||/^(?:若)?如此做$/.test(c))return true;
  // —— 本段结算过程状态 ——
  if(/将其?消灭|消灭了其|若是敌方单位/.test(c)&&st&&st.lastKilled)return st.lastKilled.length>0;
  if(/其在本回合被消灭|本回合被消灭|若其被消灭|本回合本单位消灭过敌方单位/.test(c)){
    if(/本单位消灭过/.test(c))return !!(source&&(source._killsThisTurn||0)>0);
    return !!(st&&st.lastKilled&&st.lastKilled.length);
  }
  if(/其存活|没有死亡/.test(c))return !(st&&st.lastKilled&&st.lastKilled.length);
  if(/被消灭/.test(c)&&st&&st.lastKilled)return st.lastKilled.length>0;
  if(/若是明牌|是明牌/.test(c)&&st&&st.lastDiscarded)return (st.lastDiscarded.knownTo||[]).includes(w);
  if(/若是构筑之外的牌|构筑之外/.test(c))return !!(srcCard&&(srcCard._generated||srcCard.x==='OnlySpawnable'));
  if(/若是被收缴单位|被收缴单位/.test(c))return !!(srcCard&&srcCard.salvaged);
  // —— 回合/阶段 ——
  if(/若是友方回合|若是我方回合|若在友方回合|友方回合中/.test(c))return G.turn===w;
  if(/若是敌方回合/.test(c))return G.turn!==w;
  if(/若本回合部署过单位/.test(c))return (me._turnDeploys||0)>0;
  if(/若是本回合部署的第一个单位|若是本回合唯一部署的单位|本单位是本回合唯一部署的单位/.test(c))return !!(srcCard&&srcCard._deployedThisTurn&&me._turnDeploys===1);
  if(/若是本回合使用的第一张指令/.test(c))return (me.orderCount||0)===1;
  if(/若本回合没有单位被消灭/.test(c))return (me._turnDeaths||0)===0&&(opp._turnDeaths||0)===0;
  if(/若本回合友方对敌方总部造成过伤害|此前敌方总部受到过伤害/.test(c))return ((me._hqDmgDealtThisTurn||0)>0)||((me._hqDmgDealtTotal||0)>0);
  if(/若本回合使用过晴天牌或降雨牌/.test(c))return (me._turnSunny||0)>0||(me._turnRainy||0)>0;
  if(/若本回合使用过晴天/.test(c))return (me._turnSunny||0)>0;
  if(/若本回合使用过降雨|若本回合使用过.*天气/.test(c))return (me._turnRainy||0)>0;
  if(/若本回合使用过.*牌/.test(c))return (me._turnCards||0)>0;
  if(/若.*回合/.test(c)&&/本回合/.test(c))return true;
  if(/若友方先手/.test(c))return (G._firstPlayer||w)==='player'?w==='player':w===G._firstPlayer;
  if(/若本回合本单位消灭过敌方单位/.test(c))return !!(source&&(source._killsThisTurn||0)>0);
  if(/若上回合友方部署过英国步兵/.test(c))return (me._lastTurnBritInf||0)>0;
  if(/若上回合没有被攻击/.test(c))return !(me._lastTurnAttacked||0);
  if(/若本局对战中?友方失去的指挥点槽数不小于\s*(\d+)/.test(c))return (me._slotsLostTotal||0)>=+c.match(/不小于\s*(\d+)/)[1];
  // —— 前线/站位 ——
  if(/若友方占领了前线/.test(c))return G.frontOwner===w;
  if(/若前线有友方美国单位/.test(c))return my.some(u=>zoneOf(u)==='front'&&u.f===5);
  if(/若前线有友方日本单位/.test(c))return my.some(u=>zoneOf(u)==='front'&&u.f===3);
  if(/若前线有友方单位/.test(c))return my.some(u=>zoneOf(u)==='front');
  if(/若前线没有敌方单位/.test(c))return !en.some(u=>zoneOf(u)==='front');
  if(/若前线有敌方单位/.test(c))return en.some(u=>zoneOf(u)==='front');
  if(/若前线没有单位/.test(c))return !G.front.length;
  if(/在前线/.test(c))return tg?zoneOf(tg)==='front':my.some(u=>zoneOf(u)==='front');
  if(/在支援阵线/.test(c))return tg?(zoneOf(tg)!=='front'&&zoneOf(tg)!=null):my.some(u=>zoneOf(u)!=='front'&&zoneOf(u)!=null);
  // —— 总部防御力 ——
  if(/若友方总部比敌方总部防御力高\s*(\d+)\s*点或以上/.test(c))return me.hq>=opp.hq+ +c.match(/高\s*(\d+)/)[1];
  if(/友方总部防御力大于敌方总部/.test(c))return me.hq>opp.hq;
  if(/友方总部防御力小于敌方总部/.test(c))return me.hq<opp.hq;
  let hqM=c.match(/友方总部防御力大于\s*(\d+)/);if(hqM)return me.hq>+hqM[1];
  hqM=c.match(/友方总部防御力(?:不大于|小于等于|至多)\s*(\d+)/);if(hqM)return me.hq<=+hqM[1];
  hqM=c.match(/友方总部防御力小于\s*(\d+)/);if(hqM)return me.hq<+hqM[1];
  // —— 指挥点/槽 ——
  let km=c.match(/(?:剩余指挥点数?|指挥点)不小于\s*(\d+)/);if(km)return me.kredit>=+km[1];
  km=c.match(/(?:剩余指挥点数?|指挥点)(?:不大于|小于等于|至多)\s*(\d+)/);if(km)return me.kredit<=+km[1];
  km=c.match(/指挥点槽数?(不大于|小于等于|至多|小于)\s*(\d+)/);if(km)return /不大于|小于等于|至多/.test(km[1])?me.kmax<=+km[2]:me.kmax<+km[2];
  km=c.match(/指挥点槽数?(不小于|大于等于|至少|大于)\s*(\d+)/);if(km)return /不小于|大于等于|至少/.test(km[1])?me.kmax>=+km[2]:me.kmax>+km[2];
  // —— 手牌/卡组 ——
  if(/若没有友方“([^”]+)”/.test(c)){const nm=c.match(/没有友方“([^”]+)”/)[1];return !my.some(u=>u.n===nm);}
  if(/(?:若友方没有手牌|若没有手牌)/.test(c)&&!/最右侧|最左侧/.test(c))return me.hand.length===0;
  if(/若友方手牌数小于敌方/.test(c))return me.hand.length<opp.hand.length;
  if(/若手牌数小于\s*(\d+)/.test(c))return me.hand.length<+c.match(/小于\s*(\d+)/)[1];
  if(/若卡组顶是偶数花费的牌/.test(c)){const t=me.deck[me.deck.length-1];return !!t&&(t.c||0)%2===0;}
  if(/若卡组顶是海军牌|友方卡组顶是海军牌/.test(c))return me.deck.length>0&&(_isNavyCard(me.deck[me.deck.length-1])||me.topNavy);
  if(/若卡组顶的单位|卡组顶是单位/.test(c)){const t=me.deck[me.deck.length-1];return !!t&&t.t!=='order'&&t.t!=='counter';}
  if(/若在卡组中的回合数不小于\s*(\d+)/.test(c))return !!(srcCard&&(srcCard._deckTurns||0)>=+c.match(/不小于\s*(\d+)/)[1]);
  if(/若是最右侧手牌/.test(c))return !!(srcCard&&srcCard._rightmostInHand);
  if(/若不是最右侧手牌/.test(c))return !(srcCard&&srcCard._rightmostInHand);
  if(/若从手中最左侧部署|若从手中最左侧使用/.test(c))return !!(srcCard&&(srcCard._fromLeft||dc.fromLeft));
  if(/若从手中最右侧部署|若从手中最右侧使用/.test(c))return !!(srcCard&&(srcCard._fromRight||dc.fromRight));
  if(/若在场上/.test(c))return !!(srcCard&&zoneOf(srcCard));
  if(/若在手牌中|若本单位在手中/.test(c))return !!(srcCard&&me.hand.includes(srcCard));
  // —— 友方/敌方单位统计 ——
  const cntM=c.match(/若友方单位数?(?:不小于|大于等于|至少)\s*(\d+)/);if(cntM)return my.length>=+cntM[1];
  const cntL=c.match(/若友方单位数?(?:不大于|小于等于|至多|小于)\s*(\d+)/);if(cntL)return my.length<=+cntL[1];
  if(/若友方单位数大于敌方单位/.test(c))return my.length>en.length;
  if(/若友方单位数不大于敌方单位/.test(c))return my.length<=en.length;
  if(/若敌方单位数不小于\s*(\d+)/.test(c))return en.length>=+c.match(/不小于\s*(\d+)/)[1];
  if(/若有其他攻击力不小于\s*(\d+)\s*的友方单位/.test(c))return my.some(u=>u!==srcCard&&atkOf(u)>=+c.match(/不小于\s*(\d+)/)[1]);
  if(/若有攻击力不小于\s*(\d+)\s*的友方轰炸机/.test(c))return my.some(u=>u.t==='bomber'&&atkOf(u)>=+c.match(/不小于\s*(\d+)/)[1]);
  if(/若有攻击力不小于\s*(\d+)\s*的友方单位/.test(c))return my.some(u=>atkOf(u)>=+c.match(/不小于\s*(\d+)/)[1]);
  if(/若有其他友方山地单位/.test(c))return my.some(u=>u!==srcCard&&rawAb(u,'alpine'));
  if(/若有其他友方单位攻击过/.test(c))return my.some(u=>u!==srcCard&&u.attacks>0);
  if(/若是唯一友方单位|本单位是唯一友方单位/.test(c))return my.length===1&&my[0]===srcCard;
  if(/若有单位被消灭|若有友方单位被消灭/.test(c))return (me._turnDeaths||0)>0||!!me.lastDeadFriendly;
  if(/若有友方突击队/.test(c))return my.some(u=>/突击队/.test(u.n||'')||/突击队/.test(u.e||''));
  if(/若有友方战斗机/.test(c))return my.some(u=>u.t==='fighter');
  if(/若有友方轰炸机或战斗机/.test(c))return my.some(u=>u.t==='bomber'||u.t==='fighter');
  if(/若有友方轰炸机/.test(c))return my.some(u=>u.t==='bomber');
  if(/若有友方空军/.test(c))return my.some(u=>isAir(u));
  if(/若有友方坦克或步兵/.test(c))return my.some(u=>u.t==='tank'||u.t==='inf');
  if(/若有友方坦克/.test(c))return my.some(u=>u.t==='tank');
  if(/若有友方步兵/.test(c))return my.some(u=>u.t==='inf');
  if(/若有友方美国单位/.test(c))return my.some(u=>u.f===5);
  if(/若有友方非苏联单位/.test(c))return my.some(u=>u.f!==4);
  if(/若有友方动员单位/.test(c))return my.some(u=>rawAb(u,'mobilize')&&u.mobActive!==false&&!u.suppressed);
  if(/若有友方守护单位/.test(c))return my.some(u=>hasAb(u,'guard'));
  if(/若有敌方闪击单位/.test(c))return en.some(u=>hasAb(u,'blitz'));
  if(/若没有敌方空军/.test(c))return !en.some(u=>isAir(u));
  if(/若有敌方空军/.test(c))return en.some(u=>isAir(u));
  if(/若没有敌方单位/.test(c))return en.length===0;
  if(/若敌方没有部署单位|敌方没有部署单位/.test(c))return !(opp._turnDeploys||0);
  if(/若敌方手中有明牌/.test(c))return opp.hand.some(x=>(x.knownTo||[]).includes(w));
  if(/明牌/.test(c))return _knownCards(w).length>0;
  if(/若有友方单位/.test(c)||/有友方单位/.test(c))return my.length>0;
  if(/有友方突击队/.test(c))return my.some(u=>/突击队/.test(u.n||''));
  if(/有友方战斗机/.test(c))return my.some(u=>u.t==='fighter');
  // —— 目标单位属性 ——
  if(/若其已被压制|若其被压制|被压制/.test(c))return !!(tg&&tg.pinned);
  if(/若被守护/.test(c)&&tg){
    const z=zoneOf(tg);const line=z==='front'?G.front:(z?sideOf(tg.owner).support:[]);const i=line.indexOf(tg);
    return (i>0&&hasAb(line[i-1],'guard'))||(i>=0&&i<line.length-1&&hasAb(line[i+1],'guard'))||(z!=='front'&&line.some(u=>u!==tg&&hasAb(u,'guard')));
  }
  if(/若其没有相邻单位/.test(c)&&tg){
    const z=zoneOf(tg);const line=z==='front'?G.front:(z?sideOf(tg.owner).support:[]);const i=line.indexOf(tg);
    return line.length<=1||(i===0&&!line[1])||(i===line.length-1&&!line[i-1]);
  }
  if(/若其当回合没有攻击/.test(c)&&tg)return !(tg.attacks>0);
  if(/若是烟幕单位/.test(c))return !!(tg&&hasAb(tg,'smokescreen'));
  if(/若是中立守护单位/.test(c))return !!(tg&&tg.f===11&&hasAb(tg,'guard'));
  if(/若其对战词条数不小于\s*(\d+)/.test(c)&&tg){
    const kws=['blitz','guard','smokescreen','fury','ambush','shock','heavyArmor1','heavyArmor2','heavyArmor3','mobilize','salvage','bond','alpine','covert','pincer','intel1','intel2','intel3'];
    return (tg.b||[]).filter(k=>kws.includes(k)).length>=+c.match(/不小于\s*(\d+)/)[1];
  }
  if(/若其攻击力大于友方指挥点槽数/.test(c))return !!(tg&&atkOf(tg)>me.kmax);
  if(/若其攻击力不大于友方指挥点槽数/.test(c))return !!(tg&&atkOf(tg)<=me.kmax);
  if(/若其具有唯一最高的攻击力/.test(c)&&tg)return my.every(u=>u===tg||atkOf(u)<atkOf(tg));
  if(/若其花费不大于\s*(\d+)/.test(c))return !!(tg&&(tg.c||0)<=+c.match(/不大于\s*(\d+)/)[1]);
  if(/若其行动花费为\s*0/.test(c))return !!(tg&&effOp(tg)===0);
  if(/若其具有协力/.test(c))return !!(tg&&(tg.b||[]).includes('bond'));
  if(/若其具有闪击/.test(c))return !!(tg&&hasAb(tg,'blitz'));
  if(/若其具有动员/.test(c))return !!(tg&&rawAb(tg,'mobilize')&&tg.mobActive!==false);
  if(/若是谢尔曼/.test(c))return /谢尔曼/.test((tg&&tg.n)||'');
  if(/若是山地|若为山地/.test(c))return !!(tg&&rawAb(tg,'alpine'));
  if(/若是老兵/.test(c))return !!(tg&&(tg.veteran||(source&&source.veteran)));
  if(/若是坦克/.test(c))return !!(tg&&tg.t==='tank');
  if(/若是空军/.test(c))return !!(tg&&isAir(tg));
  if(/若是步兵/.test(c))return !!(tg&&tg.t==='inf');
  if(/若是炮兵/.test(c))return !!(tg&&tg.t==='art');
  if(/若是单位/.test(c))return !!(tg&&tg.t!=='order'&&tg.t!=='counter');
  if(/若是总部/.test(c))return false;
  if(/若是澳新军团牌|若是澳新牌/.test(c))return !!(srcCard&&srcCard.f===10);
  if(/若是被返回卡组/.test(c))return !!(st&&st.lastRemovedCard&&st.removedToDeck);
  if(/若是友方单位|若是友方/.test(c))return tg?tg.owner===w:true;
  if(/若是敌方单位|若是敌方/.test(c))return tg?tg.owner!==w:false;
  if(/若本单位不是海军/.test(c))return !_isNavyCard(srcCard);
  if(/若本单位是本局对战中友方部署的第一张/.test(c)){
    const nm=(c.match(/“([^”]+)”/)||[])[1]||'';
    me._namedDeploy=me._namedDeploy||{};
    if(/第一张/.test(c)&&srcCard&&srcCard.n===nm&&!me._namedDeploy[nm]){me._namedDeploy[nm]=1;return true;}
    return false;
  }
  if(/若其攻击力不大于\s*(\d+)/.test(c))return !!(tg&&atkOf(tg)<=+c.match(/不大于\s*(\d+)/)[1]);
  if(/若其攻击力不小于\s*(\d+)/.test(c))return !!(tg&&atkOf(tg)>=+c.match(/不小于\s*(\d+)/)[1]);
  if(/若攻击力不小于\s*(\d+)/.test(c))return !!(tg&&atkOf(tg)>=+c.match(/不小于\s*(\d+)/)[1]);
  if(/若攻击力大于\s*(\d+)/.test(c))return !!(tg&&atkOf(tg)>+c.match(/大于\s*(\d+)/)[1]);
  if(/若攻击力不大于\s*(\d+)/.test(c))return !!(tg&&atkOf(tg)<=+c.match(/不大于\s*(\d+)/)[1]);
  if(/若此前其攻击力不小于\s*(\d+)/.test(c))return !!(tg&&((tg._prevAtk||atkOf(tg))>=+c.match(/不小于\s*(\d+)/)[1]));
  if(/若已受伤|若其已受伤|若其受伤/.test(c))return tg?_isDamaged(tg):my.some(u=>_isDamaged(u));
  if(/若未受伤/.test(c))return tg?!_isDamaged(tg):true;
  if(/若具有/.test(c)){const k=c.match(/若具有([^，,。]+)/);if(k&&tg)return hasAb(tg,keyOfAb(k[1]));}
  if(/若是/.test(c))return true;
  if(/费用|花费为\s*0/.test(c))return !!(tg&&effCost(tg)===0);
  return true;
}
function keyOfAb(cn){
  if(/闪击/.test(cn))return 'blitz';
  if(/守护/.test(cn))return 'guard';
  if(/烟幕/.test(cn))return 'smokescreen';
  if(/奋战/.test(cn))return 'fury';
  if(/伏击/.test(cn))return 'ambush';
  if(/冲击/.test(cn))return 'shock';
  if(/动员/.test(cn))return 'mobilize';
  if(/收缴/.test(cn))return 'salvage';
  if(/隐蔽/.test(cn))return 'covert';
  if(/协力/.test(cn))return 'bond';
  if(/情报\s*3/.test(cn))return 'intel3';
  if(/情报\s*2/.test(cn))return 'intel2';
  if(/情报/.test(cn))return 'intel1';
  if(/重甲\s*3/.test(cn))return 'heavyArmor3';
  if(/重甲\s*2/.test(cn))return 'heavyArmor2';
  if(/重甲/.test(cn))return 'heavyArmor1';
  return '';
}
function _intelLv(c){const b=(c&&c.b)||[];return b.includes('intel3')?3:b.includes('intel2')?2:b.includes('intel1')?1:0;}
function _drawFiltered(s,filterFn,count){
  let got=0;
  for(let i=0;i<(count||1);i++){
    let idx=-1;
    for(let j=s.deck.length-1;j>=0;j--){if(filterFn(s.deck[j])){idx=j;break;}}
    if(idx<0)break;
    const card=s.deck.splice(idx,1)[0];
    if(s.hand.length<9)s.hand.push(card);else s.discard.push(card);
    got++;
  }
  return got;
}
function _drawFilterFromText(s,filterText){
  const f=normText(filterText||'');
  if(!f||/^(?:牌|卡牌)?$/.test(f))return -1;
  let fn=null;
  if(/隐蔽单位/.test(f))fn=c=>c.t!=='order'&&c.t!=='counter'&&(c.b||[]).includes('covert');
  else if(/突击队/.test(f))fn=c=>/突击队/.test(c.n||'');
  else if(/喷火/.test(f))fn=c=>/喷火/.test(c.n||'');
  else if(/单位/.test(f))fn=c=>c.t!=='order'&&c.t!=='counter';
  else if(/指令/.test(f))fn=c=>c.t==='order';
  else if(/空军/.test(f))fn=c=>isAir(c);
  else if(/陆军/.test(f))fn=c=>c.t==='inf'||c.t==='tank'||c.t==='art';
  else if(/坦克/.test(f))fn=c=>c.t==='tank';
  else if(/步兵/.test(f))fn=c=>c.t==='inf';
  else if(/炮兵/.test(f))fn=c=>c.t==='art';
  else if(/海军/.test(f))fn=c=>_isNavyCard(c)||/海军/.test(c.e||'');
  else if(/日本|德国|英国|美国|苏联|法国|意大利|波兰|芬兰/.test(f)){
    const nat=Object.entries(NATIONS).find(([k,v])=>f.includes(v));
    if(nat)fn=c=>c.f===+nat[0];
  }
  else if(/反制/.test(f))fn=c=>c.t==='counter';
  else if(/\u201c/.test(f)||/“/.test(f)){const nm=(f.match(/“([^”]+)”/)||[])[1];if(nm)fn=c=>c.n===nm;}
  if(!fn)return -1;
  const n=_drawFiltered(s,fn,1);
  return n;
}
function _toHand(s,card){
  if(!card)return;
  if(s.hand.length<9)s.hand.push(card);else s.discard.push(card);
}
function _removeKw(card,kw){
  if(!card)return;
  if(card.b)card.b=card.b.filter(x=>x!==kw);
  if(kw==='bond'&&card.e&&/协力/.test(card.e)){
    card.e=card.e.replace(/使其获得协力|获得协力/g,'').replace(/，?失去协力/g,'').trim();
  }
}
function _addKwToCard(card,kw){
  if(!card)return;
  card.b=card.b||[];
  if(kw==='heavyArmor1'||kw==='heavyArmor2'||kw==='heavyArmor3'){
    card.b=card.b.filter(x=>!/^heavyArmor/.test(x));card.b.push(kw);
  }else if(!card.b.includes(kw))card.b.push(kw);
}
function _applyCardMods(cards,mod,applyUnitNow){
  const list=(cards||[]).filter(Boolean);
  if(!list.length)return;
  const m=normText(mod||'');
  if(!m)return;
  for(const c of list){
    const isU=c.t!=='order'&&c.t!=='counter'&&!c.owner;
    if(/花费为\s*0/.test(m)){
      if(isU||applyUnitNow){c.costMod=-(effCost(c));}
      else c.costMod=-(effCost(c));
    }
    let mr=m.match(/花费\s*([-+])\s*(\d+)/);
    if(mr&&!/行动花费/.test(m.slice(Math.max(0,m.indexOf(mr[0])-2),m.indexOf(mr[0])+6))){
      c.costMod=(c.costMod||0)+(mr[1]==='-'?-1:1)*(+mr[2]);
    }
    if(/行动花费为\s*0/.test(m)){
      if(c.owner){c.opMod=-(effOp(c));}
      else{c.opMod=-(c.o==null?1:c.o);c.oBase=0;}
    }
    mr=m.match(/行动花费\s*([-+])\s*(\d+)/);
    if(mr){c.opMod=(c.opMod||0)+(mr[1]==='-'?-1:1)*(+mr[2]);}
    // 数值
    const both=m.match(/\+(\d+)\s*\+\s*(\d+)|数值\s*\+(\d+)|所有数值\s*\+(\d+)/);
    if(both){
      const a=+(both[1]||both[3]||1),d=+(both[2]||both[3]||1);
      if(c.owner){c.buffA=(c.buffA||0)+a;c.buffD=(c.buffD||0)+d;}
      else{c.a=(c.a||0)+a;c.d=(c.d||0)+d;if(c.fresh){c.fresh.a=c.a;c.fresh.d=c.d;}}
    }
    let ma=m.match(/\+(\d+)\s*攻击力/);if(ma){if(c.owner)c.buffA=(c.buffA||0)+ +ma[1];else{c.a=(c.a||0)+ +ma[1];if(c.fresh)c.fresh.a=c.a;}}
    let md=m.match(/\+(\d+)\s*防御力/);if(md){if(c.owner)c.buffD=(c.buffD||0)+ +md[1];else{c.d=(c.d||0)+ +md[1];if(c.fresh)c.fresh.d=c.d;}}
    ma=m.match(/-(\d+)\s*攻击力/);if(ma&&!both){if(c.owner)c.buffA=(c.buffA||0)- +ma[1];else{c.a=Math.max(0,(c.a||0)- +ma[1]);if(c.fresh)c.fresh.a=c.a;}}
    md=m.match(/-(\d+)\s*防御力/);if(md&&!both){if(c.owner)c.buffD=(c.buffD||0)- +md[1];else{c.d=Math.max(0,(c.d||0)- +md[1]);if(c.fresh)c.fresh.d=c.d;}}
    // 关键词
    const kwList=[['闪击','blitz'],['守护','guard'],['烟幕','smokescreen'],['奋战','fury'],['伏击','ambush'],['冲击','shock'],['动员','mobilize'],['收缴','salvage'],['隐蔽','covert'],['协力','bond']];
    for(const [cn,en] of kwList){
      if(new RegExp('失去[^，。]*'+cn).test(m)||new RegExp('失去'+cn).test(m))_removeKw(c,en);
      if(new RegExp('获得[^：:“”"]*'+cn).test(m)&&!/失去/.test(m.slice(0,m.indexOf(cn))))_addKwToCard(c,en);
    }
    const ha=m.match(/\+?(\d+)\s*重甲|获得\s*(\d+)?\s*重甲/);
    if(ha){const n=+ (ha[1]||ha[2]||1);_addKwToCard(c,'heavyArmor'+Math.min(3,Math.max(1,n)));}
    const intel=m.match(/获得情报\s*(\d+)|获得\s*(\d+)\s*点?情报/);
    if(intel){const n=Math.min(3,+(intel[1]||intel[2]||1));_addKwToCard(c,'intel'+n);}
    // 获得：“...”
    const grant=m.match(/获得[：:]\s*[“"']([\s\S]*?)[”"']\s*[。]?$/);
    if(grant&&grant[1]){
      let gt=normText(grant[1]);
      if(/^使用时/.test(gt)){
        c.grantedOnPlay=(c.grantedOnPlay?c.grantedOnPlay+' ':'')+gt.replace(/^使用[时后][，,：:]?\s*/,'');
      }else{
        c.e=((c.e||'')?c.e+'\n':'')+gt;
      }
      if(c.owner){c._refreshGranted=true;}
    }
  }
}

/* ---------- 5. 效果结算入口 ---------- */
function _maskQuotes(t){return String(t||'').replace(/“[^”]*”/g,'“□”').replace(/"[^"]*"/g,'"□"').replace(/‘[^’]*’/g,'‘□’');}
function _splitClauses(s){
  const out=[];let cur='',q=null;
  for(let i=0;i<s.length;i++){
    const ch=s[i];
    if(q){cur+=ch;if(ch===q)q=null;continue;}
    if(ch==='“'){q='”';cur+=ch;continue;}
    if(ch==='「'){q='」';cur+=ch;continue;}
    if(ch===','||ch==='，'){if(cur.trim())out.push(cur.trim());cur='';continue;}
    if(s.startsWith('然后',i)){if(cur.trim())out.push(cur.trim());cur='';i++;continue;}
    if(ch==='并'||ch==='且'){
      const rest=s.slice(i+1);
      if(/^(?:将|对|使|抽|造|消|压|抑|获|弃|洗|移|召|置|加|回|翻|触|额外|随机|完全修复|修复|消灭|压制|抑制)/.test(rest)){
        if(cur.trim())out.push(cur.trim());cur='';continue;
      }
    }
    cur+=ch;
  }
  if(cur.trim())out.push(cur.trim());
  return out;
}
function resolveRaw(text,side,source,ctx){
  if(!G)return false;
  let t=normText(text);if(!t)return false;
  t=t.replace(/^(?:部署|亡计|揭示)[：:]\s*/,'').trim();
  if(!t)return false;
  const w=side===G.P?'player':'enemy';
  const c=ctx||{};
  // 钳击：未配对时忽略
  if(/^钳击[：:]/.test(t)){
    if(!(source&&source.owner&&source.pincerMate))return false;
    t=t.replace(/^钳击[：:]\s*/,'').trim();
  }
  // ===== 抉择 =====
  const ci=t.search(/抉择[：:]/);
  if(ci>=0){
    const before=t.slice(0,ci).trim().replace(/[，,]$/,'');
    const after=t.slice(ci);
    if(before){try{resolveRaw(before,side,source,c);}catch(e){console.error(e);}}
    _handleChoice(after,side,source,c);
    return true;
  }
  // ===== 逐句结算 =====
  let acted=false;
  const st={added:[],drawn:[],targets:[],lastTarget:null,lastKilled:[],lastOverflow:0,lastDiscarded:null,lastRepaired:0,lastDrawn:null,lastRemovedCard:null,lastRemovedObj:null,copiedCost:0,shuffledNavy:0,tempTurn:false,deployCtx:c};
  const sents=splitTop(t,'。\n').map(x=>x.trim()).filter(Boolean);
  for(let sent of sents){
    if(/^所有单位无法被修复$/.test(sent))continue;
    if(/^钳击[：:]/.test(sent)){
      if(!(source&&source.owner&&source.pincerMate))continue;
      sent=sent.replace(/^钳击[：:]\s*/,'');
    }
    // 下个友方回合开始时
    if(/下个(?:友方|我方)?回合开始时/.test(sent)&&/返回战场/.test(sent)){
      const pre=sent.split(/下个(?:友方|我方)?回合开始时/)[0].replace(/[，,]$/,'').trim();
      if(pre){try{resolveRaw(pre,side,source,c);}catch(e){}}
      if(st.lastRemovedObj&&st.lastRemovedObj.uid!=null){
        const s=sideOf(w);s.pending=s.pending||[];s.pending.push({type:'return',unit:st.lastRemovedObj,owner:w});
        log(st.lastRemovedObj.n+' 将在下个回合开始时返回战场');st.lastRemovedObj=null;
      }
      continue;
    }
    if(/^下个(?:友方|我方)?回合开始时/.test(sent)){queueDelayed(w,sent,source);continue;}
    // 每修复 1 个，抽 N 张
    let mfix=sent.match(/^每修复\s*1\s*个[，,]?\s*抽\s*(\d+)\s*张/);
    if(mfix){
      const n=Math.min(9,(st.lastRepaired||0)*(+mfix[1]||1));
      for(let i=0;i<n;i++)drawOne(side);
      log('每修复 1 个抽 '+mfix[1]+' 张 → 共 '+n+' 张');acted=true;continue;
    }
    // 每有 1 个…，重复
    const upM=sent.match(/^上个友方回合结束后[，,]\s*/);
    if(upM)sent=sent.replace(/^上个友方回合结束后[，,]\s*/,'');
    const pm=sent.match(/^每有\s*1\s*个([^，。]*)[，,]\s*(.+)$/);
    if(pm){
      let cnt=0;
      if(upM&&/被消灭/.test(sent))cnt=sideOf(w).lastTurnDeaths||0;
      else cnt=_countGroup(pm[1],w,side);
      for(let i=0;i<cnt&&i<10;i++){try{resolveRaw(pm[2],side,source,c);}catch(e){}}
      acted=cnt>0||acted;continue;
    }
    const pieces=_splitClauses(sent);
    let cond=null,neg=false;
    for(let pi=0;pi<pieces.length;pi++){
      let p=pieces[pi].trim();
      if(!p)continue;
      // 本回合 作用域
      if(/^(?:本回合|直到回合结束|直到你的下个回合|直到下个友方回合)$/.test(p)){st.tempTurn=true;continue;}
      // 条件片段
      if(/^(若|如果)/.test(p)&&!/^若干/.test(p)){
        const hasEff=/(?:造成\s*\d|抽\s*\d+\s*张|将\s*\d+\s*[张个]|使\s*\d+\s*个|对\s*\d+\s*个|获得\s*[+-]?\d|加入(?:手牌|手中)|洗入卡组|召唤|召集\s*\d)/.test(p)&&!/将其?消灭/.test(p);
        if(!hasEff){cond=p;neg=false;continue;}
      }
      if(/^否则/.test(p)){
        neg=!neg;
        p=p.replace(/^否则[，,]?/,'').trim();
        if(!p)continue;
      }
      if(/^若是明牌/.test(p)){
        const isKnown=st.lastDiscarded?((st.lastDiscarded.knownTo||[]).includes(w)):_knownCards(w).length>0;
        cond=null;
        if(!isKnown)continue;
        p=p.replace(/^若是明牌[，,]?/,'').trim();
        if(!p)continue;
      }
      if(cond){
        const ok=_evalCondition(cond,w,side,source,st.lastTarget||source,st);
        if(ok===neg)continue;
      }
      try{
        if(_applyClause(p,w,side,source,c,st))acted=true;
      }catch(e){console.error('resolveRaw clause:',p,e);}
    }
    st.tempTurn=false;
  }
  return acted;
}
function _handleChoice(after,side,source,ctx){
  const w=side===G.P?'player':'enemy';
  const sent=firstSentence(after);
  const rest=after.slice(sent.length).trim();
  let clause=sent.replace(/^抉择[：:]\s*/,'').replace(/[。\n]+$/,'').trim();
  const bothM=(sent+' '+rest).match(/若有([^，。]+?)[，,]?\s*两项都触发/);
  // —— 特殊模板 ——
  // 1) 对 1 个 或 2 个单位造成 N 点伤害
  let m=clause.match(/^对\s*1\s*个\s*或\s*2\s*个单位造成\s*(\d+)\s*点(?:对战)?伤害/);
  if(m){
    const dmg=+m[1];
    const run=(n)=>{
      const txt=`对 ${n} 个单位造成 ${dmg} 点伤害`;
      if(w==='player'){
        requestTargets(txt,w,source,n,(picks)=>{
          G.selTargets=picks.map(u=>u.uid);
          try{resolveRaw(txt,side,source,ctx);}finally{G.selTargets=[];}
          render();
        });
      }else{
        const picks=_autoPickTargets(txt,w,source,n);G.selTargets=picks.map(u=>u.uid);
        try{resolveRaw(txt,side,source,ctx);}finally{G.selTargets=[];}
      }
    };
    const choose=(n)=>{const t=n===1?'对 1 个单位造成 '+dmg+' 点伤害':'对 2 个单位造成 '+dmg+' 点伤害';
      if(w==='player'){const picks=n===1?null:null;requestTargets(t,w,source,n,(ps)=>{G.selTargets=ps.map(u=>u.uid);try{resolveRaw(t,side,source,ctx);}finally{G.selTargets=[];}render();});}
      else{const ps=_autoPickTargets(t,w,source,n);G.selTargets=ps.map(u=>u.uid);try{resolveRaw(t,side,source,ctx);}finally{G.selTargets=[];}}};
    if(w==='player')openChoice('抉择 · 敌后打击',['对 1 个单位造成 '+dmg+' 点伤害','对 2 个单位造成 '+dmg+' 点伤害'],i=>choose(i===0?1:2));
    else choose(Math.random()<.5?1:2);
    return;
  }
  // 2) 对空军 或 坦克造成双倍伤害
  if(/^对空军\s*或\s*坦克造成双倍伤害/.test(clause)){
    const apply=(mode)=>{if(source&&source.owner){source.doubleVs=mode;log(source.n+'：对'+(mode==='air'?'空军':'坦克')+'造成双倍伤害');toast('◎ '+(mode==='air'?'对空军':'对坦克')+'双倍伤害');}};
    if(w==='player')openChoice('抉择 · 120 毫米高射炮',['对空军造成双倍伤害','对坦克造成双倍伤害'],i=>apply(i===0?'air':'tank'));
    else apply('tank');
    return;
  }
  // 3) 妥协：双方进行两次
  if(/双方进行两次/.test(clause)){
    const runA=()=>{resolveRaw('抽 1 张牌，使总部获得 +3 防御力',side,source,ctx);};
    const runB=()=>{for(let k=0;k<2;k++){drawOne(G.P);drawOne(G.E);G.P.hq+=3;G.E.hq+=3;}log('双方各抽 2 张牌，总部各获得 +6 防御力');};
    if(w==='player')openChoice('抉择 · 妥协',['抽 1 张牌，使总部获得 +3 防御力','双方进行两次'],i=>{i===0?runA():runB();render();});
    else(runA());
    return;
  }
  // 4) 盟军研发成果
  if(/美国或英国指令\s*或\s*单位/.test(clause)){
    const add=(isUnit)=>{
      if(isUnit){resolveRaw('随机将 1 张花费不小于 7 的美国或英国单位加入手牌',side,source,ctx);}
      else{resolveRaw('随机将 1 张花费不小于 7 的美国或英国指令加入手牌',side,source,ctx);}
    };
    if(w==='player')openChoice('抉择 · 盟军研发成果',['随机将 1 张花费不小于 7 的美国或英国指令加入手牌','随机将 1 张花费不小于 7 的美国或英国单位加入手牌'],i=>{add(i===1);render();});
    else add(false);
    return;
  }
  // 5) 通用：A 或 B
  let A,B;
  const parts=clause.split(' 或 ');
  if(parts.length>=2){A=parts[0].trim();B=parts.slice(1).join(' 或 ').trim();}
  else{
    const k=clause.indexOf('或');
    if(k<0){resolveRaw(clause,side,source,ctx);return;}
    A=clause.slice(0,k).trim();B=clause.slice(k+1).trim();
  }
  const norm=_normalizeChoice(A,B,clause);
  A=norm[0];B=norm[1];
  // 两项都触发
  if(bothM){
    if(_evalCondition(bothM[1],w,side,source,source,null)){
      const combined=A+' '+B;
      const doBoth=(targets)=>{
        if(targets&&targets.length)G.selTargets=targets.map(u=>u.uid);
        try{resolveRaw(A,side,source,ctx);resolveRaw(B,side,source,ctx);}finally{G.selTargets=[];}
        render();
      };
      if(needTarget(A)||needTarget(B)){
        requestTargets(A+B,w,source,Math.max(targetCount(A),targetCount(B)),doBoth);
      }else doBoth([]);
      return;
    }
  }
  const exec=(opt)=>{
    if(needTarget(opt)){
      if(w==='player')openTargetChoice(opt,w,source,targetCount(opt),()=>render());
      else{
        const picks=_autoPickTargets(opt,w,source,targetCount(opt));
        G.selTargets=picks.map(u=>u.uid);
        try{resolveRaw(opt,side,source,ctx);}finally{G.selTargets=[];}
        cleanupDead();render();
      }
    }else{
      resolveRaw(opt,side,source,ctx);
      cleanupDead();render();
    }
  };
  if(w==='player'){
    openChoice('抉择 · 选择一项',[A,B],i=>{sfx('click');exec(i===0?A:B);});
  }else{
    // AI 简易抉择：偏好对敌方造成伤害/消灭/压制；否则选第一项
    const score=s=>{let v=0;if(/造成\s*\d+|消灭|压制|抑制|伤害/.test(s))v+=2;if(/抽|加入手牌|获得\s*\+|召集/.test(s))v+=1;return v;};
    let i=score(B)>score(A)?1:0;
    if(/造成\s*\d+|消灭/.test(A)&&/消灭所有单位|对所有单位/.test(A))i=1;
    exec((i===0?A:B).trim());
  }
}
function _normalizeChoice(A,B,full){
  let a=A.trim(),b=B.trim();
  // 消灭所有奇数花费 或 所有偶数花费的单位
  if(/^消灭/.test(a)){
    const sm=b.match(/(的(?:单位|牌|卡牌|友方单位|敌方单位|目标))$/);
    if(sm&&!/^(?:将|使|对|抽|消|压|抑|修|完|召|获|移|揭|随|本|双|弃|洗|置|加)/.test(b)){
      if(!a.endsWith(sm[1]))a+=sm[1];
      b='消灭'+b;
    }
  }
  // 对空军 或 坦克造成...
  if(/^对/.test(a)&&/造成/.test(b)&&!/造成/.test(a)){
    const tail=b.slice(b.indexOf('造成'));
    a=a+tail;
    if(!/^对/.test(b))b='对'+b;
  }
  // 引用尾缀（将 1 张“X” 或 1 张“Y”加入手牌/洗入卡组）
  if(/[”"']$/.test(a)){
    const idx=b.search(/[”"']/);
    if(idx>=0){
      const tail=b.slice(idx+1).trim();
      if(tail){
        a=a+tail;
        if(!/^(?:将|使|对|抽|消|压|抑|修|完|召|获|移|揭|随|本|双|弃|洗|置|加|随)/.test(b))b='将 '+b;
      }
    }
  }
  const hasV=s=>/^(?:将|使|对|抽|造|消|压|抑|修|完|召|获|移|揭|随|本回合|双方|预报|移除|转换|弃|洗|置|加|回|翻)/.test(s);
  if(!hasV(b)){
    if(/^\+|^\d/.test(b)||/^(?:闪击|守护|烟幕|奋战|伏击|冲击|动员|收缴|隐蔽|协力|重甲|情报)/.test(b)){
      if(/获得/.test(a)){
        const shared=a.slice(0,a.lastIndexOf('获得')+2);
        b=shared+(/^[+]/.test(b)||/^\d/.test(b)?' ':'')+b;
      }else if(/具有/.test(a)){
        const shared=a.slice(0,a.indexOf('具有')+2);
        b=shared+' '+b;
      }else if(/^使/.test(a)){
        const sm=a.match(/^使(.+?)(?:的|行动|花费|撤退|移至|返回|失去|恢复)/);
        b=sm?('使'+sm[1]+b):('使'+b);
      }
    }else if(/^获得/.test(b)){
      if(/具有/.test(a)&&!/获得/.test(a)){
        const shared=a.slice(0,a.indexOf('具有'));
        b=shared+'获得'+b.slice(2);
      }else if(/获得/.test(a)){
        const shared=a.slice(0,a.lastIndexOf('获得'));
        b=shared+b;
      }else if(/^使/.test(a)){
        const sm=a.match(/^使(.+?)(?:的|行动|花费|撤退|移至|返回|失去|恢复)/);
        b=(sm?('使'+sm[1]):('使'+a.replace(/^使/,''))) + b;
      }
    }else if(/^(?:在|本回合|移至|进军|撤退|返回)/.test(b)){
      if(/获得/.test(a))b=a.slice(0,a.indexOf('获得'))+b;
      else if(/具有/.test(a))b=a.slice(0,a.indexOf('具有'))+b;
      else if(/^使/.test(a)){
        const sm=a.match(/^使(.+?)(?:获得|具有|的|行动|花费|移至|撤退|返回)/);
        if(sm)b='使'+sm[1]+b;
      }
    }
  }else if(/^单位/.test(b)&&/加入手牌/.test(b)){
    // 随机将 1 张<条件><指令/单位>加入手牌
    const m=a.match(/^(.*?)(指令|单位|步兵|坦克|空军)$/);
    if(m){a=m[1]+m[2]+'加入手牌';b=m[1]+b;}
  }
  // 若 A 含“获得闪击 或 冲击”等已在上面处理；去除多余空格
  a=a.replace(/\s+/g,' ').trim();b=b.replace(/\s+/g,' ').trim();
  return [a,b];
}
function _isModifierClause(p){
  const scan=_maskQuotes(p);
  if(/^(?:使其|令其|并为|并获得|且[：:])/.test(scan))return true;
  if(/^(?:获得[：:]|获得\s*[+-]?\d|获得\s*(?:闪击|守护|烟幕|奋战|伏击|冲击|动员|收缴|隐蔽|协力|情报|重甲)|[+-]\d+\s*\+\s*[+-]?\d+)/.test(scan))return true;
  if(/^(?:失去|移除)(?:闪击|守护|烟幕|奋战|伏击|冲击|动员|收缴|隐蔽|协力|情报|重甲)/.test(scan))return true;
  if(/^(?:其|该单位|本单位)(?:行动花费|花费)/.test(scan))return true;
  if(/^行动花费为\s*0/.test(scan))return true;
  return false;
}
function _modUnit(u,mod,opts){
  if(!u)return;
  const m=normText(mod||'');if(!m)return;
  const temp=!!(opts&&opts.temp);
  let ma,md,both;
  both=m.match(/([+-]?\d+)\s*\+\s*([+-]?\d+)/);
  if(both){
    const a=+both[1],d=+both[2];
    u.buffA=(u.buffA||0)+a;u.buffD=(u.buffD||0)+d;
    if(temp){u.tempBuffA=(u.tempBuffA||0)+a;u.tempBuffD=(u.tempBuffD||0)+d;}
  }
  if(!both||!/\+\d+\s*\+\d+/.test(m)){
    ma=m.match(/([+-]?\d+)\s*攻击力/);
    if(ma){const a=+ma[1];u.buffA=(u.buffA||0)+a;if(temp)u.tempBuffA=(u.tempBuffA||0)+a;}
    md=m.match(/([+-]?\d+)\s*防御力/);
    if(md){const d=+md[1];u.buffD=(u.buffD||0)+d;if(temp)u.tempBuffD=(u.tempBuffD||0)+d;}
  }
  // 攻击力/防御力翻倍
  if(/攻击力和防御力翻倍|攻击力防御力翻倍/.test(m)){const a=u.curA+(u.buffA||0),d=u.curD+(u.buffD||0);u.buffA=(u.buffA||0)+a;u.buffD=(u.buffD||0)+d;}
  else if(/攻击力翻倍/.test(m)){const a=u.curA+(u.buffA||0);u.buffA=(u.buffA||0)+a;}
  else if(/防御力翻倍/.test(m)){const d=u.curD+(u.buffD||0);u.buffD=(u.buffD||0)+d;}
  // 数值 +N（所有数值）
  const allv=m.match(/所有数值\s*\+(\d+)/);
  if(allv){u.buffA=(u.buffA||0)+ +allv[1];u.buffD=(u.buffD||0)+ +allv[1];}
  // 关键词
  const kwList=[['闪击','blitz'],['守护','guard'],['烟幕','smokescreen'],['奋战','fury'],['伏击','ambush'],['冲击','shock'],['动员','mobilize'],['收缴','salvage'],['隐蔽','covert'],['协力','bond']];
  for(const [cn,en] of kwList){
    const idx=m.indexOf(cn);
    if(idx<0)continue;
    const before=m.slice(Math.max(0,idx-6),idx);
    if(/失去|移除/.test(before))_removeKw(u,en);
    else if(/获得|具有|并|和|或|给/.test(before)||/^使/.test(m)){
      _addKwToCard(u,en);
      if(en==='mobilize')u.mobActive=true;
      if(en==='shock')u.shockPending=true;
      if(en==='covert'){u.covert=true;u.revealed=false;u.covertTurns=0;}
    }
  }
  const ha=m.match(/\+?(\d+)?\s*重甲/);
  if(ha&&!/失去|移除/.test(m.slice(Math.max(0,m.indexOf('重甲')-6),m.indexOf('重甲')))){
    const n=Math.max(1,Math.min(3,+(ha[1]||1)));_addKwToCard(u,'heavyArmor'+n);
  }
  const intel=m.match(/情报\s*(\d+)/);
  if(intel){_addKwToCard(u,'intel'+Math.min(3,+intel[1]));}
  // 花费 / 行动花费（支持 “+1 行动花费” 与 “行动花费 -1” 两种语序）
  if(/行动花费为\s*0/.test(m)){u.opMod=-(effOp(u));}
  const or=m.match(/行动花费\s*([+-])\s*(\d+)/)||m.match(/([+-])\s*(\d+)\s*行动花费/);
  if(or)u.opMod=(u.opMod||0)+(or[1]==='-'?-1:1)*(+or[2]);
  const cr=m.match(/([+-])\s*(\d+)\s*花费/);
  if(cr&&!/行动花费/.test(m.slice(Math.max(0,m.indexOf(cr[0])-2),m.indexOf(cr[0])+6)))u.costMod=(u.costMod||0)+(cr[1]==='-'?-1:1)*(+cr[2]);
  const cr2=m.match(/花费\s*([+-])\s*(\d+)/);
  if(cr2&&!/行动花费/.test(m.slice(Math.max(0,m.indexOf(cr2[0])-2),m.indexOf(cr2[0])+6)))u.costMod=(u.costMod||0)+(cr2[1]==='-'?-1:1)*(+cr2[2]);
  // 免疫
  if(/免疫/.test(m)&&!/无法/.test(m)){u.immune=true;if(temp)u.tempImmune=true;}
  // 压制 / 抑制
  if(/压制/.test(m)&&!/无法/.test(m))pinUnit(u);
  if(/抑制/.test(m)&&!/无法/.test(m))suppressUnit(u);
  // 获得文本：“...”
  const g=m.match(/(?:获得|且)[：:]\s*[“"']([\s\S]*?)[”"']\s*[。]?/);
  if(g&&g[1]){
    let gt=normText(g[1]);
    if(/^使用时/.test(gt)){
      if(u.owner){u.grantedOnPlay=((u.grantedOnPlay||'')+' '+gt.replace(/^使用[时后][，,：:]?\s*/,'')).trim();}
      else{_applyCardMods([u],'获得：'+(/^[“"]/.test(gt)?gt:('“'+gt+'”')));}
    }else{
      u.e=((u.e||'')?u.e+'\n':'')+gt;
    }
  }
  // 无法攻击 / 无法攻击敌方总部 / 无法撤退 / 忽略
  if(/无法攻击或移动|无法攻击。|无法攻击敌方总部|无法撤退或被抑制|无法被修复/.test(m)){
    const seg=m.match(/(?:且[：:]|获得[：:])?\s*[“"']?(无法[^”"'\n。]*。?)/);
    if(seg&&u.e&&!u.e.includes(seg[1]))u.e=((u.e||'')?u.e+'\n':'')+seg[1];
    if(/无法撤退/.test(m))u.noRetreat=true;
    if(/无法攻击或移动|无法攻击。/.test(m))u.noAttack=true;
    if(/无法攻击敌方总部/.test(m))u.noHQAttack=true;
  }
  if(/忽略[“"']?无法攻击敌方总部/.test(m)){u.noHQAttack=false;u.ignoreNoHQAttack=true;}
  if(/移除压制/.test(m)){u.pinned=0;}
}
function _isTempClause(p){return /本回合|直到回合结束|直到下个|直到你的下个/.test(p);}

/* ---------- 6. 伤害 / 消灭 / 修复 ---------- */
function _totalDef(u){return (u&&u.curD!=null?u.curD:(u&&u.d)||0)+((u&&u.buffD)||0);}
function _isDamaged(u){return !!u&&u.curD<u.fresh.d;}
function _sideHasText(w,re){const s=sideOf(w);return [...s.support,...G.front.filter(u=>u.owner===w)].some(u=>!u.suppressed&&re.test(u.e||''));}
function applyDamage(u,dmg){
  if(!u||!findUnit(u.uid))return 0;
  // 钳击：本单位受到伤害时，改为由钳击同伴承受
  if(u._pincerType==='redirect'&&u.pincerMate){
    const mate=findUnit(u.pincerMate);
    if(mate&&mate!==u&&_totalDef(mate)>0){log(u.n+'：钳击，伤害转移给 '+mate.n);u=mate;}
  }
  if(immuneUnit(u)){log(u.n+'：免疫，不受伤害');toast('🛡 免疫');return 0;}
  dmg=+dmg||0;if(dmg<=0)return 0;
  if(/防御力无法降为\s*1\s*以下/.test(u.e||'')){
    const total=_totalDef(u);
    if(total-dmg<1)dmg=Math.max(0,total-1);
    if(!dmg)return 0;
  }
  u.curD-=dmg;
  /* 新版动员：受伤不失去动员；仅在回合开始选牌后由 mobilizeNew 移除 */
  if(_totalDef(u)>0&&G&&!G.over){
    checkVeteran(u,'damaged',{dmg});
    fireEvent(u.owner,'damaged',{unit:u,dmg});
  }
  return dmg;
}
function _effAtk(a,target){
  if(!a)return 0;
  let atk=(a.curA||0)+(a.buffA||0);
  const e=a.e||'';
  if(target){
    const tAtk=(target.curA||0)+(target.buffA||0);
    if(/对抗攻击力更高的单位时，具有\s*\+2\s*攻击力/.test(e)&&tAtk>atk)atk+=2;
    if(/对抗坦克时，具有\s*\+2\s*攻击力/.test(e)&&target.t==='tank')atk+=2;
  }
  if(/具有冲击时，具有\s*\+2\s*攻击力/.test(e)&&hasAb(a,'shock'))atk+=2;
  if(/每有\s*1\s*个相邻日本单位，具有\s*\+1\s*攻击力/.test(e)){
    const z=zoneOf(a),line=z==='front'?G.front:sideOf(a.owner).support;const i=line.indexOf(a);
    let n=0;for(const j of [i-1,i+1])if(line[j]&&line[j].f===a.f)n++;
    atk+=n;
  }
  return atk;
}
function _combatMult(a,t){
  let m=1;if(!a||!t)return m;
  const e=a.e||'';
  if(a.doubleVs){if((a.doubleVs==='air'&&isAir(t))||(a.doubleVs==='tank'&&t.t==='tank')||(a.doubleVs==='inf'&&t.t==='inf'))m*=2;}
  if(/对坦克造成双倍伤害/.test(e)&&t.t==='tank')m*=2;
  if(/对步兵和总部造成双倍伤害/.test(e)&&t.t==='inf')m*=2;
  if(/对步兵造成双倍伤害/.test(e)&&t.t==='inf')m*=2;
  if(/对空军造成双倍伤害/.test(e)&&isAir(t))m*=2;
  if(/对前线单位造成双倍伤害/.test(e)&&zoneOf(t)==='front')m*=2;
  if(/若卡组顶是海军牌，造成双倍伤害/.test(e)){const s=sideOf(a.owner);if(s.deck.length&&(_isNavyCard(s.deck[s.deck.length-1])||s.topNavy))m*=2;}
  if(/若指挥点槽数不大于\s*3，造成双倍伤害/.test(e)&&sideOf(a.owner).kmax<=3)m*=2;
  if(/若前线没有单位，造成双倍伤害/.test(e)&&G.front.length===0)m*=2;
  if(/若有友方战斗机，造成双倍伤害/.test(e)&&_myUnits(a.owner).some(u=>u.t==='fighter'))m*=2;
  return m;
}
function _hqMult(a){
  let m=1;const e=(a&&a.e)||'';
  if(/对步兵和总部造成双倍伤害/.test(e)||/对总部造成双倍伤害/.test(e))m*=2;
  if(a&&a.doubleVs==='hq')m*=2;
  return m;
}
function _countGroup(desc,w,side){
  const s=sideOf(w),o=sideOf(other(w));
  const scan=normText(desc||'');
  let pool=_allBF();
  if(/敌方/.test(scan))pool=_enemyUnits(w);
  else if(/友方/.test(scan))pool=_myUnits(w);
  if(/行动花费为\s*0/.test(scan))pool=pool.filter(u=>effOp(u)===0);
  if(/单位/.test(scan)||!pool.length)pool=pool.filter(u=>true);
  if(/坦克/.test(scan))pool=pool.filter(u=>u.t==='tank');
  if(/空军/.test(scan))pool=pool.filter(u=>isAir(u));
  return pool.length;
}
function _withAdjacent(u){
  const z=zoneOf(u);if(!z)return [u];
  const line=z==='front'?G.front:sideOf(u.owner).support;const i=line.indexOf(u);
  const arr=[u];if(i>0)arr.push(line[i-1]);if(i<line.length-1)arr.push(line[i+1]);
  return arr;
}
function _distributeDamage(targets,dmg,kind,source,w){
  const pool=(targets||[]).filter(t=>t&&(t._hq||(!isHidden(t,w)&&_totalDef(t)>0)));
  for(let i=0;i<dmg&&pool.length;i++){
    const t=pool[Math.floor(Math.random()*pool.length)];
    if(t._hq){dmgHQ(sideOf(other(w)),1,'#enemyHQ',source);}
    else{_dealDmgTo(t,1,kind,source,w);}
  }
}
function _dealDmgTo(target,dmg,kind,source,w,opts){
  if(!target||!findUnit(target.uid))return {dealt:0,killed:false,overflow:0};
  if(immuneUnit(target)){log(target.n+'：免疫');return {dealt:0,killed:false,overflow:0};}
  const o=opts||{};
  let d=+dmg||0;
  if(kind==='combat'&&source)d*=_combatMult(source,target);
  if(/本单位受到的对战伤害翻倍/.test(target.e||'')&&kind==='combat')d*=2;
  if(kind==='combat'&&source&&/对抗陆军时[^。]*受到的对战伤害\s*-\s*1/.test(target.e||'')&&!isAir(source))d=Math.max(0,d-1);
  const arm=armor(target);
  if(arm>0){
    if(kind==='combat')d=Math.max(0,d-arm);
    else if(_sideHasText(target.owner,/友方单位的重甲也降低指令伤害/))d=Math.max(0,d-arm);
  }
  if(source&&source.doubleVs&&kind!=='combat'){
    if((source.doubleVs==='air'&&isAir(target))||(source.doubleVs==='tank'&&target.t==='tank'))d*=2;
  }
  const before=_totalDef(target);
  const real=applyDamage(target,d);
  const after=_totalDef(target);
  const killed=after<=0;
  if(killed){target._lastHitBy=source||null;}
  if(real>0&&source&&source.owner&&typeof source.uid==='number'){
    try{fireEvent(source.owner,'dealDamage',{source,unit:target,dmg:real,target});}catch(e){console.error(e);}
    checkVeteran(source,'damage',{target,dmg:real});
  }
  const overflow=o.overflow?Math.max(0,d-before):0;
  return {dealt:Math.min(real,before>0?before:real)||real,killed,overflow};
}
function _effDamage(p,w,side,source,c,st){
  const scan=_maskQuotes(p);
  const me=side,opp=w==='player'?G.E:G.P;
  // 每有 1 个…，对 1 个敌方目标造成 N 点伤害
  let rep=scan.match(/每有\s*1\s*个([^，。]*)[，,]?\s*对\s*1\s*个敌方目标造成\s*(\d+)\s*点伤害/);
  if(rep){
    const cnt=_countGroup(rep[1],w,side),dmg=+rep[2];
    for(let i=0;i<cnt&&i<12;i++){
      const es=_enemyUnits(w).filter(u=>!isHidden(u,w));
      if(!es.length)break;
      const t=es[Math.floor(Math.random()*es.length)];
      _dealDmgTo(t,dmg,'ability',source,w);
    }
    log('重复造成伤害 '+cnt+' 次');return true;
  }
  // 每个友方突击队随机对 1 个敌方目标造成等同于敌方明牌数的伤害
  if(/每个友方突击队/.test(scan)&&/伤害/.test(scan)){
    const n=Math.min(20,_knownCards(w).length||numOf(scan,0));
    const cs=_myUnits(w).filter(u=>/突击队/.test(u.n||'')||/突击队/.test(u.e||''));
    cs.forEach(u=>{
      const es=_enemyUnits(w).filter(x=>!isHidden(x,w));
      if(es.length)_dealDmgTo(es[Math.floor(Math.random()*es.length)],n,'ability',u,w);
      else if(n>0)dmgHQ(opp,n,'#enemyHQ',u);
    });
    log('突击队造成 '+n+' 点伤害');return true;
  }
  // 溢出伤害转移
  if(/溢出伤害转移到敌方总部|溢出的伤害会转移到敌方总部|溢出的伤害转移到敌方总部/.test(scan)){
    if(st.lastOverflow>0){dmgHQ(opp,st.lastOverflow,'#enemyHQ',source);log('溢出伤害 '+st.lastOverflow+' 转移至敌方总部');st.lastOverflow=0;return true;}
    return false;
  }
  const mDmg=scan.match(/造成\s*(\d+)\s*点(?:对战)?伤害/);
  const mVar=/造成等同于/.test(scan)&&/伤害/.test(scan);
  if(!mDmg&&!mVar)return false;
  if(/造成双倍伤害/.test(scan)&&!mDmg)return false;
  let dmg=mDmg?+mDmg[1]:0;
  if(mVar){
    if(/敌方明牌数/.test(scan))dmg=_knownCards(w).length;
    else if(/洗入的海军牌数/.test(scan))dmg=st.shuffledNavy||0;
    else if(/其攻击力/.test(scan))dmg=(st.lastRemovedCard&&st.lastRemovedCard.a)||0;
    else if(/其花费/.test(scan))dmg=st.copiedCost||0;
    else if(/友方总部防御力/.test(scan))dmg=me.hq;
    else if(/行动花费/.test(scan))dmg=st.lastReducedOp||0;
    else dmg=1;
  }
  if(/伤害翻倍/.test(scan))dmg*=2;
  // 对 1 个单位和友方总部造成
  if(/对\s*1\s*个?单位?和友方总部造成/.test(scan)){
    const ts=_autoPickTargets('对 1 个单位造成伤害',w,source,1);
    if(ts.length)_dealDmgTo(ts[0],dmg,'ability',source,w);
    dmgHQ(me,dmg,'#playerHQ',source);log('对友方总部造成 '+dmg+' 点伤害');
    return true;
  }
  // 随机分配
  if(/随机分配/.test(scan)){
    let targets=[];
    if(/所有敌方目标/.test(scan)){targets=[..._enemyUnits(w).filter(u=>!isHidden(u,w)),{_hq:true}];}
    else{
      const tg=(G.selTargets&&G.selTargets.length?findUnit(G.selTargets[0]):null)||st.lastTarget||source;
      if(tg&&tg.uid)targets=_withAdjacent(tg).filter(u=>u.owner!==w||u===tg);
    }
    if(targets.length)_distributeDamage(targets,dmg,'ability',source,w);
    return true;
  }
  // 所有敌方目标
  if(/对所有敌方目标造成/.test(scan)){
    _enemyUnits(w).forEach(u=>{if(!isHidden(u,w))_dealDmgTo(u,dmg,'ability',source,w);});
    if(opp.hq>0)dmgHQ(opp,dmg,'#enemyHQ',source);
    log('对所有敌方目标造成 '+dmg+' 点伤害');return true;
  }
  // 所有单位
  if(/对所有(?:其他)?单位造成/.test(scan)){
    const all=_allBF().slice().filter(u=>u!==source&&!isHidden(u,w));
    all.forEach(u=>_dealDmgTo(u,dmg,'ability',source,w));
    log('对所有单位造成 '+dmg+' 点伤害');return true;
  }
  // 对所有友方/敌方/前线/受伤 等单位
  if(/对(?:所有|前线所有|支援阵线所有|所有其他|所有敌方|所有友方)[^，。]*单位造成/.test(scan)){
    let pool=_targetsFromClause(scan,w,side,source,st);
    if(/前线所有|前线上的/.test(scan))pool=pool.filter(u=>zoneOf(u)==='front');
    if(/支援阵线所有/.test(scan))pool=pool.filter(u=>zoneOf(u)!=='front');
    if(/受伤/.test(scan))pool=pool.filter(u=>_isDamaged(u));
    pool.forEach(u=>{if(!isHidden(u,w))_dealDmgTo(u,dmg,'ability',source,w);});
    log('对 '+pool.length+' 个单位造成 '+dmg+' 点伤害');return true;
  }
  // 敌方支援阵线 N 个单位
  let m=scan.match(/对敌方支援阵线\s*(\d+)\s*个单位造成/);
  if(m){
    const n=+m[1];const arr=opp.support.filter(u=>!isHidden(u,w)).slice(0,n);
    arr.forEach(u=>_dealDmgTo(u,dmg,'ability',source,w));
    log('对敌方支援阵线造成 '+dmg+' 点伤害');return true;
  }
  // 相邻目标
  if(/对其相邻目标造成|相邻目标造成/.test(scan)&&st.lastTarget){
    _withAdjacent(st.lastTarget).filter(u=>u!==st.lastTarget).forEach(u=>_dealDmgTo(u,dmg,'ability',source,w));
    log('对相邻目标造成 '+dmg+' 点伤害');return true;
  }
  // 随机对 1 个敌方目标
  if(/随机对\s*1\s*个敌方目标/.test(scan)||/随机对\s*1\s*个敌方单位/.test(scan)){
    const es=_enemyUnits(w).filter(u=>!isHidden(u,w));
    if(es.length){const t=es[Math.floor(Math.random()*es.length)];st.lastTarget=t;_dealDmgTo(t,dmg,'ability',source,w);}
    else if(dmg>0)dmgHQ(opp,dmg,'#enemyHQ',source);
    return true;
  }
  // 敌方/友方/自身总部
  if(/对(?:敌方|对手)总部造成/.test(scan)){
    if(dmg>0){dmgHQ(opp,dmg,'#enemyHQ',source);log('对敌方总部造成 '+dmg+' 点伤害');if(source&&source.owner)checkVeteran(source,'hqDamage',{dmg});}
    return true;
  }
  if(/对(?:友方|我方)?总部造成/.test(scan)&&!/单位/.test(scan.replace(/总部/g,''))){
    if(dmg>0)dmgHQ(me,dmg,'#playerHQ',source);
    log('对友方总部造成 '+dmg+' 点伤害');return true;
  }
  // 单位伤害
  const nT=(()=>{const nm=scan.match(/(?:对|使)?\s*(\d+)\s*个/);return nm?Math.max(1,Math.min(5,+nm[1])):1;})();
  let targets=[];
  if(G.selTargets&&G.selTargets.length){
    targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean).slice(0,nT);
  }else if(st.lastTarget&&/对其|对其造成/.test(scan)){
    targets=[st.lastTarget];
  }else{
    let pool=_targetsFromClause(scan,w,side,source,st);
    const wantFriendly=/敌方|对手/.test(scan)?false:(/友方|我方/.test(scan));
    if(!wantFriendly){
      const es=pool.filter(u=>u.owner!==w&&!isHidden(u,w));
      if(es.length)targets=es;
    }
    if(!targets.length){
      const mine=pool.filter(u=>u.owner===w);
      if(mine.length&&wantFriendly)targets=mine;
      else targets=pool.slice();
    }
    if(!targets.length){
      const es=_enemyUnits(w).filter(u=>!isHidden(u,w));
      if(es.length)targets=es;
    }
    targets=targets.slice(0,nT);
  }
  if(!targets.length){
    if(/造成\s*\d+\s*点伤害/.test(scan)&&!/对\s*\d+\s*个/.test(scan)){
      if(dmg>0)dmgHQ(opp,dmg,'#enemyHQ',source);
      log('造成 '+dmg+' 点伤害');return true;
    }
    return false;
  }
  let killed=[];
  targets.forEach(t=>{
    const hasOver=/溢出|转移/.test(scan);
    const r=_dealDmgTo(t,dmg,'ability',source,w,{overflow:hasOver&&/溢出/.test(scan)});
    if(r.killed)killed.push(t);
    if(r.overflow)st.lastOverflow=r.overflow;
  });
  st.lastTarget=targets[0]||st.lastTarget;st.targets=targets;
  if(killed.length){st.lastKilled=killed;if(source&&source.owner)fireEvent(source.owner,'kill',{source,killed:true,unit:source});}
  log('造成 '+dmg+' 点伤害 → '+targets.map(t=>t.n).join('、'));
  return true;
}
function _effDestroy(p,w,side,source,c,st){
  const scan=_maskQuotes(p);
  if(!/消灭/.test(scan))return false;
  if(/消灭受到本单位对战伤害的单位/.test(scan)){
    // 钳击：消灭受到本单位对战伤害的单位（在攻击结算中处理）
    return false;
  }
  if(/消灭所有友方“/.test(p)){
    const nm=(p.match(/“([^”]+)”/)||[])[1];
    const arr=_myUnits(w).filter(u=>u.n===nm);
    arr.forEach(u=>{u.curD=0;u.buffD=0;u._destroyedBy=source;st.lastKilled=st.lastKilled||[];st.lastKilled.push(u);});
    if(arr.length){log('消灭所有友方 '+nm+' ×'+arr.length);}
    return arr.length>0;
  }
  let pool=_targetsFromClause(scan,w,side,source,st);
  // 目标过滤
  if(/其他受伤的单位|所有其他受伤/.test(scan)){
    pool=_allBF().filter(u=>u!==source&&_isDamaged(u)&&!isHidden(u,w));
  }else if(/所有其他单位/.test(scan)){
    pool=_allBF().filter(u=>u!==source&&!isHidden(u,w));
  }else if(/所有单位/.test(scan)){
    pool=_allBF().filter(u=>!isHidden(u,w));
    if(/敌方/.test(scan))pool=pool.filter(u=>u.owner!==w);
    if(/友方/.test(scan)&&!/友方总部/.test(scan))pool=pool.filter(u=>u.owner===w);
  }else if(/奇数花费|偶数花费/.test(scan)){
    pool=_allBF().filter(u=>{
      if(isHidden(u,w))return false;
      const cst=u.c||u.fresh.c||0;
      return /奇数/.test(scan)?(cst%2===1):(cst%2===0&&cst>0);
    });
  }else if(/所有敌方单位|所有敌方目标/.test(scan)){
    pool=_enemyUnits(w).filter(u=>!isHidden(u,w));
  }else if(/所有友方单位/.test(scan)){
    pool=_myUnits(w).filter(u=>!isHidden(u,w));
  }else if(/花费不大于\s*(\d+)/.test(scan)){
    const n=+scan.match(/花费不大于\s*(\d+)/)[1];
    pool=pool.filter(u=>(u.c||0)<=n);
  }else if(/1\s*个|选择\s*1\s*个/.test(scan)){
    // 单目标
    let targets=[];
    if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    if(!targets.length){
      const es=pool.filter(u=>u.owner!==w&&!isHidden(u,w));
      if(es.length)targets=es.slice(0,1);
      else if(pool.length)targets=pool.slice(0,1);
    }
    pool=targets;
  }else{
    // "消灭所有敌方..." etc already; if no 所有 and no 1个, treat all pool? default single
    if(!/所有|全部/.test(scan))pool=pool.slice(0,1);
  }
  if(!pool.length)return false;
  const killed=[];
  for(const u of pool){
    if(!findUnit(u.uid))continue;
    if(/无法被消灭/.test(u.e||''))continue;
    u.curD=0;u.buffD=0;u._destroyedBy=source||null;
    killed.push(u);
    const k=source||null;
    if(k&&hasAb(k,'salvage')&&u.owner!==w)salvageCopy(u,w,k);
    else if(k&&k.owner&&u.owner!==w&&hasAb(k,'salvage'))salvageCopy(u,w,k);
  }
  if(!killed.length)return false;
  st.lastKilled=(st.lastKilled||[]).concat(killed);
  st.targets=killed;st.lastTarget=killed[0];
  if(source&&source.owner){try{fireEvent(source.owner,'kill',{source,killed:true,killedUnits:killed});}catch(e){}}
  log('消灭 '+killed.map(u=>u.n).join('、'));
  return true;
}
function _effRepair(p,w,side,source,c,st){
  const scan=_maskQuotes(p);
  if(!/修复/.test(scan)||/无法被修复/.test(scan))return false;
  const full=/完全修复/.test(scan);
  const me=side;
  if(_allBF().some(u=>/所有单位无法被修复/.test(u.e||''))){
    toast('⚠ 场上存在「所有单位无法被修复」');log('修复被阻止');return true;
  }
  const all=/所有|全部/.test(scan);
  let pool=[];
  if(/所有(?:友方)?单位|所有友方陆军|所有友方/.test(scan)&&/友方/.test(scan)){
    pool=_myUnits(w).filter(u=>{
      if(/受伤/.test(scan)&&!full&&!_isDamaged(u)&&false)return false;
      if(/陆军/.test(scan)&&isAir(u))return false;
      if(/步兵/.test(scan)&&u.t!=='inf')return false;
      return true;
    });
    if(/所有单位/.test(scan)&&!/友方/.test(scan))pool=_allBF().slice();
  }else if(/所有单位/.test(scan)){
    pool=_allBF().slice();
  }else if(/本单位/.test(scan)){
    pool=source&&source.owner?[source]:[];
  }else if(/1\s*个|选择\s*1\s*个|单位/.test(scan)){
    let targets=[];
    if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    if(st.lastTarget&&/将其/.test(scan))targets=[st.lastTarget];
    if(!targets.length){
      let cand=_targetsFromClause(scan,w,side,source,st);
      if(/受伤的|受伤/.test(scan))cand=cand.filter(u=>_isDamaged(u));
      if(/友方/.test(scan))cand=cand.filter(u=>u.owner===w);
      if(/随机/.test(scan)){targets=shuffle(cand.slice()).slice(0,1);}
      else targets=cand.slice(0,1);
      if(!targets.length){
        let mine=_myUnits(w).filter(u=>!isHidden(u,w));
        if(/随机/.test(scan))targets=shuffle(mine.slice()).slice(0,1);
        else targets=mine.slice(0,1);
      }
    }
    pool=targets;
    if(!all)pool=pool.slice(0,1);
  }
  if(!pool.length)return false;
  let n=0;
  for(const u of pool){
    if(!findUnit(u.uid))continue;
    if(full){
      repairUnit(u);
      if(u.curD<=0||_totalDef(u)<=0){} // 修复到满
      fireRepair(u);
    }else{
      u.curD=u.fresh.d;
    }
    n++;
  }
  st.lastRepaired=n;st.targets=pool.slice();st.lastTarget=pool[0]||st.lastTarget;
  log((full?'完全修复 ':'修复 ')+n+' 个单位');sfx('repair');
  return n>0;
}
function fireRepair(u){
  if(!u)return;
  if(u.suppressed){u.suppressed=false;u.b=[...u.fresh.b];u.suppressed=false;}
  checkVeteran(u,'repaired',{});
  const t=pickEffectText(u.e,'repaired');
  if(t){try{resolveRaw(t,sideOf(u.owner),u);}catch(e){console.error(e);}}
  fireEvent(u.owner,'repaired',{unit:u});
}

/* ---------- 7. 抽牌 / 加牌 / 复制 / 召集 / 开发 ---------- */
function _shuffleDeck(w,extraCtx){
  if(!G)return;
  const s=sideOf(w);
  shuffle(s.deck);
  try{fireEvent(w,'shuffle',extraCtx||{});}catch(e){}
}
function _effForecast(p,w,side,source,c,st){
  if(!/预报/.test(p)||/友方预报时/.test(p))return false;
  const s=sideOf(w);
  const top=s.deck.length?s.deck[s.deck.length-1]:null;
  if(top)log('预报：卡组顶为 '+top.n+'（'+(UT[top.t]||'')+' · '+top.c+'K）');
  else log('预报：卡组为空');
  try{fireEvent(w,'preordain',{card:top});}catch(e){}
  return true;
}
function _effDraw(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side;
  if(!/抽(?:取)?|弃掉最左|选择并弃|随机弃/.test(scan))return false;
  // 每修复 1 个，抽 N 张
  let m=scan.match(/每修复\s*1\s*个[，,]?\s*抽\s*(\d+)\s*张/);
  if(m){
    const n=Math.min(9,(st.lastRepaired||0)*(+m[1]||1));
    G._batchDraw=true;
    try{for(let i=0;i<n;i++){const cd=drawOne(me,{silent:true});if(cd)st.drawn.push(cd);}}finally{G._batchDraw=false;}
    try{fireEvent(w,'draw',{count:n,extra:true});}catch(e){}
    log('每修复 1 个抽 '+m[1]+' 张 → 共抽 '+n+' 张');return true;
  }
  // 抽取卡组顶的X（无数量）
  m=scan.match(/抽(?:取)?卡组顶的?([^，。]*)/);
  if(m&&!/\d+\s*张/.test(scan)){
    const f=(m[1]||'').trim();
    const got=_drawFilterFromText(me,f);
    if(got>0){st.lastDrawn=me.hand[me.hand.length-1];st.drawn.push(st.lastDrawn);log('抽取卡组顶的'+f);}
    else log('卡组中没有符合条件的牌');
    return true;
  }
  // 抽 N 张[filter]
  m=scan.match(/抽(?:取)?\s*(\d+)\s*张([^，。]*)/);
  if(m){
    const n=Math.min(9,+m[1]||1);
    let f=(m[2]||'').trim();
    if(/^(?:牌|卡牌)$/.test(f))f='';
    const knownF=/隐蔽|突击队|喷火|单位|指令|空军|陆军|坦克|步兵|炮兵|海军|日本|德国|英国|美国|苏联|法国|意大利|波兰|芬兰|反制|“/.test(f);
    if(f&&knownF){
      let got=0;
      for(let i=0;i<n;i++){
        const x=_drawFilterFromText(me,f);
        if(x>0){got++;st.drawn.push(me.hand[me.hand.length-1]);}
      }
      if(got>0)st.lastDrawn=st.drawn[st.drawn.length-1];
      log('抽 '+got+' 张'+f);
    }else{
      G._batchDraw=true;
      try{
        for(let i=0;i<n;i++){
          const cd=drawOne(me,{silent:true});
          if(cd)st.drawn.push(cd);
        }
      }finally{G._batchDraw=false;}
      st.lastDrawn=st.drawn[st.drawn.length-1];
      log('抽 '+n+' 张');
    }
    try{fireEvent(w,'draw',{count:n,extra:true});}catch(e){}
    _notifyHandChanged();
    return true;
  }
  // 将所有手牌洗入卡组，抽取...
  if(/将所有手牌洗入卡组/.test(scan)){
    const n=me.hand.length;let navy=0;
    me.hand.forEach(cd=>{if(_isNavyCard(cd))navy++;me.deck.push(cd);});
    me.hand=[];shuffle(me.deck);st.shuffledNavy=navy;
    let drawN=n;
    if(/抽取洗入数量加\s*1|抽(?:取)?洗入数量加\s*1/.test(scan))drawN=n+1;
    else if(/抽取等量|抽等量/.test(scan))drawN=n;
    G._batchDraw=true;
    try{for(let i=0;i<drawN;i++)drawOne(me,{silent:true});}finally{G._batchDraw=false;}
    try{fireEvent(w,'draw',{count:drawN,extra:true});fireEvent(w,'shuffle',{});}catch(e){}
    log('将 '+n+' 张手牌洗入卡组，抽 '+drawN+' 张');
    return true;
  }
  return false;
}
function _effAddCards(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(!/加入|置于|置入|洗入|放入/.test(scan))return false;
  if(/复制|本单位/.test(scan))return false;
  // 将其加入卡组/手牌/支援阵线
  if(/^将其|将其加入|将其置|将其洗入/.test(scan)){
    const card=st.developed||st.lastDrawn||st.added[0]||(st.drawn&&st.drawn[0]);
    if(!card)return false;
    if(/卡组顶/.test(scan)){me.deck.push(card);log(card.n+' 置于卡组顶');}
    else if(/加入卡组|洗入卡组|加入牌库/.test(scan)){me.deck.push(card);if(/洗入/.test(scan))shuffle(me.deck);log(card.n+' 加入卡组');}
    else if(/支援阵线|同一阵线|相邻处|前线|战场/.test(scan)){_placeCardOnField(card,w,/前线/.test(scan)?'front':'support');}
    else{_toHand(me,card);st.added.push(card);log(card.n+' 加入手牌');}
    fireEvent(w,'convert',{card});
    return true;
  }
  const qm=[...p.matchAll(/[“"']([^”"']+)[”"']/g)].map(m=>({name:m[1],idx:m.index}));
  if(!qm.length)return false;
  if(!/加入|置于|置入|洗入|放入/.test(scan))return false;
  const toField=/加入(?:支援阵线|同一阵线|相邻处|战场|前线)|置于?(?:支援阵线|前线)/.test(scan);
  const toEnemyDeck=/(?:加入|洗入|置于)\s*(?:敌方|对手)(?:卡组|牌库)/.test(scan);
  const toEnemyHand=/(?:加入|置于)\s*(?:敌方|对手)(?:手牌|手中)/.test(scan);
  const toDeck=/洗入(?:卡组|牌库)|加入(?:卡组|牌库)|置于?(?:所有者)?(?:卡组|牌库)顶/.test(scan);
  const toTop=/置于?\s*(?:所有者)?(?:卡组顶|牌库顶)/.test(scan);
  const items=qm.map(q=>{
    const before=p.slice(Math.max(0,q.idx-12),q.idx);
    const cm=before.match(/(\d+)\s*[张个][^，。]*$/);
    return {name:q.name,cnt:cm?Math.min(9,+cm[1]):1};
  });
  let acted=false;
  for(const it of items){
    if(/^亡计|^部署|^使用时|^揭示/.test(it.name))continue;
    if(toField){
      const zone=/前线/.test(scan)?'front':'support';
      for(let i=0;i<it.cnt;i++){
        const u=summonUnit(it.name,w,zone);
        if(u){st.added.push(u);acted=true;}
      }
    }else{
      const d=findCardByName(it.name);
      if(!d){log('未找到卡牌：'+it.name);continue;}
      for(let i=0;i<it.cnt;i++){
        const cp=makeCard(d.i);
        if(toEnemyDeck){opp.deck.push(cp);if(/洗入/.test(scan))shuffle(opp.deck);}
        else if(toEnemyHand){_toHand(opp,cp);st.added.push(cp);}
        else if(toTop){me.deck.push(cp);}
        else if(toDeck){me.deck.push(cp);if(/洗入/.test(scan))shuffle(me.deck);}
        else{_toHand(me,cp);st.added.push(cp);}
      }
      log('将 '+it.cnt+' 张“'+d.n+'”'+(toEnemyHand?'加入敌方手牌':toEnemyDeck?'加入敌方卡组':toTop?'置于卡组顶':toDeck?'洗入卡组':'加入手牌'));
      acted=true;
    }
  }
  return acted;
}
function _placeCardOnField(card,w,zone){
  if(!card)return null;
  const me=sideOf(w);
  card.owner=w;
  const z=zone==='front'&&isGround(card)&&G.front.length<5&&(G.front.length===0||G.frontOwner===w)?'front':'support';
  if(z==='front'){card.zone='front';card.owner=w;G.front.push(card);recomputeFrontOwner();}
  else{
    if(me.support.length>=4){_toHand(me,card);return card;}
    card.zone=w==='player'?'playerSupport':'enemySupport';me.support.push(card);
  }
  card.deployTired=!hasAb(card,'blitz');card.tired=card.deployTired;
  if(rawAb(card,'covert')){card.covert=true;card.revealed=false;card.covertTurns=0;card._wasCovert=true;}
  card._deathDone=false;card._lwDone=false;card.turnsInPlay=0;card.frontTurns=0;
  log((w==='player'?'我方':'敌方')+'加入 '+card.n);
  try{_enterKeywords(card,w);}catch(e){console.error(e);}
  try{fireEvent(w,'summon',{unit:card});}catch(e){}
  return card;
}
function _effRandomAdd(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side;
  if(!/随机|随机将/.test(scan)||!/加入(?:手牌|手中)|加入敌方手牌/.test(scan))return false;
  if(/[“"']/.test(p))return false;
  let m=scan.match(/(?:随机)?将\s*(\d+)\s*张([^，。]*?)(?:加入|置于)\s*(敌方)?(?:手牌|手中)/);
  if(!m)return false;
  const cnt=Math.min(3,+m[1]||1),f=m[2].trim(),toEnemy=!!m[3];
  let pool=DB.filter(x=>x.t!=='counter'||/反制/.test(f)).filter(x=>x.t!=='counter'&&x.x!=='OnlySpawnable');
  if(/反制/.test(f))pool=DB.filter(x=>x.t==='counter'&&x.x!=='OnlySpawnable');
  if(/不计入|额外/.test(f))pool=DB.filter(x=>x.t!=='counter'&&x.x!=='OnlySpawnable');
  if(/单位/.test(f))pool=pool.filter(x=>x.t!=='order'&&x.t!=='counter');
  if(/指令/.test(f))pool=pool.filter(x=>x.t==='order');
  if(/空军/.test(f))pool=pool.filter(x=>isAir({t:x.t}));
  if(/陆军/.test(f))pool=pool.filter(x=>x.t==='inf'||x.t==='tank'||x.t==='art');
  if(/坦克/.test(f))pool=pool.filter(x=>x.t==='tank');
  if(/步兵/.test(f))pool=pool.filter(x=>x.t==='inf');
  if(/炮兵/.test(f))pool=pool.filter(x=>x.t==='art');
  if(/海军/.test(f))pool=pool.filter(x=>_isNavyCard(x)||/海军/.test(x.e||'')||x.t==='order');
  if(/特种/.test(f))pool=pool.filter(x=>x.r==='Special');
  if(/精英/.test(f))pool=pool.filter(x=>x.r==='Elite');
  if(/隐蔽/.test(f))pool=pool.filter(x=>(x.b||[]).includes('covert'));
  if(/苏联|德国|英国|美国|日本|法国|意大利|波兰|芬兰/.test(f)){
    const names=DB.map(x=>x.f);
    const nats=Object.entries(NATIONS).filter(([k,v])=>f.includes(v)).map(([k])=>+k);
    if(nats.length)pool=pool.filter(x=>nats.includes(x.f));
  }
  if(/花费不小于\s*(\d+)/.test(f)){const n=+f.match(/花费不小于\s*(\d+)/)[1];pool=pool.filter(x=>x.c>=n);}
  if(/花费不大于\s*(\d+)/.test(f)){const n=+f.match(/花费不大于\s*(\d+)/)[1];pool=pool.filter(x=>x.c<=n);}
  if(!pool.length)pool=DB.filter(x=>x.t!=='counter'&&x.x!=='OnlySpawnable');
  if(!pool.length)return false;
  const target=toEnemy?sideOf(other(w)):me;
  for(let i=0;i<cnt;i++){
    const pick=pool[Math.floor(Math.random()*pool.length)];
    const cp=makeCard(pick.i);
    _toHand(target,cp);st.added.push(cp);
    log('随机将 '+cp.n+' 加入'+(toEnemy?'敌方':'')+'手牌');
  }
  return true;
}
function _effCopy(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(!/复制|本单位的副本/.test(scan))return false;
  // 被消灭的友方单位的复制
  if(/被消灭的友方单位的复制/.test(scan)){
    const d=me.lastDeadFriendly;
    if(d){const cp=makeCard(d.i);_toHand(me,cp);st.added.push(cp);log('复制 '+cp.n+' 加入手牌');return true;}
    return false;
  }
  // 敌方明牌的复制
  if(/明牌的复制|明牌.*复制/.test(scan)){
    const known=_knownCards(w);
    if(known.length){
      const pk=known[Math.floor(Math.random()*known.length)];
      const cp=makeCard(pk.i);_toHand(me,cp);st.added.push(cp);log('复制明牌 '+cp.n+' 加入手牌');return true;
    }
    return false;
  }
  // 敌方卡组中的复制
  let m=scan.match(/敌方卡组中的\s*(\d+)\s*张([^，。]*?)的复制/);
  if(!m)m=scan.match(/随机复制敌方卡组中的\s*(\d+)\s*张([^，。]*)/);
  if(m){
    const cnt=Math.min(5,+m[1]||1),ft=m[2]||'';
    let pool=opp.deck.filter(card=>{
      if(/指令/.test(ft))return card.t==='order';
      if(/单位/.test(ft))return card.t!=='order'&&card.t!=='counter';
      if(/海军/.test(ft))return _isNavyCard(card)||/海军/.test(card.e||'');
      return true;
    });
    if(!pool.length)pool=opp.deck.slice();
    shuffle(pool);
    const chosen=pool.slice(0,cnt);
    const toDeck=/洗入(?:友方)?卡组|加入(?:友方)?卡组/.test(scan);
    for(const card of chosen){
      const cp=makeCard(card.i);
      if(toDeck){me.deck.push(cp);shuffle(me.deck);}
      else _toHand(me,cp);
      st.added.push(cp);st.copiedCost=cp.c||0;st.lastCopiedCard=cp;
      log('复制 '+cp.n+(toDeck?' 洗入友方卡组':' 加入手牌'));
    }
    return chosen.length>0;
  }
  // 复制 1 个友方坦克 / 单位
  if(/复制\s*1\s*个友方(?:坦克|单位)/.test(scan)){
    let t=(G.selTargets&&G.selTargets.length?findUnit(G.selTargets[0]):null);
    if(!t){const cand=_myUnits(w).filter(u=>!isHidden(u,w)&&(/坦克/.test(scan)?u.t==='tank':true));t=cand[0];}
    if(!t)return false;
    const cp=makeCard(t.i);_toHand(me,cp);st.added.push(cp);st.lastTarget=t;log('复制 '+t.n+' 加入手牌');return true;
  }
  // 复制加入同一阵线/相邻处/支援阵线
  if(/的复制加入(?:同一阵线|支援阵线|相邻处|前线|战场)|复制加入(?:同一阵线|支援阵线|相邻处|前线)/.test(scan)){
    let t=(G.selTargets&&G.selTargets.length?findUnit(G.selTargets[0]):null)||st.lastTarget;
    if(!t||t.owner!==w){
      const cand=_myUnits(w).filter(u=>!isHidden(u,w));
      if(/坦克/.test(scan)){const tk=cand.filter(u=>u.t==='tank');t=tk[0]||cand[0];}else t=cand[0];
    }
    if(!t)return false;
    const cp=makeCard(t.i);
    const wantFront=zoneOf(t)==='front'&&/同一阵线|相邻处|前线/.test(scan);
    _placeCardOnField(cp,w,wantFront?'front':'support');
    st.added.push(cp);log('复制 '+cp.n+' 加入'+(wantFront?'前线':'支援阵线'));return true;
  }
  // 召集 个本单位的复制 / 加入 1 个本单位的复制
  if(/召集\s*\d*\s*个?\s*本单位的复制/.test(scan)){
    if(!source||!source.i)return false;
    const cp=makeCard(source.i);_placeCardOnField(cp,w,'support');
    st.added.push(cp);log('召集 '+cp.n+' 的复制');return true;
  }
  // 将 N 张[本单位]的复制加入手牌
  if(/本单位的复制|将\s*\d*\s*张复制/.test(scan)){
    let base=source;
    if(/将\s*\d*\s*张复制/.test(scan)&&st.drawn.length)base=st.drawn[0];
    if(!base||!base.i)return false;
    const cnt=Math.min(3,+((scan.match(/将\s*(\d+)\s*张/)||[])[1]||1));
    for(let i=0;i<cnt;i++){const cp=makeCard(base.i);_toHand(me,cp);st.added.push(cp);}
    log('复制 '+base.n+' ×'+cnt+' 加入手牌');
    return true;
  }
  // 其他 “复制 1 个单位”
  if(/复制/.test(scan)){
    let t=(G.selTargets&&G.selTargets.length?findUnit(G.selTargets[0]):null)||st.lastTarget;
    if(!t){const cand=_myUnits(w).filter(u=>!isHidden(u,w));t=cand[0];}
    if(t){const cp=makeCard(t.i);_toHand(me,cp);st.added.push(cp);log('复制 '+cp.n+' 加入手牌');return true;}
  }
  return false;
}
function _effSummon(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side;
  if(!/召集|召唤/.test(scan))return false;
  if(/召集时|召集后/.test(scan)&&!/召集\s*(?:\d|数|几)/.test(scan))return false;
  if(/复制/.test(scan))return false;
  // 召集卡组中的单位复制（F6）
  if(/卡组中的\s*1\s*个单位的复制|卡组中的1个单位的复制/.test(scan)){
    for(const who of (/(?:双方|各自)/.test(scan)?['player','enemy']:[w])){
      const s=sideOf(who);
      const units=s.deck.filter(card=>card.t!=='order'&&card.t!=='counter');
      if(!units.length)continue;
      const pick=units[Math.floor(Math.random()*units.length)];
      const cp=makeCard(pick.i);_placeCardOnField(cp,who,'support');
      st.added.push(cp);log('召集 '+cp.n+' 的复制');
    }
    return true;
  }
  let acted=false;
  const pieces=[];
  const src=normText(p);
  // 解析 “召集 N 个“X”” 以及 “和 1 个“Y””
  const re=/(?:随机)?召集\s*(\d+|数|几)?\s*个?\s*(?:中立单位|[“"']([^”"']+)[”"']|([^\s，,。；;]+))/g;
  let mm;
  const isRandomNeutral=/随机召集/.test(scan);
  while((mm=re.exec(src))){
    const cntRaw=mm[1]||'1';
    let name=mm[2]||mm[3]||'';
    name=name.replace(/^[“"']|[”"']$/g,'');
    if(/^(?:至|使其|并|然后|直到)/.test(name))name='';
    pieces.push({cntRaw,name});
  }
  if(!pieces.length)return false;
  const fill=/直到已满/.test(scan);
  const zone=/前线/.test(scan)?'front':'support';
  for(const pc of pieces){
    let cnt=pc.cntRaw==='数'||pc.cntRaw==='几'?Math.max(0,4-me.support.length):Math.max(1,Math.min(6,+pc.cntRaw||1));
    if(fill)cnt=Math.max(0,4-me.support.length);
    if(cnt<=0)continue;
    if(isRandomNeutral||/中立单位/.test(pc.name)||!pc.name){
      const pool=DB.filter(x=>x.f===11&&x.t!=='order'&&x.t!=='counter');
      if(/中立单位/.test(pc.name)||isRandomNeutral){
        for(let i=0;i<cnt;i++){
          if(!pool.length)break;
          const pick=pool[Math.floor(Math.random()*pool.length)];
          const u=summonUnit(pick.n,w,zone);
          if(u){st.added.push(u);acted=true;}
        }
        continue;
      }
      continue;
    }
    for(let i=0;i<cnt;i++){
      const u=summonUnit(pc.name,w,zone);
      if(u){st.added.push(u);acted=true;}
      else{log('未找到召集目标：'+pc.name);break;}
    }
  }
  return acted;
}
function _developPool(f,me){
  let pool=DB.filter(x=>x.x!=='OnlySpawnable'&&x.t!=='counter');
  if(/反制/.test(f))pool=DB.filter(x=>x.x!=='OnlySpawnable'&&x.t==='counter');
  if(/德国|英国|美国|苏联|日本|法国|意大利|波兰|芬兰/.test(f)){
    const nats=Object.entries(NATIONS).filter(([k,v])=>f.includes(v)).map(([k])=>+k);
    if(nats.length)pool=pool.filter(x=>nats.includes(x.f));
  }
  if(/指令/.test(f))pool=pool.filter(x=>x.t==='order');
  if(/单位/.test(f)&&!/卡组/.test(f))pool=pool.filter(x=>x.t!=='order'&&x.t!=='counter');
  if(/空军/.test(f))pool=pool.filter(x=>isAir({t:x.t}));
  if(/陆军/.test(f))pool=pool.filter(x=>x.t==='inf'||x.t==='tank'||x.t==='art');
  if(/坦克/.test(f))pool=pool.filter(x=>x.t==='tank'&&(!/轻型/.test(f)||x.c<=3));
  if(/步兵/.test(f))pool=pool.filter(x=>x.t==='inf');
  if(/炮兵/.test(f))pool=pool.filter(x=>x.t==='art');
  if(/海军/.test(f))pool=pool.filter(x=>_isNavyCard(x)||x.x==='NavalWarfare'||x.t==='order'&&/海军/.test(x.e||''));
  if(/特种/.test(f))pool=pool.filter(x=>x.r==='Special');
  if(/精英/.test(f))pool=pool.filter(x=>x.r==='Elite');
  if(/花费不大于\s*(\d+)/.test(f)){const n=+f.match(/花费不大于\s*(\d+)/)[1];pool=pool.filter(x=>x.c<=n);}
  if(/花费不小于\s*(\d+)/.test(f)){const n=+f.match(/花费不小于\s*(\d+)/)[1];pool=pool.filter(x=>x.c>=n);}
  if(/突击队/.test(f))pool=pool.filter(x=>/突击队/.test(x.n||''));
  if(!pool.length)pool=DB.filter(x=>x.t!=='counter'&&x.x!=='OnlySpawnable');
  return pool;
}
function _developOnce(w,filterText,exactList,done){
  const s=sideOf(w);
  let pool;
  if(exactList&&exactList.length){
    pool=exactList.map(nm=>findCardByName(nm)).filter(Boolean).map(x=>x);
  }else{
    pool=_developPool(filterText||'',w);
  }
  if(!pool.length)pool=_developPool('',w);
  const picks=shuffle(pool.slice()).slice(0,3).map(x=>makeCard(x.i));
  const settle=(card)=>{
    if(!card)return;
    if(s.hand.length<9)s.hand.push(card);else s.discard.push(card);
    log((w==='player'?'我方':'敌方')+'开发：'+card.n+' 加入手牌');
    if(done)done(card);
  };
  if(w!=='player'){settle(picks[0]);return picks[0];}
  openPick('开发 · 从 3 张中选择 1 张加入手牌',picks,settle,'点击卡牌加入手牌');
  return null;
}
function _effDevelop(p,w,side,source,c,st){
  const scan=_maskQuotes(p);
  if(!/开发/.test(scan))return false;
  const s=sideOf(w);
  // 从“A”、“B”和“C”中开发 1 张
  const names=[...p.matchAll(/[“"']([^”"']+)[”"']/g)].map(m=>m[1]);
  if(/中开发/.test(scan)&&names.length){
    const card=_developOnce(w,'',names,(cd)=>{st.developed=cd;st.added.push(cd);if(w==='player')render();});
    if(card){st.developed=card;st.added.push(card);}
    // 若还有额外开发（同一句“开发 1 张，开发 1 张...”）由后续子句处理
    return true;
  }
  let m=scan.match(/开发\s*(\d+)\s*张([^，。]*)/);
  if(!m){
    // “额外开发 1 张...”
    if(/额外开发/.test(scan)){m=scan.match(/额外开发\s*(\d+)\s*张([^，。]*)/);}
  }
  if(!m)return false;
  let cnt=Math.min(3,+m[1]||1);
  let f=(m[2]||'').trim();
  // 若有友方突击队，额外开发 1 张英国指令
  if(/英国特种单位/.test(f)&&/友方突击队/.test(scan)){
    if(_myUnits(w).some(u=>/突击队/.test(u.n||''))){/* 下一子句“额外开发”会处理 */}
  }
  const run=()=>{
    const card=_developOnce(w,f,null,(cd)=>{st.developed=cd;st.added.push(cd);if(w==='player')render();});
    if(card){st.developed=card;st.added.push(card);}
  };
  for(let i=0;i<cnt;i++){
    if(w==='player'&&i<cnt-1){
      _developOnce(w,f,null,(cd)=>{st.developed=cd;st.added.push(cd);});
    }else run();
  }
  return true;
}

/* ---------- 8. 修饰 / 增益 / 总部 / 指挥点 / 压制 / 撤退 / 战斗 / 弃牌 / 情报 ---------- */
function _effModifier(p,w,side,source,c,st){
  const scan=_maskQuotes(p);
  if(!_isModifierClause(p))return false;
  let targets=null;
  if(st.added&&st.added.length)targets=st.added.slice();
  else if(st.targets&&st.targets.length)targets=st.targets.slice();
  else if(st.drawn&&st.drawn.length)targets=st.drawn.slice();
  else if(c&&c.unit&&findUnit(c.unit.uid)&&c.unit!==source)targets=[c.unit];
  else if(st.lastTarget&&findUnit(st.lastTarget.uid))targets=[st.lastTarget];
  else if(source)targets=[source];
  const grantM=p.match(/(?:^获得|^且|^使其获得)[：:]\s*[“"']([\s\S]*?)[”"']\s*[。]?/);
  if(grantM&&(/^(?:获得|且)[：:]/.test(scan))){
    const g=normText(grantM[1]);
    if(!g||!targets)return false;
    let any=false;
    for(const t of targets){
      if(!t||(!t.owner&&(t.t==='order'||t.t==='counter')))continue;
      if(/^使用时/.test(g))t.grantedOnPlay=((t.grantedOnPlay||'')+' '+g.replace(/^使用[时后][，,：:]?\s*/,'')).trim();
      else t.e=((t.e||'')?t.e+'\n':'')+g;
      any=true;
    }
    if(any)log('获得效果：'+g.replace(/\s+/g,' ').slice(0,24));
    return any;
  }
  const hasMod=/[+-]?\d+\s*\+\s*[+-]?\d+|[+-]\d+\s*(?:攻击力|防御力)|翻倍|所有数值|闪击|守护|烟幕|奋战|伏击|冲击|动员|收缴|隐蔽|协力|重甲|情报|行动花费|花费为\s*0|花费\s*[+-]|免疫|无法攻击|无法撤退|无法被|忽略/.test(scan);
  if(!hasMod||!targets||!targets.length)return false;
  const temp=_isTempClause(scan)||!!st.tempTurn;
  for(const t of targets){
    if(!t)continue;
    if(t.owner)_modUnit(t,p,{temp});
    else if(t.t!=='order'&&t.t!=='counter')_applyCardMods([t],p);
  }
  log('效果：'+p.replace(/^使其/,'').slice(0,28));
  return true;
}
function _buffTargets(scan,w,side,source,st){
  const me=side;
  if(/本单位|自身/.test(scan)&&!/使\s*\d/.test(scan))return source&&source.owner?[source]:[];
  if(/将其|使其|对其/.test(scan)&&!/1\s*个/.test(scan)){
    if(st.targets&&st.targets.length)return st.targets.slice();
    if(st.lastTarget)return [st.lastTarget];
    if(st.added&&st.added.length)return st.added.filter(u=>u.owner).slice();
  }
  if(/所有|全部/.test(scan)){
    let pool=_allBF();
    if(/敌方|对手/.test(scan)&&!/友方/.test(scan))pool=_enemyUnits(w);
    else if(/友方|我方/.test(scan))pool=_myUnits(w);
    if(/其他友方|其他/.test(scan))pool=pool.filter(u=>u!==source);
    if(/前线/.test(scan))pool=pool.filter(u=>zoneOf(u)==='front');
    if(/支援阵线/.test(scan))pool=pool.filter(u=>zoneOf(u)!=='front');
    if(/钳击/.test(scan))pool=pool.filter(u=>u.pincerMate);
    if(/山地/.test(scan))pool=pool.filter(u=>rawAb(u,'alpine'));
    if(/中立/.test(scan))pool=pool.filter(u=>u.f===11);
    if(/日本/.test(scan))pool=pool.filter(u=>u.f===3);
    if(/德国/.test(scan))pool=pool.filter(u=>u.f===1);
    if(/喷火/.test(scan))pool=pool.filter(u=>/喷火/.test(u.n||''));
    if(/T-34/.test(scan))pool=pool.filter(u=>/T-34/.test(u.n||''));
    const nm=(scan.match(/“([^”]+)”/)||[])[1];if(nm)pool=pool.filter(u=>u.n===nm);
    return pool.filter(u=>!(u.owner!==w&&isHidden(u,w)));
  }
  if(/其他友方/.test(scan))return _myUnits(w).filter(u=>u!==source&&(!/钳击/.test(scan)||u.pincerMate)&&(!/山地/.test(scan)||rawAb(u,'alpine'))&&(!/中立/.test(scan)||u.f===11));
  if(G.selTargets&&G.selTargets.length)return G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
  if(st.targets&&st.targets.length&&/使其|对其/.test(scan))return st.targets.slice();
  if(/1\s*个|选择\s*1\s*个/.test(scan)){
    let pool=_targetsFromClause(scan,w,side,source,st);
    if(/敌方|对手/.test(scan)&&!/友方/.test(scan))pool=pool.filter(u=>u.owner!==w);
    if(/友方|我方/.test(scan))pool=pool.filter(u=>u.owner===w);
    const deb=/-(\d+)\s*攻击力|-[ ]?\d+\s*防御力|压制|抑制|失去/.test(scan)&&!/\+\d+\s*攻击力/.test(scan);
    if(deb){const es=pool.filter(u=>u.owner!==w);if(es.length)return es.slice(0,targetCount(scan));}
    if(pool.length)return pool.slice(0,targetCount(scan));
    const mine=_myUnits(w).filter(u=>!isHidden(u,w));if(mine.length)return mine.slice(0,targetCount(scan));
  }
  if(source&&source.owner)return [source];
  return [];
}
function _effBuff(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  // 手牌修改
  if(/手牌|手中/.test(scan)&&/所有|使|将/.test(scan)&&!/抽|弃|加入|洗入/.test(scan)){
    let cards;
    if(/敌方|对手/.test(scan))cards=opp.hand;
    else cards=me.hand;
    cards=cards.slice();
    if(/单位/.test(scan)&&/单位牌|中的所有单位|中的单位/.test(scan))cards=cards.filter(x=>x.t!=='order'&&x.t!=='counter');
    if(!cards.length)return false;
    cards.forEach(cd=>_applyCardMods([cd],p));
    log('手牌效果：'+p.slice(0,26));return true;
  }
  // 卡组修改
  if(/(?:卡组|牌库)/.test(scan)&&/所有|使|将|中(?:的)?所有/.test(scan)&&!/抽|加入|洗|顶|复制|召集|开发|花费不小于|随机/.test(scan)){
    let cards;
    if(/敌方|对手/.test(scan))cards=opp.deck.slice();
    else if(/友方|我方/.test(scan))cards=me.deck.slice();
    else return false;
    if(/日本/.test(scan))cards=cards.filter(x=>x.f===3);
    else if(/德国/.test(scan))cards=cards.filter(x=>x.f===1);
    else if(/英国/.test(scan))cards=cards.filter(x=>x.f===2);
    else if(/美国/.test(scan))cards=cards.filter(x=>x.f===5);
    else if(/苏联/.test(scan))cards=cards.filter(x=>x.f===4);
    if(/单位/.test(scan))cards=cards.filter(x=>x.t!=='order'&&x.t!=='counter');
    if(!cards.length)return false;
    cards.forEach(cd=>_applyCardMods([cd],p));
    log('卡组效果：'+p.slice(0,26));return true;
  }
  const hasMod=/[+-]?\d+\s*\+\s*[+-]?\d+|[+-]\d+\s*(?:攻击力|防御力)|翻倍|所有数值|闪击|守护|烟幕|奋战|伏击|冲击|动员|收缴|隐蔽|协力|重甲|情报|行动花费|花费为\s*0|花费\s*[+-]|免疫|获得|失去|具有/.test(scan);
  if(!hasMod)return false;
  if(/总部/.test(scan)&&!/(?:单位|本单位|陆军|空军|坦克|步兵|炮兵)/.test(scan))return false;
  const targets=_buffTargets(scan,w,side,source,st);
  if(!targets.length&&!/单位/.test(scan))return false;
  const temp=_isTempClause(scan)||!!st.tempTurn;
  targets.forEach(u=>{if(findUnit(u.uid))_modUnit(u,p,{temp});});
  st.targets=targets;if(targets[0])st.lastTarget=targets[0];
  // 单位和总部混合加防
  if(/总部/.test(scan)&&/单位/.test(scan)){
    const dm=scan.match(/\+(\d+)\s*防御力/);
    if(dm){
      const amt=+dm[1];
      if(/敌方总部|对手总部/.test(scan))_applyHqGain(opp,w,side,amt,source,c);
      else _applyHqGain(me,w,side,amt,source,c);
    }
    if(/本单位/.test(scan)&&source&&source.owner&&!targets.includes(source)&&/\+(\d+)\s*防御力/.test(scan)){
      _modUnit(source,'+'+scan.match(/\+(\d+)\s*防御力/)[1]+' 防御力',{temp});
    }
  }
  if(targets.length)log(targets.map(u=>u.n).join('、')+' ← '+p.slice(0,24));
  return targets.length>0;
}
function _applyHqGain(sideObj,viewerW,actorW,amt,source,ctx){
  if(!amt||!sideObj)return 0;
  if(_allBF().some(u=>/双方总部无法获得防御力/.test(u.e||''))){log('双方总部无法获得防御力');return 0;}
  if(_allBF().some(u=>/总部获得防御力时，改为受到等量伤害/.test(u.e||''))){
    dmgHQ(sideObj,amt,sideObj===G.P?'#playerHQ':'#enemyHQ',source);
    log('总部获得防御力改为受到 '+amt+' 点伤害');return 0;
  }
  const victim=sideObj===G.P?'player':'enemy';
  if(sideObj.hqImmune){toast('🛡 总部处于免疫状态');return 0;}
  sideObj.hq+=amt;
  const el=$(sideObj===G.P?'#playerHQ':'#enemyHQ');
  if(el){const p=centerOf(el);floatNum(p.x,p.y,'+'+amt,'#7fe0a0')}
  log((victim==='player'?'我方':'敌方')+'总部 +'+amt+' 防御力');
  if(!G._inHqGain){
    G._inHqGain=true;
    try{fireEvent(victim,'hqGainDef',{side:victim,amount:amt});}finally{G._inHqGain=false;}
  }
  return amt;
}
function _effHQ(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(!/总部/.test(scan))return false;
  if(/对(?:敌方|对手)?总部造成/.test(scan)&&/伤害/.test(scan))return false;
  if(/受到伤害|被攻击|即将受到|累计|损失/.test(scan)&&!/获得防御力/.test(scan)&&!/额外获得/.test(scan))return false;
  if(/额外获得\s*(\d+)\s*点/.test(scan)){
    const n=+scan.match(/额外获得\s*(\d+)\s*点/)[1];
    if(G._inHqGain||(c&&c._hqGainEvent)){
      me.hq+=n;log('总部额外 +'+n+' 防御力');return true;
    }
    me.hq+=n;log('总部 +'+n+' 防御力');return true;
  }
  if(/友方总部具有免疫|总部具有免疫/.test(scan))return false;
  if(/将友方总部防御力设为回合开始时的数值/.test(scan)){
    me.hq=me.turnStartHq!=null?me.turnStartHq:me.hq;log('友方总部防御力回到回合开始时：'+me.hq);return true;
  }
  let m=scan.match(/(?:使|将)?友方总部的防御力(?:设)?为\s*(\d+)/);
  if(m){me.hq=+m[1];log('友方总部防御力设为 '+me.hq);return true;}
  if(/无法获得防御力/.test(scan))return false;
  if(!/获得|恢复|增加/.test(scan))return false;
  let targetSide=null;
  if(/敌方总部|对手总部/.test(scan)&&!/友方/.test(scan))targetSide=opp;
  else if(/双方总部/.test(scan))targetSide='both';
  else if(/友方总部|我方总部|使总部获得|总部获得/.test(scan))targetSide=me;
  else return false;
  let amt=0;
  if(/等同于|同等|等量/.test(scan)){
    if(/其花费/.test(scan))amt=(st.lastDrawn&&st.lastDrawn.c)||(st.lastCopiedCard&&st.lastCopiedCard.c)||(source&&source.c)||0;
    else if(/其行动花费/.test(scan))amt=(c&&c.unit&&effOp(c.unit))||st.lastOpCost||(source&&effOp(source))||0;
    else if(/场上所有卡牌数|场上所有牌数/.test(scan))amt=_allBF().length;
    else if(/其防御力/.test(scan))amt=(st.lastTarget&&_totalDef(st.lastTarget))||(c&&c.unit&&_totalDef(c.unit))||0;
    else if(/其攻击力/.test(scan))amt=(st.lastTarget&&(st.lastTarget.curA+(st.lastTarget.buffA||0)))||0;
    else if(/敌方明牌数/.test(scan))amt=_knownCards(w).length;
    else if(/友方总部防御力/.test(scan))amt=me.hq;
    else amt=(c&&c.dmg)||st.lastDmg||0;
  }else{
    const mm=scan.match(/\+\s*(\d+)\s*点?\s*防御力|获得\s*(\d+)\s*点?\s*防御力|恢复\s*(\d+)\s*点?\s*防御力|增加\s*(\d+)\s*点?\s*防御力/);
    amt=mm?+(mm[1]||mm[2]||mm[3]||mm[4]||0):0;
  }
  if(!amt)return false;
  if(targetSide==='both'){_applyHqGain(G.P,w,side,amt,source,c);_applyHqGain(G.E,w,side,amt,source,c);}
  else _applyHqGain(targetSide,w,side,amt,source,c);
  return true;
}
function _effKredit(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(!/指挥点/.test(scan))return false;
  if(/将友方指挥点槽数与敌方相等|使友方指挥点槽数与敌方相等/.test(scan)){
    const d=opp.kmax-me.kmax;me.kmax=Math.max(0,opp.kmax);me.kredit=Math.min(me.kredit,me.kmax);
    log('指挥点槽数与敌方相等：'+me.kmax);
    try{if(d>0)fireEvent(w,'slotGain',{count:d});else if(d<0)fireEvent(w,'slotLose',{count:-d});}catch(e){}
    return true;
  }
  let m=scan.match(/(额外)?获得\s*(\d+)\s*个指挥点槽/);
  if(m){
    const n=+m[2];
    let sides=[w];
    if(/双方|各自/.test(scan))sides=['player','enemy'];
    else if(/敌方|对手/.test(scan))sides=[other(w)];
    for(const who of sides){
      const s=sideOf(who);s.kmax=Math.min(12,(s.kmax||0)+n);s.kredit=Math.min(s.kmax,(s.kredit||0)+n);
      try{fireEvent(who,'slotGain',{count:n});}catch(e){}
    }
    log((sides.length>1?'双方':(sides[0]===w?'':'敌方'))+'获得 '+n+' 个指挥点槽');return true;
  }
  m=scan.match(/失去\s*(\d+)\s*个指挥点槽/);
  if(m){
    const n=+m[1];let sides=[w];
    if(/双方|各自/.test(scan))sides=['player','enemy'];
    else if(/敌方|对手/.test(scan))sides=[other(w)];
    for(const who of sides){const s=sideOf(who);s.kmax=Math.max(0,s.kmax-n);s.kredit=Math.min(s.kredit,s.kmax);try{fireEvent(who,'slotLose',{count:n});}catch(e){}}
    log('失去 '+n+' 个指挥点槽');return true;
  }
  if(/失去所有指挥点|失去剩余指挥点|失去全部指挥点/.test(scan)){me.kredit=0;log('失去所有指挥点');return true;}
  if(/敌方|对手/.test(scan)){
    m=scan.match(/失去\s*(\d+)\s*个指挥点/);
    if(m){opp.kredit=Math.max(0,opp.kredit-+m[1]);log('敌方失去 '+m[1]+' 个指挥点');return true;}
    return false;
  }
  m=scan.match(/失去\s*(\d+)\s*个指挥点(?!槽)/);
  if(m){me.kredit=Math.max(0,me.kredit-+m[1]);log('失去 '+m[1]+' 个指挥点');return true;}
  m=scan.match(/(?:额外)?获得\s*(\d+)\s*个指挥点(?!槽)/);
  if(m){
    me.kredit=Math.min(me.kmax,me.kredit+ +m[1]);
    log('获得 '+m[1]+' 个指挥点');return true;
  }
  m=scan.match(/恢复\s*(\d+)\s*个指挥点/);
  if(m){me.kredit=Math.min(me.kmax,me.kredit+ +m[1]);log('恢复 '+m[1]+' 个指挥点');return true;}
  return false;
}
function _isImmuneToPin(u){
  if(!u)return false;
  if(u.pincerNoPin)return true;
  for(const seg of effectSegments(u.e||'')){
    if(/无法被压制/.test(seg.text)&&!/钳击[：:]/.test(seg.text))return true;
  }
  return false;
}
function pinUnit(u){
  if(!u)return u;
  if(_isImmuneToPin(u)){log(u.n+' 无法被压制');return u;}
  u.pinned=2;syncTired(u);
  try{fireEvent(u.owner,'pinned',{unit:u});}catch(e){}
  return u;
}
function suppressUnit(u){
  if(!u)return u;
  if(/无法被抑制|无法被压制或被抑制|无法撤退或被抑制/.test(u.e||'')){log(u.n+' 无法被抑制');return u;}
  u.b=[];u.suppressed=true;u.buffA=0;u.buffD=0;u.curA=u.fresh.a;u.curD=u.fresh.d;u.opMod=0;u.opCost=u.fresh.o;u.mobActive=false;u.shockPending=false;u.pinned=0;u._once={};
  return u;
}
function _effSuppressPin(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  const isSupp=/抑制/.test(scan),isPin=/压制/.test(scan)&&!/被压制|移除压制|无法被压制|压制移除/.test(scan);
  if(!isSupp&&!isPin)return false;
  if(/压制移除|移除压制|若其已被压制/.test(scan)&&!/压制\s*1\s*个|压制所有|压制前线|将其压制|随机压制/.test(scan))return false;
  let targets=[];
  if(/所有|全部/.test(scan)){
    if(/友方/.test(scan)&&!/敌方/.test(scan))targets=_myUnits(w);
    else if(/敌方|对手/.test(scan))targets=_enemyUnits(w);
    else targets=_allBF();
    if(/前线/.test(scan))targets=targets.filter(u=>zoneOf(u)==='front');
    if(/支援阵线/.test(scan))targets=targets.filter(u=>zoneOf(u)!=='front');
    if(/陆军/.test(scan))targets=targets.filter(u=>!isAir(u));
    if(/空军/.test(scan))targets=targets.filter(u=>isAir(u));
    targets=targets.filter(u=>!isHidden(u,w));
  }else if(/将其|使其被/.test(scan)){
    if(st.lastTarget)targets=[st.lastTarget];
    else if(st.targets&&st.targets.length)targets=st.targets.slice(0,1);
    else if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
  }else if(/^压制$|^抑制$|^压制并|^抑制并/.test(scan)){
    targets=st.lastTarget?[st.lastTarget]:[];
  }else if(/1\s*个|单位/.test(scan)){
    if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    if(!targets.length&&st.lastTarget&&/对其/.test(scan))targets=[st.lastTarget];
    if(!targets.length){
      let cand=_targetsFromClause(scan,w,side,source,st);
      if(/敌方|对手/.test(scan)||/随机/.test(scan))cand=cand.filter(u=>u.owner!==w);
      if(/友方/.test(scan))cand=cand.filter(u=>u.owner===w);
      cand=cand.filter(u=>!isHidden(u,w));
      if(!cand.length){const es=_enemyUnits(w).filter(u=>!isHidden(u,w));cand=es;}
      if(/随机/.test(scan))targets=cand.length?[cand[Math.floor(Math.random()*cand.length)]]:[];
      else targets=cand.slice(0,1);
    }
  }
  if(!targets.length)return false;
  let n=0;
  for(const u of targets){
    if(!u||!findUnit(u.uid))continue;
    if(isSupp){if(!u.suppressed){suppressUnit(u);n++;log('抑制 '+u.n);}}
    else{
      if(_isImmuneToPin(u)){log(u.n+' 无法被压制');continue;}
      if(!u.pinned){pinUnit(u);n++;log('压制 '+u.n);}
    }
  }
  st.targets=targets;if(targets[0])st.lastTarget=targets[0];
  return n>0;
}
function _returnToHand(u){
  if(!u||!findUnit(u.uid))return;
  const w=u.owner,s=sideOf(w);
  G.front=G.front.filter(x=>x!==u);G.P.support=G.P.support.filter(x=>x!==u);G.E.support=G.E.support.filter(x=>x!==u);
  u.owner=null;u.zone=null;u.suppressed=false;u.pinned=0;u.covert=false;u.revealed=false;u.pincerNoPin=false;
  u.b=[...u.fresh.b];u.curA=u.fresh.a;u.curD=u.fresh.d;u.buffA=0;u.buffD=0;u.tempBuffA=0;u.tempBuffD=0;u.opMod=0;u.opCost=u.fresh.o;
  u.mobActive=u.b.includes('mobilize');u.shockPending=u.b.includes('shock');u.attacks=0;u.moved=false;u.deployTired=true;u.tired=true;u._once={};
  if(s.hand.length<9)s.hand.push(u);else s.discard.push(u);
  recomputeFrontOwner();clearPincer();
  log(u.n+' 返回手牌');
}
function _removeUnit(u){
  if(!u||!findUnit(u.uid))return;
  G.front=G.front.filter(x=>x!==u);G.P.support=G.P.support.filter(x=>x!==u);G.E.support=G.E.support.filter(x=>x!==u);
  u._banished=true;u.zone=null;u.curD=0;u.buffD=0;
  log(u.n+' 被移除出战场');
  recomputeFrontOwner();clearPincer();
}
function _effRetreatRemove(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(/返回手牌|回到手中|返回所有者手牌/.test(scan)){
    let pool=[];
    if(/所有其他单位|所有单位/.test(scan)){
      pool=_allBF().filter(u=>!/其他/.test(scan)||u!==source);
      if(/敌方/.test(scan))pool=pool.filter(u=>u.owner!==w);
      pool=pool.filter(u=>!isHidden(u,w));
    }else if(/所有敌方单位|所有敌方目标/.test(scan))pool=_enemyUnits(w).filter(u=>!isHidden(u,w));
    else{
      if(G.selTargets&&G.selTargets.length)pool=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
      else if(st.lastTarget&&/将其/.test(scan))pool=[st.lastTarget];
      else{
        let cand=_targetsFromClause(scan,w,side,source,st).filter(u=>!isHidden(u,w));
        if(/友方/.test(scan)){const fs=cand.filter(u=>u.owner===w);if(fs.length)cand=fs;}
        else{const es=cand.filter(u=>u.owner!==w);if(es.length)cand=es;}
        pool=cand.slice(0,1);
      }
    }
    if(!pool.length)return false;
    pool.forEach(u=>_returnToHand(u));
    st.targets=pool;st.lastTarget=pool[0];return true;
  }
  if(/(?:返回|置于)(?:所有者)?卡组顶|返回(?:所有者)?卡组|洗入(?:所有者)?卡组|置于卡组底/.test(scan)&&!/加入(?:卡组|牌库)/.test(scan)){
    if(/张|手牌|手中/.test(scan)&&!/单位|目标/.test(scan))return false;
    let targets=[];
    if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    else if(st.lastTarget&&/将其|将其返回/.test(scan))targets=[st.lastTarget];
    else{
      let cand=_targetsFromClause(scan,w,side,source,st).filter(u=>!isHidden(u,w));
      let es=cand.filter(u=>u.owner!==w);if(!es.length)es=cand;
      targets=es.slice(0,1);
    }
    if(!targets.length)return false;
    for(const u of targets){
      if(!findUnit(u.uid))continue;
      const ow=u.owner,os=sideOf(ow);
      G.front=G.front.filter(x=>x!==u);G.P.support=G.P.support.filter(x=>x!==u);G.E.support=G.E.support.filter(x=>x!==u);
      u.owner=null;u.zone=null;u.curA=u.fresh.a;u.curD=u.fresh.d;u.buffA=0;u.buffD=0;u.suppressed=false;u.pinned=0;u.deployTired=true;u.tired=true;
      if(/洗入/.test(scan)){os.deck.push(u);os.deck=shuffle(os.deck);}
      else if(/卡组底/.test(scan))os.deck.unshift(u);
      else os.deck.push(u);
      log(u.n+' 返回卡组'+(/洗入/.test(scan)?'并洗牌':/底/.test(scan)?'底':'顶'));
    }
    recomputeFrontOwner();clearPincer();
    st.targets=targets;st.lastTarget=targets[0];return true;
  }
  if(/移除/.test(scan)&&!/移除压制|移除.*(?:花费|手牌|卡组|牌库|效果|抑制|压制)/.test(scan)){
    let targets=[];
    if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    else if(st.lastTarget&&/将其/.test(scan))targets=[st.lastTarget];
    else if(/若其已被压制|已被压制/.test(scan)){
      let pool=_allBF().filter(u=>u.pinned&&!isHidden(u,w));
      const cm=scan.match(/花费不大于\s*(\d+)/);if(cm)pool=pool.filter(u=>(u.c||0)<=+cm[1]);
      targets=pool.slice(0,1);
    }else if(/移除\s*1?\s*个?|移除.*(?:单位|目标)/.test(scan)){
      let pool=_targetsFromClause(scan,w,side,source,st).filter(u=>!isHidden(u,w));
      const es=pool.filter(u=>u.owner!==w);if(es.length&&!/友方/.test(scan))pool=es;
      const cm=scan.match(/花费不大于\s*(\d+)/);if(cm)pool=pool.filter(u=>(u.c||0)<=+cm[1]);
      const am=scan.match(/攻击力不大于\s*(\d+)/);if(am)pool=pool.filter(u=>(u.curA+(u.buffA||0))<=+am[1]);
      targets=pool.slice(0,1);
    }else{
      // 纯 "移除这个单位" or counter removal with ctx.target?
      const tg=st.lastTarget||(c&&(c.unit||c.target||c.attacker));
      if(tg&&findUnit(tg.uid))targets=[tg];
    }
    if(!targets.length)return false;
    st.lastRemovedObj=targets[0];
    targets.forEach(u=>_removeUnit(u));
    st.targets=targets;st.lastTarget=targets[0]||st.lastTarget;
    return true;
  }
  if(/撤退/.test(scan)&&!/无法撤退/.test(scan)){
    let targets=[];
    if(/所有单位/.test(scan)&&!/友方/.test(scan))targets=_allBF().filter(u=>!isHidden(u,w));
    else if(/所有友方单位/.test(scan))targets=_myUnits(w).filter(u=>!isHidden(u,w));
    else if(/所有敌方单位/.test(scan))targets=_enemyUnits(w).filter(u=>!isHidden(u,w));
    else if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    else if(st.lastTarget&&/将其/.test(scan))targets=[st.lastTarget];
    else{
      let pool=_targetsFromClause(scan,w,side,source,st).filter(u=>!isHidden(u,w));
      if(/友方/.test(scan)){const fs=pool.filter(u=>u.owner===w);if(fs.length)pool=fs;}
      else{const es=pool.filter(u=>u.owner!==w);if(es.length)pool=es;}
      targets=pool.slice(0,1);
    }
    if(!targets.length)return false;
    targets.forEach(u=>retreatUnit(u));
    st.targets=targets;st.lastTarget=targets[0]||st.lastTarget;return true;
  }
  return false;
}
function _effBattle(p,w,side,source,c,st){
  const scan=_maskQuotes(p);
  if(/成为攻击目标/.test(scan)){
    if(c&&c.attacker&&st.added&&st.added[0]){c.redirectTarget=st.added[0];log('使其成为攻击目标');return true;}
    return false;
  }
  if(!/战斗/.test(scan))return false;
  let attackers=[];
  const am=scan.match(/使\s*(\d+)\s*个友方单位与/);
  if(am){
    const an=Math.min(3,+am[1]||1);
    attackers=_myUnits(w).filter(u=>!isHidden(u,w)).sort((a,b)=>(b.curA+b.buffA)-(a.curA+a.buffA)).slice(0,an);
  }else if(/使.*战斗|使其战斗|与\s*\d+\s*个.*战斗/.test(scan)){
    const a=(st.added&&st.added.find(x=>x.owner))||(source&&source.owner?source:null);
    if(a)attackers=[a];
  }
  if(!attackers.length)return false;
  const tm=scan.match(/与\s*(\d+)\s*个/);
  const n=tm?Math.min(3,+tm[1]||1):1;
  let targets=[];
  if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
  if(!targets.length){
    let es=_enemyUnits(w).filter(u=>!isHidden(u,w));
    if(!es.length){targets=_allBF().filter(u=>u!==attackers[0]&&!isHidden(u,w));}
    else targets=es.sort((a,b)=>(a.curD+a.buffD)-(b.curD+b.buffD));
  }
  if(!targets.length)return false;
  targetpool: for(let i=0;i<attackers.length;i++){
    const a=attackers[i],b=targets[i%targets.length];
    if(a&&b&&findUnit(a.uid)&&findUnit(b.uid))forceBattle(a,b);
  }
  st.lastTarget=targets[0];
  return true;
}
function _onDiscard(s,cd,viewerW){
  if(cd&&cd.e&&/被弃掉时/.test(cd.e)){
    const seg=effectSegments(cd.e).find(x=>x.phase==='trigger'&&/被弃掉时/.test(x.text));
    if(seg){log(cd.n+'：被弃掉时触发');resolveRaw(effectBody(seg.text),sideOf(s===G.P?'player':'enemy'),cd);}
  }
  try{fireEvent(s===G.P?'player':'enemy','discard',{card:cd});}catch(e){}
}
function _effDiscard(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(!/弃掉|丢弃|弃\s*\d|弃牌/.test(scan))return false;
  if(/洗入卡组|被弃掉时/.test(scan))return false;
  if(/弃掉此牌|将其弃掉|弃掉该牌/.test(scan)){
    const card=st.lastDrawn||source;
    if(card&&card.uid){
      for(const s of [me,opp]){const i=s.hand.findIndex(x=>x.uid===card.uid);if(i>=0){s.hand.splice(i,1);s.discard.push(card);log('弃掉 '+card.n);break;}}
    }
    return true;
  }
  if(/所有手牌|全部手牌/.test(scan)){
    const s=/敌方|对手/.test(scan)?opp:me;
    const arr=s.hand.splice(0,s.hand.length);
    arr.forEach(cd=>{s.discard.push(cd);_onDiscard(s,cd,w);});
    log('弃掉 '+arr.length+' 张手牌');return true;
  }
  let s=me;
  if(/使(?:敌方|对手)|敌方|对手/.test(scan))s=opp;
  if(!s.hand.length)return false;
  const m=scan.match(/弃掉?\s*(?:最左侧|最右侧)?\s*(?:(\d+)\s*张)?/);
  const cnt=m&&m[1]?Math.min(5,+m[1]):1;
  const picked=[];
  if(/最右侧/.test(scan)){picked.push(s.hand[s.hand.length-1]);s.hand.pop();}
  else if(/最左侧/.test(scan)&&!/随机/.test(scan)){picked.push(s.hand[0]);s.hand.shift();}
  else if(/随机/.test(scan)){
    for(let i=0;i<cnt&&s.hand.length;i++){const idx=Math.floor(Math.random()*s.hand.length);picked.push(s.hand[idx]);s.hand.splice(idx,1);}
  }else{
    const idx=0;picked.push(s.hand[idx]);s.hand.splice(idx,1);
  }
  for(const cd of picked){
    s.discard.push(cd);st.lastDiscarded=cd;_onDiscard(s,cd,w);
    log('弃掉 '+cd.n);
  }
  return picked.length>0;
}
function _effIntel(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  if(/明牌/.test(scan)&&/花费/.test(scan)&&/(?:\+2|增加\s*2)/.test(scan)){
    const known=_knownCards(w);
    if(known.length){
      const pk=known[Math.floor(Math.random()*known.length)];
      pk.costMod=(pk.costMod||0)+2;log('明牌 '+pk.n+' 花费 +2');return true;
    }
    return false;
  }
  if(/每溢出/.test(scan))return false;
  if(/获得情报|触发情报/.test(scan)||/^情报\s*\d/.test(scan)){
    const m=scan.match(/情报\s*(\d+)/);
    const n=m?+m[1]:1;
    grantIntel(w,n,source);
    return true;
  }
  return false;
}
function _effMisc(p,w,side,source,c,st){
  const scan=_maskQuotes(p);const me=side,opp=w==='player'?G.E:G.P;
  let acted=false;
  // 下个友方回合开始时 ...
  if(/下个(?:友方|我方)?回合开始时/.test(scan)){
    const s=sideOf(w);
    if(/将其返回战场|返回战场/.test(scan)&&st.lastRemovedObj){
      const u=st.lastRemovedObj;
      s.pending=s.pending||[];s.pending.push({type:'return',unit:u,owner:w});
      log(u.n+' 将在下个回合开始时返回战场');st.lastRemovedObj=null;return true;
    }
    queueDelayed(w,p,source);
    if(/失去\s*(\d+)\s*个指挥点/.test(scan)){/* delayed handles later */}
    return true;
  }
  // 本回合此单位能再次行动
  if(/本回合此单位能再次行动|本回合可以再次行动|本回合能再次行动/.test(scan)){
    const u=st.lastTarget||source;
    if(u&&findUnit(u.uid)){u.moved=false;u.attacks=0;u.deployTired=false;u.tired=false;syncTired(u);log(u.n+' 本回合可再次行动');return true;}
  }
  // 忽略无法攻击敌方总部
  if(/忽略[“"']?无法攻击敌方总部/.test(scan)){
    _myUnits(w).forEach(u=>{u.noHQAttack=false;u.ignoreNoHQAttack=true;});
    log('友方单位忽略“无法攻击敌方总部”');return true;
  }
  // 改变控制权
  if(/改变控制权|获得控制权|控制权/.test(scan)&&/单位|目标/.test(scan)){
    let pool=_targetsFromClause(scan,w,side,source,st).filter(u=>!isHidden(u,w));
    let es=pool.filter(u=>u.owner!==w);if(!es.length&&/友方/.test(scan))es=pool.filter(u=>u.owner===w);
    const t=es.length?(/随机/.test(scan)?es[Math.floor(Math.random()*es.length)]:es[0]):null;
    if(t){controlUnit(t,/友方/.test(scan)?w:other(w));st.lastTarget=t;return true;}
  }
  // 洗切
  if(/洗切/.test(scan)){
    if(/双方/.test(scan)){_shuffleDeck('player');_shuffleDeck('enemy');log('双方洗切卡组');}
    else if(/敌方|对手/.test(scan)){_shuffleDeck(other(w));log('敌方洗切卡组');}
    else if(/友方|我方|自己|卡组/.test(scan)){_shuffleDeck(w);log('洗切卡组');}
    acted=true;return true;
  }
  // 转换为
  const conv=scan.match(/转换为\s*[“"']?([^”"'\s，,。]+)/)||p.match(/转换为[“"']([^”"']+)[”"']/);
  if(conv&&/转换/.test(scan)){
    const nm=conv[1];
    const d=findCardByName(nm);
    if(d){
      let targets=[];
      if(/手牌/.test(scan)){const s2=/敌方/.test(scan)?opp:me;targets=s2.hand.filter(x=>x.t!=='order'&&x.t!=='counter').slice(0,1);}
      else if(/卡组/.test(scan)){const s2=/敌方/.test(scan)?opp:me;const u=st.lastDrawn||s2.deck[s2.deck.length-1];if(u)targets=[u];}
      else if(G.selTargets&&G.selTargets.length)targets=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
      else if(st.lastTarget)targets=[st.lastTarget];
      else{let pool=_targetsFromClause(scan,w,side,source,st);targets=pool.slice(0,1);}
      for(const t of targets){
        if(t.owner){
          if(/变形|本单位的复制|单位|目标|陆军|空军|坦克/.test(scan)||!/卡$/.test(t.n)){
            _transformUnit(t,d);
          }
        }else{
          t.i=d.i;t.n=d.n;t.c=d.c||0;t.a=d.a||0;t.d=d.d||0;t.t=d.t;t.o=d.o==null?1:d.o;t.f=d.f;t.r=d.r;t.x=d.x;t.g=d.g;t.e=d.e||'';t.b=[...(d.b||[])];t.fresh={a:t.a,d:t.d,c:t.c,b:[...t.b],o:t.o};t.curA=t.a;t.curD=t.d;
          log('转换为 '+d.n);
        }
        fireEvent(w,'convert',{card:t});
      }
      if(targets.length)return true;
    }
  }
  // 随机将卡组中的 N 张...移到卡组顶
  let m=scan.match(/随机将卡组中的\s*(\d+)\s*张([^，。]*?)移到卡组顶/);
  if(m){
    const n=+m[1],f=m[2];
    const pool=me.deck.filter(card=>{
      if(/海军/.test(f))return _isNavyCard(card);
      if(/指令/.test(f))return card.t==='order';
      if(/单位/.test(f))return card.t!=='order'&&card.t!=='counter';
      return true;
    });
    const picks=shuffle(pool.slice()).slice(0,n);
    picks.forEach(cd=>{const i=me.deck.indexOf(cd);if(i>=0){me.deck.splice(i,1);me.deck.push(cd);}});
    log('将 '+picks.length+' 张牌移到卡组顶');return true;
  }
  // 抽取/复制/移除 杂项：使敌方手牌... (handled buff)
  // 将 1 个“X”加入支援阵线等 handled addCards
  return acted;
}
function _transformUnit(u,d){
  if(!u||!d)return;
  u.i=d.i;u.n=d.n;u.c=d.c||0;u.a=d.a||0;u.d=d.d||0;u.t=d.t;u.o=d.o==null?1:d.o;u.f=d.f;u.r=d.r;u.x=d.x;u.g=d.g;u.e=d.e||'';u.b=[...(d.b||[])];
  u.fresh={a:u.a,d:u.d,c:u.c,b:[...u.b],o:u.o};
  u.curA=u.fresh.a;u.curD=u.fresh.d;u.buffA=0;u.buffD=0;u.tempBuffA=0;u.tempBuffD=0;
  u.opMod=0;u.opCost=u.o;u.mobActive=u.b.includes('mobilize');u.shockPending=u.b.includes('shock');
  log(u.n+' 转换完成');
}

/* ---------- 9. 目标池 + 效果分发 ---------- */
function _targetsFromClause(scan,w,side,source,st){
  const me=side,opp=w==='player'?G.E:G.P;
  if(/将其|使其|对其|该单位|这个单位/.test(scan)&&!/1\s*个/.test(scan)){
    if(st.lastTarget)return [st.lastTarget];
    if(st.targets&&st.targets.length)return st.targets.slice();
    if(st.added&&st.added.length)return st.added.filter(u=>u.owner).slice();
    if(st.drawn&&st.drawn.length)return st.drawn.slice();
  }
  if(G.selTargets&&G.selTargets.length){
    const us=G.selTargets.map(uid=>findUnit(uid)).filter(Boolean);
    if(us.length)return us.slice();
  }
  let pool;
  const wantEnemy=/敌方|对手/.test(scan),wantFriendly=/友方|我方/.test(scan);
  if(/所有单位|全体单位/.test(scan)){
    pool=_allBF().slice();
    if(/敌方/.test(scan))pool=pool.filter(u=>u.owner!==w);
    if(/友方/.test(scan)&&!/友方总部/.test(scan))pool=pool.filter(u=>u.owner===w);
  }
  else if(/所有其他单位/.test(scan))pool=_allBF().filter(u=>u!==source);
  else if(/所有(?:其他)?友方|友方所有|友方[^，。]*单位/.test(scan)&&!/敌方/.test(scan))pool=_myUnits(w);
  else if(/所有敌方|敌方所有|敌方[^，。]*单位/.test(scan))pool=_enemyUnits(w);
  else if(/其他友方/.test(scan))pool=_myUnits(w).filter(u=>u!==source);
  else if(/所有受伤|所有其他受伤/.test(scan))pool=_allBF().filter(u=>u!==source&&_isDamaged(u));
  else if(wantFriendly&&!wantEnemy)pool=_myUnits(w);
  else if(wantEnemy&&!wantFriendly)pool=_enemyUnits(w);
  else pool=_allBF();
  const nm=(scan.match(/“([^”]+)”/)||[])[1];
  if(nm)pool=pool.filter(u=>u.n===nm);
  if(/空军/.test(scan)&&!/对空军/.test(scan))pool=pool.filter(u=>isAir(u));
  if(/陆军/.test(scan))pool=pool.filter(u=>!isAir(u));
  if(/坦克/.test(scan)&&!/对坦克/.test(scan))pool=pool.filter(u=>u.t==='tank');
  if(/步兵/.test(scan)&&!/步兵或坦克/.test(scan))pool=pool.filter(u=>u.t==='inf');
  if(/步兵或坦克|步兵和坦克/.test(scan))pool=pool.filter(u=>u.t==='inf'||u.t==='tank');
  if(/炮兵/.test(scan))pool=pool.filter(u=>u.t==='art');
  if(/喷火/.test(scan))pool=pool.filter(u=>/喷火/.test(u.n||''));
  if(/T-34/.test(scan))pool=pool.filter(u=>/T-34/.test(u.n||''));
  if(/突击队/.test(scan))pool=pool.filter(u=>/突击队/.test(u.n||'')||/突击队/.test(u.e||''));
  if(/山地/.test(scan))pool=pool.filter(u=>rawAb(u,'alpine'));
  if(/钳击/.test(scan))pool=pool.filter(u=>u.pincerMate!=null);
  if(/流亡/.test(scan))pool=pool.filter(u=>/流亡/.test(u.e||''));
  if(/中立单位|中立/.test(scan))pool=pool.filter(u=>u.f===11);
  if(/苏联/.test(scan))pool=pool.filter(u=>u.f===4);
  if(/德国/.test(scan))pool=pool.filter(u=>u.f===1);
  if(/日本/.test(scan))pool=pool.filter(u=>u.f===3);
  if(/英国/.test(scan))pool=pool.filter(u=>u.f===2);
  if(/美国/.test(scan))pool=pool.filter(u=>u.f===5);
  if(/受伤/.test(scan))pool=pool.filter(u=>_isDamaged(u));
  if(/老兵/.test(scan))pool=pool.filter(u=>u.veteran);
  if(/前线所有|前线上的|前线\s*\d+\s*个/.test(scan))pool=pool.filter(u=>zoneOf(u)==='front');
  if(/支援阵线所有|支援阵线\s*\d+\s*个/.test(scan))pool=pool.filter(u=>zoneOf(u)!=='front');
  if(/奇数花费/.test(scan))pool=pool.filter(u=>((u.c||0)%2)===1);
  if(/偶数花费/.test(scan))pool=pool.filter(u=>((u.c||0)%2)===0&&(u.c||0)>0);
  let mm=scan.match(/花费不大于\s*(\d+)/);if(mm)pool=pool.filter(u=>(u.c||0)<=+mm[1]);
  mm=scan.match(/花费不小于\s*(\d+)/);if(mm)pool=pool.filter(u=>(u.c||0)>=+mm[1]);
  mm=scan.match(/攻击力不大于\s*(\d+)/);if(mm)pool=pool.filter(u=>(u.curA+(u.buffA||0))<=+mm[1]);
  mm=scan.match(/攻击力不小于\s*(\d+)/);if(mm)pool=pool.filter(u=>(u.curA+(u.buffA||0))>=+mm[1]);
  if(/行动花费为\s*0/.test(scan))pool=pool.filter(u=>effOp(u)===0);
  if(/防御力为\s*1/.test(scan))pool=pool.filter(u=>_totalDef(u)===1);
  if(!/隐蔽单位/.test(scan))pool=pool.filter(u=>!isHidden(u,w));
  const src=source||(G.choosing&&G.choosing.source);
  const isOrder=(src&&src.t==='order')||G._orderResolving;
  if(isOrder)pool=pool.filter(u=>!(u.owner!==w&&/无法被敌方指令指向/.test(u.e||'')));
  return pool;
}
function _applyClause(p,w,side,source,c,st){
  if(!p||!p.trim())return false;
  p=p.trim();
  const scan=_maskQuotes(p);
  if(/^所有单位无法被修复$/.test(scan))return false;
  if(/^(?:本回合|直到回合结束)$/.test(scan)){st.tempTurn=true;return false;}
  // 总部获得防御力时额外+1
  if(/^额外获得\s*(\d+)\s*点$/.test(scan)&&G._inHqGain){
    const n=+scan.match(/(\d+)/)[1];sideOf(w).hq+=n;log('总部额外 +'+n+' 防御力');return true;
  }
  if(_isModifierClause(p)){
    if(_effModifier(p,w,side,source,c,st))return true;
  }
  let acted=false;
  const run=(fn)=>{try{if(fn())acted=true;}catch(e){console.error('effect handler:',p,e);}};
  run(()=>_effForecast(p,w,side,source,c,st));
  if(_isModifierClause(p)&&/^(?:获得|且)[：:]/.test(scan))return acted;
  run(()=>_effIntel(p,w,side,source,c,st));
  run(()=>_effKredit(p,w,side,source,c,st));
  run(()=>_effDevelop(p,w,side,source,c,st));
  run(()=>_effDraw(p,w,side,source,c,st));
  run(()=>_effModifier(p,w,side,source,c,st));
  run(()=>_effRandomAdd(p,w,side,source,c,st));
  run(()=>_effCopy(p,w,side,source,c,st));
  run(()=>_effSummon(p,w,side,source,c,st));
  run(()=>_effAddCards(p,w,side,source,c,st));
  run(()=>_effDiscard(p,w,side,source,c,st));
  run(()=>_effDestroy(p,w,side,source,c,st));
  run(()=>_effDamage(p,w,side,source,c,st));
  run(()=>_effRepair(p,w,side,source,c,st));
  run(()=>_effRetreatRemove(p,w,side,source,c,st));
  run(()=>_effSuppressPin(p,w,side,source,c,st));
  run(()=>_effBattle(p,w,side,source,c,st));
  run(()=>_effHQ(p,w,side,source,c,st));
  run(()=>_effBuff(p,w,side,source,c,st));
  run(()=>_effMisc(p,w,side,source,c,st));
  // 升为老兵（触发条件已在事件/条件阶段通过）
  if(/升为老兵/.test(scan)&&!/升为老兵时/.test(scan)&&source&&source.owner&&findUnit(source.uid)){
    try{
      if(typeof promoteVeteran==='function'&&VETERAN_MAP&&VETERAN_MAP[source.i]&&!source.veteran){
        if(promoteVeteran(source))acted=true;
      }
    }catch(e){console.error(e);}
  }
  return acted;
}

/* ============================================================
   10. 关键词 / 情报 / 隐蔽 / 钳击 / 收缴 / 召唤 / 事件 / 清理
   ============================================================ */
function immuneUnit(u){return !!(u&&u.immune);}
function grantIntel(w,n,source){
  if(!G||!n||n<=0)return 0;
  const s=sideOf(w),o=sideOf(other(w));
  const unknown=o.hand.filter(c=>(c.knownTo||[]).indexOf(w)<0);
  const picks=unknown.slice(0,Math.min(9,n));
  picks.forEach(c=>{c.knownTo=c.knownTo||[];if(c.knownTo.indexOf(w)<0)c.knownTo.push(w);});
  s.intel=o.hand.filter(c=>(c.knownTo||[]).indexOf(w)>=0).length;
  const overflow=Math.max(0,n-picks.length);
  log((w==='player'?'我方':'敌方')+'情报 '+n+'：揭示 '+picks.length+' 张明牌'+(overflow?'（溢出 '+overflow+'）':''));
  if(picks.length)toast('◉ '+(w==='player'?'我方':'敌方')+'情报：'+picks.length+' 张明牌');
  if(overflow>0&&source&&/每溢出\s*1\s*情报/.test(source.e||'')){
    dmgHQ(o,overflow,'#enemyHQ',source);
    log('情报溢出 '+overflow+'：对敌方总部造成 '+overflow+' 点伤害');
  }
  if(G)render();
  return picks.length;
}
function revealCovert(u){
  if(!u||!u.covert||u.revealed)return;
  u.revealed=true;u.covert=false;
  log(u.n+'：隐蔽被揭示');sfx('repair');
  const txt=pickEffectText(u.e||'','reveal');
  if(txt){
    let body=txt.replace(/^揭示[：:]\s*/,'').trim();
    let ok=true;
    // 此前每有一回合在前线：每回合 3 点伤害
    if(/此前每有一回合在前线/.test(body)&&ok){
      const n=u.frontTurns||0;
      if(n>0){for(let i=0;i<n;i++){dmgHQ(sideOf(other(u.owner)),3,'#enemyHQ',u);}log(u.n+'：隐蔽前在前线 '+n+' 回合，造成 '+n+' 次 3 点伤害');}
      body=body.replace(/此前每有一回合在前线[^，,。]*[，,。]?/g,'');
    }
    // 处于隐蔽状态下友方回合每结束一次
    if(/处于隐蔽状态下友方回合每结束一次/.test(body)&&ok){
      const mm=body.match(/获得一次\s*([+-]?\d+)\s*\+\s*([+-]?\d+)/);
      const turns=u.covertTurns||0;
      if(mm&&turns>0){
        const a=+mm[1]*turns,d=+mm[2]*turns;
        _modUnit(u,'+'+a+'+'+d);
        log(u.n+'：已隐蔽 '+turns+' 回合，+'+a+'+'+d);
      }
      body=body.replace(/处于隐蔽状态下友方回合每结束一次[^，。]*[，,。]?/g,'');
    }
    const c1=body.match(/若处于隐蔽的回合数?不小于\s*(\d+)[，,]?\s*/);
    if(c1){if((u.covertTurns||0)<+c1[1])ok=false;body=body.replace(c1[0],'');}
    const c1b=body.match(/若处于隐蔽的回合数?不大于\s*(\d+)[，,]?\s*/);
    if(c1b){if((u.covertTurns||0)>+c1b[1])ok=false;body=body.replace(c1b[0],'');}
    const c2=body.match(/若处于隐蔽的回合数?等于\s*(\d+)[，,]?\s*/);
    if(c2){if((u.covertTurns||0)!==+c2[1])ok=false;body=body.replace(c2[0],'');}
    // 其他条件（若在前线 / 若是友方回合）
    const cc=body.match(/^若([^，,。]{1,24})[，,]\s*(.*)$/);
    if(cc){
      if(!_evalCondition(cc[1],u.owner,sideOf(u.owner),u,u,null))ok=false;
      body=cc[2];
    }
    if(ok&&body){
      log(u.n+'：揭示效果触发');
      try{resolveRaw(body,sideOf(u.owner),u,{revealed:true});}catch(e){console.error(e);}
      cleanupDead();
    }else{
      if(!ok)log(u.n+'：揭示条件未满足（隐蔽 '+(u.covertTurns||0)+' 回合）');
    }
  }
  if(G)render();
}
function salvageCopy(dead,w,killer){
  if(!dead||!killer||!hasAb(killer,'salvage'))return;
  const d=BYIMP[dead.i];if(!d||d.t==='order'||d.t==='counter'||d.t==='hq')return;
  if(G.turn!==w)return;
  const s=sideOf(w);
  const c=makeCard(dead.i);
  c.curA=1;c.curD=1;c.fresh={...c.fresh,a:1,d:1};c.buffA=0;c.buffD=0;c.salvaged=true;
  c.costMod=Math.min(0,3-(c.c||0));
  if(s.hand.length<9){s.hand.push(c);log('收缴：1/1 复制 '+c.n+' 加入手牌（花费 '+effCost(c)+'）');sfx('draw');}
  if(G)render();
}
function _applyAlpine(u,w){
  if(!u)return;
  const n=_myUnits(w).filter(x=>x!==u&&rawAb(x,'alpine')).length;
  if(n>0){
    u.buffA=(u.buffA||0)+n;u.buffD=(u.buffD||0)+n;
    log(u.n+'：山地 +'+n+'+'+n);
  }
}
function _pincerText(u){const m=normText(u.e||'').match(/钳击[：:]\s*([^\n。]*)/);return m?m[1].trim():'';}
function _applyPincerBonus(a,b){
  const txt=_pincerText(a)||_pincerText(b);
  if(!txt)return;
  const both=[a,b];
  if(/本单位攻击并存活后，使其他友方钳击单位获得\s*\+1\+1/.test(txt))both.forEach(u=>u._pincerType='atkSurv');
  if(/消灭受到本单位对战伤害的单位/.test(txt))both.forEach(u=>u._pincerType='finish');
  if(/本单位受到伤害时，改为由钳击同伴承受/.test(txt))both.forEach(u=>u._pincerType='redirect');
  if(/无法被压制/.test(txt))both.forEach(u=>u.pincerNoPin=true);
  if(/本单位被消灭时，返回所有者卡组顶/.test(txt))both.forEach(u=>u._pincerReturn=true);
  const staticTxt=!/时[，,]|后[，,]|亡计|回合结束|攻击(?:并|敌)/.test(txt);
  if(staticTxt){
    for(const u of both){
      const before={a:u.buffA||0,d:u.buffD||0,op:u.opMod||0};
      const added=[];
      const kws=[['伏击','ambush'],['闪击','blitz'],['守护','guard'],['烟幕','smokescreen'],['奋战','fury'],['冲击','shock']];
      for(const [cn,en] of kws){
        if(txt.includes(cn)&&!(u.b||[]).includes(en)){_addKwToCard(u,en);added.push(en);if(en==='shock')u.shockPending=true;}
      }
      const ha=txt.match(/\+?(\d+)?\s*重甲/);
      if(ha){const n=Math.max(1,Math.min(3,+(ha[1]||1)));const k='heavyArmor'+n;if(!(u.b||[]).includes(k)){_addKwToCard(u,k);added.push(k);}}
      const both2=txt.match(/([+-]?\d+)\s*\+\s*([+-]?\d+)/);
      const ma=txt.match(/([+-]?\d+)\s*攻击力/);
      const md=txt.match(/([+-]?\d+)\s*防御力/);
      if(both2){u.buffA=(u.buffA||0)+ +both2[1];u.buffD=(u.buffD||0)+ +both2[2];}
      else if(ma&&!md){u.buffA=(u.buffA||0)+ +ma[1];}
      if(md&&!/\+?\d+\s*\+\s*[+-]?\d+/.test(txt))u.buffD=(u.buffD||0)+ +md[1];
      if(/-1\s*行动花费/.test(txt))u.opMod=(u.opMod||0)-1;
      if(/\+1\s*行动花费/.test(txt))u.opMod=(u.opMod||0)+1;
      u._pincerApplied={a:(u.buffA||0)-before.a,d:(u.buffD||0)-before.d,op:(u.opMod||0)-before.op,kw:added};
    }
  }
  log(a.n+' 与 '+b.n+' 形成钳击'+(txt?'：'+txt.slice(0,18):''));
}
function applyPincer(u,w){
  if(!u)return;
  let mates=_myUnits(w).filter(x=>x!==u&&!x.pincerMate);
  if(!mates.length)mates=_myUnits(w).filter(x=>x!==u);
  if(!mates.length)return;
  const finish=(m)=>{
    if(!m||m.uid===u.uid||!findUnit(u.uid)||!findUnit(m.uid))return;
    if(m.pincerMate&&m.pincerMate!==u.uid){
      const old=findUnit(m.pincerMate);
      if(old&&old.pincerMate===m.uid){old.pincerMate=null;old._pincerType=null;old.pincerNoPin=false;old._pincerReturn=false;}
    }
    u.pincerMate=m.uid;m.pincerMate=u.uid;
    _applyPincerBonus(u,m);
    if(G)render();
  };
  if(w!=='player'){
    finish(mates.slice().sort((a,b)=>(b.curA+(b.buffA||0))-(a.curA+(a.buffA||0)))[0]);
    return;
  }
  G.choosing={text:'钳击：选择 1 个友方单位',w,source:u,count:1,pinc:true,picks:[],after:null};
  G._pincerFinish=finish;
  toast('◎ 钳击：选择 1 个友方单位');render();
}
function clearPincer(){
  if(!G)return;
  for(const u of _allBF()){
    if(!u.pincerMate)continue;
    const m=findUnit(u.pincerMate);
    if(!m){
      if(u._pincerApplied){
        const p=u._pincerApplied;
        u.buffA=(u.buffA||0)-(p.a||0);u.buffD=(u.buffD||0)-(p.d||0);u.opMod=(u.opMod||0)-(p.op||0);
        (p.kw||[]).forEach(k=>{if(!(u.fresh.b||[]).includes(k))u.b=(u.b||[]).filter(x=>x!==k);});
      }
      u.pincerMate=null;u.pincerBuff=0;u._pincerApplied=null;u._pincerType=null;u.pincerNoPin=false;u._pincerReturn=false;
      log(u.n+'：钳击搭档离场，失去加成');
    }
  }
}
function triggerLastWords(u,w){
  if(!u||u._lwDone)return;u._lwDone=true;
  const e=normText(u.e||'');
  if(!/亡计[：:]|被消灭时|被摧毁时/.test(e))return;
  const txt=pickEffectText(e,'death');
  if(!txt)return;
  log(u.n+'：亡计触发');
  try{resolveRaw(txt,sideOf(w),u);}catch(err){console.error(err);}
}
function _killUnit(u,w){
  if(u._deathDone)return;u._deathDone=true;
  sfx('hit');
  log(u.n+' 被消灭');
  const s=sideOf(w);
  s.lastDeadFriendly=u;
  if(G.turn!==w)s.deathsDuringEnemyTurn=(s.deathsDuringEnemyTurn||0)+1;
  try{triggerLastWords(u,w);}catch(e){console.error(e);}
  try{fireEvent(w,'unitDeath',{unit:u});}catch(e){console.error(e);}
}
function cleanupDead(){
  if(!G||G._cleaning)return;
  G._cleaning=true;
  try{
    for(const w of ['player','enemy']){
      const s=sideOf(w);
      for(let i=s.support.length-1;i>=0;i--){
        const u=s.support[i];
        if(!u||u._banished)continue;
        if(_totalDef(u)<=0){
          if(u.pincerMate&&/钳击[：:][^。\n]*被消灭时[^。\n]*返回所有者卡组顶/.test(normText(u.e||''))&&findUnit(u.pincerMate)){
            s.support.splice(i,1);const os=sideOf(u.owner);u.owner=null;u.zone=null;u.curD=u.fresh.d;u.buffD=0;u.suppressed=false;u.pinned=0;u.pincerMate=null;u._deathDone=true;
            os.deck.push(u);log(u.n+'：钳击效果，返回卡组顶');recomputeFrontOwner();clearPincer();continue;
          }
          s.support.splice(i,1);
          _killUnit(u,w);
        }
      }
    }
    for(let i=G.front.length-1;i>=0;i--){
      const u=G.front[i];
      if(!u||u._banished)continue;
      if(_totalDef(u)<=0){
        const w=u.owner;
        if(u.pincerMate&&/钳击[：:][^。\n]*被消灭时[^。\n]*返回所有者卡组顶/.test(normText(u.e||''))&&findUnit(u.pincerMate)){
          G.front.splice(i,1);const os=sideOf(w);u.owner=null;u.zone=null;u.curD=u.fresh.d;u.buffD=0;u.suppressed=false;u.pinned=0;u.pincerMate=null;u._deathDone=true;
          os.deck.push(u);log(u.n+'：钳击效果，返回卡组顶');recomputeFrontOwner();clearPincer();continue;
        }
        G.front.splice(i,1);
        _killUnit(u,w);
      }
    }
    recomputeFrontOwner();clearPincer();
  }finally{G._cleaning=false;}
}
function dmgHQ(side,dmg,sel,source){
  if(!G||G.over)return;
  dmg=Math.max(0,+dmg||0);if(!dmg)return;
  const victim=side===G.P?'player':'enemy';
  const actorW=(source&&source.owner)||other(victim);
  const vSide=sideOf(victim);
  if(vSide.hqImmune||_sideHasText(victim,/友方总部具有免疫|我方总部具有免疫/)){toast('🛡 总部处于免疫状态');sfx('error');return;}
  const hc=fireEvent(actorW,'hqDamage',{side:victim,dmg,source,friendly:actorW===victim});
  if(hc&&hc.cancelled){log('◈ 总部伤害被反制抵消');return;}
  // 总部减伤
  let red=0;
  const own=_myUnits(victim);
  own.forEach(u=>{
    if(u.suppressed)return;
    const e=u.e||'';
    if(/友方总部受到的伤害\s*-\s*1/.test(e)&&!/每有/.test(e))red+=1;
    if(/每有\s*1\s*个攻击力不小于\s*4\s*的友方单位，友方总部受到的伤害\s*-\s*1/.test(e))red+=own.filter(x=>(x.curA+(x.buffA||0))>=4).length;
  });
  dmg=Math.max(0,dmg-red);
  if(own.some(u=>/友方总部累计失去的防御力至多为\s*4/.test(u.e||''))){
    const loss=vSide.hqLossThisTurn||0;
    if(loss>=4)dmg=0;else if(loss+dmg>4)dmg=4-loss;
  }
  if(dmg<=0){log('总部伤害被减免');return;}
  side.hq-=dmg;
  vSide.hqLossThisTurn=(vSide.hqLossThisTurn||0)+dmg;
  const el=$(sel||(victim==='player'?'#playerHQ':'#enemyHQ'));
  if(el){hitFX(el);boom(el,'💥');const p=centerOf(el);floatNum(p.x,p.y,'-'+dmg,'#ff5b4a');}
  sfx('hit');
  log((victim==='player'?'我方':'敌方')+'总部受到 '+dmg+' 点伤害（剩余 '+Math.max(0,side.hq)+'）');
  if(source&&source.owner&&findUnit(source.uid))checkVeteran(source,'hqDamage',{dmg});
  if(side.hq<=0&&!G.over)checkEnd();
}
function drawOne(s,opts){
  if(!G||!s)return null;
  const w=s===G.P?'player':'enemy';
  if(s.deck.length===0){
    s.fatigue=(s.fatigue||0)+1;
    log('牌库耗尽，总部受 '+s.fatigue+' 点士气伤害');
    dmgHQ(s,s.fatigue,s===G.P?'#playerHQ':'#enemyHQ',null);
    return null;
  }
  if(s.hand.length>=9){const cd=s.deck.pop();s.discard.push(cd);return null;}
  const cd=s.deck.pop();s.hand.push(cd);
  if(!(opts&&opts.silent)&&!(G&&G._batchDraw)){
    try{fireEvent(w,'draw',{count:1,extra:false,card:cd});}catch(e){}
  }
  return cd;
}
function _notifyHandChanged(){
  if(!G)return;
  for(const who of ['player','enemy']){
    if((sideOf(who).hand||[]).length===0){
      try{fireEvent(who,'handChanged',{});}catch(e){}
    }
  }
}
function _handTriggers(evOwner,ev,ctx){
  if(!G)return;
  for(const S of ['player','enemy']){
    const s=sideOf(S);
    for(const card of s.hand.slice()){
      const e=normText(card.e||'');
      if(!/在手中|在手牌中/.test(e))continue;
      let body='';
      if(/若在手中[，,]\s*每次友方使用协力牌/.test(e)&&ev==='playCard'&&evOwner===S&&ctx&&ctx.card&&(ctx.card.b||[]).includes('bond')){body='使友方总部获得 +1 防御力';}
      else if(/若在手中[，,]\s*每次友方总部受到友方伤害时/.test(e)&&ev==='hqDamage'&&ctx&&ctx.side===S&&ctx.friendly){body='获得 -2 花费';}
      else if(/若在手中[，,]\s*敌方每抽\s*1\s*张牌/.test(e)&&ev==='draw'&&evOwner!==S){body='获得 -1 花费';}
      else if(/若在手牌中[，,]\s*友方单位被消灭时/.test(e)&&ev==='unitDeath'&&ctx&&ctx.unit&&ctx.unit.owner===S){body='获得 +1 花费';}
      else if(/若在手中[，,]\s*友方失去\s*1\s*个指挥点槽时/.test(e)&&ev==='slotLose'&&evOwner===S){body='获得 -2 花费';}
      else if(/友方占领前线时[，,]\s*若本单位在手中/.test(e)&&ev==='frontier'&&evOwner===S){
        // fR：加入前线
        const idx=s.hand.indexOf(card);
        if(idx>=0&&isGround(card)&&G.front.length<5&&(G.front.length===0||G.frontOwner===S)){
          s.hand.splice(idx,1);card.owner=S;card.zone='front';card.deployTired=!hasAb(card,'blitz');card.tired=card.deployTired;card.moved=false;card.attacks=0;
          if(card.covert){}
          G.front.push(card);recomputeFrontOwner();syncTired(card);
          log(card.n+'：从手牌加入前线');render();
        }
        continue;
      }
      if(!body)continue;
      try{resolveRaw(body,sideOf(S),card,{...ctx,unit:null,handTrigger:true});}catch(e){console.error(e);}
    }
  }
}
function recomputeFrontOwner(){
  if(!G)return;
  const prev=G.frontOwner;
  if(!G.front||!G.front.length){G.frontOwner=null;return;}
  const o=[...new Set(G.front.map(u=>u.owner))];
  G.frontOwner=o.length===1?o[0]:null;
  if(G.frontOwner&&G.frontOwner!==prev){
    try{fireEvent(G.frontOwner,'frontier',{side:G.frontOwner});}catch(e){}
  }
}
function summonUnit(name,w,zone,opts){
  const d=findCardByName(name);if(!d)return null;
  const s=sideOf(w);
  const u=makeCard(d.i);u.owner=w;u.deployTired=!hasAb(u,'blitz');u.tired=u.deployTired;u.moved=false;u.attacks=0;u.turnsInPlay=0;u.frontTurns=0;
  u.covert=hasAb(u,'covert');u.revealed=!u.covert;u.covertTurns=0;if(u.covert)u._wasCovert=true;
  if(opts&&opts.attack)u.curA=opts.attack;
  if(opts&&opts.defense)u.curD=opts.defense;
  let z=zone||'support';
  if(z==='front'&&(G.front.length>=5||(G.front.length&&G.frontOwner!==w)))z='support';
  if(z==='front'&&!isGround(u))z='support';
  if(z==='support'&&s.support.length>=4){
    if(s.hand.length<9){s.hand.push(u);log('召集 '+u.n+' 加入手牌（支援阵线已满）');}else s.discard.push(u);
    return u;
  }
  u.zone=z==='front'?'front':(w==='player'?'playerSupport':'enemySupport');
  if(z==='front'){G.front.push(u);recomputeFrontOwner();}else s.support.push(u);
  syncTired(u);
  log((w==='player'?'我方':'敌方')+'召集 '+u.n+(z==='front'?' 至前线':' 至支援阵线'));
  sfx('play');
  // 官方：召集/加入不触发“部署”效果，但关键词照常生效；触发“召集时/加入时”类效果
  try{_enterKeywords(u,w);}catch(e){console.error(e);}
  try{fireEvent(w,'summon',{unit:u});}catch(e){console.error(e);}
  if(findUnit(u.uid))syncTired(u);
  cleanupDead();
  return u;
}
function _applyBondOnPlay(c,w){
  if(!c||!(c.b||[]).includes('bond'))return;
  const s=sideOf(w);
  if(!(s.turnStartNations&&s.turnStartNations.has(c.f))){
    log('协力：回合开始时未控制同阵营单位，总部受到 1 点士气伤害');
    toast('协力：总部 -1 士气');
    dmgHQ(s,1,w==='player'?'#playerHQ':'#enemyHQ',null);
  }
}


/* ============================================================
   第 11 部分：行动 / 战斗 / 回合 / 出牌 / AI（官方规则）
   ============================================================ */

/* ---------- 入场关键词钩子 ---------- */
function _enterKeywords(c,w){
  if(!c)return;
  try{
    const lv=_intelLv(c);
    if(lv>0)grantIntel(w,lv,c);
    if(hasAb(c,'alpine'))_applyAlpine(c,w);
    if(hasAb(c,'pincer'))applyPincer(c,w);
  }catch(e){console.error(e);}
}

/* ---------- 使用时文字（“获得：使用时，…”） ---------- */
function _runGrantedOnPlay(c,w){
  if(!c||!c.grantedOnPlay)return;
  try{resolveRaw(c.grantedOnPlay,sideOf(w),c,{fromHand:true});}catch(e){console.error(e);}
}

/* ---------- 部署效果 ---------- */
function _deployEffect(c,w,meta){
  if(!c||!findUnit(c.uid))return;
  const s=sideOf(w);
  const after=()=>{
    if(!findUnit(c.uid))return;
    try{_enterKeywords(c,w);}catch(e){console.error(e);}
    if(hasAb(c,'covert')&&!(c._wasCovert)){c.covert=true;c.revealed=false;c.covertTurns=0;c._wasCovert=true;}
    try{checkAllVeterans(w,'friendlyDeploy',{deployed:c});}catch(e){}
    try{fireEvent(w,'deploy',{unit:c,fromLeft:!!(meta&&meta.fromLeft),fromRight:!!(meta&&meta.fromRight)});}catch(e){console.error(e);}
    cleanupDead();
    if(G&&!G.over)checkEnd();
    if(G)render();
  };
  const depTxt=pickEffectText(c.e||'','deploy');
  if(depTxt){
    if(needTarget(depTxt)&&w==='player'&&!G.choosing){
      requestTargets(depTxt,w,c,targetCount(depTxt),(picks)=>{
        if(!findUnit(c.uid))return;
        G.selTargets=(picks||[]).map(u=>u.uid);
        try{resolveRaw(depTxt,s,c,{fromLeft:!!(meta&&meta.fromLeft),fromRight:!!(meta&&meta.fromRight)});}catch(e){console.error(e);}
        finally{G.selTargets=[];}
        after();
      });
      return;
    }
    try{resolveRaw(depTxt,s,c,{fromLeft:!!(meta&&meta.fromLeft),fromRight:!!(meta&&meta.fromRight)});}catch(e){console.error(e);}
  }
  after();
}

/* ---------- 手牌打出元数据 ---------- */
function _markPlayed(s,c,idx){
  const len=s.hand.length;
  c._fromLeft=(idx===0);
  c._fromRight=(idx===len-1);
  c._rightmostInHand=(idx===len-1);
  c._fromHand=true;
}

/* ============================================================
   行动能力判定
   ============================================================ */
function _noAction(u){return !!(u&&u.noAttack);}
function maxAttacks(u){
  if(!u)return 0;
  let n=hasAb(u,'fury')?2:1;
  if(/每回合可以(?:额外)?攻击\s*2\s*次|可以攻击\s*2\s*次/.test(u.e||'')&&hasAb(u,'fury'))n=3;
  return n;
}
function canMove(u){
  if(!u||!findUnit(u.uid))return false;
  if(u.pinned>0||u.suppressed||u.deployTired)return false;
  if(_noAction(u))return false;
  if(u.moved)return false;
  if(u.t!=='tank'&&(u.attacks||0)>0)return false;
  return true;
}
function canAttack(u){
  if(!u||!findUnit(u.uid))return false;
  if(u.pinned>0||u.suppressed||u.deployTired)return false;
  if(_noAction(u))return false;
  if((u.attacks||0)>=maxAttacks(u))return false;
  if(u.t!=='tank'&&u.moved)return false;
  return true;
}

/* 能否攻击总部 / 单位（支持任意一方） */
function _canAttackKindFor(a,kind){
  if(!a||!findUnit(a.uid))return false;
  const w=a.owner;
  if(!w||G.turn!==w||G.busy||G.over)return false;
  if(!canAttack(a))return false;
  if(kind!=='hq')return true;
  const o=sideOf(other(w));
  if(a.noHQAttack&&!a.ignoreNoHQAttack)return false;
  if(_sideHasText(w,/友方单位无法攻击敌方总部/))return false;
  // 守护：敌方支援阵线存在守护单位时保护总部（炮兵/轰炸机可绕过）
  if(!isArt(a)&&a.t!=='bomber'&&o.support.some(u=>hasAb(u,'guard')&&u.pinned<=0))return false;
  const inFront=zoneOf(a)==='front';
  if(isAir(a))return true;                              // 空军可直击总部
  if(isArt(a))return inFront;                           // 炮兵须在前线
  return inFront&&G.frontOwner===w;                     // 地面单位须在我方控制的前线
}
function canAttackKind(a,kind){return _canAttackKindFor(a,kind)}
function canAttackUnit(a,t){
  if(!a||!t||!findUnit(a.uid)||!findUnit(t.uid))return false;
  if(!canAttack(a))return false;
  if(t.owner===a.owner||!t.owner)return false;
  if(hasAb(t,'smokescreen'))return false;   // 烟幕：单位无法攻击（指令仍可选）
  if(isHidden(t,a.owner))return false;      // 隐蔽：对敌方不可见，无法被指向/攻击
  const az=zoneOf(a),tz=zoneOf(t);
  // 守护：保护相邻非守护单位（炮兵/轰炸机可绕过）
  if(!isArt(a)&&a.t!=='bomber'){
    const line=tz==='front'?G.front:sideOf(t.owner).support;
    const idx=line.indexOf(t);
    const guarded=(idx>0&&hasAb(line[idx-1],'guard'))||(idx>=0&&idx<line.length-1&&hasAb(line[idx+1],'guard'));
    if(guarded&&!hasAb(t,'guard'))return false;
  }
  if(az==='front'&&(tz==='front'||tz==='enemySupport'||tz==='playerSupport'))return true;
  // 官方：炮兵/空军在支援阵线即可攻击敌方前线与支援阵线，不受前线限制
  if(az!=='front'&&(isArt(a)||isAir(a))&&(tz==='front'||tz==='enemySupport'))return true;
  return false;
}

/* ============================================================
   攻击执行（玩家与 AI 共用）
   ============================================================ */
function _doAttack(a,kind,t,w){
  if(!G||G.over||G.turn!==w||G.busy)return false;
  if(!a||!findUnit(a.uid)||a.owner!==w)return false;
  const s=sideOf(w),o=sideOf(other(w));
  if(kind==='hq'){
    if(!_canAttackKindFor(a,'hq'))return false;
  }else{
    t=findUnit(t&&t.uid);if(!t||!canAttackUnit(a,t)||t.owner===w)return false;
  }
  const fee=effOp(a);
  if(fee>s.kredit){toast('⚠ 指挥点不足，无法支付行动费 ('+fee+')');sfx('error');return false;}
  s.kredit-=fee;
  const ctx={attacker:a,unit:a,target:kind==='hq'?null:t,targetHq:kind==='hq',hqSide:kind==='hq'?other(w):null,cost:fee};
  const r=fireEvent(w,'attack',ctx);
  if(r&&r.cancelled){log('◈ 攻击被反制阻止');finishAttack(a,w);return true;}
  if(!findUnit(a.uid)){log('◈ 攻击单位已被反制移除');finishAttack(a);return true;}
  // 记录被攻击方（上回合是否被攻击条件）
  o._attackedDuringEnemyTurn=(o._attackedDuringEnemyTurn||0)+1;
  if(kind==='hq'){
    const raw=_effAtk(a,null);
    const dmg=Math.max(0,Math.round(raw*_hqMult(a)));
    dmgHQ(o,dmg,w==='player'?'#enemyHQ':'#playerHQ',a);
    s._hqDmgDealtThisTurn=(s._hqDmgDealtThisTurn||0)+dmg;
    s._hqDmgDealtTotal=(s._hqDmgDealtTotal||0)+dmg;
    log(a.n+' 直击总部 -'+dmg);
    try{fireEvent(w,'dealHqDamage',{attacker:a,unit:a,targetHq:true,hqSide:other(w),dmg});}catch(e){console.error(e);}
    try{checkVeteran(a,'hqDamage',{dmg});}catch(e){}
    if(w==='player'){const eh=$('#enemyHQ');if(eh)boom(eh,'💥');}
  }else{
    if(!findUnit(t.uid)){finishAttack(a,w);return true;}
    revealCovert(a);revealCovert(t);
    try{fireEvent(t.owner,'attacked',{target:t,attacker:a});}catch(e){console.error(e);}
    if(!findUnit(a.uid)||!findUnit(t.uid)){cleanupDead();finishAttack(a,w);return false;}
    const raw=_effAtk(a,t);
    let noCounter=isArt(a)||a.t==='bomber';
    // 伏击：目标每回合首次被攻击时先攻；若击杀攻击方，攻击方不造成伤害
    if(rawAb(t,'ambush')&&!t.suppressed&&!t.ambushUsed){
      t.ambushUsed=true;
      const amb=Math.max(0,_effAtk(t,a)-armor(a));
      if(amb>0){
        log(t.n+'：伏击先攻 -'+amb);
        const ae0=document.querySelector(`[data-uid="${a.uid}"]`);
        try{if(ae0&&typeof hitUnit==='function')hitUnit(ae0,amb,'#ff8a6b');}catch(e){}
        applyDamage(a,amb);
      }
      if(_totalDef(a)<=0){cleanupDead();return true;}
    }
    // 冲击：首次攻击免除敌方反击
    let usedShock=false;
    if(a.shockPending&&!a.suppressed){a.shockPending=false;noCounter=true;usedShock=true;log(a.n+'：冲击，敌方不反击');}
    const pred=Math.max(0,Math.round(raw*_combatMult(a,t))-armor(t));
    try{
      const te=document.querySelector(`[data-uid="${t.uid}"]`);
      const ae=document.querySelector(`[data-uid="${a.uid}"]`);
      if(ae)ae.classList.add('attack-anim');
      if(te&&typeof hitUnit==='function')hitUnit(te,pred,'#ffd45e');
    }catch(e){}
    const res=_dealDmgTo(t,raw,'combat',a,w);
    const da=res?res.dealt:0;
    const killed=(_totalDef(t)<=0)||(res&&res.killed);
    // 反击（目标仍存活且未被烟幕/冲击/炮兵轰炸机免除）
    let dt=0;
    if(!noCounter&&_totalDef(t)>0&&findUnit(t.uid)){
      dt=Math.max(0,_effAtk(t,a)-armor(a));
      if(dt>0){
        try{const ae=document.querySelector(`[data-uid="${a.uid}"]`);if(ae&&typeof hitUnit==='function')hitUnit(ae,dt,'#ff8a6b');}catch(e){}
        applyDamage(a,dt);
      }
    }
    try{sfx('attack');}catch(e){}
    log(a.n+' 攻击 '+t.n+' -'+da+(dt?'，反击 -'+dt:''));
    if(killed&&t.owner!==w){
      try{salvageCopy(t,w,a);}catch(e){console.error(e);}
      s.kills=(s.kills||0)+1;
      a._killsThisTurn=(a._killsThisTurn||0)+1;
      try{fireEvent(w,'attackKill',{attacker:a,unit:a,target:t,bySource:true});}catch(e){console.error(e);}
      try{checkVeteran(a,'kill',{bySource:true,unit:t});}catch(e){}
    }
    if(findUnit(a.uid)&&_totalDef(a)>0){
      try{fireEvent(w,'attackSurvive',{attacker:a,unit:a,target:t});}catch(e){console.error(e);}
    }
    if(usedShock&&findUnit(a.uid)){
      try{fireEvent(w,'shockUsed',{attacker:a,unit:a});}catch(e){}
    }
  }
  cleanupDead();
  if(G.over)return true;
  if(findUnit(a.uid))finishAttack(a,w);
  return true;
}

function attack(auid,kind,tuid){
  if(!G||G.turn!=='player'||G.busy||G.over)return;
  const a=findUnit(auid),t=findUnit(tuid);
  _doAttack(a,kind,t,'player');
  if(typeof selUnit!=='undefined'){/* 由交互层清理 */}
  if(G&&!G.busy&&!G.over)render();
}

function finishAttack(a,w){
  if(!a)return;
  const who=w||a.owner;
  a.attacks=(a.attacks||0)+1;a.furyAttacks=a.attacks;
  dropSmoke(a);syncTired(a);
  try{checkVeteran(a,'action',{});}catch(e){}
  try{fireEvent(who,'action',{unit:a});}catch(e){}
  if(hasAb(a,'fury')&&a.attacks<maxAttacks(a)&&effOp(a)<=sideOf(who).kredit)log(a.n+'：奋战，可再次攻击');
  G.busy=true;if(G)render();
  setTimeout(()=>{if(!G||G.over)return;G.busy=false;checkEnd();render();},430);
}

/* ============================================================
   进军：支援线 → 前线
   ============================================================ */
function _doAdvance(u,w){
  if(!u||u.owner!==w)return false;
  const s=sideOf(w);
  if(!canMove(u))return false;
  if(!isGround(u))return false;
  if(G.front.length>0&&G.frontOwner!==w)return false;
  if(G.front.length>=5)return false;
  const fee=effOp(u);
  if(fee>s.kredit)return false;
  s.kredit-=fee;
  s.support=s.support.filter(x=>x!==u);
  u.owner=w;u.zone='front';G.front.push(u);
  recomputeFrontOwner();
  u.moved=true;dropSmoke(u);
  revealCovert(u);
  syncTired(u);
  try{firePhase(w,'advance');}catch(e){console.error(e);}
  try{fireEvent(w,'advance',{unit:u});}catch(e){console.error(e);}
  try{checkVeteran(u,'advance',{});}catch(e){}
  try{checkAllVeterans(w,'advance',{unit:u});}catch(e){}
  try{fireEvent(w,'action',{unit:u});}catch(e){}
  log(u.n+' 进军至前线');
  return true;
}
function advanceToFront(uid){
  if(!G||G.turn!=='player'||G.busy||G.over)return;
  const u=G.P.support.find(x=>x.uid===uid);if(!u)return;
  if(!canMove(u)){toast(u.pinned?'⛓ 被压制，无法进军':(u.suppressed?'🚫 被抑制，无法行动':'该单位本回合不能再移动'));sfx('error');return;}
  if(!isGround(u)){toast('⚠ 空军无需进军，可直接攻击');sfx('error');return;}
  if(G.front.length>0&&G.frontOwner!=='player'){toast('⚠ 前线已被敌方控制，需先消灭前线敌军');sfx('error');return;}
  if(G.front.length>=5){toast('⚠ 前线已满（最多5个单位）');sfx('error');return;}
  if(effOp(u)>G.P.kredit){toast('⚠ 指挥点不足，无法支付行动费 ('+effOp(u)+')');sfx('error');return;}
  _doAdvance(u,'player');
  cleanupDead();
  try{sfx('move');}catch(e){}
  render();
}

/* ============================================================
   回合流程
   ============================================================ */
function clearBuffs(w){
  if(!G)return;
  allUnits(w).forEach(u=>{
    u.buffA=0;u.buffD=0;u.tempBuffA=0;u.tempBuffD=0;
  });
}
function _processPending(w){
  const s=sideOf(w);
  const list=s.pending||[];s.pending=[];
  for(const item of list){
    if(!item||!item.unit)continue;
    const u=item.unit;
    if(item.type==='return'){
      if(s.support.length>=4){if(s.hand.length<9)s.hand.push(u);else s.discard.push(u);continue;}
      u.owner=w;u.zone=w==='player'?'playerSupport':'enemySupport';
      u.suppressed=false;u.pinned=0;u.curD=u.fresh.d;u.curA=u.fresh.a;u.buffA=0;u.buffD=0;
      u.deployTired=!hasAb(u,'blitz');u.tired=u.deployTired;u.turnsInPlay=0;
      s.support.push(u);syncTired(u);
      log(u.n+' 返回战场');
      try{_enterKeywords(u,w);}catch(e){}
      try{fireEvent(w,'summon',{unit:u});}catch(e){}
    }
  }
}
function startTurn(w){
  if(!G||G.over)return;
  G.turn=w;G.busy=false;
  const s=sideOf(w),o=sideOf(other(w));
  // 回合标志与快照
  s._lastTurnAttacked=s._attackedDuringEnemyTurn||0;
  s._attackedDuringEnemyTurn=0;
  s._attackedThisTurn=0;
  s._lastTurnBritInf=s._turnBritInf||0;
  s._turnBritInf=0;
  s._turnDeploys=0;s._turnCards=0;s._turnDeaths=0;s._turnHqDmgDealtThisTurn=0;
  s._turnSunny=0;s._turnRainy=0;s._turnDeploys=0;
  s._hqDmgDealtThisTurn=0;
  s.hqLossThisTurn=0;
  s._namedDeployLast=s._namedDeploy||{};
  // 本回合开始时控制的同阵营（协力判定）
  s.turnStartNations=new Set(allUnits(w).map(u=>u.f));
  // 指挥点槽
  if(s.kmax<12){s.kmax=Math.min(12,s.kmax+1);try{fireEvent(w,'slotGain',{side:w,amount:1});}catch(e){}}
  s.kredit=s.kmax;
  s.orderCount=0;
  s.intel=o.hand.filter(c=>(c.knownTo||[]).includes(w)).length;
  // 卡组牌在卡组中的回合数
  (s.deck||[]).forEach(c=>{c._deckTurns=(c._deckTurns||0)+1;});
  try{tickCountdown(w);}catch(e){}
  try{fireDelayed(w);}catch(e){}
  try{_processPending(w);}catch(e){console.error(e);}
  // 单位回合开始处理
  for(const u of allUnits(w).slice()){
    if(!findUnit(u.uid))continue;
    u.turnsInPlay=(u.turnsInPlay||0)+1;
    if(zoneOf(u)==='front')u.frontTurns=(u.frontTurns||0)+1;
    if(u.mobActive&&!u.suppressed&&u.pinned<=0){
      try{mobilizeNew(u,w);}catch(e){console.error(e);}
    }
    u.ambushUsed=false;u.furyAttacks=0;u.attacks=0;u.moved=false;u.deployTired=false;
    u._killsThisTurn=0;u._deployedThisTurn=false;
    try{checkVeteran(u,'turnStart',{});}catch(e){}
    syncTired(u);
  }
  try{firePhase(w,'turnStart');}catch(e){console.error(e);}
  try{fireEvent(w,'turnStart',{});}catch(e){}
  if(w==='player')G.round=(G.round||0)+1;
  // 抽牌
  if(s.deck&&s.deck.length){
    const cd=drawOne(s);
    if(cd){s.hand[s.hand.length-1]=cd;}
  }else{
    drawOne(s);
  }
  _notifyHandChanged();
  log((w==='player'?'▶ 我方':'◀ 敌军')+'回合 · 第 '+(G.round||1)+' 回合');
  try{sfx('turn');}catch(e){}
  render();
  if(w==='enemy'&&!G.over){G.busy=true;render();setTimeout(runAI,750);}
}
/* 反制：敌方回合结束时，未触发的已激活反制返回手牌并取消激活状态（下回合可再次支付费用激活） */
function _returnCounters(side){
  const s=sideOf(side);
  if(!s||!s.counters||!s.counters.length)return;
  const back=s.counters.splice(0);
  let returned=0,burned=0;
  for(const c of back){
    c.activated=false;c.owner=null;
    if(s.hand.length<9){s.hand.push(c);returned++;}
    else{s.discard.push(c);burned++;log((side==='player'?'我方':'敌方')+'反制「'+c.n+'」返回手牌失败（手牌已满），进入弃牌堆');}
  }
  if(returned){
    log((side==='player'?'◈ 我方':'◈ 敌方')+'未触发的反制返回手牌（'+returned+' 张），取消激活');
    try{_notifyHandChanged();}catch(e){}
  }
}
function _endTurnFor(w){
  const s=sideOf(w);
  try{firePhase(w,'turnEnd');}catch(e){console.error(e);}
  try{fireEvent(w,'turnEnd',{});}catch(e){}
  for(const u of allUnits(w)){
    if(u.covert&&!u.revealed)u.covertTurns=(u.covertTurns||0)+1;
    if(u.pinned>0)u.pinned--;
    try{checkVeteran(u,'turnEnd',{});}catch(e){}
  }
  s.opAura=0;
  clearBuffs(w);
  cleanupDead();
  // 本回合是对手的“敌方回合”：结束时把对手未触发的反制收回手牌并取消激活
  try{_returnCounters(other(w));}catch(e){console.error(e);}
  if(!G.over)startTurn(other(w));
}
function endTurn(){
  if(!G||G.turn!=='player'||G.busy||G.over)return;
  try{sfx('click');}catch(e){}
  _endTurnFor('player');
}

/* ============================================================
   出牌（手牌 → 支援阵线 / 指令 / 反制）
   ============================================================ */
function tryPlay(uid,zone){
  if(!G||G.turn!=='player'||G.busy||G.over)return false;
  const P=G.P;
  const idx=P.hand.findIndex(c=>c.uid===uid);if(idx<0)return false;
  const c=P.hand[idx];
  if(c.x==='OnlySpawnable'){toast('⚠ 仅可生成，不能从卡组/手牌打出');sfx('error');return false;}
  const cost=effCost(c);
  if(cost>P.kredit){toast('⚠ 指挥点不足');sfx('error');return false;}
  if(c.t==='counter'){
    if((P.counters||[]).length>=5){toast('⚠ 反制区已满（最多5张）');sfx('error');return false;}
    activateCounter(c,idx,'player');render();return true;
  }
  if(c.t==='order')return useOrder(c,idx);
  if(P.support.length>=4){toast('⚠ 支援阵线已满（最多4个单位）');sfx('error');return false;}
  if(/若本回合部署过单位，无法被部署/.test(c.e||'')&&(P._turnDeploys||0)>0){
    toast('⚠ 本回合已部署过单位，无法部署');sfx('error');return false;
  }
  _markPlayed(P,c,idx);
  P.kredit-=cost;P.hand.splice(idx,1);
  c.owner='player';c.zone='playerSupport';
  c.deployTired=!hasAb(c,'blitz');c.tired=c.deployTired;
  c.turnsInPlay=0;c.frontTurns=0;c.attacks=0;c.moved=false;c.ambushUsed=false;
  c._deployedThisTurn=true;c._killsThisTurn=0;c._deathDone=false;c._lwDone=false;
  if(hasAb(c,'covert')){c.covert=true;c.revealed=false;c.covertTurns=0;c._wasCovert=true;}
  if(P.opAura)c.opMod=(c.opMod||0)+P.opAura;
  P.support.push(c);
  P._turnDeploys=(P._turnDeploys||0)+1;
  P._turnCards=(P._turnCards||0)+1;
  if(c.f===2&&c.t==='inf')P._turnBritInf=(P._turnBritInf||0)+1;
  syncTired(c);
  _notifyHandChanged();
  try{fireEvent('player','playCard',{card:c,fromLeft:c._fromLeft,fromRight:c._fromRight,fromHand:true});}catch(e){console.error(e);}
  try{_applyBondOnPlay(c,'player');}catch(e){console.error(e);}
  try{_runGrantedOnPlay(c,'player');}catch(e){console.error(e);}
  log('部署 '+c.n+' 至支援阵线'+(hasAb(c,'blitz')?'（闪击）':''));
  try{sfx('play');}catch(e){}
  if(G&&!G.over){_deployEffect(c,'player',{fromLeft:c._fromLeft,fromRight:c._fromRight});}
  if(G)render();
  return true;
}
function useOrder(c,idx){
  if(!G||G.turn!=='player'||G.busy||G.over)return false;
  const P=G.P;
  if(!c||P.hand[idx]!==c)return false;
  if(c.x==='OnlySpawnable'){toast('⚠ 仅可生成');sfx('error');return false;}
  const cost=effCost(c);
  if(cost>P.kredit){toast('⚠ 指挥点不足');sfx('error');return false;}
  _markPlayed(P,c,idx);
  P.kredit-=cost;P.hand.splice(idx,1);
  P.orderCount=(P.orderCount||0)+1;
  P._turnCards=(P._turnCards||0)+1;
  if(c.n&&/晴天/.test(c.n))P._turnSunny=(P._turnSunny||0)+1;
  if(c.n&&/降雨|暴雨/.test(c.n))P._turnRainy=(P._turnRainy||0)+1;
  c.owner='player';
  _notifyHandChanged();
  log(c.n+'：'+(c.e||'使用指令').slice(0,24));
  try{fireEvent('player','playCard',{card:c,fromLeft:c._fromLeft,fromRight:c._fromRight,fromHand:true});}catch(e){}
  try{_applyBondOnPlay(c,'player');}catch(e){console.error(e);}
  const ctx=fireEvent('player','order',{cost,orderCount:P.orderCount,cancelable:true,card:c});
  if(ctx&&ctx.cancelled){
    log('◈ 指令被敌方反制，效果抵消（指挥点已消耗）');toast('◈ 指令被反制');
  }else{
    const ot=c.e||'';const ob=pickEffectText(ot,'order')||ot;
    if(needTarget(ob))openTargetChoice(ob,'player',c,targetCount(ot),null);
    else{try{resolveRaw(ob,P,c,{fromHand:true});}catch(e){console.error(e);}}
  }
  cleanupDead();
  try{sfx('play');}catch(e){}
  G.busy=true;render();
  setTimeout(()=>{if(!G||G.over)return;G.busy=false;checkEnd();render();},450);
  return true;
}

/* ============================================================
   AI（与玩家共用同一套规则）
   ============================================================ */
/* wait 由 game.js 顶层声明，这里直接复用 */
function aiPlay(c){
  if(!G||G.over||G.turn!=='enemy')return;
  const E=G.E;
  const idx=E.hand.findIndex(x=>x.uid===c.uid);if(idx<0)return;
  if(c.x==='OnlySpawnable'){E.hand.splice(idx,1);E.discard.push(c);return;}
  const cost=effCost(c);
  if(cost>E.kredit)return;
  if(c.t==='counter'){
    if((E.counters||[]).length>=5)return;
    activateCounter(c,idx,'enemy');log('敌军激活 1 张反制');return;
  }
  if(c.t==='order'){
    _markPlayed(E,c,idx);
    E.kredit-=cost;E.hand.splice(idx,1);
    E.orderCount=(E.orderCount||0)+1;E._turnCards=(E._turnCards||0)+1;
    if(c.n&&/晴天/.test(c.n))E._turnSunny=(E._turnSunny||0)+1;
    if(c.n&&/降雨|暴雨/.test(c.n))E._turnRainy=(E._turnRainy||0)+1;
    c.owner='enemy';
    _notifyHandChanged();
    try{fireEvent('enemy','playCard',{card:c,fromLeft:c._fromLeft,fromRight:c._fromRight,fromHand:true});}catch(e){}
    try{_applyBondOnPlay(c,'enemy');}catch(e){console.error(e);}
    const ctx=fireEvent('enemy','order',{cost,orderCount:E.orderCount,cancelable:true,card:c});
    if(ctx&&ctx.cancelled){log('◈ 敌军指令被我方反制抵消');}
    else{
      const ot=c.e||'';const ob=pickEffectText(ot,'order')||ot;
      try{
        if(needTarget(ob)){
          const picks=_autoPickTargets(ob,'enemy',c,targetCount(ot));
          G.selTargets=picks.map(u=>u.uid);
          try{resolveRaw(ob,E,c,{fromHand:true});}finally{G.selTargets=[];}
        }else resolveRaw(ob,E,c,{fromHand:true});
      }catch(e){console.error(e);}
    }
    log('敌军使用 '+c.n);
    cleanupDead();
    if(G&&!G.over)checkEnd();
    try{sfx('play');}catch(e){}
    return;
  }
  // 单位
  if(E.support.length>=4)return;
  if(/若本回合部署过单位，无法被部署/.test(c.e||'')&&(E._turnDeploys||0)>0)return;
  _markPlayed(E,c,idx);
  E.kredit-=cost;E.hand.splice(idx,1);
  c.owner='enemy';c.zone='enemySupport';
  c.deployTired=!hasAb(c,'blitz');c.tired=c.deployTired;
  c.turnsInPlay=0;c.frontTurns=0;c.attacks=0;c.moved=false;c.ambushUsed=false;
  c._deployedThisTurn=true;c._killsThisTurn=0;c._deathDone=false;c._lwDone=false;
  if(hasAb(c,'covert')){c.covert=true;c.revealed=false;c.covertTurns=0;c._wasCovert=true;}
  if(E.opAura)c.opMod=(c.opMod||0)+E.opAura;
  E.support.push(c);
  E._turnDeploys=(E._turnDeploys||0)+1;E._turnCards=(E._turnCards||0)+1;
  syncTired(c);
  _notifyHandChanged();
  try{fireEvent('enemy','playCard',{card:c,fromLeft:c._fromLeft,fromRight:c._fromRight,fromHand:true});}catch(e){}
  try{_applyBondOnPlay(c,'enemy');}catch(e){console.error(e);}
  try{_runGrantedOnPlay(c,'enemy');}catch(e){console.error(e);}
  log('敌军部署 '+c.n+' 至支援阵线'+(hasAb(c,'blitz')?'（闪击）':''));
  try{sfx('play');}catch(e){}
  if(G&&!G.over)_deployEffect(c,'enemy',{fromLeft:c._fromLeft,fromRight:c._fromRight});
}
function aiAdvance(u){
  if(!G||G.over||G.turn!=='enemy')return false;
  if(!u||!canMove(u))return false;
  if(G.front.length>0&&G.frontOwner==='player')return false;
  if(G.front.length>=5)return false;
  if(effOp(u)>G.E.kredit)return false;
  const ok=_doAdvance(u,'enemy');
  if(ok){log('敌军 '+u.n+' 进军前线');cleanupDead();}
  return ok;
}
function aiAttack(u){
  if(!G||G.over||G.turn!=='enemy')return false;
  if(!u||!findUnit(u.uid)||!canAttack(u))return false;
  const P=G.P;
  if(effOp(u)>G.E.kredit)return false;
  const cands=[...P.support,...G.front.filter(x=>x.owner==='player')].filter(t=>t.owner==='player'&&canAttackUnit(u,t));
  const canHQ=_canAttackKindFor(u,'hq')&&effOp(u)<=G.E.kredit;
  // 优先击杀 / 打总部
  if(canHQ&&(P.hq<=_effAtk(u,null)*_hqMult(u)||!cands.length||Math.random()<0.35)){
    return _doAttack(u,'hq',null,'enemy');
  }
  if(!cands.length){
    if(canHQ)return _doAttack(u,'hq',null,'enemy');
    return false;
  }
  const atk=_effAtk(u,null);
  cands.sort((a,b)=>{
    const ka=_totalDef(a)<=Math.max(0,atk-armor(a))?0:1;
    const kb=_totalDef(b)<=Math.max(0,atk-armor(b))?0:1;
    return ka-kb||_totalDef(a)-_totalDef(b);
  });
  return _doAttack(u,'unit',cands[0],'enemy');
}
async function runAI(){
  if(!G||G.over||G.turn!=='enemy')return;
  G.busy=true;render();
  let guard=0;
  while(guard++<16&&!G.over&&G.turn==='enemy'){
    const aff=G.E.hand.filter(c=>effCost(c)<=G.E.kredit&&!(c.t==='counter'&&(G.E.counters||[]).length>=5));
    if(!aff.length)break;
    const rank=c=>{
      if(c.t==='order')return 2.5;
      if(c.t==='counter')return 3;
      if(c.t==='inf'||c.t==='tank'||c.t==='art'||c.t==='fighter'||c.t==='bomber')return 0;
      return 2;
    };
    aff.sort((a,b)=>rank(a)-rank(b)||(b.c||0)-(a.c||0));
    if(G.E.support.length>=4&&aff[0].t!=='order'&&aff[0].t!=='counter'){
      const spell=aff.find(c=>c.t==='order');if(!spell)break;aiPlay(spell);
    }else aiPlay(aff[0]);
    render();await wait(360);
  }
  // 地面单位推进前线
  for(const u of [...G.E.support]){
    if(G.over||G.turn!=='enemy')break;
    if(isGround(u)&&canMove(u)&&effOp(u)<=G.E.kredit&&G.frontOwner!=='player'&&G.front.length<5){
      if(aiAdvance(u)){render();await wait(320);}
    }
  }
  // 攻击（奋战可两次）
  for(let round=0;round<3;round++){
    for(const u of allUnits('enemy').slice()){
      if(G.over||G.turn!=='enemy'||!findUnit(u.uid))break;
      if(!canAttack(u)||effOp(u)>G.E.kredit)continue;
      await wait(280);
      aiAttack(u);
      render();
    }
  }
  await wait(340);
  if(!G.over&&G.turn==='enemy')_endTurnFor('enemy');
}
