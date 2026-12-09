/**
 * RGAudioOutput — phát tiếng của core qua AudioUnit RemoteIO (độ trễ thấp nhất trên iOS,
 * render callback chạy ở luồng âm thanh thời gian thực, kéo thẳng từ vòng đệm rg_audio).
 *
 * Callback KHÔNG cấp phát, KHÔNG khoá, KHÔNG gọi ObjC — chỉ rg_audio_pull (lock-free).
 * Tắt tiếng lúc tạm dừng bằng -setMuted: (rót 0, không dừng AudioUnit để khỏi giật khi chạy lại).
 *
 * AVAudioSession: Ambient (tôn trọng nút gạt im lặng, trộn được với nhạc của người dùng) —
 * cùng loại cocos2d-x iOS đặt cho phần menu. Hỏi tần số phần cứng rồi đưa cho rg_session
 * làm tần số loa (thường 48000).
 *
 * Nhánh ios-p3. CHƯA build. -fobjc-arc. Cần AudioToolbox + AVFoundation.
 */
#import <Foundation/Foundation.h>

#include "core/rg_audio.h"

@interface RGAudioOutput : NSObject

/** Kích hoạt AVAudioSession, trả tần số mẫu phần cứng (vd 48000). */
+ (double)prepareSessionAndGetSampleRate;

- (instancetype)initWithSampleRate:(double)rate;
/** Gắn / gỡ vòng đệm. Gỡ (NULL) TRƯỚC khi rg_session_close giải phóng nó. */
- (void)attach:(RgAudio *)audio;
- (BOOL)start;
- (void)stop;
- (void)setMuted:(BOOL)muted;

@end
