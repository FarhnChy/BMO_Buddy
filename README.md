# BMO Fridge Buddy

I wanted to know how cold my fridge actually gets. I also wanted an excuse to put BMO from *Adventure Time* on a tiny screen.

A Raspberry Pi 5 reads a DS18B20 probe and draws BMO's face on an OLED. Only the probe goes inside the fridge. Here's what the screen looks like at three different temperatures.

| Normal: 35.3 F | Warm: 41.7 F | Cold: 27.5 F |
|:---:|:---:|:---:|
| <img src="docs/media/oled-normal.jpg" alt="BMO smiling at 35.3 F" width="240"> | <img src="docs/media/oled-warm.jpg" alt="BMO looking worried at 41.7 F" width="240"> | <img src="docs/media/oled-cold.jpg" alt="BMO reacting to 27.5 F" width="240"> |

[Watch the hardware recording](docs/media/bmo-hardware-demo.mov) · [See the wiring](docs/media/hardware-pi.jpg)

## What's in the fridge?

I built a little web app to keep track of groceries and leftovers. If I buy milk twice, I can give each carton its own expiration date.

Choose **Get started without an account** for a list saved in this browser, or **Explore a sample fridge** to play with made-up food and temperatures. The demo resets when you leave. My Pi readings and private inventory stay behind the owner sign-in.

I still need to try the scanner on my phone and compare the probe with a thermometer over a longer run.

[Pi setup](docs/pi-setup.md) · [Web app setup](vercel-app/README.md) · [Project notes](TODO.md)
