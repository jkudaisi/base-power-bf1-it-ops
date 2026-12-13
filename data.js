/* BF1 IT Ops Console — SIMULATED data only.
   No real Base Power systems, IPs, serials or tickets are referenced. */
window.BF1DATA = (function () {
  "use strict";
  const H = 3600, DAY = 86400;

  const devices = [
    { id: "BF1-CA1-PRN-01", name: "Cell Line 1 Label Printer", type: "printer", model: "Zebra ZD621 · 203 dpi", site: "BF1 Austin", zone: "Cell Assembly Line 1", vlan: "VLAN-30-OT-PRINT", ipMode: "Static", ip: "10.30.1.21", mac: "00:07:4D:5C:11:A2", uptimeSec: 19 * DAY + 4 * H, status: "Healthy",
      tel: { online: true, printhead: 88, ribbon: null, labels: 63, dpi: 203, darkness: 20, speed: 6, firmware: "V93.21.26Z", odoKm: 6.2 }, fault: null },
    { id: "BF1-L2-PRN-01", name: "Pack Line 2 Serial Label Printer", type: "printer", model: "Zebra ZT411 · 300 dpi", site: "BF1 Austin", zone: "Pack Line 2 · Serial Station", vlan: "VLAN-30-OT-PRINT", ipMode: "Static", ip: "10.30.2.21", mac: "00:07:4D:8A:21:3F", uptimeSec: 0, status: "Critical",
      tel: { online: false, printhead: 71, ribbon: 58, labels: 44, dpi: 300, darkness: 29, speed: 6, firmware: "V92.21.39Z", odoKm: 18.4 },
      fault: { code: "PRN-OFFLINE", status: "Critical", priority: "P1", runbook: "zebra-printhead", fix: "reboot",
        summary: "Offline — no response on TCP 9100; last report showed printhead darkness drift (~SD29 vs 22 baseline)",
        fixTel: { online: true },
        next: { code: "PRN-DRIFT", status: "Warning", priority: "P2", runbook: "zebra-printhead", fix: "calibrate",
          summary: "Darkness drift ~SD29 vs 22 baseline — back online, Code 128 grade C at verifier", fixTel: { darkness: 22 } } } },
    { id: "BF1-L2-PRN-03", name: "Pack Station 3 Label Printer", type: "printer", model: "Zebra ZT411 · 203 dpi", site: "BF1 Austin", zone: "Pack Line 2 · Pack Station 3", vlan: "VLAN-30-OT-PRINT", ipMode: "Static", ip: "10.30.2.23", mac: "00:07:4D:8A:23:B7", uptimeSec: 6 * DAY + 11 * H, status: "Critical",
      tel: { online: true, printhead: 64, ribbon: 6, labels: 52, dpi: 203, darkness: 22, speed: 6, firmware: "V92.21.39Z", odoKm: 24.9 },
      fault: { code: "PRN-RIBBON-LOW", status: "Critical", priority: "P2", runbook: "zebra-media", fix: "media", spare: "SP-RIB-110",
        summary: "Thermal ribbon critically low — 6% (~140 labels left at current takt)", fixTel: { ribbon: 100 } } },
    { id: "BF1-EOL-PRN-01", name: "EOL Test Label Printer", type: "printer", model: "Zebra ZT411 · 300 dpi", site: "BF1 Austin", zone: "EOL Test · Bay 2", vlan: "VLAN-30-OT-PRINT", ipMode: "Static", ip: "10.30.3.21", mac: "00:07:4D:8A:31:0C", uptimeSec: 27 * DAY + 2 * H, status: "Healthy",
      tel: { online: true, printhead: 92, ribbon: 74, labels: 81, dpi: 300, darkness: 22, speed: 5, firmware: "V92.21.39Z", odoKm: 3.8 }, fault: null },
    { id: "BF1-CA1-SCN-01", name: "Cell Line 1 Cordless Scanner", type: "scanner", model: "Zebra DS3678-SR", site: "BF1 Austin", zone: "Cell Assembly Line 1", vlan: "VLAN-50-WLAN", ipMode: "DHCP", ip: "10.50.1.114", mac: "84:24:8D:3E:19:C4", uptimeSec: 3 * DAY + 7 * H, status: "Healthy",
      tel: { online: true, battery: 78, rssi: -54, cradle: "CR3678 · paired", scans: 1284 }, fault: null },
    { id: "BF1-L2-DOCK-01", name: "Pack Line 2 Charging Cradle", type: "dock", model: "Zebra TC52x 5-Slot Ethernet Cradle", site: "BF1 Austin", zone: "Pack Line 2 · Team Lead Desk", vlan: "VLAN-40-MES", ipMode: "DHCP", ip: "10.40.2.61", mac: "00:A0:F8:6B:44:12", uptimeSec: 41 * DAY, status: "Warning",
      tel: { online: true, slotsOk: 4, slotsTotal: 5, inputW: 61 },
      fault: { code: "DOCK-SLOT", status: "Warning", priority: "P3", runbook: "scanner-cradle", fix: "reboot",
        summary: "Slot 3 not charging — device/cradle handshake failure", fixTel: { slotsOk: 5, inputW: 74 } } },
    { id: "BF1-L2-KSK-02", name: "Pack Line 2 MES Kiosk", type: "kiosk", model: "Floor MES Kiosk · Win 11 IoT LTSC", site: "BF1 Austin", zone: "Pack Line 2 · Station 2", vlan: "VLAN-40-MES", ipMode: "Static", ip: "10.40.2.30", mac: "D0:46:0C:7A:52:91", uptimeSec: 8 * DAY + 3 * H, status: "Healthy",
      tel: { online: true, cpu: 31, mesLatency: 84, session: "Op 0412 · Traveler BP1-2612-0048xx" }, fault: null },
    { id: "BF1-EOL-KSK-01", name: "EOL Test MES Kiosk", type: "kiosk", model: "Floor MES Kiosk · Win 11 IoT LTSC", site: "BF1 Austin", zone: "EOL Test · Bay 2", vlan: "VLAN-40-MES", ipMode: "Static", ip: "10.40.3.30", mac: "D0:46:0C:7A:61:0E", uptimeSec: 13 * DAY + 9 * H, status: "Healthy",
      tel: { online: true, cpu: 46, mesLatency: 97, session: "Op 0417 · EOL cycle test" }, fault: null },
    { id: "BF1-RCV-BDG-01", name: "Receiving Badge Printer", type: "badge", model: "Zebra ZC300", site: "BF1 Austin", zone: "Receiving Dock · Security Desk", vlan: "VLAN-30-OT-PRINT", ipMode: "Static", ip: "10.30.4.40", mac: "00:07:4D:C3:00:5A", uptimeSec: 22 * DAY, status: "Healthy",
      tel: { online: true, ribbon: 47, cards: 66, prints: 38, firmware: "V11.1.4" }, fault: null },
    { id: "BF1-L2-SW-01", name: "Pack Line 2 IDF Switch", type: "switch", model: "Cisco Catalyst IE3400", site: "BF1 Austin", zone: "Pack Line 2 · IDF-2", vlan: "VLAN-10-NETMGMT", ipMode: "Static", ip: "10.10.2.2", mac: "70:B3:17:2E:9A:01", uptimeSec: 63 * DAY + 5 * H, status: "Healthy",
      tel: { online: true, portsUp: 22, portsTotal: 26, poe: 58, crc: 0, tempC: 41, os: "IOS-XE 17.12" }, fault: null },
    { id: "BF1-RCV-AP-02", name: "Receiving Dock AP-02", type: "ap", model: "Cisco Meraki MR56", site: "BF1 Austin", zone: "Receiving Dock", vlan: "VLAN-50-WLAN", ipMode: "Static", ip: "10.10.4.12", mac: "0C:8D:DB:71:4E:22", uptimeSec: 18 * DAY + 6 * H, status: "Healthy",
      tel: { online: true, clients: 19, loss: 0.2, chanUtil: 31, channel: "5 GHz · ch 149" }, fault: null },
    { id: "HOU-B-AP-04", name: "Warehouse B AP-04", type: "ap", model: "Cisco Meraki MR56", site: "Houston Warehouse B", zone: "High-bay Aisles 4–6", vlan: "VLAN-50-WLAN", ipMode: "Static", ip: "10.11.0.14", mac: "0C:8D:DB:72:10:9F", uptimeSec: 9 * DAY + 2 * H, status: "Warning",
      tel: { online: true, clients: 41, loss: 8.4, chanUtil: 78, channel: "5 GHz · ch 44" },
      fault: { code: "AP-LOSS", status: "Warning", priority: "P2", runbook: "wlan-ap", fix: "ticket",
        summary: "Packet loss 8.4% · channel util 78% — scanner roaming drops in high-bay aisles", fixTel: { loss: 0.3, chanUtil: 34 } } },
    { id: "HOU-B-PRN-02", name: "Outbound Dock 7 Printer", type: "printer", model: "Zebra ZD621 · 203 dpi", site: "Houston Warehouse B", zone: "Outbound Dock 7", vlan: "VLAN-30-OT-PRINT", ipMode: "DHCP", ip: "10.31.0.22", mac: "00:07:4D:5C:2F:E8", uptimeSec: 4 * DAY + 20 * H, status: "Warning",
      tel: { online: true, printhead: 81, ribbon: null, labels: 9, dpi: 203, darkness: 21, speed: 6, firmware: "V93.21.26Z", odoKm: 9.7 },
      fault: { code: "PRN-LABEL-LOW", status: "Warning", priority: "P3", runbook: "zebra-media", fix: "media", spare: "SP-LBL-46",
        summary: "4×6\" label roll at 9% — outbound dock will stall within the hour", fixTel: { labels: 100 } } },
    { id: "HOU-B-SCN-03", name: "Warehouse B Cordless Scanner", type: "scanner", model: "Zebra DS3678-SR", site: "Houston Warehouse B", zone: "Inbound Receiving", vlan: "VLAN-50-WLAN", ipMode: "DHCP", ip: "10.51.0.87", mac: "84:24:8D:3F:02:7A", uptimeSec: 1 * DAY + 15 * H, status: "Healthy",
      tel: { online: true, battery: 64, rssi: -61, cradle: "CR3678 · paired", scans: 912 }, fault: null },
    { id: "DAL-HUB-SW-01", name: "Dallas Hub Core Switch", type: "switch", model: "Cisco Catalyst IE3400", site: "Dallas Distribution Hub", zone: "MDF · Cross-dock", vlan: "VLAN-10-NETMGMT", ipMode: "Static", ip: "10.12.0.2", mac: "70:B3:17:3A:00:C5", uptimeSec: 88 * DAY, status: "Healthy",
      tel: { online: true, portsUp: 18, portsTotal: 26, poe: 44, crc: 0, tempC: 38, os: "IOS-XE 17.12" }, fault: null },
    { id: "DAL-HUB-TC-02", name: "Cross-dock Mobile Computer", type: "mobile", model: "Zebra TC52x", site: "Dallas Distribution Hub", zone: "Cross-dock Receiving", vlan: "VLAN-50-WLAN", ipMode: "DHCP", ip: "10.52.0.131", mac: "94:FB:29:0A:7C:33", uptimeSec: 2 * DAY + 4 * H, status: "Warning",
      tel: { online: true, battery: 23, batteryHealth: 61, rssi: -63, os: "Android 13 · LG-13-24" },
      fault: { code: "TC-BATT-HEALTH", status: "Warning", priority: "P3", runbook: "scanner-cradle", fix: "media", spare: "SP-TC-BAT",
        summary: "Battery health 61% (< 80% replace threshold) — drains mid-shift", fixTel: { battery: 100, batteryHealth: 100 } } }
  ];

  /* Fault scenarios injected by "Simulate Floor Event" */
  const scenarios = {
    printer: [
      { code: "PRN-OFFLINE", status: "Critical", priority: "P1", runbook: "zebra-printhead", fix: "reboot", summary: "Offline — no response on TCP 9100 (line is hand-writing serials)", tel: { online: false }, fixTel: { online: true } },
      { code: "PRN-DRIFT", status: "Warning", priority: "P2", runbook: "zebra-printhead", fix: "calibrate", summary: "Print quality drift — Code 128 grade fell to C, label registration off 2 mm", tel: { darkness: 27 }, fixTel: { darkness: 22 } },
      { code: "PRN-HEAD-OPEN", status: "Critical", priority: "P1", runbook: "zebra-printhead", fix: "calibrate", summary: "HEAD OPEN / media out after jam — printer paused mid-batch" }
    ],
    badge: [{ code: "BDG-RIBBON", status: "Warning", priority: "P3", runbook: "zebra-media", fix: "media", spare: "SP-ZC-YMCKO", summary: "YMCKO ribbon low — 8% (~16 badges left)", tel: { ribbon: 8 }, fixTel: { ribbon: 100 } }],
    scanner: [
      { code: "SCN-PAIR", status: "Warning", priority: "P2", runbook: "scanner-cradle", fix: "reboot", summary: "Lost Bluetooth pairing with CR3678 cradle — scans not reaching MES", tel: { cradle: "CR3678 · NOT PAIRED" }, fixTel: { cradle: "CR3678 · paired" } },
      { code: "SCN-BATT", status: "Warning", priority: "P3", runbook: "scanner-cradle", fix: "media", spare: "SP-DS-BAT", summary: "Battery 7% — scanner will drop mid-shift", tel: { battery: 7 }, fixTel: { battery: 100 } }
    ],
    mobile: [{ code: "TC-ROAM", status: "Warning", priority: "P2", runbook: "wlan-ap", fix: "reboot", summary: "802.11r roaming failures between APs — WMS session timeouts", tel: { rssi: -77 }, fixTel: { rssi: -58 } }],
    dock: [{ code: "DOCK-SLOT", status: "Warning", priority: "P3", runbook: "scanner-cradle", fix: "reboot", summary: "Slot 2 not charging — device/cradle handshake failure", tel: { slotsOk: 4 }, fixTel: { slotsOk: 5 } }],
    kiosk: [{ code: "KSK-MES-HANG", status: "Critical", priority: "P1", runbook: "kiosk-mes", fix: "reboot", summary: "MES client frozen — operator cannot close traveler, line paused", tel: { mesLatency: 4800, cpu: 97 }, fixTel: { mesLatency: 88, cpu: 30 } }],
    switch: [{ code: "SW-CRC", status: "Critical", priority: "P1", runbook: "switch-net", fix: "ticket", summary: "Gi1/0/7 CRC errors spiking — PLC/printer uplink flapping", tel: { crc: 142 }, fixTel: { crc: 0 } }],
    ap: [{ code: "AP-LOSS", status: "Warning", priority: "P2", runbook: "wlan-ap", fix: "ticket", summary: "Packet loss 6.1% · channel util 82% — forklift-zone interference", tel: { loss: 6.1, chanUtil: 82 }, fixTel: { loss: 0.3, chanUtil: 33 } }]
  };

  const spares = [
    { sku: "SP-PH-ZT411-300", name: "ZT411 300 dpi Printhead", mfr: "Zebra P1058930-010", location: "BF1 IT Cage · Bin A-01", onHand: 2, threshold: 3, leadDays: 10, packQty: 1, unitCost: 489, vendor: "Zebra Depot" },
    { sku: "SP-PH-ZT411-203", name: "ZT411 203 dpi Printhead", mfr: "Zebra P1058930-009", location: "BF1 IT Cage · Bin A-02", onHand: 4, threshold: 2, leadDays: 10, packQty: 1, unitCost: 395, vendor: "Zebra Depot" },
    { sku: "SP-LBL-46", name: "4×6\" Direct Thermal Labels (roll)", mfr: "Zebra Z-Select 4000D", location: "Houston WH-B · Rack 4", onHand: 38, threshold: 24, leadDays: 3, packQty: 12, unitCost: 18, vendor: "Label Supply TX" },
    { sku: "SP-LBL-42", name: "4×2\" Thermal Transfer Labels (roll)", mfr: "Zebra 8000T Polyester", location: "BF1 IT Cage · Bin B-03", onHand: 14, threshold: 20, leadDays: 5, packQty: 12, unitCost: 32, vendor: "Label Supply TX" },
    { sku: "SP-RIB-110", name: "110mm × 450m Wax/Resin Ribbon", mfr: "Zebra 3200 Wax/Resin", location: "BF1 IT Cage · Bin B-01", onHand: 5, threshold: 12, leadDays: 4, packQty: 12, unitCost: 27, vendor: "Label Supply TX" },
    { sku: "SP-DS-BAT", name: "DS3678 Spare Battery", mfr: "Zebra BTRY-36IAB0E-00", location: "BF1 IT Cage · Bin C-02", onHand: 9, threshold: 8, leadDays: 7, packQty: 4, unitCost: 41, vendor: "Zebra Depot" },
    { sku: "SP-TC-BAT", name: "TC52x 4,150 mAh Battery", mfr: "Zebra BTRY-TC51-43MA1", location: "Dallas Hub · IT Locker 2", onHand: 6, threshold: 6, leadDays: 7, packQty: 4, unitCost: 58, vendor: "Zebra Depot" },
    { sku: "SP-CRD-4", name: "4-Slot Battery Charging Cradle", mfr: "Zebra SAC-TC51-4SCHG1", location: "BF1 IT Cage · Shelf D", onHand: 1, threshold: 2, leadDays: 14, packQty: 1, unitCost: 212, vendor: "Zebra Depot" },
    { sku: "SP-CAT6A-3", name: "Cat6A Shielded Patch Cable · 3 ft", mfr: "Panduit STP6X3", location: "BF1 IDF-2 · Drawer 1", onHand: 64, threshold: 40, leadDays: 2, packQty: 25, unitCost: 6, vendor: "CDW" },
    { sku: "SP-MR56", name: "Spare Meraki MR56 Access Point", mfr: "Cisco MR56-HW", location: "BF1 IT Cage · Shelf E", onHand: 2, threshold: 2, leadDays: 21, packQty: 1, unitCost: 1149, vendor: "CDW" },
    { sku: "SP-PLT-ZD621", name: "ZD621 Platen Roller", mfr: "Zebra P1112640-243", location: "Houston WH-B · IT Bin 3", onHand: 3, threshold: 2, leadDays: 10, packQty: 2, unitCost: 34, vendor: "Zebra Depot" },
    { sku: "SP-ZC-YMCKO", name: "ZC300 YMCKO Color Ribbon", mfr: "Zebra 800300-350", location: "BF1 Security Desk", onHand: 4, threshold: 3, leadDays: 6, packQty: 2, unitCost: 79, vendor: "Zebra Depot" }
  ];

  const runbooks = {
    "zebra-printhead": { title: "Zebra printhead fault / darkness drift / offline (ZT411 · ZD621)", steps: [
      "Check the front panel (PAUSED / HEAD OPEN / MEDIA OUT / ERROR) and confirm line impact with the line lead.",
      "From the station MES kiosk, ping the printer and test raw port 9100 (<code>Test-NetConnection &lt;ip&gt; -Port 9100</code>).",
      "No response? Check the switchport on the IE3400: link up, err-disabled, and access VLAN = <code>VLAN-30-OT-PRINT</code>. Then power-cycle the printer.",
      "Open the printhead, clean it with a 99% IPA pen, and look for burned dots (white voids running through barcodes).",
      "Set darkness back to baseline (<code>~SD22</code>) and speed to <code>^PR4</code>–<code>^PR6</code>, then save with <code>^JUS</code>.",
      "Run media calibration (<code>~JC</code>), print a configuration label (<code>~WC</code>), and confirm the barcode grades B or better on the verifier.",
      "Reprint the last 3 pack-serial labels from the MES queue and confirm the next station scans them.",
      "If voids remain or the head odometer is past its rated life, swap the printhead (SP-PH-ZT411-300) and record the head serial on this ticket."
    ] },
    "zebra-media": { title: "Zebra ribbon / label media replacement", steps: [
      "Check ribbon and label levels on the panel or in telemetry, and confirm the spare is in its bin (Spares tab).",
      "Let the current pack finish, then pause the printer at a label boundary.",
      "Load the ribbon ink side out (110 mm wax/resin) or the labels under the media guides, with the leading edge past the sensor.",
      "Run media calibration (<code>~JC</code>) and confirm the gap/black-mark sensor finds the label length.",
      "Print a test label and confirm both the 1D and 2D codes scan at the next station.",
      "Log the consumption in the spares tracker. If stock falls below the reorder point, raise a restock PO."
    ] },
    "wlan-ap": { title: "Wireless AP packet loss / roaming / DHCP (Meraki MR56)", steps: [
      "In the Meraki dashboard, check client count, channel utilization, and the packet-loss trend for the AP over the last 2 h.",
      "Check the AP uplink: PoE+ (802.3at) budget on the switchport, no CRC or input errors, and negotiated at 1G or higher.",
      "Confirm the <code>VLAN-50-WLAN</code> DHCP scope has free leases, and look for rogue DHCP or IP conflicts.",
      "RF check: look for co-channel interference from racking, forklifts, or a neighbor AP. Move to a clean DFS channel or lower Tx power.",
      "Walk the aisle with a TC52x and confirm 802.11r/k/v roaming without WMS session drops.",
      "Watch packet loss stay under 1% for 15 minutes before you resolve."
    ] },
    "switch-net": { title: "Industrial switch port errors / link flap (Catalyst IE3400)", steps: [
      "Run <code>show interface Gi1/0/x</code>: check CRC and input errors, the last flap time, and duplex mismatch.",
      "Reseat or replace the Cat6A shielded patch cable (SP-CAT6A-3), and check the shield/drain is bonded.",
      "Check the VLAN assignment and STP state: <code>show spanning-tree vlan 30</code> / <code>40</code>.",
      "Confirm PLC, printer, and MES reachability from the station kiosk.",
      "Clear the counters and monitor for 10 minutes. No new CRC errors means it is resolved."
    ] },
    "scanner-cradle": { title: "Scanner / mobile computer cradle pairing & battery (DS3678 · TC52x)", steps: [
      "Check the device battery and the cradle LED (solid green = charged, flashing amber = fault).",
      "Reseat the device. For DS3678, scan the pairing barcode on the cradle to re-pair.",
      "Power-cycle the cradle, then check the USB/Ethernet host link and the cradle IP on <code>VLAN-40-MES</code>.",
      "Swap the battery if its health is under 80% (SP-DS-BAT / SP-TC-BAT), then recycle the old pack in the Li-ion bin.",
      "Scan a test barcode into the MES or WMS field to confirm end-to-end data flow."
    ] },
    "kiosk-mes": { title: "Floor MES kiosk recovery", steps: [
      "Confirm which operator and traveler are affected, and photograph the error message.",
      "From the kiosk, ping the MES app server and confirm the static IP and gateway on <code>VLAN-40-MES</code>.",
      "Close and relaunch the MES client (kiosk shell), and clear the browser/app cache.",
      "Still frozen? Remote-reboot through MDM and confirm it auto-logs in to kiosk mode.",
      "Confirm the scanner and label-printer mappings are back, then complete a test traveler with the operator."
    ] },
    "spares-restock": { title: "Critical spare below reorder point", steps: [
      "Physically count the bin and correct the on-hand quantity in the tracker.",
      "Check for open POs and confirm the vendor lead time.",
      "Create the restock PO (Spares tab) and attach it to this ticket.",
      "Tell the line leads the ETA and any interim workaround (e.g. borrow from the EOL cage).",
      "Update the bin min/max label once the stock arrives."
    ] }
  };

  const alerts = [
    { sev: "critical", deviceId: "BF1-L2-PRN-01", agoMin: 3, text: "BF1 Line 2 Zebra ZT411 offline / printhead darkness drift" },
    { sev: "warning", deviceId: "HOU-B-AP-04", agoMin: 11, text: "Houston Warehouse B Meraki AP-04 packet loss 8.4%" },
    { sev: "critical", deviceId: "BF1-L2-PRN-03", agoMin: 17, text: "BF1 Pack Station 3 ribbon critically low 6%" },
    { sev: "warning", deviceId: "HOU-B-PRN-02", agoMin: 26, text: "Houston WH-B Dock 7 ZD621 label roll at 9%" },
    { sev: "warning", deviceId: "BF1-L2-DOCK-01", agoMin: 38, text: "BF1 Pack Line 2 cradle slot 3 not charging" },
    { sev: "warning", deviceId: "DAL-HUB-TC-02", agoMin: 52, text: "Dallas Hub TC52x battery health 61%, below the 80% replace threshold" },
    { sev: "ok", deviceId: "BF1-EOL-PRN-01", agoMin: 64, text: "BF1 EOL Test ZT411 media calibration (~JC) passed" }
  ];

  const tickets = [
    { key: "BF1IT-1037", priority: "P2", title: "Houston WH-B AP-04: packet loss 8.4%, scanners dropping in high-bay aisles", deviceId: "HOU-B-AP-04", status: "In Progress", runbook: "wlan-ap", reqType: "Network / Wi-Fi", agoMin: 46,
      checkedCount: 2, assignee: "Industrial IT — Tier 1 (floor)", comments: [
        { who: "BF1 Fleet Monitor", agoMin: 46, text: "Auto-created from Fleet Monitor. Fault AP-LOSS: packet loss 8.4%, channel util 78%." },
        { who: "Floor Tech", agoMin: 21, text: "Dashboard shows co-channel overlap with AP-05 on ch 44. PoE budget and uplink look clean." }
      ] },
    { key: "BF1IT-1039", priority: "P3", title: "Wax/resin ribbon stock below reorder point (5 / 12) — BF1 IT cage", spareSku: "SP-RIB-110", deviceId: null, status: "Open", runbook: "spares-restock", reqType: "Spares / Consumables", agoMin: 95,
      checkedCount: 0, assignee: "Industrial IT — Tier 1 (floor)", comments: [
        { who: "Spares Tracker", agoMin: 95, text: "Threshold alert: SP-RIB-110 on hand 5 vs reorder point 12. Lead time 4 days." }
      ] },
    { key: "BF1IT-1040", priority: "P3", title: "Dallas Hub TC52x: battery health 61%, drains mid-shift", deviceId: "DAL-HUB-TC-02", status: "Open", runbook: "scanner-cradle", reqType: "End-user device", agoMin: 52,
      checkedCount: 0, assignee: "Industrial IT — Tier 1 (Dallas)", comments: [
        { who: "BF1 Fleet Monitor", agoMin: 52, text: "Auto-created (preventive). Battery health 61%, under the 80% replace policy." }
      ] }
  ];

  return { devices, scenarios, spares, runbooks, alerts, tickets };
})();
