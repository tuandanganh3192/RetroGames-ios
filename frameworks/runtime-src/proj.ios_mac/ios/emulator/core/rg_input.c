/* rg_input.c — xem rg_input.h. */
#include "rg_input.h"

#include <math.h>
#include <stdatomic.h>

#include "libretro.h"

static atomic_uint s_masks[RG_INPUT_PORTS][RG_SRC_COUNT];

void rg_input_reset_all(void)
{
    for (unsigned p = 0; p < RG_INPUT_PORTS; p++)
        for (unsigned s = 0; s < RG_SRC_COUNT; s++)
            atomic_store(&s_masks[p][s], 0u);
}

void rg_input_set_button(unsigned port, unsigned source, unsigned retro_id, int pressed)
{
    if (port >= RG_INPUT_PORTS || source >= RG_SRC_COUNT || retro_id > 15) return;
    unsigned bit = 1u << retro_id;
    if (pressed) atomic_fetch_or(&s_masks[port][source], bit);
    else         atomic_fetch_and(&s_masks[port][source], ~bit);
}

void rg_input_set_mask(unsigned port, unsigned source, uint32_t mask)
{
    if (port >= RG_INPUT_PORTS || source >= RG_SRC_COUNT) return;
    atomic_store(&s_masks[port][source], mask & 0xFFFFu);
}

uint32_t rg_input_dpad_mask_from_axis(float x, float y)
{
    /* round() như LibretroDroid: |v| >= 0.5 thì bật. */
    int ix = (int)lroundf(x), iy = (int)lroundf(y);
    uint32_t m = 0;
    if (ix > 0) m |= 1u << RETRO_DEVICE_ID_JOYPAD_RIGHT;
    if (ix < 0) m |= 1u << RETRO_DEVICE_ID_JOYPAD_LEFT;
    if (iy > 0) m |= 1u << RETRO_DEVICE_ID_JOYPAD_DOWN;
    if (iy < 0) m |= 1u << RETRO_DEVICE_ID_JOYPAD_UP;
    return m;
}

void rg_input_set_dpad_axis(unsigned port, unsigned source, float x, float y)
{
    rg_input_set_mask(port, source, rg_input_dpad_mask_from_axis(x, y));
}

uint32_t rg_input_mask(unsigned port)
{
    if (port >= RG_INPUT_PORTS) return 0;
    uint32_t m = 0;
    for (unsigned s = 0; s < RG_SRC_COUNT; s++) m |= atomic_load(&s_masks[port][s]);
    return m;
}
