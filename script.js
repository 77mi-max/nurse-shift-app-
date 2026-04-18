import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth, signInWithPopup, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

/* ===== Firebase ===== */
const firebaseConfig = {
  apiKey: "YOUR_KEY",
  authDomain: "YOUR_DOMAIN",
  projectId: "YOUR_ID",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

/* ===== データ ===== */
let staff = ["田中","佐藤","鈴木"];
let shifts = {};
let wishes = {};
let user;
let wardId;

/* ===== ward分離 ===== */
function getWard(){
  let w = new URLSearchParams(location.search).get("ward");
  if(!w){
    w = crypto.randomUUID();
    location.href = "?ward=" + w;
  }
  return w;
}

/* ===== login ===== */
async function login(){
  const res = await signInWithPopup(auth, new GoogleAuthProvider());
  user = {
    uid: res.user.uid,
    name: res.user.displayName,
    role: "manager" // ←ここ手動でもOK
  };
}

/* ===== 初期 ===== */
window.onload = async () => {
  await login();
  wardId = getWard();
  await load();
  render();
};

/* ===== load ===== */
async function load(){
  const snap = await getDoc(doc(db,"wards",wardId));
  if(snap.exists()){
    shifts = snap.data().shifts || {};
    wishes = snap.data().wishes || {};
  }
}

/* ===== save ===== */
async function save(){
  await setDoc(doc(db,"wards",wardId),{
    shifts,
    wishes
  });
}

/* ===== 権限 ===== */
function canEdit(name){
  return user.role === "manager" || user.name === name;
}

/* ===== 希望休AI ===== */
window.generateWishes = () => {
  wishes = {};
  staff.forEach(n=>{
    wishes[n] = [];
    for(let i=0;i<30;i++){
      if(Math.random()<0.08){
        wishes[n].push(i);
      }
    }
  });
  save();
  render();
};

/* ===== スコア（均等化） ===== */
function score(name){
  let arr = shifts[name] || [];
  let night = arr.filter(v=>v==="夜").length;
  return night;
}

/* ===== AIシフト ===== */
window.generateShift = () => {
  shifts = {};
  staff.forEach(n=>shifts[n]=Array(30).fill(""));

  for(let d=0; d<30; d++){

    let sorted = [...staff].sort((a,b)=>score(a)-score(b));

    // 夜勤（少ない人優先）
    if(sorted[0]) shifts[sorted[0]][d] = "夜";

    // 日勤
    if(sorted[1]) shifts[sorted[1]][d] = "日";
    if(sorted[2]) shifts[sorted[2]][d] = "日";

    staff.forEach(n=>{
      if(!shifts[n][d]) shifts[n][d] = "休";
    });
  }

  save();
  render();
};

/* ===== 連勤チェック ===== */
function warn(name,d){
  let c=0;
  for(let i=d-4;i<=d;i++){
    if(shifts[name]?.[i] && shifts[name][i]!=="休") c++;
  }
  return c>=5;
}

/* ===== ドラッグ ===== */
let drag=false;
let dragVal="";

window.startDrag=(v)=>{
  drag=true;
  dragVal=v;
};

window.stopDrag=()=>{
  drag=false;
};

window.applyDrag=(name,d)=>{
  if(!drag || !canEdit(name)) return;
  shifts[name][d]=dragVal;
  render();
};

/* ===== toggle ===== */
window.toggle=(name,d)=>{
  if(!canEdit(name)) return;

  let cur = shifts[name][d]||"";
  let next = {"":"日","日":"夜","夜":"休","休":""};

  shifts[name][d]=next[cur];
  save();
  render();
};

/* ===== render ===== */
function render(){
  let html="<table><tr><th>名前</th>";

  for(let d=0;d<30;d++) html+=`<th>${d+1}</th>`;
  html+="</tr>";

  staff.forEach(n=>{
    html+=`<tr><td>${n}</td>`;

    for(let d=0;d<30;d++){
      let v = shifts[n]?.[d]||"";

      let cls="";
      if(v==="日") cls="day";
      if(v==="夜") cls="night";
      if(v==="休") cls="off";

      if(warn(n,d)) cls+=" warning";
      if(!canEdit(n)) cls+=" lock";

      let wish = wishes[n]?.includes(d) ? "wish" : "";

      html+=`
        <td class="${cls} ${wish}"
            onmousedown="startDrag('${v}')"
            onmouseup="stopDrag()"
            onmouseenter="applyDrag('${n}',${d})"
            onclick="toggle('${n}',${d})">
          ${v}
        </td>`;
    }

    html+="</tr>";
  });

  html+="</table>";

  document.getElementById("table").innerHTML=html;
}