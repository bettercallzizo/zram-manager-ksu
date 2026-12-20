#!/system/bin/sh
LOG=/data/local/tmp/zram5gb.log
exec >>"$LOG" 2>&1
echo "=== boot $(date) ==="
SIZE=$(cat /data/adb/zram5gb.size 2>/dev/null)
case "$SIZE" in
  ''|*[!0-9]*) SIZE=4294967296 ;;
esac
echo "target=$SIZE"
sleep 30
CTL=/data/adb/modules/zram5gb/ctl.sh
[ -f "$CTL" ] || CTL=/data/adb/modules_update/zram5gb/ctl.sh
sh "$CTL" set "$SIZE"
sh "$CTL" status
cat /proc/swaps
