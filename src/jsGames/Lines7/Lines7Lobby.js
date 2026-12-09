/**
 * Lines7Lobby.js
 * SẢNH của 7x7, dựng lại theo ảnh chụp máy thật IMG_0141.
 *
 * ══ BẢN NÀY SỬA GÌ SO VỚI BẢN CHÉP NGUYÊN ẢNH ══
 *
 * Bản trước chép IMG_0141 từng nét: năm dòng "ô vuông màu phẳng + chữ bên phải",
 * xếp từ trên xuống. Chép đúng nhưng SAI VIỆC, và chủ dự án bác đúng chỗ đó:
 *
 *  - Ảnh mẫu là màn hình NGANG của bản gốc, năm dòng lấp vừa khít. Dựng lại theo
 *    chiều DỌC thì năm ô cao 132 chỉ ăn hết 700/889 đơn vị, còn lại là một gang
 *    tay trống trơn ở đáy — thấy rõ trong ảnh chụp máy.
 *  - Năm dòng đều nhau nghĩa là KHÔNG CÓ nút chính. "Start New Game" — thứ 95%
 *    lượt mở app cần bấm — trông y hệt "Board Themes".
 *  - Ô "Resume Game" khi chưa có ván dở là một ô xám đặc to bằng nắm tay, chiếm
 *    chỗ đẹp nhất màn hình để nói "chưa có gì".
 *
 * Nên bản này giữ NGÔN NGỮ của ảnh (ô vuông màu phẳng, không bo góc, không đổ
 * bóng, không viền, đúng năm mã màu Metro trong L7_TILE) nhưng đổi BỐ CỤC sang
 * khuôn chung của các game casual khác trong repo:
 *
 *      logo "7" gốc + dòng luật chơi          ← phần đầu, lấp chỗ trống
 *      dòng RESUME kèm ảnh thu nhỏ ván dở     ← CHỈ hiện khi có ván dở
 *      nút START NEW GAME đỏ                  ← nút chính, một mình một hàng
 *      thanh điều hướng đáy: DAILY / HOME / SCORE
 *
 * Hai mục phụ tụt xuống thanh đáy thay vì chiếm hai hàng giữa màn. Đó cũng là chỗ
 * đặt chúng ở Stack và Galaxy Shooter, nên người chơi đi từ game này sang game
 * kia không phải học lại.
 *
 * ══ VÌ SAO ĐIỂM DANH VÀ NHIỆM VỤ CHUNG MỘT TRANG ══
 *
 * Chúng là cùng một việc: lý do để mở app hôm nay. Tách hai chỗ thì người chơi
 * phải đi hai lần mới biết hôm nay còn gì chưa nhận.
 *
 * ══ VÌ SAO KHÔNG CÒN POPUP ĐIỂM DANH RIÊNG ══
 *
 * Bản trước bật một popup tối, có viền, che nửa màn — thứ duy nhất trong sảnh
 * không phẳng. Nay điểm danh và nhiệm vụ là một TRANG của chính sảnh (`_page`),
 * vẽ bằng cùng bộ hàm, cùng bảng màu.
 *
 * ══ THANH ĐÁY LÀ THỨ DUY NHẤT ĐỂ ĐI LẠI ══
 *
 * Trước đây mỗi trang con có nút lùi riêng trên thanh tiêu đề, còn thanh đáy chỉ
 * vẽ ở trang menu. Thành ra vào DAILY rồi muốn sang SCORE phải lùi về menu trước —
 * hai cú bấm cho một việc, và thanh đáy biến mất đúng lúc cần nó nhất.
 *
 * Nay thanh đáy vẽ ở MỌI trang, còn nút lùi trên thanh tiêu đề bỏ hẳn. Mọi trang
 * đều cách nhau đúng một cú bấm, và tab đang mở tự sáng lên nên không lạc. Đường
 * thoát khỏi game vẫn còn nguyên ở nút back cứng của máy (popup thoát dùng chung).
 */

var Lines7Lobby = cc.Layer.extend({

    ctor: function (scene) {
        this._super();
        var size = cc.winSize;
        this._W = size.width;
        this._H = size.height;
        this._scene = scene;
        this._uiFont = L7_FONT;   // popup thoát dùng chung (Popups.js) đọc font này
        this._hit = [];

        this._base = new cc.DrawNode();
        this.addChild(this._base, -10);

        this._dn = new cc.DrawNode();
        this.addChild(this._dn, 1);
        this._txt = new cc.Node();
        this.addChild(this._txt, 2);

        // Tầng hiệu ứng NẰM NGOÀI _txt vì _txt bị xoá sạch mỗi lần _buildUI().
        // Xu bay về ví phải sống qua đúng cái lần dựng lại đó — nhận thưởng là
        // dựng lại sảnh, mà xu thì mới bay được nửa đường.
        this._fx = new cc.Node();
        this.addChild(this._fx, 5);

        Lines7SoundEngine.init();
        L7Profile.ensureMissions();

        // LUÔN mở ở HOME và ĐỨNG YÊN ở đó. Sảnh này từng có hai đời dẫn người chơi
        // sang trang điểm danh: đời đầu mở thẳng trang DAILY, đời sau vẫn mở HOME
        // nhưng tự trượt sang DAILY sau 0.45 s. Cả hai đều cùng một cái sai — màn
        // hình tự đổi dưới tay người đang nhìn. Người mở app là để bấm PLAY; trang
        // tự chạy đi chỗ khác thì cú bấm đầu tiên rơi vào trang họ không định vào,
        // và trên máy chậm thì hoạt ảnh còn nuốt luôn cú chạm.
        //
        // Việc nhắc quà giao hết cho CHẤM ĐỎ cạnh icon DAILY dưới thanh đáy: nó
        // nằm đó liên tục, không cướp màn hình, và bấm hay không là quyền người
        // chơi. Đừng dựng lại hoạt ảnh tự chuyển trang.
        this._page = 'menu';
        this._busy = false;   // đang chờ quảng cáo: chặn bấm

        // Chiều cao banner ở mép TRÊN, đơn vị thiết kế. 0 cho tới khi quảng cáo
        // về — xem onEnter. Cả sảnh đọc nó qua _contentTop() và _topBar().
        this._bannerH = 0;

        this._buildUI();
        this._initTouch();
        return true;
    },

    /**
     * ═══ BÀI HỌC GIỮ LẠI TỪ HOẠT ẢNH TỰ TRƯỢT SANG DAILY (#328, đã gỡ) ═══
     *
     * Hoạt ảnh đó không còn (xem chú thích ở ctor), nhưng cái bẫy nó vấp phải thì
     * vẫn nằm nguyên trong cocos, nên ghi lại đây cho lần sau ai đó định cho một
     * node vừa trượt ra vừa trượt vào:
     *
     * HAI cc.MoveTo CHỒNG NHAU TRÊN CÙNG MỘT NODE THÌ CỘNG NHAU, KHÔNG ĐÈ NHAU.
     * MoveBy::update cố ý chỉnh _startPosition theo _previousPosition mỗi khung
     * hình để nhiều lệnh di chuyển song song cộng dồn quãng đường. Mà pha trước
     * gần như LUÔN còn dư vài khung khi pha sau khởi động, dù hẹn giờ tính đúng:
     * Timer::update bỏ khung đầu (_elapsed == -1), ActionInterval::step cũng bỏ
     * nhịp đầu (_firstTick), và ActionManager chạy ở PRIORITY_SYSTEM tức trước hẹn
     * giờ tự đặt trong cùng khung. Phần dư đó bị cộng thêm vào SAU khi pha sau đã
     * kéo về đích, nên node đứng lệch hẳn — với easeIn(2) thì dư 2 khung là lệch
     * gần 30% chiều rộng màn. Lúc có lúc không, máy chậm hay dính hơn.
     *
     * Cách chữa đúng: mỗi pha tự huỷ sạch action cũ (stopAllActions) rồi ĐẶT CỨNG
     * điểm xuất phát của mình trước khi giao việc mới. Chữa bằng cách nới thời
     * gian pha hay đổi easing chỉ làm phần dư khó thấy trên máy đang thử, còn máy
     * 30 fps thì dư gấp đôi và lỗi quay lại y nguyên.
     */

    // ════════════════════════════════════════════════════════════════
    // KHUNG CHUNG
    // ════════════════════════════════════════════════════════════════

    _buildUI: function () {
        var th = L7Profile.theme();
        this._th = th;

        // Đặt ở đây chứ không ở ctor: đổi skin là _buildUI chạy lại, popup thoát
        // phải đổi màu theo — không thì chọn SLATE xong bấm back là bật ra một hộp
        // trắng của skin cũ.
        this._popupTheme = l7PopupTheme(th);

        this._base.clear();
        this._base.drawSolidRect(cc.p(0, 0), cc.p(this._W, this._H),
                                 cc.color(th.bg[0], th.bg[1], th.bg[2]));

        this._dn.clear();
        this._txt.removeAllChildren();
        this._hit = [];

        // Trang HOW TO PLAY dựng nội dung vào một nút riêng để cuộn được. Nút đó là
        // con TRỰC TIẾP của layer chứ không nằm trong _txt, nên _txt.removeAllChildren
        // ở trên không dọn nó — phải dọn tay, không thì đổi trang xong trang cũ vẫn
        // còn nằm đó (và vẫn cuộn được) dưới trang mới.
        if (this._helpHost)  { this._helpHost.removeFromParent();  this._helpHost = null; }
        if (this._scrollBar) { this._scrollBar.removeFromParent(); this._scrollBar = null; }
        this._scrollTrack = null;
        this._scrollMax = 0;
        this._scrollY   = 0;

        // Thanh đáy dựng TRƯỚC nội dung và dựng ở MỌI trang (xem chú thích đầu
        // file). Trước nội dung vì mọi trang phải biết đáy nằm ở đâu để chừa chỗ,
        // và _contentBot() chỉ trả lời được sau khi _navH có giá trị.
        this._navH = this._navBar();

        if      (this._page === 'daily') { this._topBar('DAILY BONUS'); this._pageDaily(); }
        else if (this._page === 'score') { this._topBar('HIGH SCORE');  this._pageScore(); }
        else if (this._page === 'help')  { this._topBar('HOW TO PLAY'); this._pageHelp(); }
        // 'HOME' chứ không phải '7x7': ba trang kia đều đặt tên theo VIỆC của trang,
        // riêng trang chính lại đề tên game — đọc thành ra không cùng một bộ. Logo
        // "7x7" vẫn nằm giữa trang (xem _pageMenu), tên game không mất đi đâu.
        else                             { this._topBar('HOME');        this._pageMenu(); }
    },

    /**
     * Thanh tiêu đề tối trên đỉnh, đúng như ảnh.
     *
     * ĐÃ CÓ LẠI MŨI TÊN GÓC TRÁI (#329), NHƯNG NÓ LÀM VIỆC KHÁC HẲN CÁI CŨ.
     *
     * Mũi tên bị gỡ hồi #293 là nút lùi TRANG: nó và tab HOME dưới đáy cùng đưa về
     * trang chủ của sảnh, hai đường về một chỗ nên phải bỏ một. Lý do đó vẫn đúng
     * và không bị lật lại.
     *
     * Mũi tên mới đưa RA KHỎI GAME, về danh sách game của app (_showExitPopup ->
     * GameUtils.backToMainScene). Trong sảnh này không có đường nào khác làm việc
     * đó bằng cách chạm — trước #329 chỉ có phím back CỨNG của máy, mà máy Android
     * đời mới mặc định điều hướng bằng cử chỉ vuốt, nên trên khá nhiều máy nút đó
     * coi như không tồn tại. Bảy game casual còn lại trong repo đều có nút này ở
     * góc trên bên trái (Onet, Stack, Block Rush, Brick Quest, Two Cars, Pocket
     * Sort, Galaxy Shooter) và đều đi qua đúng _showExitPopup, nên đặt khác chỗ
     * hay xử lý khác đi là bắt người chơi học lại cho riêng game này.
     *
     * Vẽ mũi tên trần chứ không bọc trong một ô nền như Onet: thanh này đã là một
     * dải tối đặc, thêm một ô tối nữa lên trên chỉ tạo ra một vệt mờ. Vùng chạm thì
     * rộng hơn hẳn hình vẽ (52x56, tức bằng ngón tay) — hình nhỏ mà vùng chạm nhỏ
     * theo là lỗi kinh điển ở góc màn hình.
     *
     * Tiêu đề dịch từ x=20 sang x=52 để nhường chỗ. Tên trang dài nhất là
     * 'HOW TO PLAY' (24px ≈ 143 đơn vị, kết thúc quanh 195), ví coin bắt đầu quanh
     * 420, nên vẫn còn thừa chỗ chứ không phải vừa khít.
     */
    _topBar: function (title) {
        var W = this._W, H = this._H - (this._bannerH || 0), h = 56;
        var y = H - h;

        // Dải trên đầu thanh là chỗ của BANNER (neo trên, xem onEnter). Tô nền
        // cùng màu thanh: banner là View của Android đè lên mặt GL, nó không có
        // nền của riêng nó, và quảng cáo nào cũng có lề trong suốt hai bên. Không
        // tô thì hai mép quảng cáo hở ra nền sảnh, nhìn như hình dán lệch.
        if (this._bannerH > 0)
            this._dn.drawSolidRect(cc.p(0, H), cc.p(W, this._H), cc.color(43, 43, 43));
        this._dn.drawSolidRect(cc.p(0, y), cc.p(W, H), cc.color(43, 43, 43));

        // Vạch nhấn dưới thanh: ảnh có một sợi màu mảnh ở đúng chỗ này.
        this._dn.drawSolidRect(cc.p(0, y - 3), cc.p(W, y),
                               cc.color(L7_TILE[0][0], L7_TILE[0][1], L7_TILE[0][2]));

        var cy = y + h / 2;

        // Mũi tên lùi: hai nét, chóp quay TRÁI. _chevron có sẵn quay phải nên
        // không dùng lại được — lật nó bằng r âm thì nét vẫn đúng nhưng đọc mã ra
        // ý đồ ngược, thà viết thẳng hai nét ở đây.
        var bx = 26, br = 9, bcol = cc.color(255, 255, 255);
        this._seg(bx + br * 0.45, cy + br, bx - br * 0.45, cy, 2.8, bcol);
        this._seg(bx - br * 0.45, cy, bx + br * 0.45, cy - br, 2.8, bcol);
        this._hit.push({ x: 0, y: y, w: 52, h: h, act: 'back' });

        this._label(title, 52, cy, 24, cc.color(255, 255, 255), 0);

        // Dấu bản test. Theo lối Galaxy Wing: bản lỡ lọt ra ngoài thì nhìn một cái
        // là biết, không phải đi đọc log. Đặt giữa thanh vì đó là khoảng trống duy
        // nhất còn lại giữa tiêu đề (hết quanh 195) và ví (bắt đầu quanh 420).
        if (typeof L7_CHEAT !== 'undefined' && L7_CHEAT.on)
            this._label('CHEAT', W * 0.5 + 40, cy, 15, cc.color(255, 70, 60), 0.5);

        // Ví coin ở đầu kia thanh. Đồng xu + số, không viền, không pill — pill bo
        // góc là thứ duy nhất trong bản sảnh cũ mà ảnh mẫu không có.
        //
        // Toạ độ xu lưu lại làm ĐÍCH cho xu bay: _flyCoins cần biết bay về đâu, mà
        // chỉ chỗ này mới biết ví nằm ở đâu.
        var wx = W - 22, wy = cy;
        this._walletPt = cc.p(wx, wy);
        this._coin(wx, wy, 24);
        this._label('' + L7Profile.coins(), wx - 19, cy, 19, cc.color(255, 255, 255), 1);
    },

    /**
     * Mép dưới của thanh tiêu đề — mọi trang đều bắt đầu từ đây.
     *
     * Trừ luôn chiều cao banner: cả sảnh đo chỗ trống qua đúng hàm này, nên chừa
     * chỗ ở một chỗ này là bốn trang đều tụt xuống theo, không phải đi sửa từng
     * trang.
     */
    _contentTop: function () { return this._H - (this._bannerH || 0) - 56 - 3; },

    /** Mép trên của thanh điều hướng — mọi trang đều phải dừng ở đây. */
    _contentBot: function () { return this._navH || 0; },

    /**
     * Đồng xu — icon đơn vị tiền tệ. Hình dựng trong Lines7Assets.makeCoin để sảnh
     * và bàn cờ dùng CHUNG một hình; ở đây chỉ đặt vào đúng chỗ.
     *
     * Nó là cc.Node (có sprite bên trong) chứ không phải nét vẽ, nên phải vào _txt
     * — cùng lớp với chữ, và cùng bị dọn sạch mỗi lần _buildUI. Ở trang HOW TO PLAY
     * _txt đang bị mượn tạm trỏ sang node của khung cuộn, nên xu cuộn theo nội dung
     * mà không cần biết gì thêm.
     */
    _coin: function (x, y, d) {
        var n = L7Assets.makeCoin(d);
        n.setPosition(x, y);
        this._txt.addChild(n);
        return n;
    },

    // ════════════════════════════════════════════════════════════════
    // TRANG MENU — bản dựng lại của IMG_0141
    // ════════════════════════════════════════════════════════════════

    /**
     * Dựng TỪ ĐÁY LÊN.
     *
     * Lý do: mọi thứ ở nửa dưới đều có chiều cao cố định (thanh đáy, nút chính,
     * dòng resume, dải thống kê), còn phần đầu thì co giãn được. Dựng từ trên
     * xuống thì chỗ thừa dồn hết xuống đáy — đúng cái lỗi của bản trước. Dựng từ
     * đáy lên thì chỗ thừa dồn vào phần đầu, và phần đầu là logo, càng rộng càng
     * đẹp.
     */
    _pageMenu: function () {
        var W = this._W, th = this._th;
        var ink = cc.color(th.ink[0], th.ink[1], th.ink[2]);
        var dim = cc.color(th.hud[0], th.hud[1], th.hud[2]);
        var pad = 18;

        var run = L7Profile.loadRun();

        // HẠ CỤM NÚT XUỐNG, TRẢ CHỖ CHO PHẦN ĐẦU.
        //
        // Ba đời mốc bắt đầu: "cách thanh đáy 20" (nút dính đáy, chỗ thừa dồn hết
        // lên logo), rồi "chia đôi chỗ thừa" (0.46 — cụm nút leo lên gần giữa màn).
        // Cái sau chữa được lỗi nút nằm bẹp, nhưng chữa quá tay: chỗ thừa bị cắt
        // đôi nên phần đầu chỉ còn hơn nửa cái nó cần, logo bị trần chiều cao ép
        // xuống nhỏ hơn cả nút START ngay dưới — thứ mang TÊN game lại là thứ nhẹ
        // mắt nhất trang.
        //
        // Nay khe dưới cụm nút là một khoảng CỐ ĐỊNH chứ không phải một tỉ lệ:
        // khoảng hở dưới chân nút chỉ cần đủ để nút không dính thanh đáy, quá 90
        // điểm thì thêm nữa cũng không đẹp hơn, chỉ ăn mất chỗ của logo. Máy càng
        // dài thì toàn bộ phần dôi ra càng đi hết lên phần đầu — đúng chiều mình
        // muốn. Vẫn giữ tỉ lệ 0.30 làm TRẦN TRÊN cho máy ngắn, và sàn 20 cho máy
        // ngắn đến mức chia kiểu gì cũng chật.
        //
        // Hệ quả có chủ ý: mốc này không phụ thuộc vào việc có ván dở hay không,
        // nên hàng HOW TO PLAY đứng ĐÚNG MỘT CHỖ dù có hay không có dòng RESUME —
        // cụm nút mọc lên trên chứ không trượt cả khối theo.
        var howH = 70, playH = 92, resumeH = 96, vGap = 16;
        var stackH = howH + vGap + playH + (run ? vGap + resumeH : 0);
        var freeH  = this._contentTop() - this._contentBot() - stackH;
        var y = this._contentBot() +
                Math.max(20, Math.min(90, Math.round(freeH * 0.30)));

        // ── HOW TO PLAY ────────────────────────────────────────────────
        // Đặt CUỐI danh sách nút (dựng từ đáy lên nên nó là cái dựng đầu tiên, và
        // nằm thấp nhất trên màn). Ảnh tham khảo để nó ở đầu; ở đây thì không, vì
        // đầu danh sách là chỗ của việc người chơi quay lại để làm — hướng dẫn là
        // thứ đọc đúng một lần rồi thôi.
        //
        // Nền th.cell chữ mực chứ không phải ô đỏ: cùng bộ đồ với dòng RESUME và
        // thanh điều hướng, tức là "mục phụ". Cả sảnh chỉ được có MỘT ô đỏ.
        //
        // Cao 70 chứ không 52 nữa. Dải BEST/GAMES/LINES đã rời khỏi trang này (ba
        // con số đó có nguyên một trang SCORE của riêng chúng, đọc ở hai nơi thì
        // chỉ tổ phải nhớ đồng bộ hai nơi), nên chỗ nó để lại chia hết cho ba nút.
        // Đây là trang mà 100% lượt mở app đi qua và nó chỉ có ba việc để làm —
        // nút to là thứ đáng tiêu chỗ trống nhất ở đây.
        this._tile(pad, y, 0, th.cell, W - pad * 2, howH);
        this._infoMark(pad + 34, y + howH / 2, 16, th.hud);
        this._label('HOW TO PLAY', pad + 64, y + howH / 2, 21, ink, 0);
        this._chevron(W - pad - 24, y + howH / 2, 10, th.hud);
        this._hit.push({ x: pad, y: y, w: W - pad * 2, h: howH, act: 'page:help' });
        y += howH + 16;

        // ── Nút chính: START NEW GAME ──────────────────────────────────
        // Cao 68 và một mình một hàng. Trong ảnh mẫu nó là một ô vuông y hệt bốn
        // ô kia; ở đây nó phải trông KHÁC, vì nó là việc người chơi tới đây để làm.
        this._tile(pad, y, 0, L7_TILE[0], W - pad * 2, playH);
        this._playArrow(pad + 38, y + playH / 2, 17);
        if (run) {
            // Đang có ván dở thì nút này XOÁ nó. Nói ra bằng một dòng nhỏ, vì cú
            // bấm đó không lùi lại được và hai dòng RESUME/START nằm sát nhau.
            this._label('START NEW GAME', pad + 70, y + playH / 2 + 12, 25,
                        cc.color(255, 255, 255), 0);
            this._label('REPLACES THE SAVED GAME', pad + 70, y + playH / 2 - 15, 13,
                        cc.color(255, 226, 222), 0);
        } else {
            this._label('START NEW GAME', pad + 70, y + playH / 2, 26,
                        cc.color(255, 255, 255), 0);
        }
        this._hit.push({ x: pad, y: y, w: W - pad * 2, h: playH, act: 'new' });
        y += playH + 16;

        // ── Dòng RESUME ────────────────────────────────────────────────
        // Chỉ dựng khi CÓ ván dở. Bản trước luôn dựng, và khi rỗng thì nó là một
        // ô xám đặc to bằng nắm tay nằm ở chỗ đẹp nhất màn hình để báo "không có
        // gì" — xem ảnh chụp máy.
        if (run) {
            var rh = resumeH, mb = rh - 14;
            this._tile(pad, y, 0, th.cell, W - pad * 2, rh);
            this._miniBoard(pad + 7, y + 7, mb, run.board);
            this._label('RESUME GAME', pad + mb + 26, y + rh - 33, 22, ink, 0);
            this._label('SCORE ' + (run.score || 0), pad + mb + 26, y + 28, 15, dim, 0);
            this._chevron(W - pad - 24, y + rh / 2, 10, th.hud);
            this._hit.push({ x: pad, y: y, w: W - pad * 2, h: rh, act: 'resume' });
            y += rh + 16;
        }

        // ── Phần đầu: logo gốc + luật chơi ─────────────────────────────
        // Logo là art THẬT của bản gốc (ic_launcher_foreground: chữ số 7 ghép từ
        // năm mảnh tô đúng năm màu quân cờ), nên phần đầu không phải bịa gì.
        //
        // Dựng thành "7 x 7" chứ không còn một chữ 7 trơ: tên game là 7x7, mà một
        // chữ số 7 đứng một mình đọc ra "bảy" chứ không đọc ra "bảy nhân bảy" —
        // đúng chỗ chủ dự án chỉ ra. Hai chữ 7 là HAI BẢN SAO của cùng một file art
        // gốc, dấu nhân là hai nét vẽ tay ở giữa; không phải chế thêm hình mới, và
        // hai số vẫn đúng bộ màu của bản gốc.
        // KÉO SÁT NHAU, PHÓNG TO, RỒI CANH GIỮA KHOẢNG TRỐNG.
        //
        // Phần "kéo sát nhau" giữ nguyên từ bản trước và vẫn đúng: hai dòng luật
        // bám chân logo bằng một khoảng CỐ ĐỊNH, không thả theo tỉ lệ chiều cao —
        // thả theo tỉ lệ thì trên máy dài khe giữa logo và chữ nở ra, cụm rã thành
        // ba mảng trôi lơ lửng.
        //
        // Hai phần mới:
        //
        // 1) TO HƠN. Trần chiều cao cũ (heroH · 0.46) mới là thứ ép logo bé, không
        //    phải trần bề ngang: với cụm nút ở giữa màn thì heroH chỉ còn khoảng
        //    250 điểm, nhân 0.46 ra 116 — nhỏ hơn cả trần ngang 125. Nay cụm nút
        //    đã hạ xuống nên heroH rộng ra, và trần ngang tính THẲNG từ bề rộng
        //    cụm chứ không đoán bằng một tỉ lệ của W: cụm rộng đúng wideK · lw, cho
        //    nó ăn hết khoảng giữa hai lề pha là ra lw lớn nhất vẽ vừa màn. Nhân
        //    tiện bóp dấu nhân (0.36→0.30) và khe hai bên (0.22→0.14) — hai thứ đó
        //    chỉ là dấu nối, chúng càng rộng thì hai chữ 7 càng phải nhỏ đi.
        //    Kết quả trên khung 500: lw đi từ 116 lên 161, to hơn 39%.
        //
        // 2) CANH GIỮA. Bản trước ghim logo theo MÉP TRÊN (top - 18) để chỗ thừa
        //    dồn hết xuống khe với cụm nút. Giờ chỗ thừa ở đây nhiều hẳn, dồn một
        //    phía thành ra cụm dính sát thanh tiêu đề và hở toác bên dưới. Đo cả
        //    khối (logo + hai dòng luật) rồi chia đôi phần dư cho trên và dưới.
        //    Math.max(6, …) là lối thoát cho máy quá ngắn: khối cao hơn khoảng
        //    trống thì ghim sát mép trên như cũ, và hai dòng luật tự rụng ở lệnh
        //    kiểm tra bên dưới chứ không đè lên nút.
        var top = this._contentTop();
        var heroH = top - y;
        if (heroH > 40) {
            var subGap = 22, lineGap = 20;
            var wideK  = 2 + 0.30 * 2 + 0.14 * 2;   // bề ngang cụm = wideK · lw
            var lw = Math.min((W - pad * 2) / wideK,
                              Math.max(24, (heroH - (subGap + lineGap + 8)) * 0.72));
            var blockH  = lw + subGap + lineGap + 8;
            var logoTop = top - Math.max(6, Math.round((heroH - blockH) / 2));
            var logoY   = logoTop - lw * 0.5;
            var d7a  = L7Assets.makeLogo(lw);
            var d7b  = L7Assets.makeLogo(lw);
            var okA  = d7a && d7a.getContentSize().width > 0;
            if (okA) {
                var xr    = lw * 0.30;                 // bán kính dấu nhân
                var gapH  = lw * 0.14;                 // khe hai bên dấu nhân
                // Phải ra đúng lw · wideK — đổi 0.30/0.14 ở đây thì sửa cả wideK
                // ở trên, không thì logo tính ra một đằng vẽ ra một nẻo.
                var wide  = lw * 2 + xr * 2 + gapH * 2;
                var x0    = W / 2 - wide / 2;
                d7a.setPosition(x0 + lw / 2, logoY);
                d7b.setPosition(x0 + wide - lw / 2, logoY);
                this._txt.addChild(d7a);
                this._txt.addChild(d7b);
                this._cross(W / 2, logoY, xr, th.hud, Math.max(3, lw * 0.09));
            } else {
                // Không đọc được file art thì vẫn phải ra chữ, đừng để trống một
                // mảng màn hình. Chữ thường, cùng font với cả sảnh.
                // Cỡ chữ bám theo lw để đường dự phòng to nhỏ đúng bằng đường
                // chính; 1.8 là bề ngang xấp xỉ của chuỗi "7x7" tính theo cỡ chữ,
                // chặn để nó không tràn hai lề.
                this._label('7x7', W / 2, logoY,
                            Math.round(Math.min(lw, (W - pad * 2) / 1.8)), ink, 0.5);
            }
            // Hai dòng luật bám chân logo: đọc ra một khối hai dòng chứ không phải
            // hai câu rời. Dùng lại đúng subGap/lineGap đã tính blockH ở trên —
            // gõ lại số ở đây là phép canh giữa lệch ngay.
            var subY = logoY - lw * 0.5 - subGap;
            if (subY - lineGap > y + 8) {
                this._label('MATCH 4 IN A LINE', W / 2, subY, 15, dim, 0.5);
                this._label('DIAGONALS COUNT', W / 2, subY - lineGap, 15, dim, 0.5);
            }
        }
    },

    /**
     * Thanh điều hướng đáy: DAILY / HOME / SCORE. Vẽ ở MỌI trang.
     *
     * Trả về chiều cao của mình để chỗ gọi biết chừa chỗ (xem _contentBot).
     *
     * ══ VÌ SAO HOME NẰM CHÍNH GIỮA ══
     *
     * Tab BOARD THEMES đã bỏ (bán skin là việc làm một lần rồi thôi, để nó chiếm
     * một phần ba thanh đáy vĩnh viễn là sai tỉ lệ), nên còn ba tab. Ba tab thì
     * HOME phải là tab GIỮA: nó là chỗ quay về, là tab được bấm nhiều nhất, và
     * ngón cái cầm máy một tay với tới giữa dễ hơn với tới hai mép.
     *
     * ══ TAB ĐANG MỞ ══
     *
     * Không tô nền cả ô — nền tab sáng lên trên một sảnh toàn ô màu phẳng thì trông
     * y như một cái nút thứ tư. Chỉ một vạch màu mảnh trên nóc tab đó, cộng mực
     * đậm cho icon và chữ. Đủ để biết mình đang đứng đâu, không thêm hình khối mới.
     */
    _navBar: function () {
        var W = this._W, th = this._th, h = 96;
        var page = this._page;

        this._tile(0, 0, 0, th.cell, W, h);
        this._tile(0, h - 2, 0, th.line, W, 2);

        var dim = [th.hud[0], th.hud[1], th.hud[2]];
        var on  = [th.ink[0], th.ink[1], th.ink[2]];
        var cw = W / 3, iy = h * 0.60, ly = 20;
        var i, cx, act, sel, col;

        // HOME đứng giữa; trang HOW TO PLAY tính là con của HOME nên lúc mở nó tab
        // HOME vẫn sáng — nếu không, đang ở trang hướng dẫn thì cả ba tab đều tối
        // và thanh đáy trông như hỏng.
        var tabs = [
            ['daily', 'DAILY'],
            ['menu',  'HOME'],
            ['score', 'SCORE']
        ];

        for (i = 0; i < 3; i++) {
            cx  = cw * (i + 0.5);
            act = tabs[i][0];
            sel = (act === page) || (act === 'menu' && page === 'help');
            col = sel ? on : dim;

            if (sel) this._tile(cw * i, h - 4, 0, L7_TILE[0], cw, 4);

            if      (act === 'daily') this._badge(cx, iy, 17, th.cell, col);
            else if (act === 'menu')  this._house(cx, iy, 17, col);
            else                      this._crown(cx, iy, 18, col);

            this._label(tabs[i][1], cx, ly, 14,
                        cc.color(col[0], col[1], col[2]), 0.5);
            this._hit.push({ x: cw * i, y: 0, w: cw, h: h, act: 'page:' + act });
        }

        // Chấm đỏ cạnh icon DAILY: "có cái để nhận". Hình VUÔNG chứ không tròn —
        // cả sảnh không có một góc bo nào, một chấm tròn ở đây là vật thể lạ duy
        // nhất. Đây là lời nhắc THƯỜNG TRỰC, và là lời nhắc DUY NHẤT — nó thay cho
        // cả hai đời cũ tự đưa người chơi sang trang điểm danh (xem chú thích ở
        // ctor). Gỡ chấm này đi là quà nằm im không ai biết.
        if (L7Profile.dailyStatus().canClaim || L7Profile.missionReady())
            this._tile(cw * 0.5 + 15, iy + 12, 0, L7_TILE[0], 11, 11);

        // Hai vạch chia dọc, mảnh, cùng màu nét kẻ bàn cờ.
        for (i = 1; i < 3; i++) this._tile(cw * i - 1, 14, 0, th.line, 2, h - 34);
        return h;
    },

    // ════════════════════════════════════════════════════════════════
    // TRANG ĐIỂM DANH + NHIỆM VỤ
    // ════════════════════════════════════════════════════════════════

    /**
     * Trang này ở bản trước dùng hết chưa tới một nửa chiều cao màn: nội dung dựng
     * từ trên xuống với khoảng cách ghim cứng, nên nửa dưới trống trơn — thấy rõ
     * trong ảnh chụp máy. Nay đo trước tổng chiều cao tự nhiên, thừa bao nhiêu thì
     * CHIA vào bốn khe nối, nội dung tự trải kín màn trên mọi tỉ lệ mà không phải
     * phóng chữ to đến mức méo.
     */
    _pageDaily: function () {
        var W = this._W, th = this._th, pad = 18;
        var ink = cc.color(th.ink[0], th.ink[1], th.ink[2]);
        var dim = cc.color(th.hud[0], th.hud[1], th.hud[2]);
        var white = cc.color(255, 255, 255);

        var st = L7Profile.dailyStatus();
        var rewards = L7Profile.dailyRewards();
        var ms = L7Profile.missions();

        var chh = 84, bh = 58, rh = 84, mgap = 12;
        var natural = 26 + 24 + chh + 18 + bh + 34 + 20 +
                      ms.length * (rh + mgap) + 20;
        // Chia cho TỔNG TRỌNG SỐ của bốn khe (0.4+0.6+0.6+0.4 = 2), không phải cho
        // số khe. Bản trước chia cho 4 nên chỉ tiêu hết một nửa phần thừa, còn lại
        // vẫn đọng thành một khoảng trống ở đáy.
        //
        // Trừ cả chiều cao thanh điều hướng: thanh đáy nay có ở mọi trang, không
        // trừ thì nhiệm vụ cuối cùng chui xuống dưới nó.
        var ex = Math.max(0, this._contentTop() - this._contentBot() - natural) / 2;

        var y = this._contentTop() - 26;

        // ── Điểm danh ──────────────────────────────────────────────────
        this._label('CHECK-IN', pad, y, 15, dim, 0);
        this._label('DAY ' + st.day + '  -  STREAK ' + st.streak, W - pad, y, 15, dim, 1);
        y -= 24 + ex * 0.4;

        // Bảy ô ngày. Ô hôm nay tô màu, ô đã qua đậm hơn nền, ô chưa tới nền nhạt —
        // ba trạng thái phải phân biệt được KHÔNG CẦN đọc chữ, vì ở bề ngang 500 mỗi
        // ô chỉ còn ~60 đơn vị.
        var gap = 6, cw = Math.floor((W - pad * 2 - gap * 6) / 7);
        y -= chh;
        for (var i = 0; i < 7; i++) {
            var cx = pad + i * (cw + gap);
            var today = (i + 1 === st.day), passed = (i + 1 < st.day);
            this._tile(cx, y, 0, today ? L7_TILE[2] : (passed ? th.line : th.cell), cw, chh);
            this._label('D' + (i + 1), cx + cw / 2, y + chh - 18, 14, today ? white : dim, 0.5);
            if (passed) {
                this._checkMark(cx + cw / 2, y + chh - 44, 10, th.hud);
            } else {
                // Đồng xu nhỏ nhắc "đây là coin" — đúng đồng đang nằm trong ví ở
                // thanh tiêu đề, để hai chỗ đọc ra cùng một thứ.
                this._coin(cx + cw / 2, y + chh - 44, 20);
            }
            this._label('' + rewards[i], cx + cw / 2, y + 20, 17, today ? white : ink, 0.5);
        }
        y -= 18 + ex * 0.6;

        // ── Hai nút nhận ───────────────────────────────────────────────
        var bw = (W - pad * 2 - 12) / 2;
        y -= bh;
        this._claimPt = cc.p(W / 2, y + bh / 2);
        if (st.canClaim) {
            if (MyGameAds.getInstance().isRewardedForRewardReady()) {
                this._btn(pad, y, bw, bh, L7_TILE[2], 'CLAIM +' + st.reward, 'claim1', 18);
                this._btn(pad + bw + 12, y, bw, bh, L7_TILE[3],
                          'x2   +' + (st.reward * 2), 'claim2', 18);
                // Icon "xem video" trước chữ. Chủ dự án đòi có ở MỌI chỗ đổi quảng
                // cáo lấy thưởng; bản gốc 7x7 không có chỗ nào như thế nên không có
                // sẵn icon, phải dựng bằng hình học.
                this._videoIcon(pad + bw + 12 + 30, y + bh / 2, 11);
            } else {
                this._btn(pad, y, W - pad * 2, bh, L7_TILE[2],
                          'CLAIM +' + st.reward, 'claim1', 18);
            }
        } else {
            this._tile(pad, y, 0, th.cell, W - pad * 2, bh);
            this._label('COME BACK TOMORROW', W / 2, y + bh / 2, 16, dim, 0.5);
        }
        y -= 34 + ex * 0.6;

        // ── Nhiệm vụ ───────────────────────────────────────────────────
        this._label('TODAY MISSIONS', pad, y, 15, dim, 0);
        y -= 20 + ex * 0.4;

        for (var k = 0; k < ms.length; k++) {
            var m = ms[k];
            y -= rh;
            var ready = (!m.done && m.prog >= m.target);
            var qw = 118, qh = 46;

            this._tile(pad, y, 0, m.done ? th.cell : th.line, W - pad * 2, rh);

            // Chữ chỉ được chạy tới sát mép TRÁI của nút CLAIM chứ không được đi
            // dưới nó. Bản trước để chữ chạy hết bề ngang ô, nhãn dài chui xuống
            // dưới nút — đúng lời than "text đè nhau".
            var room = W - pad * 2 - 28 - ((ready || m.done) ? qw + 16 : 0);
            this._fit(this._label(m.label, pad + 14, y + rh - 28, 18,
                                  m.done ? dim : ink, 0), room);

            this._label(m.prog + ' / ' + m.target, pad + 14, y + 28, 15, dim, 0);
            var px = pad + 14 + 86;
            this._coin(px + 8, y + 28, 17);
            this._label('+' + m.reward, px + 20, y + 28, 15, dim, 0);

            // Thanh tiến độ sát mép dưới ô: nó là thứ mắt liếc qua, không phải thứ
            // phải đọc. Đặt giữa ô thì nó tranh chỗ với chữ.
            var f = Math.min(1, m.prog / m.target);
            this._tile(pad, y, 0, L7_TILE[2], (W - pad * 2) * f, 5);

            if (ready) {
                this._btn(W - pad - qw - 14, y + (rh - qh) / 2, qw, qh, L7_TILE[0],
                          'CLAIM', 'mis:' + k, 17);
            } else if (m.done) {
                this._checkMark(W - pad - 36, y + rh / 2, 12, th.hud);
            }
            y -= mgap;
        }
    },

    /** Dấu tick hai nét — "đã xong". Dùng cả ở ô ngày đã điểm danh. */
    _checkMark: function (cx, cy, r, rgb) {
        var col = cc.color(rgb[0], rgb[1], rgb[2]);
        this._seg(cx - r, cy + r * 0.05, cx - r * 0.25, cy - r * 0.65, 3, col);
        this._seg(cx - r * 0.25, cy - r * 0.65, cx + r, cy + r * 0.75, 3, col);
    },

    /** Cuộn phim + tam giác PLAY: dấu "chỗ này đổi quảng cáo lấy thưởng". */
    _videoIcon: function (cx, cy, r) {
        var white = [255, 255, 255];
        this._dn.drawSolidRect(cc.p(cx - r, cy - r * 0.74), cc.p(cx + r, cy + r * 0.74),
                               cc.color(255, 255, 255));
        this._dn.drawSolidRect(cc.p(cx - r * 0.56, cy - r * 0.44),
                               cc.p(cx + r * 0.56, cy + r * 0.44),
                               cc.color(L7_TILE[3][0], L7_TILE[3][1], L7_TILE[3][2]));
        this._poly([cc.p(cx - r * 0.22, cy + r * 0.30),
                    cc.p(cx + r * 0.32, cy),
                    cc.p(cx - r * 0.22, cy - r * 0.30)], white);
    },

    /**
     * Co chữ lại cho vừa bề ngang `room`.
     *
     * ccui.Text ở JSB không tự cắt đuôi và cũng không tự xuống dòng, nên nhãn dài
     * hơn chỗ dành cho nó sẽ tràn sang chỗ của nút bên cạnh. Thu tỉ lệ giữ được cả
     * câu, còn cắt đuôi thì nuốt mất chữ.
     */
    _fit: function (label, room) {
        var w = label.getContentSize().width;
        if (room > 0 && w > room) label.setScale(room / w);
        return label;
    },

    // ── TRANG SKIN ĐÃ BỎ ───────────────────────────────────────────────
    //
    // _pageThemes cùng tab BOARD THEMES gỡ khỏi sảnh: thanh đáy chỉ có ba chỗ và
    // một cửa hàng skin dùng đúng một lần không đáng một phần ba trong đó.
    //
    // Bộ máy skin trong Lines7Profile.js GIỮ NGUYÊN, không đụng vào: L7Profile
    // .theme() là thứ mọi hàm vẽ của cả sảnh lẫn bàn cờ đang gọi. Gỡ nó là phải sửa
    // lại toàn bộ phần vẽ để lấy một skin duy nhất mặc định. Để nguyên thì code chạy
    // y như cũ (skin mặc định), và ngày nào cần bán skin trở lại thì chỉ việc dựng
    // lại đúng cái trang này.

    // ════════════════════════════════════════════════════════════════
    // TRANG KỶ LỤC
    // ════════════════════════════════════════════════════════════════

    /**
     * Bản trước là bốn dòng chữ trần thả trên nền, dùng hết 40% màn — nhìn như
     * trang chưa dựng xong chứ không như một trang. Nay kỷ lục thành một KHỐI ĐỎ
     * lớn (đúng thứ ngôn ngữ ô-màu-phẳng của cả game), ba chỉ số nghề thành ba ô
     * cao, mỗi thứ đều co giãn theo chỗ trống nên trang tự lấp kín màn.
     */
    _pageScore: function () {
        var W = this._W, th = this._th, pad = 18;
        var dim = cc.color(th.hud[0], th.hud[1], th.hud[2]);
        var white = cc.color(255, 255, 255);

        var c = this._loadCareer();
        var rows = [['GAMES PLAYED', c.games],
                    ['LINES CLEARED', c.lines],
                    ['MOVES MADE', c.moves]];

        // Dựng từ DƯỚI LÊN: hai dòng luật đứng chân trang, ba ô chỉ số nằm trên nó,
        // phần thừa dồn hết vào khối kỷ lục — nơi duy nhất to ra thì đẹp hơn.
        var y = this._contentBot() + 24;
        this._label('DIAGONALS COUNT', pad, y, 14, dim, 0);      y += 21;
        this._label('MATCH 4 IN A LINE', pad, y, 14, dim, 0);    y += 34;

        // Chia chỗ trống giữa khối kỷ lục và ba ô chỉ số, KHÔNG đổ hết vào khối kỷ
        // lục. Thả tự do thì nó phình lên 840 đơn vị và con số nằm lọt thỏm giữa một
        // biển đỏ — to không phải là nổi bật. Trần 40% màn là vừa đủ để nó vẫn là
        // thứ đập vào mắt trước.
        var gap = 10;
        var space = this._contentTop() - 20 - y;
        var hh = Math.min(320, Math.round(space * 0.40));
        var rh = Math.max(74, Math.min(132, Math.floor((space - hh - 8) / 3) - gap));

        for (var i = rows.length - 1; i >= 0; i--) {
            this._tile(pad, y, 0, th.cell, W - pad * 2, rh);
            this._label(rows[i][0], pad + 16, y + rh / 2, 16, dim, 0);
            this._label('' + rows[i][1], W - pad - 16, y + rh / 2, 24,
                        cc.color(th.ink[0], th.ink[1], th.ink[2]), 1);
            y += rh + gap;
        }
        y += 8;

        hh = Math.max(150, this._contentTop() - 20 - y);
        this._tile(pad, y, 0, L7_TILE[0], W - pad * 2, hh);
        this._label('BEST SCORE', pad + 22, y + hh - 32, 16, white, 0);
        this._label('' + this._loadBest(), W / 2, y + hh * 0.42,
                    Math.min(88, hh * 0.42), white, 0.5);
    },

    // ════════════════════════════════════════════════════════════════
    // TRANG HƯỚNG DẪN
    // ════════════════════════════════════════════════════════════════

    /**
     * HOW TO PLAY — luật chơi và bảng vật phẩm.
     *
     * Trang DUY NHẤT của sảnh dài hơn màn hình, nên nó là trang duy nhất CUỘN được.
     * Cách làm: dựng toàn bộ nội dung vào một nút riêng (_helpHost) rồi kéo nút đó
     * lên xuống. Để không phải viết lại cả bộ hàm vẽ (_tile/_label/_poly... đều bám
     * cứng vào this._dn và this._txt), ta MƯỢN TẠM hai thuộc tính đó, trỏ chúng vào
     * DrawNode và Node của host trong lúc dựng, xong thì trả lại. Nhờ vậy mọi hình
     * đã có ở các trang khác dùng lại được y nguyên ở đây.
     *
     * Host để ở z = 0, tức là DƯỚI this._dn (z 1) và this._txt (z 2). Thanh tiêu đề
     * vẽ vào hai lớp trên đó và nền nó đặc, nên nội dung cuộn lên sẽ chui vào sau
     * thanh tiêu đề thay vì đè lên — đúng cách mọi trang cuộn của Android hành xử.
     *
     * Trang này KHÔNG đặt ô bấm nào vào host. Toạ độ trong _hit là toạ độ màn hình,
     * mà host thì trượt — ô bấm nằm trong host sẽ lệch đúng bằng quãng đã cuộn. Chỉ
     * còn nút lùi trên thanh tiêu đề, và nút đó nằm ngoài host nên luôn đúng chỗ.
     */
    _pageHelp: function () {
        var W = this._W, th = this._th, pad = 18;
        var ink   = cc.color(th.ink[0], th.ink[1], th.ink[2]);
        var dim   = cc.color(th.hud[0], th.hud[1], th.hud[2]);

        var host = new cc.Node();
        host.setPosition(0, 0);
        this.addChild(host, 0);
        this._helpHost = host;

        var hDn = new cc.DrawNode(); host.addChild(hDn, 0);
        var hTx = new cc.Node();     host.addChild(hTx, 1);
        var saveDn = this._dn, saveTx = this._txt;
        this._dn = hDn; this._txt = hTx;

        var self = this;
        var y = this._contentTop() - 28;

        function head(s) {
            self._label(s, pad, y, 15, dim, 0);
            y -= 26;
        }
        function body(s) {
            self._label(s, pad, y, 14, ink, 0);
            y -= 21;
        }

        // ── Mục tiêu ───────────────────────────────────────────────────
        head('THE GOAL');
        body('Line up 4 tiles of the same colour.');
        body('Rows, columns and BOTH diagonals count.');
        y -= 12;

        // Hai lưới 4x4: một hàng ngang, một đường chéo. Vẽ ra thì khỏi phải tin
        // vào chữ "diagonals count" — đó là luật hay bị bỏ sót nhất của game này.
        var gW = Math.min(178, (W - pad * 2 - 20) / 2);
        y -= gW;
        this._helpGrid(pad, y, gW, 4, [[4, 0], [5, 0], [6, 0], [7, 0], [9, 2], [14, 3]]);
        this._helpGrid(W - pad - gW, y, gW, 4, [[0, 1], [5, 1], [10, 1], [15, 1], [3, 4], [12, 2]]);
        y -= 22;
        this._label('ROW OR COLUMN', pad + gW / 2, y, 12, dim, 0.5);
        this._label('DIAGONAL', W - pad - gW / 2, y, 12, dim, 0.5);
        y -= 30;

        // ── Nước đi ────────────────────────────────────────────────────
        head('EACH TURN');
        body('Tap a tile, then tap an empty cell.');
        body('It walks around the others, so it needs');
        body('a clear path - no path, no move.');
        body('Clear a line and you move again free;');
        // Số quân thả mỗi lượt nay TĂNG THEO CẤP (#299), nên câu cũ ("3 new tiles")
        // sai ngay từ cấp 2. Và vì #298 đã cắm dấu báo trước lên bàn, chỗ này là nơi
        // duy nhất giải thích được mấy cái dấu đó là gì.
        body('otherwise new tiles drop in - each level');
        body('drops more of them, in more colours.');
        body('Small markers show exactly where they');
        body('will land, in the colours listed as UP NEXT.');
        body('The game ends when nothing fits.');
        y -= 20;

        // ── Vật phẩm ───────────────────────────────────────────────────
        head('ITEMS');
        this._label('Buy them mid-game with coins, at the', pad, y, 13, dim, 0);
        y -= 19;
        this._label('bottom of the board. Press and hold a', pad, y, 13, dim, 0);
        y -= 19;
        this._label('button there to read this again.', pad, y, 13, dim, 0);
        y -= 22;

        // Duyệt thẳng L7_BOOSTERS chứ không chép lại danh sách ở đây, và lời mô tả
        // lấy từ def.tip. Bản trước có một mảng `items` riêng với lời mô tả riêng,
        // nghĩa là cùng một vật phẩm được giải thích ở hai chỗ bằng hai câu khác
        // nhau — mà giờ tooltip nhấn-giữ trong ván (#302) là chỗ THỨ BA. Một nguồn
        // duy nhất thì không lệch được.
        for (var i = 0; i < L7_BOOSTERS.length; i++) {
            var def = L7_BOOSTERS[i];
            var rh = 84;
            y -= rh;
            this._tile(pad, y, 0, th.cell, W - pad * 2, rh);

            // Cùng một hàm vẽ với bốn nút dưới bàn cờ (Lines7Assets.drawBoosterIcon)
            // — người chơi học icon ở đây rồi đi tìm đúng icon đó ở thanh nút.
            L7Assets.drawBoosterIcon(this._dn, this._txt, def.id,
                                     pad + 34, y + rh / 2, 19, th.hud);

            var tx = pad + 68;
            this._label(def.name, tx, y + rh - 22, 16, ink, 0);
            this._label(def.tip[0], tx, y + rh - 45, 12, dim, 0);
            this._label(def.tip[1], tx, y + rh - 63, 12, dim, 0);

            // Giá: đồng xu + số, đúng cặp đang dùng trên ví và trên nút booster.
            var px = W - pad - 16;
            this._label('' + def.cost, px, y + rh - 22, 16, ink, 1);
            var cw = ('' + def.cost).length * 9 + 8;
            this._coin(px - cw - 9, y + rh - 22, 18);

            y -= 10;
        }
        y -= 12;

        // ── Coin ───────────────────────────────────────────────────────
        head('COINS');
        body('You earn them by playing, and from the');
        body('daily check-in and the missions.');
        // Trang BOARD THEMES đã bị gỡ cùng với tab THEMES (#291) nên không được mời
        // người chơi đi tiêu tiền vào một chỗ không còn tồn tại nữa.
        body('Spend them on the four items above.');
        y -= 26;

        this._label('GOOD LUCK', W / 2, y, 15, dim, 0.5);
        y -= 24;

        this._dn = saveDn;
        this._txt = saveTx;

        // Quãng cuộn = phần nội dung tụt xuống dưới MÉP TRÊN THANH ĐÁY, cộng một lề.
        // Bằng 0 nghĩa là vừa màn, và lúc đó _initTouch không bật chế độ kéo.
        this._scrollMax = Math.max(0, this._contentBot() + 18 - y);
        this._scrollY   = 0;

        if (this._scrollMax > 0) {
            // Vạch cuộn mảnh sát mép phải, vẽ vào lớp CỐ ĐỊNH chứ không vào host —
            // nó phải đứng yên trong lúc nội dung trượt.
            var trackTop = this._contentTop() - 8, trackBot = this._contentBot() + 12;
            this._dn.drawSolidRect(cc.p(W - 5, trackBot), cc.p(W - 2, trackTop),
                                   cc.color(th.line[0], th.line[1], th.line[2]));
            this._scrollTrack = { x: W - 5, bot: trackBot, h: trackTop - trackBot };
            this._scrollBar = new cc.DrawNode();
            this.addChild(this._scrollBar, 3);
            this._updateScrollBar();
        }
    },

    /**
     * Con trượt của vạch cuộn. Vẽ vào một DrawNode RIÊNG và clear/vẽ lại mỗi lần
     * kéo — đây là node bé xíu (một hình chữ nhật), nên cái giá cấp lại buffer đỉnh
     * mà Stack từng dính không đáng kể ở đây.
     */
    _updateScrollBar: function () {
        if (!this._scrollBar || !this._scrollTrack) return;
        var t = this._scrollTrack, th = this._th;
        var frac = t.h / (t.h + this._scrollMax);
        var kh = Math.max(28, t.h * frac);
        var p = this._scrollMax > 0 ? (this._scrollY / this._scrollMax) : 0;
        var ky = t.bot + (t.h - kh) * (1 - p);
        this._scrollBar.clear();
        this._scrollBar.drawSolidRect(cc.p(t.x, ky), cc.p(t.x + 3, ky + kh),
                                      cc.color(th.hud[0], th.hud[1], th.hud[2]));
    },

    // ════════════════════════════════════════════════════════════════
    // HÌNH VẼ
    // ════════════════════════════════════════════════════════════════
    //
    // BỐN HÌNH DƯỚI ĐÂY LÀ HÌNH TỰ DỰNG, KHÔNG PHẢI ART GỐC — NÓI THẲNG.
    //
    // Đã tìm trong toàn bộ cây giải nén E:\game research\extracted\7x7: cả gói còn
    // đúng 4 file ảnh raster và cả 4 đều là icon hệ thống của Android/Google
    // (notification_oversize_large_icon_bg, ic_launcher_banner và hai bản sao thô);
    // res/drawable chỉ có 11 vector của app, đã trích hết bằng
    // tools/extract_lines7_art.py, và trong 11 cái đó KHÔNG có vương miện, KHÔNG có
    // huy hiệu ngôi sao, KHÔNG có mũi tên play. Grep dex tìm tên icon Material của
    // Compose (Filled./Outlined./Rounded.) không ra dòng nào vì R8 đã bóc hết, và
    // grep chữ ký pathData của PlayArrow cũng không ra.
    //
    // Nên ba hình biểu tượng phải dựng bằng hình học, lấy dáng từ IMG_0141:
    //   _playArrow  tam giác trắng trong ô đỏ           (ô "Start New Game")
    //   _badge      huy chương tròn trắng có ngôi sao   (ô "Achievements")
    //   _crown      vương miện trắng ba chóp            (ô "High Score")
    // Riêng _house là hình cho tab HOME — tab đó KHÔNG có trong ảnh (bản gốc không
    // có thanh điều hướng), nên nó không những tự vẽ mà còn tự nghĩ ra.
    //
    // Lưu ý JSB: drawSolidPoly KHÔNG tồn tại, gọi vào là lỗi im lặng ở bản release
    // và hình biến mất (đúng cái bẫy đã làm Two Cars mất xe). Tô đặc phải đi qua
    // drawPoly(points, fillColor, 0, trong suốt). Và drawPoly tô bằng quạt tam giác
    // nên chỉ đúng với đa giác LỒI — mọi hình lõm dưới đây đều đã được chẻ sẵn
    // thành từng mảnh lồi.

    _tile: function (x, y, side, rgb, w, h) {
        var ww = (w === undefined) ? side : w;
        var hh = (h === undefined) ? side : h;
        this._dn.drawSolidRect(cc.p(x, y), cc.p(x + ww, y + hh),
                               cc.color(rgb[0], rgb[1], rgb[2]));
    },

    _poly: function (pts, rgb) {
        this._dn.drawPoly(pts, cc.color(rgb[0], rgb[1], rgb[2]), 0, cc.color(0, 0, 0, 0));
    },

    _dot: function (x, y, r, rgb) {
        this._dn.drawDot(cc.p(x, y), r, cc.color(rgb[0], rgb[1], rgb[2]));
    },

    /** Đoạn thẳng dày — dùng cho mũi tên lùi trên thanh tiêu đề. */
    _seg: function (x1, y1, x2, y2, w, col) {
        this._dn.drawSegment(cc.p(x1, y1), cc.p(x2, y2), w / 2, col);
    },

    /**
     * Mũi tên PLAY, chóp quay sang PHẢI.
     *
     * Bản mô tả bằng chữ của ảnh ghi hình này là tam giác hướng LÊN, nhưng trong ảnh
     * nó nằm ở ô "Start New Game" và mọi nút bắt đầu trên Android đều là tam giác
     * hướng phải. Chọn hướng phải vì nó không thể đọc nhầm thành gì khác; nếu máy
     * thật hoá ra hướng lên thì sửa đúng ba toạ độ dưới đây.
     */
    _playArrow: function (cx, cy, r) {
        this._poly([cc.p(cx - r * 0.72, cy + r),
                    cc.p(cx + r, cy),
                    cc.p(cx - r * 0.72, cy - r)], [255, 255, 255]);
    },

    /**
     * Huy chương: đĩa tròn trắng + ngôi sao năm cánh màu nền ô + hai dải ruy băng.
     *
     * Ngôi sao là đa giác LÕM nên không vẽ một lượt được. Chẻ thành năm tam giác
     * cánh cộng một ngũ giác lõi — tất cả đều lồi, drawPoly tô đúng.
     */
    _badge: function (cx, cy, r, bgRgb, fgRgb) {
        var white = fgRgb || [255, 255, 255];
        // Hai dải ruy băng thò xuống dưới đĩa.
        this._poly([cc.p(cx - r * 0.62, cy - r * 0.2), cc.p(cx - r * 0.14, cy - r * 0.2),
                    cc.p(cx - r * 0.20, cy - r * 1.6), cc.p(cx - r * 0.72, cy - r * 1.1)], white);
        this._poly([cc.p(cx + r * 0.14, cy - r * 0.2), cc.p(cx + r * 0.62, cy - r * 0.2),
                    cc.p(cx + r * 0.72, cy - r * 1.1), cc.p(cx + r * 0.20, cy - r * 1.6)], white);

        this._dot(cx, cy + r * 0.22, r, white);

        var sy = cy + r * 0.22, ro = r * 0.62, ri = r * 0.27, i, a;
        var out = [], inn = [];
        for (i = 0; i < 5; i++) {
            a = Math.PI / 2 + i * (Math.PI * 2 / 5);
            out.push(cc.p(cx + Math.cos(a) * ro, sy + Math.sin(a) * ro));
            a += Math.PI / 5;
            inn.push(cc.p(cx + Math.cos(a) * ri, sy + Math.sin(a) * ri));
        }
        this._poly(inn, bgRgb);                       // lõi ngũ giác
        for (i = 0; i < 5; i++) {                     // năm cánh
            this._poly([inn[(i + 4) % 5], out[i], inn[i]], bgRgb);
        }
    },

    /**
     * Vương miện ba chóp. Cũng lõm, cũng phải chẻ: một hộp đế cộng ba tam giác.
     *
     * Ba tam giác chờm xuống dưới mép trên của đế nửa đơn vị để không hở đường ghép
     * khi cạnh ô ra số lẻ — hở một sợi trắng ở đó là lỗi rất dễ thấy trên nền màu.
     */
    _crown: function (cx, cy, r, fgRgb) {
        var white = fgRgb || [255, 255, 255];
        // Đế phải CAO gần bằng chóp. Bản trước đế chỉ 0.42r mà chóp cao 1.33r, ở cỡ
        // 36px trên thanh dưới nó đọc ra ba ngọn núi chứ không ra vương miện — thấy
        // rõ trong ảnh chụp máy. Đế 0.80r + chóp 0.85r thì bóng chữ nhật nằm dưới đủ
        // nặng để mắt hiểu đây là cái mũ.
        var by = cy - r * 0.85, bh = r * 0.80, hw = r;
        this._dn.drawSolidRect(cc.p(cx - hw, by), cc.p(cx + hw, by + bh),
                               cc.color(white[0], white[1], white[2]));
        var top = by + bh - 0.5;
        this._poly([cc.p(cx - hw, top), cc.p(cx - hw * 0.34, top), cc.p(cx - hw * 0.70, cy + r * 0.52)], white);
        this._poly([cc.p(cx - hw * 0.34, top), cc.p(cx + hw * 0.34, top), cc.p(cx, cy + r * 0.80)], white);
        this._poly([cc.p(cx + hw * 0.34, top), cc.p(cx + hw, top), cc.p(cx + hw * 0.70, cy + r * 0.52)], white);
    },

    /**
     * Ngôi nhà — hình cho tab HOME. Cũng là hình tự dựng, cùng lý do với ba hình
     * trên: cây giải nén không có mái nhà nào (danh sách đã quét ghi ở trên).
     *
     * Mái là tam giác, thân là hộp, cửa khoét bằng MÀU NỀN THANH (th.cell) chứ
     * không vẽ đè màu khác — cùng thủ thuật với _infoMark, nhờ đó cửa luôn khớp
     * mọi skin mà không phải truyền thêm màu nào.
     *
     * Mái chờm xuống dưới nóc thân nửa đơn vị: cạnh ô ra số lẻ thì chỗ ghép hở một
     * sợi nền, và trên thanh đáy sáng màu thì sợi đó nhìn thấy rõ.
     */
    _house: function (cx, cy, r, rgb) {
        var bg = this._th.cell;
        var bw = r * 0.74, bh = r * 0.88, by = cy - r * 0.86;

        this._dn.drawSolidRect(cc.p(cx - bw, by), cc.p(cx + bw, by + bh),
                               cc.color(rgb[0], rgb[1], rgb[2]));
        this._poly([cc.p(cx - r, by + bh - 0.5),
                    cc.p(cx + r, by + bh - 0.5),
                    cc.p(cx, cy + r * 0.92)], rgb);
        this._dn.drawSolidRect(cc.p(cx - r * 0.24, by),
                               cc.p(cx + r * 0.24, by + r * 0.52),
                               cc.color(bg[0], bg[1], bg[2]));
    },

    /** Dấu nhân "x" — hai nét chéo. Dùng giữa hai chữ 7 của logo "7x7". */
    _cross: function (cx, cy, r, rgb, w) {
        var col = cc.color(rgb[0], rgb[1], rgb[2]);
        var ww = w || 3;
        this._seg(cx - r, cy - r, cx + r, cy + r, ww, col);
        this._seg(cx - r, cy + r, cx + r, cy - r, ww, col);
    },

    /**
     * Dấu "i" trong đĩa tròn — hình cho dòng HOW TO PLAY.
     *
     * KHÔNG dùng l7_info.png dù bản gốc có file đó: nét của bộ Material là đen tuyền
     * và setColor chỉ NHÂN được xuống, nên trên skin nền tối (SLATE) nó thành một
     * vệt đen trên nền đen. Hai hình khối thì đổi màu theo skin được.
     *
     * Chữ "i" là hai mảng khoét bằng MÀU NỀN Ô chứ không vẽ chồng màu khác: ô nền
     * dòng này là th.cell, khoét đúng màu đó thì chữ luôn khớp mọi skin.
     */
    _infoMark: function (cx, cy, r, rgb) {
        var bg = this._th.cell;
        this._dot(cx, cy, r, rgb);
        this._dot(cx, cy + r * 0.44, r * 0.16, bg);
        this._dn.drawSolidRect(cc.p(cx - r * 0.14, cy - r * 0.52),
                               cc.p(cx + r * 0.14, cy + r * 0.16),
                               cc.color(bg[0], bg[1], bg[2]));
    },

    // ── BA HÌNH BOOSTER ĐÃ DỌN SANG Lines7Assets.js ────────────────────
    //
    // _iconRecolor / _iconPhase / _iconRemove từng nằm ở đây vì chỉ trang HOW TO
    // PLAY cần chúng. Nay bốn nút dưới bàn cờ cũng cần (#302), nên chúng chuyển
    // sang L7Assets.drawBoosterIcon để hai nơi vẽ CHUNG một hình — người chơi học
    // icon ở trang hướng dẫn rồi đi tìm đúng icon đó ở thanh nút, lệch một cái là
    // hỏng cả bài học.

    /**
     * Lưới minh hoạ n x n cho trang hướng dẫn. `list` là mảng [ô, màu] với ô đánh
     * số từ GÓC TRÊN TRÁI theo hàng — đọc thẳng ra từ cách người ta nhìn bàn cờ,
     * khỏi phải đổi trục như l7X/l7Y.
     */
    _helpGrid: function (x, y, side, n, list) {
        var th = this._th, c = side / n, i;
        this._tile(x, y, side, th.cell);
        for (i = 0; i < list.length; i++) {
            var cellIdx = list[i][0];
            var gx = x + (cellIdx % n) * c;
            var gy = y + side - (Math.floor(cellIdx / n) + 1) * c;
            this._tile(gx + 2, gy + 2, 0, L7_TILE[list[i][1]], c - 4, c - 4);
        }
        var lc = cc.color(th.line[0], th.line[1], th.line[2]);
        for (i = 1; i < n; i++) {
            this._dn.drawSolidRect(cc.p(x + i * c - 0.5, y), cc.p(x + i * c + 0.5, y + side), lc);
            this._dn.drawSolidRect(cc.p(x, y + i * c - 0.5), cc.p(x + side, y + i * c + 0.5), lc);
        }
    },

    /** Mũi tên ">" cuối một dòng bấm được. Hai nét, cùng cách vẽ với nút lùi. */
    _chevron: function (cx, cy, r, rgb) {
        var col = cc.color(rgb[0], rgb[1], rgb[2]);
        this._seg(cx - r * 0.45, cy + r, cx + r * 0.45, cy, 2.6, col);
        this._seg(cx + r * 0.45, cy, cx - r * 0.45, cy - r, 2.6, col);
    },

    /**
     * Xu bay từ (x,y) về ví trên thanh tiêu đề, tới nơi mới dựng lại sảnh.
     *
     * Cùng cách làm với Galaxy Shooter và Stack, và vì cùng một lý do: bấm CLAIM
     * mà số trên ví nhảy ngay thì mắt không kịp bắt, người chơi tưởng bấm hụt —
     * đúng lời chủ dự án than ở Block Rush và Brick Quest.
     *
     * Vẽ mỗi xu bằng MỘT cc.DrawNode riêng, vẽ một lần rồi chỉ setPosition. Gom
     * chung một DrawNode rồi clear/redraw mỗi khung là lỗi nhấp nháy đã dính ở
     * Stack — mỗi lần clear là một lần JSB cấp lại buffer đỉnh.
     */
    _flyCoins: function (n, fromX, fromY, done) {
        var self = this;
        var dst = this._walletPt || cc.p(this._W - 20, this._H - 28);
        var cnt = Math.max(1, Math.min(10, n || 1)), landed = 0, i;

        for (i = 0; i < cnt; i++) {
            // Đúng đồng xu của ví, không phải một ô vuông thay thế: cả điểm xuất
            // phát lẫn điểm đến phải là CÙNG một vật thì mắt mới nối được hai đầu.
            var dn = L7Assets.makeCoin(19);
            dn.setPosition(fromX, fromY);
            this._fx.addChild(dn);

            // Tản ra một nhịp rồi mới bay: mười xu chồng khít lên nhau thì nhìn
            // như một xu, mất luôn cảm giác "được cả nắm".
            var sx = fromX + (Math.random() * 80 - 40);
            var sy = fromY + (Math.random() * 50 + 10);
            dn.runAction(cc.sequence(
                cc.moveTo(0.18, sx, sy).easing(cc.easeOut(2)),
                cc.delayTime(i * 0.05),
                cc.moveTo(0.36, dst.x, dst.y).easing(cc.easeIn(2)),
                cc.callFunc(function (node) {
                    node.removeFromParent();
                    if (++landed >= cnt) {
                        Lines7SoundEngine.playCoin();
                        self._buildUI();
                        if (done) done();
                    }
                })
            ));
        }
    },

    /**
     * Ảnh thu nhỏ bàn cờ cho ô "Resume Game".
     *
     * Vẽ ĐÚNG bàn cờ đang lưu chứ không vẽ một hình minh hoạ: đó là cách duy nhất
     * để ô này trả lời được câu hỏi thật của người chơi — "ván đang dở của mình
     * đang ở đâu rồi". `board` null nghĩa là chưa có ván nào, lúc đó ô còn lại một
     * lưới rỗng xám, và nó tự nói ra là chưa bấm được.
     */
    _miniBoard: function (x, y, side, board) {
        var th = this._th;
        this._tile(x, y, side, board ? th.cell : th.line);
        var c = side / L7_N, gx, gy, i, col;
        for (i = 0; i < L7_CELLS; i++) {
            col = board ? board[i] : L7_EMPTY;
            if (col === L7_EMPTY || col === undefined) continue;
            gx = x + l7X(i) * c;
            gy = y + (L7_N - 1 - l7Y(i)) * c;
            this._tile(gx, gy, 0, L7_TILE[col], c, c);
        }
        var lc = cc.color(th.line[0], th.line[1], th.line[2]);
        for (i = 1; i < L7_N; i++) {
            this._dn.drawSolidRect(cc.p(x + i * c - 0.5, y), cc.p(x + i * c + 0.5, y + side), lc);
            this._dn.drawSolidRect(cc.p(x, y + i * c - 0.5), cc.p(x + side, y + i * c + 0.5), lc);
        }
    },

    /** Nút bấm: ô vuông màu phẳng + chữ trắng. Không viền, không bo góc. */
    _btn: function (x, y, w, h, rgb, label, act, fs, txtRgb) {
        var t = txtRgb || [255, 255, 255];
        this._tile(x, y, 0, rgb, w, h);
        this._label(label, x + w / 2, y + h / 2, fs || 15,
                    cc.color(t[0], t[1], t[2]), 0.5);
        this._hit.push({ x: x, y: y, w: w, h: h, act: act });
    },

    /**
     * `ax`: 0 = neo trái, 0.5 = giữa, 1 = neo phải. Mặc định giữa.
     *
     * Không cộng bù quang học nữa: L7_FONT_LIFT đã về 0 cùng lúc đổi sang
     * font_helve (font metric bình thường, tâm hộp trùng tâm nét). Cộng thêm là chữ
     * đội lên khỏi tâm ô.
     */
    _label: function (str, x, y, size, color, ax) {
        var t = new ccui.Text(str, L7_FONT, Math.round(size));
        t.setAnchorPoint(cc.p(ax === undefined ? 0.5 : ax, 0.5));
        t.setPosition(x, y);
        if (color) t.setColor(color);
        this._txt.addChild(t);
        return t;
    },

    _loadBest: function () {
        try {
            var raw = cc.sys.localStorage.getItem(L7_BEST_KEY);
            return raw ? (parseInt(raw, 10) || 0) : 0;
        } catch (ex) { return 0; }
    },

    _loadCareer: function () {
        var c = { games: 0, moves: 0, lines: 0 };
        try {
            var raw = cc.sys.localStorage.getItem(L7_CAREER_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                for (var k in c) if (typeof o[k] === 'number') c[k] = o[k];
            }
        } catch (ex) { /* dữ liệu hỏng thì coi như chơi lần đầu */ }
        return c;
    },

    // ════════════════════════════════════════════════════════════════
    // CHẠM
    // ════════════════════════════════════════════════════════════════

    /**
     * Một listener lo cả bấm lẫn kéo.
     *
     * Trang thường: y như trước — dò trúng ô nào thì chạy ngay ở onTouchBegan, không
     * trúng thì trả false để sự kiện đi tiếp.
     *
     * Trang HOW TO PLAY (và chỉ trang đó, vì chỉ nó dài hơn màn): phải NUỐT touch từ
     * đầu, không thì cocos không gửi tiếp onTouchMoved và không cách nào kéo được.
     * Đổi lại, nút phải xử ở onTouchEnded, và chỉ khi ngón tay hầu như không dịch —
     * bấm rồi kéo là cuộn, không phải bấm nhầm nút.
     */
    _initTouch: function () {
        var self = this;

        function hitTest(loc) {
            for (var i = 0; i < self._hit.length; i++) {
                var b = self._hit[i];
                if (loc.x >= b.x && loc.x <= b.x + b.w &&
                    loc.y >= b.y && loc.y <= b.y + b.h) return b;
            }
            return null;
        }

        this._listener = cc.EventListener.create({
            event: cc.EventListener.TOUCH_ONE_BY_ONE,
            swallowTouches: true,

            onTouchBegan: function (touch) {
                if (self._busy) return true;   // đang chờ quảng cáo
                var loc = touch.getLocation();

                if (self._scrollMax > 0) {
                    self._dragFrom = loc.y;
                    self._dragLast = loc.y;
                    self._dragged  = false;
                    return true;
                }

                var b = hitTest(loc);
                if (b) { self._onButton(b.act); return true; }
                return false;
            },

            onTouchMoved: function (touch) {
                if (self._busy || self._scrollMax <= 0 || !self._helpHost) return;
                var y = touch.getLocation().y;
                // Ngưỡng 8: ngón tay không bao giờ đứng yên tuyệt đối, mà một cú
                // rung 2-3 đơn vị mà đã tính là kéo thì nút sẽ không bao giờ bấm được.
                if (Math.abs(y - self._dragFrom) > 8) self._dragged = true;

                var ny = self._scrollY + (y - self._dragLast);
                if (ny < 0) ny = 0;
                if (ny > self._scrollMax) ny = self._scrollMax;
                self._scrollY = ny;
                self._dragLast = y;
                self._helpHost.setPositionY(ny);
                self._updateScrollBar();
            },

            onTouchEnded: function (touch) {
                if (self._busy || self._scrollMax <= 0) return;
                if (self._dragged) return;
                var b = hitTest(touch.getLocation());
                if (b) self._onButton(b.act);
            },

            onTouchCancelled: function () { self._dragged = false; }
        });
        cc.eventManager.addListener(this._listener, this);

        /**
         * BACK CỨNG. Từ #329 đây không còn là đường ra duy nhất (mũi tên góc trái
         * trong _topBar cũng thoát được), nhưng nó CƯ XỬ KHÁC mũi tên đó, và khác
         * có chủ ý:
         *
         *   phím back  — đang ở trang con thì LÙI VỀ HOME, ở HOME mới hỏi thoát.
         *   mũi tên    — thoát ngay ở mọi trang.
         *
         * Vì sao không cho giống nhau: phím back là phím CHUNG của hệ điều hành,
         * người dùng bấm nó theo phản xạ "lùi một bước" ở mọi app, nên nó phải lùi
         * từng bước. Mũi tên thì nằm trong game và chỉ có một nghĩa duy nhất —
         * cũng chính vì thế mà #293 đã bỏ mũi tên lùi-trang: hai đường lùi-trang
         * là thừa, còn một đường lùi-trang và một đường thoát thì không.
         */
        this._keyListener = cc.EventListener.create({
            event: cc.EventListener.KEYBOARD,
            onKeyReleased: function (code, ev) {
                if (code !== cc.KEY.back && code !== cc.KEY.backspace &&
                    code !== cc.KEY.escape) return;
                if (ev && ev.stopPropagation) ev.stopPropagation();
                if (self._busy) return;              // đang chờ quảng cáo / hoạt ảnh
                if (self._page !== 'menu') {
                    self._page = 'menu';
                    Lines7SoundEngine.playDeselect();
                    self._buildUI();
                    return;
                }
                _showExitPopup(self);
            }
        });
        cc.eventManager.addListener(this._keyListener, this);
    },

    /** Ô bấm ứng với một hành động — cần biết để cho xu bay ra từ đúng cái nút. */
    _btnRect: function (act) {
        for (var i = 0; i < this._hit.length; i++) {
            if (this._hit[i].act === act) return this._hit[i];
        }
        return null;
    },

    _onButton: function (act) {
        var self = this;

        if (act.indexOf('page:') === 0) {
            this._page = act.slice(5);
            Lines7SoundEngine.playSelect();
            this._buildUI();
            return;
        }
        if (act === 'new')    { L7Profile.clearRun(); this._scene.startGame(null); return; }
        if (act === 'resume') { this._scene.startGame(L7Profile.loadRun()); return; }

        // Mũi tên góc trái. Ở ba trang có tab riêng dưới thanh đáy (home/daily/
        // score) nó đi thẳng vào popup thoát, giống nhánh 'back' của bảy game
        // casual kia — thanh đáy đã lo việc đổi trang rồi.
        //
        // HOW TO PLAY là ngoại lệ vì nó KHÔNG có tab: nó là con của HOME, mở ra từ
        // một dòng trong trang HOME. Trang duy nhất người chơi vào được mà không có
        // đường ra bằng thanh đáy, nên mũi tên phải là đường lùi về cha.
        if (act === 'back') {
            if (this._page === 'help') {
                this._page = 'menu';
                Lines7SoundEngine.playSelect();
                this._buildUI();
                return;
            }
            _showExitPopup(this);
            return;
        }

        // Ba nhánh nhận thưởng dưới đây đều KHÔNG tự dựng lại sảnh: _flyCoins dựng
        // lại khi xu cuối cùng chạm ví. Dựng lại ngay là số trên ví nhảy trước khi
        // xu tới nơi, và người chơi hết thấy mình vừa được cái gì — đúng lời than
        // "ấn claim ko thấy nhận đc gì".
        var from = this._claimPt || cc.p(this._W / 2, this._H / 2);

        if (act === 'claim1') {
            var got = L7Profile.claimDaily(false);
            Analytics.logEvent('l7_daily_claim', 'count');
            this._flyCoins(Math.ceil(got / 20), from.x, from.y);
            return;
        }
        if (act === 'claim2') {
            this._watchAd(function (ok) {
                if (!ok) return false;
                var g2 = L7Profile.claimDaily(true);
                Analytics.logEvent('l7_daily_claim_x2', 'count');
                self._flyCoins(Math.ceil(g2 / 20), from.x, from.y);
                return true;   // đã tự lo dựng lại, _watchAd khỏi dựng chồng
            });
            return;
        }
        if (act.indexOf('mis:') === 0) {
            var idx = parseInt(act.slice(4), 10);
            var mr = L7Profile.claimMission(idx, false);
            if (mr > 0) {
                Analytics.logEvent('l7_mission_claim', 'count');
                // Bay từ chính nút CLAIM vừa bấm chứ không từ giữa màn: nhiệm vụ có
                // ba dòng, bay sai chỗ là không rõ dòng nào vừa được nhận.
                var b = this._btnRect(act);
                this._flyCoins(Math.ceil(mr / 20), b ? b.x + b.w / 2 : from.x,
                                                   b ? b.y + b.h / 2 : from.y);
            } else {
                Lines7SoundEngine.playDenied();
                this._buildUI();
            }
            return;
        }
        // 'sel:' và 'buy:' đã bỏ cùng trang BOARD THEMES — không còn chỗ nào phát ra
        // hai hành động đó nữa.
    },

    /**
     * Xem quảng cáo nhận thưởng. `cb(true)` chỉ chạy khi SDK báo đã xem đủ.
     *
     * `_busy` chặn mọi cú bấm khác trong lúc chờ, và `settled` chặn gọi hai lần:
     * SDK có thể gọi cả callback đóng lẫn callback lỗi cho cùng một lần hiển thị,
     * và trả thưởng hai lần là lỗi in tiền.
     */
    _watchAd: function (cb) {
        var self = this, settled = false, rewarded = false;
        this._busy = true;
        // Thân hàm đi qua CasualAds.afterAd: cb/_buildUI dựng lại cả sảnh, mà
        // chạy ngay trong callback đóng quảng cáo thì ngữ cảnh GL có thể chưa
        // về. Xem chú thích dài ở CasualAds.afterAd (#535).
        var settle = function () {
            if (settled) return;
            settled = true;
            self._busy = false;
            CasualAds.afterAd(function () {
                // cb trả true nghĩa là nó tự lo dựng lại sảnh (đang cho xu bay).
                if (!cb(rewarded)) self._buildUI();
            });
        };
        var shown = MyGameAds.getInstance().showRewardedForReward(
            function () { rewarded = true; }, settle);
        if (!shown) { this._busy = false; Lines7SoundEngine.playDenied(); }
    },

    /**
     * BANNER Ở SẢNH.
     *
     * Trước đây sảnh không gắn banner — nhưng banner VẪN hiện ở đây, vì màn chơi
     * bật nó lên và CasualAds.detachBanner chỉ gỡ cái listener chứ không ẩn banner
     * đi. Nghĩa là sảnh nhận một dải quảng cáo neo trên mà không hề biết, và nó đè
     * thẳng lên thanh tiêu đề: mũi tên back, chữ "7x7", ví coin đều nằm dưới đó.
     *
     * Cách sửa không phải là ẩn banner đi (sảnh là chỗ tử tế nhất để đặt quảng
     * cáo: không có gì đang chuyển động, không ai đang canh nhịp) mà là CHỪA CHỖ
     * cho nó. Gắn hẳn hoi ở đây thì sảnh biết banner cao bao nhiêu, và _topBar +
     * _contentTop tụt xuống đúng chừng ấy.
     *
     * Neo TRÊN, đúng quy ước game casual: đáy sảnh là thanh DAILY/HOME/SCORE, tức
     * là ba cái nút và là chỗ ngón cái đặt sẵn.
     */
    onEnter: function () {
        this._super();
        var self = this;
        CasualAds.attachBanner(this, 'Lines7Lobby', function (h) {
            if (self._bannerH === h) return;
            self._bannerH = h;
            self._buildUI();
        });
    },

    onExit: function () {
        CasualAds.detachBanner(this);
        this._super();
    }
});
