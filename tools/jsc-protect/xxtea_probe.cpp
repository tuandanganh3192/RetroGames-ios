#include <stdio.h>
#include <string.h>
#include <stdlib.h>
#include "xxtea.h"
int main(){
    // Mau co do dai le (13 byte) de lo ra loi padding neu co
    unsigned char data[] = "Retrogames-13";
    unsigned char key[]  = "khoa_thu_nghiem_16";   // >16 byte, ep cat con 16
    xxtea_long outlen = 0;
    unsigned char *enc = xxtea_encrypt(data, 13, key, 16, &outlen);
    for (xxtea_long i = 0; i < outlen; i++) printf("%02x", enc[i]);
    printf("\n");
    return 0;
}
