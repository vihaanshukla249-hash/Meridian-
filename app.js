"use strict";
const $ = id => document.getElementById(id);
let registration = null;
let subscription = null;
let pairing = null;
const standalone = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const site = new URL("./", location.href).href;
const stateURL = new URL("__local-status__", site).href;
function decodeKey(s) {
  if (!/^[A-Za-z0-9_-]{87}$/.test(s)) throw new Error("The public key should be 87 characters. Copy it from your Mac again.");
  const raw = atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=");
  const bytes = Uint8Array.from(raw,c=>c.charCodeAt(0));
  if(bytes.length!==65 || bytes[0]!==4) throw new Error("Invalid public key.");
  return bytes;
}
function encodeKey(buffer) {
  const bytes=new Uint8Array(buffer);
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function feedback(msg){$("feedback").textContent=msg;}
function renderPair() {
  $("permission").textContent=subscription?"Subscribed":"Not paired";
  $("export").hidden=!pairing;
  $("disable").hidden=!subscription;
  $("subscribe").disabled=!registration || !standalone;
}
function buildPair(sub,key) {
  pairing = {version:1,site,publicKey:key,subscription:sub.toJSON()};
  renderPair();
}
async function loadStatus() {
  try {
    const cache=await caches.open("meridian-connect-status-v1");
    const r=await cache.match(stateURL); const data=r?await r.json():{};
    $("battery").textContent=data.battery||"—";
    $("storage").textContent=data.storage||"—";
    $("uptime").textContent=data.uptime||"—";
    $("macState").textContent=data.receivedAt?"Last received status":"Awaiting first update";
    $("lastTime").textContent=data.receivedAt?"Received "+new Date(data.receivedAt).toLocaleString():"Once paired, your Mac can send its battery, storage and uptime here.";
  } catch {}
}
async function init() {
  await loadStatus();
  if(!window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    feedback("Web Push isn't available here. Use Safari on your iPhone and open the installed Home Screen app.");
    $("permission").textContent="Unavailable";return;
  }
  try {
    await navigator.serviceWorker.register("./sw.js",{scope:"./"});
    registration=await navigator.serviceWorker.ready;
    subscription=await registration.pushManager.getSubscription();
    if (subscription && subscription.options.applicationServerKey) {
      const key=encodeKey(subscription.options.applicationServerKey);
      $("publicKey").value=key;
      buildPair(subscription,key);
    }
    if(standalone) {
      $("installGuide").textContent="Copy the public key from Meridian on your Mac. Paste it below, then allow notifications.";
      feedback(subscription?"Subscription available. Share the pairing file with your Mac.":"Ready to pair.");
    } else { feedback("Add Siri Connect to your Home Screen and open it there before pairing."); }
    renderPair();
    navigator.serviceWorker.addEventListener("message",event=>{if(event.data?.type==="status")loadStatus();});
  } catch { feedback("Could not prepare the web app. Check that the site is published over HTTPS."); }
}
$("subscribe").addEventListener("click",async()=>{
  if(!standalone || !registration)return;
  const key=$("publicKey").value.trim();
  try{
    const bytes=decodeKey(key);
    if(subscription) {
      const held=subscription.options.applicationServerKey;
      if(!held || encodeKey(held)!==key) {feedback("This device already has a different subscription. Disable notifications here first, then pair again.");return;}
    } else {
      // Direct user click: subscribe requests the system notification permission when needed.
      subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
    }
    buildPair(subscription,key);
    feedback("Notifications enabled. Transfer the private pairing file to your own Mac.");
  }catch(err){feedback(err instanceof Error?err.message:"Pairing failed. Check notification permission.");}
});
function pairingFile(){
  return new File([JSON.stringify(pairing,null,2)],"meridian-pairing.json",{type:"application/json"});
}
$("share").addEventListener("click",async()=>{
  if(!pairing)return;
  const file=pairingFile();
  try {
    if(!navigator.canShare || !navigator.canShare({files:[file]})) {feedback("File sharing is unavailable. Use Save pairing file or Copy pairing data.");return;}
    await navigator.share({files:[file],title:"Private Meridian pairing"});
    feedback("Import the pairing file on your Mac.");
  }catch(err){if(err.name!=="AbortError")feedback("Sharing failed. Try saving the pairing file.");}
});
$("download").addEventListener("click",()=>{
  if(!pairing)return;
  const url=URL.createObjectURL(pairingFile());
  const a=document.createElement("a");a.href=url;a.download="meridian-pairing.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  feedback("Saved pairing data. Transfer it privately to your Mac, not to GitHub.");
});
$("copy").addEventListener("click",async()=>{
  if(!pairing)return;
  try{await navigator.clipboard.writeText(JSON.stringify(pairing));feedback("Pairing data copied. Paste directly into your Mac app.");}
  catch{feedback("Clipboard unavailable. Save or share the pairing file instead.");}
});
$("disable").addEventListener("click",async()=>{
  if(!subscription)return;
  try{await subscription.unsubscribe();subscription=null;pairing=null;renderPair();feedback("Notifications unsubscribed. Remove the pairing in your Mac app too.");}
  catch{feedback("Unable to unsubscribe. Check connection and try again.");}
});
$("clear").addEventListener("click",async()=>{
  const c=await caches.open("meridian-connect-status-v1");await c.delete(stateURL);await loadStatus();
});
window.addEventListener("focus",loadStatus);
init();
