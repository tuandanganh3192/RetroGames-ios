/**
 * FlappyBirdHDAssets.js — nơi DUY NHẤT biết vai trò nào ứng với khung hình nào.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * TOCO WINGS (reskin 01/11/2026): HAI SHEET + HAI TẤM NỀN
 *
 * res/FlappyBirdHD sinh bằng `python tools/fb_art.py` (cắt từ mockup anh duyệt
 * và các tờ Codex nền magenta: cột totem, chim toucan, chữ số, bảng thua, popup):
 *
 *   fbh_atlas.webp + .plist   mọi khung trừ nền + popup: dải đất, cột, chim, chữ
 *                              số, logo, bảng thua, nút back (2048x2048)
 *   fbh_ui.webp + .plist      hai popup CONTINUE? / LEAVE GAME?: tấm gỗ, nút,
 *                              icon, chữ (1024x1024). Gộp vào sheet chính thì sheet
 *                              tràn lên 2048x4096 = gấp đôi RAM GPU.
 *   fbh_bg_day.webp           nền rừng ban ngày, 864x1536 (= 288x512 đơn vị ảnh)
 *   fbh_bg_eve.webp           nền rừng hoàng hôn (màn hai)
 *   fbh_fx_sparkle/glow.webp  hai mảnh hiệu ứng trắng 128x128 (chép từ res/PocketSort,
 *                              05/11 — xem BGS), không qua fb_art.py
 *
 * Hai tấm nền đứng NGOÀI sheet: art mới 3 px / đơn vị nên mỗi tấm 1.3 MP, nhét
 * vào sheet là sheet phải lên 4096. Vẫn nạp cả hai ngay từ preload và đăng ký
 * thành sprite frame cùng cache với sheet, nên lúc trời chuyển giữa ván việc phải
 * làm vẫn chỉ là đổi spriteFrame — không có cú nạp file nào chen vào lúc đang chơi.
 *
 * WebP chứ không PNG: cùng lý do Ludo Beast (ALArt) — anh dặn ảnh đẩy CDN phải tối
 * ưu; sheet PNG ~2 MB, WebP q88 ~0.55 MB.
 *
 * ════════════════════════════════════════════════════════════════════════════
 * LỌC MỊN (LINEAR), KHÔNG CÒN NEAREST
 *
 * Bộ pixel art cũ phóng 1.736 lần nên phải NEAREST cho cạnh sắc. Art mới vẽ mịn,
 * lưu 3 px / đơn vị, lên màn nhân T = 0.58 (máy 1080 px ngang ra ~1.25 px màn /
 * px ảnh, máy 720 ra ~0.83): LINEAR là đúng, NEAREST làm răng cưa viền đen.
 * Không mipmap: chưa có chỗ nào thu dưới 0.5.
 *
 * Hằng số lấy từ `gl` (jsb_opengl_constants.js) chứ không phải `cc.LINEAR` — xem
 * bẫy cũ: cc.NEAREST KHÔNG tồn tại trong bản dựng này, truyền undefined xuống
 * native là hỏng im lặng.
 */

var FBHAssets = (function () {

    var DIR   = 'res/FlappyBirdHD/';
    // Hai sheet, nạp như nhau (xem đầu file).
    var PAGES = [
        { tex: DIR + 'fbh_atlas.webp', plist: DIR + 'fbh_atlas.plist' },
        { tex: DIR + 'fbh_ui.webp',    plist: DIR + 'fbh_ui.plist' }
    ];
    var BGS   = { 'bg-day.png': DIR + 'fbh_bg_day.webp', 'bg-eve.png': DIR + 'fbh_bg_eve.webp',
    // Hai mảnh hiệu ứng TRẮNG (lấp lánh 4 cánh + quầng mềm), đứng ngoài sheet như hai tấm
    // nền: đợt "sảnh + popup wow" (anh 05/11) cần hạt lấp lánh / ánh sáng mà bộ art Toco
    // không có mảnh nào. Không vẽ bằng code, không gen: chép nguyên ps_sparkle / ps_glow
    // của res/PocketSort (đang chạy trong Coin Merge), ghi lại RGBA WebP không mất — bản
    // PNG gốc là kiểu xám + alpha, lên máy thành ô vuông trắng (memory png-xam). Nhuộm
    // màu bằng setColor, cộng sáng bằng setBlendFunc(cc.ONE, cc.ONE).
                  'fx-sparkle.png': DIR + 'fbh_fx_sparkle.webp', 'fx-glow.png': DIR + 'fbh_fx_glow.webp' };
    // Mọi tên khung trong cache mang tiền tố này (tools/fb_art.py FRAME_PREFIX):
    // bản pixel cũ dùng '0.png', 'message.png'... — trùng tên thì SpriteFrameCache
    // GIỮ khung cũ (phiên đã mở game trước khi CDN đổi), còn '0.png' trần thì dễ
    // dính khung của game khác. Code gọi tên trần, frame() tự thêm.
    var PFX   = 'tw_';
    // Sheet pixel cũ. Phiên đã mở game trước khi CDN đổi thì nó còn nằm trong cache.
    var OLD_PNG = DIR + 'fbh_atlas.png';

    // Tên khung trong sheet (tools/fb_art.py). 'night' trong code = màn hai = hoàng
    // hôn ('eve'); giữ chữ night ở phía code vì Profile / GameLayer đã gọi thế.
    var F = {
        bgDay:    'bg-day.png',
        bgNight:  'bg-eve.png',
        baseDay:  'base-day.png',
        baseNight:'base-eve.png',
        pipeDay:  'pipe-day.png',
        pipeNight:'pipe-eve.png',
        message:  'message.png',
        hint:     'hint.png',
        back:     'back.png',
        musicOn:  'music-on.png',    // nút nhạc góc trên phải (đang bật / đang tắt)
        musicOff: 'music-off.png',
        // bảng thua kiểu 1 (anh chọn 01/11): tấm biển gỗ treo dây leo, SCORE | BEST
        overTitle:'over-title.png',
        newBest:  'newbest.png',
        board:    'board.png',
        vineL:    'vine-l.png',   // dây leo nối dài lên tới chữ Game Over (xem FBH_VINE_*)
        vineR:    'vine-r.png',
        txScore:  'tx-score.png',
        txBest:   'tx-best.png',
        txAgain:  'tx-again.png',
        // hai popup (sheet fbh_ui)
        popPanel: 'pop-panel.png',
        popContinue: 'pop-continue.png',
        popLeave: 'pop-leave.png',
        txRevive: 'tx-revive.png',
        txLeave:  'tx-leave.png',
        btnGreen: 'btn-green.png',
        btnRed:   'btn-red.png',
        icVideo:  'ic-video.png',
        icX:      'ic-x.png',
        txWatch:  'tx-watch.png',
        txGiveUp: 'tx-giveup.png',
        txYes:    'tx-yes.png',
        txNo:     'tx-no.png',
        // hai mảnh hiệu ứng trắng (xem BGS) — lấp lánh / quầng sáng / hạt nắng
        fxSparkle:'fx-sparkle.png',
        fxGlow:   'fx-glow.png'
    };

    // message.png (logo + "Get Ready!" + hình hướng dẫn TAP) cắt thành 6 MẢNH CÙNG
    // TEXTURE (khung con trỏ vào đúng vùng của khung gốc trong sheet, không thêm ảnh
    // nào): màn chờ cho từng mảnh vào lần lượt rồi nhịp riêng (GameLayer._buildMsg).
    // Số đo px trong khung 645x725, gốc góc TRÊN-trái như rect texture; mỗi đường
    // cắt nằm trên dải trong suốt (đo cột / hàng alpha 05/11: logo 2-304, Get Ready
    // 328-457, mũi tên 558-601, hàng TAP 614-722; cột TAP trái 135-269, tay 290-356,
    // TAP phải 369-501) nên lọc LINEAR ở mép mảnh không ăn sang mảnh bên.
    var MSG_W = 645, MSG_H = 725;
    var MSG_PARTS = [
        ['msg-logo.png',    0,   0, 645, 316],
        ['msg-ready.png',   0, 316, 645, 192],
        ['msg-tapl.png',  125, 508, 155, 217],
        ['msg-arrow.png', 280, 508,  83, 100],
        ['msg-hand.png',  280, 608,  83, 117],
        ['msg-tapr.png',  363, 508, 157, 217]
    ];
    var _msgSplit = false;

    var _ready = false;

    function _linear(tex) {
        if (!tex || !tex.setTexParameters) return;
        try {
            var L = (typeof gl !== 'undefined' && gl.LINEAR) ? gl.LINEAR : 0x2601;
            var C = (typeof gl !== 'undefined' && gl.CLAMP_TO_EDGE) ? gl.CLAMP_TO_EDGE : 0x812F;
            tex.setTexParameters(L, L, C, C);
        } catch (e) {
            cc.log('FBHAssets: khong dat duoc LINEAR: ' + e);
        }
    }

    return {

        /**
         * Nạp sheet + hai nền. Gọi được nhiều lần, lần sau không làm gì.
         *
         * Nạp texture TRƯỚC rồi mới addSpriteFrames(plist, tex): cần có đối tượng
         * texture trong tay để đặt bộ lọc. Gọi hai đối số nên native lấy đúng bản
         * vừa nạp trong cache chứ không nạp lần thứ hai.
         */
        preload: function () {
            if (_ready) return;
            // _ready sống theo lần nạp JS: CDN đẩy bản mới thì CdnUpdater chạy lại file
            // này, _ready về false và ta vào đây lần nữa. Texture cũ cùng đường dẫn vẫn
            // nằm trong cache native (addImage trả lại bản cũ, ảnh mới không ăn) nên
            // gỡ hết trước khi nạp — xem memory anh-cdn-khong-an-ngay-trong-phien.
            try {
                for (var pi = 0; pi < PAGES.length; pi++) {
                    if (cc.textureCache.getTextureForKey(PAGES[pi].tex)) {
                        cc.spriteFrameCache.removeSpriteFramesFromFile(PAGES[pi].plist);
                        cc.textureCache.removeTextureForKey(PAGES[pi].tex);
                    }
                }
                if (cc.textureCache.getTextureForKey(OLD_PNG)) cc.textureCache.removeTextureForKey(OLD_PNG);
                for (var bk in BGS) {
                    cc.spriteFrameCache.removeSpriteFrameByName(PFX + bk);
                    if (cc.textureCache.getTextureForKey(BGS[bk])) cc.textureCache.removeTextureForKey(BGS[bk]);
                }
            } catch (e) {
                cc.log('FBHAssets: go cache cu loi: ' + e);
            }

            for (var i = 0; i < PAGES.length; i++) {
                var tex = cc.textureCache.addImage(PAGES[i].tex);
                if (!tex) { cc.log('FBHAssets: khong nap duoc ' + PAGES[i].tex); continue; }
                _linear(tex);
                cc.spriteFrameCache.addSpriteFrames(PAGES[i].plist, PAGES[i].tex);
            }
            for (var name in BGS) {
                var bt = cc.textureCache.addImage(BGS[name]);
                if (!bt) { cc.log('FBHAssets: khong nap duoc ' + BGS[name]); continue; }
                _linear(bt);
                var sz = bt.getContentSize();
                cc.spriteFrameCache.addSpriteFrame(
                    new cc.SpriteFrame(bt, cc.rect(0, 0, sz.width, sz.height)), PFX + name);
            }
            this._splitMessage();
            _ready = true;
        },

        /**
         * Đăng ký 6 khung con của message.png (MSG_PARTS) vào cache — khung nằm trong
         * cache thì native giữ nó, không bị nhả như SpriteFrame mồ côi. Khung gốc bị
         * xoay / cắt sát trong sheet (fb_art đổi cách xếp) thì thôi: màn chờ dùng
         * nguyên tấm như cũ (messageParts trả null).
         */
        _splitMessage: function () {
            _msgSplit = false;
            try {
                var mf = cc.spriteFrameCache.getSpriteFrame(PFX + F.message);
                if (!mf || mf.isRotated()) return;
                var r = mf.getRect(), os = mf.getOriginalSize(), tex = mf.getTexture();
                if (!tex || Math.abs(r.width - MSG_W) > 0.5 || Math.abs(r.height - MSG_H) > 0.5 ||
                    Math.abs(os.width - MSG_W) > 0.5 || Math.abs(os.height - MSG_H) > 0.5) return;
                for (var i = 0; i < MSG_PARTS.length; i++) {
                    var p = MSG_PARTS[i];
                    cc.spriteFrameCache.removeSpriteFrameByName(PFX + p[0]);
                    cc.spriteFrameCache.addSpriteFrame(
                        new cc.SpriteFrame(tex, cc.rect(r.x + p[1], r.y + p[2], p[3], p[4])), PFX + p[0]);
                }
                _msgSplit = true;
            } catch (e) {
                cc.log('FBHAssets: khong cat duoc message.png: ' + e);
            }
        },

        /**
         * Mảnh của message.png: [{ name, x, y }] — (x, y) là TÂM mảnh trong khung gốc,
         * px, gốc góc DƯỚI-trái (toạ độ con của một node cỡ MSG_W x MSG_H). null nếu
         * không cắt được.
         */
        messageParts: function () {
            this.preload();
            if (!_msgSplit) return null;
            var out = [];
            for (var i = 0; i < MSG_PARTS.length; i++) {
                var p = MSG_PARTS[i];
                out.push({ name: p[0], x: p[1] + p[3] / 2, y: MSG_H - (p[2] + p[4] / 2) });
            }
            return out;
        },

        MSG_W: MSG_W,
        MSG_H: MSG_H,

        ready: function () { return _ready; },

        NAMES: F,

        /** cc.SpriteFrame theo tên khung, null nếu không có. */
        frame: function (name) {
            this.preload();
            var f = cc.spriteFrameCache.getSpriteFrame(PFX + name);
            if (!f) cc.log('FBHAssets: khong co khung ' + name);
            return f;
        },

        /** cc.Sprite theo tên khung. Anchor mặc định (0.5, 0.5). */
        make: function (name) {
            var f = this.frame(name);
            return f ? new cc.Sprite(f) : new cc.Sprite();
        },

        /** Ba khung vỗ cánh của một màu chim, theo thứ tự up / mid / down. */
        birdFrames: function (id) {
            return [
                this.frame(id + 'bird-upflap.png'),
                this.frame(id + 'bird-midflap.png'),
                this.frame(id + 'bird-downflap.png')
            ];
        },

        /** Chim nằm ngửa choáng (bảng thua), khung riêng, gốc ở tâm khung. */
        dizzyFrame: function (id) {
            return this.frame(id + 'bird-dizzy.png');
        },

        /**
         * Ảnh cột của một màn. Cột TRÊN là khung riêng chứ không lật cột dưới
         * như ống cũ: thân khắc mặt tiki, lật dọc là mặt lộn ngược. Khung -top
         * đã ghép sẵn đầu cột ở mép DƯỚI (tools/fb_art.py pillars).
         */
        pipeFrame: function (night, top) {
            return this.frame((night ? F.pipeNight : F.pipeDay).replace('.png', top ? '-top.png' : '.png'));
        },

        bgFrame: function (night) {
            return this.frame(night ? F.bgNight : F.bgDay);
        },

        baseFrame: function (night) {
            return this.frame(night ? F.baseNight : F.baseDay);
        },

        /** Bề ngang dải đất, đơn vị ảnh (quấn vòng ở đúng bề ngang này). */
        baseWidth: function () {
            var f = this.frame(F.baseDay);
            return f ? f.getOriginalSize().width / FBH_TEX : 297;
        },

        // ── BẢNG ĐIỂM DỰNG BẰNG SPRITE SỐ ────────────────────────────
        //
        // Mười chữ số vẽ riêng (tờ fb_digits của Codex, đúng kiểu số "12" / "27"
        // của mockup), viền đen dày, đọc được trên cả trời ngày lẫn hoàng hôn.
        // Bề ngang mỗi chữ khác nhau ('1' hẹp nhất) nên phải cộng từng chữ một.
        // Mọi số đo ở đây là PX TRONG SHEET; node được scale cả cụm (fbhPlace).

        /** Khe giữa hai chữ số, px trong sheet. Âm: viền đen hai chữ chạm nhau như mockup. */
        DIGIT_GAP: -4,

        /** Bề ngang (px trong sheet) của một con số nếu dựng bằng sprite số. */
        numberWidth: function (n) {
            var s = String(Math.max(0, Math.round(n)));
            var w = 0;
            for (var i = 0; i < s.length; i++) {
                var f = this.frame(s.charAt(i) + '.png');
                w += f ? f.getOriginalSize().width : 90;
                if (i) w += this.DIGIT_GAP;
            }
            return w;
        },

        /**
         * Node chứa con số, canh giữa quanh gốc toạ độ của chính nó.
         *
         * Con sprite đặt bằng PX TRONG SHEET và giữ scale 1: hàm gọi đặt scale cho
         * cả node (fbhPlace), nên mọi thứ bên trong tự lên đúng cỡ. Đừng ai nhân
         * FBH.T vào đây lần nữa.
         */
        makeNumber: function (n) {
            var node = new cc.Node();
            this.setNumber(node, n);
            return node;
        },

        /** Ghi lại con số vào một node đã dựng. Dựng lại từ đầu — mỗi ván chỉ
         *  gọi vài chục lần, không đáng để giữ cache chữ số. */
        setNumber: function (node, n) {
            node.removeAllChildren(true);
            var s = String(Math.max(0, Math.round(n)));
            var total = this.numberWidth(n);
            var x = -total / 2;
            for (var i = 0; i < s.length; i++) {
                var f = this.frame(s.charAt(i) + '.png');
                if (!f) continue;
                var w = f.getOriginalSize().width;
                var sp = new cc.Sprite(f);
                sp.setPosition(x + w / 2, 0);
                node.addChild(sp);
                x += w + this.DIGIT_GAP;
            }
            node.__fbhW = total;
        }
    };
})();
