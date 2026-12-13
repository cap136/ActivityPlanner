/* Activity Planner v1.2 (2026-12-13): tabs up top for Activity sections, SEL competencies and Executive function skills, one lane each.
   v1.1 (2026-12-12): library, lessons and supplies can be edited right on the site.
   v1.0 (2026-12-12): the Craft & Activity Planner as a year timeline + library.
   Built on Timeline Builder v1.3 (drag, stretch, park, undo/redo, shared rooms) and styled like the Lesson Planner.
   Library is read live from the planner sheet through connect/planner-connect.gs (no child or family information).
   Plans save in this browser, and to the Activity Planner - Plans sheet when config.js has an api link. */
(function(){
'use strict';
var CFG=window.AP_CONFIG||{};
var $=function(id){return document.getElementById(id)};
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function uid(p){return (p||'')+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function clone(o){return JSON.parse(JSON.stringify(o))}
function fmtMin(m){m=Math.round(m||0);if(m<60)return m+' min';var h=Math.floor(m/60),r=m%60;return h+' hr'+(r?' '+r+' min':'')}
function plural(n,w){return n+' '+(n===1?w:/[^aeiou]y$/.test(w)?w.slice(0,-1)+'ies':w+'s')}

/* ---------------- dates ---------------- */
function iso(d){return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}
function pd(s){var a=String(s).split('-');return new Date(+a[0],+a[1]-1,+a[2])}
function addD(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x}
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function nice(s){if(!s)return '';var d=pd(s);return DOW[d.getDay()]+' '+MON[d.getMonth()]+' '+d.getDate()}
function nthDow(y,m,dow,n){var d=new Date(y,m,1),c=0;while(true){if(d.getDay()===dow&&++c===n)return d;d=addD(d,1)}}
function lastDow(y,m,dow){var d=new Date(y,m+1,0);while(d.getDay()!==dow)d=addD(d,-1);return d}
function breaksFor(start,end){var s=pd(start),e=pd(end),out=[];
  for(var y=s.getFullYear()-1;y<=e.getFullYear();y++){
    var thx=nthDow(y,10,4,4),sb=lastDow(y,2,1);
    [['Labor Day',nthDow(y,8,1,1),0],['Thanksgiving break',addD(thx,-1),3],['Winter break',new Date(y,11,22),12],
     ['MLK Day',nthDow(y,0,1,3),0],['Presidents Day',nthDow(y,1,1,3),0],['Spring break (check your district)',sb,5],['Memorial Day',lastDow(y,4,1),0]]
    .forEach(function(b){var f=b[1],t=addD(f,Math.max(0,b[2]-1));if(t>=s&&f<=e)out.push({label:b[0],from:iso(f),to:iso(t),on:true})})}
  out.sort(function(a,b){return a.from<b.from?-1:1});return out}
function schoolDays(tl){var off={};(tl.off||[]).forEach(function(b){if(b.on===false)return;var d=pd(b.from),t=pd(b.to||b.from);while(d<=t){off[iso(d)]=1;d=addD(d,1)}});
  var out=[],d=pd(tl.start),e=pd(tl.end),g=0;if(!(d<=e))return out;
  while(d<=e&&g<800){if(tl.days.indexOf(d.getDay())>=0&&!off[iso(d)])out.push(iso(d));d=addD(d,1);g++}return out}
function defaultDates(){var t=new Date(),y=t.getFullYear(),m=t.getMonth();
  var nextMon=addD(t,((8-t.getDay())%7)||7);
  if(m>=5&&m<=7)return {start:iso(new Date(y,7,19)),end:iso(new Date(y+1,4,27))};
  return {start:iso(nextMon),end:iso(new Date(m>=8?y+1:y,4,27))}}
function nextYearDates(){var t=new Date(),y=t.getFullYear()+(t.getMonth()>=5?1:0);return {start:iso(new Date(y,7,19)),end:iso(new Date(y+1,4,27))}}

/* ---------------- Ohio room types (OAC 3301-51-09 (I)(2)) ---------------- */
var RULE_URL='https://codes.ohio.gov/ohio-administrative-code/rule-3301-51-09';
var ROOMS=[
 {id:'gen',name:'General education',kind:'gen',about:'Ohio sets no age-span limit for general education classes. Templates cover single grades and 2 to 3 grade split classes.',sets:['O','S']},
 {id:'pk',name:'Preschool',kind:'pk',about:'Ages 3 to 5, including preschool special education. Uses Ohio\'s Early Learning and Development Standards (2022).',sets:['P']},
 {id:'multi',name:'Multi-category (cross-categorical)',mo:60,cap:'Up to 16 students per period (24 at high school).',sets:['O','E','S']},
 {id:'id',name:'Intellectual disabilities',mo:60,cap:'Up to 12 students per period (16 at senior high). Caseload 16 (24 at high school).',sets:['E','S']},
 {id:'sld',name:'Specific learning disabilities',mo:60,cap:'Up to 12 students per period. Caseload 16 (24 at high school).',sets:['O','S']},
 {id:'md',name:'Multiple disabilities',mo:60,cap:'Up to 8 students. At least one full-time paraprofessional per class.',sets:['E','S']},
 {id:'asd',name:'Autism, deaf-blindness, TBI',mo:60,cap:'Up to 6 students. At least one full-time paraprofessional per class.',sets:['E','S']},
 {id:'ed',name:'Emotional disturbance',mo:48,cap:'Up to 10 students per period (caseload 12). A classroom management and crisis plan on file, or a full-time paraprofessional.',sets:['O','S']},
 {id:'hi',name:'Hearing, visual, orthopedic, other health',mo:48,cap:'Up to 8 students per period (caseload 10).',sets:['O','S']}
];
function room(id){return ROOMS.filter(function(r){return r.id===id})[0]||ROOMS[0]}
var GN=['K','1','2','3','4','5','6','7','8','9','10','11','12','18-21'];
function gName(i){return i===13?'ages 18-21':(i===0?'K':String(i))}
function spanLabel(c){if(!c)return '';
  if(c.pk)return c.lo===c.hi?'Age '+c.lo+' (preschool)':'Ages '+c.lo+'-'+c.hi+' (preschool)';
  if(c.lo===c.hi)return c.lo===13?'Ages 18-21 (transition)':(c.lo===0?'Kindergarten':'Grade '+c.lo);
  if(c.hi===13)return 'Grade '+gName(c.lo)+' to ages 18-21';
  return 'Grades '+gName(c.lo)+'-'+gName(c.hi)}
function ageText(c){if(c.pk)return 'ages '+c.lo+'-'+(c.hi+1);var a=c.lo+5,b=c.hi===13?21:c.hi+6;return 'about ages '+a+'-'+b}
function combos(r){var out=[];
  if(r.kind==='pk'){[[3,5],[3,4],[4,5],[3,3],[4,4],[5,5]].forEach(function(x){out.push({pk:1,lo:x[0],hi:x[1]})});return out}
  var L=r.kind==='gen'?3:r.mo/12,top=r.kind==='gen'?12:13;
  for(var len=1;len<=L;len++)for(var lo=0;lo+len-1<=top;lo++)out.push({lo:lo,hi:lo+len-1});return out}
function comboGroups(cs,fn){var g={},order=[];cs.forEach(function(c,i){var n=c.hi-c.lo+1,k=c.pk?(n===1?'One age':n+' ages'):(n===1?'One grade':n+' grade levels');if(!g[k]){g[k]=[];order.push(k)}g[k].push(fn(c,i))});
  return order.map(function(k){return '<div class="meta" style="margin:8px 0 3px">'+k+'</div><div class="combos">'+g[k].join('')+'</div>'}).join('')}
function bandOf(c){if(!c||c.pk)return 'PK';var b=function(i){return i<=2?'K-2':i<=5?'3-5':i<=8?'6-8':'9-12'},x=b(c.lo),y=b(c.hi);return x===y?x:x+', '+y}

/* ---------------- standards ---------------- */
var SETS={O:'Ohio Learning Standards',E:'Ohio Extended Standards',P:'Early Learning (preschool)',S:'SEL Standards'};
var TYPEKEY={Ohio:'O',Extended:'E','Early Learning':'P',SEL:'S'};
var SUBJ=['English Language Arts','Math','Science','Social Studies','Social-Emotional Learning'];
var PKSUBJ=['Approaches to Learning','Cognitive Development','Creative Development','Language and Literacy','Mathematics','Physical Development and Wellness','Science','Social and Emotional Development','Social Studies'];
var SHORT={'English Language Arts':'ELA','Social-Emotional Learning':'SEL','Approaches to Learning':'Approaches','Cognitive Development':'Cognitive','Creative Development':'Creative','Language and Literacy':'Language & Literacy','Physical Development and Wellness':'Physical & Wellness','Social and Emotional Development':'Social-Emotional'};
var DN={RL:'Reading: Literature',RI:'Reading: Informational Text',RF:'Reading: Foundational Skills',W:'Writing',SL:'Speaking and Listening',L:'Language',
  CC:'Counting and Cardinality',OA:'Operations and Algebraic Thinking',NBT:'Number and Operations in Base Ten',NF:'Fractions',MD:'Measurement and Data',G:'Geometry',
  RP:'Ratios and Proportions',NS:'The Number System',EE:'Expressions and Equations',F:'Functions',SP:'Statistics and Probability',N:'Number and Quantity',A:'Algebra',S:'Statistics and Probability',M:'Modeling',
  ESS:'Earth and Space Science',LS:'Life Science',PS:'Physical Science',ECON:'Economics',HS:'History',GEO:'Geography',GOV:'Government',SS:'Social Studies'};
var SELN={A:'Self-Awareness',B:'Self-Management',C:'Social Awareness',D:'Relationship Skills',E:'Responsible Decision-Making'};
var STD=null,STDP=null;
function loadStd(){return STDP||(STDP=fetch('data/standards.json').then(function(r){return r.json()}).then(function(d){STD=d;return d}).catch(function(){STD={rows:[],links:[]};return STD}))}
function gIdx(g){if(g==='K')return [0];if(/^\d+$/.test(g))return [+g];
  var M={'HS':[9,10,11,12,13],'9-10':[9,10],'11-12':[11,12,13],'K-2':[0,1,2],'3-5':[3,4,5],'6-8':[6,7,8],'9-12':[9,10,11,12,13]};return M[g]||[]}
function inSpan(r,c){if(c.pk)return r[3]==='PK';if(r[3]==='PK')return false;return gIdx(r[3]).some(function(i){return i>=c.lo&&i<=c.hi})}
function stdKey(r){return TYPEKEY[r[1]]+':'+r[0]}
function stdsFor(c,sets,subject){if(!STD)return [];return STD.rows.filter(function(r){return sets.indexOf(TYPEKEY[r[1]])>=0&&(!subject||r[2]===subject)&&inSpan(r,c)})}
function domOf(r){var c=r[0];if(r[1]==='SEL')return c[0];if(r[1]==='Early Learning')return c;
  var tk=c.split('.').filter(function(x){return /^[A-Z]{1,5}$/.test(x)&&x!=='K'});return tk[0]||c}
function domName(r){var d=domOf(r);if(r[1]==='SEL')return SELN[d]||d;if(r[1]==='Early Learning')return r[4]||d;return DN[d]||d}
function findStd(key){if(!STD)return null;var t=key.slice(0,1),c=key.slice(2);for(var i=0;i<STD.rows.length;i++){var r=STD.rows[i];if(r[0]===c&&TYPEKEY[r[1]]===t)return r}return null}
function chipCls(key){var t=key[0];return t==='E'?'chip ext':t==='S'?'chip sel':t==='P'?'chip el':'chip'}
function chipTxt(key){var t=key[0];return (t==='E'?'Ext ':t==='S'?'SEL ':'')+key.slice(2)}

/* ---------------- storage ---------------- */
var KEY='ap:v1';
function lsGet(k,d){try{var v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
var DB=lsGet(KEY,null)||{timelines:[],templates:[],rooms:[],me:{},prefs:{}};
DB.timelines=DB.timelines||[];DB.templates=DB.templates||[];DB.rooms=DB.rooms||[];DB.me=DB.me||{};DB.prefs=DB.prefs||{};
if(!DB.me.code)DB.me.code=uid('u').slice(0,14);
function api(){return DB.prefs.api||CFG.api||''}
function plannerUrl(){return DB.prefs.plannerUrl||CFG.plannerUrl||'https://cap136.github.io/LessonPlanner/'}
var dirty={},syncT=null;
function persist(){lsSet(KEY,DB)}
function saved(t){$('saved').textContent=t||''}
function touch(tl){tl.updated=new Date().toISOString();persist();if(!api()){saved('Saved in this browser');return}
  dirty[tl.id]=1;saved('Saving…');clearTimeout(syncT);syncT=setTimeout(flush,1200)}
function flush(){var ids=Object.keys(dirty);dirty={};if(!ids.length)return;
  Promise.all(ids.map(function(id){var tl=DB.timelines.filter(function(t){return t.id===id})[0];if(!tl)return null;
    return tl.shared?remote('roomSave',[tl.shared,DB.me.code,DB.me.name||'',tl]):remote('saveTimeline',[DB.me.code,tl])}))
  .then(function(){saved('Saved to the sheet')},function(e){saved('Saved here only ('+e.message+')');ids.forEach(function(i){dirty[i]=1})})}
function savePrefs(){persist();if(api())remote('savePrefs',[DB.me.code,DB.me.name||'',{plannerUrl:DB.prefs.plannerUrl||'',templates:DB.templates,rooms:DB.rooms,have:DB.prefs.have||null,formUrl:DB.prefs.formUrl||'',libEd:edShare()}]).catch(function(){})}
function remote(fn,args){var u=api();if(!u)return Promise.reject(new Error('No sheet connected'));
  return fetch(u,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({fn:fn,args:args||[]})})
  .then(function(r){return r.json()}).then(function(j){if(!j.ok)throw new Error(j.error||'Request failed');return j.result})}
function pullAll(){if(!api())return Promise.resolve();saved('Getting your plans…');
  return remote('pull',[DB.me.code]).then(function(d){
    var byId={};DB.timelines.forEach(function(t){byId[t.id]=t});
    (d.timelines||[]).forEach(function(t){var m=byId[t.id];if(!m||(t.updated||'')>(m.updated||'')){if(m)DB.timelines.splice(DB.timelines.indexOf(m),1,t);else DB.timelines.push(t)}});
    if(d.prefs){if(d.prefs.templates&&d.prefs.templates.length>=DB.templates.length)DB.templates=d.prefs.templates;if(d.prefs.rooms)mergeRooms(d.prefs.rooms);if(d.prefs.plannerUrl)DB.prefs.plannerUrl=d.prefs.plannerUrl;if(d.prefs.have)DB.prefs.have=d.prefs.have;if(d.prefs.formUrl)DB.prefs.formUrl=d.prefs.formUrl;if(d.prefs.libEd&&!Object.keys(ED().pend).length){var le=d.prefs.libEd;le.pend={};DB.libEd=le;relib()}}
    if(d.name&&!DB.me.name)DB.me.name=d.name;persist();saved('Up to date')},function(e){saved('Offline: saved in this browser')})}
function edShare(){var e=ED(),o={};['a','l','s','hide'].forEach(function(k){o[k]=e[k]});return o}
function mergeRooms(list){list.forEach(function(r){if(!DB.rooms.some(function(x){return x.join===r.join}))DB.rooms.push(r)})}

/* ---------------- planner library: live from the Craft & Activity Planner sheet ---------------- */
var LIB=null,LIBP=null,LIBKEY='ap:lib';
var RECIPES='https://cap136.github.io/ActivityRecipes/';
var LBN={section:'activity section',sel:'SEL competency',ef:'executive function skill'};
var CASEL=['Self-Awareness','Self-Management','Social Awareness','Relationship Skills','Responsible Decision-Making'];
var LEVELS=[['Level 1','Independent / general monitoring','After instruction, the child can use the materials while staff stay present and monitor.'],
  ['Level 2','Nearby adult supervision','The child may need reminders, demonstrations or occasional help.'],
  ['Level 3','Direct adult supervision','An adult actively watches and helps the whole time.'],
  ['Level 4','Adult-operated only','Staff handle the item or equipment; children join in the safer parts of the activity.'],
  ['Not rated','No listed supplies','None of the activity\'s supplies are on the safety list. Use the activity\'s own safety note and your program rules.']];
function splitList(s){if(Array.isArray(s))return s;return String(s||'').split(/\s*[,;•]\s*/).map(function(x){return x.trim()}).filter(Boolean)}
function tbl(rows){if(!rows||!rows.length)return [];var h=rows[0].map(function(x){return String(x).trim()});return rows.slice(1).map(function(r){var o={};h.forEach(function(k,i){if(k)o[k]=r[i]==null?'':String(r[i])});return o})}
function ageRange(s){s=String(s||'').replace(/–|—/g,'-');var m=s.match(/(\d+)\s*-\s*(\d+)/);if(m)return [+m[1],+m[2]];m=s.match(/(\d+)/);return m?[+m[1],99]:[0,99]}
function lvlNum(s){var m=String(s||'').match(/Level\s*(\d)/i);return m?+m[1]:0}
function normLib0(d,src){
  var sup=(d.supplies||[]).map(function(s){return {name:s.Supply||s.name||'',cat:s.Category||s.cat||'Other',sheetHave:/^(true|yes|x|✓)$/i.test(String(s['Have it?']||'')),age:s['Starting age']||s.age||'',sup:s.Supervision||s.sup||'',level:lvlNum(s['Level #']?'Level '+s['Level #']:(s.level||s.Supervision||s.sup)),hazards:s['Main hazards']||s.hazards||''}}).filter(function(s){return s.name});
  var supBy={};sup.forEach(function(s){supBy[s.name.toLowerCase()]=s});
  var acts=(d.activities||[]).map(function(a){var r=ageRange(a.Ages||a.ages),sp=splitList(a['Supplies Needed']||a.supplies);
    var lv=a['Supervision level']!=null&&a['Supervision level']!==''?lvlNum(a['Supervision level']):sp.reduce(function(m,x){var s=supBy[x.toLowerCase()];return Math.max(m,s?s.level:0)},0);
    return {id:String(a['#']||a.id||''),name:a.Activity||a.name||'',section:a.Section||a.section||'Other',supplies:sp,ages:a.Ages||a.ages||'',lo:+(a['Min age']||r[0])||r[0],hi:r[1],
      ability:a.Ability||a.ability||'',time:a.Time||a.time||'',group:a['Group size']||a.group||'',cost:a.Cost||a.cost||'',instructions:a.Instructions||a.instructions||'',
      adapt:a.Adaptations||a.adapt||'',challenge:a.Challenge||a.challenge||'',safety:a['Safety / notes']||a.safety||'',level:lv,risky:a['Higher-risk supplies']||'',
      sel:splitList(a['SEL (CASEL 5)']),ef:splitList(a['Executive Function']),codes:splitList(a['Ohio SEL (K-2)']),lessons:splitList(a['Linked lesson IDs']),
      rating:a['★ Rating (Ratings app)']||'',again:a['Want again %']||''}}).filter(function(a){return a.name&&a.id});
  var less=tbl(d.lessons).map(function(l){return {id:l.ID,title:l['Lesson / Resource'],source:l.Source,type:l.Type,subject:l['Subject / Content'],band:l['Grade band'],theme:l['Month · Theme']||'',link:l.Link,sel:splitList(l['SEL (CASEL 5)']),codes:splitList(l['Ohio SEL (K-2)']),ef:splitList(l['Executive Function']),acts:l['Linked activities']||''}}).filter(function(l){return l.id&&l.title});
  var lessBy={};less.forEach(function(l){lessBy[l.id]=l});
  var skills=tbl(d.skills).filter(function(s){return s.Skill}).map(function(s){return {skill:s.Skill,fw:s.Framework,code:s['Ohio SEL competency']||'',looks:s['What it looks like in an activity']||''}});
  return {src:src,updated:d.updated||'',acts:acts,sup:sup,supBy:supBy,less:less,lessBy:lessBy,skills:skills,safety:tbl(d.safety),byItem:tbl(d.byItem)}}
function rawFromSheet(r){return {updated:r.updated,activities:tbl(r.activities),supplies:tbl(r.supplies),lessons:r.lessons,skills:r.skills,safety:r.safety,byItem:r.byItem}}
function loadLib(fresh){if(LIBP&&!fresh)return LIBP;
  if(!LIB){var c=lsGet(LIBKEY,null);if(c&&c.activities){LIB=normLib(c,'saved')}}
  LIBP=(api()?fetch(api()+'?fn=data'+(fresh?'&fresh=1':''),{redirect:'follow'}).then(function(r){return r.json()}).then(function(j){if(!j.ok)throw new Error(j.error||'No data');
      var raw=rawFromSheet(j.result);lsSet(LIBKEY,raw);dropSent(j.result.updated);LIB=normLib(raw,'sheet');return LIB}):Promise.reject(new Error('no sheet')))
    .catch(function(){if(LIB)return LIB;
      return Promise.all([fetch(RECIPES+'data/activities.json').then(function(r){return r.json()}),fetch(RECIPES+'data/supplies.json').then(function(r){return r.json()})])
        .then(function(x){LIB=normLib({activities:x[0],supplies:x[1]},'starter');return LIB}).catch(function(){LIB=normLib({},'none');return LIB})});
  return LIBP}
function libNote(){if(!LIB)return '';if(LIB.src==='sheet')return 'Live from your Craft & Activity Planner sheet';
  if(LIB.src==='saved')return 'From the last copy of your planner sheet on this device';
  return 'Starter list (activities and supplies only). Connect the planner sheet in Settings for SEL / EF tags, lessons, safety and survey counts.'}
function actBy(id){if(!LIB)return null;var A=LIB.allActs||LIB.acts;for(var i=0;i<A.length;i++)if(A[i].id===String(id))return A[i];return null}
/* ---------------- editing the library on the site (v1.1) ----------------
   Every change saves in this browser right away. When the planner sheet is connected and this device has
   the editor code (Settings), it is also written into the Craft & Activity Planner sheet itself.
   Hiding only hides on the site; nothing is deleted from the sheet. */
var AFD=[['name','Name','Activity'],['section','Section','Section'],['ages','Ages','Ages'],['time','Time','Time'],['group','Group size','Group size'],['cost','Cost','Cost'],['ability','Ability','Ability'],
  ['supplies','Supplies','Supplies Needed',1],['sel','SEL (CASEL 5)','SEL (CASEL 5)',1],['ef','Executive function skills','Executive Function',1],['codes','Ohio SEL standards','Ohio SEL (K-2)',1],['lessons','Linked lessons','Linked lesson IDs',1],
  ['instructions','How to do it','Instructions',0,1],['adapt','Adaptations','Adaptations',0,1],['challenge','Challenge','Challenge',0,1],['safety','Safety / notes','Safety / notes',0,1]];
var LFD=[['title','Title','Lesson / Resource'],['link','Link','Link'],['type','Type','Type'],['band','Grade band','Grade band'],['theme','Month · theme','Month · Theme'],['subject','Subject / content','Subject / Content'],['source','Source','Source'],
  ['sel','SEL (CASEL 5)','SEL (CASEL 5)',1],['ef','Executive function skills','Executive Function',1],['codes','Ohio SEL standards','Ohio SEL (K-2)',1]];
var SFD=[['name','Supply','Supply'],['cat','Category','Category'],['age','Starting age','Starting age'],['level','Supervision level','Level #'],['hazards','Main hazards','Main hazards',0,1]];
var FDS={a:AFD,l:LFD,s:SFD},KNAME={a:'activity',l:'lesson',s:'supply'},TKEY={a:'name',l:'title',s:'name'};
var EDF=null,LIBRAW=null,libT=null,libBusy=false,reT=null;
function ED(){var e=DB.libEd||(DB.libEd={});['a','l','s'].forEach(function(k){e[k]=e[k]||{}});e.hide=e.hide||{};['a','l','s'].forEach(function(k){e.hide[k]=e.hide[k]||{}});e.pend=e.pend||{};return e}
function edKey(){return DB.prefs.edKey||''}
function canSheet(){return !!(api()&&edKey())}
function where(){return canSheet()?'to your planner sheet':api()?'to your account (add the editor code in Settings to change the sheet too)':'in this browser (connect the sheet in Settings to save to it)'}
function normLib(d,src){LIBRAW={d:d,src:src};return applyEd(normLib0(d,src))}
function relib(){if(LIBRAW)LIB=normLib(LIBRAW.d,LIBRAW.src)}
function blankOf(k){if(k==='a')return {name:'New activity',section:'Other',supplies:[],ages:'',lo:0,hi:99,ability:'',time:'',group:'',cost:'',instructions:'',adapt:'',challenge:'',safety:'',level:0,risky:'',sel:[],ef:[],codes:[],lessons:[],rating:'',again:''};
  if(k==='l')return {title:'New lesson',source:'',type:'',subject:'',band:'',theme:'',link:'',sel:[],codes:[],ef:[],acts:''};
  return {name:'New supply',cat:'Other',sheetHave:false,age:'',sup:'',level:0,hazards:''}}
function mergeInto(x,o,k){FDS[k].forEach(function(f){var n=f[0];if(!(n in o))return;var v=o[n];x[n]=f[3]?(Array.isArray(v)?v.slice():splitList(v)):(n==='level'?(+v||0):String(v==null?'':v))})}
function applyEd(L){var e=ED();
  L.sup.forEach(function(s){s._k=s.name.toLowerCase()});
  Object.keys(e.s).forEach(function(key){var o=e.s[key],s=L.supBy[key]||(o._was&&L.supBy[o._was]);if(!s){s=blankOf('s');L.sup.push(s)}s._k=key;mergeInto(s,o,'s')});
  L.allSup=L.sup;L.supBy={};L.sup.forEach(function(s){L.supBy[s.name.toLowerCase()]=s});L.sup=L.allSup.filter(function(s){return !e.hide.s[s._k]});
  var by={};L.acts.forEach(function(a){by[a.id]=a});
  Object.keys(e.a).forEach(function(id){var o=e.a[id],a=by[id]||(o._was&&by[o._was]);if(!a){a=blankOf('a');L.acts.push(a)}a.id=id;by[id]=a;mergeInto(a,o,'a');
    if('ages' in o){var r=ageRange(a.ages);a.lo=r[0];a.hi=r[1]}
  });
  var es={};Object.keys(e.s).forEach(function(k){var s=L.allSup.filter(function(x){return x._k===k})[0];if(s)es[s.name.toLowerCase()]=1});
  L.acts.forEach(function(a){var o=e.a[a.id];if((o&&'supplies' in o)||a.supplies.some(function(x){return es[x.toLowerCase()]}))a.level=a.supplies.reduce(function(m,x){var s=L.supBy[x.toLowerCase()];return Math.max(m,s?s.level:0)},0)});
  L.allActs=L.acts;L.acts=L.allActs.filter(function(a){return !e.hide.a[a.id]});
  var lb={};L.less.forEach(function(l){lb[l.id]=l});
  Object.keys(e.l).forEach(function(id){var o=e.l[id],l=lb[id]||(o._was&&lb[o._was]);if(!l){l=blankOf('l');L.less.push(l)}l.id=id;lb[id]=l;mergeInto(l,o,'l')});
  L.allLess=L.less;L.lessBy=lb;L.less=L.allLess.filter(function(l){return !e.hide.l[l.id]});
  return L}
function itemOf(k,id){if(!LIB)return null;if(k==='a')return actBy(id);if(k==='l')return LIB.lessBy[id]||null;
  for(var i=0;i<LIB.allSup.length;i++)if(LIB.allSup[i]._k===id)return LIB.allSup[i];return null}
/* drop overrides the sheet already has (sent before this copy of the sheet was read) */
function dropSent(updated){var e=ED(),ch=false;['a','l','s'].forEach(function(k){Object.keys(e[k]).forEach(function(id){var o=e[k][id];if(o._sent&&!e.pend[k+':'+id]&&updated&&o._sentAt<updated){delete e[k][id];ch=true}})});if(ch)persist()}
function setEd(k,id,f,v,quiet){var e=ED(),o=e[k][id]||(e[k][id]={});o[f]=v;delete o._sent;e.pend[k+':'+id]=1;persist();if(!quiet){relib();queueLib()}}
function newItem(k,pre){var e=ED(),id='n'+uid().slice(-8),o={_new:1},x=blankOf(k);if(pre)Object.keys(pre).forEach(function(p){x[p]=pre[p]});
  FDS[k].forEach(function(f){o[f[0]]=x[f[0]]});e[k][id]=o;e.pend[k+':'+id]=1;persist();relib();queueLib();return id}
function setHide(k,id,on){var e=ED();if(on)e.hide[k][id]=1;else delete e.hide[k][id];persist();relib();savePrefs();saved(api()?'Saved to your account':'Saved in this browser')}
function hideWithUndo(k,id){var x=itemOf(k,id),t=x?(x[TKEY[k]]||''):'';setHide(k,id,true);if(EDF&&EDF.id===id)closeFloat();reView();
  var tt=$('toast');tt.innerHTML='<span>Hid "'+esc(t)+'" from the site. It is still in your sheet.</span><button type="button">Undo</button>';tt.className='show';
  tt.querySelector('button').onclick=function(){setHide(k,id,false);tt.className='';reView()};clearTimeout(toastT);toastT=setTimeout(function(){tt.className=''},6000)}
function reView(){if(/^dom-/.test(VIEW.v))renderDomain(VIEW.v.slice(4));else if(VIEW.v==='library')renderLibrary();else if(VIEW.v==='supplies')renderSupplies()}
function reViewSoon(){clearTimeout(reT);reT=setTimeout(reView,500)}
/* rename a supply everywhere it is used, so activities keep pointing at it */
function renameSupply(oldN,newN){if(!oldN||!newN||oldN.toLowerCase()===newN.toLowerCase())return;var lo=oldN.toLowerCase(),n=0;
  LIB.allActs.forEach(function(a){if(a.supplies.some(function(s){return s.toLowerCase()===lo})){setEd('a',a.id,'supplies',a.supplies.map(function(s){return s.toLowerCase()===lo?newN:s}),true);n++}});
  if(DB.prefs.have)DB.prefs.have=DB.prefs.have.map(function(s){return s.toLowerCase()===lo?newN:s});relib();queueLib()}
function remapId(k,oldId,newId){var e=ED();if(oldId===newId)return;var o=e[k][oldId];if(!o)return;o._was=oldId;e[k][newId]=o;delete e[k][oldId];
  if(e.hide[k][oldId]){e.hide[k][newId]=1;delete e.hide[k][oldId]}if(e.pend[k+':'+oldId]){e.pend[k+':'+newId]=1;delete e.pend[k+':'+oldId]}
  if(k==='a')DB.timelines.forEach(function(t){var ch=false;t.blocks.concat(t.parked||[]).forEach(function(b){if(b.act===oldId){b.act=newId;ch=true}});if(ch)touch(t)});
  if(k==='l')Object.keys(e.a).forEach(function(id){var a=e.a[id];if(Array.isArray(a.lessons)&&a.lessons.indexOf(oldId)>=0)a.lessons=a.lessons.map(function(x){return x===oldId?newId:x})});
  if(EDF&&EDF.k===k&&EDF.id===oldId)EDF.id=newId;persist();relib()}
function queueLib(){saved(canSheet()?'Saving…':'Saved '+(api()?'to your account':'in this browser'));clearTimeout(libT);libT=setTimeout(flushLib,1200)}
function flushLib(){if(api())savePrefs();if(!canSheet()||libBusy)return;var e=ED(),ks=Object.keys(e.pend);
  if(!ks.length){saved('Saved to your planner sheet');LIBP=null;loadLib(true).then(reViewSoon);return}
  libBusy=true;saved('Saving to your planner sheet…');var k0=ks[0],k=k0[0],id=k0.slice(2),o=e[k][id];delete e.pend[k0];
  if(!o){libBusy=false;return flushLib()}
  var row={},at=new Date().toISOString();FDS[k].forEach(function(f){if(f[0] in o){var v=o[f[0]];row[f[2]]=Array.isArray(v)?v.join(', '):String(v==null?'':v)}});
  remote('libSave',[edKey(),k,o._new?'':id,row]).then(function(r){o._new=0;o._sent=1;o._sentAt=at;
      var nid=r&&r.id!=null?String(r.id):id;if(k==='s')nid=nid.toLowerCase();if(nid&&nid!==id)remapId(k,id,nid);persist();
      if(r&&r.skipped&&r.skipped.length)toast('Saved. Your sheet has no '+r.skipped.join(', ')+' column, so that part stays on the site.');
      libBusy=false;flushLib()},
    function(err){e.pend[k0]=1;persist();libBusy=false;saved('Saved here only: '+err.message)})}

/* ---- the edit box (floats, drags, shrinks; every change saves as you go) ---- */
function sugg(k,f){if(!LIB)return [];var A=LIB.allActs,L=LIB.allLess;
  if(f==='supplies')return uniq(LIB.allSup.map(function(s){return s.name}).concat([].concat.apply([],A.map(function(a){return a.supplies}))));
  if(f==='ef')return uniq([].concat.apply([],A.map(function(a){return a.ef}).concat(L.map(function(l){return l.ef}))).concat(LIB.skills.filter(function(s){return CASEL.indexOf(s.skill)<0}).map(function(s){return s.skill})));
  if(f==='codes')return uniq([].concat.apply([],A.map(function(a){return a.codes}).concat(L.map(function(l){return l.codes}))));
  if(f==='lessons')return L.map(function(l){return l.id+' · '+l.title});
  if(f==='section')return uniq(A.map(function(a){return a.section}));if(f==='cat')return uniq(LIB.allSup.map(function(s){return s.cat}));
  if(f==='type')return uniq(L.map(function(l){return l.type}));if(f==='band')return uniq(L.map(function(l){return l.band}));if(f==='source')return uniq(L.map(function(l){return l.source}));
  if(f==='time')return uniq(A.map(function(a){return a.time}));if(f==='group')return uniq(A.map(function(a){return a.group}));if(f==='cost')return uniq(A.map(function(a){return a.cost}));return []}
function dl(id,list){return '<datalist id="'+id+'">'+list.map(function(x){return '<option value="'+esc(x)+'">'}).join('')+'</datalist>'}
function edBody(k,x){var h='',shorts='',e=ED();
  FDS[k].forEach(function(f){var n=f[0],lab=f[1],v=x[n],di='dl-'+n;
    if(n===TKEY[k])h+='<label>'+lab+'</label><input data-ef="'+n+'" value="'+esc(v)+'">';
    else if(n==='sel')h+='<label>'+lab+'</label><div class="tg">'+CASEL.map(function(c){return '<button data-tog="'+esc(c)+'" class="'+(v.indexOf(c)>=0?'on':'')+'">'+esc(c)+'</button>'}).join('')+'</div>';
    else if(f[3]){var lbl=function(i){if(n!=='lessons')return i;var l=LIB.lessBy[i];return l?l.title:i};
      h+='<label>'+lab+' <span class="meta">('+v.length+')</span></label><div class="tg">'+v.map(function(i,j){return '<span class="chip'+(n==='supplies'?' sel':'')+'">'+esc(lbl(i))+'<button data-lrm="'+n+'|'+j+'" aria-label="Remove '+esc(lbl(i))+'">×</button></span>'}).join('')+(v.length?'':'<span class="meta">None yet</span>')+'</div>'+
        '<input data-ladd="'+n+'" list="'+di+'" placeholder="'+(n==='lessons'?'Add a lesson: type its name or ID':'Add one: type, then Enter')+'">'+dl(di,sugg(k,n))}
    else if(n==='level')shorts+='<div><label>'+lab+'</label><select data-ef="level">'+[0,1,2,3,4].map(function(i){return '<option value="'+i+'"'+((+v||0)===i?' selected':'')+'>'+(i?'Level '+i+': '+LEVELS[i-1][1]:'Not rated')+'</option>'}).join('')+'</select></div>';
    else if(f[4])h+='<label>'+lab+'</label><textarea data-ef="'+n+'" rows="3">'+esc(v)+'</textarea>';
    else{var s=sugg(k,n);shorts+='<div><label>'+lab+'</label><input data-ef="'+n+'" value="'+esc(v)+'"'+(s.length?' list="'+di+'"':'')+'>'+(s.length?dl(di,s):'')+'</div>'}
    if(n===TKEY[k]&&shorts==='')h+='%SHORTS%'});
  h=h.replace('%SHORTS%','<div class="edgrid">'+shorts+'</div>');
  var hid=!!e.hide[k][k==='s'?x._k:x.id];
  return h+'<p class="meta" style="margin:10px 0 0">Saves as you type, '+esc(where())+'.</p>'+
    '<div class="bar" style="margin-top:8px">'+(k==='a'?'<button data-eplan>Add to a plan</button>':'')+(k==='l'&&x.link?'<a class="hbtn2" href="'+esc(x.link)+'" target="_blank" rel="noopener">Open it</a>':'')+
    '<button class="link" data-ehide>'+(hid?'Show it on the site again':'Hide from the site')+'</button></div>'}
function edFloat(k,id){var x=itemOf(k,id);if(!x)return;var keepSmall=$('float')&&$('float').classList.contains('small')&&EDF&&EDF.id===id,sc=0,f0=$('float');if(f0){var fb0=f0.querySelector('.fb');sc=fb0?fb0.scrollTop:0;f0.remove()}
  EDIT=null;EDF={k:k,id:id};var f=document.createElement('div');f.className='float ed'+(keepSmall?' small':'');f.id='float';
  f.innerHTML='<div class="fh"><b>'+esc(x[TKEY[k]]||'Untitled')+'</b><button data-sm>'+(keepSmall?'Grow':'Shrink')+'</button><button data-cl aria-label="Close">×</button></div><div class="fb">'+edBody(k,x)+'</div>';
  document.body.appendChild(f);var fb=f.querySelector('.fb');fb.scrollTop=sc;
  var p=FPOS||{x:Math.max(8,innerWidth-f.offsetWidth-16),y:Math.max(130,innerHeight-f.offsetHeight-16)};f.style.left=Math.min(Math.max(0,p.x),innerWidth-60)+'px';f.style.top=Math.min(Math.max(8,p.y),innerHeight-50)+'px';
  f.querySelector('.fh').addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;e.preventDefault();var sx=e.clientX-f.offsetLeft,sy=e.clientY-f.offsetTop;
    function mv(ev){f.style.left=(ev.clientX-sx)+'px';f.style.top=Math.max(0,ev.clientY-sy)+'px'}function up(){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);FPOS={x:f.offsetLeft,y:f.offsetTop}}
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
  f.querySelector('[data-sm]').onclick=function(){f.classList.toggle('small');this.textContent=f.classList.contains('small')?'Grow':'Shrink'};
  f.querySelector('[data-cl]').onclick=closeFloat;
  function cur(){return EDF?EDF.id:id}
  function again(focusSel){edFloat(k,cur());if(focusSel){var el=$('float').querySelector(focusSel);if(el)el.focus()}}
  [].forEach.call(f.querySelectorAll('[data-ef]'),function(el){var n=el.dataset.ef,t=null,old=x[n];
    function commit(){clearTimeout(t);var v=el.value;if(n===TKEY[k]&&!v.trim())return;if(String(v)===String(itemOf(k,cur())?itemOf(k,cur())[n]:''))return;
      setEd(k,cur(),n,n==='level'?+v:v);if(n===TKEY[k])f.querySelector('.fh b').textContent=v;
      if(k==='s'&&n==='name'&&old&&v.trim()&&old!==v.trim()){renameSupply(old,v.trim());old=v.trim()}reViewSoon()}
    el.addEventListener(el.tagName==='SELECT'?'change':'input',function(){clearTimeout(t);t=setTimeout(commit,el.tagName==='SELECT'?0:500)});
    el.addEventListener('blur',commit)});
  [].forEach.call(f.querySelectorAll('[data-tog]'),function(b){b.onclick=function(){var it=itemOf(k,cur()),c=b.dataset.tog,v=it.sel.slice(),i=v.indexOf(c);if(i>=0)v.splice(i,1);else v.push(c);setEd(k,cur(),'sel',v);reViewSoon();again()}});
  [].forEach.call(f.querySelectorAll('[data-lrm]'),function(b){b.onclick=function(){var p=b.dataset.lrm.split('|'),it=itemOf(k,cur()),v=it[p[0]].slice();v.splice(+p[1],1);setEd(k,cur(),p[0],v);reViewSoon();again()}});
  [].forEach.call(f.querySelectorAll('[data-ladd]'),function(el){var n=el.dataset.ladd;
    function add(){var v=el.value.trim();if(!v)return;if(n==='lessons'){var m=v.split(' · ')[0].trim(),hit=LIB.allLess.filter(function(l){return l.id===m||l.title.toLowerCase()===v.toLowerCase()})[0];if(!hit){toast('No lesson with that name or ID');return}v=hit.id}
      var it=itemOf(k,cur()),list=it[n].slice();if(list.some(function(s){return s.toLowerCase()===v.toLowerCase()})){el.value='';return}list.push(v);setEd(k,cur(),n,list);reViewSoon();again('[data-ladd="'+n+'"]')}
    el.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();add()}});
    el.addEventListener('input',function(e){if(!e.inputType||e.inputType==='insertReplacementText')add()})});
  var hb=f.querySelector('[data-ehide]');hb.onclick=function(){var key=k==='s'?itemOf(k,cur())._k:cur();if(ED().hide[k][key]){setHide(k,key,false);reView();again()}else hideWithUndo(k,key)};
  var pb=f.querySelector('[data-eplan]');if(pb)pb.onclick=function(){var a=itemOf(k,cur());closeFloat();addToPlanBox(a)}}
function wireEdits(m){
  [].forEach.call(m.querySelectorAll('[data-ren]'),function(el){el.title='Tap to rename';el.addEventListener('click',function(e){e.preventDefault();var p=el.dataset.ren.split('|');
    startInline(el,function(v){setEd(p[0],p[1],TKEY[p[0]],v);toast('Renamed to "'+v+'"');reViewSoon()})})});
  [].forEach.call(m.querySelectorAll('[data-hide]'),function(b){b.onclick=function(e){e.stopPropagation();var p=b.dataset.hide.split('|');hideWithUndo(p[0],p[1])}});
  [].forEach.call(m.querySelectorAll('[data-unhide]'),function(b){b.onclick=function(){var p=b.dataset.unhide.split('|');setHide(p[0],p[1],false);toast('Showing it on the site again');reView()}});
  [].forEach.call(m.querySelectorAll('[data-edit]'),function(b){b.onclick=function(e){e.stopPropagation();var p=b.dataset.edit.split('|');edFloat(p[0],p[1])}});
  [].forEach.call(m.querySelectorAll('[data-new]'),function(b){b.onclick=function(e){e.stopPropagation();var k=b.dataset.new,pre=b.dataset.cat?{cat:b.dataset.cat}:null;var id=newItem(k,pre);reView();edFloat(k,id);
    var i=$('float').querySelector('[data-ef="'+TKEY[k]+'"]');if(i){i.focus();i.select()}}})}
function hiddenCount(k){var e=ED();return Object.keys(e.hide[k]).length}

/* supplies on hand: kept per person (and synced with plans); starts from the sheet's Have it? column */
function haveSet(){if(!DB.prefs.have){DB.prefs.have=LIB?LIB.sup.filter(function(s){return s.sheetHave}).map(function(s){return s.name}):[]}var o={};DB.prefs.have.forEach(function(n){o[n.toLowerCase()]=1});return o}
function missing(a){var h=haveSet();return a.supplies.filter(function(s){return !h[s.toLowerCase()]})}
function setHave(name,on){var h=DB.prefs.have||(haveSet(),DB.prefs.have);DB.prefs.have=h.filter(function(n){return n.toLowerCase()!==name.toLowerCase()});if(on)DB.prefs.have.push(name);savePrefs()}
function lvlTxt(n){return n?'Level '+n:'Not rated'}
function laneKeys(a,by){return by==='sel'?a.sel:by==='ef'?a.ef:[a.section]}
function laneOptions(by){var seen={},out=[];if(!LIB)return out;
  (by==='sel'?CASEL:[]).forEach(function(k){seen[k]=1;out.push(k)});
  LIB.acts.forEach(function(a){laneKeys(a,by).forEach(function(k){if(!seen[k]){seen[k]=1;out.push(k)}})});return out}
function fitsW(a,w){if(a.lo>w.lo||a.hi<w.lo)return false;if(w.maxLvl<4&&a.level>w.maxLvl)return false;
  if(w.supply!=='all'&&missing(a).length>(+w.supply||0))return false;return true}
function actRank(a,b){return missing(a).length-missing(b).length||(parseFloat(b.rating)||0)-(parseFloat(a.rating)||0)||(+a.id)-(+b.id)}
function spanFor(lo,hi){if(hi<5)return {pk:1,lo:Math.max(3,lo),hi:Math.min(5,Math.max(3,hi))};return {lo:Math.max(0,Math.min(13,lo-5)),hi:Math.max(0,Math.min(13,hi-5))}}
function planMeta(t){if(!t.ages)return spanLabel(t.span);return 'Ages '+t.ages.lo+'-'+t.ages.hi+' · lanes by '+(LBN[t.laneBy]||'your own lanes')}
function blockFor(a,lane,len){return {id:uid('b'),lane:lane,title:a.name,act:a.id,start:0,len:len,standards:a.codes.map(function(c){return 'S:'+c}),notes:'',color:''}}
function recipeFor(a){try{var all=JSON.parse(localStorage.getItem('ar:data')||'{}').recipes||[];for(var i=0;i<all.length;i++){var r=all[i];if(String(r.plannerId)===a.id||(r.title||'').toLowerCase()===a.name.toLowerCase())return r}}catch(e){}return null}
function recipeLink(a){var r=recipeFor(a);return r?'<a class="hbtn2" href="'+RECIPES+'#r='+esc(r.id)+'" target="_blank" rel="noopener">Open visual recipe</a>':'<a class="hbtn2" href="'+RECIPES+'" target="_blank" rel="noopener">Make a visual recipe</a>'}
function supChips(a){var h=haveSet();return a.supplies.map(function(s){var on=!!h[s.toLowerCase()],sp=LIB&&LIB.supBy[s.toLowerCase()];
  return '<button class="sup'+(on?' have':'')+'" data-sup="'+esc(s)+'" title="'+esc((on?'You have it. Tap if you do not.':'Missing. Tap when you have it.')+(sp&&sp.hazards?' · '+sp.hazards:''))+'">'+(on?'✓ ':'')+esc(s)+(sp&&sp.level>=3?' <i>L'+sp.level+'</i>':'')+'</button>'}).join('')}
function wireSup(el,after){[].forEach.call(el.querySelectorAll('[data-sup]'),function(b){b.onclick=function(){var n=b.dataset.sup,h=haveSet();setHave(n,!h[n.toLowerCase()]);toast(h[n.toLowerCase()]?'Marked "'+n+'" as missing':'Marked "'+n+'" as on hand');after()}})}
function lessonList(ids){if(!LIB)return '';var ls=ids.map(function(i){return LIB.lessBy[i]}).filter(Boolean);if(!ls.length)return '<span class="meta">None linked yet</span>';
  return ls.map(function(l){return '<div class="lrow">'+(l.link?'<a href="'+esc(l.link)+'" target="_blank" rel="noopener">'+esc(l.title)+'</a>':esc(l.title))+' <span class="meta">'+esc([l.type,l.band].filter(Boolean).join(' · '))+'</span></div>'}).join('')}
function sameSkillLessons(a,n){if(!LIB)return [];var ks={};a.sel.concat(a.ef).forEach(function(k){ks[k]=1});
  return LIB.less.filter(function(l){return a.lessons.indexOf(l.id)<0}).map(function(l){var s=0;l.sel.concat(l.ef).forEach(function(k){if(ks[k])s++});return {l:l,s:s}}).filter(function(x){return x.s>=2}).sort(function(x,y){return y.s-x.s}).slice(0,n||8).map(function(x){return x.l.id})}
function actDetails(a){var miss=missing(a);
  return '<div class="meta">'+esc([a.section,'Ages '+a.ages,a.time,a.group?'Group '+a.group:'',a.cost].filter(Boolean).join(' · '))+'</div>'+
   '<div>'+a.sel.map(function(k){return '<span class="chip sel">'+esc(k)+'</span>'}).join('')+a.ef.map(function(k){return '<span class="chip">'+esc(k)+'</span>'}).join('')+'</div>'+
   '<label>Supplies <span class="meta">'+(miss.length?miss.length+' missing':'you have everything')+' · tap to mark</span></label><div class="sups">'+supChips(a)+'</div>'+
   '<label>Supervision</label><div class="meta">'+esc(lvlTxt(a.level))+(a.risky?' · higher-risk: '+esc(a.risky):'')+(a.safety?' · '+esc(a.safety):'')+'</div>'+
   (a.instructions?'<label>How to do it</label><p class="txt">'+esc(a.instructions)+'</p>':'')+
   (a.adapt?'<label>Adaptations</label><p class="txt">'+esc(a.adapt)+'</p>':'')+
   (a.challenge?'<label>Challenge</label><p class="txt">'+esc(a.challenge)+'</p>':'')+
   '<label>Linked lessons</label>'+lessonList(a.lessons)+
   (LIB&&LIB.less.length?'<details><summary class="meta">Lessons with the same skills</summary>'+lessonList(sameSkillLessons(a,8))+'</details>':'')}

/* ---------------- toast + undo ---------------- */
/* history: undo / redo many steps per timeline, kept in this browser so it lasts through a reload */
var HIST={},REDO={},HMAX=60;
function hLoad(id){if(!HIST[id]){HIST[id]=lsGet('ap:h:'+id,[]);REDO[id]=lsGet('ap:r:'+id,[])}return HIST[id]}
function hSave(id){var h=HIST[id]||[],r=REDO[id]||[];
  while(true){try{localStorage.setItem('ap:h:'+id,JSON.stringify(h));localStorage.setItem('ap:r:'+id,JSON.stringify(r));break}catch(e){if(!h.length&&!r.length)break;if(r.length>h.length)r.shift();else h.shift()}}}
function snap(tl,label){var h=hLoad(tl.id);h.push({data:JSON.stringify(tl),label:label||'Change',at:Date.now()});if(h.length>HMAX)h.shift();REDO[tl.id]=[];hSave(tl.id);updUndo()}
function labelLast(msg){if(!TL)return;var h=hLoad(TL.id),x=h[h.length-1];if(x&&x.label==='Change'&&Date.now()-x.at<3000){x.label=msg;hSave(TL.id)}}
function restoreTl(id,data){var i=DB.timelines.findIndex(function(t){return t.id===id});if(i<0)return false;DB.timelines[i]=JSON.parse(data);touch(DB.timelines[i]);closeFloat();if(VIEW.tl===id)drawTimeline();return true}
function undo(n){if(!TL||VIEW.v!=='tl')return toast('Open a plan to undo');var id=TL.id,h=hLoad(id),r=REDO[id],last=null,cur=JSON.stringify(TL),k=0;n=n||1;
  while(k<n&&h.length){last=h.pop();r.push({data:cur,label:last.label,at:last.at});cur=last.data;k++}
  if(!last)return toast('Nothing to undo');hSave(id);restoreTl(id,cur);toast(k>1?'Undid '+k+' steps':'Undid: '+last.label)}
function redo(n){if(!TL||VIEW.v!=='tl')return;var id=TL.id,h=hLoad(id),r=REDO[id]||[],last=null,cur=JSON.stringify(TL),k=0;n=n||1;
  while(k<n&&r.length){last=r.pop();h.push({data:cur,label:last.label,at:last.at});cur=last.data;k++}
  if(!last)return toast('Nothing to redo');hSave(id);restoreTl(id,cur);toast(k>1?'Redid '+k+' steps':'Redid: '+last.label)}
function ago(t){var s=Math.round((Date.now()-t)/1000);if(s<60)return 'just now';var m=Math.round(s/60);if(m<60)return m+' min ago';var hh=Math.floor(m/60);if(hh<24)return fmtMin(m)+' ago';return new Date(t).toLocaleDateString()}
function updUndo(){if(!TL)return;var h=hLoad(TL.id),r=REDO[TL.id]||[],u=$('tUndo'),re=$('tRedo'),hi=$('tHist');
  if(u){u.disabled=!h.length;u.title=h.length?'Undo: '+h[h.length-1].label:'Nothing to undo'}
  if(re){re.disabled=!r.length;re.title=r.length?'Redo: '+r[r.length-1].label:'Nothing to redo'}
  if(hi)hi.textContent='History ('+h.length+')'}
function historyBox(){var h=hLoad(TL.id),r=REDO[TL.id]||[];
  var rows=h.map(function(x,i){return {x:x,steps:h.length-i}}).reverse();
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>History</h2><button data-x>Done</button></div>'+
    '<p class="meta">Your last '+HMAX+' changes to this plan, newest first. Tap Undo back to here to undo that change and everything after it. You can redo it after.</p>'+
    '<div class="bar"><button id="hU"'+(h.length?'':' disabled')+'>Undo</button><button id="hR"'+(r.length?'':' disabled')+'>Redo'+(r.length?' ('+r.length+')':'')+'</button></div>'+
    (rows.length?'<table class="tbl"><tr><th>Change</th><th>When</th><th></th></tr><tr><td><b>Now</b></td><td class="meta">current</td><td></td></tr>'+rows.map(function(o){
      return '<tr><td>'+esc(o.x.label)+'</td><td class="meta">'+esc(ago(o.x.at))+'</td><td><button class="link" data-back="'+o.steps+'">Undo back to here</button></td></tr>'}).join('')+'</table>':'<p class="empty">No changes yet.</p>')+
    (h.length?'<div class="bar" style="margin-top:10px"><button class="link" id="hClr">Clear history</button></div>':''));
  $('hU').onclick=function(){o.remove();undo();historyBox()};$('hR').onclick=function(){o.remove();redo();historyBox()};
  [].forEach.call(o.querySelectorAll('[data-back]'),function(b){b.onclick=function(){o.remove();undo(+b.dataset.back)}});
  var c=$('hClr');if(c)c.onclick=function(){HIST[TL.id]=[];REDO[TL.id]=[];hSave(TL.id);updUndo();o.remove();toast('History cleared')}}
var toastT;
function toast(msg,canUndo){var t=$('toast');t.innerHTML='<span>'+esc(msg)+'</span>'+(canUndo?'<button type="button">Undo</button>':'');t.className='show';
  if(canUndo){labelLast(msg);t.querySelector('button').onclick=function(){t.className='';undo()}}clearTimeout(toastT);toastT=setTimeout(function(){t.className=''},canUndo?6000:2500)}

/* ---------------- views ---------------- */
var VIEW={v:'home',tl:null};
function go(v,extra){VIEW={v:v,tl:extra&&extra.tl||null,room:extra&&extra.room||null};closeFloat();
  [].forEach.call(document.querySelectorAll('#nav button'),function(b){b.classList.toggle('on',b.dataset.v===v)});
  var m=$('main');m.innerHTML='';window.scrollTo(0,0);
  if(v==='home')drawHome();else if(v==='new')drawNew(extra);else if(v==='library')drawLibrary();else if(/^dom-/.test(v))drawDomain(v.slice(4));else if(v==='supplies')drawSupplies();else if(v==='survey')drawSurvey();else if(v==='shared')drawShared();else if(v==='tl')drawTimeline();else if(v==='room')drawRoom()}

/* ---- home ---- */
function miniBars(tl){var days=schoolDays(tl).length||1,lanes=tl.lanes.slice(0,4),h='';
  lanes.forEach(function(l,li){tl.blocks.filter(function(b){return b.lane===l.id}).forEach(function(b){
    h+='<i style="left:'+(b.start/days*100)+'%;width:'+Math.max(1,b.len/days*100-0.6)+'%;top:'+(2+li*8.5)+'px;background:'+esc(b.color||l.color)+'"></i>'})});return h}
function drawHome(){var m=$('main'),mine=DB.timelines.filter(function(t){return !t.shared});
  var h='<div class="bar"><h2 class="grow" style="font-size:24px">My plans</h2><button data-go="library">Browse the library</button><button class="pri" data-go="new">New plan</button></div>';
  if(!mine.length)h+='<div class="sec"><h2>Plan your year of activities</h2><p>Answer a few questions about ages, supplies, supervision and your dates. You get a draft timeline of crafts and activities, one lane per section or skill, that you can drag, rename, stretch, park or delete.</p><div class="bar"><button class="pri" data-go="new">Answer the questions</button><button data-go="library">Browse activities</button><button data-go="supplies">What can I make?</button></div></div>';
  h+='<div class="grid">'+mine.slice().sort(function(a,b){return (b.updated||'')>(a.updated||'')?1:-1}).map(card).join('')+'</div>';
  if(DB.templates.length){h+='<h2 style="font-size:20px;margin:22px 0 10px">My templates</h2><div class="grid">'+DB.templates.map(function(t){
    return '<div class="card"><h3>'+esc(t.name)+'</h3><div class="meta">'+esc(planMeta(t))+' · '+plural(t.blocks.length,'activity')+'</div>'+
    '<div class="bar" style="margin:10px 0 0"><button class="alt" data-usetpl="'+t.id+'">Use it</button><button class="link" data-deltpl="'+t.id+'">Remove</button></div></div>'}).join('')+'</div>'}
  m.innerHTML=h;wireGo(m);
  [].forEach.call(m.querySelectorAll('[data-open]'),function(b){b.onclick=function(){go('tl',{tl:b.dataset.open})}});
  [].forEach.call(m.querySelectorAll('[data-dup]'),function(b){b.onclick=function(){var t=getTl(b.dataset.dup),c=clone(t);c.id=uid('t');c.name=t.name+' (copy)';c.shared='';DB.timelines.push(c);touch(c);drawHome();toast('Copied')}});
  [].forEach.call(m.querySelectorAll('[data-del]'),function(b){b.onclick=function(){var t=getTl(b.dataset.del);delTl(t)}});
  [].forEach.call(m.querySelectorAll('[data-usetpl]'),function(b){b.onclick=function(){useTemplate(DB.templates.filter(function(t){return t.id===b.dataset.usetpl})[0])}});
  [].forEach.call(m.querySelectorAll('[data-deltpl]'),function(b){b.onclick=function(){DB.templates=DB.templates.filter(function(t){return t.id!==b.dataset.deltpl});savePrefs();drawHome();toast('Template removed')}})}
function card(t){var days=schoolDays(t).length;
  return '<div class="card tl-card"><h3>'+esc(t.name)+'</h3><div class="meta">'+esc(planMeta(t))+'</div><div class="mini">'+miniBars(t)+'</div>'+
   '<div class="meta">'+esc(nice(t.start)+' to '+nice(t.end))+' · '+plural(days,'day')+' · '+plural(t.blocks.length,'activity')+'</div>'+
   '<div class="bar" style="margin:10px 0 0"><button class="pri" data-open="'+t.id+'">Open</button><button data-dup="'+t.id+'">Copy</button><button class="link" data-del="'+t.id+'">Delete</button></div></div>'}
function wireGo(el){[].forEach.call(el.querySelectorAll('[data-go]'),function(b){b.onclick=function(){go(b.dataset.go)}})}
function getTl(id){return DB.timelines.filter(function(t){return t.id===id})[0]}
function delTl(t){var i=DB.timelines.indexOf(t);if(i<0)return;DB.timelines.splice(i,1);persist();
  if(api()&&!t.shared)remote('deleteTimeline',[DB.me.code,t.id]).catch(function(){});
  go('home');var tt=$('toast');tt.innerHTML='<span>Deleted '+esc(t.name)+'</span><button type="button">Undo</button>';tt.className='show';
  tt.querySelector('button').onclick=function(){DB.timelines.splice(i,0,t);touch(t);tt.className='';go('home')};clearTimeout(toastT);toastT=setTimeout(function(){tt.className=''},7000)}

/* ---- new plan (the questions) ---- */
var W=null;
function freshW(pre){var d=defaultDates();
  return {lo:5,hi:12,laneBy:'section',lanes:null,custom:[],supply:'all',maxLvl:4,start:d.start,end:d.end,days:[1,2,3,4,5],off:breaksFor(d.start,d.end),len:3,minutes:45,repeat:false,name:'',tpl:pre&&pre.tpl||null}}
function drawNew(pre){if(!W||pre)W=freshW(pre);$('main').innerHTML='<p class="meta">Loading your activities…</p>';Promise.all([loadLib(),loadStd()]).then(renderNew)}
function wActs(){return LIB?LIB.acts.filter(function(a){return fitsW(a,W)}):[]}
function renderNew(){var m=$('main'),h='',ok=wActs(),opts=laneOptions(W.laneBy);
  if(!W.lanes)W.lanes=W.laneBy==='section'?opts.slice():W.laneBy==='sel'?CASEL.slice():opts.slice(0,5);
  if(W.tpl)h+='<div class="sec" style="background:#fff4c7"><b>Starting from your template "'+esc(W.tpl.name)+'".</b> <span class="meta">Its lanes and activities come along. Pick the dates for this copy below.</span> <button class="link" id="noTpl">Start fresh instead</button></div>';
  h+='<p class="meta">'+esc(libNote())+'</p>';
  h+=stepBox(1,'Who is it for?','<div class="combos">'+[[3,5,'Preschool 3-5'],[5,8,'Ages 5-8'],[5,12,'Ages 5-12'],[8,12,'Ages 8-12'],[12,17,'Teens 12-17'],[5,17,'Mixed 5-17']].map(function(p){return '<button data-age="'+p[0]+'-'+p[1]+'" class="'+(W.lo===p[0]&&W.hi===p[1]?'on':'')+'">'+p[2]+'</button>'}).join('')+'</div>'+
    '<div class="bar" style="margin:8px 0 0"><label class="meta" style="margin:0">Youngest <input type="number" id="aLo" min="2" max="21" value="'+W.lo+'" style="width:76px"></label><label class="meta" style="margin:0">Oldest <input type="number" id="aHi" min="2" max="21" value="'+W.hi+'" style="width:76px"></label></div>'+
    '<p class="meta">Activities are picked so your youngest can do them (each activity\'s starting age is at or below '+W.lo+').</p>');
  h+=stepBox(2,'What should the lanes follow?','<div class="picks">'+Object.keys(LBN).map(function(k){return '<button class="pick'+(W.laneBy===k?' on':'')+'" data-lby="'+k+'"><b>'+(k==='section'?'Activity sections':k==='sel'?'SEL competencies':'Executive function skills')+'</b><small>'+(k==='section'?'Art, science, cooking, SEL & EF...':k==='sel'?'CASEL 5: one lane per competency':'Planning, flexibility, emotional control...')+'</small></button>'}).join('')+'</div>'+
    (LIB&&LIB.src==='starter'&&W.laneBy!=='section'?'<p class="bad">SEL and EF tags come from your planner sheet. Connect it in Settings to use these lanes.</p>':'')+
    '<label>Lanes <span class="meta">(number of activities that fit)</span></label><div class="checks">'+opts.map(function(k){var n=ok.filter(function(a){return laneKeys(a,W.laneBy).indexOf(k)>=0}).length;return '<label><input type="checkbox" data-lane="'+esc(k)+'"'+(W.lanes.indexOf(k)>=0?' checked':'')+'> '+esc(k)+' <span class="meta">('+n+')</span></label>'}).join('')+'</div>'+
    '<label for="custom">Add your own lanes (comma between them)</label><input id="custom" style="width:100%" placeholder="Field trips, Family nights, Holiday crafts" value="'+esc(W.custom.join(', '))+'"><p class="meta">Your own lanes start empty, ready for you to drag activities in.</p>');
  h+=stepBox(3,'Which activities can it use?','<label>Supplies</label><div class="combos">'+[['all','Any activity'],['0','Only ones I have everything for'],['1','Missing 1 supply at most'],['2','Missing 2 at most']].map(function(o){return '<button data-sup2="'+o[0]+'" class="'+(W.supply===o[0]?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div>'+
    '<p class="meta">Uses your supply list on the Supplies & safety page ('+Object.keys(haveSet()).length+' on hand). <button class="link" data-go="supplies">Update it</button></p>'+
    '<label>Highest supervision level you can staff</label><div class="combos">'+[[1,'Level 1'],[2,'Level 2'],[3,'Level 3'],[4,'Any level']].map(function(o){return '<button data-lvl="'+o[0]+'" class="'+(W.maxLvl===o[0]?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div>'+
    '<p class="meta"><b>'+plural(ok.length,'activity')+'</b> fit so far.</p>');
  var days=schoolDays({start:W.start,end:W.end,days:W.days,off:W.off}).length;
  h+=stepBox(4,'When does it run?','<div class="bar" style="margin:0"><button data-dates="rest">Rest of this year</button><button data-dates="next">Next school year</button></div>'+
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="ds">First day</label><input type="date" id="ds" value="'+W.start+'"></div><div><label for="de">Last day</label><input type="date" id="de" value="'+W.end+'"></div></div>'+
    '<label>Activity days</label><div class="checks">'+[1,2,3,4,5,6].map(function(d){return '<label><input type="checkbox" data-day="'+d+'"'+(W.days.indexOf(d)>=0?' checked':'')+'> '+DOW[d]+'</label>'}).join('')+'</div>'+
    '<label>No-program days</label><div class="checks" style="flex-direction:column;gap:0">'+W.off.map(function(b,i){return '<label><input type="checkbox" data-off="'+i+'"'+(b.on!==false?' checked':'')+'> '+esc(b.label)+' <span class="meta">'+esc(b.from===b.to?nice(b.from):nice(b.from)+' to '+nice(b.to))+'</span></label>'}).join('')+'</div>'+
    '<div class="bar" style="margin-top:6px"><input id="oLab" placeholder="Name (Snow make-up, field trip)" style="flex:1;min-width:150px"><input type="date" id="oFrom"><input type="date" id="oTo"><button id="oAdd">Add</button></div>'+
    '<p class="meta"><b>'+plural(days,'day')+'</b> in this window.</p>');
  h+=stepBox(5,'How long does each activity run?','<div class="combos">'+[[1,'1 day'],[2,'2 days'],[3,'3 days'],[5,'1 week'],[10,'2 weeks']].map(function(u){return '<button data-len="'+u[0]+'" class="'+(W.len===u[0]?'on':'')+'">'+u[1]+'</button>'}).join('')+'</div>'+
    '<label for="mins">Minutes per session</label><div class="bar" style="margin:0"><input type="number" id="mins" min="5" max="600" step="5" value="'+W.minutes+'" style="width:100px"><span class="meta" id="minsTxt">'+fmtMin(W.minutes)+' a day</span></div>'+
    '<div class="checks" style="margin-top:8px"><label><input type="checkbox" id="rep"'+(W.repeat?' checked':'')+'> Repeat favorites to fill the whole year</label></div>'+
    '<p class="meta">Activities that do not fit in the year go to the Parked tray so nothing is lost.</p>');
  h+=stepBox(6,'Name it','<input id="nm" style="width:100%" placeholder="'+esc(autoName())+'" value="'+esc(W.name)+'">'+
    '<div class="bar" style="margin-top:12px"><button class="pri" id="build"'+(ok.length||W.tpl?'':' disabled')+'>'+(W.tpl?'Make my copy':'Build my plan')+'</button>'+(W.tpl?'':'<button id="blank">Start with empty lanes</button>')+'<span class="meta">'+(ok.length||W.tpl?'':'No activities fit yet. Try a wider age range or fewer limits.')+'</span></div>');
  m.innerHTML=h;wireGo(m);wireNew()}
function stepBox(n,q,body){return '<div class="sec"><div class="step"><div class="n">'+n+'</div><div class="b"><h2>'+esc(q)+'</h2>'+body+'</div></div></div>'}
function autoName(){var d=pd(W.start),y=d.getMonth()>=6?d.getFullYear():d.getFullYear()-1;return 'Ages '+W.lo+'-'+W.hi+' activities · '+y+'-'+String(y+1).slice(2)}
function wireNew(){var m=$('main');
  var nt=$('noTpl');if(nt)nt.onclick=function(){W.tpl=null;renderNew()};
  [].forEach.call(m.querySelectorAll('[data-age]'),function(b){b.onclick=function(){var p=b.dataset.age.split('-');W.lo=+p[0];W.hi=+p[1];renderNew()}});
  $('aLo').onchange=function(){W.lo=Math.max(2,+this.value||5);if(W.hi<W.lo)W.hi=W.lo;renderNew()};$('aHi').onchange=function(){W.hi=Math.max(W.lo,+this.value||W.lo);renderNew()};
  [].forEach.call(m.querySelectorAll('[data-lby]'),function(b){b.onclick=function(){W.laneBy=b.dataset.lby;W.lanes=null;renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-lane]'),function(c){c.onchange=function(){var k=c.dataset.lane;W.lanes=W.lanes.filter(function(x){return x!==k});if(c.checked)W.lanes.push(k)}});
  $('custom').onchange=function(){W.custom=this.value.split(',').map(function(s){return s.trim()}).filter(Boolean)};
  [].forEach.call(m.querySelectorAll('[data-sup2]'),function(b){b.onclick=function(){W.supply=b.dataset.sup2;renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-lvl]'),function(b){b.onclick=function(){W.maxLvl=+b.dataset.lvl;renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-dates]'),function(b){b.onclick=function(){var d=b.dataset.dates==='next'?nextYearDates():defaultDates();W.start=d.start;W.end=d.end;W.off=breaksFor(d.start,d.end);renderNew()}});
  $('ds').onchange=function(){W.start=this.value;W.off=breaksFor(W.start,W.end).concat(W.off.filter(function(b){return b.mine}));renderNew()};
  $('de').onchange=function(){W.end=this.value;W.off=breaksFor(W.start,W.end).concat(W.off.filter(function(b){return b.mine}));renderNew()};
  [].forEach.call(m.querySelectorAll('[data-day]'),function(c){c.onchange=function(){var d=+c.dataset.day;W.days=W.days.filter(function(x){return x!==d});if(c.checked)W.days.push(d);renderNew()}});
  [].forEach.call(m.querySelectorAll('[data-off]'),function(c){c.onchange=function(){W.off[+c.dataset.off].on=c.checked;renderNew()}});
  $('oAdd').onclick=function(){var f=$('oFrom').value,t=$('oTo').value||f;if(!f)return toast('Pick a date first');W.off.push({label:$('oLab').value||'No program',from:f,to:t,on:true,mine:true});renderNew()};
  [].forEach.call(m.querySelectorAll('[data-len]'),function(b){b.onclick=function(){W.len=+b.dataset.len;renderNew()}});
  $('mins').oninput=function(){W.minutes=Math.max(5,+this.value||45);$('minsTxt').textContent=fmtMin(W.minutes)+' a day'};
  $('rep').onchange=function(){W.repeat=this.checked};
  $('nm').oninput=function(){W.name=this.value};
  $('build').onclick=function(){build(false)};var bl=$('blank');if(bl)bl.onclick=function(){build(true)}}

var COLORS=['#ffcf3f','#ff9e80','#9fe3c6','#8ec5ff','#c9b3f0','#ffb3d1','#b8e07a','#f5c08a','#d9d4de'];
function build(blank){var tl={id:uid('t'),kind:'act',name:W.name||autoName(),ages:{lo:W.lo,hi:W.hi},laneBy:W.laneBy,span:spanFor(W.lo,W.hi),sets:['S'],start:W.start,end:W.end,days:W.days.slice().sort(),off:W.off.slice(),
    unit:W.len,minutes:W.minutes,filters:{supply:W.supply,maxLvl:W.maxLvl},lanes:[],blocks:[],parked:[],push:true,dw:Math.max(24,Math.min(80,Math.round(150/W.len))),updated:'',shared:''};
  var N=schoolDays(tl).length;if(!N)return toast('There are no program days between those dates');
  if(W.tpl){var t=clone(W.tpl);tl.lanes=t.lanes;tl.blocks=t.blocks;tl.parked=t.parked||[];tl.unit=t.unit;tl.minutes=t.minutes;tl.ages=t.ages||tl.ages;tl.laneBy=t.laneBy||tl.laneBy;tl.span=t.span||tl.span;
    tl.blocks=tl.blocks.filter(function(b){if(b.start>=N){tl.parked.push(b);return false}return true})}
  else{var order=laneOptions(W.laneBy).filter(function(k){return W.lanes.indexOf(k)>=0}).concat(W.custom),used={},pool=wActs().sort(actRank);
    order.forEach(function(k,i){var lane={id:uid('l'),name:k,subject:W.custom.indexOf(k)>=0?'':k,color:COLORS[i%COLORS.length]};tl.lanes.push(lane)});
    if(!blank)tl.lanes.forEach(function(lane){if(!lane.subject)return;var list=pool.filter(function(a){return !used[a.id]&&laneKeys(a,W.laneBy).indexOf(lane.subject)>=0});
      list.forEach(function(a){used[a.id]=1});fillLane(tl,lane,list,N)})}
  DB.timelines.push(tl);touch(tl);W=null;go('tl',{tl:tl.id});
  toast(blank?'Empty lanes ready. Add activities from the tray or the Library.':'Draft built. Drag activities to move them, tap a name to rename.')}
function fillLane(tl,lane,list,N){if(!list.length)return;var at=0,i=0,len=tl.unit;
  while(i<list.length||(W.repeat&&at+len<=N&&list.length)){var a=list[i%list.length],b=blockFor(a,lane.id,len);
    if(at+len>N){if(i<list.length){tl.parked.push(b);i++;continue}break}
    b.start=at;tl.blocks.push(b);at+=len;i++;if(i>=list.length&&!W.repeat)continue}
}
function useTemplate(t){go('new',{tpl:t})}

/* ---------------- the timeline ---------------- */
var TL=null,DAYS=[],BRK={};
function drawTimeline(){TL=getTl(VIEW.tl);if(!TL)return go('home');loadStd();if(!LIB)loadLib().then(function(){if(VIEW.v==='tl'&&TL)drawTray()});
  TL.parked=TL.parked||[];TL.dw=TL.dw||22;DAYS=schoolDays(TL);BRK={};
  for(var i=1;i<DAYS.length;i++){if((pd(DAYS[i])-pd(DAYS[i-1]))/864e5>4)BRK[i]=1}
  var m=$('main'),wasScroll=(document.querySelector('.scroll')||{}).scrollLeft||0;
  var h='<div class="tlhead"><div class="grow"><h2 id="tlName" title="Tap to rename">'+esc(TL.name)+'</h2>'+
    '<div class="meta">'+esc(planMeta(TL))+'</div>'+
    '<div class="meta">'+esc(nice(TL.start)+' to '+nice(TL.end))+' · '+plural(DAYS.length,'day')+' · '+fmtMin(TL.minutes)+' sessions'+(TL.shared?' · In shared room '+esc(TL.shared):'')+'</div></div>'+
    '<button data-go="library">Library</button><button data-go="home">All plans</button></div>'+
    '<div class="tools bar"><button id="tUndo" aria-label="Undo">↶ Undo</button><button id="tRedo" aria-label="Redo">Redo ↷</button><button id="tHist">History</button><button id="tPush" class="'+(TL.push?'on':'')+'" title="On: activities in a lane stay end to end. Move one and the others slide to make room or fill the gap; change a start or end date and the one next to it adjusts.">Snap together: '+(TL.push?'on':'off')+'</button>'+
    '<label class="meta" style="display:inline-flex;align-items:center;gap:6px;margin:0">Zoom <input type="range" id="tZoom" min="6" max="90" value="'+TL.dw+'" style="width:110px;min-height:0"></label>'+
    '<button id="tLane">Add lane</button><button id="tDates">Dates and days off</button><button id="tTpl">Save as template</button>'+(api()&&!TL.shared?'<button id="tShare">Share to a room</button>':'')+'<button id="tPrint">Print</button></div>'+
    '<div class="board" id="board"><div class="lanes" id="lanes"></div><div class="scroll" id="scroll"><div id="tlin" style="position:relative"></div></div></div>'+
    '<div class="tray" id="tray"></div><p class="meta" style="margin-top:10px">Drag an activity to move it, or into another lane: the others slide over to make room or fill the gap. Drag its left or right edge to change its start or end. Tap its name to rename it, tap the dots for supplies, steps and lessons, and tap × to park it. Find more activities in the tray below or in the Library. Changes save on their own.</p>'+nextSteps();
  m.innerHTML=h;wireGo(m);drawBoard();$('scroll').scrollLeft=wasScroll;
  if(!wasScroll){var ti=todayIdx();if(ti>3)$('scroll').scrollLeft=(ti-3)*TL.dw}
  var nm=$('tlName');inlineEdit(nm,function(v){if(v&&v!==TL.name){snap(TL,'Renamed the plan');TL.name=v;touch(TL)}});
  $('tUndo').onclick=function(){undo()};$('tRedo').onclick=function(){redo()};$('tHist').onclick=historyBox;updUndo();
  $('tPush').onclick=function(){TL.push=!TL.push;touch(TL);this.classList.toggle('on',TL.push);this.textContent='Snap together: '+(TL.push?'on':'off')};
  $('tZoom').oninput=function(){var sc=$('scroll'),mid=(sc.scrollLeft+sc.clientWidth/2)/TL.dw;TL.dw=+this.value;drawBoard();sc.scrollLeft=mid*TL.dw-sc.clientWidth/2};
  $('tZoom').onchange=function(){touch(TL)};
  $('tLane').onclick=function(){snap(TL,'Added a lane');var l={id:uid('l'),name:'New lane',subject:'',color:COLORS[TL.lanes.length%COLORS.length]};TL.lanes.push(l);touch(TL);drawBoard();
    var el=document.querySelector('[data-lname="'+l.id+'"] .nm');if(el)startInline(el)};
  $('tDates').onclick=datesBox;$('tTpl').onclick=saveTemplate;$('tPrint').onclick=printBox;wireNext();
  var sh=$('tShare');if(sh)sh.onclick=shareBox}
function todayIdx(){var t=iso(new Date());for(var i=0;i<DAYS.length;i++)if(DAYS[i]>=t)return i;return -1}
function laneRows(laneId){var bs=TL.blocks.filter(function(b){return b.lane===laneId}).sort(function(a,b){return a.start-b.start||b.len-a.len}),rowsEnd=[],pos={};
  bs.forEach(function(b){var r=0;while(rowsEnd[r]!=null&&rowsEnd[r]>b.start)r++;rowsEnd[r]=b.start+b.len;pos[b.id]=r});return {pos:pos,n:Math.max(1,rowsEnd.length)}}
function drawBoard(){var dw=TL.dw,W2=Math.max(DAYS.length,1)*dw,lanesEl=$('lanes'),inn=$('tlin');document.documentElement.style.setProperty('--dw',dw+'px');
  var ruler='<div class="ruler" style="width:'+W2+'px">',lastM=-1,cols='',lastWk=-99;
  DAYS.forEach(function(d,i){var x=pd(d),mo=x.getMonth();if(mo!==lastM){ruler+='<div class="mo" style="left:'+(i*dw)+'px">'+MON[mo]+(mo===0||lastM<0?' '+x.getFullYear():'')+'</div>';lastM=mo}
    var wkStart=i===0||x.getDay()<pd(DAYS[i-1]).getDay()||BRK[i];
    if(wkStart){if(dw*5>=34&&i*dw-lastWk>=44){ruler+='<div class="wk" style="left:'+(i*dw)+'px">'+(dw>=14?MON[mo]+' ':'')+x.getDate()+'</div>';lastWk=i*dw}cols+='<div class="daycol '+(BRK[i]?'brk':'wkst')+'" style="left:'+(i*dw)+'px" '+(BRK[i]?'title="Break"':'')+'></div>'}
    else if(dw>=18)cols+='<div class="daycol" style="left:'+(i*dw)+'px"></div>'});
  ruler+='</div>';
  var lh='<div class="lhead">Lanes</div>',body='';
  TL.lanes.forEach(function(l){var lr=laneRows(l.id),H=Math.max(52,lr.n*44+8);
    lh+='<div class="lname" data-lname="'+l.id+'" style="height:'+H+'px;border-left:8px solid '+esc(l.color)+'"><span class="grip" title="Drag to reorder" aria-label="Drag to reorder">⋮⋮</span><span class="nm" title="Tap to rename">'+esc(l.name)+'</span><button class="x" data-dellane="'+l.id+'" aria-label="Remove lane" title="Remove lane (its activities go to Parked)">×</button></div>';
    body+='<div class="lane" data-lane="'+l.id+'" style="height:'+H+'px;width:'+W2+'px">'+cols;
    TL.blocks.filter(function(b){return b.lane===l.id}).forEach(function(b){var top=6+lr.pos[b.id]*44,c=b.color||l.color;
      body+='<div class="blk'+(EDIT===b.id?' sel':'')+'" data-b="'+b.id+'" style="left:'+(b.start*dw+1)+'px;width:'+Math.max(dw*b.len-3,26)+'px;top:'+top+'px;background:'+esc(c)+'" title="'+esc(b.title+' · '+nice(DAYS[b.start])+' · '+plural(b.len,'day'))+'">'+
        '<span class="rs rsl" aria-hidden="true"></span><span class="ttl">'+esc(b.title)+'</span>'+(dw*b.len>150?'<span class="len">'+plural(b.len,'day')+(b.minutes&&b.minutes!==TL.minutes?' · '+fmtMin(b.minutes):'')+'</span>':'')+
        (dw*b.len>80?'<button class="more" data-more="'+b.id+'" aria-label="Details">···</button>':'')+(dw*b.len>170?'<button class="x" data-park="'+b.id+'" aria-label="Park">×</button>':'')+'<span class="rs" aria-hidden="true"></span></div>'});
    body+='</div>'});
  var ti=todayIdx();if(ti>=0&&DAYS[ti]===iso(new Date()))body+='<div class="today" style="left:'+(ti*dw)+'px;top:46px"></div>';
  lanesEl.innerHTML=lh;inn.innerHTML=ruler+body;inn.style.width=W2+'px';
  if(!TL.lanes.length)inn.innerHTML+='<div class="empty" style="padding:14px">No lanes yet. Tap Add lane.</div>';
  drawTray();wireBoard()}
function drawTray(){var t=$('tray');if(!t)return;
  t.innerHTML='<h3>Add an activity <span class="meta">Search, tap to put it here, then drag it onto a lane</span></h3><div class="bar" style="margin:0 0 6px"><input type="search" id="trQ" class="grow" placeholder="Search '+(LIB?LIB.acts.length:'')+' activities by name, supply or skill"></div><div id="trRes" class="trres"></div>'+
  '<h3 style="margin-top:8px">Parked <span class="meta">'+(TL.parked.length?'Drag an activity onto a lane to use it':'Activities you park or that do not fit land here')+'</span></h3>'+
  TL.parked.map(function(b){var l=laneOf(b);return '<span class="pk" data-pk="'+b.id+'" style="background:'+esc(b.color||(l?l.color:'#fff'))+'">'+esc(b.title)+' <span class="meta">'+plural(b.len,'day')+'</span>'+
    '<button class="x" data-pdel="'+b.id+'" aria-label="Delete forever" title="Delete forever">×</button></span>'}).join('');
  var q=$('trQ');q.value=TRQ;q.oninput=function(){TRQ=this.value;trSearch()};trSearch()}
var TRQ='';
function trSearch(){var r=$('trRes');if(!r)return;var q=TRQ.trim().toLowerCase();if(!q||!LIB){r.innerHTML='';return}
  var on={};TL.blocks.concat(TL.parked).forEach(function(b){if(b.act)on[b.act]=1});
  var hits=LIB.acts.filter(function(a){return (a.name+' '+a.section+' '+a.supplies.join(' ')+' '+a.sel.join(' ')+' '+a.ef.join(' ')).toLowerCase().indexOf(q)>=0}).sort(actRank).slice(0,12);
  r.innerHTML=hits.length?hits.map(function(a){var mi=missing(a).length;return '<button data-tra="'+a.id+'">'+esc(a.name)+' <span class="meta">'+esc(a.section)+' · '+(mi?mi+' missing':'ready')+(on[a.id]?' · in plan':'')+'</span></button>'}).join(''):'<span class="meta">No match</span>';
  [].forEach.call(r.querySelectorAll('[data-tra]'),function(b){b.onclick=function(){var a=actBy(b.dataset.tra),l=TL.lanes.filter(function(x){return laneKeys(a,TL.laneBy).indexOf(x.subject)>=0})[0]||TL.lanes[0];
    snap(TL,'Added an activity');TL.parked.push(blockFor(a,l?l.id:'',TL.unit==='fit'?3:(TL.unit||3)));touch(TL);drawTray();wireBoard();toast('Added "'+a.name+'" to Parked. Drag it onto a lane.',true)}})}
function laneOf(b){return TL.lanes.filter(function(l){return l.id===b.lane})[0]}
function blockById(id){return TL.blocks.filter(function(b){return b.id===id})[0]}

function inlineEdit(el,done){el.addEventListener('click',function(){startInline(el,done)});el._done=done}
function startInline(el,done){done=done||el._done;if(el.isContentEditable)return;var old=el.textContent;el.contentEditable='true';el.focus();
  var rg=document.createRange();rg.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(rg);
  function fin(save){el.contentEditable='false';el.removeEventListener('blur',onB);el.removeEventListener('keydown',onK);var v=el.textContent.trim();if(!save||!v){el.textContent=old;return}if(done)done(v)}
  function onB(){fin(true)}function onK(e){if(e.key==='Enter'){e.preventDefault();el.blur()}else if(e.key==='Escape'){fin(false)}}
  el.addEventListener('blur',onB);el.addEventListener('keydown',onK)}

function packAfter(laneId,anchor){if(!TL.push)return;var bs=TL.blocks.filter(function(b){return b.lane===laneId&&b!==anchor&&b.start>=anchor.start}).sort(function(a,b){return a.start-b.start});
  var end=anchor.start+anchor.len;bs.forEach(function(b){if(b.start<end)b.start=end;end=Math.max(end,b.start+b.len)})}
function laneList(laneId,except){return TL.blocks.filter(function(x){return x.lane===laneId&&x!==except}).sort(function(a,b){return a.start-b.start})}
function lay(list,base){var N=DAYS.length,at=Math.max(0,base),over=false;list.forEach(function(x){x.start=at;at+=x.len;if(x.start+x.len>N){over=true;x.start=Math.max(0,N-x.len)}});return over}
/* move a whole unit: it slots in where it is dropped and the lane snaps together around it */
function moveTo(b,laneId,newStart){var oldLane=b.lane,oldStart=b.start,N=DAYS.length;newStart=Math.max(0,Math.min(newStart,Math.max(0,N-b.len)));
  if(!TL.push){b.lane=laneId;b.start=newStart;return false}
  var wasFirst=oldLane===laneId&&!laneList(laneId,b).some(function(x){return x.start<oldStart});
  var others=laneList(laneId,b),idx=0;while(idx<others.length&&others[idx].start+others[idx].len/2<=newStart)idx++;
  others.splice(idx,0,b);b.lane=laneId;
  var base=idx===0?newStart:Math.min(others[0].start,wasFirst?oldStart:1e9);
  var over=lay(others,base);
  if(oldLane!==laneId){var o=laneList(oldLane);if(o.length)lay(o,Math.min(o[0].start,oldStart))}
  return over}
/* change only the start date: the unit before it stretches or shrinks to meet it */
function setStart(b,newStart){var end=b.start+b.len,prev=laneList(b.lane,b).filter(function(x){return x.start<b.start}).pop();
  newStart=Math.max(0,Math.min(newStart,end-1));
  if(TL.push&&prev){newStart=Math.max(newStart,prev.start+1);prev.len=newStart-prev.start}
  b.start=newStart;b.len=end-newStart}
/* change only the end date: the unit after it starts right when this one ends */
function setEnd(b,newEnd){var N=DAYS.length,next=laneList(b.lane,b).filter(function(x){return x.start>=b.start+b.len||x.start>b.start}).shift(),nextEnd=next?next.start+next.len:0;
  newEnd=Math.max(b.start+1,Math.min(newEnd,N));b.len=newEnd-b.start;
  if(!TL.push||!next)return;
  if(newEnd<nextEnd){next.start=newEnd;next.len=nextEnd-newEnd}else packAfter(b.lane,b)}
function closeGap(laneId,from,len){if(!TL.push)return;TL.blocks.forEach(function(b){if(b.lane===laneId&&b.start>=from)b.start=Math.max(0,b.start-len)})}
function clampB(b){var N=DAYS.length;b.len=Math.max(1,Math.min(b.len,N||1));b.start=Math.max(0,Math.min(b.start,Math.max(0,N-b.len)))}
function park(b){snap(TL);TL.blocks=TL.blocks.filter(function(x){return x!==b});TL.parked.push(b);closeGap(b.lane,b.start+b.len,b.len);if(EDIT===b.id)closeFloat();touch(TL);drawBoard();toast('Parked "'+b.title+'"',true)}

/* drag handling */
var DRAG=null,lastTap={t:0,x:0,lane:null};
function wireBoard(){var inn=$('tlin'),lanesEl=$('lanes');
  [].forEach.call(inn.querySelectorAll('.blk'),function(el){el.addEventListener('pointerdown',function(e){blkDown(e,el)})});
  [].forEach.call(inn.querySelectorAll('[data-more]'),function(b){b.addEventListener('pointerdown',function(e){e.stopPropagation()});b.onclick=function(e){e.stopPropagation();openFloat(b.dataset.more)}});
  [].forEach.call(inn.querySelectorAll('[data-park]'),function(b){b.addEventListener('pointerdown',function(e){e.stopPropagation()});b.onclick=function(e){e.stopPropagation();park(blockById(b.dataset.park))}});
  [].forEach.call(inn.querySelectorAll('.lane'),function(ln){
    ln.addEventListener('dblclick',function(e){if(e.target.closest('.blk'))return;addAt(ln.dataset.lane,e.clientX)});
    ln.addEventListener('pointerup',function(e){if(e.pointerType!=='touch'||e.target.closest('.blk')||DRAG)return;var n=Date.now();
      if(n-lastTap.t<350&&lastTap.lane===ln.dataset.lane&&Math.abs(e.clientX-lastTap.x)<30){lastTap.t=0;addAt(ln.dataset.lane,e.clientX)}else lastTap={t:n,x:e.clientX,lane:ln.dataset.lane}})});
  [].forEach.call(lanesEl.querySelectorAll('.lname'),function(row){var id=row.dataset.lname,l=TL.lanes.filter(function(x){return x.id===id})[0];
    inlineEdit(row.querySelector('.nm'),function(v){snap(TL,'Renamed a lane');l.name=v;touch(TL)});
    row.querySelector('.grip').addEventListener('pointerdown',function(e){laneDrag(e,row,l)})});
  [].forEach.call(lanesEl.querySelectorAll('[data-dellane]'),function(b){b.onclick=function(){var id=b.dataset.dellane;snap(TL);
    TL.blocks.filter(function(x){return x.lane===id}).forEach(function(x){TL.parked.push(x)});TL.blocks=TL.blocks.filter(function(x){return x.lane!==id});
    var l=TL.lanes.filter(function(x){return x.id===id})[0];TL.lanes=TL.lanes.filter(function(x){return x.id!==id});
    if(!TL.lanes.length){}touch(TL);drawBoard();toast('Removed lane "'+l.name+'". Its activities are in Parked.',true)}});
  [].forEach.call(document.querySelectorAll('#tray .pk'),function(el){el.addEventListener('pointerdown',function(e){if(e.target.closest('[data-pdel]'))return;pkDown(e,el)})});
  [].forEach.call(document.querySelectorAll('#tray [data-pdel]'),function(b){b.onclick=function(){var id=b.dataset.pdel,x=TL.parked.filter(function(p){return p.id===id})[0];snap(TL);
    TL.parked=TL.parked.filter(function(p){return p.id!==id});touch(TL);drawTray();wireBoard();toast('Deleted "'+x.title+'"',true)}})}
function dayAt(laneEl,clientX,offDays){var r=laneEl.getBoundingClientRect();return Math.round((clientX-r.left)/TL.dw-(offDays||0))}
function addAt(laneId,clientX){var ln=document.querySelector('.lane[data-lane="'+laneId+'"]');snap(TL,'Added an activity');var len=TL.unit==='fit'?5:TL.unit;
  var b={id:uid('b'),lane:laneId,title:'New activity',start:Math.floor((clientX-ln.getBoundingClientRect().left)/TL.dw),len:len,standards:[],notes:'',color:''};clampB(b);
  TL.blocks.push(b);packAfter(laneId,b);touch(TL);drawBoard();var t=document.querySelector('.blk[data-b="'+b.id+'"] .ttl');if(t)startInline(t,function(v){b.title=v;touch(TL);drawBoard()})}
function autoScroll(x){var sc=$('scroll'),r=sc.getBoundingClientRect();if(x>r.right-40)sc.scrollLeft+=14;else if(x<r.left+40)sc.scrollLeft-=14}
function blkDown(e,el){if(e.button>0)return;if(e.target.closest('.more,.x,[contenteditable=true]'))return;
  var b=blockById(el.dataset.b),rect=el.getBoundingClientRect();
  DRAG={el:el,b:b,sx:e.clientX,sy:e.clientY,moved:false,resize:e.target.classList.contains('rs'),left:e.target.classList.contains('rsl'),startL:el.offsetLeft,off:(e.clientX-rect.left)/TL.dw,onTtl:!!e.target.closest('.ttl'),startW:rect.width};
  e.preventDefault();window.addEventListener('pointermove',blkMove);window.addEventListener('pointerup',blkUp);window.addEventListener('pointercancel',blkUp)}
function blkMove(e){var D=DRAG;if(!D)return;var dx=e.clientX-D.sx,dy=e.clientY-D.sy;
  if(!D.moved&&Math.abs(dx)+Math.abs(dy)<6)return;if(!D.moved){D.moved=true;D.el.classList.add('drag');D.el.style.pointerEvents='none'}
  autoScroll(e.clientX);
  if(D.left){var w=Math.max(TL.dw-3,D.startW-dx);D.el.style.left=(D.startL+D.startW-w)+'px';D.el.style.width=w+'px';return}
  if(D.resize){D.el.style.width=Math.max(TL.dw-3,D.startW+dx)+'px';return}
  D.el.style.transform='translate('+dx+'px,'+dy+'px)';
  var over=document.elementFromPoint(e.clientX,e.clientY);hl(over&&(over.closest('.lane')||over.closest('#tray')))}
var HL=null;function hl(el){if(HL&&HL!==el)HL.classList.remove('over');HL=el;if(el)el.classList.add('over')}
function blkUp(e){var D=DRAG;DRAG=null;window.removeEventListener('pointermove',blkMove);window.removeEventListener('pointerup',blkUp);window.removeEventListener('pointercancel',blkUp);hl(null);if(!D)return;
  var b=D.b;
  if(!D.moved){if(D.onTtl){var t=D.el.querySelector('.ttl');startInline(t,function(v){snap(TL,'Renamed an activity');b.title=v;touch(TL);drawBoard();refreshFloat()})}else openFloat(b.id);return}
  D.el.style.pointerEvents='';
  if(D.left){snap(TL);setStart(b,b.start+Math.round((e.clientX-D.sx)/TL.dw));touch(TL);drawBoard();refreshFloat();toast(b.title+' now starts '+nice(DAYS[b.start]),true);return}
  if(D.resize){snap(TL);setEnd(b,b.start+Math.max(1,Math.round((D.startW+(e.clientX-D.sx))/TL.dw)));touch(TL);drawBoard();refreshFloat();toast(b.title+' now ends '+nice(DAYS[b.start+b.len-1]),true);return}
  var over=document.elementFromPoint(e.clientX,e.clientY),tray=over&&over.closest('#tray'),ln=over&&over.closest('.lane');
  if(tray){park(b);return}
  if(!ln){drawBoard();return}
  snap(TL);var over=moveTo(b,ln.dataset.lane,dayAt(ln,e.clientX,D.off));touch(TL);drawBoard();refreshFloat();
  toast(over?'Moved. The lane now runs past the last day, so the last activities overlap at the end.':'Moved to '+nice(DAYS[b.start]),true)}
function pkDown(e,el){if(e.button>0)return;var b=TL.parked.filter(function(p){return p.id===el.dataset.pk})[0],sx=e.clientX,sy=e.clientY,g=null;e.preventDefault();
  function mv(ev){if(!g&&Math.abs(ev.clientX-sx)+Math.abs(ev.clientY-sy)<6)return;
    if(!g){g=document.createElement('div');g.className='ghost';g.textContent=b.title;g.style.background=el.style.background;document.body.appendChild(g)}
    g.style.left=(ev.clientX+8)+'px';g.style.top=(ev.clientY+8)+'px';autoScroll(ev.clientX);var o=document.elementFromPoint(ev.clientX,ev.clientY);hl(o&&o.closest('.lane'))}
  function up(ev){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);hl(null);if(!g)return;g.remove();
    var o=document.elementFromPoint(ev.clientX,ev.clientY),ln=o&&o.closest('.lane');if(!ln)return;snap(TL);
    TL.parked=TL.parked.filter(function(p){return p!==b});b.lane=ln.dataset.lane;b.start=dayAt(ln,ev.clientX,0);clampB(b);TL.blocks.push(b);packAfter(b.lane,b);touch(TL);drawBoard();toast('Put "'+b.title+'" back on '+nice(DAYS[b.start]),true)}
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)}
function laneDrag(e,row,l){e.preventDefault();row._to=null;var rows=[].slice.call(document.querySelectorAll('.lname'));
  function mv(ev){var i=rows.findIndex(function(r){var rc=r.getBoundingClientRect();return ev.clientY<rc.top+rc.height/2});rows.forEach(function(r){r.style.borderTop=''});
    var tgt=i<0?null:rows[i];if(tgt)tgt.style.borderTop='4px solid var(--coral)';else rows[rows.length-1].style.borderBottom='4px solid var(--coral)';row._to=i<0?rows.length:i}
  function up(){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);if(row._to==null)return;var from=TL.lanes.indexOf(l),to=row._to;if(to>from)to--;
    if(to!==from){snap(TL,'Reordered lanes');TL.lanes.splice(from,1);TL.lanes.splice(to,0,l);touch(TL)}drawBoard()}
  window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)}

/* ---------------- floating edit box ---------------- */
var EDIT=null,FPOS=null;
function closeFloat(){var f=$('float');if(f)f.remove();EDF=null;var was=EDIT;EDIT=null;if(was&&TL&&VIEW.v==='tl'){var el=document.querySelector('.blk.sel');if(el)el.classList.remove('sel')}}
function refreshFloat(){if(EDIT)openFloat(EDIT,true)}
function openFloat(id,keep){var b=blockById(id);if(!b)return closeFloat();var prevSmall=$('float')&&$('float').classList.contains('small');var f0=$('float');if(f0)f0.remove();EDIT=id;
  [].forEach.call(document.querySelectorAll('.blk'),function(x){x.classList.toggle('sel',x.dataset.b===id)});
  var l=laneOf(b),f=document.createElement('div');f.className='float'+(keep&&prevSmall?' small':'');f.id='float';
  var mins=b.minutes||TL.minutes,total=b.len*mins;
  f.innerHTML='<div class="fh"><b>'+esc(b.title)+'</b><button data-sm>'+(keep&&prevSmall?'Grow':'Shrink')+'</button><button data-cl aria-label="Close">×</button></div><div class="fb">'+
   (function(){var a=actBy(b.act);return a?'<div class="apanel" id="fAct">'+actDetails(a)+'<div class="bar" style="margin-top:8px">'+recipeLink(a)+'</div></div>':(b.act?'<p class="meta">Loading activity details…</p>':'<p class="meta">Your own activity. Pick one from the list below to link it to the planner, or just name it.</p>')})()+'<label>Name</label><input id="fT" style="width:100%" value="'+esc(b.title)+'">'+'<input id="fSw" style="width:100%;margin-top:6px" placeholder="'+(b.act?'Swap for another activity: type to search':'Link a planner activity: type to search')+'"><div class="stdlist" id="fSwR" hidden></div>'+
   '<div class="row2"><div><label>Lane</label><select id="fL">'+TL.lanes.map(function(x){return '<option value="'+x.id+'"'+(x.id===b.lane?' selected':'')+'>'+esc(x.name)+'</option>'}).join('')+'</select></div>'+
   '<div><label>Minutes per session</label><input type="number" id="fMin" min="5" max="600" step="5" value="'+(b.minutes||'')+'" placeholder="'+TL.minutes+'" style="width:100%"></div></div>'+
   '<div class="row2"><div><label>Starts</label><input type="date" id="fS" value="'+(DAYS[b.start]||'')+'" min="'+TL.start+'" max="'+TL.end+'"></div>'+
   '<div><label>Ends</label><input type="date" id="fE" value="'+(DAYS[Math.min(DAYS.length-1,b.start+b.len-1)]||'')+'" min="'+TL.start+'" max="'+TL.end+'"></div></div>'+
   '<div class="row2"><div><label>Days</label><div class="bar" style="margin:0"><button id="fM">−</button><b id="fN">'+b.len+'</b><button id="fP">+</button></div></div>'+
   '<div><label>Time</label><div class="meta" style="padding-top:8px">'+esc(nice(DAYS[b.start])+' to '+nice(DAYS[Math.min(DAYS.length-1,b.start+b.len-1)]))+'</div></div></div>'+
   '<p class="meta" style="margin:6px 0 0">'+plural(b.len,'session')+' × '+fmtMin(mins)+' = <b>'+fmtMin(total)+'</b>'+(b.minutes?'':' (plan default; type minutes above to change just this activity)')+'</p>'+
   '<label>Color</label><div class="sw">'+['',].concat(COLORS).map(function(c){return '<button data-c="'+c+'" class="'+((b.color||'')===c?'on':'')+'" style="background:'+(c||(l?l.color:'#fff'))+'" title="'+(c?'Color':'Lane color')+'" aria-label="'+(c?'Color '+c:'Lane color')+'">'+(c?'':'L')+'</button>'}).join('')+'</div>'+
   '<label>Ohio SEL standards <span class="meta">('+b.standards.length+')</span></label><div id="fStd">'+b.standards.map(function(k){var r=findStd(k);return '<span class="'+chipCls(k)+'" title="'+esc(r?(r[4]||r[2]+' grade '+r[3]):'')+'">'+esc(chipTxt(k))+'<button data-rm="'+esc(k)+'" aria-label="Remove '+esc(k)+'">×</button></span>'}).join('')+(b.standards.length?'':'<span class="meta">None yet</span>')+'</div>'+
   '<input id="fQ" style="width:100%;margin-top:6px" placeholder="Add an SEL standard: type a code or topic (A2, Self-Management)"><div class="stdlist" id="fRes" hidden></div>'+
   '<label>Notes</label><textarea id="fNo" placeholder="Prep, who is leading, changes for this group">'+esc(b.notes||'')+'</textarea>'+
   '<div class="bar" style="margin-top:10px"><button class="alt" id="fLP">Send to Lesson Planner</button><button id="fSp">Split into days</button><button id="fDu">Duplicate</button><button id="fPk">Park</button><button class="link" id="fDe">Delete</button></div></div>';
  document.body.appendChild(f);
  var p=FPOS||{x:Math.max(8,innerWidth-f.offsetWidth-16),y:Math.max(130,innerHeight-f.offsetHeight-16)};f.style.left=Math.min(p.x,innerWidth-60)+'px';f.style.top=Math.min(Math.max(8,p.y),innerHeight-50)+'px';
  var fh=f.querySelector('.fh');fh.addEventListener('pointerdown',function(e){if(e.target.closest('button'))return;e.preventDefault();var sx=e.clientX-f.offsetLeft,sy=e.clientY-f.offsetTop;
    function mv(ev){f.style.left=(ev.clientX-sx)+'px';f.style.top=Math.max(0,ev.clientY-sy)+'px'}function up(){window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);FPOS={x:f.offsetLeft,y:f.offsetTop}}
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
  f.querySelector('[data-sm]').onclick=function(){f.classList.toggle('small');this.textContent=f.classList.contains('small')?'Grow':'Shrink'};
  f.querySelector('[data-cl]').onclick=closeFloat;
  var once=false;function pre(){if(!once){snap(TL,'Renamed an activity');once=true}}
  $('fT').oninput=function(){pre();b.title=this.value||'Untitled';f.querySelector('.fh b').textContent=b.title;touch(TL);var t=document.querySelector('.blk[data-b="'+b.id+'"] .ttl');if(t)t.textContent=b.title};
  $('fL').onchange=function(){snap(TL,'Moved an activity to another lane');moveTo(b,this.value,b.start);touch(TL);drawBoard();openFloat(b.id,true)};
  function dayIdx(v){var i=DAYS.findIndex(function(d){return d>=v});return i<0?DAYS.length-1:i}
  $('fS').onchange=function(){if(!this.value)return;snap(TL,'Changed a start date');setStart(b,dayIdx(this.value));touch(TL);drawBoard();openFloat(b.id,true)};
  $('fE').onchange=function(){if(!this.value)return;var v=this.value,i=-1;DAYS.forEach(function(d,j){if(d<=v)i=j});snap(TL,'Changed an end date');setEnd(b,Math.max(b.start,i)+1);touch(TL);drawBoard();openFloat(b.id,true)};
  $('fMin').onchange=function(){snap(TL,'Changed lesson minutes');var v=Math.round(+this.value);b.minutes=v>=5?Math.min(600,v):0;if(!b.minutes)delete b.minutes;touch(TL);drawBoard();openFloat(b.id,true)};
  function setLen(n){snap(TL,'Changed how long an activity runs');setEnd(b,b.start+Math.max(1,n));touch(TL);drawBoard();openFloat(b.id,true)}
  $('fM').onclick=function(){setLen(b.len-1)};$('fP').onclick=function(){setLen(b.len+1)};
  [].forEach.call(f.querySelectorAll('[data-c]'),function(x){x.onclick=function(){snap(TL,'Changed a color');b.color=x.dataset.c;touch(TL);drawBoard();openFloat(b.id,true)}});
  [].forEach.call(f.querySelectorAll('[data-rm]'),function(x){x.onclick=function(){snap(TL,'Removed a standard');b.standards=b.standards.filter(function(k){return k!==x.dataset.rm});touch(TL);openFloat(b.id,true)}});
  $('fQ').oninput=function(){var q=this.value.trim().toLowerCase(),res=$('fRes');if(q.length<1){res.hidden=true;return}
    var all=STD?STD.rows.filter(function(r){return (TL.sets.indexOf(TYPEKEY[r[1]])>=0)&&inSpan(r,TL.span)}):[];
    var hits=all.filter(function(r){var k=stdKey(r);return b.standards.indexOf(k)<0&&(r[0].toLowerCase().indexOf(q)>=0||domName(r).toLowerCase().indexOf(q)>=0||(r[4]||'').toLowerCase().indexOf(q)>=0||r[2].toLowerCase().indexOf(q)>=0)}).slice(0,60);
    res.hidden=false;res.innerHTML=hits.length?hits.map(function(r){return '<button data-add="'+esc(stdKey(r))+'"><span class="'+chipCls(stdKey(r))+'">'+esc(chipTxt(stdKey(r)))+'</span> '+esc(domName(r)+' · '+r[2]+(r[3]!=='PK'?' · grade '+r[3]:''))+'</button>'}).join(''):'<div class="meta" style="padding:4px">No matching SEL standard.</div>';
    [].forEach.call(res.querySelectorAll('[data-add]'),function(x){x.onclick=function(){snap(TL,'Added a standard');b.standards.push(x.dataset.add);touch(TL);openFloat(b.id,true);var q2=$('fQ');q2.value=q;q2.focus();q2.oninput()}})};
  var nt=false;$('fNo').oninput=function(){if(!nt){snap(TL,'Edited notes');nt=true}b.notes=this.value;touch(TL)};
  var fa=$('fAct');if(fa){var a0=actBy(b.act);var reA=function(){fa.innerHTML=actDetails(a0)+'<div class="bar" style="margin-top:8px">'+recipeLink(a0)+'</div>';wireSup(fa,reA)};wireSup(fa,reA)}
  else if(b.act&&!LIB)loadLib().then(function(){if(EDIT===b.id)openFloat(b.id,true)});
  $('fSw').oninput=function(){var q=this.value.trim().toLowerCase(),res=$('fSwR');if(!q||!LIB){res.hidden=true;return}
    var hits=LIB.acts.filter(function(a){return a.id!==b.act&&(a.name+' '+a.section+' '+a.sel.join(' ')+' '+a.ef.join(' ')+' '+a.supplies.join(' ')).toLowerCase().indexOf(q)>=0}).sort(actRank).slice(0,30);
    res.hidden=false;res.innerHTML=hits.length?hits.map(function(a){var mi=missing(a).length;return '<button data-sw="'+a.id+'"><b>'+esc(a.name)+'</b> '+esc(a.section+' · ages '+a.ages+' · '+(mi?mi+' missing':'ready'))+'</button>'}).join(''):'<div class="meta" style="padding:4px">No match.</div>';
    [].forEach.call(res.querySelectorAll('[data-sw]'),function(x){x.onclick=function(){var a=actBy(x.dataset.sw);snap(TL,b.act?'Swapped an activity':'Linked an activity');b.act=a.id;b.title=a.name;b.standards=a.codes.map(function(c){return 'S:'+c});touch(TL);drawBoard();openFloat(b.id,true)}})};
  $('fLP').onclick=function(){sendToPlanner(b)};
  $('fSp').onclick=function(){if(b.len<2)return toast('It is already one day long');snap(TL);var n=b.len,i=TL.blocks.indexOf(b),out=[];
    for(var d=0;d<n;d++)out.push({id:uid('b'),lane:b.lane,title:b.title+' · Day '+(d+1),start:b.start+d,len:1,standards:b.standards.filter(function(_,j){return j%n===d}),notes:d===0?b.notes:'',color:b.color});
    TL.blocks.splice(i,1);Array.prototype.push.apply(TL.blocks,out);closeFloat();touch(TL);drawBoard();toast('Split into '+n+' daily lessons',true)};
  $('fDu').onclick=function(){snap(TL);var c=clone(b);c.id=uid('b');c.title=b.title+' (copy)';c.start=b.start+b.len;clampB(c);TL.blocks.push(c);packAfter(c.lane,c);touch(TL);drawBoard();openFloat(c.id,true);toast('Duplicated',true)};
  $('fPk').onclick=function(){park(b)};
  $('fDe').onclick=function(){snap(TL);TL.blocks=TL.blocks.filter(function(x){return x!==b});closeGap(b.lane,b.start+b.len,b.len);closeFloat();touch(TL);drawBoard();toast('Deleted "'+b.title+'"',true)}}

function hubEnc(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function sendToPlanner(b){var a0=actBy(b.act);if(a0){var ln=laneOf(b);return sendAct({name:b.title,instructions:(a0.instructions+(b.notes?'\n\n'+b.notes:'')),supplies:a0.supplies,codes:b.standards.filter(function(k){return k[0]==='S'}).map(function(k){return k.slice(2)}),lessons:a0.lessons},TL.laneBy==='section'?'':'Social-Emotional Learning',b)}var l=laneOf(b),pick=function(t){return b.standards.filter(function(k){return k[0]===t}).map(function(k){return k.slice(2)}).join('; ')};
  var subj=l&&l.subject?l.subject:(l?l.name:'');
  var plan={Title:b.title,Subject:subj,'Grade Band':bandOf(TL.span),Date:DAYS[b.start]||'','Ohio Standards':pick('O')||pick('P'),'Extended Standards':pick('E'),'SEL Standards':pick('S'),Objective:b.notes||''};
  var url=plannerUrl().split('#')[0]+'#hubplan='+hubEnc({v:1,from:location.href.split('#')[0],plans:[{plan:plan,links:[]}]});
  window.open(url,'_blank','noopener');toast('Opened your Lesson Planner in a new tab')}

/* ---------------- next steps ---------------- */
function nextSteps(){var shared=api()&&!TL.shared;
  var steps=[['plan','Plan the lessons','Tap the dots on an activity, then Send to Lesson Planner. It opens your planner with the name, date, supplies, steps, SEL standards and linked lessons filled in.','Open Lesson Planner'],['recipe','Make visual recipes','Turn an activity into a picture recipe with step cards in Activity Recipes.','Open Activity Recipes'],
    ['tpl','Reuse it next year','Save this plan as a template. Next year, start a new plan from it and pick the new dates.','Save as template'],
    ['share','Plan with your team',api()?'Share a copy to a room so your team can open it, change it and copy it.':'Shared rooms turn on once the planner sheet is connected (Settings).',shared?'Share to a room':'Shared rooms'],
    ['print','Print or post it','Print the whole year on one page, or in 4 rows for bigger text.','Print']];
  return '<div class="sec" style="margin-top:16px"><h2>Where to go from here</h2><div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">'+steps.map(function(x,i){
    return '<div class="card"><div class="step"><div class="n">'+(i+1)+'</div><div class="b"><h3>'+esc(x[1])+'</h3><p class="meta" style="margin:4px 0 10px">'+esc(x[2])+'</p><button class="alt" data-next="'+x[0]+'">'+esc(x[3])+'</button></div></div></div>'}).join('')+'</div></div>'}
function wireNext(){[].forEach.call(document.querySelectorAll('[data-next]'),function(b){b.onclick=function(){var k=b.dataset.next;
  if(k==='plan')window.open(plannerUrl(),'_blank','noopener');else if(k==='recipe')window.open(RECIPES,'_blank','noopener');else if(k==='tpl')saveTemplate();else if(k==='print')printBox();
  else if(k==='share'){if(api()&&!TL.shared)shareBox();else go('shared')}}})}

/* ---------------- print: fit the whole timeline to the page ---------------- */
var PAGE_W=980,PAGE_H=670,LANE_W=118;
function printBox(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Print</h2><button data-x>Cancel</button></div>'+
  '<p class="meta">Prints sideways (landscape) and shrinks to fit the page, so the whole plan shows.</p>'+
  '<div class="picks" style="grid-template-columns:1fr 1fr"><button class="pick on" data-pm="one"><b>Whole year in one row</b><small>Best for a quick look</small></button><button class="pick" data-pm="rows"><b>Split into 4 rows</b><small>Bigger, easier-to-read names</small></button></div>'+
  '<div class="checks" style="margin-top:10px"><label><input type="checkbox" id="pList" checked> Add a list of activities with dates and supplies (next page)</label></div>'+
  '<div class="bar" style="margin-top:12px"><button class="pri" id="pGo">Print</button></div>');
  var mode='one';[].forEach.call(o.querySelectorAll('[data-pm]'),function(b){b.onclick=function(){mode=b.dataset.pm;[].forEach.call(o.querySelectorAll('[data-pm]'),function(x){x.classList.toggle('on',x===b)})}});
  $('pGo').onclick=function(){var list=$('pList').checked;o.remove();buildPrint(mode,list);setTimeout(function(){window.print()},60)}}
function buildPrint(mode,list){var old=$('printArea');if(old)old.remove();if(!TL)return;
  var N=DAYS.length||1,segs=[];
  if(mode==='rows'){var per=Math.ceil(N/4);for(var a=0;a<N;a+=per)segs.push([a,Math.min(N,a+per)])}else segs.push([0,N]);
  var h='<div class="pa-head"><b>'+esc(TL.name)+'</b><span>'+esc(planMeta(TL)+' · '+nice(TL.start)+' to '+nice(TL.end)+' · '+plural(N,'day'))+'</span></div><div class="pa-fit">';
  segs.forEach(function(sg){h+=printSeg(sg[0],sg[1])});h+='</div>';
  if(TL.parked.length)h+='<div class="pa-park"><b>Parked:</b> '+TL.parked.map(function(b){return esc(b.title)}).join(' · ')+'</div>';
  if(list){h+='<div class="pa-list"><h3>'+esc(TL.name)+': activities</h3>';
    TL.lanes.forEach(function(l){var bs=TL.blocks.filter(function(b){return b.lane===l.id}).sort(function(a,b){return a.start-b.start});if(!bs.length)return;
      h+='<h4>'+esc(l.name)+'</h4><table><tr><th>Activity</th><th>Dates</th><th>Days</th><th>Supplies and SEL</th></tr>'+bs.map(function(b){
        return '<tr><td>'+esc(b.title)+(b.notes?'<div class="pa-note">'+esc(b.notes)+'</div>':'')+'</td><td>'+esc(nice(DAYS[b.start])+' to '+nice(DAYS[Math.min(N-1,b.start+b.len-1)]))+'</td><td>'+b.len+' ('+fmtMin(b.len*(b.minutes||TL.minutes))+')</td><td>'+esc(((actBy(b.act)||{}).supplies||[]).join(', '))+(b.standards.length?'<div class="pa-note">'+esc(b.standards.map(chipTxt).join(', '))+'</div>':'')+'</td></tr>'}).join('')+'</table>'});
    h+='</div>'}
  var d=document.createElement('div');d.id='printArea';d.innerHTML=h;document.body.appendChild(d);
  d.classList.add('measure');var fit=d.querySelector('.pa-fit'),fh=fit.offsetHeight,hh=fh+d.querySelector('.pa-head').offsetHeight+(d.querySelector('.pa-park')||{offsetHeight:0}).offsetHeight;d.classList.remove('measure');
  if(hh>PAGE_H){var z=Math.max(0.3,(PAGE_H-40)/fh);fit.innerHTML=segs.map(function(sg){return printSeg(sg[0],sg[1],PAGE_W/z)}).join('');fit.style.width=(PAGE_W/z)+'px';fit.style.zoom=z}}
function printSeg(s,e,W){var len=e-s,dw=((W||PAGE_W)-LANE_W)/len,h='<div class="pa-seg"><div class="pa-row pa-ruler"><div class="pa-ln"></div><div class="pa-tr">',lastM=-1,lastX=-99;
  for(var i=s;i<e;i++){var x=pd(DAYS[i]),mo=x.getMonth(),px=(i-s)*dw;
    if(mo!==lastM){h+='<span class="pa-mo" style="left:'+px+'px">'+MON[mo]+(mo===0||lastM<0?' '+x.getFullYear():'')+'</span>';lastM=mo}
    if((i===s||x.getDay()<pd(DAYS[i-1]).getDay()||BRK[i])){if(px-lastX>=26){h+='<span class="pa-wk" style="left:'+px+'px">'+x.getDate()+'</span>';lastX=px}h+='<i class="pa-tick'+(BRK[i]?' brk':'')+'" style="left:'+px+'px"></i>'}}
  h+='</div></div>';
  TL.lanes.forEach(function(l){var bs=TL.blocks.filter(function(b){return b.lane===l.id&&b.start<e&&b.start+b.len>s}).sort(function(a,b){return a.start-b.start}),ends=[],pos={};
    bs.forEach(function(b){var r=0,st=Math.max(b.start,s);while(ends[r]!=null&&ends[r]>st)r++;ends[r]=Math.min(e,b.start+b.len);pos[b.id]=r});
    var rows=Math.max(1,ends.length);h+='<div class="pa-row" style="height:'+(rows*30+6)+'px"><div class="pa-ln" style="border-left:6px solid '+esc(l.color)+'">'+esc(l.name)+'</div><div class="pa-tr">';
    bs.forEach(function(b){var st=Math.max(b.start,s),en=Math.min(e,b.start+b.len);
      h+='<div class="pa-b" style="left:'+((st-s)*dw)+'px;width:'+Math.max(4,(en-st)*dw-2)+'px;top:'+(3+pos[b.id]*30)+'px;background:'+esc(b.color||l.color)+'">'+(b.start<s?'… ':'')+esc(b.title)+(b.start+b.len>e?' …':'')+'</div>'});
    h+='</div></div>'});
  return h+'</div>'}
window.addEventListener('beforeprint',function(){if(VIEW.v==='tl'&&!$('printArea'))buildPrint('one',false)});
window.addEventListener('afterprint',function(){var d=$('printArea');if(d)d.remove()});

/* ---------------- dialogs ---------------- */
function overlay(html){var o=document.createElement('div');o.className='overlay';o.innerHTML='<div class="sec">'+html+'</div>';document.body.appendChild(o);
  o.addEventListener('pointerdown',function(e){if(e.target===o)o.remove()});var x=o.querySelector('[data-x]');if(x)x.onclick=function(){o.remove()};return o}
function datesBox(){var t=TL,o=overlay('<div class="bar" style="justify-content:space-between"><h2>Dates and days off</h2><button data-x>Done</button></div>'+
  '<p class="meta">Activities are placed by program day, so they slide to fit when you add or remove a day off.</p>'+
  '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label>First day</label><input type="date" id="xS" value="'+t.start+'"></div><div><label>Last day</label><input type="date" id="xE" value="'+t.end+'"></div></div>'+
  '<label>Activity days</label><div class="checks">'+[1,2,3,4,5,6].map(function(d){return '<label><input type="checkbox" data-xd="'+d+'"'+(t.days.indexOf(d)>=0?' checked':'')+'> '+DOW[d]+'</label>'}).join('')+'</div>'+
  '<label>Minutes per session</label><input type="number" id="xM" min="5" max="600" step="5" value="'+t.minutes+'" style="width:100px"> <span class="meta" id="xMt">'+fmtMin(t.minutes)+'</span>'+
  '<label>No-school days</label><div id="xOff"></div>'+
  '<div class="bar" style="margin-top:6px"><input id="xLab" placeholder="Name (Snow day, PD day)" style="flex:1;min-width:140px"><input type="date" id="xF"><input type="date" id="xT"><button id="xAdd">Add</button></div>');
  function offList(){$('xOff').innerHTML=t.off.map(function(b,i){return '<div class="checks" style="justify-content:space-between"><label><input type="checkbox" data-xo="'+i+'"'+(b.on!==false?' checked':'')+'> '+esc(b.label)+' <span class="meta">'+esc(b.from===b.to?nice(b.from):nice(b.from)+' to '+nice(b.to))+'</span></label><button class="link" data-xr="'+i+'">Remove</button></div>'}).join('')||'<p class="meta">None</p>';
    [].forEach.call(o.querySelectorAll('[data-xo]'),function(c){c.onchange=function(){snap(t,'Changed dates or days off');t.off[+c.dataset.xo].on=c.checked;ch()}});
    [].forEach.call(o.querySelectorAll('[data-xr]'),function(c){c.onclick=function(){snap(t,'Changed dates or days off');t.off.splice(+c.dataset.xr,1);ch();offList()}})}
  function ch(){touch(t);drawTimeline()}
  offList();
  $('xS').onchange=function(){snap(t,'Changed dates or days off');t.start=this.value;ch()};$('xE').onchange=function(){snap(t,'Changed dates or days off');t.end=this.value;ch()};
  [].forEach.call(o.querySelectorAll('[data-xd]'),function(c){c.onchange=function(){snap(t,'Changed dates or days off');var d=+c.dataset.xd;t.days=t.days.filter(function(x){return x!==d});if(c.checked)t.days.push(d);t.days.sort();ch()}});
  $('xM').oninput=function(){t.minutes=Math.max(5,+this.value||45);$('xMt').textContent=fmtMin(t.minutes);touch(t)};$('xM').onchange=ch;
  $('xAdd').onclick=function(){var f=$('xF').value,to=$('xT').value||f;if(!f)return toast('Pick a date first');snap(t,'Changed dates or days off');t.off.push({label:$('xLab').value||'No school',from:f,to:to,on:true,mine:true});ch();offList()}}
function saveTemplate(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Save as template</h2><button data-x>Cancel</button></div>'+
  '<p class="meta">Keeps the lanes, activities, lengths and order, without dates. Use it again next year or for another class with the same span.</p>'+
  '<label>Template name</label><input id="tpN" style="width:100%" value="'+esc(TL.name+' template')+'"><div class="bar" style="margin-top:12px"><button class="pri" id="tpGo">Save template</button></div>');
  $('tpGo').onclick=function(){var t={id:uid('p'),name:$('tpN').value||TL.name,room:TL.room,span:TL.span,sets:TL.sets,unit:TL.unit,minutes:TL.minutes,lanes:clone(TL.lanes),blocks:clone(TL.blocks),parked:clone(TL.parked)};
    DB.templates.push(t);savePrefs();o.remove();toast('Template saved. Find it on My plans.')}}
function shareBox(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Share to a room</h2><button data-x>Cancel</button></div>'+
  (DB.rooms.length?'<p class="meta">Puts a copy in the room. Everyone in the room can open it, change it and make their own copy. Your own plan stays as it is.</p>'+DB.rooms.map(function(r){return '<button class="pick" data-sr="'+esc(r.join)+'" style="margin-bottom:8px"><b>'+esc(r.name)+'</b><small>Room code '+esc(r.join)+'</small></button>'}).join('')
   :'<p>You are not in a room yet. Make one or join one in Shared rooms.</p><button class="pri" data-go="shared">Go to Shared rooms</button>'));
  wireGo(o);[].forEach.call(o.querySelectorAll('[data-go]'),function(b){b.addEventListener('click',function(){o.remove()})});
  [].forEach.call(o.querySelectorAll('[data-sr]'),function(b){b.onclick=function(){var c=clone(TL);c.id=uid('t');c.shared=b.dataset.sr;c.updated=new Date().toISOString();
    remote('roomSave',[c.shared,DB.me.code,DB.me.name||'',c]).then(function(){o.remove();toast('Shared to the room')},function(e){toast('Could not share: '+e.message)})}})}

/* ---------------- shared rooms ---------------- */
function needName(){return !DB.me.name}
function drawShared(){var m=$('main');
  if(!api()){m.innerHTML='<div class="sec"><h2>Shared rooms</h2><p>Shared rooms let a team (a grade-level team, a department, all the intervention specialists in a building) keep activity plans and templates in one place, open each other\'s timelines and work on them together.</p>'+
    '<p class="meta">Rooms need the planner sheet connected. Whoever runs this copy of the site sets it up once (about 5 minutes): make a Google Sheet, paste <a href="https://github.com/cap136/ActivityPlanner/blob/main/connect/planner-connect.gs" target="_blank" rel="noopener">connect/timeline-connect.gs</a> into Apps Script, deploy it as a web app, and put the link in <b>config.js</b> (or in Settings on this page). Until then, timelines save in this browser.</p><button class="alt" id="goSet">Open Settings</button></div>';
    $('goSet').onclick=settingsBox;return}
  var h='<div class="sec"><h2>Shared rooms</h2><p class="meta">Everyone with a room\'s code can open its plans, change them and copy them. Plans here have no student information. Keep names and birthdays out of them.</p>'+
    '<label>Your name (shown to your room)</label><input id="myName" value="'+esc(DB.me.name||'')+'" placeholder="Ms. Phillips">'+
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:10px"><div><label>Make a room</label><div class="bar" style="margin:0"><input id="rNew" placeholder="Room name (3rd grade team)" class="grow"><button class="pri" id="rMake">Make</button></div></div>'+
    '<div><label>Join with a code</label><div class="bar" style="margin:0"><input id="rCode" placeholder="Room code" class="grow" style="text-transform:uppercase"><button class="alt" id="rJoin">Join</button></div></div></div><p class="meta" id="rMsg"></p></div>';
  h+='<div class="grid">'+DB.rooms.map(function(r){return '<div class="card"><h3>'+esc(r.name)+'</h3><div class="meta">Room code <b>'+esc(r.join)+'</b></div><div class="bar" style="margin:10px 0 0"><button class="pri" data-room="'+esc(r.join)+'">Open</button><button class="link" data-leave="'+esc(r.join)+'">Leave</button></div></div>'}).join('')+'</div>';
  m.innerHTML=h;
  $('myName').onchange=function(){DB.me.name=this.value.trim();savePrefs()};
  $('rMake').onclick=function(){var n=$('rNew').value.trim();if(!n)return;if(needName())return $('rMsg').textContent='Add your name first.';$('rMsg').textContent='Making…';
    remote('createRoom',[n,DB.me.code,DB.me.name]).then(function(r){mergeRooms([r]);savePrefs();go('room',{room:r.join})},function(e){$('rMsg').textContent='Could not make it: '+e.message})};
  $('rJoin').onclick=function(){var c=$('rCode').value.trim().toUpperCase();if(!c)return;if(needName())return $('rMsg').textContent='Add your name first.';$('rMsg').textContent='Joining…';
    remote('joinRoom',[c,DB.me.code,DB.me.name]).then(function(r){mergeRooms([r]);savePrefs();go('room',{room:r.join})},function(e){$('rMsg').textContent='Could not join: '+e.message})};
  [].forEach.call(m.querySelectorAll('[data-room]'),function(b){b.onclick=function(){go('room',{room:b.dataset.room})}});
  [].forEach.call(m.querySelectorAll('[data-leave]'),function(b){b.onclick=function(){DB.rooms=DB.rooms.filter(function(r){return r.join!==b.dataset.leave});savePrefs();drawShared();toast('Left the room. Join again any time with its code.')}})}
function drawRoom(){var m=$('main'),j=VIEW.room,r=DB.rooms.filter(function(x){return x.join===j})[0]||{name:j,join:j};
  m.innerHTML='<div class="bar"><h2 class="grow" style="font-size:24px">'+esc(r.name)+' <span class="meta">code '+esc(j)+'</span></h2><button data-go="shared">All rooms</button></div><p class="meta">Loading…</p>';wireGo(m);
  remote('roomGet',[j,DB.me.code]).then(function(d){
    d.timelines.forEach(function(t){var mine=getTl(t.id);if(mine)DB.timelines.splice(DB.timelines.indexOf(mine),1,t);else DB.timelines.push(t)});persist();
    var h='<div class="bar"><h2 class="grow" style="font-size:24px">'+esc(d.room.name)+' <span class="meta">code '+esc(j)+'</span></h2><button data-go="shared">All rooms</button></div>'+
      '<p class="meta">In this room: '+esc(d.members.join(', ')||'just you')+'. Share one of your plans here from its page (Share to a room).</p>'+
      '<div class="grid">'+d.timelines.map(function(t){return card(t).replace('data-del=','data-rdel=').replace('data-dup="'+t.id+'">Copy','data-dup="'+t.id+'">Copy to mine')}).join('')+'</div>'+(d.timelines.length?'':'<div class="empty">No plans in this room yet.</div>');
    m.innerHTML=h;wireGo(m);
    [].forEach.call(m.querySelectorAll('[data-open]'),function(b){b.onclick=function(){go('tl',{tl:b.dataset.open})}});
    [].forEach.call(m.querySelectorAll('[data-dup]'),function(b){b.onclick=function(){var t=getTl(b.dataset.dup),c=clone(t);c.id=uid('t');c.shared='';c.name=t.name+' (my copy)';DB.timelines.push(c);touch(c);toast('Copied to My timelines')}});
    [].forEach.call(m.querySelectorAll('[data-rdel]'),function(b){b.onclick=function(){var t=getTl(b.dataset.rdel);remote('roomDelete',[j,DB.me.code,t.id]).then(function(){DB.timelines=DB.timelines.filter(function(x){return x!==t});persist();drawRoom();toast('Removed from the room')},function(e){toast('Could not remove: '+e.message)})}})},
   function(e){m.querySelector('p').textContent='Could not open the room: '+e.message})}

/* ---------------- Library: activities, lessons and skills ---------------- */
var LF={tab:'acts',q:'',section:'',sel:'',ef:'',age:'',lvl:4,make:'all',ltype:'',lband:'',lsel:'',n:60};
function sub(tabs,cur,attr){return '<div class="subnav">'+tabs.map(function(t){return '<button data-'+attr+'="'+t[0]+'" class="'+(cur===t[0]?'on':'')+'">'+esc(t[1])+'</button>'}).join('')+'</div>'}
function opts(list,cur,any){return '<option value="">'+esc(any)+'</option>'+list.map(function(x){return '<option'+(x===cur?' selected':'')+'>'+esc(x)+'</option>'}).join('')}
function uniq(arr){var s={},o=[];arr.forEach(function(x){if(x&&!s[x]){s[x]=1;o.push(x)}});return o.sort()}
function drawLibrary(){var m=$('main');m.innerHTML='<p class="meta">Loading your library…</p>';loadLib().then(renderLibrary)}
function renderLibrary(){var m=$('main'),h='<div class="bar"><h2 class="grow" style="font-size:24px">Library</h2><span class="meta">'+esc(libNote())+'</span></div>'+
  '<p class="meta tip">Tap a name to rename it, Edit to change anything else, × to hide it. Changes save '+esc(where())+'.</p>'+
  sub([['acts','Activities ('+LIB.acts.length+')'],['less','Lessons & resources ('+LIB.less.length+')'],['skills','Find by skill']],LF.tab,'ltab');
  if(LF.tab==='acts')h+=libActs();else if(LF.tab==='less')h+=libLess();else h+=libSkills();
  m.innerHTML=h;wireGo(m);
  [].forEach.call(m.querySelectorAll('[data-ltab]'),function(b){b.onclick=function(){LF.tab=b.dataset.ltab;LF.n=60;LF.hid=false;renderLibrary()}});
  [].forEach.call(m.querySelectorAll('[data-lhid]'),function(b){b.onclick=function(){LF.hid=!LF.hid;renderLibrary()}});wireEdits(m);
  [].forEach.call(m.querySelectorAll('[data-f]'),function(el){el.addEventListener(el.tagName==='INPUT'&&el.type==='search'?'input':'change',function(){var k=el.dataset.f;LF[k]=el.type==='number'?el.value:el.value;LF.n=60;
    clearTimeout(el._t);el._t=setTimeout(function(){var pos=el.selectionStart;renderLibrary();var x=m.querySelector('[data-f="'+k+'"]');if(x&&x.type==='search'){x.focus();try{x.setSelectionRange(pos,pos)}catch(e){}}},el.type==='search'?250:0)})});
  var more=$('libMore');if(more)more.onclick=function(){LF.n+=60;renderLibrary()};
  [].forEach.call(m.querySelectorAll('[data-adet]'),function(b){b.onclick=function(){actBox(actBy(b.dataset.adet))}});
  [].forEach.call(m.querySelectorAll('[data-aadd]'),function(b){b.onclick=function(){addToPlanBox(actBy(b.dataset.aadd))}});
  [].forEach.call(m.querySelectorAll('[data-lsend]'),function(b){b.onclick=function(){sendLesson(LIB.lessBy[b.dataset.lsend])}});
  [].forEach.call(m.querySelectorAll('[data-lacts]'),function(b){b.onclick=function(){lessonActsBox(LIB.lessBy[b.dataset.lacts])}});
  [].forEach.call(m.querySelectorAll('[data-skill]'),function(b){b.onclick=function(){var k=b.dataset.skill;LF.tab=b.dataset.to;LF.sel='';LF.ef='';LF.lsel='';
    if(b.dataset.to==='acts'){if(CASEL.indexOf(k)>=0)LF.sel=k;else LF.ef=k}else LF.lsel=k;renderLibrary()}})}
function libActs(){if(LF.hid){var hs=LIB.allActs.filter(function(x){return ED().hide.a[x.id]});return '<div class="sec filters"><b class="grow">Hidden activities</b>'+hidBar('a',1)+'</div><p class="meta">Hidden activities stay in your sheet. Show one again to put it back in the library.</p><div class="grid">'+hs.map(function(x){return hidCard('a',x)}).join('')+'</div>'+(hs.length?'':'<p class="empty">Nothing hidden.</p>')}
  var a=LIB.acts,q=LF.q.toLowerCase(),age=+LF.age||0;
  var list=a.filter(function(x){if(LF.section&&x.section!==LF.section)return false;if(LF.sel&&x.sel.indexOf(LF.sel)<0)return false;if(LF.ef&&x.ef.indexOf(LF.ef)<0)return false;
    if(age&&(x.lo>age||x.hi<age))return false;if(+LF.lvl<4&&x.level>+LF.lvl)return false;if(LF.make!=='all'&&missing(x).length>+LF.make)return false;
    if(q&&(x.name+' '+x.section+' '+x.supplies.join(' ')+' '+x.sel.join(' ')+' '+x.ef.join(' ')+' '+x.instructions).toLowerCase().indexOf(q)<0)return false;return true}).sort(actRank);
  var h='<div class="sec filters"><input type="search" data-f="q" placeholder="Search activities, supplies, skills" value="'+esc(LF.q)+'" class="grow">'+
   '<select data-f="section">'+opts(uniq(a.map(function(x){return x.section})),LF.section,'All sections')+'</select>'+
   '<select data-f="sel">'+opts(CASEL,LF.sel,'Any SEL competency')+'</select>'+
   '<select data-f="ef">'+opts(uniq([].concat.apply([],a.map(function(x){return x.ef}))),LF.ef,'Any EF skill')+'</select>'+
   '<label class="meta">Age <input type="number" data-f="age" min="2" max="21" value="'+esc(LF.age)+'" style="width:70px" placeholder="any"></label>'+
   '<select data-f="lvl">'+[[4,'Any supervision'],[1,'Level 1 or less'],[2,'Level 2 or less'],[3,'Level 3 or less']].map(function(o){return '<option value="'+o[0]+'"'+(+LF.lvl===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select>'+
   '<select data-f="make">'+[['all','Any supplies'],['0','I have everything'],['1','Missing 1 at most'],['2','Missing 2 at most']].map(function(o){return '<option value="'+o[0]+'"'+(LF.make===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select>'+hidBar('a',0)+'</div>'+
   '<p class="meta">'+plural(list.length,'activity')+', fewest missing supplies first.</p><div class="grid">'+list.slice(0,LF.n).map(actCard).join('')+'</div>'+
   (list.length>LF.n?'<div class="bar" style="margin-top:12px"><button id="libMore">Show more</button></div>':'');
  return h}
function actCard(a){var miss=missing(a);
  return '<div class="card acard"><button class="hid" data-hide="a|'+esc(a.id)+'" title="Hide from the site" aria-label="Hide '+esc(a.name)+'">×</button><div class="ast" data-st="'+(miss.length?Math.min(3,miss.length):0)+'">'+(miss.length?miss.length+' missing':'Ready')+'</div><h3><span data-ren="a|'+esc(a.id)+'">'+esc(a.name)+'</span></h3>'+
   '<div class="meta">'+esc([a.section,'Ages '+a.ages,a.time].filter(Boolean).join(' · '))+'</div>'+
   '<div>'+a.sel.map(function(k){return '<span class="chip sel">'+esc(k)+'</span>'}).join('')+a.ef.slice(0,3).map(function(k){return '<span class="chip">'+esc(k)+'</span>'}).join('')+'</div>'+
   '<div class="meta" style="margin-top:4px">'+esc(lvlTxt(a.level))+(a.lessons.length?' · '+plural(a.lessons.length,'linked lesson'):'')+(a.rating?' · '+esc(a.rating)+' stars':'')+'</div>'+
   '<div class="bar" style="margin:10px 0 0"><button class="alt" data-adet="'+a.id+'">Details</button><button data-edit="a|'+esc(a.id)+'">Edit</button><button data-aadd="'+a.id+'">Add to a plan</button></div></div>'}
function hidCard(k,x){var id=k==='s'?x._k:x.id;return '<div class="card"><h3>'+esc(x[TKEY[k]])+'</h3><div class="meta">'+esc(k==='a'?[x.section,'Ages '+x.ages].join(' · '):k==='l'?[x.id,x.type].filter(Boolean).join(' · '):x.cat)+'</div><div class="bar" style="margin:10px 0 0"><button class="alt" data-unhide="'+k+'|'+esc(id)+'">Show it again</button><button data-edit="'+k+'|'+esc(id)+'">Edit</button></div></div>'}
function hidBar(k,on){var n=hiddenCount(k);return '<button data-new="'+k+'" class="alt">+ New '+KNAME[k]+'</button>'+(n||on?'<button class="link" data-lhid>'+(on?'Back to the list':'Hidden ('+n+')')+'</button>':'')}
function libLess(){var q=LF.q.toLowerCase(),L=LIB.less;
  if(LF.hid){var hs=LIB.allLess.filter(function(x){return ED().hide.l[x.id]});return '<div class="sec filters"><b class="grow">Hidden lessons</b>'+hidBar('l',1)+'</div><div class="grid">'+hs.map(function(x){return hidCard('l',x)}).join('')+'</div>'+(hs.length?'':'<p class="empty">Nothing hidden.</p>')}
  if(!L.length)return '<div class="sec"><div class="bar" style="float:right;margin:0">'+hidBar('l',0)+'</div><h2>Lessons come from your planner sheet</h2><p>Connect the Craft & Activity Planner sheet in Settings to see your '+'Lessons & Resources tab here (Theme Lesson Planner lessons and TPT resources, tagged by SEL and EF skill).</p><button class="pri" id="goSet2" onclick="document.getElementById(\'setBtn\').click()">Open Settings</button></div>';
  var list=L.filter(function(l){if(LF.ltype&&l.type!==LF.ltype)return false;if(LF.lband&&l.band!==LF.lband)return false;if(LF.lsel&&l.sel.indexOf(LF.lsel)<0&&l.ef.indexOf(LF.lsel)<0)return false;
    if(q&&(l.title+' '+l.type+' '+l.subject+' '+l.theme+' '+l.sel.join(' ')+' '+l.ef.join(' ')+' '+l.id).toLowerCase().indexOf(q)<0)return false;return true});
  return '<div class="sec filters"><input type="search" data-f="q" placeholder="Search lessons, themes, skills, IDs" value="'+esc(LF.q)+'" class="grow">'+
   '<select data-f="ltype">'+opts(uniq(L.map(function(l){return l.type})),LF.ltype,'All types')+'</select>'+
   '<select data-f="lband">'+opts(uniq(L.map(function(l){return l.band})),LF.lband,'All grade bands')+'</select>'+
   '<select data-f="lsel">'+opts(CASEL.concat(uniq([].concat.apply([],L.map(function(l){return l.ef})))),LF.lsel,'Any skill')+'</select>'+hidBar('l',0)+'</div>'+
   '<p class="meta">'+plural(list.length,'lesson')+'</p><div class="grid">'+list.slice(0,LF.n).map(function(l){var na=l.acts?l.acts.split('•').filter(function(x){return x.trim()}).length:0;
     return '<div class="card lcard"><button class="hid" data-hide="l|'+esc(l.id)+'" title="Hide from the site" aria-label="Hide '+esc(l.title)+'">×</button><div class="meta">'+esc(l.id+' · '+[l.type,l.band].filter(Boolean).join(' · '))+'</div><h3><span data-ren="l|'+esc(l.id)+'">'+esc(l.title)+'</span></h3>'+
      (l.theme?'<div class="meta">'+esc(l.theme)+'</div>':'')+'<div>'+l.sel.map(function(k){return '<span class="chip sel">'+esc(k)+'</span>'}).join('')+l.ef.slice(0,3).map(function(k){return '<span class="chip">'+esc(k)+'</span>'}).join('')+'</div>'+
      '<div class="bar" style="margin:10px 0 0"><button class="alt" data-lacts="'+esc(l.id)+'">Activities'+(na?' ('+na+' linked)':'')+'</button>'+(l.link?'<a class="hbtn2" href="'+esc(l.link)+'" target="_blank" rel="noopener">Open</a>':'')+'<button data-edit="l|'+esc(l.id)+'">Edit</button><button data-lsend="'+esc(l.id)+'">Send to Lesson Planner</button></div></div>'}).join('')+'</div>'+
   (list.length>LF.n?'<div class="bar" style="margin-top:12px"><button id="libMore">Show more</button></div>':'')}
function libSkills(){var sk=LIB.skills.length?LIB.skills:CASEL.map(function(k){return {skill:k,fw:'SEL (CASEL 5)',code:'',looks:''}});
  return '<div class="sec"><h2>Find by skill</h2><p class="meta">Pick a skill to see every activity or lesson that builds it.</p><table class="tbl"><tr><th>Skill</th><th>What it looks like</th><th>Activities</th><th>Lessons</th></tr>'+sk.map(function(s){
    var na=LIB.acts.filter(function(a){return a.sel.indexOf(s.skill)>=0||a.ef.indexOf(s.skill)>=0}).length,nl=LIB.less.filter(function(l){return l.sel.indexOf(s.skill)>=0||l.ef.indexOf(s.skill)>=0}).length;
    return '<tr><td><b>'+esc(s.skill)+'</b><div class="meta">'+esc(s.fw+(s.code?' · Ohio '+s.code:''))+'</div></td><td>'+esc(s.looks)+'</td><td><button class="link" data-skill="'+esc(s.skill)+'" data-to="acts">'+na+'</button></td><td><button class="link" data-skill="'+esc(s.skill)+'" data-to="less">'+nl+'</button></td></tr>'}).join('')+'</table></div>'}
function actBox(a){if(!a)return;var o=overlay('<div class="bar" style="justify-content:space-between"><h2>'+esc(a.name)+'</h2><button data-x>Done</button></div><div id="abody">'+actDetails(a)+'</div>'+
  '<div class="bar" style="margin-top:12px"><button class="pri" id="abAdd">Add to a plan</button><button id="abEd">Edit</button>'+recipeLink(a)+'<button id="abLP">Send to Lesson Planner</button></div>');
  $('abEd').onclick=function(){o.remove();edFloat('a',a.id)};
  function re(){$('abody').innerHTML=actDetails(a);wireSup($('abody'),re)}wireSup($('abody'),re);
  $('abAdd').onclick=function(){o.remove();addToPlanBox(a)};$('abLP').onclick=function(){sendAct(a,'',null)}}
function addToPlanBox(a){var mine=DB.timelines.filter(function(t){return t.kind==='act'||t.ages});
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Add "'+esc(a.name)+'" to a plan</h2><button data-x>Cancel</button></div>'+
    (mine.length?'<p class="meta">It goes to the plan\'s Parked tray. Open the plan and drag it onto a lane and a date.</p>'+mine.map(function(t){return '<button class="pick" style="width:100%;margin-bottom:6px" data-ap="'+t.id+'"><b>'+esc(t.name)+'</b><small>'+esc(planMeta(t))+'</small></button>'}).join(''):'<p>You do not have a plan yet.</p><button class="pri" data-go="new">Make a plan</button>'));
  wireGo(o);[].forEach.call(o.querySelectorAll('[data-go]'),function(b){b.addEventListener('click',function(){o.remove()})});
  [].forEach.call(o.querySelectorAll('[data-ap]'),function(b){b.onclick=function(){var t=getTl(b.dataset.ap);snap(t,'Added an activity');var bl=blockFor(a,(t.lanes[0]||{}).id||'',t.unit==='fit'?3:(t.unit||3));t.parked.push(bl);touch(t);o.remove();
    var tt=$('toast');tt.innerHTML='<span>Added to the Parked tray of '+esc(t.name)+'</span><button type="button">Open it</button>';tt.className='show';tt.querySelector('button').onclick=function(){tt.className='';go('tl',{tl:t.id})};clearTimeout(toastT);toastT=setTimeout(function(){tt.className=''},6000)}})}
function lessonActsBox(l){var ids={};(l.acts||'').split('•').forEach(function(n){n=n.trim().toLowerCase();if(n)ids[n]=1});
  var linked=LIB.acts.filter(function(a){return ids[a.name.toLowerCase()]||a.lessons.indexOf(l.id)>=0}),ks={};l.sel.concat(l.ef).forEach(function(k){ks[k]=1});
  var same=LIB.acts.filter(function(a){return linked.indexOf(a)<0}).map(function(a){var s=0;a.sel.concat(a.ef).forEach(function(k){if(ks[k])s++});return {a:a,s:s}}).filter(function(x){return x.s>=2}).sort(function(x,y){return y.s-x.s||actRank(x.a,y.a)}).slice(0,10).map(function(x){return x.a});
  function rows(list){return list.length?list.map(function(a){var mi=missing(a).length;return '<div class="lrow"><button class="link" data-adet="'+a.id+'">'+esc(a.name)+'</button> <span class="meta">'+esc(a.section)+' · '+(mi?mi+' missing':'ready')+'</span></div>'}).join(''):'<p class="meta">None</p>'}
  var o=overlay('<div class="bar" style="justify-content:space-between"><h2>'+esc(l.title)+'</h2><button data-x>Done</button></div><h3>Linked activities</h3>'+rows(linked)+'<h3 style="margin-top:10px">Same skills</h3>'+rows(same));
  [].forEach.call(o.querySelectorAll('[data-adet]'),function(b){b.onclick=function(){o.remove();actBox(actBy(b.dataset.adet))}})}


/* ---------------- Domain tabs (v1.2): one tab each for activity sections, SEL competencies and EF skills,
   with one lane per section / competency / skill, like the lanes in New plan step 2 ---------------- */
var DOMT={section:'Activity sections',sel:'SEL competencies',ef:'Executive function skills'};
var DF={q:'',age:'',make:'all',open:{}};
function drawDomain(by){var m=$('main');m.innerHTML='<p class="meta">Loading your activities…</p>';loadLib().then(function(){renderDomain(by)})}
function domFits(a){var q=DF.q.toLowerCase(),age=+DF.age||0;if(age&&(a.lo>age||a.hi<age))return false;if(DF.make!=='all'&&missing(a).length>+DF.make)return false;
  if(q&&(a.name+' '+a.section+' '+a.supplies.join(' ')+' '+a.sel.join(' ')+' '+a.ef.join(' ')+' '+a.instructions).toLowerCase().indexOf(q)<0)return false;return true}
function renderDomain(by){var m=$('main'),acts=LIB.acts.filter(domFits),lanes=laneOptions(by),need=LIB.src==='starter'&&by!=='section';
  var looks={};(LIB.skills||[]).forEach(function(s){looks[s.skill]=s.looks});
  var h='<div class="bar"><h2 class="grow" style="font-size:24px">'+esc(DOMT[by])+'</h2><span class="meta">'+esc(libNote())+'</span></div>'+
   '<p class="meta tip">One lane per '+esc(LBN[by])+'. An activity shows in every lane it is tagged with. Tap a name to rename it, Edit to change its tags, + to add an activity to that lane.</p>'+
   (need?'<p class="bad">SEL and EF tags come from your planner sheet. Connect it in Settings to fill these lanes.</p>':'')+
   '<div class="sec filters"><input type="search" data-d="q" placeholder="Search activities, supplies, skills" value="'+esc(DF.q)+'" class="grow">'+
   '<label class="meta">Age <input type="number" data-d="age" min="2" max="21" value="'+esc(DF.age)+'" style="width:70px" placeholder="any"></label>'+
   '<select data-d="make">'+[['all','Any supplies'],['0','I have everything'],['1','Missing 1 at most'],['2','Missing 2 at most']].map(function(o){return '<option value="'+o[0]+'"'+(DF.make===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select>'+
   '<button class="link" data-dall="1">Open all</button><button class="link" data-dall="0">Close all</button></div>';
  var untagged=acts.filter(function(a){return !laneKeys(a,by).filter(Boolean).length});
  lanes.concat(untagged.length?['']:[]).forEach(function(k,i){var list=k?acts.filter(function(a){return laneKeys(a,by).indexOf(k)>=0}).sort(actRank):untagged.sort(actRank),key=by+':'+k,open=DF.open[key]!==false;
    h+='<div class="dlane"><div class="dlh" style="border-left-color:'+COLORS[i%COLORS.length]+'"><button class="dtog" data-dtog="'+esc(key)+'" aria-expanded="'+open+'">'+(open?'−':'+')+'</button>'+
      '<div class="grow"><h3>'+esc(k||'Not tagged yet')+' <span class="meta">'+plural(list.length,'activity')+'</span></h3>'+(looks[k]?'<div class="meta">'+esc(looks[k])+'</div>':'')+'</div>'+
      (k?'<button class="alt" data-dnew="'+esc(k)+'" title="Add an activity to this lane">+ Activity</button>':'')+'</div>'+
      (open?(list.length?'<div class="drow">'+list.map(actCard).join('')+'</div>':'<p class="empty">Nothing here yet'+(DF.q||DF.age||DF.make!=='all'?' with these filters':'')+'.</p>'):'')+'</div>'});
  m.innerHTML=h;wireGo(m);wireEdits(m);
  [].forEach.call(m.querySelectorAll('[data-adet]'),function(b){b.onclick=function(){actBox(actBy(b.dataset.adet))}});
  [].forEach.call(m.querySelectorAll('[data-aadd]'),function(b){b.onclick=function(){addToPlanBox(actBy(b.dataset.aadd))}});
  [].forEach.call(m.querySelectorAll('[data-dtog]'),function(b){b.onclick=function(){var k=b.dataset.dtog;DF.open[k]=DF.open[k]===false;renderDomain(by)}});
  [].forEach.call(m.querySelectorAll('[data-dall]'),function(b){b.onclick=function(){var on=b.dataset.dall==='1';lanes.concat(['']).forEach(function(k){DF.open[by+':'+k]=on});renderDomain(by)}});
  [].forEach.call(m.querySelectorAll('[data-dnew]'),function(b){b.onclick=function(e){e.stopPropagation();var k=b.dataset.dnew,pre=by==='section'?{section:k}:by==='sel'?{sel:[k]}:{ef:[k]};
    var id=newItem('a',pre);renderDomain(by);edFloat('a',id);var i=$('float').querySelector('[data-ef="name"]');if(i){i.focus();i.select()}}});
  [].forEach.call(m.querySelectorAll('[data-d]'),function(el){el.addEventListener(el.type==='search'?'input':'change',function(){var k=el.dataset.d;DF[k]=el.value;clearTimeout(el._t);
    el._t=setTimeout(function(){renderDomain(by);var x=m.querySelector('[data-d="'+k+'"]');if(x&&x.type==='search'){x.focus();var n=x.value.length;try{x.setSelectionRange(n,n)}catch(e){}}},el.type==='search'?250:0)})})}

/* ---------------- Supplies & safety ---------------- */
var SF={tab:'make',q:'',age:'',lvl:4,miss:'2',cat:'',edit:false};
function drawSupplies(){var m=$('main');m.innerHTML='<p class="meta">Loading supplies…</p>';loadLib().then(renderSupplies)}
function renderSupplies(){var m=$('main'),h='<div class="bar"><h2 class="grow" style="font-size:24px">Supplies & safety</h2><span class="meta">'+esc(libNote())+'</span></div>'+
  sub([['make','What can I make'],['have','My supplies'],['safety','Safety lookup'],['levels','Supervision levels']],SF.tab,'stab');
  if(SF.tab==='make')h+=supMake();else if(SF.tab==='have')h+=supHave();else if(SF.tab==='safety')h+=supSafety();else h+=supLevels();
  m.innerHTML=h;wireGo(m);
  [].forEach.call(m.querySelectorAll('[data-stab]'),function(b){b.onclick=function(){SF.tab=b.dataset.stab;renderSupplies()}});
  [].forEach.call(m.querySelectorAll('[data-s]'),function(el){el.addEventListener(el.type==='search'?'input':'change',function(){var k=el.dataset.s;SF[k]=el.value;clearTimeout(el._t);
    el._t=setTimeout(function(){renderSupplies();var x=m.querySelector('[data-s="'+k+'"]');if(x&&x.type==='search'){x.focus();var n=x.value.length;try{x.setSelectionRange(n,n)}catch(e){}}},el.type==='search'?250:0)})});
  [].forEach.call(m.querySelectorAll('[data-adet]'),function(b){b.onclick=function(){actBox(actBy(b.dataset.adet))}});
  wireEdits(m);var et=$('supEdit');if(et)et.onclick=function(){SF.edit=!SF.edit;renderSupplies()};
  [].forEach.call(m.querySelectorAll('[data-lhid]'),function(b){b.onclick=function(){SF.hid=!SF.hid;renderSupplies()}});
  wireSup(m,renderSupplies);
  [].forEach.call(m.querySelectorAll('[data-buy]'),function(b){b.onclick=function(){setHave(b.dataset.buy,true);toast('Marked "'+b.dataset.buy+'" as on hand');renderSupplies()}});
  var rs=$('haveReset');if(rs)rs.onclick=function(){var before=DB.prefs.have.slice();DB.prefs.have=null;haveSet();savePrefs();renderSupplies();
    var tt=$('toast');tt.innerHTML='<span>Matched your planner sheet\'s Have it? column</span><button type="button">Undo</button>';tt.className='show';tt.querySelector('button').onclick=function(){DB.prefs.have=before;savePrefs();tt.className='';renderSupplies()};clearTimeout(toastT);toastT=setTimeout(function(){tt.className=''},6000)};
  [].forEach.call(m.querySelectorAll('[data-catall]'),function(b){b.onclick=function(){var c=b.dataset.catall,on=b.dataset.on==='1',h=haveSet();
    DB.prefs.have=DB.prefs.have.filter(function(n){var s=LIB.supBy[n.toLowerCase()];return !(s&&s.cat===c)});if(on)LIB.sup.forEach(function(s){if(s.cat===c)DB.prefs.have.push(s.name)});savePrefs();renderSupplies()}})}
function supMake(){var age=+SF.age||0,lim=SF.miss==='any'?99:+SF.miss;
  var list=LIB.acts.filter(function(a){if(age&&(a.lo>age||a.hi<age))return false;if(+SF.lvl<4&&a.level>+SF.lvl)return false;return missing(a).length<=lim}).sort(actRank);
  var need={};LIB.acts.filter(function(a){if(age&&(a.lo>age||a.hi<age))return false;if(+SF.lvl<4&&a.level>+SF.lvl)return false;return true}).forEach(function(a){var mi=missing(a);if(mi.length===1)need[mi[0]]=(need[mi[0]]||0)+1});
  var buy=Object.keys(need).sort(function(x,y){return need[y]-need[x]}).slice(0,6);
  return '<div class="sec filters"><label class="meta">Age <input type="number" data-s="age" min="2" max="21" value="'+esc(SF.age)+'" style="width:70px" placeholder="any"></label>'+
   '<select data-s="lvl">'+[[4,'Any supervision'],[1,'Level 1 or less'],[2,'Level 2 or less'],[3,'Level 3 or less']].map(function(o){return '<option value="'+o[0]+'"'+(+SF.lvl===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select>'+
   '<select data-s="miss">'+[['0','Ready now'],['1','Missing 1 at most'],['2','Missing 2 at most'],['any','Show everything']].map(function(o){return '<option value="'+o[0]+'"'+(SF.miss===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join('')+'</select>'+
   '<span class="meta">'+plural(Object.keys(haveSet()).length,'supply')+' on hand. <button class="link" data-stab="have">Update</button></span></div>'+
   (buy.length?'<div class="sec"><h2>Buy next</h2><p class="meta">Each of these is the only thing missing for the activities shown. Tap one when you have it.</p><div>'+buy.map(function(s){return '<button class="sup" data-buy="'+esc(s)+'">'+esc(s)+' <b>+'+need[s]+'</b></button>'}).join('')+'</div></div>':'')+
   '<p class="meta">'+plural(list.length,'activity')+'</p><div class="grid">'+list.slice(0,90).map(actCard).join('')+'</div>'}
function supHave(){var h=haveSet(),by={},cats=[];LIB.sup.forEach(function(s){if(!by[s.cat]){by[s.cat]=[];cats.push(s.cat)}by[s.cat].push(s)});var q=SF.q.toLowerCase(),E=SF.edit;
  if(SF.hid){var hs=LIB.allSup.filter(function(x){return ED().hide.s[x._k]});return '<div class="sec filters"><b class="grow">Hidden supplies</b>'+hidBar('s',1)+'</div><div class="grid">'+hs.map(function(x){return hidCard('s',x)}).join('')+'</div>'+(hs.length?'':'<p class="empty">Nothing hidden.</p>')}
  return '<div class="sec filters"><input type="search" data-s="q" placeholder="Find a supply" value="'+esc(SF.q)+'" class="grow"><button id="supEdit" class="'+(E?'pri':'')+'">'+(E?'Done editing':'Edit the list')+'</button>'+(E?hidBar('s',0):'<button id="haveReset">Match my planner sheet</button>')+'</div>'+
   (E?'<p class="meta tip">Tap a supply to change its name, category, supervision level or hazards. Renaming one also renames it in every activity that uses it. Changes save '+esc(where())+'.</p>':'')+
   (E?'':'<p class="meta">Tap a supply to mark it on hand or missing. Your list saves'+(api()?' to the sheet, so your phone and computer match':' in this browser')+'. The planner sheet\'s own Have it? column is not changed.</p>')+
   cats.map(function(c){var ss=by[c].filter(function(s){return !q||s.name.toLowerCase().indexOf(q)>=0});if(!ss.length)return '';var n=ss.filter(function(s){return h[s.name.toLowerCase()]}).length;
    return '<div class="sec"><div class="bar" style="margin:0 0 6px"><h2 class="grow">'+esc(c)+' <span class="meta">'+n+' of '+ss.length+'</span></h2>'+(E?'<button class="link" data-new="s" data-cat="'+esc(c)+'">+ Add a supply here</button>':'<button class="link" data-catall="'+esc(c)+'" data-on="1">All</button><button class="link" data-catall="'+esc(c)+'" data-on="0">None</button>')+'</div><div class="sups">'+
     ss.map(function(s){var on=!!h[s.name.toLowerCase()];return E?'<span class="sup ed"><button class="sedn" data-edit="s|'+esc(s._k)+'">'+esc(s.name)+(s.level?' <i>L'+s.level+'</i>':'')+'</button><button class="sedx" data-hide="s|'+esc(s._k)+'" aria-label="Hide '+esc(s.name)+'">×</button></span>':'<button class="sup'+(on?' have':'')+'" data-sup="'+esc(s.name)+'" title="'+esc(s.hazards||'')+'">'+(on?'✓ ':'')+esc(s.name)+(s.level?' <i>L'+s.level+'</i>':'')+'</button>'}).join('')+'</div></div>'}).join('')}
function supSafety(){var rows=LIB.safety||[],q=SF.q.toLowerCase();
  if(!rows.length)return '<div class="sec"><h2>Safety lookup comes from your planner sheet</h2><p>Connect the Craft & Activity Planner sheet in Settings to see the staff safety guide here.</p></div>';
  var cats=uniq(rows.map(function(r){return r.Category}));
  var list=rows.filter(function(r){if(SF.cat&&r.Category!==SF.cat)return false;return !q||(r['Item / Material']+' '+r.Uses+' '+r['Main Hazards / Warnings']).toLowerCase().indexOf(q)>=0});
  return '<div class="sec filters"><input type="search" data-s="q" placeholder="Find an item or activity" value="'+esc(SF.q)+'" class="grow"><select data-s="cat">'+opts(cats,SF.cat,'All categories')+'</select></div>'+
   '<p class="meta">'+plural(list.length,'item')+'. Ages and levels are planning starting points, not legal limits. Check product labels and SDS, allergies, mouthing and your licensing rules.</p><div class="grid">'+list.map(function(r){
    return '<div class="card"><div class="meta">'+esc(r.Category)+'</div><h3>'+esc(r['Item / Material'])+'</h3><div><span class="chip">'+esc('Ages '+r['Suggested Starting Age'])+'</span><span class="chip sel">'+esc(r['Supervision Level'])+'</span></div>'+
     '<dl class="dl">'+[['Hazards','Main Hazards / Warnings'],['Gear','PPE / Equipment'],['Before','Before Use'],['During','During Use'],['After','After Use / Storage'],['Safer option','Safer Alternatives / Adaptations'],['Check','Source to Verify']].map(function(k){return r[k[1]]?'<dt>'+k[0]+'</dt><dd>'+esc(r[k[1]])+'</dd>':''}).join('')+'</dl>'+
     (r.Uses?'<details><summary class="meta">Used in '+r.Uses.split(',').length+' activities</summary><p class="meta">'+esc(r.Uses)+'</p></details>':'')+'</div>'}).join('')+'</div>'}
function supLevels(){return '<div class="sec"><h2>Supervision levels</h2><table class="tbl">'+LEVELS.map(function(l){var n=LIB.acts.filter(function(a){return lvlTxt(a.level)===l[0]}).length;return '<tr><td><b>'+esc(l[0])+'</b><div class="meta">'+esc(l[1])+'</div></td><td>'+esc(l[2])+'</td><td class="meta">'+plural(n,'activity')+'</td></tr>'}).join('')+'</table>'+
  '<p class="meta" style="margin-top:10px">An activity\'s level is the highest level of any supply it uses. Ages and levels are planning starting points, not legal limits or manufacturer ratings.</p></div>'}

/* ---------------- Parent survey ---------------- */
function drawSurvey(){var m=$('main');m.innerHTML='<p class="meta">Loading…</p>';loadLib().then(renderSurvey)}
function renderSurvey(){var m=$('main'),rows=LIB.byItem||[],form=DB.prefs.formUrl||CFG.surveyUrl||'';
  var h='<div class="bar"><h2 class="grow" style="font-size:24px">Parent survey</h2><button id="svPrint">Print a paper copy</button></div>'+
   '<div class="sec"><h2>What it is</h2><p>Families answer Yes, With adaptations, No or Not sure for each supply and tool on the safety list, plus questions about mouthing, allergies, sensory needs and food. Answers go to your planner sheet\'s Survey Responses tab.</p>'+
   '<label>Survey form link (what you send families)</label><div class="bar" style="margin:0"><input id="svUrl" class="grow" placeholder="Paste the Google Form link from Parent Survey → Build survey form" value="'+esc(form)+'">'+(form?'<a class="hbtn2" href="'+esc(form)+'" target="_blank" rel="noopener">Open form</a><button id="svCopy">Copy link</button>':'')+'</div>'+
   '<p class="meta">Children\'s names and family answers stay in your sheet. This page only shows counts. The "Kids to check" list for each activity is on the Activities tab of your sheet.</p></div>';
  if(!rows.length)h+='<div class="sec"><h2>Answers by item</h2><p class="empty">'+(LIB.src==='sheet'?'No survey answers yet. Counts show here once families submit.':'Connect the planner sheet in Settings to see answer counts here.')+'</p></div>';
  else{var cats=uniq(rows.map(function(r){return r.Category})),K=['Cleared (Yes)','Use with adaptations','Not sure: contact parent','NOT allowed'];
    h+='<div class="sec"><h2>Answers by item</h2><div class="key"><span><i class="k0"></i>Cleared</span><span><i class="k1"></i>With adaptations</span><span><i class="k2"></i>Not sure</span><span><i class="k3"></i>Not allowed</span></div>'+cats.map(function(c){
      return '<h3 style="margin:12px 0 4px">'+esc(c)+'</h3><table class="tbl">'+rows.filter(function(r){return r.Category===c}).map(function(r){var v=K.map(function(k){return +r[k]||0}),t=v.reduce(function(x,y){return x+y},0)||1;
        return '<tr><td style="width:38%"><b>'+esc(r.Item)+'</b> <span class="meta">'+esc(r.Type||'')+'</span></td><td><div class="sbar">'+v.map(function(n,i){return n?'<i class="k'+i+'" style="width:'+(n/t*100)+'%" title="'+esc(K[i]+': '+n)+'">'+n+'</i>':''}).join('')+'</div></td></tr>'}).join('')+'</table>'}).join('')+'</div>'}
  m.innerHTML=h;
  $('svUrl').onchange=function(){DB.prefs.formUrl=this.value.trim();savePrefs();renderSurvey()};
  var cp=$('svCopy');if(cp)cp.onclick=function(){(navigator.clipboard?navigator.clipboard.writeText(form):Promise.reject()).then(function(){toast('Link copied')},function(){prompt('Copy this link',form)})};
  $('svPrint').onclick=printSurvey}
function printSurvey(){var rows=LIB.safety||[],old=$('printArea');if(old)old.remove();
  if(!rows.length)return toast('Connect the planner sheet first so the survey has its items');
  var cats=uniq(rows.map(function(r){return r.Category})),ans='<td class="bx">Yes</td><td class="bx">With adaptations</td><td class="bx">No</td><td class="bx">Not sure</td>';
  var h='<div class="pdoc"><h1>Activity participation survey</h1><p>Please mark what your child may use during crafts, science and cooking activities. Staff always supervise at the level listed.</p>'+
   '<table class="pq"><tr><td>Parent / guardian name</td><td class="ln"></td></tr><tr><td>Child\'s name</td><td class="ln"></td></tr><tr><td>Child\'s age and classroom</td><td class="ln"></td></tr>'+
   '<tr><td>Does your child put objects in their mouth?</td><td>Yes &nbsp; No &nbsp; Sometimes</td></tr><tr><td>Allergies or sensitivities (what happens, what to avoid)</td><td class="ln tall"></td></tr>'+
   '<tr><td>Sensory considerations</td><td class="ln"></td></tr><tr><td>May your child taste food made in cooking activities?</td><td>Yes &nbsp; No &nbsp; Ask me first</td></tr><tr><td>Dietary needs</td><td class="ln"></td></tr></table>'+
   cats.map(function(c){return '<h2>'+esc(c)+'</h2><table class="pt"><tr><th>Item</th><th>Starting age</th><th>Supervision</th><th colspan="4">Your answer</th></tr>'+rows.filter(function(r){return r.Category===c}).map(function(r){
     return '<tr><td>'+esc(r['Item / Material'])+'</td><td>'+esc(r['Suggested Starting Age'])+'</td><td>'+esc(r['Supervision Level'])+'</td>'+ans+'</tr>'}).join('')+'</table>'}).join('')+
   '<p style="margin-top:14px">Signature ______________________________ &nbsp; Date ______________</p></div>';
  var d=document.createElement('div');d.id='printArea';d.className='doc';d.innerHTML=h;document.body.appendChild(d);setTimeout(function(){window.print()},60)}

/* ---------------- sending to the Lesson Planner ---------------- */
function sendAct(a,subject,b){var plan={Title:a.name,Subject:subject||'Social-Emotional Learning','Grade Band':b&&TL?bandOf(TL.span):'',Date:b&&TL?DAYS[b.start]||'':'','SEL Standards':a.codes.join('; '),
    Objective:a.instructions,Materials:a.supplies.join(', ')};
  var url=plannerUrl().split('#')[0]+'#hubplan='+hubEnc({v:1,from:location.href.split('#')[0],plans:[{plan:plan,links:a.lessons.map(function(i){var l=LIB&&LIB.lessBy[i];return l&&l.link?{name:l.title,link:l.link}:null}).filter(Boolean)}]});
  window.open(url,'_blank','noopener');toast('Opened your Lesson Planner in a new tab')}
function sendLesson(l){var plan={Title:l.title,Subject:'Social-Emotional Learning','Grade Band':l.band||'','SEL Standards':l.codes.join('; '),Objective:''};
  var url=plannerUrl().split('#')[0]+'#hubplan='+hubEnc({v:1,from:location.href.split('#')[0],plans:[{plan:plan,links:l.link?[{name:l.title,link:l.link}]:[]}]});
  window.open(url,'_blank','noopener');toast('Opened your Lesson Planner in a new tab')}

/* ---------------- settings ---------------- */
function settingsBox(){var o=overlay('<div class="bar" style="justify-content:space-between"><h2>Settings</h2><button data-x>Done</button></div>'+
  '<label>Lesson Planner link ("Send to Lesson Planner" opens this)</label><input id="sPl" style="width:100%" value="'+esc(plannerUrl())+'">'+
  '<label>Planner sheet web app link <span class="meta">(connect/planner-connect.gs)</span></label><input id="sApi" style="width:100%" placeholder="https://script.google.com/macros/s/…/exec" value="'+esc(DB.prefs.api||'')+'">'+
  '<p class="meta">'+(CFG.api?'This copy already has one in config.js. Only fill this in to use a different sheet.':'Leave blank to save in this browser only.')+'</p>'+
  (api()?'<label>Your sync code</label><div class="code">'+esc(DB.me.code)+'</div><p class="meta">Your plans, templates and supply list are saved under this code. To see them on your phone, copy the link below and open it once there. Keep it to yourself.</p>'+
   '<div class="bar"><button class="alt" id="sCopy">Copy my device link</button></div><label>Use a sync code from another device</label><div class="bar"><input id="sCode" class="grow" placeholder="Paste a sync code"><button id="sUse">Use it</button></div>':'')+
  '<label>Editor code <span class="meta">(lets this device change the planner sheet)</span></label><input id="sEk" style="width:100%" placeholder="From the Editor code tab in your Activity Planner - Plans sheet" value="'+esc(edKey())+'">'+
  '<p class="meta">'+(canSheet()?'Edits in the Library and Supplies go straight into your Craft & Activity Planner sheet.':api()?'Without it, edits you make on the site save to your account but do not change the sheet.':'Connect the sheet above first.')+'</p>'+
  '<label>Planner library</label><p class="meta">'+esc(libNote())+(LIB&&LIB.updated?' · '+esc(new Date(LIB.updated).toLocaleString()):'')+'</p><div class="bar"><button id="sRef"'+(api()?'':' disabled')+'>Get the newest from the sheet</button></div>'+'<label>Backup</label><div class="bar"><button id="sDl">Download a backup</button><label class="link" style="margin:0;cursor:pointer">Load a backup<input type="file" id="sUp" accept=".json" hidden></label></div>');
  var sr=$('sRef');if(sr)sr.onclick=function(){sr.disabled=true;sr.textContent='Getting it…';loadLib(true).then(function(){o.remove();toast(LIB.src==='sheet'?'Library updated from the sheet':'Could not reach the sheet. Using the saved copy.');go(VIEW.v==='tl'?'tl':VIEW.v,{tl:VIEW.tl})})};
  $('sEk').onchange=function(){DB.prefs.edKey=this.value.trim().toUpperCase();persist();if(canSheet()){var e=ED();['a','l','s'].forEach(function(k){Object.keys(e[k]).forEach(function(id){if(!e[k][id]._sent)e.pend[k+':'+id]=1})});persist();queueLib();toast('Editor code saved. Sending your site edits to the sheet.')}};
  $('sPl').onchange=function(){DB.prefs.plannerUrl=this.value.trim();savePrefs();$('lpLink').href=plannerUrl()};
  $('sApi').onchange=function(){DB.prefs.api=this.value.trim();persist();o.remove();LIBP=null;loadLib(true);pullAll().then(function(){go(VIEW.v==='tl'?'home':VIEW.v);settingsBox()})};
  var cp=$('sCopy');if(cp)cp.onclick=function(){var u=location.href.split('#')[0].split('?')[0]+'#sync='+encodeURIComponent(DB.me.code)+(DB.prefs.api?'&api='+encodeURIComponent(DB.prefs.api):'')+(edKey()?'&ek='+encodeURIComponent(edKey()):'');
    (navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject()).then(function(){toast('Link copied')},function(){prompt('Copy this link',u)})};
  var us=$('sUse');if(us)us.onclick=function(){var c=$('sCode').value.trim();if(!c)return;DB.me.code=c;persist();o.remove();pullAll().then(function(){go('home')})};
  $('sDl').onclick=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(DB,null,1)],{type:'application/json'}));a.download='activity-planner-backup.json';a.click()};
  $('sUp').onchange=function(){var f=this.files[0];if(!f)return;f.text().then(function(t){var d=JSON.parse(t);(d.timelines||[]).forEach(function(x){if(!getTl(x.id)){DB.timelines.push(x);touch(x)}});
    (d.templates||[]).forEach(function(x){if(!DB.templates.some(function(y){return y.id===x.id}))DB.templates.push(x)});savePrefs();o.remove();go('home');toast('Backup loaded')}).catch(function(){toast('That file is not an Activity Planner backup')})}}

/* ---------------- start ---------------- */
(function(){var m=location.hash.match(/sync=([^&]+)/);if(m){DB.me.code=decodeURIComponent(m[1]);var a=location.hash.match(/api=([^&]+)/);if(a)DB.prefs.api=decodeURIComponent(a[1]);var ek=location.hash.match(/ek=([^&]+)/);if(ek)DB.prefs.edKey=decodeURIComponent(ek[1]);persist();history.replaceState(null,'',location.pathname)}})();
document.addEventListener('keydown',function(e){var k=(e.key||'').toLowerCase();if((e.ctrlKey||e.metaKey)&&(k==='z'||k==='y')&&!/INPUT|TEXTAREA/.test(document.activeElement.tagName)&&!document.activeElement.isContentEditable){e.preventDefault();if(k==='y'||e.shiftKey)redo();else undo()}
  if(e.key==='Escape')closeFloat()});
document.addEventListener('pointerdown',function(e){var f=$('float');if(f&&!f.contains(e.target)&&!e.target.closest('.blk')&&!e.target.closest('#toast')&&!e.target.closest('.overlay'))closeFloat()});
[].forEach.call(document.querySelectorAll('#nav button'),function(b){b.onclick=function(){go(b.dataset.v)}});
$('setBtn').onclick=settingsBox;$('lpLink').href=plannerUrl();
var q=new URLSearchParams(location.search);
loadStd();loadLib();
if(q.get('open')&&getTl(q.get('open')))go('tl',{tl:q.get('open')});else go(q.get('v')||'home');
if(canSheet()&&Object.keys(ED().pend).length)queueLib();
pullAll().then(function(){if(VIEW.v==='home')go('home');else if(VIEW.v==='tl'&&!EDIT&&!DRAG)drawTimeline()});
window.addEventListener('beforeunload',function(){if(Object.keys(dirty).length)flush()});
})();
