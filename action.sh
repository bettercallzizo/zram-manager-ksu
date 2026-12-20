#!/system/bin/sh
echo "ZRAM diagnostics (read-only, nothing changed)"
echo
CTL=/data/adb/modules/zram5gb/ctl.sh
[ -f "$CTL" ] || CTL=/data/adb/modules_update/zram5gb/ctl.sh
sh "$CTL" diag
