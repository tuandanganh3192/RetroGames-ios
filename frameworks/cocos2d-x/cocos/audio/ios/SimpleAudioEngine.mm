/****************************************************************************
Copyright (c) 2010 cocos2d-x.org
Copyright (c) 2017-2018 Xiamen Yaji Software Co., Ltd.

http://www.cocos2d-x.org

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
****************************************************************************/

// Nhánh ios (08/12/2026, anh: "game casual không thấy sound, nhạc game có game không"):
// SimpleAudioEngine (cc.audioEngine trong JS) chạy HẾT qua experimental::AudioEngine, như
// bên Android (audio/android/jni/cddandroidAndroidJavaEngine.cpp: tiếng hiệu ứng = AudioEngine).
//
// Bản gốc iOS dùng CocosDenshion (CDAudioManager / CDSoundEngine): tự mở MỘT thiết bị
// OpenAL riêng (alcOpenDevice) và chỉ giải mã được định dạng của Apple. Hệ quả đo trên
// Simulator (Skewer Sort): game gọi cc.audioEngine.preloadEffect trước -> CocosDenshion
// chiếm OpenAL -> AudioEngine::lazyInit() trả false -> mọi jsb.AudioEngine.play2d = -1 (nhạc
// nền lặp liền của game casual đi đường này) ; còn tiếng .ogg qua CocosDenshion thì không
// giải mã được -> game im hẳn. Nay chỉ còn một chủ OpenAL (AudioEngine, có giải mã Ogg Vorbis
// trong audio/apple/AudioDecoder.mm).
//
// Nhạc nền = một bản AudioEngine (_bgmId), lặp bằng AudioEngine::setLoop như playMusic(.., true).

#include "audio/include/SimpleAudioEngine.h"
#include "audio/include/AudioEngine.h"
#include "platform/CCFileUtils.h"

#include <list>
#include <string>

USING_NS_CC;
using namespace cocos2d::experimental;

namespace {
    int s_bgmId = AudioEngine::INVALID_AUDIO_ID;
    std::string s_bgmPath;
    float s_bgmVolume = 1.0f;
    float s_effectVolume = 1.0f;
    std::list<int> s_effectIds;

    bool bgmAlive()
    {
        if (s_bgmId == AudioEngine::INVALID_AUDIO_ID) return false;
        const AudioEngine::AudioState st = AudioEngine::getState(s_bgmId);
        return st == AudioEngine::AudioState::PLAYING || st == AudioEngine::AudioState::PAUSED ||
               st == AudioEngine::AudioState::INITIALIZING;
    }
}

namespace CocosDenshion {

static SimpleAudioEngine *s_pEngine = nullptr;

SimpleAudioEngine::SimpleAudioEngine()
{
}

SimpleAudioEngine::~SimpleAudioEngine()
{
}

SimpleAudioEngine* SimpleAudioEngine::getInstance()
{
    if (!s_pEngine)
    {
        s_pEngine = new (std::nothrow) SimpleAudioEngine();
    }
    return s_pEngine;
}

void SimpleAudioEngine::end()
{
    if (s_pEngine)
    {
        s_pEngine->stopBackgroundMusic(true);
        s_pEngine->stopAllEffects();
    }
    delete s_pEngine;
    s_pEngine = nullptr;
}

void SimpleAudioEngine::preloadBackgroundMusic(const char* pszFilePath)
{
    if (pszFilePath && *pszFilePath) AudioEngine::preload(pszFilePath);
}

void SimpleAudioEngine::playBackgroundMusic(const char* pszFilePath, bool bLoop)
{
    if (!pszFilePath || !*pszFilePath) return;
    if (s_bgmId != AudioEngine::INVALID_AUDIO_ID) AudioEngine::stop(s_bgmId);
    s_bgmPath = pszFilePath;
    s_bgmId = AudioEngine::play2d(s_bgmPath, bLoop, s_bgmVolume);
    if (s_bgmId != AudioEngine::INVALID_AUDIO_ID)
    {
        const int id = s_bgmId;
        AudioEngine::setFinishCallback(id, [id](int, const std::string&) {
            if (s_bgmId == id) s_bgmId = AudioEngine::INVALID_AUDIO_ID;
        });
    }
}

void SimpleAudioEngine::stopBackgroundMusic(bool bReleaseData)
{
    if (s_bgmId != AudioEngine::INVALID_AUDIO_ID)
    {
        AudioEngine::stop(s_bgmId);
        s_bgmId = AudioEngine::INVALID_AUDIO_ID;
    }
    if (bReleaseData && !s_bgmPath.empty()) AudioEngine::uncache(s_bgmPath);
}

void SimpleAudioEngine::pauseBackgroundMusic()
{
    if (bgmAlive()) AudioEngine::pause(s_bgmId);
}

void SimpleAudioEngine::resumeBackgroundMusic()
{
    if (bgmAlive()) AudioEngine::resume(s_bgmId);
}

void SimpleAudioEngine::rewindBackgroundMusic()
{
    if (bgmAlive()) AudioEngine::setCurrentTime(s_bgmId, 0.0f);
}

bool SimpleAudioEngine::willPlayBackgroundMusic()
{
    return true;
}

bool SimpleAudioEngine::isBackgroundMusicPlaying()
{
    return s_bgmId != AudioEngine::INVALID_AUDIO_ID &&
           AudioEngine::getState(s_bgmId) == AudioEngine::AudioState::PLAYING;
}

float SimpleAudioEngine::getBackgroundMusicVolume()
{
    return s_bgmVolume;
}

void SimpleAudioEngine::setBackgroundMusicVolume(float volume)
{
    s_bgmVolume = volume < 0.0f ? 0.0f : (volume > 1.0f ? 1.0f : volume);
    if (bgmAlive()) AudioEngine::setVolume(s_bgmId, s_bgmVolume);
}

float SimpleAudioEngine::getEffectsVolume()
{
    return s_effectVolume;
}

void SimpleAudioEngine::setEffectsVolume(float volume)
{
    s_effectVolume = volume < 0.0f ? 0.0f : (volume > 1.0f ? 1.0f : volume);
    for (int id : s_effectIds) AudioEngine::setVolume(id, s_effectVolume);
}

unsigned int SimpleAudioEngine::playEffect(const char *pszFilePath, bool bLoop,
                                           float pitch, float pan, float gain)
{
    if (!pszFilePath || !*pszFilePath) return (unsigned int)AudioEngine::INVALID_AUDIO_ID;
    const int id = AudioEngine::play2d(pszFilePath, bLoop, s_effectVolume);
    if (id != AudioEngine::INVALID_AUDIO_ID)
    {
        s_effectIds.push_back(id);
        AudioEngine::setFinishCallback(id, [](int fid, const std::string&) {
            s_effectIds.remove(fid);
        });
    }
    return (unsigned int)id;
}

void SimpleAudioEngine::stopEffect(unsigned int nSoundId)
{
    AudioEngine::stop((int)nSoundId);
    s_effectIds.remove((int)nSoundId);
}

void SimpleAudioEngine::preloadEffect(const char* pszFilePath)
{
    if (pszFilePath && *pszFilePath) AudioEngine::preload(pszFilePath);
}

void SimpleAudioEngine::unloadEffect(const char* pszFilePath)
{
    if (pszFilePath && *pszFilePath) AudioEngine::uncache(pszFilePath);
}

void SimpleAudioEngine::pauseEffect(unsigned int uSoundId)
{
    AudioEngine::pause((int)uSoundId);
}

void SimpleAudioEngine::resumeEffect(unsigned int uSoundId)
{
    AudioEngine::resume((int)uSoundId);
}

void SimpleAudioEngine::pauseAllEffects()
{
    for (int id : s_effectIds) AudioEngine::pause(id);
}

void SimpleAudioEngine::resumeAllEffects()
{
    for (int id : s_effectIds) AudioEngine::resume(id);
}

void SimpleAudioEngine::stopAllEffects()
{
    std::list<int> ids = s_effectIds;
    s_effectIds.clear();
    for (int id : ids) AudioEngine::stop(id);
}

} // endof namespace CocosDenshion {
