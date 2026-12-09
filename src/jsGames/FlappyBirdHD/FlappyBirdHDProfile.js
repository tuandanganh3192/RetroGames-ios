/**
 * FlappyBirdHDProfile.js — kho dữ liệu bền của Flappy Bird.
 *
 * Nhỏ hơn hẳn STKProfile / TCProfile, và đó là cố ý: game này KHÔNG có ví coin,
 * không có cửa hàng, không có điểm danh. Ba màu chim của bộ art gốc đều mở sẵn
 * từ đầu.
 *
 * Vì sao không khoá chim sau một mức giá: bản gốc không bán gì cả, và ba con
 * chim ấy giống hệt nhau về mọi mặt trừ màu — khoá lại thì người chơi phải cày
 * để đổi lấy đúng một thay đổi mà chính họ cũng không nhìn ra sau ba giây. Cày
 * cho một thứ vô nghĩa thì tệ hơn là không có gì để cày.
 *
 * Bốn thứ được lưu, mỗi thứ có người đọc thật:
 *   best   kỷ lục, hiện ở màn Get Ready và bảng thua
 *   bird   màu chim đang chọn (chọn ở màn Get Ready)
 *   runs   số ván đã chơi — quyết định ván này MỞ MÀN bằng trời ngày hay đêm,
 *          xem FBHProfile.startsAtNight
 *   pipes  tổng số ống đã qua, cộng dồn cả đời
 *
 * Khoá 'fbh_profile', tách hẳn khoá 'fb_best' của Pixel Bird — xem FBH_KEY.
 */

var FBHProfile = (function () {

    var _p = null;

    function _norm(raw) {
        var p = raw || {};
        if (typeof p.best  !== 'number') p.best  = 0;
        if (typeof p.runs  !== 'number') p.runs  = 0;
        if (typeof p.pipes !== 'number') p.pipes = 0;
        if (!p.bird) p.bird = FBH_BIRDS[0].id;
        if (typeof p.music !== 'boolean') p.music = true;   // nút nhạc góc phải (01/11): mặc định bật
        // Bản cũ có thể lưu một id không còn tồn tại; rơi về con đầu bảng chứ
        // đừng để lớp chơi đi tra một khung hình không có và ra sprite rỗng.
        var ok = false;
        for (var i = 0; i < FBH_BIRDS.length; i++) if (FBH_BIRDS[i].id === p.bird) ok = true;
        if (!ok) p.bird = FBH_BIRDS[0].id;
        return p;
    }

    function _load() {
        if (_p) return _p;
        var raw = null;
        try {
            var s = cc.sys.localStorage.getItem(FBH_KEY);
            if (s) raw = JSON.parse(s);
        } catch (ex) { /* hỏng thì coi như chơi lần đầu */ }
        _p = _norm(raw);
        return _p;
    }

    function _save() {
        try { cc.sys.localStorage.setItem(FBH_KEY, JSON.stringify(_p)); } catch (ex) {}
    }

    return {
        best:  function () { return _load().best;  },
        pipes: function () { return _load().pipes; },
        runs:  function () { return _load().runs;  },

        bird: function () { return _load().bird; },

        /** Nhạc nền bật / tắt (nút góc trên phải). Chỉ nhạc — tiếng hiệu ứng luôn kêu. */
        musicOn: function () { return _load().music; },
        setMusicOn: function (on) { _load().music = !!on; _save(); },
        selectBird: function (id) {
            for (var i = 0; i < FBH_BIRDS.length; i++) {
                if (FBH_BIRDS[i].id === id) { _load().bird = id; _save(); return true; }
            }
            return false;
        },

        /**
         * Ván này mở màn bằng trời ĐÊM hay trời NGÀY.
         *
         * Luân phiên theo số ván đã chơi chứ KHÔNG bốc ngẫu nhiên như bản gốc.
         * Ngẫu nhiên thì có người chơi mười ván liền không gặp trời đêm bao giờ —
         * mà nửa bộ art của game này (background-night, pipe-red) chỉ sống ở màn
         * đêm. Luân phiên thì chậm nhất ván thứ hai là thấy đủ.
         */
        startsAtNight: function () { return (_load().runs % 2) === 1; },

        /** Ghi kết quả một ván. Trả về true nếu vừa lập kỷ lục. */
        endRun: function (score, pipes) {
            var p = _load();
            p.runs += 1;
            p.pipes += (pipes > 0 ? pipes : 0);
            var isBest = score > p.best;
            if (isBest) p.best = score;
            _save();
            return isBest;
        }
    };
})();
