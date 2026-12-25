"use strict";
const SHELL = "meridian-connect-shell-v1";
const DATA = "meridian-connect-status-v1";
const STATE_URL = new URL("__local-status__", self.registration.scope).href;
const ASSETS = ["./","./index.html","./app.js","./style.css","./manifest.webmanifest","./icon-192.png","./icon-512.png","./icon-180.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(SHELL).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(self.clients.claim());
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (url.href === STATE_URL) {
    event.respondWith(caches.open(DATA).then(c=>c.match(STATE_URL)).then(r=>r || new Response("{}",{headers:{"Content-Type":"application/json"}})));
    return;
  }
  event.respondWith(fetch(event.request).catch(()=>caches.open(SHELL).then(c=>c.match(event.request)).then(r=>r || (event.request.mode==="navigate" ? caches.match("./") : Response.error()))));
});
function field(value, limit) {
  return typeof value === "string" ? value.slice(0,limit) : "—";
}
self.addEventListener("push", event => {
  let data={};
  try { data=event.data ? event.data.json() : {}; } catch {}
  if (!data || typeof data!=="object") data={};
  const status = {
    battery:field(data.battery,40), storage:field(data.storage,40), uptime:field(data.uptime,40),
    receivedAt: new Date().toISOString()
  };
  const body = "Battery "+status.battery+" · Free storage "+status.storage+" · Uptime "+status.uptime;
  event.waitUntil(Promise.allSettled([
    self.registration.showNotification("Meridian · Mac status",{
      body, icon:"./icon-192.png", tag:"meridian-status", renotify:true
    }),
    caches.open(DATA).then(c=>c.put(STATE_URL,new Response(JSON.stringify(status),{headers:{"Content-Type":"application/json"}}))).then(async()=>{
      const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
      windows.forEach(c=>{if(c.url.startsWith(self.registration.scope)) c.postMessage({type:"status"});});
    })
  ]));
});
self.addEventListener("notificationclick",event=>{
  event.notification.close();
  event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(list=>{
    const existing=list.find(c=>c.url.startsWith(self.registration.scope));
    return existing ? existing.focus() : self.clients.openWindow(self.registration.scope);
  }));
});
