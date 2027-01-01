// Landing redesign (2027-01): real-screen hero tour + full sections.
// Integrated from the standalone sensorgrid-landing v5 build; screenshots
// in public/screens/ are real live-demo screens running on demo data.
"use client";
import {useEffect,useMemo,useRef,useState} from "react";
import {Activity,ArrowLeftRight,Bell,Boxes,Braces,Check,ChevronDown,Clapperboard,Cpu,FileText,Gauge,GitBranch,History,Home,Leaf,Lightbulb,Link2,Map,MonitorSmartphone,Pause,Play,PlugZap,Radio,Server,ShieldCheck,Sparkles,Thermometer,Timer,Users,Waves,Zap} from "lucide-react";

const DEMO="/app?demo=true";
const REPO="https://github.com/razikuljoni/SensorGrid";

function useTick(){const[t,setT]=useState(0);useEffect(()=>{const id=setInterval(()=>setT(x=>x+1),4000);return()=>clearInterval(id)},[]);return t}
const drift=(base:number,t:number,seed:number)=>base+Math.sin(t*0.9+seed)*0.3;

function Spark({seed,color="#22d3ee",h=44}:{seed:number;color?:string;h?:number}){
 const pts=useMemo(()=>Array.from({length:28},(_,i)=>`${i*7},${h/2+Math.sin(i*0.55+seed)*h*0.28+Math.sin(i*1.7+seed)*4}`).join(" "),[seed,h]);
 return <svg viewBox={`0 0 190 ${h}`} preserveAspectRatio="none" className="w-full" style={{height:h}} aria-hidden="true"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round"/><polyline points={`0,${h} ${pts} 190,${h}`} fill={color} opacity="0.08" stroke="none"/></svg>
}

function Chip({children}:{children:React.ReactNode}){return <span className="font-mono inline-flex items-center gap-1.5 rounded-full border border-sg-line bg-sg-surface px-3 py-1 text-[11px] uppercase tracking-widest text-sg-mut"><span className="sg-dot" style={{width:6,height:6}}/>{children}</span>}
function Section({id,eyebrow,title,sub,children}:{id?:string;eyebrow:string;title:string;sub?:string;children:React.ReactNode}){
 return <section id={id} className="mx-auto max-w-6xl px-5 py-16 md:py-24">
  <p className="font-mono text-xs uppercase tracking-[0.25em] text-sg-cyanx">{eyebrow}</p>
  <h2 className="mt-3 max-w-3xl text-3xl font-bold tracking-tight md:text-5xl">{title}</h2>
  {sub&&<p className="mt-4 max-w-2xl text-base leading-relaxed text-sg-mut md:text-lg">{sub}</p>}
  <div className="mt-10">{children}</div></section>
}


// Real screenshots from the live demo (public/screens/*.png, cropped by
// scripts/crop-hero-screens.mjs) — demo data, not real hardware.
const screens=[
 {id:"dashboard",label:"Dashboard",icon:Activity,desc:"Real-time fleet overview · 8 devices monitored",img:"/screens/dashboard.png",alt:"Real SensorGrid dashboard: sidebar navigation, fleet stat cards, live environment overview and device cards",hot:8.1},
 {id:"devices",label:"Devices",icon:Cpu,desc:"Monitor, command and inspect every device",img:"/screens/devices.png",alt:"Real SensorGrid devices screen: fleet grid with online, offline, warning and critical device cards",hot:11.2},
 {id:"telemetry",label:"Telemetry",icon:Waves,desc:"Cross-device time-series for any sensor",img:"/screens/telemetry.png",alt:"Real SensorGrid telemetry explorer: temperature and humidity chart for the Bedroom Sensor Hub over 24 hours",hot:14.3},
 {id:"analytics",label:"Analytics",icon:Gauge,desc:"Aggregated metrics and trends across the fleet",img:"/screens/analytics.png",alt:"Real SensorGrid platform analytics: totals, telemetry volume by hour and by device charts",hot:17.3},
] as const;
type ScreenId=typeof screens[number]["id"];

function useReducedMotion(){const[r,setR]=useState(false);useEffect(()=>{const mq=window.matchMedia("(prefers-reduced-motion: reduce)");setR(mq.matches);const f=(e:MediaQueryListEvent)=>setR(e.matches);mq.addEventListener("change",f);return()=>mq.removeEventListener("change",f)},[]);return r}

function DashboardPreview(){
 const[active,setActive]=useState<ScreenId>("dashboard");
 const[held,setHeld]=useState(false);        // user clicked / pressed pause
 const[hovering,setHovering]=useState(false); // hover or focus inside
 const reduced=useReducedMotion();
 const idx=screens.findIndex(s=>s.id===active);
 const auto=!held&&!hovering&&!reduced;
 useEffect(()=>{if(!auto)return;const id=setTimeout(()=>setActive(screens[(idx+1)%screens.length].id),4000);return()=>clearTimeout(id)},[auto,idx]);
 const pick=(id:ScreenId)=>{setActive(id);setHeld(true)};
 const onKeys=(e:React.KeyboardEvent)=>{if(e.key!=="ArrowDown"&&e.key!=="ArrowUp"&&e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;
   e.preventDefault();const d=(e.key==="ArrowDown"||e.key==="ArrowRight")?1:-1;pick(screens[(idx+d+screens.length)%screens.length].id)};
 const cur=screens[idx];
 return <div className="overflow-hidden rounded-2xl border border-sg-line bg-sg-surface shadow-2xl shadow-black/60"
   onMouseEnter={()=>setHovering(true)} onMouseLeave={()=>setHovering(false)}
   onFocus={()=>setHovering(true)} onBlur={()=>setHovering(false)}>
  <div className="flex items-center gap-2 border-b border-sg-line px-4 py-3">
   <span className="h-2.5 w-2.5 rounded-full bg-sg-bad/70"/><span className="h-2.5 w-2.5 rounded-full bg-sg-warn/70"/><span className="h-2.5 w-2.5 rounded-full bg-sg-ok/70"/>
   <span className="font-mono ml-3 min-w-0 truncate text-xs text-sg-dim">sensorgrid · {cur.id}</span>
   <span className="font-mono ml-auto flex shrink-0 items-center gap-2 text-[11px] uppercase tracking-widest text-sg-ok"><span className="sg-dot"/><span className="hidden min-[480px]:inline">Real screens · demo data</span><span className="min-[480px]:hidden">Real screens</span></span>
   <button onClick={()=>setHeld(!held)} aria-label={held?"Resume automatic screen tour":"Pause automatic screen tour"} aria-pressed={held}
     className="ml-1 grid h-7 w-7 place-items-center rounded-full border border-sg-line text-sg-mut transition hover:border-sg-cyanx/50 hover:text-sg-ink">
     {held?<Play className="h-3.5 w-3.5"/>:<Pause className="h-3.5 w-3.5"/>}</button>
  </div>
  {/* progress segments */}
  <div className="flex gap-1.5 px-4 pt-3" role="presentation">
   {screens.map((s,i)=><button key={s.id} onClick={()=>pick(s.id)} aria-label={`Show ${s.label} screen`} tabIndex={-1}
     className="h-1 flex-1 overflow-hidden rounded-full bg-sg-elev">
     {i<idx&&<span className="block h-full w-full bg-sg-cyanx/60"/>}
     {i===idx&&<span key={`${active}-${auto}`} className={`block h-full bg-sg-cyanx ${auto?"sg-tourprogress":"w-full"}`}/>}
    </button>)}
  </div>
  <figure className="min-w-0" onKeyDown={onKeys}>
    <div className="relative aspect-[2920/1742] bg-[#05070d]">
     {screens.map(s=><img key={s.id} src={s.img} width={1800} height={1074}
       alt={active===s.id?s.alt:""} aria-hidden={active!==s.id}
       loading="eager" decoding="async"
       className={`absolute inset-0 h-full w-full object-cover motion-safe:transition-opacity motion-safe:duration-500 ${active===s.id?"opacity-100":"opacity-0"}`}/>)}
     {/* clickable hotspots over the real sidebar in the screenshot */}
     {screens.map(s=><button key={s.id} onClick={()=>pick(s.id)} aria-label={`Show ${s.label} screen`} aria-current={active===s.id?"page":undefined}
       title={s.label}
       className="absolute left-[0.4%] hidden w-[15.2%] cursor-pointer rounded-lg outline-none transition hover:bg-white/5 focus-visible:bg-sg-cyanx/15 focus-visible:ring-2 focus-visible:ring-sg-cyanx min-[640px]:block"
       style={{top:`${s.hot}%`,height:"3.9%"}}/>)}
    </div>
    <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-sg-line px-4 py-2.5">
     <nav aria-label="Dashboard preview screens" className="flex flex-wrap gap-1.5">
      {screens.map(s=><button key={s.id} onClick={()=>pick(s.id)} aria-current={active===s.id?"page":undefined}
        className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${active===s.id?"bg-sg-cyanx text-black":"bg-sg-elev text-sg-mut hover:text-sg-ink"}`}>
        <s.icon className="h-3.5 w-3.5"/>{s.label}</button>)}
     </nav>
     <span className="font-mono min-w-0 text-[10px] uppercase tracking-[0.14em] text-sg-dim sm:text-[11px] sm:tracking-widest">{cur.desc} · {reduced?"auto-tour off":held?"tour paused":hovering?"paused while you look":"auto-tour · click the sidebar"}</span>
     <a href={DEMO} className="ml-auto shrink-0 text-sm font-semibold text-sg-cyanx hover:text-white">Open the demo →</a>
    </figcaption>
   </figure>
 </div>
}

const tabs=[
 {id:"dashboard",label:"Dashboard",icon:Activity,img:"/screens/dashboard.png",alt:"Real SensorGrid dashboard screen: 5 of 8 devices online, environment overview and device cards",title:"The whole fleet, one screen.",body:"Online devices, offline and critical counts, active alerts and telemetry volume up top — then the live Environment Overview and every device card below. This is the real dashboard from the demo, not a mockup.",points:["5 of 8 devices online at a glance","Live temperature, humidity, pressure, CO₂ and light","Device cards with status, location and last seen"]},
 {id:"devices",label:"Devices",icon:Cpu,img:"/screens/devices.png",alt:"Real SensorGrid devices screen: fleet grid with online, offline, warning and critical cards",title:"Every device, inspected.",body:"The fleet grid exactly as it looks in the app: Bedroom Sensor Hub online, Garage Door Controller offline, Greenhouse Monitor warning, Server Room Gateway critical — battery, signal and tags on every card.",points:["Online · offline · warning · critical states","Battery and Wi-Fi signal per device","Search by name or tag, filter by status"]},
 {id:"telemetry",label:"Telemetry",icon:Waves,img:"/screens/telemetry.png",alt:"Real SensorGrid telemetry explorer: temperature and humidity chart over 24 hours",title:"Readings as they happen, not on refresh.",body:"The Telemetry Explorer from the real app: pick a device and sensor, choose 1h to 30d, and watch temperature and humidity stream in over one SSE connection.",points:["Cross-device time-series for any sensor","1h · 6h · 24h · 7d · 30d ranges, live","Latest values from the device twin"]},
 {id:"analytics",label:"Analytics",icon:Gauge,img:"/screens/analytics.png",alt:"Real SensorGrid platform analytics: totals and telemetry volume charts",title:"Trends across the fleet.",body:"Platform Analytics as shipped: total and online devices, telemetry points, alerts, automation runs — with volume by hour, volume by device and sensor trends underneath.",points:["Aggregated metrics over the selected range","Telemetry volume by hour and by device","Alerts by severity and sensor trends"]},
 {id:"floorplan",label:"Floorplan",icon:Map,img:"/screens/floorplan.png",alt:"Real SensorGrid floorplan screen: devices pinned on the ground floor plan with live status",title:"Devices where they physically live.",body:"Each floor is a canvas, each room a zone, each device a pin coloured by live status with its latest reading. Drag pins into place in edit mode — the demo seeds both floors of SensorGrid HQ.",points:["Per-floor tabs with room zones","Live status and readings on every pin","Drag-to-place editing for engineers and above"]},
 {id:"energy",label:"Energy",icon:PlugZap,img:"/screens/energy.png",alt:"Real SensorGrid energy screen: 7-day consumption, estimated cost and per-device breakdown",title:"What the fleet costs to run.",body:"kWh integrated from each device's power telemetry — never invented for devices without a power sensor. Cost is kWh × your tariff and labelled an estimate; partial coverage is stated, not hidden.",points:["Today · 7d · 30d in your timezone","Per-device breakdown, top consumer first","Coverage and sample counts shown with every total"]},
 {id:"scenes",label:"Scenes",icon:Clapperboard,img:"/screens/scenes.png",alt:"Real SensorGrid scenes screen: Morning, Movie, Bedtime and Away scene cards with confirmation counts",title:"One tap, many devices.",body:"Morning, Movie, Bedtime, Away — named target states across devices, applied now or on a daily schedule. Confirmation is derived from what devices report back, never assumed on dispatch.",points:["Apply now or arm a daily schedule","Per-action Reported / Pending confirmation","Offline devices keep the delta until they reconnect"]},
 {id:"twin",label:"Device Twin",icon:ArrowLeftRight,img:"/screens/twin.png",alt:"Real SensorGrid device twin screen: desired vs reported state for the Bedroom Sensor Hub with two pending changes",title:"Desired vs reported, side by side.",body:"Every device has a twin: what you want it to be, what it last reported, and the pending delta between them. Edit desired state, apply the delta as one command, and read the sync history.",points:["Pending delta counts only unconfirmed desired keys","Apply sends one command with just the delta","Sync history: who changed what, applied or superseded"]},
 {id:"reports",label:"Reports",icon:FileText,img:"/screens/reports.png",alt:"Real SensorGrid reports screen: quick exports and saved scheduled reports",title:"History you can take with you.",body:"Telemetry, alert history, energy summary and fleet health as CSV or JSON — plus saved reports on a schedule. Exports state their coverage and truncation instead of silently rounding.",points:["CSV and JSON, up to 366-day ranges via the API","Saved schedules run from the cron endpoint","Formula-injection-guarded CSV"]},
 {id:"developer",label:"Developer",icon:Braces,img:"/screens/developer.png",alt:"Real SensorGrid developer screen: masked API keys and webhook endpoints",title:"Keys and webhooks, done carefully.",body:"Scoped API keys shown once and stored hashed; signed webhooks for alerts, automations and scene applies, with delivery retries and an SSRF guard keeping targets off your internal network.",points:["Per-key scopes, revoke takes effect immediately","Signed payloads with delivery history","Private-IP targets blocked by default"]},
 {id:"members",label:"Members",icon:Users,img:"/screens/members.png",alt:"Real SensorGrid members screen: roster with roles and a pending invitation",title:"Roles the server actually enforces.",body:"Owner, Admin, Engineer, Operator, Viewer — checked on every guarded route, with the same rules disabling buttons in the UI. Invitations are shareable links that expire in 7 days; owners are never invitable.",points:["Last owner can be neither demoted nor removed","Admins cannot mint peers or superiors","Invite links expire; resend or revoke any time"]},
];

function InsidePreview({tab}:{tab:typeof tabs[number]}){
 return <figure className="overflow-hidden rounded-2xl border border-sg-line bg-sg-surface">
   <img src={tab.img} width={1800} height={1074} loading="eager" decoding="async" className="w-full" alt={tab.alt}/>
   <figcaption className="font-mono flex justify-between px-4 py-2.5 text-[11px] uppercase tracking-widest text-sg-dim"><span>Real screen · live demo</span><span>demo data</span></figcaption></figure>;
}

export function LandingRedesign(){
 const tick=useTick();const[tab,setTab]=useState(tabs[0]);const[scenario,setScenario]=useState(0);const[arch,setArch]=useState(1);const[copied,setCopied]=useState(false);
 return <main className="overflow-x-clip">
  <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-sg-cyanx focus:px-4 focus:py-2 focus:text-black">Skip to content</a>
  <header className="sticky top-0 z-40 border-b border-sg-line/70 bg-sg-canvas/85 backdrop-blur">
   <nav className="mx-auto flex max-w-6xl items-center gap-6 px-5 py-3.5" aria-label="Main">
    <a href="/" className="flex items-center gap-2.5 font-bold"><span className="grid h-9 w-9 place-items-center rounded-xl bg-sg-cyanx/15 text-sg-cyanx"><Activity className="h-5 w-5"/></span>SensorGrid</a>
    <div className="ml-2 hidden gap-6 text-sm text-sg-mut md:flex"><a className="hover:text-sg-ink" href="#inside">Inside</a><a className="hover:text-sg-ink" href="#demo">Demo</a><a className="hover:text-sg-ink" href="#how">How it works</a><a className="hover:text-sg-ink" href="#faq">FAQ</a></div>
    <div className="ml-auto flex items-center gap-3">
     <a href={REPO} className="hidden items-center gap-2 text-sm text-sg-mut hover:text-sg-ink sm:flex"><GitBranch className="h-4 w-4"/>GitHub</a>
     <a href={DEMO} className="rounded-full bg-sg-cyanx px-4 py-2 text-sm font-semibold text-black hover:bg-white">Try live demo</a>
    </div>
   </nav>
  </header>

  <div id="main" className="sg-gridbg">
   <section className="mx-auto max-w-7xl px-5 pb-14 pt-16 text-center md:pt-24">
    <div className="sg-rise"><Chip>Self-hosted · No cloud · No account</Chip></div>
    <h1 className="sg-rise mx-auto mt-6 max-w-4xl text-5xl font-black leading-[1.02] tracking-tight md:text-7xl" style={{animationDelay:".08s"}}>Connect. Observe.<br/><span className="text-sg-cyanx">Automate.</span></h1>
    <p className="sg-rise mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-sg-mut" style={{animationDelay:".16s"}}>Self-hosted IoT device intelligence — realtime telemetry, automations and alerts for your sensors, in one calm, data-first dashboard.</p>
    <div className="sg-rise mt-8 flex flex-wrap justify-center gap-3" style={{animationDelay:".24s"}}>
     <a href={DEMO} className="inline-flex items-center gap-2 rounded-full bg-sg-cyanx px-6 py-3.5 font-semibold text-black hover:bg-white"><Play className="h-4 w-4"/>Try the live demo — no signup</a>
     <a href={REPO} className="inline-flex items-center gap-2 rounded-full border border-sg-line bg-sg-surface px-6 py-3.5 font-semibold hover:border-sg-cyanx/50"><GitBranch className="h-4 w-4"/>View on GitHub</a>
    </div>
    <p className="mt-4 text-sm text-sg-dim">Simulated devices in a shared demo workspace. Free and open source — no pricing, no paid plan.</p>
    <div className="sg-rise mx-auto mt-12 max-w-7xl text-left" style={{animationDelay:".32s"}}><DashboardPreview/></div>
    <ol className="mx-auto mt-6 grid max-w-7xl gap-3 text-left text-sm text-sg-mut md:grid-cols-3">
     <li className="rounded-xl border border-sg-line bg-sg-surface/70 p-4"><b className="text-sg-cyanx">1 · Screen tour</b><br/>The preview rotates Dashboard → Devices → Telemetry → Analytics. Click the real sidebar in the preview to take over.</li>
     <li className="rounded-xl border border-sg-line bg-sg-surface/70 p-4"><b className="text-sg-cyanx">2 · Real screens</b><br/>These are screenshots from the live demo itself, running on demo data — not mockups.</li>
     <li className="rounded-xl border border-sg-line bg-sg-surface/70 p-4"><b className="text-sg-cyanx">3 · Try it live</b><br/>Open the demo and explore the real dashboard yourself — no account needed.</li>
    </ol>
   </section>
  </div>

  <div className="border-y border-sg-line bg-sg-surface/50">
   <div className="font-mono mx-auto flex max-w-6xl flex-wrap justify-center gap-x-10 gap-y-3 px-5 py-5 text-xs uppercase tracking-widest text-sg-dim">
    <span>Next.js · TypeScript</span><span>Prisma · PostgreSQL</span><span>SSE realtime</span><span>ESP32-class devices</span><span>MIT licensed</span>
   </div>
  </div>

  <Section eyebrow="What it is" title="A device. Its sensors. Their readings." sub="Three words explain the whole product. Everything else — alerts, rules, scenes, energy — is built on top of them.">
   <div className="grid gap-4 md:grid-cols-3">
    {[{icon:Cpu,t:"Device",b:"A physical thing on your network — an ESP32 in the living room, a gateway in the server room. Each device gets a digital twin and its own credential.",ex:"Living Room ESP32"},
      {icon:Gauge,t:"Sensors",b:"What the device measures: temperature, humidity, pressure, light, air quality, soil moisture. One device, many sensors.",ex:"temperature · humidity · pressure · light"},
      {icon:Waves,t:"Readings",b:"The values, streaming in over one SSE connection and kept as history you can chart, alert on and automate against.",ex:"27.6 °C · 66.8% RH · 1,010.7 hPa"}].map(x=>
     <article key={x.t} className="rounded-2xl border border-sg-line bg-sg-surface p-6">
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-sg-indigox/15 text-sg-indigox"><x.icon className="h-5 w-5"/></span>
      <h3 className="mt-4 text-xl font-bold">{x.t}</h3><p className="mt-2 leading-relaxed text-sg-mut">{x.b}</p>
      <p className="font-mono mt-4 rounded-lg bg-sg-elev px-3 py-2 text-xs text-sg-cyanx">{x.ex}</p></article>)}
   </div>
   <p className="font-mono mt-5 text-sm text-sg-dim">Locations nest the way buildings do: <span className="text-sg-mut">SensorGrid HQ → Ground Floor → Living Room</span></p>
  </Section>

  <Section id="inside" eyebrow="What's inside" title="Eleven screens. All real." sub="Pick a screen. Every preview below is an actual screenshot of the SensorGrid dashboard running on demo data — nothing generic, nothing mocked up.">
   <div className="flex flex-wrap gap-2" role="tablist" aria-label="Product areas" onKeyDown={e=>{if(e.key!=="ArrowRight"&&e.key!=="ArrowLeft")return;const i=tabs.findIndex(x=>x.id===tab.id);setTab(tabs[(i+(e.key==="ArrowRight"?1:-1)+tabs.length)%tabs.length])}}>
    {tabs.map(x=><button key={x.id} role="tab" aria-selected={tab.id===x.id} onClick={()=>setTab(x)}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium ${tab.id===x.id?"border-sg-cyanx bg-sg-cyanx text-black":"border-sg-line bg-sg-surface text-sg-mut hover:text-sg-ink"}`}>
      <x.icon className="h-4 w-4"/>{x.label}</button>)}
   </div>
   <div key={tab.id} className="sg-screenin mt-8 grid items-center gap-8 lg:grid-cols-2">
    <div><h3 className="text-2xl font-bold md:text-3xl">{tab.title}</h3><p className="mt-3 leading-relaxed text-sg-mut">{tab.body}</p>
     <ul className="mt-5 space-y-2.5">{tab.points.map(p=><li key={p} className="flex gap-2.5 text-sg-mut"><Check className="mt-0.5 h-5 w-5 shrink-0 text-sg-ok"/>{p}</li>)}</ul>
     <a href={DEMO} className="mt-6 inline-block font-semibold text-sg-cyanx hover:text-white">See it in the demo →</a></div>
    <InsidePreview tab={tab}/>
   </div>
  </Section>

  <Section id="demo" eyebrow="Live demo" title="Try it now. No account." sub="The demo seeds 8 simulated devices across a home, a greenhouse and a server room, plus demo members, scenes and masked API keys. It is a shared demo workspace — nothing you do affects real hardware.">
   <div className="grid gap-4 md:grid-cols-3" role="group" aria-label="Demo scenarios">
    {[{icon:Home,t:"Office & home",b:"Living Room ESP32, Kitchen Raspberry Pi, Bedroom Sensor Hub, Office Power Strip.",tag:"Comfort + energy",detail:"Watch comfort readings stream in, then check what the Office Power Strip costs to run — kWh × tariff, per day."},
      {icon:Leaf,t:"Greenhouse",b:"Greenhouse Monitor watching temperature and soil moisture, with a fan rule ready to fire.",tag:"Climate + automation",detail:"Soil moisture sits at 34% and temperature is climbing — the irrigation fan rule is armed and waiting for its trigger."},
      {icon:Server,t:"Server Room",b:"Server Room Gateway running hot — the alert you acknowledge in tour step two.",tag:"Alerts + thresholds",detail:"The gateway crossed 35 °C and the alert is firing. Acknowledge it and watch hysteresis close it cleanly."}].map((x,i)=>
     <button key={x.t} onClick={()=>setScenario(i)} aria-pressed={scenario===i}
      className={`rounded-2xl border p-6 text-left transition ${scenario===i?"border-sg-cyanx/60 bg-sg-cyanx/5":"border-sg-line bg-sg-surface hover:border-sg-cyanx/40"}`}>
      <span className="grid h-11 w-11 place-items-center rounded-xl bg-sg-cyanx/10 text-sg-cyanx"><x.icon className="h-5 w-5"/></span>
      <h3 className="mt-4 text-xl font-bold">{x.t}</h3><p className="mt-2 leading-relaxed text-sg-mut">{x.b}</p>
      <p className="font-mono mt-4 text-xs uppercase tracking-widest text-sg-dim">{x.tag}</p>
     </button>)}
   </div>
   <div key={scenario} className="sg-screenin mt-4 flex flex-col items-start gap-4 rounded-2xl border border-sg-line bg-sg-surface p-6 sm:flex-row sm:items-center" aria-live="polite">
    <p className="min-w-0 flex-1 leading-relaxed text-sg-mut">{["Watch comfort readings stream in, then check what the Office Power Strip costs to run — kWh × tariff, per day.","Soil moisture sits at 34% and temperature is climbing — the irrigation fan rule is armed and waiting for its trigger.","The gateway crossed 35 °C and the alert is firing. Acknowledge it and watch hysteresis close it cleanly."][scenario]}</p>
    <a href={DEMO} className="shrink-0 rounded-full bg-sg-cyanx px-5 py-2.5 text-sm font-semibold text-black hover:bg-white">Open this scenario in the demo →</a>
   </div>
   <div className="mt-4 rounded-2xl border border-sg-warn/30 bg-sg-warn/10 p-6">
    <p className="font-semibold text-sg-warn">Three things to try in the demo</p>
    <ol className="mt-3 grid gap-3 text-sg-mut md:grid-cols-3">
     <li><b className="text-sg-ink">1. Open the Server Room Gateway</b> — it is running hot, with an alert firing.</li>
     <li><b className="text-sg-ink">2. Acknowledge the alert</b> — see the alert lifecycle up close.</li>
     <li><b className="text-sg-ink">3. Apply a scene</b> — Morning, Movie, Bedtime or Away, and watch confirmations land.</li>
    </ol>
    <p className="mt-3 text-sm text-sg-dim">Shared demo workspace on simulated devices — changes are visible to other visitors and reset when the demo is reseeded.</p>
   </div>
  </Section>

  <Section id="how" eyebrow="How it works" title="From sensor to scene in three moves.">
   <div className="relative grid gap-4 md:grid-cols-3">
    {[{icon:Radio,t:"Connect",b:"Register a device — each one gets a digital twin and a credential. Locations organise the fleet: site, floor, room."},
      {icon:Activity,t:"Observe",b:"Telemetry streams over SSE — readings, status and alerts as they happen, with history kept for charts and rollups."},
      {icon:Lightbulb,t:"Automate",b:"Rules and scenes act on readings — fans, lights, notifications — on a schedule, on a threshold, or on demand."}].map((x,i)=>
     <article key={x.t} className="rounded-2xl border border-sg-line bg-sg-surface p-6">
      <p className="font-mono text-xs text-sg-dim">STEP {i+1}</p>
      <span className="mt-3 grid h-11 w-11 place-items-center rounded-xl bg-sg-indigox/15 text-sg-indigox"><x.icon className="h-5 w-5"/></span>
      <h3 className="mt-4 text-xl font-bold">{x.t}</h3><p className="mt-2 leading-relaxed text-sg-mut">{x.b}</p></article>)}
   </div>
   <div className="mt-4 rounded-2xl border border-sg-line bg-sg-surface p-5">
    <p className="font-mono text-xs uppercase tracking-widest text-sg-dim">Architecture · tap a stage</p>
    <div className="mt-4 flex flex-col items-stretch gap-2 md:flex-row md:items-center" role="group" aria-label="Architecture stages">
     {[{t:"ESP32 devices",d:"Devices report readings with their own credentials. Each one has a digital twin: desired state, reported state, command history."},
       {t:"SSE stream",d:"One Server-Sent Events connection per browser tab carries readings, status and alerts — no polling loop, no refresh button."},
       {t:"SensorGrid engine",d:"Next.js + Prisma + PostgreSQL. Rules, thresholds, scenes and energy rollups are evaluated here, on your network."},
       {t:"Alerts · Scenes · Dashboard",d:"Alerts fire once with hysteresis and cooldowns; scenes act on readings; the dashboard shows it all, calmly."}].map((x,i)=>
      <div key={x.t} className="flex flex-1 items-center gap-2">
       <button onClick={()=>setArch(i)} aria-pressed={arch===i}
        className={`flex-1 rounded-xl border px-4 py-3.5 text-sm font-semibold transition ${arch===i?"border-sg-cyanx bg-sg-cyanx/10 text-sg-cyanx":"border-sg-line bg-sg-elev text-sg-mut hover:text-sg-ink"}`}>{x.t}</button>
       {i<3&&<span className="hidden shrink-0 text-sg-cyanx md:block" aria-hidden="true">→</span>}
      </div>)}
    </div>
    <p key={arch} className="sg-screenin mt-4 leading-relaxed text-sg-mut" aria-live="polite">{["Devices report readings with their own credentials. Each one has a digital twin: desired state, reported state, command history.","One Server-Sent Events connection per browser tab carries readings, status and alerts — no polling loop, no refresh button.","Next.js + Prisma + PostgreSQL. Rules, thresholds, scenes and energy rollups are evaluated here, on your network.","Alerts fire once with hysteresis and cooldowns; scenes act on readings; the dashboard shows it all, calmly."][arch]}</p>
   </div>
  </Section>

  <Section eyebrow="Use cases" title="Where a grid earns its keep.">
   <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {[{icon:Leaf,t:"Greenhouse",b:"Soil and climate watched around the clock; fans and irrigation follow rules, not memory."},
      {icon:Server,t:"Server room",b:"Temperature thresholds with hysteresis, so one hot afternoon doesn't become forty pages."},
      {icon:Home,t:"Home",b:"Comfort sensors, presence, scenes for morning and bedtime — on your network, not a vendor cloud."},
      {icon:Zap,t:"Energy",b:"Per-device kWh × tariff shows which strip, heater or pump is quietly eating the bill."}].map(x=>
     <article key={x.t} className="rounded-2xl border border-sg-line bg-sg-surface p-6 transition hover:-translate-y-1 hover:border-sg-cyanx/40">
      <x.icon className="h-6 w-6 text-sg-cyanx"/><h3 className="mt-3 font-bold">{x.t}</h3><p className="mt-2 text-sm leading-relaxed text-sg-mut">{x.b}</p></article>)}
   </div>
  </Section>

  <section className="border-y border-sg-line bg-sg-surface/50">
   <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:py-24 lg:grid-cols-2">
    <div>
     <p className="font-mono text-xs uppercase tracking-[0.25em] text-sg-cyanx">Self-hosting</p>
     <h2 className="mt-3 text-3xl font-bold tracking-tight md:text-5xl">Runs on your network. Answers to you.</h2>
     <p className="mt-4 leading-relaxed text-sg-mut">No cloud, no account, no paid plan. SensorGrid is a Next.js app with Prisma and an SSE realtime engine — clone it, point it at a database, register your devices.</p>
     <ul className="mt-6 space-y-3 text-sg-mut">
      <li className="flex gap-2.5"><ShieldCheck className="h-5 w-5 shrink-0 text-sg-ok"/>Granular roles; organisation-scoped data</li>
      <li className="flex gap-2.5"><Link2 className="h-5 w-5 shrink-0 text-sg-ok"/>Shareable invitation links with expiring tokens — no mailer needed</li>
      <li className="flex gap-2.5"><History className="h-5 w-5 shrink-0 text-sg-ok"/>Activity log and command history for every action</li>
      <li className="flex gap-2.5"><MonitorSmartphone className="h-5 w-5 shrink-0 text-sg-ok"/>Calm, data-first dashboard that works on a phone</li>
     </ul>
    </div>
    <div className="overflow-hidden rounded-2xl border border-sg-line bg-sg-canvas">
     <div className="flex items-center border-b border-sg-line px-5 py-3"><span className="font-mono text-xs text-sg-dim">terminal · run it yourself</span>
     <button onClick={()=>{navigator.clipboard?.writeText("git clone https://github.com/razikuljoni/SensorGrid\ncd SensorGrid\npnpm install\ncp .env.example .env # set DATABASE_URL (PostgreSQL)\npnpm run db:push\npnpm run seed\npnpm run dev");setCopied(true);setTimeout(()=>setCopied(false),2000)}}
      className="font-mono ml-auto rounded-full border border-sg-line px-3 py-1 text-[11px] uppercase tracking-widest text-sg-mut transition hover:border-sg-cyanx/50 hover:text-sg-ink" aria-live="polite">{copied?"Copied ✓":"Copy"}</button></div>
     <pre className="font-mono overflow-x-auto p-5 text-sm leading-7 text-sg-mut">{`git clone https://github.com/razikuljoni/SensorGrid
cd SensorGrid
pnpm install
cp .env.example .env  # set DATABASE_URL
pnpm run db:push
pnpm run seed
pnpm run dev
`}<span className="text-sg-ok"># open http://localhost:3000</span></pre>
     <div className="border-t border-sg-line px-5 py-4 text-sm text-sg-dim">Setup details live in the <a className="text-sg-cyanx hover:text-white" href={REPO}>README on GitHub</a>.</div>
    </div>
   </div>
  </section>

  <Section id="faq" eyebrow="FAQ" title="Straight answers.">
   <div className="mx-auto max-w-3xl space-y-3">
    {[["Do I need an account to try it?","No. The live demo needs no account and no signup. Signing in is only for your own self-hosted instance."],
      ["Is the demo using real hardware?","No. Demo devices are simulated and the workspace is shared demo data. Your own instance connects real devices."],
      ["What does it cost?","Nothing. SensorGrid is free and open source under the MIT licence — there is no paid plan, no pricing page and no trial."],
      ["Where does my data go?","Nowhere off your network. SensorGrid is self-hosted: no cloud account, and your readings stay in your own database."],
      ["What devices work with it?","ESP32-class devices and gateways that report sensor readings. The demo seeds eight of them — from a Living Room ESP32 to a Server Room Gateway."],
      ["How do I add a teammate?","Invite them from Members with a role; you get a shareable link to send yourself — it expires in 7 days. There is no mailer, so nothing is emailed for you."]].map(([q,a])=>
     <details key={q} className="group rounded-2xl border border-sg-line bg-sg-surface px-6 py-5">
      <summary className="flex cursor-pointer items-center justify-between gap-4 font-semibold">{q}<ChevronDown className="h-5 w-5 shrink-0 text-sg-dim transition group-open:rotate-180"/></summary>
      <p className="mt-3 leading-relaxed text-sg-mut">{a}</p></details>)}
   </div>
  </Section>

  <section className="mx-auto max-w-6xl px-5 pb-20">
   <div className="sg-gridbg rounded-3xl border border-sg-line bg-sg-surface px-6 py-14 text-center">
    <Thermometer className="mx-auto h-8 w-8 text-sg-cyanx"/>
    <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-black tracking-tight md:text-5xl">Your sensors are already talking. Start listening.</h2>
    <p className="mx-auto mt-4 max-w-xl text-sg-mut">Open the demo, trigger an alert, run a scene. Two minutes, no account.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3">
     <a href={DEMO} className="rounded-full bg-sg-cyanx px-6 py-3.5 font-semibold text-black hover:bg-white">Try the live demo — no signup</a>
     <a href={REPO} className="rounded-full border border-sg-line px-6 py-3.5 font-semibold hover:border-sg-cyanx/50">Read the setup docs</a>
    </div>
   </div>
  </section>

  <footer className="border-t border-sg-line">
   <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-4 px-5 py-8 text-sm text-sg-dim">
    <span className="flex items-center gap-2 font-semibold text-sg-mut"><Activity className="h-4 w-4 text-sg-cyanx"/>SensorGrid</span>
    <a className="hover:text-sg-ink" href={DEMO}>Live demo</a><a className="hover:text-sg-ink" href={REPO}>GitHub</a>
    <a className="hover:text-sg-ink" href="/privacy">Privacy</a><a className="hover:text-sg-ink" href="/terms">Terms</a>
    <span className="ml-auto flex items-center gap-2"><Timer className="h-4 w-4"/>Free and open source · MIT · Built with Next.js</span>
   </div>
   <p className="mx-auto max-w-6xl px-5 pb-8 text-xs text-sg-dim">All dashboard previews on this page are real screenshots of the live SensorGrid demo, running on demo data. No real hardware, users or readings are shown.</p>
  </footer>
 </main>
}
