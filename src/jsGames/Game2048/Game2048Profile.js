/**
 * Game2048Profile.js — kho dữ liệu BỀN của 2048.
 *
 * Giữ đúng bốn thứ, không hơn: kỷ lục theo từng cỡ bàn, thống kê nghề nghiệp, cỡ bàn
 * chọn lần trước, và cờ "đã xem tutorial". KHÔNG có ví coin, KHÔNG có kho item,
 * KHÔNG có skin — chủ dự án nói rõ game này chỉ đơn giản như mô tả.
 *
 * ══ VÌ SAO KỶ LỤC PHẢI TÁCH THEO CỠ BÀN ═════════════════════════════════════
 *
 * Bản cũ lưu một khoá 'g2048_best' duy nhất, và đó là thứ hỏng ngay khi thêm lựa chọn
 * cỡ bàn: bàn 8x8 có 64 ô nên điểm của nó cao hơn bàn 4x4 khoảng một bậc độ lớn.
 * Chung một ô "BEST" thì ván 8x8 đầu tiên xoá sổ vĩnh viễn kỷ lục 4x4 mà người chơi đã
 * cày cả tuần, và từ đó ô BEST của bàn 4x4 hiện một con số không bao giờ với tới được
 * — tức là ô đó thôi không còn là mục tiêu nữa, nó thành lời chê.
 *
 * Bốn cỡ bàn = bốn bảng điểm riêng. Cùng lý do với chuyện Onet tách kỷ lục theo độ khó.
 *
 * ══ CHUYỂN DỮ LIỆU CŨ ═══════════════════════════════════════════════════════
 *
 * Bản trước ghi bốn khoá localStorage rời: g2048_best / g2048_games / g2048_besttile /
 * g2048_merges. Người đã chơi bản cũ mà mở bản này lên phải thấy đúng kỷ lục của họ,
 * nếu không thì với họ đây là "bản cập nhật làm mất điểm". Nên lần đầu tạo hồ sơ,
 * _migrate() hút bốn khoá đó vào — và dồn kỷ lục điểm/ô vào NGĂN 4x4, vì bản cũ chỉ
 * có bàn 4x4.
 *
 * Bốn khoá cũ được XOÁ sau khi hút. Để lại thì lần sau cài đè bản cũ hơn (hoặc code cũ
 * còn sót trên CDN) lại ghi vào chúng, và ta có hai nguồn sự thật.
 *
 * Khoá mới: 'g2048_profile'.
 */

var G2Profile = (function () {

    var KEY = 'g2048_profile';

    // Bốn khoá của bản trước. Giữ tên ở đây chứ không rải trong code: sau khi
    // _migrate chạy một lần thì chúng chỉ còn là lịch sử.
    var OLD_BEST   = 'g2048_best';
    var OLD_GAMES  = 'g2048_games';
    var OLD_TILE   = 'g2048_besttile';
    var OLD_MERGES = 'g2048_merges';

    var _p = null;

    function _readInt(key, fallback) {
        try {
            var raw = cc.sys.localStorage.getItem(key);
            var n = raw ? parseInt(raw, 10) : fallback;
            return isNaN(n) ? fallback : n;
        } catch (ex) { return fallback; }
    }

    /**
     * Ép hồ sơ về đúng hình dạng mong đợi.
     *
     * Kiểm từng trường một chứ không `if (!p) p = mặc định`: hồ sơ có thể là bản của
     * một phiên bản cũ hơn thiếu vài trường, hoặc bị cắt cụt vì máy hết chỗ giữa lúc
     * ghi. Thiếu một trường mà cứ thế dùng là ném TypeError ở giữa ván.
     */
    function _norm(raw) {
        var p = raw || {}, i, k;

        if (!p.best || typeof p.best !== 'object') p.best = {};
        if (!p.tile || typeof p.tile !== 'object') p.tile = {};
        for (i = 0; i < G2_SIZES.length; i++) {
            k = '' + G2_SIZES[i];
            if (typeof p.best[k] !== 'number' || !isFinite(p.best[k]) || p.best[k] < 0) p.best[k] = 0;
            if (typeof p.tile[k] !== 'number' || !isFinite(p.tile[k]) || p.tile[k] < 0) p.tile[k] = 0;
        }

        if (typeof p.games  !== 'number' || p.games  < 0) p.games  = 0;
        if (typeof p.merges !== 'number' || p.merges < 0) p.merges = 0;

        // Cỡ bàn chọn lần trước. Phải kiểm có nằm trong G2_SIZES không, đừng chỉ kiểm
        // "là số": hồ sơ của một bản tương lai có thể ghi 7, mà bản này không dựng nổi
        // bàn 7x7 trong sảnh nên sảnh sẽ mở ra không ô nào được chọn.
        if (G2_SIZES.indexOf(p.size) < 0) p.size = G2_DEFAULT_SIZE;

        if (typeof p.tut !== 'number') p.tut = 0;   // 0 = chưa xem tutorial
        return p;
    }

    /** Hút dữ liệu bản cũ vào ngăn 4x4 rồi dọn khoá cũ. Chỉ chạy khi chưa có hồ sơ. */
    function _migrate(p) {
        var best   = _readInt(OLD_BEST,   0);
        var games  = _readInt(OLD_GAMES,  0);
        var tile   = _readInt(OLD_TILE,   0);
        var merges = _readInt(OLD_MERGES, 0);
        if (!best && !games && !tile && !merges) return false;

        if (best > p.best['4']) p.best['4'] = best;
        if (tile > p.tile['4']) p.tile['4'] = tile;
        p.games  += games;
        p.merges += merges;

        // Người đã chơi bản cũ thì đã biết luật rồi — đừng bắt họ xem tutorial.
        p.tut = 1;

        try {
            cc.sys.localStorage.removeItem(OLD_BEST);
            cc.sys.localStorage.removeItem(OLD_GAMES);
            cc.sys.localStorage.removeItem(OLD_TILE);
            cc.sys.localStorage.removeItem(OLD_MERGES);
        } catch (ex) {}
        cc.log('G2Profile: da chuyen du lieu 2048 ban cu (best=' + best + ')');
        return true;
    }

    function _load() {
        if (_p) return _p;
        var raw = null, fresh = false;
        try {
            var s = cc.sys.localStorage.getItem(KEY);
            if (s) raw = JSON.parse(s); else fresh = true;
        } catch (ex) { fresh = true; }
        _p = _norm(raw);
        if (fresh && _migrate(_p)) _save();
        return _p;
    }

    function _save() {
        try { cc.sys.localStorage.setItem(KEY, JSON.stringify(_p)); } catch (ex) {}
    }

    function _k(size) { return '' + size; }

    return {

        // ── Cỡ bàn ───────────────────────────────────────────────────────
        //
        // Nhớ lựa chọn lần trước để sảnh mở ra đã sẵn ô đúng: người chơi 8x8 không
        // phải bấm lại cùng một ô mỗi lần vào game.
        size: function () { return _load().size; },
        setSize: function (n) {
            if (G2_SIZES.indexOf(n) < 0) return;
            var p = _load();
            if (p.size === n) return;
            p.size = n; _save();
        },

        // ── Kỷ lục theo cỡ bàn ───────────────────────────────────────────
        best: function (size) { return _load().best[_k(size)] || 0; },
        bestTile: function (size) { return _load().tile[_k(size)] || 0; },

        /**
         * Ghi điểm nếu vượt kỷ lục. Trả về true đúng lúc VỪA vượt, để lớp chơi bật
         * băng-rôn "NEW BEST" một lần chứ không phải mỗi nước đi sau đó.
         *
         * Ghi ngay tại đây chứ không đợi lúc kết ván: Android giết app lúc nào cũng
         * được, và mất kỷ lục vì hệ điều hành thu hồi bộ nhớ là lỗi người chơi không
         * bao giờ hiểu nổi.
         */
        noteScore: function (size, score) {
            var p = _load(), k = _k(size);
            if (score <= (p.best[k] || 0)) return false;
            var had = (p.best[k] || 0) > 0;
            p.best[k] = score; _save();
            return had;   // ván đầu tiên đời người thì không hô "NEW BEST"
        },

        noteTile: function (size, tile) {
            var p = _load(), k = _k(size);
            if (tile <= (p.tile[k] || 0)) return false;
            p.tile[k] = tile; _save();
            return true;
        },

        // ── Thống kê nghề nghiệp ─────────────────────────────────────────
        games:  function () { return _load().games;  },
        merges: function () { return _load().merges; },
        noteGameOver: function (merges) {
            var p = _load();
            p.games  += 1;
            p.merges += (merges || 0);
            _save();
        },

        // ── Tutorial ─────────────────────────────────────────────────────
        tutorialDone: function () { return _load().tut === 1; },
        markTutorial: function () { _load().tut = 1; _save(); }
    };
})();
