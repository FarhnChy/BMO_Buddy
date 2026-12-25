# BMO Fridge Buddy

I wanted to see how cold my fridge gets, and I wanted an excuse to build BMO from *Adventure Time*. So I put a temperature probe in the fridge and gave it a face.

I wanted to be able to glance at BMO and tell if the fridge was getting too warm. These are photos of the little OLED while I was testing the probe.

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

[Pi setup](docs/pi-setup.md) · [Web app setup](vercel-app/README.md)
