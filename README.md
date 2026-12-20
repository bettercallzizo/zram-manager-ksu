<p align="center"><img src="docs/banner.png" alt="ZRAM Manager"></p>

# ZRAM Manager

A small root module for KernelSU and Magisk that sets the zram swap size at boot, plus a WebUI to check status and change it live. APatch is compatible but untested.

## Links

- Telegram channel: https://t.me/bettercallzizo

## Why

Most Android builds already use zram, but the size is often far too small. A ROM or port can leave it at a few hundred MB, and once swap fills up the kernel starts killing background apps: notifications stop arriving, and apps reload every time you switch back to them. A bigger zram gives the kernel room to keep more apps alive in RAM, which matters most on 4-8 GB devices.

This module sets the size you pick at boot and keeps it there, on any device whose kernel has zram. It does not care which ROM, phone or root solution you run.

## Features

- Sets the zram swap size automatically at boot (default 4 GB).
- Auto-detects the real zram device instead of assuming `zram1`. On first run it picks the zram your ROM is already swapping on (the largest one), then remembers it.
- WebUI with live status, RAM and swap bars, 3 / 4 / 5 GB presets, a swappiness slider and a reset-to-stock button.
- Shows your stock size next to the current one, so you can see what the module actually changed.
- Rolls back to the previous size and re-enables swap if a resize fails partway.
- Read-only diagnostic report through the module's Action button. Nothing is changed by it.
- English and Arabic UI.

## Requirements

- Root: KernelSU (or a KSU fork) or Magisk. The module format is compatible with APatch, but it is untested there.
- A kernel with zram enabled
- For the WebUI: a manager with a built-in WebUI (KernelSU and its forks), or [KsuWebUIStandalone](https://github.com/5ec1cff/KsuWebUIStandalone) on Magisk and APatch. Magisk has no WebUI button of its own, so without that app the boot script still runs but you cannot open the UI.

## Compatibility

| Root solution | Works | Notes |
| --- | --- | --- |
| KernelSU | Yes | Tested |
| xxKSU | Yes | Tested on a daily driver |
| KernelSU Next / other KSU forks | Yes | Same module format and WebUI API |
| Magisk | Yes | Boot script runs as-is. The WebUI needs [KsuWebUIStandalone](https://github.com/5ec1cff/KsuWebUIStandalone), since Magisk has no WebUI button of its own. |
| APatch | Untested | Module format is compatible; the WebUI bridge is untested. |

## Install

1. Download the [latest release](https://github.com/bettercallzizo/zram-manager-ksu/releases/latest/download/zram-manager-ksu.zip).
2. KernelSU Manager -> Modules -> Install from storage. On Magisk: Magisk app -> Modules -> Install from storage.
3. Reboot.

The module applies the size about 30 seconds after boot.

## Usage

In KernelSU Manager, open the module and tap the WebUI icon. On Magisk, open the module from KsuWebUIStandalone.

- **3 / 4 / 5 GB** sets the size of the zram device this module manages. Other zram devices the ROM created are left alone, so total swap ends up higher than the number you pick. The selected button follows the real size of that device.
- **Swappiness** writes `/proc/sys/vm/swappiness` immediately.
- **Reset to stock** restores the size and swappiness recorded the first time the module ran.
- **Action button** prints a full diagnostic (devices, `/proc/swaps`, meminfo, swappiness, config files) without changing anything.

## Files it writes

| Path | Purpose |
| --- | --- |
| `/data/adb/zram5gb.size` | Target size in bytes, applied at boot |
| `/data/adb/zram5gb.orig` | Original size and swappiness, used by Reset |
| `/data/adb/zram5gb.dev` | Detected zram device name |
| `/data/local/tmp/zram5gb.log` | Boot log from `service.sh` |

## Notes

- WebUI `ksu.exec()` only reliably returns a single line on some builds, so `ctl.sh status` prints everything as one space-separated line. Do not add extra `echo`s to it.
- The async `ksu.exec(cmd, opts, callbackName)` form throws on some managers (seen on xxKSU), so the WebUI tries it once and falls back to the synchronous call. The fallback is what does the work.
- WebUI commands run one at a time through a queue, so a command's output is never shown against the next command.
- `mkswap` and `swapon` come from toybox on Android.

## License

MIT
