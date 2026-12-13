/* BF1 IT Ops Console — app logic (vanilla JS, no build step, no API keys). */
(function () {
  "use strict";
  const D = window.BF1DATA, Z = window.ZPL;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const rint = (a, b) => Math.round(rnd(a, b));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const PRI = { P1: "P1 - Line Down", P2: "P2 - Degraded Throughput", P3: "P3 - Preventive/Low Stock" };
  const SLA_MIN = { P1: 60, P2: 240, P3: 2880 };
  const SITES = ["BF1 Austin", "Houston Warehouse B", "Dallas Distribution Hub"];
  const TYPE_LABEL = { printer: "Label Printer", badge: "Badge Printer", scanner: "Barcode Scanner", mobile: "Mobile Computer", dock: "Charging Dock", kiosk: "MES Kiosk", switch: "Industrial Switch", ap: "Wireless AP" };
  const TYPE_GROUP = { printer: "printers", badge: "printers", scanner: "scanners", mobile: "scanners", dock: "scanners", kiosk: "kiosks", switch: "network", ap: "network" };
  const ICON = {
    printer: '<svg viewBox="0 0 24 24"><path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/></svg>',
    badge: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6.5 16c.8-1.6 4.2-1.6 5 0M14 10h4M14 13h3"/></svg>',
    scanner: '<svg viewBox="0 0 24 24"><path d="M4 7l9-3 2 6-9 3zM9 12l2 9h3l-1-8M14 6h3M15 9h4"/></svg>',
    mobile: '<svg viewBox="0 0 24 24"><rect x="7" y="2" width="10" height="20" rx="2"/><path d="M10 5h4M9 8h6v6H9z"/></svg>',
    dock: '<svg viewBox="0 0 24 24"><path d="M3 15h18v5H3zM6 15V9h3v6M11 15V9h3v6M16 15V9h3v6"/></svg>',
    kiosk: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="12" rx="1.5"/><path d="M12 15v4M8 21h8"/></svg>',
    switch: '<svg viewBox="0 0 24 24"><rect x="2" y="8" width="20" height="8" rx="1.5"/><path d="M6 12h.01M9 12h.01M12 12h.01M15 12h.01M18 12h.01"/></svg>',
    ap: '<svg viewBox="0 0 24 24"><path d="M5 12a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0M12 19h.01M2 9a14 14 0 0 1 20 0"/></svg>'
  };
  const ctFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  const ctShort = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", minute: "2-digit", hour12: false });
  const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", month: "short", day: "numeric" });
  const nowCT = () => ctShort.format(new Date()) + " CT";
  let S;

  /* ---------------- state ---------------- */
  function init() {
    const now = Date.now();
    const devices = clone(D.devices).map((d) => Object.assign(d, { base: Object.assign({}, d.tel) }));
    S = {
      devices, spares: clone(D.spares),
      alerts: D.alerts.map((a, i) => Object.assign({}, a, { id: "a" + i, t: now - a.agoMin * 60000 })),
      tickets: [], pos: [], filters: { site: "all", type: "all", status: "all", q: "" },
      tFilter: "active", selTicket: "BF1IT-1037", nextTicket: 1041, nextPO: 2201, alertSeq: 100, busy: {}, diagBusy: false, tpl: 0
    };
    S.tickets = D.tickets.map((t) => {
      const rb = D.runbooks[t.runbook];
      const d = t.deviceId ? S.devices.find((x) => x.id === t.deviceId) : null;
      return Object.assign(clone(t), {
        created: now - t.agoMin * 60000,
        checked: rb.steps.map((_, i) => i < t.checkedCount),
        reporter: d ? "BF1 Fleet Monitor (auto-escalation)" : "Spares Tracker (threshold alert)",
        snapshot: d ? snap(d) : snapSpare(S.spares.find((s) => s.sku === t.spareSku)),
        comments: t.comments.map((c) => ({ who: c.who, text: c.text, t: now - c.agoMin * 60000 }))
      });
    });
  }
  const dev = (id) => S.devices.find((d) => d.id === id);
  const spare = (sku) => S.spares.find((s) => s.sku === sku);
  const openTicketFor = (id) => S.tickets.find((t) => t.deviceId === id && t.status !== "Resolved");
  const shortSite = (s) => s.replace("BF1 Austin", "BF1").replace("Houston Warehouse B", "Houston WH-B").replace("Dallas Distribution Hub", "Dallas Hub");
  function setTel(d, obj) { Object.assign(d.tel, obj || {}); d.base = Object.assign({}, d.tel); }
  function spStatus(s) { if (s.onHand <= Math.floor(s.threshold / 2)) return "Critical"; if (s.onHand <= s.threshold) return "Low Stock"; return "OK"; }
  const spCls = (st) => ({ OK: "ok", "Low Stock": "warn", Critical: "bad" }[st]);
  function snap(d) {
    return { station: d.id, site: d.site, zone: d.zone, model: d.model, ip: d.ip + " (" + d.ipMode + ")", vlan: d.vlan, mac: d.mac, status: d.status,
      fault: d.fault ? d.fault.code : null, telemetry: Object.fromEntries(Object.entries(d.tel).filter(([, v]) => v !== null)), captured: new Date().toISOString() };
  }
  function snapSpare(s) { return { sku: s.sku, part: s.name, location: s.location, onHand: s.onHand, reorderPoint: s.threshold, leadTimeDays: s.leadDays, status: spStatus(s), captured: new Date().toISOString() }; }

  /* ---------------- formatting ---------------- */
  function fmtUptime(sec) {
    sec = Math.max(0, Math.floor(sec));
    if (sec < 60) return sec + "s";
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d ? d + "d " + h + "h " + m + "m" : h ? h + "h " + m + "m" : m + "m " + (sec % 60) + "s";
  }
  function ago(t) { const s = (Date.now() - t) / 1000; if (s < 45) return "just now"; if (s < 3600) return Math.round(s / 60) + "m ago"; if (s < 86400) return Math.round(s / 3600) + "h ago"; return Math.round(s / 86400) + "d ago"; }
  function fmtDur(ms) {
    ms = Math.abs(ms);
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), p = (n) => String(n).padStart(2, "0");
    return h >= 24 ? Math.floor(h / 24) + "d " + p(h % 24) + ":" + p(m) + ":" + p(s) : p(h) + ":" + p(m) + ":" + p(s);
  }
  function telFmt(d, key) {
    const t = d.tel;
    switch (key) {
      case "uptime": return t.online === false ? "— offline" : fmtUptime(d.uptimeSec);
      case "rssi": return t.rssi + " dBm";
      case "mesLatency": return t.mesLatency + " ms";
      case "loss": return t.loss.toFixed(1) + "%";
      case "cpu": return t.cpu + "%";
      case "clients": return String(t.clients);
      case "chanUtil": return t.chanUtil + "%";
      case "crc": return t.crc + "/min";
      default: return String(t[key]);
    }
  }
  const tel = (d, key) => '<span data-tel="' + d.id + "|" + key + '">' + esc(telFmt(d, key)) + "</span>";

  /* ---------------- toasts & alerts ---------------- */
  function toast(msg, kind) {
    const el = document.createElement("div");
    el.className = "toast " + (kind || "info");
    el.innerHTML = msg;
    $("#toasts").appendChild(el);
    setTimeout(() => el.classList.add("out"), 3400);
    setTimeout(() => el.remove(), 3800);
  }
  function addAlert(sev, deviceId, text) {
    S.alerts.unshift({ id: "a" + S.alertSeq++, sev, deviceId, text, t: Date.now() });
    if (S.alerts.length > 60) S.alerts.length = 60;
    renderAlerts();
  }

  /* ---------------- render: header / KPIs ---------------- */
  function renderKPIs() {
    const n = S.devices.length, healthy = S.devices.filter((d) => d.status === "Healthy").length;
    const crit = S.devices.filter((d) => d.status === "Critical").length, warn = S.devices.filter((d) => d.status === "Warning").length;
    const open = S.tickets.filter((t) => t.status !== "Resolved"), p1 = open.filter((t) => t.priority === "P1").length;
    const low = S.spares.filter((s) => spStatus(s) !== "OK").length, openPO = S.pos.filter((p) => p.status !== "Received").length;
    const k = (label, val, sub, cls) => '<div class="kpi ' + cls + '"><div class="kl">' + label + '</div><div class="kv mono">' + val + '</div><div class="ks">' + sub + "</div></div>";
    $("#kpis").innerHTML = [
      k("Fleet health", Math.round((healthy / n) * 100) + "%", healthy + " / " + n + " devices healthy", healthy === n ? "ok" : crit ? "bad" : "warn"),
      k("Critical", crit, "line-impacting devices", crit ? "bad" : "ok"),
      k("Warnings", warn, "degraded / preventive", warn ? "warn" : "ok"),
      k("Open JSM tickets", open.length, p1 + " × P1 line down", p1 ? "bad" : open.length ? "warn" : "ok"),
      k("Spares at/below reorder", low, openPO + " restock PO" + (openPO === 1 ? "" : "s") + " open", low ? "warn" : "ok")
    ].join("");
    $("#tc-fleet").textContent = crit + warn ? String(crit + warn) : "";
    $("#tc-fleet").className = "tc " + (crit ? "bad" : warn ? "warn" : "");
    $("#tc-spares").textContent = low ? String(low) : "";
    $("#tc-jsm").textContent = open.length ? String(open.length) : "";
    $("#tc-jsm").className = "tc " + (p1 ? "bad" : open.length ? "warn" : "");
  }

  /* ---------------- render: fleet ---------------- */
  function filtered() {
    const f = S.filters, q = f.q.trim().toLowerCase(), rank = { Critical: 0, Warning: 1, Healthy: 2 };
    return S.devices.filter((d) => (f.site === "all" || d.site === f.site) && (f.type === "all" || TYPE_GROUP[d.type] === f.type) && (f.status === "all" || d.status === f.status) &&
      (!q || [d.id, d.name, d.model, d.zone, d.site, d.ip, d.vlan, d.mac, d.fault && d.fault.summary, TYPE_LABEL[d.type]].join(" ").toLowerCase().includes(q)))
      .sort((a, b) => rank[a.status] - rank[b.status] || SITES.indexOf(a.site) - SITES.indexOf(b.site));
  }
  function bar(label, v, mode, text) {
    if (v == null) return "";
    let cls;
    if (mode === "load") cls = v > 85 ? "bad" : v > 65 ? "warn" : "ok";
    else cls = v <= 10 ? "bad" : v <= 25 ? "warn" : "ok";
    return '<div class="bar"><span class="bl">' + label + '</span><div class="bt"><i class="' + cls + '" style="width:' + clamp(v, 2, 100) + '%"></i></div><span class="bv mono">' + (text || v + "%") + "</span></div>";
  }
  function telHTML(d) {
    const t = d.tel;
    switch (d.type) {
      case "printer":
        return bar("Printhead life", t.printhead) + (t.ribbon == null ? '<div class="bar"><span class="bl">Ribbon</span><span class="na">Direct thermal · no ribbon</span></div>' : bar("Ribbon", t.ribbon)) + bar("Label roll", t.labels) +
          '<div class="tline mono">' + t.dpi + " dpi · ~SD" + t.darkness + " · " + t.speed + " ips · fw " + t.firmware + " · head " + t.odoKm + " km</div>";
      case "badge":
        return bar("YMCKO ribbon", t.ribbon) + bar("Card hopper", t.cards) + '<div class="tline mono">' + t.prints + " badges today · fw " + t.firmware + "</div>";
      case "scanner":
        return bar("Battery", t.battery) + '<div class="tline mono">RSSI ' + tel(d, "rssi") + " · " + esc(t.cradle) + " · " + t.scans.toLocaleString() + " scans today</div>";
      case "mobile":
        return bar("Battery", t.battery) + bar("Battery health", t.batteryHealth, null, t.batteryHealth + "%") + '<div class="tline mono">RSSI ' + tel(d, "rssi") + " · " + esc(t.os) + "</div>";
      case "dock":
        return bar("Slots charging", (t.slotsOk / t.slotsTotal) * 100 > 90 ? 100 : 20, null, t.slotsOk + "/" + t.slotsTotal) + '<div class="tline mono">Input ' + t.inputW + " W · Ethernet host link up</div>";
      case "kiosk":
        return bar("CPU", t.cpu, "load", tel(d, "cpu")) + '<div class="tline mono">MES RTT ' + tel(d, "mesLatency") + " · " + esc(t.session) + "</div>";
      case "switch":
        return bar("PoE budget", t.poe, "load") + '<div class="tline mono">Ports ' + t.portsUp + "/" + t.portsTotal + " up · CRC " + tel(d, "crc") + " · " + t.tempC + "°C · " + t.os + "</div>";
      case "ap":
        return bar("Channel util", t.chanUtil, "load", tel(d, "chanUtil")) + '<div class="tline mono">Loss <b class="' + (t.loss > 3 ? "tbad" : t.loss > 1 ? "twarn" : "") + '">' + tel(d, "loss") + "</b> · " + tel(d, "clients") + " clients · " + t.channel + "</div>";
    }
    return "";
  }
  function mediaLabel(f) { const s = f.spare || ""; return s.includes("RIB") || s.includes("YMCKO") ? "Swap Ribbon" : s.includes("LBL") ? "Load Labels" : s.includes("BAT") ? "Swap Battery" : "Swap Media"; }
  function card(d) {
    const busy = S.busy[d.id];
    const st = busy === "reboot" ? "Rebooting…" : busy === "cal" ? "Calibrating…" : d.status;
    const cls = busy ? "info" : { Healthy: "ok", Warning: "warn", Critical: "bad" }[d.status];
    const t = openTicketFor(d.id);
    const btn = (act, label, extra) => '<button class="qa ' + (extra || "") + '" data-act="' + act + '" data-id="' + d.id + '"' + (busy ? " disabled" : "") + ">" + label + "</button>";
    const acts = [btn("ping", "Ping / SNMP")];
    if (d.type === "printer") acts.push(btn("calibrate", "Calibrate Media"));
    acts.push(btn("reboot", "Remote Reboot"));
    if (d.fault && d.fault.fix === "media") acts.push(btn("media", mediaLabel(d.fault), "amber"));
    if (d.status !== "Healthy") acts.push(t ? btn("ticket", "View " + t.key, "ghost") : btn("escalate", "Escalate to JSM", "danger"));
    return '<article class="dev ' + cls + '" id="dev-' + d.id + '">' +
      '<div class="dev-top"><div class="dev-ico ' + cls + '">' + ICON[d.type] + '</div><div class="dev-title"><div class="dn">' + esc(d.name) + '</div><div class="dm">' + esc(d.model) + " · " + TYPE_LABEL[d.type] + '</div></div><span class="pill ' + cls + '">' + st + "</span></div>" +
      '<div class="dev-loc"><span class="sid mono">' + d.id + "</span><span>" + esc(shortSite(d.site)) + " · " + esc(d.zone) + "</span></div>" +
      (d.fault ? '<div class="fault ' + cls + '"><b class="mono">' + d.fault.code + "</b> " + esc(d.fault.summary) + "</div>" : "") +
      '<div class="net mono"><div class="nr"><span><em>IP</em> ' + d.ip + ' <em>' + d.ipMode + '</em></span><span class="vl">' + d.vlan + '</span></div><div class="nr"><span><em>MAC</em> ' + d.mac + '</span><span><em>Up</em> ' + tel(d, "uptime") + '</span></div></div>' +
      '<div class="tel">' + telHTML(d) + "</div>" +
      (d.last ? '<div class="last mono">› ' + esc(d.last) + "</div>" : "") +
      '<div class="acts">' + acts.join("") + "</div></article>";
  }
  function renderFleet() {
    const list = filtered();
    $("#fleet-grid").innerHTML = list.map(card).join("") || '<div class="empty">No devices match these filters. <button class="qa" id="btn-clear">Clear filters</button></div>';
    $("#fleet-count").textContent = "Showing " + list.length + " of " + S.devices.length + " devices";
    $("#site-chips").innerHTML = SITES.map((s) => {
      const ds = S.devices.filter((d) => d.site === s), c = ds.filter((d) => d.status === "Critical").length, w = ds.filter((d) => d.status === "Warning").length;
      return '<button class="site-chip ' + (S.filters.site === s ? "on" : "") + '" data-site="' + s + '"><span class="sc-name">' + s + '</span><span class="sc-meta">' + ds.length + " devices</span><span class=\"sc-dots\">" +
        (c ? '<i class="d bad"></i>' + c + " crit" : "") + (w ? '<i class="d warn"></i>' + w + " warn" : "") + (!c && !w ? '<i class="d ok"></i>all healthy' : "") + "</span></button>";
    }).join("");
    renderKPIs();
  }
  function renderAlerts() {
    const active = S.devices.filter((d) => d.status !== "Healthy").length;
    $("#alert-count").textContent = active + " active";
    $("#alert-list").innerHTML = S.alerts.slice(0, 40).map((a) =>
      '<button class="al ' + a.sev + '" data-dev="' + (a.deviceId || "") + '"><i class="ad"></i><span class="ab"><span class="at">' + esc(a.text) + '</span><span class="am mono">' + ctShort.format(a.t) + " CT · " + ago(a.t) + (a.deviceId ? " · " + a.deviceId : "") + "</span></span></button>").join("");
  }
  function flash(id) { const el = $("#dev-" + CSS.escape(id)); if (el) { el.scrollIntoView({ block: "nearest", behavior: "smooth" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); } }

  /* ---------------- fleet actions ---------------- */
  function clearFault(d, why) {
    const f = d.fault;
    if (!f) return;
    setTel(d, f.fixTel);
    if (f.next) {
      d.fault = clone(f.next); d.status = f.next.status;
      addAlert(d.status === "Critical" ? "critical" : "warning", d.id, d.id + ": " + why + ". Still open: " + d.fault.summary);
      toast("<b>" + d.id + "</b> " + why + " — next: " + esc(d.fault.summary), "warn");
    } else {
      d.fault = null; d.status = "Healthy";
      addAlert("ok", d.id, d.id + " recovered — " + why);
      toast("<b>" + d.id + "</b> recovered · " + why, "ok");
    }
    const t = openTicketFor(d.id);
    if (t) t.comments.push({ who: "BF1 Fleet Monitor", t: Date.now(), text: "Device action: " + why + ". Device status is now " + d.status + "." });
    renderAll();
  }
  function snmpLine(d) {
    const t = d.tel;
    switch (d.type) {
      case "printer": return "hrPrinterStatus=idle, zbrHeadOpen=0, ribbon=" + (t.ribbon == null ? "n/a" : t.ribbon + "%");
      case "switch": return "ifOperStatus up=" + t.portsUp + ", cpu 9%, temp " + t.tempC + "°C";
      case "ap": return "clients=" + t.clients + ", loss=" + t.loss.toFixed(1) + "%";
      case "kiosk": return "hrProcessorLoad=" + t.cpu + "%";
      default: return "sysUpTime " + fmtUptime(d.uptimeSec);
    }
  }
  function doPing(d) {
    if (d.tel.online === false) {
      d.last = "Ping " + d.ip + ": 4/4 lost · SNMPv3 udp/161 timeout · " + nowCT();
      toast("<b>" + d.id + "</b> unreachable — ICMP 4/4 lost, SNMP timeout", "bad");
      addAlert("critical", d.id, d.id + " ping failed (" + d.ip + ") — no ICMP/SNMP response");
    } else {
      const ms = rnd(0.6, d.site === "BF1 Austin" ? 3.2 : 19).toFixed(1);
      const loss = d.tel.loss != null ? Math.round(d.tel.loss) : 0;
      d.last = "Ping " + ms + " ms · " + loss + "% loss · SNMPv3 " + snmpLine(d) + " · " + nowCT();
      toast("<b>" + d.id + "</b> " + ms + " ms · " + loss + "% loss · SNMP OK", loss > 2 ? "warn" : "ok");
    }
    renderFleet();
  }
  function doCalibrate(d) {
    if (d.tel.online === false) { toast("<b>" + d.id + "</b> is offline. Remote Reboot first, then calibrate.", "bad"); return; }
    S.busy[d.id] = "cal"; renderFleet();
    setTimeout(() => {
      delete S.busy[d.id];
      d.last = "~JC media calibration · gap 3.0 mm · label length " + (d.tel.dpi >= 300 ? 600 : 406) + " dots · " + nowCT();
      if (d.fault && d.fault.fix === "calibrate") clearFault(d, "media calibration (~JC) + darkness reset to ~SD22");
      else { toast("<b>" + d.id + "</b> calibration OK", "ok"); renderFleet(); }
    }, 1500);
  }
  function doReboot(d) {
    S.busy[d.id] = "reboot"; renderFleet();
    addAlert("info", d.id, d.id + " remote reboot issued (" + (d.type === "printer" ? "SGD device.reset" : d.type === "switch" ? "reload in 0" : "MDM / PoE cycle") + ")");
    setTimeout(() => {
      delete S.busy[d.id];
      d.uptimeSec = 0;
      d.last = "Reboot complete in 2.4 s · " + nowCT();
      if (d.fault && d.fault.fix === "reboot") clearFault(d, "remote reboot restored service");
      else if (d.fault) { toast("<b>" + d.id + "</b> rebooted, but " + d.fault.code + " persists. Follow the runbook or escalate.", "warn"); renderFleet(); }
      else { toast("<b>" + d.id + "</b> back online", "ok"); renderFleet(); }
    }, 2200);
  }
  function doMedia(d) {
    const f = d.fault, s = f && spare(f.spare);
    if (!s) return;
    if (s.onHand <= 0) { toast("No " + esc(s.name) + " on hand. Create a restock PO in Spare Parts.", "bad"); return; }
    consume(s, d.id);
    clearFault(d, s.name + " replaced (1 used from " + s.location + ")");
  }
  function escalate(d) {
    const ex = openTicketFor(d.id);
    if (ex) { openTicket(ex.key); return; }
    const f = d.fault || { code: "MANUAL", priority: "P3", runbook: "zebra-printhead", summary: "Manual escalation" };
    const rb = D.runbooks[f.runbook];
    const t = {
      key: "BF1IT-" + S.nextTicket++, priority: f.priority, title: shortSite(d.site) + " " + d.name + ": " + f.summary.split(" — ")[0],
      deviceId: d.id, spareSku: null, status: "Open", runbook: f.runbook, reqType: d.type === "ap" || d.type === "switch" ? "Network / Wi-Fi" : d.type === "kiosk" ? "MES / Floor app" : "Factory device",
      checked: rb.steps.map(() => false), created: Date.now(), assignee: "Industrial IT — Tier 1 (floor)", reporter: "BF1 Fleet Monitor (one-click escalation)",
      snapshot: snap(d), comments: [{ who: "BF1 Fleet Monitor", t: Date.now(), text: "Created from Fleet Monitor. Fault " + f.code + ": " + f.summary + ". Runbook attached: " + rb.title + "." }]
    };
    S.tickets.unshift(t);
    addAlert("info", d.id, t.key + " created (" + PRI[t.priority] + ") — " + d.name);
    toast("<b>" + t.key + "</b> created · " + PRI[t.priority], t.priority === "P1" ? "bad" : "warn");
    S.tFilter = "active";
    openTicket(t.key);
    renderAll();
  }
  function simulate() {
    const cands = S.devices.filter((d) => d.status === "Healthy" && !S.busy[d.id] && D.scenarios[d.type]);
    if (!cands.length) { toast("Every device already has an active fault. Resolve some first.", "warn"); return; }
    const d = cands[Math.floor(Math.random() * cands.length)];
    const list = D.scenarios[d.type], sc = clone(list[Math.floor(Math.random() * list.length)]);
    d.fault = sc; d.status = sc.status;
    if (sc.tel) setTel(d, sc.tel);
    addAlert(sc.status === "Critical" ? "critical" : "warning", d.id, shortSite(d.site) + " " + d.zone + " · " + d.model.split(" · ")[0] + ": " + sc.summary);
    toast("<b>Floor event</b> · " + d.id + ": " + esc(sc.summary), sc.status === "Critical" ? "bad" : "warn");
    renderAll();
    setTimeout(() => flash(d.id), 50);
  }

  /* ---------------- spares ---------------- */
  function consume(s, byDevice) {
    const before = spStatus(s);
    s.onHand = Math.max(0, s.onHand - 1);
    const after = spStatus(s);
    addAlert("info", byDevice || null, "Consumed 1 × " + s.name + " (" + s.sku + ") · " + s.onHand + " left at " + s.location);
    if (after !== before && after !== "OK") { addAlert(after === "Critical" ? "critical" : "warning", null, s.sku + " " + after.toLowerCase() + ": " + s.onHand + " on hand vs reorder point " + s.threshold); toast("<b>" + s.sku + "</b> is now " + after, after === "Critical" ? "bad" : "warn"); }
  }
  function createPO(s, silent) {
    if (S.pos.some((p) => p.sku === s.sku && p.status !== "Received")) return false;
    const qty = Math.max(s.packQty, s.threshold * 2 - s.onHand);
    const eta = new Date(Date.now() + s.leadDays * 86400000);
    const po = { id: "PO-" + S.nextPO++, sku: s.sku, name: s.name, qty, vendor: s.vendor, cost: qty * s.unitCost, eta, status: "Submitted", t: Date.now() };
    S.pos.unshift(po);
    addAlert("info", null, po.id + " submitted · " + qty + " × " + s.name + " from " + s.vendor + " · ETA " + dateFmt.format(eta));
    if (!silent) toast("<b>" + po.id + "</b> submitted · " + qty + " × " + esc(s.name), "ok");
    return true;
  }
  function renderSpares() {
    const crit = S.spares.filter((s) => spStatus(s) === "Critical").length, low = S.spares.filter((s) => spStatus(s) === "Low Stock").length;
    const openPOs = S.pos.filter((p) => p.status !== "Received");
    const spend = openPOs.reduce((a, p) => a + p.cost, 0);
    $("#spare-stats").innerHTML =
      '<div class="stat"><b class="mono">' + S.spares.length + '</b><span>tracked SKUs</span></div>' +
      '<div class="stat bad"><b class="mono">' + crit + '</b><span>critical</span></div>' +
      '<div class="stat warn"><b class="mono">' + low + '</b><span>low stock</span></div>' +
      '<div class="stat"><b class="mono">' + openPOs.length + '</b><span>open POs</span></div>' +
      '<div class="stat"><b class="mono">$' + spend.toLocaleString() + "</b><span>on order</span></div>";
    $("#spare-rows").innerHTML = S.spares.map((s) => {
      const st = spStatus(s), cls = spCls(st);
      const onOrder = S.pos.filter((p) => p.sku === s.sku && p.status !== "Received").reduce((a, p) => a + p.qty, 0);
      const pct = clamp((s.onHand / (s.threshold * 2)) * 100, 3, 100);
      return '<tr class="' + cls + '" data-row="' + s.sku + '"><td><div class="pn">' + esc(s.name) + '</div><div class="sku mono">' + s.sku + " · " + esc(s.mfr) + "</div></td>" +
        "<td>" + esc(s.location) + '</td><td class="num"><b class="mono onhand">' + s.onHand + '</b><div class="mini"><i class="' + cls + '" style="width:' + pct + '%"></i></div></td>' +
        '<td class="num mono">' + s.threshold + '</td><td class="mono">' + s.leadDays + " d</td>" +
        '<td><span class="pill ' + cls + '">' + st + "</span>" + (onOrder ? '<div class="oo mono">+' + onOrder + " on order</div>" : "") + "</td>" +
        '<td class="racts"><button class="qa sm" data-sp="consume" data-sku="' + s.sku + '"' + (s.onHand ? "" : " disabled") + '>− Consume</button><button class="qa sm" data-sp="restock" data-sku="' + s.sku + '">+ Restock ' + s.packQty + "</button>" +
        '<button class="qa sm ' + (st !== "OK" && !onOrder ? "amber" : "") + '" data-sp="po" data-sku="' + s.sku + '"' + (onOrder ? " disabled" : "") + ">" + (onOrder ? "PO open" : "Create PO") + "</button></td></tr>";
    }).join("");
    $("#po-list").innerHTML = S.pos.length ? S.pos.map((p) =>
      '<div class="po ' + (p.status === "Received" ? "done" : "") + '"><div class="po1"><span class="mono key">' + p.id + '</span><span class="tst ' + (p.status === "Received" ? "resolved" : "progress") + '">' + p.status + '</span></div><div class="po2">' + p.qty + " × " + esc(p.name) + '</div><div class="po3 mono">' + p.sku + " · " + esc(p.vendor) + " · $" + p.cost.toLocaleString() + " · ETA " + dateFmt.format(p.eta) + "</div>" +
      (p.status !== "Received" ? '<button class="qa sm success" data-po="' + p.id + '">Mark received → add to stock</button>' : "") + "</div>").join("") :
      '<div class="empty small">No restock requests yet. Use <b>Create PO</b> on any low or critical spare, or auto-draft all critical items.</div>';
    renderKPIs();
  }

  /* ---------------- JSM ---------------- */
  function slaInfo(t) {
    const total = SLA_MIN[t.priority] * 60000, end = t.created + total;
    if (t.status === "Resolved") { const took = t.resolvedAt - t.created; return { text: took <= total ? "Met · " + fmtDur(took) : "Breached · " + fmtDur(took), cls: took <= total ? "ok" : "bad", pct: 100 }; }
    const rem = end - Date.now(), pct = clamp((rem / total) * 100, 0, 100);
    return rem < 0 ? { text: "BREACHED +" + fmtDur(-rem), cls: "bad", pct: 0 } : { text: fmtDur(rem), cls: pct < 25 ? "bad" : pct < 50 ? "warn" : "ok", pct };
  }
  const stSlug = (s) => ({ Open: "open", "In Progress": "progress", Resolved: "resolved" }[s]);
  function openTicket(key) { S.selTicket = key; const t = S.tickets.find((x) => x.key === key); if (t && t.status === "Resolved" && S.tFilter === "active") S.tFilter = "all"; switchTab("jsm"); renderTickets(); }
  function renderTickets() {
    const f = S.tFilter, pr = { P1: 0, P2: 1, P3: 2 };
    $$("[data-tf]").forEach((b) => b.classList.toggle("on", b.dataset.tf === f));
    const list = S.tickets.filter((t) => f === "all" || (f === "active" ? t.status !== "Resolved" : t.status === "Resolved"))
      .sort((a, b) => (a.status === "Resolved") - (b.status === "Resolved") || pr[a.priority] - pr[b.priority] || b.created - a.created);
    if (!S.tickets.some((t) => t.key === S.selTicket) || (list.length && !list.some((t) => t.key === S.selTicket))) S.selTicket = list[0] ? list[0].key : null;
    $("#ticket-list").innerHTML = list.map((t) => {
      const s = slaInfo(t);
      return '<button class="tk ' + (t.key === S.selTicket ? "on" : "") + '" data-ticket="' + t.key + '"><span class="tk1"><span class="pri ' + t.priority + '">' + t.priority + '</span><span class="mono key">' + t.key + '</span><span class="tst ' + stSlug(t.status) + '">' + t.status + '</span></span><span class="tk2">' + esc(t.title) + '</span><span class="tk3 mono"><span>' + (t.deviceId || t.spareSku) + '</span><span class="sla ' + s.cls + '" data-sla="' + t.key + '">' + (t.status === "Resolved" ? "" : "SLA ") + s.text + "</span></span></button>";
    }).join("") || '<div class="empty small">No tickets in this view.</div>';
    renderTicketDetail();
    renderKPIs();
  }
  function renderTicketDetail() {
    const box = $("#ticket-detail"), keepScroll = box.scrollTop;
    const t = S.tickets.find((x) => x.key === S.selTicket);
    if (!t) { box.innerHTML = '<div class="empty">Select a ticket, or escalate an unhealthy device from the Fleet Monitor.</div>'; return; }
    const rb = D.runbooks[t.runbook], done = t.checked.filter(Boolean).length, n = rb.steps.length, all = done === n;
    const d = t.deviceId ? dev(t.deviceId) : null, sp = t.spareSku ? spare(t.spareSku) : null, s = slaInfo(t);
    const field = (k, v) => '<div class="fr"><dt>' + k + "</dt><dd>" + v + "</dd></div>";
    let actions = "";
    if (t.status === "Open") actions += '<button class="qa primary" data-tact="start">Start Progress</button>';
    if (t.status === "In Progress") actions += '<button class="qa success" data-tact="resolve"' + (all ? "" : " disabled") + ">Resolve" + (d ? " & mark device Healthy" : "") + "</button>" + (all ? "" : '<span class="hint">Finish the runbook to resolve (' + done + "/" + n + ")</span>");
    if (t.status !== "Resolved") actions += '<button class="qa ghost" data-tact="handoff">Hand off to Tier 2 / OT Network</button>';
    if (t.status === "Resolved") actions += '<div class="resolved-banner">Resolved ' + ctShort.format(t.resolvedAt) + " CT · SLA " + s.text + (d ? " · " + d.id + " is " + d.status : "") + "</div>";
    box.innerHTML =
      '<div class="td-head"><div class="td-main"><div class="crumb mono">JSM · BF1 Industrial IT Service Desk · ' + t.key + "</div><h2>" + esc(t.title) + "</h2>" +
      '<div class="tags"><span class="pri ' + t.priority + '">' + PRI[t.priority] + '</span><span class="tst ' + stSlug(t.status) + '">' + t.status + '</span><span class="tag">' + esc(t.reqType) + '</span><span class="tag">Runbook attached</span></div></div>' +
      '<div class="sla-box ' + s.cls + '"><div class="sl">' + (t.status === "Resolved" ? "Resolution SLA" : "Time to SLA breach") + " · " + t.priority + " target " + (SLA_MIN[t.priority] >= 1440 ? SLA_MIN[t.priority] / 1440 + " days" : SLA_MIN[t.priority] >= 60 ? SLA_MIN[t.priority] / 60 + " h" : SLA_MIN[t.priority] + " min") + '</div><div class="sv mono" data-sla-big="' + t.key + '">' + s.text + '</div><div class="sbar"><i data-sla-bar="' + t.key + '" style="width:' + s.pct + '%"></i></div></div></div>' +
      '<div class="td-grid"><dl class="fields">' +
      (d ? field("Station ID", '<span class="mono">' + d.id + "</span>") + field("Site / Zone", esc(d.site) + " · " + esc(d.zone)) + field("IP / VLAN", '<span class="mono">' + d.ip + " (" + d.ipMode + ") · " + d.vlan + "</span>") + field("MAC", '<span class="mono">' + d.mac + "</span>") +
        field("Linked asset", '<span class="pill ' + ({ Healthy: "ok", Warning: "warn", Critical: "bad" }[d.status]) + '">' + d.status + "</span> " + esc(d.model)) :
        field("Spare SKU", '<span class="mono">' + sp.sku + "</span>") + field("Part", esc(sp.name)) + field("Location", esc(sp.location)) + field("Stock", '<span class="mono">' + sp.onHand + " on hand / reorder at " + sp.threshold + "</span> <span class=\"pill " + spCls(spStatus(sp)) + '">' + spStatus(sp) + "</span>")) +
      field("Reporter", esc(t.reporter)) + field("Assignee", esc(t.assignee)) + field("Created", ctShort.format(t.created) + " CT · " + ago(t.created)) +
      '</dl><div class="snap"><div class="h">Telemetry snapshot <small>captured at escalation</small></div><pre class="mono">' + esc(JSON.stringify(t.snapshot, null, 2)) + "</pre></div></div>" +
      '<div class="rb"><div class="rb-head"><div><span class="rb-k">Floor runbook</span> ' + esc(rb.title) + '</div><div class="rb-prog"><span class="mono">' + done + "/" + n + '</span><div class="pbar"><i style="width:' + (done / n) * 100 + '%"></i></div></div></div>' +
      '<ol class="steps">' + rb.steps.map((st, i) => '<li class="' + (t.checked[i] ? "done" : "") + '"><label><input type="checkbox" data-step="' + i + '"' + (t.checked[i] ? " checked" : "") + (t.status === "Resolved" ? " disabled" : "") + '><span class="sn mono">' + String(i + 1).padStart(2, "0") + '</span><span class="stx">' + st + "</span></label></li>").join("") + "</ol></div>" +
      '<div class="td-actions">' + actions + "</div>" +
      '<div class="activity"><div class="h">Activity</div>' + t.comments.slice().reverse().map((c) => '<div class="cm"><span class="cw">' + esc(c.who) + '</span><span class="ct mono">' + ctShort.format(c.t) + " CT</span><div>" + esc(c.text) + "</div></div>").join("") +
      (t.status !== "Resolved" ? '<div class="note-row"><input id="note-in" placeholder="Add a work note for the next shift…" maxlength="280"><button class="qa" data-tact="note">Add note</button></div>' : "") + "</div>";
    box.scrollTop = keepScroll;
  }
  function ticketAction(a) {
    const t = S.tickets.find((x) => x.key === S.selTicket);
    if (!t) return;
    const now = Date.now();
    if (a === "start") { t.status = "In Progress"; t.comments.push({ who: "Floor Tech", t: now, text: "Status: Open → In Progress. Working the attached runbook." }); toast("<b>" + t.key + "</b> → In Progress", "info"); }
    if (a === "handoff") { t.assignee = "Tier 2 — OT Network & Controls"; t.comments.push({ who: "Floor Tech", t: now, text: "Handed off to Tier 2 with telemetry snapshot and runbook progress (" + t.checked.filter(Boolean).length + "/" + t.checked.length + " steps)." }); toast("<b>" + t.key + "</b> handed off to Tier 2", "info"); }
    if (a === "note") { const v = ($("#note-in").value || "").trim(); if (!v) return; t.comments.push({ who: "Floor Tech", t: now, text: v }); }
    if (a === "resolve") {
      if (!t.checked.every(Boolean)) return;
      t.status = "Resolved"; t.resolvedAt = now; S.tFilter = "all";
      const d = t.deviceId ? dev(t.deviceId) : null;
      if (d) {
        let f = d.fault; while (f) { setTel(d, f.fixTel); f = f.next; }
        d.fault = null; d.status = "Healthy"; d.last = "Resolved via " + t.key + " · " + nowCT();
        addAlert("ok", d.id, t.key + " resolved — " + d.name + " marked Healthy");
      } else addAlert("ok", null, t.key + " resolved — " + t.title);
      t.comments.push({ who: "Floor Tech", t: now, text: "Status: In Progress → Resolved. All runbook steps done" + (d ? "; " + d.id + " marked Healthy." : ".") });
      toast("<b>" + t.key + "</b> resolved" + (d ? " · " + d.id + " is Healthy" : ""), "ok");
    }
    renderAll();
  }

  /* ---------------- ZPL Label Lab ---------------- */
  let zDeb = null;
  function zplRun() {
    const src = $("#zpl-editor").value, dpi = +$("#zpl-dpi").value, st = $("#zpl-stock").value.split("x").map(Number);
    const a = Z.analyze(src, { dpi, stockW: st[0], stockH: st[1] });
    S.zpl = a;
    $("#label-svg").innerHTML = Z.render(a);
    $("#label-dims").textContent = (a.W / dpi).toFixed(2) + "″ × " + (a.H / dpi).toFixed(2) + "″ · " + dpi + " dpi · " + a.W + "×" + a.H + " dots · ~SD" + a.darkness + (a.pr != null ? " · " + a.pr + " ips" : "");
    const lines = src.split("\n");
    const errLines = new Set(a.issues.filter((i) => i.sev === "error").map((i) => i.line)), warnLines = new Set(a.issues.filter((i) => i.sev === "warn").map((i) => i.line));
    $("#gutter").innerHTML = lines.map((_, i) => '<span class="' + (errLines.has(i + 1) ? "ge" : warnLines.has(i + 1) ? "gw" : "") + '">' + (i + 1) + "</span>").join("");
    $("#zpl-meta").textContent = lines.length + " lines · " + new TextEncoder().encode(src).length + " bytes";
    const sum = a.errors ? '<div class="vsum bad"><b>' + a.errors + " error" + (a.errors > 1 ? "s" : "") + "</b> · " + a.warnings + " warning" + (a.warnings === 1 ? "" : "s") + " — blocked from production send</div>" :
      a.warnings ? '<div class="vsum warn"><b>Valid with ' + a.warnings + " warning" + (a.warnings > 1 ? "s" : "") + "</b> · printable, review before go-live</div>" : '<div class="vsum ok"><b>Valid ZPL</b> · ready to print on BF1 Zebra fleet</div>';
    const tag = { error: "ERROR", warn: "WARN", info: "INFO", ok: "PASS" };
    $("#zpl-issues").innerHTML = sum + '<ul class="iss-list">' + a.issues.map((i) => '<li class="iss ' + i.sev + '" data-line="' + i.line + '"><span class="sev">' + tag[i.sev] + '</span><span class="ln mono">L' + i.line + '</span><span class="im">' + esc(i.msg) + (i.fix ? "<small>Fix: " + esc(i.fix) + "</small>" : "") + "</span></li>").join("") + "</ul>";
    $("#lab-state").className = "pill " + (a.errors ? "bad" : a.warnings ? "warn" : "ok");
    $("#lab-state").textContent = a.errors ? "Blocked" : a.warnings ? "Warnings" : "Valid";
  }
  function loadTemplate(i) {
    const t = Z.templates[i];
    S.tpl = i;
    $("#zpl-editor").value = t.zpl;
    $("#zpl-dpi").value = String(t.dpi);
    $("#zpl-stock").value = t.stock;
    $$("[data-tpl]").forEach((b) => b.classList.toggle("on", +b.dataset.tpl === i));
    $("#zpl-editor").scrollTop = 0;
    zplRun();
  }
  function selectLine(n) {
    const ta = $("#zpl-editor"), lines = ta.value.split("\n");
    let start = 0;
    for (let i = 0; i < n - 1 && i < lines.length; i++) start += lines[i].length + 1;
    ta.focus();
    ta.setSelectionRange(start, start + (lines[n - 1] || "").length);
    ta.scrollTop = Math.max(0, (n - 4) * 19);
    $("#gutter").scrollTop = ta.scrollTop;
  }
  function stamp() { const d = new Date(); return ctFmt.format(d) + "." + String(d.getMilliseconds()).padStart(3, "0"); }
  function dlog(text, cls) {
    const el = $("#diag-log");
    const row = document.createElement("div");
    row.className = "lg " + (cls || "");
    row.innerHTML = '<span class="ts">' + stamp() + "</span> " + text;
    el.appendChild(row);
    el.scrollTop = el.scrollHeight;
  }
  function seq(steps, done) {
    S.diagBusy = true; $$("[data-diag]").forEach((b) => (b.disabled = true));
    let i = 0;
    const next = () => {
      if (i >= steps.length) { S.diagBusy = false; $$("[data-diag]").forEach((b) => (b.disabled = false)); if (done) done(); return; }
      const [delay, text, cls] = steps[i++];
      setTimeout(() => { dlog(text, cls); next(); }, delay);
    };
    next();
  }
  function diag(kind) {
    if (S.diagBusy) return;
    const p = dev($("#diag-printer").value);
    const lat = rint(3, p.site === "BF1 Austin" ? 9 : 28), off = p.tel.online === false;
    const head = [[0, "→ TCP connect <b>" + p.ip + ":9100</b> · " + p.id + " · " + p.vlan, "tx"]];
    if (off) {
      seq(head.concat([[1600, "✖ connect timeout after 3000 ms. Printer offline: check the switchport and power, then Remote Reboot from Fleet Monitor.", "err"]]));
      return;
    }
    head.push([lat * 10, "✓ socket open in " + lat + " ms", "ok"]);
    if (kind === "jc") {
      seq(head.concat([[120, "→ <b>~JC</b> (set media sensor calibration) · 3 bytes", "tx"], [700, "… feeding media · measuring gap / black-mark sensor", ""],
        [900, "← calibrated · label length " + (p.tel.dpi >= 300 ? 600 : 406) + " dots · gap 3.0 mm · sensor threshold 52 · media " + (p.tel.ribbon == null ? "direct thermal" : "thermal transfer"), "rx"],
        [200, "✓ ~JC complete · round trip " + (lat * 2 + 1720) + " ms", "ok"]]), () => {
        p.last = "~JC media calibration via Label Lab · " + nowCT();
        if (p.fault && p.fault.fix === "calibrate") clearFault(p, "media calibration (~JC) from Label Lab + darkness reset to ~SD22"); else renderFleet();
      });
    } else if (kind === "wc") {
      const t = p.tel;
      seq(head.concat([[120, "→ <b>~WC</b> (print configuration label) · 3 bytes", "tx"], [600, "← PRINTER CONFIGURATION · " + p.model, "rx"],
        [80, "&nbsp;&nbsp;DARKNESS " + t.darkness + ".0 · PRINT SPEED " + t.speed + " IPS · RESOLUTION " + t.dpi + " DPI · PRINT WIDTH " + (t.dpi >= 300 ? 1248 : 832), "rx"],
        [80, "&nbsp;&nbsp;FIRMWARE " + t.firmware + " · HEAD ODOMETER " + t.odoKm + " km · RIBBON " + (t.ribbon == null ? "N/A" : t.ribbon + "%") + " · LABELS " + t.labels + "%", "rx"],
        [80, "&nbsp;&nbsp;IP " + p.ip + " (" + p.ipMode.toUpperCase() + ") · MAC " + p.mac + " · PORT 9100 · SWITCHPORT VLAN " + p.vlan, "rx"],
        [150, "✓ configuration label printed", "ok"]]));
    } else {
      const a = S.zpl, bytes = new TextEncoder().encode($("#zpl-editor").value).length;
      if (a.errors) { dlog("✖ BLOCKED: the validator found " + a.errors + " error" + (a.errors > 1 ? "s" : "") + ". Fix them before sending to a production printer.", "err"); return; }
      const warnFault = p.fault ? "⚠ printed, but " + p.fault.code + " is active: " + esc(p.fault.summary) : null;
      seq(head.concat([[100, "→ sent " + bytes + " bytes (ZPL II ^XA…^XZ, " + Z.templates[S.tpl].name + ")", "tx"], [260, "→ <b>~HS</b> host status query", "tx"],
        [lat * 8, "← ~HS 030,0,0," + String(a.W).padStart(4, "0") + ",000,0,0,0,000,0,0,0 · paper OK · ribbon " + (p.tel.ribbon == null ? "n/a" : "OK") + " · head closed · buffer empty", "rx"],
        [500, warnFault || "✓ label printed on " + p.name + " · 1 of 1 · round trip " + (lat * 18 + 860) + " ms", warnFault ? "warn" : "ok"]]), () => {
        if (p.tel.labels != null) setTel(p, { labels: Math.max(0, p.tel.labels - 1) });
        p.last = "Test label from Label Lab · " + nowCT();
        renderFleet();
      });
    }
  }
  function fillPrinterSelect() {
    const sel = $("#diag-printer"), cur = sel.value;
    sel.innerHTML = S.devices.filter((d) => d.type === "printer").map((d) => '<option value="' + d.id + '">' + d.id + " · " + d.model.split(" · ")[0].replace("Zebra ", "") + " · " + d.ip + (d.status !== "Healthy" ? " · " + d.status.toUpperCase() : "") + "</option>").join("");
    sel.value = cur || "BF1-EOL-PRN-01";
  }

  /* ---------------- tabs & wiring ---------------- */
  function switchTab(name) {
    if (!["fleet", "zpl", "spares", "jsm"].includes(name)) name = "fleet";
    S.tab = name;
    $$(".view").forEach((v) => (v.hidden = v.id !== "view-" + name));
    $$("#tabs [data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === name));
    if (location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
    if (name === "zpl") zplRun();
  }
  function renderAll() { renderFleet(); renderAlerts(); renderSpares(); renderTickets(); fillPrinterSelect(); }

  function wire() {
    document.addEventListener("click", (e) => {
      const el = e.target.closest("button, li.iss");
      if (!el) return;
      const ds = el.dataset;
      if (ds.tab) return switchTab(ds.tab);
      if (ds.act) { const d = dev(ds.id); if (!d) return; return ({ ping: doPing, calibrate: doCalibrate, reboot: doReboot, media: doMedia, escalate })[ds.act] ? ({ ping: doPing, calibrate: doCalibrate, reboot: doReboot, media: doMedia, escalate })[ds.act](d) : ds.act === "ticket" && openTicketFor(d.id) && openTicket(openTicketFor(d.id).key); }
      if (ds.site) { S.filters.site = S.filters.site === ds.site ? "all" : ds.site; $("#f-site").value = S.filters.site; return renderFleet(); }
      if (ds.dev !== undefined && el.classList.contains("al")) {
        if (!ds.dev) return;
        S.filters = { site: "all", type: "all", status: "all", q: ds.dev };
        $("#f-q").value = ds.dev; $("#f-site").value = "all"; $("#f-type").value = "all"; $("#f-status").value = "all";
        switchTab("fleet"); renderFleet(); return setTimeout(() => flash(ds.dev), 30);
      }
      if (ds.ticket) { S.selTicket = ds.ticket; return renderTickets(); }
      if (ds.tf) { S.tFilter = ds.tf; return renderTickets(); }
      if (ds.tact) return ticketAction(ds.tact);
      if (ds.sp) {
        const s = spare(ds.sku);
        if (ds.sp === "consume") consume(s);
        if (ds.sp === "restock") { s.onHand += s.packQty; addAlert("info", null, "Restocked " + s.packQty + " × " + s.name + " → " + s.onHand + " on hand"); toast("<b>" + s.sku + "</b> +" + s.packQty + " → " + s.onHand + " on hand", "ok"); }
        if (ds.sp === "po") createPO(s);
        return renderAll();
      }
      if (ds.po) {
        const p = S.pos.find((x) => x.id === ds.po), s = spare(p.sku);
        p.status = "Received"; s.onHand += p.qty;
        addAlert("ok", null, p.id + " received · +" + p.qty + " × " + s.name + " (" + s.onHand + " on hand)");
        toast("<b>" + p.id + "</b> received · " + s.sku + " now " + s.onHand, "ok");
        return renderAll();
      }
      if (ds.tpl !== undefined) return loadTemplate(+ds.tpl);
      if (ds.diag) return diag(ds.diag);
      if (el.classList.contains("iss")) return selectLine(+ds.line);
      if (el.id === "btn-sim") return simulate();
      if (el.id === "btn-reset") { init(); S.filters = { site: "all", type: "all", status: "all", q: "" }; ["#f-site", "#f-type", "#f-status"].forEach((s) => ($(s).value = "all")); $("#f-q").value = ""; $("#diag-log").innerHTML = ""; renderAll(); loadTemplate(0); toast("Demo reset to the shift-start snapshot", "info"); return; }
      if (el.id === "btn-clear") { S.filters = { site: "all", type: "all", status: "all", q: "" }; ["#f-site", "#f-type", "#f-status"].forEach((s) => ($(s).value = "all")); $("#f-q").value = ""; return renderFleet(); }
      if (el.id === "btn-po-all") { let n = 0; S.spares.filter((s) => spStatus(s) === "Critical").forEach((s) => { if (createPO(s, true)) n++; }); toast(n ? "<b>" + n + "</b> restock POs drafted for critical spares" : "All critical spares already have open POs", n ? "ok" : "info"); return renderAll(); }
      if (el.id === "btn-clear-log") { $("#diag-log").innerHTML = ""; return; }
    });
    document.addEventListener("change", (e) => {
      const el = e.target;
      if (el.matches("[data-step]")) {
        const t = S.tickets.find((x) => x.key === S.selTicket);
        t.checked[+el.dataset.step] = el.checked;
        if (t.status === "Open" && el.checked) { t.status = "In Progress"; t.comments.push({ who: "BF1 Service Desk", t: Date.now(), text: "Moved Open → In Progress automatically when the technician started the runbook." }); }
        return renderTickets();
      }
      if (el.id === "f-site") S.filters.site = el.value;
      if (el.id === "f-type") S.filters.type = el.value;
      if (el.id === "f-status") S.filters.status = el.value;
      if (["f-site", "f-type", "f-status"].includes(el.id)) renderFleet();
      if (el.id === "zpl-dpi" || el.id === "zpl-stock") zplRun();
    });
    $("#f-q").addEventListener("input", (e) => { S.filters.q = e.target.value; renderFleet(); });
    $("#zpl-editor").addEventListener("input", () => { clearTimeout(zDeb); zDeb = setTimeout(zplRun, 120); });
    $("#zpl-editor").addEventListener("scroll", (e) => { $("#gutter").scrollTop = e.target.scrollTop; });
    document.addEventListener("keydown", (e) => { if (e.target.id === "note-in" && e.key === "Enter") ticketAction("note"); });
  }

  function tick(n) {
    $("#clock").textContent = "Austin " + ctFmt.format(new Date()) + " CT";
    $$("[data-sla]").forEach((el) => { const t = S.tickets.find((x) => x.key === el.dataset.sla); if (!t) return; const s = slaInfo(t); el.textContent = (t.status === "Resolved" ? "" : "SLA ") + s.text; el.className = "sla " + s.cls; });
    $$("[data-sla-big]").forEach((el) => { const t = S.tickets.find((x) => x.key === el.dataset.slaBig); if (!t) return; const s = slaInfo(t); el.textContent = s.text; el.parentElement.className = "sla-box " + s.cls; const b = $("[data-sla-bar]"); if (b) b.style.width = s.pct + "%"; });
    if (n % 3 === 0) {
      S.devices.forEach((d) => {
        if (d.tel.online === false || S.busy[d.id]) return;
        d.uptimeSec += 3;
        const t = d.tel, b = d.base;
        if (t.rssi != null) t.rssi = clamp(t.rssi + rint(-2, 2), b.rssi - 5, b.rssi + 4);
        if (t.mesLatency != null) t.mesLatency = Math.round(b.mesLatency * rnd(0.85, 1.2));
        if (t.loss != null) t.loss = +(b.loss * rnd(0.85, 1.15)).toFixed(1);
        if (t.cpu != null) t.cpu = clamp(b.cpu + rint(-6, 6), 2, 99);
        if (t.clients != null) t.clients = clamp(b.clients + rint(-3, 3), 0, 99);
        if (t.chanUtil != null) t.chanUtil = clamp(b.chanUtil + rint(-3, 3), 1, 99);
        if (t.crc != null) t.crc = b.crc ? Math.round(b.crc * rnd(0.7, 1.3)) : 0;
      });
      $$("[data-tel]").forEach((el) => { const [id, key] = el.dataset.tel.split("|"); const d = dev(id); if (d) el.textContent = telFmt(d, key); });
    }
    if (n % 20 === 0) renderAlerts();
  }

  document.addEventListener("DOMContentLoaded", () => {
    init();
    $("#tpl-row").innerHTML = Z.templates.map((t, i) => '<button class="tpl" data-tpl="' + i + '"><span class="tn">' + (i + 1) + ". " + esc(t.name) + '</span><span class="ts">' + esc(t.sub) + "</span></button>").join("");
    wire();
    renderAll();
    loadTemplate(0);
    switchTab((location.hash || "#fleet").slice(1));
    let n = 0; tick(n);
    setInterval(() => tick(++n), 1000);
  });
})();
