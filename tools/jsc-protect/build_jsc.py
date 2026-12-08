"""Bien dich toan bo .js trong thu muc assets thanh .jsc roi ma hoa XXTEA.

Chay tu app/build.gradle, trong doLast cua mergeReleaseAssets — tuc la sau khi
Gradle da chep xong src/, res/, script/, main.js vao thu muc assets trung gian,
va truoc khi thu muc do bi dong goi vao APK.

Dinh dang file ra: 4 byte "RGJS" + xxtea_encrypt(bytecode, key).
Phia doc: ScriptingCore.cpp::decryptByteCode.

QUAN TRONG: script XOA file .js goc sau khi bien dich. Con sot mot file .js la
cong coc — ScriptingCore uu tien .jsc nen app van chay, khong ai phat hien ra,
nhung ma nguon nam tran trong APK.

CHI dung vao ba goc: main.js, src/, script/. Trong assets con .js cua thu vien
khac (iads/ cua ironSource) — do la JS chay trong WebView cua SDK, khong phai
script cocos: bien no thanh bytecode la hong quang cao. jsbcc (SpiderMonkey 33)
cung khong parse noi cu phap JS doi moi trong do.
"""

import argparse
import os
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from xxtea import encrypt  # noqa: E402

SIGN = b"RGJS"

# Duong dan tuong doi so voi thu muc assets. Khop voi jsList trong project.json
# (src/**) va loi goi runScript("script/jsb_boot.js") o AppDelegate.cpp.
DEFAULT_ROOTS = ["main.js", "src", "script"]


def compile_one(jsbcc, js_path, out_path):
    """Goi jsbcc.exe. Tra ve True neu ra duoc file .jsc khong rong."""
    proc = subprocess.run(
        [jsbcc, js_path, out_path],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    if proc.returncode != 0:
        sys.stderr.write(
            "jsbcc that bai (%d) tren %s\n%s\n"
            % (proc.returncode, js_path, proc.stdout.decode("utf-8", "replace"))
        )
        return False
    # jsbcc tra ve 0 ngay ca khi khong ghi duoc file, nen phai tu kiem tra.
    if not os.path.isfile(out_path) or os.path.getsize(out_path) == 0:
        sys.stderr.write("jsbcc khong sinh ra bytecode cho %s\n" % js_path)
        return False
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--assets", required=True, help="thu muc assets trung gian")
    ap.add_argument("--key", required=True, help="khoa XXTEA, toi da 16 byte co tac dung")
    ap.add_argument("--jsbcc", required=True, help="duong dan jsbcc.exe")
    ap.add_argument("--app", default="",
                    help="applicationId dang build; nam trong rgpack.PACKED_APPS thi sau khi "
                         "ra .jsc se BAM TEN + MA HOA ca cay assets (xem rgpack.py)")
    args = ap.parse_args()

    if not os.path.isdir(args.assets):
        sys.exit("Khong thay thu muc assets: %s" % args.assets)
    if not os.path.isfile(args.jsbcc):
        sys.exit("Khong thay jsbcc: %s" % args.jsbcc)
    if not args.key:
        sys.exit("Thieu khoa XXTEA")

    key = args.key.encode("utf-8")
    if len(key) > 16:
        # xxtea.cpp chi lay 16 byte dau. Bao truoc de khong ai tuong khoa dai hon
        # thi manh hon.
        sys.stderr.write("Canh bao: khoa dai hon 16 byte, phan thua bi bo qua.\n")

    js_files = []
    for rel in DEFAULT_ROOTS:
        path = os.path.join(args.assets, rel)
        if os.path.isfile(path):
            if path.endswith(".js"):
                js_files.append(path)
        elif os.path.isdir(path):
            for root, _dirs, files in os.walk(path):
                for name in files:
                    if name.endswith(".js"):
                        js_files.append(os.path.join(root, name))
        else:
            sys.exit("Khong thay %s trong assets — mergeAssets chua chep xong?" % rel)

    if not js_files:
        sys.exit("Khong tim thay file .js nao trong %s — sai thu muc?" % args.assets)

    tmp_dir = tempfile.mkdtemp(prefix="jsc-")
    tmp_out = os.path.join(tmp_dir, "out.jsc")
    total_js = 0
    total_jsc = 0

    for js_path in js_files:
        if not compile_one(args.jsbcc, js_path, tmp_out):
            sys.exit("Dung build: khong bien dich duoc %s" % js_path)
        with open(tmp_out, "rb") as f:
            bytecode = f.read()
        total_js += os.path.getsize(js_path)
        total_jsc += len(bytecode)

        jsc_path = js_path[:-3] + ".jsc"
        with open(jsc_path, "wb") as f:
            f.write(SIGN + encrypt(bytecode, key))
        os.remove(js_path)

    os.remove(tmp_out)
    os.rmdir(tmp_dir)

    # Chot ha: khong con .js nao sot lai trong ba goc da xu ly.
    left = [
        os.path.join(root, name)
        for rel in DEFAULT_ROOTS
        for root, _dirs, files in os.walk(os.path.join(args.assets, rel))
        for name in files
        if name.endswith(".js")
    ]
    if os.path.isfile(os.path.join(args.assets, "main.js")):
        left.append(os.path.join(args.assets, "main.js"))
    if left:
        sys.exit("Con %d file .js chua xu ly, vi du %s" % (len(left), left[0]))

    print(
        "jsc-protect: %d file, %d KB js -> %d KB jsc (da ma hoa)"
        % (len(js_files), total_js // 1024, total_jsc // 1024)
    )

    # Buoc 2 (30/09/2026): bam ten + ma hoa noi dung, CHI cho ban app trong
    # rgpack.PACKED_APPS. Phai sau buoc jsc: rgpack bam ten ".jsc" (ten ma
    # ScriptingCore se hoi), va khong ma hoa lai .jsc.
    import rgpack
    if args.app and rgpack.is_packed_app(args.app):
        rgpack.pack_tree(args.assets, key)
    elif args.app:
        print("rgpack: %s khong nam trong PACKED_APPS, giu ten that / anh ro" % args.app)


if __name__ == "__main__":
    main()
