"""Dong goi tai nguyen: MA HOA noi dung + BAM ten file. Dung chung cho hai noi:

  * build_jsc.py   — luc Gradle dong goi APK (thu muc assets trung gian),
  * publish-cdn.py — luc day portal len CDN (va check-seed).

Hai noi PHAI ra dung mot day byte va mot ten cho cung mot file, vi seed
(cdn-seed/portal/state.json) ghi sha256 cua byte da dong goi, va BootCdn.cpp
so sha do voi manifest tren CDN de biet file nao APK da co san.

Phia doc: Classes/RgFileUtils.cpp — doi ten logic -> ten bam khi tim file, va
giai ma khi thay 4 byte dau la "RGRS".

Vi sao lam (30/09/2026, anh): giai nen APK ra xem duoc het anh, va ten file
.jsc noi ro app co tinh nang gi. Sau khi dong goi, trong APK chi con mot thu
muc a/ voi ~250 file ten bam, mo khong ra.

GIOI HAN: khoa nam trong libcocos2djs.so (cung khoa XXTEA cua .jsc). Chan
"giai nen ra xem", KHONG chan nguoi dich nguoc .so. XXTEA du dung o day: diem
yeu la khoa lo, khong phai thuat toan.

CHI bat cho ban app trong PACKED_APPS. Ly do: cdn/games/ dung chung moi ban
app, ke ca ban Play chua co bo doc moi; ten bam / noi dung ma hoa ma toi APK cu
la game khong mo duoc. Portal thi rieng tung goi nen bat cho com.app.test truoc.
"""
import hashlib
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from xxtea import encrypt  # noqa: E402

SIGN_RES = b"RGRS"

# Ban app duoc dong goi. Them ban Play vao day CHI SAU KHI ban APK co
# Classes/RgFileUtils.cpp da phat hanh va nguoi dung da cap nhat.
PACKED_APPS = {"com.app.test",
               # Retro Console iOS ban full (Update 1, anh 11/12/2026 chon "A"): .app + portal CDN
               # portals/ios/<bundle> deu bam ten + ma hoa. iOS doc qua Classes/RgFileUtils (AppDelegate).
               "nes.snes.gba.fcemulator.classic.ios"}

# Goc duoc bam ten. Ngoai ba goc nay va PACK_FILES, moi thu giu nguyen: iads/,
# ad-viewer/ (WebView cua SDK quang cao doc thang), config.json (Java doc),
# cdn-seed/ (BootCdn doc, noi dung chi con ten bam + sha nen khong lo gi).
PACK_ROOTS = ("src/", "res/", "script/")
PACK_FILES = {"main.js", "main.jsc", "project.json", "cdn-parts.json"}

# Duoi duoc MA HOA noi dung. Danh sach trang, khong phai den: mot duoi la
# khong biet thi de nguyen cho an toan.
#   .jsc  KHONG: da "RGJS" + xxtea tu build_jsc, ma hoa hai lan vo ich.
#   .ttf  KHONG: nhan he thong (CCDevice-android.cpp) dua duong dan cho Java
#         Typeface.createFromAsset doc thang, khong qua FileUtils.
#   .mp3/.ogg/.wav KHONG: SoundPool ben Java doc thang file.
ENCRYPT_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".plist", ".json", ".fnt",
                ".csb", ".txt", ".xml", ".atlas"}

# Ten bam giu duoi ".bin": blobUrl() trong BootCdn.cpp va CONTENT_TYPES trong
# publish-cdn.py / worker.js deu suy content-type tu duoi; ".bin" da co san
# (goi manh) nen khong phai sua hai ben. Engine nhan dang anh/plist bang byte
# dau, khong theo duoi.
HASH_DIR = "a/"
HASH_LEN = 20


def is_packed_app(app):
    return app in PACKED_APPS


def should_pack(rel):
    """rel: duong dan logic, tinh tu goc assets / goc repo, dau '/'."""
    return rel.startswith(PACK_ROOTS) or rel in PACK_FILES


def should_encrypt(rel):
    return os.path.splitext(rel)[1].lower() in ENCRYPT_EXTS


def hashed_name(rel, key):
    """PHAI khop RgFileUtils.cpp::hashedName: sha256(key + '\\n' + rel)[:20]."""
    h = hashlib.sha256(key + b"\n" + rel.encode("utf-8")).hexdigest()
    return HASH_DIR + h[:HASH_LEN] + ".bin"


def pack(rel, data, key):
    """(rel, data) -> (rel_moi, data_moi). Khong thuoc dien dong goi thi tra nguyen."""
    if not should_pack(rel):
        return rel, data
    if should_encrypt(rel):
        data = SIGN_RES + encrypt(data, key)
    return hashed_name(rel, key), data


def pack_tree(assets_dir, key, log=print):
    """Dong goi TAI CHO thu muc assets trung gian cua Gradle: moi file thuoc dien
    -> assets/a/<bam>.bin, xoa file goc, xoa thu muc rong. Tra ve so file."""
    files = []
    for rel in sorted(PACK_FILES):
        p = os.path.join(assets_dir, rel)
        if os.path.isfile(p):
            files.append(rel)
    for root_rel in PACK_ROOTS:
        root = os.path.join(assets_dir, root_rel.rstrip("/"))
        if not os.path.isdir(root):
            continue
        for d, _dirs, names in os.walk(root):
            for n in names:
                rel = os.path.relpath(os.path.join(d, n), assets_dir).replace(os.sep, "/")
                files.append(rel)

    out_dir = os.path.join(assets_dir, HASH_DIR.rstrip("/"))
    os.makedirs(out_dir, exist_ok=True)
    seen = {}
    n_enc = 0
    for rel in files:
        src = os.path.join(assets_dir, rel)
        with open(src, "rb") as f:
            data = f.read()
        new_rel, new_data = pack(rel, data, key)
        if new_rel in seen:
            sys.exit("rgpack: trung ten bam giua %s va %s" % (seen[new_rel], rel))
        seen[new_rel] = rel
        with open(os.path.join(assets_dir, new_rel), "wb") as f:
            f.write(new_data)
        if new_data is not data:
            n_enc += 1
        os.remove(src)

    # Don thu muc rong (src/, res/, script/ va con cua chung).
    for root_rel in PACK_ROOTS:
        root = os.path.join(assets_dir, root_rel.rstrip("/"))
        if not os.path.isdir(root):
            continue
        for d, _dirs, _names in os.walk(root, topdown=False):
            try:
                os.rmdir(d)
            except OSError:
                pass
        if os.path.isdir(root):
            left = [os.path.join(dd, n) for dd, _x, ns in os.walk(root) for n in ns]
            sys.exit("rgpack: %s con sot %d file, vi du %s" % (root_rel, len(left), left[:1]))

    log("rgpack: %d file -> %s (%d file ma hoa noi dung)" % (len(files), HASH_DIR, n_enc))
    return len(files)
