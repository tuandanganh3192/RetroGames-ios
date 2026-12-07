/**
 * OnetAssets — nơi DUY NHẤT lớp chơi / sảnh hỏi ảnh con vật.
 *
 * ═══ RESKIN 4 THẾ GIỚI (31/10/2026) ═══
 * Bộ ảnh trích từ APK gốc (hai bộ icon_1 / icon_2, bộ 1 là sprite Pokémon) đã thay hẳn bằng 4 bộ 36 con vẽ mới
 * theo mockup anh duyệt (Rừng / Trại / Biển / Kẹo — "bộ pokemon cũ bao nhiêu con, để tối đa bằng số lượng bộ cũ").
 * Mỗi thế giới một bộ nên KHÔNG còn chọn bộ icon ở sảnh: bộ đổi theo màn (onWorldOf). setSet / setList còn lại
 * dạng rỗng để ONProfile.applyIconSet và hồ sơ cũ (khoá 'set') đọc vào không ném lỗi.
 *
 * Ô giờ là THẺ vẽ sẵn (nền thẻ + con vật trong một ảnh), không còn nền ô vẽ bằng DrawNode. Ảnh 150 px / thẻ, vẽ
 * ở ON_TILE_K lần bước lưới (mockup: thẻ 43 trên bước 48).
 *
 * Nạp ảnh nằm ở onSkinUse (OnetDefs.js): đồng bộ, một thế giới một lúc.
 */

var ON_TILE_K = 0.9;

var ONAssets = (function () {

    var ICON_N = 36;          // đúng ON_TYPES
    var NATIVE_ICON = 150;    // cạnh thẻ trong atlas (tools/on_art.py TILE)
    var DEFAULT_CELL = 44;
    var _cell = DEFAULT_CELL;
    var _ready = false;

    return {

        /**
         * Nạp bộ ảnh của thế giới chứa `level` rồi gọi cb NGAY (đồng bộ). Giữ dạng callback cho khớp chỗ gọi cũ
         * (sảnh / lớp chơi dựng giao diện trong cb).
         */
        preload: function (cb, level) {
            onSkinUse(onWorldOf(level || 1));
            _ready = true;
            if (cb) cb();
        },

        /** Đổi sang thế giới của `level` (không làm gì nếu đã đúng). Trả tên thế giới. */
        useLevel: function (level) { return onSkinUse(onWorldOf(level || 1)); },

        ready: function () { return _ready; },

        setSet: function () { return true; },
        set: function () { return 1; },
        setList: function () { return []; },

        /** Khai báo cỡ một ô lưới lúc chạy. Gọi TRƯỚC mọi makeTile. */
        setCell: function (px) { _cell = (px > 0) ? px : DEFAULT_CELL; },

        cell: function () { return _cell; },

        /** Thẻ con vật loại 1..36 của thế giới đang nạp, cỡ ON_TILE_K lần bước lưới. */
        makeTile: function (type) { return onTileSp(type, Math.floor(_cell * ON_TILE_K)); },

        /** Thẻ con vật ở cỡ tuỳ ý — sảnh và popup dùng, nơi không có lưới. */
        makeTileAt: function (type, tw) { return onTileSp(type, tw); },

        makeTileOfSet: function (set, type, tw) { return onTileSp(type, tw); },

        /**
         * Vài con vật làm trang trí cho sảnh, chọn TẤT ĐỊNH theo seed (dựng lại sảnh không đổi con).
         * Bước nhảy nguyên tố cùng nhau với 36 nên không bao giờ trùng con.
         */
        heroIcons: function (n, seed) {
            var out = [], step = 7, cur = ((seed || 3) % ICON_N) + 1, i;
            n = Math.min(n || 4, ICON_N);
            for (i = 0; i < n; i++) {
                out.push(cur);
                cur = ((cur - 1 + step) % ICON_N) + 1;
            }
            return out;
        },

        nativeIcon: function () { return NATIVE_ICON; },

        iconCount: function () { return ICON_N; }
    };
})();
