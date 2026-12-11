// FILE: src/jsGames/Meowdoku/MDPages.js
/**
 * MDPages — các trang nhỏ (script gốc vài chục tới vài trăm dòng) port chung một file cho đỡ số file trên CDN. Mỗi
 * trang = MDUI.page({...}) đăng ký theo đường dẫn script gốc; tên hàm / biến giữ như GDScript.
 *   rank_activity_htp_page.gd  — hướng dẫn hoạt động rank: chạm bất kỳ đâu là đóng.
 */
var MDPages = (function () {
    // ------------------------------------------------------------------ rank_activity_htp_page.gd
    var RankActivityHtpPage = MDUI.page({
        _ready: function () {
            var n = this.node, self = this;
            this._icon_fish = n.find('Root/Content/CollectVisual/IconFish');
            this._text_fish = n.find('Root/Content/CollectTextFish');
            this._reward_full = n.find('Root/Content/RewardFull');
            this._anim = n.find('AnimationPlayer');
            MDInput.addInput(this, function (e) { return self._input(e); });
        },
        on_show: function () {
            this._icon_fish.setVisibleG(true);
            this._text_fish.setVisibleG(true);
            this._reward_full.setVisibleG(true);
            MDUI.animPlay(this._anim, 'Appear2');
        },
        /** _input: cửa sổ đang hiện thì cú chạm xuống nào cũng nuốt (set_input_as_handled) và đóng trang. */
        _input: function (e) {
            if (!this.is_showing()) return false;
            if (e.type === 'press') {
                MDUI.hide('rank_activity_htp');
                return true;
            }
            return false;
        }
    });
    MDLayout.script('scripts/module/rank_activity/view/rank_activity_htp_page.gd', RankActivityHtpPage);

    return { RankActivityHtpPage: RankActivityHtpPage };
})();
