#!/system/bin/sh
TF=/data/adb/zram5gb.size
OF=/data/adb/zram5gb.orig
DF=/data/adb/zram5gb.dev

pick() {
  d=$(cat $DF 2>/dev/null)
  if [ -n "$d" ] && [ -e "/sys/block/$d/disksize" ]; then echo "$d"; return; fi
  # First run: prefer a zram the ROM already has swapped on, largest first.
  best=; bestv=0
  for p in /sys/block/zram*; do
    [ -e "$p" ] || continue
    n=${p##*/}
    is_swap "$n" || continue
    v=$(cat "$p/disksize" 2>/dev/null)
    case "$v" in ''|*[!0-9]*) v=0 ;; esac
    m=$((v / 1048576))
    if [ "$m" -gt "$bestv" ]; then bestv=$m; best=$n; fi
  done
  if [ -z "$best" ]; then
    for p in /sys/block/zram*; do
      [ -e "$p" ] || continue
      best=${p##*/}
    done
  fi
  [ -n "$best" ] && echo "$best" > $DF 2>/dev/null
  echo "$best"
}

cur_size() { cat /sys/block/$1/disksize 2>/dev/null || echo 0; }

# Only devices actually in /proc/swaps count, and summed in MB because shell
# arithmetic here is 32-bit, so byte sums wrap.
other_sum() {
  d=$1; o=0
  for p in /sys/block/zram*; do
    [ -e "$p" ] || continue
    n=${p##*/}
    [ "$n" = "$d" ] && continue
    is_swap "$n" || continue
    v=$(cat "$p/disksize" 2>/dev/null)
    case "$v" in ''|*[!0-9]*) v=0 ;; esac
    o=$((o + v / 1048576))
  done
  echo "$o"
}

record_orig() {
  [ -f "$OF" ] && return
  echo "$(cur_size $1) $(cat /proc/sys/vm/swappiness 2>/dev/null || echo 60)" > $OF
}

is_swap() { grep -q "/$1 " /proc/swaps 2>/dev/null; }

resize() {
  d=$1; n=$2
  old=$(cur_size "$d")
  case "$old" in ''|*[!0-9]*) old=0 ;; esac
  if is_swap "$d"; then swapoff /dev/block/$d 2>/dev/null; fi
  echo 1 > /sys/block/$d/reset 2>/dev/null
  if ! echo "$n" > /sys/block/$d/disksize 2>/dev/null; then
    if [ "$old" != "0" ]; then
      echo "$old" > /sys/block/$d/disksize 2>/dev/null
      mkswap /dev/block/$d >/dev/null 2>&1
      swapon /dev/block/$d 2>/dev/null
    fi
    echo FAIL-disksize; return 1
  fi
  if ! mkswap /dev/block/$d >/dev/null 2>&1; then echo FAIL-mkswap; return 1; fi
  if ! swapon /dev/block/$d 2>/dev/null; then echo FAIL-swapon; return 1; fi
  return 0
}

case "$1" in
  status)
    d=$(pick)
    [ -z "$d" ] && d=none
    s=$(cur_size "$d"); case "$s" in ''|*[!0-9]*) s=0 ;; esac
    t=$(cat $TF 2>/dev/null); case "$t" in ''|*[!0-9]*) t=0 ;; esac
    if is_swap "$d"; then w=1; else w=0; fi
    mt=$(grep MemTotal /proc/meminfo | tr -dc 0-9)
    ma=$(grep MemAvailable /proc/meminfo | tr -dc 0-9)
    st=$(grep SwapTotal /proc/meminfo | tr -dc 0-9)
    sf=$(grep SwapFree /proc/meminfo | tr -dc 0-9)
    sw=$(cat /proc/sys/vm/swappiness 2>/dev/null || echo 0)
    o=$(other_sum "$d")
    os=0
    if [ -f "$OF" ]; then os=$(cut -d' ' -f1 $OF); fi
    case "$os" in ''|*[!0-9]*) os=0 ;; esac
    echo "$d $s $t $w $mt $ma $st $sf $sw $o $os"
    ;;
  set)
    n="$2"
    case "$n" in ''|*[!0-9]*) echo FAIL-bad-size; exit 1 ;; esac
    [ ${#n} -lt 9 ] && { echo FAIL-too-small; exit 1; }
    d=$(pick)
    [ -z "$d" ] && { echo FAIL-no-zram; exit 1; }
    record_orig "$d"
    resize "$d" "$n" || exit 1
    echo "$n" > $TF
    echo OK
    ;;
  swap)
    v="$2"
    case "$v" in ''|*[!0-9]*) echo FAIL-bad-value; exit 1 ;; esac
    [ "$v" -gt 100 ] && { echo FAIL-bad-value; exit 1; }
    echo "$v" > /proc/sys/vm/swappiness || { echo FAIL-swappiness; exit 1; }
    echo OK
    ;;
  reset)
    d=$(pick)
    [ -z "$d" ] && { echo FAIL-no-zram; exit 1; }
    os=0
    osw=60
    if [ -f "$OF" ]; then
      os=$(cut -d' ' -f1 $OF)
      osw=$(cut -d' ' -f2 $OF)
    fi
    case "$os" in ''|*[!0-9]*) os=0 ;; esac
    [ ${#os} -lt 9 ] && os=1073741824
    resize "$d" "$os" || exit 1
    rm -f $TF
    case "$osw" in ''|*[!0-9]*) osw=60 ;; esac
    echo "$osw" > /proc/sys/vm/swappiness
    rm -f $OF
    echo OK
    ;;
  diag)
    echo "--- zram devices ---"
    for p in /sys/block/zram*; do
      [ -e "$p" ] || continue
      n=${p##*/}
      echo "$n disksize=$(cat $p/disksize 2>/dev/null) reset=$(cat $p/reset 2>/dev/null)"
    done
    echo "--- picked: $(pick) ---"
    echo "--- /proc/swaps ---"
    cat /proc/swaps
    echo "--- mem ---"
    grep -E 'MemTotal|MemAvailable|SwapTotal|SwapFree' /proc/meminfo
    echo "--- swappiness: $(cat /proc/sys/vm/swappiness 2>/dev/null) ---"
    echo "--- files ---"
    for f in $TF $OF $DF; do
      echo "$f: $(cat $f 2>/dev/null || echo missing)"
    done
    echo "--- ctl.sh status ---"
    sh "$0" status
    echo "--- end ---"
    ;;
  *)
    echo "usage: ctl.sh status | set <bytes> | swap <0-100> | reset | diag"
    ;;
esac
