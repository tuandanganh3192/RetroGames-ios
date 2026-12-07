/**
 * Pusoy - PusoyBot.js - BOT BA CẤP. Đọc 08-BOT-CHUNG.md trước, rồi 09 §5.
 *
 * KHÔNG chạm `cc`. `tools/pusoy-sim.js` nạp thẳng file này.
 *
 * -- PUSOY LÀ GAME DỄ LÀM BOT ĐÚNG NHẤT TRONG TÁM GAME -----------------------
 *
 * Bot ra ĐÚNG MỘT quyết định mỗi ván. Không có thông tin ẩn diễn biến theo thời
 * gian nên không có gì để đếm bài, không có chỗ nào để rò rỉ. Và không gian
 * quyết định đếm được (72.072) nên `HARD` chơi TỐI ƯU THẬT theo hàm mục tiêu.
 *
 * Nên độ khó ở đây KHÔNG điều chỉnh bằng độ sâu tìm kiếm - cấp nào cũng quét
 * hết được. Điều chỉnh bằng HÀM MỤC TIÊU:
 *
 *   EASY   xếp theo luật tay của người mới (§5.3), không quét
 *   NORMAL quét hết, tối đa hoá TỔNG SỨC MẠNH ba chi
 *   HARD   quét hết, tối đa hoá KỲ VỌNG SỐ ĐƠN VỊ ăn được (§5.4)
 *
 * Khác biệt NORMAL/HARD là khác biệt về mục tiêu, và nó là chiến lược Pusoy
 * thật: điểm game không tính theo bài mạnh bao nhiêu mà theo THẮNG BAO NHIÊU
 * CHI. Thắng chi dưới bằng sảnh thùng cũng chỉ +1 như thắng bằng hai đôi. Sức
 * mạnh vượt mức là sức mạnh bỏ đi.
 *
 * -- LUẬT TUYỆT ĐỐI: KHÔNG BAO GIỜ NỘP BÀI XẾP LỖI (§5.1) -------------------
 *
 * Ở MỌI CẤP, kể cả EASY, kể cả khi epsilon nhảy vào. Cách xếp lỗi bị lọc khỏi
 * danh sách TRƯỚC khi `CardBot.pick` chạy - ở đây việc lọc nằm ngay trong vòng
 * lặp của `PusoyArrange.step` (`if (ms < fs) continue` + luôn gán bộ mạnh hơn
 * làm chi dưới), và ở nhánh EASY nằm trong `PusoyArrange.neighbours`.
 *
 * Xếp lỗi là TỰ SÁT, không phải chơi dở. Người chơi mới xếp lỗi vì chưa hiểu
 * luật; một bot xếp lỗi thì người chơi kết luận game tính điểm sai, và họ đúng
 * khi nghi ngờ - đó là hành vi không người thật nào làm.
 *
 * -- HAI HỆ QUẢ PHẢI RƠI RA TỪ EV, KHÔNG ĐƯỢC VIẾT TAY ----------------------
 *
 * Bài mạnh thì số hạng `p x p x p` lớn nhất khi ba xác suất cân nhau, nên bot tự
 * SAN ĐỀU ba chi để săn quét. Bài yếu thì số hạng `-(1-p)^3` phạt nặng việc cả
 * ba chi đều yếu, nên bot tự DỒN VÀO HAI CHI và bỏ hẳn một chi - chiến lược
 * "2-1" của người chơi giỏi. Không có dòng nào trong file này viết hai luật đó.
 * Nếu sim đo thấy chúng không xảy ra thì hàm EV cài sai, đi kiểm chứ đừng vá.
 */

function PusoyBot(level, seed, persona) {
    CardBot.call(this, level, seed);
    this.persona = persona || null;
}

PusoyBot.prototype = Object.create(CardBot.prototype);
PusoyBot.prototype.constructor = PusoyBot;

/**
 * View của một ghế. Ở Pusoy nó nhỏ đến mức gần như tầm thường - và đó chính là
 * điều đáng nói: bot CHỈ thấy 13 lá của mình và bảng công tắc luật. Không có
 * trường nào chứa bài người khác, nên bot KHÔNG THỂ gian lận kể cả khi viết ẩu
 * (08-BOT-CHUNG §2 luật 1).
 */
PusoyBot.viewFor = function (state, seat) {
    return {
        seat: seat,
        myHand: state.hands[seat].slice(),
        rules: state.rules,
        handNo: state.handNo
    };
};

/**
 * Hệ số nhân vào `scoopBonus` của hàm EV - chỗ DUY NHẤT cá tính có tác dụng.
 *
 * Dùng lại `traits.aggression` của bảng nhân cách chung (biên 0,92..1,10) thay
 * vì thêm một khoá `scoop` riêng: bảng đó dùng chung cho tám game, thêm khoá là
 * phải sửa `CardKit/CardBot.js` - file chung của sáu game đã phát hành.
 *
 * "Ăn chắc" (aggression 0,92) ít quét cũng ít bị quét; "Liều" (1,10) hay quét
 * hay bị quét. Cả hai vẫn tối đa hoá EV ĐÚNG, chỉ lệch 10% ở một số hạng - sim
 * phải đo được chênh lệch đơn vị/ván giữa hai cá tính dưới 0,08 (§5.6).
 */
PusoyBot.prototype.scoopMul = function () {
    return this.trait('aggression');
};

/**
 * Nhịp nghĩ, ms. KHÔNG phụ thuộc bài trên tay, và ở Pusoy điều này quan trọng
 * hơn mọi game khác: thời gian tính THẬT chênh theo bài (25-45ms), nên nếu cộng
 * độ trễ vào thời gian tính thì người chơi học được cách đọc bài đối thủ qua
 * đồng hồ. Phải ĐO thời gian tính rồi BÙ cho đủ con số này (§5.5).
 *
 * Ghi đè `CardBot.thinkDelay(complexity)` - Pusoy chỉ có MỘT loại quyết định
 * nên tham số `complexity` không có nghĩa gì ở đây.
 */
PusoyBot.prototype.thinkDelay = function () {
    return Math.round((PusoyDefs.THINK_MIN + this.rng.int(PusoyDefs.THINK_SPAN)) *
                      CardBot.speedMul);
};

/**
 * Quyết định duy nhất của cả ván: xếp 13 lá thành ba chi.
 *
 * Trả { setting, delayMs, fallback } - `fallback` true nghĩa là EASY đã phải rơi
 * về NORMAL cho ván này (§5.3 bước 5). Sim đếm nó; trên 2% là vòng sửa lỗi thứ
 * tự viết sai.
 */
PusoyBot.prototype.arrange = function (view) {
    var rules = view.rules;
    var hand = view.myHand;
    var fallback = false;
    var scored;

    if (this.level === 'EASY') {
        var e = PusoyArrange.easy(hand, rules);
        if (!e.fallback) {
            // Cách xếp của luật tay LUÔN đứng đầu danh sách; epsilon 0,25 mới
            // kéo sang hàng xóm. Hàng xóm đều đã lọc xếp lỗi, nên epsilon không
            // thể đẻ ra bài lỗi.
            scored = [{ move: e.setting, score: Infinity }];
            var nb = PusoyArrange.neighbours(e.setting, rules, 2);
            for (var i = 0; i < nb.length; i++) scored.push({ move: nb[i], score: nb[i].value });
            var picked = this.pick(scored);
            return { setting: picked, delayMs: this.thinkDelay(), fallback: false };
        }
        fallback = true;   // rơi xuống nhánh NORMAL bên dưới
    }

    var ev = (this.level === 'HARD');
    var job = PusoyArrange.begin(hand, rules, {
        ev: ev,
        scoopBonus: rules.scoopBonus * (ev ? this.scoopMul() : 1),
        pct: PusoyDefs.PCT
    });
    PusoyArrange.step(job, 0);

    scored = PusoyArrange.results(job);
    var s = this.pick(scored);

    // Lưới an toàn cuối cùng. Một tay 13 lá LUÔN có ít nhất một cách xếp hợp lệ
    // (xếp 5 lá mạnh nhất xuống dưới rồi lùi dần), nên nhánh này không bao giờ
    // chạy - nhưng nộp `null` thì bàn tính điểm cho một ghế không có bài, và lỗi
    // đó im lặng. Thà trả cách xếp thô còn hơn.
    if (!s) {
        var h = hand.slice();
        PusoyState.sortHand(h);
        s = { front: h.slice(10, 13), middle: h.slice(5, 10), back: h.slice(0, 5) };
    }

    return { setting: s, delayMs: this.thinkDelay(), fallback: fallback };
};

/**
 * Pusoy không có sự kiện công khai nào trong ván để quan sát: bốn ghế xếp bài
 * đồng thời rồi ngửa một lượt. Ghi đè để nói rõ điều đó thay vì để `CardBot`
 * âm thầm nhét lá vào `mem.played` - bộ nhớ đó không ai đọc ở game này.
 */
PusoyBot.prototype.observe = function () { };

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PusoyBot: PusoyBot };
}
