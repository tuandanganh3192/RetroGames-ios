/**
 * GalaxyWing - GalaxyWingGameLayer.js
 *
 * Game bắn máy bay đội hình. Vòng đời một màn:
 *   loading -> formIn -> playing -> bossIntro -> bossFight -> stageClear -> màn sau
 *   bất kỳ trạng thái nào -> gameOver
 *
 * Điều làm game này khác SkyShooter (game bắn máy bay còn lại trong app):
 * ở đây địch KHÔNG trôi thẳng từ trên xuống rồi biến mất. Chúng bay vào theo
 * đường cong, đứng thành lưới, đung đưa, rồi thỉnh thoảng có con tách đội hình
 * bổ nhào xuống người chơi và bay vòng về chỗ cũ. Toàn bộ nhịp chơi nằm ở chỗ
 * đoán con nào sắp bổ nhào.
 *
 * Ba quyết định đáng ghi lại:
 *
 * 1. Toạ độ y HƯỚNG LÊN, đúng hệ gốc của cocos. SkyShooter dùng y hướng xuống
 *    rồi lật lúc vẽ; ở đây đường bay là bezier và góc quay tính từ đạo hàm, lật
 *    trục làm mọi phép tính góc sai dấu. Thà theo hệ gốc.
 *
 * 2. Màn chơi QUAY DỌC, 500x800 FIXED_WIDTH (GUIs.runJSGameScene). Đây là game
 *    AI duy nhất quay máy, vì bản gốc là game bắn dọc. Hệ quả: bề ngang ghim
 *    cứng 500, còn chiều CAO thay đổi theo tỉ lệ máy - 20:9 cho ra ~1111. Nên
 *    mọi thứ phải đo từ _W/_H đọc lúc chạy, đừng ai viết số 800 vào file này.
 *    Tiếng bổ nhào vẫn kêu ngay lúc con địch rời đội hình chứ không đợi nó
 *    xuống tới nơi: có nghe trước mới kịp ngước lên tìm.
 *
 * 3. Hộp va chạm suy từ sprite sau khi co (GWAssets.sizeOf), không từ bảng số.
 *    Bảng số và ảnh sẽ lệch nhau ngay lần thay đồ hoạ đầu tiên.
 *
 * Ảnh nằm sau GalaxyWingAssets - file này không nhắc tới tên file ảnh nào.
 */

// Thời gian bay hết một đường cong, tính bằng giây.
var GW_ENTRY_TIME  = 1.6;
var GW_DIVE_TIME   = 2.1;
var GW_RETURN_TIME = 1.5;

/**
 * Bề dày dải sát mép trên DÀNH RIÊNG cho thanh máu boss.
 *
 * Mọi thứ khác trong HUD trên (nút LOBBY bên trái, điểm + STAGE bên phải)
 * đều đo xuống từ mốc này, nên không cách nào lấn vào thanh máu được nữa. Trước
 * đây mỗi món tự chọn toạ độ riêng và nút LOBBY cắt mất đầu trái thanh máu boss.
 */
var GW_HUD_TOP = 20;

// Hai hàng của HUD trên, đo từ mép trên màn xuống ĐƯỜNG TÂM của hàng. Nút LOBBY
// (trái) và điểm (phải) chung hàng 1 nên nhìn ngang thấy thẳng nhau.
var GW_HUD_ROW1 = GW_HUD_TOP + 23;   // nút LOBBY | điểm
var GW_HUD_ROW2 = GW_HUD_TOP + 43;   //           | STAGE

/**
 * HUD RESKIN 03/11 theo mockup hud_1 (gw-reskin-art/mock2, anh giao em chọn): mảnh
 * gh_*.png cắt từ tấm tách Codex (gw-reskin-art/hud/cut.py), thanh tiến độ 3 lớp
 * gb_* (bar/mk_bar.py: rãnh < ruột cc.ProgressTimer < viền bạc rỗng đè trên).
 *
 * Toạ độ trong GH_BOX là PIXEL MOCKUP 1024x1536 (gốc trên-trái), GH_K đổi ra điểm
 * thiết kế (màn rộng đúng 500). Cụm trên neo mép trên, cụm dưới neo mép dưới, cỡ
 * giữ nguyên mockup trên mọi màn. Riêng hai nút BOMB / ULTIMATE KHÔNG theo chỗ
 * của mockup (góc dưới-phải): giữ cột dọc mép trái ở 30% chiều cao vì góc dưới
 * là vùng vuốt lái (xem _initUlt); chỉ đổi HÌNH.
 */
var GH_K = 500 / 1024;
var GH_BOX = {
    lobby: [16, 9, 247, 101],
    score: [766, 11, 243, 105],
    scoreTxt: [889, 54, 28],             // [tâm x, tâm y, cao chữ hoa]
    // STAGE n giữa lòng băng xanh dưới gh_score (x 56..214, y 68..92 trên tấm 243x105). Đo trên máy 05/11: chữ hiện
    // lệch trái ~0,6 px, cao ~1,2 px so với toạ độ đặt, nên đặt bù để tâm nét chữ trùng tâm lòng băng (anh 05/11).
    stageTxt: [901, 92, 13],
    boss: [208, 98, 608, 98],
    bossName: [510, 118, 20],
    bossBar: [511.5, 157.5, 540],        // [tâm x, tâm y, bề ngang viền bạc]
    hp: [18, 1436, 306, 91],
    hpBar: [169, 1464.5, 254],
    weapon: [172, 1505, 14],
    bomb: [695, 1365, 139, 163], bombC: [762, 1427],   // mảnh + tâm vòng tròn nút
    ult: [850, 1362, 150, 167], ultC: [923, 1423],
    btnR: 63,                            // bán kính vòng nút (px mockup)
    count: [38, 25, 20],                 // "x2" / số giây: lệch so với tâm nút (phải, xuống), cao chữ
    ring: 114,                           // đường kính vòng nạp ULT
    // tấm báo ĐỢT (gh_banner 934x204): lòng chính y 60..143, lòng phụ y 163..191. Đo trên máy 05/11: chữ WAVE hiện cao
    // ~1,8 px, dòng phụ đặt ở 182 thì sát mép dưới lòng phụ — đặt bù để tâm nét chữ vào giữa từng lòng (anh 05/11).
    banner: [934, 204], bannerMain: [467, 103.5, 44], bannerSub: [467, 177.5, 20],
    // tấm báo MÀN (gh_stage, Codex 03/11): lòng tấm chính y 97..200 rộng 663, băng phụ
    // y 252..302 rộng 409 — đo trên chính tấm 934x313; [tâm x, tâm y, cao chữ HOA, rộng tối đa]
    stage: [934, 313], stageMain: [467, 150, 54, 620], stageSub: [467, 277, 22, 380]
};
// Mép dưới khung thanh máu boss + khoảng hở: boss đậu thấp hơn mốc này (GalaxyWingBoss).
var GW_HUD_BOTTOM = Math.round((98 + 98) * GH_K) + 6;

/**
 * Cụm "còn sống được bao lâu" ở góc dưới-trái: máu của tàu, và ngay TRÊN nó là
 * hàng mạng dự phòng.
 *
 * Trước đây số mạng nằm mãi mép phải, dính đuôi chữ `STAGE n` trên hàng 2 của
 * HUD trên. Hai con số cùng trả lời một câu hỏi — còn trụ được bao lâu — mà đặt
 * hai góc chéo nhau, nên giữa lúc né đạn muốn biết còn mấy mạng là phải rời mắt
 * khỏi tàu, liếc chéo hết chiều ngang màn hình. Giờ gom về một chỗ, ngay cạnh
 * tàu, liếc một cái thấy cả hai.
 *
 * Toạ độ để chung một khối vì hàng mạng đo TỪ mép trên thanh máu: tách ra thì
 * sửa thanh máu mà quên hàng mạng là hai thứ rời nhau, chồng chữ hoặc hở khoảng.
 */
// (reskin 03/11: số đo theo mockup hud_1, xem GH_BOX)
var GW_HPBAR_X = Math.round(45 * GH_K), GW_HPBAR_W = Math.round(254 * GH_K);
var GW_LIFE_Y   = Math.round((1536 - 1415) * GH_K);  // đường tâm hàng icon mạng
var GW_LIFE_TW  = 19.5;                             // bề ngang một con tàu nhỏ
var GW_LIFE_GAP = 3;                             // khe giữa hai icon
// Trần mạng hiện nay là 7 (GW_PLAYER_LIVES 3 + GW_UP.lives.max 4): 7 icon rộng
// 7*17-3 = 116, vừa trong 120 của thanh máu. Quá số này thì đổi sang "1 icon xN"
// thay vì tràn ngang qua nửa màn — xem _syncLifeRow.
var GW_LIFE_MAX_ICON = Math.floor((GW_HPBAR_W + GW_LIFE_GAP) / (GW_LIFE_TW + GW_LIFE_GAP));

// Khoảng cách người chơi bị đẩy ra khỏi mép màn.
// Thân tàu giờ rộng 72 đơn vị (nửa thân 36), để 22 như cũ thì lái sát mép là
// mất hẳn một bên cánh ra ngoài màn. 30 vẫn cho phép ép sát mép để né, nhưng
// cánh chỉ ló ra vài đơn vị.
// #515 — thân tàu to thêm 20% nên số này phải nở theo đúng 20%, nếu không phần
// cánh ló ra ngoài màn tăng gấp rưỡi. 30 -> 36.
var GW_EDGE_PAD = Math.round(30 * GW_OBJ_UPSCALE);

// Số khung hình hiện chữ giữa màn (VÀO MÀN, QUA MÀN...).
var GW_BANNER_FRAMES = 110;

// Quãng cảnh báo trước khi boss trôi xuống, tính bằng giây. Cả màn nháy đỏ ba
// nhịp (0,16 sáng + 0,24 tắt = 1,2 giây) và biển "BOSS INCOMING" chạy trong
// quãng này.
//
// 1,5 -> 2,2 giây (đợt #180). Bản cũ chỉ có chữ, đọc xong là hết; bản này là cả
// một tấm biển ghép từ art gốc (ảnh IMG_0183 chủ dự án gửi), mà riêng phần phình
// ra rồi ổn định đã ăn 0,26 giây. Giữ 1,5 thì biển vừa đứng yên được nửa giây đã
// bị hút mất — công dựng mà không ai kịp nhìn.
// 2,2 giây cũng vừa đủ để rút tay về giữa sân, việc chính của quãng này.
var GW_BOSS_WARN_TIME = 2.2;

// Tỉ lệ vẽ tấm biển "BOSS INCOMING" so với ảnh atlas gốc.
//
// Đo trên ảnh chụp bản gốc (IMG_0183, máy 1242 px ngang, khung game rộng 897 px):
// mỗi pixel của ảnh atlas ra 1,4026 pixel màn hình. Quy về đơn vị thiết kế của
// game này (500 đơn vị trải trên 897 px màn) thì hệ số là 1,4026 x 500/897.
//
// Con số này dùng cho CHỮ và dải WARNING — những mảnh phải giữ tỉ lệ thật. Riêng
// tấm nền thì bản gốc kéo ngang rộng hơn màn (xem chú thích ở _beginBoss).
var GW_WARN_ART     = 0.782;

// Chiều cao tấm biển, tính bằng chiều cao ảnh nền 256 px nhân hệ số trên: 200.
//
// Hai lần trước đặt 92 rồi 148 đều là ước lượng bằng mắt nên chữ bị bẹp và dải
// WARNING nhỏ tới mức không đọc nổi. Giá trị này suy ra từ số đo, không đoán.
var GW_WARN_BAND_H  = Math.round(256 * GW_WARN_ART);

// Khoảng NGHỈ sau khi dọn sạch một đợt, trước khi đợt sau bay vào (giây).
//
// Trước đây con địch cuối vừa nổ là lưới mới đã ập vào ngay trong cùng khung
// hình đó: không có nhịp nào để thấy mình vừa dọn xong, và mấy món vừa rơi ra
// thì phải nhặt giữa đợt mới. Ngón tay cũng cần một nhịp để rút về giữa sân.
//
// Trong nhịp này người chơi VẪN lái, VẪN bắn, đồ VẪN rơi — chỉ không có địch.
//
// Từ #181 (anh 2026-08-31: "khi kết thúc wave, thêm vài giây nghỉ") nâng từ 0,9
// lên 2,2 giây. 0,9 là vừa đủ đọc một dòng chữ nhưng chưa đủ để THỞ, mà đây là
// chỗ duy nhất trong cả màn không có gì bắn mình — nó phải cảm thấy như một
// khoảng lặng thật, và phải đủ dài để bay tới nhặt món vừa rơi ở góc màn.
var GW_WAVE_GAP_TIME = 2.2;

// Nhịp thứ HAI, sau nhịp nghỉ: báo "WAVE n", dọn sạch mặt màn, rồi mới thả địch.
//
// Đúng trình tự anh yêu cầu ở #181: nghỉ -> báo -> dọn -> địch mới vào. Trước
// đây banner và đội hình mới ra CÙNG một khung hình, nên chữ báo đợt bị chính
// cái đội hình nó báo bay đè lên, và mặt màn lúc đó vẫn còn đạn với mảnh vụn
// của đợt cũ — nhìn ra là một mớ chứ không ra một đợt mới.
//
// 1,1 giây: đủ để chữ bung ra và mắt kịp bắt, chưa đủ để thành khoảng chết.
var GW_WAVE_INTRO_TIME = 1.1;

// Chuyển màn: kéo tối bao lâu, nín ở đen bao lâu, hé ra bao lâu (giây).
// Hé ra chậm hơn kéo tối vì lúc hé là lúc có thứ để nhìn — nền màn mới và đội
// hình đang bay vào — còn lúc kéo tối thì sân đã sạch, kéo dài chỉ là bắt chờ.
var GW_FADE_OUT_TIME  = 0.35;
var GW_FADE_HOLD_TIME = 0.12;
var GW_FADE_IN_TIME   = 0.50;

var GalaxyWingGameLayer = cc.Layer.extend({

    /**
     * @param {number} [startStage] màn người chơi chọn trên BẢN ĐỒ. Bỏ trống =
     *        vào từ màn 1. Cất vào _startAt TRƯỚC init() vì init() đọc nó.
     */
    ctor: function (startStage) {
        this._super();
        this._startAt = startStage;
        this.init();
        return true;
    },

    init: function () {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        // Tai thỏ / Dynamic Island (iOS dọc, điểm thiết kế; Android = 0): HUD trên (LOBBY, điểm + STAGE, thanh máu boss)
        // đo từ H - _st; trần đội hình / khẩu laser / mini boss / chỗ đậu boss cũng hạ _st để HUD không đè địch. Sân
        // (đường bay vào, giới hạn đạn, chỗ sinh) + nền + lớp phủ vẫn theo cả màn _H.
        this._st = gwSafeTop();
        // Popup/back dùng chung (Popups.js) đọc font này để khớp Galaxy Wing.
        this._uiFont = GW_FONT;

        // Bề dày banner quảng cáo đang ăn ở MÉP TRÊN. Ván này neo banner ở DƯỚI
        // nên nó ở nguyên 0 — giữ lại để _applyBannerInset và phép trừ trong hit
        // test nút back thành phép không, khỏi phải gỡ hai chỗ đó ra.
        this._bannerH = 0;

        // Bề dày banner ở MÉP DƯỚI. Khai từ đây vì HUD dựng trong callback
        // preload (bất đồng bộ) còn banner báo về trong onEnter — hai bên tới
        // không theo thứ tự nào cả, nên cả hai đọc chung ô này.
        // Xem _applyBannerBottom.
        this._bannerBot = 0;

        this._state = 'loading';
        this._tick = 0;

        // Đồng hồ sức ép của đợt hiện tại và mốc đã báo tới đâu. _spawnWave đặt
        // lại cả hai; khai ở đây để nhánh nào chạy trước đợt đầu cũng có số đọc.
        this._waveT = 0;
        this._pressTier = 0;

        // Phần nhịp nghỉ giữa hai đợt còn lại. Khai ở đây để _tickWaveGap gọi
        // được từ khung hình đầu tiên mà không đọc phải undefined.
        this._gapLeft = 0;
        // Phần nhịp BÁO ĐỢT còn lại (sau nhịp nghỉ, trước khi địch vào).
        this._introLeft = 0;

        // Chiêu phi công: _ultLeft > 0 là đang chạy, _ultCd > 0 là đang hồi.
        // Vào ván là có sẵn một lần — bắt chờ 22 giây ngay từ đầu thì người chơi
        // không kịp biết trong game có cái nút đó.
        this._ultLeft = 0;
        this._ultCd   = 0;

        // Bom trong túi. Khai ở đây để _initBomb vẽ được huy hiệu ngay, trước khi
        // _startStage kịp đặt số thật cho màn đầu.
        this._bombs = GW_BOMB_PER_STAGE;

        // Nâng cấp vĩnh viễn mua ở màn trang bị (GWProfile) ngấm vào ván ngay lúc
        // vào: máu gốc cao hơn, súng khởi đầu cao hơn, thêm mạng, có sẵn drone.
        //
        // Hồi chiêu và bán kính hút chốt MỘT LẦN ở đây chứ không hỏi GWProfile
        // mỗi khung hình: hai thứ này đọc localStorage, mà vòng update chạy 60
        // lần một giây. Trong một ván thì không mua bán gì được nên chốt trước
        // cũng không lệch.
        this._ultCdMax = GW_ULT.cooldown * GWProfile.ultCdMul();
        this._magnetR  = GWProfile.magnetRadius();
        this._maxHp = GWProfile.maxHp();
        this._stage = 1;
        this._score = 0;
        this._lives = GWProfile.startLives();
        this._tier  = GWProfile.startTier();
        // LOẠI đạn đang cầm (chỉ số trong GW_WEAPONS). Luôn mở ván bằng 0 =
        // BLAZE và KHÔNG lưu vào GWProfile: loại đạn là thứ nhặt được trong ván
        // chứ không phải món mua bằng coin, cho nó theo người chơi qua nhiều ván
        // là biến nó thành một nâng cấp vĩnh viễn nữa — đúng thứ #303 vừa cắt.
        // Chết mất một bậc CẤP nhưng giữ nguyên LOẠI (xem _loseLife): hai trục
        // độc lập thì hình phạt cũng chỉ nên chạm vào một trục.
        this._weapon = 0;
        this._drones = [];

        // Ví coin của RIÊNG ván này; cộng vào ví bền lúc kết ván (nhân đôi được
        // bằng ads). Hai bộ đếm kia nuôi nhiệm vụ hàng ngày.
        this._runCoins  = 0;
        this._runKills  = 0;
        this._runBosses = 0;

        this._enemies = [];
        this._pBullets = [];
        this._eBullets = [];
        this._drops = [];
        this._boss = null;

        this._banner = null;
        this._bannerLeft = 0;

        // fxNode giữ mọi hiệu ứng dùng chung một chỗ để dọn màn cho gọn.
        this._fxNode = new cc.Node();
        this.addChild(this._fxNode, 8);

        // Đuôi lửa của thiên thạch phải nằm DƯỚI hòn đá (z 7), mà _fxNode ở z 8
        // nên không dùng chung được: vệt sáng sẽ phủ lên chính hòn đá và làm nó
        // mờ đi thay vì bốc cháy. Một node riêng ở z 6, dọn cùng lúc với _fxNode.
        this._trailNode = new cc.Node();
        this.addChild(this._trailNode, 6);

        // Cụm máu góc dưới-trái (khung + thanh 3 lớp + nhãn loại đạn), dựng trong _initHUD.
        this._hpNode = new cc.Node();
        this.addChild(this._hpNode, 20);

        GalaxyWingSoundEngine.init();

        var self = this;
        GWAssets.preload(function () {
            self._bg = new GWBackground(self._W, self._H, self._stage);
            self.addChild(self._bg, -50);
            self._spawnPlayer();
            self._grantStartDrones();
            self._applyLaunchBoost();
            self._initHUD();
            self._initInput();
            // Back về SẢNH Galaxy Wing (không phải _addBackButton chung vốn bật
            // popup thoát rồi rời hẳn game). Đọc this._H nên gọi sau khi có _W/_H.
            self._initBackToLobby();
            self._initUlt();
            self._initBomb();   // phải sau _initUlt: nút bom bám vị trí nút ULT
            // Cả HUD trên vừa dựng xong bằng toạ độ CHƯA trừ banner. Nếu banner
            // đã báo chiều cao trong lúc còn đang preload thì con số ấy đang nằm
            // trong _bannerH mà chưa ai dùng — áp lại ngay đây.
            self._registerTopHud();
            self._registerBottomHud();
            self._startStage(gwStartStage(self._startAt));
        });

        this.scheduleUpdate();

        // Soak tua nhanh bằng scheduler CHUNG của director, không phải bằng cách
        // gọi _updateFrame nhiều lần một khung: cc.Action (banner, bảng tổng kết,
        // đường bay đội hình) chạy trên scheduler chứ không trên _updateFrame,
        // nên tua tay chỉ làm phần mô phỏng vọt lên trước còn phần diễn thì
        // không — hai bên lệch nhịp và sinh ra lỗi giả không có thật.
        // Đổi lại phải TRẢ VỀ 1 lúc rời màn, vì đây là trạng thái toàn cục.
        this._soakScaled = false;
        if (gwSoak() && GW_CHEAT.soakSpeed > 1) {
            cc.director.getScheduler().setTimeScale(GW_CHEAT.soakSpeed);
            this._soakScaled = true;
            cc.log('GW_SOAK timeScale=' + GW_CHEAT.soakSpeed);
        }
        return true;
    },

    /**
     * BANNER NEO DƯỚI — chủ dự án yêu cầu ("thêm banner dưới khi ở trong in
     * game"). Chỉ trong VÁN, sảnh vẫn sạch.
     *
     * Neo dưới là ngoại lệ so với luật chung của CasualAds (xem khối chú thích
     * attachBanner), và ở game này nó đúng: mép trên đang là chỗ ở của HUD điểm,
     * số màn, thanh máu boss và nút "< LOBBY" — đẩy cả bốn xuống thì thanh boss
     * chui vào vùng đội hình địch. Mép dưới có cái tàu và ba tầng HUD góc trái
     * (nhãn loại đạn, thanh máu, hàng icon mạng), tất cả đều dời lên được — xem
     * _registerBottomHud; nút ULT và nút bom nằm ở 30% chiều cao, cao hơn banner
     * nhiều nên không phải đụng đến.
     *
     * Ngón tay có đi qua đáy màn thật, nhưng ở game này ngón đặt trên THÂN TÀU và
     * kéo — không có nút nào ở đáy để chạm nhầm. Kéo tàu xuống hết cỡ thì tàu
     * dừng ngay trên mép banner (xem _clampPlayer), ngón vẫn còn nằm trong sân.
     */
    onEnter: function () {
        this._super();
        CasualAds.attachBanner(this, 'GalaxyWing',
                               this._applyBannerBottom.bind(this),
                               MyGameAds.BannerAnchor.Bottom);
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        // Banner là View của Android sống suốt phiên: không tắt thì nó còn treo
        // sang cả sảnh và game khác.
        MyGameAds.getInstance().hideBanner();
        if (this._soakScaled) {
            cc.director.getScheduler().setTimeScale(1);
            this._soakScaled = false;
        }
        this._super();
    },

    /**
     * Banner dưới đổi bề dày (gọi một lần lúc gắn, rồi mỗi lần quảng cáo về hoặc
     * biến mất — thường 1-3 giây SAU khi màn đã dựng xong).
     *
     * Chỉ nâng SÀN BAY, không thu nhỏ sân đấu — cùng lý do đã ghi ở
     * _applyBannerInset: this._H bị đọc ở mấy chục chỗ (đường bay đội hình, mốc
     * quay đầu, giới hạn đạn), trừ banner vào đó là đổi luật chơi của 200 màn.
     * Địch không bao giờ xuống tới dải này, đạn địch rơi vào đó thì cũng đã qua
     * khỏi tàu rồi.
     */
    _applyBannerBottom: function (h) {
        this._bannerBot = h || 0;
        this._applyBannerLift();              // HUD dưới trước, tàu sau
        if (this._px === undefined) return;   // tàu chưa sinh; _spawnPlayer sẽ đọc
        // Quảng cáo về muộn: lúc này tàu đang đứng ở chỗ mà banner vừa phủ lên.
        this._clampPlayer();
        if (this._py < this._restY()) this._py = this._restY();
        if (this._playerSp) this._playerSp.setPosition(this._px, this._py);
    },

    /** Độ cao ĐỨNG YÊN của tàu: chỗ cũ, nhưng nhấc lên khỏi dải banner. */
    _restY: function () {
        return GW_PLAYER_Y + this._bannerBot;
    },

    /**
     * Ghi nhớ chỗ đứng GỐC của mấy món NEO ĐÁY, để nhấc chúng lên khỏi banner.
     *
     * Góc dưới-trái xếp chồng BA tầng, và danh sách này phải có đủ cả ba. Hai lần
     * trước đều thiếu vì em đi đếm bằng mắt thay vì đọc mấy hằng số ở đầu file:
     * lần đầu chỉ nhấc cái tàu, lần sau thêm được nhãn loại đạn (y = 16) rồi dừng
     * lại — trong khi ngay trên nhãn ấy còn thanh máu (GW_HPBAR_Y = 32) và hàng
     * icon mạng (GW_LIFE_Y = 49), tức là cả ba đều nằm gọn dưới dải banner ~69.
     * Ảnh anh gửi ở #217 đúng cảnh đó: chữ BLAZE X thoát lên trên, còn máu với
     * mạng vẫn chìm nghỉm dưới quảng cáo.
     *
     * _hpNode được nhấc cả node: nó chứa khung máu, thanh máu 3 lớp và nhãn loại
     * đạn (reskin 03/11), nên dời một node là cả cụm đi theo, không phải nhớ cộng
     * bù cho từng món.
     *
     * Nhớ y gốc rồi luôn đặt lại y0 + banner, không cộng dồn — cùng lý do đã ghi
     * ở _registerTopHud: onHeight bắn lại mỗi lần quảng cáo đổi cỡ, và bắn cả khi
     * banner biến mất (h = 0), cộng dồn thì không có đường về.
     *
     * Nút ULT và nút bom KHÔNG nằm trong danh sách này dù cũng ở nửa dưới: chúng
     * ở 30% chiều cao (cao gấp mấy lần dải banner) nên không bị che, mà vùng chạm
     * của chúng lại là phép đo tay quanh _ultY/_bombY chứ không đọc vị trí node —
     * dời hình mà không dời vùng chạm thì bấm hụt.
     */
    _registerBottomHud: function () {
        var list = [];
        var add = function (n) {
            if (n) list.push({ n: n, y0: n.getPositionY() });
        };
        add(this._hpNode);    // khung máu + thanh máu + nhãn loại đạn (con của nó)
        add(this._lifeRow);   // hàng icon mạng, y 49
        this._botHud = list;

        this._applyBannerLift();
    },

    /** Nhấc HUD đáy lên trên dải banner. Sân đấu giữ nguyên (xem _applyBannerBottom). */
    _applyBannerLift: function () {
        if (!this._botHud) return;   // HUD chưa dựng; _registerBottomHud sẽ áp
        for (var i = 0; i < this._botHud.length; i++) {
            var it = this._botHud[i];
            it.n.setPositionY(it.y0 + this._bannerBot);
        }
    },

    /**
     * Ghi nhớ chỗ đứng GỐC của mọi món trong HUD trên, rồi áp ngay chiều cao
     * banner đang biết.
     *
     * Nhớ y gốc chứ không trừ dần: onHeight bắn lại mỗi lần quảng cáo đổi cỡ (và
     * bắn cả khi banner biến mất, h = 0). Trừ dần thì mỗi lần bắn lại là HUD tụt
     * thêm một nấc và không có đường về.
     */
    _registerTopHud: function () {
        var list = [];
        var add = function (n) {
            if (n) list.push({ n: n, y0: n.getPositionY() });
        };
        add(this._scoreNode);    // tấm điểm + số điểm + STAGE (con của nó)
        add(this._bossBar);      // node cha: kéo theo khung, ruột và tên boss
        add(this._backBtnNode);  // hộp nền + chữ "< LOBBY"
        add(this._cheatLbl);
        this._topHud = list;

        this._applyBannerInset(this._bannerH);
    },

    /**
     * Đẩy HUD trên xuống dưới dải banner.
     *
     * Chỉ dời HUD, KHÔNG thu nhỏ sân đấu. Sân của game bắn này đọc this._H ở 40
     * chỗ (đường bay đội hình, mốc quay đầu, giới hạn đạn, chỗ sinh thiên thạch);
     * trừ banner vào đó là đổi luật chơi của 200 màn đã cân bằng sẵn, để sửa một
     * dải cao chừng 3% mép trên. Địch đứng đội hình ở khoảng 90% chiều cao trở
     * xuống nên banner không che con nào.
     */
    _applyBannerInset: function (h) {
        this._bannerH = h || 0;
        if (!this._topHud) return;   // HUD chưa dựng xong; _registerTopHud sẽ áp
        for (var i = 0; i < this._topHud.length; i++) {
            var it = this._topHud[i];
            it.n.setPositionY(it.y0 - this._bannerH);
        }
    },

    // ── người chơi ──────────────────────────────────────────────────

    _spawnPlayer: function () {
        if (this._playerSp) this._playerSp.removeFromParent();
        var role = GWAssets.shipRole(this._tier);
        this._playerSp = GWAssets.make(role);
        this._playerSp.setPosition(this._W * 0.5, this._restY());
        this.addChild(this._playerSp, 10);

        this._px = this._W * 0.5;
        this._py = this._restY();
        this._hp = this._maxHp;
        this._invuln = GW_INVULN_FRAMES;
        this._shootCd = 0;
        this._shieldLeft = 0;
        this._shieldSp = null;
        this._rebuildDrones();
    },

    /** Đổi dáng máy bay khi lên bậc, giữ nguyên vị trí và máu. */
    _refreshShip: function () {
        var x = this._px, y = this._py;
        this._playerSp.removeFromParent();
        this._playerSp = GWAssets.make(GWAssets.shipRole(this._tier));
        this._playerSp.setPosition(x, y);
        this.addChild(this._playerSp, 10);
    },

    _rebuildDrones: function () {
        for (var i = 0; i < this._drones.length; i++) {
            if (this._drones[i].sp) this._drones[i].sp.removeFromParent();
        }
        var keep = this._drones;
        this._drones = [];
        for (var j = 0; j < keep.length; j++) {
            this._addDroneSprite(keep[j].lv, j);
        }
    },

    _addDroneSprite: function (lv, idx) {
        var sp = GWAssets.make(GWAssets.droneRole(lv));
        // Nằm TRÊN thân chính (thân z=10). Bình thường drone bay tách sang hai
        // bên nên thứ tự vẽ không quan trọng; nhưng lúc ép sát mép màn nó phải
        // nép chồng vào cánh (xem _droneX) — vẽ dưới thân là mất tăm, người
        // chơi tưởng bị rụng mất drone.
        this.addChild(sp, 11);
        this._drones.push({ lv: lv, sp: sp, cd: 0, side: idx % 2 === 0 ? -1 : 1 });
    },

    /**
     * TRẦN SÚNG / TRẦN DRONE TRONG VÁN — xem GW_TIER_RUN_GAIN bên Defs.
     *
     * Trước đây trần là GW_MAX_TIER cứng, nên vật phẩm rơi tự nó đưa được người
     * chơi lên SSS bất kể đã mua gì ở màn UPGRADES. Anh 2026-08-31: "không cần
     * nâng cấp bên ngoài mà chơi một lúc là mạnh như nâng cấp full" — đúng thế
     * thật, và đó là lỗi THIẾT KẾ chứ không phải lỗi tỉ lệ rơi: hạ tỉ lệ rơi chỉ
     * làm chậm lại, đích đến vẫn là kịch cấp.
     *
     * Giờ trần = ĐỒ ĐÃ MUA + một khoảng thưởng nhỏ. Người chưa mua bậc CANNON nào
     * thì trong ván leo cao nhất tới XXX; muốn SS/SSS phải bỏ coin ra. Vật phẩm
     * vẫn còn giá trị (leo hai bậc là khác biệt lớn) nhưng nó là ĐÒN BẨY cho món
     * đã mua, không còn là đường vòng thay cho việc mua.
     */
    _tierCap: function () {
        return Math.min(GW_MAX_TIER, GWProfile.startTier() + GW_TIER_RUN_GAIN);
    },

    _droneCap: function () {
        return Math.min(GW_MAX_DRONES, GWProfile.startDrones() + GW_DRONE_RUN_GAIN);
    },

    _gainDrone: function () {
        // Đã đủ số drone thì nâng cấp con yếu nhất thay vì bỏ phí vật phẩm.
        if (this._drones.length >= this._droneCap()) {
            var weakest = 0;
            for (var i = 1; i < this._drones.length; i++) {
                if (this._drones[i].lv < this._drones[weakest].lv) weakest = i;
            }
            var d = this._drones[weakest];
            if (d.lv < GW_MAX_DRONE_LV) {
                d.lv++;
                d.sp.removeFromParent();
                d.sp = GWAssets.make(GWAssets.droneRole(d.lv));
                this.addChild(d.sp, 9);
            }
        } else {
            this._addDroneSprite(1, this._drones.length);
        }
        GalaxyWingSoundEngine.playDroneGet();
    },

    /** Cấp số drone khởi đầu từ nâng cấp vĩnh viễn (mỗi con cấp 1). */
    _grantStartDrones: function () {
        var n = GWProfile.startDrones();
        for (var i = 0; i < n && this._drones.length < GW_MAX_DRONES; i++) {
            this._addDroneSprite(1, this._drones.length);
        }
    },

    /**
     * Tiêu cờ BOOST mua bằng quảng cáo ở Sảnh (GWProfile.takeLaunchBoost). Một
     * lần cho ván này: súng khởi đầu cao thêm một bậc + một drone + một lớp khiên.
     * takeLaunchBoost tự hạ cờ nên _restart gọi lại không ăn boost lần nữa.
     */
    _applyLaunchBoost: function () {
        if (!GWProfile.takeLaunchBoost()) return;
        // Cố ý dùng GW_MAX_TIER chứ không phải _tierCap(): BOOST là thứ người
        // chơi trả bằng một lần xem quảng cáo, nó được phép vượt trần-trong-ván.
        // Vượt cũng chỉ đúng một bậc, một lần, nên không phá cân bằng.
        if (this._tier < GW_MAX_TIER) { this._tier++; this._refreshShip(); }
        this._gainDrone();
        this._shieldLeft = GW_SHIELD_FRAMES;
        if (!this._shieldSp) {
            this._shieldSp = GWAssets.make('shield');
            this._shieldSp.setOpacity(150);
            this.addChild(this._shieldSp, 12);
        }
        this._shieldSp.setVisible(true);
        this._shieldSp.setPosition(this._px, this._py);
        GalaxyWingSoundEngine.playTierUp();
    },

    /** Cộng coin vào ví ván này và nuôi nhiệm vụ 'coin'. */
    _gainRunCoins: function (n) {
        this._runCoins += n;
        GWProfile.missionProgress('coin', n);
    },

    // ── vào màn ─────────────────────────────────────────────────────

    _startStage: function (stage) {
        this._stage = stage;
        // Mốc để dò crash: khi app chết đứng thì dòng GW_SOAK cuối cùng trong
        // logcat chính là màn nó đang chạy dở. Không có mốc này thì chỉ biết
        // "sập ở đâu đó trong 200 màn".
        if (gwSoak()) {
            cc.log('GW_SOAK stage=' + stage + '/' + GW_LAST_STAGE +
                   ' waves=' + gwWaveCount(stage) +
                   ' nodes=' + (this.getChildrenCount ? this.getChildrenCount() : -1));
        }
        // Hai bộ đếm chấm SAO cho màn này (xem _clearStage). Đặt lại ở đây chứ
        // không ở đầu ván: mỗi màn được chấm riêng, chết ở màn 3 không được phép
        // cướp mất ba sao của màn 4 sau đó.
        this._stageHits = 0;
        this._stageDeaths = 0;
        // Mốc để bảng tổng kết cuối màn nói được "màn NÀY ăn được bao nhiêu".
        // Chụp mốc rồi trừ, chứ không nuôi thêm ba bộ đếm song song: mỗi chỗ
        // cộng điểm/coin/hạ địch mà phải nhớ cộng vào hai nơi thì sớm muộn có
        // chỗ quên, và cái sai đó chỉ lộ ra ở con số tổng kết - không ai đối
        // chiếu được với cái gì để biết nó sai.
        this._stageScore0 = this._score;
        this._stageCoins0 = this._runCoins;
        this._stageKills0 = this._runKills;
        // BOM: ĐẶT LẠI về GW_BOMB_PER_STAGE mỗi màn chứ không cộng dồn.
        //
        // Cộng dồn thì hai người chơi đứng trước cùng một màn 30 với hai bộ bài
        // khác nhau: người vừa cày sạch mấy màn dễ mang theo cả túi bom, người
        // mới vào bằng "chơi tiếp từ màn 30" thì tay không. Không cân được cái
        // gì cho một màn mà mình không biết người chơi cầm bao nhiêu bom. Đặt
        // lại thì mỗi màn là một bài toán ĐÓNG: một quả tặng, cộng thêm phần
        // nhặt được trong chính màn đó (trần GW_BOMB_MAX).
        this._bombs = GW_BOMB_PER_STAGE;
        this._bombDrawKey = '';
        GWProfile.missionProgress('stage', stage, 'max');
        this._bg.setStage(stage);
        // Dọn sạch sân trước khi dựng màn mới. Bản cũ chỉ gỡ sprite ĐỊCH rồi rỗng
        // thẳng hai mảng đạn — sprite đạn mất người tham chiếu nên treo lại giữa
        // màn tới hết ván (đúng cảnh "chưa clear hết thuyền, đạn" trong ảnh).
        this._clearField(false);
        // Gán null thẳng là bỏ rơi node boss: không ai tham chiếu nữa nhưng nó
        // vẫn là con của layer, nên đứng chết giữa màn mới tới hết ván. Gỡ trước
        // rồi mới buông tay. Bình thường boss đã chết ở _killBoss, nhưng đường
        // thoát-rồi-vào-lại và _restart vẫn có thể tới đây khi boss còn sống.
        if (this._boss) { this._boss.remove(); this._boss = null; }
        // Xác nổ / tia lửa cũng vậy: hiệu ứng dở dang của màn trước không có lý
        // do gì lấn sang màn sau.
        if (this._fxNode) this._fxNode.removeAllChildren();
        if (this._trailNode) this._trailNode.removeAllChildren();

        // Mỗi màn chạy nhiều WAVE trước boss (xem gwWaveCount). Đợt 1 mở màn bằng
        // banner 'STAGE n', các đợt sau banner 'WAVE k'.
        this._wave = 0;
        this._wavesInStage = gwWaveCount(stage);
        // Cờ thử: nhảy thẳng vào một đợt giữa màn. Đợt boss khủng nằm ở đợt 6/7,
        // muốn nhìn nó phải bắn qua năm đợt trước - mỗi lần xem lại mất vài phút
        // và rất dễ trôi mất khoảnh khắc nó ra. Trừ 1 vì _spawnWave tự ++.
        if (typeof GW_CHEAT !== 'undefined' && GW_CHEAT.on && GW_CHEAT.startWave) {
            this._wave = Math.max(0, Math.min(this._wavesInStage, GW_CHEAT.startWave) - 1);
        }
        this._spawnWave();
    },

    /**
     * Mở đợt kế tiếp theo KỊCH BẢN của màn (gwStageScript).
     *
     * Mỗi đợt có thể là một thể loại khác nhau, nên chỗ này chỉ đọc kiểu rồi
     * giao cho đúng hàm dựng. Ba nhóm khác nhau ở CÁCH KẾT THÚC:
     *
     *   form         dọn hết lưới thì xong  -> _state 'formIn' rồi 'playing'
     *   rush/swarm   thả hết đoàn rồi trôi hết -> _state 'squad'
     *   laser/mini   dọn sạch mới xong      -> _state 'special'
     *   meteor/bonus hết giờ                -> _state 'hazard'
     *
     * Cả ba cùng gọi về _endWave khi xong, nên phần nghỉ giữa đợt và phần gọi
     * boss chỉ có một đường duy nhất.
     *
     * Mở đợt là HAI nhịp, không phải một (#181, yêu cầu anh 2026-08-31):
     *
     *   nhịp 1  _spawnWave  chốt số đợt + thể loại, DỌN SẠCH mặt màn, hô "WAVE n"
     *   nhịp 2  _deployWave sau GW_WAVE_INTRO_TIME giây, địch mới mới bay vào
     *
     * Tách ra vì trước đây banner và đội hình ra cùng một khung hình: chữ báo
     * đợt bị chính đội hình nó báo che mất, và mặt màn vẫn còn đạn với mảnh vụn
     * của đợt trước lẫn vào. Giờ người chơi nhìn thấy đủ ba việc, tách bạch:
     * màn sạch trơn -> chữ báo -> địch xuất hiện.
     */
    _spawnWave: function () {
        var stage = this._stage;
        this._wave++;
        this._waveKind = gwWaveType(stage, this._wave);

        // Đồng hồ sức ép chạy lại từ đầu mỗi đợt: mỗi đợt là một hạn chót riêng,
        // không phải một cái đồng hồ cộng dồn suốt màn.
        this._waveT = 0;
        this._pressTier = 0;

        // DỌN mặt màn trước khi hô đợt mới: đạn địch còn bay, đạn mình còn bay,
        // thiên thạch với hộp còn sót của đợt trước — sạch hết. Giữ lại món đang
        // rơi (keepDrops) vì cả nhịp nghỉ vừa rồi là để người chơi bay tới nhặt,
        // vứt nó đi ngay trước mũi họ thì vô lý.
        this._clearField(true);
        if (this._fxNode) this._fxNode.removeAllChildren();

        // Đợt boss tự lo phần báo hiệu của nó (nháy đỏ + chữ WARNING rồi mới thả
        // boss ra), nên KHÔNG chạy banner đợt thường: hai thứ chồng lên nhau thì
        // chữ "WAVE 7/7" đè lên chữ WARNING, mà cái cần đọc là cái sau. Cũng
        // không chờ nhịp báo — chuỗi WARNING của boss dài hơn nhiều rồi.
        if (gwIsBossWave(this._waveKind)) {
            this._beginBoss(this._waveKind === GW_WAVE_GIANT);
            return;
        }

        this._showWaveBanner();
        GalaxyWingSoundEngine.playStageStart();
        this._state = 'waveIntro';
        this._introLeft = GW_WAVE_INTRO_TIME;
    },

    /** Hết nhịp báo đợt thì địch mới vào sân. */
    _tickWaveIntro: function (dt) {
        if (this._state !== 'waveIntro') return;
        this._introLeft -= dt;
        if (this._introLeft > 0) return;
        this._deployWave();
    },

    /**
     * Thả địch của đợt hiện tại. Mỗi nhánh tự đặt _state của nó ('formIn',
     * 'squad', 'special', 'hazard'), nên sau hàm này chắc chắn không còn ai ở
     * 'waveIntro' — nếu có thì đó là một thể loại đợt quên đặt trạng thái, và
     * vòng chơi sẽ đứng im chờ mãi.
     */
    _deployWave: function () {
        var stage = this._stage;
        switch (this._waveKind) {
            case GW_WAVE_RUSH:
            case GW_WAVE_SWARM:  this._spawnSquadWave(gwSquadPlan(stage, this._waveKind)); break;
            case GW_WAVE_LASER:  this._startLaserWave();                    break;
            case GW_WAVE_MINI:   this._startMiniWave();                     break;
            case GW_WAVE_METEOR: this._startMeteorWave();                   break;
            case GW_WAVE_BONUS:  this._startCrateWave(false);               break;
            case GW_WAVE_MEGA:   this._startCrateWave(true);                break;
            default:             this._spawnFormationWave();                break;
        }
    },

    /**
     * Nhãn đầu đợt.
     *
     * Bản gốc ghi "WAVE 2/7" — có MẪU SỐ. Chỉ ghi "WAVE 2" thì người chơi không
     * biết còn phải cày mấy đợt nữa mới tới boss, nên mỗi đợt mới hiện ra đều
     * đọc thành "lại nữa à"; có mẫu số thì nó đọc thành "sắp xong rồi".
     *
     * Dòng phụ nói ĐỢT NÀY LÀ THỂ LOẠI GÌ. Cần thiết vì mấy đợt lạ đổi luật
     * chơi: đợt thiên thạch bắn không thủng, đợt thưởng thì không có gì hại
     * mình. Biết trước một nhịp là khác hẳn với vừa chết vừa đoán.
     */
    _showWaveBanner: function () {
        // gwCycle chứ không phải Math.min(stage, 8): kẹp thì từ màn 9 tới màn 200
        // mọi banner đều đúng một tông đỏ, còn quay vòng thì cứ 8 màn đi hết một
        // chặng màu. Cùng lý do với GalaxyWingBackground.setStage.
        var accent = GW_THEMES[gwCycle(this._stage)].accent;
        var sub = this._waveSub(), rgb = accent;
        if (this._waveKind === GW_WAVE_METEOR) rgb = [255, 150, 60];
        else if (this._waveKind === GW_WAVE_RUSH) rgb = [255, 110, 90];
        else if (this._waveKind === GW_WAVE_SWARM) rgb = [180, 255, 130];
        else if (this._waveKind === GW_WAVE_LASER) rgb = [255, 90, 200];
        else if (this._waveKind === GW_WAVE_MINI) rgb = [255, 170, 80];

        // Đợt đầu màn là lúc báo MÀN: tấm vàng riêng (gh_stage) chứ không phải băng
        // thép của từng đợt. Chủ dự án: "nhãn stage nên khác nhãn wave" — cùng một
        // tấm băng thì "STAGE 12" với "WAVE 3/7" đọc ra như cùng một loại tin.
        if (this._wave === 1) {
            this._showStageBanner(this._stage, 'WAVE 1/' + this._wavesInStage,
                                  this._waveKind === GW_WAVE_FORM ? null : sub);
            return;
        }
        // Hai đợt hộp quà KHÔNG dùng khuôn "WAVE n/7".
        //
        // Chúng là chỗ nghỉ duy nhất trong màn: không có gì bắn mình, chỉ có đồ
        // ăn. Mà "WAVE 5/7 - BONUS CRATES" thì dòng to nhất trên màn hình vẫn
        // là chữ WAVE, đọc lướt ra "lại một đợt đánh nhau nữa"; cái khác biệt
        // duy nhất bị đẩy xuống dòng chữ nhỏ. Đảo lại: dòng to nói THỂ LOẠI,
        // dòng nhỏ nói phải làm gì. Số đợt bỏ đi được vì HUD vẫn ghi.
        //
        // Gọi là WAVE chứ không phải STAGE: nó là MỘT ĐỢT trong màn. Bản trước ghi
        // "BONUS STAGE" lẫn với nhãn màn thật.
        if (this._waveKind === GW_WAVE_BONUS) {
            this._showBanner('BONUS WAVE', [255, 215, 90], sub);
            return;
        }
        if (this._waveKind === GW_WAVE_MEGA) {
            // Đợt này chỉ tới sau khi vừa hạ một con boss khổng lồ, nên nhãn phải
            // đọc ra là PHẦN THƯỞNG chứ không phải "lại một đợt hộp nữa".
            this._showBanner('JACKPOT WAVE', [255, 235, 130], sub);
            return;
        }
        this._showBanner('WAVE ' + this._wave + '/' + this._wavesInStage, rgb, sub);
    },

    /**
     * Dòng phụ của băng báo đợt. MỌI đợt đều có: bản trước chỉ đợt đặc biệt
     * (METEOR/RUSH/SWARM/LASER/MINI) mới có dòng phụ còn đợt đội hình thì không,
     * nên chủ dự án thấy "1 số wave có text bên dưới, 1 số lại ko có". Đợt đội
     * hình giờ ghi tên KIỂU XẾP của chính đợt đó (gwWaveShape) — đúng thứ người
     * chơi sắp thấy bay vào.
     */
    _waveSub: function () {
        var k = this._waveKind;
        if (k === GW_WAVE_METEOR) return 'METEOR SHOWER - DODGE!';
        if (k === GW_WAVE_RUSH)   return 'SQUADRONS CHARGE IN';
        if (k === GW_WAVE_SWARM)  return 'SWARM FORMATION';
        // Dòng phụ nói THẲNG cách sống sót, không chỉ gọi tên đợt: tia laze là luật
        // chơi mới toanh (bắn không thủng, chỉ có né), mà học nó bằng cách chết một
        // mạng thì đắt quá.
        if (k === GW_WAVE_LASER)  return 'BEAM TURRETS - DODGE THE LINES';
        if (k === GW_WAVE_MINI)   return 'MINI-BOSS SQUAD';
        if (k === GW_WAVE_BONUS)  return 'SHOOT THE CRATES';
        if (k === GW_WAVE_MEGA)   return 'GRAB IT ALL!';
        var shape = gwWaveShape(this._stage, gwFormIndex(this._stage, this._wave));
        return GW_SHAPE_NAMES[shape] || 'ENEMY FORMATION';
    },

    /** Đợt đội hình: lưới địch bay vào chỗ rồi đứng đó. Nghề cũ của game. */
    _spawnFormationWave: function () {
        var stage = this._stage;
        // Truyền CHỈ SỐ ĐỢT ĐỘI HÌNH chứ không phải số đợt tuyệt đối — xem chú
        // thích ở gwBuildFormationWave.
        var fi = gwFormIndex(stage, this._wave);
        var ft = gwFormTotal(stage);
        var slots = gwBuildFormationWave(stage, fi, ft);
        var layout = gwStageLayout(stage);
        var cols = layout.cols;
        var hpMul = gwStageHpMul(stage);
        var aggro = gwStageAggro(stage);   // giảm hoả lực địch màn đầu cho dễ
        var kinds = ['leftLoop', 'rightLoop', 'topLeft', 'topRight', 'bottomSplit'];

        for (var i = 0; i < slots.length; i++) {
            var s = slots[i];
            var def = GW_ENEMY_DEFS[s.type];
            var slot = gwSlotPos(s.row, s.col, cols, this._W, this._H - this._st);
            var role = GWAssets.enemyRole(s.type, stage);
            var sp = GWAssets.make(role);
            var sz = GWAssets.sizeOf(sp);
            this.addChild(sp, 7);

            // Cửa bay vào chọn theo HÀNG NGUYÊN (s.entry): từ khi đội hình bẻ
            // được hình thì s.row là số lẻ, dùng thẳng làm chỉ số mảng là ra
            // undefined và cả lưới rơi về một cửa duy nhất.
            var band = (s.entry === undefined) ? Math.round(s.row) : s.entry;
            var path = gwEntryPath(kinds[Math.max(0, band) % kinds.length], slot, i, this._W, this._H);
            var e = {
                type: s.type,
                role: role,
                sp: sp,
                slot: slot,
                // Ô LƯỚI (chưa quy ra pixel) đi kèm để gwFormOffset lệch pha được
                // theo hàng và theo cột. Không giữ lại thì mọi con lệch pha giống
                // hệt nhau, và 'uốn lượn' với 'vặn xoắn' rơi về đúng 'dập dềnh'.
                cell: { row: s.row, col: s.col },
                cols: cols,
                x: path[0].x, y: path[0].y,
                hp: Math.round(def.hp * hpMul),
                r: def.r,
                w: sz.w * 0.8, h: sz.h * 0.8,
                score: def.score,
                shootChance: def.shootChance * aggro,
                diveWeight: def.diveWeight,
                state: 'entry',
                path: path,
                t: 0,
                dur: GW_ENTRY_TIME,
                // Vào sân so le nhau, không thì cả lưới ập vào cùng một lúc.
                delay: i * 0.045,
                flash: 0
            };
            sp.setPosition(e.x, e.y);
            this._enemies.push(e);
        }

        this._diveCd = gwDiveInterval(stage) * 2;
        // Kiểu ĐỘNG của lưới đợt này (dập dềnh / uốn lượn / vặn xoắn / xoay
        // vòng / thở). Chốt một lần ở đây chứ không tính lại mỗi khung hình.
        this._formMotion = gwFormMotion(stage, this._wave);
        this._state = 'formIn';
    },

    /**
     * Đợt LAO THẲNG (rush) và đợt BẦY (swarm) — nay đi theo ĐOÀN.
     *
     * Trước đây hai đợt này nhỏ giọt TỪNG CON một, mỗi con một làn ngẫu nhiên
     * và một quỹ đạo riêng. Đúng thứ chủ dự án chê: "địch bay mang tính cá nhân
     * và lộn xộn". Vấn đề không nằm ở số lượng mà ở chỗ mắt không GOM được —
     * mười con mười hướng thì não phải theo dõi mười vật thể; mười con chia hai
     * đoàn thì chỉ còn hai vật thể để theo, mà lại đông hơn về cảm giác.
     *
     * Nên giờ đơn vị sinh ra không phải con địch nữa mà là ĐOÀN: mỗi đoàn N con
     * giữ đội hình tương đối, đi CHUNG một quỹ đạo (xem gwSquadPos), lệch nhau
     * bằng pha (kiểu 'chain' — nối đuôi) hoặc bằng ô cố định (kiểu 'rigid' —
     * khối cứng). Vẫn nhỏ giọt từng đoàn chứ không đổ hết: đổ hết thì màn hình
     * đặc kín không còn khe né, và cái đáng sợ ở đây là ĐỢT SÓNG nối nhau.
     */
    _spawnSquadWave: function (plan) {
        this._sqPlan = plan;
        this._sqLeft = plan.squads;
        this._sqCd   = 0;
        this._sqIdx  = 0;
        this._state  = 'squad';
    },

    /**
     * Thả MỘT đoàn (hoặc một CẶP đoàn với quỹ đạo chéo đan nhau).
     *
     * 'crossChain' phải ra thành cặp gương nhau mới thành hình chữ X như ảnh
     * IMG_0181 — một mình nó chỉ là một hàng chéo trôi qua, không có gì để đan.
     */
    _spawnSquad: function () {
        var path = gwSquadPath(this._stage, this._wave, this._sqIdx);
        if (path === 'crossChain' && this._sqLeft >= 2) {
            this._buildSquad(path, this._sqIdx,      1);
            this._buildSquad(path, this._sqIdx + 1, -1);
            this._sqIdx  += 2;
            this._sqLeft -= 2;
            return;
        }
        // Còn đúng một suất mà lại bốc phải quỹ đạo cặp: đổi sang hình sin cho
        // khỏi ra một vệt chéo cụt lủn không ăn nhập với gì.
        if (path === 'crossChain') path = 'sine';
        this._buildSquad(path, this._sqIdx, (this._sqIdx % 2 === 0) ? 1 : -1);
        this._sqIdx++;
        this._sqLeft--;
    },

    /** Dựng một đoàn: chốt tham số đường bay rồi đẻ đủ quân của đoàn đó. */
    _buildSquad: function (path, idx, dir) {
        var stage = this._stage;
        var plan  = this._sqPlan;
        var W = this._W, H = this._H;
        var info  = gwSquadPathInfo(path);
        var swarm = plan.swarm;

        // Bốc số TẤT ĐỊNH theo (màn, đợt, đoàn): cùng một màn thì đoàn thứ ba
        // luôn vào từ đúng chỗ đó, đúng quỹ đạo đó. Người chơi HỌC được màn —
        // đó là toàn bộ lý do dùng gwStageRand thay cho Math.random ở đây.
        var r1 = gwStageRand(stage, 500 + this._wave * 17 + idx * 3);
        var r2 = gwStageRand(stage, 501 + this._wave * 17 + idx * 3);
        var pad = 46;

        var lane;
        if (path === 'crossChain') {
            // Xuất phát sát mép mình đi TỚI, để đường chéo cắt qua cả bề ngang.
            lane = dir > 0 ? W * 0.14 : W * 0.86;
        } else if (path === 'gridMarch') {
            lane = W * (0.28 + 0.44 * r1);
        } else {
            lane = pad + r1 * (W - pad * 2);
        }

        var sq = {
            speed: plan.speed,
            amp:   plan.amp,
            dir:   dir,
            seed:  r2 * 6.283,
            lane:  lane,
            // Quãng "vào sân" của loopDown/diveBomb. Dài ngắn khác nhau chút để
            // hai đoàn liền nhau không bổ nhào đúng cùng một nhịp.
            dur:   1.9 + r1 * 0.9,
            lead:  plan.lead
        };

        var n = plan.size;
        for (var i = 0; i < n; i++) {
            // Bầy thì dùng sprite lính con của boss (nhỏ, đông); lao thẳng thì
            // dùng lính thường của màn — phải đủ nặng để thấy đáng né. Con CHỐT
            // ĐOÀN nặng hơn một bậc: đoàn có đầu có đuôi thì mắt đọc ra là một
            // đơn vị, chứ không phải mấy con giống hệt nhau xếp cạnh nhau.
            // #363 — đoàn LẺ bay bằng côn trùng (raider), đoàn CHẴN bằng phi
            // thuyền (grunt). Theo idx nên tất định: cùng một màn thì đoàn thứ
            // ba luôn là cùng một loài, người chơi vẫn học được màn.
            //
            // Đổi ở đây chứ không chỉ ở lưới đứng vì đoàn bay là thứ người chơi
            // nhìn LÂU nhất và gần nhất — nó băng ngang qua mặt màn — nên một
            // đoàn bọ lao xuống là chỗ khoe bộ đồ hoạ mới rõ hơn cả một hàng
            // trên cùng của lưới.
            var body = (idx % 2 === 1) ? 'raider' : 'grunt';
            var type = swarm ? 'grunt' : ((i === n - 1) ? 'guard' : body);
            var role = swarm ? GWAssets.minionRole(stage) : GWAssets.enemyRole(type, stage);
            var def  = GW_ENEMY_DEFS[type];
            var sp   = GWAssets.make(role);
            var sz   = GWAssets.sizeOf(sp);
            this.addChild(sp, 7);

            var off = (info.mode === 'rigid')
                    ? gwSquadSlot(info.shape, i, n)
                    : { ox: 0, oy: 0 };

            var e = {
                type: type,
                role: role,
                sp: sp,
                state: 'squad',
                sqPath: path,
                sq: sq,
                mode: info.mode,
                ox: off.ox, oy: off.oy,
                mi: i,
                st: 0,
                // Chốt chặn an toàn thôi: đoàn nào cũng phải tự ra khỏi màn trước
                // mốc này. Nhân theo H/1000 vì màn cao hơn thì đường bay dài hơn.
                life: info.life * (H / 1000) + 2,
                x: lane + off.ox, y: H + 90 + off.oy,
                // Máu thấp hơn hẳn con đứng đội hình: nó chỉ ở trong tầm bắn vài
                // giây rồi trôi mất, để nguyên máu thì cả đợt không giết nổi con
                // nào.
                hp: Math.round(def.hp * gwStageHpMul(stage) * (swarm ? 0.45 : 0.7)),
                r: def.r,
                w: sz.w * 0.8, h: sz.h * 0.8,
                score: Math.round(def.score * 0.6),
                // Con đang bay theo đoàn mà nhả đạn dày như con đứng yên thì cả
                // đoàn thành một bức tường đạn — mất luôn cái đẹp của đội hình.
                // Giữ một phần để nó vẫn phải bị coi trọng.
                shootChance: def.shootChance * gwStageAggro(stage) * (swarm ? 0.2 : 0.45),
                diveWeight: 0,
                flash: 0
            };
            sp.setPosition(e.x, e.y);
            sp.setRotation(GWAssets.baseRotation(role));
            this._enemies.push(e);
        }
    },

    // ── đợt LAZE ────────────────────────────────────────────────────

    /**
     * Đợt ụ laze: mấy khẩu đứng lì, quét tia NGANG, DỌC và CHỮ THẬP (4 tia một
     * lúc, #262) cắt màn thành ô.
     *
     * Ba nhịp cố định (nạp → bắn → nghỉ, xem GW_LASER) và nhịp NẠP phải nhìn
     * thấy được: tia hiện ra mảnh như sợi chỉ và nháy, đúng chỗ giây sau nó sẽ
     * dày lên. Không có nhịp đó thì tia laze là một cú chết không báo trước —
     * người chơi không học được gì, chỉ thấy game ăn gian. Có nó thì cả đợt
     * biến thành bài đọc hình: nhìn sợi chỉ, đoán ô an toàn, chui qua.
     *
     * Mỗi khẩu lệch pha sẵn (slot.phase) nên không bao giờ cả màn cùng nổ tia
     * một lúc — luôn còn đường thoát.
     */
    _startLaserWave: function () {
        var slots = gwLaserSlots(this._stage, this._wave, this._W, this._H - this._st);
        for (var i = 0; i < slots.length; i++) this._spawnTurret(slots[i], i);
        this._state = 'special';
    },

    _spawnTurret: function (slot, idx) {
        var stage = this._stage;
        var role  = GWAssets.enemyRole('elite', stage);
        var def   = GW_ENEMY_DEFS.elite;
        var sp    = GWAssets.make(role);
        var sz    = GWAssets.sizeOf(sp);
        this.addChild(sp, 7);

        // Tia dựng MỘT lần rồi tái dùng suốt đời khẩu súng: dựng/gỡ sprite mỗi
        // nhịp bắn là mỗi giây vài lần tạo node, và mỗi lần tạo/gỡ là một cơ hội
        // dính đúng cái lỗi gỡ node hai lần đã làm sập game hai đợt trước. Khẩu
        // chữ thập có bốn tia thì dựng đủ bốn NGAY ĐÂY, cũng không dựng lại.
        var rays  = (slot.rays && slot.rays.length) ? slot.rays.slice() : [90];
        var beams = [];
        var segW = 1, segH = 1;
        for (var k = 0; k < rays.length; k++) {
            var beam = GWAssets.make('laser_seg');
            beam.setScale(1);
            var bcs = beam.getContentSize();
            segW = bcs.width; segH = bcs.height;
            // Neo ở MÉP TRÁI, giữa chiều cao: tia mọc RA TỪ nòng súng theo đúng
            // hướng nó quay, nên chỉ cần đổi setRotation là đổi hướng tia.
            beam.setAnchorPoint(cc.p(0, 0.5));
            beam.setVisible(false);
            this.addChild(beam, 6);
            beams.push(beam);
        }

        var e = {
            type: 'elite',
            role: role,
            sp: sp,
            state: 'turret',
            dir: slot.dir,
            rays: rays,
            // Xoay chậm ở nhịp NGHỈ, chỉ khẩu chữ thập. Xem GW_LASER.crossSpin.
            spin: (slot.dir === 'x') ? GW_LASER.crossSpin : 0,
            // Khẩu ngang mọc ở nửa trái thì bắn sang phải, và ngược lại — tia
            // luôn quét VÀO trong màn chứ không ra ngoài.
            way: (slot.dir === 'h') ? (slot.x < this._W * 0.5 ? 1 : -1) : 0,
            tx: slot.x, ty: slot.y,
            x: slot.x,
            // Vào sân so le theo chỉ số để mấy khẩu không chồng lên nhau lúc trôi
            // xuống, cùng lý do với 'delay' của đợt đội hình.
            y: this._H + 70 + idx * 34,
            entering: true,
            lt: slot.phase || 0,
            drift: (slot.phase || 0),
            seed: idx * 1.7,
            beams: beams, segW: segW, segH: segH, beamOn: 0,
            // Khẩu chữ thập bốn tay nên dai hơn nữa: hạ nó quá nhanh thì cái
            // hình chữ thập chưa kịp nổ lấy một loạt, coi như không có đợt.
            // Dày máu hơn elite thường vì nó đứng yên và không bao giờ trôi mất:
            // mỏng quá thì cả đợt kết thúc trước khi tia kịp bắn loạt thứ hai.
            hp: Math.round(def.hp * gwStageHpMul(stage) * (slot.dir === 'x' ? 2.4 : 1.6)),
            r: def.r,
            w: sz.w * 0.8, h: sz.h * 0.8,
            score: def.score * 3,
            shootChance: 0,
            diveWeight: 0,
            flash: 0
        };
        sp.setPosition(e.x, e.y);
        sp.setRotation(GWAssets.baseRotation(role));
        this._enemies.push(e);
    },

    _updateTurret: function (e, dt) {
        if (e.entering) {
            e.y -= 300 * dt;
            if (e.y <= e.ty) { e.y = e.ty; e.entering = false; }
            e.sp.setPosition(e.x, e.y);
            return;
        }

        var cyc = GW_LASER.charge + GW_LASER.fire + GW_LASER.rest;
        e.lt += dt;
        var ph = e.lt % cyc;
        var charging = (ph < GW_LASER.charge);
        var firing   = (!charging && ph < GW_LASER.charge + GW_LASER.fire);

        // Khẩu súng TRÔI để tia quét qua chỗ khác mỗi loạt — đứng chết một chỗ
        // thì đợt này học thuộc sau đúng một lần. Nhưng ĐỨNG YÊN trong lúc đang
        // bắn: tia dày mà còn quét ngang thì không né bằng phản xạ được nữa, chỉ
        // còn ăn may.
        if (!firing) {
            e.drift += dt;
            if (e.dir === 'x') {
                // Khẩu chữ thập trôi nhẹ theo cả hai trục — nó đứng giữa sân nên
                // trôi một trục thôi là vẫn nằm đúng một đường suốt đợt.
                e.x = e.tx + Math.sin(e.drift * 0.55 + e.seed) * 46;
                e.y = e.ty + Math.cos(e.drift * 0.43 + e.seed) * 40;
                // 66/40 chứ không 60/34 (#515): khẩu súng dùng sprite hạng elite,
                // vừa nở từ 59.5 lên 71.4 đơn vị nên nửa thân là 35.7. Giữ số cũ
                // là khẩu ngoài cùng thò hẳn 1.7 đơn vị ra ngoài mép màn.
                e.x = Math.max(66, Math.min(this._W - 66, e.x));
                e.y = Math.max(140, Math.min(this._H - this._st - GW_FORM_TOP, e.y));
            } else if (e.dir === 'v') {
                e.x = e.tx + Math.sin(e.drift * 0.8 + e.seed) * 62;
                e.x = Math.max(40, Math.min(this._W - 40, e.x));
            } else {
                e.y = e.ty + Math.sin(e.drift * 0.7 + e.seed) * 54;
                e.y = Math.max(90, Math.min(this._H - this._st - GW_FORM_TOP, e.y));
            }
            e.sp.setPosition(e.x, e.y);
        }

        // XOAY chỉ ở nhịp nghỉ (không nạp, không bắn). Xoay lúc đang nạp thì
        // vạch ngắm nói dối — người chơi đọc sợi chỉ ở một góc, tia dày lại nổ
        // ra ở góc khác, và cả giao kèo "nhìn rồi né" của đợt này đổ.
        if (e.spin && !charging && !firing) {
            for (var k = 0; k < e.rays.length; k++) {
                e.rays[k] = (e.rays[k] + e.spin * dt) % 360;
            }
            e.sp.setRotation(GWAssets.baseRotation(e.role) + e.rays[0]);
        }

        e.beamOn = firing ? 2 : (charging ? 1 : 0);
        this._layoutBeam(e, charging, firing);
    },

    /**
     * Độ dài tia đi từ (x, y) theo góc `rot` (độ, quy ước cocos) tới mép màn.
     *
     * Cocos quay THUẬN chiều kim đồng hồ còn lượng giác quay ngược, nên vector
     * hướng là (cos rot, −sin rot) chứ không phải (cos, sin). Tính theo mép màn
     * thay vì gõ sẵn W/H cho từng hướng: tia chéo của khẩu chữ thập lúc chạm
     * mép trái lúc chạm mép dưới, tuỳ nó đang xoay tới đâu.
     */
    _rayHit: function (x, y, rot) {
        var a = rot * Math.PI / 180;
        var ux = Math.cos(a), uy = -Math.sin(a);
        var len = 1e9;
        if (ux > 1e-4)       len = Math.min(len, (this._W - x) / ux);
        else if (ux < -1e-4) len = Math.min(len, (0 - x) / ux);
        if (uy > 1e-4)       len = Math.min(len, (this._H - y) / uy);
        else if (uy < -1e-4) len = Math.min(len, (0 - y) / uy);
        return { ux: ux, uy: uy, len: Math.max(1, Math.min(len, 4000)) };
    },

    /**
     * Gỡ hết tia của một khẩu và buông con trỏ.
     *
     * Gọi được nhiều lần trên cùng một khẩu mà không sao: sau lần đầu `beams`
     * đã là null. Đây là điều kiện bắt buộc, vì _killEnemy và _clearField đều
     * có đường chạy chồng lên nhau, và gỡ node hai lần chính là cái đã làm sập
     * game ở #172/#173.
     */
    _dropBeams: function (e) {
        if (!e || !e.beams) return;
        for (var k = 0; k < e.beams.length; k++) {
            if (e.beams[k]) e.beams[k].removeFromParent();
            e.beams[k] = null;
        }
        e.beams = null;
    },

    /** Đặt lại tia (một hoặc bốn) của một khẩu cho khớp vị trí + nhịp hiện tại. */
    _layoutBeam: function (e, charging, firing) {
        var beams = e.beams;
        if (!beams) return;
        var thick = (e.dir === 'x') ? GW_LASER.crossThick : GW_LASER.thick;
        for (var k = 0; k < beams.length; k++) {
            var b = beams[k];
            if (!b) continue;
            if (!charging && !firing) { b.setVisible(false); continue; }

            var rot = e.rays[k];
            var ray = this._rayHit(e.x, e.y, rot);
            b.setPosition(e.x, e.y);
            b.setRotation(rot);
            b.setScaleX(ray.len / Math.max(1, e.segW));
            b.setScaleY(firing ? thick : GW_LASER.thin);
            b.setVisible(true);
            if (charging) {
                // Nháy bằng cách bật/tắt độ mờ theo khung hình chứ không bằng action:
                // action chạy song song với vòng update, tắt đúng lúc khẩu súng chết
                // là để lại một node đang diễn dở.
                b.setColor(cc.color(255, 110, 235));
                b.setOpacity(Math.floor(this._tick / 3) % 2 === 0 ? 200 : 70);
            } else {
                b.setColor(cc.color(255, 255, 255));
                b.setOpacity(255);
            }
        }
    },

    // ── đợt MINI-BOSS ───────────────────────────────────────────────

    /**
     * Đợt "máy bay con + boss con". Số boss con TĂNG DẦN theo màn
     * (gwMiniCount: màn 1-8 một con, mỗi 8 màn thêm một, trần 6).
     *
     * Kèm hai đoàn máy bay thường bay xuyên qua: mini-boss đứng yên bắn, nên
     * nếu chỉ có chúng thì cả đợt là một bài bắn bia tĩnh. Hai đoàn bay ngang
     * buộc người chơi phải vừa gặm máu boss con vừa né đội hình đi qua — đúng
     * cái "kết hợp" trong yêu cầu.
     */
    _startMiniWave: function () {
        var n = gwMiniCount(this._stage);
        for (var i = 0; i < n; i++) this._spawnMini(i, n);

        this._sqPlan = gwSquadPlan(this._stage, GW_WAVE_RUSH);
        this._buildSquad('sine', 0, 1);
        this._buildSquad('gridMarch', 1, -1);

        // Thanh máu của mini-boss vẽ chung MỘT DrawNode xoá-vẽ lại mỗi khung.
        // Mỗi con một node riêng thì mỗi lần con nào chết lại phải gỡ đúng node
        // của nó — thêm một đường gỡ node có thể chạy hai lần, đúng loại lỗi đã
        // làm sập game. Một node dùng chung thì con chết chỉ đơn giản là không
        // còn được vẽ nữa.
        if (!this._miniDn) {
            this._miniDn = new cc.DrawNode();
            this.addChild(this._miniDn, 19);
        }
        this._state = 'special';
    },

    _spawnMini: function (i, n) {
        var stage = this._stage;
        // Mượn đúng con boss của màn, thu nhỏ lại: người chơi nhận ra ngay "cái
        // này lát nữa sẽ ra bản to". Dùng gwBossOf nên màn mốc 20/40/... tự ra
        // bản thu nhỏ của boss khổng lồ, khỏi phải có bảng riêng.
        var def = gwBossOf(stage);
        var sp  = GWAssets.make(def.role, { tw: Math.round(def.w * GW_MINI.wMul) });
        var sz  = GWAssets.sizeOf(sp);
        this.addChild(sp, 7);

        var W = this._W, H = this._H;
        var u  = (n > 1) ? (i / (n - 1) - 0.5) : 0;
        var e = {
            type: 'flag',
            role: def.role,
            sp: sp,
            state: 'mini',
            mini: true,
            miniName: def.name,
            tx: W * 0.5 + u * (W * 0.62),
            ty: H - this._st - GW_FORM_TOP - 24 - (i % 2) * 54,
            x:  W * 0.5 + u * (W * 0.62),
            y:  H + 80 + i * 40,
            entering: true,
            seed: i * 1.3,
            st: 0,
            fireCd: GW_MINI.fireGap * (0.4 + i * 0.3),
            hp: Math.round(def.hp * GW_MINI.hpMul),
            maxHp: Math.round(def.hp * GW_MINI.hpMul),
            r: Math.round(sz.w * 0.4),
            w: sz.w * 0.82, h: sz.h * 0.82,
            score: GW_ENEMY_DEFS.flag.score * GW_MINI.scoreMul,
            shootChance: 0,
            diveWeight: 0,
            flash: 0
        };
        sp.setPosition(e.x, e.y);
        this._enemies.push(e);
    },

    _updateMini: function (e, dt) {
        if (e.entering) {
            e.y -= 210 * dt;
            if (e.y <= e.ty) { e.y = e.ty; e.entering = false; }
            e.sp.setPosition(e.x, e.y);
            return;
        }
        e.st += dt;
        // Lượn quanh ô của mình chứ không đuổi theo người chơi: mấy con này đã
        // dày máu, cho chúng bám đuôi nữa thì đợt nào cũng kết bằng cú đâm.
        e.x = e.tx + Math.sin(e.st * 0.9 + e.seed) * (this._W * 0.11);
        e.y = e.ty + Math.sin(e.st * 1.4 + e.seed) * 16;
        e.sp.setPosition(e.x, e.y);

        e.fireCd -= dt;
        if (e.fireCd > 0) return;
        e.fireCd = GW_MINI.fireGap;
        if (this._eBullets.length >= gwEBulletCap(this._stage)) return;

        // Bắn ba tia rẽ quạt hẹp, cách nhau gần hai giây. Ít mà ĐỌC ĐƯỢC: một
        // hình quạt cố định thì né bằng cách bước sang bên, còn rải rác từng
        // viên mỗi con một nhịp thì thành mưa đạn không hình thù.
        var a0 = Math.atan2(this._py - e.y, this._px - e.x);
        var kind = GWAssets.enemyBulletRoleFor(this._stage, e.role);
        for (var k = -1; k <= 1; k++) {
            var a = a0 + k * 0.24;
            this.spawnEnemyBullet(e.x, e.y - e.h * 0.3,
                                  Math.cos(a) * GW_EBULLET_SPEED,
                                  Math.sin(a) * GW_EBULLET_SPEED, kind);
        }
        GWAssets.playAttack(e.sp, e.role);
        GalaxyWingSoundEngine.playEnemyShoot();
    },

    /**
     * Thanh máu nhỏ ngay trên đầu từng mini-boss.
     *
     * Cần thiết vì chúng dày máu gấp mấy chục lần lính thường: không có thanh
     * máu thì bắn mười giây vẫn thấy y nguyên, người chơi tưởng bắn không thủng
     * rồi bỏ đi né — đợt đứng im vĩnh viễn. Vẽ lại từ đầu mỗi khung nên con nào
     * chết là biến mất theo, không phải dọn gì.
     */
    _drawMiniBars: function () {
        if (!this._miniDn) return;
        this._miniDn.clear();
        var any = false;
        for (var i = 0; i < this._enemies.length; i++) {
            var e = this._enemies[i];
            if (!e.mini || e.entering) continue;
            any = true;
            var w = GW_MINI.barW, h = GW_MINI.barH;
            var x = e.x - w * 0.5;
            var y = e.y + e.h * 0.5 + GW_MINI.barLift;
            var k = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
            this._miniDn.drawRect(cc.p(x - 1, y - 1), cc.p(x + w + 1, y + h + 1),
                                  cc.color(0, 0, 0, 170), 0, cc.color(0, 0, 0, 0));
            if (k > 0) {
                this._miniDn.drawRect(cc.p(x, y), cc.p(x + w * k, y + h),
                                      // Xanh -> đỏ theo máu còn lại: đọc được màu
                                      // bằng thị giác ngoại vi, khỏi phải nhìn kỹ
                                      // xem thanh còn dài bao nhiêu.
                                      cc.color(Math.round(255 * (1 - k)),
                                               Math.round(90 + 165 * k), 90, 235),
                                      0, cc.color(0, 0, 0, 0));
            }
        }
        this._miniDn.setVisible(any);
    },

    /**
     * Đợt THIÊN THẠCH: cả đợt không có địch, chỉ đá rơi.
     *
     * Đá KHÔNG bắn vỡ được (xem GW_METEOR). Bắn vỡ được thì người chơi có súng
     * SSS chỉ việc đứng yên xả đạn và cả đợt biến thành bắn bia; để nguyên thì
     * nó hỏi đúng một câu mà bảy đợt kia không hỏi: né có giỏi không.
     */
    _startMeteorWave: function () {
        this._hazardLeft = GW_METEOR.time;
        this._hazardCd   = 0.35;
        this._state = 'hazard';
    },

    /**
     * Đợt HỘP QUÀ: hộp rơi chậm, bắn vỡ ra mưa xu. Nhịp nghỉ trước boss.
     *
     * `mega` bật khi đây là đợt thưởng ĐẬM ngay sau một con boss khổng lồ — dài
     * hơn, dày hơn, mỗi hộp nổ ra gấp đôi xu (GW_CRATE_MEGA).
     *
     * this._crate chỉ dùng cho nhịp RÓT hộp (đợt nào đang chạy thì rót theo bộ số
     * đó). Còn tốc độ rơi, máu và số xu thì mỗi cái hộp tự mang bản sao của mình
     * (crateCfg): hộp sống lâu hơn cái đợt sinh ra nó — đợt tính giờ, còn hộp rơi
     * hết màn mới biến mất — nên nếu đọc chung một biến thì một hộp mega còn treo
     * trên màn lúc sang đợt sau sẽ đột ngột đổi tốc độ và nổ ra số xu của đợt mới.
     */
    _startCrateWave: function (mega) {
        this._crateMega  = !!mega;
        this._crate      = mega ? GW_CRATE_MEGA : GW_CRATE;
        this._hazardLeft = this._crate.time;
        this._hazardCd   = 0.3;
        this._state = 'hazard';
    },

    _spawnMeteor: function () {
        var sp = GWAssets.make('meteor');
        var sz = GWAssets.sizeOf(sp);
        var pad = 30;
        var x = pad + Math.random() * (this._W - pad * 2);
        sp.setPosition(x, this._H + 40);
        this.addChild(sp, 7);
        this._enemies.push({
            hazard: 'meteor',
            state: 'meteor',
            sp: sp, role: 'meteor', type: 'grunt',
            x: x, y: this._H + 40,
            vx: (Math.random() - 0.5) * 40,
            // Quay đều mỗi hòn một tốc độ và một chiều: cùng chiều cùng tốc thì
            // cả trận mưa nhìn ra một cái vòng lặp, hết vẻ đá vụn.
            spin: (Math.random() < 0.5 ? -1 : 1) * (30 + Math.random() * 55),
            w: sz.w * 0.72, h: sz.h * 0.72,
            hp: GW_METEOR.hp, maxHp: GW_METEOR.hp, wear: 0,
            trailCd: 0,
            score: 0, shootChance: 0, diveWeight: 0, flash: 0
        });
    },

    /**
     * Một nhúm lửa của đuôi thiên thạch.
     *
     * Vệt đuôi làm bằng cách RẢI từng nhúm rồi cho tắt dần, chứ không kéo một
     * tấm ảnh đuôi dài: hòn đá trôi ngang và dội mép (xem _updateMeteor) nên
     * đuôi phải cong theo đường đã đi, mà một tấm ảnh cứng thì luôn thẳng.
     *
     * Dùng lại 'flash' — tấm loé tròn có sẵn — chứ không thêm ảnh mới: mở game
     * lần đầu đã phải tải gần 700 file rồi.
     */
    _meteorTrail: function (e) {
        var sp = GWAssets.make('flash');
        sp.setPosition(e.x, e.y + e.h * 0.34);
        sp.setColor(cc.color(255, 170, 70));
        sp.setOpacity(165);
        sp.setScale(0.85);
        this._trailNode.addChild(sp, 1);
        sp.runAction(cc.sequence(
            cc.spawn(cc.fadeOut(0.34), cc.scaleTo(0.34, 0.25)),
            cc.removeSelf()
        ));
    },

    /**
     * Mảnh đá văng ra lúc hòn thiên thạch vỡ.
     *
     * Dùng sprite rời chứ không nhét vào mảng _enemies: mảnh vụn không va chạm
     * với ai, cho vào mảng đó là mỗi khung hình phải xét thêm mấy chục cặp vô ích.
     *
     * Ba nhánh trong cc.spawn để CÙNG một thời lượng t. Lệch nhau thì mảnh nào
     * xong sớm sẽ đứng chờ giữa màn cho nhánh dài nhất chạy nốt rồi mới biến mất.
     */
    _burstMeteor: function (e) {
        var roles = ['chip_a', 'chip_b', 'chip_c'];
        // 9 mảnh thay vì 5, và mỗi mảnh một cỡ. Hòn đá đã to lên (GW_ART.meteor)
        // nên 5 mảnh bằng nhau đọc ra như đá bốc hơi mất; cỡ lệch nhau mới ra
        // "một khối vỡ vụn". Vẫn cố ý dừng ở 9: đợt thiên thạch có thể có bốn
        // năm hòn vỡ cùng lúc, mỗi hòn vài chục sprite là màn thành cháo.
        var n = 9;
        for (var i = 0; i < n; i++) {
            var sp = GWAssets.make(roles[i % roles.length]);
            sp.setPosition(e.x, e.y);
            sp.setRotation(Math.random() * 360);
            sp.setScale(0.7 + Math.random() * 0.85);
            this._fxNode.addChild(sp, 8);

            // Toả đều quanh vòng tròn rồi lệch ngẫu nhiên, cộng thêm đà rơi của
            // chính hòn đá — mảnh vụn bay lên trên trông như nổ ngược.
            var a = (Math.PI * 2 * i) / n + Math.random() * 0.8;
            var d = 44 + Math.random() * 52;
            var t = 0.5;
            sp.runAction(cc.sequence(
                cc.spawn(
                    cc.moveBy(t, cc.p(Math.cos(a) * d,
                                      Math.sin(a) * d - GW_METEOR.speed * t * 0.5)),
                    cc.rotateBy(t, (Math.random() < 0.5 ? -1 : 1) * 220),
                    cc.fadeOut(t)
                ),
                cc.removeSelf()
            ));
        }
        // Hai lớp: loé trắng NỞ RỘNG rồi mới tới quả nổ. Một mình 'explode' cỡ
        // gốc trông bé hơn cả hòn đá vừa vỡ — đọc ra như đá tự biến mất.
        // Loé phải nở chứ không đứng yên: cú giãn 0.18 giây mới là thứ tạo cảm
        // giác sức ép, và nó vừa khít với fadeOut mà burst() gắn sẵn.
        var fl = GWAssets.burst('flash', this._fxNode, e.x, e.y, { scale: 1.2, z: 9 });
        if (fl) fl.runAction(cc.scaleTo(0.18, fl.getScale() * 2.1));
        GWAssets.burst('explode', this._fxNode, e.x, e.y, { scale: 1.5, z: 9 });
        GalaxyWingSoundEngine.playExplode();
    },

    _spawnCrate: function () {
        var cfg  = this._crate || GW_CRATE;
        var kind = gwRollCrate(this._crateMega);
        var sp = GWAssets.make(kind.role);
        var sz = GWAssets.sizeOf(sp);
        var pad = 44;
        var x = pad + Math.random() * (this._W - pad * 2);
        sp.setPosition(x, this._H + 40);
        this.addChild(sp, 7);
        this._enemies.push({
            hazard: 'crate',
            state: 'crate',
            sp: sp, role: kind.role, type: 'grunt',
            crateDrop: kind.drop,
            // Bộ số đi THEO CÁI HỘP, không theo đợt đang chạy: hộp sống lâu hơn
            // đợt sinh ra nó (đợt tính giờ, còn hộp rơi hết màn mới biến mất).
            crateCfg: cfg,
            x: x, y: this._H + 40,
            bob: Math.random() * 6.28,
            w: sz.w * 0.85, h: sz.h * 0.85,
            // Máu chốt theo khẩu súng ĐANG CẦM lúc hộp sinh ra, xem gwCrateHp.
            // Nhặt được nâng bậc giữa đợt thì mấy hộp sinh SAU đó mới dày lên —
            // đúng ý: hộp đang rơi không tự nhiên trâu thêm trước mắt người chơi.
            hp: gwCrateHp(cfg, GW_TIERS[this._tier],
                          (GW_CHEAT.on && GW_CHEAT.dmgMul) ? GW_CHEAT.dmgMul : 1),
            score: 0, shootChance: 0, diveWeight: 0, flash: 0
        });
    },

    // ── vòng lặp chính ──────────────────────────────────────────────

    /**
     * Vỏ bọc bắt lỗi cho vòng khung hình. KHÔNG có logic chơi ở đây.
     *
     * Một TypeError ném ra giữa update là chết cả game: JSB không bắt hộ, scheduler
     * mất luôn khung hình đó và mọi khung sau — nhìn ra đúng là "game đứng hình",
     * triệu chứng anh gặp ở màn 5, rồi màn 7. Đã tìm ra và vá được một đường (viên
     * đạn hạ boss bị gỡ hai lần) nhưng không có cơ sở nào để chắc đó là đường cuối:
     * lỗi chỉ hiện sau mười lăm phút chơi, mà chạy tự động 12 phút liền hai lần đi
     * hết tám màn vẫn không lôi được nó ra.
     *
     * Nên đổi cách: bọc lại. Lỗi trong một khung hình từ nay chỉ mất ĐÚNG khung
     * hình đó rồi game chạy tiếp — người chơi cùng lắm thấy khựng một cái. Đồng
     * thời in nguyên stack ra logcat và hiện một dòng đỏ ngay trên màn, để lần sau
     * ai gặp thì CHỤP được chỗ hỏng, thay vì chỉ biết nói "nó đứng".
     *
     * Đây là lưới an toàn, không phải cái cớ để thôi tìm lỗi.
     */
    update: function (dt) {
        try {
            this._updateFrame(dt);
        } catch (err) {
            this._onFrameError(err);
        }
    },

    _onFrameError: function (err) {
        this._errCount = (this._errCount || 0) + 1;
        // In MỘT LẦN thôi. Lỗi giữa update gần như luôn lặp lại ở mọi khung hình
        // sau; in hết thì 60 dòng một giây đẩy trôi mất chính cái stack đầu tiên —
        // cái duy nhất còn giữ được bối cảnh lúc vừa hỏng.
        if (this._errCount > 1) return;

        var msg = (err && err.message) ? err.message : String(err);
        var where = 'stage=' + this._stage + ' wave=' + this._wave +
                    ' state=' + this._state +
                    ' enemies=' + (this._enemies ? this._enemies.length : -1) +
                    ' pb=' + (this._pBullets ? this._pBullets.length : -1) +
                    ' eb=' + (this._eBullets ? this._eBullets.length : -1) +
                    ' boss=' + (this._boss ? 'yes' : 'no');
        cc.log('GW_FRAME_ERROR ' + where + ' :: ' + msg);
        if (err && err.stack) cc.log('GW_FRAME_ERROR stack :: ' + err.stack);

        var t = new ccui.Text('ERR ' + msg, GW_FONT, 11);
        t.setAnchorPoint(cc.p(0.5, 0));
        // Nhấc lên khỏi dải banner — chữ báo lỗi mà bị quảng cáo phủ thì mất
        // luôn cái duy nhất đọc được trên máy không root.
        t.setPosition(this._W * 0.5, 8 + (this._bannerBot || 0));
        t.setColor(cc.color(255, 90, 90));
        this.addChild(t, 400);
    },

    /**
     * Nhạc theo trạng thái ván: từ lúc hô WARNING tới khi boss nổ = nhạc boss, hết ván (thua / phá đảo) = tắt, còn
     * lại = nhạc trận. Lấy theo _state mỗi khung thay vì gọi rải ở từng chỗ đổi trạng thái: hồi sinh, chơi lại,
     * boss chết rồi còn đợt thưởng... đều tự về đúng bài. Engine chỉ được gọi khi bài đổi.
     */
    _syncMusic: function () {
        var s = this._state, t = 'battle';
        if (s === 'bossWarn' || s === 'bossIntro' || s === 'bossFight') t = 'boss';
        else if (s === 'gameOver' || s === 'victory') t = null;
        if (t !== this._musicNow) {
            this._musicNow = t;
            GalaxyWingSoundEngine.music(t);
        }
    },

    _updateFrame: function (dt) {
        if (this._state === 'loading') return;
        this._syncMusic();
        // Một khung hình lag dài (nạp ảnh, hệ thống chen ngang) làm dt vọt lên
        // và mọi vật thể nhảy cóc xuyên qua nhau. Chặn trần lại.
        if (dt > 0.05) dt = 0.05;

        this._tick++;
        this._bg.update(dt);

        if (this._bannerLeft > 0) {
            this._bannerLeft--;
            if (this._bannerLeft === 0 && this._banner) {
                // Buông tay TRƯỚC khi chạy action tắt: từ giây này nó tự lo phần đời
                // còn lại của mình. Nếu vẫn giữ tham chiếu thì banner kế tiếp gọi
                // removeFromParent lên một node đang trong action tan — đúng cái lỗi
                // "gỡ hai lần" đã làm sập game một lần rồi.
                var old = this._banner;
                this._banner = null;
                old.runAction(cc.sequence(cc.scaleTo(0.18, 0.05), cc.removeSelf()));
            }
        }

        // 'waitAd' đứng chung nhóm với gameOver: ván đang treo chờ câu trả lời của
        // CasualAds, máy bay đã ẩn và _lives đang là 0 — cho vòng chơi chạy tiếp là
        // đội hình vẫn bắn vào một cái xác.
        if (this._state === 'gameOver' || this._state === 'victory' ||
            this._state === 'waitAd') {
            this._updateBullets(dt);
            return;
        }

        this._updatePlayer(dt);
        this._updateDrones(dt);
        this._updateEnemies(dt);
        // Sau _updateEnemies vì nó đọc _aliveCount mà bên kia vừa đếm xong.
        this._updateWave(dt);
        this._tickWaveGap(dt);
        // Sau _tickWaveGap: hết nhịp nghỉ là hàm trên chuyển thẳng sang
        // 'waveIntro', nên nhịp báo mất luôn một khung dt đầu tiên. Chấp nhận —
        // một khung trên 1,1 giây, đổi lại không phải thêm cờ "vừa mới chuyển".
        this._tickWaveIntro(dt);
        this._updateBullets(dt);
        this._updateDrops(dt);
        this._updateBoss(dt);
        this._collide();
        // Sau _collide: thanh máu mini-boss phải là con số SAU khi ăn đạn của
        // khung này, không thì nó luôn trễ một khung so với vụ nổ nhìn thấy.
        this._drawMiniBars();
        this._updateHUD();
    },

    /**
     * Súng của mình (và của drone) có được nhả đạn ở trạng thái này không.
     *
     * Hai lúc KHÔNG: đội hình đang bay vào ('formIn' — bắn lúc đó là ăn gian mấy
     * giây địch chưa vào chỗ), và màn vừa xong ('stageClear').
     *
     * Chỗ thứ hai là phần thêm sau, theo đúng lời anh: "xong rồi thì dừng, không
     * cho phi thuyền mình bắn đạn nữa". Sân đã dọn sạch ở _clearStage nên đạn
     * lúc đó không trúng cái gì, nhưng nó vẫn phun lên đầy màn trong lúc chữ
     * COMPLETE đang hiện — đọc ra là game chưa biết mình đã thắng.
     *
     * Kiểm bằng TRẠNG THÁI chứ không thêm cờ riêng: mỗi cờ song song là thêm
     * một chỗ phải nhớ đặt lại, mà _startStage đã đổi _state sẵn rồi.
     */
    _gunsHot: function () {
        // 'waveIntro' cũng khoá súng: cả điểm của nhịp đó là mặt màn SẠCH cho
        // người chơi đọc chữ báo đợt. Cho bắn thì đúng một giây sau màn lại đầy
        // đạn của chính mình, và cái mình vừa dọn coi như chưa dọn.
        return this._state !== 'formIn' && this._state !== 'stageClear' &&
               this._state !== 'waveIntro';
    },

    _updatePlayer: function (dt) {
        if (gwSoak()) this._soakPilot(dt);
        if (this._invuln > 0) {
            this._invuln--;
            // Nháy 4 khung hiện 4 khung, đủ chậm để nhìn ra là đang bất tử.
            this._playerSp.setVisible(Math.floor(this._invuln / 4) % 2 === 0);
            if (this._invuln === 0) this._playerSp.setVisible(true);
        }
        this._playerSp.setPosition(this._px, this._py);

        if (this._shieldLeft > 0) {
            this._shieldLeft--;
            if (this._shieldSp) {
                this._shieldSp.setPosition(this._px, this._py);
                // Ba mươi khung cuối thì nháy để báo sắp hết.
                if (this._shieldLeft < 30) {
                    this._shieldSp.setVisible(Math.floor(this._shieldLeft / 3) % 2 === 0);
                }
            }
            if (this._shieldLeft === 0 && this._shieldSp) {
                this._shieldSp.removeFromParent();
                this._shieldSp = null;
            }
        }

        this._tickUlt(dt);

        this._shootCd--;
        if (this._shootCd <= 0 && this._gunsHot()) {
            if (this._ultLeft > 0) {
                this._shootCd = GW_ULT.fireRate;
                this._ultShoot();
            } else {
                // Nâng cấp RAPID rút bớt frame giữa hai loạt; kẹp sàn 4 để không thành
                // súng máy vô hạn phá vỡ cân bằng đạn. Hai màn đầu bắn NHANH hơn (buff
                // người mới) rồi trả về nhịp gốc từ màn 3.
                var early = (this._stage <= 2) ? 3 : 0;
                // rateMul của LOẠI đạn nhân vào SAU khi đã trừ nâng cấp RAPID và
                // buff người mới, chứ không nhân vào fireRate gốc: nhân trước thì
                // FROST (rateMul 0.85) lại được nhân cả phần thưởng nâng cấp, ra
                // súng máy ngay từ bậc thấp. Sàn 4 khung giữ nguyên cho mọi loại.
                var cd = GW_TIERS[this._tier].fireRate - GWProfile.fireBonus() - early;
                this._shootCd = Math.max(4, Math.round(cd * GW_WEAPONS[this._weapon].rateMul));
                this._playerShoot();
            }
        }
    },

    // ── máy tự chơi (soak, xem gwSoak bên Defs) ─────────────────────

    /**
     * Lái tàu thay người trong lượt soak.
     *
     * Bám theo mục tiêu THẤP NHẤT còn sống chứ không phải gần nhất theo đường
     * chim bay: đội hình xếp ngang thì con thấp nhất mới là con sắp chạm tới
     * mình, và ngắm nó cũng là ngắm cả cột đạn đi lên.
     *
     * Lượn nhẹ quanh mục tiêu thay vì đứng ghim: đứng yên thì mấy đợt RUSH (lao
     * thẳng vào chỗ người chơi) tính ra một đường bay thẳng đứng và không bao
     * giờ phải bẻ lái — nguyên một nhánh mã không được chạy trong khi đó lại là
     * nhánh cần soi nhất.
     *
     * Bắn chiêu ngay khi hồi xong, vì đường ULT cũng phải được quét: nó đổi
     * kiểu đạn, đổi nhịp bắn và vẽ khung phủ toàn màn.
     */
    _soakPilot: function (dt) {
        var tx = this._W * 0.5;
        if (this._boss && this._boss.sp) {
            tx = this._boss.sp.getPositionX();
        } else if (this._enemies && this._enemies.length) {
            var lowY = 1e9;
            for (var i = 0; i < this._enemies.length; i++) {
                var e = this._enemies[i];
                if (!e || !e.sp) continue;
                var y = e.sp.getPositionY();
                if (y < lowY) { lowY = y; tx = e.sp.getPositionX(); }
            }
        }
        tx += Math.sin(this._tick * 0.05) * 60;

        var lo = GW_EDGE_PAD, hi = this._W - GW_EDGE_PAD;
        if (tx < lo) tx = lo;
        if (tx > hi) tx = hi;
        // Đuổi theo chứ không nhảy cóc: nhảy thẳng tới đích là tàu dịch chuyển
        // tức thời, xuyên qua địch mà không kích hoạt va chạm nào.
        this._px += (tx - this._px) * Math.min(1, dt * 6);

        if (this._ultReady()) this._fireUlt();
    },

    // ── chiêu phi công ──────────────────────────────────────────────

    /**
     * Đếm giờ chiêu. Hồi chiêu bắt đầu khi chiêu TẮT, không phải khi bấm — bấm mà
     * đếm ngay thì 4 giây chiêu ăn mất 4 giây hồi, và người chơi cảm thấy như bị
     * trừ gian.
     */
    _tickUlt: function (dt) {
        if (this._ultLeft > 0) {
            this._ultLeft -= dt;
            if (this._ultLeft <= 0) {
                this._ultLeft = 0;
                this._ultCd = this._ultCdMax;
            }
        } else if (this._ultCd > 0) {
            this._ultCd -= dt;
            if (this._ultCd < 0) this._ultCd = 0;
        }
        this._drawUltButton();
        this._drawUltFx(dt);
        // Nút bom đi nhờ nhịp này luôn: nó phải đổi mặt khi trạng thái đổi (đợt
        // nghỉ thì xám, vào đợt thì sáng lại), mà _drawBombButton đã tự thoát
        // sớm khi hình không đổi nên gọi mỗi khung không tốn gì.
        this._drawBombButton();
    },

    _ultReady: function () {
        return this._ultLeft <= 0 && this._ultCd <= 0;
    },

    /**
     * Lúc nào bấm chiêu mới thực sự ra đạn.
     *
     * Chỉ mấy trạng thái ĐANG ĐÁNH: bấm lúc gameOver/waitAd/stageClear là đốt chiêu
     * vào khoảng trống rồi vào màn sau tay không.
     *
     * 'formIn' cũng KHÔNG nằm đây, dù lúc đó màn vẫn đang chạy và địch đang bay đầy
     * hình: vòng bắn chặn mọi phát bắn suốt lúc đội hình bay vào, nên bấm được cũng
     * chỉ là 4 giây chiêu trôi qua không một viên nào rồi vẫn ăn đủ 22 giây hồi.
     * (Đã thấy tận mắt trên máy: OVERDRIVE hiện lên mà màn hình sạch bong đạn.)
     *
     * 'squad' / 'special' / 'hazard' (đợt RUSH, SWARM, LASER, MINI BOSS, METEOR,
     * BONUS) thì CÓ: súng vẫn nóng suốt mấy đợt đó (_gunsHot), địch vẫn bay đầy
     * màn. Bản trước bỏ sót ba trạng thái này nên nút ULT xám đi giữa trận mà không
     * vì đang hồi — chủ dự án: "nhiều lúc ultimate disable ko hiểu vì sao".
     */
    _ultUsable: function () {
        var s = this._state;
        return s === 'playing' || s === 'squad' || s === 'special' ||
               s === 'hazard' || s === 'bossIntro' || s === 'bossFight';
    },

    /**
     * Vì sao lúc này bấm ULT không ăn — câu hiện ngay cạnh nút khi người chơi bấm
     * vào nút đang xám. Nút xám mà bấm im re thì người chơi tưởng game hỏng.
     * Trả '' khi bấm được (hoặc chiêu đang chạy: lúc đó đang thấy rõ nó chạy rồi).
     */
    _ultWhyNot: function () {
        if (this._ultLeft > 0) return '';
        if (this._ultCd > 0) return 'RECHARGING  ' + Math.ceil(this._ultCd) + 's';
        if (this._ultUsable()) return '';
        var s = this._state;
        if (s === 'formIn')   return 'ENEMIES ARE MOVING IN';
        if (s === 'bossWarn') return 'BOSS INCOMING';
        return 'WAIT FOR THE NEXT WAVE';
    },

    /** Câu giải thích nổi lên cạnh nút ULT; bấm dồn thì thay câu cũ chứ không chồng. */
    _ultExplain: function (msg) {
        if (this._ultWhyLbl) { this._ultWhyLbl.stopAllActions(); this._ultWhyLbl.removeFromParent(); }
        var t = new ccui.Text(msg, GW_FONT, 14);
        t.setAnchorPoint(cc.p(0, 0.5));
        t.setPosition(this._ultX + this._ultR + 10, this._ultY);
        t.setColor(cc.color(200, 235, 255));
        if (t.enableOutline) t.enableOutline(cc.color(6, 22, 48, 255), 2);
        t.setCascadeOpacityEnabled(true);
        this.addChild(t, 103);
        this._ultWhyLbl = t;
        var self = this;
        t.setScale(0.6);
        t.runAction(cc.sequence(
            cc.scaleTo(0.12, 1.08).easing(cc.easeBackOut()),
            cc.scaleTo(0.06, 1.0),
            cc.delayTime(1.3),
            cc.fadeOut(0.35),
            cc.callFunc(function () { if (self._ultWhyLbl === t) self._ultWhyLbl = null; }),
            cc.removeSelf()
        ));
    },

    _fireUlt: function () {
        if (!this._ultReady() || !this._ultUsable()) return;
        this._ultLeft = GW_ULT.duration;
        this._shootCd = 0;   // nổ phát đầu ngay, không đợi nốt nhịp bắn thường
        GWAssets.burst('flash', this._fxNode, this._px, this._py, { scale: 1.4 });
        this._showBanner(GW_ULT.name, [120, 240, 255]);
        GalaxyWingSoundEngine.playUlt();
    },

    _ultShoot: function () {
        var half = (GW_ULT.shots - 1) / 2;
        for (var i = 0; i < GW_ULT.shots; i++) {
            var deg = (i - half) * GW_ULT.spread;
            var rad = (90 + deg) * Math.PI / 180;
            this._spawnPlayerBullet(
                this._px, this._py + 14,
                Math.cos(rad) * GW_PBULLET_SPEED,
                Math.sin(rad) * GW_PBULLET_SPEED,
                GW_ULT.dmg, deg
            );
        }
        GWAssets.burst('flash', this._fxNode, this._px, this._py + 16, { scale: 0.7 });
        GalaxyWingSoundEngine.playShoot();
    },

    _playerShoot: function () {
        var t = GW_TIERS[this._tier];
        var w = GW_WEAPONS[this._weapon];
        // LOẠI đạn uốn ba con số của bậc hiện tại chứ không thay chúng: nền vẫn
        // là bảng GW_TIERS nên mọi thứ đã cân bằng ở #303/#305 vẫn đứng nguyên,
        // ba loại chỉ dịch quanh đó. addShots cộng THÊM làn đạn (VENOM bắn rộng
        // hơn nhưng mỗi viên yếu đi, tổng sát thương xấp xỉ nhau).
        var shots = t.shots + w.addShots;
        var half = (shots - 1) / 2;
        var spread = t.spread * w.spreadMul;
        var dmg = t.dmg * w.dmgMul * ((GW_CHEAT.on && GW_CHEAT.dmgMul) ? GW_CHEAT.dmgMul : 1);
        var spd = GW_PBULLET_SPEED * w.speedMul;
        for (var i = 0; i < shots; i++) {
            var deg = (i - half) * spread;
            var rad = (90 + deg) * Math.PI / 180;
            this._spawnPlayerBullet(
                this._px, this._py + 14,
                Math.cos(rad) * spd,
                Math.sin(rad) * spd,
                dmg, deg
            );
        }
        GWAssets.burst('flash', this._fxNode, this._px, this._py + 16, { scale: 0.4 });
        GalaxyWingSoundEngine.playShoot();
    },

    // Vị trí ngang của một drone. Lệch cứng GW_DRONE_OFFSET so với thân sẽ đẩy
    // con phía ngoài ra hẳn ngoài màn mỗi khi người chơi ép sát mép để né —
    // mất luôn một phần ba hoả lực nhìn thấy được. Nên khi sắp lọt ra thì cho
    // nó nép vào trong, đúng kiểu drone bám cánh chứ không bay cứng theo thước.
    _droneX: function (side) {
        var x = this._px + side * GW_DRONE_OFFSET;
        if (x < GW_DRONE_HALF) return GW_DRONE_HALF;
        if (x > this._W - GW_DRONE_HALF) return this._W - GW_DRONE_HALF;
        return x;
    },

    _updateDrones: function (dt) {
        for (var i = 0; i < this._drones.length; i++) {
            var d = this._drones[i];
            var side = (i === 0) ? -1 : 1;
            var dx = this._droneX(side);
            d.sp.setPosition(dx, this._py - 6);
            if (!this._gunsHot()) continue;
            d.cd--;
            if (d.cd <= 0) {
                d.cd = GW_DRONE_RATE[d.lv];
                this._spawnPlayerBullet(
                    dx, this._py + 6,
                    0, GW_PBULLET_SPEED * 0.9,
                    GW_DRONE_DMG[d.lv], 0
                );
            }
        }
    },

    // ── địch ────────────────────────────────────────────────────────

    _updateEnemies: function (dt) {
        var sway = gwSwayOffset(this._tick);
        var alive = 0, formed = 0;

        // Sức ép chỉ chạy khi đợt đã vào sân xong: tính cả lúc địch còn đang bay
        // vào đội hình là ăn gian mất mấy giây người chơi chưa bắn được con nào.
        if (this._state === 'playing') this._waveT += dt;
        var press = gwWavePressure(this._waveT, this._stage);
        if (press.tier > this._pressTier) {
            this._pressTier = press.tier;
            this._onPressureUp(press.tier);
        }

        for (var i = this._enemies.length - 1; i >= 0; i--) {
            var e = this._enemies[i];
            if (e.flash > 0) {
                e.flash--;
                if (e.flash === 0) e.sp.setColor(cc.color(255, 255, 255));
            }

            if (e.minion) { this._updateMinion(e, dt); alive++; continue; }

            switch (e.state) {
                case 'entry':
                case 'dive':
                case 'return':
                    this._advancePath(e, dt, sway);
                    break;
                case 'squad':
                    this._updateSquadMember(e, dt);
                    break;
                case 'turret':
                    this._updateTurret(e, dt);
                    break;
                case 'mini':
                    this._updateMini(e, dt);
                    break;
                case 'meteor':
                    this._updateMeteor(e, dt);
                    break;
                case 'crate':
                    this._updateCrate(e, dt);
                    break;
                case 'formed':
                    // Lệch riêng cho từng con theo ô của nó: đó là toàn bộ khác
                    // biệt giữa "cả khối trôi ngang" và "lưới uốn lượn / vặn xoắn".
                    var off = gwFormOffset(this._formMotion, this._tick, e.cell || { row: 0, col: 0 },
                                           e.cols || 1);
                    e.x = e.slot.x + off.dx;
                    e.y = e.slot.y + off.dy;
                    e.sp.setPosition(e.x, e.y);
                    this._bankToDrift(e, dt);
                    formed++;
                    // Chỉ con đang đứng đội hình mới bắn cầm chừng; con đang
                    // bổ nhào đã đủ nguy hiểm rồi.
                    if (this._state === 'playing' &&
                        Math.random() < (e.shootChance / press.action) * dt * 6) {
                        this._enemyShootAtPlayer(e, press.bullet);
                    }
                    break;
            }
            alive++;
        }

        // Số con còn trên sân, để _updateWave biết đợt đã trôi hết chưa.
        this._aliveCount = alive;

        if (this._state === 'formIn' && formed === this._enemies.length && formed > 0) {
            this._state = 'playing';
            GalaxyWingSoundEngine.playFormIn();
        }

        if (this._state === 'playing') {
            this._diveCd--;
            if (this._diveCd <= 0) {
                this._diveCd = gwDiveInterval(this._stage) * press.action;
                this._launchDive(press);
            }
            if (alive === 0) this._endWave();
        }
    },

    /**
     * Nghiêng thân con địch theo hướng nó đang trôi.
     *
     * Chủ dự án báo địch "trông khá cứng". Với lưới đội hình thì đó KHÔNG phải
     * chuyện thiếu hoạt ảnh — từng con vẫn đang chạy chuỗi 5-10 khung vẫy cánh
     * (xem GW_ART). Cái sai là cả lưới trượt ngang mà thân đứng thẳng băng, nên
     * đọc ra sticker dán lên kính bị kéo qua kéo lại. Máy bay có ngoặt thì phải
     * nghiêng; thiếu đúng một chi tiết đó là cả đội hình mất hết sức nặng.
     *
     * Vận tốc lấy bằng hiệu vị trí hai khung liền, không đạo hàm gwFormOffset:
     * đội hình có sáu kiểu trôi (uốn lượn, vặn xoắn, thở, xoay...) và còn thêm
     * nữa, viết đạo hàm riêng cho từng kiểu là sáu chỗ phải nhớ sửa cùng lúc.
     * Hiệu hai khung thì kiểu nào cũng đúng, kể cả kiểu chưa viết.
     *
     * Dấu TRỪ: ảnh địch quay 180 nên mũi chúc xuống, mà cocos quay theo chiều
     * kim đồng hồ — từ hướng chúc xuống, CỘNG độ là mũi ngoẹo sang TRÁI. Cùng
     * quy ước với cú bổ nhào bên _advancePath.
     */
    _bankToDrift: function (e, dt) {
        if (dt <= 0) { e.px = e.x; return; }
        if (e.px === undefined) { e.px = e.x; return; }

        var bank = -((e.x - e.px) / dt) * GW_FORM_BANK_K;
        if (bank >  GW_FORM_BANK_MAX) bank =  GW_FORM_BANK_MAX;
        if (bank < -GW_FORM_BANK_MAX) bank = -GW_FORM_BANK_MAX;

        // Kẹp TRƯỚC rồi mới trượt tới, không phải ngược lại. Con vừa bổ nhào
        // xong quay về đội hình mang theo e.px của mấy giây trước, hiệu hai
        // khung ra một con số khổng lồ; kẹp trước thì cú nhiễu đó chỉ còn là
        // một khung lệch vài độ, kẹp sau thì nó văng nguyên vào góc.
        var cur = e.bank || 0;
        e.bank = cur + (bank - cur) * Math.min(1, dt * GW_FORM_BANK_LERP);
        e.sp.setRotation(GWAssets.baseRotation(e.role) + e.bank);
        e.px = e.x;
    },

    /**
     * Kết một đợt: nghỉ một nhịp, rồi _tickWaveGap mở đợt sau (hoặc kết màn).
     *
     * Gom về một chỗ vì giờ có BỐN đường dẫn tới đây (dọn hết lưới / trôi hết
     * dòng / hết giờ / hạ boss), mà món rơi bảo đảm sau đợt đầu thì chỉ được phát
     * MỘT lần.
     */
    _endWave: function () {
        this._state   = 'waveGap';
        this._gapLeft = GW_WAVE_GAP_TIME;
        // Món rơi bảo đảm phát NGAY đầu nhịp nghỉ chứ không đợi hết nhịp:
        // cả quãng nghỉ là để nhặt nó, phát muộn thì nó rơi vào đúng lúc
        // đợt sau đang bay vào — hỏng cả hai việc.
        if (this._wave === 1 && this._wave < this._wavesInStage) {
            // Sau ĐỢT ĐẦU mỗi màn: nếu người chơi TỤT BẬC so với màn thì
            // rơi NÂNG BẬC bảo đảm để bù. Học bản gốc Galaxiga — nó ép item
            // nâng súng rơi đúng chỗ (DataRemoteDropItem) + hạ khó động cho
            // người mới, đảm bảo tới boss là đủ mạnh. Nhờ vậy màn 1 (toàn
            // lính thường, không rơi tier tự nhiên) người mới vẫn lên XX,
            // và không còn cảnh "tới boss quá yếu rồi thua".
            var want = Math.min(this._tierCap(), this._stage);
            if (this._tier < want) {
                this._forceDrop('tier', this._px, this._H * 0.6);
            }
        }
    },

    /**
     * Đếm ngược nhịp nghỉ giữa hai đợt, hết nhịp thì mở đợt sau.
     *
     * Hết đợt cuối là XONG MÀN chứ không phải gọi boss nữa: boss giờ là một kiểu
     * đợt nằm trong kịch bản (xem gwStageScript), nên _spawnWave tự lo. Nếu chỗ
     * này còn gọi _beginBoss thì màn boss sẽ đánh boss HAI LẦN, còn màn thường thì
     * mọc ra một con boss không có trong kịch bản.
     *
     * Không dùng scheduleOnce/cc.delayTime: hai thứ đó chạy theo đồng hồ của
     * node, còn cả vòng chơi này đã tự chặn trần dt và tự dừng khi ván sang
     * 'waitAd'/'gameOver' (xem đầu _updateFrame). Đếm bằng dt của chính vòng
     * chơi thì lúc ván treo chờ quảng cáo hồi sinh, nhịp nghỉ cũng treo theo —
     * hồi sinh xong người chơi vẫn còn đúng phần nghỉ chưa dùng, chứ không bị
     * đợt mới ập ngay vào mặt.
     */
    _tickWaveGap: function (dt) {
        if (this._state !== 'waveGap') return;
        this._gapLeft -= dt;
        if (this._gapLeft > 0) return;
        if (this._wave < this._wavesInStage) this._spawnWave();
        else                                 this._clearStage();
    },

    /**
     * Đẩy một con địch đi tiếp trên đường cong của nó, và quay mũi theo hướng bay.
     *
     * Góc quay phải CỘNG vào GWAssets.baseRotation: ảnh gốc vẽ máy bay chúc mũi
     * lên, lớp assets đã quay sẵn 180 độ cho địch. Gán thẳng góc đường bay thì
     * con địch lộn ngược.
     */
    _advancePath: function (e, dt, sway) {
        e.t += dt;
        var u = Math.min(1, (e.t - (e.delay || 0)) / e.dur);
        if (u < 0) return;

        var p = gwBezier(e.path[0], e.path[1], e.path[2], e.path[3], u);
        e.x = p.x; e.y = p.y;
        e.sp.setPosition(e.x, e.y);

        var ang = gwBezierAngle(e.path[0], e.path[1], e.path[2], e.path[3], u);
        // cocos đo góc thuận chiều kim đồng hồ, toán học đo ngược chiều - đổi dấu.
        e.sp.setRotation(GWAssets.baseRotation(e.role) - (ang * 180 / Math.PI + 90));

        if (u < 1) return;

        if (e.state === 'entry' || e.state === 'return') {
            e.state = 'formed';
            e.sp.setRotation(GWAssets.baseRotation(e.role));
            // Quên vị trí cũ đi. _bankToDrift lấy hiệu hai khung liền để suy ra
            // vận tốc; con vừa bay hết một đường cong về đây mang theo e.px của
            // khung trước đó, cách chỗ này cả chục đơn vị - dùng lại là khung
            // đầu tiên trong đội hình nó nghiêng hẳn một cú vô cớ.
            e.px = undefined;
            e.bank = 0;
        } else if (e.state === 'dive') {
            // Bổ nhào xong thì con địch đang ở dưới đáy màn; nó bay vòng lên
            // trên rồi mới nhập lại đội hình.
            e.state = 'return';
            e.path = gwReturnPath(e.slot, this._W, this._H);
            e.t = 0; e.delay = 0; e.dur = GW_RETURN_TIME;
        }
    },

    _launchDive: function (press) {
        press = press || GW_PRESSURE_NONE;
        // Chỉ con đang đứng yên trong lưới mới bổ nhào được.
        var pool = [];
        for (var i = 0; i < this._enemies.length; i++) {
            var e = this._enemies[i];
            if (e.state === 'formed' && !e.minion) {
                for (var k = 0; k < e.diveWeight; k++) pool.push(e);
            }
        }
        if (!pool.length) return;

        var n = Math.min(gwDiveGroupSize(this._stage) + press.extraDive, pool.length);
        var kinds = ['swoop', 'straight', 'hook'];
        var picked = [];
        for (var j = 0; j < n; j++) {
            var e2 = pool[Math.floor(Math.random() * pool.length)];
            if (picked.indexOf(e2) >= 0) continue;
            picked.push(e2);
            e2.state = 'dive';
            e2.path = gwDivePath(kinds[j % kinds.length], { x: e2.x, y: e2.y }, this._px, this._W, this._H);
            e2.t = 0; e2.delay = j * 0.18; e2.dur = GW_DIVE_TIME / press.move;
        }
        // Kêu ngay lúc rời đội hình, không đợi xuống tới nơi: con bổ nhào xuất
        // phát tận đỉnh màn, nghe trước mới kịp ngước lên tìm nó.
        if (picked.length) GalaxyWingSoundEngine.playDive();
    },

    _enemyShootAtPlayer: function (e, spdMul) {
        // TRẦN CỨNG số đạn địch cùng lúc trên màn.
        //
        // Hạ tần suất bắn (shootChance, gwStageAggro) chỉ kéo được số đạn TRUNG
        // BÌNH xuống; nó không chặn được cái làm mắt rối thật sự là CỤM — hai
        // chục con cùng tung xúc xắc mỗi khung thì thỉnh thoảng chục con trúng
        // cùng một khung và bung ra một bức tường. Trần này cắt đúng cái đuôi
        // đó mà không đụng gì tới nhịp bắn bình thường (stage 1 trần 14, cả đợt
        // hiếm khi chạm tới; stage 80 trần 30).
        //
        // Đạn BOSS không đi qua đây (GWBoss gọi thẳng spawnEnemyBullet), nên
        // mấy chiêu vãi đạn của boss không bị trần này nuốt mất.
        if (this._eBullets.length >= gwEBulletCap(this._stage)) return;
        var v = GW_EBULLET_SPEED * (spdMul || 1);
        var a = Math.atan2(this._py - e.y, this._px - e.x);
        this.spawnEnemyBullet(
            e.x, e.y - 8,
            Math.cos(a) * v,
            Math.sin(a) * v,
            // Viên đạn lấy theo CON ĐANG BẮN, không theo màn. Theo màn thì cả
            // hai chục con trên lưới nhả ra đúng một viên giống hệt nhau — có
            // tám ảnh đạn nhưng ngồi hết một màn chỉ nhìn thấy một, đúng chỗ
            // chủ dự án báo. Xem enemyBulletRoleFor.
            GWAssets.enemyBulletRoleFor(this._stage, e.role)
        );
        // Diễn chuỗi frame nhả đạn của con vừa bắn. Đây là chỗ để người chơi ĐỌC
        // được ai đang bắn mình: trước đó cả lưới bay một kiểu giống nhau, viên
        // đạn hiện ra giữa màn mà không biết nó từ con nào.
        GWAssets.playAttack(e.sp, e.role);
        GalaxyWingSoundEngine.playEnemyShoot();
    },

    /**
     * Báo cho người chơi biết đợt vừa siết lại.
     *
     * Không báo thì sức ép dồn dần đọc ra thành "tự nhiên game khó lên", mà cảm
     * giác đó luôn bị quy cho lỗi game chứ không phải cho việc mình dây dưa. Nói
     * thẳng ALERT thì lần sau người chơi biết đường bắn nhanh lên.
     */
    _onPressureUp: function (tier) {
        // _showBanner nhận MẢNG [r,g,b], không phải cc.color.
        this._showBanner(tier >= 2 ? 'ENEMY RAGE!' : 'ALERT: THEY PUSH IN',
                         tier >= 2 ? [255, 90, 70] : [255, 190, 70]);
        GalaxyWingSoundEngine.playDive();
    },

    /**
     * Nhịp sinh và điều kiện KẾT của mấy đợt không-đội-hình.
     *
     * Tách khỏi _updateEnemies vì hai việc khác hẳn nhau: bên kia đẩy từng con
     * đã có trên sân, bên này quyết khi nào thả con tiếp theo và khi nào đợt coi
     * như xong. Đợt rush/swarm xong khi đã thả hết VÀ sân sạch; đợt thiên
     * thạch/hộp quà xong khi hết giờ VÀ không còn hòn/hộp nào đang rơi — không
     * chờ nốt mấy cái đang rơi thì đợt sau bay vào giữa trận mưa đá.
     */
    _updateWave: function (dt) {
        if (this._state === 'squad') {
            this._sqCd -= dt;
            if (this._sqCd <= 0 && this._sqLeft > 0) {
                this._sqCd = this._sqPlan.gap;
                this._spawnSquad();
            }
            if (this._sqLeft <= 0 && this._aliveCount === 0) this._endWave();
            return;
        }

        // Đợt laze và đợt mini-boss KHÔNG có đường thoát: địch đứng lì tại chỗ,
        // phải dọn sạch mới qua. Cố ý khác rush/swarm — hai đợt kia thưởng cho
        // việc né, hai đợt này thưởng cho việc bắn.
        if (this._state === 'special') {
            if (this._aliveCount === 0) this._endWave();
            return;
        }

        if (this._state !== 'hazard') return;

        var meteor = (this._waveKind === GW_WAVE_METEOR);
        this._hazardLeft -= dt;
        if (this._hazardLeft > 0) {
            this._hazardCd -= dt;
            if (this._hazardCd <= 0) {
                this._hazardCd = meteor ? gwMeteorGap(this._stage)
                                        : (this._crate || GW_CRATE).gap;
                if (meteor) this._spawnMeteor();
                else        this._spawnCrate();
            }
        } else if (this._aliveCount === 0) {
            this._endWave();
        }
    },

    /**
     * Một con TRONG MỘT ĐOÀN. Vị trí = quỹ đạo chung của đoàn + phần riêng của
     * con này, và "phần riêng" có đúng hai kiểu:
     *
     *   chain  lệch PHA thời gian (t - i*lead): cả đoàn đi lại y hệt đường của
     *          con đầu, chỉ chậm hơn — ra hình nối đuôi, hợp với hình sin và
     *          hai vệt chéo đan nhau. Đây là kiểu duy nhất cho ra cái "vệt" mà
     *          mắt đọc thành MỘT con rắn chứ không phải mấy chấm rời.
     *   rigid  lệch VỊ TRÍ cố định (ô trong gwSquadSlot): cả đoàn là một khối
     *          cứng, giữ nguyên hình V / cung / lưới trong suốt đường bay.
     *
     * Ra khỏi màn là biến mất, không tính điểm, không rơi đồ — nó thoát được.
     */
    _updateSquadMember: function (e, dt) {
        e.st += dt;
        // Con thứ i của đoàn 'chain' bắt đầu ở thời điểm ÂM: nó còn đang ở ngoài
        // màn chờ tới lượt vào. Đó là lý do dưới kia phải chờ t > 0.5 mới cho
        // phép xoá theo biên — không thì cả đuôi đoàn bị xoá ngay khung đầu.
        var t = (e.mode === 'chain') ? (e.st - e.mi * e.sq.lead) : e.st;
        var p = gwSquadPos(e.sqPath, t, e.sq, this._W, this._H, this._px);
        var nx = p.x + e.ox, ny = p.y + e.oy;

        // Quay mũi theo hướng đang đi, tính từ chính hai điểm liền nhau trên
        // đường — khỏi phải đạo hàm tay cho từng kiểu lượn. Chỉ quay khi đã đi
        // đủ xa: đứng gần như yên mà vẫn tính góc thì mũi tàu giật lung tung vì
        // sai số làm tròn.
        var dx = nx - e.x, dy = ny - e.y;
        if (dx * dx + dy * dy > 0.04) {
            var ang = Math.atan2(dy, dx);
            e.sp.setRotation(GWAssets.baseRotation(e.role) - (ang * 180 / Math.PI + 90));
        }
        e.x = nx; e.y = ny;
        e.sp.setPosition(e.x, e.y);

        // 'special' cũng cho bắn: đợt mini-boss mượn chính bộ máy đoàn này để
        // thả hai đoàn máy bay con bay xuyên qua, mà đoàn câm thì mất nửa lý do
        // chúng có mặt ở đó.
        if ((this._state === 'squad' || this._state === 'special') &&
            e.y < this._H - 40 && Math.random() < e.shootChance * dt * 6) {
            this._enemyShootAtPlayer(e, 1);
        }

        // Biên rộng hơn hẳn màn (±220) vì quỹ đạo hình sin cố tình bay ra ngoài
        // rồi vòng lại; cắt sát mép là đoàn biến mất giữa chừng.
        // Trần trên nới rộng vì quỹ đạo 'loopDown' cố tình lượn xuống RỒI LƯỢN
        // LÊN thoát ra đằng trên — cắt ở mép trên là đoàn bốc hơi ngay giữa nửa
        // vòng đẹp nhất của nó.
        var out = (e.y < -60 || e.y > this._H + 300 ||
                   e.x < -220 || e.x > this._W + 220);
        if (e.st > e.life || (t > 0.5 && out)) {
            this._killEnemy(this._enemies.indexOf(e), false);
        }
    },

    /** Hòn thiên thạch: rơi thẳng, trôi ngang chút, quay đều. */
    _updateMeteor: function (e, dt) {
        e.y -= GW_METEOR.speed * dt;
        e.x += e.vx * dt;
        // Dội lại ở hai mép thay vì để trôi ra ngoài: hòn đá bay khỏi màn từ giây
        // thứ hai là mất luôn phần nguy hiểm của nó.
        if (e.x < 24 || e.x > this._W - 24) e.vx = -e.vx;
        e.sp.setPosition(e.x, e.y);
        e.sp.setRotation(e.sp.getRotation() + e.spin * dt);
        // Rải đuôi lửa theo nhịp cố định chứ không mỗi khung một nhúm: 60 nhúm
        // một giây cho mỗi hòn là hàng trăm sprite cùng lúc trên màn.
        e.trailCd -= dt;
        if (e.trailCd <= 0 && e.y < this._H + 20) {
            e.trailCd = 0.05;
            this._meteorTrail(e);
        }
        if (e.y < -50) this._killEnemy(this._enemies.indexOf(e), false);
    },

    /** Hộp quà: rơi chậm, đung đưa nhẹ cho dễ nhận ra là món ăn được. */
    _updateCrate: function (e, dt) {
        e.y -= (e.crateCfg || GW_CRATE).speed * dt;
        e.bob += dt * 2.2;
        e.sp.setPosition(e.x + Math.sin(e.bob) * 9, e.y);
        e.sp.setRotation(Math.sin(e.bob * 0.7) * 8);
        if (e.y < -50) this._killEnemy(this._enemies.indexOf(e), false);
    },

    /**
     * Bắn vỡ một hộp quà: nổ ra mưa xu, cộng thêm món mà mặt hộp đã quảng cáo.
     *
     * Xu được HẤT ra bằng vận tốc rồi hãm dần (xem _dropAt và _updateDrops), chứ
     * không rơi thẳng và cũng không rải sẵn quanh một vòng tròn. Rơi thẳng thì cả
     * nắm chồng lên nhau thành một cột, hốt một phát hết, mất luôn đoạn chạy vòng
     * quanh nhặt; rải sẵn thì nhìn ra một cái vòng xu hiện ra nguyên vẹn rồi tụt
     * xuống, không ra vụ nổ. Chỉ có cú hất mới cho mắt thấy chính khoảnh khắc
     * hộp bung — thứ khiến người ta muốn bắn hộp tiếp theo.
     */
    _burstCrate: function (e) {
        var self = this;
        var n = (e.crateCfg || GW_CRATE).coins;

        // ── ba lớp chớp, nở ra chứ không cùng lúc ──
        // Một tiếng nổ đơn cho một cái hộp gỗ thì đọc ra là "địch chết", không
        // ra "vừa mở được cái gì". Ba lớp lệch nhau vài phần trăm giây mới ra
        // được nhịp "bục - toé - loé", cái nhịp khiến người ta muốn bắn hộp
        // tiếp theo.
        // Lớp loé phải NỞ ra trong lúc mờ đi, không đứng yên một cỡ: cú giãn
        // chính là thứ tạo cảm giác sức ép. Đứng yên thì nó chỉ là một vệt sáng
        // chớp lên, mắt đọc ra "có gì đó nhấp nháy" chứ không ra "vừa nổ".
        var fl = GWAssets.burst('flash', this._fxNode, e.x, e.y, { scale: 1.4, z: 9 });
        if (fl) fl.runAction(cc.scaleTo(0.18, fl.getScale() * 2.4));
        GWAssets.burst('explode', this._fxNode, e.x, e.y, { scale: 1.8, z: 9 });
        this._fxNode.runAction(cc.sequence(cc.delayTime(0.06), cc.callFunc(function () {
            GWAssets.burst('spark', self._fxNode, e.x, e.y, { scale: 1.8, z: 9 });
            // Quả nổ thứ hai, lệch chỗ và lệch nhịp. Hộp đã to lên hẳn (72 đơn
            // vị) nên một quả nổ đúng tâm để hở hai bên mép; quả phụ lệch sang
            // một bên ngẫu nhiên làm vụ nổ phủ hết thân hộp và mất luôn cái vẻ
            // đối xứng máy móc của hiệu ứng đơn.
            GWAssets.burst('explode', self._fxNode,
                           e.x + (Math.random() - 0.5) * 44,
                           e.y + (Math.random() - 0.5) * 40,
                           { scale: 1.2, z: 9 });
        })));

        // ── mảnh gỗ văng ra ──
        // Cùng bộ chip_a/b/c với thiên thạch vỡ: mảnh vụn là mảnh vụn, người
        // chơi không soi hình dăm gỗ, mà thêm một bộ ảnh riêng là thêm một bộ
        // phải tải lúc mở game (xem việc mở lần đầu đã tải 694 file).
        var roles = ['chip_a', 'chip_b', 'chip_c'];
        var nc = 11;   // 8 -> 11 cho vừa cái hộp đã to lên
        for (var c = 0; c < nc; c++) {
            var chip = GWAssets.make(roles[c % roles.length]);
            chip.setPosition(e.x, e.y);
            chip.setRotation(Math.random() * 360);
            // Mảnh to mảnh nhỏ. Bằng nhau cả thì nhìn ra một chùm hạt giống hệt
            // nhau toả đều, tức là ra hiệu ứng, không ra vật rắn bị đập vỡ.
            chip.setScale(0.7 + Math.random() * 0.9);
            this._fxNode.addChild(chip, 8);
            var ca = (Math.PI * 2 * c) / nc + Math.random() * 0.6;
            var cd = 56 + Math.random() * 52;
            var ct = 0.5;
            chip.runAction(cc.sequence(
                cc.spawn(
                    // Trừ dần theo trục đứng để mảnh nào cũng CHÙNG XUỐNG cuối
                    // đường bay: bay thẳng đều thì nhìn ra pháo hoa giấy, có
                    // chùng mới ra vật rắn bị hất tung.
                    cc.moveBy(ct, cc.p(Math.cos(ca) * cd, Math.sin(ca) * cd - 26)),
                    cc.rotateBy(ct, (Math.random() < 0.5 ? -1 : 1) * 300),
                    cc.fadeOut(ct)),
                cc.removeSelf()));
        }

        // ── mưa xu ──
        // Xu BẮN RA từ tâm hộp bằng vận tốc, không phải rải sẵn quanh một vòng
        // tròn. Bản cũ rải sẵn rồi cho rơi thẳng, kết quả trên máy là một cái
        // vòng xu hiện ra nguyên đai nguyên kiện rồi tụt xuống — đọc ra "hộp
        // biến thành vòng cổ" chứ không ra "hộp nổ tung". Hất bằng vận tốc thì
        // mắt thấy được chính khoảnh khắc bung ra, mà điểm dừng vẫn rải rác nên
        // vẫn giữ được đoạn chạy vòng quanh nhặt.
        //
        // Góc: chia đều rồi lệch +-0.45 radian. Chia đều để không có mảng trống,
        // lệch để không lộ ra là chia đều. Tốc độ 150-280 lệch nhau nhiều là cố
        // ý: cùng tốc độ thì cả nắm nở ra như một cái vòng đang phình, y hệt lỗi
        // cũ, chỉ khác là có cử động.
        //
        // Cộng thêm 60 hướng lên: hộp đang RƠI XUỐNG, xu bắn ra mà không có phần
        // ngược lên thì nửa số xu bị chính cái hộp bỏ lại phía sau.
        for (var i = 0; i < n; i++) {
            var a = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.9;
            var v = 150 + Math.random() * 130;
            this._dropAt('coin', e.x, e.y,
                         Math.cos(a) * v,
                         Math.sin(a) * v + 60);
        }
        // Món nâng cấp thì hất NHẸ thôi (và luôn lên trên): nó là phần thưởng
        // chính, phải nằm gần chỗ hộp vỡ cho dễ thấy, không được lẫn vào mưa xu.
        if (e.crateDrop) this._dropAt(e.crateDrop, e.x, e.y,
                                      (Math.random() - 0.5) * 60, 70);

        // Con số nói thẳng vừa ăn được bao nhiêu. Xu nằm rải ra rồi mới bay về
        // ví, nên nếu không có dòng này thì tới lúc số coin trên HUD nhúc nhích
        // người chơi đã nhìn đi chỗ khác.
        this._popText(e.x, e.y + 18, '+' + n, [255, 220, 110]);
        GalaxyWingSoundEngine.playExplode();
        GalaxyWingSoundEngine.playCoin();
    },

    /** Lính con do boss đẻ ra: bay thẳng xuống, không có ô trong đội hình. */
    _updateMinion: function (e, dt) {
        e.y -= 120 * dt;
        e.x += Math.sin(this._tick * 0.05 + e.phase) * 40 * dt;
        e.sp.setPosition(e.x, e.y);
        if (e.y < -30) this._killEnemy(this._enemies.indexOf(e), false);
    },

    spawnMinion: function (x, y) {
        // Bộ đồ hoạ riêng cho lính con ("Minions_Special" bên bản gốc). Trước
        // đây mượn sprite grunt nên boss gọi quân nhìn ra "thêm lính thường"
        // chứ không ra "boss đẻ ra thứ gì đó".
        var role = GWAssets.minionRole(this._stage);
        var sp = GWAssets.make(role);
        var sz = GWAssets.sizeOf(sp);
        sp.setPosition(x, y);
        this.addChild(sp, 7);
        this._enemies.push({
            minion: true, type: 'grunt', role: role, sp: sp,
            x: x, y: y, hp: 18, w: sz.w * 0.8, h: sz.h * 0.8,
            score: 50, phase: Math.random() * 6, flash: 0
        });
    },

    // ── đạn ─────────────────────────────────────────────────────────

    _spawnPlayerBullet: function (x, y, vx, vy, dmg, deg) {
        // Nòng đạn đọc theo HAI trục: LOẠI ra màu, CẤP ra cỡ (#306). Nâng bậc
        // xong là THẤY được mình mạnh lên chứ không chỉ đọc con số sát thương
        // trên HUD; đổi loại thì cả làn đạn đổi màu ngay trong một loạt.
        var role = GWAssets.bulletRole(this._weapon, this._tier);
        var sp = GWAssets.make(role);
        sp.setPosition(x, y);
        sp.setRotation(deg ? -deg : 0);
        this.addChild(sp, 11);

        var b = { sp: sp, x: x, y: y, vx: vx, vy: vy, dmg: dmg,
                  path: GW_WEAPONS[this._weapon].path || 'straight', t: 0 };

        // #366 — mỗi LOẠI đạn một đường bay. Trạng thái riêng của đường bay chốt
        // NGAY LÚC SINH, không tra lại GW_WEAPONS mỗi khung: người chơi nhặt đá
        // đổi loại giữa lúc mấy chục viên đang bay thì cả đám đang bay phải giữ
        // nguyên kiểu bay của lúc bắn ra, không thì cả màn đạn bẻ lái cùng lúc.
        if (b.path === 'weave') {
            // Đường "xương sống" đi thẳng theo (vx,vy); phần lượn là một khoảng
            // dịch VUÔNG GÓC cộng thêm lúc vẽ. Tách hai thứ ra như vậy thì cái
            // lượn không bao giờ ăn vào tốc độ tiến — nếu cộng thẳng vào vx/vy
            // thì viên đạn lúc nhanh lúc chậm và tầm bắn co lại theo pha.
            b.spd = Math.sqrt(vx * vx + vy * vy) || 1;
            b.deg = deg || 0;
            b.sx = x; b.sy = y;
            b.nx = -vy / b.spd; b.ny = vx / b.spd;
            // Viên chẵn lượn ngược pha viên lẻ: cả loạt thành một bím xoắn thay
            // vì mấy viên song song cùng ngoặt về một bên (nhìn như bắn lệch).
            this._weaveFlip = this._weaveFlip ? 0 : 1;
            b.ph = this._weaveFlip ? Math.PI : 0;
        } else if (b.path === 'split') {
            // #513 FROST — đi thẳng như blaze cho tới mốc tách, rồi nứt đôi.
            b.spd  = Math.sqrt(vx * vx + vy * vy) || 1;
            b.ang  = Math.atan2(vy, vx);
            b.deg  = deg || 0;
            // Mốc tách chốt NGAY LÚC SINH theo quãng đi được kể từ nòng, chứ
            // không so b.y với một mức cố định trên màn: người chơi dâng tàu lên
            // sát địch thì mốc cố định nằm dưới mũi tàu và viên đạn tách ngay
            // tại nòng, cả loạt thành một chùm xoè vô nghĩa.
            b.splitAt = GW_BULLET_PATH.splitRise * this._H;
            b.run = 0;               // quãng đường đã bay, tính từ nòng
            // Ảnh đạn phải nhớ lại: lúc tách, mảnh sinh thêm phải DÙNG ĐÚNG ảnh
            // của viên mẹ. Tra lại GWAssets.bulletRole(this._weapon, ...) ở thời
            // điểm tách là sai — người chơi có thể đã nhặt đá đổi loại hoặc lên
            // bậc trong lúc viên này đang bay, mảnh con sẽ đổi màu giữa không
            // trung so với chính viên mẹ vừa nứt ra nó.
            b.role = role;
        }

        this._pBullets.push(b);
    },

    /**
     * Nứt một viên FROST thành hai mảnh chéo (#513).
     *
     * Viên mẹ ĐƯỢC DÙNG LẠI làm mảnh trái (chỉ bẻ hướng + hạ sát thương), chỉ
     * sinh thêm một object cho mảnh phải. Sinh hai object mới rồi vứt viên mẹ
     * thì mỗi lần tách là một lần gỡ sprite giữa vòng lặp cập nhật — đúng cái
     * mô hình gỡ-hai-lần đã gây crash ở #172/#173.
     *
     * Không gọi _spawnPlayerBullet cho mảnh phải: hàm đó đọc GW_WEAPONS[
     * this._weapon] nên mảnh con sẽ tự tách tiếp lần nữa, và sẽ đổi loại theo
     * viên đá người chơi vừa nhặt. Mảnh con phải là đạn THẲNG, đông cứng theo
     * đúng loại của viên mẹ.
     */
    _splitBullet: function (b) {
        var P  = GW_BULLET_PATH;
        var ha = P.splitDeg * Math.PI / 180;
        var dm = b.dmg * P.splitDmg;

        // Mảnh phải: sinh mới, sao chép tư thế của viên mẹ rồi bẻ sang phải.
        var sp = GWAssets.make(b.role);
        sp.setPosition(b.x, b.y);
        sp.setRotation(-(b.deg - P.splitDeg));
        this.addChild(sp, 11);
        var a2 = b.ang - ha;
        this._pBullets.push({
            sp: sp, x: b.x, y: b.y,
            vx: Math.cos(a2) * b.spd, vy: Math.sin(a2) * b.spd,
            dmg: dm, path: 'straight', t: 0
        });

        // Viên mẹ thành mảnh trái. Đổi path sang 'straight' luôn thay vì cắm
        // một cờ "đã tách": nhánh tách trong _updateBullets chỉ còn chạy cho
        // viên chưa nứt, khỏi phải kiểm thêm điều kiện nào mỗi khung.
        var a1 = b.ang + ha;
        b.vx = Math.cos(a1) * b.spd;
        b.vy = Math.sin(a1) * b.spd;
        b.dmg = dm;
        b.path = 'straight';
        b.sp.setRotation(-(b.deg + P.splitDeg));

        // Chớp sáng ngay chỗ nứt: không có nó thì ở tốc độ 728 đơn vị/giây mắt
        // chỉ kịp thấy "tự nhiên có thêm viên đạn", không đọc ra là một viên
        // vừa vỡ làm hai.
        GWAssets.burst('flash', this._fxNode, b.x, b.y, { scale: 0.30 });
    },

    spawnEnemyBullet: function (x, y, vx, vy, kind) {
        var role = kind || 'bullet_e1';
        var sp = GWAssets.make(role);
        sp.setPosition(x, y);
        this.addChild(sp, 11);
        // Quay bằng số học trong _updateBullets chứ không bằng repeatForever:
        // đạn địch sinh ra hàng trăm viên mỗi màn và bị gỡ ở nhiều nhánh (bay ra
        // khỏi màn, trúng người chơi, _clearField, bom xoá màn). Mỗi action còn
        // sống là một thứ phải nhớ dừng đúng lúc — đúng cái mô hình đã đẻ ra hai
        // lần crash gỡ-hai-lần ở #172/#173. Một phép cộng mỗi khung thì không có
        // đường rò nào cả.
        var spin = GWAssets.bulletSpin(role);
        this._eBullets.push({
            sp: sp, x: x, y: y, vx: vx, vy: vy,
            spin: spin, rot: spin ? Math.random() * 360 : 0
        });
    },

    _updateBullets: function (dt) {
        var i, b;
        var P = GW_BULLET_PATH;
        for (i = this._pBullets.length - 1; i >= 0; i--) {
            b = this._pBullets[i];
            b.t += dt;

            if (b.path === 'weave') {
                // #366 VENOM — xương sống đi thẳng, thân lượn hình sin quanh nó.
                b.sx += b.vx * dt; b.sy += b.vy * dt;
                b.ph += P.weaveHz * dt;
                var amp = P.weaveAmp * (b.t < P.weaveRamp ? (b.t / P.weaveRamp) : 1);
                var off = Math.sin(b.ph) * amp;
                b.x = b.sx + b.nx * off;
                b.y = b.sy + b.ny * off;
                // Xoay thân viên đạn theo hướng ĐANG đi thật chứ không theo
                // hướng ngắm: giữ nguyên góc bắn thì viên đạn trượt ngang như bị
                // gió thổi, xoay theo thì ra con rắn.
                //
                // Vận tốc lệch = đạo hàm của phần lượn = cos(ph)*amp*weaveHz,
                // đo dọc theo pháp tuyến; vận tốc tiến là b.spd. Góc lệch thêm
                // so với hướng ngắm là atan2 của hai số đó, CỘNG vào góc bắn ban
                // đầu (b.deg) chứ không thay nó — thay là mấy tia ngoài của bậc
                // SSS mất luôn độ toè, cả loạt lại nhìn như bắn thẳng.
                b.sp.setRotation(-(b.deg + Math.atan2(
                    Math.cos(b.ph) * amp * P.weaveHz, b.spd) * 180 / Math.PI));

            } else if (b.path === 'split') {
                // #513 FROST — đi thẳng, qua mốc thì nứt đôi thành hai mảnh chéo.
                b.x += b.vx * dt; b.y += b.vy * dt;
                b.run += b.spd * dt;
                if (b.run >= b.splitAt && this._pBullets.length < P.splitCap) {
                    // _splitBullet đẩy mảnh phải vào CUỐI _pBullets. An toàn với
                    // vòng lặp này: chỉ số i đã chốt từ trước và đang chạy lùi,
                    // nên mảnh mới nằm ngoài tầm và chỉ được cập nhật từ khung
                    // sau — nó vừa sinh ra đúng chỗ viên mẹ nên đứng yên một
                    // khung cũng không ai thấy.
                    this._splitBullet(b);
                }

            } else {
                b.x += b.vx * dt; b.y += b.vy * dt;
            }

            // Đạn tách và đạn lượn ĐỀU có thể đi ra ngang (mảnh frost chéo 9 độ
            // bay tới mép màn), nên phải kiểm đủ bốn biên — bản cũ chỉ kiểm biên
            // trên vì đạn nào cũng bay thẳng lên. Giữ luôn biên dưới cho chắc:
            // sót một biên là đạn sống mãi ngoài khung nhìn, dồn thành rác.
            if (b.y > this._H + 20 || b.y < -40 ||
                b.x < -20 || b.x > this._W + 20) {
                b.sp.removeFromParent();
                this._pBullets.splice(i, 1);
            } else b.sp.setPosition(b.x, b.y);
        }
        for (i = this._eBullets.length - 1; i >= 0; i--) {
            b = this._eBullets[i];
            b.x += b.vx * dt; b.y += b.vy * dt;
            if (b.y < -20 || b.y > this._H + 40 || b.x < -20 || b.x > this._W + 20) {
                b.sp.removeFromParent();
                this._eBullets.splice(i, 1);
            } else {
                b.sp.setPosition(b.x, b.y);
                if (b.spin) {
                    b.rot = (b.rot + b.spin * dt) % 360;
                    b.sp.setRotation(b.rot);
                }
            }
        }
    },

    // ── vật phẩm rơi ────────────────────────────────────────────────

    /**
     * Sprite của một loại vật phẩm. Gộp về một chỗ vì hai đường thả (bốc thăm và
     * thả đảm bảo) trước đây chép nguyên khối if/else của nhau — sửa hình vật
     * phẩm là phải nhớ sửa hai nơi, mà quên một nơi thì cùng một món rơi ra hai
     * kiểu tuỳ nó rơi từ đâu.
     */
    /**
     * Bốc một LOẠI đạn khác loại đang cầm (#306).
     *
     * Loại trừ loại hiện tại chứ không bốc thuần ngẫu nhiên: viên đá rơi ra
     * đúng loại đang dùng thì nhặt vào không thấy gì đổi, người chơi đọc thành
     * "vật phẩm hỏng". Ba loại nên bỏ một vẫn còn hai, luôn có cái để bốc.
     */
    _rollWeapon: function () {
        var pool = [], i;
        for (i = 0; i < GW_WEAPONS.length; i++) if (i !== this._weapon) pool.push(i);
        return pool[Math.floor(Math.random() * pool.length)];
    },

    _makeDropSprite: function (kind) {
        if (kind.indexOf('wpn') === 0) {
            return GWAssets.make(GW_WEAPONS[parseInt(kind.slice(3), 10)].stone);
        }
        if (kind === 'drone') return GWAssets.makeDronePickup();
        // Nâng súng: hiện đúng con tàu SẼ LÊN, không phải ngôi sao trắng vô nghĩa.
        if (kind === 'tier')  return GWAssets.makeTierPickup(Math.min(this._tierCap(), this._tier + 1));
        // tw đặt tại chỗ vì 'bomb' khai tw:0 (dùng ở hai cỡ khác nhau), nên vòng
        // lặp phóng to bên GalaxyWingAssets không với tới — phải nhân tay (#515).
        // Chỉ nhân cho quả bom RƠI TRONG VÁN; mặt nút bom trên HUD (_bombSp)
        // giữ nguyên vì đó là giao diện.
        if (kind === 'bomb')   return GWAssets.make('bomb', { tw: Math.round(30 * GW_OBJ_UPSCALE) });
        if (kind === 'shield') return GWAssets.make('pickup_shield');
        if (kind === 'heal') {
            var h = GWAssets.make('pickup_shield');
            h.setColor(cc.color(120, 255, 140));
            return h;
        }
        return GWAssets.make('coin');
    },

    /**
     * VÒNG SÁNG bọc quanh một vật phẩm đang rơi.
     *
     * Vì sao cần: món đồ rơi và máy bay địch là hai thứ NGƯỢC NHAU hoàn toàn về
     * ý nghĩa (một cái phải lao vào, một cái phải né) nhưng trên màn lại cùng là
     * một hình nhỏ nhiều màu trôi từ trên xuống. Chủ dự án chơi và nhầm. Phóng to
     * món đồ (đã làm ở #153) chỉ giúp thấy rõ HƠN chứ không giúp PHÂN LOẠI nhanh
     * hơn — con địch cũng to. Cái vòng sáng thì khác: cả màn không có thứ gì khác
     * đeo vòng, nên nó thành một dấu hiệu chỉ có một nghĩa "ăn được", đọc được
     * bằng thị giác ngoại vi trong lúc mắt còn dán vào làn đạn.
     *
     * Ảnh là vòng RỖNG RUỘT nên món đồ vẫn nhìn rõ ở giữa, không bị vệt sáng nuốt.
     *
     * Nền ảnh gốc đen đặc (bên Galaxiga trộn cộng) nên bắt buộc phải đặt blend
     * (SRC_ALPHA, ONE): thiếu dòng đó thì mỗi món đồ kéo theo một ô vuông đen.
     * Trộn cộng cũng đúng nghĩa "phát sáng" — vòng chồng lên nền sao thì cộng
     * thêm ánh sáng chứ không che mất nền.
     */
    _makeDropHalo: function (kind, iconW) {
        var halo = GWAssets.make('drop_glow');
        var w = halo.getContentSize().width;
        // Vòng phải RỘNG HƠN món đồ mới ra vòng; 1.9 lần là vừa đủ hở một viền
        // sáng quanh mép mà chưa chạm sang vòng của món rơi bên cạnh.
        halo.setScale(w > 0 ? (iconW * 1.9) / w : 1);
        halo.setColor(GW_DROP_HALO[kind] || GW_DROP_HALO.coin);
        halo.setOpacity(210);
        halo.setBlendFunc(cc.SRC_ALPHA, cc.ONE);
        return halo;
    },

    /**
     * Thả một vật phẩm tại (x,y), tuỳ chọn kèm cú HẤT ban đầu (vx,vy) px/giây.
     *
     * Đà hất là thứ để hộp quà vỡ ra thành mưa xu THẬT (xem _burstCrate). Trước
     * đây chỗ đó rải sẵn xu quanh một vòng tròn rồi để chúng rơi thẳng: nhìn ra
     * một cái vòng cổ xu tụt xuống, không ra vụ nổ. Hất bằng vận tốc thì xu bung
     * ra rồi mới chậm dần, tức là mắt thấy được CHÍNH cú nổ chứ không thấy kết
     * quả của nó.
     *
     * Không có vx/vy thì vật phẩm rơi y như cũ, nên mọi chỗ gọi cũ vẫn đúng.
     */
    _dropAt: function (kind, x, y, vx, vy) {
        // Bảng rơi chỉ nói "một viên đá đổi đạn" ('wpn'); chọn ĐÚNG viên nào là
        // việc ở đây, vì phải biết người chơi đang cầm loại gì. Chốt ngay lúc
        // thả rồi ghi thẳng vào kind ('wpn0'/'wpn1'/'wpn2') để hình viên đá,
        // màu vòng sáng và tác dụng lúc nhặt đều đọc từ một chỗ — bốc thăm lúc
        // NHẶT thì món đồ nằm trên màn mang một màu mà ăn vào lại ra loại khác.
        if (kind === 'wpn') kind = 'wpn' + this._rollWeapon();
        var icon = this._makeDropSprite(kind);
        var iconW = icon.getContentSize().width * icon.getScaleX();

        // Vòng sáng là CON của cùng một node bọc chứ không phải một sprite thứ
        // hai thả rời vào layer. Thả rời thì mỗi chỗ gỡ vật phẩm (rơi khỏi màn,
        // nhặt được, _clearField) lại phải nhớ gỡ thêm cái vòng — đúng cái mô
        // hình đã đẻ ra hai lần crash gỡ-hai-lần ở #172/#173. Bọc lại thì
        // removeFromParent() sẵn có gỡ cả cụm, không thêm điểm gỡ nào.
        var node = new cc.Node();
        var halo = this._makeDropHalo(kind, iconW);
        node.addChild(halo, -1);
        node.addChild(icon, 0);
        node.setPosition(x, y);
        this.addChild(node, 9);

        this._drops.push({
            sp: node, halo: halo, haloS: halo.getScale(),
            t: Math.random() * 6.28,
            x: x, y: y, kind: kind,
            vx: vx || 0, vy: vy || 0
        });
    },

    /** Rơi một vật phẩm ĐẢM BẢO (không bốc thăm) tại (x,y). Dùng cho quà cố định. */
    _forceDrop: function (kind, x, y) {
        this._dropAt(kind, x, y);
    },

    _maybeDrop: function (x, y, type) {
        if (Math.random() > gwDropChance(type)) return;
        this._dropAt(gwRollDrop(type), x, y);
    },

    _updateDrops: function (dt) {
        var mr = this._magnetR || 0;
        for (var i = this._drops.length - 1; i >= 0; i--) {
            var d = this._drops[i];

            // ĐÀ HẤT lúc mới bung ra, tắt dần rồi trả vật phẩm về đường rơi
            // thường. Hãm theo cấp số nhân (nhân với hệ số < 1 mỗi khung) chứ
            // không trừ dần một lượng cố định: trừ dần thì mọi viên đều dừng sau
            // đúng một khoảng thời gian như nhau, thành ra cả nắm xu khựng lại
            // cùng lúc — lộ ngay là hiệu ứng lập trình. Nhân thì viên bắn mạnh
            // trôi xa hơn và lâu hơn, đúng như vật thật.
            //
            // Cắt hẳn dưới 4 px/giây: để lại vận tốc tí xíu thì mấy chục viên xu
            // vẫn phải tính trôi mỗi khung suốt cả đợt, mà mắt không thấy gì.
            if (d.vx || d.vy) {
                d.x += d.vx * dt;
                d.y += d.vy * dt;
                var damp = Math.max(0, 1 - 3.4 * dt);
                d.vx *= damp;
                d.vy *= damp;
                if (Math.abs(d.vx) < 4 && Math.abs(d.vy) < 4) { d.vx = 0; d.vy = 0; }

                // Dội mép trái/phải. Không chặn thì viên bắn ngang mạnh trôi ra
                // ngoài màn rồi rơi ở đó: người chơi không nhìn thấy để mà nhặt,
                // nhưng nó vẫn nằm trong _drops và vẫn tính va chạm mỗi khung —
                // xu bị nuốt mất một cách vô hình, đúng thứ khó chịu nhất ở một
                // đợt mà toàn bộ phần thưởng là số xu nhặt được.
                if (d.x < 14)             { d.x = 14;             d.vx = Math.abs(d.vx) * 0.6; }
                if (d.x > this._W - 14)   { d.x = this._W - 14;   d.vx = -Math.abs(d.vx) * 0.6; }
            }

            d.y -= 95 * dt;

            // NAM CHÂM (nâng cấp mua bằng coin). Trong tầm thì vật phẩm bỏ đường
            // rơi của nó mà lao về phía tàu, càng gần càng nhanh.
            //
            // Kéo bằng vận tốc phụ thuộc khoảng cách chứ không nội suy thẳng về
            // chỗ tàu: nội suy thì món đồ DÍNH vào tàu và đi theo, nhìn ra lỗi
            // chứ không ra lực hút. Nhân với dt để tốc độ không đổi theo khung
            // hình, và kẹp trần để món đồ ở rìa tầm hút không giật một phát.
            if (mr > 0) {
                var mx = this._px - d.x, my = this._py - d.y;
                var dist = Math.sqrt(mx * mx + my * my);
                if (dist > 1 && dist < mr) {
                    var pull = (260 + 340 * (1 - dist / mr)) * dt;
                    if (pull > dist) pull = dist;
                    d.x += (mx / dist) * pull;
                    d.y += (my / dist) * pull;
                }
            }

            d.sp.setPosition(d.x, d.y);

            // Vòng sáng THỞ và QUAY chậm. Vòng đứng im vẫn có thể bị đọc thành
            // một con địch hình tròn; thứ nhúc nhích đều đặn theo nhịp riêng thì
            // mắt xếp ngay vào loại "hiệu ứng", không phải "vật thể".
            //
            // Nhịp chạy bằng đồng hồ RIÊNG của từng món (d.t, pha ngẫu nhiên lúc
            // thả) chứ không dùng đồng hồ chung: dùng chung thì cả mưa xu của một
            // thùng quà phình ra thu vào cùng một lúc, nhìn ra một tấm lưới đang
            // đập chứ không ra từng món đồ.
            //
            // Cố tình KHÔNG dùng cc.action: một thùng mega bung ra vài chục món,
            // mỗi món hai action lặp vô hạn là vài chục action phải huỷ đúng lúc
            // gỡ — hai dòng số học ở đây không có đường nào rò.
            if (d.halo) {
                d.t += dt;
                d.halo.setScale(d.haloS * (1 + 0.08 * Math.sin(d.t * 4.2)));
                d.halo.setRotation((d.t * 40) % 360);
            }

            if (d.y < -20) {
                d.sp.removeFromParent();
                this._drops.splice(i, 1);
                continue;
            }
            // Bán kính nhặt phải ĐI THEO cỡ vật phẩm, không thì hai hình đã chồng
            // lên nhau rành rành trên màn mà game vẫn chưa tính là ăn — trông đúng
            // như lỗi. 26 là cỡ hồi vật phẩm còn rộng 20; nay rộng 36 nên lấy
            // nửa tàu (18) + nửa vật phẩm (18) = 36, tức là chạm mép là ăn.
            var dx = d.x - this._px, dy = d.y - this._py;
            if (dx * dx + dy * dy < 36 * 36) {
                this._takeDrop(d.kind, d.x, d.y);
                d.sp.removeFromParent();
                this._drops.splice(i, 1);
            }
        }
    },

    /**
     * Ăn một vật phẩm. (x,y) là chỗ nó biến mất — chữ nổi mọc lên từ đúng đó.
     *
     * Vì sao cần chữ: năm loại vật phẩm mà bốn loại không đổi gì thấy được trên
     * màn (khiên thì có vòng sáng, còn cannon/drone/máu/xu đều chỉ nhúc nhích
     * một con số ở góc hoặc thêm một chấm nhỏ bay bên hông tàu). Người chơi đang
     * dán mắt vào tàu để né đạn, ăn xong không biết vừa ăn được gì. Chữ mọc lên
     * TỪ CHỖ ĂN nên đọc được bằng thị giác ngoại vi, khỏi phải rời mắt lên HUD.
     */
    _takeDrop: function (kind, x, y) {
        var msg = null, rgb = null;
        switch (kind) {
            case 'tier':
                if (this._tier < this._tierCap()) {
                    this._tier++;
                    this._refreshShip();
                    GalaxyWingSoundEngine.playTierUp();
                    msg = '+1 CANNON'; rgb = [255, 215, 110];
                } else {
                    // Đã chạm trần súng của ván này: quy ra điểm. Nói thẳng ra
                    // thành điểm chứ đừng để im, không thì trông như vật phẩm
                    // rơi vào hư không.
                    this._score += 500;
                    GalaxyWingSoundEngine.playCoin();
                    msg = 'MAX  +500'; rgb = [255, 215, 110];
                }
                break;
            case 'drone':
                // Đo TRƯỚC khi gọi: _gainDrone thêm con mới khi còn chỗ, hết chỗ
                // thì nâng cấp con yếu nhất. Hai việc khác nhau, chữ phải khác nhau.
                var full = this._drones.length >= this._droneCap();
                this._gainDrone();
                msg = full ? 'DRONE UP' : '+1 DRONE'; rgb = [150, 220, 255];
                break;
            case 'shield':
                this._shieldLeft = GW_SHIELD_FRAMES;
                if (!this._shieldSp) {
                    this._shieldSp = GWAssets.make('shield');
                    this._shieldSp.setOpacity(150);
                    this.addChild(this._shieldSp, 12);
                }
                this._shieldSp.setVisible(true);
                GalaxyWingSoundEngine.playDroneGet();
                msg = '+1 SHIELD'; rgb = [140, 255, 190];
                break;
            case 'bomb':
                // Chạm trần thì quy ra điểm, y hệt lối đã dùng cho 'tier': để im
                // thì món đồ rơi vào hư không, trông như lỗi.
                if (this._bombs < GW_BOMB_MAX) {
                    this._bombs++;
                    msg = '+1 BOMB';
                } else {
                    this._score += 400;
                    msg = 'MAX  +400';
                }
                this._bombDrawKey = '';
                rgb = [255, 180, 80];
                GalaxyWingSoundEngine.playDroneGet();
                break;
            case 'wpn0': case 'wpn1': case 'wpn2':
                // ĐỔI LOẠI ĐẠN, GIỮ NGUYÊN CẤP (#306). Không đụng vào _tier là
                // điều kiện để người chơi không bao giờ phải NÉ một vật phẩm:
                // nếu đổi loại mà tụt cấp thì viên đá thành cái bẫy, và cả hệ
                // thống chết ngay vì ai cũng tránh nó.
                this._weapon = parseInt(kind.slice(3), 10);
                var wp = GW_WEAPONS[this._weapon];
                this._refreshWeaponHud();
                GalaxyWingSoundEngine.playTierUp();
                msg = wp.name; rgb = wp.rgb;
                break;
            case 'heal':
                var before = this._hp;
                this._hp = Math.min(this._maxHp, this._hp + GW_HEAL_AMOUNT);
                GalaxyWingSoundEngine.playCoin();
                msg = '+' + (this._hp - before) + ' HP'; rgb = [130, 255, 140];
                break;
            default:
                this._score += 150;
                this._gainRunCoins(GWProfile.COIN_PICKUP);
                GalaxyWingSoundEngine.playCoin();
                msg = '+' + GWProfile.COIN_PICKUP + ' COIN'; rgb = [255, 230, 150];
        }
        if (msg) this._popText(x, y, msg, rgb);
    },

    /**
     * Chữ nhỏ mọc lên từ (x,y) rồi tan.
     *
     * Cỡ 13 và bay 34px thôi: to hơn hay bay xa hơn là nó che mất đạn địch ngay
     * phía trên chỗ vừa ăn — đúng vùng người chơi cần nhìn nhất. Ghim vào lề để
     * chữ không lòi ra ngoài mép màn khi ăn vật phẩm sát rìa.
     */
    _popText: function (x, y, msg, rgb) {
        var t = new ccui.Text(msg, GW_FONT, 13);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(Math.max(46, Math.min(this._W - 46, x)), y + 12);
        if (rgb) t.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        t.setCascadeOpacityEnabled(true);
        this.addChild(t, 26);
        t.runAction(cc.sequence(
            cc.spawn(cc.moveBy(0.75, 0, 34),
                     cc.sequence(cc.scaleTo(0.10, 1.2).easing(cc.easeBackOut()),
                                 cc.scaleTo(0.08, 1.0),
                                 cc.delayTime(0.22),
                                 cc.fadeOut(0.35))),
            cc.removeSelf()
        ));
    },

    // ── boss ────────────────────────────────────────────────────────

    /**
     * Dọn hết đợt cuối là vào đây. Boss KHÔNG ra ngay: chạy trước một quãng cảnh
     * báo — cả màn nháy đỏ ba nhịp kèm chữ WARNING — rồi boss mới trôi xuống.
     *
     * Trước đây boss hiện ra cùng khung hình với chữ tên boss, giữa lúc người
     * chơi vẫn đang quét ngón tay dọn nốt đợt vừa rồi: không có mốc nào báo
     * "đổi luật chơi", nên trận boss mở màn bằng một cú ăn đạn oan. Một giây
     * rưỡi đỏ màn vừa đủ để rút tay về giữa sân và biết chuyện gì sắp tới.
     */
    _beginBoss: function (giant) {
        this._state = 'bossWarn';
        this._bossDef = giant ? gwGiantOf(this._stage) : gwBossOf(this._stage);
        // Trận boss KHÔNG chịu sức ép theo thời gian: boss đã có ba pha tự siết
        // theo máu rồi, chồng thêm đồng hồ nữa là phạt hai lần cho cùng một việc.
        // Hạ đồng hồ ở đây cho tường minh — nhánh áp sức ép nằm sau `state ===
        // 'playing'` nên hiện tại không chạm tới, nhưng đừng để nó thành bẫy cho
        // lần sau ai đó nới điều kiện đó ra.
        this._waveT = 0;
        this._pressTier = 0;
        GalaxyWingSoundEngine.playBossAlarm();

        var self = this;
        // Tấm đỏ phủ kín màn. cc.LayerColor chứ không cc.DrawNode: DrawNode trong
        // JSB không nghe setOpacity nên fade sẽ đứng chết ở một mức.
        var red = new cc.LayerColor(cc.color(255, 40, 40, 0), this._W, this._H);
        red.setPosition(0, 0);
        // Dưới banner (25) và HUD (20 trở lên là chữ) nhưng trên toàn bộ sân đấu:
        // đỏ phải liếm được lên đầu địch còn sót chứ không chỉ lên nền.
        this.addChild(red, 19);
        red.runAction(cc.sequence(
            cc.repeat(cc.sequence(cc.fadeTo(0.16, 115), cc.fadeTo(0.24, 0)), 3),
            cc.removeSelf()
        ));

        // Hai tầng như bản gốc: dòng trên là tiếng còi, dòng dưới nói ĐANG BÁO
        // CÁI GÌ. Chỉ có "WARNING" thì lần đầu gặp người chơi không biết nên
        // tránh sang bên hay nên rút xuống đáy màn.
        // Dọn băng chữ đang treo TRƯỚC khi dựng chữ cảnh báo. Hai thứ này đứng
        // cùng một chỗ (_W*0.5, _H*0.55), chỉ khác z (banner 25, warn 26), nên
        // để nguyên là chữ nọ đè chữ kia không đọc được cái nào — thấy trên máy
        // ở màn 4: 'ALERT: THEY PUSH IN' của _onPressureUp bắn ra đúng lúc đợt
        // cuối vừa sạch sân, rồi boss vào ngay sau đó. Đợt cuối càng dây dưa thì
        // càng chắc dính, vì đó chính là điều kiện để sức ép lên bậc.
        if (this._banner) { this._banner.removeFromParent(); this._banner = null; }
        this._bannerLeft = 0;

        var warn = new cc.Node();
        warn.setPosition(this._W * 0.5, this._H * 0.55);
        this.addChild(warn, 26);

        // BIỂN "BOSS INCOMING" — ghép từ ĐÚNG BỐN MẢNH của bản gốc.
        //
        // Bản trước chỗ này là băng sọc chéo vẽ tay bằng cc.DrawNode cộng chữ
        // "W A R N I N G" gõ bằng font tiêu đề. Chủ dự án đối chiếu ảnh chụp bản
        // gốc (IMG_0183) và chỉ ra: của họ là một tấm ảnh có gạch chéo mảnh, hai
        // vạch sáng viền, hai chỉ vàng, chữ BOSS to phát sáng — thứ vẽ tay bằng
        // vài hình chữ nhật không ra được. Bốn mảnh đó nằm sẵn trong atlas spine
        // `datapack/warningboss` của họ, nay đã trích sang res/GalaxyWing.
        //
        // CÁCH DỰNG. Lượt trước chỗ này nhét cả chữ lẫn dải WARNING vào một node
        // bị nén dọc, vì tưởng bản gốc cũng kéo méo cả biển. ĐO LẠI ẢNH GỐC thì
        // KHÔNG PHẢI: đối chiếu bề ngang với bề cao của từng mảnh trong ảnh chụp
        // so với ảnh atlas, chữ BOSS ra 330/235 = 1,404 lần theo ngang và
        // 59/42 = 1,405 lần theo dọc — tức là ĐỀU. Chỉ riêng tấm nền bị kéo ngang
        // rộng hơn (hai chỉ vàng của nó dài ra 421/203 = 2,07 lần) cho tràn mép
        // màn hình. Nói cách khác: nền kéo ngang, mọi thứ còn lại tỉ lệ thật.
        //
        // Nên `art` chỉ co ảnh nền; các mảnh con nằm trong đó nhưng ĐƯỢC CHIA
        // NGƯỢC phần kéo ngang (kx) để về lại tỉ lệ thật. Chiều dọc không phải
        // chia vì bandH/256 đã đúng bằng hệ số thật GW_WARN_ART (xem hằng số).
        //
        // Toạ độ đặt theo LƯỚI PIXEL CỦA ẢNH GỐC 512x256, tất cả đo bằng máy chứ
        // không ước lượng (quy từ ảnh chụp: 1 pixel ảnh = 1,4026 pixel màn):
        //   y = ±98      hai vạch sáng viền, vốn nằm sẵn trong ảnh nền
        //   y = +85/-81  tâm hai dải "WARNING⚠" — NẰM THỤT VÀO trong hai vạch
        //                sáng chứ không đè lên vạch (lỗi của lượt trước)
        //   y = +19      tâm chữ BOSS
        //   y = -34      tâm chữ INCOMING — cách chỉ vàng dưới (ở -58) một quãng
        //                bằng đúng quãng chữ BOSS cách chỉ vàng trên (ở +57)
        var bandW = this._W * 1.18, bandH = GW_WARN_BAND_H;
        var art = new cc.Node();
        art.setScale(bandW / 512, bandH / 256);
        warn.addChild(art, -1);

        art.addChild(GWAssets.make('warn_bg'), 0);

        var kx = GW_WARN_ART / (bandW / 512);

        // Dải "WARNING⚠" rải lặp thành hàng liên tục, chạy tràn cả hai mép đúng
        // như bản gốc (bên họ chữ cũng bị cắt ngang giữa từ ở hai đầu băng).
        var stripW = 118 * kx;
        for (var si = 0; si * stripW < 512 + stripW; si++) {
            for (var sj = 0; sj < 2; sj++) {
                var st = GWAssets.make('warn_strip');
                st.setScale(kx, 1);
                st.setPosition(-256 + stripW * (si + 0.5), sj === 0 ? 85 : -81);
                art.addChild(st, 1);
            }
        }

        var tBoss = GWAssets.make('warn_boss');       // 255x61
        tBoss.setScale(kx, 1);
        tBoss.setPosition(0, 19);
        art.addChild(tBoss, 2);
        var tInc = GWAssets.make('warn_incoming');    // 237x24
        tInc.setScale(kx, 1);
        tInc.setPosition(0, -34);
        art.addChild(tInc, 2);

        // KHÔNG thêm dòng chữ nào dưới băng. Trước đây chỗ này có dòng
        // "COLOSSUS CLASS" cho boss khổng lồ — chữ tự nghĩ ra, bản gốc không có,
        // chủ dự án đã yêu cầu bỏ. Muốn báo "con này khác thường" thì dùng bảng
        // tên boss hiện ngay sau đó (đã ghi sẵn COLOSSUS ở dòng phụ), đừng đắp
        // thêm chữ vào tấm biển vốn là ảnh vẽ sẵn.

        // Phình ra rồi hút mất, KHÔNG dùng fade: ccui.Text ăn opacity không đều
        // giữa các máy (cùng họ với lỗi opacity của Scale9Sprite/DrawNode), còn
        // scale thì máy nào cũng nghe.
        warn.setScale(0.5);
        warn.runAction(cc.sequence(
            cc.scaleTo(0.16, 1.14), cc.scaleTo(0.10, 1.0),
            cc.delayTime(GW_BOSS_WARN_TIME - 0.44),
            cc.scaleTo(0.18, 0.05),
            cc.removeSelf()
        ));

        this.runAction(cc.sequence(cc.delayTime(GW_BOSS_WARN_TIME), cc.callFunc(function () {
            // Một giây rưỡi là đủ dài để ván kết thúc trong lúc chờ: đạn sót của
            // đợt cuối vẫn bay và vẫn giết được người chơi, rồi _loseLife đưa sang
            // 'waitAd'/'gameOver'. Dựng boss lúc đó là boss đứng trên xác.
            if (self._state !== 'bossWarn') return;
            self._state = 'bossIntro';
            self._boss = new GWBoss(self, self._stage, self._bossDef);
            self._showBanner(self._boss.name(), self._boss.color(),
                             giant ? 'STAGE ' + self._stage + ' COLOSSUS'
                                   : 'STAGE ' + self._stage + ' BOSS');
        })));
    },

    onBossPhase: function () {
        GalaxyWingSoundEngine.playBossPhase();
    },

    _updateBoss: function (dt) {
        if (!this._boss) return;
        this._boss.update(dt, this._px, this._py);
        if (this._state === 'bossIntro' && !this._boss.isEntering()) {
            this._state = 'bossFight';
        }
    },

    _killBoss: function () {
        var b = this._boss;
        for (var i = 0; i < 9; i++) {
            GWAssets.burst('explode', this._fxNode,
                b.x + (Math.random() - 0.5) * b.w,
                b.y + (Math.random() - 0.5) * b.h,
                { scale: 1.1 + Math.random() });
        }
        this._score += 2000 * this._stage;
        this._runBosses++;
        this._gainRunCoins(GWProfile.COIN_BOSS_MUL * this._stage);
        GWProfile.missionProgress('boss', 1);
        b.remove();
        this._boss = null;
        GalaxyWingSoundEngine.playExplodeBig();

        // Hạ boss KHÔNG còn đồng nghĩa với hết màn. Ở màn có boss khổng lồ, con
        // boss nằm ở đợt ÁP CHÓT và sau nó còn đợt thưởng đậm — chính là thứ chủ
        // dự án yêu cầu: "giết xong boss thì có wave thưởng bắn hộp ra nhiều quà
        // hơn". Nên đi qua _endWave như mọi đợt khác, để một đường duy nhất quyết
        // định còn đợt hay hết màn (_tickWaveGap).
        this._endWave();
    },

    _clearStage: function () {
        // Thưởng coin qua màn: đi xa thêm một màn là thấy ví nhảy đáng kể.
        this._gainRunCoins(GWProfile.COIN_STAGE_MUL * this._stage);

        // Chấm sao cho màn vừa qua. Ba mức đọc được ngay không cần bảng chú
        // thích: qua được / qua mà không chết / qua mà không bị chạm. Đây cũng
        // là thứ MỞ KHOÁ màn kế trên bản đồ, nên phải ghi TRƯỚC khi ván có cơ
        // hội kết thúc ở nhánh thắng bên dưới.
        var stars = 1;
        if (!this._stageDeaths) stars = 2;
        if (!this._stageDeaths && !this._stageHits) stars = 3;
        this._stageStars = stars;
        GWProfile.setStars(this._stage, stars);

        if (this._stage >= GW_LAST_STAGE) {
            this._state = 'victory';
            GalaxyWingSoundEngine.playVictory();
            this._finishRun(true);
            this._showEndPanel(true);
            // Soak: đi hết 200 màn rồi thì quay lại màn 1 và chạy lượt nữa.
            // "Chạy nhiều lần" là yêu cầu thật — một lượt sạch chưa chứng minh
            // được gì với loại lỗi vài chục màn mới hiện một lần.
            if (gwSoak()) {
                this._soakLap = (this._soakLap || 1) + 1;
                cc.log('GW_SOAK lap done, starting lap ' + this._soakLap);
                var self = this;
                this.runAction(cc.sequence(cc.delayTime(2),
                    cc.callFunc(function () { self._restart(); })));
            }
            return;
        }
        this._state = 'stageClear';
        // Dọn sân NGAY khi boss chết, đừng đợi hai giây nữa mới dọn ở _startStage:
        // trong lúc banner ăn mừng chạy, đạn địch và lính con còn sót vẫn bay và
        // vẫn giết được người chơi. Giữ lại item rơi để còn nhặt kịp.
        this._clearField(true);
        // Phần thưởng QUA MÀN: hồi đầy máu + tặng một lớp khiên. "Nhận sau mỗi màn"
        // cho người chơi thấy công dọn hết boss được đền, và vào màn sau đỡ đuối.
        this._grantStageReward();
        GalaxyWingSoundEngine.playStageClear();

        // MỘT NHỊP THỞ trước khi bảng tổng kết đổ xuống.
        //
        // Trước đây _showStagePanel gọi thẳng ở đây, tức là viên đạn cuối vừa
        // chạm boss là cả tấm bảng phủ kín màn — bất ngờ tới mức người chơi
        // chưa kịp thấy mình vừa thắng. Cái khoảnh khắc "xong rồi" bị nuốt mất,
        // mà đó mới là phần đáng nhất của cả màn vừa chơi.
        //
        // Nên: chữ COMPLETE xanh lá hiện ra trước, súng tắt (xem _gunsHot),
        // 1,25 giây sau bảng mới lên. Đủ để đọc chữ và nhìn quả nổ cuối tan hết,
        // chưa đủ dài để thành thời gian chết.
        //
        // Chạy action trên CHÍNH layer: người chơi có thể bấm nút về sảnh ngay
        // lúc này, layer chết là action chết theo — gọi _showStagePanel lên một
        // scene đã rời là đúng đường sập "Invalid Native Object".
        this._showBanner('STAGE COMPLETE', [110, 245, 140]);
        var self = this;
        this.runAction(cc.sequence(cc.delayTime(1.25), cc.callFunc(function () {
            // Vẫn phải kiểm lại: 1,25 giây là dài, trong quãng đó người chơi có
            // thể đã bấm về sảnh (trạng thái đổi) — bật bảng tổng kết đè lên
            // popup xác nhận thoát là kẹt cứng, không nút nào ra được nữa.
            if (self._state !== 'stageClear') return;
            // Đuổi chữ COMPLETE đi trước khi bảng lên. Nó sống 110 khung (~1,83
            // giây) nên còn thừa nửa giây nữa; để nguyên thì nó nằm sau tấm bảng
            // rồi mới co lại biến mất, thành một cú giật vô cớ sau lưng bảng.
            // Hạ về 1 chứ không gỡ tay: cho nó đi qua đúng đường dọn ở
            // _updateFrame, đường đã được vá cho khỏi "gỡ hai lần".
            if (self._bannerLeft > 1) self._bannerLeft = 1;
            self._showStagePanel(stars);
        })));
    },

    /**
     * BẢNG TỔNG KẾT sau mỗi màn.
     *
     * Thay cho cái banner chạy 1,5 giây rồi tự sang màn của bản trước. Banner đó
     * có ba vấn đề, và cả ba đều lớn dần theo số màn:
     *
     *   1. Không đọc kịp. 1,5 giây cho hai dòng chữ, mà mắt người chơi lúc đó
     *      còn đang ở chỗ con boss vừa nổ. Đi 200 màn nghĩa là 200 lần bị cướp
     *      mất phần thưởng đọc.
     *   2. Không có chỗ dừng. Chơi liền một mạch 200 màn không nghỉ là mệt; mà
     *      muốn nghỉ thì chỉ còn cách thua hoặc thoát ra - hai cách đều mất mát.
     *   3. Không có chỗ chèn quảng cáo. Đây là điều chủ dự án hỏi. Quảng cáo
     *      phải rơi vào lúc người chơi đã BUÔNG TAY, không phải lúc đang né đạn.
     *
     * Bảng này giải cả ba: đứng chờ người chơi bấm, nói rõ màn vừa rồi ăn được
     * gì, và nút NEXT chính là cửa chèn quảng cáo (xem _onStagePanel).
     *
     * Hình theo mockup pop_1 (GWPop + GW_POP.stage, GalaxyWingUi.js); hộp dò chạm của
     * nút ghi toạ độ màn, cùng khuôn với _showEndPanel.
     */
    _showStagePanel: function (stars) {
        var self = this, L = GW_POP.stage;
        var stage = this._stage;

        // Số liệu của RIÊNG màn này (xem mốc chụp ở _startStage).
        var dScore = this._score    - (this._stageScore0 || 0);
        var dCoins = this._runCoins - (this._stageCoins0 || 0);
        var dKills = this._runKills - (this._stageKills0 || 0);
        this._stagePanelCoins = dCoins;

        // Nút ULT vẽ ở z=100/101, cao hơn cả nền mờ của bảng này (z=40). Không
        // giấu đi thì nó nổi nguyên vẹn trên bảng, trông như còn bấm được.
        this._showUlt(false);

        // Mời x2 chỉ khi CÓ quảng cáo sẵn và màn này thật sự ăn được coin: mời
        // rồi bấm vào không có gì hiện ra là kiểu hỏng khiến người chơi không
        // bao giờ bấm nút đó lần thứ hai nữa. Không có nút x2 thì NEXT + LOBBY và
        // đáy khung kéo lên đúng một ô nút (GWPop dựng khung 3 khúc nên co được).
        var canDouble = (dCoins > 0) &&
            MyGameAds.getInstance().isRewardedForRewardReady();
        var D = canDouble ? 0 : L.adGap;

        // Khung + nội dung theo mockup pop_1 (GWPop, GW_POP.stage). Cả bảng nảy ra
        // từ giữa: pop.card đứng đúng tâm màn và là node duy nhất bị co giãn.
        var pop = GWPop.open(this, 40, { top: L.frame[0], bot: L.frame[1] - D,
            lamps: [L.lamps[0], L.lamps[1] - D], cap: 'fr_top_c', scrim: 175 });
        var card = pop.card;
        this._stagePanel = pop.root;

        // Danh sách "việc còn dở" của màn diễn đầu bảng. Chạm vào lúc đang diễn
        // là TUA THẲNG TỚI CUỐI chứ không phải chờ: đi 200 màn nghĩa là xem lại
        // màn diễn này 200 lần, tới lần thứ mười là người ta chỉ muốn bấm NEXT.
        this._stageAnim = [];
        this._stagePanelReady = false;

        card.setScale(0.55);
        card.runAction(cc.sequence(
            cc.scaleTo(0.24, 1).easing(cc.easeBackOut()),
            cc.callFunc(function () { card.setScale(1); })));
        this._stageAnimAdd(card, function () { card.setScale(1); });

        pop.put('t_stage', 512, L.plate[0], L.plate[1], 0, 2);
        pop.text('STAGE ' + stage, 512, L.plateTxt[0], L.plateTxt[1],
                 { outline: GWPop.INK_BLUE() });
        pop.put('t_clear', 512, L.title[0], L.title[1], 0, 2);

        // ── ba ngôi sao ──
        // Ô sao rỗng hiện sẵn từ đầu, sao ăn được thì NỆN vào ô lần lượt: mắt phải
        // kịp so "được 2, hụt 1" - chính cái hụt đó khiến người ta muốn quay lại
        // chơi màn cho đủ ba. Nện cả ba cùng lúc thì không ai đếm kịp.
        var tStar0 = 0.26;             // đợi bảng nảy xong mới nện sao đầu
        var tStarGap = 0.20;
        for (var s = 0; s < 3; s++) {
            var sp = L.stars[s];
            pop.put('star_off', sp[0], sp[1], L.star, 0, 2);
            if (s >= stars) continue;

            var star = pop.put('star', sp[0], sp[1], L.star, 0, 3);
            var sc = star.getScale();
            star.setScale(sc * 3.4);
            star.setVisible(false);
            this._slamStar(card, star, sc, tStar0 + s * tStarGap, L.star * pop.k * 0.62);
        }

        // ── ba dòng số liệu ──
        // Chữ nhãn (SCORE/ENEMIES/COINS) hiện sẵn, còn CON SỐ thì chạy từ 0 lên,
        // lần lượt từng dòng. Dòng COINS - dòng duy nhất dẫn tới cái nút x2 - chốt
        // sau cùng, đúng lúc mắt vừa rảnh.
        var rows = [
            ['target', 'SCORE',   dScore, ''],
            ['skull',  'ENEMIES', dKills, ''],
            ['coins',  'COINS',   dCoins, '']
        ];
        var tRow0 = tStar0 + Math.max(1, stars) * tStarGap + 0.14;
        var tRowGap = 0.26;
        for (var r = 0; r < rows.length; r++) {
            var ry = L.rowY[r];
            pop.put('b_row', L.row[0], ry, L.row[1], L.row[2], 1);
            pop.put(rows[r][0], L.icon[r][0], ry, L.icon[r][1], 0, 2);
            pop.text(rows[r][1], L.lbl[0], ry, L.lbl[1],
                     { ax: 0, skew: 10, outline: GWPop.INK_BLUE() });
            var pfx = rows[r][3], val = rows[r][2];
            var lv = pop.text(pfx + '0', L.val[0], ry, L.val[1],
                              { ax: 1, skew: 10, color: GWPop.GOLD(), outline: GWPop.INK_BLUE() });
            if (r === 2) this._lblStageCoins = lv;

            this._rollLabel(lv, pfx, 0, val, 14, 0.028, tRow0 + r * tRowGap,
                            r === 2);
        }
        var tDone = tRow0 + 2 * tRowGap + 14 * 0.028 + 0.12;

        // ── nút ──
        // CỠ nói lên thứ tự ưu tiên: NEXT STAGE to nhất (việc người chơi vừa thắng
        // gần như luôn muốn làm), LOBBY nhỏ và xanh - vẫn bấm được nhưng không mời
        // gọi ngang hàng với việc chơi tiếp.
        //
        // LOBBY phải nằm TRÊN CHÍNH BẢNG NÀY: listener của bảng swallowTouches và
        // `return true` ở mọi nhánh, nên nút "< LOBBY" của HUD nằm dưới lớp mờ bấm
        // không ăn (chủ dự án báo đúng chỗ này). Không được bỏ swallow — bỏ là cú
        // chạm lọt xuống game bên dưới thành phát bắn.
        var buttons = [];
        if (canDouble) {
            buttons.push(pop.button({ plate: 'ad', x: L.ad[0], y: L.ad[1], w: L.ad[2],
                hitW: L.ad[3], hitH: L.ad[4], act: 'x2',
                label: 'WATCH AD  x2 COINS', cap: L.adTxt[0], color: GWPop.GOLD(),
                outline: GWPop.INK_RED(), icon: 'film', iw: L.adTxt[1], gap: L.adTxt[2],
                shift: L.adTxt[3], maxW: L.adTxt[4] }));
        }
        buttons.push(pop.button({ plate: 'big2', x: L.next[0], y: L.next[1] - D, w: L.next[2],
            hitW: L.next[3], hitH: L.next[4], act: 'next',
            label: 'NEXT STAGE ' + (stage + 1), cap: L.nextTxt[0], color: GWPop.GOLD_DEEP(),
            outline: GWPop.INK_RED(), shift: L.nextTxt[1], maxW: 640 }));
        buttons.push(pop.button({ plate: 'sec2', x: L.lobby[0], y: L.lobby[1] - D, w: L.lobby[2],
            h: L.lobby[3], hitW: L.lobby[4], hitH: L.lobby[5], act: 'lobby',
            label: 'LOBBY', cap: L.lobbyTxt, outline: GWPop.INK_BLUE() }));

        for (var i = 0; i < buttons.length; i++) {
            // Nút chỉ hiện ra khi số liệu đã chạy xong. Không phải để bắt người
            // ta ngồi xem - chạm vào là tua thẳng tới cuối, xem _skipStagePanel
            // - mà để cái nút NEXT không nằm sẵn dưới ngón tay đúng lúc bảng
            // vừa bật ra: chạm cuối cùng của màn chơi là chạm bắn, ngón tay còn
            // đang ở đó, và nó rơi trúng nửa dưới màn hình.
            var holder = buttons[i].node;
            holder.setScale(0.001);
            holder.runAction(cc.sequence(
                cc.delayTime(tDone + i * 0.07),
                cc.scaleTo(0.16, 1).easing(cc.easeBackOut())));
            (function (hn) {
                self._stageAnimAdd(hn, function () { hn.setScale(1); });
            })(holder);
        }
        this._stageButtons = buttons;

        // Chốt "diễn xong": từ mốc này chạm mới tính là bấm nút.
        pop.root.runAction(cc.sequence(
            cc.delayTime(tDone + buttons.length * 0.07 + 0.16),
            cc.callFunc(function () { self._stagePanelReady = true; })));

        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                if (!self._stagePanelReady) { self._skipStagePanel(); return true; }
                var loc = touch.getLocation();
                for (var k = 0; k < self._stageButtons.length; k++) {
                    var bb = self._stageButtons[k];
                    if (loc.x >= bb.x && loc.x <= bb.x + bb.w &&
                        loc.y >= bb.y && loc.y <= bb.y + bb.h) {
                        self._onStagePanel(bb.act);
                        return true;
                    }
                }
                return true;   // nuốt mọi chạm khác, không cho lọt xuống game
            }
        });
        cc.eventManager.addListener(listener, pop.root);
        this._stageListener = listener;

        // Soak: không có ai ngồi bấm. Tua thẳng màn diễn rồi tự sang màn sau.
        // Đi qua ĐÚNG _onStagePanel('next') như ngón tay thật chứ không gọi tắt
        // _crossFadeTo: chỗ dễ sập nhất chính là đoạn gỡ bảng + gỡ listener, bỏ
        // qua nó thì lượt chạy tự động soi trượt đúng cái cần soi.
        if (gwSoak()) {
            pop.root.runAction(cc.sequence(
                cc.delayTime(0.5),
                cc.callFunc(function () { self._skipStagePanel(); }),
                cc.delayTime(0.4),
                cc.callFunc(function () {
                    if (self._state === 'stageClear') self._onStagePanel('next');
                })));
        }
    },

    /**
     * Ghi tên một node đang diễn, kèm CÁCH ĐẶT NÓ VỀ TRẠNG THÁI CUỐI.
     *
     * Không dùng được mẹo "chạy hết action ngay lập tức" vì cocos không có; mà
     * cũng không nên dựa vào việc action tự chạy tới đích, vì lúc tua là ta gỡ
     * action giữa chừng. Nên mỗi thứ tự khai trạng thái cuối của mình ngay tại
     * chỗ tạo ra nó - xa chỗ đó là thế nào cũng có cái bị quên.
     */
    _stageAnimAdd: function (node, fin) {
        if (!this._stageAnim) this._stageAnim = [];
        this._stageAnim.push({ n: node, f: fin });
    },

    /**
     * Tua thẳng tới cuối màn diễn của bảng tổng kết.
     *
     * Màn diễn dài khoảng 1,6 giây. Lần đầu thì đáng xem, nhưng bảng này hiện
     * ra sau MỖI màn trong 200 màn - tới lần thứ mười thì 1,6 giây đó thuần là
     * chờ. Chạm phát đầu tua hết, chạm phát sau mới là bấm nút: vẫn giữ được
     * cái lợi "nút không nằm sẵn dưới ngón tay lúc bảng vừa bật ra", mà người
     * chơi quen tay thì chỉ mất thêm đúng một cú chạm.
     */
    _skipStagePanel: function () {
        if (this._stagePanelReady) return;
        this._stagePanelReady = true;
        var a = this._stageAnim || [];
        for (var i = 0; i < a.length; i++) {
            if (a[i].n) a[i].n.stopAllActions();
            try { a[i].f(); } catch (ex) { /* node đã bị gỡ: bỏ qua */ }
        }
        this._stageAnim = [];
    },

    /**
     * Một ngôi sao NỆN xuống ô của nó.
     *
     * Ba nhịp: to gấp 3,4 lần rơi xuống hơi lố (nhỏ hơn cỡ thật), nảy lên quá
     * một chút, rồi đứng yên. Đúng ba nhịp mới ra cảm giác "va chạm"; hai nhịp
     * là trượt vào, một nhịp là hiện ra.
     *
     * Vòng sáng bung ra đặt ở nhịp CHẠM ĐẤT chứ không ở lúc bắt đầu rơi - cái
     * bung ra trước khi va thì mắt đọc thành hai sự kiện rời nhau.
     */
    _slamStar: function (parent, star, sc, delay, sw) {
        var self = this;
        var pos = star.getPosition();
        this._stageAnimAdd(star, function () {
            star.setVisible(true);
            star.setScale(sc);
        });
        star.runAction(cc.sequence(
            cc.delayTime(delay),
            cc.callFunc(function () { star.setVisible(true); }),
            cc.scaleTo(0.12, sc * 0.84),
            cc.callFunc(function () {
                GalaxyWingSoundEngine.playTierUp();
                try {
                    var ring = GWAssets.make('map_ring', { tw: sw * 1.6 });
                    ring.setPosition(pos.x, pos.y);
                    parent.addChild(ring, 4);
                    var rs = ring.getScale();
                    ring.runAction(cc.sequence(
                        cc.spawn(cc.scaleTo(0.30, rs * 2.1), cc.fadeOut(0.30)),
                        cc.removeSelf()));
                    self._stageAnimAdd(ring, function () { ring.removeFromParent(); });
                } catch (exr) { /* thiếu ảnh vòng: sao vẫn nện bình thường */ }
            }),
            cc.scaleTo(0.07, sc * 1.08),
            cc.scaleTo(0.06, sc)));
    },

    /**
     * Cho một con số BÒ từ 'from' lên 'to' trên nhãn có sẵn.
     *
     * Chạy bằng chuỗi callFunc chứ không bằng cc.ActionFloat: bản JSB này không
     * bind ActionFloat, gọi vào là ném lỗi im trong bản release. Cùng cách với
     * _playCoinDoubleFx ở bảng kết ván.
     *
     * Nhảy thẳng tới đích khi khoảng cách bằng 0 (màn không ăn được xu nào):
     * chạy 14 nhịp để hiện ra đúng số 0 đã đứng sẵn ở đó là bảng đứng hình vô cớ.
     */
    _rollLabel: function (lbl, prefix, from, to, steps, dur, delay, coinSound) {
        var fin = function () { lbl.setString(prefix + gwFmtNum(to)); lbl.setScale(1); };
        this._stageAnimAdd(lbl, fin);
        if (to === from || steps < 1) {
            lbl.runAction(cc.sequence(cc.delayTime(delay), cc.callFunc(fin)));
            return;
        }

        var span = to - from, k = 0;
        lbl.runAction(cc.sequence(
            cc.delayTime(delay),
            cc.repeat(cc.sequence(
                cc.delayTime(dur),
                cc.callFunc(function () {
                    k++;
                    lbl.setString(prefix + gwFmtNum(Math.round(from + span * (k / steps))));
                    // Kêu thưa hơn nhịp chạy: nhịp nào cũng kêu thì 14 tiếng
                    // dính vào nhau thành một tiếng rè.
                    if (coinSound && k % 4 === 0) GalaxyWingSoundEngine.playCoin();
                })
            ), steps),
            cc.callFunc(function () {
                lbl.setString(prefix + gwFmtNum(to));
                lbl.runAction(cc.sequence(
                    cc.scaleTo(0.08, 1.28).easing(cc.easeBackOut()),
                    cc.scaleTo(0.10, 1)));
            })));
    },

    /**
     * Dấu "x2" nện xuống ngay trên một nhãn rồi phình to tan đi.
     *
     * Đặt LỆCH LÊN chứ không chồng đúng chữ: chồng lên thì đúng lúc con số bắt
     * đầu bò lên, cái che nó lại chính là dấu x2 - mất luôn thứ đáng xem nhất.
     */
    _stampX2: function (lbl) {
        var parent = lbl.getParent();
        if (!parent) return;
        var pos = lbl.getPosition();

        var stamp = new ccui.Text('x2', GW_FONT_TITLE, 40);
        stamp.setAnchorPoint(cc.p(0.5, 0.5));
        stamp.setPosition(pos.x - 34, pos.y + 26);
        stamp.setColor(cc.color(255, 230, 120));
        parent.addChild(stamp, 5);
        stamp.setScale(3.0);
        stamp.runAction(cc.sequence(
            cc.scaleTo(0.14, 1).easing(cc.easeBackIn()),
            cc.delayTime(0.16),
            cc.spawn(cc.scaleTo(0.22, 2.0), cc.fadeOut(0.22)),
            cc.removeSelf()));
        GalaxyWingSoundEngine.playTierUp();
    },

    /**
     * Bấm nút trên bảng tổng kết.
     *
     * ĐÂY LÀ CHỖ CHÈN QUẢNG CÁO. Chiếu SAU khi bảng đã gỡ và TRƯỚC khi màn sau
     * dựng lên: chiếu trước khi gỡ bảng thì lúc quảng cáo đóng người chơi nhìn
     * lại đúng cái bảng vừa bấm, tưởng bấm hụt và bấm lần nữa.
     *
     * CasualAds.showThen giữ luật bất biến "gọi next đúng một lần" kể cả khi
     * không có quảng cáo, chiếu hỏng, hay callback đóng không bao giờ tới - nên
     * không cần cờ chống gọi hai lần ở đây, và cũng KHÔNG được thêm đường đi
     * tiếp nào khác song song với nó.
     */
    _onStagePanel: function (act) {
        if (act === 'x2') { this._doubleStageCoins(); return; }

        if (this._stageListener) {
            cc.eventManager.removeListener(this._stageListener);
            this._stageListener = null;
        }
        if (this._stagePanel) { this._stagePanel.removeFromParent(); this._stagePanel = null; }
        this._lblStageCoins = null;
        this._stageAnim = [];

        // Bỏ ván ở đây KHÔNG bị mất coin, khác với bấm "< LOBBY" giữa màn.
        // Màn vừa rồi đã đánh xong, con số COINS đang hiện ngay trên bảng: bắt
        // trả lại đúng số vừa khoe là kiểu phạt mà người chơi đọc thành lỗi.
        // _finishRun cũng ghi luôn best score / best stage nên thoát ở đây vẫn
        // được tính là đã tới màn này.
        if (act === 'lobby') {
            this._state = 'gameOver';      // chặn action còn treo dựng màn mới
            this._finishRun(false);
            this._quitToLobby();
            return;
        }

        var self = this, next = this._stage + 1;
        var go = function () {
            // Ván có thể đã kết thúc trong lúc quảng cáo chiếu (người chơi bấm
            // back cứng về sảnh chẳng hạn). Dựng màn mới lên một ván đã đóng sổ
            // là đội hình bay vào sau lưng bảng GAME OVER.
            if (self._state !== 'stageClear') return;
            self._crossFadeTo(next);
        };

        if (gwStageAdDue(this._stage)) CasualAds.showThen('gw_stage_end', go);
        else                           go();
    },

    /**
     * x2 coin của RIÊNG màn vừa qua.
     *
     * Khác _doubleRunCoins ở chỗ tiền chưa vào ví bền: giữa ván thì coin còn
     * nằm trong ví tạm _runCoins, tới _finishRun mới gửi đi. Nên ở đây chỉ cộng
     * vào ví tạm - cộng thẳng vào ví bền là ván này được tính hai lần.
     *
     * Đi qua _gainRunCoins chứ không cộng tay vào _runCoins: nhiệm vụ hàng ngày
     * 'coin' nuôi bằng hàm đó, cộng tay là phần thưởng quảng cáo không đếm.
     */
    _doubleStageCoins: function () {
        var self = this;
        var extra = this._stagePanelCoins || 0;
        if (extra <= 0) return;

        MyGameAds.getInstance().showRewardedForReward(
            function () {
                // Hạ chốt NGAY, ngoài chỗ hoãn: nó là cái khoá chống nhận hai
                // lần, mà hoãn cái khoá đi thì mở ra đúng một khe 60 ms để cú
                // bấm thứ hai lọt vào.
                self._stagePanelCoins = 0;

                // Còn lại thì hoãn: _rollLabel và _stampX2 dựng node mới, mà
                // trong callback đóng quảng cáo ngữ cảnh GL có thể chưa về.
                // Xem chú thích dài ở CasualAds.afterAd (#535).
                CasualAds.afterAd(function () {
                    if (self._leaving) return;
                    self._gainRunCoins(extra);
                    Analytics.logEvent('gw_stage_coins_doubled', 'count');

                    // Con số phải BÒ từ X lên 2X, không nhảy một phát sang số
                    // cuối. Người vừa ngồi hết một quảng cáo mà chỉ thấy chữ
                    // đứng im rồi bỗng khác đi thì không đọc ra là mình vừa đổi
                    // được cái gì - y hệt lỗi đã sửa ở bảng kết ván
                    // (_playCoinDoubleFx).
                    if (self._lblStageCoins) {
                        self._stampX2(self._lblStageCoins);
                        // _rollLabel có ghi tên vào sổ tua, nhưng tới đây sổ đó
                        // đã đóng: muốn bấm được nút x2 thì màn diễn đầu bảng
                        // phải xong từ lâu, mà xong rồi thì _skipStagePanel quay
                        // ra ngay.
                        self._rollLabel(self._lblStageCoins, '', extra, extra * 2,
                                        16, 0.035, 0.20, true);
                    } else {
                        GalaxyWingSoundEngine.playCoin();
                    }

                    // Gỡ HẲN nút x2: khỏi mảng dò chạm và khỏi màn hình. Để lại
                    // cái khung xanh là mời người chơi bấm lần nữa vào thứ không
                    // còn trả gì.
                    for (var i = 0; i < self._stageButtons.length; i++) {
                        if (self._stageButtons[i].act === 'x2') {
                            var gone = self._stageButtons.splice(i, 1)[0];
                            // Co về 0 rồi tự gỡ, không fadeOut: node chứa
                            // DrawNode, mà DrawNode trong JSB không nghe
                            // setOpacity nên khung sẽ đứng nguyên trong lúc chữ
                            // mờ đi.
                            if (gone.node) {
                                gone.node.runAction(cc.sequence(
                                    cc.scaleTo(0.16, 0.001), cc.removeSelf()));
                            }
                            break;
                        }
                    }
                });
            },
            function () { /* đóng mà chưa thưởng: coin x1 vẫn còn nguyên */ });
    },

    /**
     * Chuyển cảnh sang màn kế: kéo tối kín màn, THAY MÀN lúc tối nhất, rồi hé ra.
     *
     * Trước đây hết hai giây ăn mừng là gọi thẳng _startStage: trong đúng một
     * khung hình nền đổi hẳn chủ đề màu, sân trống bỗng đầy địch, thanh máu boss
     * biến mất. Ba thứ nhảy cùng lúc nên mắt bắt được cú giật, đọc ra là "game
     * lag" chứ không ra "sang màn mới". Che lại lúc thay cảnh là cách rẻ nhất để
     * nó liền mạch, mà tổng thời gian chờ vẫn như cũ (1.5 + 0.35 thay cho 2.0).
     *
     * cc.LayerColor chứ không cc.DrawNode vì cùng lý do với tấm cảnh báo boss:
     * DrawNode trong JSB không nghe setOpacity.
     */
    _crossFadeTo: function (next) {
        var self = this;
        var veil = new cc.LayerColor(cc.color(0, 0, 0, 0), this._W, this._H);
        veil.setPosition(0, 0);
        // Dưới bảng kết ván (40) và hộp hỏi thoát (300) — hai thứ đó phải đọc
        // được kể cả khi rơi trúng lúc chuyển cảnh — nhưng trên mọi thứ trong sân,
        // kể cả banner (25) và nút ULT (100... nút ULT vẫn nổi, xem dưới).
        this.addChild(veil, 39);
        // Nút ULT nằm ở z=100 nên tấm che không phủ được nó; giấu tay trong lúc
        // chuyển cảnh cho gọn, và BẬT LẠI TAY ngay sau khi màn mới dựng xong.
        //
        // Chú thích cũ ở đây ghi "_showUlt sẽ bật lại theo trạng thái ở khung
        // sau" - không đúng: _showUlt(true) chỉ có ở _restart (ván mới) và
        // _respawn (hồi sinh). Nên qua màn một lần là nút biến mất tới hết ván,
        // trong khi chiêu VẪN hồi và VẪN bấm được (vùng chạm không đọc cờ hiện).
        // Cả ván sau đó người chơi có chiêu mà không biết mình có.
        this._showUlt(false);
        veil.runAction(cc.sequence(
            cc.fadeTo(GW_FADE_OUT_TIME, 255),
            cc.callFunc(function () {
                // Một giây rưỡi chờ là đủ để ván kết thúc: đạn sót của trận boss
                // vẫn bay. Dựng màn mới trên một ván đã chết là đội hình bay vào
                // sau lưng bảng GAME OVER.
                if (self._state !== 'stageClear') return;
                self._startStage(next);
                self._showUlt(true);
            }),
            cc.delayTime(GW_FADE_HOLD_TIME),
            cc.fadeTo(GW_FADE_IN_TIME, 0),
            cc.removeSelf()
        ));
    },

    /** Quà qua màn: máu đầy lại + khiên mới. Gọi lúc dọn xong boss một màn. */
    _grantStageReward: function () {
        this._hp = this._maxHp;
        this._shieldLeft = GW_SHIELD_FRAMES;
        if (!this._shieldSp) {
            this._shieldSp = GWAssets.make('shield');
            this._shieldSp.setOpacity(150);
            this.addChild(this._shieldSp, 12);
        }
        this._shieldSp.setVisible(true);
        this._shieldSp.setPosition(this._px, this._py);
        GalaxyWingSoundEngine.playDroneGet();
    },

    // ── va chạm ─────────────────────────────────────────────────────

    _collide: function () {
        var i, j, b, e;

        // đạn người chơi -> địch
        for (i = this._pBullets.length - 1; i >= 0; i--) {
            b = this._pBullets[i];
            // Lưới an toàn: chỉ số i được chốt TRƯỚC vòng lặp, nên hễ thân vòng
            // lặp gọi trúng hàm nào thay mới mảng _pBullets (xem _clearField) là
            // mấy vòng còn lại đọc ra undefined rồi ném lỗi giữa update. Nhánh
            // hạ boss bên dưới đã thoát hẳn, đây là chốt chặn cho đường sau này.
            if (!b) break;
            var used = false;

            for (j = this._enemies.length - 1; j >= 0; j--) {
                e = this._enemies[j];
                if (Math.abs(b.x - e.x) > e.w * 0.5 || Math.abs(b.y - e.y) > e.h * 0.5) continue;
                // Hộp quà MIỄN NHIỄM tới khi lọt hẳn vào khung nhìn (#267).
                //
                // Anh 2026-08-31: "thùng chưa rơi ra màn hình đã bị nổ và chỉ
                // thấy vàng rơi xuống". Đúng vậy: hộp sinh ở y = H+40, còn đạn
                // thì bay tiếp lên trên mép màn và vẫn tính va chạm ở đó — nên
                // súng cuối game bắn vỡ hộp khi nó còn nằm ngoài màn, người chơi
                // chỉ thấy mưa xu từ trên trời, không thấy cái hộp nào.
                //
                // Không giấu bằng cách cho hộp sinh thấp hơn: thế thì hộp "nảy"
                // ra giữa không trung. Cho nó bất tử tới lúc cạnh trên của nó
                // chui qua mép màn là hộp luôn vỡ ở chỗ NHÌN THẤY được.
                if (e.hazard === 'crate' && e.y + e.h * 0.5 > this._H) continue;
                // Thiên thạch ăn đạn và NỨT DẦN. Năm mức vỡ của art gốc chia đều
                // theo máu còn lại, nên người chơi đọc được ngay còn phải bắn bao
                // nhiêu nữa — không có thanh máu nào cho hòn đá, vết nứt chính là
                // thanh máu. Không nháy đỏ như máy bay: đá vốn đã đỏ, tô thêm là
                // mất hẳn vết nứt vừa hiện ra.
                if (e.hazard === 'meteor') {
                    GWAssets.burst('spark', this._fxNode, b.x, b.y);
                    e.hp -= b.dmg;
                    if (e.hp <= 0) {
                        this._burstMeteor(e);
                        e.sp.removeFromParent();
                        this._enemies.splice(j, 1);
                    } else {
                        var wear = Math.min(4, Math.floor((1 - e.hp / e.maxHp) * 5));
                        if (wear !== e.wear) { e.wear = wear; GWAssets.meteorWear(e.sp, wear); }
                        GalaxyWingSoundEngine.playHit();
                    }
                    used = true;
                    break;
                }
                e.hp -= b.dmg;
                e.flash = 3;
                e.sp.setColor(cc.color(255, 105, 105));
                GWAssets.burst('spark', this._fxNode, b.x, b.y);
                if (e.hp <= 0) this._killEnemy(j, true);
                else GalaxyWingSoundEngine.playHit();
                used = true;
                break;
            }

            if (!used && this._boss && !this._boss.isEntering()) {
                var hb = this._boss.hitBox();
                if (Math.abs(b.x - hb.x) <= hb.w * 0.5 && Math.abs(b.y - hb.y) <= hb.h * 0.5) {
                    GWAssets.burst('spark', this._fxNode, b.x, b.y);
                    if (this._boss.hit(b.dmg)) {
                        // ĐÂY LÀ CHỖ SẬP GAME "chơi vài màn lại crash".
                        //
                        // _killBoss chạy tiếp xuống _clearStage -> _clearField, mà
                        // _clearField gỡ sprite mọi viên đạn rồi GÁN MỚI cả mảng
                        // _pBullets = []. Bản cũ quay về cuối vòng lặp và:
                        //   1. gỡ b.sp thêm lần nữa - node đã bị huỷ, JSB kêu
                        //      "js_cocos2dx_Node_removeFromParentAndCleanup :
                        //      Invalid Native Object" (thấy trong logcat);
                        //   2. vòng sau đọc this._pBullets[i] trên mảng RỖNG ra
                        //      undefined rồi b.x ném TypeError ngay giữa update.
                        // Chỉ số i chốt từ trước vòng lặp nên không tự sửa được.
                        //
                        // Nên dọn viên đạn TRƯỚC khi gọi _killBoss (để _clearField
                        // không gặp nó nữa), rồi thoát hẳn khỏi _collide: boss chết
                        // là sân vừa được dọn sạch, chẳng còn gì để xét va chạm.
                        b.sp.removeFromParent();
                        this._pBullets.splice(i, 1);
                        this._killBoss();
                        return;
                    }
                    GalaxyWingSoundEngine.playHit();
                    used = true;
                }
            }

            if (used) {
                b.sp.removeFromParent();
                this._pBullets.splice(i, 1);
            }
        }

        if (this._invuln > 0 || this._state === 'gameOver') return;

        // đạn địch -> người chơi
        for (i = this._eBullets.length - 1; i >= 0; i--) {
            b = this._eBullets[i];
            var dx = b.x - this._px, dy = b.y - this._py;
            if (dx * dx + dy * dy > GW_PLAYER_R * GW_PLAYER_R * 2.2) continue;
            b.sp.removeFromParent();
            this._eBullets.splice(i, 1);
            this._hurtPlayer(12);
            // Ăn xong một viên là NGHỈ luôn frame này. Trước đây vòng lặp chạy tiếp
            // qua mấy viên còn lại, mà 40 frame bất tử _hurtPlayer vừa bật thì chỉ
            // chặn từ frame sau — nên một chùm đạn dày trùm lên tàu là mất 36-48 máu
            // trong một khung hình, người chơi không kịp thấy gì đã hết nửa thanh.
            return;
        }

        // TIA LAZE -> người chơi. Chỉ ăn máu ở nhịp BẮN (beamOn === 2); nhịp nạp
        // là để đọc và né, chạm vào không mất gì — đó là cả giao kèo của đợt này.
        // Đặt sau khối _invuln ở trên nên 40 khung bất tử vẫn che, không thì đứng
        // trong tia là mất máu mỗi khung hình.
        for (j = 0; j < this._enemies.length; j++) {
            e = this._enemies[j];
            if (e.beamOn !== 2 || !e.rays) continue;
            // Nửa bề dày tia + nửa tàu. Lấy từ chiều cao THẬT của ảnh chứ không
            // gõ số: đổi gw_laser_seg.png sang tấm dày hơn là hộp va chạm tự khớp.
            var thk = (e.dir === 'x') ? GW_LASER.crossThick : GW_LASER.thick;
            var hw  = e.segH * thk * 0.5 + GW_PLAYER_R * 0.55;
            // Đổi sang hệ toạ độ CỦA TIA: `along` là quãng dọc theo tia, `perp`
            // là khoảng lệch sang bên. Trúng khi tàu nằm trong đoạn tia và lệch
            // chưa quá nửa bề dày. Làm theo góc nên tia chéo của khẩu chữ thập
            // dùng chung đúng một đoạn mã với tia dọc và tia ngang.
            for (var k = 0; k < e.rays.length; k++) {
                var ray = this._rayHit(e.x, e.y, e.rays[k]);
                var rx = this._px - e.x, ry = this._py - e.y;
                var along = rx * ray.ux + ry * ray.uy;
                if (along < 0 || along > ray.len) continue;
                var perp = -rx * ray.uy + ry * ray.ux;
                if (Math.abs(perp) >= hw) continue;
                this._hurtPlayer(GW_LASER.dmg);
                return;
            }
        }

        // đâm phải máy bay địch đang bổ nhào / lao xuống / hòn thiên thạch
        for (j = this._enemies.length - 1; j >= 0; j--) {
            e = this._enemies[j];
            // Hộp quà là món DUY NHẤT trong mảng này không hại người chơi: bay
            // xuyên qua nó không mất gì, muốn lấy quà thì phải bắn vỡ.
            if (e.hazard === 'crate') continue;
            if (e.state === 'formed' || e.state === 'entry') continue;
            if (Math.abs(e.x - this._px) > e.w * 0.5 + GW_PLAYER_R) continue;
            if (Math.abs(e.y - this._py) > e.h * 0.5 + GW_PLAYER_R) continue;
            if (e.hazard === 'meteor') {
                // Hòn đá KHÔNG vỡ khi đâm trúng — nó đi tiếp. Đây là điểm khác
                // cốt lõi so với đâm máy bay: đâm máy bay là đổi máu lấy một mạng
                // địch, đâm đá thì chỉ mất máu, không được gì.
                this._hurtPlayer(GW_METEOR.dmg);
                return;
            }
            // Ụ laze và mini-boss cũng KHÔNG chết vì bị đâm. Chúng dày máu gấp
            // hàng chục lần lính thường, cho phép đổi một cú đâm lấy một mạng thì
            // cả đợt giải được bằng cách lao thẳng vào — hỏng đúng thứ đợt này
            // muốn dạy (đọc tia mà né / gặm máu từ xa).
            if (e.state === 'turret' || e.state === 'mini') {
                this._hurtPlayer(20);
                return;
            }
            this._killEnemy(j, true);
            this._hurtPlayer(22);
            return;
        }
    },

    _killEnemy: function (idx, reward) {
        var e = this._enemies[idx];
        if (!e) return;
        // Tia laze là node RIÊNG treo cùng cha với khẩu súng, không phải con của
        // nó — gỡ khẩu súng không kéo theo tia. Buông con trỏ ngay sau khi gỡ,
        // đúng mẫu chống gỡ-hai-lần đã dùng khắp file này. Khẩu chữ thập có bốn
        // tia nên phải quét cả mảng, sót một cái là còn một vệt sáng ăn máu.
        this._dropBeams(e);
        // Hộp quà nổ ra mưa xu chứ không đi qua bảng rơi đồ thường: bảng đó bốc
        // thăm "có rơi gì không", còn hộp thì lý do tồn tại của nó là quà.
        if (e.hazard === 'crate') {
            if (reward) this._burstCrate(e);
            e.sp.removeFromParent();
            this._enemies.splice(idx, 1);
            return;
        }
        if (reward) {
            this._score += e.score;
            this._runKills++;
            GWProfile.missionProgress('kill', 1);
            // TIỀN CÔNG MỖI XÁC (#305). Trả thẳng vào ví ván, không đẻ ra vật
            // phẩm phải bay xuống nhặt. Lý do không cho rơi: mô hình đo được
            // sau #303/#304 cho thấy chỉ 7% số vàng của người chơi đến từ việc
            // bắn quái — bốn màn trong năm không trả một xu nào, cả nền kinh tế
            // dồn vào đợt hộp quà và tiền thưởng cuối màn. Nếu bù bằng cách
            // tăng tỉ lệ rơi xu thì lại phá đúng cái #303 vừa sửa (rơi quá
            // nhiều). Cho nên bù bằng dòng tiền vô hình: người chơi vẫn thấy
            // tổng coin ở bảng tổng kết màn, mà mặt sân không thêm một vật thể
            // nào. Sau thay đổi này 56% vàng đến từ bắn quái.
            this._gainRunCoins(GWProfile.coinForKill(e.type));
            GWAssets.burst('explode', this._fxNode, e.x, e.y);
            this._maybeDrop(e.x, e.y, e.type);
            GalaxyWingSoundEngine.playExplode();
        }
        e.sp.removeFromParent();
        this._enemies.splice(idx, 1);
    },

    _hurtPlayer: function (dmg) {
        // Đếm cả đòn bị khiên đỡ: sao thứ ba là "đi qua màn KHÔNG AI CHẠM VÀO
        // mình", mà khiên thì mua được bằng coin — không tính thì người có tiền
        // ăn sao dễ hơn người chơi giỏi.
        this._stageHits = (this._stageHits || 0) + 1;
        // Soak: đếm cú chạm (để phần chấm sao vẫn chạy đúng nhánh 1/2/3 sao) rồi
        // thôi. Trừ máu là lượt chạy tự động chết ở màn thứ mấy chục và không
        // bao giờ soi được tới màn 200.
        if (gwSoak()) return;
        // Khiên chặn trọn một đòn rồi tan, không trừ máu.
        if (this._shieldLeft > 0) {
            this._shieldLeft = 0;
            if (this._shieldSp) { this._shieldSp.removeFromParent(); this._shieldSp = null; }
            GalaxyWingSoundEngine.playHit();
            return;
        }
        this._hp -= dmg;
        GWAssets.burst('spark', this._fxNode, this._px, this._py, { scale: 1.6 });
        if (this._hp > 0) {
            this._invuln = 40;
            GalaxyWingSoundEngine.playPlayerHit();
            return;
        }
        this._loseLife();
    },

    _loseLife: function () {
        this._stageDeaths = (this._stageDeaths || 0) + 1;
        GWAssets.burst('explode', this._fxNode, this._px, this._py, { scale: 1.5 });
        GalaxyWingSoundEngine.playPlayerDie();

        // Chế độ thử đồ hoạ: vẫn nổ, vẫn nghe tiếng, nhưng không mất gì. Giữ nguyên
        // phần hiệu ứng để còn nhìn thấy va chạm có ăn hay không - tắt luôn cả nổ
        // thì không phân biệt được "không trúng đạn" với "trúng mà cheat đỡ".
        if (GW_CHEAT.on && GW_CHEAT.lives) {
            this._hp = this._maxHp;
            this._invuln = GW_INVULN_FRAMES;
            return;
        }

        this._lives--;

        // Chết thì tụt một bậc tiến hoá và mất một drone - đủ đau để sợ chết,
        // chưa đến mức về tay trắng phải chơi lại từ đầu.
        //
        // NHƯNG chỉ được cắt vào phần NHẶT ĐƯỢC TRONG VÁN. Phần startTier/startDrones
        // là đồ người chơi bỏ coin ra mua vĩnh viễn, tụt xuống dưới mức đó là ăn mất
        // thứ đã trả tiền: đã thấy trên máy chết một mạng ở màn 1 là TIER XX về TIER X,
        // tức là suốt phần còn lại của ván anh chơi đúng như chưa từng mua gì. Người
        // mới càng hay chết, càng thấy tiền nâng cấp bốc hơi - ngược hẳn ý "màn 1 phải
        // dễ và buff mạnh để còn muốn chơi tiếp". Nên lấy đồ đã mua làm SÀN.
        var floorTier = GWProfile.startTier();
        if (this._tier > floorTier) { this._tier--; }
        if (this._drones.length > GWProfile.startDrones()) {
            var d = this._drones.pop();
            d.sp.removeFromParent();
        }

        if (this._lives <= 0) {
            this._askRevive();
            return;
        }
        this._refreshShip();
        this._hp = this._maxHp;
        this._px = this._W * 0.5;
        this._py = this._restY();
        this._invuln = GW_INVULN_FRAMES;
    },

    /**
     * Hết mạng cuối. Mời xem quảng cáo hồi sinh trước khi chốt ván.
     *
     * Nhớ lại trạng thái đang dở (formIn / playing / bossFight...) rồi trả về đúng
     * chỗ đó: ép về 'playing' thì đội hình đang bay vào sẽ đứng chết giữa màn, còn
     * boss đang vào sân thì không bao giờ chuyển sang bossFight.
     *
     * KHÔNG còn quảng cáo chèn ở đây. Trước đây chỗ này gọi CasualAds.gameOver, mà
     * nhánh "từ chối hồi sinh" của nó đi thẳng vào roundEnded — nên bấm NO là quảng
     * cáo bật lên NGAY, cắt ngang đúng lúc người chơi đang chờ xem điểm và coin ván
     * này. Tệ hơn cái khó chịu đó: van giãn cách bên Java (minAdIntervalSeconds, đang
     * là 60) đóng dấu mốc thời gian ngay lần chiếu ĐẦU, nên cú chiếu lúc vừa chết ăn
     * luôn suất của cú bấm PLAY AGAIN — tức chỗ ta CỐ Ý đặt quảng cáo, chỗ người chơi
     * đang chờ sẵn một nhịp chuyển cảnh, thì lần nào cũng bị chặn.
     *
     * Cả ván giờ chỉ còn MỘT cú chiếu và nó nằm ở _replayFromEndPanel. Cùng khuôn với
     * Block Blast, Stack và Two Cars. (Quảng cáo qua màn ở _onStagePanel là đường
     * khác, nó vốn đã treo trên cú bấm nút rồi — đừng gộp hai chỗ đó lại.)
     *
     * Tự gọi _showRevivePopup thay vì đi qua CasualAds.gameOver: gameOver() ghép cứng
     * hai việc "mời hồi sinh" và "chiếu quảng cáo hết ván" vào một cửa, bỏ việc sau mà
     * giữ việc trước thì chỉ còn đường gọi thẳng vào nhánh trước của nó. KHÔNG chép
     * phần đếm suất hồi sinh + canh giờ sang đây; vẫn để CasualAds._playRevive lo.
     *
     * canRevive() phải hỏi TRƯỚC: hết suất hoặc kho rewarded trống thì đừng bày popup
     * ra, bấm WATCH sẽ không có gì chiếu.
     */
    _askRevive: function () {
        var self = this;
        this._preAdState = this._state;
        this._state = 'waitAd';
        this._playerSp.setVisible(false);
        this._showUlt(false);   // popup CONTINUE? nằm dưới z của nút, xem _showEndPanel

        var onRevive = function () { self._reviveRun(); };
        var onEnd    = function () { self._endRun(); };

        if (CasualAds.canRevive()) {
            this._showRevive(
                function () { CasualAds._playRevive(onRevive, onEnd); },
                onEnd);
            return;
        }
        onEnd();
    },

    /**
     * Popup CONTINUE? riêng của Galaxy Wing (mockup pop_1), thay _showRevivePopup dùng
     * chung của Popups.js: cùng luật với bản chung — KHÔNG pause director (CasualAds canh
     * giờ chờ quảng cáo bằng setTimeout), cửa sổ điếc 500 ms, chạm ra ngoài không tính là
     * bỏ cuộc, mỗi popup chỉ trả lời một lần.
     *
     * Thêm vòng ĐẾM NGƯỢC như mockup: hết giờ = NO THANKS. Khác với "chạm ra ngoài là bỏ
     * cuộc" (đoán ý người chơi), đồng hồ đứng ngay giữa popup, số to, nhìn là biết.
     * Tàu ở giữa là đúng con tàu vừa rơi (bậc hiện tại), kèm khói + tia lửa.
     */
    _showRevive: function (onYes, onNo) {
        var self = this, L = GW_POP.revive;
        var pop = GWPop.open(this, 200, { top: L.frame[0], bot: L.frame[1], lamps: L.lamps, scrim: 175 });
        pop.put('t_cont', 512, L.title[0], L.title[1], 0, 2);

        try {
            var ship = GWAssets.make(GWAssets.shipRole(this._tier), { tw: L.ship[2] * pop.k });
            ship.setPosition(pop.lx(L.ship[0]), pop.ly(L.ship[1]));
            pop.card.addChild(ship, 2);
        } catch (exS) { /* thiếu ảnh tàu: popup vẫn hỏi được */ }
        var smoke = pop.put('smoke', L.smoke[0], L.smoke[1], L.smoke[2], 0, 3);
        smoke.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.8, 170), cc.fadeTo(0.8, 255))));
        var spark = pop.put('spark', L.spark[0], L.spark[1], L.spark[2], 0, 3);
        spark.runAction(cc.repeatForever(cc.sequence(
            cc.fadeTo(0.12, 120), cc.fadeTo(0.18, 255), cc.delayTime(0.25))));

        pop.put('ring', L.ring[0], L.ring[1], L.ring[2], 0, 3);
        var left = L.secs;
        var num = pop.text('' + left, L.ring[0], L.ring[1], L.ringTxt,
                           { skew: 10, color: GWPop.GOLD(), outline: GWPop.INK_RED() });

        pop.text('WATCH A VIDEO TO REVIVE', L.sub[0], L.sub[1], L.sub[2],
                 { skew: 10, outline: GWPop.INK_BLUE() });
        pop.put('line_o', L.lines[0][0], L.lines[0][1], L.lines[2], 0, 2);
        pop.put('line_o', L.lines[1][0], L.lines[1][1], L.lines[2], 0, 2).setFlippedX(true);

        var yes = pop.button({ plate: 'redh_w', x: L.watch[0], y: L.watch[1], w: L.watch[2],
            hitW: L.watch[3], hitH: L.watch[4], act: 'yes',
            label: 'WATCH', cap: L.watchTxt[0], color: GWPop.GOLD_DEEP(), outline: GWPop.INK_RED(),
            icon: 'film', iw: L.watchTxt[1], gap: L.watchTxt[2], shift: L.watchTxt[3] });
        pop.button({ plate: 'sec3', x: L.no[0], y: L.no[1], w: L.no[2],
            hitW: L.no[3], hitH: L.no[4], act: 'no',
            label: 'NO THANKS', cap: L.noTxt, outline: GWPop.INK_BLUE() });
        pop.popIn(0.6, 0.26);
        yes.node.runAction(cc.repeatForever(cc.sequence(
            cc.scaleTo(0.45, 1.04).easing(cc.easeSineInOut()),
            cc.scaleTo(0.45, 1.0).easing(cc.easeSineInOut()))));

        // Chốt: chỉ HAI NÚT (và đồng hồ) dẫn tới đây, và chỉ một lần.
        var answered = false;
        function answer(cb) {
            if (answered) return;
            answered = true;
            pop.close();
            cb();
        }

        // Đồng hồ: mỗi giây một nhịp, số nảy một cái. Treo trên node của popup nên
        // trả lời rồi (popup gỡ) là đồng hồ chết theo, không bắn NO lần hai.
        num.runAction(cc.repeat(cc.sequence(
            cc.delayTime(1.0),
            cc.callFunc(function () {
                left--;
                if (left <= 0) { answer(onNo); return; }
                num.setString('' + left);
                num.setScale(1.3);
                num.runAction(cc.scaleTo(0.18, 1).easing(cc.easeBackOut()));
            })), L.secs));

        // Cửa sổ điếc nửa giây đầu: người chơi chết GIỮA LÚC ĐANG LIA NGÓN TAY né đạn,
        // cú vuốt kế tiếp (thuần phản xạ) rơi luôn vào đây. Date.now() để không phụ
        // thuộc scheduler.
        var deafUntil = Date.now() + 500;
        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch, event) {
                if (event && event.stopPropagation) event.stopPropagation();
                if (Date.now() < deafUntil) return true;
                var h = pop.hit(touch.getLocation());
                if (h && h.act === 'yes') answer(onYes);
                else if (h && h.act === 'no') answer(onNo);
                // Chạm ra ngoài KHÔNG tính là bỏ cuộc: đoán nhầm thành bỏ cuộc là cướp
                // mất lượt hồi sinh của người chơi.
                return true;
            }
        });
        cc.eventManager.addListener(lis, pop.root);
    },

    _endRun: function () {
        this._state = 'gameOver';
        GalaxyWingSoundEngine.playGameOver();
        this._finishRun(false);
        this._showEndPanel(false);
    },

    /**
     * Chốt sổ một ván: ghi thành tích, nuôi nhiệm vụ theo-ván, và GỬI COIN VÀO VÍ
     * NGAY (x1). Gửi ngay chứ không đợi người chơi bấm nút: thoát app ở màn kết ván
     * là chuyện thường, coin cày được mà mất thì lần sau không ai thèm cày nữa.
     * Nút "xem ads x2" ở panel chỉ CỘNG THÊM một phần bằng nữa, nên hỏng ads cũng
     * không lấy mất phần đã gửi.
     */
    _finishRun: function (won) {
        GWProfile.recordRun(this._score, this._stage, won);
        GWProfile.missionProgress('score', this._score, 'max');
        GWProfile.missionProgress('play', 1);
        // Bộ đếm thành tựu dồn cả ván rồi ghi MỘT lần ở đây, không cộng từng con
        // địch: addStat ghi thẳng localStorage, mà một ván có tới vài trăm cú hạ —
        // ghi từng cú là vài trăm lần setItem đúng lúc màn đang đông đạn nhất.
        // Đổi lại, bỏ ván giữa chừng thì mất tiến độ, y như đã mất coin ván đó.
        GWProfile.addStat('kills',  this._runKills);
        GWProfile.addStat('bosses', this._runBosses);
        GWProfile.addStat('runs',   1);
        GWProfile.addCoins(this._runCoins);
        this._doubled = false;
    },

    /**
     * Panel kết ván: điểm, coin ván này, và ba lối đi —
     *   WATCH AD x2   cộng thêm coin bằng lần nữa (chỉ hiện khi có rewarded sẵn)
     *   PLAY AGAIN    chơi lại tại chỗ
     *   LOBBY         về sảnh để tiêu coin ở màn trang bị
     *
     * Hình theo mockup pop_1 (GWPop + GW_POP.end, GalaxyWingUi.js) + một listener
     * hit-test đọc toạ độ màn.
     */
    _showEndPanel: function (won) {
        var self = this, L = GW_POP.end;

        // Nút ULT vẽ ở z=100/101, tức là CAO HƠN cả nền mờ của bảng này (z=40). Không
        // giấu đi thì nó nổi nguyên vẹn trên chữ GAME OVER, trông y như còn bấm được,
        // mà thật ra ván đã đóng sổ và vòng update đã ngừng vẽ lại mặt nút.
        this._showUlt(false);

        // Nút x2 chỉ có khi CÓ quảng cáo sẵn và ván này ăn được coin. Không có thì hai
        // nút dưới + đáy khung kéo lên đúng một ô nút, khỏi hở một mảng trống.
        var canDouble = (this._runCoins > 0) &&
            MyGameAds.getInstance().isRewardedForRewardReady();
        var D = canDouble ? 0 : L.adGap;

        var pop = GWPop.open(this, 40, { top: L.frame[0], bot: L.frame[1] - D,
            lamps: [L.lamps[0], L.lamps[1] - D], scrim: 170 });
        this._endPanel = pop.root;
        pop.put(won ? 't_victory' : 't_over', 512, L.title[0], L.title[1]);

        // ── ba hàng số liệu (mockup: icon, nhãn trắng, số vàng canh phải) ──
        var rows = [
            ['target', 'SCORE', gwFmtNum(this._score)],
            ['trophy', 'BEST',  gwFmtNum(GWProfile.best())],
            ['coins',  'COINS', '+' + gwFmtNum(this._runCoins)]
        ];
        for (var r = 0; r < rows.length; r++) {
            var ry = L.rowY[r];
            pop.put('b_row', L.row[0], ry, L.row[1], 0, 1);
            pop.put(rows[r][0], L.icon[r][0], ry, L.icon[r][1], 0, 2);
            // mockup kết ván để nhãn + số ĐỨNG (bảng qua màn thì nghiêng)
            pop.text(rows[r][1], L.lbl[0], ry, L.lbl[1], { ax: 0, outline: GWPop.INK_BLUE() });
            var v = pop.text(rows[r][2], L.val[0], ry, L.val[1],
                             { ax: 1, color: GWPop.GOLD(), outline: GWPop.INK_BLUE() });
            // Dòng coin, cập nhật được khi nhân đôi (_playCoinDoubleFx).
            if (r === 2) this._lblRunCoins = v;
        }

        // ── ba nút ──
        var buttons = [];
        if (canDouble) {
            // Nút xem quảng cáo mang icon CUỘN PHIM: nhìn là biết "bấm vào đây phải xem
            // video", không phải đọc hết chữ mới hiểu.
            buttons.push(pop.button({ plate: 'ad', x: L.ad[0], y: L.ad[1], w: L.ad[2],
                hitW: L.ad[3], hitH: L.ad[4], act: 'x2',
                label: 'WATCH AD  x2 COINS', cap: L.adTxt[0], color: GWPop.GOLD(),
                outline: GWPop.INK_RED(), icon: 'film', iw: L.adTxt[1], gap: L.adTxt[2],
                shift: L.adTxt[3], maxW: L.adTxt[4] }));
        }
        buttons.push(pop.button({ plate: 'big', x: L.again[0], y: L.again[1] - D, w: L.again[2],
            hitW: L.again[3], hitH: L.again[4], act: 'again',
            label: 'PLAY AGAIN', cap: L.againTxt[0], color: GWPop.GOLD_DEEP(),
            outline: GWPop.INK_RED(), shift: L.againTxt[1], ty: L.againTxt[2] }));
        buttons.push(pop.button({ plate: 'sec', x: L.lobby[0], y: L.lobby[1] - D, w: L.lobby[2],
            hitW: L.lobby[3], hitH: L.lobby[4], act: 'lobby',
            label: 'LOBBY', cap: L.lobbyTxt, outline: GWPop.INK_BLUE() }));
        // MỖI NÚT MỘT NODE RIÊNG đặt đúng tâm (pop.button): xem quảng cáo x2 xong gỡ
        // được đúng cái nút x2 và co nó vào giữa chính nó (_doubleRunCoins).
        this._endButtons = buttons;

        var listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (touch) {
                var loc = touch.getLocation();
                for (var k = 0; k < self._endButtons.length; k++) {
                    var b = self._endButtons[k];
                    if (loc.x >= b.x && loc.x <= b.x + b.w &&
                        loc.y >= b.y && loc.y <= b.y + b.h) {
                        self._onEndButton(b.act);
                        return true;
                    }
                }
                return true;   // nuốt mọi chạm khác, không cho lọt xuống game
            }
        });
        cc.eventManager.addListener(listener, pop.root);
        this._endListener = listener;
    },

    _onEndButton: function (act) {
        if (act === 'x2') { this._doubleRunCoins(); return; }
        // dọn listener + panel trước khi rời đi
        if (this._endListener) { cc.eventManager.removeListener(this._endListener); this._endListener = null; }
        if (this._endPanel) { this._endPanel.removeFromParent(); this._endPanel = null; }
        if (act === 'again') { this._replayFromEndPanel(); return; }
        // 'lobby' — chạy lại scene, onEnter dựng lại sảnh
        this._quitToLobby();
    },

    /**
     * Bấm PLAY AGAIN ở bảng kết ván: xin một quảng cáo chèn TRƯỚC, ván mới dựng trong
     * callback. ĐÂY là cú chiếu duy nhất của cả ván — xem _askRevive để biết vì sao nó
     * không còn nằm ở khoảnh khắc vừa chết.
     *
     * Chiếu SAU khi bảng đã gỡ (chỗ gọi ở _onEndButton dọn listener + panel trước rồi)
     * và TRƯỚC khi ván mới dựng lên, đúng lý do đã ghi ở _onStagePanel: chiếu khi bảng
     * còn trên màn thì lúc quảng cáo đóng người chơi nhìn lại đúng cái bảng vừa bấm,
     * tưởng bấm hụt và bấm thêm lần nữa.
     *
     * Đi qua CasualAds.roundEnded chứ không showThen: roundEnded là chỗ giữ nhịp chung
     * cho cả bộ game casual (ROUNDS_PER_AD), gọi thẳng showThen là game này tự tách ra
     * khỏi nhịp đó và hôm nào muốn giãn ra phải đi sửa từng game một.
     *
     * Dùng lại state 'waitAd' chứ không đặt tên mới: mọi cửa trong file đã liệt 'waitAd'
     * đứng chung nhóm với gameOver (vòng update ở _updateFrame, nút ULT, back cứng ở
     * _confirmQuitToLobby) — thêm một tên lạ là phải đi vá lại từng chỗ đó, mà bỏ sót
     * một chỗ thì ván chạy tiếp sau lưng quảng cáo.
     *
     * Ba chốt trong callback, vì quảng cáo trả lời muộn và trong lúc nó che màn thì
     * người chơi vẫn bấm được back cứng về sảnh: dựng ván mới trên một layer đã chết là
     * dựng HUD cho một cảnh không còn được vẽ nữa.
     */
    _replayFromEndPanel: function () {
        if (this._state === 'waitAd') return;   // chạm trùng lúc đang chờ
        this._state = 'waitAd';

        var self = this;
        CasualAds.roundEnded(function () {
            if (self._leaving) return;
            if (self.isRunning && !self.isRunning()) return;
            self._restart();
        });
    },

    // ── back về sảnh giữa ván ────────────────────────────────────────
    // Nút "< LOBBY" góc trên trái + phím back cứng đều đưa về sảnh Galaxy Wing,
    // KHÔNG bật popup "EXIT GAME?" (đó là _addBackButton chung, rời hẳn khỏi game).
    /**
     * Nút ULT: MÉP TRÁI, cách đáy một quãng.
     *
     * Dùng ĐÚNG khuôn của _initBackToLobby: TOUCH_ONE_BY_ONE swallowTouches sống
     * chung được với listener lái tàu (TOUCH_ALL_AT_ONCE) vì lái là theo ĐỘ DỜI —
     * một cú chạm đứng yên không đẩy tàu đi đâu cả.
     *
     * VÌ SAO DỜI KHỎI GÓC DƯỚI-PHẢI. Chỗ cũ chọn theo lý "ngón cái phải đặt sẵn ở
     * đó" — đúng với một nút bấm rời, nhưng game này lái tàu bằng cách VUỐT ở nửa
     * dưới màn hình, nên "chỗ ngón cái đặt sẵn" cũng chính là chỗ ngón cái quét
     * qua liên tục lúc né đạn. Kết quả là mất chiêu vì quẹt trúng. Bản gốc để nút
     * tròn ở mép TRÁI và cao hẳn lên khỏi đáy, tách ra khỏi vùng lái.
     */
    _initUlt: function () {
        var self = this;
        // BẰNG ĐÚNG nút bom (xem _initBomb). Trước đây 38 so với 30 vì lý "ULT
        // quan trọng hơn nên to hơn" — nghe xuôi nhưng nhìn thì ra hai nút lệch
        // cỡ, lệch cả ngôn ngữ (một cái chữ, một cái hình), đọc thành hai thứ
        // chắp vá chứ không ra một cụm điều khiển. Phân biệt bằng MÀU (lơ / cam)
        // và bằng cái vành nạp mà chỉ ULT mới có, không phân biệt bằng cỡ.
        // BẰNG ĐÚNG nút bom (xem _initBomb): phân biệt bằng icon + cái vành nạp mà
        // chỉ ULT mới có, không bằng cỡ. Bán kính = vòng thép trên mockup hud_1.
        var B = GH_BOX;
        this._ultR = Math.round(B.btnR * GH_K);
        // Tâm vòng: lề trái như khung máu (18 px mockup) + khoảng từ mép mảnh tới tâm.
        this._ultX = Math.round((18 + (B.ultC[0] - B.ult[0])) * GH_K);
        // 30% chiều cao: trên hẳn vùng vuốt lái (tàu và ngón tay quanh quẩn ở
        // 12% dưới cùng), mà vẫn trong tầm với của ngón cái khi cầm máy dọc.
        this._ultY = Math.round(this._H * 0.30);

        // _ultDn giờ là NODE chứa mảnh nút + vòng nạp (giữ tên cho _showUlt).
        this._ultDn = new cc.Node();
        this.addChild(this._ultDn, 100);

        // Khung năng lượng phủ toàn màn lúc chiêu đang chạy. Vẽ ở z=99: dưới nút
        // (nút phải đọc được để biết còn mấy giây) nhưng trên toàn bộ sân đấu.
        //
        // 05/11 anh: "Effect ulti mới rối quá, làm giống bản ban đầu đi" -> bỏ viền plasma Codex + vòng xung kích +
        // rung màn (03/11), trả về khung sáng gốc: 3 lớp dải xanh lơ ôm 4 mép, đập 5 nhịp/giây, chớp trắng-lơ 0,16 s lúc
        // bấm. Bản gốc là DrawNode vẽ lại 12 hình chữ nhật MỖI KHUNG (rác native từng làm sập máy); giờ 12 LayerColor dựng
        // một lần, mỗi khung chỉ đổi opacity. Blend mặc định của LayerColor (SRC_ALPHA, ONE_MINUS_SRC_ALPHA) cho đúng kết
        // quả DrawNode cũ (shader DrawNode nhân alpha vào màu rồi trộn ONE, ONE_MINUS_SRC_ALPHA) nên độ sáng y hệt.
        this._ultFx = new cc.Node();
        this._ultFx.setVisible(false);
        this.addChild(this._ultFx, 99);
        this._ultBands = [];
        var W = this._W, H = this._H, UL = GW_ULT_FX.layers;
        for (var li = 0; li < UL.length; li++) {
            var th = UL[li].t, rects = [[0, 0, W, th], [0, H - th, W, th], [0, 0, th, H], [W - th, 0, th, H]];
            for (var ri = 0; ri < 4; ri++) {
                var band = new cc.LayerColor(cc.color(GW_ULT_FX.col[0], GW_ULT_FX.col[1], GW_ULT_FX.col[2]),
                                             rects[ri][2], rects[ri][3]);
                band.setPosition(rects[ri][0], rects[ri][1]);
                band.setOpacity(0);
                this._ultFx.addChild(band);
                this._ultBands.push({ node: band, a: UL[li].a });
            }
        }
        var fc = GW_ULT_FX.flashCol;
        this._ultFlash = new cc.LayerColor(cc.color(fc[0], fc[1], fc[2]), W, H);
        this._ultFlash.setOpacity(0);
        this._ultFlash.setVisible(false);
        this.addChild(this._ultFlash, 98);
        this._ultFxOn = false;
        this._ultFxT = 0;

        // Mặt nút = mảnh Codex (vòng thép + tia sét + tấm "ULTIMATE"), đặt sao cho
        // TÂM VÒNG trùng (_ultX, _ultY); vòng nạp xanh là ProgressTimer kiểu tròn.
        this._ultSp = this._ghSkillSprite('ult', B.ult, B.ultC, this._ultX, this._ultY);
        this._ultDn.addChild(this._ultSp, 0);
        this._ultRing = new cc.ProgressTimer(new cc.Sprite('res/GalaxyWing/gh_ring.png'));
        this._ultRing.setType(cc.ProgressTimer.TYPE_RADIAL);
        this._ultRing.setPercentage(100);
        this._ultRing.setScale(B.ring * GH_K / Math.max(1, this._ultRing.getContentSize().width));
        this._ultRing.setPosition(this._ultX, this._ultY);
        this._ultDn.addChild(this._ultRing, 1);

        // Số giây còn lại: lệch xuống-phải tâm nút, đúng chỗ "x2" của nút bom —
        // hai nút cùng một chỗ đọc trạng thái thì mắt chỉ phải học một lần.
        this._ultLbl = this._ghCountLabel(this._ultX, this._ultY);
        this.addChild(this._ultLbl, 102);

        this._ultDrawKey = '';
        this._drawUltButton();

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                // Nút đang ẩn (bảng kết ván, hồi sinh) thì không phải nút: chạm chỗ đó
                // không được hiện câu giải thích ULT đè lên bảng.
                if (!self._ultDn || !self._ultDn.isVisible()) return false;
                var loc = t.getLocation();
                var dx = loc.x - self._ultX, dy = loc.y - self._ultY;
                // Vùng bấm rộng hơn hình vẽ 14 px: đây là nút phải bấm giữa lúc
                // đang né đạn, trượt vài pixel mà mất chiêu thì lỗi là ở cái nút.
                var rr = self._ultR + 14;
                if (dx * dx + dy * dy <= rr * rr) {
                    var why = self._ultWhyNot();
                    if (why) self._ultExplain(why);
                    else self._fireUlt();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);
    },

    /**
     * Mảnh nút kỹ năng gh_<name>: co theo bề ngang mảnh mockup, đặt sao cho tâm
     * vòng tròn trên mockup (`c`) rơi đúng (x, y) — vùng chạm đo quanh tâm đó.
     */
    _ghSkillSprite: function (name, box, c, x, y) {
        var sp = new cc.Sprite('res/GalaxyWing/gh_' + name + '.png');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(box[2] * GH_K / cs.width);
        sp.setPosition(x + (box[0] + box[2] / 2 - c[0]) * GH_K, y - (box[1] + box[3] / 2 - c[1]) * GH_K);
        return sp;
    },

    /** Nhãn đếm ("x2" của bom, số giây của ULT) lệch xuống-phải tâm nút như mockup. */
    _ghCountLabel: function (x, y) {
        var C = GH_BOX.count;
        var t = new ccui.Text('', GL_FONT_NUM, Math.round(C[2] * GH_K / GL_CAP[GL_FONT_NUM] * 10) / 10);
        t.setAnchorPoint(cc.p(0.5, 0.5));
        t.setPosition(x + C[0] * GH_K, y - C[1] * GH_K);
        if (t.enableOutline) t.enableOutline(cc.color(16, 20, 30, 255), 1);
        return t;
    },

    _showUlt: function (v) {
        if (this._ultDn)  this._ultDn.setVisible(v);
        if (this._ultSp)  this._ultSp.setVisible(v);
        if (this._ultLbl) this._ultLbl.setVisible(v);
        if (this._ultFx && !v) { this._ultFx.setVisible(false); this._ultFxOn = false; }
        if (this._ultFlash && !v) this._ultFlash.setVisible(false);
        if (this._ultWhyLbl && !v) { this._ultWhyLbl.removeFromParent(); this._ultWhyLbl = null; }
        // Nút bom đi CHUNG số phận với nút ULT: cả hai vẽ ở z=100/101, tức cao
        // hơn nền mờ của bảng kết ván (z=40) — để lại một mình quả bom nổi trên
        // chữ GAME OVER thì nó trông y như còn bấm được.
        if (this._bombDn)  this._bombDn.setVisible(v);
        if (this._bombSp)  this._bombSp.setVisible(v);
        if (this._bombLbl) this._bombLbl.setVisible(v);
    },

    /**
     * Khung năng lượng quanh màn hình trong lúc ULT chạy.
     *
     * Chiêu cũ chỉ khác ở chỗ đạn dày hơn — mà lúc đó màn hình vốn đã đầy đạn,
     * nên bấm xong không chắc chiêu đã ăn hay chưa. Bản gốc đóng nguyên một
     * khung sáng quanh mép màn hình suốt thời gian chiêu chạy: nó không che
     * chỗ nào cần nhìn (mép màn không có gì) mà lại đổi hẳn diện mạo màn hình.
     *
     * Vẽ TAY mỗi khung hình chứ không setOpacity một node dựng sẵn: trên JSB,
     * setOpacity của cc.DrawNode không đáng tin (đã dính ở mấy chỗ khác), còn
     * ở đây độ sáng phải đập theo nhịp nên đằng nào cũng phải đụng vào từng
     * khung. Bốn dải mỗi lớp, ba lớp — mười hai hình chữ nhật đặc, rẻ hơn hẳn
     * một viên đạn có sprite.
     */
    _drawUltFx: function (dt) {
        var fx = this._ultFx;
        if (!fx) return;

        if (this._ultLeft <= 0) {
            if (this._ultFxOn) {
                fx.setVisible(false);
                if (this._ultFlash) this._ultFlash.setVisible(false);
                this._ultFxOn = false;
            }
            return;
        }
        if (!this._ultFxOn) { this._ultFxOn = true; this._ultFxT = 0; fx.setVisible(true); }
        this._ultFxT += dt;
        var T = this._ultFxT, F = GW_ULT_FX;

        // Chớp trắng-lơ lúc bấm, tắt dần: báo "chiêu đã ăn" ngay khung đầu, trước cả khi loạt đạn bay tới địch.
        if (this._ultFlash) {
            if (T < F.flashT) {
                this._ultFlash.setVisible(true);
                this._ultFlash.setOpacity(Math.round(F.flashA * (1 - T / F.flashT)));
            } else if (this._ultFlash.isVisible()) {
                this._ultFlash.setVisible(false);
            }
        }

        // Nhịp đập 5 lần/giây; nửa giây cuối nhạt dần (chiêu tắt đột ngột thì người chơi vẫn bấm theo nhịp cũ và ngơ ra
        // không hiểu sao đạn thưa hẳn đi). Ba lớp dày dần vào trong, alpha tăng dần: mắt đọc ra một vệt sáng có độ dày.
        var puls = 0.62 + 0.38 * Math.sin(T * 10);
        var fade = this._ultLeft < 0.5 ? this._ultLeft / 0.5 : 1;
        for (var i = 0; i < this._ultBands.length; i++) {
            var bd = this._ultBands[i];
            bd.node.setOpacity(Math.max(0, Math.min(255, Math.round(bd.a * puls * fade))));
        }
    },

    /**
     * Cập nhật mặt nút ULT: màu (sáng = bấm được), vòng nạp (ProgressTimer tròn) và
     * số giây. Gọi mỗi khung nhưng THOÁT SỚM khi khoá trạng thái không đổi.
     */
    _drawUltButton: function () {
        if (!this._ultDn || !this._ultRing) return;

        var active = this._ultLeft > 0;
        var ready  = this._ultReady();
        var live = ready && this._ultUsable();
        var frac = (active || ready) ? 1 : 1 - this._ultCd / this._ultCdMax;
        var pct = Math.round(frac * 100);

        // Tàu lượn tới gần nút thì nút mờ đi để khỏi che thân tàu (giữ từ bản cũ).
        var dxp = this._px - this._ultX, dyp = this._py - this._ultY;
        var near = (dxp * dxp + dyp * dyp) < (this._ultR + 52) * (this._ultR + 52);
        var fade = near ? 0.38 : 1;

        var secs = Math.ceil(this._ultCd);
        var key = (active ? 'a' : (live ? 'r' : (ready ? 'w' : 'c'))) +
                  pct + '_' + secs + (near ? 'n' : '');
        if (key === this._ultDrawKey) return;
        this._ultDrawKey = key;

        var on = live || active;
        this._ultSp.setColor(on ? cc.color(255, 255, 255) : cc.color(130, 130, 145));
        this._ultSp.setOpacity(Math.round((on ? 255 : 170) * fade));
        this._ultRing.setPercentage(pct);
        this._ultRing.setColor(on ? cc.color(255, 255, 255) : cc.color(150, 160, 185));
        this._ultRing.setOpacity(Math.round((on ? 255 : 200) * fade));
        if (this._ultLbl) {
            this._ultLbl.setString((active || ready) ? '' : String(secs));
            this._ultLbl.setColor(cc.color(220, 230, 250));
            this._ultLbl.setOpacity(Math.round(255 * fade));
        }
    },

    /**
     * Nút BOM, ngay TRÊN nút ULT.
     *
     * Vì sao xếp dọc chứ không xếp ngang: nút ULT nằm ở mép trái đúng để tránh
     * vùng vuốt lái (xem _initUlt). Đặt quả bom sang BÊN PHẢI nó là đẩy một nút
     * bấm vào giữa sân — chỗ thân tàu bay qua liên tục — và lại tái diễn đúng
     * cái lỗi "mất chiêu vì quẹt trúng" hồi nút ULT còn ở góc dưới-phải. Xếp dọc
     * thì cả hai nằm chung một cột sát mép, ngón cái quét từ dưới lên là gặp,
     * mà không nút nào lấn vào đường bay.
     *
     * Bán kính BẰNG nút ULT. Bản trước để 30 so với 38 với lý "bom là món phụ" —
     * nhưng lệch cỡ không đọc ra thứ bậc, nó đọc ra hai nút của hai hệ khác nhau
     * xếp nhầm cạnh nhau. Thứ bậc đã có sẵn ở chỗ khác rồi: ULT tự nạp lại còn
     * bom thì đếm được và hết là hết.
     */
    _initBomb: function () {
        var self = this;
        var B = GH_BOX;
        this._bombR = Math.round(B.btnR * GH_K);
        this._bombX = this._ultX;
        // Tâm hai vòng cách nhau = phần mảnh ULT phía trên tâm nó + phần mảnh bom
        // phía dưới tâm nó (tấm nhãn "BOMB") + 12 px hở, đo trên mockup.
        var gap = (B.ultC[1] - B.ult[1]) + (B.bomb[1] + B.bomb[3] - B.bombC[1]) + 12;
        this._bombY = Math.round(this._ultY + gap * GH_K);

        this._bombDn = new cc.Node();
        this.addChild(this._bombDn, 100);

        this._bombSp = this._ghSkillSprite('bomb', B.bomb, B.bombC, this._bombX, this._bombY);
        this._bombDn.addChild(this._bombSp, 0);

        this._bombLbl = this._ghCountLabel(this._bombX, this._bombY);
        this.addChild(this._bombLbl, 102);

        this._bombDrawKey = '';
        this._drawBombButton();

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var loc = t.getLocation();
                var dx = loc.x - self._bombX, dy = loc.y - self._bombY;
                var rr = self._bombR + 12;
                if (dx * dx + dy * dy <= rr * rr) {
                    self._useBomb();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);
    },

    /** Lúc nào bấm bom mới ăn. Rộng hơn ULT vì bom là món CỨU NGUY. */
    _bombUsable: function () {
        var s = this._state;
        return s === 'playing' || s === 'formIn' || s === 'squad' ||
               s === 'special' || s === 'hazard' ||
               s === 'bossIntro' || s === 'bossFight';
    },

    /**
     * Cập nhật mặt nút BOM: sáng khi còn bom và đang được bấm, xám khi không;
     * nhãn "x2" đếm số bom. Thoát sớm khi hình không đổi, y như _drawUltButton.
     */
    _drawBombButton: function () {
        if (!this._bombSp) return;

        var n = this._bombs || 0;
        var live = (n > 0 && this._bombUsable());

        var dxp = this._px - this._bombX, dyp = this._py - this._bombY;
        var near = (dxp * dxp + dyp * dyp) < (this._bombR + 52) * (this._bombR + 52);
        var fade = near ? 0.38 : 1;

        var key = n + (live ? 'l' : 'd') + (near ? 'n' : '');
        if (key === this._bombDrawKey) return;
        this._bombDrawKey = key;

        this._bombSp.setColor(live ? cc.color(255, 255, 255) : cc.color(130, 130, 145));
        this._bombSp.setOpacity(Math.round((live ? 255 : 170) * fade));
        if (this._bombLbl) {
            this._bombLbl.setString('x' + n);
            this._bombLbl.setColor(live ? cc.color(255, 255, 255) : cc.color(160, 165, 185));
            this._bombLbl.setOpacity(Math.round(255 * fade));
        }
    },

    /**
     * Nổ bom: quét sạch địch VÀ đạn địch đang có trên màn.
     *
     * Chỉ ăn NỬA điểm mỗi con và KHÔNG rơi vật phẩm. Nếu bom trả đủ điểm và đủ
     * đồ thì nó thành cách chơi TỐT NHẤT — bấm một cái ăn trọn đợt, khỏi bắn —
     * và toàn bộ phần đội hình/quỹ đạo ở trên coi như vẽ cho vui. Bom phải là
     * cái phao cứu sinh, không phải cái máy gặt.
     *
     * Boss KHÔNG bị xoá, chỉ mất GW_BOMB_BOSS_DMG máu: xoá được boss bằng vật
     * phẩm thì trận boss mất nghĩa, còn không ăn thua gì thì người chơi bấm
     * nhầm lúc đánh boss là mất trắng một quả.
     */
    _useBomb: function () {
        if (!this._bombs || this._bombs <= 0) return;
        if (!this._bombUsable()) return;

        this._bombs--;
        this._bombDrawKey = '';   // ép vẽ lại huy hiệu ngay khung này

        var i, e;
        for (i = this._enemies.length - 1; i >= 0; i--) {
            e = this._enemies[i];
            // Hộp quà sống sót: nó không hại ai, mà bom nổ mất hộp thì đợt
            // thưởng biến thành đợt mất quà.
            if (e.hazard === 'crate') continue;
            if (!e.hazard) {
                this._score += Math.round(e.score * 0.5);
                this._runKills++;
                GWProfile.missionProgress('kill', 1);
            }
            GWAssets.burst('explode', this._fxNode, e.x, e.y);
            this._killEnemy(i, false);
        }

        for (i = this._eBullets.length - 1; i >= 0; i--) {
            this._eBullets[i].sp.removeFromParent();
        }
        this._eBullets = [];

        // Chớp trắng phủ màn: cái báo "đã ăn" ngay khung hình đầu. Dùng
        // cc.LayerColor chứ không cc.DrawNode vì DrawNode không nhận setOpacity
        // trên bản JSB này, mà ở đây cần đúng một cú fadeOut.
        var flash = new cc.LayerColor(cc.color(255, 238, 200, 205), this._W, this._H);
        this.addChild(flash, 30);
        flash.runAction(cc.sequence(cc.fadeOut(0.42), cc.removeSelf()));

        // Rải mấy cụm nổ to rải rác thay vì một cụm giữa màn: một cụm đọc ra
        // "có cái gì nổ ở giữa", rải ra mới đọc được thành "cả màn vừa bị quét".
        var pts = [[0.22, 0.30], [0.78, 0.34], [0.50, 0.55], [0.16, 0.68], [0.84, 0.72]];
        for (i = 0; i < pts.length; i++) {
            GWAssets.burst('explode', this._fxNode,
                           this._W * pts[i][0], this._H * pts[i][1], { scale: 2.2 });
        }

        if (this._boss && !this._boss.isEntering()) {
            if (this._boss.hit(this._boss.maxHp * GW_BOMB_BOSS_DMG)) {
                this._killBoss();
                return;
            }
        }

        this._showBanner('BOMB!', [255, 190, 90]);
        GalaxyWingSoundEngine.playExplodeBig();
    },

    _initBackToLobby: function () {
        var self = this, B = GH_BOX.lobby;
        // Vùng chạm = đúng hộp tấm LOBBY trên mockup (điểm thiết kế, y đo từ đáy).
        var bx = this._ghX(B[0]), bw = B[2] * GH_K, bh = B[3] * GH_K;
        var by = this._ghY(B[1] + B[3], false);

        this._backBtnNode = new cc.Node();
        this.addChild(this._backBtnNode, 100);
        this._ghPut(this._backBtnNode, 'lobby', B, false, 0);

        var touch = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t) {
                var loc = t.getLocation();
                var byNow = by - self._bannerH;
                if (loc.x >= bx && loc.x <= bx + bw && loc.y >= byNow && loc.y <= byNow + bh) {
                    self._confirmQuitToLobby();
                    return true;
                }
                return false;
            }
        });
        cc.eventManager.addListener(touch, this);

        var key = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    self._confirmQuitToLobby();
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(key, this);
    },

    /**
     * Hỏi lại trước khi bỏ ván đang chơi — và DỪNG game trong lúc hỏi.
     *
     * Bấm cái là bay thẳng về sảnh như bản cũ thì đắt: ván đang dở mất sạch coin,
     * mất cả tiến độ thành tựu (xem chú thích ở _endRun — cả cụm chỉ ghi MỘT lần
     * lúc hết ván). Mà nút lại nằm ngay góc trên, đúng vùng ngón cái quờ tới lúc
     * đang né đạn. Nên phải có một nhịp chặn, và nhịp đó bắt buộc phải dừng game
     * lại — không thì đứng đọc câu hỏi xong quay ra đã chết.
     *
     * Dừng bằng cc.director.pause() chứ không phải một cờ trong update(): pause
     * đứng cả ActionManager, nên hoạt ảnh nổ/xu quay cũng đứng theo. Cờ thì chỉ
     * chặn được phần logic, màn hình vẫn ngo ngoe, nhìn ra là "treo" chứ không ra
     * "tạm dừng". Ở đây pause an toàn (khác _showRevivePopup, chỗ đó cấm pause vì
     * CasualAds đếm giờ bằng setTimeout) — cửa này không đụng gì tới quảng cáo.
     */
    _confirmQuitToLobby: function () {
        if (this._leaving || this._quitAsk) return;
        // Ván đã xong (bảng kết ván đang hiện, hoặc đang treo chờ quảng cáo hồi
        // sinh): không còn gì để mất nữa, hỏi lại chỉ tổ vướng. Về thẳng, đúng như
        // nút LOBBY trên chính bảng kết ván.
        if (this._state === 'gameOver' || this._state === 'victory' || this._state === 'waitAd') {
            this._quitToLobby();
            return;
        }
        var self = this, L = GW_POP.pause;
        this._quitAsk = true;

        // z300: trên cả nút ULT (z=101) và bảng kết ván (z=40). Khung + chữ theo mockup
        // pop_1 (GWPop, GW_POP.pause). KHÔNG nảy vào: director pause ngay dưới đây nên
        // action đứng im, popIn sẽ kẹt ở cỡ nhỏ.
        var pop = GWPop.open(this, 300, { top: L.frame[0], bot: L.frame[1], lamps: L.lamps, scrim: 180 });
        var node = pop.root;

        cc.director.pause();
        GalaxyWingSoundEngine.musicHold(true);   // director dừng thì bộ lặp nhạc cũng đứng -> dừng nhạc theo

        pop.put('t_pause', 512, L.title[0], L.title[1], 0, 2);
        pop.text('LEAVE THIS RUN?', L.ask[0], L.ask[1], L.ask[2], { outline: GWPop.INK_BLUE() });
        // QUIT giờ CHỐT SỔ ván (xem close): coin nhặt được vào ví. Anh 05/11: "chơi lần đầu qua vài stage rồi nhưng
        // về sảnh coin vẫn = 50 ... ko được ghi nhận coin" — bản cũ cố ý bỏ sạch coin ván khi QUIT, nút góc trên lại
        // ghi LOBBY nên người chơi đọc là về sảnh bình thường. Hai dòng: ccui.Text không tự xuống dòng.
        var warnLines = ['COINS FROM THIS RUN', 'GO TO YOUR WALLET'];
        for (var wi = 0; wi < warnLines.length; wi++) {
            pop.text(warnLines[wi], L.warn[wi][0], L.warn[wi][1], L.warn[2],
                     { skew: 10, color: GWPop.GOLD(), outline: GWPop.INK_BLUE() });
        }

        // Dòng SOUND (anh 04/11): chạm cả dòng = bật / tắt CẢ nhạc lẫn tiếng, lưu theo máy, hộp vẫn mở.
        // Director đang pause nên không có hoạt ảnh gạt: đổi hình bật / tắt ngay.
        var S = L.snd;
        pop.put('snd_panel', S.panel[0], S.panel[1], S.panel[2], S.panel[3], 2);
        var sndPic = [pop.put('snd_spk', S.spk[0], S.spk[1], S.spk[2], 0, 3),
                      pop.put('snd_mute', S.mute[0], S.mute[1], S.mute[2], 0, 3),
                      pop.put('snd_sw_on', S.on[0], S.on[1], S.on[2], 0, 3),
                      pop.put('snd_sw_off', S.off[0], S.off[1], S.off[2], 0, 3)];
        pop.text('SOUND', S.txt[0], S.txt[1], S.txt[2], { ax: 0, skew: 10, outline: GWPop.INK_BLUE() });
        var sndOn = GalaxyWingSoundEngine.isOn('sfx') || GalaxyWingSoundEngine.isOn('music');
        var showSnd = function () {
            sndPic[0].setVisible(sndOn); sndPic[1].setVisible(!sndOn);
            sndPic[2].setVisible(sndOn); sndPic[3].setVisible(!sndOn);
        };
        showSnd();
        var sndW = S.panel[2] * 0.96 * pop.k, sndH = S.panel[3] * 0.8 * pop.k;
        var sndBox = { x: pop.sx(S.panel[0]) - sndW / 2, y: pop.sy(S.panel[1]) - sndH / 2, w: sndW, h: sndH };

        // RESUME bên trái, tay quen bấm chỗ đó nhất.
        var bRes = pop.button({ plate: 'greenh', x: L.resume[0], y: L.resume[1], w: L.resume[2],
            hitW: L.resume[3], hitH: L.resume[4], act: 'resume',
            label: 'RESUME', cap: L.resumeTxt[0], outline: GWPop.INK_GREEN(),
            icon: 'play', iw: L.resumeTxt[1], gap: L.resumeTxt[2], shift: L.resumeTxt[3] });
        var bQuit = pop.button({ plate: 'quit', x: L.quit[0], y: L.quit[1], w: L.quit[2],
            hitW: L.quit[3], hitH: L.quit[4], act: 'quit',
            label: 'QUIT', cap: L.quitTxt[0], outline: GWPop.INK_RED(),
            icon: 'exit', iw: L.quitTxt[1], gap: L.quitTxt[2], shift: L.quitTxt[3] });

        // Cửa sổ điếc, cùng lý do như popup hồi sinh: nút LOBBY nằm đúng vùng ngón
        // tay đang lia để né đạn, nên cú vuốt tiếp theo — thuần phản xạ, chưa kịp
        // đọc chữ — rất dễ rơi trúng luôn vào đây. Date.now() vì scheduler đang pause.
        var deafUntil = Date.now() + 400;
        var answered = false;

        function close(thenQuit) {
            if (answered) return;
            answered = true;
            self._quitAsk = false;
            node.removeFromParent();
            // Resume TRƯỚC runScene: runScene lúc director còn pause là scene sảnh
            // mới dựng lên nhưng scheduler đứng im — sảnh hiện ra và đơ luôn.
            cc.director.resume();
            GalaxyWingSoundEngine.musicHold(false);
            if (thenQuit) {
                // Chốt sổ như bấm LOBBY ở bảng qua màn: coin ván vào ví, best / màn xa nhất / nhiệm vụ được ghi.
                self._state = 'gameOver';      // chặn action còn treo dựng màn mới
                self._finishRun(false);
                self._quitToLobby();
            }
        }

        var lis = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,
            onTouchBegan: function (t, ev) {
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (Date.now() < deafUntil) return true;
                var tp = t.getLocation();
                if (tp.x >= sndBox.x && tp.x <= sndBox.x + sndBox.w &&
                    tp.y >= sndBox.y && tp.y <= sndBox.y + sndBox.h) {
                    sndOn = !sndOn;
                    GalaxyWingSoundEngine.setOn('sfx', sndOn);
                    GalaxyWingSoundEngine.setOn('music', sndOn);
                    showSnd();
                    if (sndOn) {
                        GalaxyWingSoundEngine.playClick();
                        // nhạc mở lại ở vol 0, lên dần khi RESUME (scheduler đang đứng)
                        GalaxyWingSoundEngine.music(self._musicNow);
                    }
                    return true;
                }
                var h = pop.hit(tp);
                if (h === bRes)  { close(false); return true; }
                if (h === bQuit) { close(true);  return true; }
                return true;   // chạm ra ngoài KHÔNG đóng: đoán nhầm ở đây là mất cả ván
            }
        });
        cc.eventManager.addListener(lis, node);

        // Back cứng lúc hộp đang mở = RESUME. Không bắt ở đây thì phím back rơi
        // xuống listener của layer, gọi lại chính hàm này và bị _quitAsk chặn —
        // tức là back thành phím chết, người chơi bấm mãi không thoát được hộp.
        // Node này là con của layer nên xử lý trước; stopPropagation chặn nốt.
        var keyLis = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code === cc.KEY.back || code === cc.KEY.backspace || code === cc.KEY.escape) {
                    close(false);
                    if (ev && ev.stopPropagation) ev.stopPropagation();
                }
            }
        });
        cc.eventManager.addListener(keyLis, node);
    },

    _quitToLobby: function () {
        if (this._leaving) return;
        this._leaving = true;
        cc.director.runScene(new GalaxyWingGameScene());
    },

    /** Xem ads nhân đôi coin ván này. Cộng thêm một phần bằng nữa vào ví. */
    _doubleRunCoins: function () {
        if (this._doubled) return;
        var self = this;
        var extra = this._runCoins;   // phần đã gửi x1; cộng thêm đúng bằng nữa
        MyGameAds.getInstance().showRewardedForReward(
            function () {
                // Hạ chốt NGAY, ngoài chỗ hoãn: _doubled là khoá chống nhận hai
                // lần, hoãn nó đi là mở ra đúng một khe 60 ms cho cú bấm thứ hai.
                self._doubled = true;
                GWProfile.addCoins(extra);

                // Phần dựng hình thì hoãn: _playCoinDoubleFx đẻ node mới, mà
                // trong callback đóng quảng cáo ngữ cảnh GL có thể chưa về.
                // Xem chú thích dài ở CasualAds.afterAd (#535).
                CasualAds.afterAd(function () {
                    if (self._leaving) return;
                    Analytics.logEvent('gw_coins_doubled', 'count');

                    // Gỡ HẲN nút x2: khỏi mảng dò chạm và khỏi màn hình. Mỗi nút
                    // đã có node riêng nên gỡ được đúng một cái.
                    for (var i = 0; i < self._endButtons.length; i++) {
                        if (self._endButtons[i].act === 'x2') {
                            var gone = self._endButtons.splice(i, 1)[0];
                            // Co về 0 rồi tự gỡ. Không fadeOut: node này chứa cả
                            // DrawNode, mà DrawNode trong JSB không nghe
                            // setOpacity nên khung sẽ đứng nguyên trong lúc chữ
                            // mờ đi.
                            if (gone.node) {
                                gone.node.runAction(cc.sequence(
                                    cc.scaleTo(0.16, 0.001),
                                    cc.removeSelf()));
                            }
                            break;
                        }
                    }

                    self._playCoinDoubleFx(extra);
                });
            },
            function () { /* đóng mà chưa thưởng: không làm gì, coin x1 vẫn còn */ });
    },

    /**
     * Cho người chơi NHÌN THẤY phần thưởng nhân đôi: dấu x2 nện xuống dòng coin
     * rồi con số bò từ X lên 2X.
     *
     * Trước đây thưởng vào ví xong chỉ setString một phát sang số cuối. Về mặt
     * số liệu là đúng, nhưng người vừa ngồi xem hết 30 giây quảng cáo thì không
     * thấy mình đổi được gì — chữ đứng im rồi bỗng khác đi, y như lúc trước.
     *
     * Chạy số bằng chuỗi callFunc chứ không bằng cc.ActionFloat: bản JSB này
     * không bind ActionFloat, gọi vào là ném lỗi im trong bản release.
     *
     * Không đụng tới ví: coin đã cộng xong từ trước khi vào đây. Cái chạy ở đây
     * thuần là con số trên màn hình, nên quảng cáo trả thưởng rồi mà người chơi
     * thoát giữa chừng hiệu ứng cũng không mất xu nào.
     */
    _playCoinDoubleFx: function (extra) {
        var lbl = this._lblRunCoins;
        if (!lbl) return;

        // Nhãn số nằm trong pop.card (GWPop) và canh PHẢI: dấu x2 đặt cùng cha, giữa chữ.
        var panel = this._endPanel ? lbl.getParent() : null;
        var pos   = lbl.getPosition();
        pos = cc.p(pos.x - lbl.getContentSize().width * lbl.getScaleX() * 0.5, pos.y);

        GalaxyWingSoundEngine.playClaim();

        // ── dấu x2 nện xuống ──
        if (panel) {
            var stamp = new ccui.Text('x2', GW_FONT_TITLE, 46);
            stamp.setAnchorPoint(cc.p(0.5, 0.5));
            stamp.setPosition(pos.x, pos.y + 4);
            stamp.setColor(cc.color(255, 230, 120));
            panel.addChild(stamp, 3);
            stamp.setScale(3.2);
            stamp.runAction(cc.sequence(
                cc.scaleTo(0.16, 1.0).easing(cc.easeBackIn()),
                cc.delayTime(0.18),
                cc.spawn(cc.scaleTo(0.22, 2.2), cc.fadeOut(0.22)),
                cc.removeSelf()));
        }

        // ── con số bò lên ──
        // 18 nhịp x 0,035s = 0,63s: đủ chậm để đọc được số đang chạy, đủ nhanh
        // để không ai phải ngồi đợi mới bấm được PLAY AGAIN.
        var steps = 18, dur = 0.035;
        var from  = extra, to = extra * 2;
        var self  = this;
        var k     = 0;
        lbl.runAction(cc.sequence(
            cc.delayTime(0.20),          // để dấu x2 nện xuống trước
            cc.repeat(cc.sequence(
                cc.delayTime(dur),
                cc.callFunc(function () {
                    k++;
                    var v = Math.round(from + (to - from) * (k / steps));
                    lbl.setString('+' + gwFmtNum(v));
                    // Xu kêu thưa hơn nhịp chạy: nhịp nào cũng kêu thì 18 tiếng
                    // dính vào nhau thành một tiếng rè.
                    if (k % 4 === 0) GalaxyWingSoundEngine.playCoin();
                })
            ), steps),
            cc.callFunc(function () {
                lbl.setString('+' + gwFmtNum(to));
                lbl.setColor(cc.color(255, 240, 170));
                // Nảy một cái ở đích cho biết "chốt rồi". setScale chứ không
                // scaleTo từ giá trị khác: nhãn này chưa từng bị co giãn nên
                // scale nền của nó đúng bằng 1.
                lbl.runAction(cc.sequence(
                    cc.scaleTo(0.10, 1.35).easing(cc.easeBackOut()),
                    cc.scaleTo(0.12, 1.0)));
                if (self._endPanel) GalaxyWingSoundEngine.playTierUp();
            })));
    },

    /**
     * Sống lại với một mạng và máu đầy. Dọn sạch đạn địch đang bay: người chơi vừa
     * chết vì màn đầy đạn, hiện lại giữa đúng cơn mưa đó là ăn cướp.
     */
    _reviveRun: function () {
        for (var i = 0; i < this._eBullets.length; i++) {
            this._eBullets[i].sp.removeFromParent();
        }
        this._eBullets = [];

        this._lives  = 1;
        this._hp     = this._maxHp;
        this._px     = this._W * 0.5;
        this._py     = this._restY();
        this._invuln = GW_INVULN_FRAMES;
        this._playerSp.setVisible(true);
        this._refreshShip();
        this._showUlt(true);

        this._state = this._preAdState;
        this._showBanner('REVIVED', [120, 255, 160]);
    },

    // ── HUD ─────────────────────────────────────────────────────────

    // ── HUD reskin: tiện ích đặt mảnh theo px mockup (GH_BOX) ───────────

    _ghX: function (xm) { return xm * GH_K; },
    /** y mockup -> y màn: cụm trên neo mép trên, cụm dưới (bottom = true) neo mép dưới. */
    _ghY: function (ym, bottom) { return bottom ? (1536 - ym) * GH_K : this._H - this._st - ym * GH_K; },

    /** Mảnh gh_<name> co theo bề ngang hộp [x, y, w, h], đặt ở tâm hộp. */
    _ghPut: function (parent, name, box, bottom, z) {
        var sp = new cc.Sprite('res/GalaxyWing/gh_' + name + '.png');
        var cs = sp.getContentSize();
        if (cs.width > 0) sp.setScale(box[2] * GH_K / cs.width);
        sp.setPosition(this._ghX(box[0] + box[2] / 2), this._ghY(box[1] + box[3] / 2, bottom));
        parent.addChild(sp, z || 0);
        return sp;
    },

    /** Chữ HUD theo cỡ chữ hoa đo trên mockup: spec = [x, y, cao chữ hoa]. */
    _ghText: function (parent, str, spec, bottom, color, anchorX, z) {
        var size = Math.max(6, Math.round(spec[2] * GH_K / GL_CAP[GL_FONT_NUM] * 10) / 10);
        var t = new ccui.Text(str, GL_FONT_NUM, size);
        t.setAnchorPoint(cc.p(anchorX === undefined ? 0.5 : anchorX, 0.5));
        t.setPosition(this._ghX(spec[0]), this._ghY(spec[1], bottom));
        if (color) t.setColor(color);
        if (t.enableShadow) t.enableShadow(cc.color(0, 0, 0, 170), cc.size(0, -1));
        parent.addChild(t, z || 3);
        return t;
    },

    /** Kẹp bề ngang chữ: dài quá `maxW` điểm thì co cả nhãn (điểm 7 chữ số, tên boss dài). */
    _ghFit: function (t, maxW) {
        var w = t.getContentSize().width;
        t.setScale(w > maxW ? maxW / w : 1);
    },

    /**
     * Thanh tiến độ 3 lớp gb_<bar>: rãnh < ruột cc.ProgressTimer (mặt cắt thẳng
     * đứng, không bo tròn đầu) < viền bạc RỖNG đè lên che mép. Cả ba cùng tâm, cùng
     * hệ số co (ảnh rãnh / ruột vẽ cùng thang với viền trong bar/mk_bar.py).
     * spec = [tâm x, tâm y, bề ngang viền] px mockup. Trả { fills: {màu: ProgressTimer} }.
     */
    _ghBar: function (parent, bar, spec, bottom, colors) {
        var x = this._ghX(spec[0]), y = this._ghY(spec[1], bottom);
        var rim = new cc.Sprite('res/GalaxyWing/gb_' + bar + '_rim.png');
        var k = spec[2] * GH_K / Math.max(1, rim.getContentSize().width);
        var trk = new cc.Sprite('res/GalaxyWing/gb_' + bar + '_track.png');
        trk.setScale(k);
        trk.setPosition(x, y);
        parent.addChild(trk, 1);
        var fills = {};
        for (var i = 0; i < colors.length; i++) {
            var pt = new cc.ProgressTimer(new cc.Sprite('res/GalaxyWing/gb_' + bar + '_fill_' + colors[i] + '.png'));
            pt.setType(cc.ProgressTimer.TYPE_BAR);
            pt.setMidpoint(cc.p(0, 0.5));
            pt.setBarChangeRate(cc.p(1, 0));
            pt.setPercentage(100);
            pt.setScale(k);
            pt.setPosition(x, y);
            parent.addChild(pt, 2);
            fills[colors[i]] = pt;
        }
        rim.setScale(k);
        rim.setPosition(x, y);
        parent.addChild(rim, 3);
        return { fills: fills };
    },

    _initHUD: function () {
        var H = this._H, B = GH_BOX;

        // ── cụm điểm góc trên-phải: tấm + số điểm + STAGE trong cùng một node,
        // để _registerTopHud kéo cả cụm xuống dưới banner một lượt.
        this._scoreNode = new cc.Node();
        this.addChild(this._scoreNode, 21);
        this._ghPut(this._scoreNode, 'score', B.score, false, 0);
        this._lblScore = this._ghText(this._scoreNode, '0', B.scoreTxt, false, cc.color(255, 226, 140));
        this._lblStage = this._ghText(this._scoreNode, '', B.stageTxt, false, cc.color(232, 238, 250));
        this._scoreShown = -1;
        this._stageShown = -1;

        // ── cụm máu góc dưới-trái: khung + thanh 3 lớp (xanh lá / đỏ cam khi
        // yếu) + nhãn loại đạn ở tấm con bên dưới. Node đã tạo ở ctor (z 20).
        this._ghPut(this._hpNode, 'hp', B.hp, true, 0);
        var hb = this._ghBar(this._hpNode, 'hp', B.hpBar, true, ['green', 'low']);
        this._hpFill = hb.fills.green;
        this._hpLow = hb.fills.low;
        this._hpLow.setVisible(false);
        this._hpShown = -1;
        this._lblTier = this._ghText(this._hpNode, '', B.weapon, true, null, 0.5, 4);
        this._refreshWeaponHud();

        // ── thanh máu BOSS: dựng sẵn một lần rồi ẩn/hiện (không dựng-gỡ mỗi
        // con boss: tạo-rồi-gỡ node là cơ hội dính lỗi gỡ hai lần đã làm sập
        // game). Khung có tấm tên phía trên, thanh 3 lớp đỏ trong lòng.
        this._bossBar = new cc.Node();
        this._bossBar.setVisible(false);
        this.addChild(this._bossBar, 21);
        this._ghPut(this._bossBar, 'boss', B.boss, false, 0);
        this._bossFill = this._ghBar(this._bossBar, 'boss', B.bossBar, false, ['red']).fills.red;
        this._bossNameLbl = this._ghText(this._bossBar, '', B.bossName, false, cc.color(255, 255, 255));
        if (this._bossNameLbl.setSkewX) this._bossNameLbl.setSkewX(10);   // chữ nghiêng như mockup
        this._bossBarOn = false;
        this._bossHpShown = -1;

        // Hàng mạng dự phòng, ngay trên khung máu (xem GW_LIFE_Y).
        this._lifeRow = new cc.Node();
        this.addChild(this._lifeRow, 21);
        this._lifeShown = null;   // null = chưa vẽ lần nào

        // Dấu hiệu bản thử đồ hoạ. Xem chú thích GW_CHEAT bên Defs: sót cờ là im
        // lặng, nên phải có thứ nhìn thấy được ngay giữa màn. Đặt giữa hàng trên,
        // giữa nút LOBBY và tấm điểm, dưới mép trên khung boss.
        if (GW_CHEAT.on) {
            var warn = new ccui.Text('CHEAT MODE', GL_FONT_NUM, 11);
            warn.setAnchorPoint(cc.p(0.5, 0.5));
            warn.setPosition(this._W * 0.5, H - this._st - 30 * GH_K);
            warn.setColor(cc.color(255, 80, 80));
            this.addChild(warn, 21);
            this._cheatLbl = warn;   // để _registerTopHud kéo xuống cùng HUD
        }
    },

    /**
     * Nhãn loại đạn đổi màu + nảy một cái khi vừa đổi loại (#306).
     *
     * Màu thì _updateHUD không đặt (nó chạy 60 lần/giây, gọi setColor mỗi khung
     * là phí); đổi loại là việc hiếm nên đặt màu tại đây, đúng lúc đổi.
     *
     * Cái nảy để mắt bắt được là NHÃN vừa đổi: cả làn đạn đổi màu cùng lúc nên
     * người chơi nhìn xuống HUD là để xác nhận, mà chữ đứng im giữa lúc màn ăn
     * đầy hiệu ứng thì không ai thấy. Dùng scaleTo chứ không phải action lặp —
     * hai nhịp rồi hết, không để lại action nào phải nhớ dừng (bài học #172).
     */
    _refreshWeaponHud: function () {
        if (!this._lblTier) return;
        var c = GW_WEAPONS[this._weapon].rgb;
        this._lblTier.setColor(cc.color(c[0], c[1], c[2]));
        this._lblTier.stopAllActions();
        this._lblTier.setScale(1);
        this._lblTier.runAction(cc.sequence(
            cc.scaleTo(0.10, 1.45),
            cc.scaleTo(0.14, 1.0)
        ));
    },

    _updateHUD: function () {
        // setString chỉ khi số ĐỔI: hàm này chạy mỗi khung, dựng lại bitmap chữ
        // sáu chục lần một giây cho một con số đứng yên là phí.
        if (this._score !== this._scoreShown) {
            this._scoreShown = this._score;
            this._lblScore.setString(gwFmtNum(this._score));
            this._ghFit(this._lblScore, 196 * GH_K);
        }
        if (this._stage !== this._stageShown) {
            this._stageShown = this._stage;
            this._lblStage.setString('STAGE ' + this._stage);
            this._ghFit(this._lblStage, 150 * GH_K);
        }
        // Một nhãn nói cả hai trục (#306): tên LOẠI trước, bậc CẤP sau, chữ lấy
        // đúng màu đạn của loại đó (đặt ở _refreshWeaponHud).
        var tier = GW_WEAPONS[this._weapon].name + '  ' + GW_TIERS[this._tier].name;
        if (tier !== this._tierShown) {
            this._tierShown = tier;
            this._lblTier.setString(tier);
        }
        this._syncLifeRow();

        // Thanh máu người chơi: ruột xanh lá, còn nửa thì đổi sang ruột đỏ cam.
        var r = Math.max(0, Math.min(1, this._hp / this._maxHp));
        if (Math.abs(r - this._hpShown) > 0.002) {
            this._hpShown = r;
            var low = r <= 0.5;
            this._hpFill.setVisible(!low);
            this._hpLow.setVisible(low);
            (low ? this._hpLow : this._hpFill).setPercentage(r * 100);
        }

        // Thanh máu boss nằm dưới hàng LOBBY / điểm (mockup hud_1); boss đậu thấp
        // hơn mép dưới khung (GW_HUD_BOTTOM) nên không đè lên nhau.
        if (this._boss && !this._boss.isEntering()) {
            if (!this._bossBarOn) {
                this._bossBarOn = true;
                this._bossHpShown = -1;
                this._bossBar.setVisible(true);
                // Tên đặt MỘT lần lúc thanh hiện ra.
                this._bossNameLbl.setString(this._boss.name());
                this._ghFit(this._bossNameLbl, 300 * GH_K);
            }
            // Ruột là ProgressTimer kiểu thanh: phần bên phải mất hẳn, mặt cắt
            // thẳng đứng — đọc ra "ống vơi dần", không phải "thanh ngắn lại".
            var hr = Math.max(0, Math.min(1, this._boss.hpRatio()));
            if (Math.abs(hr - this._bossHpShown) > 0.002) {
                this._bossHpShown = hr;
                this._bossFill.setPercentage(hr * 100);
            }
        } else if (this._bossBarOn) {
            this._bossBarOn = false;
            this._bossBar.setVisible(false);
        }
    },

    /**
     * Vẽ lại hàng mạng dự phòng — mỗi mạng một con tàu nhỏ, đúng quy ước máy
     * thùng (1UP là con tàu chứ không phải chữ số), giống ô `lives` bên màn
     * trang bị.
     *
     * `_updateHUD` chạy mỗi khung, nên hàm này phải TỰ CHẶN: dựng lại năm cái
     * sprite sáu chục lần một giây thì vừa phí vừa làm hàng icon nhấp nháy.
     * `_lifeShown` nhớ con số đã vẽ, khác mới dựng lại.
     *
     * Icon lấy tàu bậc 0 chứ không theo bậc đang chơi: bậc lên xuống liên tục
     * trong ván, bám theo là hàng icon cứ dựng lại giữa lúc đang bắn. Đây là
     * đồng hồ đếm mạng, không phải chỗ khoe súng.
     */
    _syncLifeRow: function () {
        if (!this._lifeRow) return;
        var cheat = !!(GW_CHEAT.on && GW_CHEAT.lives);
        var n = cheat ? -1 : Math.max(0, this._lives);
        if (n === this._lifeShown) return;
        this._lifeShown = n;

        this._lifeRow.removeAllChildren();
        var step = GW_LIFE_TW + GW_LIFE_GAP;

        // Vẽ từng icon khi còn vừa thanh máu; quá thì thu về "1 icon xN".
        // Chữ thuần ASCII — Orbitron không có ký tự vô cực, đặt vào là ra ô
        // vuông trắng (đã dính một lần với dấu sao U+2605).
        var icons = (cheat || n > GW_LIFE_MAX_ICON) ? 1 : n;
        for (var i = 0; i < icons; i++) {
            var sp = GWAssets.make(GWAssets.shipRole(0), { tw: GW_LIFE_TW });
            // Đứng yên: HUD mà nhấp nháy sáu khung một vòng thì mắt cứ bị kéo
            // xuống góc trái giữa lúc đang phải nhìn đạn.
            sp.stopAllActions();
            sp.setPosition(GW_HPBAR_X + GW_LIFE_TW * 0.5 + i * step, GW_LIFE_Y);
            this._lifeRow.addChild(sp);
        }

        var tail = cheat ? 'UNLIMITED' : (n > GW_LIFE_MAX_ICON ? 'x' + n : '');
        if (tail) {
            var lbl = new ccui.Text(tail, GW_FONT, 10);
            lbl.setAnchorPoint(cc.p(0, 0.5));
            lbl.setPosition(GW_HPBAR_X + GW_LIFE_TW + GW_LIFE_GAP + 2, GW_LIFE_Y);
            lbl.setColor(cheat ? cc.color(255, 80, 80) : cc.color(200, 225, 255));
            this._lifeRow.addChild(lbl);
        }
    },

    /**
     * Chữ báo giữa màn. `sub` là dòng phụ nhỏ hơn nằm ngay dưới, có thể bỏ trống.
     *
     * Hai dòng nằm chung MỘT node bọc để cả cụm cùng bật ra rồi cùng lún lại —
     * chạy hai action riêng thì hai dòng lệch nhịp nhau, nhìn ra là hai cái chữ
     * chứ không phải một cái nhãn.
     */
    /**
     * Báo MÀN (đợt 1 của mỗi màn): tấm vàng có cánh gh_stage, khác hẳn băng thép
     * gh_banner của từng đợt — chủ dự án: "nhãn stage nên khác nhãn wave". Chữ STAGE n
     * vàng trong lòng tấm, "WAVE 1/7" ở băng phụ; đợt đầu là đợt đặc biệt (laser,
     * thiên thạch...) thì dòng chỉ dẫn của nó nằm thêm một dòng dưới tấm.
     * Dùng chung đời sống với _showBanner (this._banner + _bannerLeft) nên đường dọn
     * ở _updateFrame và các chỗ đuổi băng sớm vẫn đúng.
     */
    _showStageBanner: function (stage, sub, extra) {
        if (this._banner) this._banner.removeFromParent();
        this._banner = new cc.Node();
        this._banner.setPosition(this._W * 0.5, this._H * 0.56);
        this.addChild(this._banner, 25);

        var B = GH_BOX, bw = 440, k = bw / B.stage[0];
        var plate = new cc.Sprite('res/GalaxyWing/gh_stage.webp');
        plate.setScale(bw / Math.max(1, plate.getContentSize().width));
        this._banner.addChild(plate, 0);

        var M = B.stageMain, S = B.stageSub;
        var t1 = new ccui.Text('STAGE ' + stage, GL_FONT_NUM, Math.round(M[2] * k / GL_CAP[GL_FONT_NUM]));
        t1.setAnchorPoint(cc.p(0.5, 0.5));
        t1.setPosition(0, (B.stage[1] / 2 - M[1]) * k);
        t1.setColor(cc.color(255, 226, 92));
        if (t1.enableOutline) t1.enableOutline(cc.color(70, 34, 4, 255), 2);
        if (t1.enableShadow) t1.enableShadow(cc.color(0, 0, 0, 200), cc.size(0, -2));
        var w1 = t1.getContentSize().width;
        if (w1 > M[3] * k) t1.setScale(M[3] * k / w1);
        this._banner.addChild(t1, 1);

        if (sub) {
            var t2 = new ccui.Text(sub, GL_FONT_NUM, Math.round(S[2] * k / GL_CAP[GL_FONT_NUM] * 10) / 10);
            t2.setAnchorPoint(cc.p(0.5, 0.5));
            t2.setPosition(0, (B.stage[1] / 2 - S[1]) * k);
            t2.setColor(cc.color(235, 242, 255));
            var w2 = t2.getContentSize().width;
            if (w2 > S[3] * k) t2.setScale(S[3] * k / w2);
            this._banner.addChild(t2, 1);
        }
        if (extra) {
            var t3 = new ccui.Text(extra, GL_FONT_TXT, Math.round(B.bannerSub[2] * k / GL_CAP[GL_FONT_TXT] * 10) / 10);
            t3.setAnchorPoint(cc.p(0.5, 1));
            t3.setPosition(0, -(B.stage[1] / 2 + 6) * k);
            t3.setColor(cc.color(255, 236, 160));
            if (t3.enableOutline) t3.enableOutline(cc.color(6, 22, 48, 255), 2);
            var w3 = t3.getContentSize().width;
            if (w3 > 800 * k) t3.setScale(800 * k / w3);
            this._banner.addChild(t3, 1);
        }
        // vào mạnh hơn băng đợt: phóng từ to xuống (đập vào màn) rồi nảy nhẹ
        this._banner.setScale(1.6);
        this._banner.runAction(cc.sequence(
            cc.scaleTo(0.16, 0.94).easing(cc.easeIn(2)), cc.scaleTo(0.10, 1.0)));
        this._bannerLeft = GW_BANNER_FRAMES + 20;
    },

    _showBanner: function (text, rgb, sub) {
        if (this._banner) this._banner.removeFromParent();
        this._banner = new cc.Node();
        this._banner.setPosition(this._W * 0.5, this._H * 0.55);
        this.addChild(this._banner, 25);

        // Tấm băng (Codex, cùng bộ HUD) rộng 400 điểm; chữ nằm trong lòng tấm,
        // dòng phụ ở tấm con phía dưới. Tấm hơi trong để không che hẳn đạn.
        var B = GH_BOX, bw = 400, k = bw / B.banner[0];
        var plate = new cc.Sprite('res/GalaxyWing/gh_banner.png');
        plate.setScale(bw / Math.max(1, plate.getContentSize().width));
        plate.setOpacity(225);
        this._banner.addChild(plate, 0);
        var mainY = (B.banner[1] / 2 - B.bannerMain[1]) * k;
        var subY = (B.banner[1] / 2 - B.bannerSub[1]) * k;

        var t1 = new ccui.Text(text, GL_FONT_NUM, Math.round(B.bannerMain[2] * k / GL_CAP[GL_FONT_NUM]));
        t1.setAnchorPoint(cc.p(0.5, 0.5));
        t1.setPosition(0, mainY);
        t1.setColor(cc.color(rgb[0], rgb[1], rgb[2]));
        if (t1.enableShadow) t1.enableShadow(cc.color(0, 0, 0, 200), cc.size(0, -2));
        var w1 = t1.getContentSize().width, max1 = 800 * k;
        if (w1 > max1) t1.setScale(max1 / w1);
        this._banner.addChild(t1, 1);

        if (sub) {
            var t2 = new ccui.Text(sub, GL_FONT_TXT, Math.round(B.bannerSub[2] * k / GL_CAP[GL_FONT_TXT] * 10) / 10);
            t2.setAnchorPoint(cc.p(0.5, 0.5));
            t2.setPosition(0, subY);
            t2.setColor(cc.color(235, 240, 250));
            var w2 = t2.getContentSize().width, max2 = 740 * k;
            if (w2 > max2) t2.setScale(max2 / w2);
            this._banner.addChild(t2, 1);
        }
        this._banner.setScale(0.55);
        this._banner.runAction(cc.sequence(
            cc.scaleTo(0.14, 1.10), cc.scaleTo(0.10, 1.0)));
        this._bannerLeft = GW_BANNER_FRAMES;
    },

    /**
     * Kéo ngón tay để lái. Máy bay đi theo ĐỘ DỜI của ngón chứ không nhảy tới
     * đúng chỗ chạm: nhảy tới chỗ chạm thì ngón tay che mất máy bay, mà đây là
     * game phải nhìn rõ thân mình mới né được.
     */
    _initInput: function () {
        var self = this;
        cc.eventManager.addListener({
            event: cc.EventListener.TOUCH_ALL_AT_ONCE,
            onTouchesBegan: function (touches) {
                // Kết ván thì panel (_showEndPanel) lo điều hướng; bỏ qua chạm ở đây
                // để không lái máy bay đã ẩn cũng không restart lén sau lưng panel.
                if (self._state === 'gameOver' || self._state === 'victory' ||
                    self._state === 'waitAd') {
                    return;
                }
                var l = touches[0].getLocation();
                self._dragX = l.x; self._dragY = l.y;
            },
            onTouchesMoved: function (touches) {
                if (self._dragX === undefined) return;
                var l = touches[0].getLocation();
                self._px += l.x - self._dragX;
                self._py += l.y - self._dragY;
                self._dragX = l.x; self._dragY = l.y;
                self._clampPlayer();
            },
            onTouchesEnded: function () { self._dragX = undefined; }
        }, this);
    },

    _clampPlayer: function () {
        var p = GW_EDGE_PAD;
        if (this._px < p) this._px = p;
        if (this._px > this._W - p) this._px = this._W - p;
        // Sàn bay nằm TRÊN dải banner: kéo hết cỡ xuống thì tàu dừng ở mép trên
        // banner chứ không chui xuống dưới nó rồi biến mất.
        if (this._py < p + this._bannerBot) this._py = p + this._bannerBot;
        // Trần bay là nửa màn: lên cao hơn thì đâm thẳng vào đội hình, hết game.
        if (this._py > this._H * 0.5) this._py = this._H * 0.5;
    },

    _restart: function () {
        CasualAds.runStarted();   // trả lại suất hồi sinh: mỗi ván một lần

        this._clearAll();
        // Đọc lại nâng cấp: người chơi có thể vừa mua thêm ở màn trang bị.
        this._maxHp    = GWProfile.maxHp();
        this._ultCdMax = GW_ULT.cooldown * GWProfile.ultCdMul();
        this._magnetR  = GWProfile.magnetRadius();
        this._stage = 1;
        this._score = 0;
        this._lives = GWProfile.startLives();
        this._tier  = GWProfile.startTier();
        this._weapon = 0;   // ván mới luôn bắt đầu bằng BLAZE, xem ctor
        this._refreshWeaponHud();
        this._runCoins  = 0;
        this._runKills  = 0;
        this._runBosses = 0;
        // Ván mới thì chiêu đầy lại: hồi sinh xong mà nút vẫn đang đếm ngược là
        // mang hình phạt của ván trước sang ván sau.
        this._ultLeft = 0;
        this._ultCd   = 0;
        this._showUlt(true);
        for (var i = 0; i < this._drones.length; i++) this._drones[i].sp.removeFromParent();
        this._drones = [];
        this._spawnPlayer();
        this._grantStartDrones();
        this._playerSp.setVisible(true);
        this._startStage(gwStartStage(this._startAt));
    },

    /**
     * Dọn mọi vật thể bay trên sân: GỠ SPRITE trước, rồi mới rỗng mảng.
     *
     * Thứ tự đó là toàn bộ điểm của hàm này. Rỗng mảng trước là mất luôn đường
     * tới sprite — nó không còn ai tham chiếu nhưng vẫn là con của layer, nên
     * treo im giữa màn tới hết ván. Đúng lỗi "chưa clear hết thuyền, đạn".
     *
     * `keepDrops` giữ lại item đang rơi: lúc vừa hạ boss người chơi còn hai giây
     * banner để nhặt, vứt quà của họ đi thì vô lý.
     */
    _clearField: function (keepDrops) {
        var lists = [this._enemies, this._pBullets, this._eBullets];
        if (!keepDrops) lists.push(this._drops);
        for (var i = 0; i < lists.length; i++) {
            for (var j = 0; j < lists[i].length; j++) {
                // Tia laze treo ngoài sprite của khẩu súng nên phải gỡ tay, không
                // thì bom (hay boss ra) xoá sạch địch mà mấy vệt sáng vẫn nằm lại
                // giữa màn và vẫn ăn máu người chơi.
                this._dropBeams(lists[i][j]);
                if (lists[i][j].sp) lists[i][j].sp.removeFromParent();
            }
        }
        this._enemies = []; this._pBullets = []; this._eBullets = [];
        if (!keepDrops) this._drops = [];
        if (this._miniDn) this._miniDn.clear();
    },

    _clearAll: function () {
        this._clearField(false);
        if (this._boss) { this._boss.remove(); this._boss = null; }
        if (this._banner) { this._banner.removeFromParent(); this._banner = null; }
    }

    // Thành tích + ví coin nay do GWProfile lo (GalaxyWingProfile.js). GameLayer
    // chỉ gọi GWProfile.recordRun/addCoins/missionProgress, không tự nắn localStorage.
});
