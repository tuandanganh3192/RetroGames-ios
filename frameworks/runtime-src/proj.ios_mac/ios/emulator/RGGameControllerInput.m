/** RGGameControllerInput — xem .h. */
#if !__has_feature(objc_arc)
#error "RGGameControllerInput.m phai bien dich voi -fobjc-arc"
#endif

#import "RGGameControllerInput.h"

#import <GameController/GameController.h>

#include "core/libretro.h"
#include "core/rg_input.h"

static uint32_t rgMaskFromGamepad(GCExtendedGamepad *g)
{
    uint32_t m = 0;
#define B(cond, id) do { if (cond) m |= 1u << (id); } while (0)
    B(g.buttonA.isPressed, RETRO_DEVICE_ID_JOYPAD_A);
    B(g.buttonB.isPressed, RETRO_DEVICE_ID_JOYPAD_B);
    B(g.buttonX.isPressed, RETRO_DEVICE_ID_JOYPAD_X);
    B(g.buttonY.isPressed, RETRO_DEVICE_ID_JOYPAD_Y);
    B(g.leftShoulder.isPressed, RETRO_DEVICE_ID_JOYPAD_L);
    B(g.rightShoulder.isPressed, RETRO_DEVICE_ID_JOYPAD_R);
    B(g.leftTrigger.isPressed, RETRO_DEVICE_ID_JOYPAD_L2);
    B(g.rightTrigger.isPressed, RETRO_DEVICE_ID_JOYPAD_R2);
    if (@available(iOS 13.0, *)) {
        B(g.buttonMenu.isPressed, RETRO_DEVICE_ID_JOYPAD_START);
        B(g.buttonOptions != nil && g.buttonOptions.isPressed, RETRO_DEVICE_ID_JOYPAD_SELECT);
    }
    if (@available(iOS 12.1, *)) {
        B(g.leftThumbstickButton != nil && g.leftThumbstickButton.isPressed, RETRO_DEVICE_ID_JOYPAD_L3);
        B(g.rightThumbstickButton != nil && g.rightThumbstickButton.isPressed, RETRO_DEVICE_ID_JOYPAD_R3);
    }
#undef B
    // Thanh hướng + cần trái: GameController trục y LÊN dương; rg_input y XUỐNG dương.
    float x = g.dpad.xAxis.value, y = -g.dpad.yAxis.value;
    float sx = g.leftThumbstick.xAxis.value, sy = -g.leftThumbstick.yAxis.value;
    m |= rg_input_dpad_mask_from_axis(x, y);
    m |= rg_input_dpad_mask_from_axis(sx, sy);
    return m;
}

@implementation RGGameControllerInput {
    BOOL _started;
}

- (void)hook:(GCController *)c
{
    GCExtendedGamepad *g = c.extendedGamepad;
    if (!g) return;   // Siri Remote / micro gamepad: bỏ qua
    g.valueChangedHandler = ^(GCExtendedGamepad *pad, GCControllerElement *el) {
        rg_input_set_mask(0, RG_SRC_CONTROLLER, rgMaskFromGamepad(pad));
    };
}

- (void)onConnect:(NSNotification *)n { [self hook:n.object]; }

- (void)onDisconnect:(NSNotification *)n
{
    // Rút tay cầm giữa lúc giữ nút: nhả hết, không để nút kẹt.
    rg_input_set_mask(0, RG_SRC_CONTROLLER, 0);
}

- (void)start
{
    if (_started) return;
    _started = YES;
    NSNotificationCenter *nc = [NSNotificationCenter defaultCenter];
    [nc addObserver:self selector:@selector(onConnect:) name:GCControllerDidConnectNotification object:nil];
    [nc addObserver:self selector:@selector(onDisconnect:) name:GCControllerDidDisconnectNotification object:nil];
    for (GCController *c in [GCController controllers]) [self hook:c];
}

- (void)stop
{
    if (!_started) return;
    _started = NO;
    [[NSNotificationCenter defaultCenter] removeObserver:self];
    for (GCController *c in [GCController controllers]) c.extendedGamepad.valueChangedHandler = nil;
    rg_input_set_mask(0, RG_SRC_CONTROLLER, 0);
}

- (void)dealloc { [self stop]; }

@end
