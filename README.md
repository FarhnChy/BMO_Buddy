# BMO Fridge Buddy

[Open BMO Fridge Buddy](https://bmo.farhan.fyi) | [Pi setup](#raspberry-pi-setup) | [Field tests](#field-tests)

The Raspberry Pi reads a DS18B20 probe and displays the temperature and expression on an OLED. Sign in as the owner for live readings.

| Normal: 35.3°F | Warm: 41.7°F | Cold: 27.5°F |
|:---:|:---:|:---:|
| <img src="docs/media/oled-normal.jpg" alt="BMO smiling at 35.3 F" width="240"> | <img src="docs/media/oled-warm.jpg" alt="BMO looking worried at 41.7 F" width="240"> | <img src="docs/media/oled-cold.jpg" alt="BMO reacting to 27.5 F" width="240"> |

[Watch the hardware recording](docs/media/bmo-hardware-demo.mov) · [See the wiring](docs/media/hardware-pi.jpg)

## Keeping track of food

The Pi can tell me how cold the fridge is. I still have to tell it what's in there.

I made a little web app for that. I can scan a carton of milk or type in "leftover rice" and add a date. If I buy another carton before I finish the first one, I can keep both dates.

You can start your own list in your browser or open the sample fridge to see how it works. The sample resets when you leave.

## How I built it

I used a Raspberry Pi 5, a waterproof DS18B20 probe and an I2C OLED. Only the probe goes inside the fridge. The Pi runs Python to read the temperature and draw BMO's face.

[Pi setup](#raspberry-pi-setup) · [Web app setup](vercel-app/README.md)

## Raspberry Pi setup

### Phone inventory and barcode scanner

The phone-friendly web app can scan a product barcode, look up its name with
Open Food Facts, save quantity and expiration date, list the fridge inventory,
remove items, and graph temperature history. Different expiration dates are
kept as separate batches even when the barcode is the same. The phone and OLED
share the same BMO mood rules. The OLED expressions have been tested on the
physical screen; the complete phone workflow still needs device validation.

The OLED reserves its screen for a blinking BMO face and one compact footer
with temperature and Cold, Normal, Warm, or No sensor status. A short closed-eye
wake-up animation plays at startup. Inventory and scan messages stay in the
phone interface and terminal. Sensor reads run separately from animation;
the probe's conversion time and physical response still limit how quickly a
temperature change appears. Warm means above the project's 40 F fridge limit.

On the Raspberry Pi:

```bash
cd ~/bmo_fridge_buddy
source .venv/bin/activate
python -m pip install -r requirements-rpi.txt
python web_app.py
```

Find the Pi's current address with `hostname -I` in another terminal, then open
`http://<PI-IP>:5000` from a phone on the same private Wi-Fi.
Manual barcode entry and the **Take photo** option work from this local page. The ZXing barcode reader is
stored in this repository, so the scanner itself loads without internet
access. Product-name lookup still needs internet and falls back to an editable
`Unknown item` name when offline. Continuous **Live scan** camera access
requires a trusted HTTPS certificate because mobile browsers block live camera
streams on insecure pages.

#### Resume after powering off

Before putting the Pi away, type `quit` at the monitor's `scan>` prompt (or
press Ctrl+C to stop a running web server), then run `sudo shutdown -h now`.
Wait for shutdown to complete before unplugging power.

When returning, power on the Pi and open a terminal:

```bash
cd ~/bmo_fridge_buddy
source .venv/bin/activate
hostname -I
python web_app.py
```

Leave that terminal running and visit `http://<PI-IP>:5000` on your phone.
The IP address can change after a reboot. To run the OLED and keep recording
temperature history too, open a second Pi terminal:

```bash
cd ~/bmo_fridge_buddy
source .venv/bin/activate
python bmo_fridge.py
```

Next device test: open the inventory page and temperature graph, add a manual
item, scan a barcode and a food QR label, then edit and remove those items.

For HTTPS, set paths to a trusted certificate and matching private key before
starting the server:

```bash
export BMO_TLS_CERT=/path/to/certificate.pem
export BMO_TLS_KEY=/path/to/private-key.pem
python web_app.py
```

Keep this development server on a trusted home network. Do not expose it
directly to the public internet; Version 2 does not yet include user accounts.

### Install as an always-on Pi service

After testing both applications manually, install the web app, hardware
monitor, and daily backup timer:

```bash
cd ~/bmo_fridge_buddy
git pull --ff-only
source .venv/bin/activate
python -m pip install -r requirements-rpi.txt
bash scripts/install_pi_services.sh
```

The installer starts both applications after every boot and immediately makes
a verified inventory backup. It then keeps 14 daily backups in
`~/bmo_fridge_backups`. Check them with:

```bash
sudo systemctl status bmo-fridge-web bmo-fridge-monitor bmo-fridge-backup.timer
ls -lh ~/bmo_fridge_backups
```

These copies protect against accidental database changes or corruption. They
remain on the same SD card, so occasionally copy the backup folder to another
computer if protection from complete SD-card failure matters.

### Private trusted HTTPS for live scanning

The recommended HTTPS option is Tailscale Serve. It keeps BMO private to your
Tailscale devices, provides a trusted certificate, and lets the web server
listen only on the Pi itself. Install Tailscale on the Pi and phone, sign both
into the same account, then run on the Pi:

```bash
sudo tailscale up
cd ~/bmo_fridge_buddy
bash scripts/enable_tailscale_https.sh
```

The command prints the private `https://...ts.net` address to open on the
phone. Do not enable Tailscale Funnel; this project is intended to remain
private rather than publicly accessible.

### Local app availability and adding your own food

The local Flask app is hosted on the Pi. Its local and Tailscale links require the
Pi to be powered on and the web service running. Installing the services starts
the app at boot; it does not make the app available while the Pi is off.
The web app can also run on a computer without sensor or OLED hardware:
install Flask and Waitress, then run `python web_app.py`. Inventory is stored
on that computer, separately from the Pi database. This local mode does not synchronize
with either hosted inventory database.

Leave Barcode blank to add produce, leftovers, or other perishables by name.
Enter quantity and an optional expiration date. Edit saved items to correct
names, quantities, or dates; remove one serving or an entire batch. Manual
entries stay separate so foods with the same name are not accidentally merged.
Dates are entered by you; ordinary product barcodes do not supply expiration dates.

Live scan and Take photo accept product barcodes and food QR labels. To make a
food QR label, encode a JSON object such as:

```json
{"name":"Leftover soup","quantity":2,"expires_on":"2026-11-15"}
```

An optional `barcode` field can contain 4 to 18 digits. Review scanned details
before saving. QR codes containing websites or other formats are rejected with
a message; scanning does not visit their links. Live camera scanning requires
trusted HTTPS (or localhost on the computer serving the app). Real-phone camera
validation is still required.

## Field tests

#### 1. Connect the Pi (20-30 minutes)

- [x] Verified https://bmo.farhan.fyi and /api/session on December 25 after correcting the Vercel root directory.
- [ ] Power on the Pi. Run git pull --ff-only in the project directory. Check that the installed revision supports --cloud-only before using it.
- [ ] Configure BMO_CLOUD_URL and BMO_DEVICE_TOKEN in .env.cloud. Use the verified HTTPS origin and keep the token private.
- [ ] Start the uploader and check its logs. The OLED, logger and backup timer require [separate setup](#raspberry-pi-setup).

~~~bash
chmod 600 .env.cloud
bash scripts/install_pi_services.sh --cloud-only
systemctl status bmo-fridge-cloud
journalctl -u bmo-fridge-cloud -n 20 --no-pager
~~~

- [ ] Sign in as the owner on your phone and confirm new readings arrive about every 15 seconds. The dashboard polls every 10 seconds while visible. The one-hour chart refreshes every 20 seconds and longer charts every minute.

For calibration, compare the probe and a trusted thermometer side by side after both stabilize. Save the difference (reference minus probe, in degrees Celsius) in `.temperature-offset-c` in the Pi project directory. Restart both services with `sudo systemctl restart bmo-fridge-monitor bmo-fridge-cloud`. The default correction is zero. Invalid values and offsets outside -5 to +5 degrees Celsius are ignored.

#### 2. Temperature tracking (15-20 minutes)

- [ ] Record the OLED, website and reference thermometer readings side by side. Check local timestamps and BMO expressions.
- [ ] Check latest, low and high in the 1h, 24h and 7d charts. Repeat after a full week of data.

#### 3. Real groceries (15-20 minutes)

| Item | Test |
| --- | --- |
| Milk | Live barcode scan |
| Yogurt | Photo scan |
| Leftover pizza | Manual entry |
| Eggs | Edit quantity |
| Expiring food | Filter by date |

- [ ] Refresh and verify persistence. Edit an item, remove one unit and confirm the remaining quantity after reload.

#### 4. Reliability (15-20 minutes)

- [ ] Run sudo systemctl stop bmo-fridge-cloud. Wait four minutes and check that the site reports offline and hides stale temperatures.
- [ ] Save a grocery while offline. Reboot the Pi and confirm uploads resume automatically and the chart shows the gap.

#### 5. Overnight monitoring (15 minutes)

- [ ] Put only the sealed probe inside. Secure the cable, check the door seal and keep electronics outside.
- [ ] Confirm fresh readings and leave BMO running overnight.

#### Next morning

- [ ] Review overnight history for gaps. Check service restarts and verify the local backup. Check Neon backups separately.
- [ ] Record results in README.md. Commit and push verified changes only.

### Additional checks

- [ ] On a real phone, try live scan, photo scan, denied camera permission, an unknown barcode, a food QR label and manual leftovers.
- [ ] Add the same food with two expiry dates. Edit one batch, remove one unit, filter, reload and verify both batches. Check expiration near local midnight.
- [ ] Choose the primary inventory. Pi, Sites and Vercel store separate data. Export first and verify counts after [migration](vercel-app/README.md#data-migration). The importer requires an empty destination.
- [ ] Verify a local backup restore in a temporary folder. Test cloud recovery separately. For local camera access, verify private HTTPS on the phone.
