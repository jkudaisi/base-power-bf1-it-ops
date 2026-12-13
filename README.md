# BF1 IT Ops Console: Factory IT & Zebra Fleet Diagnostics (concept prototype)

An interactive, fully static prototype of an internal Industrial IT tool for a battery factory (BF1, Austin) and Texas warehouses (Houston Warehouse B, Dallas Distribution Hub).
Built by **Jedidiah Kudaisi** for the Base Power Company **Industrial IT Support Specialist** interview.

> Not affiliated with or endorsed by Base Power Company. All devices, IPs, serials, tickets and telemetry are simulated. Visitors need no API keys, accounts or backend.

## What it does

| View | Highlights |
|---|---|
| **Fleet & Station Monitor** | 16 devices: Zebra ZT411/ZD621 label printers, ZC300 badge printer, DS3678 scanners, TC52x + 5-slot cradle, MES kiosks, Catalyst IE3400 switches, Meraki MR56 APs. Each card shows Station ID, site/zone, VLAN, DHCP/static IP, MAC, uptime, health and live telemetry. You can filter by site, type and health, and search. There is a live alert stream, a **Simulate Floor Event** fault injector, and quick actions (Ping/SNMP, Calibrate Media, Remote Reboot, Swap Media, Escalate to JSM). |
| **ZPL Label Lab** (`zpl.js`) | 4 templates: pack serial (Code 128 + QR + UN3480), SSCC-18 pallet label, broken label (missing `^XZ`, `~SD35`, unterminated `^FD`), and calibration drift (`^FO` off-label, `^PR14`). The editor validates live as you type. It checks `^XA/^XZ` framing, `~SD`/`^MD` darkness (0–30, warns above 24), `^PR` speed, `^PW`/`^LL` geometry, `^FO` bounds, barcode commands (`^BC` `^BQ` `^B3`) and `^FD`/`^FS` balance. A live SVG preview renders the label. Diagnostics simulate `~JC`, `~WC` and test prints over TCP 9100. |
| **Spare Parts** | 12 critical floor spares with on-hand quantity, reorder point, lead time, bin and status. Consume/Restock buttons, one-click restock POs, and a reorder queue with "mark received". Swapping media in the Fleet Monitor uses up these spares. |
| **JSM Triage & Runbooks** | One-click escalation creates a pre-filled ticket with priority (P1 Line Down, P2 Degraded Throughput, P3 Preventive/Low Stock), station, IP/VLAN, a telemetry snapshot and an SLA countdown. Each ticket gets an interactive floor runbook (Zebra printhead, media, Wi-Fi AP, switch, scanner cradle, MES kiosk, spares). Tickets move Open → In Progress → Resolved, and resolving marks the device Healthy. |

## Run locally

```bash
cd base-power-bf1-it-ops
python3 -m http.server 8080   # then open http://localhost:8080
```
(Or just open `index.html` directly. There is no build step and nothing external to fetch.)

## Deploy (static)

- **GitHub Pages:** push the folder to a repo, then Settings → Pages → deploy from branch (root).
- **Vercel / Netlify / Cloudflare Pages:** framework "Other / none", no build command, output dir `.`

## Files

`index.html` (layout) · `styles.css` (industrial dark-ops theme) · `data.js` (simulated fleet, spares, runbooks, tickets) · `zpl.js` (ZPL tokenizer, validator, SVG renderer, Code 128 encoder) · `app.js` (state, rendering, interactions).

## Notes

- Code 128 barcodes are really encoded (subsets B/C, GS1 FNC1 for SSCC-18). The QR matrix is a deterministic visual stand-in: the finder, timing and alignment patterns are correct, but it does not hold a scannable payload.
- Times show in Austin local time (CT).
