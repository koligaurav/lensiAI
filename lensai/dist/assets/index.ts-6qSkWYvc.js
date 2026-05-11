import{L as $}from"./storage-fZtnoZ4T.js";import{_ as z}from"./preload-helper-CLcXU_4U.js";import{m as G}from"./hash-CCQMKrzt.js";const p="lensai-trigger",_=2147483647,q=`
#${p} {
  position: fixed;
  left: 12px;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: ${_};
  transition: background 0.2s ease, box-shadow 0.2s ease, transform 0.15s ease;
  user-select: none;
  outline: none;
}

#${p}.inactive {
  background: #22C55E;
  box-shadow: 0 4px 12px rgba(34,197,94,0.4);
}

#${p}.armed {
  background: #EF4444;
  box-shadow: 0 4px 12px rgba(239,68,68,0.4);
  animation: lensai-pulse 1.2s ease-out infinite;
}

#${p}:hover {
  transform: scale(1.08);
}

#${p}:active {
  transform: scale(0.95);
}

@keyframes lensai-pulse {
  0%   { box-shadow: 0 0 0 0 rgba(239,68,68,0.5); }
  70%  { box-shadow: 0 0 0 10px rgba(239,68,68,0); }
  100% { box-shadow: 0 0 0 0 rgba(239,68,68,0); }
}

#lensai-tooltip {
  position: fixed;
  left: 64px;
  background: rgba(17,24,39,0.9);
  color: #fff;
  font-family: system-ui, sans-serif;
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 4px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.15s;
  z-index: ${_};
  white-space: nowrap;
}

@media (prefers-reduced-motion: reduce) {
  #${p}.armed {
    animation: none;
  }
}
`,K=`
<svg width="22" height="22" viewBox="0 0 22 22" fill="none" xmlns="http://www.w3.org/2000/svg">
  <circle cx="11" cy="11" r="8.5" stroke="white" stroke-width="1.5"/>
  <circle cx="11" cy="11" r="4" stroke="white" stroke-width="1.5"/>
  <line x1="11" y1="2" x2="11" y2="5" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="11" y1="17" x2="11" y2="20" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="2" y1="11" x2="5" y2="11" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
  <line x1="17" y1="11" x2="20" y2="11" stroke="white" stroke-width="1.5" stroke-linecap="round"/>
</svg>
`;class Z{button=null;tooltip=null;state="inactive";onStateChange=null;isDragging=!1;dragStartY=0;buttonStartY=0;async mount(t){this.onStateChange=t,this.injectStyles(),await this.createButton()}unmount(){this.button?.remove(),this.tooltip?.remove(),this.button=null,this.tooltip=null}getState(){return this.state}setState(t){this.state=t,this.button&&(this.button.className=t,this.tooltip.textContent=t==="inactive"?"Activate LensAI":"Deactivate (Shift+drag to select)")}injectStyles(){if(document.getElementById("lensai-styles"))return;const t=document.createElement("style");t.id="lensai-styles",t.textContent=q;const e=document.head||document.documentElement;if(e)e.appendChild(t);else throw new Error("Cannot inject styles: no document.head or documentElement")}async createButton(){if(!document.body)throw new Error("Cannot create button: document.body is not accessible (may be PDF or special page)");this.button=document.createElement("button"),this.button.id=p,this.button.className="inactive",this.button.setAttribute("aria-label","Activate LensAI"),this.button.innerHTML=K,this.tooltip=document.createElement("div"),this.tooltip.id="lensai-tooltip",this.tooltip.textContent="Activate LensAI";let t=.5;try{t=await $.getButtonY()}catch{}const e=Math.round(t*window.innerHeight);this.button.style.top=`${e}px`,this.tooltip.style.top=`${e+10}px`,this.button.addEventListener("click",this.handleClick),this.button.addEventListener("mouseenter",this.handleMouseEnter),this.button.addEventListener("mouseleave",this.handleMouseLeave),this.button.addEventListener("mousedown",this.handleDragStart);try{document.body.appendChild(this.button),document.body.appendChild(this.tooltip)}catch(n){throw new Error(`Failed to append button to DOM: ${n}`)}}handleClick=t=>{if(this.isDragging)return;t.stopPropagation();const e=this.state==="inactive"?"armed":"inactive";this.setState(e),this.onStateChange?.(e)};handleMouseEnter=()=>{!this.button||!this.tooltip||(this.tooltip.style.opacity="1",this.tooltip.style.top=`${parseInt(this.button.style.top)+10}px`)};handleMouseLeave=()=>{this.tooltip&&(this.tooltip.style.opacity="0")};handleDragStart=t=>{if(!this.button)return;this.isDragging=!1,this.dragStartY=t.clientY,this.buttonStartY=parseInt(this.button.style.top);const e=s=>{const o=s.clientY-this.dragStartY;if(Math.abs(o)>4&&(this.isDragging=!0),!this.isDragging||!this.button)return;const a=Math.max(0,Math.min(window.innerHeight-44,this.buttonStartY+o));this.button.style.top=`${a}px`,this.tooltip&&(this.tooltip.style.top=`${a+10}px`)},n=async()=>{if(document.removeEventListener("mousemove",e),document.removeEventListener("mouseup",n),this.isDragging&&this.button){const s=parseInt(this.button.style.top)/window.innerHeight;try{await $.setButtonY(s)}catch{}}setTimeout(()=>{this.isDragging=!1},50)};document.addEventListener("mousemove",e),document.addEventListener("mouseup",n)}}const P=new Z,B=2147483644,V=`
#lensai-lasso-overlay {
  position: fixed;
  inset: 0;
  z-index: ${B};
  cursor: crosshair;
  background: rgba(0, 0, 0, 0.08);
}

#lensai-lasso-overlay svg {
  width: 100%;
  height: 100%;
}

.lensai-lasso-hint {
  position: fixed;
  top: 12px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17,24,39,0.85);
  color: #fff;
  font-family: system-ui, sans-serif;
  font-size: 13px;
  padding: 6px 14px;
  border-radius: 6px;
  z-index: ${B+1};
  pointer-events: none;
}
`;class W{overlay=null;svg=null;rectEl=null;hint=null;start=null;isDragging=!1;onComplete=null;onCancel=null;mount(t,e){this.onComplete=t,this.onCancel=e,this.injectStyles(),this.createOverlay(),this.attachEvents()}unmount(){this.overlay?.remove(),this.hint?.remove(),this.overlay=null,this.svg=null,this.rectEl=null,this.hint=null,this.start=null,this.isDragging=!1,document.removeEventListener("keydown",this.handleKeyDown)}injectStyles(){if(document.getElementById("lensai-lasso-styles"))return;const t=document.createElement("style");t.id="lensai-lasso-styles",t.textContent=V,document.head.appendChild(t)}createOverlay(){this.overlay=document.createElement("div"),this.overlay.id="lensai-lasso-overlay",this.svg=document.createElementNS("http://www.w3.org/2000/svg","svg"),this.rectEl=document.createElementNS("http://www.w3.org/2000/svg","rect"),this.rectEl.setAttribute("fill","rgba(255,255,255,0.10)"),this.rectEl.setAttribute("stroke","#60A5FA"),this.rectEl.setAttribute("stroke-width","2"),this.rectEl.setAttribute("stroke-dasharray","6 4"),this.rectEl.setAttribute("rx","6"),this.rectEl.setAttribute("ry","6"),this.rectEl.setAttribute("x","0"),this.rectEl.setAttribute("y","0"),this.rectEl.setAttribute("width","0"),this.rectEl.setAttribute("height","0"),this.svg.appendChild(this.rectEl),this.overlay.appendChild(this.svg),this.hint=document.createElement("div"),this.hint.className="lensai-lasso-hint",this.hint.textContent="Drag to select a region (Esc to cancel)",document.body.appendChild(this.overlay),document.body.appendChild(this.hint)}attachEvents(){this.overlay.addEventListener("mousedown",this.handleMouseDown),document.addEventListener("keydown",this.handleKeyDown)}handleMouseDown=t=>{t.preventDefault(),t.stopPropagation(),this.isDragging=!0,this.start=[t.clientX,t.clientY],this.hint&&(this.hint.style.display="none"),document.addEventListener("mousemove",this.handleMouseMove),document.addEventListener("mouseup",this.handleMouseUp)};handleMouseMove=t=>{!this.isDragging||!this.start||this.updateRect(this.start[0],this.start[1],t.clientX,t.clientY)};handleMouseUp=t=>{if(!this.isDragging||!this.start)return;this.isDragging=!1,document.removeEventListener("mousemove",this.handleMouseMove),document.removeEventListener("mouseup",this.handleMouseUp);const e=this.start[0],n=this.start[1],s=t.clientX,o=t.clientY,a={x:Math.min(e,s),y:Math.min(n,o),width:Math.abs(s-e),height:Math.abs(o-n)};if(a.width<20||a.height<20){this.resetRect();return}setTimeout(()=>{this.onComplete?.(a)},150)};handleKeyDown=t=>{t.key==="Escape"&&(this.isDragging=!1,this.resetRect(),document.removeEventListener("mousemove",this.handleMouseMove),document.removeEventListener("mouseup",this.handleMouseUp),this.onCancel?.())};updateRect(t,e,n,s){const o=Math.min(t,n),a=Math.min(e,s),r=Math.abs(n-t),h=Math.abs(s-e);this.rectEl?.setAttribute("x",String(o)),this.rectEl?.setAttribute("y",String(a)),this.rectEl?.setAttribute("width",String(r)),this.rectEl?.setAttribute("height",String(h))}resetRect(){this.start=null,this.rectEl?.setAttribute("width","0"),this.rectEl?.setAttribute("height","0"),this.hint&&(this.hint.style.display="block")}}const A=new W,J=512,Q=1024,F=.85;async function tt(i,t="low"){const e=await G(window.location.href,i),n=t==="low"?J:Q,o=await(await et())(document.documentElement,{x:i.x+window.scrollX,y:i.y+window.scrollY,width:i.width,height:i.height,useCORS:!0,allowTaint:!0,scale:1,logging:!1,imageTimeout:5e3}),{width:a,height:r}=o,h=Math.min(1,n/Math.max(a,r)),u=Math.round(a*h),l=Math.round(r*h),d=await nt(o,a,r,u,l);return{cropId:e,base64:d,mimeType:"image/jpeg",resolution:t,boundingRect:i,pageUrl:window.location.href,capturedAt:Date.now()}}async function et(){return(await z(()=>import("./html2canvas.esm-BfxBtG_O.js"),[])).default}async function nt(i,t,e,n,s){try{if(typeof OffscreenCanvas<"u"){const h=new OffscreenCanvas(n,s),u=h.getContext("2d");if(!u)throw new Error("OffscreenCanvas 2d context not available");u.drawImage(i,0,0,t,e,0,0,n,s);const l=await h.convertToBlob({type:"image/jpeg",quality:F});return await st(l)}}catch{}const o=document.createElement("canvas");o.width=n,o.height=s;const a=o.getContext("2d");if(!a)throw new Error("Canvas 2d context not available");return a.drawImage(i,0,0,t,e,0,0,n,s),o.toDataURL("image/jpeg",F).split(",")[1]??""}function st(i){return new Promise((t,e)=>{const n=new FileReader;n.onload=()=>{const s=n.result;t(s.split(",")[1]??"")},n.onerror=()=>e(new Error("FileReader failed")),n.readAsDataURL(i)})}const N=2147483646,L=420,it=`
.lensai-inline {
  position: fixed;
  z-index: ${N};
  width: min(${L}px, calc(100vw - 24px));
  max-height: min(60vh, 520px);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 14px;
  border: 1px solid rgba(255,255,255,0.22);
  background: rgba(17,24,39,0.38);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 16px 50px rgba(0,0,0,0.35);
  color: #F9FAFB;
  font-family: system-ui, -apple-system, sans-serif;
}

.lensai-inline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(255,255,255,0.12);
}

.lensai-inline-title {
  font-size: 12px;
  font-weight: 650;
  letter-spacing: 0.1px;
  opacity: 0.95;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.lensai-inline-close {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.16);
  background: rgba(255,255,255,0.06);
  color: #fff;
  cursor: pointer;
}
.lensai-inline-close:hover { background: rgba(255,255,255,0.12); }

.lensai-inline-messages {
  padding: 12px;
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.lensai-inline-msg {
  font-size: 13px;
  line-height: 1.45;
  white-space: pre-wrap;
  word-break: break-word;
}
.lensai-inline-msg.user { opacity: 0.9; }
.lensai-inline-msg.assistant { opacity: 0.98; }
.lensai-inline-msg.error { color: #FCA5A5; }

.lensai-inline-inputbar {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid rgba(255,255,255,0.12);
}

.lensai-inline-input {
  flex: 1;
  min-height: 34px;
  max-height: 120px;
  resize: none;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.18);
  background: rgba(255,255,255,0.06);
  color: #fff;
  outline: none;
  font-size: 13px;
  font-family: inherit;
}
.lensai-inline-input::placeholder { color: rgba(255,255,255,0.65); }
.lensai-inline-input:focus { border-color: rgba(96,165,250,0.65); }

.lensai-inline-send {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  border: 1px solid rgba(255,255,255,0.18);
  background: rgba(96,165,250,0.22);
  color: #fff;
  cursor: pointer;
}
.lensai-inline-send:disabled { opacity: 0.5; cursor: not-allowed; }
.lensai-inline-send:hover:not(:disabled) { background: rgba(96,165,250,0.30); }

.lensai-inline-toast {
  position: fixed;
  bottom: 26px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(17,24,39,0.9);
  color: #fff;
  font-size: 13px;
  padding: 8px 14px;
  border-radius: 10px;
  z-index: ${N+1};
  pointer-events: none;
}
`;class ot{constructor(t,e,n,s){this.conversationId=t,this.rect=e,this.onSend=n,this.onClose=s,this.el=this.build(),this.messagesEl=this.el.querySelector(".lensai-inline-messages"),this.inputEl=this.el.querySelector(".lensai-inline-input"),this.sendBtn=this.el.querySelector(".lensai-inline-send"),this.attach(),this.position()}el;messagesEl;inputEl;sendBtn;streamingEl=null;mount(){document.body.appendChild(this.el),setTimeout(()=>this.inputEl.focus(),0)}unmount(){this.el.remove()}updateRect(t){this.rect=t,this.position()}addUser(t){const e=document.createElement("div");e.className="lensai-inline-msg user",e.textContent=`You: ${t}`,this.messagesEl.appendChild(e),this.scroll()}appendChunk(t){this.streamingEl||(this.streamingEl=document.createElement("div"),this.streamingEl.className="lensai-inline-msg assistant",this.streamingEl.textContent="",this.messagesEl.appendChild(this.streamingEl)),this.streamingEl.textContent=(this.streamingEl.textContent??"")+t,this.scroll()}finalise(){this.streamingEl=null,this.setLoading(!1)}showError(t){const e=document.createElement("div");e.className="lensai-inline-msg error",e.textContent=`Error: ${t}`,this.messagesEl.appendChild(e),this.streamingEl=null,this.setLoading(!1),this.scroll()}setLoading(t){this.sendBtn.disabled=t,this.inputEl.disabled=t}attach(){this.el.querySelector(".lensai-inline-close").addEventListener("click",()=>{this.onClose(this.conversationId)}),this.sendBtn.addEventListener("click",()=>this.submit()),this.inputEl.addEventListener("keydown",t=>{t.key==="Enter"&&!t.shiftKey&&(t.preventDefault(),this.submit())}),this.inputEl.addEventListener("input",()=>{this.inputEl.style.height="auto",this.inputEl.style.height=`${Math.min(this.inputEl.scrollHeight,120)}px`})}submit(){const t=this.inputEl.value.trim();!t||this.sendBtn.disabled||(this.inputEl.value="",this.inputEl.style.height="auto",this.addUser(t),this.setLoading(!0),this.onSend(this.conversationId,t))}build(){const t=document.createElement("div");return t.className="lensai-inline",t.innerHTML=`
      <div class="lensai-inline-header">
        <div class="lensai-inline-title">LensAI • inline answer</div>
        <button class="lensai-inline-close" aria-label="Close">✕</button>
      </div>
      <div class="lensai-inline-messages"></div>
      <div class="lensai-inline-inputbar">
        <textarea class="lensai-inline-input" rows="1" placeholder="Ask about this region…"></textarea>
        <button class="lensai-inline-send" aria-label="Send">➤</button>
      </div>
    `,t}position(){const e=window.innerWidth,n=window.innerHeight,s=this.rect.x+this.rect.width+12,a=s+L<e?s:Math.max(12,this.rect.x-L-12),r=Math.min(Math.max(12,this.rect.y),Math.max(12,n-140));this.el.style.left=`${a}px`,this.el.style.top=`${r}px`}scroll(){this.messagesEl.scrollTop=this.messagesEl.scrollHeight}}class at{mounted=!1;instances=new Map;onSend=null;mount(t){this.onSend=t,!this.mounted&&(this.injectStyles(),this.mounted=!0)}open(t,e){if(!this.onSend)throw new Error("InlineAnswerOverlay not mounted");this.closeAll();const n=new ot(t,e,(s,o)=>this.onSend?.(s,o),()=>this.close(t));this.instances.set(t,n),n.mount()}updateRect(t,e){this.instances.get(t)?.updateRect(e)}appendChunk(t,e){this.instances.get(t)?.appendChunk(e)}finalise(t){this.instances.get(t)?.finalise()}showError(t,e){this.instances.get(t)?.showError(e)}showGlobalError(t){const e=document.createElement("div");e.className="lensai-inline-toast",e.textContent=t,document.body.appendChild(e),setTimeout(()=>e.remove(),2600)}close(t){this.instances.get(t)?.unmount(),this.instances.delete(t)}closeAll(){for(const[t]of this.instances)this.close(t)}injectStyles(){if(document.getElementById("lensai-inline-styles"))return;const t=document.createElement("style");t.id="lensai-inline-styles",t.textContent=it,(document.head||document.documentElement).appendChild(t)}}const c=new at,m=new Uint8Array(512),k=[[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];(function(){const t=new Uint8Array(256);for(let e=0;e<256;e++)t[e]=e;for(let e=255;e>0;e--){const n=Math.floor(Math.random()*(e+1));[t[e],t[n]]=[t[n],t[e]]}for(let e=0;e<512;e++)m[e]=t[e&255]})();function M(i,t,e){return i[0]*t+i[1]*e}function S(i,t){const e=.5*(Math.sqrt(3)-1),n=(3-Math.sqrt(3))/6,s=(i+t)*e,o=Math.floor(i+s),a=Math.floor(t+s),r=(o+a)*n,h=o-r,u=a-r,l=i-h,d=t-u,I=l>d?1:0,D=l>d?0:1,w=l-I+n,x=d-D+n,v=l-1+2*n,y=d-1+2*n,E=o&255,C=a&255,j=m[E+m[C]]%8,H=m[E+I+m[C+D]]%8,X=m[E+1+m[C+1]]%8;let R=0,O=0,T=0,g=.5-l*l-d*d;g>=0&&(g*=g,R=g*g*M(k[j],l,d));let f=.5-w*w-x*x;f>=0&&(f*=f,O=f*f*M(k[H],w,x));let b=.5-v*v-y*y;return b>=0&&(b*=b,T=b*b*M(k[X],v,y)),70*(R+O+T)}const rt=2147483645,lt=30,ct=["rgba(26,  86, 219, 0.20)","rgba(124, 58, 237, 0.18)","rgba(  6,182, 212, 0.16)","rgba( 99,102, 241, 0.17)","rgba( 59,130, 246, 0.15)"];class ht{instances=new Map;show(t,e){if(this.instances.has(t))return;const n=new dt(t,e);n.mount(),this.instances.set(t,n)}hide(t){const e=this.instances.get(t);e&&(e.unmount(),this.instances.delete(t))}updateRect(t,e){this.instances.get(t)?.updateRect(e)}hideAll(){for(const[t]of this.instances)this.hide(t)}}class dt{constructor(t,e){this.panelId=t,this.rect=e,this.canvas=document.createElement("canvas"),this.ctx=this.canvas.getContext("2d"),this.blobs=ct.map((n,s)=>({xOffset:s*100+Math.random()*50,yOffset:s*137+Math.random()*50,sOffset:s*73+Math.random()*30,color:n}))}canvas;ctx;rect;blobs;t=0;rafId=null;frameCount=0;lastFpsCheck=0;degraded=!1;mount(){this.applyPosition(),this.canvas.style.cssText=`
      position: fixed;
      pointer-events: none;
      z-index: ${rt};
      border-radius: 12px;
      backdrop-filter: blur(2px);
      -webkit-backdrop-filter: blur(2px);
    `,document.body.appendChild(this.canvas),this.startAnimation()}unmount(){this.stopAnimation(),this.canvas.remove()}updateRect(t){this.rect=t,this.applyPosition()}applyPosition(){const{x:t,y:e,width:n,height:s}=this.rect;this.canvas.style.left=`${t}px`,this.canvas.style.top=`${e}px`,this.canvas.width=n,this.canvas.height=s,this.canvas.style.width=`${n}px`,this.canvas.style.height=`${s}px`}startAnimation(){if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){this.drawDegradedBorder();return}this.rafId=requestAnimationFrame(this.animate)}stopAnimation(){this.rafId!==null&&(cancelAnimationFrame(this.rafId),this.rafId=null)}animate=t=>{if(this.frameCount++,this.frameCount%60===0){const s=6e4/(t-this.lastFpsCheck);if(this.lastFpsCheck=t,s<lt&&!this.degraded){this.degraded=!0,this.drawDegradedBorder();return}}this.t+=.003;const{width:e,height:n}=this.rect;this.ctx.clearRect(0,0,e,n);for(const s of this.blobs)this.drawBlob(s,e,n);this.rafId=requestAnimationFrame(this.animate)};drawBlob(t,e,n){const s=S(this.t+t.xOffset,t.yOffset)*.5+.5,o=S(t.xOffset,this.t+t.yOffset)*.5+.5,a=S(this.t+t.sOffset,t.sOffset)*.5+.5,r=s*e,h=o*n,u=(.25+a*.25)*e,l=(.25+a*.2)*n;this.ctx.beginPath(),this.ctx.ellipse(r,h,u,l,this.t*.5,0,Math.PI*2),this.ctx.fillStyle=t.color,this.ctx.fill()}drawDegradedBorder(){const{width:t,height:e}=this.rect;this.ctx.clearRect(0,0,t,e),this.ctx.strokeStyle="rgba(26,86,219,0.5)",this.ctx.lineWidth=2,this.ctx.setLineDash([6,3]),this.ctx.strokeRect(2,2,t-4,e-4)}}const ut=new ht,pt=new Map;let Y=null;function U(){return window.location.protocol==="file:"}async function mt(){try{U()&&console.warn("[LensAI] Running on local file - some features may be limited"),c.mount(bt),await P.mount(i=>{i==="inactive"?(A.unmount(),c.closeAll()):A.mount(gt,ft)}),chrome.runtime.onMessage.addListener(wt)}catch(i){console.error("[LensAI] Failed to boot extension:",i)}}async function gt(i){try{const t=await tt(i,"low"),e=Y??void 0,n={type:"LASSO_COMPLETE",boundingRect:i,pageUrl:window.location.href,cropId:t.cropId,cropBase64:t.base64,mimeType:t.mimeType,parentConversationId:e};let s;try{s=await chrome.runtime.sendMessage(n)}catch(o){console.error("[LensAI] Failed to send LASSO_COMPLETE message to service worker:",o);const a=(o instanceof Error?o.message:String(o))??"",r=a.toLowerCase();if(r.includes("context invalidated")||r.includes("extension context invalidated")){c.showGlobalError("Extension context was invalidated (extension reloaded or page context reset). Reload the tab (and the extension if needed) and try again.");return}if(r.includes("receiving end does not exist")||r.includes("could not establish connection")){c.showGlobalError("LensAI background connection is not available (page may need a refresh after extension reload). Refresh this tab and try again.");return}if(U()){c.showGlobalError("Extensions have limited support on local files (file:// protocol). Please open the PDF from a web server or use a regular web page instead.");return}c.showGlobalError(`Service worker communication failed: ${a}`);return}if(!s||typeof s!="object")throw new Error("Invalid response from service worker");if("error"in s&&s.error){c.showGlobalError(s.error);return}if(!s.conversationId)throw new Error("Service worker did not return conversation id");c.open(s.conversationId,i),pt.set(s.conversationId,i),Y=s.conversationId,ut.show(s.conversationId,i)}catch(t){console.error("[LensAI] handleLassoComplete error:",t);const e=t instanceof Error?t.message:String(t);c.showGlobalError(e)}}function ft(){P.setState("inactive"),A.unmount()}async function bt(i,t){await chrome.runtime.sendMessage({type:"CHAT_MESSAGE",conversationId:i,content:t,cropId:""})}function wt(i){switch(i.type){case"STREAM_CHUNK":c.appendChunk(i.conversationId,i.chunk);break;case"STREAM_END":c.finalise(i.conversationId);break;case"STREAM_ERROR":c.showError(i.conversationId,i.error);break;case"NOTE_CREATED":{c.showGlobalError("Note saved");break}}}mt().catch(i=>console.error("[LensAI] Boot error:",i));
//# sourceMappingURL=index.ts-6qSkWYvc.js.map
