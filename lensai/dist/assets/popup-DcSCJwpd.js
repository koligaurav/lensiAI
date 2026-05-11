import{L as d,S as g}from"./storage-fZtnoZ4T.js";(function(){const o=document.createElement("link").relList;if(o&&o.supports&&o.supports("modulepreload"))return;for(const e of document.querySelectorAll('link[rel="modulepreload"]'))r(e);new MutationObserver(e=>{for(const t of e)if(t.type==="childList")for(const a of t.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&r(a)}).observe(document,{childList:!0,subtree:!0});function n(e){const t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),e.crossOrigin==="use-credentials"?t.credentials="include":e.crossOrigin==="anonymous"?t.credentials="omit":t.credentials="same-origin",t}function r(e){if(e.ep)return;e.ep=!0;const t=n(e);fetch(e.href,t)}})();const c=[{id:"claude",name:"Claude (Anthropic)",models:["claude-sonnet-4-5-20251101","claude-opus-4-5-20251101"]},{id:"openai",name:"ChatGPT (OpenAI)",models:["gpt-4o","gpt-4-turbo"]},{id:"gemini",name:"Gemini (Google)",models:["gemini-1.5-pro","gemini-2.0-flash"]},{id:"grok",name:"Grok (xAI)",models:["grok-2","grok-vision-beta"]},{id:"mock",name:"Mock (no API key)",models:["mock"]},{id:"ollama",name:"Local (Ollama)",models:["llama3.1","qwen2.5","llava"]},{id:"huggingface",name:"Hugging Face (Vision)",models:["dandelin/vilt-b32-finetuned-vqa","Salesforce/blip-vqa-base","Salesforce/blip2-opt-2.7b"]}],b=`
  :root {
    --blue: #1A56DB;
    --blue-light: #EFF6FF;
    --gray: #6B7280;
    --gray-light: #F9FAFB;
    --border: #E5E7EB;
    --dark: #111827;
  }

  .popup-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
  }

  .popup-logo {
    font-size: 18px;
    font-weight: 700;
    color: var(--blue);
    letter-spacing: -0.5px;
  }

  .popup-tabs {
    display: flex;
    border-bottom: 1px solid var(--border);
  }

  .tab-btn {
    flex: 1;
    padding: 10px;
    border: none;
    background: none;
    font-size: 13px;
    font-weight: 500;
    color: var(--gray);
    cursor: pointer;
    border-bottom: 2px solid transparent;
    transition: color 0.15s, border-color 0.15s;
  }
  .tab-btn.active {
    color: var(--blue);
    border-bottom-color: var(--blue);
  }

  .tab-content { padding: 16px; }

  /* Model Selector */
  .provider-card {
    border: 1.5px solid var(--border);
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 10px;
    cursor: pointer;
    transition: border-color 0.15s, background 0.15s;
  }
  .provider-card:hover    { border-color: var(--blue); background: var(--blue-light); }
  .provider-card.selected { border-color: var(--blue); background: var(--blue-light); }

  .provider-name {
    font-size: 13px;
    font-weight: 600;
    color: var(--dark);
    margin-bottom: 8px;
  }

  .field-label {
    font-size: 11px;
    color: var(--gray);
    margin-bottom: 4px;
    display: block;
  }

  .field-select, .field-input {
    width: 100%;
    padding: 6px 8px;
    border: 1px solid var(--border);
    border-radius: 6px;
    font-size: 12px;
    color: var(--dark);
    background: #fff;
    margin-bottom: 6px;
    outline: none;
  }
  .field-select:focus, .field-input:focus { border-color: var(--blue); }
  .field-input[type="password"] { letter-spacing: 2px; }

  .save-btn {
    width: 100%;
    padding: 10px;
    background: var(--blue);
    color: #fff;
    border: none;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    margin-top: 4px;
    transition: background 0.15s;
  }
  .save-btn:hover    { background: #1E40AF; }
  .save-btn:disabled { background: var(--border); cursor: not-allowed; }

  .save-status {
    font-size: 12px;
    color: #15803D;
    text-align: center;
    margin-top: 6px;
    min-height: 18px;
  }

  /* Notes */
  .notes-empty {
    text-align: center;
    padding: 40px 20px;
    color: var(--gray);
    font-size: 13px;
  }

  .note-card {
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 10px 12px;
    margin-bottom: 8px;
  }

  .note-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--dark);
    margin-bottom: 4px;
  }

  .note-finding {
    font-size: 12px;
    color: #374151;
    padding: 2px 0;
    display: flex;
    gap: 6px;
  }
  .note-finding::before { content: "•"; color: var(--blue); flex-shrink: 0; }

  .note-meta {
    font-size: 11px;
    color: var(--gray);
    margin-top: 6px;
  }

  .notes-url {
    font-size: 11px;
    color: var(--gray);
    padding: 8px 16px;
    border-bottom: 1px solid var(--border);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;class f{activeTab="settings";selectedProvider="claude";config=null;notes=[];async init(){this.injectStyles(),this.config=await d.getProviderConfig(),this.config&&(this.selectedProvider=this.config.provider,this.activeTab="notes");const[o]=await chrome.tabs.query({active:!0,currentWindow:!0});o?.url&&(this.notes=await g.getNotes(o.url)),this.render(o?.url??"")}injectStyles(){const o=document.createElement("style");o.textContent=b,document.head.appendChild(o)}render(o){const n=document.getElementById("app");n.innerHTML="";const r=document.createElement("div");if(r.className="popup-header",r.innerHTML=`
      <span class="popup-logo">LensAI</span>
      <span style="font-size:11px;color:#9CA3AF">v0.1.0</span>
    `,n.appendChild(r),o){const a=document.createElement("div");a.className="notes-url",a.textContent=o,n.appendChild(a)}const e=document.createElement("div");e.className="popup-tabs",e.innerHTML=`
      <button class="tab-btn ${this.activeTab==="settings"?"active":""}"
              data-tab="settings">Settings</button>
      <button class="tab-btn ${this.activeTab==="notes"?"active":""}"
              data-tab="notes">Notes (${this.notes.length})</button>
    `,e.querySelectorAll(".tab-btn").forEach(a=>{a.addEventListener("click",()=>{this.activeTab=a.dataset.tab,this.render(o)})}),n.appendChild(e);const t=document.createElement("div");t.className="tab-content",this.activeTab==="settings"?t.appendChild(this.renderSettings()):t.appendChild(this.renderNotes()),n.appendChild(t)}renderSettings(){const o=document.createElement("div");c.forEach(e=>{const t=document.createElement("div");t.className=`provider-card ${this.selectedProvider===e.id?"selected":""}`;const a=this.config?.provider===e.id?this.config.model:e.models[0],s=this.config?.provider===e.id?this.config.apiKey:"";t.innerHTML=`
        <div class="provider-name">${e.name}</div>
        <label class="field-label">Model</label>
        <select class="field-select" data-field="model">
          ${e.models.map(i=>`<option value="${i}" ${i===a?"selected":""}>${i}</option>`).join("")}
        </select>
        <label class="field-label">${e.id==="ollama"?"API Key (not needed)":"API Key"}</label>
        <input class="field-input"
               type="password"
               placeholder="${e.id==="ollama"?"Not required for local Ollama":"Paste your API key…"}"
               data-field="key"
               value="${s}" />
      `,t.addEventListener("click",()=>{this.selectedProvider=e.id,document.querySelectorAll(".provider-card").forEach(i=>i.classList.remove("selected")),t.classList.add("selected")}),o.appendChild(t)});const n=document.createElement("button");n.className="save-btn",n.textContent="Save & activate";const r=document.createElement("div");return r.className="save-status",n.addEventListener("click",async()=>{const e=document.querySelectorAll(".provider-card");let t=null;if(c.forEach((l,m)=>{l.id===this.selectedProvider&&(t=e[m])}),!t)return;const a=t.querySelector('[data-field="model"]').value,s=t.querySelector('[data-field="key"]').value.trim();if(this.selectedProvider!=="mock"&&this.selectedProvider!=="ollama"&&!s){r.textContent="Please enter an API key",r.style.color="#DC2626";return}if(this.selectedProvider==="grok"&&!s.startsWith("xai-")){r.textContent='xAI keys should start with "xai-". Please create/copy your key from the xAI console.',r.style.color="#DC2626";return}if(this.selectedProvider==="huggingface"&&!s.startsWith("hf_")){r.textContent='Hugging Face access tokens usually start with "hf_". Create one in Hugging Face settings → Access Tokens.',r.style.color="#DC2626";return}n.disabled=!0,n.textContent="Saving…";const i={provider:this.selectedProvider,model:a,apiKey:this.selectedProvider==="mock"||this.selectedProvider==="ollama"?"":s};await d.setProviderConfig(i),this.config=i;const u=await chrome.tabs.query({});for(const l of u)l.id&&chrome.tabs.sendMessage(l.id,{type:"PROVIDER_UPDATED",config:i}).catch(()=>{});n.disabled=!1,n.textContent="Save & activate",r.textContent="Saved!",r.style.color="#15803D",setTimeout(()=>{r.textContent=""},2e3)}),o.appendChild(n),o.appendChild(r),o}renderNotes(){const o=document.createElement("div");return this.notes.length===0?(o.innerHTML=`
        <div class="notes-empty">
          No notes yet for this page.<br/>
          Use LensAI to explore regions and notes will appear here.
        </div>
      `,o):(this.notes.slice().reverse().forEach(n=>{const r=document.createElement("div");r.className="note-card",r.innerHTML=`
        <div class="note-title">${this.escapeHtml(n.title)}</div>
        ${n.findings.map(e=>`
          <div class="note-finding">${this.escapeHtml(e)}</div>
        `).join("")}
        <div class="note-meta">${new Date(n.createdAt).toLocaleTimeString()}</div>
      `,o.appendChild(r)}),o)}escapeHtml(o){return o.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}}const v=new f;v.init().catch(console.error);
//# sourceMappingURL=popup-DcSCJwpd.js.map
