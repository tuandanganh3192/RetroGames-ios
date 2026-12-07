/**
 * MinesweeperProfile.js — kho dữ liệu BỀN của dò mìn.
 *
 * Giữ đúng sáu thứ: kỷ lục THỜI GIAN theo từng cấp, cấp chọn lần trước, số ván đã
 * chơi VÀ số ván thắng THEO TỪNG CẤP, CẤP CAO NHẤT ĐÃ MỞ, và cấp đang chờ chạy hiệu
 * ứng mở khoá. Không ví coin, không kho item, không skin.
 *
 * ══ MỞ KHOÁ DẦN ═════════════════════════════════════════════════════════════
 *
 * `unlocked` = chỉ số cấp cao nhất được phép chơi. Mặc định 0 (chỉ EASY). Thắng cấp i
 * thì mở cấp i+1.
 *
 * `pending` là cờ "cấp này VỪA được mở nhưng người chơi CHƯA XEM hiệu ứng". Nó phải
 * nằm trong hồ sơ BỀN chứ không phải một biến truyền tay từ màn chơi sang sảnh: ván
 * thắng có thể kết thúc bằng một quảng cáo chèn, mà quảng cáo chèn là lúc Android hay
 * thu hồi app nhất. Mất biến tạm thì hiệu ứng mở khoá không bao giờ chạy; còn -1 ghi
 * xuống đĩa ngay khi sảnh đọc xong thì hiệu ứng chạy đúng một lần, kể cả khi app chết
 * giữa chừng.
 *
 * ══ KỶ LỤC Ở ĐÂY LÀ CÀNG NHỎ CÀNG TỐT ═══════════════════════════════════════
 *
 * Khác mọi game còn lại trong repo (2048, Onet, Galaxy Wing... đều "điểm càng cao
 * càng tốt"). Nên đừng chép nguyên noteScore của G2Profile sang: phép so là `<` chứ
 * không phải `>`, và số 0 KHÔNG có nghĩa "tệ nhất" mà có nghĩa "chưa có kỷ lục" —
 * nếu coi 0 là một kỷ lục hợp lệ thì không ván nào phá nổi nó và ô BEST đứng im mãi
 * ở 0:00. Mọi chỗ đọc kỷ lục phải kiểm `> 0` trước khi hiển thị.
 *
 * ══ CHUYỂN DỮ LIỆU BẢN CŨ ═══════════════════════════════════════════════════
 *
 * Bản trước ghi bốn khoá rời ms_best_0..ms_best_3 (giây, theo chỉ số cấp độ). Cấp độ
 * bản mới đổi cỡ bàn (9x9/10 mìn -> 10x6/8 mìn ...), nên nói cho sòng phẳng thì kỷ
 * lục cũ và mới không cùng một bài toán. Vẫn hút sang, vì:
 *   - hai bên vẫn cùng thứ nguyên (giây để dọn sạch bàn ở cấp thứ i);
 *   - mất kỷ lục sau khi cập nhật là thứ người chơi cảm nhận ngay và bực ngay, còn
 *     chuyện bàn EASY nay rộng 60 ô thay vì 81 thì không ai ngồi so;
 *   - bàn mới ở mọi cấp đều ÍT ô hơn bản cũ, nên kỷ lục cũ dễ bị phá chứ không thành
 *     bức tường không với tới (đây mới là hỏng thật: một ô BEST không bao giờ đổi
 *     được thì thôi không còn là mục tiêu).
 *
 * Bốn khoá cũ bị XOÁ sau khi hút, để không còn hai nguồn sự thật nếu code cũ còn sót
 * lại đâu đó trên CDN.
 *
 * ══ SỐ VÁN ĐÃ CHƠI / ĐÃ THẮNG TÁCH RA THEO CẤP ══════════════════════════════
 *
 * Trước đây chỉ có hai số TỔNG (`games`, `wins`) và sảnh in ra một dòng chung. Gộp
 * như thế thì con số không nói được gì: thắng 40/50 là giỏi ở EXPERT nhưng là tệ ở
 * EASY, mà bốn cấp ở đây khác nhau tới mức mật độ mìn gấp đôi. Nay mỗi cấp có ngăn
 * riêng (`gamesAt` / `winsAt`, khoá là chuỗi chỉ số cấp) và mỗi thẻ trong sảnh in ra
 * số của CHÍNH nó.
 *
 * Hai số tổng GIỮ NGUYÊN, không bỏ đi: chúng là dữ liệu thật đang nằm trên máy người
 * chơi và MinesweeperGameLayer/CDN cũ vẫn có thể còn gọi games()/wins().
 *
 * Di trú hồ sơ cũ: dồn TRỌN hai số tổng cũ vào cấp 0 (EASY). Không có cách nào suy ra
 * được cách chia thật — nhưng để trống thì người chơi cũ mở sảnh ra thấy cả bốn thẻ
 * "PLAYED 0" và đọc ngay thành "bản cập nhật xoá mất số liệu của tôi", đó mới là hỏng
 * thật. Dồn về EASY thì (a) tổng bốn ngăn vẫn đúng bằng số tổng, hai chỗ không bao giờ
 * mâu thuẫn nhau trên màn hình, và (b) EASY là cấp duy nhất chắc chắn đã mở nên gần
 * như toàn bộ số ván cũ thực sự nằm ở đó.
 *
 * Khoá mới: 'ms_profile'.
 */

var MSProfile = (function () {

    var KEY = 'ms_profile';

    // Bốn khoá của bản trước. Giữ tên tập trung ở đây; sau khi _migrate chạy một lần
    // thì chúng chỉ còn là lịch sử.
    var OLD_BEST = ['ms_best_0', 'ms_best_1', 'ms_best_2', 'ms_best_3'];

    var _p = null;

    function _readInt(key, fallback) {
        try {
            var raw = cc.sys.localStorage.getItem(key);
            var n = raw ? parseInt(raw, 10) : fallback;
            return isNaN(n) ? fallback : n;
        } catch (ex) { return fallback; }
    }

    /**
     * Ép hồ sơ về đúng hình dạng mong đợi, kiểm TỪNG TRƯỜNG.
     *
     * Không viết `if (!p) p = mặc_định` rồi thôi: hồ sơ có thể là bản của một phiên
     * bản cũ hơn thiếu vài trường, hoặc bị cắt cụt vì máy hết chỗ ngay giữa lúc ghi.
     * Thiếu một trường mà cứ thế dùng là ném TypeError ở giữa ván.
     */
    function _norm(raw) {
        var p = raw || {}, i, k;

        if (!p.best || typeof p.best !== 'object') p.best = {};
        for (i = 0; i < MS_DIFF.length; i++) {
            k = '' + i;
            if (typeof p.best[k] !== 'number' || !isFinite(p.best[k]) || p.best[k] < 0) {
                p.best[k] = 0;   // 0 = chưa có kỷ lục
            }
        }

        if (typeof p.games !== 'number' || p.games < 0) p.games = 0;
        if (typeof p.wins  !== 'number' || p.wins  < 0) p.wins  = 0;

        /*
         * Số ván / số thắng THEO CẤP.
         *
         * Hai map này sinh ra sau, nên hồ sơ đang nằm trên máy người chơi cũ không có
         * chúng. Nhận ra "hồ sơ cũ" bằng chính chỗ THIẾU map chứ không bằng một cờ
         * version: thiếu map là điều kiện duy nhất đúng đúng một lần, còn cờ version
         * thì phải nhớ tăng và quên là chạy di trú hai lần (cộng dồn số cũ hai lượt).
         */
        var legacy = !p.gamesAt || typeof p.gamesAt !== 'object';
        if (legacy) p.gamesAt = {};
        if (!p.winsAt || typeof p.winsAt !== 'object') p.winsAt = {};
        for (i = 0; i < MS_DIFF.length; i++) {
            k = '' + i;
            if (typeof p.gamesAt[k] !== 'number' || !isFinite(p.gamesAt[k]) ||
                p.gamesAt[k] < 0) p.gamesAt[k] = 0;
            if (typeof p.winsAt[k] !== 'number' || !isFinite(p.winsAt[k]) ||
                p.winsAt[k] < 0) p.winsAt[k] = 0;
        }
        // Dồn số tổng cũ về EASY — xem chú thích đầu file để biết vì sao chọn EASY.
        if (legacy && (p.games > 0 || p.wins > 0)) {
            p.gamesAt['0'] = p.games;
            p.winsAt['0']  = p.wins;
        }
        // Thắng không bao giờ được nhiều hơn số ván đã chơi. Kẹp ở đây chứ không tin
        // vào dữ liệu trên đĩa: một hồ sơ bị cắt cụt giữa lúc ghi có thể giữ được
        // winsAt mới mà mất gamesAt, và thẻ "PLAYED 3 WON 7" thì đọc ra là app hỏng.
        for (i = 0; i < MS_DIFF.length; i++) {
            k = '' + i;
            if (p.winsAt[k] > p.gamesAt[k]) p.gamesAt[k] = p.winsAt[k];
        }

        /*
         * Cấp cao nhất đã mở.
         *
         * Trường này SINH RA SAU, nên hồ sơ của những người đã chơi bản trước không có
         * nó. Gán thẳng 0 là KHOÁ LẠI mấy cấp họ đang chơi bình thường — lỗi tệ nhất
         * một bản cập nhật có thể gây ra, vì người chơi đọc nó thành "app vừa lấy mất
         * đồ của tôi". Nên suy ngược từ dữ liệu đã có: có kỷ lục ở cấp i nghĩa là đã
         * từng thắng cấp i, tức là đáng ra đã mở cấp i+1.
         */
        if (typeof p.unlocked !== 'number' || !isFinite(p.unlocked) || p.unlocked < 0) {
            p.unlocked = 0;
            for (i = 0; i < MS_DIFF.length; i++) {
                if (p.best['' + i] > 0 && i + 1 > p.unlocked) p.unlocked = i + 1;
            }
        }
        if (p.unlocked > MS_DIFF.length - 1) p.unlocked = MS_DIFF.length - 1;

        // Cấp đang chờ hiệu ứng mở khoá. -1 = không có.
        if (typeof p.pending !== 'number' || !isFinite(p.pending) ||
            p.pending < 0 || p.pending >= MS_DIFF.length || p.pending > p.unlocked) {
            p.pending = -1;
        }

        // Cấp chọn lần trước. Kiểm nằm trong khoảng chứ đừng chỉ kiểm "là số": hồ sơ
        // của một bản tương lai có thể ghi 4, mà bản này chỉ dựng bốn thẻ 0..3 nên
        // sảnh sẽ mở ra không thẻ nào được chọn và nút PLAY thành vô nghĩa.
        //
        // Kẹp thêm theo `unlocked`: hồ sơ cũ nhớ HARD, mà tiến độ suy ra chỉ tới
        // MEDIUM, thì sảnh mở ra với một thẻ đang khoá được chọn sẵn và nút PLAY chỉ
        // hiện được thông báo "chưa mở".
        if (typeof p.diff !== 'number' || p.diff < 0 || p.diff >= MS_DIFF.length) {
            p.diff = MS_DEFAULT_DIFF;
        }
        if (p.diff > p.unlocked) p.diff = p.unlocked;
        return p;
    }

    /** Hút bốn khoá ms_best_* của bản cũ rồi dọn chúng. Chỉ chạy khi chưa có hồ sơ. */
    function _migrate(p) {
        var found = false, i, v;
        for (i = 0; i < OLD_BEST.length && i < MS_DIFF.length; i++) {
            v = _readInt(OLD_BEST[i], 0);
            if (v > 0) {
                // Càng nhỏ càng tốt: chỉ ghi đè khi ngăn mới đang trống hoặc đang kém hơn.
                if (p.best['' + i] === 0 || v < p.best['' + i]) p.best['' + i] = v;
                found = true;
            }
        }
        if (!found) return false;

        try {
            for (i = 0; i < OLD_BEST.length; i++) cc.sys.localStorage.removeItem(OLD_BEST[i]);
        } catch (ex) {}
        cc.log('MSProfile: da chuyen ky luc do min ban cu');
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

    return {

        // ── Cấp độ chọn lần trước ────────────────────────────────────────
        //
        // Nhớ lại để sảnh mở ra đã sẵn thẻ đúng: người quen chơi HARD không phải bấm
        // lại cùng một thẻ mỗi lần vào game.
        diff: function () { return _load().diff; },
        setDiff: function (i) {
            if (typeof i !== 'number' || i < 0 || i >= MS_DIFF.length) return;
            var p = _load();
            // Không nhớ một cấp đang khoá: lần sau vào sảnh sẽ chọn sẵn thẻ không bấm
            // PLAY được.
            if (i > p.unlocked) return;
            if (p.diff === i) return;
            p.diff = i; _save();
        },

        // ── Mở khoá dần ──────────────────────────────────────────────────

        /** Chỉ số cấp cao nhất được phép chơi. */
        unlocked: function () { return _load().unlocked; },

        /** Cấp `i` đã mở chưa. Sảnh hỏi hàm này chứ đừng tự so với unlocked(). */
        isUnlocked: function (i) { return i <= _load().unlocked; },

        /**
         * Lấy cấp đang chờ hiệu ứng mở khoá, và XOÁ cờ ngay.
         *
         * Đọc-và-xoá trong cùng một hàm, không tách thành pendingUnlock()/clear(): chỗ
         * gọi là ctor của sảnh, mà sảnh được dựng lại mỗi lần từ ván chơi quay ra. Tách
         * hai bước thì chỉ cần một đường thoát sớm nào đó giữa chừng là cờ còn nguyên
         * và hiệu ứng chạy lại mãi.
         *
         * @return chỉ số cấp, hoặc -1 nếu không có gì để ăn mừng.
         */
        takePendingUnlock: function () {
            var p = _load();
            var v = p.pending;
            if (v < 0) return -1;
            p.pending = -1;
            _save();
            return v;
        },

        // ── Kỷ lục thời gian ─────────────────────────────────────────────
        /** Giây. Trả 0 khi CHƯA có kỷ lục — nơi gọi phải tự kiểm `> 0`. */
        best: function (i) { return _load().best['' + i] || 0; },

        /**
         * Ghi thời gian nếu nhanh hơn kỷ lục. Trả true đúng lúc VỪA phá kỷ lục cũ,
         * để bảng thắng ván hô "NEW RECORD" một lần.
         *
         * Ván THẮNG ĐẦU TIÊN của một cấp thì trả false: chưa có gì để phá thì hô "phá
         * kỷ lục" là nói dối, và người chơi sẽ nghi ngờ mọi lần hô sau đó.
         *
         * Ghi xuống đĩa ngay tại đây chứ không đợi lúc rời màn: Android giết app lúc
         * nào cũng được, mà mất kỷ lục vì hệ điều hành thu hồi bộ nhớ là lỗi người
         * chơi không bao giờ hiểu nổi.
         */
        noteWin: function (i, secs) {
            var p = _load(), k = '' + i;

            // Kéo lên tối thiểu 1 giây. Trong lược đồ này 0 nghĩa là CHƯA CÓ kỷ lục,
            // nên ghi số 0 xuống là kỷ lục tự xoá mình: thẻ ở sảnh quay về "NO RECORD"
            // và ván sau không bao giờ tính là phá kỷ lục nữa. Thắng dưới một giây
            // KHÔNG phải chuyện lý thuyết — cấp EASY chỉ cần một cú chạm đầu mở ra
            // vùng trống nuốt trọn bàn là xong ván.
            if (!(secs > 0)) secs = 1;

            var old  = p.best[k] || 0;
            var beat = (old > 0 && secs < old);
            p.games += 1;
            p.wins  += 1;
            p.gamesAt[k] = (p.gamesAt[k] || 0) + 1;
            p.winsAt[k]  = (p.winsAt[k]  || 0) + 1;
            if (old === 0 || secs < old) p.best[k] = secs;
            _save();
            return beat;
        },

        /**
         * Thắng cấp `i` -> mở cấp i+1. Trả true đúng LẦN ĐẦU cấp đó được mở.
         *
         * Tách khỏi noteWin thay vì nhét chung: noteWin đã trả về "có phá kỷ lục
         * không", và một hàm trả về hai tin khác nhau trong cùng một giá trị boolean là
         * cái bẫy đọc nhầm bày sẵn.
         *
         * Cùng lúc dựng cờ `pending` để sảnh biết mà chạy hiệu ứng mở khoá. Ghi xuống
         * đĩa ngay: giữa lúc này và lúc sảnh mở ra còn một quảng cáo chèn nữa.
         */
        unlockNext: function (i) {
            if (typeof i !== 'number' || i < 0) return false;
            var p = _load(), nxt = i + 1;
            if (nxt >= MS_DIFF.length) return false;   // đã là cấp cuối
            if (nxt <= p.unlocked) return false;       // mở từ đời nào rồi
            p.unlocked = nxt;
            p.pending  = nxt;
            _save();
            return true;
        },

        // ── Thống kê ─────────────────────────────────────────────────────
        //
        // games()/wins() là số TỔNG cả bốn cấp; gamesAt()/winsAt() là số của RIÊNG một
        // cấp. Sảnh dùng bộ theo cấp (mỗi thẻ in số của chính nó); hai hàm tổng giữ lại
        // vì hồ sơ vẫn ghi chúng và mã cũ trên CDN có thể còn gọi.
        games: function () { return _load().games; },
        wins:  function () { return _load().wins;  },

        gamesAt: function (i) { return _load().gamesAt['' + i] || 0; },
        winsAt:  function (i) { return _load().winsAt['' + i]  || 0; },

        /**
         * Ván thua (đã dùng hết hồi sinh). Chỉ tăng số ván, không tăng số thắng.
         *
         * PHẢI truyền chỉ số cấp: không có nó thì ván thua rơi vào hư không và thẻ
         * EXPERT của người thua mười lần liên tiếp vẫn hiện "PLAYED 0". Tham số thiếu
         * (mã cũ trên CDN gọi noteLoss() không đối số) thì chỉ tăng số tổng — mất chỗ
         * đặt chứ không mất dữ liệu.
         */
        noteLoss: function (i) {
            var p = _load(), k;
            p.games += 1;
            if (typeof i === 'number' && i >= 0 && i < MS_DIFF.length) {
                k = '' + i;
                p.gamesAt[k] = (p.gamesAt[k] || 0) + 1;
            }
            _save();
        }
    };
})();
