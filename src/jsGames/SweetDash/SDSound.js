// FILE: src/jsGames/SweetDash/SDSound.js
/**
 * Âm thanh Gummy Rush (mã SweetDash): TIẾNG TẠM chép từ game có sẵn của studio (bảng tên -> file ở SDKit.SND, nguồn ở docs §Âm thanh).
 * Thiếu file = im, không lỗi. Bật / tắt theo SDSave.get().set (music / sound). Cùng tiếng trong GAP giây thì bỏ (kẹo ăn dồn).
 *
 *   SDSound.play('jump');  SDSound.music(true, 'lobby' | 'run');  SDSound.music(false);  SDSound.files() (nạp trước)
 */
var SDSound = (function () {
    var GAP = { candy: 0.045, coin: 0.06, hit: 0.2, button: 0.08, popup: 0.15, slide: 0.25, jump: 0.05, djump: 0.05 };
    var VOL = { lobby: 0.35, run: 0.45 };
    var _last = {}, _ok = {}, _inited = false, _kind = '', _on = false;

    function set(k) {
        var s = typeof SDSave !== 'undefined' ? SDSave.get().set : null;
        return !s || s[k] !== false;
    }

    function has(path) {
        var v = _ok[path];
        if (v === undefined) {
            try { v = (typeof jsb !== 'undefined' && jsb.fileUtils) ? jsb.fileUtils.isFileExist(path) : false; } catch (e) { v = false; }
            _ok[path] = v;
        }
        return v;
    }

    /** Mọi file tiếng (màn nạp gọi preloadOne từng file). */
    function files() {
        var out = [];
        for (var k in SDKit.SND) if (SDKit.SND.hasOwnProperty(k)) out.push(SDKit.snd(k));
        return out;
    }

    function preloadOne(path) {
        if (!cc.audioEngine || !has(path)) return;
        try { cc.audioEngine.preloadEffect(path); } catch (e) { cc.log('SDSound.preload: ' + e); }
    }

    function init() {
        if (_inited) return;
        _inited = true;
        var f = files();
        for (var i = 0; i < f.length; i++) preloadOne(f[i]);
    }

    /** pitch (tuỳ chọn, 0,5..2): kẹo ăn liền lên cao dần theo nhịp combo (như HBSound: playEffect(f, false, pitch, 0, 1)). */
    function play(name, pitch) {
        if (!cc.audioEngine || !set('sound')) return;
        var p = SDKit.snd(name);
        if (!p || !has(p)) return;
        var now = Date.now(), g = (GAP[name] || 0.04) * 1000;
        if (_last[name] && now - _last[name] < g) return;
        _last[name] = now;
        try {
            if (pitch && pitch !== 1) cc.audioEngine.playEffect(p, false, Math.max(0.5, Math.min(2, pitch)), 0, 1);
            else cc.audioEngine.playEffect(p, false);
        } catch (e) { cc.log('SDSound: ' + e); }
    }

    /** on: bật nhạc loại kind ('lobby' | 'run'); false: tắt. Cùng bài nên đổi chỗ chỉ đổi âm lượng. */
    function music(on, kind) {
        if (!cc.audioEngine) return;
        try {
            if (!on || !set('music')) {
                if (_on) cc.audioEngine.stopMusic();
                _on = false;
                return;
            }
            kind = kind || 'run';
            if (cc.audioEngine.setMusicVolume) cc.audioEngine.setMusicVolume(VOL[kind] || 0.4);
            if (!_on && has(SDKit.MUSIC)) { cc.audioEngine.playMusic(SDKit.MUSIC, true); _on = true; }
            _kind = kind;
        } catch (e) { cc.log('SDSound.music: ' + e); }
    }

    function stopAll() {
        try {
            if (cc.audioEngine) {
                if (_on) cc.audioEngine.stopMusic();
                if (cc.audioEngine.stopAllEffects) cc.audioEngine.stopAllEffects();
            }
        } catch (e) { /* bỏ qua */ }
        _on = false;
    }

    /** Bật / tắt cả tiếng + nhạc (nút loa). Trả trạng thái mới. */
    function toggle() {
        var s = SDSave.get().set, on = !(s.sound && s.music);
        s.sound = on; s.music = on;
        SDSave.flush();
        if (on) music(true, _kind || 'lobby'); else music(false);
        return on;
    }

    return { files: files, preloadOne: preloadOne, init: init, play: play, music: music, stopAll: stopAll, toggle: toggle,
             isOn: function () { var s = SDSave.get().set; return s.sound && s.music; } };
})();
