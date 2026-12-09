/**
 * Flappy Bird — FlappyBirdHDController.js — cửa vào cảnh chơi.
 *
 * Không có sảnh, khác TwoCars / Galaxy Wing. Game này chỉ có một luật chơi, một
 * bảng điểm, ba màu chim mở sẵn — dựng thêm một màn sảnh thì màn ấy chẳng có gì
 * để bày ngoài đúng cái nút PLAY, tức là bắt người chơi bấm thêm một nhát trước
 * mỗi ván mà không đổi lại được gì. Việc duy nhất đáng có trong sảnh là chọn màu
 * chim, và nó đã nằm ngay trên màn GET READY của bản gốc rồi.
 *
 * Nên scene này chỉ mở thẳng lớp chơi. Nút back do _addBackButton dựng bên trong
 * lớp chơi, bấm là về thẳng menu app.
 */
var FlappyBirdHDGameScene = cc.Scene.extend({
    onEnter: function () {
        this._super();
        this.addChild(new FlappyBirdHDGameLayer());
    }
});
