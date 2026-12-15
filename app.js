"use strict";
const CFG = window.TAROT_CONFIG || {};
const DEMO = !(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
const sb = (!DEMO && window.supabase) ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY) : null;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-" + Date.now() + "-" + Math.random().toString(16).slice(2));
const money = n => Number(n || 0).toLocaleString("vi-VN") + "đ";
const nowISO = () => new Date().toISOString();
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("show"); setTimeout(()=>t.classList.remove("show"),3600); }
/* Không bao giờ hiện lỗi tiếng Anh thô cho khách/quản trị. */
function friendlyError(err){
 const m=String((err&&err.message)||err||"");
 if(/^(Bạn|Hiện tại|Khung|Đăng nhập|Email|Giá|Tên gói|Ngày|Link|Đã|Không thể|Mật khẩu)/.test(m))return m;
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
 payment_text:"MB Bank: 64505997799\nNội dung chuyển khoản: tên TikTok của bạn",story:null};
function demoLoad(){
 try{ const d=JSON.parse(localStorage.getItem(DEMO_KEY)); if(d&&d.packages) return d; }catch(e){}
 const t=Date.now();
 const d={packages:seedPackages,settings:{...defaultSettings},blocked:[],bookings:[],
  queue:[
   {id:uid(),client_token:"demo-a",type:"free",status:"waiting",display_name:"Bạn mẫu A",partner_name:"",relationship:"Độc thân",tiktok_name:"@mau.a",dob:"1998",partner_dob:"",visitor_id:"demo-visitor-a",question:"Sắp tới tình duyên của mình thế nào?",note:"",package_id:null,bill_data:"",created_at:new Date(t-600000).toISOString(),confirmed_at:null},
   {id:uid(),client_token:"demo-b",type:"free",status:"waiting",display_name:"Bạn mẫu B",partner_name:"Bạn mẫu C",relationship:"Mập mờ",tiktok_name:"@mau.b",dob:"12/03/1998",partner_dob:"không nhớ",visitor_id:"demo-visitor-b",question:"Người ấy có thật lòng không?",note:"",package_id:null,bill_data:"",created_at:new Date(t-300000).toISOString(),confirmed_at:null}]};
 localStorage.setItem(DEMO_KEY,JSON.stringify(d)); return d;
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
  if(d&&d.packages){demo=d;return;}}catch(e){}
 demo=demoLoad();
}

/* ---------- State ---------- */
let packages=[], settings={...defaultSettings}, publicQueue=[], blocked=[], publicSlots=[];
let adminQueue=[], adminBookings=[], adminBlocks=[], isAdmin=false, selectedSlot=null;

function servingOrder(list){
 const rank=e=> e.status==="serving"?0 : (e.type==="paid"&&e.status==="confirmed")?1 : 2;
 return list.filter(e=>["serving","confirmed","waiting"].includes(e.status) && !(e.type==="paid"&&e.status==="waiting"))
  .sort((a,b)=> rank(a)-rank(b) || String(a.confirmed_at||a.created_at).localeCompare(String(b.confirmed_at||b.created_at)));
}
const pkgName=id=>{const p=packages.find(x=>x.id===id);return p?`${p.name} — ${money(p.price)}`:"";};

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
 const list=packages.filter(p=>p.active);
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
function buildForms(){
 // Giữ lại nội dung khách đang nhập dở khi form được dựng lại (vd quản trị sửa giá).
 const saved={},savedChecked={};
 document.querySelectorAll("#freeForm [name],#paidForm [name],#privateForm [name]").forEach(el=>{
  if(el.type==="checkbox")savedChecked[el.closest("form").id+":"+el.name]=el.checked;
  else if(el.type!=="file"&&el.value)saved[el.closest("form").id+":"+el.name]=el.value;});
 $("#freeForm").innerHTML=personFields("free")+
  `<label class="check follow-check"><input type="checkbox" name="follow_done"> Mình đã follow kênh và thả tim trên live</label>`+
  `<button class="btn btn-primary" type="submit">Vào hàng hữu duyên</button>`;
 $("#paidForm").innerHTML=
  `<label>Chọn gói *<select name="package_id" required>${packageOptions(false)}</select></label>`+
  personFields("paid",payBoxHtml()+`<label>Ảnh bill chuyển khoản *<input name="bill" type="file" accept="image/*" required></label>`)+
  `<button class="btn btn-primary" type="submit">Gửi bill & xếp hàng ưu tiên</button>`;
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
  `<button class="btn btn-primary" type="submit">Đặt lịch xem riêng</button>`;
 ["pvDate","pvWindow","pvDuration"].forEach(id=>$("#"+id).addEventListener("change",()=>{selectedSlot=null;renderSlots();}));
 document.querySelectorAll("#freeForm [name],#paidForm [name],#privateForm [name]").forEach(el=>{
  const k=el.closest("form").id+":"+el.name;
  if(el.type==="checkbox"){if(savedChecked[k])el.checked=true;return;}
  const v=saved[k];if(v)el.value=v;});
 prefillForms();
 renderSlots();
}
function formData(form){const o={};new FormData(form).forEach((v,k)=>{if(k!=="bill")o[k]=String(v).trim();});return o;}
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
   sb.from("blocked_slots").select("*"),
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
 if(DEMO){demoReload();adminQueue=demo.queue;adminBookings=demo.bookings;adminBlocks=demo.blocked;packages=demo.packages;}
 else{
  // Hàng đang chờ lấy hết; lượt đã xem lấy 500 lượt gần nhất cho mục lưu trữ.
  const [q,qa,b,ba,bl,pk]=await Promise.all([
   sb.from("queue_entries").select("*")
     .in("status",["waiting","confirmed","serving"]).order("created_at"),
   sb.from("queue_entries").select("*")
     .in("status",["done","skipped"]).order("created_at",{ascending:false}).limit(500),
   sb.from("bookings").select("*")
     .in("status",["pending","confirmed","cancelled"]).order("date").order("start_time"),
   sb.from("bookings").select("*").eq("status","done")
     .order("date",{ascending:false}).limit(500),
   sb.from("blocked_slots").select("*").order("date"),
   sb.from("packages").select("*").order("sort")]);
  const merge=(a,b)=>{const m=new Map();
   [...(a||[]),...(b||[])].forEach(x=>m.set(x.id,x));return [...m.values()];};
  if(q.data||qa.data)adminQueue=merge(q.data,qa.data);
  if(b.data||ba.data)adminBookings=merge(b.data,ba.data);
  if(bl.data)adminBlocks=bl.data; if(pk.data)packages=pk.data;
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
 const priceHtml=packages.filter(p=>p.active).map(p=>
  `<div class="price"><span>${esc(p.name)}${p.description?` <span class="muted">· ${esc(p.description)}</span>`:""}</span><b>${money(p.price)}</b></div>`).join("")
  ||"<p class='muted'>Bảng giá đang cập nhật.</p>";
 document.querySelectorAll(".price-list").forEach(el=>el.innerHTML=priceHtml);
 renderStory();
 $("#freeClosed").hidden=!!settings.free_open;
 $("#freeForm").querySelector("button[type=submit]").disabled=!settings.free_open;
 $("#paidClosed").hidden=!!settings.paid_open;
 $("#paidForm").querySelector("button[type=submit]").disabled=!settings.paid_open;
 $("#queueEmpty").hidden=publicQueue.length>0;
 $("#publicQueue").innerHTML=publicQueue.map((e,i)=>
  `<li><span class="num">${i+1}</span><span>${esc(e.display_name)}${e.status==="serving"?" · đang xem":""}</span>
   <span class="pill ${e.type==="paid"?"paid":""}">${e.type==="paid"?"Mất phí":"Hữu duyên"}</span></li>`).join("");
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
document.querySelectorAll(".tab").forEach(t=>t.addEventListener("click",()=>{
 document.querySelectorAll(".tab").forEach(x=>{
  x.classList.toggle("active",x===t);x.setAttribute("aria-selected",x===t?"true":"false");});
 ["free","paid","private"].forEach(k=>{
  const pane=$("#tab-"+k),show=k===t.dataset.tab;
  pane.hidden=!show;
  if(show){pane.classList.remove("pane-enter");void pane.offsetWidth;pane.classList.add("pane-enter");}
 });
}));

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
 if(booking&&!token){
  let status=booking.status||"pending";
  if(DEMO){const b=demo.bookings.find(x=>x.client_token===booking.token);if(b)status=b.status;}
  else if(booking.token){const {data}=await sb.rpc("get_my_booking_status",{p_token:booking.token});
   if(data&&data[0])status=data[0].status;}
  $("#myTitle").textContent="Lịch xem riêng của bạn";
  $("#myDetail").textContent=`${booking.date} · ${booking.start_time} · ${booking.duration} phút · ${booking.package_name||""}`;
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
}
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
 const entry={id:uid(),client_token:token,visitor_id:VISITOR_ID,type,status:"waiting",...d,
  package_id:d.package_id||null,dob:d.dob||"",partner_dob:d.partner_dob||"",
  created_at:nowISO(),confirmed_at:null};
 const billFile=form.querySelector('input[name=bill]')?.files[0];
 if(type==="paid"){
  const bill=await uploadBill(billFile,token);
  if(DEMO)entry.bill_data=bill;else entry.bill_path=bill;
 }
 if(DEMO){demo.queue.push(entry);demoSave();}
 else{const {id,...row}=entry;const {error}=await sb.from("queue_entries").insert(row);if(error)throw error;}
 saveProfile(d);
 localStorage.setItem("tarot-my-entry",JSON.stringify({token,visitor_id:VISITOR_ID,type}));
 localStorage.setItem("tarot-my-token",token);localStorage.removeItem("tarot-my-booking");
 form.reset();prefillForms();await refresh();
 toast(type==="paid"?"Đã gửi bill, chờ xác nhận nhé!":"Đã vào hàng hữu duyên!");
 $("#myCard").scrollIntoView({behavior:"smooth"});
}
$("#freeForm").addEventListener("submit",e=>{e.preventDefault();
 withSubmit(e.target,()=>submitQueue("free",e.target));});
$("#paidForm").addEventListener("submit",e=>{e.preventDefault();
 withSubmit(e.target,()=>submitQueue("paid",e.target));});
$("#privateForm").addEventListener("submit",e=>{
 e.preventDefault();const form=e.target;
 withSubmit(form,async()=>{
  const d=formData(form),token=uid(),dur=Number(d.duration);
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
   question:d.question,note:d.note,contact:d.contact,created_at:nowISO()};
  if(DEMO){booking.bill_data=bill;demo.bookings.push(booking);demoSave();}
  else{booking.bill_path=bill;const {id,...row}=booking;
   const {error}=await sb.from("bookings").insert(row);if(error)throw error;}
  saveProfile(d);
  localStorage.removeItem("tarot-my-token");localStorage.removeItem("tarot-my-entry");
  localStorage.setItem("tarot-my-booking",JSON.stringify({visitor_id:VISITOR_ID,token,
   date:d.date,start_time:selectedSlot,
   duration:dur,package_name:pkgName(d.package_id)+" (+20k xem riêng)",before}));
  selectedSlot=null;form.reset();buildForms();renderCustomer(true);await refresh();
  toast("Đã đặt lịch, chờ xác nhận bill nhé!");$("#myCard").scrollIntoView({behavior:"smooth"});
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
 isAdmin=false;$("#loginCard").hidden=false;$("#adminPanel").hidden=true;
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
$("#toggleFree").addEventListener("click",()=>setSetting("free_open",!settings.free_open));
$("#togglePaid").addEventListener("click",()=>setSetting("paid_open",!settings.paid_open));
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
 const q=adminQueue.filter(e=>e.status==="done").map(e=>({
  kind:"queue",id:e.id,when:e.done_at||e.confirmed_at||e.created_at,
  name:e.display_name,typeLabel:e.type==="paid"?"Mất phí":"Hữu duyên",
  partner:e.partner_name,partner_dob:e.partner_dob,relationship:e.relationship,
  question:e.question,note:e.note,tiktok:e.tiktok_name,dob:e.dob,
  pkg:e.package_id?pkgName(e.package_id):""}));
 const b=adminBookings.filter(x=>x.status==="done").map(x=>({
  kind:"booking",id:x.id,when:x.done_at||`${x.date}T${x.start_time}:00+07:00`,
  name:x.display_name,typeLabel:"Xem riêng",
  partner:x.partner_name,partner_dob:x.partner_dob,relationship:x.relationship,
  question:x.question,note:x.note,tiktok:x.tiktok_name,dob:x.dob,
  pkg:pkgName(x.package_id),extra:`${x.date} · ${x.start_time} · ${x.duration} phút · Zalo/SĐT: ${x.contact}`}));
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
 const shown=archiveDateFilter?items.filter(i=>vnDateKey(i.when)===archiveDateFilter):items;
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
    <span class="muted">${esc(vnTime(i.when))}</span></summary>
   <div class="meta">TikTok: ${esc(i.tiktok||"—")} · Sinh: ${esc(i.dob||"—")} · Người ấy: ${esc(i.partner||"—")} · Sinh người ấy: ${esc(i.partner_dob||"—")}
Tình trạng: ${esc(i.relationship||"—")}
Câu hỏi / câu chuyện: ${esc(i.question||"—")}${i.note?`\nGhi chú: ${esc(i.note)}`:""}${i.pkg?`\nGói: ${esc(i.pkg)}`:""}${i.extra?`\n${esc(i.extra)}`:""}</div>
   <div class="row"><button class="btn btn-small" data-astory="${esc(i.kind)}:${esc(i.id)}" type="button">Hiển thị cho mọi người</button></div>
  </details>`;
 }
 box.innerHTML=html;
 box.querySelectorAll("[data-astory]").forEach(btn=>btn.addEventListener("click",()=>{
  const [kind,id]=btn.dataset.astory.split(/:(.+)/).filter(Boolean);
  const src=kind==="booking"?adminBookings.find(x=>x.id===id):adminQueue.find(x=>x.id===id);
  if(src)openStoryChooser({name:src.display_name,relationship:src.relationship,
   question:src.question,note:src.note||""});
 }));
}
$("#archiveDate").addEventListener("change",e=>{
 archiveDateFilter=e.target.value;renderArchive();});

let lastAdminSig="";
async function renderAdmin(){
 if(!isAdmin)return;
 updateStoryBar();
 const sig=JSON.stringify([adminQueue,adminBookings,adminBlocks,packages,settings,archiveDateFilter]);
 if(sig===lastAdminSig)return;
 lastAdminSig=sig;
 $("#toggleFree").textContent=settings.free_open?"Đóng hàng hữu duyên":"Mở hàng hữu duyên";
 $("#togglePaid").textContent=settings.paid_open?"Đóng hàng mất phí":"Mở hàng mất phí";
 const pending=adminQueue.filter(e=>e.type==="paid"&&e.status==="waiting");
 // Lượt đã xem xong / bỏ qua không nằm ở hàng chờ nữa: đã xem xuống mục
 // "Đã xem" bên dưới, bỏ qua thì ẩn khỏi danh sách chính.
 const ordered=[...pending,...servingOrder(adminQueue)];
 const seen=new Set(),list=ordered.filter(e=>!seen.has(e.id)&&seen.add(e.id));
 let html="";
 for(const e of list){
  html+=`<div class="admin-item"><strong>${esc(e.display_name)}</strong>
   <span class="pill ${e.type==="paid"?"paid":""}">${e.type==="paid"?"Mất phí":"Hữu duyên"}</span>
   <span class="pill">${esc(e.status)}</span>
   <div class="meta">TikTok: ${esc(e.tiktok_name)} · Sinh: ${esc(e.dob||"—")} · Người ấy: ${esc(e.partner_name||"—")} · Sinh người ấy: ${esc(e.partner_dob||"—")}
Tình trạng: ${esc(e.relationship)}
Câu hỏi: ${esc(e.question)}${e.note?`\nGhi chú: ${esc(e.note)}`:""}${e.package_id?`\nGói: ${esc(pkgName(e.package_id))}`:""}</div>
   ${await billImg(e)}
   <div class="row">
    ${e.type==="paid"&&e.status==="waiting"?`<button class="btn btn-primary btn-small" data-act="confirm" data-id="${e.id}">Xác nhận bill</button>`:""}
    ${["waiting","confirmed"].includes(e.status)?`<button class="btn btn-small" data-act="serve" data-id="${e.id}">Gọi / Đang xem</button>`:""}
    ${e.status==="serving"?`<button class="btn btn-primary btn-small" data-act="done" data-id="${e.id}">Đã xem xong</button>`:""}
    ${["waiting","confirmed","serving"].includes(e.status)?`<button class="btn btn-small" data-act="skip" data-id="${e.id}">Bỏ qua / vắng mặt</button>`:""}
    <button class="btn btn-small" data-act="story" data-id="${e.id}">Hiển thị cho mọi người</button>
   </div></div>`;
 }
 $("#adminQueue").innerHTML=html||"<p class='muted'>Chưa có khách nào đang chờ.</p>";
 renderArchive();
 $("#adminQueue").querySelectorAll("[data-act]").forEach(btn=>btn.addEventListener("click",async()=>{
  const e=adminQueue.find(x=>x.id===btn.dataset.id);
  try{
   if(btn.dataset.act==="confirm")await updateQueue(e.id,{status:"confirmed",confirmed_at:nowISO()});
   if(btn.dataset.act==="serve"){
    for(const o of adminQueue.filter(x=>x.status==="serving"&&x.id!==e.id))
     await updateQueue(o.id,{status:"done",done_at:nowISO()},false);
    await updateQueue(e.id,{status:"serving"});}
   if(btn.dataset.act==="done")await updateQueue(e.id,{status:"done",done_at:nowISO()});
   if(btn.dataset.act==="skip")await updateQueue(e.id,{status:"skipped",done_at:nowISO()});
   if(btn.dataset.act==="story")openStoryChooser({name:e.display_name,
    relationship:e.relationship,question:e.question,note:e.note||""});
  }catch(err){toast(friendlyError(err));}
 }));
 let bh="";
 for(const b of adminBookings.filter(x=>x.status!=="done")){
  bh+=`<div class="admin-item"><strong>${esc(b.display_name)}</strong> <span class="pill">${esc(b.status)}</span>
   <div class="meta">${esc(b.date)} · ${esc(b.start_time)} · ${b.duration} phút · ${esc(pkgName(b.package_id))} (+20k)
Liên hệ Zalo/SĐT: ${esc(b.contact)} · TikTok: ${esc(b.tiktok_name)} · Sinh: ${esc(b.dob||"—")} · Người ấy: ${esc(b.partner_name||"—")} · Sinh người ấy: ${esc(b.partner_dob||"—")}
Tình trạng: ${esc(b.relationship)}
Câu hỏi: ${esc(b.question)}${b.note?`\nGhi chú: ${esc(b.note)}`:""}</div>
   ${await billImg(b)}
   <div class="row">
    ${b.status==="pending"?`<button class="btn btn-primary btn-small" data-bact="confirm" data-id="${b.id}">Xác nhận lịch</button>`:""}
    ${b.status==="confirmed"?`<button class="btn btn-primary btn-small" data-bact="done" data-id="${b.id}">Đã xem xong</button>`:""}
    ${!["cancelled","done"].includes(b.status)?`<button class="btn btn-small" data-bact="cancel" data-id="${b.id}">Hủy lịch</button>`:""}
    <button class="btn btn-small" data-bact="story" data-id="${b.id}">Hiển thị cho mọi người</button>
   </div></div>`;
 }
 $("#adminBookings").innerHTML=bh||"<p class='muted'>Chưa có lịch riêng nào.</p>";
 $("#adminBookings").querySelectorAll("[data-bact]").forEach(btn=>btn.addEventListener("click",async()=>{
  const b=adminBookings.find(x=>x.id===btn.dataset.id);
  try{
   if(btn.dataset.bact==="story"){openStoryChooser({name:b.display_name,
    relationship:b.relationship,question:b.question,note:b.note||""});return;}
   const status=btn.dataset.bact==="confirm"?"confirmed"
    :btn.dataset.bact==="done"?"done":"cancelled";
   const patch={status};if(status==="done")patch.done_at=nowISO();
   if(DEMO){Object.assign(b,patch);demoSave();}
   else{const {error}=await sb.from("bookings").update(patch).eq("id",b.id);if(error)throw error;}
   await refresh();
  }catch(err){toast(friendlyError(err));}
 }));
 $("#adminBlocks").innerHTML=adminBlocks.map(b=>
  `<div class="admin-item">${esc(b.date)} · ${esc(b.window_label||"Cả ngày")}${b.note?` · ${esc(b.note)}`:""}
   <button class="btn btn-small" data-block="${b.id}">Bỏ chặn</button></div>`).join("")
  ||"<p class='muted'>Chưa chặn ngày nào.</p>";
 $("#adminBlocks").querySelectorAll("[data-block]").forEach(btn=>btn.addEventListener("click",async()=>{
  if(DEMO){demo.blocked=demo.blocked.filter(x=>x.id!==btn.dataset.block);demoSave();}
  else await sb.from("blocked_slots").delete().eq("id",btn.dataset.block);
  await refresh();}));
 const pkgBox=$("#adminPackages");
 const editingPkg=pkgBox.dataset.dirty==="1"||pkgBox.contains(document.activeElement);
 if(!editingPkg){pkgBox.innerHTML=packages.map((p,i)=>
  `<div class="pkg-row" data-i="${i}">
    <label>Tên gói<input class="pk-name" value="${esc(p.name)}"></label>
    <label>Giá (đ)<input class="pk-price" type="number" min="0" step="1000" value="${p.price}"></label>
    <label class="wide">Mô tả<input class="pk-desc" value="${esc(p.description||"")}"></label>
    <label class="check"><input class="pk-active" type="checkbox" ${p.active?"checked":""}> Đang bán</label>
    <button class="btn btn-primary btn-small pk-save" type="button">Lưu gói</button>
   </div>`).join("");
 pkgBox.querySelectorAll(".pkg-row").forEach(row=>{
  row.querySelector(".pk-save").addEventListener("click",async()=>{
   const p=packages[Number(row.dataset.i)];
   const patch={name:row.querySelector(".pk-name").value.trim(),
    price:Number(row.querySelector(".pk-price").value),
    description:row.querySelector(".pk-desc").value.trim(),
    active:row.querySelector(".pk-active").checked};
   if(!patch.name){toast("Tên gói không được để trống nhé.");return;}
   if(!Number.isFinite(patch.price)||patch.price<0){toast("Giá gói phải là số từ 0 trở lên nhé.");return;}
   try{
    if(DEMO){Object.assign(p,patch);demoSave();}
    else{const {error}=await sb.from("packages").update(patch).eq("id",p.id);if(error)throw error;}
    delete pkgBox.dataset.dirty;lastAdminSig="";
    buildForms();await refresh();renderCustomer(true);toast("Đã lưu bảng giá.");
   }catch(err){toast(friendlyError(err));}
  });});
 }
 const sf=$("#settingsForm");
 if(sf.dataset.dirty!=="1"&&!sf.contains(document.activeElement)){
  sf.elements.namedItem("tiktok_url").value=settings.tiktok_url||"";
  sf.elements.namedItem("payment_text").value=settings.payment_text||"";}
}
$("#adminPackages").addEventListener("input",e=>{$("#adminPackages").dataset.dirty="1";});
$("#settingsForm").addEventListener("input",e=>{$("#settingsForm").dataset.dirty="1";});
$("#addPackage").addEventListener("click",async()=>{
 const p={id:uid(),name:"Gói mới",price:50000,description:"",active:true,sort:packages.length+1};
 if(DEMO){demo.packages.push(p);demoSave();}
 else{const {id,...row}=p;const {error}=await sb.from("packages").insert(row);
  if(error){toast(friendlyError(error));return;}}
 lastAdminSig="";buildForms();await refresh();renderCustomer(true);});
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
  delete $("#settingsForm").dataset.dirty;lastAdminSig="";await refresh();
  toast("Đã lưu cài đặt.");}catch(err){toast(friendlyError(err));}
});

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
(async function init(){
 route();buildForms();await loadPublic();buildForms();renderCustomer(true);await renderMy();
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
   .subscribe();
 }
 addEventListener("storage",e=>{
  if(e.key===DEMO_KEY)refresh().catch(()=>{});});
 setInterval(()=>{refresh().then(()=>renderSlots()).catch(()=>{});},5000);
})();
