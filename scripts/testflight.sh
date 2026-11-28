#!/usr/bin/env bash
# Teninde → TestFlight: build numarasını artırır, Release arşivi alır ve App Store Connect'e yükler.
# Kullanım: ./scripts/testflight.sh
# Not: .env'de EXPO_PUBLIC_DEMO_PREMIUM=1 varsa bu build'de Premium herkese açıktır —
#      böyle bir build App Store incelemesine GÖNDERİLMEZ (bkz. CLAUDE.md Bölüm 9.7).
set -euo pipefail
cd "$(dirname "$0")/.."
export LANG=en_US.UTF-8

TEAM=6N8R46PLF9
ARCHIVE=build/Teninde.xcarchive

# 1) Build numarasını artır (app.json + yerel iOS projesi; widget aynı numarayı kullanır)
YENI=$(node -e '
  const fs=require("fs");const j=JSON.parse(fs.readFileSync("app.json","utf8"));
  const n=String(parseInt(j.expo.ios.buildNumber||"0",10)+1);j.expo.ios.buildNumber=n;
  fs.writeFileSync("app.json",JSON.stringify(j,null,2)+"\n");console.log(n);')
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion $YENI" ios/Teninde/Info.plist
sed -i '' -E "s/CURRENT_PROJECT_VERSION = [0-9]+;/CURRENT_PROJECT_VERSION = $YENI;/" ios/Teninde.xcodeproj/project.pbxproj
echo "› Build numarası: $YENI"

if grep -q '^EXPO_PUBLIC_DEMO_PREMIUM=1' .env 2>/dev/null; then
  echo "⚠️  Gösterim Premium'u AÇIK — bu build App Store'a gönderilmemeli."
fi

# 2) Arşiv
rm -rf "$ARCHIVE" build/export
xcodebuild -workspace ios/Teninde.xcworkspace -scheme Teninde -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$ARCHIVE" \
  DEVELOPMENT_TEAM=$TEAM -allowProvisioningUpdates archive -quiet

# 3) Yükleme
cat > build/ExportOptions.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$TEAM</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
EOF
xcodebuild -exportArchive -archivePath "$ARCHIVE" -exportOptionsPlist build/ExportOptions.plist \
  -exportPath build/export -allowProvisioningUpdates

echo "✓ Build $YENI yüklendi. Apple işledikten sonra (10–30 dk) TestFlight'taki 'Ekip' grubuna otomatik gelir."
