/**
 * RoyalMatchController.js — cc.Scene của Royal Match.
 *
 * Cảnh chỉ là cái vỏ: vào là ra SẢNH, trừ khi có __startLevel thì vào thẳng màn
 * đó. Nhờ vậy nút back trong ván chỉ cần runScene(new RoyalMatchGameScene()) là
 * về đúng sảnh, không phải giữ tham chiếu ngược.
 *
 * ══ KHÔNG DÙNG removeAllChildren() ĐỂ ĐỔI MÀN ══
 *
 * Mấy controller cũ trong dự án (PocketSort, Lines7) đổi màn bằng
 * `this.removeAllChildren(); this.addChild(layerMoi)`. Cách đó quét sạch con của
 * SCENE, và cùng với đám con đó là cái camera mặc định — kết quả là màn đen dù
 * cây node còn nguyên vẹn, đúng con bug đã ăn của 2048.
 *
 * Ở đây startGame() dựng một cảnh MỚI rồi runScene. Engine tự dọn cảnh cũ đúng
 * cách, camera cảnh mới còn nguyên.
 *
 * ══ NẠP ART TRƯỚC KHI DỰNG ══
 *
 * Cả sảnh lẫn ván đều hỏi RMAssets ngay trong onEnter. Nếu plist chưa vào cache
 * thì getSpriteFrame trả null cho tất cả 111 khung, và thay vì báo lỗi thì màn
 * hình chỉ đơn giản là trống trơn — kiểu hỏng khó tìm nhất. Nên cảnh chờ
 * preload() xong rồi mới dựng bất cứ thứ gì.
 */

/* global RMAssets, RMLevels, RMSound, RoyalMatchLobby, RoyalMatchGameLayer, RM_FONT */

var RoyalMatchGameScene = cc.Scene.extend({

    onEnter: function () {
        this._super();
        RMSound.sceneEnter();
        var self = this;
        RMAssets.preload(function () {
            if (!self._built) { self._built = true; self._buildContent(); }
        });
    },

    onExit: function () {
        RMSound.sceneExit();      // ra portal thì tắt nhạc (đổi màn trong game thì cảnh mới vào ngay, nhạc chạy tiếp)
        this._super();
    },

    _buildContent: function () {
        var n = this.__startLevel;
        if (typeof n === 'number' && RMLevels.has(n)) {
            this.addChild(new RoyalMatchGameLayer(n));
        } else {
            // __openMap: nút MAP ở popup kết màn muốn về BẢNG CHỌN MÀN, nhưng bảng
            // đó là con của sảnh chứ không phải một cảnh riêng. Nên vẫn dựng sảnh
            // như thường rồi bảo nó mở bảng ngay — người chơi thấy đúng bảng màn,
            // không phải bấm PLAY thêm một nhát.
            var lobby = new RoyalMatchLobby(this);
            lobby.__openMapOnEnter = !!this.__openMap;
            this.addChild(lobby);
        }
    },

    /**
     * Sảnh gọi khi người chơi chấm một chặng. Chính xác hơn: bảng chọn màn
     * (RoyalMatchMap) gọi ngược lên sảnh, sảnh chuyển tiếp xuống đây.
     *
     * Không thu phí gì ở đây cả. Trước có trừ tim, nhưng tim đã gỡ hẳn — xem
     * đầu RoyalMatchProfile.js. Vào màn là vào, không cửa nào chặn.
     */
    startGame: function (levelNum) {
        var sc = new RoyalMatchGameScene();
        sc.__startLevel = levelNum;
        cc.director.runScene(sc);
    }
});
