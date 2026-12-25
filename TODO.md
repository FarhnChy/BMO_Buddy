# BMO Fridge Buddy release checklist

## Working today

- Pi prototype verified with a DS18B20 probe and OLED at I2C address 0x3C. Temperature changes drive the face and footer.
- Local software includes terminal inventory, phone UI, SQLite backups and CSV temperature logging.
- Vercel trial includes owner sign-in, Neon storage, manual food entry, barcode lookup, food QR labels, expiration batches, search, filters, editing and removal.
- The Vercel dashboard shows Pi check-ins and sensor status separately. History covers 1 hour, 24 hours or 7 days. A gap of 3 minutes or more breaks the line.

## Field test (80-105 minutes plus overnight monitoring)

### 1. Connect the Pi (20-30 minutes)

- [x] Verified https://bmo.farhan.fyi and /api/session on December 25 after correcting the Vercel root directory.
- [ ] Power on the Pi. Run git pull --ff-only in the project directory. Check that the installed revision supports --cloud-only before using it.
- [ ] Configure BMO_CLOUD_URL and BMO_DEVICE_TOKEN in .env.cloud. Use the verified HTTPS origin and keep the token private.
- [ ] Start the uploader and check its logs. The OLED, logger and backup timer require [separate setup](docs/pi-setup.md).

~~~bash
chmod 600 .env.cloud
bash scripts/install_pi_services.sh --cloud-only
systemctl status bmo-fridge-cloud
journalctl -u bmo-fridge-cloud -n 20 --no-pager
~~~

- [ ] Sign in as the owner on your phone and confirm new readings arrive each minute.

### 2. Temperature tracking (15-20 minutes)

- [ ] Record the OLED, website and reference thermometer readings side by side. Check local timestamps and BMO expressions.
- [ ] Check latest, low and high in the 1h, 24h and 7d charts. Repeat after a full week of data.

### 3. Real groceries (15-20 minutes)

| Item | Test |
| --- | --- |
| Milk | Live barcode scan |
| Yogurt | Photo scan |
| Leftover pizza | Manual entry |
| Eggs | Edit quantity |
| Expiring food | Filter by date |

- [ ] Refresh and verify persistence. Edit an item, remove one unit and confirm the remaining quantity after reload.

### 4. Reliability (15-20 minutes)

- [ ] Run sudo systemctl stop bmo-fridge-cloud. Wait four minutes and check that the site reports offline and hides stale temperatures.
- [ ] Save a grocery while offline. Reboot the Pi and confirm uploads resume automatically and the chart shows the gap.

### 5. Overnight monitoring (15 minutes)

- [ ] Put only the sealed probe inside. Secure the cable, check the door seal and keep electronics outside.
- [ ] Confirm fresh readings and leave BMO running overnight.

### Next morning

- [ ] Review overnight history for gaps. Check service restarts and verify the local backup. Check Neon backups separately.
- [ ] Record results in README.md and TODO.md. Commit and push verified changes only.

## Additional checks

- [ ] On a real phone, try live scan, photo scan, denied camera permission, an unknown barcode, a food QR label and manual leftovers.
- [ ] Add the same food with two expiry dates. Edit one batch, remove one unit, filter, reload and verify both batches. Check expiration near local midnight.
- [ ] Choose the primary inventory. Pi, Sites and Vercel store separate data. Export first and verify counts after [migration](vercel-app/README.md#data-migration). The importer requires an empty destination.
- [ ] Verify a local backup restore in a temporary folder. Test cloud recovery separately. For local camera access, verify private HTTPS on the phone.

## Website improvements

- [ ] Separate expired and expiring-soon counts and label quantities versus batches.
- [ ] Add undo for accidental removal and make scan failures easy to correct manually.
- [ ] Add chart point inspection, Celsius display and an accessible readings table.
- [ ] Test intermittent connectivity, duplicated uploads and clock differences. Measure seven-day chart load time on mobile.

## Beta proposals

- [ ] Opt-in alerts for sustained temperature changes, missed check-ins and recovery. Suppress repeat notifications.
- [ ] Cache readings on the Pi during outages and upload them with original timestamps. Keep device status based on fresh check-ins.
- [ ] Add an expiry digest and a shopping list for depleted items.
- [ ] Trial household accounts with separate access and an edit history.

## OLED wiring

Disconnect power before changing wiring. Use physical header pin numbers and verify module labels.

| Module | 3.3 V | Ground | Data | Clock |
| --- | --- | --- | --- | --- |
| Gikfun probe adapter | 1 | 6 | 7 (GPIO4) | — |
| OLED | 17 | 9 | 3 (SDA) | 5 (SCL) |

Keep only the sealed probe inside. Secure the cable with a drip loop and check that the door seals without pinching it.

## Commands

Check sensor:

```bash
ls /sys/bus/w1/devices/28-*/w1_slave
cat /sys/bus/w1/devices/28-*/w1_slave
```

Enable 1-Wire if needed:

```bash
sudo raspi-config
sudo reboot
```

After reboot, the sensor should appear here:

```bash
ls /sys/bus/w1/devices/
```

Run main app:

```bash
cd ~/bmo_fridge_buddy
source .venv/bin/activate
python -m pip install -r requirements-rpi.txt
python bmo_fridge.py
```

Check OLED:

```bash
i2cdetect -y 1
```

Run phone web app manually:

```bash
cd ~/bmo_fridge_buddy
source .venv/bin/activate
python web_app.py
```

Install services:

```bash
cd ~/bmo_fridge_buddy
git pull --ff-only
source .venv/bin/activate
python -m pip install -r requirements-rpi.txt
bash scripts/install_pi_services.sh
```

Verify services and backups:

```bash
sudo systemctl status bmo-fridge-web bmo-fridge-monitor bmo-fridge-backup.timer
ls -lh ~/bmo_fridge_backups
```

Enable private HTTPS:

```bash
sudo tailscale up
cd ~/bmo_fridge_buddy
bash scripts/enable_tailscale_https.sh
```
