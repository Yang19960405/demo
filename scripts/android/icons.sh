#!/usr/bin/env bash
# Package the approved artwork at Android resource sizes; no new artwork is drawn.
set -euo pipefail
ledger_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
ledger_source="$ledger_root/apps/miniapp/public/warm/assets/mascot@3x.png"
ledger_res="$ledger_root/apps/miniapp/android/app/src/main/res"
ledger_public="$ledger_root/apps/miniapp/public/brand"
ledger_tmp="$(mktemp -d)"
trap 'rm -rf "$ledger_tmp"' EXIT
mkdir -p "$ledger_public"
# The legacy bitmap fills its square; adaptive icons have extra transparent
# overscan and keep the complete character within the Android safe circle.
magick -size 1024x1024 xc:'#FFF0E5' \( "$ledger_source" -resize x800 \) -gravity center -composite "$ledger_tmp/icon.png"
magick "$ledger_tmp/icon.png" -resize 512x512 "$ledger_public/app-icon.png"
magick "$ledger_tmp/icon.png" -resize 180x180 "$ledger_public/apple-touch-icon.png"
magick "$ledger_tmp/icon.png" -resize 32x32 "$ledger_public/favicon-32.png"
for ledger_entry in mdpi:1:48 hdpi:1.5:72 xhdpi:2:96 xxhdpi:3:144 xxxhdpi:4:192; do
  IFS=: read -r ledger_density ledger_scale ledger_size <<< "$ledger_entry"
  ledger_dir="$ledger_res/mipmap-$ledger_density"
  mkdir -p "$ledger_dir"
  ledger_canvas="$(awk "BEGIN {print 108*$ledger_scale}")"
  ledger_character="$(awk "BEGIN {print int(58*$ledger_scale+0.5)}")"
  magick "$ledger_tmp/icon.png" -resize "${ledger_size}x${ledger_size}" "$ledger_dir/ic_launcher.png"
  magick -size "${ledger_size}x${ledger_size}" xc:none -fill white -draw "circle $((ledger_size/2)),$((ledger_size/2)) $((ledger_size/2)),0" "$ledger_tmp/mask.png"
  magick "$ledger_dir/ic_launcher.png" "$ledger_tmp/mask.png" -alpha off -compose CopyOpacity -composite "$ledger_dir/ic_launcher_round.png"
  magick -size "${ledger_canvas}x${ledger_canvas}" xc:none \( "$ledger_source" -resize "x${ledger_character}" \) -gravity center -composite "$ledger_dir/ic_launcher_foreground.png"
  magick "$ledger_dir/ic_launcher_foreground.png" -channel RGB -evaluate set 100% +channel "$ledger_dir/ic_launcher_monochrome.png"
done
# Wire both legacy installers and modern launchers to the packaged resources.
node --input-type=module - "$ledger_res" <<'NODE'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
const res=process.argv[2];
const manifest=resolve(res,'../AndroidManifest.xml');
writeFileSync(manifest,readFileSync(manifest,'utf8').replace(/android:icon="[^"]+"/,'android:icon="@mipmap/ic_launcher"').replace(/android:roundIcon="[^"]+"/,'android:roundIcon="@mipmap/ic_launcher_round"'));
const styles=resolve(res,'values/styles.xml');
writeFileSync(styles,readFileSync(styles,'utf8').replace(/(<item name="windowSplashScreenAnimatedIcon">)[^<]+/, '$1@mipmap/ic_launcher_foreground'));
writeFileSync(resolve(res,'values/ic_launcher_background.xml'),'<?xml version="1.0" encoding="utf-8"?>\n<resources><color name="ic_launcher_background">#FFF0E5</color></resources>\n');
for(const version of [26,33]) {
 const directory=resolve(res,'mipmap-anydpi-v'+version);mkdirSync(directory,{recursive:true});
 const xml=`<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>${version===33?'\n    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>':''}\n</adaptive-icon>\n`;
 for(const name of ['ic_launcher','ic_launcher_round'])writeFileSync(resolve(directory,name+'.xml'),xml);
}
NODE
