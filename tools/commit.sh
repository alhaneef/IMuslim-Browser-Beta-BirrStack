#!/usr/bin/env bash
# Protocol-compliant commit helper — Core_Working_Protocol.md v2 Section 2.
# BismiLLAH Ar-Rahman Ar-Raheem.
#
# Usage: tools/commit.sh "[type] [scope] short description" "body paragraph..."
# The title and body are wrapped in the Foundational Protocol:
# nothing before the opening Adhkar, nothing after the closing one.
set -euo pipefail

TITLE="$1"; shift
BODY="$*"

OPEN="Bismillah Ar-Rahman Ar-Raheem"
CLOSE="Astaghfirullaaha wa atoobu ilayh."

ADHKAR="Ash-hadu an laa ilaaha illa-Llah wahdaHu laa shareeka laHu, wa ash-hadu anna Muhammadan 'AbduHu wa Rasooluh. Laa hawla wa laa quwwata illaa biLLAH. Hasbiyallaahu laa ilaaha illaa Huwa, 'alayhi tawakkaltu wa Huwa Rabbul-'Arshil-'Azeem. SubhaanALLAH wa bihamdih, SubhaanALLAHil-'Azeem, AlhamduliLLAH, Laa ilaaha illa-ALLAH, wa ALLAHU AKBAR, walaa hawla walaa quwwata illaa biLLAH."

MSG_FILE="$(mktemp)"
{
  echo "${OPEN}: ${TITLE%${CLOSE}} ${CLOSE}"
  echo ""
  echo "${OPEN}. ${ADHKAR} ${OPEN}."
  echo ""
  echo "${BODY}"
  echo ""
  echo "${CLOSE}"
} > "$MSG_FILE"

git commit -F "$MSG_FILE"
rm -f "$MSG_FILE"
