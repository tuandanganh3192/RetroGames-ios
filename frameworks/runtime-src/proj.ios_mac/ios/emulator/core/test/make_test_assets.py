#!/usr/bin/env python3
"""Tạo dữ liệu thử cho rg_harness (zip mẫu + ROM thử tự làm). Ghi ra thư mục truyền vào.

    python make_test_assets.py <out_dir> [nes_rom_goc]

- zips/*.zip       : các ca giải nén (ảnh bìa đứng trước, __MACOSX, đuôi hoa, stored,
                     CRC sai, chỉ có thư mục) để so với hành vi RomExtractor.java.
- nes_battery.nes  : bản sao ROM test NES (vd instr_test-v5 của blargg, phát hành tự do)
                     bật cờ pin ở header iNES (byte 6 bit 1) để fceumm mở SRAM $6000-$7FFF —
                     ROM test ghi trạng thái/kết quả vào đúng vùng đó.
- md_sram_test.bin : ROM Mega Drive TỰ VIẾT (68000 viết tay, vài lệnh): bật màn hình, tô
                     màu nền đỏ, ghi 1 byte vào SRAM khai trong header — chỉ để kiểm
                     genesis_plus_gx nạp/chạy/lưu được, không phải game.
"""
import os
import struct
import sys
import zipfile


def write_zips(d):
    os.makedirs(d, exist_ok=True)
    rom = bytes((i * 7) & 0xFF for i in range(4096))
    with zipfile.ZipFile(os.path.join(d, "cover_first.zip"), "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("cover.png", b"\x89PNG fake cover")
        z.writestr("__MACOSX/._Game.SFC", b"junk")
        z.writestr("folder/", b"")
        z.writestr("folder/Game.SFC", rom)
    with zipfile.ZipFile(os.path.join(d, "no_match.zip"), "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("Game.BIN", b"B" * 500)
        z.writestr("readme.txt", b"hello")
    with zipfile.ZipFile(os.path.join(d, "stored.zip"), "w", zipfile.ZIP_STORED) as z:
        z.writestr("x.smc", b"S" * 1000)
    # CRC sai: tạo zip stored rồi sửa 1 byte dữ liệu (CRC trong header giữ nguyên).
    p = os.path.join(d, "bad_crc.zip")
    with zipfile.ZipFile(p, "w", zipfile.ZIP_STORED) as z:
        z.writestr("bad.sfc", b"A" * 300)
    data = bytearray(open(p, "rb").read())
    i = data.find(b"A" * 300)
    data[i + 10] ^= 0xFF
    with open(p, "wb") as f:
        f.write(data)
    with zipfile.ZipFile(os.path.join(d, "only_dir.zip"), "w") as z:
        z.writestr("empty_dir/", b"")


def patch_nes_battery(src, dst):
    data = bytearray(open(src, "rb").read())
    assert data[:4] == b"NES\x1a", "khong phai iNES"
    data[6] |= 0x02
    with open(dst, "wb") as f:
        f.write(data)


def make_md_rom(dst):
    rom = bytearray(b"\xff" * 0x20000)
    struct.pack_into(">I", rom, 0, 0x00FFFE00)      # SP ban đầu
    struct.pack_into(">I", rom, 4, 0x00000200)      # PC = 0x200
    for v in range(2, 64):                          # mọi ngắt -> rte ở 0x300
        struct.pack_into(">I", rom, v * 4, 0x00000300)
    rom[0x100:0x110] = b"SEGA MEGA DRIVE "
    rom[0x150:0x180] = b"RG SRAM TEST".ljust(48)
    rom[0x180:0x18E] = b"GM 00000000-00"
    struct.pack_into(">II", rom, 0x1A0, 0, 0x1FFFF)                 # ROM start/end
    struct.pack_into(">II", rom, 0x1A8, 0xFF0000, 0xFFFFFF)         # RAM
    rom[0x1B0:0x1B4] = b"RA\xf8\x20"                                # SRAM, byte lẻ
    struct.pack_into(">II", rom, 0x1B4, 0x200001, 0x20FFFF)
    rom[0x1F0:0x1F3] = b"JUE"
    code = b"".join([
        b"\x33\xfc\x80\x04\x00\xc0\x00\x04",                 # move.w #$8004,$C00004
        b"\x33\xfc\x81\x44\x00\xc0\x00\x04",                 # move.w #$8144,$C00004 (bật hình, mode 5)
        b"\x33\xfc\x87\x00\x00\xc0\x00\x04",                 # move.w #$8700,$C00004 (nền = màu 0)
        b"\x23\xfc\xc0\x00\x00\x00\x00\xc0\x00\x04",         # move.l #$C0000000,$C00004 (ghi CRAM 0)
        b"\x33\xfc\x00\x0e\x00\xc0\x00\x00",                 # move.w #$000E,$C00000 (đỏ)
        b"\x13\xfc\x00\x5a\x00\x20\x00\x01",                 # move.b #$5A,$200001 (SRAM)
        b"\x13\xfc\x00\xa5\x00\x20\x00\x03",                 # move.b #$A5,$200003
        b"\x60\xfe",                                         # bra.s *
    ])
    rom[0x200:0x200 + len(code)] = code
    rom[0x300:0x302] = b"\x4e\x73"                           # rte
    with open(dst, "wb") as f:
        f.write(rom)


def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    write_zips(os.path.join(out, "zips"))
    make_md_rom(os.path.join(out, "md_sram_test.bin"))
    if len(sys.argv) > 2:
        patch_nes_battery(sys.argv[2], os.path.join(out, "nes_battery.nes"))
    print("ok", out)


if __name__ == "__main__":
    main()
