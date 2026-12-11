/**
 * GalaxyWingBoss - boss cuối màn.
 *
 * Tách khỏi lớp game vì đây là phần dày nhất và cũng là phần hay phải chỉnh
 * nhất: tám kiểu bắn, ba pha, tám con boss. Để chung với vòng lặp chính thì
 * mỗi lần sửa độ khó lại phải đụng vào file điều khiển cả ván.
 *
 * Boss không tự vẽ đạn và không tự biết va chạm. Nó chỉ gọi ngược lên lớp game
 * qua ba cửa: spawnEnemyBullet(), spawnMinion(), onBossPhase(). Nhờ vậy đạn của
 * boss đi chung một hệ va chạm với đạn của lính thường, không có đường riêng.
 *
 * Về 'laser': bản gốc quét một chùm tia liền. Ở đây nó là một quạt đạn dày quét
 * từ trong ra ngoài. Lý do không làm tia liền: tia liền cần kiểu va chạm
 * đoạn-thẳng riêng, thành hệ va chạm thứ hai chỉ phục vụ một chiêu. Quạt đạn dày
 * nhìn gần như nhau mà vẫn đi chung một hệ.
 */

// Đạn boss bay nhanh hơn đạn lính thường một chút cho ra sức nặng.
var GW_BOSS_BULLET_MUL = 1.15;

// Nhịp bắn của từng kiểu, tính bằng khung hình giữa hai loạt.
var GW_PATTERN_COOLDOWN = {
    aimed:   46,
    spread:  62,
    spiral:  7,
    ring:    120,
    laser:   9,
    wave:    78,
    minions: 260,
    claws:   54
};

// ── CHIÊU RIÊNG của từng con boss ───────────────────────────────────
//
// Tám kiểu bắn ở trên dùng CHUNG cho mọi boss, nên hạ xong con thứ ba là người
// chơi đã thấy hết vốn liếng của trò này: từ đó về sau boss chỉ khác nhau ở
// hình vẽ và ở lượng máu. Mỗi con một chiêu riêng (def.sig, khai ở
// GalaxyWingDefs.js) là thứ duy nhất làm trận boss thứ mười khác trận thứ hai.
//
// 320 khung ≈ 5,3 giây giữa hai lần. Cố ý THƯA: chiêu riêng là chỗ diễn, phải
// có khoảng lặng trước nó thì mắt mới bắt được, và nhồi dày thì nó lẫn vào nền
// đạn chung — đúng cái "bắn quá nhiều gây rối mắt" phải tránh. Lần đầu nổ sớm
// hơn (0,55 chu kỳ) để trận nào cũng kịp thấy chiêu riêng ít nhất một lần trước
// khi boss đổi pha.
var GW_SIG_COOLDOWN = 320;

// Càng ném ra rồi bay về. Đau hơn một viên đạn thường (12) nhưng nhẹ hơn cú đâm
// vào thân boss: nó là đòn NÉ ĐƯỢC — bay chậm, xoay tít, nhìn thấy từ xa.
var GW_CLAW_DMG = 20;
var GW_CLAW_TIME = 1.5;

// Cầu dẫn đường. Bay CHẬM (118 so với 210 của đạn thường) và bẻ lái CÓ HẠN
// (1,35 radian mỗi giây, tức hơn nửa vòng trong bốn giây): hai con số này khoá
// chặt nhau để quả cầu luôn né được bằng cách CẮT NGANG MẶT nó — chạy ra xa là
// thua vì nó bám dai, lách qua sát người là nó lượn hụt. Nó phạt đúng cái thói
// đứng lì một chỗ mà tám kiểu bắn cũ không phạt được.
//
// Sát thương 14 (giữa đạn thường 12 và càng 20) và sống 4,5 giây rồi tự tan để
// không bao giờ có quá một lứa cầu trên màn cùng lúc.
var GW_ORB_SPEED = 118;
var GW_ORB_TURN  = 1.35;
var GW_ORB_DMG   = 14;
var GW_ORB_LIFE  = 4.5;

var GWBoss = cc.Class.extend({

    /**
     * @param layer  lớp game, phải có spawnEnemyBullet / spawnMinion / onBossPhase
     * @param stage  số màn (1..GW_LAST_STAGE) — chỉ để ghi nhật ký/đặt tên
     * @param def    def boss đã tính sẵn (gwBossOf / gwGiantOf). Thiếu thì tự tra.
     *
     * Nhận def TỪ NGOÀI chứ không tự tra GW_BOSS_DEFS[stage] như trước: với 200
     * màn thì bảng 8 phần tử không còn đánh chỉ số theo màn được nữa, và màn mốc
     * còn phải lấy từ bảng KHÁC hẳn (GW_GIANT_DEFS). Ai gọi thì người đó biết đang
     * dựng boss thường hay boss khổng lồ.
     */
    ctor: function (layer, stage, def) {
        this._layer = layer;
        this._stage = Math.max(1, Math.round(stage));
        this._def = def || gwBossOf(this._stage);

        this.hp = this._def.hp;
        this.maxHp = this._def.hp;
        this.phase = 0;
        this.giant = !!this._def.giant;
        // Ảnh MỘT KHUNG (boss khổng lồ + 22 boss thường vẽ mới 03/11) thì không có chuỗi
        // hoạt ảnh nào chạy, nên mượn nhịp sống của boss khổng lồ (_breathe). Chủ dự
        // án: "con ko có [anim] thì dùng action nhé".
        this._still = this.giant || GWAssets.isStill(this._def.role);

        this._sp = GWAssets.bossSprite(this._def);
        var sz = GWAssets.sizeOf(this._sp);
        // Hộp va chạm suy từ sprite sau khi co, không từ bảng số. Thu vào 82%
        // vì ảnh máy bay nào cũng có viền trong suốt quanh mép - lấy nguyên
        // khung ảnh thì người chơi ăn đạn ở chỗ nhìn rõ là trống.
        this.w = sz.w * 0.82;
        this.h = sz.h * 0.82;
        // Cỡ THẬT của ảnh, giữ riêng khỏi hộp va chạm. Hai con số này phục vụ hai
        // việc khác nhau và trước đây bị gộp làm một: hộp va chạm cố tình nhỏ hơn
        // ảnh 18% (viền trong suốt), nên lấy nó đi kẹp mép màn hình thì boss được
        // phép thò ra ngoài đúng 9% bề ngang, còn lấy nó tính chỗ đậu thì đỉnh
        // boss cao hơn chỗ định cho 9% chiều cao. Boss thường rộng ~90 nên 9% là
        // bốn pixel, không ai thấy; boss khổng lồ rộng ~250 thì thành cụt hẳn một
        // bên cánh và đè lên hàng chữ hàng STAGE (thấy ở màn 40).
        this._vw = sz.w;
        this._vh = sz.h;

        this.x = layer._W * 0.5;
        this.y = layer._H + this.h;      // vào sân từ trên màn
        this._sp.setPosition(this.x, this.y);
        layer.addChild(this._sp, 6);

        this._dir = 1;
        this._entering = true;
        this._spiralAngle = 0;
        this._laserAngle = 0;
        this._laserDir = 1;
        this._flash = 0;

        // Mỗi kiểu bắn giữ đồng hồ riêng, lệch pha nhau để pha 3 không dồn cả
        // ba loạt vào đúng một khung hình rồi im lặng một lúc lâu.
        this._cd = {};
        var all = ['aimed', 'spread', 'spiral', 'ring', 'laser', 'wave', 'minions', 'claws'];
        for (var i = 0; i < all.length; i++) {
            this._cd[all[i]] = Math.floor(Math.random() * 30);
        }

        // Chiêu riêng của con này (xem GW_SIG_COOLDOWN). Def cũ không có trường
        // 'sig' thì boss chạy y như trước, không có chiêu nào thêm.
        this._sig   = this._def.sig || null;
        this._sigCd = Math.round(GW_SIG_COOLDOWN * 0.55);
        // Càng đang bay. Boss tự quản lấy chứ không đẩy sang mảng đạn của lớp
        // game: đạn là chất điểm bay thẳng, còn càng thì ném ra RỒI QUAY VỀ và
        // xoay tít — nhét nó vào _eBullets là phải thêm nhánh riêng vào đúng cái
        // vòng lặp nóng nhất của game để phục vụ một chiêu.
        this._claws = [];
        // Cầu dẫn đường cũng phải boss tự quản, cùng một lý do: nó ĐỔI HƯỚNG
        // theo người chơi từng khung, còn _eBullets là mảng chất điểm bay thẳng.
        // Để riêng khỏi _claws (không gộp một mảng rồi switch theo 'kind') vì hai
        // thứ này chết theo hai kiểu khác nhau — càng chết khi quay về tới nơi,
        // cầu chết khi hết hạn — gộp lại là điều kiện thoát vòng lặp thành rối.
        this._orbs = [];

        // Boss KHỔNG LỒ là ảnh MỘT KHUNG (bản gốc vẽ tay từng tấm, không có chuỗi
        // hoạt ảnh), nên nếu không làm gì thì nó đứng chết cứng giữa màn — một khối
        // to đùng bất động đọc ra như ảnh nền dán vào, không ra sinh vật đang sống.
        // Cách làm nhịp sống cho nó: xem GW_GIANT_IDLE và _breathe().
        //
        // Không đụng tới this.w/this.h nên hộp va chạm đứng yên: cái thở là chuyện
        // của mắt, không phải chuyện của luật chơi.
        this._idleT = 0;    // đồng hồ lắc/dập dềnh, chạy đều
        this._flapT = 0;    // đồng hồ CÁNH, chạy nhanh dần theo pha máu
        // Chỗ lệch của SPRITE so với chỗ đứng thật (this.x/this.y). Giữ thành
        // hai trường chứ không trả về từ _breathe: từ khi có lắc ngang thì mỗi
        // khung có HAI số phải chuyển ra, mà cấp một object {x,y} mỗi khung là
        // đúng cái bẫy rác trong vòng lặp nóng.
        this._offX = 0;
        this._offY = 0;
        this._glow = null;
        if (this._still) {
            // Cỡ nền để _breathe nhân vào. Phải chụp lại ở đây chứ không gọi
            // getScale() mỗi khung: khung trước _breathe đã đổi scale rồi, đọc
            // lại là nhân dồn và con boss phình vô hạn sau vài giây.
            this._baseScale = this._sp.getScale();
            this._baseRot   = GWAssets.baseRotation(this._def.role);
            // Sải cánh giãn ra tới +8,5%, cộng thêm quãng lắc ngang / dập dềnh,
            // nên cỡ THẬT lúc dang rộng hơn cỡ lúc dựng. Cộng luôn vào _vw/_vh
            // chứ không kẹp theo cỡ tĩnh: nếu không, đúng nhịp dang cánh mà boss
            // đang chạm mép thì nó thò ra mấy đơn vị, và cái thò ra đó nhấp nháy
            // theo nhịp cánh - khó lần ra hơn hẳn so với một khoảng lệch cố định.
            // _vh cũng phải cộng cả biên dập dềnh vì nó là thứ quyết định chỗ
            // đậu: thiếu nó thì đúng đỉnh nhịp boss dập dềnh lên đè vào thanh
            // máu và hàng chữ STAGE.
            this._vw = this._vw * (1 + GW_GIANT_IDLE.spanAmp)  + 2 * GW_GIANT_IDLE.swayAmp;
            this._vh = this._vh * (1 + GW_GIANT_IDLE.thickAmp) + 2 * GW_GIANT_IDLE.bobAmp;

            // Lớp đèn: mắt / lòng động cơ / lõi, phủ blend cộng lên thân và
            // đập theo nhịp riêng. Đây là thứ duy nhất trong cả nhịp sống này
            // đọc ra "có gì đó BÊN TRONG con boss đang chạy", chứ co giãn và
            // nghiêng lắc thì rốt cuộc vẫn chỉ là tấm ảnh đang bị nắn.
            //
            // Con của _sp chứ không phải của lớp game: ăn theo luôn cả chỗ đặt,
            // tỉ lệ co lẫn góc nghiêng của thân, nên không bao giờ lệch khỏi
            // mắt boss dù thân đang lắc kiểu gì. Đặt ở tâm khung ảnh cha, rồi
            // phóng theo TỈ LỆ hai khung ảnh chứ không phóng hằng số 2: file đèn
            // đang ghi ở nửa độ phân giải để đỡ 2,3 MB trên CDN (nó là ảnh đã
            // nhoe sẵn, phóng lên không ai thấy khác), và cứ đo tỉ lệ thế này
            // thì hôm nào đổi lại cỡ file cũng không phải sờ vào code.
            this._glow = GWAssets.glowSprite(this._def.role);
            if (this._glow) {
                var cs = this._sp.getContentSize();
                var gs = this._glow.getContentSize();
                this._glow.setPosition(cs.width * 0.5, cs.height * 0.5);
                if (gs.width > 0) this._glow.setScale(cs.width / gs.width);
                this._sp.addChild(this._glow);
                this._pulseGlow();
            }
        }
    },

    /**
     * Cho lớp đèn đập. Chỉ gọi lúc dựng boss và mỗi lần LÊN PHA — không gọi
     * theo khung, nên dựng action ở đây là rẻ.
     *
     * Lệch pha giữa các lần đánh bằng cách đặt độ mờ ban đầu ngẫu nhiên chứ
     * không chèn cc.delayTime vào đầu: cc.sequence chứa repeatForever là mẫu
     * KHÔNG được đỡ (sequence phải biết tổng thời lượng), còn cách này cho
     * đúng kết quả mong muốn — nhịp đầu ngắn dài khác nhau tuỳ chỗ bắt đầu.
     */
    _pulseGlow: function () {
        var G = GW_GIANT_IDLE;
        // Máu càng thấp nhịp đèn càng gấp. Cùng tin báo với nhịp cánh, nhưng
        // đèn thì thấy được cả khi boss đang đứng khuất sau lưới đạn.
        var k = 1 / (1 + G.glowPhase * this.phase);
        this._glow.stopAllActions();
        this._glow.setOpacity(G.glowMin +
            Math.floor(Math.random() * (G.glowMax - G.glowMin)));
        this._glow.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(G.glowUp   * k, G.glowMax),
            cc.fadeTo(G.glowDown * k, G.glowMin))));
    },

    /**
     * Nhịp sống của boss khổng lồ: quạt cánh + nghiêng thân + dập dềnh.
     *
     * Tính bằng số học từng khung chứ KHÔNG bằng cc action, khác bản trước.
     * Ba lý do, theo thứ tự quan trọng:
     *
     *   1. Ba nhịp phải lệch chu kỳ nhau mới ra "đang sống" (xem GW_GIANT_IDLE).
     *      Ghép ba repeatForever chu kỳ lẻ là ba hàng chờ riêng, còn ở đây chỉ
     *      là ba lần gọi sin trên cùng một đồng hồ — đọc ra ngay nhịp nào đang
     *      chạy nhanh chậm ra sao.
     *   2. Nhịp cánh phải NHANH DẦN theo pha máu. Với cc action thì mỗi lần
     *      lên pha là phải gỡ action cũ, dựng action mới, và nó sẽ nhảy về đầu
     *      chu kỳ — cánh khựng một cái đúng lúc boss vừa đổi bài.
     *   3. Bản cũ dùng scaleBy/rotateBy (cộng dồn tương đối). Sai số dấu phẩy
     *      động tích lại qua hàng nghìn vòng, đánh trận boss dài là cỡ boss trôi
     *      dần. Gán tuyệt đối theo _baseScale thì không có đường trôi nào.
     *
     * Ngoại lệ duy nhất là lớp ĐÈN: nó chạy bằng cc.Action (xem _pulseGlow) vì
     * chỉ đổi một thuộc tính và không phải khớp pha với ba nhịp trên.
     *
     * Không trả về gì; chỗ lệch của sprite nằm ở this._offX/_offY để bên gọi
     * cộng vào chỗ đặt (KHÔNG cộng vào this.x/this.y — hộp va chạm phải đứng
     * yên, cái thở là chuyện của mắt chứ không phải của luật chơi).
     */
    _breathe: function (dt) {
        var G = GW_GIANT_IDLE;
        this._idleT += dt;
        this._flapT += dt * (1 + G.flapPhase * this.phase);

        // Sải cánh co giãn, thân dẹt ngược pha. Đây là cả cái "vẫy cánh":
        // nhìn từ trên xuống, con vật quạt cánh thì bề ngang là thứ đổi,
        // không phải cỡ tổng thể.
        var s = Math.sin(this._flapT * G.flapHz * 2 * Math.PI);
        this._sp.setScaleX(this._baseScale * (1 + G.spanAmp  * s));
        this._sp.setScaleY(this._baseScale * (1 - G.thickAmp * s));

        this._sp.setRotation(this._baseRot +
            G.bankAmp * Math.sin(this._idleT * 2 * Math.PI / G.bankPeriod));

        this._offX = G.swayAmp * Math.sin(this._idleT * 2 * Math.PI / G.swayPeriod);

        // Dập dềnh = sóng cơ bản + hài bậc hai lệch pha, chia lại cho tổng biên
        // để đỉnh không vượt quá bobAmp (chỗ đậu của boss đã trừ đúng bobAmp).
        // Lệch 0,9 radian chứ không phải 0: cộng hai sóng cùng pha chỉ ra một
        // hình sin nhọn hơn, còn lệch pha mới ra đường lên nhanh xuống chậm.
        var w = this._idleT * 2 * Math.PI / G.bobPeriod;
        this._offY = G.bobAmp *
            (Math.sin(w) + G.bobHarm * Math.sin(2 * w + 0.9)) / (1 + G.bobHarm);
    },

    hpRatio: function () { return Math.max(0, this.hp / this.maxHp); },
    isEntering: function () { return this._entering; },
    color: function () { return this._def.color; },
    name: function () { return this._def.name; },

    hitBox: function () {
        return { x: this.x, y: this.y, w: this.w, h: this.h };
    },

    /** @return true nếu boss vừa chết vì đòn này */
    hit: function (dmg) {
        if (this._entering) return false;
        this.hp -= dmg;
        // setColor NHÂN với màu gốc nên không tô sáng lên được; tô trắng là
        // vô hiệu. Nháy đỏ (giữ nguyên kênh đỏ, dìm lục lam) mới thấy được,
        // và đọc ra đúng nghĩa "đang ăn đòn".
        this._flash = 4;
        this._sp.setColor(cc.color(255, 105, 105));

        var marks = GW_BOSS_PHASE_MARKS;
        var r = this.hpRatio();
        var was = this.phase;
        while (this.phase < marks.length && r <= marks[this.phase]) {
            this.phase++;
            if (this._layer.onBossPhase) this._layer.onBossPhase(this.phase);
        }
        // Nhịp cánh tự nhanh lên theo this.phase ngay từ khung sau (số học),
        // còn nhịp đèn là action nên phải dựng lại. Chỉ dựng đúng hai lần cả
        // trận, lúc vừa lên pha, nên không phải lo cấp phát.
        if (this._glow && this.phase !== was) this._pulseGlow();
        return this.hp <= 0;
    },

    remove: function () {
        // Càng treo thẳng vào lớp game chứ không phải con của sprite boss, nên
        // gỡ boss KHÔNG kéo theo nó. Buông con trỏ ngay sau khi gỡ, đúng mẫu
        // chống gỡ-hai-lần dùng khắp game này.
        for (var i = 0; i < this._claws.length; i++) {
            if (this._claws[i].sp) {
                this._claws[i].sp.removeFromParent();
                this._claws[i].sp = null;
            }
        }
        this._claws = [];
        for (var k = 0; k < this._orbs.length; k++) {
            if (this._orbs[k].sp) {
                this._orbs[k].sp.removeFromParent();
                this._orbs[k].sp = null;
            }
        }
        this._orbs = [];
        // Lớp đèn là CON của sprite boss nên nó chết theo cha (kể cả action
        // repeatForever đang chạy: removeFromParent gọi onExit, engine tự dừng
        // action). Chỉ cần buông con trỏ, không được gỡ riêng - gỡ hai lần là
        // lỗi im lặng đúng kiểu khó lần nhất.
        this._glow = null;
        if (this._sp) { this._sp.removeFromParent(); this._sp = null; }
    },

    /** Các kiểu bắn đang bật ở pha hiện tại. */
    _activePatterns: function () {
        var ph = this._def.phases;
        return ph[Math.min(this.phase, ph.length - 1)];
    },

    update: function (dt, px, py) {
        var L = this._layer;

        if (this._flash > 0) {
            this._flash--;
            if (this._flash === 0) this._sp.setColor(cc.color(255, 255, 255));
        }

        // Quạt cánh chạy TRƯỚC cả đoạn vào sân, không đợi boss đậu xong: khoảnh
        // khắc con boss trôi từ mép trên xuống là lúc người chơi nhìn nó kỹ nhất
        // trong cả trận, mà đó cũng đúng là lúc bản cũ để nó bất động.
        if (this._still) this._breathe(dt);

        // Vào sân: trôi xuống tới chỗ đứng rồi mới được bắn.
        if (this._entering) {
            // Đậu THẤP hơn mép trên một quãng đủ để CẢ khối HUD trên (thanh máu
            // boss sát đỉnh + hàng điểm + hàng hàng STAGE) nằm trọn phía trên
            // đỉnh boss. Số 48 cũ chỉ vừa đủ tránh thanh máu: hàng hàng STAGE có
            // tâm ở H-63, nên boss đi ngang sang phải là đè lên chữ (thấy ở boss
            // màn 3). Đo theo GW_HUD_ROW2 thay vì hằng số rời để sau này dời HUD
            // thì boss tự dời theo.
            // Từ reskin HUD 03/11 thanh máu boss nằm DƯỚI hàng LOBBY / điểm, nên mốc là
            // mép dưới khung thanh máu (GW_HUD_BOTTOM), không còn là hàng STAGE.
            var hudBottom = (typeof GW_HUD_BOTTOM !== 'undefined') ? GW_HUD_BOTTOM
                : (typeof GW_HUD_ROW2 !== 'undefined' ? GW_HUD_ROW2 : 63) + 16;
            // iOS dọc: HUD trên hạ theo tai thỏ (L._st, Android = 0) -> chỗ đậu hạ theo.
            var target = L._H - (L._st || 0) - this._vh * 0.5 - hudBottom;
            // Tốc độ vào sân tính theo QUÃNG ĐƯỜNG chứ không phải 90 px/giây cứng.
            // Boss thường cao ~130 nên 90 px/giây là vừa hai giây; boss khổng lồ
            // cao tới 343 thì phải đi gần 600 px, cùng tốc độ đó là SÁU GIÂY RƯỠI
            // đứng nhìn nó bò xuống — người chơi đã hết hồi hộp trước khi trận bắt
            // đầu. Chia cho 2 giây để con nào vào sân cũng hết đúng chừng ấy thời
            // gian, và kẹp sàn 90 để boss bé không vào nhanh hơn trước.
            var vIn = Math.max(90, (L._H + this.h - target) * 0.5);
            this.y -= vIn * dt;
            if (this.y <= target) { this.y = target; this._entering = false; }
            this._sp.setPosition(this.x + this._offX, this.y + this._offY);
            return;
        }

        // Đi ngang, chạm mép thì quay lại. Kẹp theo NỬA ẢNH THẬT, không theo nửa
        // hộp va chạm: con nào rộng hơn màn hình thì đứng yên giữa màn còn hơn
        // là đi ngang để lộ ra hai bên cụt.
        this.x += this._def.speed * this._dir * dt;
        var half = this._vw * 0.5;
        if (half * 2 + 12 >= L._W) {
            this.x = L._W * 0.5;
        } else if (this.x < half + 6)      { this.x = half + 6;      this._dir = 1; }
        else if (this.x > L._W - half - 6) { this.x = L._W - half - 6; this._dir = -1; }
        this._sp.setPosition(this.x + this._offX, this.y + this._offY);

        var pats = this._activePatterns();
        for (var i = 0; i < pats.length; i++) {
            var p = pats[i];
            this._cd[p]--;
            if (this._cd[p] > 0) continue;
            this._cd[p] = GW_PATTERN_COOLDOWN[p] || 60;
            this._fire(p, px, py);
        }

        // Chiêu riêng chạy SONG SONG với bảng bắn thường chứ không thay chỗ nó:
        // thay chỗ thì cứ 5 giây lại hụt một loạt đạn nền, mà lỗ hổng đó rơi
        // đúng vào lúc người chơi đang phải lo tránh chiêu riêng — thành ra
        // chiêu riêng lại là quãng DỄ THỞ nhất trận, ngược hẳn ý đồ.
        if (this._sig) {
            this._sigCd--;
            if (this._sigCd <= 0) {
                this._sigCd = GW_SIG_COOLDOWN;
                this._fireSig(px, py);
            }
        }
        this._updateClaws(dt);
        this._updateOrbs(dt, px, py);
    },

    // ── chiêu riêng ─────────────────────────────────────────────────

    /**
     * Bấm nút chiêu riêng. Mỗi nhánh đều có ĐÈN BÁO TRƯỚC (một cụm 'flash' nổ ở
     * chỗ đòn sắp ra) rồi mới tới đòn: người chơi phải kịp đọc "sắp có chuyện"
     * chứ không phải chết vì thứ chưa từng thấy bao giờ.
     */
    _fireSig: function (px, py) {
        var L = this._layer;
        var fx = L._fxNode;
        var x = this.x, y = this.y - this.h * 0.35;
        var i, a;

        switch (this._sig) {

            // Boss cua ném CẢ CÀNG ra (ảnh chủ dự án gửi). Xử lý ở _throwClaw.
            case 'clawThrow':
                this._throwClaw(px, py);
                break;

            // Chữ thập quay: bốn tay đạn mọc dài ra từ thân boss. Đạn cùng một
            // tay chỉ khác nhau TỐC ĐỘ nên chúng dàn thành một hàng thẳng chạy
            // ra ngoài - nhìn ra một tia đang vươn dài, mà vẫn là đạn thường đi
            // chung hệ va chạm. Bốn tay lệch 45 độ so với trục nên có sẵn bốn
            // hành lang trống hình nêm để chui qua, không phải đòn bất khả tránh.
            case 'beamCross': {
                if (fx) GWAssets.burst('flash', fx, x, y, { scale: 2.4 });
                var tilt = this._spiralAngle * 0.5;
                for (var arm = 0; arm < 4; arm++) {
                    a = tilt + arm * Math.PI * 0.5 + Math.PI * 0.25;
                    for (i = 0; i < 6; i++) {
                        this._shoot(x, y, a, 0.55 + i * 0.17, 'bullet_e1');
                    }
                }
                break;
            }

            // Ba cánh xoắn ốc. Cùng mẹo tốc-độ-tăng-dần như trên nhưng góc cũng
            // nhích theo nên vệt đạn CONG - đứng yên là chắc chắn dính, chạy
            // ngược chiều xoắn thì cả ba cánh cùng trượt.
            case 'spiralBurst': {
                if (fx) GWAssets.burst('flash', fx, x, y, { scale: 2.0 });
                for (var s = 0; s < 3; s++) {
                    var base = this._spiralAngle + s * (Math.PI * 2 / 3);
                    for (i = 0; i < 7; i++) {
                        this._shoot(x, y, base + i * 0.26, 0.5 + i * 0.075, 'bullet_e2');
                    }
                }
                this._spiralAngle += 0.9;
                break;
            }

            // Mưa cánh hoa: đạn rơi thẳng từ ngang tầm boss xuống, chậm, và mỗi
            // viên lệch ngang một chút theo hình sin nên cả rèm đạn có khe hở
            // chạy dọc theo. Chín cột trên bề ngang 500 là khe rộng ~55 - lọt
            // thoải mái con tàu rộng ~34. Đây là chiêu ÉP DI CHUYỂN NGANG, khác
            // hẳn hai chiêu trên (ép di chuyển xoay quanh boss).
            case 'petalRain': {
                var cols = 9;
                var ph = Math.random() * 6.283;
                for (i = 0; i < cols; i++) {
                    var bx = (L._W * (i + 0.5)) / cols;
                    if (fx && i % 2 === 0) GWAssets.burst('flash', fx, bx, this.y, { scale: 0.8 });
                    var drift = Math.sin(ph + i * 0.8) * 0.22;
                    this._shoot(bx, this.y, Math.PI * 1.5 + drift, 0.42, 'bullet_e3');
                }
                break;
            }

            // Cầu dẫn đường, xử lý ở _spawnOrbs.
            case 'homingOrbs':
                this._spawnOrbs(px, py);
                break;
        }
    },

    /**
     * Ném hai càng ra rồi kéo về.
     *
     * Ảnh gw_claw.png là càng ĐỎ lấy từ atlas gốc; boss cua màn mốc lại là con
     * máy màu lục. Không tô lại được vì setColor trên JSB là phép NHÂN - nhân
     * đỏ với lục ra gần đen. Chấp nhận lệch màu: cái đọc ra được là "boss vừa
     * ném một khối to xoay tít về phía mình", còn màu càng thì không ai đối
     * chiếu với vai boss giữa lúc đang né.
     */
    _throwClaw: function (px, py) {
        // Trần 4: hai lứa càng chồng nhau đã là kín màn. Chặn ở đây thay vì tin
        // vào nhịp GW_SIG_COOLDOWN, vì lúc boss đổi pha có thể dồn nhịp.
        if (this._claws.length > 4) return;
        var fx = this._layer._fxNode;
        for (var i = 0; i < 2; i++) {
            var sgn = (i === 0) ? -1 : 1;
            var x0 = this.x + sgn * this.w * 0.42;
            var y0 = this.y - this.h * 0.2;
            if (fx) GWAssets.burst('flash', fx, x0, y0, { scale: 1.6 });
            var sp = GWAssets.make('claw', { tw: 42 });
            sp.setPosition(x0, y0);
            this._layer.addChild(sp, 10);
            this._claws.push({
                sp: sp, x: x0, y: y0, x0: x0, y0: y0,
                // Ngắm LỆCH sang hai bên người chơi (±46) chứ không ngắm đúng
                // đầu: hai càng bay song song ôm lấy chỗ đứng, người chơi thoát
                // bằng cách nhích ngang chứ không bằng cách đứng im chờ trượt.
                tx: px + sgn * 46, ty: py + 10,
                t: 0, dur: GW_CLAW_TIME, spin: sgn * 520,
                w: 30, h: 30
            });
        }
        GWAssets.playAttack(this._sp, this._def.role);
    },

    /**
     * Càng bay theo hình sin(u*PI): u=0 ở boss, u=0,5 ở đích, u=1 lại về boss.
     * Một tham số lo cả lượt đi lẫn lượt về, không cần cờ trạng thái "đang về".
     */
    _updateClaws: function (dt) {
        var L = this._layer;
        for (var i = this._claws.length - 1; i >= 0; i--) {
            var c = this._claws[i];
            c.t += dt;
            var u = Math.min(1, c.t / c.dur);
            var k = Math.sin(u * Math.PI);
            c.x = c.x0 + (c.tx - c.x0) * k;
            c.y = c.y0 + (c.ty - c.y0) * k;
            if (c.sp) {
                c.sp.setPosition(c.x, c.y);
                c.sp.setRotation(c.spin * c.t);
            }
            if (u >= 1) {
                if (c.sp) { c.sp.removeFromParent(); c.sp = null; }
                this._claws.splice(i, 1);
                continue;
            }
            // Va chạm tự lo, vì càng không nằm trong _eBullets. Phải THOÁT HẲN
            // vòng lặp sau khi gây sát thương: _hurtPlayer có thể dắt tới hết
            // mạng -> _restart -> _clearAll -> boss.remove(), tức là chính mảng
            // đang duyệt bị dọn sạch ngay giữa vòng lặp.
            if (L._invuln <= 0 && L._state !== 'gameOver' &&
                Math.abs(c.x - L._px) < c.w && Math.abs(c.y - L._py) < c.h) {
                L._hurtPlayer(GW_CLAW_DMG);
                return;
            }
        }
    },

    /** Thả một vòng cầu dẫn đường quanh boss (xem GW_ORB_SPEED). */
    _spawnOrbs: function (px, py) {
        if (this._orbs.length > 0) return;      // chỉ một lứa trên màn
        var fx = this._layer._fxNode;
        // Số cầu tăng theo pha (3/4/5): boss càng yếu máu càng lì đòn, nhưng
        // trần 5 vì sáu quả trở lên là chúng khép kín vòng vây, hết chỗ lách.
        var n = 3 + Math.min(2, this.phase);
        var base = Math.atan2(py - this.y, px - this.x);
        for (var i = 0; i < n; i++) {
            // Toả đều trong quạt 2 radian quanh hướng người chơi, không toả
            // 360 độ: nửa số cầu bay ngược lên đỉnh màn là phí, chúng lượn cả
            // giây mới quay đầu được và người chơi chỉ đứng nhìn.
            var a = base + (i - (n - 1) / 2) * (2.0 / Math.max(1, n));
            var x0 = this.x + Math.cos(a) * this.w * 0.34;
            var y0 = this.y + Math.sin(a) * this.h * 0.34;
            if (fx) GWAssets.burst('flash', fx, x0, y0, { scale: 1.2 });
            var sp = GWAssets.make('bullet_e3');
            sp.setPosition(x0, y0);
            sp.setScale(sp.getScale() * 1.5);   // to hơn đạn thường để đọc ra là đòn khác
            this._layer.addChild(sp, 10);
            this._orbs.push({
                sp: sp, x: x0, y: y0, a: a, t: 0,
                // Quả bay sau bẻ lái chậm hơn quả bay trước: cả lứa toè ra như
                // nan quạt thay vì chồng khít lên nhau thành một quả duy nhất.
                turn: GW_ORB_TURN * (1 - i * 0.12),
                w: 13, h: 13
            });
        }
    },

    _updateOrbs: function (dt, px, py) {
        var L = this._layer;
        for (var i = this._orbs.length - 1; i >= 0; i--) {
            var o = this._orbs[i];
            o.t += dt;
            // Bẻ lái về phía người chơi nhưng KHÔNG quá turn radian mỗi giây.
            // Chuẩn hoá hiệu góc về (-PI, PI] trước khi kẹp, không thì lúc góc
            // vắt qua mốc ±PI quả cầu quay ngược nguyên một vòng.
            var want = Math.atan2(py - o.y, px - o.x);
            var d = want - o.a;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            var lim = o.turn * dt;
            if (d > lim) d = lim; else if (d < -lim) d = -lim;
            o.a += d;
            o.x += Math.cos(o.a) * GW_ORB_SPEED * dt;
            o.y += Math.sin(o.a) * GW_ORB_SPEED * dt;
            if (o.sp) {
                o.sp.setPosition(o.x, o.y);
                o.sp.setRotation(-(o.a * 180 / Math.PI) - 90);
            }
            if (o.t > GW_ORB_LIFE ||
                o.x < -40 || o.x > L._W + 40 || o.y < -40 || o.y > L._H + 60) {
                if (o.sp) { o.sp.removeFromParent(); o.sp = null; }
                this._orbs.splice(i, 1);
                continue;
            }
            if (L._invuln <= 0 && L._state !== 'gameOver' &&
                Math.abs(o.x - L._px) < o.w && Math.abs(o.y - L._py) < o.h) {
                if (o.sp) { o.sp.removeFromParent(); o.sp = null; }
                this._orbs.splice(i, 1);
                L._hurtPlayer(GW_ORB_DMG);
                return;                          // xem chú thích ở _updateClaws
            }
        }
    },

    // ── các kiểu bắn ────────────────────────────────────────────────

    _shoot: function (x, y, angleRad, speedMul, kind) {
        var s = GW_EBULLET_SPEED * GW_BOSS_BULLET_MUL * (speedMul || 1);
        this._layer.spawnEnemyBullet(
            x, y,
            Math.cos(angleRad) * s,
            Math.sin(angleRad) * s,
            kind || 'bullet_e2'
        );
    },

    _fire: function (pat, px, py) {
        var x = this.x, y = this.y - this.h * 0.35;

        // Boss nào có chuỗi frame nhả đạn thì diễn, con nào không có thì hàm
        // này bỏ qua - không phải kiểm tra ở đây.
        GWAssets.playAttack(this._sp, this._def.role);

        // MỖI KIỂU BẮN MỘT VIÊN RIÊNG, không dùng chung ba viên như trước.
        //
        // Đây không phải trang trí. Boss đổi kiểu bắn giữa chừng mà đạn vẫn y
        // hệt thì người chơi chỉ nhận ra kiểu mới SAU KHI đã dính một loạt; đổi
        // luôn cả hình viên đạn thì cái tin "nó vừa đổi bài" tới bằng mắt, ngay
        // ở viên đầu tiên. Viên nào gán vào kiểu nào cũng có lý do: hình xoay
        // cho kiểu xoáy/nổ tròn, mũi tên xuôi cho đợt sóng rơi thẳng, còn viên
        // bullet_boss (ảnh gốc vẽ riêng cho boss) để dành cho phát ngắm thẳng.
        switch (pat) {

            // Ngắm thẳng người chơi. Kiểu duy nhất trừng phạt việc đứng yên.
            case 'aimed': {
                var a = Math.atan2(py - y, px - x);
                this._shoot(x, y, a, 1.1, 'bullet_boss');
                break;
            }

            // Quạt 5 viên quanh hướng người chơi.
            case 'spread': {
                var base = Math.atan2(py - y, px - x);
                for (var i = -2; i <= 2; i++) {
                    this._shoot(x, y, base + i * 0.19, 1, 'bullet_e2');
                }
                break;
            }

            // Vòi xoắn: mỗi loạt một viên, góc nhích dần nên vệt đạn cong.
            case 'spiral': {
                this._spiralAngle += 0.42;
                this._shoot(x, y, this._spiralAngle, 0.82, 'bullet_e9');
                this._shoot(x, y, this._spiralAngle + Math.PI, 0.82, 'bullet_e9');
                break;
            }

            // Nổ tròn 360 độ một lượt. Buộc người chơi phải di chuyển ngay.
            case 'ring': {
                var n = 14 + this.phase * 4;
                for (var k = 0; k < n; k++) {
                    this._shoot(x, y, (Math.PI * 2 * k) / n, 0.75, 'bullet_e10');
                }
                break;
            }

            // Quạt dày quét qua lại - thế chỗ cho chùm laze của bản gốc.
            case 'laser': {
                this._laserAngle += 0.075 * this._laserDir;
                if (this._laserAngle > 0.95) this._laserDir = -1;
                if (this._laserAngle < -0.95) this._laserDir = 1;
                var down = Math.PI * 1.5;   // hướng thẳng xuống trong hệ y-lên
                for (var j = -1; j <= 1; j++) {
                    this._shoot(x, y, down + this._laserAngle + j * 0.055, 1.5, 'bullet_e1');
                }
                break;
            }

            // Ba đợt sóng ngang, mỗi đợt lệch pha - tạo khe hở chạy qua được.
            case 'wave': {
                var L = this._layer;
                var cols = 7;
                for (var c = 0; c < cols; c++) {
                    var bx = (L._W * (c + 0.5)) / cols;
                    this._shoot(bx, this.y, Math.PI * 1.5, 0.7 + (c % 3) * 0.16, 'bullet_e14');
                }
                break;
            }

            // Đẻ lính con. Lớp game tự quyết chúng bay kiểu gì.
            case 'minions': {
                if (!this._layer.spawnMinion) break;
                var cnt = 2 + this.phase;
                for (var m = 0; m < cnt; m++) {
                    this._layer.spawnMinion(
                        this.x + (m - (cnt - 1) / 2) * 34,
                        this.y - this.h * 0.3
                    );
                }
                break;
            }

            // Hai càng bắn lệch nhau, phủ rộng hơn thân boss.
            case 'claws': {
                var off = this.w * 0.42;
                var aL = Math.atan2(py - y, (px) - (x - off));
                var aR = Math.atan2(py - y, (px) - (x + off));
                this._shoot(x - off, y, aL, 0.95, 'bullet_e15');
                this._shoot(x + off, y, aR, 0.95, 'bullet_e15');
                break;
            }
        }
    }
});
