// Doi chieu chieu nguoc lai: file do build_jsc.py sinh ra co giai duoc bang
// dung xxtea.cpp cua engine khong. Chay truoc khi ton mot vong build release,
// vi trieu chung sai dinh dang chi la man hinh trang khong mot dong log.
//
// Bien dich (NDK 27, chay tren emulator x86_64):
//   clang++ --target=x86_64-linux-android24 -static -I<engine>/external \
//           xxtea_decrypt_probe.cpp <engine>/external/xxtea/xxtea.cpp -o probe
// Dung: probe <file_da_ma_hoa> <khoa> <file_ra>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "xxtea/xxtea.h"

static const char SIGN[] = "RGJS";
static const int SIGN_LEN = 4;

int main(int argc, char** argv) {
    if (argc != 4) { fprintf(stderr, "dung: probe <in> <key> <out>\n"); return 2; }

    FILE* f = fopen(argv[1], "rb");
    if (!f) { fprintf(stderr, "khong mo duoc %s\n", argv[1]); return 2; }
    fseek(f, 0, SEEK_END);
    long size = ftell(f);
    fseek(f, 0, SEEK_SET);
    unsigned char* buf = (unsigned char*)malloc(size);
    if (fread(buf, 1, size, f) != (size_t)size) { fprintf(stderr, "doc thieu\n"); return 2; }
    fclose(f);

    if (size <= SIGN_LEN || memcmp(buf, SIGN, SIGN_LEN) != 0) {
        fprintf(stderr, "thieu dau nhan dang RGJS\n");
        return 1;
    }

    xxtea_long outLen = 0;
    unsigned char* plain = xxtea_decrypt(buf + SIGN_LEN, (xxtea_long)(size - SIGN_LEN),
                                         (unsigned char*)argv[2],
                                         (xxtea_long)strlen(argv[2]), &outLen);
    if (!plain) { fprintf(stderr, "giai ma that bai (sai khoa?)\n"); return 1; }

    FILE* o = fopen(argv[3], "wb");
    fwrite(plain, 1, outLen, o);
    fclose(o);
    printf("ok %u byte\n", (unsigned)outLen);
    return 0;
}
