#!/bin/bash
# PingPet 动画全播放测试脚本
# 用法: bash test-demo.sh [每个动画秒数，默认8]

DELAY=${1:-8}

SVGS=(
  "pingpet-idle-living.svg"
  "pingpet-sleeping.svg"
  "pingpet-working-thinking.svg"
  "pingpet-working-typing.svg"
  "pingpet-working-juggling.svg"
  "pingpet-working-sweeping.svg"
  "pingpet-working-building.svg"
  "pingpet-working-debugger.svg"
  "pingpet-working-wizard.svg"
  "pingpet-working-carrying.svg"
  "pingpet-working-conducting.svg"
  "pingpet-working-confused.svg"
  "pingpet-working-overheated.svg"
  "pingpet-error.svg"
  "pingpet-working-ultrathink.svg"
  "pingpet-happy.svg"
  "pingpet-notification.svg"
  "pingpet-disconnected.svg"
)

echo "=== PingPet Demo: ${#SVGS[@]} animations, ${DELAY}s each ==="
for i in "${!SVGS[@]}"; do
  svg="${SVGS[$i]}"
  echo "[$((i+1))/${#SVGS[@]}] $svg"
  curl -s -X POST http://127.0.0.1:23533/state \
    -H "Content-Type: application/json" \
    -d "{\"state\":\"working\",\"svg\":\"$svg\"}"
  sleep "$DELAY"
done
echo "=== DONE ==="
