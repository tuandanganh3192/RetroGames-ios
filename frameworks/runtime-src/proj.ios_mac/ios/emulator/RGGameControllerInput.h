/**
 * RGGameControllerInput — tay cầm thật (MFi / Xbox / DualShock / DualSense) qua
 * GameController.framework, ghi vào nguồn RG_SRC_CONTROLLER của cổng 0 (rg_input.h).
 *
 * Ánh xạ THEO TÊN như LibretroDroid (KEYCODE_BUTTON_A -> RETRO A ...): buttonA -> A,
 * buttonB -> B, buttonX -> X, buttonY -> Y, vai L1/R1 -> L/R, cò L2/R2 -> L2/R2,
 * Menu -> START, Options -> SELECT, thanh hướng + cần trái (ngưỡng 0,5) -> hướng.
 * Pad cảm ứng vẫn hiện khi có tay cầm (Android cũng vậy).
 *
 * Nhánh ios-p3. CHƯA build. -fobjc-arc. Cần GameController.framework.
 */
#import <Foundation/Foundation.h>

@interface RGGameControllerInput : NSObject
- (void)start;
- (void)stop;
@end
