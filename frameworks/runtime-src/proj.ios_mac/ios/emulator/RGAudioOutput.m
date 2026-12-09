/** RGAudioOutput — xem .h. */
#if !__has_feature(objc_arc)
#error "RGAudioOutput.m phai bien dich voi -fobjc-arc"
#endif

#import "RGAudioOutput.h"

#import <AVFoundation/AVFoundation.h>
#import <AudioToolbox/AudioToolbox.h>

#include <stdatomic.h>

/* Trạng thái mà luồng âm thanh đọc: tách khỏi đối tượng ObjC, chỉ là C + atomic. */
typedef struct {
    _Atomic(RgAudio *) audio;
    atomic_int muted;
} RGAudioShared;

static OSStatus rgRender(void *ref, AudioUnitRenderActionFlags *flags, const AudioTimeStamp *ts,
                         UInt32 bus, UInt32 frames, AudioBufferList *io)
{
    RGAudioShared *sh = (RGAudioShared *)ref;
    int16_t *out = (int16_t *)io->mBuffers[0].mData;
    RgAudio *a = atomic_load_explicit(&sh->audio, memory_order_acquire);
    if (!a || atomic_load_explicit(&sh->muted, memory_order_relaxed)) {
        memset(out, 0, (size_t)frames * 4);
        *flags |= kAudioUnitRenderAction_OutputIsSilence;
        return noErr;
    }
    rg_audio_pull(a, out, frames);   // thiếu thì tự rót 0
    return noErr;
}

@implementation RGAudioOutput {
    AudioUnit _unit;
    RGAudioShared *_shared;
    double _rate;
    BOOL _running;
}

+ (double)prepareSessionAndGetSampleRate
{
    AVAudioSession *s = [AVAudioSession sharedInstance];
    NSError *err = nil;
    [s setCategory:AVAudioSessionCategoryAmbient error:&err];
    [s setPreferredSampleRate:48000 error:nil];
    [s setPreferredIOBufferDuration:0.005 error:nil];   // ~256 khung ở 48 kHz
    [s setActive:YES error:&err];
    if (err) NSLog(@"RGAudioOutput: AVAudioSession loi %@", err);
    double r = s.sampleRate;
    return r > 0 ? r : 48000;
}

- (instancetype)initWithSampleRate:(double)rate
{
    if (!(self = [super init])) return nil;
    _rate = rate;
    _shared = (RGAudioShared *)calloc(1, sizeof(RGAudioShared));
    atomic_init(&_shared->audio, (RgAudio *)NULL);
    atomic_init(&_shared->muted, 0);

    AudioComponentDescription d = { kAudioUnitType_Output, kAudioUnitSubType_RemoteIO,
                                    kAudioUnitManufacturer_Apple, 0, 0 };
    AudioComponent comp = AudioComponentFindNext(NULL, &d);
    if (!comp || AudioComponentInstanceNew(comp, &_unit) != noErr) { _unit = NULL; return self; }

    AudioStreamBasicDescription f = {0};
    f.mSampleRate = rate;
    f.mFormatID = kAudioFormatLinearPCM;
    f.mFormatFlags = kLinearPCMFormatFlagIsSignedInteger | kLinearPCMFormatFlagIsPacked;
    f.mChannelsPerFrame = 2;
    f.mBitsPerChannel = 16;
    f.mBytesPerFrame = 4;
    f.mFramesPerPacket = 1;
    f.mBytesPerPacket = 4;
    AudioUnitSetProperty(_unit, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &f, sizeof(f));

    AURenderCallbackStruct cb = { rgRender, _shared };
    AudioUnitSetProperty(_unit, kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, 0, &cb, sizeof(cb));
    if (AudioUnitInitialize(_unit) != noErr) {
        AudioComponentInstanceDispose(_unit);
        _unit = NULL;
    }
    return self;
}

- (void)dealloc
{
    [self stop];
    if (_unit) {
        AudioUnitUninitialize(_unit);
        AudioComponentInstanceDispose(_unit);
    }
    free(_shared);
}

- (void)attach:(RgAudio *)audio
{
    atomic_store_explicit(&_shared->audio, audio, memory_order_release);
}

- (BOOL)start
{
    if (!_unit) return NO;
    if (_running) return YES;
    _running = AudioOutputUnitStart(_unit) == noErr;
    return _running;
}

- (void)stop
{
    if (_unit && _running) AudioOutputUnitStop(_unit);   // đồng bộ: trả về khi callback đã ngừng
    _running = NO;
}

- (void)setMuted:(BOOL)muted
{
    atomic_store_explicit(&_shared->muted, muted ? 1 : 0, memory_order_relaxed);
}

@end
