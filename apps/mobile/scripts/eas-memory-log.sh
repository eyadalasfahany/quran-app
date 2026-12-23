#!/usr/bin/env bash
# Records memory on the EAS Android builder and prints it when the build fails, so an out-of-memory kill can be seen.
# Never fails the build.
[ "${EAS_BUILD_PLATFORM:-}" = "android" ] || exit 0
LOG=/tmp/taybah-memory.log

case "${1:-}" in
  start)
    nohup bash -c '
      while true; do
        echo "$(date -u +%H:%M:%S) $(free -m | awk "/^Mem/ {print \"used=\" \$3 \"MB available=\" \$7 \"MB\"}") $(ps -eo rss,comm --sort=-rss | awk "NR>1 && NR<8 {printf \"%s=%dMB \", \$2, \$1/1024}")"
        sleep 10
      done' > "$LOG" 2>/dev/null < /dev/null &
    ;;
  print)
    echo "Builder: $(nproc) CPUs, $(free -m | awk '/^Mem/ {print $2}') MB"
    tail -n 60 "$LOG" 2>/dev/null
    ;;
esac
exit 0
