# BMO Fridge Buddy: Final Build TODO

## Next Pi session

- [ ] Open the updated app on a phone. Use owner sign-in for real readings. Guest mode has no chart and the demo uses sample data.
- [ ] Start the Pi and uploader. Compare the OLED, app and a separate thermometer. Check that new readings appear with the right times.
- [ ] Try the 1h, 24h and 7d views. Check the latest, low and high values as data accumulates.
- [ ] Stop the uploader and wait for offline status. Verify that inventory still works. Restart the Pi and confirm uploads resume automatically.
- [ ] Scan a packaged item with the phone camera and add homemade food by name. Reload and check both entries.
- [ ] Leave it logging overnight and look for missing readings in the morning.

## Saved session: September 7, 2026

**Update, November 8, 2026:** The hardware steps below are historical. The probe
now returns valid readings and responds to warming/cooling. The OLED is wired,
detected at `0x3C`, and running the compact animated face and temperature footer.
The user confirmed blinking and expression changes and recorded demo footage.
See the main README for the current showcase and `docs/media/` for the recording.
Next: validate the phone inventory workflow, check history, compare against a
reference thermometer, and complete extended logging. The saved setup notes
below remain for wiring context.

Paused at the user's request until the Pi power supply/cable is available.

- Gikfun pluggable probe-and-adapter kit received. Photos show the adapter's
  GND/DAT/VCC labels and onboard resistor, and the probe plugged into its socket.
- Three female-to-female jumpers connected directly from adapter to Pi:
  blue VCC to physical pin 1 (3.3 V), black GND to physical pin 6, and white
  DAT to physical pin 7 (GPIO4).
- Wiring appears consistent in the photos; connector housings partly obscure
  the Pi pins. No powered sensor test has been performed.
- OLED is not connected. No breadboard or separate resistor is used.

**Resume here when power is available:** With the Pi still unplugged, confirm
  the three connections above have not shifted. Power up, open a terminal on
  the Pi, run `sudo raspi-config`, and enable Interface Options -> 1-Wire.
  Reboot, then run:

```bash
cat /sys/bus/w1/devices/28-*/w1_slave
```

Check for `YES` and a sensible room-temperature value (`t=22500` means 22.5 C).
If the device is missing, troubleshoot before adding the OLED; unplug power
before changing any wiring. Once the sensor works, connect/test the OLED,
verify BMO/logging/inventory, position the probe in the fridge, and verify
services/backups and several hours of logging. Allow roughly 1.5-3 hours of
remaining hands-on work if testing goes smoothly, plus the logging period.

## Historical weekend restart instructions

Start with the temperature sensor only. Do not wire the OLED or install
services until the DS18B20 probe is reading real values from the Pi.

Target outcome for the first session:

- Pi detects a `28-...` 1-Wire device.
- `cat /sys/bus/w1/devices/28-*/w1_slave` ends with `YES`.
- The same output includes `t=...`.
- `python bmo_fridge.py` shows a real Fahrenheit temperature instead of
  `No sensor`.
- `temperature_log.csv` gets new rows after the app runs.

Suggested order:

1. Inspect the Gikfun adapter labels and confirm whether it has a pull-up
   resistor.
2. Wire only the DS18B20 adapter to 3.3V, GND, and GPIO4.
3. Enable 1-Wire, reboot, and prove the sensor from `/sys/bus/w1/devices`.
4. Run the app and confirm logging.
5. Put only the sealed metal probe in the fridge for 10 to 15 minutes and
   confirm the reading moves toward fridge range.

Stop before moving on if the Pi does not show a `28-...` device. That means the
issue is wiring, 1-Wire config, the adapter, or the probe, not the app code.

## Implementation and hardware progress

- [x] Raspberry Pi boots and its fan issue is resolved.
- [x] Project repository exists on GitHub.
- [x] Code is cloned onto the Raspberry Pi.
- [x] Python virtual environment and project dependencies are installed.
- [x] `bmo_fridge.py` runs in terminal mode without hardware connected.
- [x] Invalid expiration dates now prompt again.
- [x] Closed terminal input now requests a clean application shutdown.
- [x] Phone-friendly inventory web app supports barcode lookup, expiration dates, quantities, and removal.
- [x] Phone scanner supports live camera scanning over HTTPS and a barcode-photo fallback.
- [x] Inventory editing and expiration filters are implemented.
- [x] Barcode recognition is bundled for offline use.
- [x] Automatic startup, verified daily backups, and private HTTPS setup are implemented.
- [x] Read-only temperature graphs and shared phone/OLED BMO moods are implemented.
- [x] Verify temperature expressions and the revised layout on the physical OLED.
- [ ] Install and verify the automatic services and HTTPS flow on the Raspberry Pi and phone.
- [x] Receive and inspect the OLED screens and original bare-wire DS18B20 probes.
- [x] Receive Gikfun pluggable probe kit; inspect visible labels, connector, and onboard resistor in photos.
- [x] Connect the probe and adapter to the Pi with three female-to-female jumpers (photo review only).
- [x] Power on, enable 1-Wire, and test the temperature sensor.
- [x] Connect and test the OLED.
- [ ] Test the full inventory workflow and finish the physical build.

## Finish Checklist (original procedure)

1. **Inspect the Gikfun DS18B20 kit**
   - [ ] Pi is shut down and unplugged.
   - [ ] Photograph the probe plug, adapter labels, and both sides of the adapter.
   - [ ] Confirm the adapter has an onboard pull-up resistor.
   - [ ] Use the labels printed on the adapter, not assumed wire order.

2. **Connect and prove the temperature probe**
   - [ ] Plug the probe into the adapter.
   - [ ] Wire adapter `VCC`/`+` to Pi physical pin `1` / `3.3V`.
   - [ ] Wire adapter `GND`/`-` to Pi physical pin `6` / `GND`.
   - [ ] Wire adapter `DATA`/`S` to Pi physical pin `7` / `GPIO4`.
   - [ ] Enable 1-Wire with `sudo raspi-config`, then reboot.
   - [ ] Confirm a `28-...` device appears.
   - [ ] Confirm the sensor readout says `YES` and includes `t=`.
   - [ ] If no `28-...` device appears, re-check adapter labels, jumper wires,
         and that 1-Wire is enabled before changing Python code.

3. **Run the main app with the real probe**
   - [ ] Start `bmo_fridge.py`.
   - [ ] Confirm terminal shows a real Fahrenheit temperature, not `No sensor`.
   - [ ] Confirm `temperature_log.csv` gets new rows.
   - [ ] Put the metal probe in the fridge for 10 to 15 minutes and confirm the reading moves toward fridge range.

4. **Connect and prove the OLED**
   - [ ] Shut down and unplug the Pi before wiring.
   - [ ] Wire OLED `VCC` to Pi physical pin `17` / `3.3V`.
   - [ ] Wire OLED `GND` to Pi physical pin `9` / `GND`.
   - [ ] Wire OLED `SDA` to Pi physical pin `3` / `GPIO2`.
   - [ ] Wire OLED `SCL` to Pi physical pin `5` / `GPIO3`.
   - [ ] Enable I2C with `sudo raspi-config`, then reboot.
   - [ ] Confirm `i2cdetect -y 1` shows `3c` or `3d`.
   - [ ] Confirm BMO face, temperature, and status show on the OLED.

5. **Test inventory and phone app**
   - [ ] Terminal commands work: `help`, `list`, `expiring`, `remove <barcode>`, `quit`.
   - [ ] Manual barcode entry saves an item.
   - [ ] Phone web page opens from the printed URL.
   - [ ] Phone manual entry, photo scan, inventory list, edit/remove, expiration filters, and temperature graph work.
   - [ ] Unknown barcode fallback saves without crashing.

6. **Mount and run the real fridge test**
   - [ ] Only the sealed metal probe is inside the fridge.
   - [ ] Pi, power supply, probe adapter, OLED, and scanner stay outside the fridge.
   - [ ] Cable passes through the door gasket without being crushed.
   - [ ] Door still seals.
   - [ ] Cable has a downward drip loop before reaching electronics.
   - [ ] Wires are secured so they cannot tug loose.
   - [ ] Several-hour logging test runs without crashes or unsafe moisture/heat.

7. **Install always-on Pi services**
   - [ ] Install services only after hardware works manually.
   - [ ] Confirm web app, monitor app, and backup timer are active.
   - [ ] Confirm backups appear in `~/bmo_fridge_backups`.
   - [ ] Reboot the Pi and confirm everything starts again.

8. **Enable private HTTPS for live phone scanning**
   - [ ] Install and sign in to Tailscale on the Pi and phone.
   - [ ] Run the Tailscale HTTPS setup script.
   - [ ] Open the printed `https://...ts.net` address from the phone.
   - [ ] Do not enable Tailscale Funnel.

9. **Final cleanup**
   - [ ] Update README/TODO with what actually worked.
   - [ ] Commit final changes.
   - [ ] Push to GitHub.
   - [ ] Pull latest code on the Pi.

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

## Done Definition

The project is finished when the real probe reads fridge temperature, the OLED
shows BMO status, terminal and phone inventory both work, history graphs work,
backups run, services survive reboot, the hardware is mounted safely, and the
final code/docs are pushed to GitHub.


## Online app follow-up

- [x] Publish a private online inventory app with persistent cloud storage.
- [x] Support adding and editing food without a barcode, including leftovers.
- [x] Support food QR labels, barcode scanning, inventory search, and expiry filters.
- [x] Separate Pi offline status from missing sensor status; hide stale current temperatures.
- [x] Implement a Pi cloud heartbeat uploader and service template.
- [ ] Connect the physical Pi uploader with private service credentials and verify real readings.
- [ ] Validate live scan, photo scan, and save/edit/remove on the owner's phone.
- [ ] If needed, import existing Pi inventory into the cloud database.


## Vercel trial deployment ? November 15, 2026

- [x] Deploy https://bmo-fridge-buddy.vercel.app/fridge with free Neon Postgres.
- [x] Configure private owner sign-in, session secret, and separate Pi upload token.
- [x] Verify production save/edit/remove, reload persistence, sign-out, and denied anonymous inventory access.
- [x] Check live browser layouts at 360, 390, 768, and 1280px; test data removed.
- [ ] Validate real-phone live camera and photo scanning.
- [ ] Connect and verify the physical Pi uploader.
- [ ] Import original inventory if needed before treating Vercel as the replacement.
