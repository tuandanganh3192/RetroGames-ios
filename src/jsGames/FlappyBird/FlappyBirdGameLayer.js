/**
 * FlappyBirdGameLayer.js
 * Full Flappy Bird implementation for Cocos2d-JS 3.x
 *
 * Renderer  : cc.DrawNode (NO canvas 2D API, NO ctx)
 * Input     : cc.EventListener.KEYBOARD + cc.EventListener.TOUCH_ALL_AT_ONCE
 * Game loop : scheduleUpdate()
 * Text      : ccui.Text
 * Coords    : bottom-left origin, Y-up
 *
 * ─── Vì sao bản này khác bản đầu ────────────────────────────────────────────
 *
 *  Flappy Bird bản đầu chỉ có đúng một trục khó dần: ống chạy nhanh hơn. Chơi
 *  phút thứ nhất và phút thứ năm nhìn y hệt nhau, nên không có lý do gì để chơi
 *  ván thứ hai. Thêm bốn thứ, mỗi thứ nhắm một lý do quay lại khác nhau:
 *
 *  1. HUY CHƯƠNG ở mốc 10/20/30/40. Đây là móc giữ chân kinh điển của bản gốc:
 *     một cái đích cụ thể, nhìn thấy được, ngay trên màn hình thua.
 *  2. BẦU TRỜI CHUYỂN GIỜ theo điểm — trưa, hoàng hôn, đêm sao, bình minh.
 *     Người chơi chưa thấy bầu trời đêm bao giờ sẽ muốn thử lại để thấy nó.
 *  3. ỐNG BIẾN HOÁ: khe hẹp dần từ mốc 8, và từ mốc 15 có ống trôi lên xuống.
 *     Khó dần bằng cách đổi bài toán, không chỉ bằng cách tua nhanh.
 *  4. NÉ SÁT MÉP được ghi nhận: lướt sát ống thì có tiếng gió, tia sáng và một
 *     dòng đếm riêng trên màn hình thua. Thưởng cho tay nghề mà không thổi phồng
 *     điểm — mốc huy chương phải giữ nguyên ý nghĩa.
 *
 *  Và sửa một chỗ bất công: bản đầu chạm TRẦN màn hình là chết, mà trần thì vô
 *  hình. Giờ trần chỉ chặn lại.
 */

// ─────────────────────────────────────────────────────────────
//  CONSTANTS
// ─────────────────────────────────────────────────────────────
var FB_W           = 800;
var FB_H           = 500;

var FB_GRAVITY     = -900;      // px/s²
var FB_FLAP_VY     = 320;       // px/s upward impulse

var FB_PIPE_W      = 60;
var FB_GAP_H       = 130;       // khe lúc mới vào
var FB_GAP_MIN     = 104;       // khe hẹp nhất, dưới mức này là không qua nổi
var FB_GAP_FROM    = 8;         // từ điểm này khe bắt đầu hẹp lại
var FB_GAP_STEP    = 1.6;       // px hẹp đi cho mỗi điểm
var FB_PIPE_SPEED  = 180;       // px/s (initial)
var FB_PIPE_SPAWN  = 280;       // px between pipe pairs

var FB_WAVE_FROM   = 15;        // từ điểm này bắt đầu có ống trôi lên xuống
var FB_WAVE_CHANCE = 0.40;
var FB_WAVE_AMP    = 34;        // px, biên độ trôi
var FB_WAVE_SPEED  = 1.5;       // rad/s

var FB_GROUND_H    = 60;
var FB_BIRD_R      = 16;
// Vùng va chạm nhỏ hơn hình vẽ. Chim vẽ tròn nhưng phần cánh và mỏ thò ra ngoài
// thân; lấy đúng bán kính hình vẽ thì người chơi liên tục chết vì những cú chạm
// mà mắt không thấy là chạm.
var FB_HIT_R       = FB_BIRD_R * 0.80;
var FB_NEAR_MISS   = 13;        // px, lọt qua sát hơn mức này thì tính là né đẹp

var FB_SKY_PER     = 12;        // số ống cho một khung giờ
var FB_MEDALS      = [
    { score: 40, name: "PLATINUM", ring: cc.color(180, 235, 245), face: cc.color(226, 240, 245) },
    { score: 30, name: "GOLD",     ring: cc.color(200, 150,  20), face: cc.color(255, 215,  60) },
    { score: 20, name: "SILVER",   ring: cc.color(140, 140, 150), face: cc.color(205, 205, 215) },
    { score: 10, name: "BRONZE",   ring: cc.color(140,  85,  35), face: cc.color(205, 127,  50) }
];

// Game states
var FB_STATE_WAITING   = 0;
var FB_STATE_PLAYING   = 1;
var FB_STATE_DEAD      = 2;
var FB_STATE_OVER      = 3;
// Đang chờ quảng cáo. Hai lúc dùng: chim vừa rơi xong và đang chờ trả lời hồi sinh
// (_askRevive), và đã chạm PLAY AGAIN trên bảng kết thúc và đang chờ quảng cáo chèn
// bật lên (_replayFromOverlay).
//
// Phải là một trạng thái riêng: mọi nhánh chạm đều so bằng với WAITING/PLAYING/OVER
// nên trạng thái này tự động khoá màn hình lại trong lúc chờ. Bảng kết thúc thì vẫn
// đứng nguyên — nó làm bằng node bật/tắt trong _showGameOver/_hideOverlay, không có
// nhánh vẽ nào theo FB_STATE_OVER, nên đổi state không làm nó biến mất.
var FB_STATE_WAITAD    = 4;

/**
 * Bốn khung giờ, xoay vòng. Mỗi bảng màu là một cảnh trọn vẹn — trời, đất, cỏ,
 * ống — chứ không phải chỉ đổi màu trời, nếu không cảnh sẽ vênh: trời đêm mà cỏ
 * vẫn xanh nõn giữa trưa.
 */
var FB_SKIES = [
    {   // Trưa
        top: cc.color(112,197,206), bot: cc.color(160,220,230),
        ground: cc.color(222,184,135), grass: cc.color(100,180,70),
        pipe: cc.color( 80,170, 60),  pipeDark: cc.color( 60,130, 40),
        hill: cc.color( 90,180,150),  cloud: cc.color(255,255,255)
    },
    {   // Hoàng hôn
        top: cc.color(240,130, 90), bot: cc.color(255,200,120),
        ground: cc.color(200,150,110), grass: cc.color(150,140, 60),
        pipe: cc.color(150,150, 55),  pipeDark: cc.color(110,105, 35),
        hill: cc.color(170,120,110),  cloud: cc.color(255,220,190)
    },
    {   // Đêm
        top: cc.color( 18, 22, 58), bot: cc.color( 48, 52,105),
        ground: cc.color( 80, 70, 60), grass: cc.color( 40, 80, 45),
        pipe: cc.color( 40, 95, 65),  pipeDark: cc.color( 25, 65, 45),
        hill: cc.color( 35, 45, 80),  cloud: cc.color(120,130,180)
    },
    {   // Bình minh
        top: cc.color(150,120,185), bot: cc.color(245,190,170),
        ground: cc.color(210,175,140), grass: cc.color( 95,150, 90),
        pipe: cc.color( 85,150, 95),  pipeDark: cc.color( 60,110, 70),
        hill: cc.color(140,130,165),  cloud: cc.color(255,235,235)
    }
];

var FB_COL_BIRD       = cc.color(255, 215,   0);
var FB_COL_BIRD_BELLY = cc.color(255, 240, 180);
var FB_COL_WING       = cc.color(220, 165,   0);
var FB_COL_BEAK       = cc.color(255, 140,   0);
var FB_COL_EYE        = cc.color(255, 255, 255);
var FB_COL_PUPIL      = cc.color( 20,  20,  20);
var FB_COL_SCORE      = cc.color(255, 255, 255);
var FB_COL_BTN        = cc.color( 80, 180,  80);
var FB_COL_MENU_BTN   = cc.color( 80,  80, 160);

// ─────────────────────────────────────────────────────────────
//  Helpers
// ─────────────────────────────────────────────────────────────
function fbFillRect(dn, x, y, w, h, col) {
    dn.drawPoly(
        [cc.p(x, y), cc.p(x + w, y), cc.p(x + w, y + h), cc.p(x, y + h)],
        col, 0, cc.color(0, 0, 0, 0)
    );
}

/** Trộn hai màu theo tỉ lệ t (0 = a, 1 = b). Giữ nguyên alpha của a. */
function fbLerpCol(a, b, t) {
    return cc.color(
        Math.round(a.r + (b.r - a.r) * t),
        Math.round(a.g + (b.g - a.g) * t),
        Math.round(a.b + (b.b - a.b) * t),
        a.a === undefined ? 255 : a.a
    );
}

// ─────────────────────────────────────────────────────────────
//  FlappyBirdGameLayer
// ─────────────────────────────────────────────────────────────
var FlappyBirdGameLayer = cc.Layer.extend({

    _state:       FB_STATE_WAITING,
    _score:       0,
    _bestScore:   0,
    _newBest:     false,
    // true = layer sắp/đã bị bỏ. Callback quảng cáo về muộn phải bỏ qua, xem
    // _replayFromOverlay.
    _leaving:     false,

    _birdX:       0,
    _birdY:       0,
    _birdVY:      0,
    _birdAngle:   0,
    _birdFlap:    0,
    _birdWingUp:  false,
    _birdDead:    false,
    _squash:      0,    // 0..1, chim bẹp lại ngay sau cú vỗ cánh

    _pipes:       null, // [{x, baseY, gapH, scored, near, amp, phase}]
    _pipeTimer:   0,
    _pipeSpeed:   0,
    _t:           0,    // đồng hồ ván, dùng cho ống trôi

    _groundX:     0,
    _cloudX:      0,
    _hillX:       0,
    _stars:       null,

    _skyPos:      0,    // vị trí trên vòng bốn khung giờ, số thực
    _skyAnnounced:0,

    _deadTimer:   0,
    _tapHint:     0,
    _shake:       0,
    _flash:       0,

    _particles:   null,
    _nearMisses:  0,
    _pipesPassed: 0,
    _career:      null,
    _medal:       null,

    _dnBg:        null,
    _dnGround:    null,
    _dnPipes:     null,
    _dnBird:      null,
    _dnUI:        null,

    _lblScore:    null,
    _lblTitle:    null,
    _lblHint:     null,
    _lblOver:     null,
    _lblFinalScore: null,
    _lblFinalBest:  null,
    _lblMedal:    null,
    _lblStats:    null,
    _lblCareer:   null,
    _btnRestart:  null,
    _btnMenu:     null,
    _lblRestart:  null,
    _lblMenu:     null,

    // ─────────────────────────────────────────────────────
    ctor: function () {
        this._super();

        var ws = cc.director.getWinSize();
        FB_W = ws.width;
        FB_H = ws.height;
        this._W = FB_W;
        this._H = FB_H;

        this._bestScore = this._readInt("fb_best", 0);
        this._career = {
            games: this._readInt("fb_games", 0),
            pipes: this._readInt("fb_pipes", 0),
            medal: this._readInt("fb_medal", 0)   // điểm của huy chương cao nhất
        };

        this._pipes     = [];
        this._particles = [];
        this._pipeSpeed = FB_PIPE_SPEED;

        this._buildStars();
        this._createDrawNodes();
        this._createUI();
        this._resetBird();
        this._setupInput();
        FlappyBirdSoundEngine.init();
        _addBackButton(this);

        this.scheduleUpdate();
        return true;
    },

    /**
     * Chốt bắt-hết cho callback quảng cáo của _replayFromOverlay.
     *
     * _goMenu đã cắm cờ, nhưng nút "< BACK" góc trên trái đi qua _showExitPopup dùng
     * chung (nằm ngoài file này) nên không có chỗ nào khác để cắm. An toàn vì quảng cáo
     * toàn màn là View của Android nằm ngoài cocos — nó KHÔNG làm node rời sân khấu,
     * nên onExit chỉ chạy khi cảnh thật sự bị bỏ.
     */
    onExit: function () {
        this._leaving = true;
        this._super();
    },

    _readInt: function (key, fallback) {
        var raw = cc.sys.localStorage.getItem(key);
        var n = raw ? parseInt(raw, 10) : fallback;
        return isNaN(n) ? fallback : n;
    },

    /** Sao cố định trên nền trời, chỉ hiện khi trời ngả về đêm. */
    _buildStars: function () {
        this._stars = [];
        for (var i = 0; i < 44; i++) {
            this._stars.push({
                x: Math.random() * FB_W,
                y: FB_GROUND_H + 60 + Math.random() * (FB_H - FB_GROUND_H - 80),
                r: 0.8 + Math.random() * 1.4,
                tw: Math.random() * Math.PI * 2      // lệch pha nhấp nháy
            });
        }
    },

    // ── DrawNode layers ────────────────────────────────────
    _createDrawNodes: function () {
        this._dnBg     = new cc.DrawNode();
        this._dnGround = new cc.DrawNode();
        this._dnPipes  = new cc.DrawNode();
        this._dnBird   = new cc.DrawNode();
        this._dnUI     = new cc.DrawNode();

        this.addChild(this._dnBg,     0);
        this.addChild(this._dnPipes,  1);
        this.addChild(this._dnGround, 2);
        this.addChild(this._dnBird,   3);
        this.addChild(this._dnUI,     4);
    },

    // ── UI labels ──────────────────────────────────────────
    _createUI: function () {
        var cx = FB_W / 2;

        this._lblScore = new ccui.Text("0", res.FONT_GAME, 40);
        this._lblScore.setColor(FB_COL_SCORE);
        this._lblScore.setPosition(cx, FB_H - 50);
        this.addChild(this._lblScore, 5);

        this._lblHint = new ccui.Text("Tap / SPACE to Start", res.FONT_GAME, 22);
        this._lblHint.setColor(cc.color(255, 255, 255));
        this._lblHint.setPosition(cx, FB_H / 2 + 20);
        this.addChild(this._lblHint, 5);

        this._lblTitle = new ccui.Text("FLAPPY BIRD", res.FONT_GAME, 38);
        this._lblTitle.setColor(cc.color(255, 230, 50));
        this._lblTitle.setPosition(cx, FB_H - 110);
        this.addChild(this._lblTitle, 5);

        this._lblCareer = new ccui.Text("", res.FONT_GAME, 11);
        this._lblCareer.setColor(cc.color(255, 255, 255, 190));
        this._lblCareer.setPosition(cx, FB_H / 2 - 60);
        this.addChild(this._lblCareer, 5);

        // ── Bảng thua ────────────────────────────────────
        this._lblOver = new ccui.Text("GAME OVER", res.FONT_GAME, 38);
        this._lblOver.setColor(cc.color(255, 80, 80));
        this._lblOver.setPosition(cx, FB_H / 2 + 128);
        this._lblOver.setVisible(false);
        this.addChild(this._lblOver, 5);

        this._lblFinalScore = new ccui.Text("", res.FONT_GAME, 24);
        this._lblFinalScore.setColor(cc.color(255, 255, 180));
        this._lblFinalScore.setPosition(cx + 62, FB_H / 2 + 74);
        this._lblFinalScore.setVisible(false);
        this.addChild(this._lblFinalScore, 5);

        this._lblFinalBest = new ccui.Text("", res.FONT_GAME, 18);
        this._lblFinalBest.setColor(cc.color(200, 255, 200));
        this._lblFinalBest.setPosition(cx + 62, FB_H / 2 + 40);
        this._lblFinalBest.setVisible(false);
        this.addChild(this._lblFinalBest, 5);

        this._lblMedal = new ccui.Text("", res.FONT_GAME, 14);
        this._lblMedal.setPosition(cx - 82, FB_H / 2 + 18);
        this._lblMedal.setVisible(false);
        this.addChild(this._lblMedal, 6);

        this._lblStats = new ccui.Text("", res.FONT_GAME, 12);
        this._lblStats.setColor(cc.color(210, 220, 240));
        this._lblStats.setPosition(cx, FB_H / 2 + 2);
        this._lblStats.setVisible(false);
        this.addChild(this._lblStats, 6);

        this._btnRestart = new cc.DrawNode();
        this.addChild(this._btnRestart, 5);
        this._lblRestart = new ccui.Text("Restart", res.FONT_GAME, 20);
        this._lblRestart.setColor(cc.color(255, 255, 255));
        this._lblRestart.setPosition(cx - 90, FB_H / 2 - 62);
        this._lblRestart.setVisible(false);
        this.addChild(this._lblRestart, 6);

        this._btnMenu = new cc.DrawNode();
        this.addChild(this._btnMenu, 5);
        this._lblMenu = new ccui.Text("Menu", res.FONT_GAME, 20);
        this._lblMenu.setColor(cc.color(255, 255, 255));
        this._lblMenu.setPosition(cx + 90, FB_H / 2 - 62);
        this._lblMenu.setVisible(false);
        this.addChild(this._lblMenu, 6);

        this._updateCareerLabel();
    },

    _updateCareerLabel: function () {
        var m = this._medalNameFor(this._career.medal);
        this._lblCareer.setString(
            "GAMES " + this._career.games +
            "   PIPES " + this._career.pipes +
            (m ? ("   BEST MEDAL " + m) : ""));
    },

    _medalNameFor: function (score) {
        for (var i = 0; i < FB_MEDALS.length; i++) {
            if (score >= FB_MEDALS[i].score) return FB_MEDALS[i].name;
        }
        return null;
    },

    _medalFor: function (score) {
        for (var i = 0; i < FB_MEDALS.length; i++) {
            if (score >= FB_MEDALS[i].score) return FB_MEDALS[i];
        }
        return null;
    },

    // ── Bird reset ─────────────────────────────────────────
    _resetBird: function () {
        this._birdX      = FB_W * 0.25;
        this._birdY      = FB_H / 2;
        this._birdVY     = 0;
        this._birdAngle  = 0;
        this._birdFlap   = 0;
        this._birdWingUp = false;
        this._birdDead   = false;
        this._squash     = 0;
    },

    // ── Input ──────────────────────────────────────────────
    _setupInput: function () {
        var self = this;

        var kbListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyPressed: function (key) {
                if (key === cc.KEY.escape) { self._goMenu(); return; }
                if (key === cc.KEY.space || key === cc.KEY.up || key === cc.KEY.w) {
                    // Ở bảng kết thúc thì KHÔNG _restartGame() thẳng nữa (#442): cú
                    // này phải đi qua cửa quảng cáo chèn, xem _replayFromOverlay.
                    if (self._state === FB_STATE_OVER) self._replayFromOverlay();
                    else self._handleTap();
                }
            }
        });
        cc.eventManager.addListener(kbListener, this);

        var touchListener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                var loc = touches[0].getLocation();
                if (self._state === FB_STATE_OVER) self._checkButtonTouch(loc.x, loc.y);
                else self._handleTap();
            }
        });
        cc.eventManager.addListener(touchListener, this);
    },

    _handleTap: function () {
        if (this._state === FB_STATE_WAITING)      this._startGame();
        else if (this._state === FB_STATE_PLAYING) this._flap();
    },

    _flap: function () {
        this._birdVY     = FB_FLAP_VY;
        this._birdFlap   = 0.15;
        this._birdWingUp = true;
        this._squash     = 1;
        FlappyBirdSoundEngine.playFlap();
        // Vài cái lông rơi lại phía sau — cú vỗ cánh có dấu vết, không chỉ là con số vận tốc
        this._burst(this._birdX - 8, this._birdY - 4, cc.color(255, 235, 170), 3, 46);
    },

    _startGame: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._state       = FB_STATE_PLAYING;
        this._score       = 0;
        this._pipes       = [];
        this._pipeTimer   = 0;
        this._pipeSpeed   = FB_PIPE_SPEED;
        this._groundX     = 0;
        this._cloudX      = 0;
        this._hillX       = 0;
        this._deadTimer   = 0;
        this._t           = 0;
        this._skyPos      = 0;
        this._skyAnnounced = 0;
        this._nearMisses  = 0;
        this._pipesPassed = 0;
        this._newBest     = false;
        this._medal       = null;
        this._shake       = 0;
        this._flash       = 0;
        this._particles.length = 0;
        this._resetBird();
        this._flap();
        this._lblTitle.setVisible(false);
        this._lblHint.setVisible(false);
        this._lblCareer.setVisible(false);
        this._lblScore.setString("0");
    },

    _checkButtonTouch: function (tx, ty) {
        var cx = FB_W / 2;
        var by = FB_H / 2 - 62;
        var bw = 130, bh = 44;
        if (tx > cx - 90 - bw/2 && tx < cx - 90 + bw/2 &&
            ty > by - bh/2 && ty < by + bh/2) {
            // Nút PLAY AGAIN: qua cửa quảng cáo chèn trước, xem _replayFromOverlay.
            this._replayFromOverlay();
            return;
        }
        if (tx > cx + 90 - bw/2 && tx < cx + 90 + bw/2 &&
            ty > by - bh/2 && ty < by + bh/2) {
            this._goMenu();
        }
    },

    /**
     * Bấm PLAY AGAIN (hoặc SPACE) trên bảng kết thúc: xin một quảng cáo chèn TRƯỚC,
     * bảng chờ-bay-lại chỉ dựng trong callback.
     *
     * Đây là chỗ ĐÓN cú chiếu đã dời khỏi _askRevive (#442) — cú chạm CHỦ ĐỘNG rời
     * bảng điểm, nhịp duy nhất trong ván mà chen ngang không cướp mất thứ người chơi
     * đang xem. Xem chú thích dài ở _askRevive.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded giữ nhịp chung cho cả
     * bộ game casual (ROUNDS_PER_AD). Gọi thẳng showThen là game này tự tách khỏi nhịp
     * đó, sau muốn giãn ra phải đi sửa từng game một. Ở game này chuyện đó còn quan
     * trọng hơn chỗ khác: ván Flappy Bird thua sau bốn giây là bình thường, nên nhịp
     * đếm ván là thứ duy nhất giữ cho người chơi kém không bị dội quảng cáo.
     *
     * Đổi state sang WAITAD NGAY dòng đầu: quảng cáo mất một nhịp mới bật lên, trong
     * nhịp đó người chơi kịp chạm thêm mấy cái nữa thành mấy lần xin quảng cáo chồng
     * nhau. WAITAD không khớp nhánh chạm nào nên bảng kết thúc cứ đứng yên chờ.
     *
     * Hai chốt sau quảng cáo: người chơi có thể bấm BACK/MENU ra ngoài trong lúc quảng
     * cáo đang che màn; lúc callback về thì layer này đã chết và _restartGame() sẽ dựng
     * lại HUD của một cảnh không còn được vẽ nữa.
     */
    _replayFromOverlay: function () {
        if (this._state !== FB_STATE_OVER) return;
        this._state = FB_STATE_WAITAD;

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._restartGame();
        });
    },

    _restartGame: function () {
        this._hideOverlay();
        this._state = FB_STATE_WAITING;
        this._lblTitle.setVisible(true);
        this._lblHint.setVisible(true);
        this._lblCareer.setVisible(true);
        this._updateCareerLabel();
        this._lblScore.setString("0");
        this._score = 0;
        this._skyPos = 0;
        this._resetBird();
        this._pipes = [];
    },

    _goMenu: function () {
        // Cờ cho callback quảng cáo của _replayFromOverlay biết layer này sắp chết.
        this._leaving = true;
        cc.director.popScene();
    },

    _hideOverlay: function () {
        this._dnUI.clear();
        this._lblOver.setVisible(false);
        this._lblFinalScore.setVisible(false);
        this._lblFinalBest.setVisible(false);
        this._lblMedal.setVisible(false);
        this._lblStats.setVisible(false);
        this._lblRestart.setVisible(false);
        this._lblMenu.setVisible(false);
        this._btnRestart.clear();
        this._btnMenu.clear();
    },

    // ── Bầu trời ───────────────────────────────────────────
    /**
     * Vị trí trên vòng bốn khung giờ, trượt mượt về đích thay vì nhảy nấc mỗi khi
     * qua một ống. Trả về {a, b, f} = hai bảng màu cần trộn và tỉ lệ trộn.
     */
    _skyBlend: function () {
        var p = this._skyPos % FB_SKIES.length;
        if (p < 0) p += FB_SKIES.length;
        var i0 = Math.floor(p);
        var i1 = (i0 + 1) % FB_SKIES.length;
        return { a: FB_SKIES[i0], b: FB_SKIES[i1], f: p - i0, i0: i0, i1: i1 };
    },

    _skyColor: function (blend, key) {
        return fbLerpCol(blend.a[key], blend.b[key], blend.f);
    },

    /** Độ "đêm" hiện tại (0..1) — dùng để hiện sao và làm mờ mây. */
    _nightness: function (blend) {
        var NIGHT = 2;
        return (blend.i0 === NIGHT ? 1 - blend.f : 0) +
               (blend.i1 === NIGHT ? blend.f     : 0);
    },

    // ── Update ────────────────────────────────────────────
    update: function (dt) {
        dt = Math.min(dt, 0.05);
        this._t += dt;

        if (this._state === FB_STATE_PLAYING) {
            // Trời trôi dần về khung giờ ứng với điểm hiện tại
            var target = this._score / FB_SKY_PER;
            this._skyPos += (target - this._skyPos) * Math.min(1, 2.2 * dt);

            var phase = Math.floor(this._skyPos + 0.5);
            if (phase > this._skyAnnounced) {
                this._skyAnnounced = phase;
                FlappyBirdSoundEngine.playDusk();
            }
        }

        if (this._shake > 0) this._shake = Math.max(0, this._shake - dt * 3);
        if (this._flash > 0) this._flash = Math.max(0, this._flash - dt * 4);
        this._updateParticles(dt);

        this._drawBackground();
        this._updateGround(dt);

        if (this._state === FB_STATE_WAITING) {
            this._updateWaiting(dt);
            this._drawGround();
            this._drawBird();
            this._applyShake();
            this._drawFlash();
            return;
        }

        if (this._state === FB_STATE_PLAYING) {
            this._updateBird(dt);
            this._updatePipes(dt);
            this._checkCollisions();
        }

        if (this._state === FB_STATE_DEAD) {
            this._updateBird(dt);
            this._deadTimer += dt;
            if (this._deadTimer > 1.2) this._askRevive();
        }

        this._drawPipes();
        this._drawGround();
        this._drawBird();
        this._applyShake();
        this._drawFlash();
    },

    _applyShake: function () {
        var dx = 0, dy = 0;
        if (this._shake > 0) {
            var amp = this._shake * 9;
            dx = (Math.random() * 2 - 1) * amp;
            dy = (Math.random() * 2 - 1) * amp;
        }
        // Chỉ rung bốn lớp cảnh, KHÔNG rung cả layer: nút BACK bắt chạm theo toạ độ
        // tuyệt đối cố định, layer mà nhúc nhích là vùng chạm lệch khỏi hình vẽ.
        this._dnBg.setPosition(dx * 0.3, dy * 0.3);
        this._dnPipes.setPosition(dx, dy);
        this._dnGround.setPosition(dx, dy);
        this._dnBird.setPosition(dx, dy);
    },

    _drawFlash: function () {
        if (this._flash <= 0) return;
        fbFillRect(this._dnBird, 0, 0, FB_W, FB_H,
            cc.color(255, 255, 255, Math.round(200 * this._flash)));
    },

    // ── Waiting ────────────────────────────────────────────
    _updateWaiting: function (dt) {
        this._birdY     = FB_H / 2 + Math.sin(this._t * 2.5) * 15;
        this._birdAngle = Math.sin(this._t * 2.5) * 8;
        this._tapHint  += dt;
        this._lblHint.setVisible(Math.floor(this._tapHint * 2) % 2 === 0);
    },

    // ── Bird physics ───────────────────────────────────────
    _updateBird: function (dt) {
        this._birdVY += FB_GRAVITY * dt * (this._birdDead ? 0.7 : 1);
        this._birdY  += this._birdVY * dt;

        // Trần chỉ CHẶN, không giết. Trần vô hình mà chạm vào là chết thì người chơi
        // không bao giờ hiểu vì sao mình vừa thua.
        var ceil = FB_H - FB_BIRD_R;
        if (this._birdY > ceil) {
            this._birdY = ceil;
            if (this._birdVY > 0) this._birdVY = 0;
        }

        var targetAngle = (this._birdVY / FB_FLAP_VY) * 30;
        targetAngle = Math.max(-80, Math.min(30, targetAngle));
        this._birdAngle += (targetAngle - this._birdAngle) * 12 * dt;

        if (this._birdFlap > 0) {
            this._birdFlap -= dt;
            if (this._birdFlap <= 0) this._birdWingUp = false;
        }
        if (this._squash > 0) this._squash = Math.max(0, this._squash - dt * 6);
    },

    // ── Pipes ──────────────────────────────────────────────
    /** Khe hẹp dần theo điểm, nhưng có sàn — dưới FB_GAP_MIN là không qua nổi. */
    _gapForScore: function () {
        var shrink = Math.max(0, this._score - FB_GAP_FROM) * FB_GAP_STEP;
        return Math.max(FB_GAP_MIN, FB_GAP_H - shrink);
    },

    /** Tâm khe của một ống ở thời điểm này — ống trôi thì tâm dao động quanh baseY. */
    _pipeGapY: function (p) {
        if (p.amp === 0) return p.baseY;
        return p.baseY + Math.sin(this._t * FB_WAVE_SPEED + p.phase) * p.amp;
    },

    _updatePipes: function (dt) {
        this._pipeSpeed = FB_PIPE_SPEED + this._score * 3;

        this._pipeTimer += dt;
        var spawnInterval = FB_PIPE_SPAWN / this._pipeSpeed;
        if (this._pipeTimer >= spawnInterval) {
            this._pipeTimer = 0;
            var gapH = this._gapForScore();
            var amp  = 0;
            if (this._score >= FB_WAVE_FROM && Math.random() < FB_WAVE_CHANCE) {
                amp = FB_WAVE_AMP;
            }
            // Chừa chỗ cho biên độ trôi, nếu không ống trôi sẽ ăn vào đất hoặc trần
            var minGapY = FB_GROUND_H + gapH / 2 + 20 + amp;
            var maxGapY = FB_H - gapH / 2 - 20 - amp;
            if (maxGapY < minGapY) { amp = 0; minGapY = FB_GROUND_H + gapH/2 + 20; maxGapY = FB_H - gapH/2 - 20; }
            this._pipes.push({
                x: FB_W + FB_PIPE_W,
                baseY: minGapY + Math.random() * (maxGapY - minGapY),
                gapH: gapH,
                scored: false,
                near: false,
                amp: amp,
                phase: Math.random() * Math.PI * 2
            });
        }

        for (var i = this._pipes.length - 1; i >= 0; i--) {
            var p = this._pipes[i];
            p.x -= this._pipeSpeed * dt;

            // Đo khoảng hở lúc chim còn nằm trong bề ngang ống — đo sau khi đã qua
            // thì chim đã ra khỏi khe và số đo vô nghĩa.
            if (!p.near && this._birdX + FB_HIT_R > p.x && this._birdX - FB_HIT_R < p.x + FB_PIPE_W) {
                var gy = this._pipeGapY(p);
                var clear = Math.min(
                    (gy + p.gapH / 2) - (this._birdY + FB_HIT_R),
                    (this._birdY - FB_HIT_R) - (gy - p.gapH / 2));
                if (clear >= 0 && clear < FB_NEAR_MISS) {
                    p.near = true;
                    this._nearMisses++;
                    FlappyBirdSoundEngine.playNearMiss();
                    this._burst(this._birdX, this._birdY, cc.color(255, 255, 200), 8, 120);
                }
            }

            if (!p.scored && p.x + FB_PIPE_W < this._birdX) {
                p.scored = true;
                this._score++;
                this._pipesPassed++;
                this._lblScore.setString("" + this._score);
                if (this._score > this._bestScore) {
                    if (!this._newBest && this._bestScore > 0) {
                        this._newBest = true;
                        FlappyBirdSoundEngine.playNewBest();
                    }
                    this._bestScore = this._score;
                    cc.sys.localStorage.setItem("fb_best", "" + this._bestScore);
                }
                // Chạm mốc huy chương ngay giữa ván — biết liền, không đợi tới màn thua
                var m = this._medalFor(this._score);
                if (m && (!this._medal || m.score > this._medal.score)) {
                    this._medal = m;
                    FlappyBirdSoundEngine.playMedal();
                    this._burst(this._birdX + 30, this._birdY, m.face, 18, 150);
                } else {
                    FlappyBirdSoundEngine.playScore();
                }
            }

            if (p.x + FB_PIPE_W < 0) this._pipes.splice(i, 1);
        }
    },

    // ── Collision ──────────────────────────────────────────
    _checkCollisions: function () {
        var bx = this._birdX, by = this._birdY, br = FB_HIT_R;

        if (by - br <= FB_GROUND_H) { this._killBird(); return; }

        for (var i = 0; i < this._pipes.length; i++) {
            var p  = this._pipes[i];
            var gy = this._pipeGapY(p);
            if (bx + br > p.x && bx - br < p.x + FB_PIPE_W) {
                if (by + br > gy + p.gapH / 2 || by - br < gy - p.gapH / 2) {
                    this._killBird();
                    return;
                }
            }
        }
    },

    _killBird: function () {
        if (this._birdDead) return;
        this._birdDead  = true;
        this._state     = FB_STATE_DEAD;
        this._deadTimer = 0;
        this._shake     = 1;
        this._flash     = 1;
        this._burst(this._birdX, this._birdY, cc.color(255, 220, 120), 22, 200);
        FlappyBirdSoundEngine.playHit();
        FlappyBirdSoundEngine.playDie();
        // Sổ sự nghiệp KHÔNG cộng ở đây mà ở _showGameOver: chạm ống rồi vẫn còn cửa
        // hồi sinh, cộng sớm thì một ván được tính thành hai.
    },

    // ── Hạt ────────────────────────────────────────────────
    _burst: function (cx, cy, color, count, speed) {
        for (var i = 0; i < count; i++) {
            var a = Math.random() * Math.PI * 2;
            var v = speed * (0.4 + Math.random() * 0.8);
            this._particles.push({
                x: cx, y: cy,
                vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: 0.35 + Math.random() * 0.4, max: 0.75,
                r: 1.5 + Math.random() * 2.5, c: color
            });
        }
    },

    _updateParticles: function (dt) {
        for (var i = this._particles.length - 1; i >= 0; i--) {
            var p = this._particles[i];
            p.life -= dt;
            if (p.life <= 0) { this._particles.splice(i, 1); continue; }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 260 * dt;
            p.vx *= 0.97;
        }
    },

    // ── Ground scroll ──────────────────────────────────────
    _updateGround: function (dt) {
        if (this._state !== FB_STATE_PLAYING) return;
        var stripeW = 40;
        this._groundX -= this._pipeSpeed * dt;
        if (this._groundX <= -stripeW) this._groundX += stripeW;

        // Ba lớp trôi ba tốc độ khác nhau: đồi xa nhất chậm nhất. Cảnh có chiều sâu
        // mà không cần thêm một tài nguyên nào.
        this._cloudX -= this._pipeSpeed * 0.28 * dt;
        if (this._cloudX <= -FB_W) this._cloudX += FB_W;
        this._hillX -= this._pipeSpeed * 0.14 * dt;
        if (this._hillX <= -FB_W) this._hillX += FB_W;
    },

    // ── Show Game Over ─────────────────────────────────────
    /**
     * Chim rơi xong. Mời xem quảng cáo hồi sinh trước khi lật sang bảng kết thúc.
     * Đổi trạng thái ngay dòng đầu, không thì nhánh DEAD trong update gọi lại mỗi frame.
     *
     * KHÔNG còn quảng cáo chèn ở đây (#442).
     *
     * Trước đây chỗ này gọi CasualAds.gameOver, mà nhánh "bỏ qua" của nó đi thẳng vào
     * roundEnded: bấm NO trên popup hồi sinh là quảng cáo toàn màn bật lên NGAY, trước
     * cả khi bảng điểm với huy chương được vẽ.
     *
     * Tệ hơn cái khó chịu: van giãn cách bên Java (minAdIntervalSeconds = 60) đóng dấu
     * mốc thời gian ngay lần chiếu đầu. Cú chiếu lúc vừa chết ăn luôn suất của cú bấm
     * PLAY AGAIN ngay sau đó — tức chỗ mình CỐ Ý đặt quảng cáo thì lần nào cũng bị
     * chặn. Cả ván giờ chỉ còn MỘT cú chiếu, ở _replayFromOverlay.
     *
     * Tự dựng popup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng hai việc
     * "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà giữ việc
     * trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. Phần đếm suất + canh
     * giờ vẫn để CasualAds._playRevive lo, KHÔNG chép sang đây.
     *
     * canRevive() hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup, bấm
     * WATCH sẽ chẳng có gì chiếu.
     */
    _askRevive: function () {
        var self = this;
        this._state = FB_STATE_WAITAD;

        var onRevive = function () { self._revive(); };
        var onEnd    = function () {
            self._showGameOver();
            self._state = FB_STATE_OVER;
        };

        if (CasualAds.canRevive()) {
            _showRevivePopup(this,
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Sống lại: giữ nguyên điểm, xoá sạch ống trên màn rồi thả chim lại giữa trời.
     * Xoá hết chứ không chỉ ống vừa đâm — chim hồi sinh ở giữa màn, ống nào còn lại
     * cũng đang ở khe sai so với vị trí mới.
     */
    _revive: function () {
        this._pipes     = [];
        this._pipeTimer = 0;
        this._deadTimer = 0;
        this._shake     = 0;
        this._flash     = 0;
        this._birdDead  = false;
        this._resetBird();
        this._flap();
        this._state = FB_STATE_PLAYING;
    },

    _showGameOver: function () {
        // Ván đã hết hẳn (không hồi sinh nữa) thì mới ghi sổ sự nghiệp.
        this._career.games += 1;
        this._career.pipes += this._pipesPassed;
        if (this._score > this._career.medal) this._career.medal = this._score;
        cc.sys.localStorage.setItem("fb_games", "" + this._career.games);
        cc.sys.localStorage.setItem("fb_pipes", "" + this._career.pipes);
        cc.sys.localStorage.setItem("fb_medal", "" + this._career.medal);

        var cx = FB_W / 2;
        var py = FB_H / 2;
        var pw = 400, ph = 260;

        fbFillRect(this._dnUI, cx - pw/2, py - ph/2 + 20, pw, ph, cc.color(30, 30, 50, 215));
        fbFillRect(this._dnUI, cx - pw/2, py + ph/2 + 17, pw, 3, cc.color(255, 230, 90));
        fbFillRect(this._dnUI, cx - pw/2, py - ph/2 + 20, pw, 3, cc.color(255, 230, 90));

        this._lblOver.setString(this._newBest ? "NEW BEST!" : "GAME OVER");
        this._lblOver.setColor(this._newBest ? cc.color(255, 230, 90) : cc.color(255, 80, 80));
        this._lblOver.setVisible(true);

        this._lblFinalScore.setString("SCORE " + this._score);
        this._lblFinalScore.setVisible(true);
        this._lblFinalBest.setString("BEST " + this._bestScore);
        this._lblFinalBest.setVisible(true);

        if (this._medal) {
            this._drawMedal(cx - 82, py + 62, 34, this._medal);
            this._lblMedal.setString(this._medal.name);
            this._lblMedal.setColor(this._medal.face);
        } else {
            // Không có huy chương thì nói rõ còn thiếu bao nhiêu ống. "Cố lên" thì vô
            // nghĩa; "còn 4 ống nữa" thì người chơi bấm chơi lại ngay.
            var need = FB_MEDALS[FB_MEDALS.length - 1].score - this._score;
            this._drawMedal(cx - 82, py + 62, 34, null);
            this._lblMedal.setString(need + " MORE\nFOR BRONZE");
            this._lblMedal.setColor(cc.color(180, 180, 190));
        }
        this._lblMedal.setVisible(true);

        this._lblStats.setString(
            "CLOSE CALLS " + this._nearMisses +
            "     GAMES " + this._career.games +
            "     TOTAL PIPES " + this._career.pipes);
        this._lblStats.setVisible(true);

        var bw = 130, bh = 44, by = py - 62;
        fbFillRect(this._btnRestart, cx - 90 - bw/2, by - bh/2, bw, bh, FB_COL_BTN);
        this._lblRestart.setVisible(true);
        fbFillRect(this._btnMenu, cx + 90 - bw/2, by - bh/2, bw, bh, FB_COL_MENU_BTN);
        this._lblMenu.setVisible(true);
    },

    /** Huy chương: vành ngoài, mặt trong, chấm sáng lệch góc cho ra kim loại. */
    _drawMedal: function (x, y, r, medal) {
        var dn = this._dnUI;
        var ring = medal ? medal.ring : cc.color(70, 70, 85);
        var face = medal ? medal.face : cc.color(95, 95, 110);
        dn.drawDot(cc.p(x, y), r, ring);
        dn.drawDot(cc.p(x, y), r * 0.78, face);
        dn.drawDot(cc.p(x - r * 0.28, y + r * 0.28), r * 0.20,
            cc.color(255, 255, 255, medal ? 150 : 60));
    },

    // ── Drawing ────────────────────────────────────────────
    _drawBackground: function () {
        var dn = this._dnBg;
        dn.clear();

        var blend = this._skyBlend();
        var top   = this._skyColor(blend, "top");
        var bot   = this._skyColor(blend, "bot");
        var night = this._nightness(blend);

        // Trời: bốn dải trộn dần thay vì hai, chuyển màu mượt hơn hẳn mà vẫn rẻ
        var bands = 4;
        var h = (FB_H - FB_GROUND_H) / bands;
        for (var b = 0; b < bands; b++) {
            var t = b / (bands - 1);
            fbFillRect(dn, 0, FB_GROUND_H + b * h, FB_W, h + 1, fbLerpCol(bot, top, t));
        }

        if (night > 0.02) {
            for (var s = 0; s < this._stars.length; s++) {
                var st = this._stars[s];
                var tw = 0.55 + 0.45 * Math.sin(this._t * 2.2 + st.tw);
                dn.drawDot(cc.p(st.x, st.y), st.r,
                    cc.color(255, 255, 235, Math.round(230 * night * tw)));
            }
        }

        // Đồi xa
        var hill = this._skyColor(blend, "hill");
        for (var k = 0; k < 2; k++) {
            var ox = this._hillX + k * FB_W;
            this._drawHills(dn, ox, hill);
        }

        // Mây gần hơn đồi, mờ đi khi trời tối
        var cloud = this._skyColor(blend, "cloud");
        var cloudA = cc.color(cloud.r, cloud.g, cloud.b, Math.round(180 - 90 * night));
        for (var c = 0; c < 2; c++) {
            var cxo = this._cloudX + c * FB_W;
            this._drawCloud(dn, cxo + FB_W * 0.12, FB_H * 0.76, 60, cloudA);
            this._drawCloud(dn, cxo + FB_W * 0.44, FB_H * 0.84, 45, cloudA);
            this._drawCloud(dn, cxo + FB_W * 0.75, FB_H * 0.72, 70, cloudA);
        }

        // Hạt vẽ trên nền, dưới ống — lông rơi lại phía sau chim
        for (var i = 0; i < this._particles.length; i++) {
            var p = this._particles[i];
            var a = Math.max(0, Math.min(1, p.life / p.max));
            dn.drawDot(cc.p(p.x, p.y), p.r * a,
                cc.color(p.c.r, p.c.g, p.c.b, Math.round(255 * a)));
        }
    },

    _drawHills: function (dn, ox, col) {
        var baseY = FB_GROUND_H - 4;
        var peaks = [
            {x: 0.10, w: 0.34, h: 0.22},
            {x: 0.42, w: 0.30, h: 0.16},
            {x: 0.70, w: 0.38, h: 0.26}
        ];
        for (var i = 0; i < peaks.length; i++) {
            var pk = peaks[i];
            var cxp = ox + pk.x * FB_W + pk.w * FB_W / 2;
            var r   = pk.h * FB_H;
            dn.drawDot(cc.p(cxp, baseY), r, col);
        }
        // Chân đồi: dải đặc che nửa dưới các vòng tròn, để đồi không thành bong bóng
        fbFillRect(dn, ox, baseY - 40, FB_W + 2, 40, col);
    },

    _drawCloud: function (dn, x, y, r, col) {
        dn.drawDot(cc.p(x,             y),             r * 0.6,  col);
        dn.drawDot(cc.p(x + r * 0.5,   y),             r * 0.7,  col);
        dn.drawDot(cc.p(x + r,         y),             r * 0.6,  col);
        dn.drawDot(cc.p(x + r * 0.5,   y + r * 0.4),   r * 0.55, col);
    },

    _drawGround: function () {
        var dn = this._dnGround;
        dn.clear();
        var blend  = this._skyBlend();
        var ground = this._skyColor(blend, "ground");
        var grass  = this._skyColor(blend, "grass");

        fbFillRect(dn, 0, 0, FB_W, FB_GROUND_H, ground);
        fbFillRect(dn, 0, FB_GROUND_H - 8, FB_W, 12, grass);

        var stripeW = 40;
        var dark = cc.color(
            Math.max(0, grass.r - 18), Math.max(0, grass.g - 22), Math.max(0, grass.b - 12));
        for (var sx = this._groundX; sx < FB_W; sx += stripeW) {
            fbFillRect(dn, sx, FB_GROUND_H - 6, stripeW / 2 - 2, 6, dark);
        }
    },

    _drawPipes: function () {
        var dn = this._dnPipes;
        dn.clear();
        var blend = this._skyBlend();
        var body  = this._skyColor(blend, "pipe");
        var cap   = this._skyColor(blend, "pipeDark");
        var shine = cc.color(
            Math.min(255, body.r + 45), Math.min(255, body.g + 45), Math.min(255, body.b + 40), 120);

        for (var i = 0; i < this._pipes.length; i++) {
            var p  = this._pipes[i];
            var gy = this._pipeGapY(p);
            var px = p.x, pw = FB_PIPE_W, gh = p.gapH;

            var btmH = gy - gh / 2 - FB_GROUND_H;
            if (btmH > 0) {
                fbFillRect(dn, px, FB_GROUND_H, pw, btmH, body);
                fbFillRect(dn, px, FB_GROUND_H, 6, btmH, shine);
                fbFillRect(dn, px - 5, FB_GROUND_H + btmH - 20, pw + 10, 20, cap);
            }

            var topY = gy + gh / 2;
            var topH = FB_H - topY;
            if (topH > 0) {
                fbFillRect(dn, px, topY, pw, topH, body);
                fbFillRect(dn, px, topY, 6, topH, shine);
                fbFillRect(dn, px - 5, topY, pw + 10, 20, cap);
            }

            // Ống trôi có vạch báo hai bên mép khe — người chơi phải NHÌN RA nó đang
            // di chuyển trước khi lao vào, chứ không phải đoán.
            if (p.amp !== 0) {
                var warn = cc.color(255, 220, 90, 200);
                fbFillRect(dn, px - 5, topY - 4, pw + 10, 4, warn);
                if (btmH > 0) fbFillRect(dn, px - 5, FB_GROUND_H + btmH, pw + 10, 4, warn);
            }
        }
    },

    _drawBird: function () {
        var dn = this._dnBird;
        dn.clear();

        var bx = this._birdX, by = this._birdY, br = FB_BIRD_R;
        var ang = this._birdAngle * Math.PI / 180;
        // Vỗ cánh xong chim bẹp ngang một nhịp rồi trở lại — cú vỗ có sức nặng
        var sx = 1 + 0.18 * this._squash;
        var sy = 1 - 0.18 * this._squash;

        var wingY = by - (this._birdWingUp ? 6 : -4);
        dn.drawDot(cc.p(bx - 8, wingY), br * 0.55 * sy, FB_COL_WING);

        dn.drawDot(cc.p(bx, by), br * sx, FB_COL_BIRD);
        dn.drawDot(cc.p(bx + 4, by - 3), br * 0.6 * sy, FB_COL_BIRD_BELLY);

        var ex = bx + Math.cos(ang - 0.3) * (br * 0.55);
        var ey = by + Math.sin(ang - 0.3) * (br * 0.55) + 3;
        dn.drawDot(cc.p(ex, ey), 6, FB_COL_EYE);
        dn.drawDot(cc.p(ex + 2, ey), 3, FB_COL_PUPIL);

        dn.drawDot(cc.p(bx + Math.cos(ang) * br, by + Math.sin(ang) * br), 5, FB_COL_BEAK);
    }
});
