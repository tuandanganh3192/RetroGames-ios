/* rg_zip.c — xem rg_zip.h. Định dạng theo APPNOTE.TXT (PKWARE). */
#include "rg_zip.h"

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <zlib.h>

struct RgZip {
    FILE       *f;
    RgZipEntry *entries;
    int         count;
};

static uint16_t rd16(const uint8_t *p) { return (uint16_t)(p[0] | (p[1] << 8)); }
static uint32_t rd32(const uint8_t *p)
{
    return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

/* Tìm End Of Central Directory: chữ ký 0x06054b50 trong 64 KB + 22 byte cuối file. */
static long find_eocd(FILE *f, uint8_t eocd[22])
{
    if (fseek(f, 0, SEEK_END) != 0) return -1;
    long size = ftell(f);
    if (size < 22) return -1;
    long max_back = size < 65535 + 22 ? size : 65535 + 22;
    uint8_t *buf = (uint8_t *)malloc((size_t)max_back);
    if (!buf) return -1;
    if (fseek(f, size - max_back, SEEK_SET) != 0 || fread(buf, 1, (size_t)max_back, f) != (size_t)max_back) {
        free(buf);
        return -1;
    }
    for (long i = max_back - 22; i >= 0; i--) {
        if (rd32(buf + i) == 0x06054b50) {
            memcpy(eocd, buf + i, 22);
            free(buf);
            return size - max_back + i;
        }
    }
    free(buf);
    return -1;
}

RgZip *rg_zip_open(const char *path)
{
    FILE *f = fopen(path, "rb");
    if (!f) return NULL;
    uint8_t eocd[22];
    if (find_eocd(f, eocd) < 0) { fclose(f); return NULL; }
    uint16_t total = rd16(eocd + 10);
    uint32_t cd_size = rd32(eocd + 12);
    uint32_t cd_off = rd32(eocd + 16);
    if (cd_off == 0xFFFFFFFFu || total == 0xFFFF) { fclose(f); return NULL; }   /* zip64 */

    uint8_t *cd = (uint8_t *)malloc(cd_size ? cd_size : 1);
    if (!cd) { fclose(f); return NULL; }
    if (fseek(f, (long)cd_off, SEEK_SET) != 0 || fread(cd, 1, cd_size, f) != cd_size) {
        free(cd); fclose(f); return NULL;
    }
    RgZip *z = (RgZip *)calloc(1, sizeof(*z));
    if (z) z->entries = (RgZipEntry *)calloc(total ? total : 1, sizeof(RgZipEntry));
    if (!z || !z->entries) { free(cd); free(z); fclose(f); return NULL; }
    z->f = f;

    uint32_t p = 0;
    for (int i = 0; i < total; i++) {
        if (p + 46 > cd_size || rd32(cd + p) != 0x02014b50) break;
        RgZipEntry *e = &z->entries[z->count];
        e->flags        = rd16(cd + p + 8);
        e->method       = rd16(cd + p + 10);
        e->crc32        = rd32(cd + p + 16);
        e->comp_size    = rd32(cd + p + 20);
        e->size         = rd32(cd + p + 24);
        uint16_t nlen   = rd16(cd + p + 28);
        uint16_t xlen   = rd16(cd + p + 30);
        uint16_t clen   = rd16(cd + p + 32);
        e->local_offset = rd32(cd + p + 42);
        if (p + 46 + nlen > cd_size) break;
        size_t copy = nlen < sizeof(e->name) - 1 ? nlen : sizeof(e->name) - 1;
        memcpy(e->name, cd + p + 46, copy);
        e->name[copy] = 0;
        e->is_dir = copy > 0 && (e->name[copy - 1] == '/' || e->name[copy - 1] == '\\');
        z->count++;
        p += 46u + nlen + xlen + clen;
    }
    free(cd);
    return z;
}

void rg_zip_close(RgZip *z)
{
    if (!z) return;
    if (z->f) fclose(z->f);
    free(z->entries);
    free(z);
}

int rg_zip_count(const RgZip *z) { return z ? z->count : 0; }

const RgZipEntry *rg_zip_entry(const RgZip *z, int i)
{
    return (z && i >= 0 && i < z->count) ? &z->entries[i] : NULL;
}

int64_t rg_zip_extract_to_file(RgZip *z, int i, const char *out_path)
{
    const RgZipEntry *e = rg_zip_entry(z, i);
    if (!e || e->is_dir) return -1;
    if (e->flags & 1) return -2;                       /* mã hoá */
    if (e->method != 0 && e->method != 8) return -3;   /* nén kiểu khác */

    uint8_t lh[30];
    if (fseek(z->f, (long)e->local_offset, SEEK_SET) != 0 || fread(lh, 1, 30, z->f) != 30
        || rd32(lh) != 0x04034b50) return -4;
    long data_off = (long)e->local_offset + 30 + rd16(lh + 26) + rd16(lh + 28);
    if (fseek(z->f, data_off, SEEK_SET) != 0) return -4;

    FILE *out = fopen(out_path, "wb");
    if (!out) return -5;

    enum { CHUNK = 64 * 1024 };
    uint8_t *in = (uint8_t *)malloc(CHUNK), *buf = (uint8_t *)malloc(CHUNK);
    if (!in || !buf) { free(in); free(buf); fclose(out); remove(out_path); return -6; }

    uLong crc = crc32(0L, Z_NULL, 0);
    int64_t written = 0;
    int rc = 0;
    uint32_t left = e->comp_size;

    if (e->method == 0) {
        while (left > 0) {
            size_t want = left < CHUNK ? left : CHUNK;
            size_t got = fread(in, 1, want, z->f);
            if (got != want) { rc = -7; break; }
            crc = crc32(crc, in, (uInt)got);
            if (fwrite(in, 1, got, out) != got) { rc = -8; break; }
            written += (int64_t)got;
            left -= (uint32_t)got;
        }
    } else {
        z_stream s;
        memset(&s, 0, sizeof(s));
        if (inflateInit2(&s, -MAX_WBITS) != Z_OK) rc = -9;   /* deflate thô, không header zlib */
        int zr = Z_OK;
        while (rc == 0 && zr != Z_STREAM_END) {
            if (s.avail_in == 0) {
                if (left == 0) { rc = -10; break; }   /* dữ liệu nén hết mà chưa thấy cuối */
                size_t want = left < CHUNK ? left : CHUNK;
                size_t got = fread(in, 1, want, z->f);
                if (got != want) { rc = -7; break; }
                left -= (uint32_t)got;
                s.next_in = in;
                s.avail_in = (uInt)got;
            }
            s.next_out = buf;
            s.avail_out = CHUNK;
            zr = inflate(&s, Z_NO_FLUSH);
            if (zr != Z_OK && zr != Z_STREAM_END) { rc = -11; break; }
            size_t have = CHUNK - s.avail_out;
            if (have) {
                crc = crc32(crc, buf, (uInt)have);
                if (fwrite(buf, 1, have, out) != have) { rc = -8; break; }
                written += (int64_t)have;
            }
        }
        inflateEnd(&s);
    }
    free(in);
    free(buf);
    if (fclose(out) != 0 && rc == 0) rc = -8;

    /* Như ZipInputStream bên Java: sai CRC / sai kích thước = ZipException. */
    if (rc == 0 && ((uint32_t)crc != e->crc32 || (uint64_t)written != e->size)) rc = -12;
    if (rc != 0) { remove(out_path); return rc; }
    return written;
}
