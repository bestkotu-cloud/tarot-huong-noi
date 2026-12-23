"use strict";
const CFG = window.TAROT_CONFIG || {};
const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const sb = (!DEMO && window.supabase) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sigHash=str=>{let h=5381;for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))|0;return h;};
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const money = n => Number(n || 0).toLocaleString("vi-VN") + "đ";
const nowISO = () => new Date().toISOString();
let toastTimer=null;
function toast(msg){ const t=$("#toast");
 const b=$("#toastAction");
 if(b&&!b.hidden&&t.classList.contains("show"))return; // giữ nút Hoàn tác
 $("#toastText").textContent=msg;
 if(b)b.hidden=true;
 t.classList.add("show"); clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>t.classList.remove("show"),3600); }
function toastUndo(msg,onUndo){ const t=$("#toast"); $("#toastText").textContent=msg;
 const b=$("#toastAction"); b.textContent="Hoàn tác"; b.hidden=false;
 b.onclick=async()=>{t.classList.remove("show");try{await onUndo();toast("Đã hoàn tác.");}catch(e){toast(friendlyError(e));}};
 t.classList.add("show"); clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>{t.classList.remove("show");b.hidden=true;},7000); }
const confirmAction=msg=>window.confirm(msg);
const STATUS_VI={waiting:"Đang chờ",confirmed:"Đã xác nhận",serving:"Đang xem",
 pending:"Chờ xác nhận lịch",cancelled:"Đã hủy",done:"Đã xem",skipped:"Đã bỏ qua"};
const statusVi=(e)=> e&&e.type==="paid"&&e.status==="waiting" ? "Đang chờ bill" : (STATUS_VI[e&&e.status]||(e&&e.status)||"");
/* Không bao giờ hiện lỗi tiếng Anh thô cho khách/quản trị. */
function friendlyError(err){
 const m=String((err&&err.message)||err||"");
 if(/[àáâãèéêìíòóôõùúýăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(m))return m;
 if(/invalid login|invalid credentials/i.test(m))return "Đăng nhập không được: kiểm tra lại email/mật khẩu nhé.";
 if(/exclusion|overlap|duplicate|unique|conflict/i.test(m))return "Khung giờ này vừa có người đặt, bạn chọn khung khác nhé.";
 if(/quota|storage/i.test(m))return "Bộ nhớ trình duyệt đã đầy, bạn thử lại sau nhé.";
 if(/failed to fetch|network|load failed/i.test(m))return "Mạng đang chập chờn, bạn kiểm tra kết nối rồi thử lại nhé.";
 if(/free_once_used/i.test(m))return FREE_ONCE_MSG;
 if(/free_already_active/i.test(m))return "Bạn đã có một lượt hữu duyên đang chờ rồi, chờ tới lượt mình nhé.";
 if(/queue_closed/i.test(m))return "Hàng này vừa đóng, bạn chờ chủ kênh mở lại nhé.";
 if(/slot_blocked|slot_past/i.test(m))return "Khung giờ này vừa bị chặn hoặc đã qua giờ, bạn chọn khung khác nhé.";
 if(/package_unavailable/i.test(m))return "Gói này vừa ngừng bán, bạn tải lại trang và chọn gói khác nhé.";
 if(/row-level security|permission|not authorized|jwt/i.test(m))return "Chưa gửi được: hàng có thể vừa đóng, bạn đã có lượt đang chờ, hoặc tài khoản chưa có quyền. Bạn tải lại trang rồi thử lại nhé.";
 if(/payload|too large|413/i.test(m))return "Ảnh bill quá lớn, bạn chụp lại nhỏ hơn rồi gửi nhé.";
 return "Có lỗi xảy ra, bạn thử lại sau ít phút nhé.";
}
const localDateStr=(d=new Date())=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");

/* ---------- Đánh dấu riêng từng khách trên trình duyệt này ---------- */
const VISITOR_KEY="tarot-visitor-id", PROFILE_KEY="tarot-visitor-profile";
function visitorId(){
 let id=localStorage.getItem(VISITOR_KEY);
 if(!id){id=uid();localStorage.setItem(VISITOR_KEY,id);}
 return id;
}
const VISITOR_ID=visitorId();

/* ---------- Hữu duyên chỉ 1 lần / dấu vết chống lách ---------- */
const FREE_ONCE_MSG="bạn đã được hữu duyên rồi hãy năn nỉ reader hoặc chuyển sang xem mất phí nhé";
const normTikKey=v=>String(v||"").trim().toLowerCase().replace(/^@+/,"").replace(/[^a-z0-9._]/g,"");
const normNameKey=v=>String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase().replace(/[^a-z0-9]+/g," ").trim().replace(/\s+/g," ");
const dobDigits=v=>{const nums=String(v||"").match(/\d+/g)||[];
 if(nums.length>=3){let[a,b,c]=nums.map(Number);let y,m,d;
  if(String(nums[0]).length===4||a>31){y=a;m=b;d=c;}else{d=a;m=b;y=c<100?(c>30?1900+c:2000+c):c;}
  if(y>=1900&&y<=2100&&m>=1&&m<=12&&d>=1&&d<=31)
   return y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");}
 const yr=nums.find(x=>x.length===4&&Number(x)>=1900&&Number(x)<=2100);
 return yr?"y"+yr:"";};
const nameDobKey=(name,dob)=>{const n=normNameKey(name),d=dobDigits(dob);return n&&d?n+"|"+d:"";};
let _fpPromise=null;
async function deviceFingerprint(){
 if(_fpPromise)return _fpPromise;
 _fpPromise=(async()=>{
  const parts=[];
  try{const c=document.createElement("canvas");c.width=240;c.height=60;const x=c.getContext("2d");
   x.textBaseline="top";x.font="16px Arial";x.fillStyle="#f60";x.fillRect(10,10,80,30);
   x.fillStyle="#069";x.fillText("Tarot huong noi ✨",12,18);x.strokeStyle="rgba(120,40,200,.7)";
   x.beginPath();x.arc(180,30,22,0,6.3);x.stroke();parts.push(c.toDataURL());}catch(e){}
  try{const c=document.createElement("canvas");const gl=c.getContext("webgl")||c.getContext("experimental-webgl");
   if(gl){const ext=gl.getExtension("WEBGL_debug_renderer_info");
    parts.push(ext?gl.getParameter(ext.UNMASKED_VENDOR_WEBGL)+"|"+gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER));}}catch(e){}
  try{parts.push([screen.width,screen.height,screen.colorDepth,devicePixelRatio,
   Intl.DateTimeFormat().resolvedOptions().timeZone,navigator.language,
   (navigator.languages||[]).join(","),navigator.hardwareConcurrency||"",
   navigator.platform||"",navigator.maxTouchPoints||0,navigator.userAgent||""].join("|"));}catch(e){}
  const raw=parts.join("||")||navigator.userAgent||"unknown";
  try{const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(raw));
   return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");}
  catch(e){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<raw.length;i++){const ch=raw.charCodeAt(i);
   h1=Math.imul(h1^ch,2654435761);h2=Math.imul(h2^ch,1597334677);}
   return (h2>>>0).toString(16).padStart(8,"0")+(h1>>>0).toString(16).padStart(8,"0")+raw.length.toString(16).padStart(8,"0");}
 })();
 return _fpPromise;
}
let lastBlockedFree=null;
function showFreeOnceNotice(identity,scroll=true){
 if(identity)lastBlockedFree=identity;
 const box=$("#freeOnceNotice");if(!box)return;
 box.hidden=false;
 const st=$("#freePleaStatus");if(st&&!st.textContent)st.textContent="";
 if(scroll)box.scrollIntoView({behavior:"smooth",block:"center"});
}
function hideFreeOnceNotice(){const box=$("#freeOnceNotice");if(box)box.hidden=true;}
function identityMatches(a,b){
 if(!a||!b)return false;
 if(a.visitor_id&&b.visitor_id&&a.visitor_id===b.visitor_id)return true;
 if(a.device_fp&&b.device_fp&&a.device_fp===b.device_fp)return true;
 const ta=normTikKey(a.tiktok_name),tb=normTikKey(b.tiktok_name);
 if(ta&&tb&&ta===tb)return true;
 const ka=nameDobKey(a.display_name,a.dob),kb=nameDobKey(b.display_name,b.dob);
 return !!(ka&&kb&&ka===kb);
}
function demoFreeBlock(identity){
 demoReload();
 const allow=(demo.free_allowances||[]).find(a=>!a.consumed_at&&identityMatches(a,identity));
 if(allow)return {allow};
 const prior=demo.queue.filter(e=>e.type==="free"&&identityMatches(e,identity));
 if(prior.some(e=>e.status==="done"))return {blocked:"done"};
 if(prior.some(e=>["waiting","serving"].includes(e.status)))return {blocked:"active"};
 return {};
}

function saveProfile(d){
 const prof={};["display_name","partner_name","relationship","detail","tiktok_name","dob","partner_dob","topic"]
  .forEach(k=>{prof[k]=d[k]||"";});
 try{localStorage.setItem(PROFILE_KEY,JSON.stringify(prof));}catch(e){}
}
function prefillForms(){
 let prof={};try{prof=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}");}catch(e){}
 document.querySelectorAll("#freeForm,#paidForm,#privateForm").forEach(form=>{
  const topicEl=form.elements.namedItem("topic");
  if(topicEl&&prof.topic&&!topicEl.value)topicEl.value=prof.topic;
  if(topicEl&&topicEl.value)applyTopicFields(form,prof);});
 document.querySelectorAll(".form input,.form textarea,.form select").forEach(el=>{
  if(prof[el.name]&&!el.value&&el.dataset.touched!=="1")el.value=prof[el.name];});
}

/* ---------- Demo data (localStorage) ---------- */
const DEMO_KEY="tarot-huong-noi-demo-v1";
const seedPackages=[
 {id:"p1",name:"1 câu yes/no",price:15000,description:"Câu trả lời dạng yes/no",active:true,sort:1},
 {id:"p2",name:"1 câu chi tiết",price:30000,description:"Câu hỏi trả lời chi tiết hơn",active:true,sort:2},
 {id:"p3",name:"2 câu",price:50000,description:"Hai câu hỏi",active:true,sort:3},
 {id:"p4",name:"1 vấn đề (dưới 7 câu)",price:70000,description:"Đi sâu một vấn đề",active:true,sort:4},
 {id:"p5",name:"30 phút",price:100000,description:"Xem trong 30 phút",active:true,sort:5},
 {id:"p6",name:"40 phút",price:120000,description:"Xem trong 40 phút",active:true,sort:6}];
const defaultSettings={free_open:true,paid_open:true,tiktok_url:CFG.TIKTOK_URL||"",
 payment_text:"MB Bank: 64505997799\nNội dung chuyển khoản: tên TikTok của bạn",story:null,avg_minutes:5};
function demoLoad(){
 try{ const d=JSON.parse(localStorage.getItem(DEMO_KEY)); if(d&&d.packages){normalizeDemo(d);return d;} }catch(e){}
 const t=Date.now();
 const d={packages:seedPackages,settings:{...defaultSettings},blocked:[],bookings:[],page_views:[],
  queue:[
   {id:uid(),client_token:"demo-a",type:"free",status:"waiting",display_name:"Bạn mẫu A",partner_name:"",relationship:"Độc thân",topic:"love",tiktok_name:"@mau.a",dob:"1998",partner_dob:"",visitor_id:"demo-visitor-a",question:"Sắp tới tình duyên của mình thế nào?",note:"",package_id:null,bill_data:"",created_at:new Date(t-600000).toISOString(),confirmed_at:null},
   {id:uid(),client_token:"demo-b",type:"free",status:"waiting",display_name:"Bạn mẫu B",partner_name:"Bạn mẫu C",relationship:"Mập mờ",topic:"love",tiktok_name:"@mau.b",dob:"12/03/1998",partner_dob:"không nhớ",visitor_id:"demo-visitor-b",question:"Người ấy có thật lòng không?",note:"",package_id:null,bill_data:"",created_at:new Date(t-300000).toISOString(),confirmed_at:null}]};
 localStorage.setItem(DEMO_KEY,JSON.stringify(d)); return d;
}
function normalizeDemo(d){
 (d.packages||[]).forEach(p=>{if(p.deleted===undefined)p.deleted=false;});
 (d.queue||[]).forEach(e=>{e.manual_order=e.manual_order||0;e.admin_note=e.admin_note||"";e.topic=e.topic||"other";e.detail=e.detail||"";
  if(e.package_id&&e.price_snapshot==null){const pk=(d.packages||[]).find(x=>x.id===e.package_id);
   if(pk){e.price_snapshot=pk.price;e.package_name_snapshot=pk.name;}}});
 (d.bookings||[]).forEach(b=>{b.admin_note=b.admin_note||"";b.topic=b.topic||"other";b.detail=b.detail||"";
  if(b.package_id&&b.price_snapshot==null){const pk=(d.packages||[]).find(x=>x.id===b.package_id);
   if(pk){b.price_snapshot=pk.price+20000;b.package_name_snapshot=pk.name;}}});
 if(!Array.isArray(d.page_views))d.page_views=[];
 if(!Array.isArray(d.free_allowances))d.free_allowances=[];
 if(!Array.isArray(d.free_pleas))d.free_pleas=[];
 if(!d.settings)d.settings={...defaultSettings};
 if(d.settings.avg_minutes===undefined)d.settings.avg_minutes=5;
}
let demo = DEMO ? demoLoad() : null;
function demoSave(){
 try{localStorage.setItem(DEMO_KEY,JSON.stringify(demo));return;}
 catch(e){
  // Bộ nhớ demo đầy (thường do ảnh bill cũ): bỏ ảnh bill của lượt đã xong/bị bỏ qua rồi lưu lại.
  [...demo.queue,...demo.bookings].forEach(x=>{if(["done","skipped","cancelled"].includes(x.status))x.bill_data="";});
  try{localStorage.setItem(DEMO_KEY,JSON.stringify(demo));return;}catch(e2){}
  // Vẫn đầy: bỏ toàn bộ ảnh bill trong demo (chỉ mất ảnh xem thử, giữ nguyên hàng chờ/lịch).
  [...demo.queue,...demo.bookings].forEach(x=>{x.bill_data="";});
  try{localStorage.setItem(DEMO_KEY,JSON.stringify(demo));}
  catch(e3){console.warn("Demo storage full",e3);}
 }
}
/* Đọc lại dữ liệu demo từ localStorage mỗi lần tải: tab khách đang mở
   phải thấy thay đổi quản trị vừa bấm ở tab khác (vd hiển thị câu chuyện).
   Trước đây demo giữ bản cũ trong bộ nhớ nên polling không thấy gì mới. */
function demoReload(){
 try{const d=JSON.parse(localStorage.getItem(DEMO_KEY));
  if(d&&d.packages){normalizeDemo(d);demo=d;return;}}catch(e){}
 demo=demoLoad();
}

/* ---------- State ---------- */
let packages=[], settings={...defaultSettings}, publicQueue=[], blocked=[], publicSlots=[];
let adminQueue=[], adminBookings=[], adminBlocks=[], pageViews=[], freePleas=[], isAdmin=false, selectedSlot=null;
let forcePkgRender=false;
let adminSearch="",adminStatusFilter="",showCancelledBookings=false,chartDays=7;
let knownAdminIds=null,titleFlashTimer=null,baseTitle=document.title;

function servingOrder(list){
 const rank=e=> e.status==="serving"?0 : (e.type==="paid"&&e.status==="confirmed")?1 : 2;
 return list.filter(e=>["serving","confirmed","waiting"].includes(e.status) && !(e.type==="paid"&&e.status==="waiting"))
  .sort((a,b)=> rank(a)-rank(b) || (a.manual_order||0)-(b.manual_order||0) || String(a.confirmed_at||a.created_at).localeCompare(String(b.confirmed_at||b.created_at)));
}
const pkgName=id=>{const p=packages.find(x=>x.id===id);return p?`${p.name} — ${money(p.price)}`:"";};
const snapLabel=e=>e&&e.package_name_snapshot?`${e.package_name_snapshot} — ${money(e.price_snapshot||0)}`:(e&&e.package_id?pkgName(e.package_id):"");
/* ---------- Âm thanh báo (WebAudio, không cần file nhạc) ---------- */
let audioCtx=null,soundOn=localStorage.getItem("tarot-sound")==="1";
function beep(freqs,gap=160){try{
 audioCtx=audioCtx||new (window.AudioContext||window.webkitAudioContext)();
 if(audioCtx.state==="suspended")audioCtx.resume();
 freqs.forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain();
  o.frequency.value=f;o.type="sine";g.gain.setValueAtTime(.0001,audioCtx.currentTime+i*gap/1000);
  g.gain.exponentialRampToValueAtTime(.22,audioCtx.currentTime+i*gap/1000+.03);
  g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+i*gap/1000+.28);
  o.connect(g).connect(audioCtx.destination);
  o.start(audioCtx.currentTime+i*gap/1000);o.stop(audioCtx.currentTime+i*gap/1000+.32);});
}catch(e){}}
const SOUNDS={free:()=>[880],paid:()=>[880,1175,1568],booking:()=>[659,988],near:()=>[1047,1319]};
function playAlert(kind){if(soundOn)beep((SOUNDS[kind]||SOUNDS.free)());}
async function copyText(text,okMsg){
 try{await navigator.clipboard.writeText(text);toast(okMsg);return true;}
 catch(e){const ta=document.createElement("textarea");ta.value=text;ta.style.position="fixed";ta.style.opacity="0";
  document.body.appendChild(ta);ta.select();let ok=false;
  try{ok=document.execCommand("copy");}catch(err){}ta.remove();
  toast(ok?okMsg:"Bạn copy tay giúp mình nhé: "+text);return ok;}}
function zaloText(b){return `Chào ${b.display_name}, mình là Tarot hướng nội. Nhắc bạn lịch xem riêng ngày ${b.date.split("-").reverse().join("/")} lúc ${b.start_time} (${esc(b.duration)} phút). Tới giờ mình sẽ gọi/ghi âm qua Zalo số này nhé. Bạn chuẩn bị câu hỏi giúp mình nha!`;}
function csvCell(v){let t=String(v??"");if(/^[=+\-@\t\r]/.test(t))t="'"+t;
 return '"'+t.replace(/"/g,'""')+'"';}
function buildCsv(){
 const rows=[["Ngày","Tên","TikTok","Loại","Vấn đề","Tình trạng","Mô tả","Gói","Giá (đ)","Trạng thái","Câu hỏi"]];
 const push=(when,name,tik,type,topic,statusText,detail,pkg,price,status,q)=>rows.push([when,name,tik,type,topicLabel(topic),statusText||"",detail||"",pkg,price||0,status,q||""]);
 [...adminQueue].sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)))
  .forEach(e=>push(vnDateKey(e.done_at||e.created_at),e.display_name,e.tiktok_name,
   e.type==="paid"?"Mất phí":"Hữu duyên",e.topic,e.relationship,e.detail,e.package_name_snapshot||"",e.price_snapshot||0,statusVi(e),e.question));
 [...adminBookings].sort((a,b)=>String(a.date).localeCompare(String(b.date)))
  .forEach(b=>push(b.date,b.display_name,b.tiktok_name,"Xem riêng",
   b.topic,b.relationship,b.detail,b.package_name_snapshot||"",b.price_snapshot||0,STATUS_VI[b.status]||b.status,b.question));
 return "\uFEFF"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n");
}
function revenueRows(){
 const rows=[];
 adminQueue.filter(e=>e.type==="paid"&&e.confirmed_at&&["confirmed","serving","done"].includes(e.status))
  .forEach(e=>rows.push({day:vnDateKey(e.confirmed_at||e.created_at),amount:e.price_snapshot||0}));
 adminBookings.filter(b=>["confirmed","done"].includes(b.status))
  .forEach(b=>rows.push({day:vnDateKey(b.confirmed_at||b.created_at),amount:b.price_snapshot||0}));
 return rows;
}
function todayStats(){
 const today=vnDateKey(new Date().toISOString());
 const q=adminQueue.filter(e=>vnDateKey(e.created_at)===today);
 const bk=adminBookings.filter(b=>vnDateKey(b.created_at)===today&&b.status!=="cancelled");
 return {free:q.filter(e=>e.type==="free").length,
  paid:q.filter(e=>e.type==="paid").length,private:bk.length,
  revenue:revenueRows().filter(r=>r.day===today).reduce((a,r)=>a+r.amount,0)};
}
function chartData(days){
 const out=[],rev=revenueRows();
 for(let i=days-1;i>=0;i--){const d=new Date(Date.now()-i*864e5);
  const key=vnDateKey(d.toISOString());
  out.push({day:key,label:key.slice(8)+"/"+key.slice(5,7),
   amount:rev.filter(r=>r.day===key).reduce((a,r)=>a+r.amount,0)});}
 return out;
}

/* ---------- Lịch sử đã xem của khách quay lại ---------- */
const normTik=v=>String(v||"").trim().toLowerCase().replace(/^@/,"");
const normPhone=v=>String(v||"").replace(/\D/g,"");
function doneHistoryRows(){
 return [...adminQueue.filter(e=>e.status==="done").map(e=>({kind:"queue",id:e.id,
   visitor_id:e.visitor_id,tiktok_name:e.tiktok_name,contact:"",when:e.done_at||e.created_at,type:e.type,display_name:e.display_name,dob:e.dob,device_fp:e.device_fp||""})),
  ...adminBookings.filter(b=>b.status==="done").map(b=>({kind:"booking",id:b.id,
   visitor_id:b.visitor_id,tiktok_name:b.tiktok_name,contact:b.contact,when:b.done_at||b.created_at,type:"private",display_name:b.display_name,dob:b.dob,device_fp:b.device_fp||""}))];
}
/* Đếm số lần đã được xem trước đây, khớp theo visitor_id, tên TikTok
   (bỏ @, không phân biệt hoa thường) hoặc SĐT/Zalo với lịch riêng.
   Chỉ tính lượt done, loại trừ chính lượt đang xét. */
let _histCache=null;
function historyIndex(){
 const key=adminQueue.length+":"+adminBookings.length+":"+
  adminQueue.reduce((a,e)=>a+(e.status==="done"?1:0),0)+":"+
  adminBookings.reduce((a,b)=>a+(b.status==="done"?1:0),0);
 if(_histCache&&_histCache.key===key)return _histCache;
 const byVisitor=new Map(),byTik=new Map(),byPhone=new Map(),byFp=new Map(),byNameDob=new Map();
 const add=(m,k,r)=>{if(!k)return;if(!m.has(k))m.set(k,[]);m.get(k).push(r);};
 for(const r of doneHistoryRows()){
  add(byVisitor,r.visitor_id,r);add(byTik,normTik(r.tiktok_name),r);
  const ph=normPhone(r.contact);if(ph.length>=9)add(byPhone,ph,r);
  add(byFp,r.device_fp,r);add(byNameDob,nameDobKey(r.display_name,r.dob),r);}
 _histCache={key,byVisitor,byTik,byPhone,byFp,byNameDob};return _histCache;
}
function historyCountFor(entry){
 if(!entry)return {count:0,last:null};
 const idx=historyIndex(),seen=new Map();
 const collect=list=>{(list||[]).forEach(r=>{if(r.id!==entry.id)seen.set(r.kind+":"+r.id,r);});};
 if(entry.visitor_id)collect(idx.byVisitor.get(entry.visitor_id));
 const tik=normTik(entry.tiktok_name);if(tik)collect(idx.byTik.get(tik));
 const phone=normPhone(entry.contact);if(phone.length>=9)collect(idx.byPhone.get(phone));
 if(entry.device_fp)collect(idx.byFp.get(entry.device_fp));
 const nd=nameDobKey(entry.display_name,entry.dob);if(nd)collect(idx.byNameDob.get(nd));
 const hits=[...seen.values()];
 const last=hits.map(r=>r.when).filter(Boolean).sort().pop()||null;
 return {count:hits.length,last,freeCount:hits.filter(r=>r.type==="free").length};
}
function historyBadge(entry){
 const h=historyCountFor(entry);
 const freePill=h.freeCount?` <span class="pill free-once-pill">Đã hữu duyên ${h.freeCount} lần</span>`:"";
 if(!h.count)return freePill;
 const when=h.last?` · gần nhất ${vnDateKey(h.last).split("-").reverse().join("/")}`:"";
 return freePill+` <span class="pill history-pill">Đã xem ${h.count} lần trước${esc(when)}</span>`;
}
/* ---------- Thống kê truy cập trang (không lưu IP/trình duyệt) ---------- */
async function recordPageView(){
 if(location.hash==="#admin")return; // không tính lượt quản trị vào traffic khách
 const last=Number(localStorage.getItem("tarot-last-pageview")||0);
 if(Date.now()-last<30*60*1000)return; // mỗi khách 1 lượt / 30 phút
 try{localStorage.setItem("tarot-last-pageview",String(Date.now()));}catch(e){}
 const row={visitor_id:VISITOR_ID,path:"customer",created_at:nowISO()};
 if(DEMO){demoReload();demo.page_views.push(row);demoSave();}
 else if(sb){await sb.from("page_views").insert({visitor_id:row.visitor_id,path:row.path});}
}
function trafficStats(){
 const today=vnDateKey(new Date().toISOString());
 const since7=vnDateKey(new Date(Date.now()-6*864e5).toISOString());
 const inRange=(day,from)=>day>=from&&day<=today;
 const views=pageViews.map(v=>({day:vnDateKey(v.created_at),visitor:v.visitor_id}));
 const vToday=views.filter(v=>v.day===today),v7=views.filter(v=>inRange(v.day,since7));
 const joinsToday=adminQueue.filter(e=>vnDateKey(e.created_at)===today).length
  +adminBookings.filter(b=>vnDateKey(b.created_at)===today&&b.status!=="cancelled").length;
 const paidToday=adminQueue.filter(e=>e.type==="paid"&&vnDateKey(e.created_at)===today).length
  +adminBookings.filter(b=>vnDateKey(b.created_at)===today&&b.status!=="cancelled").length;
 return {viewsToday:vToday.length,
  uniqueToday:new Set(vToday.map(v=>v.visitor)).size,
  views7:v7.length,unique7:new Set(v7.map(v=>v.visitor)).size,
  joinsToday,conversion:vToday.length?Math.round(joinsToday/vToday.length*1000)/10:0,
  paidRatio:joinsToday?Math.round(paidToday/joinsToday*1000)/10:0};
}
function trafficChartData(days){
 const counts=new Map();
 for(const v of pageViews){const k=vnDateKey(v.created_at);counts.set(k,(counts.get(k)||0)+1);}
 const out=[];
 for(let i=days-1;i>=0;i--){const key=vnDateKey(new Date(Date.now()-i*864e5).toISOString());
  out.push({day:key,label:key.slice(8)+"/"+key.slice(5,7),amount:counts.get(key)||0});}
 return out;
}

/* ---------- Stars / constellations ---------- */
(function stars(){
 const c=$("#stars"),x=c.getContext("2d");let W,H,pts=[];
 function resize(){W=c.width=innerWidth;H=c.height=innerHeight;
  const n=Math.min(W<640?60:110,Math.floor(W*H/16000));
  pts=Array.from({length:n},()=>({x:Math.random()*W,y:Math.random()*H,r:Math.random()*1.4+.4,
   vx:(Math.random()-.5)*.12,vy:(Math.random()-.5)*.12,ph:Math.random()*6.28}));}
 resize();addEventListener("resize",resize);
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 (function frame(t){
  x.clearRect(0,0,W,H);
  for(const p of pts){p.x+=p.vx;p.y+=p.vy;
   if(p.x<0||p.x>W)p.vx*=-1; if(p.y<0||p.y>H)p.vy*=-1;}
  for(let i=0;i<pts.length;i++)for(let j=i+1;j<pts.length;j++){
   const a=pts[i],b=pts[j],d=Math.hypot(a.x-b.x,a.y-b.y);
   if(d<125){x.strokeStyle=`rgba(255,255,255,${(1-d/125)*.22})`;x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);x.stroke();}}
  for(const p of pts){const tw=.55+.45*Math.sin(t/900+p.ph);
   x.fillStyle=`rgba(255,255,255,${tw})`;x.beginPath();x.arc(p.x,p.y,p.r,0,6.29);x.fill();}
  if(!reduced)requestAnimationFrame(frame);
 })(0);
})();

/* ---------- Forms ---------- */
const DOB_PH="VD: 12/03/1998, hoặc chỉ năm 1998, không nhớ thì ghi không nhớ";
/* Form chọn vấn đề TRƯỚC, trường bên dưới đổi theo vấn đề:
   tình yêu mới có người ấy/tình trạng mối quan hệ; công việc/học tập
   không còn hiện "người ấy/độc thân" gây khó hiểu cho khách.
   Lưu trữ: relationship = tình trạng theo vấn đề, detail = mô tả
   công việc/ngành học/vấn đề (cột mới), partner_* chỉ dùng tình yêu. */
const TOPIC_FORM={
 love:{statusLabel:"Tình trạng mối quan hệ",statuses:["Độc thân","Mập mờ","Đang có người yêu","Đã kết hôn","Đang ly thân","Đã chia tay","Khác"],
  noteLabel:"Ghi chú thêm",notePh:"VD: quen nhau 2 năm, đang yêu xa, mới cãi nhau tuần trước…",
  questionPh:"VD: Người ấy có thật lòng với mình không? Sắp tới hai đứa thế nào?"},
 work:{statusLabel:"Tình trạng công việc",statuses:["Đang có công việc","Thất nghiệp","Đang tìm việc","Tự kinh doanh","Đang đi học","Đang du học","Khác"],
  detailLabel:"Mô tả công việc của bạn",detailPh:"VD: nhân viên văn phòng, làm sale 3 năm, đang muốn chuyển ngành…",
  noteLabel:"Ghi chú thêm",notePh:"VD: làm ở công ty hiện tại 2 năm, lương chưa tăng, đang phân vân nghỉ việc…",
  questionPh:"VD: Mình có nên nghỉ việc/chuyển việc trong thời gian tới không?"},
 study:{statusLabel:"Tình trạng học tập",statuses:["Đang học cấp 3","Đang học đại học/cao đẳng","Đang du học","Đang ôn thi","Đã tốt nghiệp","Khác"],
  detailLabel:"Ngành / trường / hướng học của bạn",detailPh:"VD: học marketing năm 3, đang phân vân du học hay đi làm…",
  noteLabel:"Ghi chú thêm",notePh:"VD: còn 1 năm nữa tốt nghiệp, dự định thi chứng chỉ, muốn đi nước ngoài…",
  questionPh:"VD: Mình có hợp với ngành đang học không? Có nên đi du học không?"},
 other:{statusLabel:"Tình trạng hiện tại của bạn",statuses:[],
  detailLabel:"Mô tả vấn đề của bạn",detailPh:"Bạn mô tả ngắn gọn hoàn cảnh hiện tại để chủ kênh hiểu đúng câu hỏi…",
  noteLabel:"Ghi chú thêm",notePh:"Thông tin thêm giúp chủ kênh hiểu rõ hơn (không bắt buộc)…",
  questionPh:"Bạn ghi câu hỏi muốn xem tại đây…"}};
function topicFieldsHtml(topic){
 const cfg=TOPIC_FORM[topic];
 if(!cfg)return `<div class="topic-prompt"><strong>Bước 1: chọn vấn đề cần xem ở trên.</strong>
  <span>Chọn xong, form sẽ hiện đúng phần thông tin của vấn đề đó.</span></div>`;
 let html="";
 if(topic==="love")html+=`
  <label>Họ tên người ấy (nếu có)<input name="partner_name" maxlength="80" autocomplete="off"></label>
  <label>Ngày tháng năm sinh của người ấy (nếu nhớ)<input name="partner_dob" maxlength="40" placeholder="${DOB_PH}"></label>`;
 if(cfg.statuses.length){
  html+=`<label>${cfg.statusLabel} *<select name="relationship" required>
   <option value="">— Chọn tình trạng —</option>
   ${cfg.statuses.map(x=>`<option value="${x==="Khác"?"__custom":esc(x)}">${esc(x)}</option>`).join("")}</select></label>
  <label class="relationship-custom" hidden>Tình trạng của bạn (tự ghi) *
   <input name="relationship_custom" maxlength="160" placeholder="Bạn ghi tình trạng của mình…"></label>`;
 }else{
  html+=`<label>${cfg.statusLabel} *<input name="relationship" required maxlength="160"
   placeholder="VD: đang phân vân một quyết định lớn…"></label>`;
 }
 if(cfg.detailLabel)html+=`<label class="topic-detail">${cfg.detailLabel}
  <textarea name="detail" rows="2" maxlength="400" placeholder="${esc(cfg.detailPh)}"></textarea></label>`;
 return html;
}
function applyTopicFields(form,preset={}){
 if(!form)return;
 const topicEl=form.elements.namedItem("topic");if(!topicEl)return;
 const topic=topicEl.value,cfg=TOPIC_FORM[topic];
 const cur={};
 ["partner_name","partner_dob","relationship","relationship_custom","detail"].forEach(k=>{
  const el=form.elements.namedItem(k);if(el&&el.value)cur[k]=el.value;});
 const vals={...cur,...Object.fromEntries(Object.entries(preset||{})
  .filter(([k,v])=>v!==undefined&&v!==null&&v!==""))};
 const box=form.querySelector(".topic-fields");
 if(box)box.innerHTML=topicFieldsHtml(topic);
 const setVal=(k,v)=>{const el=form.elements.namedItem(k);if(el&&v!==undefined)el.value=v;};
 if(topic==="love"){setVal("partner_name",vals.partner_name||"");
  setVal("partner_dob",vals.partner_dob||"");}
 const relEl=form.elements.namedItem("relationship");
 // Tình trạng của vấn đề cũ (vd "Độc thân") không mang sang vấn đề mới.
 const knownStatuses=Object.values(TOPIC_FORM).flatMap(c=>c.statuses||[]);
 if(vals.relationship&&cfg&&cfg.statuses.length&&!cfg.statuses.includes(vals.relationship)
    &&knownStatuses.includes(vals.relationship))delete vals.relationship;
 if(relEl&&vals.relationship){
  if(cfg&&cfg.statuses.length&&!cfg.statuses.includes(vals.relationship)
     &&vals.relationship!=="__custom"){
   relEl.value="__custom";setVal("relationship_custom",vals.relationship);
  }else relEl.value=vals.relationship;
 }
 if(vals.relationship_custom)setVal("relationship_custom",vals.relationship_custom);
 setVal("detail",vals.detail||"");
 const customWrap=form.querySelector(".relationship-custom");
 if(customWrap)customWrap.hidden=!(relEl&&relEl.value==="__custom");
 const q=form.elements.namedItem("question"),note=form.elements.namedItem("note");
 if(q)q.placeholder=cfg?cfg.questionPh:"Chọn vấn đề ở trên rồi ghi câu hỏi tại đây…";
 if(note)note.placeholder=cfg?cfg.notePh:"";
 const noteLabel=form.querySelector("[data-note-label]");
 if(noteLabel)noteLabel.textContent=cfg?cfg.noteLabel:"Ghi chú thêm";
 form.classList.toggle("topic-chosen",!!cfg);
}
function normalizePerson(d){
 if(!d||d.topic===undefined)return d;
 if(d.relationship==="__custom")d.relationship=(d.relationship_custom||"").trim();
 delete d.relationship_custom;
 if(d.topic!=="love"){d.partner_name="";d.partner_dob="";}
 else{d.partner_name=d.partner_name||"";d.partner_dob=d.partner_dob||"";}
 d.detail=d.topic==="love"?"":(d.detail||"");
 return d;
}
document.addEventListener("change",e=>{
 const el=e.target;
 if(!el||!el.name)return;
 if(el.name==="topic"&&el.closest("form")){
  applyTopicFields(el.closest("form"));
  // Chọn vấn đề ở một tab thì hai form còn lại theo cùng vấn đề,
  // khách chuyển tab không phải chọn lại và không thấy trường lạc đề.
  if(["freeForm","paidForm","privateForm"].includes(el.closest("form").id)){
   ["freeForm","paidForm","privateForm"].forEach(fid=>{
    const f=document.getElementById(fid);
    if(!f||f===el.closest("form"))return;
    const t=f.elements.namedItem("topic");
    if(t&&t.value!==el.value){t.value=el.value;applyTopicFields(f);}});}}
 if(el.name==="relationship"&&el.closest("form")){
  const wrap=el.closest("form").querySelector(".relationship-custom");
  if(wrap){wrap.hidden=el.value!=="__custom";
   if(!wrap.hidden)wrap.querySelector("input")?.focus();}}
});
function personFields(prefix,extra=""){
 return `
 <label class="topic-first">Bước 1 · Vấn đề cần xem *<select name="topic" required>
  <option value="">— Chọn vấn đề trước —</option>
  <option value="love">❤️ Tình yêu</option>
  <option value="work">💼 Công việc</option>
  <option value="study">🎓 Học tập</option>
  <option value="other">✨ Khác</option></select></label>
 <label>Họ tên của bạn *<input name="display_name" required maxlength="80" autocomplete="name"></label>
 <label>Ngày tháng năm sinh của bạn<input name="dob" maxlength="40" placeholder="${DOB_PH}"></label>
 <label>Tên kênh TikTok *<input name="tiktok_name" required maxlength="80" placeholder="@tenkenh"></label>
 <div class="topic-fields">${topicFieldsHtml("")}</div>
 <label>Câu hỏi *<textarea name="question" required rows="3" maxlength="600"></textarea></label>
 <label><span data-note-label>Ghi chú thêm</span><textarea name="note" rows="2" maxlength="400"></textarea></label>${extra}`;
}
function packageOptions(privateMode){
 const list=packages.filter(p=>p.active&&!p.deleted);
 if(!list.length)return `<option value="">Đang cập nhật bảng giá</option>`;
 return list.map(p=>
  `<option value="${esc(p.id)}">${esc(p.name)} — ${money(p.price+(privateMode?20000:0))}${privateMode?" (đã gồm +20k xem riêng)":""}</option>`).join("");
}
/* QR + số tài khoản nằm ngay trên ô gửi ảnh bill trong form mất phí. */
function payBoxHtml(){
 return `<div class="paybox"><h3>Thanh toán</h3><p class="payment-text">${esc(settings.payment_text||defaultSettings.payment_text)}</p>
 <img class="qr" src="qr-thanh-toan.png" alt="Mã QR chuyển khoản MB Bank">
 <p class="muted">Quét mã hoặc chuyển khoản theo số trên, ghi nội dung là tên TikTok của bạn, rồi gửi ảnh bill ngay bên dưới.</p></div>`;
}
const honeypotHtml=`<label class="hp-field" aria-hidden="true">Website<input name="website_hp" tabindex="-1" autocomplete="off"></label>`;
const turnstileHtml=CFG.TURNSTILE_SITE_KEY?`<div class="turnstile-box"></div>`:"";
function renderTurnstile(){
 if(!CFG.TURNSTILE_SITE_KEY)return;
 const draw=()=>document.querySelectorAll(".turnstile-box").forEach(el=>{
  if(el.dataset.done||!window.turnstile)return;el.dataset.done="1";
  window.turnstile.render(el,{sitekey:CFG.TURNSTILE_SITE_KEY});});
 if(window.turnstile){draw();return;}
 if(!document.querySelector('script[src*="challenges.cloudflare.com"]')){
  const sc=document.createElement("script");
  sc.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  sc.async=true;sc.onload=draw;document.head.appendChild(sc);}
}
function checkAntiSpam(form){
 const hp=form.querySelector('input[name=website_hp]');
 if(hp&&hp.value)throw new Error("Bạn gửi lại giúp mình nhé.");
 const last=Number(localStorage.getItem("tarot-last-submit")||0);
 if(Date.now()-last<10000)throw new Error("Bạn vừa gửi xong, chờ vài giây rồi gửi tiếp nhé.");
 if(CFG.TURNSTILE_SITE_KEY){
  const tok=form.querySelector('input[name="cf-turnstile-response"]');
  if(!tok||!tok.value)throw new Error("Bạn hoàn thành bước xác minh chống spam giúp mình nhé.");}
}
function markSubmitted(){try{localStorage.setItem("tarot-last-submit",String(Date.now()));}catch(e){}}
function buildForms(){
 // Giữ lại nội dung khách đang nhập dở khi form được dựng lại (vd quản trị sửa giá).
 const saved={},savedChecked={};
 document.querySelectorAll("#freeForm [name],#paidForm [name],#privateForm [name]").forEach(el=>{
  if(el.type==="checkbox")savedChecked[el.closest("form").id+":"+el.name]=el.checked;
  else if(el.type!=="file"&&el.value)saved[el.closest("form").id+":"+el.name]=el.value;});
 $("#freeForm").innerHTML=personFields("free")+
  `<label class="check follow-check"><input type="checkbox" name="follow_done"><span class="check-text">Mình đã follow kênh và thả tim trên live</span><span class="check-state" aria-hidden="true"></span></label>`+
  honeypotHtml+turnstileHtml+`<button class="btn btn-primary" type="submit">Vào hàng hữu duyên</button>`;
 $("#paidForm").innerHTML=
  `<label>Chọn gói *<select name="package_id" required>${packageOptions(false)}</select></label>`+
  personFields("paid",payBoxHtml()+`<label>Ảnh bill chuyển khoản *<input name="bill" type="file" accept="image/*" required></label>`)+
  honeypotHtml+turnstileHtml+`<button class="btn btn-primary" type="submit">Gửi bill & xếp hàng ưu tiên</button>`;
 const today=localDateStr();
 const maxDate=localDateStr(new Date(Date.now()+90*864e5));
 $("#privateForm").innerHTML=
  `<label>Chọn gói *<select name="package_id" id="pvPackage" required>${packageOptions(true)}</select></label>
   <label>Ngày xem *<input name="date" id="pvDate" type="date" min="${today}" max="${maxDate}" value="${today}" required></label>
   <label>Khung giờ *<select name="window" id="pvWindow"><option value="01:00-04:00">01:00–04:00 sáng</option><option value="19:00-21:00">19:00–21:00</option></select></label>
   <label>Thời lượng *<select name="duration" id="pvDuration"><option>30</option><option>45</option><option>60</option></select></label>
   <div><p class="muted">Giờ bắt đầu còn trống (khung mờ là đã có người đặt hoặc chủ kênh bận):</p><div id="pvSlots" class="slots"></div></div>`+
  personFields("pv",`
   <label>Số điện thoại / Zalo để liên hệ *<input name="contact" required maxlength="40" inputmode="tel" placeholder="Số Zalo nhận gọi hoặc ghi âm"></label>`+payBoxHtml()+`
   <label>Ảnh bill chuyển khoản *<input name="bill" type="file" accept="image/*" required></label>`)+
  honeypotHtml+turnstileHtml+`<button class="btn btn-primary" type="submit">Đặt lịch xem riêng</button>`;
 ["pvDate","pvWindow","pvDuration"].forEach(id=>$("#"+id).addEventListener("change",()=>{selectedSlot=null;renderSlots();}));
 ["freeForm","paidForm","privateForm"].forEach(fid=>{
  const form=document.getElementById(fid);if(!form)return;
  const preset={};Object.entries(saved).forEach(([k,v])=>{
   if(k.startsWith(fid+":"))preset[k.slice(fid.length+1)]=v;});
  const topicEl=form.elements.namedItem("topic");
  if(topicEl&&preset.topic)topicEl.value=preset.topic;
  if(topicEl&&topicEl.value)applyTopicFields(form,preset);});
 document.querySelectorAll("#freeForm [name],#paidForm [name],#privateForm [name]").forEach(el=>{
  const k=el.closest("form").id+":"+el.name;
  if(el.type==="checkbox"){if(savedChecked[k])el.checked=true;return;}
  const v=saved[k];if(v)el.value=v;});
 prefillForms();
 renderSlots();renderTurnstile();
}
function formData(form){const o={};new FormData(form).forEach((v,k)=>{if(!["bill","website_hp","cf-turnstile-response"].includes(k))o[k]=String(v).trim();});return normalizePerson(o);}
function fileToDataURL(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file);});}
// DEMO lưu bill trong localStorage (giới hạn ~5MB) nên nén ảnh nhỏ lại trước khi lưu,
// tránh lỗi "exceeded the quota" khi khách gửi ảnh bill chụp màn hình dung lượng lớn.
async function compressBill(file,max=1200){
 try{
  const url=URL.createObjectURL(file);
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
  if(img.width>9000||img.height>9000)throw new Error("too-big-pixels");
  const scale=Math.min(1,max/Math.max(img.width,img.height));
  const c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  URL.revokeObjectURL(url);
  return c.toDataURL("image/jpeg",0.72);
 }catch(e){return "";}
}
function validateBill(file){
 if(!file)throw new Error("Bạn gửi kèm ảnh bill nhé.");
 const okType=["image/jpeg","image/png","image/webp","image/heic","image/heif"].includes(file.type)
  ||/\.(jpe?g|png|webp|heic|heif)$/i.test(file.name||"");
 if(file.type&&!okType)throw new Error("Ảnh bill phải là ảnh JPG/PNG/WebP nhé. Ảnh HEIC của iPhone bạn chụp màn hình lại rồi gửi giúp mình.");
 if(file.size>10*1024*1024)throw new Error("Ảnh bill quá lớn (trên 10MB), bạn chụp lại nhỏ hơn nhé.");
}
async function uploadBill(file,token){
 validateBill(file);
 if(DEMO) return await compressBill(file,900);
 // Nén bill trước khi tải lên Supabase để tiết kiệm dung lượng miễn phí.
 const dataUrl=await compressBill(file,1200);
 let body=file,ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
 if(dataUrl){body=await (await fetch(dataUrl)).blob();ext="jpg";}
 else if(file.size>5*1024*1024||!/\.(jpe?g|png|webp)$/i.test(file.name||""))
  throw new Error("Ảnh bill này trang chưa đọc được (có thể là HEIC hoặc quá lớn). Bạn chụp màn hình bill rồi gửi lại giúp mình nhé.");
 const path=`${token}/bill-${Date.now()}.${ext}`;
 const {error}=await sb.storage.from("bills").upload(path,body,{contentType:body.type||file.type});
 if(error) throw error; return path;
}

/* ---------- Load data ---------- */
let loadFailed=false,lastPkgSig="";
async function loadPublic(){
 if(DEMO){demoReload();
  packages=demo.packages; settings={...defaultSettings,...demo.settings};
  publicQueue=servingOrder(demo.queue); blocked=demo.blocked;
  publicSlots=demo.bookings.filter(b=>["pending","confirmed"].includes(b.status));
  loadFailed=false;
 }else{
  const fromDate=localDateStr(new Date(Date.now()-864e5));
  const [pk,st,pq,bl,ps]=await Promise.all([
   sb.from("packages").select("*").eq("active",true).order("sort"),
   sb.from("settings").select("*"),
   sb.from("public_queue").select("*"),
   sb.from("public_blocked_slots").select("*").gte("date",fromDate),
   sb.from("public_booking_slots").select("*").gte("date",fromDate)]);
  loadFailed=!!(pk.error||st.error||pq.error||bl.error||ps.error);
  if(pk.data)packages=pk.data;
  if(st.data){settings={...defaultSettings};st.data.forEach(r=>settings[r.key]=r.value);}
  if(pq.data)publicQueue=servingOrder(pq.data);
  if(bl.data)blocked=bl.data;
  if(ps.data)publicSlots=ps.data;
  const le=$("#loadError");if(le)le.hidden=!loadFailed;
 }
 renderCustomer();
 // Bảng giá đổi (hoặc lần tải đầu lỗi) thì dựng lại ô chọn gói,
 // trừ khi khách đã chọn ảnh bill (dựng lại sẽ mất file đã chọn).
 const pkgSig=packages.filter(x=>x.active&&!x.deleted).map(x=>x.id+":"+x.price+":"+x.name).join("|");
 if(pkgSig!==lastPkgSig){
  const hasBill=[...document.querySelectorAll('input[name=bill]')].some(i=>i.files&&i.files.length);
  if(!hasBill&&document.querySelector("#paidForm")){lastPkgSig=pkgSig;buildForms();renderCustomer(true);}
 }
}
let _adminLoadCount=0;
async function loadAdmin(){
 if(!isAdmin)return;
 _adminLoadCount++;
 const heavy=_adminLoadCount%6===1||["archive","stats","bookings"].includes(
  typeof adminTab!=="undefined"?adminTab:"live");
 if(DEMO){demoReload();adminQueue=demo.queue;adminBookings=demo.bookings;adminBlocks=demo.blocked;packages=demo.packages;pageViews=demo.page_views||[];freePleas=demo.free_pleas||[];}
 else{
  // Hàng đang chờ lấy hết; lượt đã xem lấy 500 lượt gần nhất cho mục lưu trữ.
  const [q,qa,b,ba,bl,pk,pv,pl]=await Promise.all([
   sb.from("queue_entries").select("*")
     .in("status",["waiting","confirmed","serving"]).order("created_at"),
   heavy?sb.from("queue_entries").select("*")
     .in("status",["done","skipped","cancelled"]).order("created_at",{ascending:false}).limit(500)
     :Promise.resolve({data:null}),
   sb.from("bookings").select("*")
     .in("status",["pending","confirmed"]).order("date").order("start_time"),
   heavy?sb.from("bookings").select("*").in("status",["done","cancelled"])
     .order("date",{ascending:false}).limit(500):Promise.resolve({data:null}),
   sb.from("blocked_slots").select("*").order("date"),
   sb.from("packages").select("*").order("sort"),
   heavy?sb.from("page_views").select("visitor_id,created_at")
     .gte("created_at",new Date(Date.now()-30*864e5).toISOString())
     .order("created_at",{ascending:false}).limit(5000):Promise.resolve({data:null}),
   sb.from("free_plea_requests").select("*").order("created_at",{ascending:false}).limit(100)]);
  const merge=(a,b)=>{const m=new Map();
   [...(a||[]),...(b||[])].forEach(x=>m.set(x.id,x));return [...m.values()];};
  // Lỗi một phần: giữ nguyên dữ liệu cũ, không làm biến mất hàng chờ
  // rồi chuông báo "khách mới" dồn dập ở lần tải sau.
  if(q.data)adminQueue=merge(q.data,qa.data||adminQueue.filter(
    e=>["done","skipped","cancelled"].includes(e.status)));
  else if(q.error||qa.error)console.warn("Chưa tải được hàng chờ quản trị");
  if(b.data)adminBookings=merge(b.data,ba.data||adminBookings.filter(
    x=>["done","cancelled"].includes(x.status)));
  else if(b.error||ba.error)console.warn("Chưa tải được lịch riêng quản trị");
  if(bl.data)adminBlocks=bl.data; if(pk.data)packages=pk.data;
  if(pv.data)pageViews=pv.data;
  if(pl&&pl.data)freePleas=pl.data;
 }
 renderAdmin();
}
let _refreshing=null,_refreshQueued=false;
async function refresh(){
 if(_refreshing){_refreshQueued=true;return _refreshing;}
 _refreshing=(async()=>{do{_refreshQueued=false;
   await loadPublic();await loadAdmin();await renderMy();await checkFreePleaStatus();
  }while(_refreshQueued);})().catch(()=>{});
 try{await _refreshing;}finally{_refreshing=null;}
}

/* ---------- Customer render ---------- */
let lastCustomerSig="";
function renderCustomer(force){
 const sig=packages.map(x=>[x.id,x.price,x.active,x.deleted,x.name,x.description].join(":")).join("|")+"#"+
  [settings.free_open,settings.paid_open,settings.tiktok_url,settings.payment_text,
   JSON.stringify(settings.story||null),settings.avg_minutes].join("|")+"#"+
  publicQueue.map(e=>[e.id,e.status,e.type,e.display_name].join(":")).join("|")+"#"+
  blocked.map(b=>b.date+b.window_label).join("|")+"#"+
  publicSlots.map(b=>b.date+b.start_time+b.duration).join("|")+"#"+loadFailed;
 if(!force&&sig===lastCustomerSig)return;
 lastCustomerSig=sig;
 $("#demoBadge").hidden=!DEMO;
 const rawUrl=settings.tiktok_url||CFG.TIKTOK_URL||"#";
 const url=/^https:\/\/(www\.)?tiktok\.com\//.test(rawUrl)?rawUrl:"#";
 $("#tiktokBtn").href=url; $("#myLiveBtn").href=url;
 document.querySelectorAll(".follow-link").forEach(a=>a.href=url);
 document.querySelectorAll(".payment-text").forEach(el=>
  el.textContent=settings.payment_text||defaultSettings.payment_text);
 const priceHtml=packages.filter(p=>p.active&&!p.deleted).map(p=>
  `<div class="price"><span>${esc(p.name)}${p.description?` <span class="muted">· ${esc(p.description)}</span>`:""}</span><b>${money(p.price)}</b></div>`).join("")
  ||"<p class='muted'>Bảng giá đang cập nhật.</p>";
 document.querySelectorAll(".price-list").forEach(el=>el.innerHTML=priceHtml);
 renderStory();
 $("#freeClosed").hidden=!!settings.free_open;
 $("#freeForm").querySelector("button[type=submit]").disabled=!settings.free_open;
 $("#paidClosed").hidden=!!settings.paid_open;
 $("#paidForm").querySelector("button[type=submit]").disabled=!settings.paid_open;
 const queueShown=publicQueue.slice(0,100);
 const queueHtml=queueShown.map((e,i)=>
  `<li><span class="num">${i+1}</span><span class="queue-name">${esc(e.display_name)}${e.status==="serving"?" · đang xem":""}</span>
   <span class="pill ${e.type==="paid"?"paid":""}">${e.type==="paid"?"Mất phí":"Hữu duyên"}</span></li>`).join("")
  +(publicQueue.length>queueShown.length?`<li class="muted">… và ${publicQueue.length-queueShown.length} người nữa đang chờ</li>`:"");
 $("#queueEmpty").hidden=publicQueue.length>0;
 $("#publicQueue").innerHTML=queueHtml;
 const qt=$("#publicQueueTab"),qe=$("#queueEmptyTab");
 if(qt)qt.innerHTML=queueHtml;
 if(qe){qe.hidden=publicQueue.length>0;qe.textContent="Chưa có ai trong hàng chờ.";}
 if(!publicQueue.length)$("#queueEmpty").textContent=loadFailed
  ?"Chưa tải được hàng chờ (mạng chập chờn), trang sẽ tự thử lại.":"Chưa có ai trong hàng chờ.";
 if($("#pvSlots"))renderSlots();
}
/* Câu chuyện hiển thị: chỉ hiện đúng phần quản trị đã tích chọn.
   settings.story = {name,relationship,question,note,fields:{name,relationship,question,note}}
   (bản cũ dùng story.text — vẫn đọc được để tương thích). */
function storyParts(story){
 if(!story)return null;
 const f=story.fields||{name:true,relationship:true,question:true,note:false};
 const parts={
  name:f.name?(story.name||""):"",
  relationship:f.relationship?(story.relationship||""):"",
  question:f.question?(story.question??story.text??""):"",
  note:f.note?(story.note||""):""};
 return Object.values(parts).some(v=>String(v).trim())?parts:null;
}
/* Thanh trạng thái trong quản trị: LUÔN hiện nút ẩn khi đang có câu chuyện
   hiển thị, kể cả sau khi tải lại trang / polling vẽ lại / lượt đó đã xem
   xong hay bị bỏ qua. Gọi ngoài cơ chế chống vẽ lại (sig) để không bị sót. */
function updateStoryBar(){
 const bar=$("#storyStatusBar");if(!bar)return;
 const parts=storyParts(settings.story);
 bar.hidden=!parts;
 const nameEl=$("#storyStatusName");
 if(nameEl)nameEl.textContent=(parts&&parts.name)?` — ${parts.name}`:"";
}
function renderStory(){
 updateStoryBar();
 const parts=storyParts(settings.story);
 $("#storyCard").hidden=!parts;
 if(!parts)return;
 const set=(id,val)=>{const el=$(id);el.textContent=val;el.hidden=!String(val).trim();};
 set("#storyName",parts.name);set("#storyStatus",parts.relationship);
 set("#storyText",parts.question);set("#storyNote",parts.note);
}
let pendingStory=null;
function openStoryChooser(entry){
 pendingStory={...entry,note:[entry.detail,entry.note].filter(Boolean).join("\n")};
 const cfg=TOPIC_FORM[entry.topic||"other"]||TOPIC_FORM.other;
 const rl=$("#storyRelationshipLabel");if(rl)rl.textContent=cfg.statusLabel;
 const nl=$("#storyNoteLabel");if(nl)nl.textContent=entry.detail?"Mô tả + ghi chú":"Ghi chú";
 $("#storyFieldName").checked=true;$("#storyFieldRelationship").checked=true;
 $("#storyFieldQuestion").checked=true;$("#storyFieldNote").checked=false;
 $("#storyChooser").hidden=false;
 updateStoryPreview();
 $("#storyChooser").scrollIntoView({behavior:"smooth",block:"start"});
}
function storyFieldsFromChooser(){
 return {name:$("#storyFieldName").checked,
  relationship:$("#storyFieldRelationship").checked,
  question:$("#storyFieldQuestion").checked,
  note:$("#storyFieldNote").checked};
}
function updateStoryPreview(){
 if(!pendingStory)return;
 const parts=storyParts({...pendingStory,fields:storyFieldsFromChooser()})||
  {name:"",relationship:"",question:"",note:""};
 const set=(id,val)=>{const el=$(id);el.textContent=val;el.hidden=!String(val).trim();};
 set("#storyPreviewName",parts.name);set("#storyPreviewStatus",parts.relationship);
 set("#storyPreviewText",parts.question);set("#storyPreviewNote",parts.note);
}
["storyFieldName","storyFieldRelationship","storyFieldQuestion","storyFieldNote"]
 .forEach(id=>$("#"+id).addEventListener("change",updateStoryPreview));
$("#storyCancel").addEventListener("click",()=>{
 pendingStory=null;$("#storyChooser").hidden=true;});
$("#storyConfirm").addEventListener("click",async()=>{
 if(!pendingStory)return;
 const fields=storyFieldsFromChooser();
 if(!Object.values(fields).some(Boolean)){
  toast("Bạn tích chọn ít nhất 1 phần để hiển thị nhé.");return;}
 if(!storyParts({...pendingStory,fields})){
  toast("Phần bạn chọn đang trống, chọn phần có nội dung nhé.");return;}
 try{
  // Chỉ lưu đúng phần được tích chọn: bảng settings khách đọc được qua API,
  // lưu cả phần không chọn là lộ ghi chú/câu chuyện riêng của khách.
  await setSetting("story",{
   name:fields.name?(pendingStory.name||""):"",
   relationship:fields.relationship?(pendingStory.relationship||""):"",
   question:fields.question?(pendingStory.question||""):"",
   note:fields.note?(pendingStory.note||""):"",fields});
  pendingStory=null;$("#storyChooser").hidden=true;
  toast("Đã hiển thị cho mọi người. Khách mở link sẽ thấy ngay.");
 }catch(err){toast(friendlyError(err));}
});
/* Nút đọc câu chuyện: thanh đang hiển thị, phần đã chọn trong chooser,
   tạm dừng/đọc tiếp/dừng + tốc độ (lưu trên máy quản trị). */
(function wireTts(){
 const rate=$("#ttsRate");
 if(rate){rate.value=localStorage.getItem("tarot-tts-rate")||"1";
  rate.addEventListener("change",()=>{try{localStorage.setItem("tarot-tts-rate",rate.value);}catch(e){}
   toast("Tốc độ đọc sẽ áp dụng từ lần đọc tiếp theo.");});}
 const pause=$("#ttsPause");
 if(pause)pause.addEventListener("click",()=>{
  if(!("speechSynthesis" in window))return;
  if(speechSynthesis.paused)speechSynthesis.resume();else speechSynthesis.pause();
  updateTtsBar();});
 const stop=$("#ttsStop");if(stop)stop.addEventListener("click",stopTts);
 const voiceSel=$("#ttsVoice");
 if(voiceSel)voiceSel.addEventListener("change",()=>{
  try{localStorage.setItem("tarot-tts-voice",voiceSel.value);}catch(e){}
  refreshTtsVoices();});
 const test=$("#ttsTest");
 if(test)test.addEventListener("click",()=>speakText(
  "Xin chào, đây là giọng đọc tiếng Việt của Tarot hướng nội. Hôm nay bạn muốn hỏi về vấn đề gì?","nghe thử giọng"));
 setTimeout(()=>refreshTtsVoices(),0);
 const readBar=$("#readStoryBar");
 if(readBar)readBar.addEventListener("click",()=>{
  const parts=storyParts(settings.story);
  if(!parts){toast("Chưa có câu chuyện nào đang hiển thị.");return;}
  speakText([parts.name?`Khách ${parts.name}.`:"",parts.relationship?`Tình trạng: ${parts.relationship}.`:"",
   parts.question?`Câu chuyện: ${parts.question}`:"",parts.note?`Ghi chú: ${parts.note}`:""]
   .filter(Boolean).join(" "),"câu chuyện đang hiển thị");});
 const readSel=$("#storyRead");
 if(readSel)readSel.addEventListener("click",()=>{
  if(!pendingStory){toast("Chưa chọn câu chuyện nào.");return;}
  const parts=storyParts({...pendingStory,fields:storyFieldsFromChooser()});
  if(!parts){toast("Phần bạn chọn đang trống, chọn phần có nội dung nhé.");return;}
  speakText([parts.name?`Khách ${parts.name}.`:"",parts.relationship?`Tình trạng: ${parts.relationship}.`:"",
   parts.question?`Câu chuyện: ${parts.question}`:"",parts.note?`Ghi chú: ${parts.note}`:""]
   .filter(Boolean).join(" "),"phần đã chọn");});
})();
document.querySelector(".tabs").addEventListener("keydown",e=>{
 if(!["ArrowLeft","ArrowRight"].includes(e.key))return;
 const tabs=[...document.querySelectorAll(".tabs .tab")];
 const i=tabs.findIndex(t=>t.classList.contains("active"));
 const next=tabs[(i+(e.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length];
 next.focus();next.click();});
function activateCustomerTab(name){
 document.querySelectorAll(".tabs .tab").forEach(x=>{
  const on=x.dataset.tab===name;
  x.classList.toggle("active",on);x.setAttribute("aria-selected",on?"true":"false");});
 ["queue","free","paid","private"].forEach(k=>{
  const pane=$("#tab-"+k);if(!pane)return;
  const show=k===name;pane.hidden=!show;
  if(show){pane.classList.remove("pane-enter");void pane.offsetWidth;pane.classList.add("pane-enter");}
 });
}
/* Đặt xong là nhảy thẳng sang tab Hàng chờ để khách thấy vị trí của mình,
   không phải tự tìm. Thẻ "Lượt của bạn" được làm nổi bật vài giây. */
function showQueueAfterSubmit(){
 activateCustomerTab("queue");
 const card=$("#myCard");
 card.classList.remove("flash-highlight");void card.offsetWidth;
 card.classList.add("flash-highlight");
 setTimeout(()=>card.classList.remove("flash-highlight"),2600);
 card.scrollIntoView({behavior:"smooth",block:"start"});
}
document.querySelectorAll(".tabs .tab").forEach(t=>t.addEventListener("click",()=>activateCustomerTab(t.dataset.tab)));
const _pleaBtn=$("#freePleaBtn");if(_pleaBtn)_pleaBtn.addEventListener("click",submitFreePlea);
const _paidBtn=$("#freeOncePaidBtn");if(_paidBtn)_paidBtn.addEventListener("click",()=>activateCustomerTab("paid"));

/* Slots for private booking */
const toMin=s=>{const[a,b]=s.split(":").map(Number);return a*60+b;};
const toHHMM=m=>String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");
function slotTaken(date,start,dur,win){
 const s=toMin(start),e=s+dur;
 const today=localDateStr(),now=new Date();
 if(!date||date<today)return true;
 if(date===today&&s<=now.getHours()*60+now.getMinutes())return true; // giờ đã qua hôm nay
 if(blocked.some(b=>b.date===date&&(!b.window_label||b.window_label===win)))return true;
 return publicSlots.some(b=>b.date===date&&["pending","confirmed"].includes(b.status||"confirmed")&&
  s<toMin(b.start_time)+Number(b.duration)&&toMin(b.start_time)<e);
}
let _lastSlotSig="";
function renderSlots(){
 const box=$("#pvSlots");if(!box)return;
 const date=$("#pvDate").value,win=$("#pvWindow").value,dur=Number($("#pvDuration").value);
 if(selectedSlot&&slotTaken(date,selectedSlot,dur,win))selectedSlot=null;
 const slotSig=[date,win,dur,selectedSlot,
  publicSlots.map(b=>b.date+b.start_time+b.duration).join(","),
  blocked.map(b=>b.date+b.window_label).join(","),
  date===localDateStr()?Math.floor(Date.now()/60000):""].join("|");
 if(slotSig===_lastSlotSig&&box.innerHTML)return;
 _lastSlotSig=slotSig;
 const [a,b]=win.split("-");let html="",free=0;
 for(let m=toMin(a);m+dur<=toMin(b);m+=15){
  const t=toHHMM(m),taken=slotTaken(date,t,dur,win);
  if(!taken)free++;
  html+=`<button type="button" class="slot ${selectedSlot===t?"selected":""}" data-slot="${t}" ${taken?"disabled":""}>${t}</button>`;
 }
 box.innerHTML=(html||"<span class='muted'>Không còn khung phù hợp.</span>")+
  (free===0?"<p class='muted'>Khung này đã kín hoặc đã qua giờ, bạn chọn ngày/khung khác nhé.</p>":"");
 box.querySelectorAll(".slot:not(:disabled)").forEach(btn=>btn.addEventListener("click",()=>{
  selectedSlot=btn.dataset.slot;renderSlots();}));
}

/* ---------- My status ---------- */
/* Lượt của chính khách này: gắn với visitor_id của trình duyệt,
   người khác mở trang sẽ không thấy tiến trình của bạn. */
function myEntry(){
 try{const e=JSON.parse(localStorage.getItem("tarot-my-entry")||"null");
  if(e&&e.visitor_id===VISITOR_ID&&e.token)return e;}catch(err){}
 const legacy=localStorage.getItem("tarot-my-token");
 return legacy?{token:legacy,visitor_id:VISITOR_ID}:null;
}
const myToken=()=>{const e=myEntry();return e?e.token:null;};
function myBooking(){
 try{const b=JSON.parse(localStorage.getItem("tarot-my-booking")||"null");
  return (b&&b.visitor_id===VISITOR_ID)?b:null;}catch(e){return null;}
}
let _mySeq=0;
async function renderMy(){
 const seq=++_mySeq;
 const token=myToken(),booking=myBooking();
 if(!token&&!booking){$("#myCard").hidden=true;return;}
 $("#myCard").hidden=false;$("#myLiveBtn").hidden=true;
 $("#myWait").textContent="";
 renderMyHistory();
 if(booking&&!token){
  let status=booking.status||"pending";
  if(DEMO){const b=demo.bookings.find(x=>x.client_token===booking.token);if(b)status=b.status;}
  else if(booking.token){const {data,error}=await sb.rpc("get_my_booking_status",{p_token:booking.token});
   if(seq!==_mySeq)return;
   if(error){$("#myTitle").textContent="Lịch xem riêng của bạn";
    $("#myDetail").textContent="Chưa tải được trạng thái lịch (mạng chập chờn), trang sẽ tự thử lại.";
    $("#myPosition").textContent="";return;}
   if(data&&data[0])status=data[0].status;}
  $("#myTitle").textContent="Lịch xem riêng của bạn";
  $("#myDetail").textContent=`${booking.date} · ${booking.start_time} · ${booking.duration} phút · ${booking.package_name||""}`;
  $("#myWait").textContent="";
  const canEditB=["pending","confirmed"].includes(status);
  $("#myEdit").hidden=!canEditB;$("#myCancel").hidden=!canEditB;
  $("#myPosition").textContent=status==="confirmed"?"Lịch đã được xác nhận. Tới giờ chủ kênh sẽ gọi/ghi âm qua Zalo cho bạn."
   :status==="done"?"Lịch của bạn đã xem xong. Cảm ơn bạn!"
   :status==="cancelled"?"Lịch này đã bị hủy. Bạn đặt lại khung khác nhé."
   :(booking.before>0?`Đang chờ xác nhận bill. Có ${booking.before} người đặt trước bạn trong khung này.`:"Đang chờ xác nhận bill. Bạn là người đầu tiên trong khung này.");
  return;
 }
 let mine=null,pos=null;
 if(DEMO){mine=demo.queue.find(e=>e.client_token===token);
  const order=servingOrder(demo.queue);const i=order.findIndex(e=>e.client_token===token);pos=i>=0?i+1:null;}
 else{const {data,error}=await sb.rpc("get_my_status",{p_token:token});
  if(seq!==_mySeq)return;
  if(error){$("#myTitle").textContent="Lượt của bạn";
   $("#myDetail").textContent="Chưa tải được trạng thái lượt (mạng chập chờn), trang sẽ tự thử lại.";
   $("#myPosition").textContent="";return;}
  if(data&&data[0]){mine=data[0];pos=data[0].queue_position;}}
 if(!mine){$("#myTitle").textContent="Chưa tìm thấy lượt của bạn";$("#myDetail").textContent="Có thể lượt đã xem xong hoặc bị bỏ qua.";$("#myPosition").textContent="";$("#myWait").textContent="";
  $("#myEdit").hidden=true;$("#myCancel").hidden=true;return;}
 const canEditQ=["waiting","confirmed"].includes(mine.status);
 $("#myEdit").hidden=!canEditQ;$("#myCancel").hidden=!canEditQ;
 $("#myTitle").textContent=mine.type==="paid"?"Lượt xem chi tiết trên live":"Lượt hữu duyên";
 if(mine.status==="waiting"&&mine.type==="paid"){
  $("#myDetail").textContent="Đã nhận bill, đang chờ xác nhận. Xác nhận xong bạn sẽ nhảy lên trước hàng hữu duyên.";
  $("#myPosition").textContent="Đang chờ xác nhận bill";$("#myWait").textContent="";return;}
 if(mine.status==="serving"){$("#myDetail").textContent="";$("#myPosition").textContent="Đang tới lượt bạn rồi!";$("#myWait").textContent="";$("#myLiveBtn").hidden=false;return;}
 if(mine.status==="done"||mine.status==="skipped"){
  $("#myDetail").textContent=mine.status==="done"?"Lượt của bạn đã xem xong. Cảm ơn bạn!":"Lượt của bạn đã bị bỏ qua do vắng mặt.";
  $("#myPosition").textContent="";$("#myWait").textContent="";return;}
 $("#myDetail").textContent=pos?`Bạn đang ở vị trí số ${pos} trong hàng chờ.`:"";
 $("#myPosition").textContent=pos?(pos<=1?"Tới lượt bạn rồi!":`Còn ${pos-1} người nữa tới bạn`):"";
 $("#myLiveBtn").hidden=!(pos&&pos<=2);
 const avg=Number(settings.avg_minutes)||5;
 $("#myWait").textContent=pos&&pos>1?`Ước lượng chờ khoảng ${(pos-1)*avg} phút (mỗi lượt khoảng ${avg} phút, có thể nhanh/chậm hơn tùy live).`:"";
 maybeNearAlert(token,pos);
}
let alertOn=localStorage.getItem("tarot-near-alert")==="1";
function updateAlertBtn(){$("#myAlertToggle").textContent=alertOn?"Tắt chuông sắp tới lượt":"Bật chuông khi sắp tới lượt";}
function maybeNearAlert(token,pos){
 if(!alertOn||!pos||pos>2)return;
 const key="tarot-alerted-"+token+"-"+pos;
 if(sessionStorage.getItem(key))return;
 sessionStorage.setItem(key,"1");beep(SOUNDS.near());
 if(navigator.vibrate)navigator.vibrate([200,100,200]);
 toast("Sắp tới lượt bạn rồi, quay lại live nhé!");
}
$("#myAlertToggle").addEventListener("click",()=>{
 alertOn=!alertOn;localStorage.setItem("tarot-near-alert",alertOn?"1":"0");
 updateAlertBtn();if(alertOn){beep(SOUNDS.near());toast("Đã bật chuông. Còn 2 người nữa tới bạn, trang sẽ kêu và rung (Android).");}
});
updateAlertBtn();
async function renderMyHistory(){
 const el=$("#myHistory");if(!el)return;
 let count=0;
 try{
  let prof={};try{prof=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}");}catch(e){}
  if(DEMO){demoReload();
   const savedQ=adminQueue,savedB=adminBookings;
   adminQueue=demo.queue;adminBookings=demo.bookings;
   count=historyCountFor({id:"__me",visitor_id:VISITOR_ID,tiktok_name:prof.tiktok_name||""}).count;
   adminQueue=savedQ;adminBookings=savedB;}
  else if(sb){const {data}=await sb.rpc("get_my_view_count",
   {p_visitor:VISITOR_ID,p_tiktok:prof.tiktok_name||""});
   if(typeof data==="number")count=data;}
 }catch(e){}
 el.textContent=count>0?`Bạn đã được xem ${count} lần trước đây. Chào mừng bạn quay lại!`:"";
 el.hidden=!count;
}
let _mineBusy=false;
async function cancelMine(){
 if(_mineBusy)return;_mineBusy=true;
 try{await cancelMineInner();}finally{_mineBusy=false;}
}
async function cancelMineInner(){
 const booking=myBooking(),token=myToken();
 if(!confirmAction(booking&&!token?"Hủy lịch xem riêng của bạn?":"Hủy lượt xếp hàng của bạn?"))return;
 try{
  if(booking&&!token){
   if(DEMO){const b=demo.bookings.find(x=>x.client_token===booking.token);
    if(b){b.status="cancelled";b.done_at=nowISO();demoSave();}}
   else{const {data,error}=await sb.rpc("cancel_my_booking",{p_token:booking.token});
    if(error)throw error;if(!data)throw new Error("Không hủy được, lịch có thể đã xem xong hoặc đã hủy.");}
   localStorage.removeItem("tarot-my-booking");
  }else if(token){
   if(DEMO){const e=demo.queue.find(x=>x.client_token===token);
    if(e){e.status="cancelled";e.done_at=nowISO();demoSave();}}
   else{const {data,error}=await sb.rpc("cancel_my_entry",{p_token:token});
    if(error)throw error;if(!data)throw new Error("Không hủy được, lượt có thể đang xem hoặc đã xong.");}
   localStorage.removeItem("tarot-my-entry");localStorage.removeItem("tarot-my-token");
  }
  $("#myEditForm").hidden=true;await refresh();toast("Đã hủy lượt của bạn.");
 }catch(err){toast(friendlyError(err));}
}
$("#myCancel").addEventListener("click",cancelMine);
let _editSeq=0;
async function openEditMine(){
 if(_mineBusy)return;
 const seq=++_editSeq;
 const booking=myBooking(),token=myToken(),form=$("#myEditForm");
 let d=null;
 try{
  if(DEMO){const src=(booking&&!token)?demo.bookings.find(x=>x.client_token===booking.token)
    :demo.queue.find(x=>x.client_token===token);if(src)d={...src};}
  else{const {data,error}=await sb.rpc("get_my_details",{p_token:(booking&&!token)?booking.token:token});
   if(error)throw error;if(data&&data[0])d=data[0];}
 }catch(err){toast(friendlyError(err));return;}
 if(seq!==_editSeq)return;
 if(!d){toast("Chưa tìm thấy thông tin lượt của bạn.");return;}
 const isBooking=!!(booking&&!token);
 form.innerHTML=personFields("edit",isBooking?
  `<label>Số điện thoại / Zalo *<input name="contact" required maxlength="40" inputmode="tel"></label>`:"")+
  `<button class="btn btn-primary" type="submit">Lưu thông tin</button>
   <button class="btn btn-ghost" type="button" id="myEditCancel">Đóng</button>`;
 ["display_name","partner_name","relationship","detail","tiktok_name","dob","partner_dob","topic","question","note","contact"]
  .forEach(k=>{const el=form.elements.namedItem(k);if(el)el.value=d[k]||"";});
 applyTopicFields(form,d);
 ["partner_name","partner_dob","detail"].forEach(k=>{
  const el=form.elements.namedItem(k);if(el)el.value=d[k]||"";});
 form.hidden=false;form.scrollIntoView({behavior:"smooth"});
 $("#myEditCancel").addEventListener("click",()=>{form.hidden=true;});
 form.onsubmit=async e=>{e.preventDefault();if(_mineBusy)return;_mineBusy=true;
  const saveBtn=form.querySelector("button[type=submit]");if(saveBtn)saveBtn.disabled=true;
  const v=formData(form);
  try{validatePerson(v,isBooking);
   if(DEMO){const src=isBooking?demo.bookings.find(x=>x.client_token===booking.token)
     :demo.queue.find(x=>x.client_token===token);
    if(!src||["done","skipped","cancelled","serving"].includes(src.status))
     throw new Error("Lượt này không sửa được nữa.");
    Object.assign(src,v);demoSave();}
   else if(isBooking){const {data,error}=await sb.rpc("edit_my_booking",{p_token:booking.token,
     p_display_name:v.display_name,p_partner_name:v.partner_name||"",p_relationship:v.relationship,
     p_tiktok_name:v.tiktok_name,p_dob:v.dob||"",p_partner_dob:v.partner_dob||"",
     p_question:v.question,p_note:v.note||"",p_contact:v.contact,p_topic:v.topic||"other",p_detail:v.detail||""});
    if(error)throw error;if(!data)throw new Error("Lượt này không sửa được nữa.");}
   else{const {data,error}=await sb.rpc("edit_my_entry",{p_token:token,
     p_display_name:v.display_name,p_partner_name:v.partner_name||"",p_relationship:v.relationship,
     p_tiktok_name:v.tiktok_name,p_dob:v.dob||"",p_partner_dob:v.partner_dob||"",
     p_question:v.question,p_note:v.note||"",p_topic:v.topic||"other",p_detail:v.detail||""});
    if(error)throw error;if(!data)throw new Error("Lượt này không sửa được nữa.");}
   saveProfile(v);form.hidden=true;await refresh();toast("Đã lưu thông tin của bạn.");
  }catch(err){toast(friendlyError(err));}
  finally{_mineBusy=false;if(saveBtn)saveBtn.disabled=false;}};
}
$("#myEdit").addEventListener("click",openEditMine);
const siteUrl=()=>location.origin+location.pathname;
$("#siteUrlText").textContent="Link web: "+siteUrl();
$("#copySite").addEventListener("click",()=>copyText(siteUrl(),"Đã copy link web."));
$("#shareSite").addEventListener("click",async()=>{
 if(navigator.share){try{await navigator.share({title:"Tarot hướng nội",text:"Xếp hàng xem tarot cùng Tarot hướng nội",url:siteUrl()});return;}catch(e){}}
 copyText(siteUrl(),"Đã copy link web.");
});
$("#myClear").addEventListener("click",()=>{
 if(!confirmAction("Ẩn thẻ này sẽ quên lượt/ lịch trên trình duyệt này, bạn sẽ không xem được vị trí hay hủy/sửa nữa. Lượt trong hàng chờ vẫn còn. Bạn chắc chứ?"))return;
 localStorage.removeItem("tarot-my-token");
 localStorage.removeItem("tarot-my-entry");
 localStorage.removeItem("tarot-my-booking");$("#myCard").hidden=true;});


let _pleaSubmitting=false,_pleaFinal=false;
async function submitFreePlea(){
 if(_pleaSubmitting)return;_pleaSubmitting=true;
 const btn=$("#freePleaBtn");if(btn)btn.disabled=true;
 try{
 const msg=($("#freePleaMessage")||{}).value?.trim()||"";
 const st=$("#freePleaStatus");
 // Luôn dựng danh tính từ form HIỆN TẠI (khách có thể vừa sửa tên/TikTok)
 const d=formData($("#freeForm"));
 lastBlockedFree={visitor_id:VISITOR_ID,device_fp:await deviceFingerprint(),
  display_name:d.display_name||"",tiktok_name:d.tiktok_name||"",dob:d.dob||""};
 if(msg.length<3){if(st)st.textContent="Bạn viết ngắn gọn lời năn nỉ gửi reader nhé.";return;}
 try{
  let token=localStorage.getItem("tarot-free-plea-token")||uid();
  localStorage.setItem("tarot-free-plea-token",token);
  let status="pending";
  if(DEMO){demoReload();demo.free_pleas=demo.free_pleas||[];
   const existing=demo.free_pleas.find(p=>p.status==="pending"&&identityMatches(p,lastBlockedFree));
   const rejected=demo.free_pleas.find(p=>p.status==="rejected"&&identityMatches(p,lastBlockedFree)
    &&Date.now()-new Date(p.decided_at||p.created_at).getTime()<7*864e5);
   if(existing){existing.message=msg;existing.plea_token=token;status="pending";}
   else if(rejected){status="rejected";}
   else demo.free_pleas.push({id:uid(),plea_token:token,...lastBlockedFree,message:msg,
    status:"pending",created_at:nowISO(),decided_at:null});
   demoSave();}
  else{const {data,error}=await sb.rpc("submit_free_plea",{p_token:token,
    p_visitor:lastBlockedFree.visitor_id,p_device_fp:lastBlockedFree.device_fp,
    p_display_name:lastBlockedFree.display_name,p_tiktok:lastBlockedFree.tiktok_name,
    p_dob:lastBlockedFree.dob||"",p_message:msg});
   if(error)throw error;status=data||"pending";}
  if(st)st.textContent=status==="accepted"
   ?"Reader đã chấp nhận rồi, bạn đăng ký hữu duyên lại được 1 lần nhé!"
   :"Đã gửi yêu cầu năn nỉ reader. Bạn chờ reader duyệt nhé, trang sẽ tự cập nhật.";
  _pleaStatusShown=status;if(status!=="pending")_pleaFinal=true;
  toast("Đã gửi yêu cầu năn nỉ reader.");
 }catch(err){const st2=$("#freePleaStatus");if(st2)st2.textContent=friendlyError(err);toast(friendlyError(err));}
 }finally{_pleaSubmitting=false;
  setTimeout(()=>{if(btn)btn.disabled=false;},3000);}
}
let _pleaStatusShown="";
async function checkFreePleaStatus(){
 if(_pleaFinal)return;
 const token=localStorage.getItem("tarot-free-plea-token");if(!token)return;
 let status="";
 try{
  if(DEMO){demoReload();const p=(demo.free_pleas||[]).find(x=>x.plea_token===token);status=p?p.status:"";}
  else if(sb){const {data}=await sb.rpc("get_free_plea_status",{p_token:token});status=data||"";}
 }catch(e){return;}
 if(status&&status!=="pending")_pleaFinal=true;
 if(!status||status===_pleaStatusShown)return;
 _pleaStatusShown=status;
 const st=$("#freePleaStatus");
 if(status==="pending"){showFreeOnceNotice(lastBlockedFree,false);
  if(st)st.textContent="Yêu cầu năn nỉ của bạn đang chờ reader duyệt nhé.";}
 if(status==="accepted"){showFreeOnceNotice(lastBlockedFree,false);
  if(st)st.textContent="Reader đã chấp nhận rồi, bạn đăng ký hữu duyên lại được 1 lần nhé!";
  toast("Reader đã chấp nhận, bạn hữu duyên lại được 1 lần!");}
 if(status==="rejected"){showFreeOnceNotice(lastBlockedFree,false);
  if(st)st.textContent="Reader chưa chấp nhận lần này. Bạn chuyển sang xem mất phí nhé.";}
}
/* ---------- Submit flows ---------- */
function validatePerson(d,needContact){
 normalizePerson(d);
 if(!["love","work","study","other"].includes(d.topic||""))
  throw new Error("Bạn chọn vấn đề cần xem ở bước 1 trước nhé.");
 if(!d.display_name)throw new Error("Bạn nhập họ tên của bạn nhé.");
 if(!d.relationship)throw new Error("Bạn chọn hoặc ghi "+TOPIC_FORM[d.topic].statusLabel.toLowerCase()+" nhé.");
 if(!d.tiktok_name)throw new Error("Bạn nhập tên kênh TikTok nhé.");
 if(!d.question)throw new Error("Bạn nhập câu hỏi muốn xem nhé.");
 if((d.detail||"").length>400)throw new Error("Phần mô tả hơi dài, bạn ghi ngắn lại giúp mình nhé.");
 const dobChecks=[["dob","Ngày sinh của bạn"]];
 if(d.topic==="love")dobChecks.push(["partner_dob","Ngày sinh người ấy"]);
 for(const [k,label] of dobChecks){
  const v=(d[k]||"").trim();
  if(v&&!/không nhớ|khong nho/i.test(v)&&typeof parseDob==="function"&&!parseDob(v))
   throw new Error(label+" chưa đúng định dạng. Bạn ghi dạng 12/03/1998, hoặc chỉ năm 1998, hoặc ghi không nhớ nhé.");}
 if(needContact&&String(d.contact||"").replace(/\D/g,"").length<9)
  throw new Error("Bạn nhập số điện thoại / Zalo đúng để chủ kênh liên hệ nhé.");
}
const submitting=new Set();
async function withSubmit(form,fn){
 if(submitting.size){toast("Đang gửi lượt trước, bạn chờ một chút nhé.");return;}
 submitting.add(form.id);
 const btn=form.querySelector("button[type=submit]");
 if(btn){btn.disabled=true;btn.dataset.label=btn.textContent;btn.textContent="Đang gửi…";}
 const fields=[...form.querySelectorAll("input,select,textarea,button")];
 fields.forEach(el=>{el.dataset.wasDisabled=el.disabled?"1":"";el.disabled=true;});
 try{await fn();}
 catch(err){toast(friendlyError(err));}
 finally{submitting.delete(form.id);
  fields.forEach(el=>{el.disabled=el.dataset.wasDisabled==="1";delete el.dataset.wasDisabled;});
  const b=form.querySelector("button[type=submit]");
  if(b){const closed=(form.id==="freeForm"&&!settings.free_open)||(form.id==="paidForm"&&!settings.paid_open);
   b.disabled=!!closed;if(b.dataset.label)b.textContent=b.dataset.label;}
  if(window.turnstile){try{turnstile.reset();}catch(e){}}}
}
async function ensureNoActiveQueue(){
 const token=myToken();if(!token)return;
 let active=false;
 if(DEMO){const e=demo.queue.find(x=>x.client_token===token);
  active=!!e&&["waiting","confirmed","serving"].includes(e.status);}
 else{const {data,error}=await sb.rpc("get_my_status",{p_token:token});
  if(error)throw new Error("Mạng đang chập chờn, bạn thử gửi lại nhé.");
  active=!!(data&&data[0]&&["waiting","confirmed","serving"].includes(data[0].status));}
 if(active)throw new Error("Bạn đã có một lượt trong hàng chờ rồi, chờ tới lượt mình nhé.");
}
async function ensureNoActiveBooking(){
 const b=myBooking();if(!b||!b.token)return;
 let active=false;
 if(DEMO){const x=demo.bookings.find(y=>y.client_token===b.token);
  active=!!x&&["pending","confirmed"].includes(x.status);}
 else{const {data,error}=await sb.rpc("get_my_booking_status",{p_token:b.token});
  if(error)throw new Error("Mạng đang chập chờn, bạn thử gửi lại nhé.");
  active=!!(data&&data[0]&&["pending","confirmed"].includes(data[0].status));}
 if(active)throw new Error("Bạn đang có lịch xem riêng chưa xong. Hủy lịch đó trước nếu muốn xếp hàng trên live nhé.");
}
async function submitQueue(type,form){
 const d=formData(form),token=uid();
 checkAntiSpam(form);
 validatePerson(d,false);
 if(type==="free"){
  const followBox=form.querySelector('input[name=follow_done]');
  if(!followBox||!followBox.checked){
   if(followBox){followBox.closest(".follow-check")?.scrollIntoView({behavior:"smooth",block:"center"});
    setTimeout(()=>followBox.focus(),350);}
   throw new Error("Bạn follow kênh và thả tim trên live trước, rồi tích ô xác nhận nhé.");}
 }
 delete d.follow_done; // ô xác nhận chỉ ở giao diện, không gửi lên database
 if(type==="free"&&!settings.free_open)throw new Error("Hiện tại hàng hữu duyên đang đóng.");
 if(type==="paid"&&!settings.paid_open)throw new Error("Hiện tại hàng xem chi tiết trên live đang đóng.");
 if(type==="paid"&&!d.package_id)throw new Error("Bạn chọn gói xem nhé.");
 await ensureNoActiveQueue();
 await ensureNoActiveBooking();
 const pkg=packages.find(x=>x.id===d.package_id);
 const device_fp=await deviceFingerprint();
 const identity={visitor_id:VISITOR_ID,device_fp,display_name:d.display_name,tiktok_name:d.tiktok_name,dob:d.dob||""};
 if(type==="free"&&DEMO){
  const chk=demoFreeBlock(identity);
  if(chk.blocked==="done"){showFreeOnceNotice(identity);throw new Error("free_once_used");}
  if(chk.blocked==="active")throw new Error("free_already_active");
  if(chk.allow)chk.allow.consumed_at=nowISO();
 }
 const entry={id:uid(),client_token:token,visitor_id:VISITOR_ID,device_fp,type,status:"waiting",...d,
  package_id:d.package_id||null,dob:d.dob||"",partner_dob:d.partner_dob||"",detail:d.detail||"",
  price_snapshot:type==="paid"&&pkg?pkg.price:null,
  package_name_snapshot:type==="paid"&&pkg?pkg.name:null,
  admin_note:"",manual_order:0,created_at:nowISO(),confirmed_at:null};
 const billFile=form.querySelector('input[name=bill]')?.files[0];
 if(type==="paid"){
  const bill=await uploadBill(billFile,token);
  if(DEMO)entry.bill_data=bill;else entry.bill_path=bill;
 }
 if(DEMO){demo.queue.push(entry);demoSave();}
 else{const {id,...row}=entry;const {error}=await sb.from("queue_entries").insert(row);
  if(error){if(entry.bill_path)sb.storage.from("bills").remove([entry.bill_path]).catch(()=>{});
   if(type==="free"&&/free_once_used/i.test(error.message||""))showFreeOnceNotice(identity);
   throw error;}}
 saveProfile(d);markSubmitted();if(type==="free"){hideFreeOnceNotice();localStorage.removeItem("tarot-free-plea-token");}
 localStorage.setItem("tarot-my-entry",JSON.stringify({token,visitor_id:VISITOR_ID,type}));
 localStorage.setItem("tarot-my-token",token);
 form.reset();prefillForms();await refresh();
 toast(type==="paid"?"Đã gửi bill, chờ xác nhận nhé!":"Đã vào hàng hữu duyên!");
 showQueueAfterSubmit();
}
$("#freeForm").addEventListener("submit",e=>{e.preventDefault();
 withSubmit(e.target,()=>submitQueue("free",e.target));});
$("#paidForm").addEventListener("submit",e=>{e.preventDefault();
 withSubmit(e.target,()=>submitQueue("paid",e.target));});
$("#privateForm").addEventListener("submit",e=>{
 e.preventDefault();const form=e.target;
 withSubmit(form,async()=>{
  const d=formData(form),token=uid(),dur=Number(d.duration);
  checkAntiSpam(form);
  validatePerson(d,true);
  if(!d.package_id)throw new Error("Bạn chọn gói xem nhé.");
  if(!d.date||d.date<localDateStr())throw new Error("Bạn chọn ngày xem từ hôm nay trở đi nhé.");
  if(!selectedSlot)throw new Error("Bạn chọn giờ bắt đầu còn trống nhé.");
  if(slotTaken(d.date,selectedSlot,dur,d.window))throw new Error("Khung này vừa có người đặt, bạn chọn khung khác nhé.");
  await ensureNoActiveQueue();await ensureNoActiveBooking();
  const [wa,wb]=d.window.split("-").map(toMin);
  const before=publicSlots.filter(b=>b.date===d.date&&toMin(b.start_time)>=wa&&toMin(b.start_time)<toMin(selectedSlot)).length;
  const billFile=form.querySelector('input[name=bill]').files[0];
  const bill=await uploadBill(billFile,token);
  if(slotTaken(d.date,selectedSlot,dur,d.window)){
   if(!DEMO&&bill)sb.storage.from("bills").remove([bill]).catch(()=>{});
   throw new Error("Khung này vừa có người đặt, bạn chọn khung khác nhé.");}
  const booking={id:uid(),client_token:token,status:"pending",date:d.date,window_label:d.window,
   start_time:selectedSlot,duration:dur,package_id:d.package_id,display_name:d.display_name,
   partner_name:d.partner_name,relationship:d.relationship,tiktok_name:d.tiktok_name,
   dob:d.dob||"",partner_dob:d.partner_dob||"",visitor_id:VISITOR_ID,device_fp:await deviceFingerprint(),
   question:d.question,note:d.note,contact:d.contact,topic:d.topic,detail:d.detail||"",admin_note:"",
   price_snapshot:(()=>{const pk=packages.find(x=>x.id===d.package_id);return pk?pk.price+20000:null;})(),
   package_name_snapshot:(()=>{const pk=packages.find(x=>x.id===d.package_id);return pk?pk.name:null;})(),
   created_at:nowISO()};
  if(DEMO){booking.bill_data=bill;demo.bookings.push(booking);demoSave();}
  else{booking.bill_path=bill;const {id,...row}=booking;
   const {error}=await sb.from("bookings").insert(row);
   if(error){sb.storage.from("bills").remove([bill]).catch(()=>{});throw error;}}
  saveProfile(d);markSubmitted();
  localStorage.setItem("tarot-my-booking",JSON.stringify({visitor_id:VISITOR_ID,token,
   date:d.date,start_time:selectedSlot,
   duration:dur,package_name:pkgName(d.package_id)+" (+20k xem riêng)",before}));
  selectedSlot=null;form.reset();buildForms();renderCustomer(true);await refresh();
  toast("Đã đặt lịch, chờ xác nhận bill nhé!");showQueueAfterSubmit();
 });
});

/* ---------- Admin ---------- */
function route(){
 const admin=location.hash==="#admin";
 $("#customerView").hidden=admin;$("#adminView").hidden=!admin;
 if(admin&&DEMO)$("#loginHint").textContent=
  "Chế độ xem thử trên máy này (DEMO): nhập email/mật khẩu bất kỳ để xem giao diện quản trị. Web thật sẽ đăng nhập bằng Supabase Auth, mật khẩu không nằm trong mã trang.";
}
addEventListener("hashchange",route);
document.querySelectorAll(".backCustomer").forEach(a=>a.addEventListener("click",e=>{
 e.preventDefault();location.hash="";route();}));
$("#loginForm").addEventListener("submit",async e=>{
 e.preventDefault();const d=formData(e.target);
 try{
  if(DEMO){sessionStorage.setItem("tarot-demo-admin","1");}
  else{const {error}=await sb.auth.signInWithPassword({email:d.email,password:d.password});
   if(error)throw error;
   const {data:ok}=await sb.rpc("is_admin");
   if(!ok){await sb.auth.signOut();
    throw new Error("Email này chưa được đăng ký làm admin. Chạy dòng đăng ký email admin trong Supabase SQL Editor nhé.");}}
  isAdmin=true;$("#loginCard").hidden=true;$("#adminPanel").hidden=false;
  await refresh();toast("Đăng nhập thành công.");
 }catch(err){toast(friendlyError(err));}
});
function clearAdminDom(){
 isAdmin=false;stopTts();clearInterval(titleFlashTimer);titleFlashTimer=null;
 document.title=baseTitle;knownAdminIds=null;
 adminQueue=[];adminBookings=[];adminBlocks=[];pageViews=[];freePleas=[];
 lastAdminSig="";pendingStory=null;
 for(const k in _noteDraftStore)delete _noteDraftStore[k];
 _billUrlCache.clear();
 ["#adminQueue","#adminBookings","#adminArchive","#adminPleas","#adminStats",
  "#revenueChart","#trafficChart","#storyPreviewName","#storyPreviewStatus","#storyPreviewText","#storyPreviewNote","#adminPackages","#adminBlocks"]
  .forEach(sel=>{const el=$(sel);if(el)el.innerHTML="";});
 const chooser=$("#storyChooser");if(chooser)chooser.hidden=true;
 const sn=$("#storyStatusName");if(sn)sn.textContent="";
 const ts=$("#ttsStatus");if(ts)ts.textContent="";
 const search=$("#adminSearch");if(search)search.value="";adminSearch="";
 ["#pendingBadge","#bookingBadge","#pleaBadge"].forEach(sel=>{
  const b=$(sel);if(b){b.hidden=true;b.textContent="";}});
 const pc=$("#adminPleaCard");if(pc)pc.hidden=true;
 $("#loginForm").reset();
 $("#loginCard").hidden=false;$("#adminPanel").hidden=true;
}
$("#logoutBtn").addEventListener("click",async()=>{
 if(DEMO)sessionStorage.removeItem("tarot-demo-admin");else await sb.auth.signOut();
 clearAdminDom();
 location.hash="";route();toast("Đã đăng xuất.");});
async function setSetting(key,value){
 /* LỖI CŨ (không ẩn được câu chuyện trên web thật): settings.value là
    jsonb NOT NULL, gửi JS null qua PostgREST thành SQL NULL nên lệnh
    upsert ẩn bị database từ chối. Ẩn = lưu false (jsonb hợp lệ). */
 if(key==="story"&&value===null)value=false;
 const prev=settings[key];settings[key]=value;
 try{
  if(DEMO){demo.settings[key]=value;demoSave();}
  else{const {error}=await sb.from("settings").upsert({key,value});if(error)throw error;}
 }catch(e){settings[key]=prev;throw e;}
 await refresh();
}
let _toggling=false;
async function toggleQueue(key,label){
 if(_toggling)return;
 const next=!settings[key];
 if(!next&&!confirmAction(`Đóng ${label}? Khách sẽ không xếp hàng thêm được.`))return;
 _toggling=true;
 const tb1=$("#toggleFree"),tb2=$("#togglePaid");
 if(tb1)tb1.disabled=true;if(tb2)tb2.disabled=true;
 try{await setSetting(key,next);
  if(!next)toastUndo(`Đã đóng ${label}.`,async()=>{await setSetting(key,true);});
  else toast(`Đã mở ${label}.`);
 }catch(err){toast(friendlyError(err));}
 finally{_toggling=false;if(tb1)tb1.disabled=false;if(tb2)tb2.disabled=false;}
}
$("#toggleFree").addEventListener("click",()=>toggleQueue("free_open","hàng hữu duyên"));
$("#togglePaid").addEventListener("click",()=>toggleQueue("paid_open","hàng mất phí"));
$("#hideStory").addEventListener("click",async()=>{
 pendingStory=null;$("#storyChooser").hidden=true;stopTts();
 try{
  await setSetting("story",false);
  updateStoryBar();renderStory();
  toast("Đã ẩn hiển thị câu chuyện.");
 }catch(err){
  // Ẩn không được thì báo rõ và giữ nút ẩn để bấm lại, không im lặng.
  updateStoryBar();
  toast("Chưa ẩn được: "+friendlyError(err));
 }
});
async function updateQueue(id,patch,refreshAfter=true,onlyIfStatus=null){
 if(DEMO){const t=demo.queue.find(e=>e.id===id);if(!t)return false;
  if(onlyIfStatus&&t.status!==onlyIfStatus)return false;
  Object.assign(t,patch);demoSave();}
 else{let q=sb.from("queue_entries").update(patch).eq("id",id);
  if(onlyIfStatus)q=q.eq("status",onlyIfStatus);
  const {data,error}=await q.select("id");if(error)throw error;
  if(onlyIfStatus&&(!data||!data.length))return false;}
 if(refreshAfter)await refresh();
 return true;
}
const _billUrlCache=new Map();
async function billImg(e){
 if(e.bill_data&&/^data:image\//.test(e.bill_data))return `<a href="${esc(e.bill_data)}" target="_blank" rel="noopener"><img class="bill" loading="lazy" src="${esc(e.bill_data)}" alt="Ảnh bill"></a>`;
 if(e.bill_path&&sb){
  const cached=_billUrlCache.get(e.bill_path);
  let url=cached&&cached.exp>Date.now()?cached.url:"";
  if(!url){const {data}=await sb.storage.from("bills").createSignedUrl(e.bill_path,3600);
   if(data){url=data.signedUrl;
    _billUrlCache.set(e.bill_path,{url,exp:Date.now()+3300e3});}}
  if(url)return `<a href="${esc(url)}" target="_blank" rel="noopener"><img class="bill" loading="lazy" src="${esc(url)}" alt="Ảnh bill"></a>`;}
 return "";
}
/* Nhãn trường theo vấn đề: công việc/học tập không hiện người ấy. */
function topicMetaLines(e){
 const topic=e.topic||"other",cfg=TOPIC_FORM[topic]||TOPIC_FORM.other;
 const lines=[`${cfg.statusLabel}: ${e.relationship||"—"}`];
 if(e.detail)lines.push(`${cfg.detailLabel||"Mô tả"}: ${e.detail}`);
 return lines;
}
function adminMetaHtml(e,extraLine=""){
 const topic=e.topic||"other";
 const partnerLine=topic==="love"
  ?` · Người ấy: ${esc(e.partner_name||"—")} · Sinh người ấy: ${esc(e.partner_dob||"—")}`:"";
 return `<div class="meta">${extraLine?esc(extraLine)+"\n":""}${topicMetaLines(e).map(esc).join("\n")}
TikTok: ${esc(e.tiktok_name||"—")} · Sinh: ${esc(e.dob||"—")}${partnerLine}${e.note?`\nGhi chú khách: ${esc(e.note)}`:""}</div>`;
}
/* Đọc câu chuyện bằng giọng trình duyệt (speechSynthesis trong Chrome,
   ưu tiên giọng Google tiếng Việt; không gọi API ngoài). */
let _ttsUtterances=[],_ttsSpeaking=false,_ttsGen=0;
function ttsVoices(){try{return speechSynthesis.getVoices()||[];}catch(e){return[];}}
function isViVoice(v){return /^vi([_-]|$)/i.test(v.lang||"")||/vietnam|tiếng việt/i.test(v.name||"");}
function isGoogleVoice(v){return /google/i.test(v.name||"");}
function voiceKey(v){return v.voiceURI||`${v.name}|${v.lang}`;}
function pickViVoice(voices){
 const list=voices||ttsVoices();
 return list.find(v=>isGoogleVoice(v)&&isViVoice(v))
  ||list.find(v=>isViVoice(v))
  ||list.find(v=>isGoogleVoice(v))||null;
}
function selectedTtsVoice(voices){
 const list=voices||ttsVoices();
 let saved="";try{saved=localStorage.getItem("tarot-tts-voice")||"";}catch(e){}
 if(saved){
  const chosen=list.find(v=>voiceKey(v)===saved);
  if(chosen)return chosen;
 }
 return pickViVoice(list);
}
/* Chrome thường trả getVoices()=[] ở lần gọi đầu và nạp giọng Google
   tiếng Việt bất đồng bộ qua voiceschanged. Code cũ không chờ nên
   voice=null và Chrome đọc tiếng Việt bằng giọng mặc định (thường là
   tiếng Anh). Ở đây chờ tối đa 2 giây, đồng thời poll phòng trình
   duyệt không bắn voiceschanged. */
function ensureTtsVoices(timeoutMs=2000){
 return new Promise(resolve=>{
  if(!("speechSynthesis" in window)){resolve([]);return;}
  const first=ttsVoices();
  if(first.some(isViVoice)){resolve(first);return;}
  let done=false;
  const finish=()=>{if(done)return;done=true;
   clearInterval(timer);clearTimeout(limit);
   try{speechSynthesis.removeEventListener("voiceschanged",onChange);}catch(e){}
   resolve(ttsVoices());};
  const onChange=()=>{if(ttsVoices().some(isViVoice))finish();};
  try{speechSynthesis.addEventListener("voiceschanged",onChange);}catch(e){}
  const timer=setInterval(onChange,100);
  const limit=setTimeout(finish,timeoutMs);
 });
}
function refreshTtsVoices(){
 const sel=$("#ttsVoice"),info=$("#ttsVoiceInfo");
 const voices=ttsVoices();
 const usable=voices.filter(v=>isViVoice(v)||isGoogleVoice(v));
 if(sel&&document.activeElement!==sel){
  let saved="";try{saved=localStorage.getItem("tarot-tts-voice")||"";}catch(e){}
  sel.innerHTML="";
  const auto=document.createElement("option");
  auto.value="";auto.textContent="Tự động (Google tiếng Việt)";sel.appendChild(auto);
  usable.forEach(v=>{
   const o=document.createElement("option");
   o.value=voiceKey(v);
   o.textContent=`${v.name} (${v.lang||"?"})${isViVoice(v)?"":" — không phải tiếng Việt"}`;
   sel.appendChild(o);});
  sel.value=usable.some(v=>voiceKey(v)===saved)?saved:"";
 }
 const voice=selectedTtsVoice(voices);
 if(info){
  if(!("speechSynthesis" in window)){
   info.textContent="Trình duyệt này chưa hỗ trợ đọc thành tiếng, bạn mở bằng Chrome giúp mình nhé.";
   info.classList.add("tts-warning");
  }else if(voice&&isViVoice(voice)){
   info.textContent=`Giọng sẽ đọc: ${voice.name} (${voice.lang})`;
   info.classList.remove("tts-warning");
  }else if(!voices.length){
   info.textContent="Đang tải danh sách giọng đọc… bấm Nghe thử giọng, mình sẽ chờ giọng Google tiếng Việt nạp xong.";
   info.classList.remove("tts-warning");
  }else{
   info.textContent="⚠ Máy này chưa có giọng tiếng Việt nên đọc sẽ không đúng tiếng Việt. "
    +"Hãy mở bằng Chrome khi có mạng (Chrome thường có sẵn “Google Tiếng Việt”), "
    +"hoặc cài giọng tiếng Việt trong Windows: Settings → Time & language → Speech → Add voices → Tiếng Việt, rồi tải lại trang.";
   info.classList.add("tts-warning");
  }
 }
 return voice;
}
function ttsRate(){const el=$("#ttsRate");return el?Number(el.value)||1:1;}
function updateTtsBar(){
 const bar=$("#ttsBar");if(!bar)return;
 const active=_ttsSpeaking||(window.speechSynthesis&&(speechSynthesis.speaking||speechSynthesis.paused));
 bar.hidden=!active;
 const pauseBtn=$("#ttsPause");
 if(pauseBtn)pauseBtn.textContent=(window.speechSynthesis&&speechSynthesis.paused)?"▶ Đọc tiếp":"⏸ Tạm dừng";
}
function stopTts(){_ttsGen++;try{speechSynthesis.cancel();}catch(e){}
 _ttsUtterances=[];_ttsSpeaking=false;updateTtsBar();}
async function speakText(text,label="câu chuyện"){
 const clean=String(text||"").replace(/\s+/g," ").trim();
 if(!clean){toast("Chưa có nội dung để đọc.");return;}
 if(!("speechSynthesis" in window)||typeof SpeechSynthesisUtterance==="undefined"){
  toast("Trình duyệt này chưa hỗ trợ đọc thành tiếng. Bạn mở bằng Chrome giúp mình nhé.");return;}
 stopTts();const gen=_ttsGen;
 const voices=await ensureTtsVoices();
 if(gen!==_ttsGen)return; // đã bấm dừng/đăng xuất/đọc đoạn khác trong lúc chờ giọng
 refreshTtsVoices();
 const voice=selectedTtsVoice(voices);
 const chunks=[];
 for(const sent of (clean.match(/[^.!?…\n]+[.!?…]?/g)||[clean])){
  let rest=sent.trim();
  while(rest.length>180){let cut=rest.lastIndexOf(",",180);
   if(cut<80)cut=rest.lastIndexOf(" ",180);if(cut<40)cut=180;
   chunks.push(rest.slice(0,cut+1).trim());rest=rest.slice(cut+1).trim();}
  if(rest)chunks.push(rest);}
 _ttsUtterances=chunks.map(c=>c.trim()).filter(Boolean).map(chunk=>{
  const u=new SpeechSynthesisUtterance(chunk);
  u.lang="vi-VN";u.rate=ttsRate();u.pitch=1;
  if(voice)u.voice=voice;
  u.onend=u.onerror=()=>{if(gen!==_ttsGen)return;
   if(!speechSynthesis.speaking&&!speechSynthesis.pending){_ttsSpeaking=false;updateTtsBar();}};
  return u;});
 _ttsSpeaking=true;updateTtsBar();
 const status=$("#ttsStatus");
 if(status)status.textContent=`Đang đọc ${label}${voice?` · ${voice.name} (${voice.lang})`:" · chưa có giọng tiếng Việt"}`;
 _ttsUtterances.forEach(u=>speechSynthesis.speak(u));
 if(!voice||!isViVoice(voice))toast("⚠ Máy chưa có giọng tiếng Việt nên đoạn này đọc sẽ không đúng tiếng Việt. "
  +"Mở bằng Chrome khi có mạng để dùng Google Tiếng Việt, hoặc cài giọng Tiếng Việt trong Windows Settings → Time & language → Speech.");
}
function storySpeechText(entry){
 const topic=entry.topic||"other",cfg=TOPIC_FORM[topic]||TOPIC_FORM.other;
 return [entry.display_name||entry.name?`Khách ${entry.display_name||entry.name}.`:"",
  `Vấn đề: ${(typeof topicLabel==="function"?topicLabel(topic):topic)}.`,
  entry.relationship?`${cfg.statusLabel}: ${entry.relationship}.`:"",
  entry.detail?`${cfg.detailLabel||"Mô tả"}: ${entry.detail}.`:"",
  entry.question?`Câu hỏi: ${entry.question}`:"",
  entry.note?`Ghi chú: ${entry.note}`:""].filter(Boolean).join(" ");
}
if("speechSynthesis" in window){try{speechSynthesis.addEventListener("voiceschanged",refreshTtsVoices);}catch(e){speechSynthesis.onvoiceschanged=refreshTtsVoices;}}

/* ---------- Đã xem: lưu trữ câu chuyện theo ngày (chỉ quản trị) ---------- */
let archiveDateFilter="";
const VN_TZ="Asia/Ho_Chi_Minh";
const _vnDateFmt=new Intl.DateTimeFormat("en-CA",{timeZone:VN_TZ,year:"numeric",month:"2-digit",day:"2-digit"});
const _vnTimeFmt=new Intl.DateTimeFormat("vi-VN",{timeZone:VN_TZ,hour:"2-digit",minute:"2-digit",hour12:false});
function vnDateKey(iso){
 if(!iso)return "";
 const d=new Date(iso);if(isNaN(d))return String(iso).slice(0,10);
 return _vnDateFmt.format(d);
}
function vnTime(iso){
 const d=new Date(iso);if(isNaN(d))return "";
 return _vnTimeFmt.format(d);
}
function archiveItems(){
 const q=adminQueue.filter(e=>["done","skipped","cancelled"].includes(e.status)).map(e=>({
  kind:"queue",id:e.id,status:e.status,when:e.done_at||e.confirmed_at||e.created_at,
  name:e.display_name,typeLabel:e.type==="paid"?"Mất phí":"Hữu duyên",
  partner:e.partner_name,partner_dob:e.partner_dob,relationship:e.relationship,
  question:e.question,note:e.note,detail:e.detail||"",tiktok:e.tiktok_name,dob:e.dob,topic:e.topic||"other",
  pkg:snapLabel(e),admin_note:e.admin_note||"",visitor_id:e.visitor_id,contact:"",bill_path:e.bill_path||"",bill_data:e.bill_data||"",device_fp:e.device_fp||"",entry_type:e.type,display_name:e.display_name,dob:e.dob}));
 const b=adminBookings.filter(x=>["done","cancelled"].includes(x.status)).map(x=>({
  kind:"booking",id:x.id,status:x.status,when:x.done_at||`${x.date}T${x.start_time}:00+07:00`,
  name:x.display_name,typeLabel:"Xem riêng",
  partner:x.partner_name,partner_dob:x.partner_dob,relationship:x.relationship,
  question:x.question,note:x.note,detail:x.detail||"",tiktok:x.tiktok_name,dob:x.dob,topic:x.topic||"other",
  pkg:snapLabel(x),admin_note:x.admin_note||"",visitor_id:x.visitor_id,contact:x.contact,bill_path:x.bill_path||"",bill_data:x.bill_data||"",device_fp:x.device_fp||"",entry_type:"private",display_name:x.display_name,dob:x.dob,extra:`${x.date} · ${x.start_time} · ${x.duration} phút · Zalo/SĐT: ${x.contact}`}));
 return [...q,...b].sort((a,b)=>String(b.when).localeCompare(String(a.when)));
}
function renderArchive(){
 const box=$("#adminArchive");if(!box)return;
 const items=archiveItems();
 $("#archiveCount").textContent=items.length?`${items.length} lượt`:"";
 const dates=[...new Set(items.map(i=>vnDateKey(i.when)))].filter(Boolean);
 const sel=$("#archiveDate");
 if(sel){
  const cur=archiveDateFilter;
  sel.innerHTML=`<option value="">Tất cả các ngày</option>`+
   dates.map(d=>`<option value="${d}" ${d===cur?"selected":""}>${d.split("-").reverse().join("/")}</option>`).join("");
  if(cur&&!dates.includes(cur))archiveDateFilter="";
 }
 const aStatus=($("#archiveStatus")||{}).value||"done";
 const shown=items.filter(i=>(aStatus==="all"||i.status===aStatus)
  &&(!archiveDateFilter||vnDateKey(i.when)===archiveDateFilter)
  &&matchSearch(i.name,i.tiktok));
 // Giữ các mục đang mở khi polling vẽ lại.
 const openIds=new Set([...box.querySelectorAll("details[open]")].map(d=>d.dataset.aid));
 if(!shown.length){box.innerHTML="<p class='muted'>Chưa có lượt nào đã xem xong"+(archiveDateFilter?" trong ngày này":"")+".</p>";return;}
 const shownCapped=shown.slice(0,120);
 let html=shown.length>shownCapped.length
  ?`<p class="muted">Đang hiện ${shownCapped.length}/${shown.length} lượt gần nhất. Chọn ngày hoặc tìm theo tên để xem lượt cũ hơn.</p>`:"";
 let lastDay="";
 for(const i of shownCapped){
  const day=vnDateKey(i.when);
  if(day!==lastDay){lastDay=day;
   html+=`<h3 class="archive-day">${esc(day.split("-").reverse().join("/"))}</h3>`;}
  html+=`<details class="archive-item" data-aid="${esc(i.kind)}:${esc(i.id)}" ${openIds.has(i.kind+":"+i.id)?"open":""}>
   <summary><strong>${esc(i.name)}</strong>
    <span class="pill ${i.typeLabel==="Mất phí"?"paid":""}">${esc(i.typeLabel)}</span>
    <span class="pill">${esc(STATUS_VI[i.status]||i.status)}</span><span class="pill">${esc(topicLabel(i.topic))}</span>${historyBadge({...i,tiktok_name:i.tiktok})}<span class="muted">${esc(vnTime(i.when))}</span></summary>
   ${adminMetaHtml({...i,tiktok_name:i.tiktok,partner_name:i.partner})}
   <div class="meta">Câu hỏi / câu chuyện: ${esc(i.question||"—")}${i.pkg?`\nGói: ${esc(i.pkg)}`:""}${i.extra?`\n${esc(i.extra)}`:""}${i.admin_note?`\nGhi chú quản trị: ${esc(i.admin_note)}`:""}</div>
   ${insightHtml({...i,display_name:i.name,partner_name:i.partner})}
   <div class="row"><button class="btn btn-small" data-atts="${esc(i.kind)}:${esc(i.id)}" type="button">🔊 Đọc câu chuyện</button><button class="btn btn-small" data-astory="${esc(i.kind)}:${esc(i.id)}" type="button">Hiển thị cho mọi người</button>
   <button class="btn btn-small" data-aallow="${esc(i.kind)}:${esc(i.id)}" type="button">Cho hữu duyên lại</button><button class="btn btn-small btn-danger" data-adel="${esc(i.kind)}:${esc(i.id)}" type="button">Xóa khỏi lịch sử</button></div>
  </details>`;
 }
 box.innerHTML=html;
 box.querySelectorAll("[data-astory]").forEach(btn=>btn.addEventListener("click",()=>{
  const [kind,id]=btn.dataset.astory.split(/:(.+)/).filter(Boolean);
  const src=kind==="booking"?adminBookings.find(x=>x.id===id):adminQueue.find(x=>x.id===id);
  if(src)openStoryChooser({name:src.display_name,relationship:src.relationship,
   question:src.question,note:src.note||"",topic:src.topic||"other",detail:src.detail||""});
 }));
 box.querySelectorAll("[data-atts]").forEach(btn=>btn.addEventListener("click",()=>{
  const [kind,id]=btn.dataset.atts.split(/:(.+)/).filter(Boolean);
  const src=kind==="booking"?adminBookings.find(x=>x.id===id):adminQueue.find(x=>x.id===id);
  if(src)speakText(storySpeechText(src),"câu chuyện của "+src.display_name);
 }));
 box.querySelectorAll("[data-aallow]").forEach(btn=>btn.addEventListener("click",async()=>{
  const [kind,id]=btn.dataset.aallow.split(/:(.+)/).filter(Boolean);
  const src=kind==="booking"?adminBookings.find(x=>x.id===id):adminQueue.find(x=>x.id===id);
  if(!src)return;
  if(!confirmAction(`Cho ${src.display_name} hữu duyên thêm 1 lần nữa? Lượt cho phép này chỉ dùng được 1 lần.`))return;
  btn.disabled=true;
  try{await adminAllowFreeAgain(src);toast(`Đã cho ${src.display_name} hữu duyên lại 1 lần.`);}
  catch(err){toast(friendlyError(err));}finally{btn.disabled=false;}
 }));
 box.querySelectorAll("[data-adel]").forEach(btn=>btn.addEventListener("click",async()=>{
  const [kind,id]=btn.dataset.adel.split(/:(.+)/).filter(Boolean);
  const item=archiveItems().find(x=>x.kind===kind&&x.id===id);
  if(!item)return;
  if(!confirmAction(`Xóa hẳn lượt của ${item.name} khỏi lịch sử? Lượt này sẽ không còn trong thống kê doanh thu nữa.`))return;
  try{await deleteHistoryItems([item]);toast("Đã xóa khỏi lịch sử và thống kê.");}
  catch(err){toast(friendlyError(err));}
 }));
}

const _allowFreeBusy=new Set();
async function adminAllowFreeAgain(src){
 if(_allowFreeBusy.has(src.id))return;_allowFreeBusy.add(src.id);
 try{await adminAllowFreeAgainInner(src);}finally{_allowFreeBusy.delete(src.id);}
}
async function adminAllowFreeAgainInner(src){
 const identity={visitor_id:src.visitor_id||"",device_fp:src.device_fp||"",
  display_name:src.display_name||"",tiktok_name:src.tiktok_name||"",dob:src.dob||""};
 if(DEMO){demoReload();demo.free_allowances=demo.free_allowances||[];
  if(!demo.free_allowances.some(a=>!a.consumed_at&&identityMatches(a,identity)))
   demo.free_allowances.push({id:uid(),...identity,consumed_at:null,created_at:nowISO()});
  demoSave();freePleas=demo.free_pleas||[];lastAdminSig="";await refresh();return;}
 const {error}=await sb.rpc("admin_allow_free_again",{p_entry_id:src.id});
 if(error)throw error;
 lastAdminSig="";await refresh();
}
function renderFreePleas(){
 const box=$("#adminPleas");if(!box)return;
 const pending=freePleas.filter(p=>p.status==="pending");
 const badge=$("#pleaBadge");
 if(badge){badge.hidden=!pending.length;badge.textContent=pending.length?String(pending.length):"";}
 const card=$("#adminPleaCard");if(card)card.hidden=!pending.length;
 box.innerHTML=pending.map(p=>`<div class="admin-item plea-item">
  <div class="live-head"><strong class="admin-name">${esc(p.display_name)}</strong>
   <span class="pill paid">Năn nỉ hữu duyên</span>${historyBadge(p)}</div>
  <div class="meta">TikTok: ${esc(p.tiktok_name||"—")} · Sinh: ${esc(p.dob||"—")} · ${esc(vnTime(p.created_at))}</div>
  <p class="admin-question">${esc(p.message||"")}</p>
  <div class="row"><button class="btn btn-primary" data-plea-accept="${esc(p.id)}" type="button">Chấp nhận · cho hữu duyên lại</button>
  <button class="btn btn-danger" data-plea-reject="${esc(p.id)}" type="button">Từ chối</button></div></div>`).join("")
  ||"<p class='muted'>Chưa có yêu cầu năn nỉ nào đang chờ.</p>";
 box.querySelectorAll("[data-plea-accept],[data-plea-reject]").forEach(btn=>btn.addEventListener("click",async()=>{
  const accept=!!btn.dataset.pleaAccept,id=btn.dataset.pleaAccept||btn.dataset.pleaReject;
  const p=freePleas.find(x=>x.id===id);if(!p)return;
  if(!confirmAction(accept?`Chấp nhận cho ${p.display_name} hữu duyên thêm 1 lần?`:`Từ chối yêu cầu của ${p.display_name}? Khách vẫn bị chặn hữu duyên.`))return;
  const card=btn.closest(".plea-item");
  if(card)card.querySelectorAll("button").forEach(b=>b.disabled=true);
  btn.disabled=true;
  try{
   if(DEMO){demoReload();const t=(demo.free_pleas||[]).find(x=>x.id===id);
    if(!t||t.status!=="pending")throw new Error("Yêu cầu này vừa được xử lý rồi.");
    if(t){t.status=accept?"accepted":"rejected";t.decided_at=nowISO();
     if(accept){demo.free_allowances=demo.free_allowances||[];
      demo.free_allowances.push({id:uid(),visitor_id:t.visitor_id,device_fp:t.device_fp,
       display_name:t.display_name,tiktok_name:t.tiktok_name,dob:t.dob,consumed_at:null,created_at:nowISO()});}}
    demoSave();}
   else{const {data,error}=await sb.rpc("admin_decide_free_plea",{p_id:id,p_accept:accept});
    if(error)throw error;if(data===false)throw new Error("Yêu cầu này vừa được xử lý rồi.");}
   toast(accept?"Đã chấp nhận, khách hữu duyên lại được 1 lần.":"Đã từ chối yêu cầu.");
   lastAdminSig="";await refresh();
  }catch(err){toast(friendlyError(err));}finally{btn.disabled=false;}
 }));
}
/* Xóa hẳn lịch sử (kể cả ảnh bill) để lượt test không vào thống kê.
   Chỉ quản trị gọi được: RLS chỉ cho admin xóa queue_entries/bookings. */
async function deleteHistoryItems(items){
 if(!items.length)return 0;
 if(DEMO){
  const qIds=new Set(items.filter(i=>i.kind==="queue").map(i=>i.id));
  const bIds=new Set(items.filter(i=>i.kind==="booking").map(i=>i.id));
  demo.queue=demo.queue.filter(e=>!qIds.has(e.id));
  demo.bookings=demo.bookings.filter(b=>!bIds.has(b.id));
  demoSave();
 }else{
  const paths=items.map(i=>i.bill_path).filter(Boolean);
  if(paths.length){const {error:se}=await sb.storage.from("bills").remove(paths);
   if(se)console.warn("Không xóa được ảnh bill",se);}
  for(const kind of ["queue","booking"]){
   const ids=items.filter(i=>i.kind===kind).map(i=>i.id);
   if(!ids.length)continue;
   const table=kind==="queue"?"queue_entries":"bookings";
   const {data,error}=await sb.from(table).delete().in("id",ids).select("id");
   if(error)throw error;
   if(!data||data.length<ids.length)
    throw new Error("Không xóa được lịch sử. Bạn chạy lại file supabase-setup.sql mới nhất rồi thử lại nhé.");
  }
 }
 lastAdminSig="";await refresh();
 return items.length;
}
async function bulkDeleteHistory(mode){
 const items=archiveItems().filter(i=>mode==="all"
  ||(mode==="date"&&archiveDateFilter&&vnDateKey(i.when)===archiveDateFilter));
 if(mode==="date"&&!archiveDateFilter){toast("Bạn chọn một ngày ở ô chọn ngày trước nhé.");return;}
 if(!items.length){toast("Không có lịch sử nào để xóa.");return;}
 const label=mode==="all"?"TOÀN BỘ lịch sử":`lịch sử ngày ${archiveDateFilter.split("-").reverse().join("/")}`;
 if(!confirmAction(`Xóa hẳn ${label} (${items.length} lượt, kể cả ảnh bill)? Thống kê doanh thu sẽ trừ các lượt này. Không hoàn tác được.`))return;
 if(mode==="all"&&!confirmAction("Chắc chắn xóa toàn bộ lịch sử? Lượt test và lượt thật đều mất khỏi thống kê."))return;
 try{const n=await deleteHistoryItems(items);toast(`Đã xóa ${n} lượt khỏi lịch sử.`);}
 catch(err){toast(friendlyError(err));}
}
$("#archiveDate").addEventListener("change",e=>{
 archiveDateFilter=e.target.value;renderArchive();});
$("#archiveStatus").addEventListener("change",()=>{lastAdminSig="";renderArchive();});
$("#archiveDeleteDate").addEventListener("click",()=>bulkDeleteHistory("date"));
$("#archiveDeleteAll").addEventListener("click",()=>bulkDeleteHistory("all"));
function matchSearch(name,tiktok,extra=""){
 if(!adminSearch)return true;
 const norm=x=>String(x||"").toLowerCase().normalize("NFD")
  .replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");
 return norm(name+" "+(tiktok||"")+" "+extra).includes(norm(adminSearch));
}
function renderStats(){
 const st=todayStats(),tr=trafficStats();
 $("#adminStats").innerHTML=[
  ["Lượt truy cập hôm nay",tr.viewsToday],["Khách truy cập duy nhất hôm nay",tr.uniqueToday],
  ["Lượt truy cập 7 ngày",tr.views7],["Khách duy nhất 7 ngày",tr.unique7],
  ["Lượt xếp hàng/đặt lịch hôm nay",tr.joinsToday],
  ["Tỉ lệ chuyển đổi hôm nay",tr.conversion+"%"],
  ["Tỉ lệ lượt mất phí hôm nay",tr.paidRatio+"%"],
  ["Hữu duyên hôm nay",st.free],["Mất phí hôm nay",st.paid],
  ["Lịch riêng đặt hôm nay",st.private],["Tiền ước tính hôm nay",money(st.revenue)]]
  .map(([k,v])=>`<div class="stat"><span class="muted">${k}</span><b>${v}</b></div>`).join("");
 const data=chartData(chartDays),max=Math.max(1,...data.map(d=>d.amount));
 $("#revenueChart").innerHTML=data.map(d=>
  `<div class="chart-bar" title="${d.day}: ${money(d.amount)}"><em>${d.amount?Math.round(d.amount/1000)+"k":""}</em><i style="height:${Math.max(3,Math.round(d.amount/max*110))}px"></i><span>${d.label}</span></div>`).join("");
 const tdata=trafficChartData(chartDays),tmax=Math.max(1,...tdata.map(d=>d.amount));
 const tbox=$("#trafficChart");
 if(tbox)tbox.innerHTML=tdata.map(d=>
  `<div class="chart-bar" title="${d.day}: ${d.amount} lượt truy cập"><em>${d.amount||""}</em><i style="height:${Math.max(3,Math.round(d.amount/tmax*110))}px"></i><span>${d.label}</span></div>`).join("");
}
document.querySelectorAll(".chart-range").forEach(b=>b.addEventListener("click",()=>{
 chartDays=Number(b.dataset.days);renderStats();}));
function pendingCount(){
 return adminQueue.filter(e=>e.type==="paid"&&e.status==="waiting").length
  +adminBookings.filter(b=>b.status==="pending").length
  +freePleas.filter(x=>x.status==="pending").length;
}
function updatePendingBadge(){
 const n=pendingCount(),badge=$("#pendingBadge");
 const billN=adminQueue.filter(e=>e.type==="paid"&&e.status==="waiting").length;
 const bookN=adminBookings.filter(b=>b.status==="pending").length;
 if(badge){badge.hidden=!billN;badge.textContent=billN?String(billN):"";badge.title="Bill chờ xác nhận";}
 const bb=$("#bookingBadge");
 if(bb){bb.hidden=!bookN;bb.textContent=bookN?String(bookN):"";bb.title="Lịch chờ xác nhận";}
 clearInterval(titleFlashTimer);titleFlashTimer=null;
 if(isAdmin&&n>0){let flip=false;
  document.title=`(${n}) Có khách chờ xử lý — Tarot hướng nội`;
  titleFlashTimer=setInterval(()=>{flip=!flip;
   document.title=flip?`(${n}) Có bill/lịch chờ xác nhận!`:`(${n}) Tarot hướng nội`;},1600);}
 else document.title=baseTitle;
}
function detectNewAdminEntries(){
 const ids=new Map();
 adminQueue.filter(e=>["waiting","confirmed","serving"].includes(e.status))
  .forEach(e=>ids.set("q:"+e.id,e.type==="paid"&&e.status==="waiting"?"paid":"free"));
 adminBookings.filter(b=>b.status==="pending").forEach(b=>ids.set("b:"+b.id,"booking"));
 freePleas.filter(x=>x.status==="pending").forEach(x=>ids.set("plea:"+x.id,"plea"));
 if(knownAdminIds===null){knownAdminIds=new Set(ids.keys());return;}
 const fresh=[...ids].filter(([id])=>!knownAdminIds.has(id));
 knownAdminIds=new Set(ids.keys());
 if(!isAdmin||!fresh.length)return;
 const kind=fresh.some(([,k])=>k==="plea")?"plea":fresh.some(([,k])=>k==="paid")?"paid":fresh.some(([,k])=>k==="booking")?"booking":"free";
 playAlert(kind);
 toast(fresh.some(([,k])=>k==="plea")?"Có yêu cầu năn nỉ hữu duyên mới!":kind==="paid"?"Có bill mới chờ xác nhận!":kind==="booking"?"Có lịch riêng mới!":"Có khách hữu duyên mới!");
 if(window.Notification&&Notification.permission==="granted"){
  try{new Notification("Tarot hướng nội",{body:kind==="plea"?"Có yêu cầu năn nỉ hữu duyên mới":kind==="paid"?"Có bill mới chờ xác nhận":kind==="booking"?"Có lịch riêng mới":"Có khách hữu duyên mới"});}catch(e){}}
}

let lastAdminSig="",_adminRenderSeq=0;
const _noteDraftStore={};
document.addEventListener("input",e=>{
 const ta=e.target.closest&&e.target.closest("[data-note],[data-bnote]");
 if(ta)_noteDraftStore[ta.dataset.note||ta.dataset.bnote]=ta.value;});
async function renderAdmin(){
 if(!isAdmin)return;
 updateStoryBar();
 const rowSig=r=>r.id+":"+sigHash(JSON.stringify([r.status,r.manual_order,r.display_name,r.partner_name,r.relationship,r.detail,r.topic,r.tiktok_name,r.dob,r.partner_dob,r.question,r.note,r.contact,r.admin_note,r.bill_path,r.package_id,r.price_snapshot,r.package_name_snapshot,r.date,r.start_time,r.duration,r.done_at,r.confirmed_at]));
 const sig=adminQueue.map(rowSig).join("|")+"#"+
  adminBookings.map(rowSig).join("|")+"#"+
  adminBlocks.map(b=>b.id+b.date+b.window_label).join("|")+"#"+
  packages.map(x=>[x.id,x.price,x.active,x.deleted,x.sort,x.name,x.description].join(":")).join("|")+"#"+
  [settings.free_open,settings.paid_open,settings.tiktok_url,settings.avg_minutes,
   JSON.stringify(settings.story||null)].join("|")+"#"+
  pageViews.length+"#"+archiveDateFilter+"#"+adminSearch+"#"+adminStatusFilter+"#"+
  showCancelledBookings+"#"+chartDays+"#"+freePleas.map(p=>p.id+p.status+sigHash(p.message||"")).join("|");
 if(sig===lastAdminSig)return;
 lastAdminSig=sig;
 const seq=++_adminRenderSeq;
 detectNewAdminEntries();renderStats();updatePendingBadge();renderFreePleas();
 $("#toggleFree").textContent=settings.free_open?"Đóng hàng hữu duyên":"Mở hàng hữu duyên";
 $("#togglePaid").textContent=settings.paid_open?"Đóng hàng mất phí":"Mở hàng mất phí";
 const pending=adminQueue.filter(e=>e.type==="paid"&&e.status==="waiting");
 // Lượt đã xem xong / bỏ qua không nằm ở hàng chờ nữa: đã xem xuống mục
 // "Đã xem" bên dưới, bỏ qua thì ẩn khỏi danh sách chính.
 const ordered=[...pending,...servingOrder(adminQueue)];
 const seen=new Set();
 const list=ordered.filter(e=>!seen.has(e.id)&&seen.add(e.id))
  .filter(e=>matchSearch(e.display_name,e.tiktok_name,e.question+" "+(e.relationship||"")+" "+(e.detail||"")+" "+topicLabel(e.topic)))
  .filter(e=>!adminStatusFilter||(adminStatusFilter==="pending-bill"
    ?e.type==="paid"&&e.status==="waiting":e.status===adminStatusFilter));
 // Giữ ghi chú đang gõ dở + mục ghi chú đang mở khi polling vẽ lại.
 const noteDrafts={..._noteDraftStore},noteOpen=new Set();
 const insightOpen=new Set([...document.querySelectorAll("[data-insight][open]")].map(d=>d.dataset.insight));
 document.querySelectorAll("#adminQueue [data-note],#adminBookings [data-bnote]").forEach(ta=>{
  noteDrafts[ta.dataset.note||ta.dataset.bnote]=ta.value;
  if(ta.closest("details")&&ta.closest("details").open)noteOpen.add(ta.dataset.note||ta.dataset.bnote);});
 const servingIds=servingOrder(adminQueue).map(x=>x.id);
 let html="";
 for(const e of list){
  const pos=servingIds.indexOf(e.id);
  const posLabel=e.type==="paid"&&e.status==="waiting"?"!":(pos>=0?String(pos+1):"–");
  html+=`<div class="admin-item live-item ${e.type==="paid"&&e.status==="waiting"?"pending-bill":""} ${e.status==="serving"?"serving-now":""}">
   <div class="live-head"><span class="num live-num">${posLabel}</span>
    <strong class="admin-name">${esc(e.display_name)}</strong>
    <span class="pill ${e.type==="paid"?"paid":""}">${e.type==="paid"?"Mất phí":"Hữu duyên"}</span>
    <span class="pill status-pill">${esc(statusVi(e))}</span><span class="pill topic-pill">${esc(topicLabel(e.topic))}</span>${historyBadge(e)}</div>
   ${e.package_id?`<p class="pkg-badge">${esc(snapLabel(e))}</p>`:""}
   <p class="admin-question">${esc(e.question)}</p>
   ${adminMetaHtml(e)}
   ${await billImg(e)}
   ${insightHtml(e,insightOpen)}
   <div class="row admin-actions-primary">
    ${e.type==="paid"&&e.status==="waiting"?`<button class="btn btn-primary" data-act="confirm" data-id="${esc(e.id)}">✓ Xác nhận bill</button>`:""}
    ${(e.status==="confirmed"||(e.status==="waiting"&&e.type==="free"))?`<button class="btn btn-primary" data-act="serve" data-id="${esc(e.id)}">▶ Gọi / Đang xem</button>`:""}
    ${e.status==="serving"?`<button class="btn btn-primary" data-act="done" data-id="${esc(e.id)}">✓ Đã xem xong</button>`:""}
   </div>
   <div class="row admin-actions-secondary">
    <button class="btn btn-small" data-act="tts" data-id="${esc(e.id)}">🔊 Đọc câu chuyện</button>
    <button class="btn btn-small" data-act="story" data-id="${esc(e.id)}">Hiển thị cho mọi người</button>
    <button class="btn btn-small" data-act="allowfree" data-id="${esc(e.id)}">Cho hữu duyên lại</button>
    ${e.type==="paid"&&e.status==="waiting"?"":`<button class="btn btn-small" data-act="up" data-id="${esc(e.id)}" aria-label="Đưa lên">↑ Lên</button>
    <button class="btn btn-small" data-act="down" data-id="${esc(e.id)}" aria-label="Đưa xuống">↓ Xuống</button>`}
    ${["waiting","confirmed","serving"].includes(e.status)?`<button class="btn btn-small btn-danger" data-act="skip" data-id="${esc(e.id)}">Bỏ qua / vắng mặt</button>`:""}
   </div>
   <details class="admin-note" ${noteOpen.has(e.id)?"open":""}><summary>Ghi chú riêng (khách không thấy)</summary>
    <textarea data-note="${esc(e.id)}" rows="2" maxlength="500" placeholder="Ghi chú riêng…">${esc(noteDrafts[e.id]??e.admin_note??"")}</textarea>
    <button class="btn btn-small" data-act="note" data-id="${esc(e.id)}">Lưu ghi chú</button></details>
  </div>`;
 }
 if(seq!==_adminRenderSeq)return;
 const focusNote=document.activeElement&&document.activeElement.dataset
  ?(document.activeElement.dataset.note||document.activeElement.dataset.bnote):null;
 const focusPos=focusNote?document.activeElement.selectionStart:null;
 $("#adminQueue").innerHTML=html||"<p class='muted'>Chưa có khách nào đang chờ.</p>";
 if(focusNote){const ta=document.querySelector(`[data-note="${focusNote}"],[data-bnote="${focusNote}"]`);
  if(ta){ta.focus();try{ta.setSelectionRange(focusPos,focusPos);}catch(e){}}}
 renderArchive();
 $("#adminQueue").querySelectorAll("[data-act]").forEach(btn=>btn.addEventListener("click",async()=>{
  if(btn.disabled)return;btn.disabled=true;
  const e=adminQueue.find(x=>x.id===btn.dataset.id),act=btn.dataset.act;
  if(!e){btn.disabled=false;return;}
  try{
   if(act==="confirm"){const ok=await updateQueue(e.id,{status:"confirmed",confirmed_at:nowISO()},true,"waiting");
    if(!ok)toast("Lượt này vừa thay đổi trạng thái, trang đã cập nhật lại.");}
   if(act==="serve"){
    const serving=adminQueue.filter(x=>x.status==="serving"&&x.id!==e.id);
    if(serving.length&&!confirmAction(`Đang xem ${serving[0].display_name}. Gọi ${e.display_name} sẽ đánh dấu người trước là đã xem xong. Tiếp tục?`))return;
    for(const o of serving)await updateQueue(o.id,{status:"done",done_at:nowISO()},false,"serving");
    const ok=await updateQueue(e.id,{status:"serving"},true,e.status);
    if(!ok)toast("Lượt này vừa thay đổi trạng thái, trang đã cập nhật lại.");}
   if(act==="done"){const ok=await updateQueue(e.id,{status:"done",done_at:nowISO()},true,"serving");
    if(!ok)toast("Lượt này vừa thay đổi trạng thái, trang đã cập nhật lại.");}
   if(act==="skip"){
    if(!confirmAction(`Bỏ qua lượt của ${e.display_name}?`))return;
    const prev={status:e.status,done_at:e.done_at||null};
    const okSkip=await updateQueue(e.id,{status:"skipped",done_at:nowISO()},true,e.status);
    if(!okSkip){toast("Lượt này vừa thay đổi trạng thái, trang đã cập nhật lại.");return;}
    toastUndo(`Đã bỏ qua ${e.display_name}.`,async()=>{
     const ok=await updateQueue(e.id,prev,true,"skipped");
     if(!ok)throw new Error("Lượt đã thay đổi trạng thái, không hoàn tác được nữa.");});}
   if(act==="allowfree"){
    if(!confirmAction(`Cho ${e.display_name} hữu duyên thêm 1 lần nữa? Lượt cho phép này chỉ dùng được 1 lần.`))return;
    await adminAllowFreeAgain(e);toast(`Đã cho ${e.display_name} hữu duyên lại 1 lần.`);}
   if(act==="tts")speakText(storySpeechText(e),"câu chuyện của "+e.display_name);
   if(act==="story")openStoryChooser({name:e.display_name,
    relationship:e.relationship,question:e.question,note:e.note||"",topic:e.topic||"other",detail:e.detail||""});
   if(act==="note"){
    const ta=$("#adminQueue").querySelector(`[data-note="${esc(e.id)}"]`);
    await updateQueue(e.id,{admin_note:ta?ta.value:""});delete _noteDraftStore[e.id];toast("Đã lưu ghi chú riêng.");}
   if(act==="up"||act==="down"){
    const order=servingOrder(adminQueue);
    const i=order.findIndex(x=>x.id===e.id),j=act==="up"?i-1:i+1;
    if(i<0||j<0||j>=order.length){toast("Không đổi thứ tự thêm được nữa.");return;}
    // Chuẩn hóa manual_order theo thứ tự hiện tại rồi hoán đổi hai vị trí.
    // Khách mất phí đã xác nhận vẫn đứng trước hữu duyên (theo nhóm ưu tiên).
    const a=order[i],b2=order[j];
    const rankOf=x=>x.status==="serving"?0:(x.type==="paid"&&x.status==="confirmed")?1:2;
    if(rankOf(a)!==rankOf(b2)){toast("Lượt mất phí đã xác nhận luôn đứng trước hữu duyên nên không đổi qua nhóm được.");return;}
    if((a.manual_order||0)===(b2.manual_order||0)){
     const ids=order.map(x=>x.id);[ids[i],ids[j]]=[ids[j],ids[i]];
     await Promise.all(ids.map((id,k)=>updateQueue(id,{manual_order:(k+1)*10},false)));
    }else{
     await Promise.all([updateQueue(a.id,{manual_order:b2.manual_order||0},false),
      updateQueue(b2.id,{manual_order:a.manual_order||0},false)]);
    }
    await refresh();}
  }catch(err){toast(friendlyError(err));}
  finally{btn.disabled=false;}
 }));
 let bh="";
 for(const b of adminBookings.filter(x=>x.status!=="done")
   .filter(x=>showCancelledBookings||x.status!=="cancelled")
   .filter(x=>matchSearch(x.display_name,x.tiktok_name,x.contact+" "+x.question+" "+(x.relationship||"")+" "+(x.detail||"")))
   .filter(x=>!adminStatusFilter||x.status===adminStatusFilter
     ||(adminStatusFilter==="pending-bill"&&x.status==="pending"))){
  bh+=`<div class="admin-item live-item ${b.status==="pending"?"pending-bill":""}">
   <div class="live-head"><strong class="admin-name">${esc(b.display_name)}</strong>
    <span class="pill status-pill">${esc(STATUS_VI[b.status]||b.status)}</span><span class="pill topic-pill">${esc(topicLabel(b.topic))}</span>${historyBadge(b)}</div>
   <p class="pkg-badge">${esc(b.date.split("-").reverse().join("/"))} · ${esc(b.start_time)} · ${esc(b.duration)} phút · ${esc(snapLabel(b))}</p>
   <p class="admin-question">${esc(b.question)}</p>
   ${adminMetaHtml(b,"Liên hệ Zalo/SĐT: "+b.contact)}
   ${await billImg(b)}
   ${insightHtml(b,insightOpen)}
   <div class="row admin-actions-primary">
    ${b.status==="pending"?`<button class="btn btn-primary" data-bact="confirm" data-id="${esc(b.id)}">✓ Xác nhận lịch</button>`:""}
    ${b.status==="confirmed"?`<button class="btn btn-primary" data-bact="done" data-id="${esc(b.id)}">✓ Đã xem xong</button>`:""}
    <button class="btn" data-bact="zalo" data-id="${esc(b.id)}">Copy tin nhắc Zalo</button>
   </div>
   <div class="row admin-actions-secondary">
    <button class="btn btn-small" data-bact="tts" data-id="${esc(b.id)}">🔊 Đọc câu chuyện</button>
    <button class="btn btn-small" data-bact="story" data-id="${esc(b.id)}">Hiển thị cho mọi người</button>
    ${!["cancelled","done"].includes(b.status)?`<button class="btn btn-small btn-danger" data-bact="cancel" data-id="${esc(b.id)}">Hủy lịch</button>`:""}
   </div>
   <details class="admin-note" ${noteOpen.has(b.id)?"open":""}><summary>Ghi chú riêng (khách không thấy)</summary>
    <textarea data-bnote="${esc(b.id)}" rows="2" maxlength="500" placeholder="Ghi chú riêng…">${esc(noteDrafts[b.id]??b.admin_note??"")}</textarea>
    <button class="btn btn-small" data-bact="note" data-id="${esc(b.id)}">Lưu ghi chú</button></details>
  </div>`;
 }
 if(seq!==_adminRenderSeq)return;
 $("#adminBookings").innerHTML=bh||"<p class='muted'>Chưa có lịch riêng nào.</p>";
 $("#adminBookings").querySelectorAll("[data-bact]").forEach(btn=>btn.addEventListener("click",async()=>{
  if(btn.disabled)return;btn.disabled=true;
  const b=adminBookings.find(x=>x.id===btn.dataset.id);
  if(!b){btn.disabled=false;return;}
  try{
   if(btn.dataset.bact==="tts"){speakText(storySpeechText(b),"câu chuyện của "+b.display_name);return;}
   if(btn.dataset.bact==="story"){openStoryChooser({name:b.display_name,
    relationship:b.relationship,question:b.question,note:b.note||"",topic:b.topic||"other",detail:b.detail||""});return;}
   if(btn.dataset.bact==="zalo"){await copyText(zaloText(b),"Đã copy tin nhắc Zalo.");return;}
   const saveBooking=async(patch,onlyIfStatus=null)=>{
    if(DEMO){const target=demo.bookings.find(x=>x.id===b.id);
     if(!target)return false;
     if(onlyIfStatus&&target.status!==onlyIfStatus)return false;
     Object.assign(target,patch);demoSave();}
    else{let q=sb.from("bookings").update(patch).eq("id",b.id);
     if(onlyIfStatus)q=q.eq("status",onlyIfStatus);
     const {data,error}=await q.select("id");if(error)throw error;
     if(onlyIfStatus&&(!data||!data.length))return false;}
    await refresh();return true;};
   if(btn.dataset.bact==="note"){
    const ta=$("#adminBookings").querySelector(`[data-bnote="${esc(b.id)}"]`);
    await saveBooking({admin_note:ta?ta.value:""});delete _noteDraftStore[b.id];toast("Đã lưu ghi chú riêng.");return;}
   if(btn.dataset.bact==="cancel"&&!confirmAction(`Hủy lịch của ${b.display_name} ngày ${b.date} ${b.start_time}?`))return;
   const prev={status:b.status,done_at:b.done_at||null};
   const status=btn.dataset.bact==="confirm"?"confirmed"
    :btn.dataset.bact==="done"?"done":"cancelled";
   const patch={status};
   if(status==="done"||status==="cancelled")patch.done_at=nowISO();
   if(status==="confirmed")patch.confirmed_at=nowISO();
   const okB=await saveBooking(patch,b.status);
   if(!okB){toast("Lịch này vừa thay đổi trạng thái, trang đã cập nhật lại.");return;}
   if(status==="cancelled")toastUndo(`Đã hủy lịch của ${b.display_name}.`,
    async()=>{const cur=adminBookings.find(x=>x.id===b.id);
     if(cur&&cur.status!=="cancelled")throw new Error("Lịch đã thay đổi trạng thái, không hoàn tác được nữa.");
     await saveBooking(prev);});
  }catch(err){toast(friendlyError(err));}
  finally{btn.disabled=false;}
 }));
 $("#adminBlocks").innerHTML=adminBlocks.map(b=>
  `<div class="admin-item">${esc(b.date)} · ${esc(b.window_label||"Cả ngày")}${b.note?` · ${esc(b.note)}`:""}
   <button class="btn btn-small" data-block="${esc(b.id)}">Bỏ chặn</button></div>`).join("")
  ||"<p class='muted'>Chưa chặn ngày nào.</p>";
 $("#adminBlocks").querySelectorAll("[data-block]").forEach(btn=>btn.addEventListener("click",async()=>{
  const blk=adminBlocks.find(x=>x.id===btn.dataset.block);
  if(!confirmAction("Bỏ chặn khung này? Khách sẽ đặt được khung này."))return;
  try{
   if(DEMO){demo.blocked=demo.blocked.filter(x=>x.id!==btn.dataset.block);demoSave();}
   else{const {error}=await sb.from("blocked_slots").delete().eq("id",btn.dataset.block);if(error)throw error;}
   await refresh();
   toastUndo("Đã bỏ chặn khung.",async()=>{
    if(DEMO){demo.blocked.push(blk);demoSave();}
    else{const {id,...r}=blk;const {error}=await sb.from("blocked_slots").insert(r);if(error)throw error;}
    await refresh();});
  }catch(err){toast(friendlyError(err));}
 }));
 const pkgBox=$("#adminPackages");
 /* LỖI CŨ "xóa gói hiện thông báo nhưng không xóa": nút Xóa vừa bấm vẫn
    đang được focus bên trong pkgBox nên editingPkg=true, danh sách gói
    không được vẽ lại sau khi xóa (dù database đã xóa), và polling sau đó
    thấy dữ liệu không đổi nên cũng không vẽ lại. forcePkgRender bỏ qua
    cơ chế chống vẽ lại này sau thao tác lưu/xóa/đổi thứ tự. */
 const editingPkg=!forcePkgRender&&(pkgBox.dataset.dirty==="1"||pkgBox.contains(document.activeElement));
 forcePkgRender=false;
 if(!editingPkg){const visiblePkgs=packages.filter(p=>!p.deleted).sort((x,y)=>(x.sort||0)-(y.sort||0));pkgBox.innerHTML=visiblePkgs.map((p,i)=>
  `<div class="pkg-row" data-i="${i}">
    <label>Tên gói<input class="pk-name" value="${esc(p.name)}"></label>
    <label>Giá (đ)<input class="pk-price" type="number" min="0" step="1000" value="${esc(p.price)}"></label>
    <label class="wide">Mô tả<input class="pk-desc" value="${esc(p.description||"")}"></label>
    <label class="check"><input class="pk-active" type="checkbox" ${p.active?"checked":""}><span>Đang bán</span></label>
    <button class="btn btn-primary btn-small pk-save" type="button">Lưu gói</button>
    <button class="btn btn-small pk-up" type="button" aria-label="Đưa gói lên">↑</button>
    <button class="btn btn-small pk-down" type="button" aria-label="Đưa gói xuống">↓</button>
    <button class="btn btn-small btn-danger pk-delete" type="button">Xóa gói</button>
   </div>`).join("");
 pkgBox.querySelectorAll(".pkg-row").forEach(row=>{
  const p=visiblePkgs[Number(row.dataset.i)];
  row.querySelector(".pk-save").addEventListener("click",async()=>{
   const patch={name:row.querySelector(".pk-name").value.trim(),
    price:Number(row.querySelector(".pk-price").value),
    description:row.querySelector(".pk-desc").value.trim(),
    active:row.querySelector(".pk-active").checked};
   if(!patch.name){toast("Tên gói không được để trống nhé.");return;}
   if(!Number.isFinite(patch.price)||patch.price<0||!Number.isInteger(patch.price)){toast("Giá gói phải là số nguyên từ 0 trở lên nhé.");return;}
   if(patch.name.length>80||patch.description.length>200){toast("Tên/mô tả gói dài quá nhé.");return;}
   try{
    if(DEMO){const target=demo.packages.find(x=>x.id===p.id)||p;
     Object.assign(target,patch);demoSave();}
    else{const {error}=await sb.from("packages").update(patch).eq("id",p.id);if(error)throw error;}
    delete pkgBox.dataset.dirty;forcePkgRender=true;lastAdminSig="";
    buildForms();await refresh();renderCustomer(true);toast("Đã lưu bảng giá.");
   }catch(err){toast(friendlyError(err));}
  });
  const movePkg=async dir=>{
   const vis=packages.filter(x=>!x.deleted).sort((a,b)=>(a.sort||0)-(b.sort||0));
   const i=vis.findIndex(x=>x.id===p.id),j=i+dir;
   if(j<0||j>=vis.length)return;
   [vis[i],vis[j]]=[vis[j],vis[i]];
   try{for(let k=0;k<vis.length;k++){
     if(DEMO){const t=demo.packages.find(x=>x.id===vis[k].id);if(t)t.sort=k+1;}
     else{const {error}=await sb.from("packages").update({sort:k+1}).eq("id",vis[k].id);if(error)throw error;}}
    if(DEMO)demoSave();
    delete pkgBox.dataset.dirty;forcePkgRender=true;lastAdminSig="";buildForms();await refresh();renderCustomer(true);
   }catch(err){toast(friendlyError(err));}};
  row.querySelector(".pk-up").addEventListener("click",()=>movePkg(-1));
  row.querySelector(".pk-down").addEventListener("click",()=>movePkg(1));
  row.querySelector(".pk-delete").addEventListener("click",async()=>{
   if(!confirmAction(`Xóa gói "${p.name}"? Khách sẽ không thấy gói này nữa.`))return;
   try{
    const used=adminQueue.some(e=>e.package_id===p.id)||adminBookings.some(b=>b.package_id===p.id);
    if(DEMO){
     if(used){const t=demo.packages.find(x=>x.id===p.id)||p;t.deleted=true;t.active=false;}
     else demo.packages=demo.packages.filter(x=>x.id!==p.id);
     demoSave();
    }else if(used){
     const {data,error}=await sb.from("packages").update({deleted:true,active:false}).eq("id",p.id).select("id");
     if(error)throw error;
     if(!data||!data.length)throw new Error("Không xóa được gói. Bạn chạy lại file supabase-setup.sql mới nhất trong Supabase rồi thử lại nhé.");
    }else{
     const {data,error}=await sb.from("packages").delete().eq("id",p.id).select("id");
     if(error||!data||!data.length){ // còn lượt cũ ngoài 500 lượt đã tải, hoặc RLS chặn xóa cứng: xóa mềm
      const r=await sb.from("packages").update({deleted:true,active:false}).eq("id",p.id).select("id");
      if(r.error)throw r.error;
      if(!r.data||!r.data.length)throw new Error("Không xóa được gói. Bạn chạy lại file supabase-setup.sql mới nhất trong Supabase rồi thử lại nhé.");}
    }
    delete pkgBox.dataset.dirty;forcePkgRender=true;lastAdminSig="";buildForms();await refresh();renderCustomer(true);
    toast(used?"Đã xóa gói khỏi bảng giá (lượt cũ vẫn giữ tên gói).":"Đã xóa gói.");
   }catch(err){toast(friendlyError(err));}
  });});
 }
 const sf=$("#settingsForm");
 if(sf.dataset.dirty!=="1"&&!sf.contains(document.activeElement)){
  sf.elements.namedItem("tiktok_url").value=settings.tiktok_url||"";
  sf.elements.namedItem("payment_text").value=settings.payment_text||"";
  sf.elements.namedItem("avg_minutes").value=settings.avg_minutes||5;}
}
$("#adminPackages").addEventListener("input",e=>{$("#adminPackages").dataset.dirty="1";});
$("#settingsForm").addEventListener("input",e=>{$("#settingsForm").dataset.dirty="1";});
let _addingPkg=false;
$("#addPackage").addEventListener("click",async()=>{
 if(_addingPkg)return;_addingPkg=true;
 try{
 const p={id:uid(),name:"Gói mới",price:50000,description:"",active:false,deleted:false,
  sort:Math.max(0,...packages.map(x=>x.sort||0))+1};
 if(DEMO){demo.packages.push(p);demoSave();}
 else{const {id,...row}=p;const {error}=await sb.from("packages").insert(row);
  if(error){toast(friendlyError(error));return;}}
 delete $("#adminPackages").dataset.dirty;forcePkgRender=true;
 lastAdminSig="";buildForms();await refresh();renderCustomer(true);toast("Đã thêm gói ở trạng thái tắt. Sửa tên/giá rồi tích Đang bán nhé.");
 }finally{_addingPkg=false;}});
$("#blockForm").addEventListener("submit",async e=>{
 e.preventDefault();const d=formData(e.target);
 if(!d.date||d.date<localDateStr()){toast("Ngày chặn phải từ hôm nay trở đi nhé.");return;}
 if(adminBlocks.some(b=>b.date===d.date&&(b.window_label||"")===(d.window||""))){
  toast("Khung này đã bị chặn rồi.");return;}
 const affected=adminBookings.filter(b=>b.date===d.date
  &&["pending","confirmed"].includes(b.status)
  &&(!d.window||b.window_label===d.window));
 if(affected.length&&!confirmAction(`Ngày này đang có ${affected.length} lịch đã đặt. Chặn khung chỉ ngăn khách đặt mới, lịch cũ vẫn giữ nguyên. Tiếp tục chặn?`))return;
 const row={id:uid(),date:d.date,window_label:d.window||null,note:d.note};
 if(DEMO){demo.blocked.push(row);demoSave();}
 else{const {id,...r}=row;const {error}=await sb.from("blocked_slots").insert(r);
  if(error){toast(friendlyError(error));return;}}
 e.target.reset();lastAdminSig="";await refresh();toast("Đã chặn khung giờ.");});
$("#settingsForm").addEventListener("submit",async e=>{
 e.preventDefault();const d=formData(e.target);
 if(d.tiktok_url&&!/^https:\/\/(www\.)?tiktok\.com\//.test(d.tiktok_url)){
  toast("Link TikTok phải bắt đầu bằng https://www.tiktok.com/ nhé.");return;}
 try{await setSetting("tiktok_url",d.tiktok_url);await setSetting("payment_text",d.payment_text);
  await setSetting("avg_minutes",Math.min(60,Math.max(1,Number(d.avg_minutes)||5)));
  delete $("#settingsForm").dataset.dirty;lastAdminSig="";await refresh();
  toast("Đã lưu cài đặt.");}catch(err){toast(friendlyError(err));}
});

/* ---------- Công cụ quản trị: chuông, thông báo, CSV, dọn bill ---------- */
function updateSoundBtn(){$("#soundToggle").textContent=soundOn?"Tắt chuông báo khách mới":"Bật chuông báo khách mới";}
$("#soundToggle").addEventListener("click",()=>{
 soundOn=!soundOn;localStorage.setItem("tarot-sound",soundOn?"1":"0");updateSoundBtn();
 if(soundOn){beep(SOUNDS.paid());toast("Đã bật chuông. Có khách mới/bill mới/lịch mới sẽ kêu tiếng khác nhau.");}
 else toast("Đã tắt chuông báo khách mới.");
});
updateSoundBtn();
$("#notifyBtn").addEventListener("click",async()=>{
 if(!window.Notification){toast("Trình duyệt này không hỗ trợ thông báo.");return;}
 const perm=await Notification.requestPermission();
 toast(perm==="granted"?"Đã bật thông báo trình duyệt.":"Bạn chưa cho phép thông báo trình duyệt.");
});
$("#exportCsv").addEventListener("click",()=>{
 const blob=new Blob([buildCsv()],{type:"text/csv;charset=utf-8"});
 const a=document.createElement("a");a.href=URL.createObjectURL(blob);
 a.download="tarot-huong-noi-"+localDateStr()+".csv";a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),2000);
 toast("Đã xuất file CSV.");
});
$("#cleanupBills").addEventListener("click",async()=>{
 const days=Number($("#billCleanupDays").value)||30;
 if(!confirmAction(`Xóa ảnh bill cũ hơn ${days} ngày? Hồ sơ khách vẫn giữ, chỉ xóa ảnh bill.`))return;
 try{
  const cutoff=Date.now()-days*864e5;let removed=0;
  if(DEMO){
   [...demo.queue,...demo.bookings].forEach(x=>{
    if(x.bill_data&&new Date(x.done_at||x.created_at).getTime()<cutoff){x.bill_data="";removed++;}});
   demoSave();
  }else{
   const old=[...adminQueue,...adminBookings].filter(x=>x.bill_path
    &&new Date(x.done_at||x.created_at).getTime()<cutoff);
   const paths=old.map(x=>x.bill_path);
   if(paths.length){
    const {error}=await sb.storage.from("bills").remove(paths);if(error)throw error;
    for(const x of old){
     const table=adminQueue.includes(x)?"queue_entries":"bookings";
     await sb.from(table).update({bill_path:null}).eq("id",x.id);removed++;}}
  }
  lastAdminSig="";await refresh();
  toast(removed?`Đã xóa ${removed} ảnh bill cũ.`:"Không có ảnh bill nào cũ hơn mốc này.");
 }catch(err){toast(friendlyError(err));}
});
let _searchTimer=null;
$("#adminSearch").addEventListener("input",e=>{adminSearch=e.target.value.trim();
 clearTimeout(_searchTimer);_searchTimer=setTimeout(()=>{lastAdminSig="";renderAdmin();},160);});
$("#adminStatusFilter").addEventListener("change",e=>{adminStatusFilter=e.target.value;lastAdminSig="";renderAdmin();});
$("#showCancelledBookings").addEventListener("change",e=>{showCancelledBookings=e.target.checked;lastAdminSig="";renderAdmin();});
/* Tab quản trị: mặc định Live chỉ hiện hàng chờ cho đỡ rối lúc đang live,
   các mục khác bấm tab nào mới hiện mục đó. Nhớ tab trong phiên làm việc;
   polling vẽ lại không đổi tab đang mở. */
let adminTab=sessionStorage.getItem("tarot-admin-tab")||"live";
function setAdminTab(name){
 if(!document.querySelector(`[data-admin-pane="${name}"]`))name="live";
 adminTab=name;
 try{sessionStorage.setItem("tarot-admin-tab",name);}catch(e){}
 document.querySelectorAll("[data-admin-tab]").forEach(b=>{
  const on=b.dataset.adminTab===name;
  b.classList.toggle("active",on);b.setAttribute("aria-selected",on?"true":"false");});
 document.querySelectorAll("[data-admin-pane]").forEach(p=>{
  p.hidden=p.dataset.adminPane!==name;});
}
document.querySelectorAll("[data-admin-tab]").forEach(b=>
 b.addEventListener("click",()=>setAdminTab(b.dataset.adminTab)));
setAdminTab(adminTab);
/* Donate mì tôm: copy số tài khoản */
$("#copyDonate").addEventListener("click",async()=>{
 const acc="64505997799";
 try{await navigator.clipboard.writeText(acc);
  toast("Đã copy số tài khoản MB Bank "+acc);}
 catch(e){
  const ta=document.createElement("textarea");ta.value=acc;
  ta.style.position="fixed";ta.style.opacity="0";document.body.appendChild(ta);
  ta.select();
  let ok=false;try{ok=document.execCommand("copy");}catch(err){}
  ta.remove();
  toast(ok?"Đã copy số tài khoản MB Bank "+acc
   :"Bạn copy tay số MB Bank "+acc+" nhé.");
 }
});


/* ============================================================
   BỔ TRỢ CHỈ CHO QUẢN TRỊ (17/12/2026)
   Khách chỉ chọn vấn đề cần xem; cung hoàng đạo / con giáp /
   số chủ đạo / độ hợp / công cụ tra cứu KHÔNG render ở phía
   khách, chỉ hiện trong thẻ quản trị và tab Công cụ tra cứu.
   Mọi con số % chỉ là tham khảo mở đầu câu chuyện, không phán chắc.
   ============================================================ */
const TOPICS={love:"Tình yêu",work:"Công việc",study:"Học tập",other:"Khác"};
const topicLabel=t=>TOPICS[t]||TOPICS.other;
const normSearch=s=>String(s||"").toLowerCase().normalize("NFD")
 .replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");

/* Cung hoàng đạo: [tên, ngày bắt đầu, tháng bắt đầu, nguyên tố,
   keywords tình cảm, keywords công việc, keywords học tập,
   điểm mạnh, điểm yếu, hợp ngành/nghề, hợp ngành học, số hợp] */
const ZODIAC=[
 ["Bạch Dương",21,3,"Lửa","nồng nhiệt, thẳng, thích chinh phục, dễ ghen khi bị lạnh nhạt","tiên phong, quyết nhanh, dám chịu trách nhiệm","học nhanh khi có mục tiêu, thích thử thách, dễ chán lý thuyết dài","dũng cảm, chủ động, truyền lửa","nóng vội, thiếu kiên nhẫn, dễ cãi thắng thua","kinh doanh, thể thao, kỹ thuật hiện trường, khởi nghiệp, bán hàng","kỹ thuật, quản trị kinh doanh, thể dục thể thao, truyền thông","1, 9"],
 ["Kim Ngưu",20,4,"Đất","chung thủy, chậm mà chắc, cần cảm giác an toàn, hơi chiếm hữu","bền bỉ, thực tế, giỏi giữ tiền và quy trình","học chắc nền tảng, nhớ lâu, cần môi trường yên tĩnh","kiên định, đáng tin, gu thẩm mỹ tốt","cứng đầu, ngại thay đổi, giữ cảm xúc lâu","tài chính, ngân hàng, ẩm thực, bất động sản, thiết kế, nông nghiệp","tài chính, kế toán, kiến trúc, ẩm thực, nghệ thuật","2, 6"],
 ["Song Tử",21,5,"Khí","duyên nói chuyện, tò mò, cần mới mẻ, dễ phân tâm","linh hoạt, giao tiếp, đa nhiệm, bắt trend nhanh","tiếp thu nhanh, hợp học qua thảo luận, dễ nhảy chủ đề","thông minh, hài hước, thích nghi tốt","thiếu kiên định, nói nhiều hơn làm, dễ chán","truyền thông, marketing, bán hàng, giáo dục, công nghệ, viết lách","truyền thông, ngoại ngữ, marketing, công nghệ thông tin","3, 5"],
 ["Cự Giải",21,6,"Nước","ấm áp, chăm sóc, nhạy cảm, nhớ dai chuyện cũ","tận tâm, trực giác tốt, hợp môi trường thân thiện","học tốt khi có cảm xúc và người hướng dẫn tận tâm","đồng cảm, bảo vệ người thân, trực giác mạnh","dễ tủi thân, phòng thủ, khó buông quá khứ","chăm sóc sức khỏe, giáo dục mầm non, ẩm thực, bất động sản, tâm lý","tâm lý học, giáo dục, y tế, xã hội học","2, 7"],
 ["Sư Tử",23,7,"Lửa","kiểm soát, ghen tuông, thích được ngưỡng mộ, yêu rực rỡ và hào phóng","lãnh đạo, chủ động, tự tin trình bày, thích ghi nhận","học tốt khi được thể hiện, hợp thuyết trình và thi đua","tự tin, hào phóng, có tố chất lãnh đạo","tự ái cao, thích kiểm soát, khó nhận sai","quản lý, giải trí, truyền thông, kinh doanh, đào tạo, sự kiện","quản trị, truyền thông, nghệ thuật biểu diễn, marketing","1, 4"],
 ["Xử Nữ",23,8,"Đất","tinh tế, quan tâm chi tiết, hay lo và cầu toàn trong tình cảm","cẩn thận, phân tích, giỏi quy trình và kiểm soát chất lượng","học hệ thống, ghi chép kỹ, dễ áp lực điểm số","tỉ mỉ, trách nhiệm, óc phân tích","cầu toàn, hay phê bình, lo âu","kế toán, kiểm toán, y tế, dữ liệu, biên tập, vận hành","y dược, kế toán, khoa học dữ liệu, ngôn ngữ","5, 7"],
 ["Thiên Bình",23,9,"Khí","lãng mạn, cần cân bằng, sợ xung đột, coi trọng hình thức","ngoại giao, hợp tác, thẩm mỹ, giỏi đàm phán","học tốt theo nhóm, hợp tranh luận và nghệ thuật","duyên dáng, công bằng, biết lắng nghe","do dự, né quyết định khó, dễ chiều lòng người khác","luật, ngoại giao, thiết kế, nhân sự, quan hệ công chúng","luật, quan hệ quốc tế, thiết kế, tâm lý","6, 9"],
 ["Bọ Cạp",23,10,"Nước","sâu sắc, chung thủy, ghen ngầm, khó tin tưởng hoàn toàn","tập trung, chiến lược, giỏi việc khó và bí mật","đào sâu nghiên cứu, nhớ lâu, không thích học hời hợt","quyết liệt, trực giác, sức bền tinh thần","đa nghi, giữ hận, kiểm soát cảm xúc","nghiên cứu, tài chính, điều tra, tâm lý, phẫu thuật, dữ liệu","tâm lý, y học, nghiên cứu, tài chính, công nghệ","8, 9"],
 ["Nhân Mã",22,11,"Lửa","tự do, thẳng thắn, thích phiêu lưu, sợ bị ràng buộc","tầm nhìn xa, truyền cảm hứng, hợp môi trường quốc tế","học qua trải nghiệm, hợp ngoại ngữ và du học","lạc quan, ham học hỏi, trung thực","thiếu kiên nhẫn, nói thẳng dễ mất lòng, mau chán","du lịch, giáo dục, xuất bản, quốc tế, thể thao, khởi nghiệp","ngoại ngữ, du lịch, quan hệ quốc tế, giáo dục","3, 9"],
 ["Ma Kết",22,12,"Đất","nghiêm túc, trách nhiệm, chậm mở lòng, yêu bằng hành động","kỷ luật, tham vọng, giỏi quản lý dài hạn","học bền bỉ, có kế hoạch, chịu áp lực tốt","kiên trì, thực tế, đáng tin cậy","khô khan, ôm việc, khó thể hiện cảm xúc","quản lý, tài chính, xây dựng, luật, hành chính, bất động sản","quản trị, tài chính, luật, kỹ thuật, xây dựng","8, 4"],
 ["Bảo Bình",20,1,"Khí","độc lập, cần không gian riêng, yêu kiểu bạn bè tri kỷ","sáng tạo, công nghệ, tư duy hệ thống, thích đổi mới","học qua công nghệ, ý tưởng mới, hợp nghiên cứu độc lập","sáng tạo, nhân văn, tư duy độc lập","xa cách cảm xúc, bướng với quy tắc, khó đoán","công nghệ, khoa học, sáng tạo nội dung, tổ chức xã hội","công nghệ thông tin, khoa học, thiết kế, truyền thông số","4, 7"],
 ["Song Ngư",19,2,"Nước","lãng mạn, mơ mộng, dễ đồng cảm và hy sinh","trực giác, sáng tạo, hợp nghệ thuật và chăm sóc người khác","học bằng hình ảnh cảm xúc, hợp nghệ thuật, dễ mất tập trung","giàu cảm xúc, sáng tạo, nhân hậu","mơ hồ, né thực tế, dễ bị ảnh hưởng tâm trạng","nghệ thuật, âm nhạc, điện ảnh, chăm sóc, từ thiện, thiết kế","nghệ thuật, âm nhạc, tâm lý, thiết kế, y tế","3, 7"]
].map(a=>({name:a[0],d:a[1],m:a[2],element:a[3],love:a[4],work:a[5],study:a[6],
 strengths:a[7],weaknesses:a[8],careers:a[9],studyFields:a[10],lucky:a[11]}));
function zodiacOf(day,month){
 if(!day||!month)return null;
 let found=ZODIAC[9]; // Ma Kết bao quanh đầu năm
 for(const z of ZODIAC){
  if(month===z.m&&day>=z.d)found=z;
  else if(month===z.m%12+1&&day< (ZODIAC[(ZODIAC.indexOf(z)+1)%12].d))found=z;
 }
 // Cách chắc chắn: mốc bắt đầu trong năm
 const starts=ZODIAC.map(z=>({z,key:z.m*100+z.d})).sort((a,b)=>a.key-b.key);
 const key=month*100+day;let cur=starts[starts.length-1].z;
 for(const s of starts)if(key>=s.key)cur=s.z;
 return cur;
}
const zodiacDates=z=>{
 const i=ZODIAC.indexOf(z),next=ZODIAC[(i+1)%12];
 const end=new Date(2024,next.m-1,next.d-1);
 return `${z.d}/${z.m} – ${end.getDate()}/${end.getMonth()+1}`;};
const ELEMENT_OK={Lửa:["Lửa","Khí"],Khí:["Khí","Lửa"],Đất:["Đất","Nước"],Nước:["Nước","Đất"]};
const zodiacCompatSigns=z=>ZODIAC.filter(x=>x!==z&&ELEMENT_OK[z.element].includes(x.element)).map(x=>x.name);

/* Con giáp + can chi + nạp âm */
const ANIMALS=["Tý","Sửu","Dần","Mão","Thìn","Tỵ","Ngọ","Mùi","Thân","Dậu","Tuất","Hợi"];
const CANS=["Giáp","Ất","Bính","Đinh","Mậu","Kỷ","Canh","Tân","Nhâm","Quý"];
const NAP_AM=[["Hải Trung Kim","Kim"],["Lư Trung Hỏa","Hỏa"],["Đại Lâm Mộc","Mộc"],["Lộ Bàng Thổ","Thổ"],
 ["Kiếm Phong Kim","Kim"],["Sơn Đầu Hỏa","Hỏa"],["Giản Hạ Thủy","Thủy"],["Thành Đầu Thổ","Thổ"],
 ["Bạch Lạp Kim","Kim"],["Dương Liễu Mộc","Mộc"],["Tuyền Trung Thủy","Thủy"],["Ốc Thượng Thổ","Thổ"],
 ["Tích Lịch Hỏa","Hỏa"],["Tùng Bách Mộc","Mộc"],["Trường Lưu Thủy","Thủy"],["Sa Trung Kim","Kim"],
 ["Sơn Hạ Hỏa","Hỏa"],["Bình Địa Mộc","Mộc"],["Bích Thượng Thổ","Thổ"],["Kim Bạch Kim","Kim"],
 ["Phú Đăng Hỏa","Hỏa"],["Thiên Hà Thủy","Thủy"],["Đại Trạch Thổ","Thổ"],["Thoa Xuyến Kim","Kim"],
 ["Tang Đố Mộc","Mộc"],["Đại Khê Thủy","Thủy"],["Sa Trung Thổ","Thổ"],["Thiên Thượng Hỏa","Hỏa"],
 ["Thạch Lựu Mộc","Mộc"],["Đại Hải Thủy","Thủy"]];
/* Ngày Tết (mùng 1 âm lịch) gần đúng 1950–2050, dạng MMDD theo năm dương.
   Vài năm Tết Việt Nam lệch 1 ngày so với lịch Trung Quốc; sinh sát Tết
   nên kiểm tra lại. Đã chỉnh các năm lệch rõ: 1968, 1985, 2007. */
const TET={1950:217,1951:206,1952:127,1953:214,1954:203,1955:124,1956:212,1957:131,1958:218,1959:208,
1960:128,1961:215,1962:205,1963:125,1964:213,1965:202,1966:121,1967:209,1968:129,1969:217,
1970:206,1971:127,1972:215,1973:203,1974:123,1975:211,1976:131,1977:218,1978:207,1979:128,
1980:216,1981:205,1982:125,1983:213,1984:202,1985:121,1986:209,1987:129,1988:217,1989:206,
1990:127,1991:215,1992:204,1993:123,1994:210,1995:131,1996:219,1997:207,1998:128,1999:216,
2000:205,2001:124,2002:212,2003:201,2004:122,2005:209,2006:129,2007:217,2008:207,2009:126,
2010:214,2011:203,2012:123,2013:210,2014:131,2015:219,2016:208,2017:128,2018:216,2019:205,
2020:125,2021:212,2022:201,2023:122,2024:210,2025:129,2026:217,2027:206,2028:126,2029:213,
2030:203,2031:123,2032:211,2033:131,2034:219,2035:208,2036:128,2037:215,2038:204,2039:124,
2040:212,2041:201,2042:122,2043:210,2044:130,2045:217,2046:206,2047:126,2048:214,2049:202,2050:123};
function lunarYearOf(day,month,year){
 if(!year)return null;
 if(day&&month&&TET[year]&&(month*100+day)<TET[year])return year-1;
 return year;
}
function animalInfo(lunarYear){
 if(!lunarYear)return null;
 const idx=((lunarYear-4)%12+12)%12,can=((lunarYear-4)%10+10)%10;
 const pair=Math.floor((((lunarYear-1984)%60)+60)%60/2);
 return {idx,animal:ANIMALS[idx],canChi:`${CANS[can]} ${ANIMALS[idx]}`,
  napAm:NAP_AM[pair][0],element:NAP_AM[pair][1],lunarYear};
}
const TAM_HOP=[[0,4,8],[1,5,9],[2,6,10],[3,7,11]];
const LUC_HOP=[[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
const TU_HANH=[[0,3,6,9],[1,4,7,10],[2,5,8,11]];
const inGroup=(groups,a,b)=>groups.some(g=>g.includes(a)&&g.includes(b));
function animalRelations(idx){
 const tam=TAM_HOP.find(g=>g.includes(idx)).filter(x=>x!==idx).map(x=>ANIMALS[x]);
 const luc=LUC_HOP.flatMap(p=>p[0]===idx?[ANIMALS[p[1]]]:p[1]===idx?[ANIMALS[p[0]]]:[]);
 const xung=ANIMALS[(idx+6)%12];
 const tu=TU_HANH.find(g=>g.includes(idx)).filter(x=>x!==idx).map(x=>ANIMALS[x]);
 return {tamHop:tam,lucHop:luc,lucXung:xung,tuHanhXung:tu,
  hop:[...tam,...luc],khac:[...new Set([xung,...tu])]};
}
const ELEMENT_SINH={Kim:"Thủy",Thủy:"Mộc",Mộc:"Hỏa",Hỏa:"Thổ",Thổ:"Kim"};
const ELEMENT_KHAC={Kim:"Mộc",Mộc:"Thổ",Thổ:"Thủy",Thủy:"Hỏa",Hỏa:"Kim"};

/* Số chủ đạo */
const LIFE_PATH={
 1:{kw:"độc lập, tiên phong, lãnh đạo",strong:"tự chủ, quyết đoán, dám mở đường",weak:"cố chấp, khó nhờ người khác, dễ cô đơn",love:"yêu rõ ràng, cần được tôn trọng, sợ bị kiểm soát",work:"hợp vị trí dẫn dắt, khởi nghiệp, bán hàng",study:"hợp ngành quản trị, kỹ thuật, kinh doanh; học tốt khi tự đặt mục tiêu",careers:"quản lý, khởi nghiệp, kinh doanh, kỹ thuật",abroad:"hợp đi xa tự lập, du học có mục tiêu rõ",lucky:"1, 9",compat:"2, 3, 9"},
 2:{kw:"nhạy cảm, hòa hợp, trực giác",strong:"lắng nghe, kiên nhẫn, giỏi kết nối",weak:"do dự, dễ bị ảnh hưởng, ngại va chạm",love:"dịu dàng, cần an toàn cảm xúc, sợ bị bỏ rơi",work:"hợp hỗ trợ, nhân sự, chăm sóc khách hàng, đàm phán mềm",study:"hợp tâm lý, giáo dục, ngoại ngữ, nghệ thuật; học tốt theo cặp/nhóm nhỏ",careers:"nhân sự, tâm lý, giáo dục, chăm sóc khách hàng",abroad:"đi xa hợp khi có người đồng hành hoặc cộng đồng hỗ trợ",lucky:"2, 6",compat:"1, 6, 8"},
 3:{kw:"sáng tạo, biểu đạt, lạc quan",strong:"giao tiếp, ý tưởng, truyền cảm hứng",weak:"phân tán, cảm xúc thất thường, thiếu bền bỉ",love:"vui vẻ, lãng mạn, cần được lắng nghe và khen ngợi",work:"hợp truyền thông, sáng tạo, đào tạo, giải trí",study:"hợp truyền thông, nghệ thuật, ngoại ngữ; học qua nói/viết/thuyết trình",careers:"truyền thông, marketing, nghệ thuật, đào tạo",abroad:"rất hợp môi trường quốc tế, trao đổi văn hóa",lucky:"3, 6",compat:"1, 5, 9"},
 4:{kw:"kỷ luật, thực tế, xây nền",strong:"bền bỉ, tổ chức, đáng tin",weak:"cứng nhắc, lo xa, khó thả lỏng",love:"chung thủy, yêu bằng trách nhiệm, chậm thể hiện",work:"hợp vận hành, kỹ thuật, tài chính, quản lý dự án",study:"hợp kỹ thuật, kế toán, luật, xây dựng; học theo lộ trình rõ",careers:"kỹ thuật, vận hành, tài chính, xây dựng",abroad:"hợp du học ngành nghề rõ ràng, có kế hoạch tài chính",lucky:"4, 8",compat:"2, 6, 8"},
 5:{kw:"tự do, linh hoạt, trải nghiệm",strong:"thích nghi, nhanh trí, dám thay đổi",weak:"mau chán, bốc đồng, khó cam kết dài hạn",love:"hấp dẫn, cần mới mẻ và không gian riêng",work:"hợp kinh doanh, du lịch, truyền thông, công việc di chuyển",study:"hợp ngoại ngữ, du lịch, marketing, công nghệ; học qua trải nghiệm",careers:"kinh doanh, du lịch, truyền thông, bán hàng",abroad:"rất hợp đi nước ngoài, du học, làm việc quốc tế",lucky:"5, 3",compat:"3, 5, 7"},
 6:{kw:"yêu thương, trách nhiệm, thẩm mỹ",strong:"chăm sóc, hài hòa, có trách nhiệm gia đình",weak:"ôm đồm, kiểm soát vì lo, khó buông",love:"ấm áp, hướng gia đình, cần cảm giác được cần đến",work:"hợp giáo dục, y tế, thiết kế, dịch vụ, nhân sự",study:"hợp giáo dục, y tế, thiết kế, tâm lý; học tốt khi có động lực vì người thân",careers:"giáo dục, y tế, thiết kế, dịch vụ khách hàng",abroad:"đi xa hợp khi ổn định chỗ ở và cộng đồng",lucky:"6, 2",compat:"2, 4, 9"},
 7:{kw:"chiêm nghiệm, phân tích, tâm linh",strong:"sâu sắc, nghiên cứu, trực giác",weak:"khép kín, đa nghi, khó tin người",love:"cần tri kỷ, không gian riêng, yêu chậm mà sâu",work:"hợp nghiên cứu, dữ liệu, công nghệ, tư vấn chuyên sâu",study:"hợp khoa học, công nghệ, tâm lý, triết học; học một mình hiệu quả",careers:"nghiên cứu, dữ liệu, công nghệ, tư vấn",abroad:"hợp du học nghiên cứu, môi trường yên tĩnh",lucky:"7, 4",compat:"5, 7, 9"},
 8:{kw:"tham vọng, tiền bạc, quyền lực",strong:"quản lý tài chính, quyết đoán, chịu áp lực",weak:"tham công tiếc việc, kiểm soát, khó cân bằng tình cảm",love:"bảo vệ người yêu bằng vật chất, cần tôn trọng vị thế",work:"hợp kinh doanh, tài chính, quản lý, bất động sản",study:"hợp tài chính, quản trị, luật kinh tế; học gắn mục tiêu nghề nghiệp",careers:"tài chính, kinh doanh, quản lý, bất động sản",abroad:"hợp học/làm nước ngoài mảng kinh doanh, tài chính",lucky:"8, 4",compat:"2, 4, 6"},
 9:{kw:"nhân ái, lý tưởng, bao dung",strong:"truyền cảm hứng, rộng lượng, tầm nhìn",weak:"mơ mộng, ôm chuyện thiên hạ, dễ thất vọng",love:"lãng mạn, hy sinh, cần người hiểu lý tưởng sống",work:"hợp giáo dục, nghệ thuật, xã hội, chữa lành, truyền thông",study:"hợp giáo dục, nghệ thuật, xã hội học, y tế cộng đồng",careers:"giáo dục, nghệ thuật, xã hội, truyền thông",abroad:"hợp đi xa vì lý tưởng, tình nguyện, học bổng cộng đồng",lucky:"9, 3",compat:"1, 3, 6"},
 11:{kw:"trực giác mạnh, truyền cảm hứng (số master 11)",strong:"nhạy bén, sáng tạo, có sức hút tinh thần",weak:"căng thẳng, nhạy cảm quá mức, khó ổn định",love:"kết nối tâm hồn mạnh, cần người hiểu cảm xúc sâu",work:"hợp tư vấn, sáng tạo, giáo dục, tâm linh, truyền thông",study:"hợp tâm lý, nghệ thuật, truyền thông; cần cân bằng nghỉ ngơi",careers:"tư vấn, sáng tạo, giáo dục, truyền thông",abroad:"hợp môi trường quốc tế giàu văn hóa",lucky:"2, 11",compat:"2, 6, 9"},
 22:{kw:"kiến tạo lớn, thực tế hóa lý tưởng (số master 22)",strong:"tổ chức quy mô lớn, bền bỉ, tầm nhìn dài hạn",weak:"áp lực tự đặt cao, ôm đồm, chậm thư giãn",love:"nghiêm túc xây tương lai, cần bạn đồng hành cùng chí hướng",work:"hợp quản lý dự án lớn, xây dựng, tài chính, tổ chức",study:"hợp quản trị, kỹ thuật, kiến trúc, tài chính",careers:"quản lý dự án, xây dựng, tài chính, tổ chức",abroad:"hợp du học/làm dự án quốc tế dài hạn",lucky:"4, 22",compat:"4, 8, 6"}
};
function lifePathOf(day,month,year){
 if(!day||!month||!year)return null;
 let sum=String(day).padStart(2,"0")+String(month).padStart(2,"0")+String(year);
 let n=[...sum].reduce((a,c)=>a+Number(c),0);
 while(n>9&&n!==11&&n!==22)n=[...String(n)].reduce((a,c)=>a+Number(c),0);
 return n;
}

/* Parse ngày sinh chữ tự do: 12/03/1998, 12-3-1998, 1998-03-12,
   12.03.1998, "12 tháng 3 năm 1998", chỉ năm 1998. Sai -> null. */
function parseDob(text){
 const s=String(text||"").trim();
 if(!s)return null;
 const noRemember=/không nhớ|khong nho|không biết/i.test(s);
 let day=null,month=null,year=null;
 const iso=s.match(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/);
 const dmy=s.match(/(\d{1,2})\s*(?:\/|-|\.|tháng)\s*(\d{1,2})(?:\s*(?:\/|-|\.|năm)\s*(\d{2,4}))?/i);
 if(iso){year=+iso[1];month=+iso[2];day=+iso[3];}
 else if(dmy){day=+dmy[1];month=+dmy[2];
  if(dmy[3]){year=+dmy[3];if(year<100)year+=year<=30?2000:1900;}}
 if(!year){const y=s.match(/\b(19\d{2}|20\d{2})\b/);if(y)year=+y[1];}
 if(noRemember&&!year&&!day)return null;
 if(!year&&!day)return null;
 const thisYear=new Date().getFullYear();
 if(year&&(year<1900||year>thisYear))return null;
 if(day&&month){
  if(month<1||month>12||day<1)return year?{day:null,month:null,year,full:false,yearOnly:true}:null;
  const leap=year?((year%4===0&&year%100!==0)||year%400===0):true;
  const dim=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
  if(day>dim)return year?{day:null,month:null,year,full:false,yearOnly:true}:null;
 }
 return {day,month,year,full:!!(day&&month&&year),yearOnly:!!(year&&!day)};
}
function personInsight(dobText){
 const p=parseDob(dobText);
 if(!p)return null;
 const zodiac=(p.day&&p.month)?zodiacOf(p.day,p.month):null;
 const lunar=p.year?lunarYearOf(p.day,p.month,p.year):null;
 const animal=lunar?animalInfo(lunar):null;
 const lp=p.full?lifePathOf(p.day,p.month,p.year):null;
 return {parsed:p,zodiac,animal,lifePath:lp,life:LIFE_PATH[lp]||null,
  relations:animal?animalRelations(animal.idx):null};
}
function compatibility(a,b){
 if(!a||!b||!a.animal||!b.animal)return null;
 let score=55;const notes=[];
 const ai=a.animal.idx,bi=b.animal.idx;
 if(ai===bi){score+=8;notes.push(`Cùng tuổi ${a.animal.animal}: dễ hiểu nhau (+8)`);}
 else if(inGroup(TAM_HOP,ai,bi)){score+=20;notes.push(`Tam hợp ${a.animal.animal} – ${b.animal.animal} (+20)`);}
 else if(inGroup(LUC_HOP,ai,bi)){score+=18;notes.push(`Lục hợp ${a.animal.animal} – ${b.animal.animal} (+18)`);}
 else if(Math.abs(ai-bi)===6){score-=22;notes.push(`Lục xung ${a.animal.animal} – ${b.animal.animal} (−22)`);}
 else if(inGroup(TU_HANH,ai,bi)){score-=15;notes.push(`Nằm trong tứ hành xung ${a.animal.animal} – ${b.animal.animal} (−15)`);}
 else notes.push(`Tuổi ${a.animal.animal} – ${b.animal.animal}: không hợp/xung rõ (0)`);
 if(a.zodiac&&b.zodiac){
  if(a.zodiac.element===b.zodiac.element){score+=12;notes.push(`Cùng nguyên tố ${a.zodiac.element} (${a.zodiac.name} – ${b.zodiac.name}) (+12)`);}
  else if(ELEMENT_OK[a.zodiac.element].includes(b.zodiac.element)){score+=10;notes.push(`Nguyên tố ${a.zodiac.element} – ${b.zodiac.element} nâng đỡ nhau (+10)`);}
  else{score-=8;notes.push(`Nguyên tố ${a.zodiac.element} – ${b.zodiac.element} dễ lệch nhịp (−8)`);}
 }
 const ea=a.animal.element,eb=b.animal.element;
 if(ea===eb){score+=5;notes.push(`Ngũ hành nạp âm cùng ${ea} (+5)`);}
 else if(ELEMENT_SINH[ea]===eb||ELEMENT_SINH[eb]===ea){score+=8;notes.push(`Ngũ hành tương sinh ${ea} – ${eb} (+8)`);}
 else if(ELEMENT_KHAC[ea]===eb||ELEMENT_KHAC[eb]===ea){score-=8;notes.push(`Ngũ hành tương khắc ${ea} – ${eb} (−8)`);}
 if(a.lifePath&&b.lifePath){
  const compat=(LIFE_PATH[a.lifePath].compat||"").split(",").map(x=>x.trim());
  if(compat.includes(String(b.lifePath))){score+=7;notes.push(`Số chủ đạo ${a.lifePath} – ${b.lifePath} hợp nhịp (+7)`);}
  else if(a.lifePath===b.lifePath){score+=4;notes.push(`Cùng số chủ đạo ${a.lifePath} (+4)`);}
 }
 score=Math.max(5,Math.min(98,Math.round(score)));
 const label=score>=80?"Rất hợp":score>=65?"Khá hợp":score>=50?"Trung bình, cần vun đắp":score>=35?"Nhiều điểm lệch, cần nhường nhau":"Khắc nhịp rõ, cần tỉnh táo";
 return {score,label,notes};
}
function personBadges(ins,label){
 if(!ins)return `<p class="muted">${esc(label)}: chưa đủ thông tin ngày sinh để tính.</p>`;
 const bits=[];
 if(ins.zodiac)bits.push(`${ins.zodiac.name} · ${ins.zodiac.element}`);
 if(ins.animal)bits.push(`${ins.animal.canChi} · ${ins.animal.napAm} (${ins.animal.element})`);
 if(ins.lifePath)bits.push(`Số chủ đạo ${ins.lifePath}`);
 if(ins.parsed.yearOnly)bits.push("chỉ có năm sinh");
 return `<p><strong>${esc(label)}:</strong> ${bits.map(b=>`<span class="pill insight-pill">${esc(b)}</span>`).join(" ")}</p>`;
}
function insightHtml(entry,openSet){
 const topic=entry.topic||"other";
 const me=personInsight(entry.dob),partner=personInsight(entry.partner_dob);
 const hasPartner=topic==="love"&&!!(String(entry.partner_name||"").trim()||partner);
 const single=!hasPartner||/độc thân|doc than|single|chưa có người|chua co nguoi/i.test(entry.relationship||"")&&!partner;
 const rows=[];
 rows.push(personBadges(me,"Khách"));
 if(topic==="love"&&hasPartner)rows.push(personBadges(partner,"Người ấy"));
 const z=me&&me.zodiac,life=me&&me.life;
 if(topic==="love"){
  if(z)rows.push(`<p><strong>Keywords tình cảm ${esc(z.name)}:</strong> ${esc(z.love)}.</p>
   <p><strong>Điểm mạnh:</strong> ${esc(z.strengths)}. <strong>Điểm yếu:</strong> ${esc(z.weaknesses)}.</p>`);
  if(life)rows.push(`<p><strong>Số chủ đạo ${me.lifePath} trong tình yêu:</strong> ${esc(life.love)}.
   Mạnh: ${esc(life.strong)}. Yếu: ${esc(life.weak)}.</p>`);
  const comp=(!single&&partner)?compatibility(me,partner):null;
  if(comp){
   rows.push(`<div class="compat-box"><p><strong>Độ hợp hai người: ${comp.score}% — ${esc(comp.label)}</strong></p>
    <div class="compat-bar"><i style="width:${comp.score}%"></i></div>
    <ul>${comp.notes.map(n=>`<li>${esc(n)}</li>`).join("")}</ul>
    <p class="muted">Gợi ý mở đầu: ${comp.score>=65?"nhấn điểm hợp nhau rồi hỏi điều gì đang làm hai người xa nhau":comp.score>=50?"hỏi hai người khác nhau nhất ở điểm nào, ai hay nhường hơn":"hỏi thẳng điểm hay xung đột nhất và hai người đã thử nhường nhau chưa"}.</p></div>`);
  }else if(single){
   const hopCung=z?zodiacCompatSigns(z).join(", "):"chưa đủ ngày sinh";
   const hopTuoi=me&&me.relations?me.relations.hop.join(", "):"chưa đủ năm sinh";
   const hopSo=life?`${life.compat} (số hợp của khách: ${life.lucky})`:"chưa đủ ngày sinh";
   rows.push(`<p><strong>Đang độc thân / chưa có người yêu — gợi ý hợp:</strong>
    hợp cung ${esc(hopCung)}; hợp tuổi ${esc(hopTuoi)}; hợp số chủ đạo ${esc(hopSo)}.</p>
    <p class="muted">Gợi ý mở đầu: hỏi khách đang mở lòng tới đâu và mẫu người khách hay bị thu hút.</p>`);
  }else{
   rows.push(`<p class="muted">Chưa đủ ngày sinh người ấy để tính độ hợp. Có năm sinh người ấy là tính được tam hợp/tứ hành xung.</p>`);
  }
 }else if(topic==="work"){
  if(z)rows.push(`<p><strong>Keywords công việc ${esc(z.name)}:</strong> ${esc(z.work)}.</p>
   <p><strong>Điểm mạnh:</strong> ${esc(z.strengths)}. <strong>Điểm yếu:</strong> ${esc(z.weaknesses)}.</p>
   <p><strong>Hợp ngành/lĩnh vực:</strong> ${esc(z.careers)}. <strong>Hợp cung cộng sự:</strong> ${esc(zodiacCompatSigns(z).join(", "))}.</p>`);
  if(life)rows.push(`<p><strong>Số chủ đạo ${me.lifePath}:</strong> ${esc(life.kw)}.
   Mạnh: ${esc(life.strong)}. Yếu: ${esc(life.weak)}. <strong>Công việc:</strong> ${esc(life.work)}.
   Hợp ngành: ${esc(life.careers)}. Số hợp: ${esc(life.lucky)}; hợp số cộng sự: ${esc(life.compat)}.</p>`);
  if(me&&me.relations)rows.push(`<p><strong>Tuổi hợp làm ăn/cộng sự:</strong> ${esc(me.relations.hop.join(", "))}.
   <strong>Tuổi dễ khắc nhịp:</strong> ${esc(me.relations.khac.join(", "))}.</p>`);
  rows.push(`<p class="muted">Gợi ý mở đầu: hỏi khách đang kẹt ở tiền, sếp, đồng nghiệp hay hướng đi dài hạn.</p>`);
 }else if(topic==="study"){
  if(life)rows.push(`<p><strong>Số chủ đạo ${me.lifePath}:</strong> ${esc(life.kw)}.
   <strong>Điểm mạnh học tập:</strong> ${esc(life.strong)}. <strong>Điểm yếu:</strong> ${esc(life.weak)}.</p>
   <p><strong>Học tập:</strong> ${esc(life.study)}. <strong>Hợp ngành:</strong> ${esc(life.careers)}.</p>
   <p><strong>Đi nước ngoài/du học:</strong> ${esc(life.abroad)}.</p>`);
  if(z)rows.push(`<p><strong>Keywords học tập ${esc(z.name)}:</strong> ${esc(z.study)}.</p>
   <p><strong>Điểm mạnh:</strong> ${esc(z.strengths)}. <strong>Điểm yếu:</strong> ${esc(z.weaknesses)}.</p>
   <p><strong>Hợp ngành học:</strong> ${esc(z.studyFields)}.</p>`);
  if(!life&&!z)rows.push(`<p class="muted">Chưa đủ ngày tháng năm sinh để tính số chủ đạo và cung hoàng đạo cho phần học tập.</p>`);
  rows.push(`<p class="muted">Gợi ý mở đầu: hỏi khách đang phân vân ngành, trường, du học hay chỉ thiếu động lực học.</p>`);
 }else{
  if(z)rows.push(`<p><strong>${esc(z.name)} (${esc(z.element)}):</strong> mạnh — ${esc(z.strengths)}; yếu — ${esc(z.weaknesses)}.</p>
   <p><strong>Hợp cung:</strong> ${esc(zodiacCompatSigns(z).join(", "))}.</p>`);
  if(life)rows.push(`<p><strong>Số chủ đạo ${me.lifePath}:</strong> ${esc(life.kw)}.
   Mạnh: ${esc(life.strong)}. Yếu: ${esc(life.weak)}. Số hợp: ${esc(life.lucky)}.</p>`);
  if(me&&me.relations)rows.push(`<p><strong>Tuổi hợp:</strong> ${esc(me.relations.hop.join(", "))} (tam hợp ${esc(me.relations.tamHop.join(", "))}, lục hợp ${esc(me.relations.lucHop.join(", "))}).
   <strong>Tuổi khắc:</strong> lục xung ${esc(me.relations.lucXung)}, tứ hành xung ${esc(me.relations.tuHanhXung.join(", "))}.</p>`);
  if(!me)rows.push(`<p class="muted">Chưa đủ thông tin ngày sinh. Khách bổ sung ngày tháng năm sinh thì phần này tự hiện.</p>`);
 }
 const open=openSet&&openSet.has(String(entry.id))?" open":"";
 return `<details class="admin-insight" data-insight="${esc(entry.id)}"${open}>
  <summary>🔮 Bổ trợ quản trị · ${esc(topicLabel(topic))}${me&&me.zodiac?` · ${esc(me.zodiac.name)}`:""}${me&&me.animal?` · ${esc(me.animal.canChi)}`:""}${me&&me.lifePath?` · Số ${me.lifePath}`:""}</summary>
  <div class="insight-body">${rows.join("")}
  <p class="muted insight-note">Thông tin tham khảo để mở đầu câu chuyện, chỉ quản trị thấy, không thay kết luận của lá bài.</p></div></details>`;
}

/* ---------- 78 lá tarot (dữ liệu gọn trong trang, tra offline) ---------- */
const MAJOR=[
 ["The Fool — Kẻ Khờ","khởi đầu, tự do, liều lĩnh","tình mới, mở lòng, chưa cam kết","cơ hội mới, dám thử hướng khác","chi tiêu bốc đồng, đầu tư mạo hiểm","thiếu suy nghĩ, trì hoãn khởi đầu"],
 ["The Magician — Pháp Sư","chủ động, kỹ năng, ý chí","chủ động tán tỉnh, giao tiếp tốt","tận dụng kỹ năng, tự tin trình bày","kiếm tiền bằng tay nghề, cơ hội tự tạo","lừa dối, dùng chiêu trò, thiếu tập trung"],
 ["The High Priestess — Nữ Tư Tế","trực giác, bí mật, lắng nghe","cảm xúc chưa nói, cần thời gian hiểu nhau","giữ kín kế hoạch, quan sát trước khi hành động","chưa nên quyết tiền lớn, còn thông tin ẩn","bí mật bị lộ, bỏ qua trực giác"],
 ["The Empress — Nữ Hoàng","nuôi dưỡng, sung túc, nữ tính","ấm áp, chăm sóc, tình cảm nở hoa","môi trường tốt, sáng tạo phát triển","thu nhập ổn, đầu tư sinh lợi chậm","phụ thuộc, nuông chiều quá mức"],
 ["The Emperor — Hoàng Đế","kỷ luật, quyền lực, ổn định","người yêu nghiêm túc, muốn kiểm soát","vị thế vững, quản lý tốt","tài chính có kế hoạch, tài sản bền","cứng nhắc, áp đặt, tranh quyền"],
 ["The Hierophant — Giáo Hoàng","truyền thống, cam kết, học hỏi","cam kết, cưới hỏi, gia đình hai bên","quy trình, mentor, tổ chức lớn","kênh đầu tư truyền thống, an toàn","bảo thủ, áp lực dư luận"],
 ["The Lovers — Người Yêu","lựa chọn, hòa hợp, giá trị","tình yêu sâu, lựa chọn trái tim","hợp tác hợp giá trị, chọn hướng đi","quyết định tiền gắn với người thân","lệch giá trị, người thứ ba, do dự"],
 ["The Chariot — Cỗ Xe","ý chí, tiến lên, kiểm soát","theo đuổi quyết liệt, vượt khoảng cách","thăng tiến nhờ quyết tâm","kiểm soát chi tiêu, mục tiêu rõ","mất lái, nóng vội, xung đột"],
 ["Strength — Sức Mạnh","kiên nhẫn, dịu dàng, bản lĩnh","yêu bằng thấu hiểu, hóa giải ghen tuông","xử lý việc khó bằng bình tĩnh","kiên nhẫn tích lũy, không hoảng loạn","mất tự tin, cảm xúc lấn át"],
 ["The Hermit — Ẩn Sĩ","tìm kiếm, cô độc, soi xét","cần không gian, xem lại tình cảm","nghiên cứu sâu, làm độc lập","tiết kiệm, rà soát tài chính","cô lập, né tránh quá lâu"],
 ["Wheel of Fortune — Bánh Xe","chu kỳ, may mắn, bước ngoặt","duyên đến bất ngờ, thay đổi trạng thái","cơ hội đổi vận, thời điểm tốt","vận tiền lên xuống theo chu kỳ","vận rủi tạm thời, chống lại thay đổi"],
 ["Justice — Công Lý","cân bằng, sự thật, trách nhiệm","công bằng, rõ ràng, quyết định lý trí","hợp đồng, đánh giá công minh","giấy tờ tiền bạc rõ ràng, trả nợ","bất công, trốn tránh trách nhiệm"],
 ["The Hanged Man — Người Treo","chờ đợi, buông bỏ, góc nhìn mới","tạm dừng, hy sinh, chờ đối phương","đình trệ, cần đổi cách làm","tiền bị treo, chưa nên rút/đầu tư","bế tắc kéo dài, hy sinh vô ích"],
 ["Death — Tử Thần","kết thúc, chuyển hóa, buông cũ","kết thúc giai đoạn cũ, tái sinh tình cảm","đổi việc, bỏ mô hình cũ","cắt lỗ, đóng khoản cũ, làm lại tài chính","sợ thay đổi, níu kéo điều đã hết"],
 ["Temperance — Tiết Chế","cân bằng, chữa lành, kiên nhẫn","hòa giải, dung hòa khác biệt","phối hợp nhịp nhàng, tiến chậm chắc","cân đối thu chi, đầu tư dài hạn","mất cân bằng, nóng vội, thái quá"],
 ["The Devil — Ác Quỷ","ràng buộc, dục vọng, ám ảnh","mối quan hệ độc hại, ghen tuông, lệ thuộc","áp lực tiền/quyền, môi trường độc hại","nợ nần, cờ bạc, chi tiêu mất kiểm soát","thoát ràng buộc, tỉnh ngộ"],
 ["The Tower — Tòa Tháp","sụp đổ, sự thật vỡ, biến cố","chia tay bất ngờ, sự thật phơi bày","biến động công việc, mất vị thế","thua lỗ bất ngờ, cần quỹ dự phòng","trì hoãn sụp đổ, sợ sự thật"],
 ["The Star — Ngôi Sao","hy vọng, chữa lành, cảm hứng","niềm tin trở lại, tình cảm trong sáng","được ghi nhận, hướng đi sáng","vận tiền hồi phục, mục tiêu dài hạn","mất niềm tin, kỳ vọng viển vông"],
 ["The Moon — Mặt Trăng","mơ hồ, lo âu, tiềm thức","mập mờ, hiểu lầm, cảm xúc bất an","thông tin chưa rõ, tin đồn","rủi ro ẩn, tránh quyết tiền lúc mơ hồ","sự thật dần rõ, bớt lo âu"],
 ["The Sun — Mặt Trời","niềm vui, rõ ràng, thành công","hạnh phúc, công khai tình cảm","thành công, được công nhận","thu nhập tốt, tin vui tiền bạc","niềm vui chậm đến, tự ái"],
 ["Judgement — Phán Xét","thức tỉnh, quyết định lớn, tha thứ","quay lại, tha thứ, chốt quan hệ","đánh giá lại sự nghiệp, bước ngoặt","quyết toán, cơ hội làm lại tài chính","tự trách, trốn quyết định"],
 ["The World — Thế Giới","hoàn thành, trọn vẹn, quốc tế","mối quan hệ trọn vẹn, đi xa cùng nhau","hoàn thành dự án, mở rộng quốc tế","đạt mục tiêu tài chính, đầu tư toàn cầu","chưa trọn vẹn, trì hoãn kết thúc"]];
const SUITS=[
 {name:"Gậy",en:"Wands",theme:"hành động, đam mê, sáng tạo",
  love:"đam mê, chủ động, sức hút",work:"dự án, khởi nghiệp, tiến độ",money:"cơ hội kiếm tiền nhờ hành động nhanh"},
 {name:"Cốc",en:"Cups",theme:"cảm xúc, tình cảm, trực giác",
  love:"cảm xúc, lãng mạn, kết nối",work:"quan hệ đồng nghiệp, cảm hứng",money:"chi tiêu theo cảm xúc, tiền từ quan hệ"},
 {name:"Kiếm",en:"Swords",theme:"lý trí, xung đột, sự thật",
  love:"nói thẳng, hiểu lầm, quyết định khó",work:"áp lực, tranh luận, quyết định lý trí",money:"cắt giảm, tranh chấp tiền, giấy tờ"},
 {name:"Tiền",en:"Pentacles",theme:"vật chất, công việc, sức khỏe nền tảng",
  love:"ổn định, chăm lo thực tế",work:"kỹ năng, thu nhập, xây nền sự nghiệp",money:"tích lũy, đầu tư, tài sản"}];
const RANKS=[
 ["Át","khởi đầu mới, hạt giống cơ hội","thiếu động lực, cơ hội bị bỏ lỡ"],
 ["2","lựa chọn, cân bằng hai phía","do dự, mất cân bằng"],
 ["3","mở rộng, hợp tác, kết quả đầu tiên","chậm tiến độ, lệch kế hoạch"],
 ["4","ổn định, giữ nền, tạm dừng để củng cố","trì trệ, giữ khư khư"],
 ["5","xung đột, thiếu thốn, thử thách","hòa giải dần, qua giai đoạn khó"],
 ["6","hài hòa, cho nhận, hồi phục","cho nhận lệch, nợ ân tình"],
 ["7","đánh giá, kiên trì, phòng thủ","buông phòng thủ, thiếu kiên nhẫn"],
 ["8","tiến nhanh, rèn luyện, di chuyển","chậm trễ, phân tán"],
 ["9","gần đích, độc lập, lo xa","kiệt sức, lo âu quá mức"],
 ["10","hoàn thành, gánh nặng hoặc sung túc trọn vẹn","quá tải, kết thúc chậm"],
 ["Thị vệ","tin tức, học hỏi, khởi đầu non trẻ","tin chậm, thiếu kinh nghiệm"],
 ["Hiệp sĩ","hành động, theo đuổi, di chuyển","bốc đồng, thay đổi thất thường"],
 ["Hoàng hậu","nuôi dưỡng, thành thạo cảm xúc/vật chất","phụ thuộc, kiểm soát mềm"],
 ["Vua","làm chủ, quyền lực, kinh nghiệm","áp đặt, cứng nhắc"]];
const TAROT_CARDS=[
 ...MAJOR.map(m=>({name:m[0],suit:"Ẩn chính",kw:m[1],love:m[2],work:m[3],money:m[4],rev:m[5]})),
 ...SUITS.flatMap(s=>RANKS.map(r=>({name:`${r[0]} ${s.name} (${r[0]} of ${s.en})`,suit:s.name,
  kw:`${r[1]}; ${s.theme}`,
  love:`${r[1]} trong chuyện ${s.love}`,
  work:`${r[1]}; ${s.work}`,
  money:`${r[1]}; ${s.money}`,
  rev:r[2]})))];
function tarotCardHtml(c){
 return `<details class="tool-item"><summary><strong>${esc(c.name)}</strong>
  <span class="pill">${esc(c.suit)}</span></summary>
  <div class="meta"><strong>Keywords:</strong> ${esc(c.kw)}
<strong>Tình yêu:</strong> ${esc(c.love)}
<strong>Công việc:</strong> ${esc(c.work)}
<strong>Tiền bạc:</strong> ${esc(c.money)}
<strong>Ngược:</strong> ${esc(c.rev)}</div></details>`;
}
function renderToolkit(){
 const zq=normSearch(($("#toolZodiacSearch")||{}).value||"");
 const zBox=$("#toolZodiacList");
 if(zBox){
  const zCard=z=>`<details class="tool-item"><summary><strong>${esc(z.name)}</strong>
   <span class="pill">${esc(zodiacDates(z))}</span><span class="pill">${esc(z.element)}</span></summary>
   <div class="meta"><strong>Tình cảm:</strong> ${esc(z.love)}
<strong>Công việc:</strong> ${esc(z.work)}
<strong>Học tập:</strong> ${esc(z.study)}
<strong>Điểm mạnh:</strong> ${esc(z.strengths)}
<strong>Điểm yếu:</strong> ${esc(z.weaknesses)}
<strong>Hợp cung:</strong> ${esc(zodiacCompatSigns(z).join(", "))}
<strong>Hợp ngành:</strong> ${esc(z.careers)}
<strong>Hợp ngành học:</strong> ${esc(z.studyFields)}
<strong>Số hợp:</strong> ${esc(z.lucky)}</div></details>`;
  const groups=["Lửa","Đất","Khí","Nước"].map(el=>{
   const list=ZODIAC.filter(z=>z.element===el&&(!zq||normSearch(z.name+" "+z.element+" "+z.love+" "+z.work).includes(zq)));
   if(!list.length)return "";
   return `<details class="tool-group" ${zq?"open":""}><summary><strong>Nguyên tố ${el}</strong>
    <span class="pill">${list.length} cung</span></summary>${list.map(zCard).join("")}</details>`;}).join("");
  zBox.innerHTML=groups||"<p class='muted'>Không tìm thấy cung nào khớp.</p>";
 }
 const tq=normSearch(($("#toolTarotSearch")||{}).value||"");
 const suit=($("#toolTarotSuit")||{}).value||"";
 const tBox=$("#toolTarotList");
 if(tBox){
  const suitOrder=["Ẩn chính","Gậy","Cốc","Kiếm","Tiền"];
  const suitLabel={"Ẩn chính":"Ẩn chính (Major Arcana)","Gậy":"Bộ Gậy (Wands)",
   "Cốc":"Bộ Cốc (Cups)","Kiếm":"Bộ Kiếm (Swords)","Tiền":"Bộ Tiền (Pentacles)"};
  let total=0;
  const groups=suitOrder.filter(g=>!suit||suit===g).map(g=>{
   const list=TAROT_CARDS.filter(c=>c.suit===g
    &&(!tq||normSearch(c.name+" "+c.kw+" "+c.love+" "+c.work+" "+c.money).includes(tq)));
   total+=list.length;
   if(!list.length)return "";
   return `<details class="tool-group" ${(tq||suit)?"open":""}><summary><strong>${esc(suitLabel[g])}</strong>
    <span class="pill">${list.length} lá</span></summary>${list.map(tarotCardHtml).join("")}</details>`;}).join("");
  tBox.innerHTML=`<p class="muted">Bấm vào bộ để mở, bấm vào lá để xem nghĩa tình yêu / công việc / tiền bạc. ${total}/78 lá.</p>`+
   (groups||"<p class='muted'>Không tìm thấy lá nào khớp.</p>");
 }
 const yRaw=($("#toolYear")||{}).value||"";
 const aSel=($("#toolAnimal")||{}).value||"";
 const yBox=$("#toolYearResult");
 if(yBox){
  let info=null;
  if(yRaw){const y=Number(yRaw);if(y>=1900&&y<=2100)info=animalInfo(y);}
  else if(aSel!==""){const idx=Number(aSel);
   // Năm gần nhất thuộc con giáp này để hiện can chi/nạp âm mẫu
   let y=new Date().getFullYear();while(((y-4)%12+12)%12!==idx)y--;
   info=animalInfo(y);}
  if(info){const r=animalRelations(info.idx);
   yBox.innerHTML=`<div class="tool-item tool-result"><strong>${esc(info.canChi)}</strong>
    <span class="pill">${esc(info.napAm)} · ${esc(info.element)}</span>
    <div class="meta">Năm âm lịch mẫu: ${info.lunarYear} (sinh trước Tết tính năm trước)
<strong>Tam hợp:</strong> ${esc(r.tamHop.join(", "))}
<strong>Lục hợp:</strong> ${esc(r.lucHop.join(", "))}
<strong>Tuổi hợp:</strong> ${esc(r.hop.join(", "))}
<strong>Lục xung:</strong> ${esc(r.lucXung)}
<strong>Tứ hành xung:</strong> ${esc(r.tuHanhXung.join(", "))}
<strong>Tuổi dễ khắc nhịp:</strong> ${esc(r.khac.join(", "))}</div></div>`;
  }else yBox.innerHTML="<p class='muted'>Nhập năm sinh (VD 1998) hoặc chọn con giáp để tra tuổi hợp/khắc.</p>";
 }
}
let _toolTimer=null;
const renderToolkitDebounced=()=>{clearTimeout(_toolTimer);_toolTimer=setTimeout(renderToolkit,140);};
["toolZodiacSearch","toolTarotSearch","toolTarotSuit","toolYear","toolAnimal"].forEach(id=>{
 const el=document.getElementById(id);
 if(el)el.addEventListener("input",renderToolkitDebounced);
 if(el)el.addEventListener("change",renderToolkit);});
document.querySelectorAll("[data-tool-tab]").forEach(b=>b.addEventListener("click",()=>{
 document.querySelectorAll("[data-tool-tab]").forEach(x=>x.classList.toggle("active",x===b));
 document.querySelectorAll("[data-tool-pane]").forEach(p=>p.hidden=p.dataset.toolPane!==b.dataset.toolTab);
}));
document.querySelectorAll("[data-tool-animal]").forEach(b=>b.addEventListener("click",()=>{
 const y=$("#toolYear"),a=$("#toolAnimal");
 if(y)y.value="";if(a)a.value=b.dataset.toolAnimal;
 document.querySelectorAll("[data-tool-animal]").forEach(x=>x.classList.toggle("active",x===b));
 renderToolkit();}));
renderToolkit();

/* ---------- Init / realtime / polling ---------- */
window.TarotApp={parseDob,personInsight,compatibility,insightHtml,TAROT_CARDS,ZODIAC,topicLabel,renderToolkit,buildCsv,todayStats,chartData,trafficStats,trafficChartData,historyCountFor,deleteHistoryItems,recordPageView,zaloText,servingOrder,statusVi,
 activateCustomerTab,showQueueAfterSubmit,setAdminTab,getAdminTab:()=>adminTab,applyTopicFields,normalizePerson,validatePerson,topicFieldsHtml,adminMetaHtml,storySpeechText,speakText,stopTts,pickViVoice,selectedTtsVoice,ensureTtsVoices,refreshTtsVoices,isViVoice,TOPIC_FORM,
 FREE_ONCE_MSG,deviceFingerprint,identityMatches,nameDobKey,normTikKey,demoFreeBlock,showFreeOnceNotice,submitFreePlea,checkFreePleaStatus,adminAllowFreeAgain,renderFreePleas,historyBadge,getState:()=>({packages,settings,adminQueue,adminBookings,publicQueue,freePleas})};
(async function init(){
 route();
 if(!DEMO&&!sb){
  // CDN Supabase không tải được: báo rõ thay vì trang trắng/kẹt.
  $("#loadError").hidden=false;
  $("#retryLoad").addEventListener("click",()=>location.reload());
  $("#queueEmpty").textContent="Chưa tải được hàng chờ, bạn kiểm tra mạng rồi tải lại trang nhé.";
  buildForms();return;
 }
 buildForms();await loadPublic();buildForms();renderCustomer(true);await renderMy();
 recordPageView().catch(()=>{});
 if(DEMO&&sessionStorage.getItem("tarot-demo-admin")){
  isAdmin=true;$("#loginCard").hidden=true;$("#adminPanel").hidden=false;await loadAdmin();}
 if(!DEMO){
  const {data}=await sb.auth.getSession();
  if(data.session){const {data:ok}=await sb.rpc("is_admin");
   if(ok){isAdmin=true;$("#loginCard").hidden=true;$("#adminPanel").hidden=false;await loadAdmin();}
   else await sb.auth.signOut();}
  sb.auth.onAuthStateChange((event,session)=>{
   if(!session&&isAdmin){clearAdminDom();
    toast("Phiên đăng nhập đã hết hạn, bạn đăng nhập lại nhé.");}});
  sb.channel("tarot-live")
   .on("postgres_changes",{event:"*",schema:"public",table:"settings"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"packages"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"blocked_slots"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"queue_entries"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"bookings"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"free_plea_requests"},refresh)
   .subscribe();
 }
 addEventListener("storage",e=>{
  if(e.key===DEMO_KEY)refresh().catch(()=>{});});
 // Polling thông minh: tab ẩn thì dừng, quay lại thì cập nhật ngay.
 let pollTimer=null;
 const poll=()=>{if(document.hidden)return;
  refresh().then(()=>{if(!$("#tab-private").hidden)renderSlots();}).catch(()=>{});};
 const startPoll=()=>{clearInterval(pollTimer);pollTimer=setInterval(poll,5000);};
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden)clearInterval(pollTimer);
  else{poll();startPoll();}});
 startPoll();
 if("serviceWorker" in navigator&&location.protocol==="https:"){
  navigator.serviceWorker.register("sw.js").catch(()=>{});}
})();
