/*
 * rg_input.h — trạng thái phím retropad, ghi từ luồng UI (cảm ứng / tay cầm), đọc từ
 * luồng giả lập (input_state của core). Mỗi (cổng, nguồn) là một mặt nạ bit nguyên tử;
 * trạng thái cuối = OR mọi nguồn, nên nhả nút trên tay cầm không nhả nhầm nút đang giữ
 * trên màn cảm ứng.
 *
 * Bit = RETRO_DEVICE_ID_JOYPAD_* (B=0, Y=1, SELECT=2, START=3, UP..RIGHT=4..7, A=8,
 * X=9, L=10, R=11, L2=12, R2=13, L3=14, R3=15).
 *
 * Ánh xạ nút giống LibretroDroid (input.cpp convertAndroidToLibretroKey): theo TÊN —
 * nút A của pad là RETRO A, không đảo theo vị trí. Thanh hướng của pad cảm ứng gửi
 * trục (cos, sin) của 8 hướng; quy về nút bằng round() như LibretroDroid
 * (onMotionEvent MOTION_SOURCE_DPAD) — tức ngưỡng 0,5, chéo 45° bật cả hai nút.
 */
#ifndef RG_INPUT_H
#define RG_INPUT_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define RG_INPUT_PORTS   4

enum {
    RG_SRC_TOUCH_BUTTONS = 0,
    RG_SRC_TOUCH_DPAD    = 1,
    RG_SRC_CONTROLLER    = 2,
    RG_SRC_COUNT         = 3
};

void     rg_input_reset_all(void);
void     rg_input_set_button(unsigned port, unsigned source, unsigned retro_id, int pressed);
void     rg_input_set_mask(unsigned port, unsigned source, uint32_t mask);
/* Trục thanh hướng (x phải dương, y XUỐNG dương — như màn hình và như Android). */
void     rg_input_set_dpad_axis(unsigned port, unsigned source, float x, float y);
/* Mặt nạ hướng từ trục (tách ra để test). */
uint32_t rg_input_dpad_mask_from_axis(float x, float y);
uint32_t rg_input_mask(unsigned port);

#ifdef __cplusplus
}
#endif

#endif /* RG_INPUT_H */
