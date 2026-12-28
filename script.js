
document.addEventListener("DOMContentLoaded", function () {
    "use strict";

    /* =========================================
       1. HELPER FUNCTIONS
    ========================================= */

    const $ = (selector) => document.querySelector(selector);

    /* Shared opt-in microphone conversation. Audio is analyzed locally and never stored. */
    const SANA_MALE_AVATAR = "assets/sana-male.webp";
    const SANA_FEMALE_AVATAR = "assets/sana-female.webp";
    function sanaSetAvatar(presentation) {
        document.querySelectorAll("[data-sana-avatar]").forEach(img => {
            img.classList.toggle("is-selected", img.dataset.sanaAvatar === presentation);
        });
        document.querySelectorAll("[data-sana-avatar-label]").forEach(el => {
            el.textContent = presentation === "male" ? "صدای بم‌تر؛ آواتار آقا برجسته شد" :
                presentation === "female" ? "صدای زیرتر؛ آواتار خانم برجسته شد" : "هر دو آواتار نمایش داده می‌شوند";
        });
    }
    async function sanaEstimateVoicePresentation(stream) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return "unknown";
        let ctx;
        try {
            ctx = new AudioCtx();
            const source = ctx.createMediaStreamSource(stream), analyser = ctx.createAnalyser();
            analyser.fftSize = 2048; source.connect(analyser);
            const data = new Float32Array(analyser.fftSize), pitches = [], started = performance.now();
            while (performance.now() - started < 1250) {
                analyser.getFloatTimeDomainData(data);
                let rms = 0;
                for (let i = 0; i < data.length; i++) rms += data[i] * data[i];
                if (Math.sqrt(rms / data.length) > 0.012) {
                    let bestLag = -1, bestCorr = 0;
                    for (let lag = Math.floor(ctx.sampleRate / 270); lag <= Math.min(Math.floor(ctx.sampleRate / 75), data.length - 1); lag++) {
                        let corr = 0;
                        for (let i = 0; i < data.length - lag; i += 2) corr += data[i] * data[i + lag];
                        if (corr > bestCorr) { bestCorr = corr; bestLag = lag; }
                    }
                    if (bestLag > 0) { const hz = ctx.sampleRate / bestLag; if (hz >= 75 && hz <= 270) pitches.push(hz); }
                }
                await new Promise(resolve => setTimeout(resolve, 80));
            }
            if (pitches.length < 3) return "unknown";
            pitches.sort((a,b)=>a-b);
            const median = pitches[Math.floor(pitches.length / 2)];
            return median < 145 ? "male" : median > 185 ? "female" : "unknown";
        } catch (error) { console.warn("Sana pitch estimate:", error); return "unknown"; }
        finally { if (ctx) try { await ctx.close(); } catch (_) {} }
    }
    async function sanaStartVoiceInput(button, onTranscript, onStatus) {
        const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!Recognition) { onStatus("تشخیص گفتار در این مرورگر پشتیبانی نمی‌شود؛ Chrome یا Edge را امتحان کن."); return; }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { onStatus("برای استفاده از میکروفون، سایت باید با HTTPS باز شود."); return; }
        button.disabled = true;
        let stream;
        try {
            onStatus("درخواست اجازه میکروفون…");
            stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
            const estimatePromise = sanaEstimateVoicePresentation(stream), recognition = new Recognition();
            recognition.lang = "fa-IR"; recognition.interimResults = true; recognition.continuous = false;
            let transcript = "";
            recognition.onresult = event => {
                transcript = Array.from(event.results).map(result => result[0].transcript).join(" ").trim();
                onStatus(transcript ? "در حال شنیدن: " + transcript : "در حال شنیدن…");
            };
            recognition.onerror = event => onStatus(event.error === "not-allowed" ? "اجازه میکروفون داده نشد." : "خطای تشخیص گفتار: " + event.error);
            recognition.onend = async () => {
                sanaSetAvatar(await estimatePromise);
                stream.getTracks().forEach(track => track.stop());
                button.disabled = false;
                if (transcript) onTranscript(transcript); else onStatus("گفتاری دریافت نشد؛ دوباره تلاش کن.");
            };
            onStatus("دارم گوش می‌دهم؛ صحبت کن…"); recognition.start();
        } catch (error) {
            if (stream) stream.getTracks().forEach(track => track.stop());
            button.disabled = false;
            onStatus(error.name === "NotAllowedError" ? "اجازه دسترسی به میکروفون داده نشد." : "میکروفون در دسترس نیست: " + (error.message || error));
        }
    }

    // =========================================
    // PRIVACY-FIRST, OPT-IN USAGE ANALYTICS
    // =========================================
    const SANA_ANALYTICS_URL = "https://qtuhpiybzgaepdndjlvf.supabase.co";
    const SANA_ANALYTICS_KEY = "sb_publishable_7ZXhYgrrVKNNh5VuOnF-zw_6rBYAwkj";
    const SANA_ANALYTICS_CONSENT = "sanademo-usage-consent-v1";
    const SANA_ANALYTICS_DEVICE = "sanademo-usage-device-v1";

    function sanaPageKey() {
        const path = location.pathname.toLowerCase();
        if (path.endsWith("features.html")) return "features";
        if (path.endsWith("about.html")) return "about";
        if (path.endsWith("contact.html")) return "contact";
        if (path.endsWith("device.html")) return "device";
        if (path.endsWith("/") || path.endsWith("index.html")) return "home";
        return "other";
    }
    function sanaDeviceType() {
        if (/iPad|Tablet/i.test(navigator.userAgent)) return "tablet";
        if (/Mobi|Android/i.test(navigator.userAgent)) return "mobile";
        if (/Windows|Macintosh|Linux/i.test(navigator.userAgent)) return "desktop";
        return "unknown";
    }
    function sanaOSName() {
        const ua=navigator.userAgent;
        if (/Android/i.test(ua)) return "Android";
        if (/iPhone|iPad|iPod/i.test(ua)) return "iOS";
        if (/Windows/i.test(ua)) return "Windows";
        if (/Mac OS|Macintosh/i.test(ua)) return "macOS";
        if (/Linux/i.test(ua)) return "Linux";
        return "Unknown";
    }
    function sanaBrowserName() {
        const ua=navigator.userAgent;
        if (/Edg\//.test(ua)) return "Edge";
        if (/Firefox\//.test(ua)) return "Firefox";
        if (/Chrome\//.test(ua)) return "Chrome";
        if (/Safari\//.test(ua)) return "Safari";
        return "Other";
    }
    function sanaDeviceId() {
        let id=localStorage.getItem(SANA_ANALYTICS_DEVICE);
        if (!id) {
            id=(crypto.randomUUID ? crypto.randomUUID() : "sd-"+Date.now()+"-"+Math.random().toString(36).slice(2));
            localStorage.setItem(SANA_ANALYTICS_DEVICE,id);
        }
        return id;
    }
    // URL fragments may carry private application state. Only report known page sections.
    const usageSections=new Set(["dashboard","sana-conversation","sana-network-panel","system-status","weather-card","cms-about-section","home-cms-extra"]);
    let usageBlocked=false;
    async function sanaSendUsageEvent(sectionKey) {
        if(usageBlocked)return;
        try {
            if (localStorage.getItem(SANA_ANALYTICS_CONSENT)!=="yes") return;
            const payload={
                device_id:sanaDeviceId(),
                page_key:sanaPageKey(),
                section_key:usageSections.has(sectionKey)&&document.getElementById(sectionKey)?sectionKey:"page",
                device_type:sanaDeviceType(),
                os_name:sanaOSName(),
                browser_name:sanaBrowserName()
            };
            await fetch(SANA_ANALYTICS_URL+"/rest/v1/site_usage_events",{
                method:"POST",
                headers:{
                    apikey:SANA_ANALYTICS_KEY,
                    Authorization:"Bearer "+SANA_ANALYTICS_KEY,
                    "Content-Type":"application/json",
                    Prefer:"return=minimal"
                },
                body:JSON.stringify(payload),
                keepalive:true
            });
        } catch(error) {
            if(error?.name==="SecurityError"||error?.name==="QuotaExceededError")usageBlocked=true;
            else console.warn("SanaDemo usage event was not sent.");
        }
    }
    function sanaShowAnalyticsConsent() {
        if (localStorage.getItem(SANA_ANALYTICS_CONSENT)) return;
        const banner=document.createElement("aside");
        banner.id="sana-analytics-consent";
        banner.setAttribute("role","dialog");
        banner.setAttribute("aria-label","رضایت تحلیل استفاده از سایت");
        // Both choices must sit above the floating specialist (99990) and below the emergency dialog.
        banner.style.cssText="position:fixed;z-index:99991;max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;bottom:16px;right:16px;left:16px;max-width:680px;margin:auto;padding:18px;border:1px solid rgba(32,217,237,.45);border-radius:16px;background:#10152e;color:#f4f7ff;box-shadow:0 12px 40px rgba(0,0,0,.4);font:14px/1.9 Tahoma,Arial,sans-serif";
        const text=document.createElement("p");
        const consentConfig=sanaCmsGet("home_consent");
        text.textContent=consentConfig?.text || "برای بهبود SanaDemo، می‌توانی اجازه بدهی نوع دستگاه، مرورگر و صفحاتی که در همین سایت بازدید می‌کنی به‌صورت مستعار ثبت شوند. IP، نام و اطلاعات شخصی جمع‌آوری نمی‌شود. این انتخاب اختیاری است.";
        const actions=document.createElement("div");
        actions.style.cssText="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px";
        const accept=document.createElement("button");
        accept.type="button"; accept.textContent=consentConfig?.button_text || "موافقم";
        accept.style.cssText="padding:9px 18px;border:0;border-radius:9px;background:#20d9ed;color:#08101e;font-weight:700;cursor:pointer";
        const decline=document.createElement("button");
        decline.type="button"; decline.textContent=consentConfig?.label || "موافق نیستم";
        decline.style.cssText="padding:9px 18px;border:1px solid #71809e;border-radius:9px;background:transparent;color:#f4f7ff;cursor:pointer";
        function decide(choice){
            try{localStorage.setItem(SANA_ANALYTICS_CONSENT,choice);}
            catch{usageBlocked=true;}
            banner.remove();
            if(choice==="yes"&&!usageBlocked)sanaSendUsageEvent(location.hash.slice(1)||"page");
        }
        accept.addEventListener("click",()=>decide("yes"));
        decline.addEventListener("click",()=>decide("no"));
        actions.append(accept,decline); banner.append(text,actions);
        document.body.appendChild(banner);
    }
    function sanaInitUsageAnalytics() {
        try {
            if (localStorage.getItem(SANA_ANALYTICS_CONSENT)==="yes") {
                sanaSendUsageEvent(location.hash.slice(1)||"page");
            } else if (!localStorage.getItem(SANA_ANALYTICS_CONSENT)) {
                sanaShowAnalyticsConsent();
            }
            document.addEventListener("click",event=>{
                const link=event.target.closest("a[href]");
                if (!link) return;
                if(event.defaultPrevented||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||
                    link.target==="_blank"||link.hasAttribute("download"))return;
                // A changed fragment is counted by hashchange. A repeat has no hashchange.
                let url;
                try{url=new URL(link.getAttribute("href"),document.baseURI);}catch{return;}
                if(url.hash&&url.href===location.href)sanaSendUsageEvent(url.hash.slice(1));
            },{passive:true});
            window.addEventListener("hashchange",()=>sanaSendUsageEvent(location.hash.slice(1)||"page"));
        } catch(error) {
            console.warn("SanaDemo analytics initialization skipped:",error);
        }
    }

    // =========================================
    // ADMIN-PUBLISHED PAGE COMPONENTS
    // =========================================
    const SANA_CMS_URL = "https://qtuhpiybzgaepdndjlvf.supabase.co";
    const SANA_CMS_KEY = "sb_publishable_7ZXhYgrrVKNNh5VuOnF-zw_6rBYAwkj";
    const sanaCmsPage = (function(){
        const path=location.pathname.toLowerCase();
        if(path.endsWith("features.html"))return "features";
        if(path.endsWith("about.html"))return "about";
        if(path.endsWith("contact.html"))return "contact";
        if(path.endsWith("device.html"))return "device";
        return "index";
    })();
    let sanaCmsSections = {};
    function sanaCmsGet(key){
        return sanaCmsSections[key] || null;
    }
    function sanaCmsText(node,value){
        if(node && typeof value==="string" && value.trim()) node.textContent=value;
    }
    function sanaApplyCmsComponents(){
        const get=sanaCmsGet;
        document.querySelectorAll("[data-sana-cms]").forEach(node=>{
            const data=get(node.dataset.sanaCms);
            if(!data)return;
            const target=node.matches("article,section,.info-box,.weather-card")?node:node;
            if(data.is_visible===false)target.hidden=true;
            else if(data.is_visible===true)target.hidden=false;
            if(data.title){const heading=target.querySelector("h1,h2,h3,.weather-label,strong");if(heading)sanaCmsText(heading,data.title);}
            if(data.text){const paragraph=target.querySelector("p,.weather-status");if(paragraph)sanaCmsText(paragraph,data.text);}
            if(data.icon){const icon=target.querySelector(".card-icon");if(icon)sanaCmsText(icon,data.icon);}
            const link=target.querySelector("a.btn,button.weather-action");
            if(link){if(data.button_text)sanaCmsText(link,data.button_text);if(data.button_url)link.setAttribute("href",data.button_url);}
            if(data.image_url){let image=target.querySelector("img[data-sana-cms-image]");if(!image){image=document.createElement("img");image.dataset.sanaCmsImage="true";image.loading="lazy";image.alt=data.title||"تصویر بخش";target.prepend(image);}image.src=data.image_url;image.hidden=false;}
        });
        if(sanaCmsPage==="index"){
            const navKeys=["home_nav_home","home_nav_features","home_nav_about","home_nav_contact"];
            document.querySelectorAll("#main-navigation a").forEach((node,index)=>{
                const data=get(navKeys[index]);if(!data)return;
                sanaCmsText(node,data.label||data.title);
                if(data.button_url)node.setAttribute("href",data.button_url);
                if(data.is_visible===false)node.hidden=true;
            });
            const all=get("home_all_tools"),allLink=document.querySelector(".sd-home-all-tools");
            if(all&&allLink){
                const label=all.button_text||all.label;
                if(label){allLink.textContent=label+" ";const arrow=document.createElement("span");arrow.textContent="←";allLink.appendChild(arrow);}
                if(all.button_url)allLink.setAttribute("href",all.button_url);
                if(all.is_visible===false)allLink.hidden=true;
            }
            const iconKeys=["home_icon_device","home_icon_speed","home_icon_music","home_icon_sports","home_icon_security","home_icon_network","home_icon_status","home_icon_weather"];
            const icons=document.querySelectorAll(".sd-home-icon-dock .sd-home-icon-link");
            icons.forEach((node,index)=>{
                const data=get(node.dataset.sanaCms || iconKeys[index]);if(!data)return;
                const label=data.label||data.title;
                if(label){node.setAttribute("aria-label",label);node.setAttribute("title",label);node.dataset.label=label;}
                if(data.button_url && node.tagName==="A")node.setAttribute("href",data.button_url);
                if(data.icon){const icon=node.querySelector(".sd-3d-icon");if(icon){let badge=icon.querySelector(".sd-cms-icon-label");if(!badge){badge=document.createElement("span");badge.className="sd-cms-icon-label";icon.appendChild(badge);}badge.textContent=data.icon;}}
                if(data.is_visible===false)node.hidden=true;
            });
            const clock=get("home_icon_clock"),clockNode=document.querySelector(".sd-home-clock-icon");
            if(clockNode){if(clock?.label){clockNode.setAttribute("aria-label",clock.label);clockNode.title=clock.label;}if(clock?.is_visible===false)clockNode.hidden=true;}
            const dock=document.querySelector(".sd-home-icon-dock");
            const iconOrder=["home_icon_device","home_icon_speed","home_icon_music","home_icon_sports","home_icon_security","home_icon_network","home_icon_status","home_icon_weather","home_icon_clock"];
            if(dock)iconOrder.forEach(key=>{const data=get(key);const node=dock.querySelector('[data-sana-cms="'+key+'"]');if(data&&node&&Number.isFinite(Number(data.sort_order)))node.style.order=String(data.sort_order);});
            const consent=get("home_consent");
            if(consent){const accept=document.getElementById("sd-access-accept"),decline=document.getElementById("sd-access-decline");if(accept&&consent.button_text)accept.textContent=consent.button_text;if(decline&&consent.label)decline.textContent=consent.label;}
            const sana=get("home_sana_ai"),sanaTitle=document.querySelector("#sd-sana-panel .sd-sana-panel-head strong");
            if(sana){sanaCmsText(sanaTitle,sana.title);const sub=document.querySelector("#sd-sana-panel .sd-sana-panel-head small");sanaCmsText(sub,sana.text);const root=document.getElementById("sd-sana-assistant");if(root&&sana.is_visible===false)root.hidden=true;}
            const security=get("home_security_lab"),securityTitle=document.getElementById("sd-threat-title"),securityText=document.getElementById("sd-threat-description");
            const securityModal=document.getElementById("sd-threat-modal");
            if(securityModal&&security?.is_visible===false)securityModal.hidden=true;
            if(security){sanaCmsText(securityTitle,security.title);sanaCmsText(securityText,security.text);const trigger=document.getElementById("sd-threat-open");if(trigger&&security.is_visible===false)trigger.hidden=true;}
            const speed=get("home_speed_test"),speedCard=document.querySelector(".sd-speedtest-section");
            if(speed&&speedCard){sanaCmsText(speedCard.querySelector("h2"),speed.title);sanaCmsText(speedCard.querySelector(".sd-speedtest-head p"),speed.text);if(speed.is_visible===false)speedCard.hidden=true;}
            const clockLatest=get("home_icon_clock"),clockNodeLatest=document.querySelector(".sd-home-clock-icon");
            if(clockNodeLatest&&clockLatest){if(clockLatest.label){clockNodeLatest.setAttribute("aria-label",clockLatest.label);clockNodeLatest.title=clockLatest.label;}if(clockLatest.is_visible===false)clockNodeLatest.hidden=true;else if(clockLatest.is_visible===true)clockNodeLatest.hidden=false;}
            const ai=get("home_ai_assistant"),aiNode=document.querySelector("#sd-sana-assistant");
            if(aiNode&&ai){if(ai.title)sanaCmsText(aiNode.querySelector("#sd-sana-title"),ai.title);if(ai.is_visible===false)aiNode.hidden=true;else if(ai.is_visible===true)aiNode.hidden=false;}
            const guide=get("home_voice_guide"),guideNode=document.querySelector(".sd-voice-guide");
            if(guide&&guideNode){
                sanaCmsText(guideNode.querySelector(".sd-voice-guide-head strong"),guide.title);
                sanaCmsText(guideNode.querySelector(".sd-voice-guide-current"),guide.text);
                sanaCmsText(guideNode.querySelector("#sd-voice-test"),guide.button_text);
                sanaCmsText(guideNode.querySelector("#sd-voice-check"),guide.label);
                const voiceSelect=guideNode.querySelector("#sd-voice-select");
                if(voiceSelect){
                    const female=voiceSelect.querySelector('option[value="female"]');
                    const male=voiceSelect.querySelector('option[value="male"]');
                    sanaCmsText(female,guide.female_voice_label);
                    sanaCmsText(male,guide.male_voice_label);
                }
                if(guide.is_visible===false)guideNode.hidden=true;
            }
        } else if(sanaCmsPage==="features"){
            const intro=get("features_intro"),heading=document.querySelector(".feature-page-heading");
            if(intro&&heading){sanaCmsText(heading.querySelector("h1"),intro.title);sanaCmsText(heading.querySelector("p"),intro.text);if(intro.is_visible===false)heading.hidden=true;}
            const weather=get("features_weather"),card=document.getElementById("weather-card");
            if(weather&&card){sanaCmsText(card.querySelector(".weather-label"),weather.title);sanaCmsText(card.querySelector(".weather-status"),weather.text);sanaCmsText(card.querySelector("#weather-open"),weather.button_text);if(weather.is_visible===false)card.hidden=true;}
        } else if(sanaCmsPage==="about"){
            const intro=get("about_intro"),header=document.querySelector(".page-header");
            if(intro&&header){sanaCmsText(header.querySelector("h1"),intro.title);sanaCmsText(header.querySelector("p"),intro.text);if(intro.is_visible===false)header.hidden=true;}
            [["about_goal",0],["about_technology",1],["about_privacy",2]].forEach(([key,index])=>{
                const data=get(key),card=document.querySelectorAll("main > .section.container .grid .card")[index];
                if(!data||!card)return;sanaCmsText(card.querySelector("h3"),data.title);sanaCmsText(card.querySelector("p"),data.text);sanaCmsText(card.querySelector(".card-icon"),data.icon);if(data.is_visible===false)card.hidden=true;
            });
            const notice=get("about_notice"),box=document.querySelectorAll("main > .section.container .info-box")[0];
            if(notice&&box){sanaCmsText(box.querySelector("h2"),notice.title);sanaCmsText(box.querySelector("p"),notice.text);sanaCmsText(box.querySelector("a"),notice.button_text);if(notice.button_url)box.querySelector("a")?.setAttribute("href",notice.button_url);if(notice.is_visible===false)box.closest("section").hidden=true;}
        } else if(sanaCmsPage==="contact"){
            const intro=get("contact_intro"),header=document.querySelector(".page-header");
            if(intro&&header){sanaCmsText(header.querySelector("h1"),intro.title);sanaCmsText(header.querySelector("p"),intro.text);if(intro.is_visible===false)header.hidden=true;}
            [["contact_github",0],["contact_collaboration",1]].forEach(([key,index])=>{
                const data=get(key),card=document.querySelectorAll("main > .section.container .grid .card")[index];
                if(!data||!card)return;sanaCmsText(card.querySelector("h3"),data.title);sanaCmsText(card.querySelector("p"),data.text);sanaCmsText(card.querySelector(".card-icon"),data.icon);
                const link=card.querySelector("a.btn");if(link){sanaCmsText(link,data.button_text);if(data.button_url)link.setAttribute("href",data.button_url);}
                if(data.is_visible===false)card.hidden=true;
            });
            const notice=get("contact_notice"),box=document.querySelectorAll("main > .section.container .info-box")[0];
            if(notice&&box){sanaCmsText(box.querySelector("h2"),notice.title);sanaCmsText(box.querySelector("p"),notice.text);sanaCmsText(box.querySelector("a"),notice.button_text);if(notice.button_url)box.querySelector("a")?.setAttribute("href",notice.button_url);if(notice.is_visible===false)box.closest("section").hidden=true;}
        }
    }
    function sanaRenderCustomComponents(){
        document.querySelectorAll(".sd-cms-custom-section,.sd-cms-custom-icon").forEach(node=>node.remove());
        const rows=Object.entries(sanaCmsSections).filter(([key,data])=>key.startsWith("custom_")&&data&&data.is_visible!==false).sort((a,b)=>(Number(a[1].sort_order)||0)-(Number(b[1].sort_order)||0));
        if(!rows.length)return;
        const main=document.querySelector("main")||document.body;
        const section=document.createElement("section");section.className="section container sd-cms-custom-section";
        const grid=document.createElement("div");grid.className="grid";
        const safeUrl=value=>{if(!value)return "";try{const u=new URL(value,location.href);return ["http:","https:"].includes(u.protocol)?u.href:null;}catch(_){return null;}};
        rows.forEach(([key,data])=>{
            const type=data.component_type||"card";const url=safeUrl(data.button_url);
            if(type==="icon"){
                const node=document.createElement(url?"a":"div");node.className="sd-cms-custom-icon sd-home-icon-link";node.title=data.title||"";node.setAttribute("aria-label",data.title||"آیکون");if(url)node.href=url;
                const symbol=document.createElement("span");symbol.className="sd-3d-icon";symbol.textContent=data.icon||"✦";
                const label=document.createElement("span");label.className="sd-cms-custom-icon-label";label.textContent=data.title||"";node.append(symbol,label);
                const dock=document.querySelector(".sd-home-icon-dock");if(dock&&sanaCmsPage==="index")dock.appendChild(node);else{node.classList.add("sd-cms-custom-section");main.appendChild(node);}return;
            }
            const card=document.createElement("article");card.className=type==="section"?"info-box":"card";
            if(data.image_url){const imageUrl=safeUrl(data.image_url);if(imageUrl){const img=document.createElement("img");img.src=imageUrl;img.alt=data.title||"تصویر";img.loading="lazy";img.className="sd-cms-custom-image";card.appendChild(img);}}
            if(data.icon){const icon=document.createElement("div");icon.className="card-icon";icon.textContent=data.icon;card.appendChild(icon);}
            if(data.title){const title=document.createElement("h3");title.textContent=data.title;card.appendChild(title);}
            if(data.text){const paragraph=document.createElement("p");paragraph.textContent=data.text;card.appendChild(paragraph);}
            if(url&&data.button_text){const link=document.createElement("a");link.className="btn";link.href=url;link.textContent=data.button_text;card.appendChild(link);}
            if(type==="link"&&url&&!data.button_text){const link=document.createElement("a");link.className="btn";link.href=url;link.textContent=data.title||"مشاهده";card.appendChild(link);}
            grid.appendChild(card);
        });
        if(grid.children.length){section.appendChild(grid);main.appendChild(section);}
    }
    async function sanaLoadPublishedPageComponents(){
        try{
            const url=SANA_CMS_URL+"/rest/v1/page_sections?select=section_key,content,is_visible,sort_order&"+
                "page_slug=eq."+encodeURIComponent(sanaCmsPage)+"&is_published=eq.true&order=sort_order.asc";
            const response=await fetch(url,{headers:{apikey:SANA_CMS_KEY,Authorization:"Bearer "+SANA_CMS_KEY,Accept:"application/json"},cache:"no-store"});
            if(!response.ok)throw new Error("page components request failed ("+response.status+")");
            const rows=await response.json();
            sanaCmsSections={};
            (rows||[]).forEach(row=>{sanaCmsSections[row.section_key]={...(row.content||{}),is_visible:row.is_visible,sort_order:row.sort_order};});
            sanaApplyCmsComponents();
            sanaRenderCustomComponents();
            const consent=document.getElementById("sana-analytics-consent");
            if(consent){const cfg=sanaCmsGet("home_consent");if(cfg){sanaCmsText(consent.querySelector("p"),cfg.text);}}
        }catch(error){console.warn("SanaDemo page components could not be loaded:",error);}
    }
    const sanaCmsReady=sanaLoadPublishedPageComponents();
    sanaCmsReady.then(sanaInitUsageAnalytics);

    // =========================================
    // ADMIN-PUBLISHED SITE APPEARANCE
    // Public clients can read only the published row through Supabase RLS.
    // =========================================
    async function loadPublishedAppearance() {
        const SUPABASE_URL = "https://qtuhpiybzgaepdndjlvf.supabase.co";
        const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_7ZXhYgrrVKNNh5VuOnF-zw_6rBYAwkj";
        try {
            const response = await fetch(
                SUPABASE_URL + "/rest/v1/site_appearance_settings?select=settings&id=eq.global&is_published=eq.true&limit=1",
                {
                    headers: {
                        apikey: SUPABASE_PUBLISHABLE_KEY,
                        Authorization: "Bearer " + SUPABASE_PUBLISHABLE_KEY,
                        Accept: "application/json"
                    },
                    cache: "no-store"
                }
            );
            if (!response.ok) throw new Error("appearance settings request failed");
            const rows = await response.json();
            const settings = rows && rows[0] && rows[0].settings;
            if (!settings || typeof settings !== "object") return;

            const validColor = value => typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value);
            const root = document.documentElement;
            if (validColor(settings.background)) {
                root.style.setProperty("--bg", settings.background);
                root.style.setProperty("--bg-secondary", settings.background);
            }
            if (validColor(settings.primary)) {
                root.style.setProperty("--primary", settings.primary);
                root.style.setProperty("--secondary", "color-mix(in srgb, " + settings.primary + " 58%, #7655ff)");
            }
            if (validColor(settings.accent)) root.style.setProperty("--accent", settings.accent);

            const allowedFonts = ["Vazirmatn", "Tahoma", "Arial"];
            if (allowedFonts.includes(settings.font)) {
                root.style.setProperty("--admin-site-font", '"' + settings.font + '", Tahoma, Arial, sans-serif');
                const fontStyle = document.getElementById("sd-admin-font-style") || document.createElement("style");
                fontStyle.id = "sd-admin-font-style";
                fontStyle.textContent = "body, button, input, textarea, select { font-family: var(--admin-site-font) !important; }";
                document.head.appendChild(fontStyle);
            }

            const motionStyleId = "sd-admin-motion-style";
            let motionStyle = document.getElementById(motionStyleId);
            if (settings.animations === false) {
                if (!motionStyle) {
                    motionStyle = document.createElement("style");
                    motionStyle.id = motionStyleId;
                    motionStyle.textContent = "*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }";
                    document.head.appendChild(motionStyle);
                }
            } else if (motionStyle) {
                motionStyle.remove();
            }

            const backgroundStyleId = "sd-admin-background-style";
            let backgroundStyle = document.getElementById(backgroundStyleId);
            if (!backgroundStyle) {
                backgroundStyle = document.createElement("style");
                backgroundStyle.id = backgroundStyleId;
                backgroundStyle.textContent = "body:not([data-weather]) { background: radial-gradient(circle at 15% 15%, color-mix(in srgb, var(--primary) 18%, transparent), transparent 35%), radial-gradient(circle at 85% 80%, color-mix(in srgb, var(--accent) 13%, transparent), transparent 35%), linear-gradient(135deg, var(--bg), var(--bg-secondary)) !important; }";
                document.head.appendChild(backgroundStyle);
            }
        } catch (error) {
            console.warn("SanaDemo appearance settings could not be loaded:", error);
        }
    }
    loadPublishedAppearance();

    const SANA_SPEECH_ENDPOINT = "https://sana-admin-panel.pages.dev/api/speech";
    const SANA_AI_ENDPOINT = "https://sana-admin-panel.pages.dev/api/assistant";
    const SANA_VOICE_SESSION_KEY = "sanademo-voice-choice";
    let sanaSelectedVoice = "female";
    try {
        const savedVoice = sessionStorage.getItem(SANA_VOICE_SESSION_KEY);
        sanaSelectedVoice = savedVoice === "female" || savedVoice === "male"
            ? savedVoice
            : (Math.random() < 0.5 ? "female" : "male");
        sessionStorage.setItem(SANA_VOICE_SESSION_KEY, sanaSelectedVoice);
    } catch (_) {
        sanaSelectedVoice = Math.random() < 0.5 ? "female" : "male";
    }
    let sanaActiveAudio = null;
    const avatarSpeech = (active, voice=sanaSelectedVoice) => {
        window.dispatchEvent(new CustomEvent("sana-avatar-speech",{detail:{active,voice}}));
        const portrait = document.getElementById("sana-portrait");
        if (portrait) portrait.classList.toggle("sana-speaking", active);
    };
    const portraitStyle = document.createElement("style");
    portraitStyle.textContent = "#sana-portrait.sana-speaking{animation:sanaPortraitTalk 1.4s ease-in-out infinite;transform-origin:50% 70%;filter:drop-shadow(0 0 16px rgba(232,196,126,.45))}@keyframes sanaPortraitTalk{0%,100%{transform:scale(1)}50%{transform:scale(1.015) translateY(-2px)}}@media(prefers-reduced-motion:reduce){#sana-portrait.sana-speaking{animation:none}}";
    document.head.appendChild(portraitStyle);
    if(document.getElementById("sana-portrait")) sanaSelectedVoice="female";
    window.addEventListener("sana-avatar-voice", e=>{if(["male","female"].includes(e.detail)) sanaSelectedVoice=e.detail;});

    async function playSanaOnline(text) {
        if (sanaActiveAudio) {
            sanaActiveAudio.pause();
            sanaActiveAudio = null;
        }

        const response = await fetch(SANA_SPEECH_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voice: sanaSelectedVoice })
        });

        if (!response.ok) {
            let detail = "سرویس گفتار آنلاین در دسترس نیست";
            try {
                const data = await response.json();
                if (data && data.error) detail = data.error;
            } catch (_) {}
            throw new Error(detail);
        }

        const audioBlob = await response.blob();
        if (!audioBlob.size || !audioBlob.type.toLowerCase().includes("audio")) {
            throw new Error("پاسخ سرویس، فایل صوتی معتبر نیست");
        }

        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        window.sanaAnimateAudio?.(audio,text);
        sanaActiveAudio = audio;

        return new Promise((resolve, reject) => {
            const cleanup = () => {
                URL.revokeObjectURL(audioUrl);
                if (sanaActiveAudio === audio) sanaActiveAudio = null;
            };
            audio.onplaying = () => avatarSpeech(true);
            audio.onpause = () => avatarSpeech(false);
            audio.onended = () => { avatarSpeech(false); cleanup(); resolve(true); };
            audio.onerror = () => { avatarSpeech(false); cleanup(); reject(new Error("پخش فایل صوتی ناموفق بود")); };
            audio.play().catch(error => {
                cleanup();
                reject(error);
            });
        });
    }

    // Embedded browsers may expose the API while denying device voices.
    function sanaDeviceSpeech() {
        try {
            const synth = window.speechSynthesis;
            return typeof synth?.getVoices === "function" && typeof synth.speak === "function" &&
                typeof synth.cancel === "function" && typeof window.SpeechSynthesisUtterance === "function"
                ? synth : null;
        } catch { return null; }
    }
    function sanaDeviceVoices(synth) {
        try {
            const voices = synth?.getVoices();
            return Array.isArray(voices) ? voices : [];
        } catch { return []; }
    }

    const portrait = document.getElementById("sana-portrait");
    if (portrait && !document.getElementById("sana-read-text")) {
        const form = document.createElement("form");
        form.dir = "rtl";
        form.style.cssText = "width:min(100%,480px);display:grid;gap:10px;padding:14px;z-index:3;position:relative";
        form.innerHTML = '<label for="sana-read-text" style="color:#e8c47e">متن دلخواه برای خواندن توسط سانا</label><textarea id="sana-read-text" required maxlength="1000" rows="3" placeholder="متن فارسی خود را وارد کنید..." style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #806c48;border-radius:12px;background:#141720;color:#fff;font:inherit;resize:vertical"></textarea><button type="submit" class="sana-avatar-primary">🔊 پخش صدا</button><small role="status" style="color:#b8b2a7"></small>';
        portrait.insertAdjacentElement("afterend", form);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            const value = form.querySelector("textarea").value.trim();
            if (!value) return;
            const button = form.querySelector("button"), status = form.querySelector("small");
            button.disabled = true;
            sanaSelectedVoice = "female";
            status.textContent = "در حال آماده‌سازی صدا…";
            try {
                await playSanaOnline(value);
                status.textContent = "پخش تمام شد.";
            } catch (error) {
                try {
                    const synth = window.speechSynthesis;
                    const voice = synth?.getVoices().find(v => /^fa([-_]|$)/i.test(v.lang || ""));
                    if (!voice) throw error;
                    await new Promise((resolve,reject) => {
                        const u = new SpeechSynthesisUtterance(value);
                        u.lang = "fa-IR"; u.voice = voice;
                        window.sanaAnimateUtterance?.(u);
                        u.onstart = () => avatarSpeech(true);
                        u.onend = resolve; u.onerror = reject;
                        synth.cancel(); synth.speak(u);
                    });
                    status.textContent = "پخش صدای دستگاه تمام شد.";
                } catch (_) { status.textContent = "پخش صدا ناموفق بود؛ سرویس صوتی یا صدای فارسی دستگاه در دسترس نیست."; }
            } finally { avatarSpeech(false); button.disabled = false; }
        });
    }

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function getBrowserInfo() {
        const ua = navigator.userAgent;

        if (ua.includes("Edg/")) return "Microsoft Edge";
        if (ua.includes("Chrome/")) return "Google Chrome";
        if (ua.includes("Firefox/")) return "Mozilla Firefox";
        if (ua.includes("Safari/")) return "Safari";

        return "مرورگر ناشناخته";
    }

    function getDeviceInfo() {
        const ua = navigator.userAgent;

        if (/Android/i.test(ua)) return "Android";
        if (/iPhone|iPad|iPod/i.test(ua)) return "Apple iOS";
        if (/Windows/i.test(ua)) return "Windows";
        if (/Macintosh|Mac OS/i.test(ua)) return "macOS";
        if (/Linux/i.test(ua)) return "Linux";

        return "دستگاه ناشناخته";
    }

    /* =========================================
       2. LIVE CLOCK AND DATE
    ========================================= */

    function updateClock() {
        const now = new Date();

        setText(
            "live-clock",
            now.toLocaleTimeString("fa-IR")
        );

        setText(
            "live-date",
            now.toLocaleDateString("fa-IR", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric"
            })
        );
    }

    updateClock();
    setInterval(updateClock, 1000);

    /* =========================================
       3. DEVICE AND BROWSER INFORMATION
    ========================================= */

    const deviceInfo = getDeviceInfo();
    const browserInfo = getBrowserInfo();

    setText("dashboard-device", deviceInfo);
    setText("feature-live-device", deviceInfo);
    setText("browser-info", browserInfo);

    setText(
        "browser-language",
        navigator.language || "نامشخص"
    );

    setText(
        "feature-live-language",
        navigator.language || "نامشخص"
    );

    setText(
        "screen-resolution",
        `${screen.width} × ${screen.height}`
    );

    /* =========================================
       4. INTERNET CONNECTION
    ========================================= */

    function updateNetwork() {
        const online = navigator.onLine;
        const status = online ? "متصل" : "قطع";

        setText("network-status", status);
        setText("feature-live-network", status);
        setText("site-status", status);

        const connection =
            navigator.connection ||
            navigator.mozConnection ||
            navigator.webkitConnection;

        const connectionType = connection
            ? (
                connection.effectiveType ||
                connection.type ||
                "نامشخص"
            )
            : "پشتیبانی نمی‌شود";

        setText("connection-type", connectionType);
        setText("feature-live-connection", connectionType);
    }

    updateNetwork();

    window.addEventListener("online", updateNetwork);
    window.addEventListener("offline", updateNetwork);

    const browserConnection =
        navigator.connection ||
        navigator.mozConnection ||
        navigator.webkitConnection;

    if (
        browserConnection &&
        typeof browserConnection.addEventListener === "function"
    ) {
        browserConnection.addEventListener(
            "change",
            updateNetwork
        );
    }

    /* =========================================
       5. PAGE LOAD TIME
    ========================================= */

    window.addEventListener("load", function () {
        const loadTime = Math.round(performance.now());
        const result = loadTime + " ms";

        setText("page-load-time", result);
        setText("feature-live-load", result);
    });

    /* =========================================
       6. PUBLIC IP ADDRESS
    ========================================= */

    async function getPublicIP() {
        try {
            const response = await fetch(
                "https://api.ipify.org?format=json"
            );

            if (!response.ok) {
                throw new Error("IP request failed");
            }

            const data = await response.json();

            setText(
                "public-ip",
                data.ip || "در دسترس نیست"
            );

        } catch (error) {
            setText("public-ip", "در دسترس نیست");
        }
    }

    if (document.getElementById("public-ip")) {
        getPublicIP();
    }

    /* =========================================
       7. MOBILE NAVIGATION
    ========================================= */

    const menuToggle = $(".menu-toggle");
    const navLinks = $(".nav-links");

    if (menuToggle && navLinks) {
        const bar=menuToggle.closest(".navbar");
        if(navLinks.id)menuToggle.setAttribute("aria-controls",navLinks.id);
        function setMenu(open) {
            navLinks.classList.toggle("active",open);
            menuToggle.setAttribute("aria-expanded",String(open));
            menuToggle.setAttribute("aria-label",open?"بستن منو":"باز کردن منو");
        }
        menuToggle.addEventListener("click",()=>{
            setMenu(!navLinks.classList.contains("active"));
        });
        navLinks.querySelectorAll("a").forEach(link=>{
            link.addEventListener("click",()=>setMenu(false));
        });
        document.addEventListener("click",event=>{
            if (bar?.classList.contains("sd-home-nav")&&bar.contains(event.target))return;
            if (!navLinks.contains(event.target)&&!menuToggle.contains(event.target))setMenu(false);
        });
        document.addEventListener("keydown",event=>{
            if (event.key!=="Escape"||!navLinks.classList.contains("active"))return;
            const inMenu=navLinks.contains(document.activeElement);
            setMenu(false);
            if(inMenu)menuToggle.focus({preventScroll:true});
        });
    }

    /* =========================================
       8. WEATHER ELEMENTS
    ========================================= */

    const weatherCard = $("#weather-card");
    const weatherPanel = $("#weather-panel");

    const weatherOpen = $("#weather-open");
    const weatherRefresh = $("#weather-refresh");

    const weatherTemperature = $("#weather-temperature");
    const weatherDescription = $("#weather-description");
    const weatherLocation = $("#weather-location");
    const weatherIcon = $("#weather-icon");

    let lastCoordinates = null;
    let weatherRequestInProgress = false;

    const weatherConditions = {
        0: {
            description: "آسمان صاف",
            icon: "☀️"
        },
        1: {
            description: "عمدتاً صاف",
            icon: "🌤️"
        },
        2: {
            description: "نیمه‌ابری",
            icon: "⛅"
        },
        3: {
            description: "ابری",
            icon: "☁️"
        },
        45: {
            description: "مه‌آلود",
            icon: "🌫️"
        },
        48: {
            description: "مه یخ‌زده",
            icon: "🌫️"
        },
        51: {
            description: "نم‌نم باران",
            icon: "🌦️"
        },
        53: {
            description: "باران ملایم",
            icon: "🌧️"
        },
        55: {
            description: "باران نسبتاً شدید",
            icon: "🌧️"
        },
        61: {
            description: "بارندگی خفیف",
            icon: "🌦️"
        },
        63: {
            description: "بارندگی متوسط",
            icon: "🌧️"
        },
        65: {
            description: "بارندگی شدید",
            icon: "🌧️"
        },
        71: {
            description: "بارش برف خفیف",
            icon: "🌨️"
        },
        73: {
            description: "بارش برف",
            icon: "❄️"
        },
        75: {
            description: "بارش برف شدید",
            icon: "❄️"
        },
        77: {
            description: "دانه‌های برف",
            icon: "❄️"
        },
        80: {
            description: "رگبار خفیف",
            icon: "🌦️"
        },
        81: {
            description: "رگبار باران",
            icon: "🌧️"
        },
        82: {
            description: "رگبار شدید",
            icon: "🌧️"
        },
        85: {
            description: "رگبار برف",
            icon: "🌨️"
        },
        86: {
            description: "رگبار برف شدید",
            icon: "❄️"
        },
        95: {
            description: "رعد و برق",
            icon: "⛈️"
        },
        96: {
            description: "طوفان همراه با تگرگ",
            icon: "⛈️"
        },
        99: {
            description: "طوفان شدید",
            icon: "⛈️"
        }
    };

    function getWeatherInfo(code) {
        return weatherConditions[code] || {
            description: "وضعیت نامشخص",
            icon: "🌍"
        };
    }

    /* =========================================
       9. LOCATION NAME
    ========================================= */

    async function getLocationName(latitude, longitude) {
        try {
            const url =
                `https://geocoding-api.open-meteo.com/v1/reverse?latitude=${latitude}&longitude=${longitude}&language=fa&format=json`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Location request failed");
            }

            const data = await response.json();

            if (data.results && data.results.length > 0) {
                const place = data.results[0];

                return (
                    place.name ||
                    place.admin1 ||
                    "منطقه شما"
                );
            }

            return "منطقه شما";

        } catch (error) {
            return "موقعیت فعلی";
        }
    }

    /* =========================================
       10. FIVE-DAY FORECAST
    ========================================= */

    function renderForecast(daily) {
        const container = $("#weather-forecast");

        if (!container || !daily || !daily.time) {
            return;
        }

        container.innerHTML = "";

        daily.time.forEach((date, index) => {
            const weather = getWeatherInfo(
                daily.weather_code[index]
            );

            const maxTemp =
                daily.temperature_2m_max[index];

            const minTemp =
                daily.temperature_2m_min[index];

            const dateText = new Date(date + "T12:00:00")
                .toLocaleDateString("fa-IR", {
                    weekday: "short",
                    day: "numeric",
                    month: "short"
                });

            const item = document.createElement("div");
            item.className = "forecast-item";

            const day = document.createElement("span");
            day.textContent = dateText;

            const icon = document.createElement("span");
            icon.textContent = weather.icon;

            const description = document.createElement("span");
            description.textContent = weather.description;

            const temperature =
                document.createElement("strong");

            temperature.textContent =
                `${Math.round(maxTemp)}° / ${Math.round(minTemp)}°`;

            item.append(
                day,
                icon,
                description,
                temperature
            );

            container.appendChild(item);
        });
    }

    /* =========================================
       11. WEATHER DETAILS
    ========================================= */

    function renderWeatherDetails(current, daily) {
        setText(
            "weather-humidity",
            current.relative_humidity_2m + "%"
        );

        setText(
            "weather-wind",
            current.wind_speed_10m + " km/h"
        );

        setText(
            "weather-feels",
            Math.round(current.apparent_temperature) + "°C"
        );

        const rainProbability =
            daily &&
            daily.precipitation_probability_max &&
            daily.precipitation_probability_max[0] !== undefined
                ? daily.precipitation_probability_max[0] + "%"
                : "نامشخص";

        setText("weather-rain", rainProbability);

        setText(
            "weather-uv",
            daily &&
            daily.uv_index_max &&
            daily.uv_index_max[0] !== undefined
                ? daily.uv_index_max[0]
                : "نامشخص"
        );

        setText(
            "weather-detail-temp",
            Math.round(current.temperature_2m) + "°C"
        );
    }

    /* =========================================
       12. LOAD WEATHER DATA
    ========================================= */

    async function loadWeather(latitude, longitude) {
        if (weatherRequestInProgress) return;

        weatherRequestInProgress = true;

        setText(
            "weather-card-status",
            "در حال دریافت اطلاعات..."
        );

        setText(
            "weather-detail-status",
            "در حال دریافت اطلاعات..."
        );

        try {
            const url =
                `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
                `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m` +
                `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
                `&timezone=auto&forecast_days=5`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Weather API error");
            }

            const data = await response.json();

            if (!data.current || !data.daily) {
                throw new Error("Weather data unavailable");
            }

            const current = data.current;
            const daily = data.daily;

            const weather = getWeatherInfo(
                current.weather_code
            );

            if (weatherTemperature) {
                weatherTemperature.textContent =
                    Math.round(current.temperature_2m) + "°C";
            }

            if (weatherDescription) {
                weatherDescription.textContent =
                    weather.description;
            }

            if (weatherIcon) {
                weatherIcon.textContent = weather.icon;
            }

            setText(
                "weather-card-status",
                "اطلاعات آب‌وهوا به‌روز شد"
            );

            setText(
                "weather-detail-status",
                "اطلاعات پیش‌بینی دریافت شد"
            );

            renderWeatherDetails(current, daily);
            renderForecast(daily);

            const locationName = await getLocationName(
                latitude,
                longitude
            );

            if (weatherLocation) {
                weatherLocation.textContent = locationName;
            }

        } catch (error) {
            console.error("Weather error:", error);

            setText(
                "weather-card-status",
                "دریافت اطلاعات ناموفق بود"
            );

            setText(
                "weather-detail-status",
                "اتصال به سرویس آب‌وهوا برقرار نشد"
            );

        } finally {
            weatherRequestInProgress = false;
        }
    }

    /* =========================================
       13. REQUEST LOCATION
    ========================================= */

    function requestWeatherLocation() {
        if (!navigator.geolocation) {
            setText(
                "weather-card-status",
                "موقعیت مکانی پشتیبانی نمی‌شود"
            );

            setText(
                "weather-detail-status",
                "مرورگر شما از موقعیت مکانی پشتیبانی نمی‌کند"
            );

            return;
        }

        setText(
            "weather-card-status",
            "در انتظار اجازه موقعیت مکانی..."
        );

        navigator.geolocation.getCurrentPosition(
            function (position) {
                const latitude =
                    position.coords.latitude;

                const longitude =
                    position.coords.longitude;

                lastCoordinates = {
                    latitude,
                    longitude
                };

                loadWeather(latitude, longitude);
            },

            function (error) {
                let message =
                    "دسترسی به موقعیت مکانی ممکن نشد";

                if (error.code === 1) {
                    message = "اجازه موقعیت مکانی داده نشد";
                } else if (error.code === 2) {
                    message = "موقعیت مکانی در دسترس نیست";
                } else if (error.code === 3) {
                    message = "زمان دریافت موقعیت تمام شد";
                }

                setText("weather-card-status", message);
                setText("weather-detail-status", message);
            },

            {
                enableHighAccuracy: true,
                timeout: 20000,
                maximumAge: 0
            }
        );
    }

    if (weatherCard) {
        requestWeatherLocation();
    }

    /* =========================================
       14. WEATHER PANEL INTERACTION
    ========================================= */

    function toggleWeatherPanel() {
        if (!weatherPanel) return;

        const isOpen =
            weatherPanel.classList.toggle("active");

        if (weatherCard) {
            weatherCard.setAttribute(
                "aria-expanded",
                String(isOpen)
            );
        }
    }

    if (weatherCard && weatherPanel) {
        if (weatherOpen) {
            weatherOpen.addEventListener("click", function (event) {
                event.stopPropagation();
                toggleWeatherPanel();
            });
        }
    }

    if (weatherRefresh) {
        weatherRefresh.addEventListener("click", function (event) {
            event.stopPropagation();

            if (lastCoordinates) {
                loadWeather(
                    lastCoordinates.latitude,
                    lastCoordinates.longitude
                );
            } else {
                requestWeatherLocation();
            }
        });
    }

    /* =========================================
       15. 3D CARD TILT EFFECT
    ========================================= */

    const tiltCards = document.querySelectorAll(
        ".dashboard-card, .monitor-item, .features-grid .card, .features-page-grid .card"
    );

    const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    if (!reduceMotion) {
        tiltCards.forEach(card => {
            card.addEventListener("pointermove", function (event) {
                if (event.pointerType === "touch") return;

                const rect = card.getBoundingClientRect();

                const x = event.clientX - rect.left;
                const y = event.clientY - rect.top;

                const centerX = rect.width / 2;
                const centerY = rect.height / 2;

                const rotateX = (centerY - y) / 18;
                const rotateY = (x - centerX) / 18;

                // CSS owns the transform; JavaScript only supplies tilt angles.
                // This prevents the hover stylesheet from overriding the live pointer effect.
                card.style.setProperty("--sd-tilt-y", `${rotateX}deg`);
                card.style.setProperty("--sd-tilt-x", `${rotateY}deg`);
                card.style.setProperty("--sd-card-x", `${(x / rect.width) * 100}%`);
                card.style.setProperty("--sd-card-y", `${(y / rect.height) * 100}%`);
            });

            card.addEventListener("pointerleave", function () {
                card.style.removeProperty("--sd-tilt-x");
                card.style.removeProperty("--sd-tilt-y");
                card.style.removeProperty("--sd-card-x");
                card.style.removeProperty("--sd-card-y");
            });
        });
    }

    /* =========================================
       16. HERO PARALLAX
    ========================================= */

    const heroVisual = $(".hero-visual");

    if (heroVisual && !reduceMotion) {
        document.addEventListener("mousemove", function (event) {
            if (window.innerWidth < 768) return;

            const x =
                (event.clientX / window.innerWidth - 0.5) * 12;

            const y =
                (event.clientY / window.innerHeight - 0.5) * 12;

            heroVisual.style.transform =
                `translate3d(${x}px, ${y}px, 0)`;
        });
    }

    /* =========================================
       17. SCROLL REVEAL ANIMATION
    ========================================= */

    const revealElements = document.querySelectorAll(
        ".section-heading, .section-title, .dashboard-card, .monitor-item, .features-grid .card, .features-page-grid .card, .info-box, .feature-detail"
    );

    if (
        "IntersectionObserver" in window &&
        !reduceMotion
    ) {
        const revealObserver = new IntersectionObserver(
            function (entries, observer) {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12 }
        );

        revealElements.forEach(element => {
            element.classList.add("reveal");
            revealObserver.observe(element);
        });

    } else {
        revealElements.forEach(element => {
            element.classList.add("visible");
        });
    }

    /* =========================================
       18. BACK TO TOP BUTTON
    ========================================= */

    if (!document.getElementById("back-to-top")) {
        const backToTop =
            document.createElement("button");

        backToTop.id = "back-to-top";
        backToTop.type = "button";
        backToTop.textContent = "↑";

        backToTop.setAttribute(
            "aria-label",
            "بازگشت به بالا"
        );

        backToTop.style.cssText = `
            position: fixed;
            bottom: 25px;
            right: 25px;
            width: 45px;
            height: 45px;
            border-radius: 50%;
            border: 1px solid rgba(0,225,255,.5);
            background: rgba(0,20,50,.8);
            color: white;
            font-size: 25px;
            cursor: pointer;
            z-index: 999;
            display: none;
            backdrop-filter: blur(10px);
            box-shadow: 0 0 15px rgba(0,225,255,.3);
        `;

        document.body.appendChild(backToTop);

        window.addEventListener("scroll", function () {
            backToTop.style.display =
                window.scrollY > 350 ? "block" : "none";
        });

        backToTop.addEventListener("click", function () {
            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    }

    /* =========================================
       19. ACTIVE NAVIGATION LINK
    ========================================= */

    const currentPage =
        location.pathname.split("/").pop() || "index.html";

    document.querySelectorAll(".nav-links a").forEach(link => {
        const linkPage = link.getAttribute("href");

        if (linkPage === currentPage) {
            link.classList.add("active");
        } else {
            link.classList.remove("active");
        }
    });




    /* =========================================
       SanaDemo 4.0 — cinematic interactive universe
    ========================================= */
    (function initSanaUniverse() {
        let field = document.querySelector(".sd-particle-field");
        if (!field) {
            field = document.createElement("div");
            field.className = "sd-particle-field";
            field.setAttribute("aria-hidden", "true");
            document.body.prepend(field);
        }
        if (field.querySelector("canvas.sd-starfield-canvas")) return;

        const canvas = document.createElement("canvas");
        canvas.className = "sd-starfield-canvas";
        canvas.setAttribute("aria-hidden", "true");
        field.prepend(canvas);
        const ctx = canvas.getContext("2d", { alpha: true });
        if (!ctx) return;

        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const touch = window.matchMedia("(pointer: coarse)").matches;
        const rand = (a,b) => a + Math.random() * (b-a);
        let w=1,h=1,dpr=1,raf=0,stars=[],meteors=[],lastMeteor=0;
        const pointer={x:0,y:0,tx:0,ty:0};
        const palette=["rgba(83,220,255,","rgba(175,124,255,","rgba(113,255,220,"];

        function resize(){
            const r=field.getBoundingClientRect();
            w=Math.max(1,r.width);h=Math.max(1,r.height);
            dpr=Math.min(window.devicePixelRatio||1,touch?1.25:1.6);
            canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
            canvas.style.width=w+"px";canvas.style.height=h+"px";
            ctx.setTransform(dpr,0,0,dpr,0,0);
            const n=Math.min(touch?82:170,Math.max(58,Math.round(w*h/(touch?9500:7200))));
            stars=Array.from({length:n},()=>({
                x:rand(-20,w+20),y:rand(-20,h+20),z:rand(.25,1.5),
                radius:rand(.35,1.55),speed:rand(.08,.34),
                phase:rand(0,Math.PI*2),hue:Math.random()<.14?275:(Math.random()<.5?190:210)
            }));
            meteors=[];
        }

        function radialGlow(x,y,r,color){
            const g=ctx.createRadialGradient(x,y,0,x,y,r);
            g.addColorStop(0,color);g.addColorStop(1,"rgba(0,0,0,0)");
            ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
        }

        function draw(time){
            ctx.clearRect(0,0,w,h);
            pointer.x+=(pointer.tx-pointer.x)*.025;
            pointer.y+=(pointer.ty-pointer.y)*.025;

            // Layered nebula clouds with gentle parallax.
            radialGlow(w*(.16+pointer.x*.025),h*.25,Math.max(w,h)*.42,"rgba(0,155,255,.095)");
            radialGlow(w*(.83+pointer.x*.02),h*.39,Math.max(w,h)*.38,"rgba(139,65,255,.09)");
            radialGlow(w*.54,h*.88,Math.max(w,h)*.31,"rgba(0,255,199,.055)");

            // Perspective energy ribbons near the lower horizon.
            ctx.save();
            ctx.translate(pointer.x*5,pointer.y*3);
            ctx.strokeStyle="rgba(68,190,255,.075)";
            ctx.lineWidth=.7;
            for(let k=0;k<8;k++){
                const y=h*(.68+k*.055);
                ctx.beginPath();ctx.moveTo(0,y);ctx.quadraticCurveTo(w*.5,y-26,w,y);ctx.stroke();
            }
            for(let k=-8;k<=8;k++){
                ctx.beginPath();ctx.moveTo(w*.5+k*8,h*.64);ctx.lineTo(w*.5+k*42,h);ctx.stroke();
            }
            ctx.restore();

            const projected=[];
            for(const s of stars){
                if(!reduced){
                    s.y-=s.speed*s.z;
                    s.x+=Math.sin(time*.00022+s.phase)*.055*s.z;
                    if(s.y<-10){s.y=h+10;s.x=rand(0,w);}
                }
                const x=s.x+pointer.x*18*s.z;
                const y=s.y+pointer.y*12*s.z;
                const twinkle=reduced?.72:(.58+.42*Math.sin(time*.0015+s.phase));
                const alpha=twinkle*(.32+.42*s.z);
                projected.push({x,y,z:s.z,alpha});
                ctx.beginPath();
                ctx.fillStyle="hsla("+s.hue+",100%,"+(78+Math.round(s.z*12))+"%,"+alpha+")";
                ctx.arc(x,y,s.radius*s.z,0,Math.PI*2);ctx.fill();
                if(s.z>1.12){
                    radialGlow(x,y,9*s.z,"rgba(104,224,255,.10)");
                    ctx.strokeStyle="rgba(183,245,255,"+(alpha*.45)+")";
                    ctx.lineWidth=.55;
                    ctx.beginPath();ctx.moveTo(x-4*s.z,y);ctx.lineTo(x+4*s.z,y);ctx.moveTo(x,y-4*s.z);ctx.lineTo(x,y+4*s.z);ctx.stroke();
                }
            }

            // Fine constellation links, limited to nearby stars.
            for(let i=0;i<projected.length;i++){
                const a=projected[i];
                for(let k=i+1;k<projected.length;k++){
                    const b=projected[k],dx=a.x-b.x,dy=a.y-b.y,dist=Math.hypot(dx,dy);
                    const limit=touch?76:104;
                    if(dist<limit){
                        ctx.strokeStyle="rgba(95,201,255,"+((1-dist/limit)*.115*Math.min(a.z,b.z))+")";
                        ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
                    }
                }
            }

            // Occasional shooting stars.
            if(!reduced && time-lastMeteor>rand(1150,2600) && meteors.length<(touch?1:2)){
                const x=rand(w*.12,w*.92),y=rand(0,h*.48),len=rand(65,145),speed=rand(7,12);
                meteors.push({x,y,vx:speed,vy:speed*.43,len,life:1});
                lastMeteor=time;
            }
            for(let i=meteors.length-1;i>=0;i--){
                const m=meteors[i];m.x+=m.vx;m.y+=m.vy;m.life-=.018;
                const g=ctx.createLinearGradient(m.x-m.vx*m.len/12,m.y-m.vy*m.len/12,m.x,m.y);
                g.addColorStop(0,"rgba(110,210,255,0)");
                g.addColorStop(1,"rgba(220,250,255,"+Math.max(0,m.life)+")");
                ctx.strokeStyle=g;ctx.lineWidth=1.6;ctx.beginPath();
                ctx.moveTo(m.x-m.vx*m.len/12,m.y-m.vy*m.len/12);ctx.lineTo(m.x,m.y);ctx.stroke();
                if(m.life<=0||m.x>w+160||m.y>h+100)meteors.splice(i,1);
            }

            if(!reduced)raf=window.requestAnimationFrame(draw);
        }

        field.addEventListener("pointermove",e=>{
            if(touch)return;
            const r=field.getBoundingClientRect();
            pointer.tx=((e.clientX-r.left)/r.width-.5)*2;
            pointer.ty=((e.clientY-r.top)/r.height-.5)*2;
        },{passive:true});
        field.addEventListener("pointerleave",()=>{pointer.tx=0;pointer.ty=0;},{passive:true});
        resize();
        if(reduced)draw(0);else raf=window.requestAnimationFrame(draw);
        window.addEventListener("resize",resize,{passive:true});
        document.addEventListener("visibilitychange",()=>{
            if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0;}
            else if(!document.hidden&&!reduced&&!raf)raf=window.requestAnimationFrame(draw);
        });
    })();

    /* =========================================
       20. LIVING BACKGROUND + SCROLL PROGRESS
    ========================================= */
    if (!document.querySelector(".sd-particle-field")) {
        const field = document.createElement("div");
        field.className = "sd-particle-field";
        field.setAttribute("aria-hidden", "true");
        const particleCount = window.matchMedia("(max-width: 767px)").matches ? 18 : 34;
        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement("i");
            particle.className = "sd-particle";
            particle.style.setProperty("--px", (Math.random() * 100).toFixed(2) + "%");
            particle.style.setProperty("--py", (Math.random() * 100).toFixed(2) + "%");
            particle.style.setProperty("--ps", (2 + Math.random() * 3).toFixed(1) + "px");
            particle.style.setProperty("--pd", (9 + Math.random() * 12).toFixed(1) + "s");
            particle.style.setProperty("--delay", (-Math.random() * 18).toFixed(1) + "s");
            particle.style.setProperty("--drift", ((Math.random() - .5) * 90).toFixed(1) + "px");
            particle.style.setProperty("--po", (.25 + Math.random() * .55).toFixed(2));
            field.appendChild(particle);
        }
        document.body.prepend(field);
    }

    let scrollProgress = document.querySelector(".sd-scroll-progress");
    if (!scrollProgress) {
        scrollProgress = document.createElement("div");
        scrollProgress.className = "sd-scroll-progress";
        scrollProgress.setAttribute("aria-hidden", "true");
        scrollProgress.innerHTML = "<span></span>";
        document.body.appendChild(scrollProgress);
    }
    const progressBar = scrollProgress.querySelector("span");
    let scrollTicking = false;
    function updateScrollEffects() {
        const scrollable = document.documentElement.scrollHeight - window.innerHeight;
        const percent = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
        if (progressBar) progressBar.style.width = Math.min(100, Math.max(0, percent)) + "%";
        const topButton = document.getElementById("back-to-top");
        if (topButton) topButton.classList.toggle("sd-visible", window.scrollY > 350);
        scrollTicking = false;
    }
    window.addEventListener("scroll", function () {
        if (!scrollTicking) {
            window.requestAnimationFrame(updateScrollEffects);
            scrollTicking = true;
        }
    }, { passive: true });
    updateScrollEffects();


    /* =========================================
       20. INTERACTIVE 3D GLOBE — DRAG / TOUCH / AUTO ROTATION
    ========================================= */
    const globeStage = document.getElementById("sd-globe-stage");
    const globe = document.getElementById("sd-globe");
    if (globeStage && globe && !globe.dataset.ready) {
        globe.dataset.ready = "true";
        let globeX = -13;
        let globeY = 0;
        let dragStartX = 0;
        let dragStartY = 0;
        let startRotX = globeX;
        let startRotY = globeY;
        let dragging = false;
        let lastMoveTime = 0;
        let velocityY = 0;
        const motionReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

        function paintGlobe() {
            globe.style.transform = "rotateX(" + globeX + "deg) rotateY(" + globeY + "deg)";
        }
        paintGlobe();

        globeStage.addEventListener("pointerdown", function (event) {
            if (event.pointerType === "mouse" && event.button !== 0) return;
            dragging = true;
            dragStartX = event.clientX;
            dragStartY = event.clientY;
            startRotX = globeX;
            startRotY = globeY;
            lastMoveTime = performance.now();
            velocityY = 0;
            globeStage.classList.add("is-dragging");
            globeStage.setPointerCapture(event.pointerId);
        });

        globeStage.addEventListener("pointermove", function (event) {
            if (!dragging) return;
            const now = performance.now();
            const elapsed = Math.max(1, now - lastMoveTime);
            const deltaX = event.clientX - dragStartX;
            const deltaY = event.clientY - dragStartY;
            globeY = startRotY + deltaX * .62;
            globeX = Math.max(-78, Math.min(78, startRotX - deltaY * .48));
            velocityY = (event.movementX || 0) * .018 / elapsed * 16;
            lastMoveTime = now;
            paintGlobe();
        });

        function stopGlobeDrag() {
            dragging = false;
            globeStage.classList.remove("is-dragging");
        }
        globeStage.addEventListener("pointerup", stopGlobeDrag);
        globeStage.addEventListener("pointercancel", stopGlobeDrag);
        globeStage.addEventListener("lostpointercapture", stopGlobeDrag);

        if (!motionReduced) {
            let previousFrame = 0;
            function animateGlobe(timestamp) {
                if (!previousFrame) previousFrame = timestamp;
                const delta = Math.min(40, timestamp - previousFrame);
                previousFrame = timestamp;
                if (!dragging) {
                    globeY += delta * .006 + velocityY;
                    velocityY *= .94;
                    paintGlobe();
                }
                window.requestAnimationFrame(animateGlobe);
            }
            window.requestAnimationFrame(animateGlobe);
        }

        globeStage.addEventListener("keydown", function (event) {
            const step = event.shiftKey ? 18 : 8;
            if (event.key === "ArrowLeft") globeY -= step;
            else if (event.key === "ArrowRight") globeY += step;
            else if (event.key === "ArrowUp") globeX = Math.max(-78, globeX - step);
            else if (event.key === "ArrowDown") globeX = Math.min(78, globeX + step);
            else return;
            event.preventDefault();
            paintGlobe();
        });
        globeStage.tabIndex = 0;
        globeStage.setAttribute("role", "application");
    }


    /* =========================================
       SANA 3D ASSISTANT — WORKERS AI + GIGGY SPEECH
    ========================================= */
    const sanaRoot = document.getElementById("sd-sana-assistant");
    if (sanaRoot && !sanaRoot.dataset.initialized) {
        sanaRoot.dataset.initialized = "true";
        const orbButton = document.getElementById("sd-sana-orb-button");
        const panel = document.getElementById("sd-sana-panel");
        const closeButton = document.getElementById("sd-sana-close");
        const chat = document.getElementById("sd-sana-chat");
        const form = document.getElementById("sd-sana-form");
        const input = document.getElementById("sd-sana-input");
        const sendButton = form.querySelector('button[type="submit"]');
        const micButton = document.getElementById("sd-sana-mic");
        let speechAllowed = true;
        let sanaBusy = false;
        let sanaChatHistory = [];

        function toggleSana(open) {
            panel.hidden = !open;
            orbButton.setAttribute("aria-expanded", String(open));
            if (open) input.focus();
        }
        orbButton.addEventListener("click", () => toggleSana(panel.hidden));
        closeButton.addEventListener("click", () => toggleSana(false));

        function addSanaMessage(message, type, extraClass) {
            const p = document.createElement("p");
            p.className = "sd-sana-message " + (type === "user" ? "sd-sana-user-message" : "sd-sana-bot-message");
            if (extraClass) p.classList.add(extraClass);
            p.textContent = message;
            chat.appendChild(p);
            chat.scrollTop = chat.scrollHeight;
            return p;
        }

        async function requestSanaAnswer(question) {
            const response = await fetch(SANA_AI_ENDPOINT, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ question, history: sanaChatHistory })
            });
            let data = {};
            try { data = await response.json(); } catch (_) {}
            if (!response.ok || !data.answer) {
                throw new Error(data.error || "اتصال به هوش مصنوعی برقرار نشد.");
            }
            sanaChatHistory.push({ role: "user", content: question });
            sanaChatHistory.push({ role: "assistant", content: data.answer });
            sanaChatHistory = sanaChatHistory.slice(-6);
            return data.answer;
        }

        async function speakSana(message) {
            if (!speechAllowed) return;
            try {
                await playSanaOnline(message);
            } catch (error) {
                console.warn("Sana online speech:", error);
                if (!( "speechSynthesis" in window)) return;
                const voices = window.speechSynthesis.getVoices();
                const persianVoice = voices.find(voice => /^fa([-_]|$)/i.test(voice.lang || ""));
                if (!persianVoice) return;
                window.speechSynthesis.cancel();
                const utterance = new SpeechSynthesisUtterance(message);
                utterance.lang = "fa-IR";
                utterance.voice = persianVoice;
                utterance.rate = 0.96;
                utterance.pitch = sanaSelectedVoice === "male" ? .85 : 1.04;
                utterance.onstart=()=>avatarSpeech(true);
                utterance.onend=utterance.onerror=()=>avatarSpeech(false);
                window.speechSynthesis.speak(utterance);
            }
        }

        async function submitSana(question) {
            const clean = (question || "").trim();
            if (!clean || sanaBusy) return;
            addSanaMessage(clean, "user");
            sanaBusy = true;
            input.disabled = true;
            sendButton.disabled = true;
            const typing = addSanaMessage("سانا در حال فکر کردن است…", "bot", "sd-sana-typing");
            try {
                const answer = await requestSanaAnswer(clean);
                typing.remove();
                addSanaMessage(answer, "bot");
                speakSana(answer);
            } catch (error) {
                typing.remove();
                console.error("Sana AI:", error);
                addSanaMessage("فعلاً نتونستم به هوش مصنوعی وصل بشم. لطفاً کمی بعد دوباره تلاش کن. (" + (error.message || "خطای ارتباط") + ")", "bot");
            } finally {
                sanaBusy = false;
                input.disabled = false;
                sendButton.disabled = false;
                input.focus();
            }
        }

        if (micButton) micButton.addEventListener("click", () => {
            sanaStartVoiceInput(micButton, text => { input.value = text; submitSana(text); }, message => {
                addSanaMessage(message, "bot", "sd-sana-typing");
            });
        });
        form.addEventListener("submit", event => {
            event.preventDefault();
            const question = input.value;
            input.value = "";
            submitSana(question);
        });
        sanaRoot.querySelectorAll("[data-sana-question]").forEach(button => {
            button.addEventListener("click", () => submitSana(button.dataset.sanaQuestion));
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && !panel.hidden) toggleSana(false);
        });
    }

    /* =========================================
       SANA VOICE GUIDE — synchronous speech playback
    ========================================= */
    const iconDock = document.querySelector(".sd-home-icon-dock");
    if (iconDock && !iconDock.dataset.voiceNamesReady) {
        iconDock.dataset.voiceNamesReady = "true";

        const guide = document.createElement("aside");
        guide.className = "sd-voice-guide";
        guide.setAttribute("aria-live", "polite");
        guide.innerHTML = '<div class="sd-voice-guide-head"><span class="sd-voice-guide-orb" aria-hidden="true"><i></i><b></b></span><span><strong>راهنمای صوتی Sana</strong><small id="sd-voice-status">برای شنیدن نام آیکون، روی آن بزن</small><span class="sd-guide-avatar-pair"><img class="sd-guide-avatar is-female" data-sana-avatar="female" src="assets/sana-female.webp" alt="آواتار خانم Sana"><img class="sd-guide-avatar is-male" data-sana-avatar="male" src="assets/sana-male.webp" alt="آواتار آقای Sana"></span><small class="sd-sana-avatar-label" data-sana-avatar-label>هر دو آواتار Sana</small></span></div><button type="button" id="sd-guide-mic" class="sd-voice-guide-test" style="margin-top:9px">🎙️ شروع مکالمه با Sana</button><label for="sd-voice-select" style="display:block;margin:10px 0 5px;font-size:12px">انتخاب گوینده</label><select id="sd-voice-select" class="sd-voice-guide-test" style="width:100%;padding:9px"><option value="female">صدای زن فارسی</option><option value="male">صدای مرد فارسی</option></select><div class="sd-voice-guide-current" id="sd-voice-current">هنوز آیکونی انتخاب نشده</div><button type="button" class="sd-voice-guide-test" id="sd-voice-test">آزمایش صدای آنلاین</button><button type="button" class="sd-voice-guide-test" id="sd-voice-check" style="margin-top:7px">بررسی صدای فارسی دستگاه</button>';
        document.body.appendChild(guide);
        sanaApplyCmsComponents();

        const status = guide.querySelector("#sd-voice-status");
        const current = guide.querySelector("#sd-voice-current");
        const testButton = guide.querySelector("#sd-voice-test");
        const checkButton = guide.querySelector("#sd-voice-check");
        const guideMicButton = guide.querySelector("#sd-guide-mic");
        const voiceSelect = guide.querySelector("#sd-voice-select");
        voiceSelect.value = sanaSelectedVoice;
        voiceSelect.addEventListener("change", () => {
            sanaSelectedVoice = voiceSelect.value === "male" ? "male" : "female";
            try { sessionStorage.setItem(SANA_VOICE_SESSION_KEY, sanaSelectedVoice); } catch (_) {}
            status.textContent = sanaSelectedVoice === "male"
                ? "گوینده مرد فارسی انتخاب شد"
                : "گوینده زن فارسی انتخاب شد";
        });
        if (guideMicButton) guideMicButton.addEventListener("click", () => {
            const assistantToggle = document.getElementById("sd-sana-orb-button");
            if (assistantToggle) assistantToggle.click();
            const assistantMic = document.getElementById("sd-sana-mic");
            if (assistantMic) {
                sanaStartVoiceInput(guideMicButton, text => {
                    const assistantInput = document.getElementById("sd-sana-input");
                    const assistantForm = document.getElementById("sd-sana-form");
                    if (assistantInput && assistantForm) { assistantInput.value = text; assistantForm.requestSubmit(); }
                }, message => { status.textContent = message; });
            } else status.textContent = "دستیار مکالمه در این صفحه در دسترس نیست.";
        });
        let hoverTimer = null;
        let lastSpokenName = "";
        let lastSpokenAt = 0;
        let voiceCache = [];

        const deviceSpeech = sanaDeviceSpeech();

        function refreshVoices() {
            voiceCache = sanaDeviceVoices(deviceSpeech);
        }

        if (deviceSpeech) {
            refreshVoices();
            try { deviceSpeech.addEventListener?.("voiceschanged", refreshVoices); }
            catch { /* Refresh on demand when subscriptions are unavailable. */ }
        } else {
            status.textContent = "این مرورگر از گفتار پشتیبانی نمی‌کند";
            testButton.disabled = true;
        }

        function getIconName(item) {
            return item && (
                item.dataset.label ||
                item.getAttribute("aria-label") ||
                item.title ||
                ""
            ).trim();
        }

        async function speakName(name) {
            try {
                status.textContent = sanaSelectedVoice === "male"
                    ? "در حال دریافت صدای مرد فارسی…"
                    : "در حال دریافت صدای زن فارسی…";
                guide.classList.add("is-speaking");
                await playSanaOnline(name);
                status.textContent = "پخش تمام شد؛ آماده‌ام";
                lastSpokenName = name;
                lastSpokenAt = Date.now();
                return true;
            } catch (error) {
                guide.classList.remove("is-speaking");
                status.textContent = "خطای سرویس آنلاین: " + (error.message || "نامشخص");
                current.textContent = "برای فعال شدن صدای آنلاین، سرویس سمت سرور باید پیکربندی شود.";
                console.error("Sana Voice Guide:", error);

                if (!deviceSpeech) return false;
                refreshVoices();
                const faVoice = voiceCache.find(voice =>
                    /^fa([-_]|$)/i.test(voice.lang || "")
                );
                if (!faVoice) return false;

                return new Promise(resolve => {
                    const utterance = new SpeechSynthesisUtterance(name);
                    utterance.lang = "fa-IR";
                    utterance.voice = faVoice;
                    utterance.rate = 0.88;
                    window.sanaAnimateUtterance?.(utterance);
                    utterance.onstart = () => avatarSpeech(true);
                    utterance.onend = () => {
                        avatarSpeech(false);
                        status.textContent = "پخش صدای دستگاه تمام شد";
                        resolve(true);
                    };
                    utterance.onerror = () => { avatarSpeech(false); resolve(false); };
                    window.speechSynthesis.cancel();
                    window.speechSynthesis.speak(utterance);
                });
            } finally {
                guide.classList.remove("is-speaking");
            }
        }

        function announceIconName(item, force) {
            const name = getIconName(item);
            if (!name) return;

            current.textContent = name;
            guide.classList.add("has-selection");

            const now = Date.now();
            if (!force && name === lastSpokenName && now - lastSpokenAt < 1400) return;

            speakName(name);
        }

        iconDock.querySelectorAll(".sd-home-icon-link").forEach(item => {
            item.addEventListener("pointerenter", event => {
                if (event.pointerType === "touch") return;

                clearTimeout(hoverTimer);
                const name = getIconName(item);
                if (name) {
                    current.textContent = name;
                    guide.classList.add("has-selection");
                }

                hoverTimer = window.setTimeout(() => {
                    // Preview label only; speech starts on click.
                }, 500);
            });

            item.addEventListener("pointerleave", () => clearTimeout(hoverTimer));
            // Click is the sole speech trigger; avoid overlapping focus and hover playback.
        });

        iconDock.addEventListener("click", event => {
            const link = event.target.closest("a.sd-home-icon-link");
            if (!link || event.button !== 0 ||
                event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

            clearTimeout(hoverTimer);
            const name = getIconName(link);
            if (!name) return;

            event.preventDefault();
            const destination = link.href;
            current.textContent = name;
            guide.classList.add("has-selection");
            Promise.race([speakName(name), new Promise(resolve => setTimeout(resolve, 12000))]).finally(() => {
                avatarSpeech(false);
                window.location.href = destination;
            });
        }, true);

        // No async work before speakName: the call stays inside the click gesture.
        testButton.addEventListener("click", () => {
            speakName("راهنمای صوتی سانا آماده است");
        });

        // Show the actual voices exposed by this browser; never assume Persian is installed.
        checkButton.addEventListener("click", () => {
            refreshVoices();
            const persianVoices = voiceCache.filter(voice =>
                /^fa([-_]|$)/i.test(voice.lang || "")
            );
            if (persianVoices.length) {
                current.textContent = "صدای فارسی پیدا شد: " +
                    persianVoices.map(voice => voice.name + " (" + voice.lang + ")").join("، ");
                status.textContent = "صدای فارسی در مرورگر موجود است؛ حالا «آزمایش صدا» را بزن";
            } else {
                current.textContent = voiceCache.length
                    ? "هیچ صدای فارسی fa-IR در فهرست مرورگر نیست. صداهای موجود: " +
                      voiceCache.slice(0, 8).map(voice => voice.name + " (" + voice.lang + ")").join("، ")
                    : "مرورگر هنوز هیچ صدایی معرفی نکرده است. چند ثانیه بعد دوباره بررسی کن.";
                status.textContent = voiceCache.length
                    ? "صدای فارسی نصب یا در دسترس نیست"
                    : "فهرست صداها خالی است";
            }
        });
    }

    console.log(
        "SanaDemo Advanced System Loaded Successfully 🚀"
    );
});


/* SanaDemo public per-card specialist assistant */
(function(){
  const experts=[
    ["home_icon_device","اطلاعات دستگاه"],["home_icon_speed","تست اینترنت"],["home_icon_music","موزیک"],
    ["home_icon_security","آزمایشگاه امنیتی"],["home_icon_network","اتصالات"],["home_icon_status","وضعیت سیستم"],
    ["home_icon_weather","آب‌وهوا"],["home_icon_clock","ساعت زنده"],["home_voice_guide","راهنمای صوتی Sana"],
    ["home_ai_assistant","دستیار هوش مصنوعی Sana"]
  ];
  const SUPABASE_URL="https://qtuhpiybzgaepdndjlvf.supabase.co";
  const TURNSTILE_SITE_KEY="PASTE_TURNSTILE_SITE_KEY_HERE";
  const endpoint=SUPABASE_URL+"/functions/v1/sana-public-module-assistant";
  const css=`
  #sana-public-ai{position:fixed;z-index:99990;bottom:18px;left:18px;font-family:inherit;direction:rtl;color:#f8f2e5}
  #sana-public-ai *{box-sizing:border-box}
  #sana-public-ai-toggle{border:1px solid #d6ad66;border-radius:999px;background:#17130d;color:#f4d99e;padding:12px 17px;font:inherit;font-weight:800;cursor:pointer;box-shadow:0 8px 30px #0008}
  #sana-public-ai-panel{display:none;width:min(370px,calc(100vw - 28px));max-height:min(72vh,620px);overflow:auto;margin-bottom:10px;padding:15px;border:1px solid #b98d4e;border-radius:18px;background:linear-gradient(145deg,#191712,#080808);box-shadow:0 18px 55px #000a}
  #sana-public-ai.open #sana-public-ai-panel{display:block}
  #sana-public-ai h3{margin:0 0 8px;font-size:17px;color:#f0d49a}
  #sana-public-ai p{font-size:12px;line-height:1.8;color:#c5b99f}
  #sana-public-ai select,#sana-public-ai textarea{width:100%;margin:7px 0;padding:10px;border:1px solid #665333;border-radius:10px;background:#100f0c;color:#fff;font:inherit}
  #sana-public-ai textarea{min-height:74px;resize:vertical}
  #sana-public-ai button.send{width:100%;padding:11px;border:0;border-radius:10px;background:#d8b36e;color:#17120a;font:inherit;font-weight:800;cursor:pointer}
  #sana-public-ai button:disabled{opacity:.55;cursor:not-allowed}
  #sana-public-ai-log{display:flex;flex-direction:column;gap:8px;max-height:220px;overflow:auto;margin:10px 0}
  #sana-public-ai-log div{padding:9px 11px;border-radius:10px;background:#ffffff0d;font-size:12px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere}
  #sana-public-ai-log .user{border:1px solid #80683c}
  #sana-public-ai-log .assistant{border:1px solid #3b665d}
  #sana-public-ai-status{min-height:22px;font-size:11px;color:#e5c98d}
  #sana-public-ai .cf-turnstile{margin:8px 0}
  @media(max-width:480px){#sana-public-ai{left:10px;bottom:10px}}
  `;
  const style=document.createElement("style");style.textContent=css;document.head.appendChild(style);
  const root=document.createElement("div");root.id="sana-public-ai";
  root.innerHTML=`
    <section id="sana-public-ai-panel" aria-label="دستیار تخصصی Sana">
      <h3>دستیار تخصصی Sana</h3>
      <p>برای هر کارت، متخصص مستقل انتخاب کن. پیام‌ها در این نسخه در سرور ذخیره نمی‌شوند.</p>
      <label for="sana-public-ai-expert">انتخاب کارت</label>
      <select id="sana-public-ai-expert"></select>
      <div id="sana-public-ai-log" aria-live="polite"></div>
      <textarea id="sana-public-ai-message" maxlength="1500" placeholder="سؤالت را درباره این کارت بنویس…"></textarea>
      <div id="sana-public-ai-challenge"></div>
      <button class="send" id="sana-public-ai-send" type="button" disabled>ارسال پیام</button>
      <div id="sana-public-ai-status" role="status">برای فعال‌سازی، تأیید امنیتی Cloudflare لازم است.</div>
    </section>
    <button id="sana-public-ai-toggle" type="button" aria-expanded="false">✦ گفت‌وگو با متخصص</button>`;
  document.body.appendChild(root);
  const select=root.querySelector("#sana-public-ai-expert"), log=root.querySelector("#sana-public-ai-log");
  const input=root.querySelector("#sana-public-ai-message"), send=root.querySelector("#sana-public-ai-send");
  const status=root.querySelector("#sana-public-ai-status"), challenge=root.querySelector("#sana-public-ai-challenge");
  experts.forEach(([key,label])=>{const o=document.createElement("option");o.value=key;o.textContent=label;select.appendChild(o);});
  const path=location.pathname.toLowerCase();
  const defaultKey=path.includes("device")?"home_icon_device":path.includes("speed")?"home_icon_speed":path.includes("music")?"home_icon_music":path.includes("weather")?"home_icon_weather":path.includes("security")?"home_icon_security":"home_ai_assistant";
  select.value=defaultKey;
  const histories={};let turnstileToken="",widgetId=null;
  function addMessage(role,text){const item=document.createElement("div");item.className=role;item.textContent=(role==="user"?"شما: ":"متخصص: ")+text;log.appendChild(item);log.scrollTop=log.scrollHeight;}
  function resetView(){log.innerHTML="";(histories[select.value]||[]).forEach(m=>addMessage(m.role,m.content));}
  select.addEventListener("change",resetView);
  root.querySelector("#sana-public-ai-toggle").addEventListener("click",()=>{const open=root.classList.toggle("open");root.querySelector("#sana-public-ai-toggle").setAttribute("aria-expanded",String(open));});
  if(TURNSTILE_SITE_KEY==="PASTE_TURNSTILE_SITE_KEY_HERE"){
    status.textContent="برای فعال‌سازی، ابتدا Site Key مربوط به Turnstile را در تنظیمات سایت قرار بده.";
  }else{
    const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;script.defer=true;
    script.onload=()=>{widgetId=window.turnstile.render(challenge,{sitekey:TURNSTILE_SITE_KEY,callback:t=>{turnstileToken=t;send.disabled=false;status.textContent="تأیید امنیتی انجام شد.";},"expired-callback":()=>{turnstileToken="";send.disabled=true;status.textContent="تأیید امنیتی منقضی شد؛ دوباره تأیید کن.";} });};
    script.onerror=()=>status.textContent="بارگذاری تأیید امنیتی ناموفق بود.";document.head.appendChild(script);
  }
  send.addEventListener("click",async()=>{
    const message=input.value.trim();if(!message||!turnstileToken)return;
    const key=select.value,history=histories[key]||[];
    send.disabled=true;status.textContent="در حال دریافت پاسخ…";addMessage("user",message);input.value="";
    try{
      const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({moduleKey:key,message,history,turnstileToken})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||"درخواست ناموفق بود.");
      const next=[...history,{role:"user",content:message},{role:"assistant",content:data.answer}].slice(-10);
      histories[key]=next;addMessage("assistant",data.answer);status.textContent=data.expert+" پاسخ داد.";
      if(window.turnstile&&widgetId!==null){turnstileToken="";window.turnstile.reset(widgetId);send.disabled=true;}
    }catch(error){status.textContent=error.message||"ارتباط برقرار نشد.";addMessage("assistant",status.textContent);if(window.turnstile&&widgetId!==null){turnstileToken="";window.turnstile.reset(widgetId);}}
  });
})();
