"use strict";
const CFG = window.TAROT_CONFIG || {};
const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const sb = (!DEMO && window.supabase) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const money = n => Number(n || 0).toLocaleString("vi-VN") + "đ";
const nowISO = () => new Date().toISOString();
let toastTimer=null;
function toast(msg){ const t=$("#toast"); $("#toastText").textContent=msg;
 const b=$("#toastAction"); if(b)b.hidden=true;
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
 if(/row-level security|permission|not authorized|jwt/i.test(m))return "Tài khoản này chưa có quyền quản trị. Kiểm tra email admin đã đăng ký trong Supabase chưa nhé.";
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
function saveProfile(d){
 const prof={};["display_name","partner_name","relationship","tiktok_name","dob","partner_dob"]
  .forEach(k=>{if(d[k])prof[k]=d[k];});
 try{localStorage.setItem(PROFILE_KEY,JSON.stringify(prof));}catch(e){}
}
function prefillForms(){
 let prof={};try{prof=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}");}catch(e){}
 document.querySelectorAll(".form input,.form textarea").forEach(el=>{
  if(prof[el.name]&&!el.value)el.value=prof[el.name];});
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
   {id:uid(),client_token:"demo-a",type:"free",status:"waiting",display_name:"Bạn mẫu A",partner_name:"",relationship:"Độc thân",tiktok_name:"@mau.a",dob:"1998",partner_dob:"",visitor_id:"demo-visitor-a",question:"Sắp tới tình duyên của mình thế nào?",note:"",package_id:null,bill_data:"",created_at:new Date(t-600000).toISOString(),confirmed_at:null},
   {id:uid(),client_token:"demo-b",type:"free",status:"waiting",display_name:"Bạn mẫu B",partner_name:"Bạn mẫu C",relationship:"Mập mờ",tiktok_name:"@mau.b",dob:"12/03/1998",partner_dob:"không nhớ",visitor_id:"demo-visitor-b",question:"Người ấy có thật lòng không?",note:"",package_id:null,bill_data:"",created_at:new Date(t-300000).toISOString(),confirmed_at:null}]};
 localStorage.setItem(DEMO_KEY,JSON.stringify(d)); return d;
}
function normalizeDemo(d){
 (d.packages||[]).forEach(p=>{if(p.deleted===undefined)p.deleted=false;});
 (d.queue||[]).forEach(e=>{e.manual_order=e.manual_order||0;e.admin_note=e.admin_note||"";
  if(e.package_id&&e.price_snapshot==null){const pk=(d.packages||[]).find(x=>x.id===e.package_id);
   if(pk){e.price_snapshot=pk.price;e.package_name_snapshot=pk.name;}}});
 (d.bookings||[]).forEach(b=>{b.admin_note=b.admin_note||"";
  if(b.package_id&&b.price_snapshot==null){const pk=(d.packages||[]).find(x=>x.id===b.package_id);
   if(pk){b.price_snapshot=pk.price+20000;b.package_name_snapshot=pk.name;}}});
 if(!Array.isArray(d.page_views))d.page_views=[];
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
let adminQueue=[], adminBookings=[], adminBlocks=[], pageViews=[], isAdmin=false, selectedSlot=null;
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
function zaloText(b){return `Chào ${b.display_name}, mình là Tarot hướng nội. Nhắc bạn lịch xem riêng ngày ${b.date.split("-").reverse().join("/")} lúc ${b.start_time} (${b.duration} phút). Tới giờ mình sẽ gọi/ghi âm qua Zalo số này nhé. Bạn chuẩn bị câu hỏi giúp mình nha!`;}
function csvCell(v){return '"'+String(v??"").replace(/"/g,'""')+'"';}
function buildCsv(){
 const rows=[["Ngày","Tên","TikTok","Loại","Gói","Giá (đ)","Trạng thái","Câu hỏi"]];
 const push=(when,name,tik,type,pkg,price,status,q)=>rows.push([when,name,tik,type,pkg,price||0,status,q||""]);
 [...adminQueue].sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)))
  .forEach(e=>push(vnDateKey(e.done_at||e.created_at),e.display_name,e.tiktok_name,
   e.type==="paid"?"Mất phí":"Hữu duyên",e.package_name_snapshot||"",e.price_snapshot||0,statusVi(e),e.question));
 [...adminBookings].sort((a,b)=>String(a.date).localeCompare(String(b.date)))
  .forEach(b=>push(b.date,b.display_name,b.tiktok_name,"Xem riêng",
   b.package_name_snapshot||"",b.price_snapshot||0,STATUS_VI[b.status]||b.status,b.question));
 return "\uFEFF"+rows.map(r=>r.map(csvCell).join(",")).join("\r\n");
}
function revenueRows(){
 const rows=[];
 adminQueue.filter(e=>e.type==="paid"&&["confirmed","serving","done"].includes(e.status))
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
   visitor_id:e.visitor_id,tiktok_name:e.tiktok_name,contact:"",when:e.done_at||e.created_at})),
  ...adminBookings.filter(b=>b.status==="done").map(b=>({kind:"booking",id:b.id,
   visitor_id:b.visitor_id,tiktok_name:b.tiktok_name,contact:b.contact,when:b.done_at||b.created_at}))];
}
/* Đếm số lần đã được xem trước đây, khớp theo visitor_id, tên TikTok
   (bỏ @, không phân biệt hoa thường) hoặc SĐT/Zalo với lịch riêng.
   Chỉ tính lượt done, loại trừ chính lượt đang xét. */
function historyCountFor(entry){
 if(!entry)return {count:0,last:null};
 const tik=normTik(entry.tiktok_name),phone=normPhone(entry.contact);
 const hits=doneHistoryRows().filter(r=>r.id!==entry.id&&(
  (entry.visitor_id&&r.visitor_id&&r.visitor_id===entry.visitor_id)||
  (tik&&normTik(r.tiktok_name)===tik)||
  (phone&&phone.length>=9&&normPhone(r.contact)===phone)));
 const last=hits.map(r=>r.when).filter(Boolean).sort().pop()||null;
 return {count:hits.length,last};
}
function historyBadge(entry){
 const h=historyCountFor(entry);
 if(!h.count)return "";
 const when=h.last?` · gần nhất ${vnDateKey(h.last).split("-").reverse().join("/")}`:"";
 return ` <span class="pill history-pill">Đã xem ${h.count} lần trước${esc(when)}</span>`;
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
 const out=[];
 for(let i=days-1;i>=0;i--){const key=vnDateKey(new Date(Date.now()-i*864e5).toISOString());
  out.push({day:key,label:key.slice(8)+"/"+key.slice(5,7),
   amount:pageViews.filter(v=>vnDateKey(v.created_at)===key).length});}
 return out;
}

/* ---------- Stars / constellations ---------- */
(function stars(){
 const c=$("#stars"),x=c.getContext("2d");let W,H,pts=[];
 function resize(){W=c.width=innerWidth;H=c.height=innerHeight;
  const n=Math.min(130,Math.floor(W*H/13000));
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
function personFields(prefix,extra=""){
 return `
 <label>Họ tên của bạn *<input name="display_name" required maxlength="80" autocomplete="name"></label>
 <label>Ngày tháng năm sinh của bạn<input name="dob" maxlength="40" placeholder="${DOB_PH}"></label>
 <label>Họ tên người ấy (nếu có)<input name="partner_name" maxlength="80"></label>
 <label>Ngày tháng năm sinh của người ấy (nếu nhớ)<input name="partner_dob" maxlength="40" placeholder="${DOB_PH}"></label>
 <label>Tình trạng mối quan hệ / hiện tại *<input name="relationship" required maxlength="160" placeholder="Độc thân, mập mờ, có người yêu… / công việc hiện tại…"></label>
 <label>Tên kênh TikTok *<input name="tiktok_name" required maxlength="80" placeholder="@tenkenh"></label>
 <label>Câu hỏi *<textarea name="question" required rows="3" maxlength="600"></textarea></label>
 <label>Ghi chú<textarea name="note" rows="2" maxlength="400"></textarea></label>${extra}`;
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
 document.querySelectorAll("#freeForm [name],#paidForm [name],#privateForm [name]").forEach(el=>{
  const k=el.closest("form").id+":"+el.name;
  if(el.type==="checkbox"){if(savedChecked[k])el.checked=true;return;}
  const v=saved[k];if(v)el.value=v;});
 prefillForms();
 renderSlots();renderTurnstile();
}
function formData(form){const o={};new FormData(form).forEach((v,k)=>{if(!["bill","website_hp","cf-turnstile-response"].includes(k))o[k]=String(v).trim();});return o;}
function fileToDataURL(file){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(file);});}
// DEMO lưu bill trong localStorage (giới hạn ~5MB) nên nén ảnh nhỏ lại trước khi lưu,
// tránh lỗi "exceeded the quota" khi khách gửi ảnh bill chụp màn hình dung lượng lớn.
async function compressBill(file,max=1200){
 try{
  const url=URL.createObjectURL(file);
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});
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
 if(file.type&&!file.type.startsWith("image/"))throw new Error("Ảnh bill phải là file ảnh nhé.");
 if(file.size>10*1024*1024)throw new Error("Ảnh bill quá lớn (trên 10MB), bạn chụp lại nhỏ hơn nhé.");
}
async function uploadBill(file,token){
 validateBill(file);
 if(DEMO) return await compressBill(file,900);
 // Nén bill trước khi tải lên Supabase để tiết kiệm dung lượng miễn phí.
 const dataUrl=await compressBill(file,1200);
 let body=file,ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
 if(dataUrl){body=await (await fetch(dataUrl)).blob();ext="jpg";}
 const path=`${token}/bill-${Date.now()}.${ext}`;
 const {error}=await sb.storage.from("bills").upload(path,body,{contentType:body.type||file.type});
 if(error) throw error; return path;
}

/* ---------- Load data ---------- */
async function loadPublic(){
 if(DEMO){demoReload();
  packages=demo.packages; settings={...defaultSettings,...demo.settings};
  publicQueue=servingOrder(demo.queue); blocked=demo.blocked;
  publicSlots=demo.bookings.filter(b=>["pending","confirmed"].includes(b.status));
 }else{
  const [pk,st,pq,bl,ps]=await Promise.all([
   sb.from("packages").select("*").eq("active",true).order("sort"),
   sb.from("settings").select("*"),
   sb.from("public_queue").select("*"),
   sb.from("public_blocked_slots").select("*"),
   sb.from("public_booking_slots").select("*")]);
  if(pk.data)packages=pk.data;
  if(st.data)st.data.forEach(r=>settings[r.key]=r.value);
  if(pq.data)publicQueue=servingOrder(pq.data);
  if(bl.data)blocked=bl.data;
  if(ps.data)publicSlots=ps.data;
 }
 renderCustomer();
}
async function loadAdmin(){
 if(!isAdmin)return;
 if(DEMO){demoReload();adminQueue=demo.queue;adminBookings=demo.bookings;adminBlocks=demo.blocked;packages=demo.packages;pageViews=demo.page_views||[];}
 else{
  // Hàng đang chờ lấy hết; lượt đã xem lấy 500 lượt gần nhất cho mục lưu trữ.
  const [q,qa,b,ba,bl,pk,pv]=await Promise.all([
   sb.from("queue_entries").select("*")
     .in("status",["waiting","confirmed","serving"]).order("created_at"),
   sb.from("queue_entries").select("*")
     .in("status",["done","skipped","cancelled"]).order("created_at",{ascending:false}).limit(500),
   sb.from("bookings").select("*")
     .in("status",["pending","confirmed","cancelled"]).order("date").order("start_time"),
   sb.from("bookings").select("*").in("status",["done","cancelled"])
     .order("date",{ascending:false}).limit(500),
   sb.from("blocked_slots").select("*").order("date"),
   sb.from("packages").select("*").order("sort"),
   sb.from("page_views").select("visitor_id,created_at")
     .gte("created_at",new Date(Date.now()-30*864e5).toISOString())
     .order("created_at",{ascending:false}).limit(5000)]);
  const merge=(a,b)=>{const m=new Map();
   [...(a||[]),...(b||[])].forEach(x=>m.set(x.id,x));return [...m.values()];};
  if(q.data||qa.data)adminQueue=merge(q.data,qa.data);
  if(b.data||ba.data)adminBookings=merge(b.data,ba.data);
  if(bl.data)adminBlocks=bl.data; if(pk.data)packages=pk.data;
  if(pv.data)pageViews=pv.data;
 }
 renderAdmin();
}
async function refresh(){await loadPublic();await loadAdmin();await renderMy();}

/* ---------- Customer render ---------- */
let lastCustomerSig="";
function renderCustomer(force){
 const sig=JSON.stringify([packages,settings,publicQueue,blocked,publicSlots]);
 if(!force&&sig===lastCustomerSig)return;
 lastCustomerSig=sig;
 $("#demoBadge").hidden=!DEMO;
 const url=settings.tiktok_url||CFG.TIKTOK_URL||"#";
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
 const queueHtml=publicQueue.map((e,i)=>
  `<li><span class="num">${i+1}</span><span class="queue-name">${esc(e.display_name)}${e.status==="serving"?" · đang xem":""}</span>
   <span class="pill ${e.type==="paid"?"paid":""}">${e.type==="paid"?"Mất phí":"Hữu duyên"}</span></li>`).join("");
 $("#queueEmpty").hidden=publicQueue.length>0;
 $("#publicQueue").innerHTML=queueHtml;
 const qt=$("#publicQueueTab"),qe=$("#queueEmptyTab");
 if(qt)qt.innerHTML=queueHtml;
 if(qe){qe.hidden=publicQueue.length>0;qe.textContent="Chưa có ai trong hàng chờ.";}
 if(!publicQueue.length)$("#queueEmpty").textContent="Chưa có ai trong hàng chờ.";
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
 pendingStory=entry;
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
  await setSetting("story",{name:pendingStory.name||"",
   relationship:pendingStory.relationship||"",
   question:pendingStory.question||"",note:pendingStory.note||"",fields});
  pendingStory=null;$("#storyChooser").hidden=true;
  toast("Đã hiển thị cho mọi người. Khách mở link sẽ thấy ngay.");
 }catch(err){toast(friendlyError(err));}
});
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
function renderSlots(){
 const box=$("#pvSlots");if(!box)return;
 const date=$("#pvDate").value,win=$("#pvWindow").value,dur=Number($("#pvDuration").value);
 if(selectedSlot&&slotTaken(date,selectedSlot,dur,win))selectedSlot=null;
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
async function renderMy(){
 const token=myToken(),booking=myBooking();
 if(!token&&!booking){$("#myCard").hidden=true;return;}
 $("#myCard").hidden=false;$("#myLiveBtn").hidden=true;
 renderMyHistory();
 if(booking&&!token){
  let status=booking.status||"pending";
  if(DEMO){const b=demo.bookings.find(x=>x.client_token===booking.token);if(b)status=b.status;}
  else if(booking.token){const {data}=await sb.rpc("get_my_booking_status",{p_token:booking.token});
   if(data&&data[0])status=data[0].status;}
  $("#myTitle").textContent="Lịch xem riêng của bạn";
  $("#myDetail").textContent=`${booking.date} · ${booking.start_time} · ${booking.duration} phút · ${booking.package_name||""}`;
  $("#myWait").textContent="";
  $("#myPosition").textContent=status==="confirmed"?"Lịch đã được xác nhận. Tới giờ chủ kênh sẽ gọi/ghi âm qua Zalo cho bạn."
   :status==="done"?"Lịch của bạn đã xem xong. Cảm ơn bạn!"
   :status==="cancelled"?"Lịch này đã bị hủy. Bạn đặt lại khung khác nhé."
   :(booking.before>0?`Đang chờ xác nhận bill. Có ${booking.before} người đặt trước bạn trong khung này.`:"Đang chờ xác nhận bill. Bạn là người đầu tiên trong khung này.");
  return;
 }
 let mine=null,pos=null;
 if(DEMO){mine=demo.queue.find(e=>e.client_token===token);
  const order=servingOrder(demo.queue);const i=order.findIndex(e=>e.client_token===token);pos=i>=0?i+1:null;}
 else{const {data}=await sb.rpc("get_my_status",{p_token:token});
  if(data&&data[0]){mine=data[0];pos=data[0].queue_position;}}
 if(!mine){$("#myTitle").textContent="Chưa tìm thấy lượt của bạn";$("#myDetail").textContent="Có thể lượt đã xem xong hoặc bị bỏ qua.";$("#myPosition").textContent="";return;}
 $("#myTitle").textContent=mine.type==="paid"?"Lượt xem chi tiết trên live":"Lượt hữu duyên";
 if(mine.status==="waiting"&&mine.type==="paid"){
  $("#myDetail").textContent="Đã nhận bill, đang chờ xác nhận. Xác nhận xong bạn sẽ nhảy lên trước hàng hữu duyên.";
  $("#myPosition").textContent="Đang chờ xác nhận bill";return;}
 if(mine.status==="serving"){$("#myDetail").textContent="";$("#myPosition").textContent="Đang tới lượt bạn rồi!";$("#myLiveBtn").hidden=false;return;}
 if(mine.status==="done"||mine.status==="skipped"){
  $("#myDetail").textContent=mine.status==="done"?"Lượt của bạn đã xem xong. Cảm ơn bạn!":"Lượt của bạn đã bị bỏ qua do vắng mặt.";
  $("#myPosition").textContent="";return;}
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
async function cancelMine(){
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
async function openEditMine(){
 const booking=myBooking(),token=myToken(),form=$("#myEditForm");
 let d=null;
 try{
  if(DEMO){const src=(booking&&!token)?demo.bookings.find(x=>x.client_token===booking.token)
    :demo.queue.find(x=>x.client_token===token);if(src)d={...src};}
  else{const {data,error}=await sb.rpc("get_my_details",{p_token:(booking&&!token)?booking.token:token});
   if(error)throw error;if(data&&data[0])d=data[0];}
 }catch(err){toast(friendlyError(err));return;}
 if(!d){toast("Chưa tìm thấy thông tin lượt của bạn.");return;}
 const isBooking=!!(booking&&!token);
 form.innerHTML=personFields("edit",isBooking?
  `<label>Số điện thoại / Zalo *<input name="contact" required maxlength="40" inputmode="tel"></label>`:"")+
  `<button class="btn btn-primary" type="submit">Lưu thông tin</button>
   <button class="btn btn-ghost" type="button" id="myEditCancel">Đóng</button>`;
 ["display_name","partner_name","relationship","tiktok_name","dob","partner_dob","question","note","contact"]
  .forEach(k=>{const el=form.elements.namedItem(k);if(el)el.value=d[k]||"";});
 form.hidden=false;form.scrollIntoView({behavior:"smooth"});
 $("#myEditCancel").addEventListener("click",()=>{form.hidden=true;});
 form.onsubmit=async e=>{e.preventDefault();const v=formData(form);
  try{validatePerson(v,isBooking);
   if(DEMO){const src=isBooking?demo.bookings.find(x=>x.client_token===booking.token)
     :demo.queue.find(x=>x.client_token===token);
    if(!src||["done","skipped","cancelled","serving"].includes(src.status))
     throw new Error("Lượt này không sửa được nữa.");
    Object.assign(src,v);demoSave();}
   else if(isBooking){const {data,error}=await sb.rpc("edit_my_booking",{p_token:booking.token,
     p_display_name:v.display_name,p_partner_name:v.partner_name||"",p_relationship:v.relationship,
     p_tiktok_name:v.tiktok_name,p_dob:v.dob||"",p_partner_dob:v.partner_dob||"",
     p_question:v.question,p_note:v.note||"",p_contact:v.contact});
    if(error)throw error;if(!data)throw new Error("Lượt này không sửa được nữa.");}
   else{const {data,error}=await sb.rpc("edit_my_entry",{p_token:token,
     p_display_name:v.display_name,p_partner_name:v.partner_name||"",p_relationship:v.relationship,
     p_tiktok_name:v.tiktok_name,p_dob:v.dob||"",p_partner_dob:v.partner_dob||"",
     p_question:v.question,p_note:v.note||""});
    if(error)throw error;if(!data)throw new Error("Lượt này không sửa được nữa.");}
   saveProfile(v);form.hidden=true;await refresh();toast("Đã lưu thông tin của bạn.");
  }catch(err){toast(friendlyError(err));}};
}
$("#myEdit").addEventListener("click",openEditMine);
const siteUrl=()=>location.origin+location.pathname;
$("#siteUrlText").textContent="Link web: "+siteUrl();
$("#copySite").addEventListener("click",()=>copyText(siteUrl(),"Đã copy link web."));
$("#shareSite").addEventListener("click",async()=>{
 if(navigator.share){try{await navigator.share({title:"Tarot hướng nội",text:"Xếp hàng xem tarot cùng Tarot hướng nội",url:siteUrl()});return;}catch(e){}}
 copyText(siteUrl(),"Đã copy link web.");
});
$("#myClear").addEventListener("click",()=>{localStorage.removeItem("tarot-my-token");
 localStorage.removeItem("tarot-my-entry");
 localStorage.removeItem("tarot-my-booking");$("#myCard").hidden=true;});

/* ---------- Submit flows ---------- */
function validatePerson(d,needContact){
 if(!d.display_name)throw new Error("Bạn nhập họ tên của bạn nhé.");
 if(!d.relationship)throw new Error("Bạn nhập tình trạng mối quan hệ / hiện tại nhé.");
 if(!d.tiktok_name)throw new Error("Bạn nhập tên kênh TikTok nhé.");
 if(!d.question)throw new Error("Bạn nhập câu hỏi muốn xem nhé.");
 if(needContact&&d.contact.replace(/\D/g,"").length<9)
  throw new Error("Bạn nhập số điện thoại / Zalo đúng để chủ kênh liên hệ nhé.");
}
const submitting=new Set();
async function withSubmit(form,fn){
 if(submitting.has(form.id))return;
 submitting.add(form.id);
 const btn=form.querySelector("button[type=submit]");
 if(btn){btn.disabled=true;btn.dataset.label=btn.textContent;btn.textContent="Đang gửi…";}
 try{await fn();}
 catch(err){toast(friendlyError(err));}
 finally{submitting.delete(form.id);
  const b=form.querySelector("button[type=submit]");
  if(b){b.disabled=false;if(b.dataset.label)b.textContent=b.dataset.label;}}
}
async function ensureNoActiveQueue(){
 const token=myToken();if(!token)return;
 let active=false;
 if(DEMO){const e=demo.queue.find(x=>x.client_token===token);
  active=!!e&&["waiting","confirmed","serving"].includes(e.status);}
 else{const {data}=await sb.rpc("get_my_status",{p_token:token});
  active=!!(data&&data[0]&&["waiting","confirmed","serving"].includes(data[0].status));}
 if(active)throw new Error("Bạn đã có một lượt trong hàng chờ rồi, chờ tới lượt mình nhé.");
}
async function submitQueue(type,form){
 const d=formData(form),token=uid();
 checkAntiSpam(form);
 validatePerson(d,false);
 if(type==="free"){
  const followBox=form.querySelector('input[name=follow_done]');
  if(!followBox||!followBox.checked)
   throw new Error("Bạn follow kênh và thả tim trên live trước, rồi tích ô xác nhận nhé.");
 }
 delete d.follow_done; // ô xác nhận chỉ ở giao diện, không gửi lên database
 if(type==="free"&&!settings.free_open)throw new Error("Hiện tại hàng hữu duyên đang đóng.");
 if(type==="paid"&&!settings.paid_open)throw new Error("Hiện tại hàng xem chi tiết trên live đang đóng.");
 if(type==="paid"&&!d.package_id)throw new Error("Bạn chọn gói xem nhé.");
 await ensureNoActiveQueue();
 const pkg=packages.find(x=>x.id===d.package_id);
 const entry={id:uid(),client_token:token,visitor_id:VISITOR_ID,type,status:"waiting",...d,
  package_id:d.package_id||null,dob:d.dob||"",partner_dob:d.partner_dob||"",
  price_snapshot:type==="paid"&&pkg?pkg.price:null,
  package_name_snapshot:type==="paid"&&pkg?pkg.name:null,
  admin_note:"",manual_order:0,created_at:nowISO(),confirmed_at:null};
 const billFile=form.querySelector('input[name=bill]')?.files[0];
 if(type==="paid"){
  const bill=await uploadBill(billFile,token);
  if(DEMO)entry.bill_data=bill;else entry.bill_path=bill;
 }
 if(DEMO){demo.queue.push(entry);demoSave();}
 else{const {id,...row}=entry;const {error}=await sb.from("queue_entries").insert(row);if(error)throw error;}
 saveProfile(d);markSubmitted();
 localStorage.setItem("tarot-my-entry",JSON.stringify({token,visitor_id:VISITOR_ID,type}));
 localStorage.setItem("tarot-my-token",token);localStorage.removeItem("tarot-my-booking");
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
  const [wa,wb]=d.window.split("-").map(toMin);
  const before=publicSlots.filter(b=>b.date===d.date&&toMin(b.start_time)>=wa&&toMin(b.start_time)<toMin(selectedSlot)).length;
  const billFile=form.querySelector('input[name=bill]').files[0];
  const bill=await uploadBill(billFile,token);
  const booking={id:uid(),client_token:token,status:"pending",date:d.date,window_label:d.window,
   start_time:selectedSlot,duration:dur,package_id:d.package_id,display_name:d.display_name,
   partner_name:d.partner_name,relationship:d.relationship,tiktok_name:d.tiktok_name,
   dob:d.dob||"",partner_dob:d.partner_dob||"",visitor_id:VISITOR_ID,
   question:d.question,note:d.note,contact:d.contact,admin_note:"",
   price_snapshot:(()=>{const pk=packages.find(x=>x.id===d.package_id);return pk?pk.price+20000:null;})(),
   package_name_snapshot:(()=>{const pk=packages.find(x=>x.id===d.package_id);return pk?pk.name:null;})(),
   created_at:nowISO()};
  if(DEMO){booking.bill_data=bill;demo.bookings.push(booking);demoSave();}
  else{booking.bill_path=bill;const {id,...row}=booking;
   const {error}=await sb.from("bookings").insert(row);if(error)throw error;}
  saveProfile(d);markSubmitted();
  localStorage.removeItem("tarot-my-token");localStorage.removeItem("tarot-my-entry");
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
$("#logoutBtn").addEventListener("click",async()=>{
 if(DEMO)sessionStorage.removeItem("tarot-demo-admin");else await sb.auth.signOut();
 isAdmin=false;clearInterval(titleFlashTimer);document.title=baseTitle;knownAdminIds=null;$("#loginCard").hidden=false;$("#adminPanel").hidden=true;
 location.hash="";route();toast("Đã đăng xuất.");});
async function setSetting(key,value){
 /* LỖI CŨ (không ẩn được câu chuyện trên web thật): settings.value là
    jsonb NOT NULL, gửi JS null qua PostgREST thành SQL NULL nên lệnh
    upsert ẩn bị database từ chối. Ẩn = lưu false (jsonb hợp lệ). */
 if(key==="story"&&value===null)value=false;
 settings[key]=value;
 if(DEMO){demo.settings[key]=value;demoSave();}
 else{const {error}=await sb.from("settings").upsert({key,value});if(error)throw error;}
 await refresh();
}
async function toggleQueue(key,label){
 const next=!settings[key];
 if(!next&&!confirmAction(`Đóng ${label}? Khách sẽ không xếp hàng thêm được.`))return;
 try{await setSetting(key,next);
  if(!next)toastUndo(`Đã đóng ${label}.`,async()=>{await setSetting(key,true);});
  else toast(`Đã mở ${label}.`);
 }catch(err){toast(friendlyError(err));}
}
$("#toggleFree").addEventListener("click",()=>toggleQueue("free_open","hàng hữu duyên"));
$("#togglePaid").addEventListener("click",()=>toggleQueue("paid_open","hàng mất phí"));
$("#hideStory").addEventListener("click",async()=>{
 pendingStory=null;$("#storyChooser").hidden=true;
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
async function updateQueue(id,patch,refreshAfter=true){
 if(DEMO){Object.assign(demo.queue.find(e=>e.id===id),patch);demoSave();}
 else{const {error}=await sb.from("queue_entries").update(patch).eq("id",id);if(error)throw error;}
 if(refreshAfter)await refresh();
}
async function billImg(e){
 if(e.bill_data)return `<a href="${esc(e.bill_data)}" target="_blank" rel="noopener"><img class="bill" src="${esc(e.bill_data)}" alt="Ảnh bill"></a>`;
 if(e.bill_path&&sb){const {data}=await sb.storage.from("bills").createSignedUrl(e.bill_path,3600);
  if(data)return `<a href="${data.signedUrl}" target="_blank" rel="noopener"><img class="bill" src="${data.signedUrl}" alt="Ảnh bill"></a>`;}
 return "";
}
/* ---------- Đã xem: lưu trữ câu chuyện theo ngày (chỉ quản trị) ---------- */
let archiveDateFilter="";
const VN_TZ="Asia/Ho_Chi_Minh";
function vnDateKey(iso){
 if(!iso)return "";
 const d=new Date(iso);if(isNaN(d))return String(iso).slice(0,10);
 return new Intl.DateTimeFormat("en-CA",{timeZone:VN_TZ,year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
}
function vnTime(iso){
 const d=new Date(iso);if(isNaN(d))return "";
 return new Intl.DateTimeFormat("vi-VN",{timeZone:VN_TZ,hour:"2-digit",minute:"2-digit",hour12:false}).format(d);
}
function archiveItems(){
 const q=adminQueue.filter(e=>["done","skipped","cancelled"].includes(e.status)).map(e=>({
  kind:"queue",id:e.id,status:e.status,when:e.done_at||e.confirmed_at||e.created_at,
  name:e.display_name,typeLabel:e.type==="paid"?"Mất phí":"Hữu duyên",
  partner:e.partner_name,partner_dob:e.partner_dob,relationship:e.relationship,
  question:e.question,note:e.note,tiktok:e.tiktok_name,dob:e.dob,
  pkg:snapLabel(e),admin_note:e.admin_note||"",visitor_id:e.visitor_id,contact:"",bill_path:e.bill_path||"",bill_data:e.bill_data||""}));
 const b=adminBookings.filter(x=>["done","cancelled"].includes(x.status)).map(x=>({
  kind:"booking",id:x.id,status:x.status,when:x.done_at||`${x.date}T${x.start_time}:00+07:00`,
  name:x.display_name,typeLabel:"Xem riêng",
  partner:x.partner_name,partner_dob:x.partner_dob,relationship:x.relationship,
  question:x.question,note:x.note,tiktok:x.tiktok_name,dob:x.dob,
  pkg:snapLabel(x),admin_note:x.admin_note||"",visitor_id:x.visitor_id,contact:x.contact,bill_path:x.bill_path||"",bill_data:x.bill_data||"",extra:`${x.date} · ${x.start_time} · ${x.duration} phút · Zalo/SĐT: ${x.contact}`}));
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
 let html="",lastDay="";
 for(const i of shown){
  const day=vnDateKey(i.when);
  if(day!==lastDay){lastDay=day;
   html+=`<h3 class="archive-day">${esc(day.split("-").reverse().join("/"))}</h3>`;}
  html+=`<details class="archive-item" data-aid="${esc(i.kind)}:${esc(i.id)}" ${openIds.has(i.kind+":"+i.id)?"open":""}>
   <summary><strong>${esc(i.name)}</strong>
    <span class="pill ${i.typeLabel==="Mất phí"?"paid":""}">${esc(i.typeLabel)}</span>
    <span class="pill">${esc(STATUS_VI[i.status]||i.status)}</span><span class="muted">${esc(vnTime(i.when))}</span></summary>
   <div class="meta">TikTok: ${esc(i.tiktok||"—")} · Sinh: ${esc(i.dob||"—")} · Người ấy: ${esc(i.partner||"—")} · Sinh người ấy: ${esc(i.partner_dob||"—")}
Tình trạng: ${esc(i.relationship||"—")}
Câu hỏi / câu chuyện: ${esc(i.question||"—")}${i.note?`\nGhi chú: ${esc(i.note)}`:""}${i.pkg?`\nGói: ${esc(i.pkg)}`:""}${i.extra?`\n${esc(i.extra)}`:""}${i.admin_note?`\nGhi chú quản trị: ${esc(i.admin_note)}`:""}</div>
   <div class="row"><button class="btn btn-small" data-astory="${esc(i.kind)}:${esc(i.id)}" type="button">Hiển thị cho mọi người</button>
   <button class="btn btn-small btn-danger" data-adel="${esc(i.kind)}:${esc(i.id)}" type="button">Xóa khỏi lịch sử</button></div>
  </details>`;
 }
 box.innerHTML=html;
 box.querySelectorAll("[data-astory]").forEach(btn=>btn.addEventListener("click",()=>{
  const [kind,id]=btn.dataset.astory.split(/:(.+)/).filter(Boolean);
  const src=kind==="booking"?adminBookings.find(x=>x.id===id):adminQueue.find(x=>x.id===id);
  if(src)openStoryChooser({name:src.display_name,relationship:src.relationship,
   question:src.question,note:src.note||""});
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
  if(paths.length)await sb.storage.from("bills").remove(paths);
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
function matchSearch(name,tiktok){
 if(!adminSearch)return true;const q=adminSearch.toLowerCase();
 return String(name||"").toLowerCase().includes(q)||String(tiktok||"").toLowerCase().includes(q);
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
  +adminBookings.filter(b=>b.status==="pending").length;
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
 if(knownAdminIds===null){knownAdminIds=new Set(ids.keys());return;}
 const fresh=[...ids].filter(([id])=>!knownAdminIds.has(id));
 knownAdminIds=new Set(ids.keys());
 if(!isAdmin||!fresh.length)return;
 const kind=fresh.some(([,k])=>k==="paid")?"paid":fresh.some(([,k])=>k==="booking")?"booking":"free";
 playAlert(kind);
 toast(kind==="paid"?"Có bill mới chờ xác nhận!":kind==="booking"?"Có lịch riêng mới!":"Có khách hữu duyên mới!");
 if(window.Notification&&Notification.permission==="granted"){
  try{new Notification("Tarot hướng nội",{body:kind==="paid"?"Có bill mới chờ xác nhận":kind==="booking"?"Có lịch riêng mới":"Có khách hữu duyên mới"});}catch(e){}}
}

let lastAdminSig="";
async function renderAdmin(){
 if(!isAdmin)return;
 updateStoryBar();
 const sig=JSON.stringify([adminQueue,adminBookings,adminBlocks,packages,settings,pageViews.length,archiveDateFilter,adminSearch,adminStatusFilter,showCancelledBookings,chartDays]);
 if(sig===lastAdminSig)return;
 lastAdminSig=sig;
 detectNewAdminEntries();renderStats();updatePendingBadge();
 $("#toggleFree").textContent=settings.free_open?"Đóng hàng hữu duyên":"Mở hàng hữu duyên";
 $("#togglePaid").textContent=settings.paid_open?"Đóng hàng mất phí":"Mở hàng mất phí";
 const pending=adminQueue.filter(e=>e.type==="paid"&&e.status==="waiting");
 // Lượt đã xem xong / bỏ qua không nằm ở hàng chờ nữa: đã xem xuống mục
 // "Đã xem" bên dưới, bỏ qua thì ẩn khỏi danh sách chính.
 const ordered=[...pending,...servingOrder(adminQueue)];
 const seen=new Set();
 const list=ordered.filter(e=>!seen.has(e.id)&&seen.add(e.id))
  .filter(e=>matchSearch(e.display_name,e.tiktok_name))
  .filter(e=>!adminStatusFilter||(adminStatusFilter==="pending-bill"
    ?e.type==="paid"&&e.status==="waiting":e.status===adminStatusFilter));
 // Giữ ghi chú đang gõ dở + mục ghi chú đang mở khi polling vẽ lại.
 const noteDrafts={},noteOpen=new Set();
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
    <span class="pill status-pill">${esc(statusVi(e))}</span>${historyBadge(e)}</div>
   ${e.package_id?`<p class="pkg-badge">${esc(snapLabel(e))}</p>`:""}
   <p class="admin-question">${esc(e.question)}</p>
   <div class="meta">Tình trạng: ${esc(e.relationship)}
TikTok: ${esc(e.tiktok_name)} · Sinh: ${esc(e.dob||"—")} · Người ấy: ${esc(e.partner_name||"—")} · Sinh người ấy: ${esc(e.partner_dob||"—")}${e.note?`\nGhi chú khách: ${esc(e.note)}`:""}</div>
   ${await billImg(e)}
   <div class="row admin-actions-primary">
    ${e.type==="paid"&&e.status==="waiting"?`<button class="btn btn-primary" data-act="confirm" data-id="${e.id}">✓ Xác nhận bill</button>`:""}
    ${["waiting","confirmed"].includes(e.status)?`<button class="btn btn-primary" data-act="serve" data-id="${e.id}">▶ Gọi / Đang xem</button>`:""}
    ${e.status==="serving"?`<button class="btn btn-primary" data-act="done" data-id="${e.id}">✓ Đã xem xong</button>`:""}
   </div>
   <div class="row admin-actions-secondary">
    <button class="btn btn-small" data-act="story" data-id="${e.id}">Hiển thị cho mọi người</button>
    <button class="btn btn-small" data-act="up" data-id="${e.id}" aria-label="Đưa lên">↑ Lên</button>
    <button class="btn btn-small" data-act="down" data-id="${e.id}" aria-label="Đưa xuống">↓ Xuống</button>
    ${["waiting","confirmed","serving"].includes(e.status)?`<button class="btn btn-small btn-danger" data-act="skip" data-id="${e.id}">Bỏ qua / vắng mặt</button>`:""}
   </div>
   <details class="admin-note" ${noteOpen.has(e.id)?"open":""}><summary>Ghi chú riêng (khách không thấy)</summary>
    <textarea data-note="${e.id}" rows="2" maxlength="500" placeholder="Ghi chú riêng…">${esc(noteDrafts[e.id]??e.admin_note??"")}</textarea>
    <button class="btn btn-small" data-act="note" data-id="${e.id}">Lưu ghi chú</button></details>
  </div>`;
 }
 $("#adminQueue").innerHTML=html||"<p class='muted'>Chưa có khách nào đang chờ.</p>";
 renderArchive();
 $("#adminQueue").querySelectorAll("[data-act]").forEach(btn=>btn.addEventListener("click",async()=>{
  const e=adminQueue.find(x=>x.id===btn.dataset.id),act=btn.dataset.act;
  try{
   if(act==="confirm")await updateQueue(e.id,{status:"confirmed",confirmed_at:nowISO()});
   if(act==="serve"){
    const serving=adminQueue.filter(x=>x.status==="serving"&&x.id!==e.id);
    if(serving.length&&!confirmAction(`Đang xem ${serving[0].display_name}. Gọi ${e.display_name} sẽ đánh dấu người trước là đã xem xong. Tiếp tục?`))return;
    for(const o of serving)await updateQueue(o.id,{status:"done",done_at:nowISO()},false);
    await updateQueue(e.id,{status:"serving"});}
   if(act==="done")await updateQueue(e.id,{status:"done",done_at:nowISO()});
   if(act==="skip"){
    if(!confirmAction(`Bỏ qua lượt của ${e.display_name}?`))return;
    const prev={status:e.status,done_at:e.done_at||null};
    await updateQueue(e.id,{status:"skipped",done_at:nowISO()});
    toastUndo(`Đã bỏ qua ${e.display_name}.`,async()=>{await updateQueue(e.id,prev);});}
   if(act==="story")openStoryChooser({name:e.display_name,
    relationship:e.relationship,question:e.question,note:e.note||""});
   if(act==="note"){
    const ta=$("#adminQueue").querySelector(`[data-note="${e.id}"]`);
    await updateQueue(e.id,{admin_note:ta?ta.value:""});toast("Đã lưu ghi chú riêng.");}
   if(act==="up"||act==="down"){
    const order=servingOrder(adminQueue);
    const i=order.findIndex(x=>x.id===e.id),j=act==="up"?i-1:i+1;
    if(i<0||j<0||j>=order.length){toast("Không đổi thứ tự thêm được nữa.");return;}
    // Chuẩn hóa manual_order theo thứ tự hiện tại rồi hoán đổi hai vị trí.
    // Khách mất phí đã xác nhận vẫn đứng trước hữu duyên (theo nhóm ưu tiên).
    const ids=order.map(x=>x.id);[ids[i],ids[j]]=[ids[j],ids[i]];
    for(let k=0;k<ids.length;k++)
     await updateQueue(ids[k],{manual_order:(k+1)*10},false);
    await refresh();}
  }catch(err){toast(friendlyError(err));}
 }));
 let bh="";
 for(const b of adminBookings.filter(x=>x.status!=="done")
   .filter(x=>showCancelledBookings||x.status!=="cancelled")
   .filter(x=>matchSearch(x.display_name,x.tiktok_name))
   .filter(x=>!adminStatusFilter||x.status===adminStatusFilter
     ||(adminStatusFilter==="pending-bill"&&x.status==="pending"))){
  bh+=`<div class="admin-item live-item ${b.status==="pending"?"pending-bill":""}">
   <div class="live-head"><strong class="admin-name">${esc(b.display_name)}</strong>
    <span class="pill status-pill">${esc(STATUS_VI[b.status]||b.status)}</span>${historyBadge(b)}</div>
   <p class="pkg-badge">${esc(b.date.split("-").reverse().join("/"))} · ${esc(b.start_time)} · ${b.duration} phút · ${esc(snapLabel(b))}</p>
   <p class="admin-question">${esc(b.question)}</p>
   <div class="meta">Liên hệ Zalo/SĐT: ${esc(b.contact)} · TikTok: ${esc(b.tiktok_name)}
Tình trạng: ${esc(b.relationship)} · Sinh: ${esc(b.dob||"—")} · Người ấy: ${esc(b.partner_name||"—")} · Sinh người ấy: ${esc(b.partner_dob||"—")}${b.note?`\nGhi chú khách: ${esc(b.note)}`:""}</div>
   ${await billImg(b)}
   <div class="row admin-actions-primary">
    ${b.status==="pending"?`<button class="btn btn-primary" data-bact="confirm" data-id="${b.id}">✓ Xác nhận lịch</button>`:""}
    ${b.status==="confirmed"?`<button class="btn btn-primary" data-bact="done" data-id="${b.id}">✓ Đã xem xong</button>`:""}
    <button class="btn" data-bact="zalo" data-id="${b.id}">Copy tin nhắc Zalo</button>
   </div>
   <div class="row admin-actions-secondary">
    <button class="btn btn-small" data-bact="story" data-id="${b.id}">Hiển thị cho mọi người</button>
    ${!["cancelled","done"].includes(b.status)?`<button class="btn btn-small btn-danger" data-bact="cancel" data-id="${b.id}">Hủy lịch</button>`:""}
   </div>
   <details class="admin-note" ${noteOpen.has(b.id)?"open":""}><summary>Ghi chú riêng (khách không thấy)</summary>
    <textarea data-bnote="${b.id}" rows="2" maxlength="500" placeholder="Ghi chú riêng…">${esc(noteDrafts[b.id]??b.admin_note??"")}</textarea>
    <button class="btn btn-small" data-bact="note" data-id="${b.id}">Lưu ghi chú</button></details>
  </div>`;
 }
 $("#adminBookings").innerHTML=bh||"<p class='muted'>Chưa có lịch riêng nào.</p>";
 $("#adminBookings").querySelectorAll("[data-bact]").forEach(btn=>btn.addEventListener("click",async()=>{
  const b=adminBookings.find(x=>x.id===btn.dataset.id);
  try{
   if(btn.dataset.bact==="story"){openStoryChooser({name:b.display_name,
    relationship:b.relationship,question:b.question,note:b.note||""});return;}
   if(btn.dataset.bact==="zalo"){await copyText(zaloText(b),"Đã copy tin nhắc Zalo.");return;}
   const saveBooking=async patch=>{
    if(DEMO){const target=demo.bookings.find(x=>x.id===b.id)||b;
     Object.assign(target,patch);demoSave();}
    else{const {error}=await sb.from("bookings").update(patch).eq("id",b.id);if(error)throw error;}
    await refresh();};
   if(btn.dataset.bact==="note"){
    const ta=$("#adminBookings").querySelector(`[data-bnote="${b.id}"]`);
    await saveBooking({admin_note:ta?ta.value:""});toast("Đã lưu ghi chú riêng.");return;}
   if(btn.dataset.bact==="cancel"&&!confirmAction(`Hủy lịch của ${b.display_name} ngày ${b.date} ${b.start_time}?`))return;
   const prev={status:b.status,done_at:b.done_at||null};
   const status=btn.dataset.bact==="confirm"?"confirmed"
    :btn.dataset.bact==="done"?"done":"cancelled";
   const patch={status};
   if(status==="done"||status==="cancelled")patch.done_at=nowISO();
   if(status==="confirmed")patch.confirmed_at=nowISO();
   await saveBooking(patch);
   if(status==="cancelled")toastUndo(`Đã hủy lịch của ${b.display_name}.`,
    async()=>{await saveBooking(prev);});
  }catch(err){toast(friendlyError(err));}
 }));
 $("#adminBlocks").innerHTML=adminBlocks.map(b=>
  `<div class="admin-item">${esc(b.date)} · ${esc(b.window_label||"Cả ngày")}${b.note?` · ${esc(b.note)}`:""}
   <button class="btn btn-small" data-block="${b.id}">Bỏ chặn</button></div>`).join("")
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
    <label>Giá (đ)<input class="pk-price" type="number" min="0" step="1000" value="${p.price}"></label>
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
   if(!Number.isFinite(patch.price)||patch.price<0){toast("Giá gói phải là số từ 0 trở lên nhé.");return;}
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
$("#addPackage").addEventListener("click",async()=>{
 const p={id:uid(),name:"Gói mới",price:50000,description:"",active:false,deleted:false,sort:packages.length+1};
 if(DEMO){demo.packages.push(p);demoSave();}
 else{const {id,...row}=p;const {error}=await sb.from("packages").insert(row);
  if(error){toast(friendlyError(error));return;}}
 lastAdminSig="";buildForms();await refresh();renderCustomer(true);toast("Đã thêm gói ở trạng thái tắt. Sửa tên/giá rồi tích Đang bán nhé.");});
$("#blockForm").addEventListener("submit",async e=>{
 e.preventDefault();const d=formData(e.target);
 if(!d.date||d.date<localDateStr()){toast("Ngày chặn phải từ hôm nay trở đi nhé.");return;}
 if(adminBlocks.some(b=>b.date===d.date&&(b.window_label||"")===(d.window||""))){
  toast("Khung này đã bị chặn rồi.");return;}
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
$("#adminSearch").addEventListener("input",e=>{adminSearch=e.target.value.trim();lastAdminSig="";renderAdmin();});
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

/* ---------- Init / realtime / polling ---------- */
window.TarotApp={buildCsv,todayStats,chartData,trafficStats,trafficChartData,historyCountFor,deleteHistoryItems,recordPageView,zaloText,servingOrder,statusVi,
 activateCustomerTab,showQueueAfterSubmit,setAdminTab,getAdminTab:()=>adminTab,
 getState:()=>({packages,settings,adminQueue,adminBookings,publicQueue})};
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
  sb.channel("tarot-live")
   .on("postgres_changes",{event:"*",schema:"public",table:"settings"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"packages"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"blocked_slots"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"queue_entries"},refresh)
   .on("postgres_changes",{event:"*",schema:"public",table:"bookings"},refresh)
   .subscribe();
 }
 addEventListener("storage",e=>{
  if(e.key===DEMO_KEY)refresh().catch(()=>{});});
 // Polling thông minh: tab ẩn thì dừng, quay lại thì cập nhật ngay.
 let pollTimer=null;
 const poll=()=>{if(document.hidden)return;refresh().then(()=>renderSlots()).catch(()=>{});};
 const startPoll=()=>{clearInterval(pollTimer);pollTimer=setInterval(poll,5000);};
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden)clearInterval(pollTimer);
  else{poll();startPoll();}});
 startPoll();
 if("serviceWorker" in navigator&&location.protocol==="https:"){
  navigator.serviceWorker.register("sw.js").catch(()=>{});}
})();
