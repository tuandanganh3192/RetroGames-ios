#!/bin/bash
# Dung ban chup (khong lich su) cua nhanh iOS cho repo GitHub RetroGames-ios + QUET KHOA. KHONG BAO GIO push.
# Chay tren Windows (Git Bash), tu mot worktree bat ky cua repo Retrogames:
#
#   bash scripts/ios/export_snapshot.sh --dry-run [REF]   # dung cay tam + quet khoa + liet ke, khong dong vao ios-export
#   bash scripts/ios/export_snapshot.sh [REF]             # nhu tren, dat thi commit vao ios-export (van KHONG push)
#   REF mac dinh: ios.  Push la viec cua nguoi duyet:  git -C E:/workspace/scratch-mh/ios-export push origin main
#
# Chi lay cac duong o PATHS (doi chieu docs/ios/MAC.md muc 3 + docs/ios/XCODE-CLOUD.md). BO: proj.android, keystore,
# cloudflare/, lemuroid-legacy, simulator, UI, tools khac, art_*.
# Quet: (1) gia tri bi mat that (khoa XXTEA + mat khau trong gradle.properties / keystore/*.properties, khoa R2
# trong bien moi truong) tim nguyen chuoi trong MOI file ke ca nhi phan, (2) mau khoa pho bien, (3) ten file nhay cam.
# Khong in gia tri bi mat nao - chi in TEN muc va file trung.
set -euo pipefail
DRY=0
if [ "${1:-}" = "--dry-run" ]; then DRY=1; shift; fi
REF="${1:-ios}"
SRC="$(git rev-parse --show-toplevel)"
EXP="${EXP:-E:/workspace/scratch-mh/ios-export}"
MAIN="${MAIN:-E:/workspace/projects/Retrogames}"   # checkout chinh: noi doc gradle.properties / keystore (nguon bi mat)
TMPBASE="${TMPBASE:-E:/workspace/scratch-mh/ios-export-tmp}"
PATHS=".gitignore main.js project.json src res cdn-seed cdn-parts.json config.json tools/jsc-protect frameworks/cocos2d-x
frameworks/runtime-src/Classes frameworks/runtime-src/proj.ios_mac scripts/ios docs/ios ios-prebuilt"

die() { echo "export_snapshot: LOI: $*" >&2; exit 1; }
git -C "$EXP" remote get-url origin | grep -q 'github.com/tuandanganh3192/RetroGames-ios' || die "ios-export khong tro RetroGames-ios"
COMMIT="$(git -C "$SRC" rev-parse --short "$REF^{commit}")"

# Chi lay duong co trong REF (ios-prebuilt co the chua co).
have=""
for p in $PATHS; do
    if [ -n "$(git -C "$SRC" ls-tree --name-only "$REF" -- "$p")" ]; then have="$have $p"; fi
done

# ---- cay tam (chi xoa thu muc tam dung ten nay) ----
case "$TMPBASE" in E:/workspace/scratch-mh/?*) ;; *) die "TMPBASE la: '$TMPBASE'";; esac
rm -rf "$TMPBASE"
mkdir -p "$TMPBASE/tree"
TREE="$TMPBASE/tree"
# shellcheck disable=SC2086
git -C "$SRC" archive --format=tar "$REF" -- $have | tar -xf - -C "$TREE"
nfiles=$(find "$TREE" -type f | wc -l | tr -d ' ')
size=$(du -sm "$TREE" | cut -f1)
echo "export_snapshot: $REF @ $COMMIT -> $nfiles file, ${size} MB, duong:$have"

# ---- quet khoa ----
hits=0
SEC="$TMPBASE/secrets.lst"      # ten<TAB>gia tri, chmod 600, xoa ngay sau quet
( umask 077; : > "$SEC" )
add_secret() { # add_secret <ten> <gia tri>
    local v="$2"; v="${v%$'\r'}"
    if [ "${#v}" -ge 6 ]; then printf '%s\t%s\n' "$1" "$v" >> "$SEC"; fi
}
AND="$MAIN/frameworks/runtime-src/proj.android"
for f in "$AND/gradle.properties" "$AND/app/gradle.properties" "$HOME/.gradle/gradle.properties" "$AND"/keystore/*.properties; do
    [ -f "$f" ] || continue
    while IFS='=' read -r k v; do
        case "$k" in \#*|"") continue;; esac
        if echo "$k" | grep -qiE 'key|pass|secret|token'; then add_secret "$(basename "$f"):$k" "$v"; fi
    done < "$f"
done
# keystore/readme.txt ghi mat khau keystore cu: lay tu cuoi moi dong co "pass".
if [ -f "$AND/keystore/readme.txt" ]; then
    while IFS= read -r line; do add_secret "keystore/readme.txt:pass" "${line##* }"; done \
        < <(grep -iE 'pass' "$AND/keystore/readme.txt" | tr -d '\r')
fi
for n in R2_ACCESS_KEY_ID R2_SECRET_ACCESS_KEY CLOUDFLARE_API_TOKEN CF_API_TOKEN OPENAI_API_KEY GITHUB_TOKEN GH_TOKEN; do
    add_secret "env:$n" "${!n:-}"
done
grep -q 'gradle.properties:PROP_JSC_XXTEA_KEY' "$SEC" || die "khong doc duoc khoa XXTEA o $MAIN (can de quet)"
nsec=$(wc -l < "$SEC" | tr -d ' ')
while IFS=$'\t' read -r name val; do
    found=$(grep -rlaF -e "$val" "$TREE" 2>/dev/null || true)
    if [ -n "$found" ]; then
        echo "  TRUNG gia tri bi mat [$name] trong:"; echo "$found" | sed "s#^$TREE/#    #"; hits=$((hits + 1))
    fi
done < "$SEC"
rm -f "$SEC"
# Mau khoa pho bien (file chu). Cho phep cho dat cho trong tai lieu: 'PROP_JSC_XXTEA_KEY=//p', "%s", "<khoa>".
PAT='-----BEGIN [A-Z ]*PRIVATE KEY-----|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{20,}|sk-(proj-)?[A-Za-z0-9_-]{32,}|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}|[0-9]{8,10}:AA[0-9A-Za-z_-]{33}|AIza[0-9A-Za-z_-]{35}|PROP_JSC_XXTEA_KEY *= *[A-Za-z0-9]|(store|key)Password *=? *["'"'"'][^"'"'"'$]|RELEASE_(STORE|KEY)_PASSWORD *= *[^ ]|#define +JSC_XXTEA_KEY +"[^"%<.][^"]*"'
pat_hits=$(grep -rIlE -e "$PAT" "$TREE" 2>/dev/null || true)
if [ -n "$pat_hits" ]; then echo "  TRUNG mau khoa trong:"; echo "$pat_hits" | sed "s#^$TREE/#    #"; hits=$((hits + 1)); fi
# Ten file nhay cam.
bad_names=$(find "$TREE" -type f \( -iname '*.p8' -o -iname '*.p12' -o -iname '*.jks' -o -iname '*.keystore' \
    -o -iname '*.mobileprovision' -o -iname '*.cer' -o -iname 'AuthKey_*' -o -iname 'gradle.properties' \
    -o -iname 'local.properties' -o -iname '.env' -o -iname 'rg_jsc_key.h' -o -iname 'secrets.xcconfig' \
    -o -iname 'token*.txt' \) 2>/dev/null || true)
if [ -n "$bad_names" ]; then echo "  FILE nhay cam:"; echo "$bad_names" | sed "s#^$TREE/#    #"; hits=$((hits + 1)); fi
if [ "$hits" != "0" ]; then die "quet khoa KHONG DAT ($hits muc) - khong commit"; fi
echo "export_snapshot: quet khoa DAT ($nsec gia tri bi mat that + mau khoa + ten file nhay cam, 0 trung)"

if [ "$DRY" = "1" ]; then
    echo "export_snapshot: --dry-run, cay tam o $TREE (khong dong vao ios-export)"
    exit 0
fi

# ---- commit vao ios-export: index lay tu cay tam, KHONG xoa gi ngoai .git cua ios-export ----
MSG="$TMPBASE/msg.txt"
printf 'snapshot iOS tu nhanh %s @ %s (khong lich su, bo proj.android / keystore / cloudflare / cong cu noi bo)\n' "$REF" "$COMMIT" > "$MSG"
export GIT_DIR="$EXP/.git" GIT_WORK_TREE="$TREE"
git read-tree --empty
git add -A -f .
# Giu bit thuc thi (Windows khong ghi duoc mode): lay mode 100755 tu REF.
env -u GIT_DIR -u GIT_WORK_TREE git -C "$SRC" ls-tree -r -z "$REF" -- $have | while IFS= read -r -d '' line; do
    case "$line" in 100755*) printf '%s\0' "${line#*	}";; esac
done | xargs -0 -r git update-index --chmod=+x --
unset GIT_DIR GIT_WORK_TREE
if git -C "$EXP" diff --cached --quiet; then echo "export_snapshot: khong co thay doi"; exit 0; fi
git -C "$EXP" commit -q -F "$MSG"
git -C "$EXP" reset -q --hard HEAD     # dong bo thu muc lam viec cua ios-export voi commit moi
echo "export_snapshot: da commit $(git -C "$EXP" rev-parse --short HEAD) vao ios-export. CHUA push."
echo "  push (sau khi duyet): git -C $EXP push origin main"
