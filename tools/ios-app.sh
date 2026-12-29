#!/bin/bash
# iPhone app, on a Mac with Xcode and XcodeGen (brew install xcodegen). First: npm run build.
# prepare: writes ios/Tramontane.xcodeproj    check <dir>: runs the game in a simulated iPhone (PHASES='menu course' for some parts)    ipa: unsigned app
set -euo pipefail; cd "$(dirname "$0")/.."; V=$(cat dist/version.txt); ID=com.tramontane.game
X=(-project ios/Tramontane.xcodeproj -scheme Tramontane -derivedDataPath ios/build "MARKETING_VERSION=$V" "CURRENT_PROJECT_VERSION=${V#*.}" CODE_SIGNING_ALLOWED=NO -quiet)
case "$1" in
prepare)
  rm -rf ios/Jeu; mkdir ios/Jeu; (cd dist && tar cf - --exclude '*.ogg' --exclude sw.js --exclude apercu.jpg .) | tar xf - -C ios/Jeu; (cd ios && xcodegen generate) ;;
ipa)
  xcodebuild "${X[@]}" -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' build
  rm -rf ios/build/Payload; mkdir ios/build/Payload; cp -R ios/build/Build/Products/Release-iphoneos/Tramontane.app ios/build/Payload/
  (cd ios/build && zip -qry ../../tramontane.ipa Payload); ls -l tramontane.ipa ;;
check)
  O=$(mkdir -p "$2" && cd "$2" && pwd); xcodebuild "${X[@]}" -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' ARCHS="$(uname -m)" build
  KIND=iPhone; case " ${PHASES:-} " in *' ipad '*) KIND=iPad;; esac # the word ipad among the phases: on a simulated iPad
  U=$(xcrun simctl list devices available -j | python3 -c "import json,sys; print(next(x['udid'] for k,l in sorted(json.load(sys.stdin)['devices'].items(), reverse=True) if '.iOS-' in k for x in l if x['name'].startswith('$KIND')))")
  xcrun simctl boot "$U" || true; xcrun simctl bootstatus "$U" > /dev/null; xcrun simctl list devices | grep "$U"; xcrun simctl install "$U" ios/build/Build/Products/Debug-iphonesimulator/Tramontane.app; xcrun simctl privacy "$U" grant photos-add $ID
  bad=0; trap 'xcrun simctl shutdown "$U"' EXIT
  run() { # phase, seconds: launches the app with one part of the script
    rm -f "${O:?}/${1:?}.txt" "${O:?}/${1:?}.txt.pas"; sed "s/__PHASE__/$1/" tools/ios-app.js > "$O/$1.js"; xcrun simctl terminate "$U" $ID 2>/dev/null || true
    SIMCTL_CHILD_ESSAI="$O/$1.js" SIMCTL_CHILD_ESSAI_OUT="$O/$1.txt" xcrun simctl launch "$U" $ID -AppleLanguages "(fr)"
    for _ in $(seq "$2"); do [ -f "$O/$1.txt" ] && break; sleep 1; done; xcrun simctl io "$U" screenshot "$O/$1.png" > /dev/null 2>&1
    echo "== $1"; cat "$O/$1.txt" 2>/dev/null || { echo 'KO   pas de réponse, arrêté après :'; cat "$O/$1.txt.pas" 2>/dev/null || echo '(rien : la page ne répond pas)'; bad=1; }; if grep -q '^KO' "$O/$1.txt" 2>/dev/null; then bad=1; fi; echo; }
  # leaves the game as a player does (another app comes to the front), wipes the browser storage, starts again
  copie() {
    xcrun simctl launch "$U" $ID; sleep 25; xcrun simctl launch "$U" com.apple.Preferences; sleep 15; xcrun simctl terminate "$U" $ID; D=$(xcrun simctl get_app_container "$U" $ID data)
    find "$D/Library/Application Support" -name progression.json | grep . || { echo 'KO   copie de la progression'; bad=1; }; rm -rf "${D:?}/Library/WebKit"; run copie 180; }
  if [ -n "${PHASES:-}" ]; then for p in ${PHASES/ipad/}; do if [ "$p" = copie ]; then copie; else run "$p" 420; fi; done; exit $bad; fi
  run menu 180; run course 240; run photo 150; run fichier 120
  export SIMCTL_CHILD_ESSAI_LIEN='tramontane://lien?fantome=cretes&c=3&t=130400&n=Bartholom%C3%A9%20Z%C3%A9d&d=zeJxbIcKwgZGRiZGJYZQYMgTDKBgFo4CmAADfSQN1&z=1'; run lien 180; unset SIMCTL_CHILD_ESSAI_LIEN
  copie; exit $bad ;;
esac
